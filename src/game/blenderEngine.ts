export type BlenderFlavor = 'spicy' | 'dry' | 'sweet' | 'bitter' | 'sour';

export type BlenderBerryId = 'cheri' | 'chesto' | 'rawst' | 'aspear';

export type BlenderPhase = 'LOBBY' | 'COUNTDOWN' | 'PLAYING' | 'RESULT';

export type BlenderBotMode = 'random' | 'same_as_host';

export interface BlenderBerryDef {
  id: BlenderBerryId;
  name: string;
  flavor: BlenderFlavor;
  flavorLabel: string;
  colorName: string;
  hex: string;
  lightHex: string;
  darkHex: string;
  strength: number;
}

export interface BlenderResult {
  blockName: string;
  blockColors: string[];
  level: number;
  flavors: Record<BlenderFlavor, number>;
  berries: string[];
  maxRpm: number;
  hits: number;
  perfects: number;
  misses: number;
}

export interface BlenderSeatSnapshot {
  slotIndex: 0 | 1 | 2 | 3;
  playerId: string | null;
  name: string;
  isBot: boolean;
  isHost: boolean;
  isReady: boolean;
  berryId: BlenderBerryId;
  hits: number;
  perfects: number;
  misses: number;
}

export interface BlenderTapEvent {
  seq: number;
  slotIndex: 0 | 1 | 2 | 3;
  kind: 'perfect' | 'good' | 'miss' | 'missed_pass';
  rpmAfter: number;
}

export interface BlenderSnapshot {
  code: string;
  mode: 'solo' | 'ws' | 'owlbear';
  hostId: string;
  phase: BlenderPhase;
  botMode: BlenderBotMode;
  countdownLeft: number;
  timeLeft: number;
  rpm: number;
  maxRpm: number;
  angle: number;
  swirlAngle: number;
  seats: BlenderSeatSnapshot[];
  result: BlenderResult | null;
  serverNowMs: number;
}

export const BLENDER_BERRIES: BlenderBerryDef[] = [
  {
    id: 'cheri',
    name: 'Cheri',
    flavor: 'spicy',
    flavorLabel: 'Pedas',
    colorName: 'Red',
    hex: '#EF4444',
    lightHex: '#FCA5A5',
    darkHex: '#991B1B',
    strength: 10,
  },
  {
    id: 'chesto',
    name: 'Chesto',
    flavor: 'dry',
    flavorLabel: 'Kering',
    colorName: 'Blue',
    hex: '#5358B5',
    lightHex: '#969BF2',
    darkHex: '#32367A',
    strength: 10,
  },
  {
    id: 'rawst',
    name: 'Rawst',
    flavor: 'bitter',
    flavorLabel: 'Pahit',
    colorName: 'Green',
    hex: '#22C55E',
    lightHex: '#86EFAC',
    darkHex: '#166534',
    strength: 10,
  },
  {
    id: 'aspear',
    name: 'Aspear',
    flavor: 'sour',
    flavorLabel: 'Asam',
    colorName: 'Yellow',
    hex: '#EAB308',
    lightHex: '#FDE047',
    darkHex: '#A16207',
    strength: 10,
  },
];

export const BLENDER_BERRY_MAP: Record<BlenderBerryId, BlenderBerryDef> = {
  cheri: BLENDER_BERRIES[0],
  chesto: BLENDER_BERRIES[1],
  rawst: BLENDER_BERRIES[2],
  aspear: BLENDER_BERRIES[3],
};

const FLAVOR_META: Record<BlenderFlavor, { colorName: string; hex: string }> = {
  spicy: { colorName: 'Red', hex: '#EF4444' },
  dry: { colorName: 'Blue', hex: '#5358B5' },
  sweet: { colorName: 'Pink', hex: '#EC4899' },
  bitter: { colorName: 'Green', hex: '#22C55E' },
  sour: { colorName: 'Yellow', hex: '#EAB308' },
};

const FLAVOR_ORDER: BlenderFlavor[] = ['spicy', 'dry', 'sweet', 'bitter', 'sour'];

// 4 diagonal pod corners matching Pokémon Emerald Berry Blender UI:
// 0 = Top-Left, 1 = Top-Right, 2 = Bottom-Left, 3 = Bottom-Right
export const BLENDER_SLOT_ANGLES: [number, number, number, number] = [
  (5 * Math.PI) / 4,
  (7 * Math.PI) / 4,
  (3 * Math.PI) / 4,
  Math.PI / 4,
];

export const BLENDER_SLOT_LABELS: [string, string, string, string] = [
  'Kiri Atas',
  'Kanan Atas',
  'Kiri Bawah',
  'Kanan Bawah',
];

export const BLENDER_ROUND_SECONDS = 30;
export const BLENDER_COUNTDOWN_SECONDS = 3;
export const BLENDER_INITIAL_RPM = 40;
export const BLENDER_MAX_RPM = 360;
export const BLENDER_GOOD_HALF_WIDTH = 0.42;
export const BLENDER_PERFECT_HALF_WIDTH = 0.15;

export function isBlenderBerryId(val: unknown): val is BlenderBerryId {
  return (
    val === 'cheri' ||
    val === 'chesto' ||
    val === 'rawst' ||
    val === 'aspear'
  );
}

export function getBlenderAngularSpeed(rpm: number): number {
  return 1.6 + rpm * 0.012;
}

export function signedBlenderAngleDiff(angle: number, target: number): number {
  let d = (angle - target) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function sanitizeBlenderName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 12);
  return cleaned.length > 0 ? cleaned : 'Petani';
}

function pickRandomBerryId(): BlenderBerryId {
  return BLENDER_BERRIES[Math.floor(Math.random() * BLENDER_BERRIES.length)].id;
}

export function computePokeblockFromSeats(
  seats: BlenderSeatSnapshot[],
  maxRpm: number
): BlenderResult {
  const flavors: Record<BlenderFlavor, number> = {
    spicy: 0,
    dry: 0,
    sweet: 0,
    bitter: 0,
    sour: 0,
  };

  let totalHits = 0;
  let totalPerfects = 0;
  let totalMisses = 0;

  for (const s of seats) {
    const berry = BLENDER_BERRY_MAP[s.berryId] ?? BLENDER_BERRIES[0];
    flavors[berry.flavor] += berry.strength;
    if (!s.isBot) {
      totalHits += s.hits;
      totalPerfects += s.perfects;
      totalMisses += s.misses;
    }
  }

  const activeFlavors = FLAVOR_ORDER.filter((f) => flavors[f] > 0).sort(
    (a, b) => flavors[b] - flavors[a]
  );

  let blockName = 'Gray';
  let blockColors: string[] = ['#9CA3AF'];

  if (activeFlavors.length === 1) {
    const f = activeFlavors[0];
    blockName = FLAVOR_META[f].colorName;
    blockColors = [FLAVOR_META[f].hex];
  } else if (activeFlavors.length === 2) {
    const f1 = activeFlavors[0];
    const f2 = activeFlavors[1];
    blockName = `Campuran ${FLAVOR_META[f1].colorName}/${FLAVOR_META[f2].colorName}`;
    blockColors = [FLAVOR_META[f1].hex, FLAVOR_META[f2].hex];
  } else {
    blockName = 'Gray';
    blockColors = ['#9CA3AF'];
  }

  const totalFlavor = FLAVOR_ORDER.reduce((sum, f) => sum + flavors[f], 0);
  const rawBase = Math.round(
    totalFlavor * 0.5 + maxRpm * 0.25 + totalHits * 0.5 - totalMisses
  );
  const adjusted =
    activeFlavors.length >= 3 ? Math.round(rawBase * 0.5) : rawBase;
  const level = clamp(adjusted, 2, 99);

  return {
    blockName,
    blockColors,
    level,
    flavors,
    berries: seats.map((s) => BLENDER_BERRY_MAP[s.berryId].name),
    maxRpm: Math.round(maxRpm),
    hits: totalHits,
    perfects: totalPerfects,
    misses: totalMisses,
  };
}

interface InternalSeat extends BlenderSeatSnapshot {
  inZone: boolean;
  passResolved: boolean;
}

export class ServerBlenderEngine {
  public code: string;
  public mode: 'solo' | 'ws' | 'owlbear';
  public hostId: string;
  public phase: BlenderPhase = 'LOBBY';
  public botMode: BlenderBotMode = 'random';
  public countdownLeft = BLENDER_COUNTDOWN_SECONDS;
  public timeLeft = BLENDER_ROUND_SECONDS;
  public rpm = BLENDER_INITIAL_RPM;
  public maxRpm = BLENDER_INITIAL_RPM;
  public angle = (3 * Math.PI) / 2;
  public swirlAngle = 0;
  public result: BlenderResult | null = null;

  private seats: [InternalSeat, InternalSeat, InternalSeat, InternalSeat];
  private nextEventSeq = 1;
  private pendingEvents: BlenderTapEvent[] = [];

  constructor(
    code: string,
    mode: 'solo' | 'ws' | 'owlbear',
    hostId: string,
    hostName: string,
    hostBerry: BlenderBerryId = 'cheri',
    botMode: BlenderBotMode = 'random'
  ) {
    this.code = code;
    this.mode = mode;
    this.hostId = hostId;
    this.botMode = botMode;

    const makeBotSeat = (slotIndex: 0 | 1 | 2 | 3, botNum: number): InternalSeat => ({
      slotIndex,
      playerId: null,
      name: `BOT ${botNum}`,
      isBot: true,
      isHost: false,
      isReady: true,
      berryId: botMode === 'same_as_host' ? hostBerry : pickRandomBerryId(),
      hits: 0,
      perfects: 0,
      misses: 0,
      inZone: false,
      passResolved: false,
    });

    this.seats = [
      {
        slotIndex: 0,
        playerId: hostId,
        name: sanitizeBlenderName(hostName),
        isBot: false,
        isHost: true,
        isReady: true,
        berryId: hostBerry,
        hits: 0,
        perfects: 0,
        misses: 0,
        inZone: false,
        passResolved: false,
      },
      makeBotSeat(1, 1),
      makeBotSeat(2, 2),
      makeBotSeat(3, 3),
    ];
  }

  public getHumanCount(): number {
    return this.seats.filter((s) => !s.isBot && s.playerId !== null).length;
  }

  public addPlayer(
    playerId: string,
    rawName: string,
    berryId: BlenderBerryId = 'chesto'
  ): boolean {
    if (this.phase !== 'LOBBY') return false;
    if (this.seats.some((s) => s.playerId === playerId)) return true;
    const emptySeat = this.seats.find((s) => s.isBot);
    if (!emptySeat) return false;

    emptySeat.playerId = playerId;
    emptySeat.name = sanitizeBlenderName(rawName);
    emptySeat.isBot = false;
    emptySeat.isHost = false;
    emptySeat.isReady = false;
    emptySeat.berryId = berryId;
    emptySeat.hits = 0;
    emptySeat.perfects = 0;
    emptySeat.misses = 0;
    return true;
  }

  public removePlayer(playerId: string): boolean {
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return false;

    const wasHost = seat.isHost;
    seat.playerId = null;
    seat.isBot = true;
    seat.isHost = false;
    seat.isReady = true;
    seat.name = `BOT ${seat.slotIndex === 0 ? 4 : seat.slotIndex}`;
    seat.berryId =
      this.botMode === 'same_as_host'
        ? this.getHostBerry()
        : pickRandomBerryId();
    seat.hits = 0;
    seat.perfects = 0;
    seat.misses = 0;

    if (wasHost) {
      const nextHuman = this.seats.find((s) => !s.isBot && s.playerId !== null);
      if (nextHuman && nextHuman.playerId) {
        nextHuman.isHost = true;
        nextHuman.isReady = true;
        this.hostId = nextHuman.playerId;
      }
    }
    this.relabelBots();
    return true;
  }

  private getHostBerry(): BlenderBerryId {
    return this.seats.find((s) => s.isHost)?.berryId ?? 'cheri';
  }

  private relabelBots(): void {
    let botIdx = 1;
    for (const seat of this.seats) {
      if (seat.isBot) {
        seat.name = `BOT ${botIdx++}`;
      }
    }
  }

  public setPlayerBerry(playerId: string, berryId: BlenderBerryId): boolean {
    if (this.phase !== 'LOBBY') return false;
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) return false;
    seat.berryId = berryId;
    if (seat.isHost && this.botMode === 'same_as_host') {
      for (const s of this.seats) {
        if (s.isBot) s.berryId = berryId;
      }
    }
    return true;
  }

  public setPlayerReady(playerId: string, ready: boolean): boolean {
    if (this.phase !== 'LOBBY') return false;
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat || seat.isHost) return false;
    seat.isReady = ready;
    return true;
  }

  public setBotMode(playerId: string, botMode: BlenderBotMode): boolean {
    if (this.phase !== 'LOBBY' || playerId !== this.hostId) return false;
    this.botMode = botMode;
    const hostBerry = this.getHostBerry();
    for (const s of this.seats) {
      if (s.isBot) {
        s.berryId =
          botMode === 'same_as_host' ? hostBerry : pickRandomBerryId();
      }
    }
    return true;
  }

  public areGuestsReady(): boolean {
    return this.seats
      .filter((s) => !s.isBot && !s.isHost)
      .every((s) => s.isReady);
  }

  public startRound(requesterId: string): { ok: boolean; error?: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Hanya host yang bisa memulai Blender.' };
    }
    if (this.phase !== 'LOBBY' && this.phase !== 'RESULT') {
      return { ok: false };
    }
    if (this.phase === 'LOBBY' && !this.areGuestsReady()) {
      return {
        ok: false,
        error: 'Semua pemain yang bergabung wajib menekan Siap dulu.',
      };
    }

    const hostBerry = this.getHostBerry();
    for (const s of this.seats) {
      s.hits = 0;
      s.perfects = 0;
      s.misses = 0;
      s.inZone = false;
      s.passResolved = false;
      if (s.isBot && this.botMode === 'same_as_host') {
        s.berryId = hostBerry;
      }
    }

    this.phase = 'COUNTDOWN';
    this.countdownLeft = BLENDER_COUNTDOWN_SECONDS;
    this.timeLeft = BLENDER_ROUND_SECONDS;
    this.rpm = BLENDER_INITIAL_RPM;
    this.maxRpm = BLENDER_INITIAL_RPM;
    this.angle = (3 * Math.PI) / 2;
    this.swirlAngle = 0;
    this.result = null;
    this.pendingEvents = [];
    return { ok: true };
  }

  public returnToLobby(requesterId: string): boolean {
    if (requesterId !== this.hostId) return false;
    this.phase = 'LOBBY';
    this.result = null;
    this.pendingEvents = [];
    for (const s of this.seats) {
      s.hits = 0;
      s.perfects = 0;
      s.misses = 0;
      s.inZone = false;
      s.passResolved = false;
      if (!s.isBot) {
        s.isReady = s.isHost;
      }
    }
    return true;
  }

  public handleTap(
    playerId: string,
    clientAngle?: number
  ): BlenderTapEvent | null {
    if (this.phase !== 'PLAYING') return null;
    const seat = this.seats.find((s) => s.playerId === playerId && !s.isBot);
    if (!seat) return null;

    const targetAngle = BLENDER_SLOT_ANGLES[seat.slotIndex];
    let evalAngle = this.angle;
    if (
      typeof clientAngle === 'number' &&
      Number.isFinite(clientAngle) &&
      Math.abs(signedBlenderAngleDiff(clientAngle, this.angle)) <= 0.65
    ) {
      evalAngle = clientAngle;
    }

    const diff = Math.abs(signedBlenderAngleDiff(evalAngle, targetAngle));
    const insideZone = diff <= BLENDER_GOOD_HALF_WIDTH;

    let kind: BlenderTapEvent['kind'];
    if (insideZone && !seat.passResolved) {
      seat.passResolved = true;
      if (diff <= BLENDER_PERFECT_HALF_WIDTH) {
        this.rpm = clamp(this.rpm + 22, 0, BLENDER_MAX_RPM);
        this.maxRpm = Math.max(this.maxRpm, this.rpm);
        seat.hits += 1;
        seat.perfects += 1;
        kind = 'perfect';
      } else {
        this.rpm = clamp(this.rpm + 12, 0, BLENDER_MAX_RPM);
        this.maxRpm = Math.max(this.maxRpm, this.rpm);
        seat.hits += 1;
        kind = 'good';
      }
    } else {
      this.rpm = clamp(this.rpm - 10, 0, BLENDER_MAX_RPM);
      seat.misses += 1;
      kind = 'miss';
    }

    const ev: BlenderTapEvent = {
      seq: this.nextEventSeq++,
      slotIndex: seat.slotIndex,
      kind,
      rpmAfter: Math.round(this.rpm),
    };
    this.pendingEvents.push(ev);
    return ev;
  }

  public step(dt: number): BlenderTapEvent[] {
    if (this.phase === 'COUNTDOWN') {
      this.countdownLeft = Math.max(0, this.countdownLeft - dt);
      if (this.countdownLeft <= 0) {
        this.phase = 'PLAYING';
      }
      return this.flushEvents();
    }

    if (this.phase !== 'PLAYING') {
      return this.flushEvents();
    }

    this.timeLeft = Math.max(0, this.timeLeft - dt);

    // Natural decay: (rpm * 0.15 + 2) per second
    this.rpm = clamp(
      this.rpm - (this.rpm * 0.15 + 2) * dt,
      0,
      BLENDER_MAX_RPM
    );

    const angVel = getBlenderAngularSpeed(this.rpm);
    this.angle = (this.angle + angVel * dt) % (Math.PI * 2);
    this.swirlAngle =
      (this.swirlAngle + (0.65 + this.rpm * 0.01) * dt) % (Math.PI * 2);

    for (const seat of this.seats) {
      const targetAngle = BLENDER_SLOT_ANGLES[seat.slotIndex];
      const signedDiff = signedBlenderAngleDiff(this.angle, targetAngle);
      const inZoneNow = Math.abs(signedDiff) <= BLENDER_GOOD_HALF_WIDTH;

      if (!seat.inZone && inZoneNow) {
        seat.inZone = true;
        seat.passResolved = false;
      }

      // Bots trigger cleanly as the arrow sweeps across the center of their corner pod
      if (
        seat.isBot &&
        seat.inZone &&
        !seat.passResolved &&
        signedDiff >= 0
      ) {
        seat.passResolved = true;
        if (Math.random() < 0.85) {
          this.rpm = clamp(this.rpm + 8, 0, BLENDER_MAX_RPM);
          this.maxRpm = Math.max(this.maxRpm, this.rpm);
          seat.hits += 1;
          const botKind = Math.random() < 0.42 ? 'perfect' : 'good';
          if (botKind === 'perfect') seat.perfects += 1;
          this.pendingEvents.push({
            seq: this.nextEventSeq++,
            slotIndex: seat.slotIndex,
            kind: botKind,
            rpmAfter: Math.round(this.rpm),
          });
        } else {
          seat.misses += 1;
          this.pendingEvents.push({
            seq: this.nextEventSeq++,
            slotIndex: seat.slotIndex,
            kind: 'miss',
            rpmAfter: Math.round(this.rpm),
          });
        }
      }

      if (seat.inZone && !inZoneNow) {
        seat.inZone = false;
        if (!seat.passResolved && !seat.isBot) {
          this.rpm = clamp(this.rpm - 14, 0, BLENDER_MAX_RPM);
          seat.misses += 1;
          this.pendingEvents.push({
            seq: this.nextEventSeq++,
            slotIndex: seat.slotIndex,
            kind: 'missed_pass',
            rpmAfter: Math.round(this.rpm),
          });
        }
        seat.passResolved = false;
      }
    }

    if (this.timeLeft <= 0) {
      this.phase = 'RESULT';
      this.result = computePokeblockFromSeats(this.seats, this.maxRpm);
    }

    return this.flushEvents();
  }

  private flushEvents(): BlenderTapEvent[] {
    if (this.pendingEvents.length === 0) return [];
    const out = this.pendingEvents;
    this.pendingEvents = [];
    return out;
  }

  public getSnapshot(): BlenderSnapshot {
    return {
      code: this.code,
      mode: this.mode,
      hostId: this.hostId,
      phase: this.phase,
      botMode: this.botMode,
      countdownLeft: Math.round(this.countdownLeft * 100) / 100,
      timeLeft: Math.round(this.timeLeft * 100) / 100,
      rpm: Math.round(this.rpm * 100) / 100,
      maxRpm: Math.round(this.maxRpm * 100) / 100,
      angle: this.angle,
      swirlAngle: this.swirlAngle,
      seats: this.seats.map((s) => ({
        slotIndex: s.slotIndex,
        playerId: s.playerId,
        name: s.name,
        isBot: s.isBot,
        isHost: s.isHost,
        isReady: s.isReady,
        berryId: s.berryId,
        hits: s.hits,
        perfects: s.perfects,
        misses: s.misses,
      })),
      result: this.result,
      serverNowMs: Date.now(),
    };
  }
}
