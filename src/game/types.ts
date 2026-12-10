export type RoomPhase =
  | 'LOBBY'
  | 'PREP'
  | 'PLAYING'
  | 'PAUSED'
  | 'VICTORY'
  | 'GAME_OVER';

export type StageLevel = 1 | 2 | 3;

export type ScreenMode =
  | 'CONNECTING'
  | 'HOME_LOBBY'
  | 'ROOM_LOBBY'
  | 'IN_GAME'
  | 'SOLO_GAME';

export type ToolType =
  | 'wailmer_pail'
  | 'harvest_basket'
  | 'garden_rake'
  | 'defender_whistle';

export type BerryType = 'oran' | 'chesto' | 'sitrus';

export type GrowthStage =
  | 'empty'
  | 'seed'
  | 'mature'
  | 'flowering'
  | 'ripe'
  | 'withered';

export type GameOverReason = 'timeout' | 'withered' | null;

export interface OrderCounts {
  oran: number;
  chesto: number;
  sitrus: number;
}

export interface LobbyMember {
  id: string;
  name: string;
  slotIndex: number;
  capColor: string;
  scarfColor: string;
  isHost: boolean;
  isReady: boolean;
}

export interface SpectatorOffer {
  code: string;
  stage: StageLevel;
  playerCount: number;
  maxPlayers: number;
}

export interface RoomInfo {
  code: string;
  phase: RoomPhase;
  stage: StageLevel;
  maxPlayers: number;
  hostId: string;
  members: LobbyMember[];
  spectatorCount?: number;
  targets: OrderCounts;
}

export interface ToolRackState {
  rackId: string;
  toolType: ToolType;
  name: string;
  shortName: string;
  x: number;
  y: number;
  occupiedByPlayerId: string | null;
  occupiedByName: string | null;
  pailWater: number;
  maxPailWater: number;
  basketBerries: BerryType[];
  maxBasketCapacity: number;
}

export interface InteractPrompt {
  x: number;
  y: number;
  label: string;
  accentColor: string;
  kind: 'rack' | 'seed' | 'plot' | 'well' | 'crate' | 'critter' | 'whistle';
}

export interface SkillCheckState {
  rackId: string | null;
  toolType: ToolType | null;
  modifier: number;
  naturalRoll: number | null;
  totalRoll: number | null;
  dc: number;
  rolled: boolean;
  success: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  slotIndex: number;
  capColor: string;
  scarfColor: string;
  x: number;
  y: number;
  facingX: number;
  facingY: number;
  walkPhase: number;
  heldRackId: string | null;
  heldTool: ToolType | null;
  heldSeed: BerryType | null;
  buffedTool: ToolType | null;
  skillCheck: SkillCheckState;
  whistleAnimTimer: number;
  whistleCooldown: number;
  squashTimer: number;
}

export interface BerryPlotState {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  berryType: BerryType | null;
  stage: GrowthStage;
  growthProgress: number;
  ripeBerriesRemaining: number;
  harvestsRemaining: number;
  waterLevel: number;
  needsWater: boolean;
  hasWeeds: boolean;
  vitality: number;
  boostCooldown: number;
  shakeTimer: number;
  hitFlash: number;
  popTimer: number;
}

export type CritterKind =
  | 'wurmple'
  | 'cascoon'
  | 'dustox'
  | 'zigzagoon'
  | 'linoone'
  | 'taillow'
  | 'swellow';

export type CritterState = 'moving' | 'eating' | 'stunned' | 'fleeing';

export type WeatherType = 'sunny' | 'rainy' | 'heatwave';

export interface WildPokemonState {
  id: number;
  kind: CritterKind;
  evolutionLevel: 1 | 2 | 3;
  x: number;
  y: number;
  targetPlotId: number;
  state: CritterState;
  hp: number;
  maxHp: number;
  stunTimer: number;
  walkPhase: number;
  hitFlash: number;
  squash: number;
  facingX: number;
  stolenBerry?: BerryType | null;
}

export interface SpawnTelegraph {
  id: number;
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  kind: CritterKind;
}

export type ParticleKind =
  | 'water'
  | 'leaf'
  | 'sparkle'
  | 'dust'
  | 'star'
  | 'note'
  | 'ring'
  | 'float_text';

export interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius?: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  text?: string;
}

export interface AmbientButterfly {
  x: number;
  y: number;
  baseY: number;
  vx: number;
  phase: number;
  color: string;
}

export interface FxEvent {
  type:
    | 'pickup'
    | 'putdown'
    | 'plant'
    | 'error'
    | 'water'
    | 'refill'
    | 'harvest'
    | 'deliver'
    | 'rake'
    | 'whistle'
    | 'munch'
    | 'alert'
    | 'victory'
    | 'gameover'
    | 'weed'
    | 'wither'
    | 'pump'
    | 'weather'
    | 'evolve'
    | 'dice_success'
    | 'dice_fail';
  playerId?: string;
  x?: number;
  y?: number;
  text?: string;
  color?: string;
  particleKind?: ParticleKind;
  count?: number;
  repelled?: boolean;
  crateBounce?: boolean;
  wellRipple?: boolean;
  wellPump?: boolean;
  shake?: number;
  weather?: WeatherType;
  critterKind?: CritterKind;
  deliveredCounts?: OrderCounts;
}

export interface WorldSnapshot {
  phase: RoomPhase;
  stage: StageLevel;
  timeRemaining: number;
  totalDuration: number;
  weather: WeatherType;
  weatherTimer: number;
  delivered: OrderCounts;
  targets: OrderCounts;
  crittersRepelled: number;
  wellWater: number;
  maxWellWater: number;
  gameOverReason: GameOverReason;
  players: PlayerState[];
  racks: ToolRackState[];
  plots: BerryPlotState[];
  critters: WildPokemonState[];
  telegraphs: SpawnTelegraph[];
}
