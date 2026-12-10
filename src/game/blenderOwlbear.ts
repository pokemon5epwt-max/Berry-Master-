import OBR from '@owlbear-rodeo/sdk';
import {
  type BlenderBerryId,
  type BlenderBotMode,
  type BlenderSnapshot,
  type BlenderTapEvent,
  ServerBlenderEngine,
  isBlenderBerryId,
} from './blenderEngine.ts';
import { isOwlbearAvailable } from './owlbear.ts';

export const OWLBEAR_BLENDER_CHANNEL = 'berry-master-farm/blender-sync';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HOST_TICK_MS = 45;

export interface BlenderOwlbearCallbacks {
  onJoined: (playerId: string, snapshot: BlenderSnapshot) => void;
  onSnapshot: (snapshot: BlenderSnapshot) => void;
  onEvents: (events: BlenderTapEvent[]) => void;
  onLeft: () => void;
  onError: (message: string) => void;
}

function generateBlenderCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export class OwlbearBlenderClient {
  private callbacks: BlenderOwlbearCallbacks;
  private myId: string | null = null;
  private unsubBroadcast: (() => void) | null = null;

  private hostEngine: ServerBlenderEngine | null = null;
  private hostTickTimer: number | null = null;
  private hostLastMs = 0;

  private guestCode: string | null = null;
  private guestJoinTimer: number | null = null;

  constructor(callbacks: BlenderOwlbearCallbacks) {
    this.callbacks = callbacks;
  }

  public isAttached(): boolean {
    return this.myId !== null;
  }

  public isInRoom(): boolean {
    return this.hostEngine !== null || this.guestCode !== null;
  }

  public attach(connectionId: string): void {
    if (this.myId === connectionId && this.unsubBroadcast) return;
    this.detach();
    this.myId = connectionId;
    if (!isOwlbearAvailable()) return;

    try {
      this.unsubBroadcast = OBR.broadcast.onMessage(
        OWLBEAR_BLENDER_CHANNEL,
        (event) => {
          this.handleIncoming(event.connectionId, event.data);
        }
      );
    } catch {
      // Ignore if broadcast unavailable
    }
  }

  public detach(): void {
    this.leaveRoom(false);
    if (this.unsubBroadcast) {
      this.unsubBroadcast();
      this.unsubBroadcast = null;
    }
    this.myId = null;
  }

  public createRoom(
    name: string,
    berryId: BlenderBerryId = 'cheri',
    botMode: BlenderBotMode = 'random'
  ): void {
    if (!this.myId) {
      this.callbacks.onError('Koneksi meja Owlbear belum siap.');
      return;
    }
    this.leaveRoom(false);
    const code = generateBlenderCode();
    this.hostEngine = new ServerBlenderEngine(
      code,
      'owlbear',
      this.myId,
      name,
      berryId,
      botMode
    );
    this.callbacks.onJoined(this.myId, this.hostEngine.getSnapshot());
  }

  public joinRoom(
    rawCode: string,
    name: string,
    berryId: BlenderBerryId = 'chesto'
  ): void {
    if (!this.myId) {
      this.callbacks.onError('Koneksi meja Owlbear belum siap.');
      return;
    }
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      this.callbacks.onError('Masukkan kode Room Blender terlebih dahulu.');
      return;
    }
    this.leaveRoom(false);
    if (this.guestJoinTimer !== null) {
      clearTimeout(this.guestJoinTimer);
    }
    this.guestJoinTimer = window.setTimeout(() => {
      this.guestJoinTimer = null;
      if (!this.guestCode && !this.hostEngine) {
        this.callbacks.onError(`Room Blender "${code}" tidak ditemukan di meja.`);
      }
    }, 3000);

    this.sendRemote({
      type: 'ob_bl:join_req',
      code,
      name,
      berryId,
    });
  }

  public leaveRoom(notify = true): void {
    if (this.guestJoinTimer !== null) {
      clearTimeout(this.guestJoinTimer);
      this.guestJoinTimer = null;
    }
    if (this.hostEngine) {
      const code = this.hostEngine.code;
      this.stopHostLoop();
      this.hostEngine = null;
      if (notify) {
        this.sendRemote({ type: 'ob_bl:closed', code });
      }
    } else if (this.guestCode) {
      const code = this.guestCode;
      this.guestCode = null;
      if (notify) {
        this.sendRemote({ type: 'ob_bl:leave', code });
      }
    }
    if (notify) {
      this.callbacks.onLeft();
    }
  }

  public selectBerry(berryId: BlenderBerryId): void {
    if (!this.myId) return;
    if (this.hostEngine) {
      if (this.hostEngine.setPlayerBerry(this.myId, berryId)) {
        this.broadcastHostSnapshot();
      }
    } else if (this.guestCode) {
      this.sendRemote({
        type: 'ob_bl:select_berry',
        code: this.guestCode,
        berryId,
      });
    }
  }

  public setReady(isReady: boolean): void {
    if (!this.myId || this.hostEngine) return;
    if (this.guestCode) {
      this.sendRemote({
        type: 'ob_bl:ready',
        code: this.guestCode,
        isReady,
      });
    }
  }

  public setBotMode(botMode: BlenderBotMode): void {
    if (!this.myId || !this.hostEngine) return;
    if (this.hostEngine.setBotMode(this.myId, botMode)) {
      this.broadcastHostSnapshot();
    }
  }

  public startRound(): void {
    if (!this.myId || !this.hostEngine) return;
    const res = this.hostEngine.startRound(this.myId);
    if (!res.ok) {
      if (res.error) this.callbacks.onError(res.error);
      return;
    }
    this.broadcastHostSnapshot();
    this.startHostLoop();
  }

  public returnToLobby(): void {
    if (!this.myId || !this.hostEngine) return;
    if (this.hostEngine.returnToLobby(this.myId)) {
      this.stopHostLoop();
      this.broadcastHostSnapshot();
    }
  }

  public tap(clientAngle?: number): void {
    if (!this.myId) return;
    if (this.hostEngine) {
      const ev = this.hostEngine.handleTap(this.myId, clientAngle);
      if (ev) {
        this.broadcastHostEvents([ev]);
        this.broadcastHostSnapshot();
      }
    } else if (this.guestCode) {
      this.sendRemote({
        type: 'ob_bl:tap',
        code: this.guestCode,
        angle: clientAngle,
      });
    }
  }

  private startHostLoop(): void {
    this.stopHostLoop();
    this.hostLastMs = performance.now();
    this.hostTickTimer = window.setInterval(() => {
      if (!this.hostEngine) return;
      const now = performance.now();
      const dt = Math.min((now - this.hostLastMs) / 1000, 0.05);
      this.hostLastMs = now;

      const events = this.hostEngine.step(dt);
      if (events.length > 0) {
        this.broadcastHostEvents(events);
      }
      this.broadcastHostSnapshot();

      if (
        this.hostEngine.phase === 'RESULT' ||
        this.hostEngine.phase === 'LOBBY'
      ) {
        this.stopHostLoop();
      }
    }, HOST_TICK_MS);
  }

  private stopHostLoop(): void {
    if (this.hostTickTimer !== null) {
      clearInterval(this.hostTickTimer);
      this.hostTickTimer = null;
    }
  }

  private broadcastHostSnapshot(): void {
    if (!this.hostEngine) return;
    const snapshot = this.hostEngine.getSnapshot();
    this.callbacks.onSnapshot(snapshot);
    this.sendRemote({
      type: 'ob_bl:snapshot',
      code: snapshot.code,
      snapshot,
    });
  }

  private broadcastHostEvents(events: BlenderTapEvent[]): void {
    if (!this.hostEngine || events.length === 0) return;
    this.callbacks.onEvents(events);
    this.sendRemote({
      type: 'ob_bl:events',
      code: this.hostEngine.code,
      events,
    });
  }

  private handleIncoming(senderId: string, rawData: unknown): void {
    if (!this.myId || senderId === this.myId) return;
    if (!rawData || typeof rawData !== 'object') return;
    const msg = rawData as Record<string, unknown>;
    const type = msg.type;
    if (typeof type !== 'string') return;

    // Host handling guest messages
    if (this.hostEngine) {
      if (msg.code !== this.hostEngine.code) return;

      if (type === 'ob_bl:join_req') {
        if (this.hostEngine.phase !== 'LOBBY') {
          this.sendRemote({
            type: 'ob_bl:join_err',
            targetId: senderId,
            message: 'Blender sedang berjalan.',
          });
          return;
        }
        if (this.hostEngine.getHumanCount() >= 4) {
          this.sendRemote({
            type: 'ob_bl:join_err',
            targetId: senderId,
            message: 'Room Blender penuh (maksimal 4 pemain).',
          });
          return;
        }
        const berryId = isBlenderBerryId(msg.berryId) ? msg.berryId : 'chesto';
        const name = typeof msg.name === 'string' ? msg.name : 'Petani';
        this.hostEngine.addPlayer(senderId, name, berryId);
        const snap = this.hostEngine.getSnapshot();
        this.sendRemote({
          type: 'ob_bl:join_ok',
          targetId: senderId,
          snapshot: snap,
        });
        this.broadcastHostSnapshot();
        return;
      }

      if (type === 'ob_bl:leave') {
        if (this.hostEngine.removePlayer(senderId)) {
          this.broadcastHostSnapshot();
        }
        return;
      }

      if (type === 'ob_bl:select_berry' && isBlenderBerryId(msg.berryId)) {
        if (this.hostEngine.setPlayerBerry(senderId, msg.berryId)) {
          this.broadcastHostSnapshot();
        }
        return;
      }

      if (type === 'ob_bl:ready') {
        if (this.hostEngine.setPlayerReady(senderId, Boolean(msg.isReady))) {
          this.broadcastHostSnapshot();
        }
        return;
      }

      if (type === 'ob_bl:tap') {
        const clientAngle =
          typeof msg.angle === 'number' ? msg.angle : undefined;
        const ev = this.hostEngine.handleTap(senderId, clientAngle);
        if (ev) {
          this.broadcastHostEvents([ev]);
          this.broadcastHostSnapshot();
        }
        return;
      }
      return;
    }

    // Guest handling host broadcasts
    if (type === 'ob_bl:join_ok' && msg.targetId === this.myId && msg.snapshot) {
      if (this.guestJoinTimer !== null) {
        clearTimeout(this.guestJoinTimer);
        this.guestJoinTimer = null;
      }
      const snap = msg.snapshot as BlenderSnapshot;
      this.guestCode = snap.code;
      this.callbacks.onJoined(this.myId, snap);
      return;
    }

    if (type === 'ob_bl:join_err' && msg.targetId === this.myId) {
      if (this.guestJoinTimer !== null) {
        clearTimeout(this.guestJoinTimer);
        this.guestJoinTimer = null;
      }
      this.callbacks.onError(
        typeof msg.message === 'string' ? msg.message : 'Gagal bergabung.'
      );
      return;
    }

    if (!this.guestCode || msg.code !== this.guestCode) return;

    if (type === 'ob_bl:snapshot' && msg.snapshot) {
      this.callbacks.onSnapshot(msg.snapshot as BlenderSnapshot);
    } else if (type === 'ob_bl:events' && Array.isArray(msg.events)) {
      this.callbacks.onEvents(msg.events as BlenderTapEvent[]);
    } else if (type === 'ob_bl:closed') {
      this.guestCode = null;
      this.callbacks.onLeft();
      this.callbacks.onError('Host menutup Room Berry Blender.');
    }
  }

  private sendRemote(data: Record<string, unknown>): void {
    if (!isOwlbearAvailable()) return;
    try {
      void OBR.broadcast.sendMessage(OWLBEAR_BLENDER_CHANNEL, data, {
        destination: 'ALL',
      });
    } catch {
      // Ignore broadcast errors
    }
  }
}
