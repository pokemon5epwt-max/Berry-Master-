import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BLENDER_BERRIES,
  BLENDER_BERRY_MAP,
  BLENDER_GOOD_HALF_WIDTH,
  BLENDER_INITIAL_RPM,
  BLENDER_MAX_RPM,
  BLENDER_PERFECT_HALF_WIDTH,
  BLENDER_ROUND_SECONDS,
  BLENDER_SLOT_ANGLES,
  BLENDER_SLOT_LABELS,
  type BlenderBerryId,
  type BlenderBotMode,
  type BlenderFlavor,
  type BlenderResult,
  type BlenderSeatSnapshot,
  type BlenderSnapshot,
  type BlenderTapEvent,
  ServerBlenderEngine,
  getBlenderAngularSpeed,
} from '../game/blenderEngine.ts';

export type Flavor = BlenderFlavor;
export type { BlenderResult };

export interface BerryBlenderProps {
  playerName?: string;
  localTransport?: 'ws' | 'owlbear' | 'none';
  netSnapshot?: BlenderSnapshot | null;
  netPlayerId?: string | null;
  netEvents?: BlenderTapEvent[];
  netError?: string | null;
  onCreateBlenderRoom?: (
    berryId: BlenderBerryId,
    botMode: BlenderBotMode
  ) => void;
  onJoinBlenderRoom?: (code: string, berryId: BlenderBerryId) => void;
  onLeaveBlenderRoom?: () => void;
  onSelectBlenderBerry?: (berryId: BlenderBerryId) => void;
  onSetBlenderReady?: (isReady: boolean) => void;
  onSetBlenderBotMode?: (botMode: BlenderBotMode) => void;
  onStartBlenderRoom?: () => void;
  onTapBlenderRoom?: (clientAngle: number) => void;
  onReturnBlenderLobby?: () => void;
  onClose: () => void;
  onFinish?: (r: BlenderResult) => void;
}

const CANVAS_W = 360;
const CANVAS_H = 240;
const CHESTO_ASSET_SRC = '/assets/aistudio/chestoberry_bae42b54.png';

let blenderChestoImg: HTMLImageElement | null = null;
let blenderChestoReady = false;

function getBlenderChestoImg(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!blenderChestoImg) {
    const img = new Image();
    img.onload = () => {
      blenderChestoReady = img.naturalWidth > 0;
    };
    img.src = CHESTO_ASSET_SRC;
    blenderChestoImg = img;
  }
  return blenderChestoReady ? blenderChestoImg : null;
}

interface SlotMarkerFx {
  kind: BlenderTapEvent['kind'];
  ttl: number;
  maxTtl: number;
}

interface FloatingBannerFx {
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
}

function createAudioHelper() {
  let ctx: AudioContext | null = null;

  const ensureCtx = (): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  };

  const playTone = (
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainPeak = 0.055,
    delay = 0
  ) => {
    const audio = ensureCtx();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  };

  return {
    unlock: () => {
      ensureCtx();
    },
    tick: (go = false) => {
      if (go) {
        playTone(784, 0.11, 'square', 0.065, 0);
        playTone(1046.5, 0.17, 'square', 0.065, 0.08);
      } else {
        playTone(523.25, 0.08, 'triangle', 0.05, 0);
      }
    },
    perfect: (quiet = false) => {
      const vol = quiet ? 0.022 : 0.06;
      playTone(659.25, 0.065, 'square', vol, 0);
      playTone(987.77, 0.11, 'square', vol, 0.05);
    },
    good: (quiet = false) => {
      const vol = quiet ? 0.02 : 0.055;
      playTone(587.33, 0.075, 'triangle', vol, 0);
      playTone(783.99, 0.09, 'triangle', vol, 0.045);
    },
    miss: (quiet = false) => {
      const vol = quiet ? 0.018 : 0.05;
      playTone(210, 0.1, 'sawtooth', vol, 0);
      playTone(155, 0.13, 'sawtooth', vol, 0.065);
    },
    finish: () => {
      playTone(523.25, 0.09, 'square', 0.055, 0);
      playTone(659.25, 0.09, 'square', 0.055, 0.09);
      playTone(783.99, 0.09, 'square', 0.055, 0.18);
      playTone(1046.5, 0.24, 'square', 0.065, 0.27);
    },
    close: () => {
      if (ctx && ctx.state !== 'closed') {
        void ctx.close();
      }
      ctx = null;
    },
  };
}

function formatBlenderLcd(rpm: number): string {
  const clamped = Math.max(0, Math.min(999.99, rpm));
  const whole = Math.floor(clamped);
  const frac = Math.floor((clamped - whole) * 100);
  return `${String(whole).padStart(3, '0')}.${String(frac).padStart(2, '0')}`;
}

export const BerryBlender: React.FC<BerryBlenderProps> = ({
  playerName = 'Petani',
  localTransport = 'none',
  netSnapshot = null,
  netPlayerId = null,
  netEvents = [],
  netError = null,
  onCreateBlenderRoom,
  onJoinBlenderRoom,
  onLeaveBlenderRoom,
  onSelectBlenderBerry,
  onSetBlenderReady,
  onSetBlenderBotMode,
  onStartBlenderRoom,
  onTapBlenderRoom,
  onReturnBlenderLobby,
  onClose,
  onFinish,
}) => {
  const [preferredBerryId, setPreferredBerryId] =
    useState<BlenderBerryId>('cheri');
  const [preferredBotMode, setPreferredBotMode] =
    useState<BlenderBotMode>('random');
  const [joinCode, setJoinCode] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [pressedVisual, setPressedVisual] = useState<boolean>(false);

  // Local Solo Engine state (used when not connected to a multiplayer room)
  const soloEngineRef = useRef<ServerBlenderEngine | null>(null);
  const [soloSnapshot, setSoloSnapshot] = useState<BlenderSnapshot | null>(null);
  const soloPlayerId = 'solo_blender';

  const activeSnapshot = netSnapshot ?? soloSnapshot;
  const activePlayerId = netSnapshot ? netPlayerId : soloPlayerId;
  const isMultiplayer = Boolean(netSnapshot);

  const audioRef = useRef<ReturnType<typeof createAudioHelper> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onLeaveRef = useRef(onLeaveBlenderRoom);
  onLeaveRef.current = onLeaveBlenderRoom;
  const onTapNetRef = useRef(onTapBlenderRoom);
  onTapNetRef.current = onTapBlenderRoom;

  const activeSnapshotRef = useRef<BlenderSnapshot | null>(activeSnapshot);
  activeSnapshotRef.current = activeSnapshot;
  const activePlayerIdRef = useRef<string | null>(activePlayerId);
  activePlayerIdRef.current = activePlayerId;

  // Client-side smooth rendering state (60fps angle extrapolation + pod FX)
  const renderStateRef = useRef({
    angle: (3 * Math.PI) / 2,
    swirlAngle: 0,
    rpm: BLENDER_INITIAL_RPM,
    lastSyncMs: performance.now(),
    slotFx: [null, null, null, null] as [
      SlotMarkerFx | null,
      SlotMarkerFx | null,
      SlotMarkerFx | null,
      SlotMarkerFx | null,
    ],
    bannerFx: null as FloatingBannerFx | null,
    lastCountdownTick: 0,
    lastSeqSeen: 0,
    resultFired: false,
  });

  useEffect(() => {
    const audio = createAudioHelper();
    audioRef.current = audio;
    return () => {
      audio.close();
      audioRef.current = null;
    };
  }, []);

  const applyEventsToFx = useCallback(
    (events: BlenderTapEvent[], localSlotIdx: number) => {
      const rs = renderStateRef.current;
      for (const ev of events) {
        if (ev.seq <= rs.lastSeqSeen) continue;
        rs.lastSeqSeen = ev.seq;

        const isLocal = ev.slotIndex === localSlotIdx;
        rs.slotFx[ev.slotIndex] = {
          kind: ev.kind,
          ttl: 0.48,
          maxTtl: 0.48,
        };

        if (ev.kind === 'perfect') {
          audioRef.current?.perfect(!isLocal);
          if (isLocal) {
            rs.bannerFx = {
              text: 'Sempurna!',
              color: '#FACC15',
              ttl: 0.65,
              maxTtl: 0.65,
            };
          }
        } else if (ev.kind === 'good') {
          audioRef.current?.good(!isLocal);
          if (isLocal) {
            rs.bannerFx = {
              text: 'Bagus!',
              color: '#4ADE80',
              ttl: 0.65,
              maxTtl: 0.65,
            };
          }
        } else {
          audioRef.current?.miss(!isLocal);
          if (isLocal) {
            rs.bannerFx = {
              text: ev.kind === 'missed_pass' ? 'Terlewat!' : 'Meleset',
              color: '#38BDF8',
              ttl: 0.65,
              maxTtl: 0.65,
            };
          }
        }
      }
    },
    []
  );

  // Sync network snapshot into renderStateRef for smooth 60fps needle rendering
  useEffect(() => {
    if (!netSnapshot) return;
    const rs = renderStateRef.current;
    rs.rpm = netSnapshot.rpm;
    rs.angle = netSnapshot.angle;
    rs.swirlAngle = netSnapshot.swirlAngle;
    rs.lastSyncMs = performance.now();

    if (netSnapshot.phase === 'LOBBY') {
      rs.resultFired = false;
      rs.lastSeqSeen = 0;
      rs.lastCountdownTick = 0;
      rs.bannerFx = null;
      rs.slotFx = [null, null, null, null];
    } else if (netSnapshot.phase === 'COUNTDOWN') {
      rs.resultFired = false;
      const ceilNum = Math.max(1, Math.ceil(netSnapshot.countdownLeft));
      if (ceilNum !== rs.lastCountdownTick) {
        rs.lastCountdownTick = ceilNum;
        audioRef.current?.tick(false);
      }
    } else if (netSnapshot.phase === 'PLAYING' && rs.lastCountdownTick !== -1) {
      rs.lastCountdownTick = -1;
      audioRef.current?.tick(true);
    } else if (
      netSnapshot.phase === 'RESULT' &&
      netSnapshot.result &&
      !rs.resultFired
    ) {
      rs.resultFired = true;
      audioRef.current?.finish();
      onFinishRef.current?.(netSnapshot.result);
    }
  }, [netSnapshot]);

  // Apply incoming network tap events
  useEffect(() => {
    if (!netSnapshot || netEvents.length === 0) return;
    const localSlot =
      netSnapshot.seats.find((s) => s.playerId === netPlayerId)?.slotIndex ?? 0;
    applyEventsToFx(netEvents, localSlot);
  }, [applyEventsToFx, netEvents, netPlayerId, netSnapshot]);

  // Local Solo loop when soloSnapshot is active in COUNTDOWN / PLAYING
  const soloPhase = soloSnapshot?.phase ?? null;
  useEffect(() => {
    if (netSnapshot || !soloEngineRef.current) return;
    if (soloPhase !== 'COUNTDOWN' && soloPhase !== 'PLAYING') return;

    let rafId = 0;
    let lastMs = performance.now();
    let uiSyncAccum = 0;

    const frame = (nowMs: number) => {
      const engine = soloEngineRef.current;
      if (!engine) return;
      const dt = Math.min((nowMs - lastMs) / 1000, 0.05);
      lastMs = nowMs;

      const prevPhase = engine.phase;
      const events = engine.step(dt);
      const snap = engine.getSnapshot();
      const rs = renderStateRef.current;

      rs.angle = snap.angle;
      rs.swirlAngle = snap.swirlAngle;
      rs.rpm = snap.rpm;
      rs.lastSyncMs = nowMs;

      if (snap.phase === 'COUNTDOWN') {
        const ceilNum = Math.max(1, Math.ceil(snap.countdownLeft));
        if (ceilNum !== rs.lastCountdownTick) {
          rs.lastCountdownTick = ceilNum;
          audioRef.current?.tick(false);
        }
      } else if (prevPhase === 'COUNTDOWN' && snap.phase === 'PLAYING') {
        rs.lastCountdownTick = -1;
        audioRef.current?.tick(true);
      }

      if (events.length > 0) {
        applyEventsToFx(events, 0);
      }

      uiSyncAccum += dt;
      if (
        uiSyncAccum >= 0.05 ||
        snap.phase !== prevPhase ||
        events.length > 0
      ) {
        uiSyncAccum = 0;
        setSoloSnapshot(snap);
      }

      if (snap.phase === 'RESULT') {
        if (snap.result && !rs.resultFired) {
          rs.resultFired = true;
          audioRef.current?.finish();
          onFinishRef.current?.(snap.result);
        }
        return;
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [applyEventsToFx, netSnapshot, soloPhase]);

  // Authentic GBA Pokémon Emerald Berry Blender Canvas Renderer
  const drawGbaBlender = useCallback((nowMs: number, dt: number) => {
    const canvas = canvasRef.current;
    const snap = activeSnapshotRef.current;
    if (!canvas || !snap) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(CANVAS_W * dpr);
    const targetH = Math.round(CANVAS_H * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rs = renderStateRef.current;
    for (let i = 0; i < 4; i++) {
      const fx = rs.slotFx[i];
      if (fx) {
        fx.ttl = Math.max(0, fx.ttl - dt);
        if (fx.ttl <= 0) rs.slotFx[i] = null;
      }
    }
    if (rs.bannerFx) {
      rs.bannerFx.ttl = Math.max(0, rs.bannerFx.ttl - dt);
      if (rs.bannerFx.ttl <= 0) rs.bannerFx = null;
    }

    // Extrapolate smoothly for multiplayer between 25Hz server snapshots
    let displayAngle = snap.angle;
    let displaySwirl = snap.swirlAngle;
    if (snap.mode !== 'solo' && snap.phase === 'PLAYING') {
      const elapsed = Math.min(0.18, Math.max(0, (nowMs - rs.lastSyncMs) / 1000));
      displayAngle =
        (snap.angle + getBlenderAngularSpeed(snap.rpm) * elapsed) % (Math.PI * 2);
      displaySwirl =
        (snap.swirlAngle + (0.65 + snap.rpm * 0.01) * elapsed) % (Math.PI * 2);
      rs.angle = displayAngle;
    } else {
      displayAngle = rs.angle;
      displaySwirl = rs.swirlAngle;
    }

    const localSeatIdx =
      snap.seats.find((s) => s.playerId === activePlayerIdRef.current)
        ?.slotIndex ?? 0;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Metallic Lavender-Slate Machine Casing (like GBA Emerald reference)
    ctx.fillStyle = '#312E59';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Outer casing body
    ctx.fillStyle = '#A7AEDB';
    ctx.fillRect(4, 4, CANVAS_W - 8, CANVAS_H - 8);

    // Subtle upper & lower machine bevel strips
    ctx.fillStyle = '#C7CDF0';
    ctx.fillRect(6, 6, CANVAS_W - 12, 6);
    ctx.fillStyle = '#7E85B8';
    ctx.fillRect(6, CANVAS_H - 12, CANVAS_W - 12, 6);

    // Horizontal middle recessed purple band behind name plates
    ctx.fillStyle = '#3B366B';
    ctx.fillRect(4, 92, CANVAS_W - 8, 52);
    ctx.fillStyle = '#7F75B4';
    ctx.fillRect(4, 96, CANVAS_W - 8, 44);

    // Top-left & top-right cooling vents (horizontal louvers)
    for (let v = 0; v < 5; v++) {
      const vy = 12 + v * 7;
      ctx.fillStyle = '#3B366B';
      ctx.fillRect(10, vy, 62, 3);
      ctx.fillRect(CANVAS_W - 72, vy, 62, 3);
      ctx.fillStyle = '#D5DAF7';
      ctx.fillRect(10, vy + 3, 62, 1);
      ctx.fillRect(CANVAS_W - 72, vy + 3, 62, 1);
    }

    // Bottom-left & bottom-right cooling vents + corner bolts
    for (let v = 0; v < 4; v++) {
      const vy = 188 + v * 7;
      ctx.fillStyle = '#3B366B';
      ctx.fillRect(10, vy, 46, 3);
      ctx.fillRect(CANVAS_W - 56, vy, 46, 3);
    }
    for (const [bx, by] of [
      [14, CANVAS_H - 16],
      [CANVAS_W - 14, CANVAS_H - 16],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#53578E';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#312E59';
      ctx.stroke();
    }

    // 2. Top Centered RPM Progress Bar
    const barW = 104;
    const barH = 14;
    const barX = Math.round((CANVAS_W - barW) / 2);
    const barY = 7;
    ctx.fillStyle = '#252147';
    ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    ctx.fillStyle = '#7E72B3';
    ctx.fillRect(barX, barY, barW, barH);
    const rpmRatio = Math.max(0, Math.min(1, snap.rpm / BLENDER_MAX_RPM));
    const fillW = Math.round((barW - 4) * rpmRatio);
    if (fillW > 0) {
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(barX + 2, barY + 2, fillW, barH - 4);
      ctx.fillStyle = '#F87171';
      ctx.fillRect(barX + 2, barY + 3, fillW, 3);
    }

    // 3. Central Mechanical Blender Wheel (cx=180, cy=118)
    const cx = CANVAS_W / 2;
    const cy = 118;

    // Dark outer casing ring around wheel
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fillStyle = '#312E59';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 84, 0, Math.PI * 2);
    ctx.fillStyle = '#9EA5D8';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fillStyle = '#262348';
    ctx.fill();

    // Notched white-silver outer track ring
    ctx.beginPath();
    ctx.arc(cx, cy, 75, 0, Math.PI * 2);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();

    // Fine mechanical tick notches around the white ring
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 69, cy + Math.sin(a) * 69);
      ctx.lineTo(cx + Math.cos(a) * 75, cy + Math.sin(a) * 75);
      ctx.stroke();
    }

    // Inner purple rotating rotor gear
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(displaySwirl);

    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.fillStyle = '#7D74B5';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#312E59';
    ctx.stroke();

    // 4 swirling Berry tint quadrants inside mechanical slots
    for (let i = 0; i < 4; i++) {
      const seat = snap.seats[i];
      const berry = BLENDER_BERRY_MAP[seat?.berryId ?? 'cheri'];
      const a0 = i * (Math.PI / 2) + 0.14;
      const a1 = a0 + 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, 60, a0, a1);
      ctx.arc(0, 0, 38, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = berry.hex;
      ctx.globalAlpha = 0.65;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Mechanical paddle notch
      const pa = i * (Math.PI / 2);
      ctx.save();
      ctx.rotate(pa);
      ctx.fillStyle = '#A7A0DA';
      ctx.fillRect(36, -6, 28, 12);
      ctx.fillStyle = '#4B4482';
      ctx.fillRect(46, -3, 10, 6);
      ctx.restore();
    }
    ctx.restore();

    // Local Player's Target Hit Zone Arc (on the white ring at their diagonal corner!)
    const localTargetAngle = BLENDER_SLOT_ANGLES[localSeatIdx];
    ctx.save();
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      75,
      localTargetAngle - BLENDER_GOOD_HALF_WIDTH,
      localTargetAngle + BLENDER_GOOD_HALF_WIDTH
    );
    ctx.arc(
      cx,
      cy,
      64,
      localTargetAngle + BLENDER_GOOD_HALF_WIDTH,
      localTargetAngle - BLENDER_GOOD_HALF_WIDTH,
      true
    );
    ctx.closePath();
    ctx.fillStyle = 'rgba(34, 197, 94, 0.88)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#14532D';
    ctx.stroke();

    // Perfect yellow core inside player's target zone
    ctx.beginPath();
    ctx.arc(
      cx,
      cy,
      75,
      localTargetAngle - BLENDER_PERFECT_HALF_WIDTH,
      localTargetAngle + BLENDER_PERFECT_HALF_WIDTH
    );
    ctx.arc(
      cx,
      cy,
      64,
      localTargetAngle + BLENDER_PERFECT_HALF_WIDTH,
      localTargetAngle - BLENDER_PERFECT_HALF_WIDTH,
      true
    );
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.restore();

    // Subtle target tick marks for all 4 corner pods on the ring
    for (let s = 0; s < 4; s++) {
      const a = BLENDER_SLOT_ANGLES[s];
      const tx = cx + Math.cos(a) * 69.5;
      const ty = cy + Math.sin(a) * 69.5;
      ctx.beginPath();
      ctx.arc(tx, ty, s === localSeatIdx ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = s === localSeatIdx ? '#FFFFFF' : '#475569';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#1B1410';
      ctx.stroke();
    }

    // Center Olive/Cream Disc & Hub (exact match to screenshot)
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#9EA785';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#312E59';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fillStyle = '#E2E6C8';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = '#9CA47E';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#6C7354';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#7E8663';
    ctx.fill();

    // 4. Spinning Orange-Red Teardrop Pointer
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(displayAngle);

    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.quadraticCurveTo(22, -13, 62, 0);
    ctx.quadraticCurveTo(22, 13, 10, 8);
    ctx.arc(12, 0, 8, Math.PI / 2, (3 * Math.PI) / 2);
    ctx.closePath();
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#450A0A';
    ctx.stroke();

    // Specular highlight on teardrop
    ctx.beginPath();
    ctx.ellipse(26, -3, 10, 3, -0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#FCA5A5';
    ctx.fill();
    ctx.restore();

    // 5. 4 Corner Name Plates + 4 Diagonal Pointed Berry Pods
    const plateCoords: Array<{ x: number; y: number; w: number; h: number }> = [
      { x: 10, y: 54, w: 86, h: 32 }, // 0: Top-Left
      { x: CANVAS_W - 96, y: 54, w: 86, h: 32 }, // 1: Top-Right
      { x: 10, y: 150, w: 86, h: 32 }, // 2: Bottom-Left
      { x: CANVAS_W - 96, y: 150, w: 86, h: 32 }, // 3: Bottom-Right
    ];

    for (let i = 0; i < 4; i++) {
      const seat = snap.seats[i];
      if (!seat) continue;
      const berry = BLENDER_BERRY_MAP[seat.berryId];
      const isLocal = i === localSeatIdx;
      const plate = plateCoords[i];

      // Name plate box (white bevel plaque matching GBA screenshot)
      ctx.fillStyle = isLocal ? '#DC2626' : '#4C528A';
      ctx.fillRect(plate.x - 2, plate.y - 2, plate.w + 4, plate.h + 4);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(plate.x, plate.y, plate.w, plate.h);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(plate.x, plate.y + plate.h - 4, plate.w, 4);

      // Small berry icon/dot + trainer name
      const chestoSprite = seat.berryId === 'chesto' ? getBlenderChestoImg() : null;
      if (chestoSprite) {
        ctx.drawImage(chestoSprite, plate.x + 3, plate.y + 8, 13, 13);
      } else {
        ctx.fillStyle = berry.hex;
        ctx.fillRect(plate.x + 5, plate.y + 7, 8, 16);
        ctx.strokeStyle = '#1B1410';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(plate.x + 5, plate.y + 7, 8, 16);
      }

      ctx.fillStyle = isLocal ? '#DC2626' : '#1E293B';
      ctx.font = '700 10.5px "Silkscreen", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const label = seat.name.slice(0, 8);
      ctx.fillText(label, plate.x + 17, plate.y + 15);

      // Diagonal Pointed Berry Pod pointing inward at the wheel
      const podAngle = BLENDER_SLOT_ANGLES[i];
      const podDist = 90;
      const px = cx + Math.cos(podAngle) * podDist;
      const py = cy + Math.sin(podAngle) * podDist;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(podAngle + Math.PI); // tip points inward toward center!

      // Beveled diamond/kite berry pod matching screenshot
      ctx.beginPath();
      ctx.moveTo(19, 0); // inner tip touching wheel rim
      ctx.lineTo(-4, -14);
      ctx.lineTo(-17, -11);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-17, 11);
      ctx.lineTo(-4, 14);
      ctx.closePath();
      ctx.fillStyle = berry.hex;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isLocal ? '#FEF08A' : '#1B1410';
      ctx.stroke();

      // Inner jewel highlight or Chesto Berry asset
      if (chestoSprite) {
        ctx.save();
        ctx.rotate(-(podAngle + Math.PI));
        ctx.drawImage(chestoSprite, -8, -8, 16, 16);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-5, -8);
        ctx.lineTo(-13, 0);
        ctx.lineTo(-5, 8);
        ctx.closePath();
        ctx.fillStyle = berry.lightHex;
        ctx.globalAlpha = 0.65;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // Hit / Miss Graphic Overlay at this Pod's Edge (Bullseye ◎ / Blue X)
      const fx = rs.slotFx[i];
      if (fx && fx.ttl > 0) {
        const mx = cx + Math.cos(podAngle) * 71;
        const my = cy + Math.sin(podAngle) * 71;
        const alpha = Math.min(1, (fx.ttl / fx.maxTtl) * 1.8);
        ctx.save();
        ctx.globalAlpha = alpha;

        if (fx.kind === 'perfect') {
          // Concentric red-white bullseye + golden sparkles (exact screenshot match!)
          ctx.beginPath();
          ctx.arc(mx, my, 12, 0, Math.PI * 2);
          ctx.fillStyle = '#EF4444';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(mx, my, 7.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(mx, my, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = '#EF4444';
          ctx.fill();

          ctx.fillStyle = '#FACC15';
          ctx.fillRect(mx - 15, my - 11, 4, 4);
          ctx.fillRect(mx + 12, my + 8, 4, 4);
          ctx.fillRect(mx + 11, my - 13, 3, 3);
        } else if (fx.kind === 'good') {
          ctx.beginPath();
          ctx.arc(mx, my, 10, 0, Math.PI * 2);
          ctx.strokeStyle = '#4ADE80';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(mx, my, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#FDE047';
          ctx.fill();
        } else {
          // Cyan-blue pixel X mark on miss (exact screenshot match!)
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(mx - 7, my - 7);
          ctx.lineTo(mx + 7, my + 7);
          ctx.moveTo(mx + 7, my - 7);
          ctx.lineTo(mx - 7, my + 7);
          ctx.stroke();

          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(mx - 7, my - 7);
          ctx.lineTo(mx + 7, my + 7);
          ctx.moveTo(mx + 7, my - 7);
          ctx.lineTo(mx - 7, my + 7);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 6. Bottom-Center Digital RPM LCD Counter (e.g. 040.00)
    const lcdW = 86;
    const lcdH = 20;
    const lcdX = Math.round(cx - lcdW / 2);
    const lcdY = CANVAS_H - 30;
    ctx.fillStyle = '#312E59';
    ctx.fillRect(lcdX - 2, lcdY - 2, lcdW + 4, lcdH + 4);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(lcdX, lcdY, lcdW, lcdH);
    ctx.fillStyle = '#4C4780';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formatBlenderLcd(snap.rpm), cx, lcdY + lcdH / 2 + 0.5);

    // 7. Floating feedback banner for local player
    if (rs.bannerFx && rs.bannerFx.ttl > 0) {
      const progress = 1 - rs.bannerFx.ttl / rs.bannerFx.maxTtl;
      ctx.save();
      ctx.globalAlpha = Math.min(1, rs.bannerFx.ttl * 2.4);
      ctx.font = '700 17px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1B1410';
      const by = cy - 18 - progress * 16;
      ctx.strokeText(rs.bannerFx.text, cx, by);
      ctx.fillStyle = rs.bannerFx.color;
      ctx.fillText(rs.bannerFx.text, cx, by);
      ctx.restore();
    }

    // Countdown overlay over center wheel
    if (snap.phase === 'COUNTDOWN') {
      ctx.save();
      ctx.fillStyle = 'rgba(30, 27, 75, 0.48)';
      ctx.beginPath();
      ctx.arc(cx, cy, 76, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 42px "Silkscreen", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#1B1410';
      const countText = String(Math.max(1, Math.ceil(snap.countdownLeft)));
      ctx.strokeText(countText, cx, cy);
      ctx.fillStyle = '#FACC15';
      ctx.fillText(countText, cx, cy);
      ctx.restore();
    }

    ctx.restore();
  }, []);

  // Dedicated 60fps canvas animation loop whenever COUNTDOWN or PLAYING
  const activePhase = activeSnapshot?.phase ?? null;
  useEffect(() => {
    if (activePhase !== 'COUNTDOWN' && activePhase !== 'PLAYING') return;
    let rafId = 0;
    let lastMs = performance.now();
    const tick = (nowMs: number) => {
      const dt = Math.min((nowMs - lastMs) / 1000, 0.05);
      lastMs = nowMs;
      drawGbaBlender(nowMs, dt);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activePhase, drawGbaBlender]);

  const handleTapAction = useCallback(() => {
    const snap = activeSnapshotRef.current;
    if (!snap || snap.phase !== 'PLAYING') return;
    audioRef.current?.unlock();
    setPressedVisual(true);
    window.setTimeout(() => setPressedVisual(false), 100);

    if (snap.mode === 'solo') {
      const engine = soloEngineRef.current;
      if (!engine) return;
      const ev = engine.handleTap(soloPlayerId, renderStateRef.current.angle);
      if (ev) {
        applyEventsToFx([ev], 0);
      }
      setSoloSnapshot(engine.getSnapshot());
    } else {
      onTapNetRef.current?.(renderStateRef.current.angle);
    }
  }, [applyEventsToFx]);

  // Keyboard bindings: Escape closes when NOT playing; Space/Enter taps during PLAYING
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (isTyping) return;

      const phaseNow = activeSnapshotRef.current?.phase ?? 'MENU';
      if (e.code === 'Escape' && !e.repeat) {
        if (phaseNow !== 'PLAYING') {
          e.preventDefault();
          e.stopPropagation();
          onLeaveRef.current?.();
          onCloseRef.current();
        }
        return;
      }

      if ((e.code === 'Space' || e.code === 'Enter') && phaseNow === 'PLAYING') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) {
          handleTapAction();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [handleTapAction]);

  // Solo Mode helpers
  const startSoloLobby = useCallback(() => {
    audioRef.current?.unlock();
    setLocalError(null);
    const engine = new ServerBlenderEngine(
      'SOLO',
      'solo',
      soloPlayerId,
      playerName,
      preferredBerryId,
      preferredBotMode
    );
    soloEngineRef.current = engine;
    renderStateRef.current.resultFired = false;
    renderStateRef.current.lastSeqSeen = 0;
    setSoloSnapshot(engine.getSnapshot());
  }, [playerName, preferredBerryId, preferredBotMode]);

  const handleSelectBerry = useCallback(
    (berryId: BlenderBerryId) => {
      audioRef.current?.unlock();
      audioRef.current?.tick(false);
      setPreferredBerryId(berryId);
      if (isMultiplayer) {
        onSelectBlenderBerry?.(berryId);
      } else if (soloEngineRef.current) {
        soloEngineRef.current.setPlayerBerry(soloPlayerId, berryId);
        setSoloSnapshot(soloEngineRef.current.getSnapshot());
      }
    },
    [isMultiplayer, onSelectBlenderBerry]
  );

  const handleSelectBotMode = useCallback(
    (nextMode: BlenderBotMode) => {
      setPreferredBotMode(nextMode);
      if (isMultiplayer) {
        onSetBlenderBotMode?.(nextMode);
      } else if (soloEngineRef.current) {
        soloEngineRef.current.setBotMode(soloPlayerId, nextMode);
        setSoloSnapshot(soloEngineRef.current.getSnapshot());
      }
    },
    [isMultiplayer, onSetBlenderBotMode]
  );

  const handleStartMatch = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    audioRef.current?.unlock();
    setLocalError(null);
    renderStateRef.current.resultFired = false;
    renderStateRef.current.lastSeqSeen = 0;
    renderStateRef.current.lastCountdownTick = 0;
    renderStateRef.current.bannerFx = null;
    renderStateRef.current.slotFx = [null, null, null, null];

    if (isMultiplayer) {
      onStartBlenderRoom?.();
    } else if (soloEngineRef.current) {
      soloEngineRef.current.startRound(soloPlayerId);
      setSoloSnapshot(soloEngineRef.current.getSnapshot());
    }
  }, [isMultiplayer, onStartBlenderRoom]);

  const handleReturnToLobbyOrMenu = useCallback(() => {
    if (isMultiplayer) {
      onReturnBlenderLobby?.();
    } else if (soloEngineRef.current) {
      soloEngineRef.current.returnToLobby(soloPlayerId);
      setSoloSnapshot(soloEngineRef.current.getSnapshot());
    }
  }, [isMultiplayer, onReturnBlenderLobby]);

  const handleCloseModal = useCallback(() => {
    soloEngineRef.current = null;
    setSoloSnapshot(null);
    onLeaveBlenderRoom?.();
    onClose();
  }, [onClose, onLeaveBlenderRoom]);

  const handleCopyCode = useCallback(async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }, []);

  const localSeat: BlenderSeatSnapshot | null = useMemo(() => {
    if (!activeSnapshot) return null;
    return (
      activeSnapshot.seats.find((s) => s.playerId === activePlayerId) ?? null
    );
  }, [activePlayerId, activeSnapshot]);

  const isHost = Boolean(
    activeSnapshot && activePlayerId && activeSnapshot.hostId === activePlayerId
  );
  const currentBerryId = localSeat?.berryId ?? preferredBerryId;
  const combinedError = netError ?? localError;
  const multiplayerReady = localTransport !== 'none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1B281F]/75 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Berry Blender"
    >
      <div className="pixel-emerald-frame w-full max-w-[460px] max-h-[98dvh] overflow-y-auto p-[5px]">
        <div className="pixel-emerald-gold-trim p-[4px]">
          <div className="border-[3px] border-[#1B1410] bg-[#FAF3DC] p-3 sm:p-4">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2 border-b-2 border-[#D9C28D] pb-2">
              <div className="min-w-0">
                <h2 className="font-pixel text-base sm:text-lg font-bold text-[#241913] truncate">
                  Berry Blender
                </h2>
                <p className="text-[11px] font-semibold text-[#5C4430] truncate">
                  {activeSnapshot
                    ? activeSnapshot.mode === 'solo'
                      ? 'Mode Solo · 4 Sudut GBA'
                      : `Room ${activeSnapshot.code} · ${activeSnapshot.seats.filter((s) => !s.isBot).length}/4 Pemain`
                    : `Pembuat Pokéblock · ${playerName}`}
                </p>
              </div>
              {activeSnapshot?.phase !== 'PLAYING' && (
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="pixel-btn-sm bg-[#FFFDF5] px-2.5 py-1 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFE4E2] whitespace-nowrap shrink-0"
                >
                  Tutup
                </button>
              )}
            </div>

            {combinedError && (
              <div
                role="alert"
                className="mt-2.5 border-2 border-[#7F1D1D] bg-[#FFE4E2] px-3 py-1.5 text-center text-xs font-bold text-[#8E221D]"
              >
                {combinedError}
              </div>
            )}

            {/* SCREEN 0: Entry Mode Menu (Solo vs Multiplayer Room) */}
            {!activeSnapshot && (
              <div className="mt-3 space-y-3">
                <div className="rpg-card-shell bg-[#FCE07E] p-3">
                  <div className="font-pixel text-xs font-bold text-[#241913]">
                    Main Sendiri (+3 Bot)
                  </div>
                  <p className="mt-1 text-[11px] font-semibold text-[#422B18]">
                    Pilih berry sendiri dan putar mesin Blender bersama 3 Bot virtual.
                  </p>
                  <button
                    type="button"
                    onClick={startSoloLobby}
                    className="pixel-btn mt-2.5 w-full bg-[#DF7E13] px-4 py-2 font-pixel text-xs sm:text-sm font-bold text-white hover:bg-[#CE710B]"
                  >
                    Main Solo Blender
                  </button>
                </div>

                <div className="rpg-card-shell bg-[#C8EAD2] p-3 space-y-2.5">
                  <div>
                    <div className="font-pixel text-xs font-bold text-[#1B281F]">
                      Multiplayer (2–4 Pemain + Bot)
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-[#23422E]">
                      {multiplayerReady
                        ? `Setiap pemain memilih Berry di lobi Room (${localTransport === 'owlbear' ? 'Owlbear' : 'Online'}). Kursi kosong otomatis diisi Bot.`
                        : 'Koneksi server offline — pakai Mode Solo atau masuk lewat Owlbear Rodeo.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!multiplayerReady}
                    onClick={() => {
                      audioRef.current?.unlock();
                      setLocalError(null);
                      onCreateBlenderRoom?.(preferredBerryId, preferredBotMode);
                    }}
                    className="pixel-btn w-full bg-[#2EB872] px-4 py-2 font-pixel text-xs sm:text-sm font-bold text-white hover:bg-[#23A362] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Buat Room Blender
                  </button>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      audioRef.current?.unlock();
                      const clean = joinCode.trim().toUpperCase();
                      if (!clean) {
                        setLocalError('Masukkan kode Room Blender dulu.');
                        return;
                      }
                      setLocalError(null);
                      onJoinBlenderRoom?.(clean, preferredBerryId);
                    }}
                    className="flex items-stretch gap-2"
                  >
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase().slice(0, 6))
                      }
                      placeholder="Kode Room..."
                      maxLength={6}
                      disabled={!multiplayerReady}
                      className="pixel-input-box min-w-0 flex-1 px-2.5 py-1.5 font-mono-tabular text-xs font-bold uppercase tracking-widest text-[#241913] disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={!multiplayerReady}
                      className="pixel-btn-sm bg-[#3B82F6] px-3.5 py-1.5 font-pixel text-xs font-bold text-white hover:bg-[#2563EB] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      Gabung
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* SCREEN 1: Lobby (Waiting Players + Individual Berry Picker) */}
            {activeSnapshot && activeSnapshot.phase === 'LOBBY' && (
              <div className="mt-3 space-y-3">
                {/* Room Code Banner for Multiplayer */}
                {activeSnapshot.mode !== 'solo' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-[#1B1410] bg-[#E8F4FD] px-3 py-2">
                    <div>
                      <div className="font-pixel text-[10px] font-bold uppercase text-[#1E3A5F]">
                        Kode Room Blender
                      </div>
                      <div className="font-mono-tabular text-lg font-bold tracking-widest text-[#1B1410]">
                        {activeSnapshot.code}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(activeSnapshot.code)}
                        className="pixel-btn-sm bg-[#FFFDF5] px-2.5 py-1 font-pixel text-[11px] font-bold text-[#241913] hover:bg-[#FFF2CC]"
                      >
                        {copiedCode ? 'Tersalin!' : 'Salin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onLeaveBlenderRoom?.()}
                        className="pixel-btn-sm bg-[#FFE4E2] px-2.5 py-1 font-pixel text-[11px] font-bold text-[#8E221D] hover:bg-[#FECACA]"
                      >
                        Keluar
                      </button>
                    </div>
                  </div>
                )}

                {/* 4 Corner Seats Overview */}
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-[#2D5E43]">
                    <span className="font-pixel">4 Kursi Mesin Blender</span>
                    <span>Tiap sudut target ketukannya sendiri</span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {activeSnapshot.seats.map((seat) => {
                      const berry = BLENDER_BERRY_MAP[seat.berryId];
                      const isMe = seat.playerId === activePlayerId;
                      return (
                        <div
                          key={seat.slotIndex}
                          className={`border-2 border-[#1B1410] p-2 ${
                            isMe ? 'bg-[#FFF5D6] ring-2 ring-[#DF7E13]' : 'bg-[#FFFDF5]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-pixel text-[9px] font-bold uppercase text-[#5C4430]">
                              {BLENDER_SLOT_LABELS[seat.slotIndex]}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 font-pixel text-[9px] font-bold ${
                                seat.isBot
                                  ? 'bg-[#E5E7EB] text-[#374151]'
                                  : seat.isHost
                                    ? 'bg-[#FCE07E] text-[#6D4726]'
                                    : seat.isReady
                                      ? 'bg-[#D1FAE5] text-[#065F46]'
                                      : 'bg-[#FEE2E2] text-[#991B1B]'
                              }`}
                            >
                              {seat.isBot
                                ? 'BOT'
                                : seat.isHost
                                  ? 'HOST'
                                  : seat.isReady
                                    ? 'SIAP'
                                    : 'TUNGGU'}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-1.5">
                            <span className="font-pixel text-xs font-bold text-[#241913] truncate">
                              {seat.name}
                              {isMe ? ' (Kamu)' : ''}
                            </span>
                            <span className="flex items-center gap-1 shrink-0 text-[10px] font-bold text-[#241913]">
                              {berry.id === 'chesto' ? (
                                <img
                                  src={CHESTO_ASSET_SRC}
                                  alt="Chesto Berry"
                                  width={14}
                                  height={14}
                                  referrerPolicy="no-referrer"
                                  className="inline-block shrink-0 object-contain"
                                />
                              ) : (
                                <span
                                  className="inline-block h-3 w-3 border border-[#1B1410]"
                                  style={{ backgroundColor: berry.hex }}
                                />
                              )}
                              <span>{berry.name}</span>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Personal Berry Picker */}
                <div>
                  <div className="font-pixel text-xs font-bold text-[#2D5E43]">
                    Pilih Berry Kamu:
                  </div>
                  <div className="mt-1.5 grid grid-cols-1 gap-1.5">
                    {BLENDER_BERRIES.map((berry) => {
                      const active = berry.id === currentBerryId;
                      return (
                        <button
                          key={berry.id}
                          type="button"
                          onClick={() => handleSelectBerry(berry.id)}
                          aria-pressed={active}
                          className={`pixel-btn-sm flex items-center justify-between gap-2 px-3 py-1.5 text-left ${
                            active
                              ? 'bg-[#E5F7EC] ring-2 ring-[#2D6B4F]'
                              : 'bg-[#FFFDF5] hover:bg-[#FFF5D6]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            {berry.id === 'chesto' ? (
                              <img
                                src={CHESTO_ASSET_SRC}
                                alt="Chesto Berry"
                                width={18}
                                height={18}
                                referrerPolicy="no-referrer"
                                className="inline-block shrink-0 object-contain"
                              />
                            ) : (
                              <span
                                className="inline-block h-4 w-4 shrink-0 border-2 border-[#1B1410]"
                                style={{ backgroundColor: berry.hex }}
                                aria-hidden="true"
                              />
                            )}
                            <span className="font-pixel text-xs font-bold text-[#241913]">
                              {berry.name}
                            </span>
                          </span>
                          <span className="text-[11px] font-bold text-[#5C4430] whitespace-nowrap">
                            {berry.flavorLabel} · {berry.colorName} (10)
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Host Bot Mode Toggle */}
                {isHost && (
                  <label className="flex cursor-pointer items-center gap-2 border-2 border-[#1B1410] bg-[#FFF8E2] px-3 py-1.5 text-xs font-bold text-[#241913]">
                    <input
                      type="checkbox"
                      checked={activeSnapshot.botMode === 'same_as_host'}
                      onChange={(e) =>
                        handleSelectBotMode(
                          e.target.checked ? 'same_as_host' : 'random'
                        )
                      }
                      className="h-4 w-4 accent-[#2D6B4F]"
                    />
                    <span>Bot pengisi kursi kosong pakai Berry sama dengan Host</span>
                  </label>
                )}

                {/* Lobby Action Buttons */}
                <div className="flex items-center gap-2 pt-0.5">
                  {activeSnapshot.mode === 'solo' && (
                    <button
                      type="button"
                      onClick={() => {
                        soloEngineRef.current = null;
                        setSoloSnapshot(null);
                      }}
                      className="pixel-btn-sm bg-[#FFFDF5] px-3 py-2 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFF2CC]"
                    >
                      Kembali
                    </button>
                  )}

                  {!isHost && localSeat && (
                    <button
                      type="button"
                      onClick={() => onSetBlenderReady?.(!localSeat.isReady)}
                      className={`pixel-btn flex-1 px-4 py-2 font-pixel text-xs sm:text-sm font-bold text-white ${
                        localSeat.isReady
                          ? 'bg-[#6B7280] hover:bg-[#4B5563]'
                          : 'bg-[#2EB872] hover:bg-[#23A362]'
                      }`}
                    >
                      {localSeat.isReady ? 'Batal Siap' : 'Siap Main!'}
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={handleStartMatch}
                      className="pixel-btn flex-1 bg-[#2EB872] px-4 py-2 font-pixel text-xs sm:text-sm font-bold text-white hover:bg-[#23A362]"
                    >
                      Mulai Blend!
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* SCREEN 2: Countdown & Playing (Authentic GBA Emerald 4-Corner Blender UI) */}
            {activeSnapshot &&
              (activeSnapshot.phase === 'COUNTDOWN' ||
                activeSnapshot.phase === 'PLAYING') && (
                <div className="mt-2.5 space-y-2.5">
                  {/* Compact Time & Target Reminder Strip */}
                  <div className="flex items-center justify-between gap-2 border-2 border-[#1B1410] bg-[#FFFDF5] px-2.5 py-1.5 text-xs font-bold">
                    <span className="text-[#2D5E43]">
                      Sudut Kamu:{' '}
                      <strong className="font-pixel text-[#DC2626]">
                        {localSeat
                          ? BLENDER_SLOT_LABELS[localSeat.slotIndex]
                          : 'Penonton'}
                      </strong>
                    </span>
                    <span className="font-mono-tabular text-[#241913]">
                      {activeSnapshot.timeLeft.toFixed(1)}d / {BLENDER_ROUND_SECONDS}d
                    </span>
                  </div>

                  {/* GBA Emerald 3:2 Blender Machine Canvas */}
                  <div className="mx-auto w-full border-[3px] border-[#1B1410] bg-[#312E59]">
                    <canvas
                      ref={canvasRef}
                      onPointerDown={(e) => {
                        if (activeSnapshot.phase !== 'PLAYING') return;
                        e.preventDefault();
                        handleTapAction();
                      }}
                      className="pixelated block aspect-[3/2] w-full touch-none select-none cursor-pointer"
                      aria-label="Mesin Berry Blender Pokémon Emerald"
                    />
                  </div>

                  {/* Touch "A" Button + Player Hits/Misses */}
                  <div className="flex items-center gap-2.5">
                    <div className="flex flex-1 flex-col justify-center border-2 border-[#1B1410] bg-[#FFFDF5] px-2.5 py-1.5 text-[11px] font-bold text-[#5C4430]">
                      <div className="flex justify-between">
                        <span>Tepat / Sempurna</span>
                        <span className="font-mono-tabular text-[#1F7A4D]">
                          {localSeat?.hits ?? 0} ({localSeat?.perfects ?? 0})
                        </span>
                      </div>
                      <div className="mt-0.5 flex justify-between">
                        <span>Meleset / Terlewat</span>
                        <span className="font-mono-tabular text-[#C8403A]">
                          {localSeat?.misses ?? 0}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={activeSnapshot.phase !== 'PLAYING'}
                      onPointerDown={(e) => {
                        if (activeSnapshot.phase !== 'PLAYING') return;
                        e.preventDefault();
                        handleTapAction();
                      }}
                      className={`pixel-btn touch-none select-none px-7 py-3 font-pixel text-xl font-bold text-white whitespace-nowrap ${
                        activeSnapshot.phase !== 'PLAYING'
                          ? 'cursor-not-allowed bg-[#9CA3AF] opacity-70'
                          : pressedVisual
                            ? 'translate-y-0.5 bg-[#C8403A]'
                            : 'bg-[#E76F51] hover:bg-[#D45E41]'
                      }`}
                    >
                      A
                    </button>
                  </div>
                </div>
              )}

            {/* SCREEN 3: Pokéblock Result */}
            {activeSnapshot &&
              activeSnapshot.phase === 'RESULT' &&
              activeSnapshot.result && (
                <div className="mt-3 space-y-3">
                  <div className="rpg-card-shell flex flex-col items-center bg-[#FDEFC8] p-3.5 text-center">
                    <div
                      className="h-16 w-16 border-[3px] border-[#1B1410]"
                      style={{
                        background:
                          activeSnapshot.result.blockColors.length > 1
                            ? `linear-gradient(135deg, ${activeSnapshot.result.blockColors[0]} 0%, ${activeSnapshot.result.blockColors[0]} 50%, ${activeSnapshot.result.blockColors[1]} 50%, ${activeSnapshot.result.blockColors[1]} 100%)`
                            : activeSnapshot.result.blockColors[0],
                      }}
                      aria-label={`Warna Pokéblock ${activeSnapshot.result.blockName}`}
                    />
                    <h3 className="mt-2 font-pixel text-lg font-bold text-[#241913]">
                      Pokéblock {activeSnapshot.result.blockName}
                    </h3>
                    <div className="mt-1 font-pixel text-sm font-bold text-[#2D6B4F]">
                      Level {activeSnapshot.result.level} · Maks{' '}
                      {activeSnapshot.result.maxRpm} RPM
                    </div>
                  </div>

                  {/* Per-Seat Breakdown (All 4 Players / Bots) */}
                  <div className="border-2 border-[#1B1410] bg-[#FFFDF5] p-2.5 text-xs">
                    <div className="font-pixel text-[11px] font-bold text-[#2D5E43]">
                      Kontribusi Peserta &amp; Berry
                    </div>
                    <div className="mt-1.5 space-y-1">
                      {activeSnapshot.seats.map((seat) => {
                        const berry = BLENDER_BERRY_MAP[seat.berryId];
                        return (
                          <div
                            key={seat.slotIndex}
                            className="flex items-center justify-between gap-2 border-b border-[#E5DEC9] pb-1 last:border-b-0 last:pb-0"
                          >
                            <span className="flex items-center gap-1.5 font-bold text-[#241913] min-w-0">
                              {berry.id === 'chesto' ? (
                                <img
                                  src={CHESTO_ASSET_SRC}
                                  alt="Chesto Berry"
                                  width={14}
                                  height={14}
                                  referrerPolicy="no-referrer"
                                  className="inline-block shrink-0 object-contain"
                                />
                              ) : (
                                <span
                                  className="inline-block h-3 w-3 shrink-0 border border-[#1B1410]"
                                  style={{ backgroundColor: berry.hex }}
                                />
                              )}
                              <span className="truncate">
                                {seat.name} ({berry.name})
                              </span>
                            </span>
                            <span className="font-mono-tabular text-[11px] font-bold text-[#5C4430] shrink-0">
                              {seat.hits} hit ({seat.perfects}◎) · {seat.misses}✕
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    {isHost ? (
                      <button
                        type="button"
                        onClick={handleReturnToLobbyOrMenu}
                        className="pixel-btn flex-1 bg-[#2EB872] px-4 py-2.5 font-pixel text-xs sm:text-sm font-bold text-white hover:bg-[#23A362] whitespace-nowrap"
                      >
                        Blend lagi
                      </button>
                    ) : (
                      <div className="flex-1 border-2 border-[#1B1410] bg-[#FFFDF5] px-3 py-2 text-center font-pixel text-[11px] font-bold text-[#5C4430]">
                        Menunggu Host mulai ulang...
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleCloseModal}
                      className="pixel-btn bg-[#DF7E13] px-4 py-2.5 font-pixel text-xs sm:text-sm font-bold text-white hover:bg-[#CE710B] whitespace-nowrap"
                    >
                      Selesai
                    </button>
                  </div>
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
};
