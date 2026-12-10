import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BerryBlender } from './components/BerryBlender.tsx';
import { EndModal } from './components/EndModal.tsx';
import { GameHud } from './components/GameHud.tsx';
import { LobbyOverlay } from './components/LobbyOverlay.tsx';
import { MobileController } from './components/MobileController.tsx';
import { OwlbearPopover } from './components/OwlbearPopover.tsx';
import { PrepModal } from './components/PrepModal.tsx';
import { soundManager } from './game/audio.ts';
import { ClientWorldView } from './game/clientView.ts';
import {
  PLAYER_PALETTES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './game/constants.ts';
import {
  broadcastOwlbearRoomInvite,
  clearOwlbearRoomInvite,
  closeOwlbearGameModal,
  expandOwlbearPopover,
  getInitialOwlbearParams,
  initOwlbearSdk,
  isOwlbearAvailable,
  openOwlbearGameModal,
  type OwlbearRoomInvite,
} from './game/owlbear.ts';
import { OwlbearCoopClient } from './game/owlbearCoop.ts';
import type {
  BlenderBerryId,
  BlenderBotMode,
  BlenderSnapshot,
  BlenderTapEvent,
} from './game/blenderEngine.ts';
import { OwlbearBlenderClient } from './game/blenderOwlbear.ts';
import { renderClientWorld } from './game/renderer.ts';
import { ServerFarmEngine } from './game/serverEngine.ts';
import type {
  FxEvent,
  LobbyMember,
  RoomInfo,
  ScreenMode,
  SpectatorOffer,
  StageLevel,
  WorldSnapshot,
} from './game/types.ts';

const SOLO_PLAYER_ID = 'solo_1';

function sanitizeSoloName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 14);
  return cleaned.length > 0 ? cleaned : 'Petani';
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 900
  );
}

function buildHudSignature(snap: WorldSnapshot): string {
  const sec = Math.ceil(snap.timeRemaining);
  let healthy = 0;
  for (let i = 0; i < snap.plots.length; i++) {
    const st = snap.plots[i].stage;
    if (st !== 'empty' && st !== 'withered') healthy++;
  }
  const pSig = snap.players
    .map((p) => {
      const cd = p.whistleCooldown > 0 ? Math.ceil(p.whistleCooldown * 10) : 0;
      const sc = snap.phase === 'PREP' ? `${p.skillCheck.rolled ? 1 : 0}:${p.skillCheck.totalRoll ?? ''}` : '';
      return `${p.id},${p.heldRackId ?? ''},${p.heldTool ?? ''},${p.heldSeed ?? ''},${p.buffedTool ?? ''},${cd},${sc}`;
    })
    .join(';');
  const rSig = snap.racks
    .map((r) => `${r.occupiedByPlayerId ?? ''}:${r.pailWater}:${r.basketBerries.length}`)
    .join(';');
  return `${snap.phase}|${snap.stage}|${sec}|${snap.weather}|${snap.wellWater}|${healthy}|${snap.delivered.oran},${snap.delivered.chesto},${snap.delivered.sitrus}|${snap.crittersRepelled}|${pSig}|${rSig}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewRef = useRef<ClientWorldView | null>(null);
  if (!viewRef.current) {
    viewRef.current = new ClientWorldView();
  }

  const wsRef = useRef<WebSocket | null>(null);
  const wsConnectedRef = useRef<boolean>(false);
  const socketPlayerIdRef = useRef<string | null>(null);
  const soloEngineRef = useRef<ServerFarmEngine | null>(null);
  const heldKeysRef = useRef<Set<string>>(new Set());
  const touchMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastSentMoveRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastTouchNetSendRef = useRef<number>(0);
  const localPlayerIdRef = useRef<string | null>(null);

  const owlbearParams = useMemo(() => getInitialOwlbearParams(), []);

  const [screenMode, setScreenMode] = useState<ScreenMode>('CONNECTING');
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState<string>('Petani');
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [showMobileControls, setShowMobileControls] = useState<boolean>(() =>
    detectTouchDevice()
  );
  const userToggledMobileRef = useRef<boolean>(false);
  const [popoverExpanded, setPopoverExpanded] = useState<boolean>(false);
  const [obrRole, setObrRole] = useState<'GM' | 'PLAYER'>('PLAYER');
  const [obrInvite, setObrInvite] = useState<OwlbearRoomInvite | null>(null);
  const [obrBroadcastSent, setObrBroadcastSent] = useState<boolean>(false);
  const [wsOffline, setWsOffline] = useState<boolean>(false);
  const [coopTransport, setCoopTransport] = useState<'ws' | 'owlbear' | 'none'>('none');
  const [selectedStage, setSelectedStage] = useState<StageLevel>(1);
  const [isSpectator, setIsSpectator] = useState<boolean>(false);
  const [spectateOffer, setSpectateOffer] = useState<SpectatorOffer | null>(null);
  const [showBlender, setShowBlender] = useState<boolean>(false);
  const [blenderSnapshot, setBlenderSnapshot] =
    useState<BlenderSnapshot | null>(null);
  const [blenderPlayerId, setBlenderPlayerId] = useState<string | null>(null);
  const [blenderEvents, setBlenderEvents] = useState<BlenderTapEvent[]>([]);
  const [blenderError, setBlenderError] = useState<string | null>(null);
  const [hudSnapshot, setHudSnapshot] = useState<WorldSnapshot>(() =>
    viewRef.current!.snapshot
  );

  const selectedStageRef = useRef<StageLevel>(1);
  selectedStageRef.current = selectedStage;
  const isSpectatorRef = useRef<boolean>(false);
  isSpectatorRef.current = isSpectator;
  const screenModeRef = useRef<ScreenMode>('CONNECTING');
  screenModeRef.current = screenMode;
  const playerNameRef = useRef<string>(playerName);
  playerNameRef.current = playerName;
  const nameEditedRef = useRef<boolean>(false);
  const obrRoleRef = useRef<'GM' | 'PLAYER'>('PLAYER');
  obrRoleRef.current = obrRole;
  const obrReadyRef = useRef<boolean>(false);
  const activeCoopModeRef = useRef<'ws' | 'owlbear'>('ws');
  const obrCoopRef = useRef<OwlbearCoopClient | null>(null);
  const activeBlenderModeRef = useRef<'ws' | 'owlbear'>('ws');
  const obrBlenderRef = useRef<OwlbearBlenderClient | null>(null);
  const pendingAutoJoinRef = useRef<string | null>(owlbearParams.autoJoinRoomCode);
  const obrBroadcastTimerRef = useRef<number | null>(null);
  const targetFlyInstanceRef = useRef<string | null>(null);
  const pendingFlyActionRef = useRef<
    | { kind: 'farm'; action: 'join' | 'spectate'; code: string }
    | { kind: 'blender'; code: string; berryId: BlenderBerryId }
    | null
  >(null);
  const wsConnectFnRef = useRef<((flyInstance?: string | null) => void) | null>(null);
  const wasHostInWsRoomRef = useRef<boolean>(false);
  const lastBlenderJoinBerryRef = useRef<BlenderBerryId>('chesto');
  const obrInviteRef = useRef<OwlbearRoomInvite | null>(null);
  obrInviteRef.current = obrInvite;
  const lastHudSigRef = useRef<string>('');
  const lastHudPromptRef = useRef<string | null>(null);

  const syncHudSnapshotIfNeeded = useCallback(
    (snap: WorldSnapshot, force = false) => {
      const sig = buildHudSignature(snap);
      const promptLabel = viewRef.current?.localPrompt?.label ?? null;
      if (
        !force &&
        sig === lastHudSigRef.current &&
        promptLabel === lastHudPromptRef.current
      ) {
        return;
      }
      lastHudSigRef.current = sig;
      lastHudPromptRef.current = promptLabel;
      setHudSnapshot(snap);
    },
    []
  );

  const handleChangeName = useCallback((nextName: string) => {
    nameEditedRef.current = true;
    setPlayerName(nextName);
  }, []);

  const sendSocket = useCallback((payload: unknown): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  // Initialize Owlbear Rodeo SDK & Owlbear Co-op Client if embedded inside Owlbear
  useEffect(() => {
    const coop = new OwlbearCoopClient({
      onRoomJoined: (joinedId, nextRoom) => {
        activeCoopModeRef.current = 'owlbear';
        setCoopTransport('owlbear');
        localPlayerIdRef.current = joinedId;
        setPlayerId(joinedId);
        setIsSpectator(false);
        setSpectateOffer(null);
        setRoom(nextRoom);
        if (nextRoom.stage) setSelectedStage(nextRoom.stage);
        setErrorMsg(null);
        setScreenMode('ROOM_LOBBY');
      },
      onSpectateOffer: (offer) => {
        setErrorMsg(null);
        setSpectateOffer(offer);
      },
      onSpectatingJoined: (joinedId, nextRoom) => {
        activeCoopModeRef.current = 'owlbear';
        setCoopTransport('owlbear');
        localPlayerIdRef.current = joinedId;
        setPlayerId(joinedId);
        setIsSpectator(true);
        setSpectateOffer(null);
        setRoom(nextRoom);
        if (nextRoom.stage) setSelectedStage(nextRoom.stage);
        setErrorMsg(null);
        if (nextRoom.phase === 'LOBBY') {
          soundManager.stopBgm();
          viewRef.current?.resetToPreview();
          setScreenMode('ROOM_LOBBY');
        } else {
          setScreenMode('IN_GAME');
          if (nextRoom.phase === 'PLAYING') {
            soundManager.startBgm();
          } else {
            soundManager.stopBgm();
          }
        }
      },
      onRoomUpdate: (nextRoom) => {
        setRoom(nextRoom);
        if (nextRoom.stage) setSelectedStage(nextRoom.stage);
        if (nextRoom.phase === 'LOBBY') {
          soundManager.stopBgm();
          viewRef.current?.resetToPreview();
          setScreenMode('ROOM_LOBBY');
        } else {
          setScreenMode('IN_GAME');
          if (nextRoom.phase === 'PLAYING') {
            soundManager.startBgm();
          } else {
            soundManager.stopBgm();
          }
        }
      },
      onRoomLeft: () => {
        soundManager.stopBgm();
        setIsSpectator(false);
        setSpectateOffer(null);
        setRoom(null);
        viewRef.current?.resetToPreview();
        localPlayerIdRef.current = coop.getPlayerId() ?? socketPlayerIdRef.current;
        setPlayerId(localPlayerIdRef.current);
        setScreenMode(
          wsConnectedRef.current || obrReadyRef.current ? 'HOME_LOBBY' : 'CONNECTING'
        );
      },
      onError: (message) => {
        setErrorMsg(message);
      },
      onWorldSnapshot: (snap) => {
        if (screenModeRef.current === 'SOLO_GAME') return;
        viewRef.current?.applyServerSnapshot(snap);
        syncHudSnapshotIfNeeded(snap);
      },
      onWorldFx: (events) => {
        if (screenModeRef.current === 'SOLO_GAME') return;
        viewRef.current?.applyFxEvents(events);
      },
      onInvite: (invite) => {
        setObrInvite(invite);
      },
    });
    obrCoopRef.current = coop;

    const obrBlender = new OwlbearBlenderClient({
      onJoined: (joinedId, snapshot) => {
        activeBlenderModeRef.current = 'owlbear';
        setBlenderError(null);
        setBlenderEvents([]);
        setBlenderPlayerId(joinedId);
        setBlenderSnapshot(snapshot);
      },
      onSnapshot: (snapshot) => {
        setBlenderSnapshot(snapshot);
      },
      onEvents: (events) => {
        setBlenderEvents(events);
      },
      onLeft: () => {
        setBlenderSnapshot(null);
        setBlenderEvents([]);
      },
      onError: (message) => {
        setBlenderError(message);
      },
    });
    obrBlenderRef.current = obrBlender;

    let fallbackTimer: number | null = null;
    let disposedEffect = false;

    const activateOwlbearCoopIfNoWs = () => {
      if (disposedEffect || wsConnectedRef.current || !obrReadyRef.current) return;
      activeCoopModeRef.current = 'owlbear';
      setCoopTransport('owlbear');
      const obrId = coop.getPlayerId();
      if (screenModeRef.current !== 'SOLO_GAME' && obrId) {
        localPlayerIdRef.current = obrId;
        setPlayerId(obrId);
        setScreenMode((prev) => (prev === 'CONNECTING' ? 'HOME_LOBBY' : prev));
        const autoCode = pendingAutoJoinRef.current;
        if (autoCode && owlbearParams.surfaceMode !== 'popover') {
          pendingAutoJoinRef.current = null;
          coop.joinRoom(autoCode, playerNameRef.current);
        }
      }
    };

    const cleanupSdk = initOwlbearSdk({
      onReady: ({ playerName: obrName, role, connectionId }) => {
        setObrRole(role);
        obrRoleRef.current = role;
        obrReadyRef.current = true;
        coop.attach(connectionId, role);
        obrBlender.attach(connectionId);

        if (!nameEditedRef.current && obrName) {
          setPlayerName(obrName);
          playerNameRef.current = obrName;
        }

        if (!wsConnectedRef.current) {
          const configuredWs = (
            import.meta.env.VITE_WS_URL as string | undefined
          )?.trim();
          const staticHost =
            !configuredWs &&
            (window.location.hostname.endsWith('.vercel.app') ||
              window.location.hostname.endsWith('.netlify.app') ||
              window.location.hostname.endsWith('.pages.dev') ||
              window.location.hostname.endsWith('.web.app'));

          if (staticHost) {
            activateOwlbearCoopIfNoWs();
          } else {
            // Probe /api/health before falling back to Owlbear broadcast so Fly.io/Node
            // users with slower TLS handshakes never split across ws & owlbear transports.
            const checkBackendAndWait = async () => {
              let hasBackend = Boolean(configuredWs);
              if (!hasBackend) {
                const controller = new AbortController();
                const abortTimer = window.setTimeout(() => controller.abort(), 2500);
                try {
                  const res = await fetch('/api/health', {
                    cache: 'no-store',
                    signal: controller.signal,
                  });
                  const ct = res.headers.get('content-type') || '';
                  if (res.ok && ct.includes('application/json')) {
                    const data = (await res.json()) as { ok?: boolean };
                    hasBackend = Boolean(data?.ok);
                  }
                } catch {
                  hasBackend = false;
                } finally {
                  clearTimeout(abortTimer);
                }
              }

              if (disposedEffect || wsConnectedRef.current) return;
              if (!hasBackend) {
                activateOwlbearCoopIfNoWs();
              } else {
                // Backend exists: give WebSocket plenty of time (8s) before falling back
                fallbackTimer = window.setTimeout(activateOwlbearCoopIfNoWs, 8000);
              }
            };
            void checkBackendAndWait();
          }
        }
      },
      onInvite: (invite) => {
        setObrInvite(invite);
      },
    });

    const handleBeforeUnload = () => {
      coop.dispose();
      obrBlender.detach();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      disposedEffect = true;
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (fallbackTimer !== null) clearTimeout(fallbackTimer);
      cleanupSdk();
      coop.dispose();
      obrCoopRef.current = null;
      obrBlender.detach();
      obrBlenderRef.current = null;
      if (obrBroadcastTimerRef.current !== null) {
        clearTimeout(obrBroadcastTimerRef.current);
      }
    };
  }, [owlbearParams.surfaceMode]);

  // Connect WebSocket with automatic reconnect
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | null = null;
    let failedAttempts = 0;

    const connect = (flyInstanceOverride?: string | null) => {
      if (closedByUnmount) return;
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }

      const configuredWs = (
        import.meta.env.VITE_WS_URL as string | undefined
      )?.trim();
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const baseUrl = configuredWs
        ? configuredWs
        : `${proto}//${window.location.host}/ws`;
      const targetInstance =
        flyInstanceOverride !== undefined
          ? flyInstanceOverride
          : targetFlyInstanceRef.current;
      const url = targetInstance
        ? `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}fly_instance=${encodeURIComponent(targetInstance)}`
        : baseUrl;
      const isStaticHostWithoutWs =
        !configuredWs &&
        (window.location.hostname.endsWith('.vercel.app') ||
          window.location.hostname.endsWith('.netlify.app') ||
          window.location.hostname.endsWith('.pages.dev') ||
          window.location.hostname.endsWith('.web.app'));

      const prevWs = wsRef.current;
      if (prevWs && prevWs.readyState !== WebSocket.CLOSED) {
        try {
          prevWs.close();
        } catch {
          // Ignore close error on stale socket
        }
      }

      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        setWsOffline(true);
        if (obrReadyRef.current) {
          setCoopTransport('owlbear');
          setScreenMode((prev) => (prev === 'CONNECTING' ? 'HOME_LOBBY' : prev));
        }
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (wsRef.current !== ws) return;
        wsConnectedRef.current = true;
        failedAttempts = 0;
        setWsOffline(false);
        setErrorMsg(null);
        if (!obrCoopRef.current?.isInRoom()) {
          activeCoopModeRef.current = 'ws';
          setCoopTransport('ws');
        }
      };

      ws.onmessage = (event) => {
        if (wsRef.current !== ws) return;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }

        const type = msg.type;

        if (type === 'welcome' && typeof msg.playerId === 'string') {
          socketPlayerIdRef.current = msg.playerId;
          if (screenModeRef.current !== 'SOLO_GAME') {
            localPlayerIdRef.current = msg.playerId;
            setPlayerId(msg.playerId);
            setScreenMode((prev) =>
              prev === 'CONNECTING' ? 'HOME_LOBBY' : prev
            );
            const flyAction = pendingFlyActionRef.current;
            if (flyAction) {
              pendingFlyActionRef.current = null;
              if (flyAction.kind === 'farm') {
                ws.send(
                  JSON.stringify({
                    type: flyAction.action === 'spectate' ? 'room:spectate' : 'room:join',
                    name: playerNameRef.current,
                    code: flyAction.code,
                  })
                );
              } else {
                ws.send(
                  JSON.stringify({
                    type: 'blender:join',
                    code: flyAction.code,
                    name: playerNameRef.current,
                    berryId: flyAction.berryId,
                  })
                );
              }
              return;
            }
            const autoCode = pendingAutoJoinRef.current;
            if (autoCode) {
              pendingAutoJoinRef.current = null;
              ws.send(
                JSON.stringify({
                  type: 'room:join',
                  name: playerNameRef.current,
                  code: autoCode,
                })
              );
            }
          }
          return;
        }

        if (
          type === 'room:fly_redirect' &&
          typeof msg.machineId === 'string' &&
          typeof msg.code === 'string'
        ) {
          targetFlyInstanceRef.current = msg.machineId;
          pendingFlyActionRef.current = {
            kind: 'farm',
            action: msg.action === 'spectate' ? 'spectate' : 'join',
            code: msg.code,
          };
          wsConnectedRef.current = false;
          connect(msg.machineId);
          return;
        }

        if (
          type === 'blender:fly_redirect' &&
          typeof msg.machineId === 'string' &&
          typeof msg.code === 'string'
        ) {
          targetFlyInstanceRef.current = msg.machineId;
          pendingFlyActionRef.current = {
            kind: 'blender',
            code: msg.code,
            berryId: lastBlenderJoinBerryRef.current,
          };
          wsConnectedRef.current = false;
          connect(msg.machineId);
          return;
        }

        if (type === 'room:joined') {
          const joinedId = msg.playerId as string;
          const nextRoom = msg.room as RoomInfo;
          socketPlayerIdRef.current = joinedId;
          localPlayerIdRef.current = joinedId;
          wasHostInWsRoomRef.current = nextRoom.hostId === joinedId;
          setPlayerId(joinedId);
          setIsSpectator(false);
          setSpectateOffer(null);
          setRoom(nextRoom);
          if (nextRoom.stage) setSelectedStage(nextRoom.stage);
          setErrorMsg(null);
          setScreenMode('ROOM_LOBBY');
          if (nextRoom.hostId === joinedId && isOwlbearAvailable()) {
            void broadcastOwlbearRoomInvite(
              nextRoom.code,
              playerNameRef.current,
              obrRoleRef.current
            );
          }
          return;
        }

        if (type === 'room:spectate_offer' && msg.offer) {
          setErrorMsg(null);
          setSpectateOffer(msg.offer as SpectatorOffer);
          return;
        }

        if (type === 'room:spectating') {
          const joinedId = msg.playerId as string;
          const nextRoom = msg.room as RoomInfo;
          socketPlayerIdRef.current = joinedId;
          localPlayerIdRef.current = joinedId;
          wasHostInWsRoomRef.current = false;
          setPlayerId(joinedId);
          setIsSpectator(true);
          setSpectateOffer(null);
          setRoom(nextRoom);
          if (nextRoom.stage) setSelectedStage(nextRoom.stage);
          setErrorMsg(null);
          if (nextRoom.phase === 'LOBBY') {
            soundManager.stopBgm();
            viewRef.current?.resetToPreview();
            setScreenMode('ROOM_LOBBY');
          } else {
            setScreenMode('IN_GAME');
            if (nextRoom.phase === 'PLAYING') {
              soundManager.startBgm();
            } else {
              soundManager.stopBgm();
            }
          }
          return;
        }

        if (type === 'room:update') {
          const nextRoom = msg.room as RoomInfo;
          const isNowHost = nextRoom.hostId === socketPlayerIdRef.current;
          wasHostInWsRoomRef.current = isNowHost;
          setRoom(nextRoom);
          if (nextRoom.stage) setSelectedStage(nextRoom.stage);
          if (nextRoom.phase === 'LOBBY') {
            soundManager.stopBgm();
            viewRef.current?.resetToPreview();
            setScreenMode('ROOM_LOBBY');
          } else {
            if (isNowHost && isOwlbearAvailable()) {
              void clearOwlbearRoomInvite(obrRoleRef.current);
            }
            setScreenMode('IN_GAME');
            if (nextRoom.phase === 'PLAYING') {
              soundManager.startBgm();
            } else {
              soundManager.stopBgm();
            }
          }
          return;
        }

        if (type === 'room:left') {
          if (wasHostInWsRoomRef.current && isOwlbearAvailable()) {
            void clearOwlbearRoomInvite(obrRoleRef.current);
          }
          wasHostInWsRoomRef.current = false;
          targetFlyInstanceRef.current = null;
          soundManager.stopBgm();
          setIsSpectator(false);
          setSpectateOffer(null);
          setRoom(null);
          viewRef.current?.resetToPreview();
          setScreenMode('HOME_LOBBY');
          return;
        }

        if (type === 'room:error' && typeof msg.message === 'string') {
          setErrorMsg(msg.message);
          if (
            msg.message.toLowerCase().includes('tidak ditemukan') &&
            obrInviteRef.current &&
            msg.message.toUpperCase().includes(obrInviteRef.current.code)
          ) {
            setObrInvite(null);
          }
          return;
        }

        if (type === 'world:snapshot' && msg.snapshot) {
          if (screenModeRef.current === 'SOLO_GAME') return;
          const snap = msg.snapshot as WorldSnapshot;
          viewRef.current?.applyServerSnapshot(snap);
          syncHudSnapshotIfNeeded(snap);
          return;
        }

        if (type === 'world:fx' && Array.isArray(msg.events)) {
          if (screenModeRef.current === 'SOLO_GAME') return;
          viewRef.current?.applyFxEvents(msg.events as FxEvent[]);
          return;
        }

        if (type === 'blender:joined' && msg.snapshot) {
          activeBlenderModeRef.current = 'ws';
          setBlenderError(null);
          setBlenderEvents([]);
          setBlenderPlayerId(
            typeof msg.playerId === 'string'
              ? msg.playerId
              : socketPlayerIdRef.current
          );
          setBlenderSnapshot(msg.snapshot as BlenderSnapshot);
          return;
        }

        if (type === 'blender:snapshot' && msg.snapshot) {
          setBlenderSnapshot(msg.snapshot as BlenderSnapshot);
          return;
        }

        if (type === 'blender:events' && Array.isArray(msg.events)) {
          setBlenderEvents(msg.events as BlenderTapEvent[]);
          return;
        }

        if (type === 'blender:left') {
          setBlenderSnapshot(null);
          setBlenderEvents([]);
          return;
        }

        if (type === 'blender:error' && typeof msg.message === 'string') {
          setBlenderError(msg.message);
        }
      };

      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        const wasConnected = wsConnectedRef.current;
        wsConnectedRef.current = false;
        if (closedByUnmount) return;
        // If targeted Fly instance died/failed, clear sticky target on retry
        if (!wasConnected && targetFlyInstanceRef.current) {
          targetFlyInstanceRef.current = null;
          pendingFlyActionRef.current = null;
        }
        failedAttempts = wasConnected ? 1 : failedAttempts + 1;
        if ((!wasConnected && failedAttempts >= 2) || (!wasConnected && isStaticHostWithoutWs)) {
          setWsOffline(true);
        }

        if (obrCoopRef.current?.isInRoom()) {
          // Stay safely inside active Owlbear Co-op room
          return;
        }

        if (
          obrReadyRef.current &&
          obrCoopRef.current?.isAttached() &&
          (isStaticHostWithoutWs || failedAttempts >= 2)
        ) {
          activeCoopModeRef.current = 'owlbear';
          setCoopTransport('owlbear');
          if (screenModeRef.current !== 'SOLO_GAME') {
            const obrId = obrCoopRef.current.getPlayerId();
            if (obrId) {
              localPlayerIdRef.current = obrId;
              setPlayerId(obrId);
            }
            setScreenMode((prev) => (prev === 'CONNECTING' ? 'HOME_LOBBY' : prev));
            const autoCode = pendingAutoJoinRef.current;
            if (autoCode && owlbearParams.surfaceMode !== 'popover') {
              pendingAutoJoinRef.current = null;
              obrCoopRef.current.joinRoom(autoCode, playerNameRef.current);
            }
          }
          // Retry WS infrequently in background only if not on static host
          if (!isStaticHostWithoutWs) {
            reconnectTimer = window.setTimeout(() => connect(), 10000);
          }
          return;
        }

        if (screenModeRef.current !== 'SOLO_GAME') {
          soundManager.stopBgm();
          setIsSpectator(false);
          setSpectateOffer(null);
          setRoom(null);
          setCoopTransport('none');
          setScreenMode('CONNECTING');
        }
        reconnectTimer = window.setTimeout(
          () => connect(),
          failedAttempts >= 2 ? 6000 : 1500
        );
      };
    };

    wsConnectFnRef.current = connect;
    connect();

    return () => {
      closedByUnmount = true;
      wsConnectFnRef.current = null;
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      soundManager.stopBgm();
      wsRef.current?.close();
    };
  }, [owlbearParams.surfaceMode]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = soundManager.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) {
      if (
        screenModeRef.current === 'IN_GAME' ||
        (screenModeRef.current === 'SOLO_GAME' &&
          soloEngineRef.current?.phase === 'PLAYING')
      ) {
        soundManager.startBgm();
      }
    }
  }, []);

  const handleToggleMobileControls = useCallback(() => {
    userToggledMobileRef.current = true;
    setShowMobileControls((prev) => !prev);
  }, []);

  // Auto-enable touch controller if user touches screen on hybrid/mobile devices
  useEffect(() => {
    const onFirstTouch = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && !userToggledMobileRef.current) {
        setShowMobileControls(true);
      }
    };
    window.addEventListener('pointerdown', onFirstTouch, { passive: true });
    return () => window.removeEventListener('pointerdown', onFirstTouch);
  }, []);

  const handleStartSolo = useCallback(
    (stageOverride?: StageLevel) => {
      soundManager.unlock();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      heldKeysRef.current.clear();
      touchMoveRef.current = { x: 0, y: 0 };
      lastSentMoveRef.current = { x: 0, y: 0 };

      const stageToPlay = stageOverride ?? selectedStageRef.current;
      const palette = PLAYER_PALETTES[0];
      const soloMember: LobbyMember = {
        id: SOLO_PLAYER_ID,
        name: sanitizeSoloName(playerName),
        slotIndex: 0,
        capColor: palette.capColor,
        scarfColor: palette.scarfColor,
        isHost: true,
        isReady: true,
      };

      const engine = new ServerFarmEngine([soloMember], stageToPlay);
      soloEngineRef.current = engine;
      localPlayerIdRef.current = SOLO_PLAYER_ID;
      setPlayerId(SOLO_PLAYER_ID);
      setErrorMsg(null);

      viewRef.current?.resetToPreview();
      const initialSnap = engine.getSnapshot();
      viewRef.current?.applyServerSnapshot(initialSnap);
      setHudSnapshot(initialSnap);
      setScreenMode('SOLO_GAME');
    },
    [playerName]
  );

  const handleToggleSoloPause = useCallback(() => {
    const engine = soloEngineRef.current;
    if (!engine || screenModeRef.current !== 'SOLO_GAME') return;
    if (engine.phase === 'PLAYING') {
      engine.phase = 'PAUSED';
      engine.setPlayerInput(SOLO_PLAYER_ID, 0, 0);
      heldKeysRef.current.clear();
      touchMoveRef.current = { x: 0, y: 0 };
      soundManager.stopBgm();
    } else if (engine.phase === 'PAUSED') {
      engine.phase = 'PLAYING';
      soundManager.startBgm();
    } else {
      return;
    }
    const snap = engine.getSnapshot();
    viewRef.current?.applyServerSnapshot(snap);
    setHudSnapshot(snap);
  }, []);

  const handleReturnToMenuFromSolo = useCallback(() => {
    soundManager.stopBgm();
    soloEngineRef.current = null;
    heldKeysRef.current.clear();
    lastSentMoveRef.current = { x: 0, y: 0 };

    localPlayerIdRef.current =
      socketPlayerIdRef.current ?? obrCoopRef.current?.getPlayerId() ?? null;
    setPlayerId(localPlayerIdRef.current);
    viewRef.current?.resetToPreview();
    setHudSnapshot(viewRef.current!.snapshot);
    setScreenMode(
      wsConnectedRef.current || obrReadyRef.current ? 'HOME_LOBBY' : 'CONNECTING'
    );
  }, []);

  const shouldUseOwlbearCoop = useCallback((): boolean => {
    if (obrCoopRef.current?.isInRoom()) return true;
    return Boolean(
      !wsConnectedRef.current &&
        obrReadyRef.current &&
        obrCoopRef.current?.isAttached()
    );
  }, []);

  const handleCreateRoom = useCallback(() => {
    soundManager.unlock();
    setErrorMsg(null);
    setSpectateOffer(null);
    if (shouldUseOwlbearCoop()) {
      activeCoopModeRef.current = 'owlbear';
      obrCoopRef.current?.createRoom(playerName, selectedStageRef.current);
      return;
    }
    activeCoopModeRef.current = 'ws';
    targetFlyInstanceRef.current = null;
    if (
      !sendSocket({
        type: 'room:create',
        name: playerName,
        stage: selectedStageRef.current,
      })
    ) {
      setErrorMsg('Sedang menyambung ulang ke server, coba 1–2 detik lagi.');
    }
  }, [playerName, sendSocket, shouldUseOwlbearCoop]);

  const handleSelectStage = useCallback(
    (stage: StageLevel) => {
      setSelectedStage(stage);
      if (screenModeRef.current === 'ROOM_LOBBY') {
        if (
          activeCoopModeRef.current === 'owlbear' ||
          obrCoopRef.current?.isInRoom()
        ) {
          obrCoopRef.current?.setStage(stage);
          return;
        }
        sendSocket({ type: 'room:set_stage', stage });
      }
    },
    [sendSocket]
  );

  const handleJoinRoom = useCallback(
    (code: string) => {
      soundManager.unlock();
      setErrorMsg(null);
      setSpectateOffer(null);
      const cleanedCode = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (shouldUseOwlbearCoop()) {
        activeCoopModeRef.current = 'owlbear';
        obrCoopRef.current?.joinRoom(cleanedCode, playerName);
        return;
      }
      activeCoopModeRef.current = 'ws';
      if (
        !sendSocket({ type: 'room:join', name: playerName, code: cleanedCode })
      ) {
        setErrorMsg('Sedang menyambung ulang ke server, coba 1–2 detik lagi.');
      }
    },
    [playerName, sendSocket, shouldUseOwlbearCoop]
  );

  const handleConfirmSpectate = useCallback(() => {
    if (!spectateOffer) return;
    soundManager.unlock();
    setErrorMsg(null);
    if (shouldUseOwlbearCoop()) {
      activeCoopModeRef.current = 'owlbear';
      obrCoopRef.current?.spectateRoom(spectateOffer.code, playerName);
      return;
    }
    activeCoopModeRef.current = 'ws';
    if (
      !sendSocket({
        type: 'room:spectate',
        name: playerName,
        code: spectateOffer.code,
      })
    ) {
      setErrorMsg('Sedang menyambung ulang ke server, coba 1–2 detik lagi.');
    }
  }, [playerName, sendSocket, shouldUseOwlbearCoop, spectateOffer]);

  const handleCancelSpectate = useCallback(() => {
    setSpectateOffer(null);
  }, []);

  const handleToggleReady = useCallback(
    (nextReady: boolean) => {
      soundManager.unlock();
      if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
        obrCoopRef.current?.setReady(nextReady);
        return;
      }
      sendSocket({ type: 'room:ready', isReady: nextReady });
    },
    [sendSocket]
  );

  const handleStartGame = useCallback(() => {
    soundManager.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
      obrCoopRef.current?.startGame();
      return;
    }
    sendSocket({ type: 'room:start' });
  }, [sendSocket]);

  const handleRestart = useCallback(() => {
    if (screenModeRef.current === 'SOLO_GAME') {
      const activeStage = soloEngineRef.current?.stage ?? selectedStageRef.current;
      handleStartSolo(activeStage);
      return;
    }
    soundManager.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
      obrCoopRef.current?.restartGame();
      return;
    }
    sendSocket({ type: 'room:restart' });
  }, [handleStartSolo, sendSocket]);

  const handleNextStage = useCallback(() => {
    if (screenModeRef.current === 'SOLO_GAME') {
      const currentStage = soloEngineRef.current?.stage ?? selectedStageRef.current;
      const nextStage = Math.min(3, currentStage + 1) as StageLevel;
      setSelectedStage(nextStage);
      handleStartSolo(nextStage);
      return;
    }
    soundManager.unlock();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
      obrCoopRef.current?.nextStage();
      return;
    }
    sendSocket({ type: 'room:next_stage' });
  }, [handleStartSolo, sendSocket]);

  const handleReturnLobby = useCallback(() => {
    if (screenModeRef.current === 'SOLO_GAME') {
      handleReturnToMenuFromSolo();
      return;
    }
    if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
      obrCoopRef.current?.returnToLobby();
      return;
    }
    sendSocket({ type: 'room:return_lobby' });
  }, [handleReturnToMenuFromSolo, sendSocket]);

  const handleLeaveRoom = useCallback(() => {
    if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
      obrCoopRef.current?.leaveRoom();
      return;
    }
    sendSocket({ type: 'room:leave' });
  }, [sendSocket]);

  const handleBroadcastOwlbearInvite = useCallback(() => {
    if (!room || !isOwlbearAvailable()) return;
    if (obrCoopRef.current?.isHosting()) {
      obrCoopRef.current.broadcastInvite();
    } else {
      void broadcastOwlbearRoomInvite(room.code, playerNameRef.current, obrRoleRef.current);
    }
    setObrBroadcastSent(true);
    if (obrBroadcastTimerRef.current !== null) {
      clearTimeout(obrBroadcastTimerRef.current);
    }
    obrBroadcastTimerRef.current = window.setTimeout(() => {
      setObrBroadcastSent(false);
    }, 2200);
  }, [room]);

  const handleCreateBlenderRoom = useCallback(
    (berryId: BlenderBerryId, botMode: BlenderBotMode) => {
      setBlenderError(null);
      if (shouldUseOwlbearCoop() && obrBlenderRef.current?.isAttached()) {
        activeBlenderModeRef.current = 'owlbear';
        obrBlenderRef.current.createRoom(playerNameRef.current, berryId, botMode);
        return;
      }
      activeBlenderModeRef.current = 'ws';
      targetFlyInstanceRef.current = null;
      if (
        !sendSocket({
          type: 'blender:create',
          name: playerNameRef.current,
          berryId,
          botMode,
        })
      ) {
        setBlenderError('Sedang menyambung ulang ke server, coba 1–2 detik lagi.');
      }
    },
    [sendSocket, shouldUseOwlbearCoop]
  );

  const handleJoinBlenderRoom = useCallback(
    (code: string, berryId: BlenderBerryId) => {
      setBlenderError(null);
      lastBlenderJoinBerryRef.current = berryId;
      const cleanedCode = code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (shouldUseOwlbearCoop() && obrBlenderRef.current?.isAttached()) {
        activeBlenderModeRef.current = 'owlbear';
        obrBlenderRef.current.joinRoom(cleanedCode, playerNameRef.current, berryId);
        return;
      }
      activeBlenderModeRef.current = 'ws';
      if (
        !sendSocket({
          type: 'blender:join',
          code: cleanedCode,
          name: playerNameRef.current,
          berryId,
        })
      ) {
        setBlenderError('Sedang menyambung ulang ke server, coba 1–2 detik lagi.');
      }
    },
    [sendSocket, shouldUseOwlbearCoop]
  );

  const handleLeaveBlenderRoom = useCallback(() => {
    setBlenderError(null);
    if (
      activeBlenderModeRef.current === 'owlbear' ||
      obrBlenderRef.current?.isInRoom()
    ) {
      obrBlenderRef.current?.leaveRoom();
    } else {
      sendSocket({ type: 'blender:leave' });
    }
    setBlenderSnapshot(null);
    setBlenderEvents([]);
  }, [sendSocket]);

  const handleSelectBlenderBerry = useCallback(
    (berryId: BlenderBerryId) => {
      if (
        activeBlenderModeRef.current === 'owlbear' ||
        obrBlenderRef.current?.isInRoom()
      ) {
        obrBlenderRef.current?.selectBerry(berryId);
        return;
      }
      sendSocket({ type: 'blender:select_berry', berryId });
    },
    [sendSocket]
  );

  const handleSetBlenderReady = useCallback(
    (isReady: boolean) => {
      if (
        activeBlenderModeRef.current === 'owlbear' ||
        obrBlenderRef.current?.isInRoom()
      ) {
        obrBlenderRef.current?.setReady(isReady);
        return;
      }
      sendSocket({ type: 'blender:ready', isReady });
    },
    [sendSocket]
  );

  const handleSetBlenderBotMode = useCallback(
    (botMode: BlenderBotMode) => {
      if (
        activeBlenderModeRef.current === 'owlbear' ||
        obrBlenderRef.current?.isInRoom()
      ) {
        obrBlenderRef.current?.setBotMode(botMode);
        return;
      }
      sendSocket({ type: 'blender:bot_mode', botMode });
    },
    [sendSocket]
  );

  const handleStartBlenderRoom = useCallback(() => {
    setBlenderError(null);
    if (
      activeBlenderModeRef.current === 'owlbear' ||
      obrBlenderRef.current?.isInRoom()
    ) {
      obrBlenderRef.current?.startRound();
      return;
    }
    sendSocket({ type: 'blender:start' });
  }, [sendSocket]);

  const handleTapBlenderRoom = useCallback(
    (clientAngle: number) => {
      if (
        activeBlenderModeRef.current === 'owlbear' ||
        obrBlenderRef.current?.isInRoom()
      ) {
        obrBlenderRef.current?.tap(clientAngle);
        return;
      }
      sendSocket({ type: 'blender:tap', angle: clientAngle });
    },
    [sendSocket]
  );

  const handleReturnBlenderLobby = useCallback(() => {
    setBlenderError(null);
    if (
      activeBlenderModeRef.current === 'owlbear' ||
      obrBlenderRef.current?.isInRoom()
    ) {
      obrBlenderRef.current?.returnToLobby();
      return;
    }
    sendSocket({ type: 'blender:return_lobby' });
  }, [sendSocket]);

  const handleSelectPrepRack = useCallback(
    (rackId: string) => {
      if (isSpectatorRef.current) return;
      const mode = screenModeRef.current;
      if (mode === 'SOLO_GAME') {
        const engine = soloEngineRef.current;
        if (engine && engine.selectPrepRack(SOLO_PLAYER_ID, rackId)) {
          const snap = engine.getSnapshot();
          viewRef.current?.applyServerSnapshot(snap);
          setHudSnapshot(snap);
        }
        return;
      }
      if (mode === 'IN_GAME') {
        if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
          obrCoopRef.current?.selectPrepRack(rackId);
        } else {
          sendSocket({ type: 'prep:select_rack', rackId });
        }
      }
    },
    [sendSocket]
  );

  const handleRollPrepCheck = useCallback(
    (modifier: number) => {
      if (isSpectatorRef.current) return;
      const mode = screenModeRef.current;
      if (mode === 'SOLO_GAME') {
        const engine = soloEngineRef.current;
        if (engine && engine.rollPrepSkillCheck(SOLO_PLAYER_ID, modifier)) {
          const fx = engine.step(0);
          if (fx.length > 0) viewRef.current?.applyFxEvents(fx);
          const snap = engine.getSnapshot();
          viewRef.current?.applyServerSnapshot(snap);
          setHudSnapshot(snap);
        }
        return;
      }
      if (mode === 'IN_GAME') {
        if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
          obrCoopRef.current?.rollPrepSkillCheck(modifier);
        } else {
          sendSocket({ type: 'prep:roll', modifier });
        }
      }
    },
    [sendSocket]
  );

  const handleStartRoundFromPrep = useCallback(() => {
    const mode = screenModeRef.current;
    soundManager.unlock();
    if (mode === 'SOLO_GAME') {
      const engine = soloEngineRef.current;
      if (engine && engine.startRoundFromPrep()) {
        const snap = engine.getSnapshot();
        viewRef.current?.applyServerSnapshot(snap);
        setHudSnapshot(snap);
        soundManager.startBgm();
      }
      return;
    }
    if (mode === 'IN_GAME') {
      if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
        obrCoopRef.current?.startRoundFromPrep();
      } else {
        sendSocket({ type: 'prep:start_round' });
      }
    }
  }, [sendSocket]);

  const handlePlayerAction = useCallback(() => {
    if (isSpectatorRef.current) return;
    const mode = screenModeRef.current;
    if (mode !== 'IN_GAME' && mode !== 'SOLO_GAME') return;
    const activePhase =
      mode === 'SOLO_GAME'
        ? soloEngineRef.current?.phase
        : viewRef.current?.snapshot.phase;
    if (activePhase !== 'PLAYING') return;

    soundManager.unlock();
    if (mode === 'SOLO_GAME') {
      soloEngineRef.current?.handlePlayerAction(SOLO_PLAYER_ID);
    } else if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
      obrCoopRef.current?.sendAction();
    } else {
      sendSocket({ type: 'player:action' });
    }
  }, [sendSocket]);

  const syncMovement = useCallback(
    (fromTouch = false) => {
      if (isSpectatorRef.current) return;
      const mode = screenModeRef.current;
      if (mode !== 'IN_GAME' && mode !== 'SOLO_GAME') return;
      const held = heldKeysRef.current;
      const kx = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      const ky = (held.has('KeyS') ? 1 : 0) - (held.has('KeyW') ? 1 : 0);
      const mx = kx !== 0 || ky !== 0 ? kx : touchMoveRef.current.x;
      const my = kx !== 0 || ky !== 0 ? ky : touchMoveRef.current.y;

      if (mode === 'SOLO_GAME') {
        soloEngineRef.current?.setPlayerInput(SOLO_PLAYER_ID, mx, my);
        return;
      }

      const isOwlbearCoop =
        activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom();
      const sendMx =
        isOwlbearCoop && fromTouch ? Math.round(mx * 4) / 4 : mx;
      const sendMy =
        isOwlbearCoop && fromTouch ? Math.round(my * 4) / 4 : my;

      const isStop = sendMx === 0 && sendMy === 0;
      const dx = Math.abs(sendMx - lastSentMoveRef.current.x);
      const dy = Math.abs(sendMy - lastSentMoveRef.current.y);
      if (dx < 0.04 && dy < 0.04 && !isStop) return;
      if (isStop && lastSentMoveRef.current.x === 0 && lastSentMoveRef.current.y === 0) {
        return;
      }

      const now = performance.now();
      const minTouchMs = isOwlbearCoop ? 85 : 40;
      if (fromTouch && !isStop && now - lastTouchNetSendRef.current < minTouchMs) {
        return;
      }

      lastSentMoveRef.current = { x: sendMx, y: sendMy };
      if (fromTouch) lastTouchNetSendRef.current = now;

      if (isOwlbearCoop) {
        obrCoopRef.current?.sendInput(sendMx, sendMy);
      } else {
        sendSocket({ type: 'player:input', moveX: sendMx, moveY: sendMy });
      }
    },
    [sendSocket]
  );

  const handleTouchMove = useCallback(
    (mx: number, my: number) => {
      touchMoveRef.current = { x: mx, y: my };
      syncMovement(true);
    },
    [syncMovement]
  );

  // Keyboard Listeners (strictly WASD for movement, SPACE for action)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');
      if (isTyping) return;

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      const mode = screenModeRef.current;
      if (mode === 'SOLO_GAME' && (e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        e.preventDefault();
        handleToggleSoloPause();
        return;
      }

      if (mode !== 'IN_GAME' && mode !== 'SOLO_GAME') return;
      const activePhase =
        mode === 'SOLO_GAME'
          ? soloEngineRef.current?.phase
          : viewRef.current?.snapshot.phase;
      if (activePhase !== 'PLAYING') return;

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }

      if (e.code === 'Space' && !e.repeat) {
        handlePlayerAction();
        return;
      }

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD'
      ) {
        heldKeysRef.current.add(e.code);
        syncMovement(false);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (heldKeysRef.current.delete(e.code)) {
        syncMovement(false);
      }
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      touchMoveRef.current = { x: 0, y: 0 };
      if (screenModeRef.current === 'SOLO_GAME') {
        soloEngineRef.current?.setPlayerInput(SOLO_PLAYER_ID, 0, 0);
      }
      if (
        lastSentMoveRef.current.x !== 0 ||
        lastSentMoveRef.current.y !== 0
      ) {
        lastSentMoveRef.current = { x: 0, y: 0 };
        if (activeCoopModeRef.current === 'owlbear' || obrCoopRef.current?.isInRoom()) {
          obrCoopRef.current?.sendInput(0, 0);
        } else {
          sendSocket({ type: 'player:input', moveX: 0, moveY: 0 });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePlayerAction, handleToggleMute, handleToggleSoloPause, sendSocket, syncMovement]);

  // Isolated 60fps Canvas Render Loop (+ Solo Engine Simulation)
  useEffect(() => {
    const canvas = canvasRef.current;
    const view = viewRef.current;
    if (!canvas || !view) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const resizeCanvas = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      canvas.width = Math.floor(vw * dpr);
      canvas.height = Math.floor(vh * dpr);
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      if (screenModeRef.current === 'SOLO_GAME' && soloEngineRef.current) {
        const engine = soloEngineRef.current;
        const prevPhase = engine.phase;
        const fx = engine.step(Math.min(rawDt, 0.05));
        if (fx.length > 0) {
          view.applyFxEvents(fx);
        }
        const snap = engine.getSnapshot();
        view.applyServerSnapshot(snap);

        if (engine.phase !== prevPhase) {
          if (engine.phase === 'PLAYING') {
            soundManager.startBgm();
          } else if (engine.phase === 'VICTORY' || engine.phase === 'GAME_OVER') {
            soundManager.stopBgm();
          }
        }

        view.updateFrame(rawDt, localPlayerIdRef.current);
        syncHudSnapshotIfNeeded(snap, engine.phase !== prevPhase);
      } else {
        view.updateFrame(rawDt, localPlayerIdRef.current);
        const promptLabel = view.localPrompt?.label ?? null;
        if (
          screenModeRef.current === 'IN_GAME' &&
          promptLabel !== lastHudPromptRef.current
        ) {
          syncHudSnapshotIfNeeded(view.snapshot, true);
        }
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const vw = canvas.width / dpr;
      const vh = canvas.height / dpr;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.imageSmoothingEnabled = false;

      ctx.fillStyle = '#5CA641';
      ctx.fillRect(0, 0, vw, vh);

      const scale = Math.min(vw / WORLD_WIDTH, vh / WORLD_HEIGHT);
      const offsetX = (vw - WORLD_WIDTH * scale) / 2;
      const offsetY = (vh - WORLD_HEIGHT * scale) / 2;

      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      renderClientWorld(ctx, view, localPlayerIdRef.current);
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeCanvas);
    };
  }, []);

  const isSolo = screenMode === 'SOLO_GAME';
  const isPlayingView = screenMode === 'IN_GAME' || isSolo;
  const isHost = Boolean(room && playerId && room.hostId === playerId);
  const isOwlbearModal = owlbearParams.surfaceMode === 'modal';
  const showOwlbearPopover =
    owlbearParams.surfaceMode === 'popover' && !popoverExpanded && !isPlayingView;
  const handleCloseModal = useCallback(() => {
    if (obrCoopRef.current?.isInRoom()) {
      obrCoopRef.current.leaveRoom();
    } else if (activeCoopModeRef.current === 'ws') {
      if (wasHostInWsRoomRef.current && isOwlbearAvailable()) {
        void clearOwlbearRoomInvite(obrRoleRef.current);
      }
      sendSocket({ type: 'room:leave' });
    }
    void closeOwlbearGameModal();
  }, [sendSocket]);

  const localPlayerForControls = isPlayingView
    ? hudSnapshot.players.find((p) => p.id === playerId) ??
      hudSnapshot.players[0] ??
      null
    : null;

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#5CA641]">
      <canvas
        ref={canvasRef}
        className="pixelated block h-full w-full touch-none"
        aria-label="Arena Kebun Berry Pokopia"
      />

      {showOwlbearPopover && (
        <div className="fixed inset-0 z-40">
          <OwlbearPopover
            playerName={playerName}
            invite={obrInvite}
            onLaunchModal={(code) => {
              void openOwlbearGameModal(code);
            }}
            onExpandInPopover={() => {
              void expandOwlbearPopover();
              setPopoverExpanded(true);
            }}
          />
        </div>
      )}

      {!isPlayingView && !showOwlbearPopover && (
        <LobbyOverlay
          screenMode={screenMode}
          playerId={playerId}
          playerName={playerName}
          onChangeName={handleChangeName}
          room={room}
          selectedStage={selectedStage}
          onSelectStage={handleSelectStage}
          errorMsg={errorMsg}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartSolo={() => handleStartSolo()}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onToggleReady={handleToggleReady}
          onStartGame={handleStartGame}
          onLeaveRoom={handleLeaveRoom}
          isOwlbearModal={isOwlbearModal}
          onCloseOwlbearModal={handleCloseModal}
          obrInvite={obrInvite}
          onBroadcastOwlbearInvite={
            isOwlbearAvailable() ? handleBroadcastOwlbearInvite : undefined
          }
          obrBroadcastSent={obrBroadcastSent}
          wsOffline={wsOffline}
          coopTransport={coopTransport}
          isSpectator={isSpectator}
          spectateOffer={spectateOffer}
          onConfirmSpectate={handleConfirmSpectate}
          onCancelSpectate={handleCancelSpectate}
          onOpenBlender={() => {
            soundManager.unlock();
            setShowBlender(true);
          }}
        />
      )}

      {isPlayingView && (
        <GameHud
          snapshot={hudSnapshot}
          roomCode={room?.code ?? ''}
          localPlayerId={playerId}
          localPrompt={viewRef.current?.localPrompt ?? null}
          muted={muted}
          onToggleMute={handleToggleMute}
          showMobileControls={showMobileControls}
          onToggleMobileControls={handleToggleMobileControls}
          isSolo={isSolo}
          isSpectator={isSpectator}
          spectatorCount={room?.spectatorCount ?? 0}
          onTogglePause={handleToggleSoloPause}
          onAction={handlePlayerAction}
          onLeaveSpectate={handleLeaveRoom}
          isOwlbearModal={isOwlbearModal}
          onCloseOwlbearModal={handleCloseModal}
        />
      )}

      {isPlayingView && !isSpectator && hudSnapshot.phase === 'PLAYING' && (
        <MobileController
          visible={showMobileControls}
          active={hudSnapshot.phase === 'PLAYING'}
          localPrompt={viewRef.current?.localPrompt ?? null}
          heldTool={localPlayerForControls?.heldTool ?? null}
          whistleCooldown={localPlayerForControls?.whistleCooldown ?? 0}
          onMove={handleTouchMove}
          onAction={handlePlayerAction}
        />
      )}

      {isPlayingView && hudSnapshot.phase === 'PREP' && (
        <PrepModal
          snapshot={hudSnapshot}
          localPlayerId={playerId}
          isHost={isHost}
          isSolo={isSolo}
          isSpectator={isSpectator}
          onSelectRack={handleSelectPrepRack}
          onRollCheck={handleRollPrepCheck}
          onStartRound={handleStartRoundFromPrep}
        />
      )}

      {isPlayingView && (
        <EndModal
          snapshot={hudSnapshot}
          isHost={isHost}
          isSolo={isSolo}
          isSpectator={isSpectator}
          onResume={handleToggleSoloPause}
          onRestart={handleRestart}
          onNextStage={handleNextStage}
          onReturnLobby={handleReturnLobby}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {!isPlayingView && showBlender && (
        <BerryBlender
          playerName={playerName}
          localTransport={coopTransport}
          netSnapshot={blenderSnapshot}
          netPlayerId={blenderPlayerId}
          netEvents={blenderEvents}
          netError={blenderError}
          onCreateBlenderRoom={handleCreateBlenderRoom}
          onJoinBlenderRoom={handleJoinBlenderRoom}
          onLeaveBlenderRoom={handleLeaveBlenderRoom}
          onSelectBlenderBerry={handleSelectBlenderBerry}
          onSetBlenderReady={handleSetBlenderReady}
          onSetBlenderBotMode={handleSetBlenderBotMode}
          onStartBlenderRoom={handleStartBlenderRoom}
          onTapBlenderRoom={handleTapBlenderRoom}
          onReturnBlenderLobby={handleReturnBlenderLobby}
          onClose={() => {
            setShowBlender(false);
            setBlenderError(null);
          }}
        />
      )}
    </main>
  );
}
