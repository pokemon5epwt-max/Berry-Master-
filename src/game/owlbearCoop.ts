import OBR from '@owlbear-rodeo/sdk';
import {
  MAX_ROOM_PLAYERS,
  MIN_ROOM_PLAYERS_TO_START,
  PLAYER_PALETTES,
  getOrderTargets,
} from './constants.ts';
import {
  type OwlbearRoomInvite,
  broadcastOwlbearRoomInvite,
  clearOwlbearRoomInvite,
  isOwlbearAvailable,
} from './owlbear.ts';
import { ServerFarmEngine } from './serverEngine.ts';
import type {
  FxEvent,
  LobbyMember,
  RoomInfo,
  RoomPhase,
  SpectatorOffer,
  StageLevel,
  WorldSnapshot,
} from './types.ts';

export const OWLBEAR_COOP_CHANNEL = 'berry-master-farm/coop-sync';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HOST_TICK_MS = 50; // 20Hz simulation
const SNAPSHOT_EVERY_N_TICKS = 2; // 10Hz compact network broadcast (~100ms), interpolated smoothly at 60fps
const FULL_KEYFRAME_EVERY_N_BROADCASTS = 30; // Full resync keyframe every ~3s
const GUEST_STALE_MS = 20000;
const HOST_STALE_MS = 22000;

const PHASE_LIST: RoomPhase[] = [
  'LOBBY',
  'PREP',
  'PLAYING',
  'PAUSED',
  'VICTORY',
  'GAME_OVER',
];
const WEATHER_LIST = ['sunny', 'rainy', 'heatwave'] as const;
const BERRY_LIST = ['oran', 'chesto', 'sitrus'] as const;
const TOOL_LIST = [
  'wailmer_pail',
  'harvest_basket',
  'garden_rake',
  'defender_whistle',
] as const;
const GROWTH_LIST = [
  'empty',
  'seed',
  'mature',
  'flowering',
  'ripe',
  'withered',
] as const;
const CRITTER_KIND_LIST = [
  'wurmple',
  'cascoon',
  'dustox',
  'zigzagoon',
  'linoone',
  'taillow',
  'swellow',
] as const;
const CRITTER_STATE_LIST = ['moving', 'eating', 'stunned', 'fleeing'] as const;
const GAMEOVER_REASON_LIST = [null, 'timeout', 'withered'] as const;

interface CompactFramePayload {
  p: [number, number, number, number, number, number, number, number, number, number];
  pl: Array<
    [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  >;
  rk: Array<[number, number, string]>;
  pt: Array<
    [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  >;
  cr: Array<
    [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ]
  >;
  tl: Array<[number, number, number, number, number, number]>;
}

function packCompactFrame(snap: WorldSnapshot): CompactFramePayload {
  const playerIdxById = new Map<string, number>();
  snap.players.forEach((p, idx) => playerIdxById.set(p.id, idx));

  const rackIdxById = new Map<string, number>();
  snap.racks.forEach((r, idx) => rackIdxById.set(r.rackId, idx));

  const p: CompactFramePayload['p'] = [
    Math.max(0, PHASE_LIST.indexOf(snap.phase)),
    Math.round(snap.timeRemaining * 10),
    Math.max(0, WEATHER_LIST.indexOf(snap.weather)),
    Math.round(snap.weatherTimer * 10),
    snap.delivered.oran,
    snap.delivered.chesto,
    snap.delivered.sitrus,
    snap.crittersRepelled,
    snap.wellWater,
    Math.max(0, GAMEOVER_REASON_LIST.indexOf(snap.gameOverReason)),
  ];

  const pl: CompactFramePayload['pl'] = snap.players.map((plItem) => [
    Math.round(plItem.x),
    Math.round(plItem.y),
    Math.round(plItem.facingX * 10),
    Math.round(plItem.facingY * 10),
    Math.round(plItem.walkPhase * 100),
    plItem.heldRackId ? rackIdxById.get(plItem.heldRackId) ?? -1 : -1,
    plItem.heldTool ? TOOL_LIST.indexOf(plItem.heldTool) : -1,
    plItem.heldSeed ? BERRY_LIST.indexOf(plItem.heldSeed) : -1,
    plItem.buffedTool ? TOOL_LIST.indexOf(plItem.buffedTool) : -1,
    Math.round(plItem.whistleAnimTimer * 10),
    Math.round(plItem.whistleCooldown * 10),
    Math.round(plItem.squashTimer * 100),
  ]);

  const rk: CompactFramePayload['rk'] = snap.racks.map((r) => [
    r.occupiedByPlayerId ? playerIdxById.get(r.occupiedByPlayerId) ?? -1 : -1,
    r.pailWater,
    r.basketBerries.map((b) => (b === 'oran' ? 'o' : b === 'chesto' ? 'c' : 's')).join(''),
  ]);

  const pt: CompactFramePayload['pt'] = snap.plots.map((plot) => [
    plot.berryType ? BERRY_LIST.indexOf(plot.berryType) : -1,
    Math.max(0, GROWTH_LIST.indexOf(plot.stage)),
    Math.round(plot.growthProgress * 100),
    plot.ripeBerriesRemaining,
    plot.harvestsRemaining,
    Math.round(plot.waterLevel * 100),
    (plot.needsWater ? 1 : 0) | (plot.hasWeeds ? 2 : 0),
    Math.round(plot.vitality),
    Math.round(plot.boostCooldown * 10),
    Math.round(plot.shakeTimer * 100),
    Math.round(plot.hitFlash * 100),
    Math.round(plot.popTimer * 100),
  ]);

  const cr: CompactFramePayload['cr'] = snap.critters.map((c) => [
    c.id,
    Math.max(0, CRITTER_KIND_LIST.indexOf(c.kind)),
    c.evolutionLevel,
    Math.round(c.x),
    Math.round(c.y),
    c.targetPlotId,
    Math.max(0, CRITTER_STATE_LIST.indexOf(c.state)),
    c.hp,
    c.maxHp,
    Math.round(c.stunTimer * 10),
    Math.round(c.walkPhase * 100),
    Math.round(c.hitFlash * 100),
    Math.round(c.squash * 100),
    Math.round(c.facingX * 10),
    c.stolenBerry ? BERRY_LIST.indexOf(c.stolenBerry) : -1,
  ]);

  const tl: CompactFramePayload['tl'] = snap.telegraphs.map((t) => [
    t.id,
    Math.round(t.x),
    Math.round(t.y),
    Math.round(t.timer * 10),
    Math.round(t.maxTimer * 10),
    Math.max(0, CRITTER_KIND_LIST.indexOf(t.kind)),
  ]);

  return { p, pl, rk, pt, cr, tl };
}

function unpackCompactFrame(
  base: WorldSnapshot,
  frame: CompactFramePayload
): WorldSnapshot | null {
  if (
    !frame ||
    !Array.isArray(frame.p) ||
    !Array.isArray(frame.pl) ||
    !Array.isArray(frame.rk) ||
    !Array.isArray(frame.pt) ||
    frame.pl.length !== base.players.length ||
    frame.rk.length !== base.racks.length ||
    frame.pt.length !== base.plots.length
  ) {
    return null;
  }

  const [
    phaseIdx,
    time10,
    weatherIdx,
    wTimer10,
    delOran,
    delChesto,
    delSitrus,
    crittersRepelled,
    wellWater,
    reasonIdx,
  ] = frame.p;

  const players = base.players.map((bp, i) => {
    const d = frame.pl[i];
    const rackIdx = d[5];
    const toolIdx = d[6];
    const seedIdx = d[7];
    const buffIdx = d[8];
    return {
      ...bp,
      x: d[0],
      y: d[1],
      facingX: d[2] / 10,
      facingY: d[3] / 10,
      walkPhase: d[4] / 100,
      heldRackId: rackIdx >= 0 ? base.racks[rackIdx]?.rackId ?? null : null,
      heldTool: toolIdx >= 0 ? TOOL_LIST[toolIdx] ?? null : null,
      heldSeed: seedIdx >= 0 ? BERRY_LIST[seedIdx] ?? null : null,
      buffedTool: buffIdx >= 0 ? TOOL_LIST[buffIdx] ?? null : null,
      whistleAnimTimer: d[9] / 10,
      whistleCooldown: d[10] / 10,
      squashTimer: d[11] / 100,
    };
  });

  const racks = base.racks.map((br, i) => {
    const [ownerIdx, pailWater, basketStr] = frame.rk[i];
    const owner = ownerIdx >= 0 ? base.players[ownerIdx] ?? null : null;
    const basketBerries = Array.from(basketStr).map((ch) =>
      ch === 'o' ? 'oran' : ch === 'c' ? 'chesto' : 'sitrus'
    );
    return {
      ...br,
      occupiedByPlayerId: owner ? owner.id : null,
      occupiedByName: owner ? owner.name : null,
      pailWater,
      basketBerries,
    };
  });

  const plots = base.plots.map((bp, i) => {
    const d = frame.pt[i];
    const berryIdx = d[0];
    const flags = d[6];
    return {
      ...bp,
      berryType: berryIdx >= 0 ? BERRY_LIST[berryIdx] ?? null : null,
      stage: GROWTH_LIST[d[1]] ?? 'empty',
      growthProgress: d[2] / 100,
      ripeBerriesRemaining: d[3],
      harvestsRemaining: d[4],
      waterLevel: d[5] / 100,
      needsWater: (flags & 1) !== 0,
      hasWeeds: (flags & 2) !== 0,
      vitality: d[7],
      boostCooldown: d[8] / 10,
      shakeTimer: d[9] / 100,
      hitFlash: d[10] / 100,
      popTimer: d[11] / 100,
    };
  });

  const critters = (frame.cr ?? []).map((c) => ({
    id: c[0],
    kind: CRITTER_KIND_LIST[c[1]] ?? 'wurmple',
    evolutionLevel: (c[2] === 2 || c[2] === 3 ? c[2] : 1) as 1 | 2 | 3,
    x: c[3],
    y: c[4],
    targetPlotId: c[5],
    state: CRITTER_STATE_LIST[c[6]] ?? 'moving',
    hp: c[7],
    maxHp: c[8],
    stunTimer: c[9] / 10,
    walkPhase: c[10] / 100,
    hitFlash: c[11] / 100,
    squash: c[12] / 100,
    facingX: c[13] / 10,
    stolenBerry: c[14] >= 0 ? BERRY_LIST[c[14]] ?? null : null,
  }));

  const telegraphs = (frame.tl ?? []).map((t) => ({
    id: t[0],
    x: t[1],
    y: t[2],
    timer: t[3] / 10,
    maxTimer: t[4] / 10,
    kind: CRITTER_KIND_LIST[t[5]] ?? 'wurmple',
  }));

  return {
    ...base,
    phase: PHASE_LIST[phaseIdx] ?? base.phase,
    timeRemaining: time10 / 10,
    weather: WEATHER_LIST[weatherIdx] ?? base.weather,
    weatherTimer: wTimer10 / 10,
    delivered: {
      oran: delOran,
      chesto: delChesto,
      sitrus: delSitrus,
    },
    crittersRepelled,
    wellWater,
    gameOverReason: GAMEOVER_REASON_LIST[reasonIdx] ?? null,
    players,
    racks,
    plots,
    critters,
    telegraphs,
  };
}

interface HostRoomRecord {
  code: string;
  phase: RoomPhase;
  stage: StageLevel;
  hostId: string;
  members: LobbyMember[];
  spectators: Map<string, string>;
}

export interface OwlbearCoopCallbacks {
  onRoomJoined: (playerId: string, room: RoomInfo) => void;
  onSpectateOffer: (offer: SpectatorOffer) => void;
  onSpectatingJoined: (playerId: string, room: RoomInfo) => void;
  onRoomUpdate: (room: RoomInfo) => void;
  onRoomLeft: () => void;
  onError: (message: string) => void;
  onWorldSnapshot: (snapshot: WorldSnapshot) => void;
  onWorldFx: (events: FxEvent[]) => void;
  onInvite: (invite: OwlbearRoomInvite | null) => void;
}

function sanitizeName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 14);
  return cleaned.length > 0 ? cleaned : 'Petani';
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

function findNextFreeSlot(members: LobbyMember[]): number {
  const used = new Set(members.map((m) => m.slotIndex));
  for (let i = 0; i < MAX_ROOM_PLAYERS; i++) {
    if (!used.has(i)) return i;
  }
  return 0;
}

export class OwlbearCoopClient {
  private callbacks: OwlbearCoopCallbacks;
  private myId: string | null = null;
  private role: 'GM' | 'PLAYER' = 'PLAYER';
  private unsubBroadcast: (() => void) | null = null;

  // Host state
  private hostRoom: HostRoomRecord | null = null;
  private hostEngine: ServerFarmEngine | null = null;
  private hostTickTimer: number | null = null;
  private hostMaintainTimer: number | null = null;
  private hostTickCount = 0;
  private hostBroadcastCount = 0;
  private hostLastTickAt = 0;
  private hostLastPlayerKey = '';
  private hostPendingFx: FxEvent[] = [];
  private memberLastSeen = new Map<string, number>();

  // Guest state
  private guestRoomCode: string | null = null;
  private isGuestSpectator = false;
  private guestPingTimer: number | null = null;
  private lastHostSeenAt = 0;
  private pendingJoin: { code: string; timer: number } | null = null;
  private guestBaseSnapshot: WorldSnapshot | null = null;
  private lastResyncReqAt = 0;
  private lastSentInput = { x: 0, y: 0 };

  constructor(callbacks: OwlbearCoopCallbacks) {
    this.callbacks = callbacks;
  }

  public isAttached(): boolean {
    return this.myId !== null;
  }

  public isInRoom(): boolean {
    return this.hostRoom !== null || this.guestRoomCode !== null;
  }

  public isHosting(): boolean {
    return this.hostRoom !== null;
  }

  public getPlayerId(): string | null {
    return this.myId;
  }

  public attach(connectionId: string, role: 'GM' | 'PLAYER'): void {
    if (this.myId === connectionId && this.unsubBroadcast) {
      this.role = role;
      return;
    }
    this.detachListeners();
    this.myId = connectionId;
    this.role = role;

    if (!isOwlbearAvailable()) return;

    try {
      this.unsubBroadcast = OBR.broadcast.onMessage(
        OWLBEAR_COOP_CHANNEL,
        (event) => {
          this.handleIncoming(event.connectionId, event.data);
        }
      );
      this.sendRemote({ type: 'coop:discover' });
    } catch {
      // Ignore if Owlbear broadcast is unavailable
    }
  }

  public createRoom(rawName: string, stage: StageLevel = 1): void {
    if (!this.myId) {
      this.callbacks.onError('Koneksi meja Owlbear belum siap.');
      return;
    }

    this.resetAllRoomState(false);

    const name = sanitizeName(rawName);
    const code = generateRoomCode();
    const palette = PLAYER_PALETTES[0];
    const hostMember: LobbyMember = {
      id: this.myId,
      name,
      slotIndex: 0,
      capColor: palette.capColor,
      scarfColor: palette.scarfColor,
      isHost: true,
      isReady: true,
    };

    this.hostRoom = {
      code,
      phase: 'LOBBY',
      stage,
      hostId: this.myId,
      members: [hostMember],
      spectators: new Map<string, string>(),
    };

    const roomInfo = this.toHostRoomInfo();
    this.callbacks.onRoomJoined(this.myId, roomInfo);
    this.announceHostInvite();
    this.startHostMaintenanceLoop();
  }

  public joinRoom(rawCode: string, rawName: string): void {
    if (!this.myId) {
      this.callbacks.onError('Koneksi meja Owlbear belum siap.');
      return;
    }

    const code = rawCode.trim().toUpperCase();
    if (!code) {
      this.callbacks.onError('Masukkan kode room terlebih dahulu.');
      return;
    }

    this.resetAllRoomState(false);
    const name = sanitizeName(rawName);

    const timeoutId = window.setTimeout(() => {
      if (this.pendingJoin && this.pendingJoin.code === code) {
        this.pendingJoin = null;
        this.callbacks.onError(
          'Room tidak ditemukan di meja Owlbear. Pastikan Host sedang membuka lobi room.'
        );
      }
    }, 3200);

    this.pendingJoin = { code, timer: timeoutId };
    this.sendRemote({
      type: 'coop:join_req',
      code,
      name,
    });
  }

  public spectateRoom(rawCode: string, rawName: string): void {
    if (!this.myId) {
      this.callbacks.onError('Koneksi meja Owlbear belum siap.');
      return;
    }

    const code = rawCode.trim().toUpperCase();
    if (!code) {
      this.callbacks.onError('Masukkan kode room terlebih dahulu.');
      return;
    }

    this.resetAllRoomState(false);
    const name = sanitizeName(rawName);

    const timeoutId = window.setTimeout(() => {
      if (this.pendingJoin && this.pendingJoin.code === code) {
        this.pendingJoin = null;
        this.callbacks.onError(
          'Room tidak ditemukan di meja Owlbear atau sudah ditutup.'
        );
      }
    }, 3200);

    this.pendingJoin = { code, timer: timeoutId };
    this.sendRemote({
      type: 'coop:spectate_req',
      code,
      name,
    });
  }

  public setReady(isReady: boolean): void {
    if (!this.guestRoomCode || this.isGuestSpectator) return;
    this.sendRemote({
      type: 'coop:ready',
      code: this.guestRoomCode,
      isReady: Boolean(isReady),
    });
  }

  public startGame(): void {
    if (!this.hostRoom) return;
    const members = this.hostRoom.members;
    const guests = members.filter((m) => !m.isHost);
    const allGuestsReady = guests.length > 0 && guests.every((g) => g.isReady);
    if (members.length < MIN_ROOM_PLAYERS_TO_START || !allGuestsReady) {
      this.callbacks.onError(
        'Minimal 2 pemain dan semua tamu harus menekan Siap.'
      );
      return;
    }
    this.startHostEngine();
  }

  public setStage(stage: StageLevel): void {
    if (!this.hostRoom || this.hostRoom.phase !== 'LOBBY') return;
    this.hostRoom.stage = stage;
    const roomInfo = this.toHostRoomInfo();
    this.sendRemote({ type: 'coop:room_update', room: roomInfo });
    this.callbacks.onRoomUpdate(roomInfo);
  }

  public restartGame(): void {
    if (!this.hostRoom) return;
    this.startHostEngine();
  }

  public nextStage(): void {
    if (!this.hostRoom || this.hostRoom.phase !== 'VICTORY') return;
    this.hostRoom.stage = Math.min(3, this.hostRoom.stage + 1) as StageLevel;
    this.startHostEngine();
  }

  public returnToLobby(): void {
    if (!this.hostRoom) return;
    this.stopHostEngineLoop();
    this.hostEngine = null;
    this.hostRoom.phase = 'LOBBY';
    for (const m of this.hostRoom.members) {
      m.isReady = m.isHost;
    }
    const roomInfo = this.toHostRoomInfo();
    this.sendRemote({ type: 'coop:room_update', room: roomInfo });
    this.callbacks.onRoomUpdate(roomInfo);
    this.announceHostInvite();
  }

  public leaveRoom(): void {
    this.resetAllRoomState(true);
    this.callbacks.onRoomLeft();
  }

  public selectPrepRack(rackId: string): void {
    if (this.isGuestSpectator) return;
    if (this.hostRoom && this.hostRoom.phase === 'PREP' && this.hostEngine && this.myId) {
      if (this.hostEngine.selectPrepRack(this.myId, rackId)) {
        const snapshot = this.hostEngine.getSnapshot();
        this.callbacks.onWorldSnapshot(snapshot);
        this.sendRemote({
          type: 'coop:snapshot',
          code: this.hostRoom.code,
          snapshot,
        });
      }
      return;
    }
    if (this.guestRoomCode) {
      this.sendRemote({
        type: 'coop:prep_select',
        code: this.guestRoomCode,
        rackId,
      });
    }
  }

  public rollPrepSkillCheck(modifier: number): void {
    if (this.isGuestSpectator) return;
    if (this.hostRoom && this.hostRoom.phase === 'PREP' && this.hostEngine && this.myId) {
      if (this.hostEngine.rollPrepSkillCheck(this.myId, modifier)) {
        const fx = this.hostEngine.step(0);
        const snapshot = this.hostEngine.getSnapshot();
        this.callbacks.onWorldSnapshot(snapshot);
        if (fx.length > 0) {
          this.callbacks.onWorldFx(fx);
          this.sendRemote({
            type: 'coop:fx',
            code: this.hostRoom.code,
            events: fx,
          });
        }
        this.sendRemote({
          type: 'coop:snapshot',
          code: this.hostRoom.code,
          snapshot,
        });
      }
      return;
    }
    if (this.guestRoomCode) {
      this.sendRemote({
        type: 'coop:prep_roll',
        code: this.guestRoomCode,
        modifier,
      });
    }
  }

  public startRoundFromPrep(): void {
    if (!this.hostRoom || this.hostRoom.phase !== 'PREP' || !this.hostEngine) return;
    if (this.hostEngine.startRoundFromPrep()) {
      this.hostRoom.phase = this.hostEngine.phase;
      const roomInfo = this.toHostRoomInfo();
      const snapshot = this.hostEngine.getSnapshot();
      this.sendRemote({ type: 'coop:room_update', room: roomInfo });
      this.sendRemote({
        type: 'coop:snapshot',
        code: this.hostRoom.code,
        snapshot,
      });
      this.callbacks.onRoomUpdate(roomInfo);
      this.callbacks.onWorldSnapshot(snapshot);
    }
  }

  public sendInput(moveX: number, moveY: number): void {
    if (this.isGuestSpectator) return;
    if (this.hostRoom && this.hostRoom.phase === 'PLAYING' && this.hostEngine && this.myId) {
      this.hostEngine.setPlayerInput(this.myId, moveX, moveY);
      return;
    }
    if (this.guestRoomCode) {
      if (
        this.lastSentInput.x === moveX &&
        this.lastSentInput.y === moveY
      ) {
        return;
      }
      this.lastSentInput = { x: moveX, y: moveY };
      this.sendRemote({
        type: 'coop:input',
        code: this.guestRoomCode,
        moveX,
        moveY,
      });
    }
  }

  public sendAction(): void {
    if (this.isGuestSpectator) return;
    if (this.hostRoom && this.hostRoom.phase === 'PLAYING' && this.hostEngine && this.myId) {
      this.hostEngine.handlePlayerAction(this.myId);
      return;
    }
    if (this.guestRoomCode) {
      this.sendRemote({
        type: 'coop:action',
        code: this.guestRoomCode,
      });
    }
  }

  public broadcastInvite(): void {
    if (!this.hostRoom) return;
    this.announceHostInvite();
  }

  public dispose(): void {
    this.resetAllRoomState(true);
    this.detachListeners();
    this.myId = null;
  }

  private detachListeners(): void {
    if (this.unsubBroadcast) {
      this.unsubBroadcast();
      this.unsubBroadcast = null;
    }
  }

  private sendRemote(payload: unknown): void {
    if (!isOwlbearAvailable()) return;
    void OBR.broadcast
      .sendMessage(OWLBEAR_COOP_CHANNEL, payload, { destination: 'REMOTE' })
      .catch(() => {});
  }

  private toHostRoomInfo(): RoomInfo {
    const room = this.hostRoom!;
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

  private announceHostInvite(): void {
    if (!this.hostRoom) return;
    const hostMember = this.hostRoom.members.find((m) => m.isHost);
    const hostName = hostMember?.name ?? 'Host';
    const payload: OwlbearRoomInvite = {
      code: this.hostRoom.code,
      hostName,
      updatedAt: Date.now(),
    };
    this.sendRemote({
      type: 'coop:invite_announce',
      invite: payload,
    });
    void broadcastOwlbearRoomInvite(this.hostRoom.code, hostName, this.role);
  }

  private startHostMaintenanceLoop(): void {
    this.stopHostMaintenanceLoop();
    this.hostMaintainTimer = window.setInterval(() => {
      const room = this.hostRoom;
      if (!room) return;
      const now = Date.now();
      let changed = false;

      for (let i = room.members.length - 1; i >= 0; i--) {
        const m = room.members[i];
        if (m.isHost) continue;
        const lastSeen = this.memberLastSeen.get(m.id) ?? now;
        if (now - lastSeen > GUEST_STALE_MS) {
          room.members.splice(i, 1);
          this.memberLastSeen.delete(m.id);
          if (this.hostEngine) {
            this.hostEngine.removePlayer(m.id);
          }
          changed = true;
        }
      }

      for (const spectatorId of Array.from(room.spectators.keys())) {
        const lastSeen = this.memberLastSeen.get(spectatorId) ?? now;
        if (now - lastSeen > GUEST_STALE_MS) {
          room.spectators.delete(spectatorId);
          this.memberLastSeen.delete(spectatorId);
          changed = true;
        }
      }

      if (changed) {
        const info = this.toHostRoomInfo();
        this.sendRemote({ type: 'coop:room_update', room: info });
        this.callbacks.onRoomUpdate(info);
      } else if (room.phase === 'LOBBY') {
        // Periodic keepalive in lobby so guests stay synced
        this.sendRemote({ type: 'coop:room_update', room: this.toHostRoomInfo() });
      }
    }, 4500);
  }

  private stopHostMaintenanceLoop(): void {
    if (this.hostMaintainTimer !== null) {
      clearInterval(this.hostMaintainTimer);
      this.hostMaintainTimer = null;
    }
  }

  private startHostEngine(): void {
    if (!this.hostRoom) return;
    this.stopHostEngineLoop();

    this.hostEngine = new ServerFarmEngine(
      this.hostRoom.members,
      this.hostRoom.stage
    );
    this.hostRoom.phase = this.hostEngine.phase;
    this.hostTickCount = 0;
    this.hostBroadcastCount = 0;
    this.hostPendingFx = [];
    this.hostLastTickAt = performance.now();

    const roomInfo = this.toHostRoomInfo();
    const initialSnapshot = this.hostEngine.getSnapshot();
    this.hostLastPlayerKey = initialSnapshot.players.map((p) => p.id).join('|');

    this.sendRemote({ type: 'coop:room_update', room: roomInfo });
    this.sendRemote({
      type: 'coop:snapshot',
      code: this.hostRoom.code,
      snapshot: initialSnapshot,
    });
    void clearOwlbearRoomInvite(this.role);

    this.callbacks.onRoomUpdate(roomInfo);
    this.callbacks.onWorldSnapshot(initialSnapshot);

    this.hostTickTimer = window.setInterval(() => {
      const room = this.hostRoom;
      const engine = this.hostEngine;
      if (!room || !engine || (room.phase !== 'PREP' && room.phase !== 'PLAYING')) {
        this.stopHostEngineLoop();
        return;
      }

      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.01, (now - this.hostLastTickAt) / 1000));
      this.hostLastTickAt = now;

      this.hostTickCount++;
      const prevPhase = engine.phase;
      const fx = engine.step(dt);
      const snapshot = engine.getSnapshot();

      this.callbacks.onWorldSnapshot(snapshot);
      if (fx.length > 0) {
        this.callbacks.onWorldFx(fx);
        for (const ev of fx) {
          this.hostPendingFx.push(ev);
        }
      }

      const phaseChanged = engine.phase !== prevPhase;
      const ended = engine.phase === 'VICTORY' || engine.phase === 'GAME_OVER';
      const playerKey = snapshot.players.map((p) => p.id).join('|');
      const structureChanged = playerKey !== this.hostLastPlayerKey;

      if (phaseChanged || ended || structureChanged || this.hostTickCount % SNAPSHOT_EVERY_N_TICKS === 0) {
        this.hostBroadcastCount++;
        const sendFull =
          phaseChanged ||
          ended ||
          structureChanged ||
          snapshot.phase === 'PREP' ||
          this.hostBroadcastCount % FULL_KEYFRAME_EVERY_N_BROADCASTS === 0;

        if (sendFull) {
          this.hostLastPlayerKey = playerKey;
          this.sendRemote({
            type: 'coop:snapshot',
            code: room.code,
            snapshot,
          });
          if (this.hostPendingFx.length > 0) {
            this.sendRemote({
              type: 'coop:fx',
              code: room.code,
              events: this.hostPendingFx,
            });
            this.hostPendingFx = [];
          }
        } else {
          const payload: Record<string, unknown> = {
            type: 'coop:frame',
            code: room.code,
            frame: packCompactFrame(snapshot),
          };
          if (this.hostPendingFx.length > 0) {
            payload.fx = this.hostPendingFx;
            this.hostPendingFx = [];
          }
          this.sendRemote(payload);
        }
      }

      if (phaseChanged) {
        room.phase = engine.phase;
        const updatedInfo = this.toHostRoomInfo();
        this.sendRemote({ type: 'coop:room_update', room: updatedInfo });
        this.callbacks.onRoomUpdate(updatedInfo);
      }

      if (ended) {
        room.phase = engine.phase;
        this.stopHostEngineLoop();
      }
    }, HOST_TICK_MS);
  }

  private stopHostEngineLoop(): void {
    if (this.hostTickTimer !== null) {
      clearInterval(this.hostTickTimer);
      this.hostTickTimer = null;
    }
  }

  private startGuestKeepalive(): void {
    this.stopGuestKeepalive();
    this.lastHostSeenAt = Date.now();
    this.guestPingTimer = window.setInterval(() => {
      if (!this.guestRoomCode) {
        this.stopGuestKeepalive();
        return;
      }
      if (Date.now() - this.lastHostSeenAt > HOST_STALE_MS) {
        this.guestRoomCode = null;
        this.isGuestSpectator = false;
        this.stopGuestKeepalive();
        this.callbacks.onRoomLeft();
        this.callbacks.onError('Koneksi ke Host Owlbear terputus.');
        return;
      }
      this.sendRemote({
        type: 'coop:ping',
        code: this.guestRoomCode,
      });
    }, 5000);
  }

  private stopGuestKeepalive(): void {
    if (this.guestPingTimer !== null) {
      clearInterval(this.guestPingTimer);
      this.guestPingTimer = null;
    }
  }

  private resetAllRoomState(notifyPeers: boolean): void {
    if (this.pendingJoin) {
      clearTimeout(this.pendingJoin.timer);
      this.pendingJoin = null;
    }

    if (this.hostRoom) {
      const code = this.hostRoom.code;
      this.stopHostEngineLoop();
      this.stopHostMaintenanceLoop();
      this.hostEngine = null;
      this.hostRoom = null;
      this.memberLastSeen.clear();
      if (notifyPeers) {
        this.sendRemote({
          type: 'coop:host_closed',
          code,
          reason: 'Host menutup room Owlbear.',
        });
        void clearOwlbearRoomInvite(this.role);
      }
    }

    if (this.guestRoomCode) {
      const code = this.guestRoomCode;
      this.guestRoomCode = null;
      this.isGuestSpectator = false;
      this.guestBaseSnapshot = null;
      this.lastSentInput = { x: 0, y: 0 };
      this.stopGuestKeepalive();
      if (notifyPeers) {
        this.sendRemote({ type: 'coop:leave', code });
      }
    }
  }

  private handleIncoming(senderId: string, rawData: unknown): void {
    if (!this.myId || senderId === this.myId) return;
    if (!rawData || typeof rawData !== 'object') return;
    const msg = rawData as Record<string, unknown>;
    const type = msg.type;
    if (typeof type !== 'string') return;

    if (type === 'coop:discover') {
      if (this.hostRoom && this.hostRoom.phase === 'LOBBY') {
        this.announceHostInvite();
      }
      return;
    }

    if (type === 'coop:invite_announce' && msg.invite && typeof msg.invite === 'object') {
      const inv = msg.invite as Record<string, unknown>;
      if (typeof inv.code === 'string' && inv.code.trim()) {
        this.callbacks.onInvite({
          code: inv.code.trim().toUpperCase(),
          hostName:
            typeof inv.hostName === 'string' && inv.hostName.trim()
              ? inv.hostName
              : 'Host',
          updatedAt: typeof inv.updatedAt === 'number' ? inv.updatedAt : Date.now(),
        });
      }
      return;
    }

    // Host message handling
    if (this.hostRoom) {
      const room = this.hostRoom;

      if (type === 'coop:join_req' && typeof msg.code === 'string') {
        if (msg.code.trim().toUpperCase() !== room.code) return;

        if (room.phase !== 'LOBBY') {
          this.sendRemote({
            type: 'coop:spectate_offer',
            targetId: senderId,
            offer: {
              code: room.code,
              stage: room.stage,
              playerCount: room.members.length,
              maxPlayers: MAX_ROOM_PLAYERS,
            },
          });
          return;
        }

        const existing = room.members.find((m) => m.id === senderId);
        const guestName = sanitizeName(
          typeof msg.name === 'string' ? msg.name : 'Petani'
        );
        this.memberLastSeen.set(senderId, Date.now());

        if (existing) {
          existing.name = guestName;
          const info = this.toHostRoomInfo();
          this.sendRemote({ type: 'coop:joined', targetId: senderId, room: info });
          this.sendRemote({ type: 'coop:room_update', room: info });
          this.callbacks.onRoomUpdate(info);
          return;
        }

        if (room.members.length >= MAX_ROOM_PLAYERS) {
          this.sendRemote({
            type: 'coop:error',
            targetId: senderId,
            message: 'Room sudah penuh (maksimal 6 pemain).',
          });
          return;
        }

        const slot = findNextFreeSlot(room.members);
        const palette = PLAYER_PALETTES[slot % PLAYER_PALETTES.length];
        room.members.push({
          id: senderId,
          name: guestName,
          slotIndex: slot,
          capColor: palette.capColor,
          scarfColor: palette.scarfColor,
          isHost: false,
          isReady: false,
        });

        const info = this.toHostRoomInfo();
        this.sendRemote({ type: 'coop:joined', targetId: senderId, room: info });
        this.sendRemote({ type: 'coop:room_update', room: info });
        this.callbacks.onRoomUpdate(info);
        return;
      }

      if (type === 'coop:spectate_req' && typeof msg.code === 'string') {
        if (msg.code.trim().toUpperCase() !== room.code) return;
        const guestName = sanitizeName(
          typeof msg.name === 'string' ? msg.name : 'Penonton'
        );
        room.spectators.set(senderId, guestName);
        this.memberLastSeen.set(senderId, Date.now());

        const info = this.toHostRoomInfo();
        this.sendRemote({ type: 'coop:spectating', targetId: senderId, room: info });
        if (this.hostEngine) {
          this.sendRemote({
            type: 'coop:snapshot',
            code: room.code,
            snapshot: this.hostEngine.getSnapshot(),
          });
        }
        this.sendRemote({ type: 'coop:room_update', room: info });
        this.callbacks.onRoomUpdate(info);
        return;
      }

      if (msg.code !== room.code) return;
      this.memberLastSeen.set(senderId, Date.now());

      if (type === 'coop:leave') {
        if (room.spectators.delete(senderId)) {
          this.memberLastSeen.delete(senderId);
          const info = this.toHostRoomInfo();
          this.sendRemote({ type: 'coop:room_update', room: info });
          this.callbacks.onRoomUpdate(info);
          return;
        }
        const idx = room.members.findIndex((m) => m.id === senderId);
        if (idx === -1) return;
        room.members.splice(idx, 1);
        this.memberLastSeen.delete(senderId);
        if (this.hostEngine) {
          this.hostEngine.removePlayer(senderId);
        }
        const info = this.toHostRoomInfo();
        this.sendRemote({ type: 'coop:room_update', room: info });
        this.callbacks.onRoomUpdate(info);
        return;
      }

      if (room.spectators.has(senderId)) return;

      if (type === 'coop:ready') {
        if (room.phase !== 'LOBBY') return;
        const member = room.members.find((m) => m.id === senderId);
        if (!member || member.isHost) return;
        member.isReady = Boolean(msg.isReady);
        const info = this.toHostRoomInfo();
        this.sendRemote({ type: 'coop:room_update', room: info });
        this.callbacks.onRoomUpdate(info);
        return;
      }

      if (type === 'coop:prep_select' && room.phase === 'PREP' && this.hostEngine) {
        const rackId = typeof msg.rackId === 'string' ? msg.rackId : '';
        if (this.hostEngine.selectPrepRack(senderId, rackId)) {
          const snapshot = this.hostEngine.getSnapshot();
          this.callbacks.onWorldSnapshot(snapshot);
          this.sendRemote({
            type: 'coop:snapshot',
            code: room.code,
            snapshot,
          });
        }
        return;
      }

      if (type === 'coop:prep_roll' && room.phase === 'PREP' && this.hostEngine) {
        const modifier = typeof msg.modifier === 'number' ? msg.modifier : 0;
        if (this.hostEngine.rollPrepSkillCheck(senderId, modifier)) {
          const fx = this.hostEngine.step(0);
          const snapshot = this.hostEngine.getSnapshot();
          this.callbacks.onWorldSnapshot(snapshot);
          if (fx.length > 0) {
            this.callbacks.onWorldFx(fx);
            this.sendRemote({
              type: 'coop:fx',
              code: room.code,
              events: fx,
            });
          }
          this.sendRemote({
            type: 'coop:snapshot',
            code: room.code,
            snapshot,
          });
        }
        return;
      }

      if (type === 'coop:input' && room.phase === 'PLAYING' && this.hostEngine) {
        const moveX = typeof msg.moveX === 'number' ? msg.moveX : 0;
        const moveY = typeof msg.moveY === 'number' ? msg.moveY : 0;
        this.hostEngine.setPlayerInput(senderId, moveX, moveY);
        return;
      }

      if (type === 'coop:action' && room.phase === 'PLAYING' && this.hostEngine) {
        this.hostEngine.handlePlayerAction(senderId);
        return;
      }

      if (type === 'coop:resync_req' && this.hostEngine) {
        this.sendRemote({
          type: 'coop:snapshot',
          code: room.code,
          snapshot: this.hostEngine.getSnapshot(),
        });
        return;
      }

      return;
    }

    // Guest message handling
    if (type === 'coop:joined' && msg.targetId === this.myId && msg.room) {
      const joinedRoom = msg.room as RoomInfo;
      if (this.pendingJoin && this.pendingJoin.code === joinedRoom.code) {
        clearTimeout(this.pendingJoin.timer);
        this.pendingJoin = null;
      }
      this.guestRoomCode = joinedRoom.code;
      this.isGuestSpectator = false;
      this.startGuestKeepalive();
      this.callbacks.onRoomJoined(this.myId, joinedRoom);
      return;
    }

    if (type === 'coop:spectate_offer' && msg.targetId === this.myId && msg.offer) {
      const offer = msg.offer as SpectatorOffer;
      if (this.pendingJoin && this.pendingJoin.code === offer.code) {
        clearTimeout(this.pendingJoin.timer);
        this.pendingJoin = null;
      }
      this.callbacks.onSpectateOffer(offer);
      return;
    }

    if (type === 'coop:spectating' && msg.targetId === this.myId && msg.room) {
      const joinedRoom = msg.room as RoomInfo;
      if (this.pendingJoin && this.pendingJoin.code === joinedRoom.code) {
        clearTimeout(this.pendingJoin.timer);
        this.pendingJoin = null;
      }
      this.guestRoomCode = joinedRoom.code;
      this.isGuestSpectator = true;
      this.startGuestKeepalive();
      this.callbacks.onSpectatingJoined(this.myId, joinedRoom);
      return;
    }

    if (type === 'coop:error' && msg.targetId === this.myId && typeof msg.message === 'string') {
      if (this.pendingJoin) {
        clearTimeout(this.pendingJoin.timer);
        this.pendingJoin = null;
      }
      this.callbacks.onError(msg.message);
      return;
    }

    if (type === 'coop:host_closed' && typeof msg.code === 'string') {
      this.callbacks.onInvite(null);
      if (this.guestRoomCode === msg.code) {
        this.guestRoomCode = null;
        this.isGuestSpectator = false;
        this.stopGuestKeepalive();
        this.callbacks.onRoomLeft();
        this.callbacks.onError(
          typeof msg.reason === 'string'
            ? msg.reason
            : 'Host menutup room Owlbear.'
        );
      }
      return;
    }

    if (!this.guestRoomCode) return;

    if (type === 'coop:room_update' && msg.room) {
      const nextRoom = msg.room as RoomInfo;
      if (nextRoom.code !== this.guestRoomCode) return;
      this.lastHostSeenAt = Date.now();
      const stillInRoom =
        this.isGuestSpectator || nextRoom.members.some((m) => m.id === this.myId);
      if (!stillInRoom) {
        this.guestRoomCode = null;
        this.isGuestSpectator = false;
        this.stopGuestKeepalive();
        this.callbacks.onRoomLeft();
        this.callbacks.onError('Anda keluar dari room Owlbear.');
        return;
      }
      this.callbacks.onRoomUpdate(nextRoom);
      return;
    }

    if (type === 'coop:snapshot' && msg.code === this.guestRoomCode && msg.snapshot) {
      this.lastHostSeenAt = Date.now();
      const fullSnap = msg.snapshot as WorldSnapshot;
      this.guestBaseSnapshot = fullSnap;
      this.callbacks.onWorldSnapshot(fullSnap);
      return;
    }

    if (type === 'coop:frame' && msg.code === this.guestRoomCode && msg.frame) {
      this.lastHostSeenAt = Date.now();
      const base = this.guestBaseSnapshot;
      const unpacked = base
        ? unpackCompactFrame(base, msg.frame as CompactFramePayload)
        : null;
      if (!unpacked) {
        const nowMs = Date.now();
        if (nowMs - this.lastResyncReqAt > 1200) {
          this.lastResyncReqAt = nowMs;
          this.sendRemote({
            type: 'coop:resync_req',
            code: this.guestRoomCode,
          });
        }
        return;
      }
      this.guestBaseSnapshot = unpacked;
      this.callbacks.onWorldSnapshot(unpacked);
      if (Array.isArray(msg.fx) && msg.fx.length > 0) {
        this.callbacks.onWorldFx(msg.fx as FxEvent[]);
      }
      return;
    }

    if (type === 'coop:fx' && msg.code === this.guestRoomCode && Array.isArray(msg.events)) {
      this.lastHostSeenAt = Date.now();
      this.callbacks.onWorldFx(msg.events as FxEvent[]);
    }
  }
}
