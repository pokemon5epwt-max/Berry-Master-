import dns from 'dns/promises';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS_TO_START,
  PLAYER_PALETTES,
  getOrderTargets,
} from './src/game/constants.ts';
import {
  type BlenderBotMode,
  ServerBlenderEngine,
  isBlenderBerryId,
} from './src/game/blenderEngine.ts';
import { ServerFarmEngine } from './src/game/serverEngine.ts';
import type {
  LobbyMember,
  RoomInfo,
  RoomPhase,
  StageLevel,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
  blenderCode: string | null;
  isAlive: boolean;
}

interface RoomRecord {
  code: string;
  phase: RoomPhase;
  stage: StageLevel;
  hostId: string;
  members: LobbyMember[];
  spectators: Set<string>;
  engine: ServerFarmEngine | null;
  tickTimer: ReturnType<typeof setInterval> | null;
  lastTickMs: number;
}

interface BlenderRoomRecord {
  code: string;
  engine: ServerBlenderEngine;
  memberIds: Set<string>;
  tickTimer: ReturnType<typeof setInterval> | null;
  lastTickMs: number;
}

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, RoomRecord>();
const blenderRooms = new Map<string, BlenderRoomRecord>();

let nextClientSeq = 1;

function generateClientId(): string {
  return `p_${Date.now().toString(36)}_${nextClientSeq++}`;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `B${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function generateBlenderCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!blenderRooms.has(code)) return code;
  }
  return `M${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Petani';
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 14);
  return cleaned.length > 0 ? cleaned : 'Petani';
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function toRoomInfo(room: RoomRecord): RoomInfo {
  return {
    code: room.code,
    phase: room.phase,
    stage: room.stage,
    maxPlayers: MAX_ROOM_PLAYERS,
    hostId: room.hostId,
    members: room.members.map((m) => ({ ...m })),
    spectatorCount: room.spectators.size,
    targets: getOrderTargets(Math.max(2, room.members.length), room.stage),
  };
}

function broadcastToRoom(room: RoomRecord, payload: unknown): void {
  const raw = JSON.stringify(payload);
  for (const m of room.members) {
    const client = clients.get(m.id);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
  for (const spectatorId of room.spectators) {
    const client = clients.get(spectatorId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

function stopRoomLoop(room: RoomRecord): void {
  if (room.tickTimer) {
    clearInterval(room.tickTimer);
    room.tickTimer = null;
  }
}

function startRoomEngine(room: RoomRecord): void {
  stopRoomLoop(room);
  room.engine = new ServerFarmEngine(room.members, room.stage);
  room.phase = room.engine.phase;
  room.lastTickMs = Date.now();

  broadcastToRoom(room, {
    type: 'room:update',
    room: toRoomInfo(room),
  });
  broadcastToRoom(room, {
    type: 'world:snapshot',
    snapshot: room.engine.getSnapshot(),
  });

  room.tickTimer = setInterval(() => {
    if (!room.engine) return;
    const now = Date.now();
    const dt = Math.min((now - room.lastTickMs) / 1000, 0.05);
    room.lastTickMs = now;

    const prevEnginePhase = room.engine.phase;
    const fx = room.engine.step(dt);
    const snapshot = room.engine.getSnapshot();

    if (fx.length > 0) {
      broadcastToRoom(room, {
        type: 'world:fx',
        events: fx,
      });
    }

    broadcastToRoom(room, {
      type: 'world:snapshot',
      snapshot,
    });

    if (room.engine.phase !== prevEnginePhase) {
      room.phase = room.engine.phase;
      broadcastToRoom(room, {
        type: 'room:update',
        room: toRoomInfo(room),
      });
    }

    if (room.engine.phase === 'VICTORY' || room.engine.phase === 'GAME_OVER') {
      room.phase = room.engine.phase;
      stopRoomLoop(room);
    }
  }, 40);
}

function removeClientFromRoom(client: ConnectedClient): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  if (room.spectators.delete(client.id)) {
    broadcastToRoom(room, {
      type: 'room:update',
      room: toRoomInfo(room),
    });
    return;
  }

  const idx = room.members.findIndex((m) => m.id === client.id);
  if (idx !== -1) {
    room.members.splice(idx, 1);
  }

  if (room.engine) {
    room.engine.removePlayer(client.id);
  }

  if (room.members.length === 0) {
    stopRoomLoop(room);
    for (const spectatorId of room.spectators) {
      const specClient = clients.get(spectatorId);
      if (specClient) {
        specClient.roomCode = null;
        sendJson(specClient.ws, { type: 'room:left' });
        sendJson(specClient.ws, {
          type: 'room:error',
          message: 'Semua pemain keluar, room ditutup.',
        });
      }
    }
    room.spectators.clear();
    rooms.delete(room.code);
    return;
  }

  // Reassign host if previous host left
  if (room.hostId === client.id) {
    room.hostId = room.members[0].id;
    room.members[0].isHost = true;
    room.members[0].isReady = true;
  }

  broadcastToRoom(room, {
    type: 'room:update',
    room: toRoomInfo(room),
  });
}

function findNextFreeSlot(members: LobbyMember[]): number {
  const used = new Set(members.map((m) => m.slotIndex));
  for (let i = 0; i < MAX_ROOM_PLAYERS; i++) {
    if (!used.has(i)) return i;
  }
  return 0;
}

function broadcastToBlenderRoom(room: BlenderRoomRecord, payload: unknown): void {
  const raw = JSON.stringify(payload);
  for (const memberId of room.memberIds) {
    const client = clients.get(memberId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

function stopBlenderLoop(room: BlenderRoomRecord): void {
  if (room.tickTimer) {
    clearInterval(room.tickTimer);
    room.tickTimer = null;
  }
}

function startBlenderLoop(room: BlenderRoomRecord): void {
  stopBlenderLoop(room);
  room.lastTickMs = Date.now();
  room.tickTimer = setInterval(() => {
    const now = Date.now();
    const dt = Math.min((now - room.lastTickMs) / 1000, 0.05);
    room.lastTickMs = now;

    const events = room.engine.step(dt);
    if (events.length > 0) {
      broadcastToBlenderRoom(room, {
        type: 'blender:events',
        events,
      });
    }
    broadcastToBlenderRoom(room, {
      type: 'blender:snapshot',
      snapshot: room.engine.getSnapshot(),
    });

    if (room.engine.phase === 'RESULT' || room.engine.phase === 'LOBBY') {
      stopBlenderLoop(room);
    }
  }, 40);
}

function removeClientFromBlenderRoom(client: ConnectedClient): void {
  if (!client.blenderCode) return;
  const room = blenderRooms.get(client.blenderCode);
  client.blenderCode = null;
  if (!room) return;

  room.memberIds.delete(client.id);
  room.engine.removePlayer(client.id);

  if (room.memberIds.size === 0) {
    stopBlenderLoop(room);
    blenderRooms.delete(room.code);
    return;
  }

  broadcastToBlenderRoom(room, {
    type: 'blender:snapshot',
    snapshot: room.engine.getSnapshot(),
  });
}

async function bootstrap() {
  const app = express();

  // Required CORS headers so Owlbear Rodeo can fetch manifest.json, icons, and assets cross-origin
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  const port = Number(process.env.PORT) || 3000;
  const flyAppName = process.env.FLY_APP_NAME?.trim() || '';
  const flyMachineId = process.env.FLY_MACHINE_ID?.trim() || '';

  const findPeerRoomOwner = async (
    kind: 'farm' | 'blender',
    code: string
  ): Promise<string | null> => {
    if (!flyAppName || !flyMachineId) return null;
    try {
      const txtRecords = await Promise.race([
        dns.resolveTxt(`vms.${flyAppName}.internal`),
        new Promise<string[][]>((_, reject) =>
          setTimeout(() => reject(new Error('dns timeout')), 1200)
        ),
      ]);
      const peerIds = new Set<string>();
      for (const record of txtRecords) {
        for (const chunk of record) {
          for (const part of chunk.split(',')) {
            const id = part.trim().split(/\s+/)[0];
            if (id && id !== flyMachineId) {
              peerIds.add(id);
            }
          }
        }
      }
      if (peerIds.size === 0) return null;

      const checks = Array.from(peerIds).map(async (peerId) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 1200);
        try {
          const resp = await fetch(
            `http://${peerId}.vm.${flyAppName}.internal:${port}/api/internal/room-owner?kind=${kind}&code=${encodeURIComponent(code)}`,
            { signal: controller.signal }
          );
          if (!resp.ok) return null;
          const data = (await resp.json()) as {
            found?: boolean;
            machineId?: string;
          };
          return data.found && data.machineId ? data.machineId : null;
        } catch {
          return null;
        } finally {
          clearTimeout(timer);
        }
      });

      const results = await Promise.all(checks);
      return results.find((id): id is string => Boolean(id)) ?? null;
    } catch {
      return null;
    }
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      machineId: flyMachineId || null,
    });
  });

  app.get('/api/internal/room-owner', (req, res) => {
    const kind = req.query.kind === 'blender' ? 'blender' : 'farm';
    const code =
      typeof req.query.code === 'string'
        ? req.query.code.trim().toUpperCase()
        : '';
    if (!code) {
      res.json({ found: false });
      return;
    }
    const found = kind === 'blender' ? blenderRooms.has(code) : rooms.has(code);
    res.json({
      found,
      machineId: found ? flyMachineId || null : null,
    });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/ws') {
      socket.destroy();
      return;
    }

    const targetInstance = url.searchParams.get('fly_instance')?.trim();
    if (
      flyMachineId &&
      targetInstance &&
      targetInstance !== flyMachineId &&
      /^[a-zA-Z0-9_-]+$/.test(targetInstance)
    ) {
      socket.write(
        `HTTP/1.1 307 Temporary Redirect\r\nFly-Replay: instance=${targetInstance}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`
      );
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    const clientId = generateClientId();
    const client: ConnectedClient = {
      id: clientId,
      ws,
      roomCode: null,
      blenderCode: null,
      isAlive: true,
    };
    clients.set(clientId, client);

    sendJson(ws, { type: 'welcome', playerId: clientId });

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('message', async (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString());
      } catch {
        return;
      }

      const type = msg.type;

      if (type === 'room:create') {
        removeClientFromRoom(client);
        const name = sanitizeName(msg.name);
        const code = generateRoomCode();
        const palette = PLAYER_PALETTES[0];
        const hostMember: LobbyMember = {
          id: client.id,
          name,
          slotIndex: 0,
          capColor: palette.capColor,
          scarfColor: palette.scarfColor,
          isHost: true,
          isReady: true,
        };
        const requestedStage =
          msg.stage === 1 || msg.stage === 2 || msg.stage === 3 ? msg.stage : 1;
        const room: RoomRecord = {
          code,
          phase: 'LOBBY',
          stage: requestedStage,
          hostId: client.id,
          members: [hostMember],
          spectators: new Set<string>(),
          engine: null,
          tickTimer: null,
          lastTickMs: Date.now(),
        };
        rooms.set(code, room);
        client.roomCode = code;

        sendJson(ws, {
          type: 'room:joined',
          playerId: client.id,
          room: toRoomInfo(room),
        });
        return;
      }

      if (type === 'room:join') {
        const rawCode =
          typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!rawCode) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Masukkan kode room terlebih dahulu.',
          });
          return;
        }
        const room = rooms.get(rawCode);
        if (!room) {
          const ownerMachineId = await findPeerRoomOwner('farm', rawCode);
          if (ownerMachineId) {
            sendJson(ws, {
              type: 'room:fly_redirect',
              machineId: ownerMachineId,
              code: rawCode,
              action: 'join',
            });
            return;
          }
          sendJson(ws, {
            type: 'room:error',
            message: `Room "${rawCode}" tidak ditemukan. Periksa kembali kodenya.`,
          });
          return;
        }
        if (room.phase !== 'LOBBY') {
          sendJson(ws, {
            type: 'room:spectate_offer',
            offer: {
              code: room.code,
              stage: room.stage,
              playerCount: room.members.length,
              maxPlayers: MAX_ROOM_PLAYERS,
            },
          });
          return;
        }
        if (room.members.length >= MAX_ROOM_PLAYERS) {
          sendJson(ws, {
            type: 'room:error',
            message: `Room penuh (maksimal ${MAX_ROOM_PLAYERS} pemain).`,
          });
          return;
        }

        removeClientFromRoom(client);
        const slotIndex = findNextFreeSlot(room.members);
        const palette = PLAYER_PALETTES[slotIndex % PLAYER_PALETTES.length];
        const member: LobbyMember = {
          id: client.id,
          name: sanitizeName(msg.name),
          slotIndex,
          capColor: palette.capColor,
          scarfColor: palette.scarfColor,
          isHost: false,
          isReady: false,
        };
        room.members.push(member);
        client.roomCode = room.code;

        sendJson(ws, {
          type: 'room:joined',
          playerId: client.id,
          room: toRoomInfo(room),
        });
        broadcastToRoom(room, {
          type: 'room:update',
          room: toRoomInfo(room),
        });
        return;
      }

      if (type === 'room:spectate') {
        const rawCode =
          typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!rawCode) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Masukkan kode room terlebih dahulu.',
          });
          return;
        }
        const room = rooms.get(rawCode);
        if (!room || room.members.length === 0) {
          const ownerMachineId = await findPeerRoomOwner('farm', rawCode);
          if (ownerMachineId) {
            sendJson(ws, {
              type: 'room:fly_redirect',
              machineId: ownerMachineId,
              code: rawCode,
              action: 'spectate',
            });
            return;
          }
          sendJson(ws, {
            type: 'room:error',
            message: `Room "${rawCode}" tidak ditemukan atau sudah ditutup.`,
          });
          return;
        }

        removeClientFromRoom(client);
        room.spectators.add(client.id);
        client.roomCode = room.code;

        sendJson(ws, {
          type: 'room:spectating',
          playerId: client.id,
          room: toRoomInfo(room),
        });
        if (room.engine) {
          sendJson(ws, {
            type: 'world:snapshot',
            snapshot: room.engine.getSnapshot(),
          });
        }
        broadcastToRoom(room, {
          type: 'room:update',
          room: toRoomInfo(room),
        });
        return;
      }

      if (type === 'room:leave') {
        removeClientFromRoom(client);
        sendJson(ws, { type: 'room:left' });
        return;
      }

      if (!client.roomCode) return;
      const room = rooms.get(client.roomCode);
      if (!room) return;
      if (room.spectators.has(client.id)) return;

      if (type === 'room:ready') {
        if (room.phase !== 'LOBBY') return;
        const member = room.members.find((m) => m.id === client.id);
        if (!member || member.isHost) return;
        member.isReady = Boolean(msg.isReady);
        broadcastToRoom(room, {
          type: 'room:update',
          room: toRoomInfo(room),
        });
        return;
      }

      if (type === 'room:start') {
        if (room.hostId !== client.id || room.phase !== 'LOBBY') return;
        if (room.members.length < MIN_ROOM_PLAYERS_TO_START) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Minimal 2 pemain untuk memulai kebun co-op!',
          });
          return;
        }
        const allGuestsReady = room.members
          .filter((m) => !m.isHost)
          .every((m) => m.isReady);
        if (!allGuestsReady) {
          sendJson(ws, {
            type: 'room:error',
            message: 'Semua tamu wajib menekan tombol Siap terlebih dahulu.',
          });
          return;
        }
        startRoomEngine(room);
        return;
      }

      if (type === 'room:set_stage') {
        if (room.hostId !== client.id || room.phase !== 'LOBBY') return;
        const nextStage = msg.stage;
        if (nextStage !== 1 && nextStage !== 2 && nextStage !== 3) return;
        room.stage = nextStage;
        broadcastToRoom(room, {
          type: 'room:update',
          room: toRoomInfo(room),
        });
        return;
      }

      if (type === 'room:restart') {
        if (room.hostId !== client.id) return;
        if (room.phase !== 'VICTORY' && room.phase !== 'GAME_OVER') return;
        startRoomEngine(room);
        return;
      }

      if (type === 'room:next_stage') {
        if (room.hostId !== client.id || room.phase !== 'VICTORY') return;
        room.stage = Math.min(3, room.stage + 1) as StageLevel;
        startRoomEngine(room);
        return;
      }

      if (type === 'room:return_lobby') {
        if (room.hostId !== client.id) return;
        stopRoomLoop(room);
        room.engine = null;
        room.phase = 'LOBBY';
        for (const m of room.members) {
          m.isReady = m.isHost;
        }
        broadcastToRoom(room, {
          type: 'room:update',
          room: toRoomInfo(room),
        });
        return;
      }

      if (type === 'prep:select_rack' && room.phase === 'PREP' && room.engine) {
        const rackId = typeof msg.rackId === 'string' ? msg.rackId : '';
        if (room.engine.selectPrepRack(client.id, rackId)) {
          broadcastToRoom(room, {
            type: 'world:snapshot',
            snapshot: room.engine.getSnapshot(),
          });
        }
        return;
      }

      if (type === 'prep:roll' && room.phase === 'PREP' && room.engine) {
        const modifier = typeof msg.modifier === 'number' ? msg.modifier : 0;
        if (room.engine.rollPrepSkillCheck(client.id, modifier)) {
          const fx = room.engine.step(0);
          if (fx.length > 0) {
            broadcastToRoom(room, {
              type: 'world:fx',
              events: fx,
            });
          }
          broadcastToRoom(room, {
            type: 'world:snapshot',
            snapshot: room.engine.getSnapshot(),
          });
        }
        return;
      }

      if (type === 'prep:start_round' && room.phase === 'PREP' && room.engine) {
        if (room.hostId !== client.id) return;
        if (room.engine.startRoundFromPrep()) {
          room.phase = room.engine.phase;
          broadcastToRoom(room, {
            type: 'room:update',
            room: toRoomInfo(room),
          });
          broadcastToRoom(room, {
            type: 'world:snapshot',
            snapshot: room.engine.getSnapshot(),
          });
        }
        return;
      }

      if (type === 'player:input' && room.phase === 'PLAYING' && room.engine) {
        const moveX = typeof msg.moveX === 'number' ? msg.moveX : 0;
        const moveY = typeof msg.moveY === 'number' ? msg.moveY : 0;
        room.engine.setPlayerInput(client.id, moveX, moveY);
        return;
      }

      if (type === 'player:action' && room.phase === 'PLAYING' && room.engine) {
        room.engine.handlePlayerAction(client.id);
        return;
      }
    });

    // Dedicated Berry Blender Multiplayer Room Handlers (handled separately from farm room check above)
    ws.on('message', async (rawBuf) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawBuf.toString());
      } catch {
        return;
      }

      const type = msg.type;
      if (typeof type !== 'string' || !type.startsWith('blender:')) return;

      if (type === 'blender:create') {
        removeClientFromBlenderRoom(client);
        const code = generateBlenderCode();
        const berryId = isBlenderBerryId(msg.berryId) ? msg.berryId : 'cheri';
        const botMode: BlenderBotMode =
          msg.botMode === 'same_as_host' ? 'same_as_host' : 'random';
        const engine = new ServerBlenderEngine(
          code,
          'ws',
          client.id,
          sanitizeName(msg.name),
          berryId,
          botMode
        );
        const bRoom: BlenderRoomRecord = {
          code,
          engine,
          memberIds: new Set([client.id]),
          tickTimer: null,
          lastTickMs: Date.now(),
        };
        blenderRooms.set(code, bRoom);
        client.blenderCode = code;
        sendJson(ws, {
          type: 'blender:joined',
          playerId: client.id,
          snapshot: engine.getSnapshot(),
        });
        return;
      }

      if (type === 'blender:join') {
        const rawCode =
          typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
        if (!rawCode) {
          sendJson(ws, {
            type: 'blender:error',
            message: 'Masukkan kode Room Blender terlebih dahulu.',
          });
          return;
        }
        const bRoom = blenderRooms.get(rawCode);
        if (!bRoom) {
          const ownerMachineId = await findPeerRoomOwner('blender', rawCode);
          if (ownerMachineId) {
            sendJson(ws, {
              type: 'blender:fly_redirect',
              machineId: ownerMachineId,
              code: rawCode,
            });
            return;
          }
          sendJson(ws, {
            type: 'blender:error',
            message: `Room Blender "${rawCode}" tidak ditemukan.`,
          });
          return;
        }
        if (bRoom.engine.phase !== 'LOBBY') {
          sendJson(ws, {
            type: 'blender:error',
            message: 'Blender sedang berjalan. Tunggu sampai ronde selesai.',
          });
          return;
        }
        if (bRoom.engine.getHumanCount() >= 4) {
          sendJson(ws, {
            type: 'blender:error',
            message: 'Room Blender penuh (maksimal 4 pemain).',
          });
          return;
        }

        removeClientFromBlenderRoom(client);
        const berryId = isBlenderBerryId(msg.berryId) ? msg.berryId : 'chesto';
        bRoom.engine.addPlayer(client.id, sanitizeName(msg.name), berryId);
        bRoom.memberIds.add(client.id);
        client.blenderCode = bRoom.code;

        const snap = bRoom.engine.getSnapshot();
        sendJson(ws, {
          type: 'blender:joined',
          playerId: client.id,
          snapshot: snap,
        });
        broadcastToBlenderRoom(bRoom, {
          type: 'blender:snapshot',
          snapshot: snap,
        });
        return;
      }

      if (type === 'blender:leave') {
        removeClientFromBlenderRoom(client);
        sendJson(ws, { type: 'blender:left' });
        return;
      }

      if (!client.blenderCode) return;
      const bRoom = blenderRooms.get(client.blenderCode);
      if (!bRoom) return;

      if (type === 'blender:select_berry') {
        if (!isBlenderBerryId(msg.berryId)) return;
        if (bRoom.engine.setPlayerBerry(client.id, msg.berryId)) {
          broadcastToBlenderRoom(bRoom, {
            type: 'blender:snapshot',
            snapshot: bRoom.engine.getSnapshot(),
          });
        }
        return;
      }

      if (type === 'blender:ready') {
        if (bRoom.engine.setPlayerReady(client.id, Boolean(msg.isReady))) {
          broadcastToBlenderRoom(bRoom, {
            type: 'blender:snapshot',
            snapshot: bRoom.engine.getSnapshot(),
          });
        }
        return;
      }

      if (type === 'blender:bot_mode') {
        const nextMode: BlenderBotMode =
          msg.botMode === 'same_as_host' ? 'same_as_host' : 'random';
        if (bRoom.engine.setBotMode(client.id, nextMode)) {
          broadcastToBlenderRoom(bRoom, {
            type: 'blender:snapshot',
            snapshot: bRoom.engine.getSnapshot(),
          });
        }
        return;
      }

      if (type === 'blender:start') {
        const res = bRoom.engine.startRound(client.id);
        if (!res.ok) {
          if (res.error) {
            sendJson(ws, { type: 'blender:error', message: res.error });
          }
          return;
        }
        broadcastToBlenderRoom(bRoom, {
          type: 'blender:snapshot',
          snapshot: bRoom.engine.getSnapshot(),
        });
        startBlenderLoop(bRoom);
        return;
      }

      if (type === 'blender:tap') {
        const clientAngle =
          typeof msg.angle === 'number' ? msg.angle : undefined;
        const ev = bRoom.engine.handleTap(client.id, clientAngle);
        if (ev) {
          broadcastToBlenderRoom(bRoom, {
            type: 'blender:events',
            events: [ev],
          });
          broadcastToBlenderRoom(bRoom, {
            type: 'blender:snapshot',
            snapshot: bRoom.engine.getSnapshot(),
          });
        }
        return;
      }

      if (type === 'blender:return_lobby') {
        if (bRoom.engine.returnToLobby(client.id)) {
          stopBlenderLoop(bRoom);
          broadcastToBlenderRoom(bRoom, {
            type: 'blender:snapshot',
            snapshot: bRoom.engine.getSnapshot(),
          });
        }
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      removeClientFromBlenderRoom(client);
      clients.delete(clientId);
    });
  });

  // Periodic heartbeat for stale sockets
  const heartbeat = setInterval(() => {
    for (const [id, client] of clients.entries()) {
      if (!client.isAlive) {
        client.ws.terminate();
        removeClientFromRoom(client);
        removeClientFromBlenderRoom(client);
        clients.delete(id);
        continue;
      }
      client.isAlive = false;
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.ping();
      }
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Pokopia Berry Farm Co-op server listening on port ${port}`);
  });

  const shutdown = () => {
    clearInterval(heartbeat);
    for (const room of rooms.values()) {
      stopRoomLoop(room);
    }
    for (const bRoom of blenderRooms.values()) {
      stopBlenderLoop(bRoom);
    }
    wss.close();
    httpServer.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap();
