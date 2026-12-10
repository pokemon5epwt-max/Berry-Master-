import { soundManager } from './audio.ts';
import {
  BERRY_META,
  DAY_DURATION_SECONDS,
  DELIVERY_CRATE_POS,
  INTERACT_RANGE_CRATE,
  INTERACT_RANGE_PLOT,
  INTERACT_RANGE_RACK,
  INTERACT_RANGE_SEED,
  INTERACT_RANGE_WELL,
  PLOT_BERRY_LAYOUT,
  PLOT_COLS_X,
  PLOT_ROWS_Y,
  SEED_BAG_STATIONS,
  TOOL_CONFIG,
  WATER_WELL_POS,
  WELL_INITIAL_WATER,
  WELL_MAX_WATER,
  WHISTLE_BUFF_RANGE,
  WHISTLE_REPEL_RANGE,
  WORLD_WIDTH,
  getOrderTargets,
  getRackDefinitions,
} from './constants.ts';
import type {
  AmbientButterfly,
  BerryPlotState,
  FxEvent,
  GrowthStage,
  InteractPrompt,
  Particle,
  PlayerState,
  SpawnTelegraph,
  ToolRackState,
  WildPokemonState,
  WorldSnapshot,
} from './types.ts';

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export interface WeatherParticle {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
}

export class ClientWorldView {
  public snapshot: WorldSnapshot;
  public renderPlayers = new Map<string, PlayerState>();
  public renderCritters = new Map<number, WildPokemonState>();
  private playerMotion = new Map<
    string,
    { lastSnapX: number; lastSnapY: number; vx: number; vy: number; lead: number }
  >();
  private critterMotion = new Map<
    number,
    { lastSnapX: number; lastSnapY: number; vx: number; vy: number; lead: number }
  >();
  private lastSnapshotMs = 0;
  private snapshotIntervalSec = 0.05;
  public particles: Particle[] = [];
  public butterflies: AmbientButterfly[] = [];
  public weatherParticles: WeatherParticle[] = [];

  public worldClock = 0;
  public shakeTimer = 0;
  public shakeIntensity = 0;
  public crateBounceTimer = 0;
  public wellRippleTimer = 0;
  public wellPumpTimer = 0;
  public berryMasterSpeech: string | null = null;
  public berryMasterSpeechTimer = 0;
  public berryMasterCheerTimer = 0;
  public localPrompt: InteractPrompt | null = null;

  constructor() {
    this.snapshot = this.createPreviewSnapshot();
    this.initButterflies();
    this.initWeatherParticles();
  }

  private initWeatherParticles(): void {
    this.weatherParticles = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 97) % WORLD_WIDTH,
      y: (i * 61) % 760,
      speed: 360 + (i % 5) * 42,
      len: 12 + (i % 4) * 5,
      alpha: 0.35 + (i % 4) * 0.12,
    }));
  }

  private initButterflies(): void {
    const colors = ['#FFF2A6', '#FFD1DC', '#BEE9FF', '#E5D4FF'];
    this.butterflies = Array.from({ length: 7 }, (_, i) => {
      const y = 155 + i * 86;
      return {
        x: 320 + ((i * 185) % 700),
        y,
        baseY: y,
        vx: (i % 2 === 0 ? 1 : -1) * (18 + (i % 3) * 7),
        phase: i * 1.4,
        color: colors[i % colors.length],
      };
    });
  }

  public createPreviewSnapshot(): WorldSnapshot {
    const rackDefs = getRackDefinitions(4);
    const racks: ToolRackState[] = rackDefs.map((def) => ({
      rackId: def.rackId,
      toolType: def.toolType,
      name: TOOL_CONFIG[def.toolType].name,
      shortName: TOOL_CONFIG[def.toolType].shortName,
      x: def.x,
      y: def.y,
      occupiedByPlayerId: null,
      occupiedByName: null,
      pailWater: 5,
      maxPailWater: 5,
      basketBerries: [],
      maxBasketCapacity: 3,
    }));

    const previewStages: GrowthStage[] = [
      'ripe',
      'flowering',
      'ripe',
      'flowering',
      'ripe',
      'mature',
      'flowering',
      'ripe',
      'mature',
    ];

    const plots: BerryPlotState[] = [];
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const idx = row * 3 + col;
        const stage = previewStages[idx];
        plots.push({
          id: idx,
          row,
          col,
          x: PLOT_COLS_X[col],
          y: PLOT_ROWS_Y[row],
          berryType: PLOT_BERRY_LAYOUT[idx],
          stage,
          growthProgress: 0.7,
          ripeBerriesRemaining: stage === 'ripe' ? ((idx % 3) + 1) : 0,
          harvestsRemaining: 3,
          waterLevel: 0.85,
          needsWater: false,
          hasWeeds: false,
          vitality: 100,
          boostCooldown: 0,
          shakeTimer: 0,
          hitFlash: 0,
          popTimer: 0,
        });
      }
    }

    return {
      phase: 'LOBBY',
      stage: 1,
      timeRemaining: DAY_DURATION_SECONDS,
      totalDuration: DAY_DURATION_SECONDS,
      weather: 'sunny',
      weatherTimer: 28,
      delivered: { oran: 0, chesto: 0, sitrus: 0 },
      targets: getOrderTargets(4, 1),
      crittersRepelled: 0,
      wellWater: WELL_INITIAL_WATER,
      maxWellWater: WELL_MAX_WATER,
      gameOverReason: null,
      players: [],
      racks,
      plots,
      critters: [],
      telegraphs: [],
    };
  }

  public resetToPreview(): void {
    this.snapshot = this.createPreviewSnapshot();
    this.renderPlayers.clear();
    this.renderCritters.clear();
    this.playerMotion.clear();
    this.critterMotion.clear();
    this.lastSnapshotMs = 0;
    this.snapshotIntervalSec = 0.05;
    this.particles = [];
    this.berryMasterSpeech = null;
    this.berryMasterSpeechTimer = 0;
    this.berryMasterCheerTimer = 0;
    this.localPrompt = null;
  }

  public applyServerSnapshot(next: WorldSnapshot): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const rawInterval =
      this.lastSnapshotMs > 0 ? (nowMs - this.lastSnapshotMs) / 1000 : 0.05;
    this.lastSnapshotMs = nowMs;
    if (rawInterval >= 0.008 && rawInterval <= 0.35) {
      this.snapshotIntervalSec = this.snapshotIntervalSec * 0.65 + rawInterval * 0.35;
    }
    const velDt = Math.max(0.016, Math.min(0.28, rawInterval));

    const prevPhase = this.snapshot.phase;
    this.snapshot = next;
    if (
      (prevPhase === 'LOBBY' || prevPhase === 'PREP') &&
      next.phase === 'PLAYING' &&
      !this.berryMasterSpeech
    ) {
      this.setBerryMasterSpeech('Ayo isi Peti Setoran sebelum senja!', 3.2);
    }

    // Sync player map
    const activePlayerIds = new Set(next.players.map((p) => p.id));
    for (const id of this.renderPlayers.keys()) {
      if (!activePlayerIds.has(id)) {
        this.renderPlayers.delete(id);
        this.playerMotion.delete(id);
      }
    }
    for (const p of next.players) {
      const existing = this.renderPlayers.get(p.id);
      if (!existing) {
        this.renderPlayers.set(p.id, { ...p, skillCheck: { ...p.skillCheck } });
        this.playerMotion.set(p.id, {
          lastSnapX: p.x,
          lastSnapY: p.y,
          vx: 0,
          vy: 0,
          lead: 0,
        });
      } else {
        const motion = this.playerMotion.get(p.id);
        if (motion) {
          const jump = Math.hypot(p.x - motion.lastSnapX, p.y - motion.lastSnapY);
          if (jump > 140 || velDt >= 0.28) {
            motion.vx = 0;
            motion.vy = 0;
          } else {
            const vx = (p.x - motion.lastSnapX) / velDt;
            const vy = (p.y - motion.lastSnapY) / velDt;
            const spd = Math.hypot(vx, vy);
            if (spd > 340) {
              const s = 340 / spd;
              motion.vx = vx * s;
              motion.vy = vy * s;
            } else {
              motion.vx = vx;
              motion.vy = vy;
            }
          }
          motion.lastSnapX = p.x;
          motion.lastSnapY = p.y;
          motion.lead = 0;
        }
        existing.facingX = p.facingX;
        existing.facingY = p.facingY;
        existing.walkPhase = p.walkPhase;
        existing.heldRackId = p.heldRackId;
        existing.heldTool = p.heldTool;
        existing.heldSeed = p.heldSeed;
        existing.buffedTool = p.buffedTool;
        existing.skillCheck = { ...p.skillCheck };
        existing.whistleAnimTimer = p.whistleAnimTimer;
        existing.whistleCooldown = p.whistleCooldown;
        existing.squashTimer = p.squashTimer;
        existing.name = p.name;
        existing.capColor = p.capColor;
        existing.scarfColor = p.scarfColor;
      }
    }

    // Sync critters map
    const activeCritterIds = new Set(next.critters.map((c) => c.id));
    for (const id of this.renderCritters.keys()) {
      if (!activeCritterIds.has(id)) {
        this.renderCritters.delete(id);
        this.critterMotion.delete(id);
      }
    }
    for (const c of next.critters) {
      const existing = this.renderCritters.get(c.id);
      if (!existing) {
        this.renderCritters.set(c.id, { ...c });
        this.critterMotion.set(c.id, {
          lastSnapX: c.x,
          lastSnapY: c.y,
          vx: 0,
          vy: 0,
          lead: 0,
        });
      } else {
        const motion = this.critterMotion.get(c.id);
        if (motion) {
          const jump = Math.hypot(c.x - motion.lastSnapX, c.y - motion.lastSnapY);
          if (jump > 140 || velDt >= 0.28) {
            motion.vx = 0;
            motion.vy = 0;
          } else {
            motion.vx = Math.max(-260, Math.min(260, (c.x - motion.lastSnapX) / velDt));
            motion.vy = Math.max(-260, Math.min(260, (c.y - motion.lastSnapY) / velDt));
          }
          motion.lastSnapX = c.x;
          motion.lastSnapY = c.y;
          motion.lead = 0;
        }
        existing.kind = c.kind;
        existing.evolutionLevel = c.evolutionLevel;
        existing.targetPlotId = c.targetPlotId;
        existing.state = c.state;
        existing.hp = c.hp;
        existing.maxHp = c.maxHp;
        existing.stunTimer = c.stunTimer;
        existing.walkPhase = c.walkPhase;
        existing.hitFlash = c.hitFlash;
        existing.squash = c.squash;
        existing.facingX = c.facingX;
        existing.stolenBerry = c.stolenBerry ?? null;
      }
    }
  }

  public applyFxEvents(events: FxEvent[]): void {
    for (const ev of events) {
      // Sound effects
      if (ev.type === 'pickup') soundManager.playPickup();
      else if (ev.type === 'putdown') soundManager.playPutdown();
      else if (ev.type === 'error') soundManager.playError();
      else if (ev.type === 'water' && (ev.count ?? 0) > 0) soundManager.playWater();
      else if (ev.type === 'refill') soundManager.playRefill();
      else if (ev.type === 'pump') soundManager.playPump();
      else if (ev.type === 'harvest' && ev.text) soundManager.playHarvest();
      else if (ev.type === 'deliver') {
        soundManager.playDeliver();
        soundManager.playBerryMasterCheer();
        this.triggerBerryMasterDeliverReaction(ev);
      } else if (ev.type === 'rake') soundManager.playRake();
      else if (ev.type === 'plant') soundManager.playPlant();
      else if (ev.type === 'whistle' && ev.particleKind === undefined) {
        soundManager.playWhistle(Boolean(ev.repelled));
      } else if (ev.type === 'munch') soundManager.playCritterMunch();
      else if (ev.type === 'evolve') soundManager.playCritterEvolve();
      else if (ev.type === 'weather' && ev.weather) {
        soundManager.playWeatherChange(ev.weather);
        if (ev.weather === 'rainy') {
          this.setBerryMasterSpeech('Hujan turun! Tanah basah & sumur terisi!', 2.8);
        } else if (ev.weather === 'heatwave') {
          this.setBerryMasterSpeech('Panas terik! Awas tanah cepat kering!', 2.8);
        } else {
          this.setBerryMasterSpeech('Langit cerah kembali! Ayo semangat!', 2.6);
        }
      } else if (ev.type === 'victory') {
        soundManager.playVictory();
        this.setBerryMasterSpeech('Terima kasih! Panen Berry luar biasa!', 4);
        this.berryMasterCheerTimer = 2.0;
      } else if (ev.type === 'gameover') soundManager.playGameOver();
      else if (ev.type === 'dice_success') soundManager.playDiceSuccess();
      else if (ev.type === 'dice_fail') soundManager.playDiceFail();

      if (ev.crateBounce) {
        this.crateBounceTimer = 0.35;
      }
      if (ev.wellRipple) {
        this.wellRippleTimer = 0.7;
      }
      if (ev.wellPump) {
        this.wellPumpTimer = 0.4;
      }
      if (ev.shake) {
        this.shakeTimer = 0.2;
        this.shakeIntensity = ev.shake;
      }

      if (ev.type === 'whistle' && ev.x !== undefined && ev.y !== undefined && !ev.particleKind) {
        const whistleOwner = ev.playerId
          ? this.renderPlayers.get(ev.playerId)
          : undefined;
        const maxRingRadius =
          whistleOwner?.buffedTool === 'defender_whistle'
            ? WHISTLE_BUFF_RANGE
            : WHISTLE_REPEL_RANGE;
        this.particles.push({
          kind: 'ring',
          x: ev.x,
          y: ev.y,
          vx: 0,
          vy: 0,
          radius: 18,
          maxRadius: maxRingRadius,
          color: '#F4A261',
          alpha: 0.9,
          life: 0,
          maxLife: 0.38,
        });
        this.spawnBurst(ev.x, ev.y - 18, 'note', 4, '#E76F51');
      }

      if (
        ev.particleKind &&
        ev.x !== undefined &&
        ev.y !== undefined &&
        (ev.count ?? 0) > 0
      ) {
        this.spawnBurst(
          ev.x,
          ev.y,
          ev.particleKind,
          ev.count!,
          ev.color ?? '#FFD166'
        );
      }

      if (ev.text && ev.x !== undefined && ev.y !== undefined) {
        this.particles.push({
          kind: 'float_text',
          x: ev.x,
          y: ev.y - 12,
          vx: 0,
          vy: -36,
          radius: 14,
          color: ev.color ?? '#42332A',
          alpha: 1,
          life: 0,
          maxLife: 1.05,
          text: ev.text,
        });
      }
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    kind: Particle['kind'],
    count: number,
    color: string
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = 35 + Math.random() * 85;
      this.particles.push({
        kind,
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (kind === 'water' || kind === 'sparkle' ? 28 : 15),
        radius: kind === 'star' ? 5.5 : 3.5 + Math.random() * 2.5,
        color,
        alpha: 1,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
      });
    }
  }

  private setBerryMasterSpeech(text: string, duration = 2.6): void {
    this.berryMasterSpeech = text;
    this.berryMasterSpeechTimer = duration;
  }

  private triggerBerryMasterDeliverReaction(ev: FxEvent): void {
    this.berryMasterCheerTimer = 1.4;
    const c = ev.deliveredCounts;
    const totalBatch = c ? c.oran + c.chesto + c.sitrus : 1;

    const remOran = Math.max(0, this.snapshot.targets.oran - this.snapshot.delivered.oran);
    const remChesto = Math.max(0, this.snapshot.targets.chesto - this.snapshot.delivered.chesto);
    const remSitrus = Math.max(0, this.snapshot.targets.sitrus - this.snapshot.delivered.sitrus);
    const totalRem = remOran + remChesto + remSitrus;

    if (totalRem > 0 && totalRem <= 3) {
      this.setBerryMasterSpeech(`Tinggal ${totalRem} Berry lagi! Semangat!`, 2.8);
      return;
    }

    if (totalBatch >= 3) {
      const praises = [
        'Wah, keranjang penuh! Hebat sekali!',
        'Segar sekali! Panen bertiga mantap!',
      ];
      this.setBerryMasterSpeech(
        praises[Math.floor(Math.random() * praises.length)],
        2.7
      );
      return;
    }

    if (c && c.sitrus > 0) {
      this.setBerryMasterSpeech('Sitrus Berry harum sekali! Terima kasih!', 2.4);
    } else if (c && c.chesto > 0) {
      this.setBerryMasterSpeech('Aroma Chesto Berry segar ini mantap!', 2.4);
    } else {
      this.setBerryMasterSpeech('Oran Berry bagus! Teruskan ya!', 2.4);
    }
  }

  public updateFrame(rawDt: number, localPlayerId: string | null): void {
    const dt = Math.min(rawDt, 0.05);
    this.worldClock += dt;

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.crateBounceTimer > 0) this.crateBounceTimer = Math.max(0, this.crateBounceTimer - dt);
    if (this.wellRippleTimer > 0) this.wellRippleTimer = Math.max(0, this.wellRippleTimer - dt);
    if (this.wellPumpTimer > 0) this.wellPumpTimer = Math.max(0, this.wellPumpTimer - dt);
    if (this.berryMasterCheerTimer > 0) {
      this.berryMasterCheerTimer = Math.max(0, this.berryMasterCheerTimer - dt);
    }
    if (this.berryMasterSpeechTimer > 0) {
      this.berryMasterSpeechTimer = Math.max(0, this.berryMasterSpeechTimer - dt);
      if (this.berryMasterSpeechTimer <= 0) {
        this.berryMasterSpeech = null;
      }
    }

    // Weather ambient particles
    if (this.snapshot.weather === 'rainy') {
      for (const wp of this.weatherParticles) {
        wp.x -= wp.speed * 0.22 * dt;
        wp.y += wp.speed * dt;
        if (wp.y > 760) {
          wp.y = -20;
          wp.x = Math.random() * (WORLD_WIDTH + 160);
        }
        if (wp.x < -30) {
          wp.x = WORLD_WIDTH + 20;
        }
      }
    } else if (this.snapshot.weather === 'heatwave') {
      for (const wp of this.weatherParticles) {
        wp.y -= 28 * dt;
        wp.x += Math.sin(this.worldClock * 2 + wp.y * 0.02) * 14 * dt;
        if (wp.y < -15) {
          wp.y = 770;
          wp.x = Math.random() * WORLD_WIDTH;
        }
      }
    }

    // Butterflies (hide during rain)
    if (this.snapshot.weather !== 'rainy') {
      for (const b of this.butterflies) {
        b.x += b.vx * dt;
        b.phase += dt * 3.8;
        b.y = b.baseY + Math.sin(b.phase) * 14;
        if (b.x > WORLD_WIDTH - 90) b.vx = -Math.abs(b.vx);
        if (b.x < 240) b.vx = Math.abs(b.vx);
      }
    }

    // Interpolate players & critters smoothly toward velocity-predicted server target
    const isLocalHighFreq = this.snapshotIntervalSec < 0.032;
    const lerpFactor = isLocalHighFreq
      ? 1 - Math.exp(-26 * dt)
      : 1 - Math.exp(-15 * dt);
    const maxLead = isLocalHighFreq ? 0 : Math.min(0.085, this.snapshotIntervalSec * 0.85);

    for (const sp of this.snapshot.players) {
      const rp = this.renderPlayers.get(sp.id);
      if (rp) {
        const motion = this.playerMotion.get(sp.id);
        let tx = sp.x;
        let ty = sp.y;
        if (motion && maxLead > 0) {
          motion.lead = Math.min(maxLead, motion.lead + dt);
          tx += motion.vx * motion.lead;
          ty += motion.vy * motion.lead;
          if (Math.hypot(motion.vx, motion.vy) > 12) {
            rp.walkPhase += dt * 7.5;
          }
        }
        if (Math.hypot(tx - rp.x, ty - rp.y) > 130) {
          rp.x = sp.x;
          rp.y = sp.y;
        } else {
          rp.x += (tx - rp.x) * lerpFactor;
          rp.y += (ty - rp.y) * lerpFactor;
        }
      }
    }

    for (const sc of this.snapshot.critters) {
      const rc = this.renderCritters.get(sc.id);
      if (rc) {
        const motion = this.critterMotion.get(sc.id);
        let tx = sc.x;
        let ty = sc.y;
        if (motion && maxLead > 0) {
          motion.lead = Math.min(maxLead, motion.lead + dt);
          tx += motion.vx * motion.lead;
          ty += motion.vy * motion.lead;
          if (Math.hypot(motion.vx, motion.vy) > 10) {
            rc.walkPhase += dt * 7.5;
          }
        }
        if (Math.hypot(tx - rc.x, ty - rc.y) > 130) {
          rc.x = sc.x;
          rc.y = sc.y;
        } else {
          rc.x += (tx - rc.x) * lerpFactor;
          rc.y += (ty - rc.y) * lerpFactor;
        }
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      const progress = p.life / p.maxLife;
      p.alpha = 1 - progress;
      if (p.kind === 'ring') {
        const maxR = p.maxRadius ?? 120;
        p.radius = 18 + (maxR - 18) * (1 - Math.pow(1 - progress, 2));
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'water' || p.kind === 'leaf') {
          p.vy += 150 * dt;
        }
      }
    }

    // Compute local contextual prompt
    if (localPlayerId && this.snapshot.phase === 'PLAYING') {
      const me = this.renderPlayers.get(localPlayerId);
      this.localPrompt = me ? this.computePrompt(me) : null;
    } else {
      this.localPrompt = null;
    }
  }

  private computePrompt(player: PlayerState): InteractPrompt | null {
    const heldRack = player.heldRackId
      ? this.snapshot.racks.find((r) => r.rackId === player.heldRackId) ?? null
      : null;

    if (player.heldTool === 'defender_whistle') {
      const whistleRange =
        player.buffedTool === 'defender_whistle'
          ? WHISTLE_BUFF_RANGE
          : WHISTLE_REPEL_RANGE;
      for (const c of this.renderCritters.values()) {
        if (
          c.state !== 'fleeing' &&
          dist(player.x, player.y, c.x, c.y) <= whistleRange
        ) {
          return {
            x: c.x,
            y: c.y - 42,
            label:
              player.whistleCooldown > 0
                ? `Jeda Peluit (${player.whistleCooldown.toFixed(1)}d)`
                : `Usir! (${c.hp}/${c.maxHp})`,
            accentColor: player.whistleCooldown > 0 ? '#9CA3AF' : '#E76F51',
            kind: 'critter',
          };
        }
      }
    }

    if (
      player.heldTool === 'harvest_basket' &&
      heldRack &&
      heldRack.basketBerries.length > 0 &&
      dist(player.x, player.y, DELIVERY_CRATE_POS.x, DELIVERY_CRATE_POS.y + 18) <=
        INTERACT_RANGE_CRATE
    ) {
      return {
        x: DELIVERY_CRATE_POS.x,
        y: DELIVERY_CRATE_POS.y - 38,
        label: `Setor (${heldRack.basketBerries.length})`,
        accentColor: '#E09F3E',
        kind: 'crate',
      };
    }

    if (
      dist(player.x, player.y, WATER_WELL_POS.x, WATER_WELL_POS.y) <=
      INTERACT_RANGE_WELL
    ) {
      if (
        player.heldTool === 'wailmer_pail' &&
        heldRack &&
        heldRack.pailWater < heldRack.maxPailWater &&
        this.snapshot.wellWater > 0
      ) {
        return {
          x: WATER_WELL_POS.x,
          y: WATER_WELL_POS.y - 52,
          label: `Isi Ember (${this.snapshot.wellWater}/${this.snapshot.maxWellWater})`,
          accentColor: '#4895EF',
          kind: 'well',
        };
      }
      const needsPump = this.snapshot.wellWater < this.snapshot.maxWellWater;
      return {
        x: WATER_WELL_POS.x,
        y: WATER_WELL_POS.y - 52,
        label: needsPump
          ? `Pompa Sumur (+3)`
          : `Sumur Penuh (${this.snapshot.wellWater}/${this.snapshot.maxWellWater})`,
        accentColor: needsPump ? '#0284C7' : '#4895EF',
        kind: 'well',
      };
    }

    // Nearest rack (interactive in both Solo and Co-op)
    let bestRack: ToolRackState | null = null;
    let bestRackDist = INTERACT_RANGE_RACK;
    for (const r of this.snapshot.racks) {
      const d = dist(player.x, player.y, r.x + 28, r.y);
      if (d <= bestRackDist) {
        bestRackDist = d;
        bestRack = r;
      }
    }

    if (bestRack) {
      if (player.heldRackId === null && bestRack.occupiedByPlayerId === null) {
        return {
          x: bestRack.x + 26,
          y: bestRack.y - 34,
          label: `Ambil ${bestRack.shortName}`,
          accentColor: TOOL_CONFIG[bestRack.toolType].accentColor,
          kind: 'rack',
        };
      }
      if (player.heldRackId === bestRack.rackId) {
        return {
          x: bestRack.x + 26,
          y: bestRack.y - 34,
          label: `Taruh ${bestRack.shortName}`,
          accentColor: TOOL_CONFIG[bestRack.toolType].accentColor,
          kind: 'rack',
        };
      }
      if (player.heldRackId !== null && bestRack.occupiedByPlayerId === null) {
        return {
          x: bestRack.x + 26,
          y: bestRack.y - 34,
          label: `Ganti ${bestRack.shortName}`,
          accentColor: TOOL_CONFIG[bestRack.toolType].accentColor,
          kind: 'rack',
        };
      }
    }

    // Nearest warehouse seed bag station
    let bestSeed: (typeof SEED_BAG_STATIONS)[number] | null = null;
    let bestSeedDist = INTERACT_RANGE_SEED;
    for (const st of SEED_BAG_STATIONS) {
      const d = dist(player.x, player.y, st.x, st.y);
      if (d <= bestSeedDist) {
        bestSeedDist = d;
        bestSeed = st;
      }
    }
    if (bestSeed) {
      const berryShort = BERRY_META[bestSeed.berryType].label.replace(' Berry', '');
      if (player.heldTool === 'garden_rake') {
        return {
          x: bestSeed.x,
          y: bestSeed.y - 34,
          label:
            player.heldSeed === bestSeed.berryType
              ? `Benih ${berryShort} (Aktif)`
              : `Ambil Benih ${berryShort}`,
          accentColor: BERRY_META[bestSeed.berryType].color,
          kind: 'seed',
        };
      }
      return {
        x: bestSeed.x,
        y: bestSeed.y - 34,
        label: `Benih ${berryShort} (Butuh Rake)`,
        accentColor: '#9CA3AF',
        kind: 'seed',
      };
    }

    // Nearest plot
    let bestPlot: BerryPlotState | null = null;
    let bestPlotDist = this.snapshot.plots.length > 9 ? 66 : INTERACT_RANGE_PLOT;
    for (const p of this.snapshot.plots) {
      const d = dist(player.x, player.y, p.x, p.y);
      if (d <= bestPlotDist) {
        bestPlotDist = d;
        bestPlot = p;
      }
    }

    if (bestPlot && heldRack) {
      if (bestPlot.stage === 'withered') {
        if (player.heldTool === 'garden_rake') {
          return {
            x: bestPlot.x,
            y: bestPlot.y - 54,
            label: 'Bersihkan Pohon Layu',
            accentColor: '#52B788',
            kind: 'plot',
          };
        }
        return {
          x: bestPlot.x,
          y: bestPlot.y - 54,
          label: 'Pohon Layu (Butuh Rake)',
          accentColor: '#9E7B66',
          kind: 'plot',
        };
      }

      if (bestPlot.stage === 'empty') {
        if (player.heldTool === 'garden_rake') {
          if (player.heldSeed) {
            const berryShort = BERRY_META[player.heldSeed].label.replace(' Berry', '');
            return {
              x: bestPlot.x,
              y: bestPlot.y - 54,
              label: `Tanam ${berryShort}`,
              accentColor: BERRY_META[player.heldSeed].color,
              kind: 'plot',
            };
          }
          return {
            x: bestPlot.x,
            y: bestPlot.y - 54,
            label: 'Ambil Benih di Gudang',
            accentColor: '#D97706',
            kind: 'plot',
          };
        }
        return null;
      }

      if (player.heldTool === 'wailmer_pail') {
        const isRainBoostReady =
          this.snapshot.weather === 'rainy' &&
          bestPlot.stage !== 'ripe' &&
          bestPlot.boostCooldown <= 0;
        if (bestPlot.needsWater || bestPlot.waterLevel < 0.85) {
          return {
            x: bestPlot.x,
            y: bestPlot.y - 54,
            label:
              heldRack.pailWater <= 0
                ? 'Isi Air Dulu!'
                : isRainBoostReady
                  ? 'Siram Subur!'
                  : 'Siram',
            accentColor: isRainBoostReady ? '#0EA5E9' : '#4895EF',
            kind: 'plot',
          };
        }
        if (isRainBoostReady) {
          return {
            x: bestPlot.x,
            y: bestPlot.y - 54,
            label: heldRack.pailWater > 0 ? 'Siram Subur!' : 'Isi Air Dulu!',
            accentColor: '#0EA5E9',
            kind: 'plot',
          };
        }
      }
      if (player.heldTool === 'garden_rake' && bestPlot.hasWeeds) {
        return {
          x: bestPlot.x,
          y: bestPlot.y - 54,
          label: 'Bersihkan Gulma',
          accentColor: '#52B788',
          kind: 'plot',
        };
      }
      if (
        player.heldTool === 'harvest_basket' &&
        bestPlot.stage === 'ripe' &&
        bestPlot.berryType
      ) {
        if (bestPlot.hasWeeds) {
          return {
            x: bestPlot.x,
            y: bestPlot.y - 54,
            label: 'Butuh Rake!',
            accentColor: '#E76F51',
            kind: 'plot',
          };
        }
        const count = Math.max(1, bestPlot.ripeBerriesRemaining || 1);
        return {
          x: bestPlot.x,
          y: bestPlot.y - 54,
          label:
            heldRack.basketBerries.length >= heldRack.maxBasketCapacity
              ? 'Keranjang Penuh!'
              : `Petik ${BERRY_META[bestPlot.berryType].label} (${count})`,
          accentColor: '#E09F3E',
          kind: 'plot',
        };
      }
    }

    return null;
  }
}
