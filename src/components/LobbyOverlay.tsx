import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  KeyRound,
  LogOut,
  Play,
  PlusCircle,
  Send,
  Sparkles,
  Tag,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  MIN_ROOM_PLAYERS_TO_START,
  STAGE_CONFIG,
  STAGE_ORDER,
  TOOL_CONFIG,
  TOOL_ORDER,
  getOrderTargets,
} from '../game/constants.ts';
import type { OwlbearRoomInvite } from '../game/owlbear.ts';
import type {
  RoomInfo,
  ScreenMode,
  SpectatorOffer,
  StageLevel,
} from '../game/types.ts';
import {
  BerrySvg,
  MiniBerryLeafIcon,
  MiniPokeBallIcon,
  MiniSparkleStarIcon,
  PixelToolSvg,
  TitleLockupSvg,
} from './BerryIcons.tsx';
import {
  BerryMasterMascot,
  LotadMascot,
  PixelBerryMini,
} from './ChibiMascots.tsx';

interface LobbyOverlayProps {
  screenMode: ScreenMode;
  playerId: string | null;
  playerName: string;
  onChangeName: (name: string) => void;
  room: RoomInfo | null;
  selectedStage: StageLevel;
  onSelectStage: (stage: StageLevel) => void;
  errorMsg: string | null;
  muted: boolean;
  onToggleMute: () => void;
  onStartSolo: () => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onToggleReady: (nextReady: boolean) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  isOwlbearModal?: boolean;
  onCloseOwlbearModal?: () => void;
  obrInvite?: OwlbearRoomInvite | null;
  onBroadcastOwlbearInvite?: () => void;
  obrBroadcastSent?: boolean;
  wsOffline?: boolean;
  coopTransport?: 'ws' | 'owlbear' | 'none';
  isSpectator?: boolean;
  spectateOffer?: SpectatorOffer | null;
  onConfirmSpectate?: () => void;
  onCancelSpectate?: () => void;
  onOpenBlender?: () => void;
}

const RpgCornerStuds: React.FC<{ size?: 'lg' | 'md' | 'sm' }> = ({
  size = 'md',
}) => {
  const dim =
    size === 'lg'
      ? 'h-3.5 w-3.5 border-[2.5px]'
      : size === 'sm'
        ? 'h-2 w-2 border-[1.5px]'
        : 'h-2.5 w-2.5 border-2';
  const offset = size === 'lg' ? '-m-[3px]' : size === 'sm' ? '-m-[2px]' : '-m-[2px]';

  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-0 top-0 ${offset} ${dim} border-[#1B1410] bg-[#F7D469] shadow-[inset_1px_1px_0_#FFF8D6]`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-0 top-0 ${offset} ${dim} border-[#1B1410] bg-[#F7D469] shadow-[inset_1px_1px_0_#FFF8D6]`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 left-0 ${offset} ${dim} border-[#1B1410] bg-[#F7D469] shadow-[inset_1px_1px_0_#FFF8D6]`}
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-0 right-0 ${offset} ${dim} border-[#1B1410] bg-[#F7D469] shadow-[inset_1px_1px_0_#FFF8D6]`}
      />
    </>
  );
};

export const LobbyOverlay: React.FC<LobbyOverlayProps> = ({
  screenMode,
  playerId,
  playerName,
  onChangeName,
  room,
  selectedStage,
  onSelectStage,
  errorMsg,
  muted,
  onToggleMute,
  onStartSolo,
  onCreateRoom,
  onJoinRoom,
  onToggleReady,
  onStartGame,
  onLeaveRoom,
  isOwlbearModal = false,
  onCloseOwlbearModal,
  obrInvite = null,
  onBroadcastOwlbearInvite,
  obrBroadcastSent = false,
  wsOffline = false,
  coopTransport = 'none',
  isSpectator = false,
  spectateOffer = null,
  onConfirmSpectate,
  onCancelSpectate,
  onOpenBlender,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const me = room?.members.find((m) => m.id === playerId) ?? null;
  const isHost = Boolean(me?.isHost);
  const guests = room ? room.members.filter((m) => !m.isHost) : [];
  const allGuestsReady = guests.length > 0 && guests.every((g) => g.isReady);
  const canHostStart =
    Boolean(room) &&
    room!.members.length >= MIN_ROOM_PLAYERS_TO_START &&
    allGuestsReady;
  const isConnecting = screenMode === 'CONNECTING';
  const isHomeView = screenMode === 'HOME_LOBBY' || isConnecting;
  const soloTargets = getOrderTargets(1, selectedStage);
  const activeRoomStage = room?.stage ?? selectedStage;

  return (
    <div className="cozy-pokopia-backdrop fixed inset-0 z-30 flex items-start sm:items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      {/* Top-Left Close Button when inside Owlbear Modal */}
      {isOwlbearModal && onCloseOwlbearModal && (
        <button
          type="button"
          onClick={onCloseOwlbearModal}
          aria-label="Tutup dan kembali ke meja Owlbear"
          className="pixel-btn-sm fixed left-3.5 top-3.5 z-50 flex h-10 items-center gap-1.5 bg-[#FFF8E2] px-3.5 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FCE89C]"
        >
          <X className="h-4 w-4" />
          <span>Meja Owlbear</span>
        </button>
      )}

      {/* Top-Right Audio Toggle */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
        title={muted ? 'Nyalakan Suara (M)' : 'Matikan Suara (M)'}
        className="pixel-btn-sm fixed right-3.5 top-3.5 z-50 flex h-11 w-11 items-center justify-center bg-[#FFF8E2] text-[#241913] hover:bg-[#FCE89C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E07A5F]"
      >
        {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>

      {/* Ornate Emerald-Gold GBA/DS RPG Outer Frame */}
      <div className="pixel-emerald-frame relative my-auto w-full max-w-[1040px] p-[6px]">
        <RpgCornerStuds size="lg" />

        <div className="pixel-emerald-gold-trim p-[4px]">
          <div className="cozy-pokopia-backdrop relative flex flex-col items-center border-[3px] border-[#1B1410] px-4 py-4 sm:px-7 sm:py-5">
            {/* Header Row: Berry Master Elder (Left) + Pixel Logo & Intro (Center) + Lotad (Right) */}
            <div className="flex w-full items-center justify-between gap-2 sm:gap-4">
              <div className="pointer-events-none hidden sm:flex shrink-0 items-center justify-center pl-1 md:pl-3">
                <BerryMasterMascot className="h-28 w-auto md:h-36" />
              </div>

              <div className="mx-auto flex min-w-0 flex-1 max-w-[620px] flex-col items-center">
                <TitleLockupSvg />
                {isHomeView && (
                  <p className="mt-2 max-w-[540px] text-center text-xs sm:text-sm font-bold leading-snug text-[#2D2016]">
                    Bantu sang Berry Master berkebun untuk memenuhi kebutuhan Berry yang ada di Hoenn, Bantu seorang diri atau ajak trainer lain untuk membantu
                  </p>
                )}
              </div>

              <div className="pointer-events-none hidden sm:flex shrink-0 items-center justify-center pr-1 md:pr-3">
                <LotadMascot className="h-20 w-auto md:h-24" />
              </div>
            </div>

            {isHomeView && (
              <>
                {/* Nameplate Input with Docked Emerald-Gold Tab */}
                <div className="mt-3 w-full max-w-[490px]">
                  <div className="relative flex flex-col">
                    <label
                      htmlFor="player-name-input"
                      className="relative z-10 -mb-2 ml-2 inline-flex w-fit items-center gap-1.5 border-[2.5px] border-[#1B1410] bg-[#2D6B4F] px-3 py-0.5 font-pixel text-[10px] font-bold uppercase tracking-wider text-[#FFF8DE] shadow-[inset_0_0_0_1.5px_#E6C25A,0_2px_0_#1B1410]"
                    >
                      <MiniSparkleStarIcon size={12} />
                      <span>Papan Nama Petani</span>
                    </label>
                    <div className="pixel-input-box flex items-center overflow-hidden focus-within:ring-2 focus-within:ring-[#3586E8]">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border-r-[2.5px] border-[#1B1410] bg-[#F3D88C] pt-1 text-[#241913]">
                        <Tag className="h-4 w-4" />
                      </div>
                      <input
                        id="player-name-input"
                        type="text"
                        maxLength={14}
                        value={playerName}
                        onChange={(e) => onChangeName(e.target.value)}
                        placeholder="Masukkan nama Anda..."
                        className="h-11 w-full bg-transparent px-3.5 pt-1 text-sm font-bold text-[#241913] placeholder:font-medium placeholder:text-[#8E775C] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {coopTransport === 'owlbear' && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 border-[2.5px] border-[#1B1410] bg-[#E5F7EC] px-3.5 py-1 text-[11px] font-extrabold text-[#1E523A] shadow-[inset_0_0_0_1.5px_#4C9E69]">
                    <span className="h-2 w-2 border border-[#1B1410] bg-[#2BA668]" aria-hidden="true" />
                    <span>Co-op aktif via Server Meja Owlbear Rodeo</span>
                  </div>
                )}

                {obrInvite && (
                  <div className="mt-3 flex w-full max-w-[540px] flex-wrap items-center justify-between gap-2 border-[3px] border-[#1B1410] bg-[#FCE07E] px-3.5 py-2 shadow-[0_3px_0_#1B1410]">
                    <div className="text-xs font-bold text-[#241913]">
                      Undangan Meja Owlbear dari <span className="font-extrabold">{obrInvite.hostName}</span> · Kode{' '}
                      <span className="font-mono-tabular font-bold">{obrInvite.code}</span>
                    </div>
                    <button
                      type="button"
                      disabled={isConnecting}
                      onClick={() => onJoinRoom(obrInvite.code)}
                      className="pixel-btn-sm flex items-center gap-1.5 bg-[#2BA668] px-3.5 py-1 font-pixel text-xs font-bold text-white hover:bg-[#229259] disabled:opacity-60"
                    >
                      <Users className="h-3.5 w-3.5" />
                      <span>Gabung Meja</span>
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="mt-3 w-full max-w-2xl border-[3px] border-[#7F1D1D] bg-[#FFE4E2] px-4 py-2 text-center text-xs font-bold text-[#8E221D] shadow-[0_3px_0_#7F1D1D]"
                  >
                    {errorMsg}
                  </div>
                )}

                {spectateOffer && (
                  <div
                    role="dialog"
                    aria-label="Konfirmasi Mode Penonton"
                    className="mt-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 border-[3px] border-[#1B1410] bg-[#E8F4FD] px-4 py-2.5 shadow-[0_3px_0_#1B1410]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#1B1410] bg-[#3B82F6] text-white">
                        <Eye className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 text-xs leading-snug text-[#1E3A5F]">
                        <div className="font-extrabold">
                          Permainan di room{' '}
                          <span className="font-mono-tabular">{spectateOffer.code}</span>{' '}
                          sedang berlangsung ({spectateOffer.playerCount}/
                          {spectateOffer.maxPlayers} pemain ·{' '}
                          {STAGE_CONFIG[spectateOffer.stage]?.label ??
                            `Stage ${spectateOffer.stage}`}
                          )
                        </div>
                        <div className="font-semibold text-[#335C81]">
                          Masuk sebagai penonton untuk menyaksikan jalannya kebun?
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {onCancelSpectate && (
                        <button
                          type="button"
                          onClick={onCancelSpectate}
                          className="pixel-btn-sm bg-[#FFFDF8] px-3.5 py-1.5 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFF2CC] whitespace-nowrap"
                        >
                          Batal
                        </button>
                      )}
                      {onConfirmSpectate && (
                        <button
                          type="button"
                          onClick={onConfirmSpectate}
                          className="pixel-btn-sm flex items-center gap-1.5 bg-[#2563EB] px-4 py-1.5 font-pixel text-xs font-bold text-white hover:bg-[#1D4ED8] whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Gabung Penonton</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Stage 1-3 Selector */}
                <div className="pixel-panel-emerald mt-3 w-full px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-pixel text-xs font-bold uppercase tracking-wider text-[#2D5E43]">
                      Pilih Tingkat Kesulitan
                    </span>
                    <span className="text-[11px] font-bold text-[#5C4430]">
                      Panen acak <strong className="font-pixel text-[#241913]">1–3 Berry</strong> / pohon · Keranjang maks <strong className="font-pixel text-[#241913]">3</strong>
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {STAGE_ORDER.map((stageNum) => {
                      const cfg = STAGE_CONFIG[stageNum];
                      const active = selectedStage === stageNum;
                      return (
                        <button
                          key={stageNum}
                          type="button"
                          onClick={() => onSelectStage(stageNum)}
                          aria-pressed={active}
                          className={`pixel-btn-sm flex items-center justify-center px-3 py-2 font-pixel text-xs sm:text-sm font-bold whitespace-nowrap ${
                            active
                              ? 'text-white -translate-y-0.5'
                              : 'bg-[#FFFDF6] text-[#241913] hover:bg-[#FFF2CC]'
                          }`}
                          style={
                            active
                              ? { backgroundColor: cfg.accentColor }
                              : undefined
                          }
                        >
                          {cfg.label}
                        </button>
                      );
                    })}
                    {onOpenBlender && (
                      <button
                        type="button"
                        onClick={onOpenBlender}
                        className="pixel-btn-sm flex items-center justify-center gap-1.5 bg-[#EC4899] px-3 py-2 font-pixel text-xs sm:text-sm font-bold text-white hover:bg-[#DB2777] whitespace-nowrap"
                      >
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>Berry Blender</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 3 Handheld Emerald-Gold RPG Mode Cards */}
                <div className="mt-3.5 grid w-full grid-cols-1 gap-3.5 md:grid-cols-3">
                  {/* Card 1: Mode Solo */}
                  <div className="rpg-card-shell relative flex flex-col justify-between bg-[#FCE07E] p-4">
                    <RpgCornerStuds size="md" />
                    <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1">
                      <PixelBerryMini type="chesto" size={18} delay="0.1s" />
                      <PixelBerryMini type="sitrus" size={18} delay="0.5s" />
                      <MiniSparkleStarIcon size={16} color="#FFFDF4" />
                    </div>
                    <div className="pr-14">
                      <h2 className="font-pixel text-[14px] font-bold tracking-tight text-[#241913]">
                        Mode Solo (1 Pemain)
                      </h2>
                      <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#422B18]">
                        Main langsung di{' '}
                        <strong className="text-[#241913]">
                          {STAGE_CONFIG[selectedStage].label}
                        </strong>
                        ! Target:{' '}
                        <span className="font-mono-tabular font-bold">{soloTargets.oran}</span> Oran,{' '}
                        <span className="font-mono-tabular font-bold">{soloTargets.chesto}</span> Chesto,{' '}
                        <span className="font-mono-tabular font-bold">{soloTargets.sitrus}</span> Sitrus (Jeda Esc/P).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onStartSolo}
                      className="pixel-btn mt-4 flex w-full items-center justify-center gap-2 bg-[#DF7E13] px-5 py-2.5 font-pixel text-sm font-bold text-white hover:bg-[#CE710B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B1410] whitespace-nowrap"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>Main Solo</span>
                    </button>
                  </div>

                  {/* Card 2: Buat Room Baru */}
                  <div className="rpg-card-shell relative flex flex-col justify-between bg-[#F4A298] p-4">
                    <RpgCornerStuds size="md" />
                    <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1">
                      <PixelBerryMini type="chesto" size={18} delay="0.6s" />
                      <MiniPokeBallIcon size={17} />
                    </div>
                    <div className="pr-12">
                      <h2 className="font-pixel text-[14px] font-bold tracking-tight text-[#241913]">
                        Buat Room Baru (Host)
                      </h2>
                      <p className="mt-1.5 text-xs font-semibold leading-relaxed text-[#4D1F19]">
                        Buat ruang tunggu online untuk 4–6 pemain dan bagikan kode room kepada teman satu tim.
                      </p>
                      {isConnecting && (
                        <p className="mt-2 text-[11px] font-bold text-[#7F2921]">
                          {wsOffline
                            ? 'Server WebSocket offline — pakai Mode Solo atau buka lewat Owlbear Rodeo untuk Co-op di meja.'
                            : 'Menghubungkan ke server online...'}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isConnecting}
                      onClick={onCreateRoom}
                      className={`pixel-btn mt-4 flex w-full items-center justify-center gap-2 px-5 py-2.5 font-pixel text-sm font-bold text-white whitespace-nowrap ${
                        isConnecting
                          ? 'cursor-not-allowed bg-[#CCA8A2] opacity-80'
                          : 'bg-[#D94136] hover:bg-[#C6352A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B1410]'
                      }`}
                    >
                      <PlusCircle className="h-4 w-4" />
                      <span>Buat Room Baru</span>
                    </button>
                  </div>

                  {/* Card 3: Gabung Room */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!isConnecting) onJoinRoom(joinCode);
                    }}
                    className="rpg-card-shell relative flex flex-col justify-between bg-[#8FD5B5] p-4"
                  >
                    <RpgCornerStuds size="md" />
                    <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1">
                      <PixelBerryMini type="oran" size={18} delay="1s" />
                      <MiniBerryLeafIcon size={17} />
                    </div>
                    <div className="pr-12">
                      <h2 className="font-pixel text-[14px] font-bold tracking-tight text-[#173324]">
                        Gabung Room (Pakai Kode)
                      </h2>
                      <p className="mt-1 text-xs font-semibold leading-relaxed text-[#1B432F]">
                        Masukkan kode room 6 huruf/angka yang dibuat oleh Host room.
                      </p>
                      {isConnecting && wsOffline && (
                        <p className="mt-1.5 text-[11px] font-bold text-[#1B4332]">
                          Mode Co-op butuh server WebSocket aktif.
                        </p>
                      )}
                    </div>

                    <div className="pixel-input-box mt-2.5 flex items-center overflow-hidden focus-within:ring-2 focus-within:ring-[#247BA0]">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center border-r-[2.5px] border-[#1B1410] bg-[#CDEEDB] text-[#235F40]">
                        <KeyRound className="h-4 w-4" />
                      </div>
                      <input
                        type="text"
                        maxLength={8}
                        value={joinCode}
                        onChange={(e) =>
                          setJoinCode(
                            e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
                          )
                        }
                        placeholder="KODE: BERRY7"
                        aria-label="Kode Room"
                        className="h-9 w-full bg-transparent px-2.5 font-mono-tabular text-xs font-bold uppercase tracking-widest text-[#241913] placeholder:text-[11px] placeholder:font-semibold placeholder:tracking-wide placeholder:text-[#8E7C64] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isConnecting}
                      className={`pixel-btn mt-3 flex w-full items-center justify-center gap-2 px-5 py-2.5 font-pixel text-sm font-bold text-white whitespace-nowrap ${
                        isConnecting
                          ? 'cursor-not-allowed bg-[#9BBDAE] opacity-80'
                          : 'bg-[#2BA668] hover:bg-[#229259] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B1410]'
                      }`}
                    >
                      <Users className="h-4 w-4" />
                      <span>Gabung Room</span>
                    </button>
                  </form>
                </div>

                {/* Bottom Item Pocket & Controls Bar */}
                <div className="rpg-card-shell relative mt-4 w-full bg-[#FAF3DF] px-3.5 py-3">
                  <RpgCornerStuds size="md" />
                  <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-12">
                    {/* Left Control Keycaps Box */}
                    <div className="relative flex flex-col items-center justify-center border-[2.5px] border-[#1B1410] bg-[#FFFBF0] px-3 py-2 shadow-[inset_0_0_0_1.5px_#EBD08A] md:col-span-3">
                      <RpgCornerStuds size="sm" />
                      <span className="font-pixel text-[10.5px] font-bold uppercase tracking-wider text-[#2D5E43]">
                        • Kontrol Anda •
                      </span>
                      <div className="mt-1.5 flex w-full flex-col gap-1.5 pl-1">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 min-w-[54px] items-center justify-center border-2 border-[#1B1410] bg-[#FFFDF8] px-1.5 font-mono-tabular text-[10.5px] font-bold text-[#241913] shadow-[0_2px_0_#1B1410]">
                            WASD
                          </span>
                          <span className="text-xs font-bold text-[#3D2816]">
                            Gerak / Pad HP
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-6 min-w-[54px] items-center justify-center border-2 border-[#1B1410] bg-[#FFFDF8] px-1.5 font-mono-tabular text-[10.5px] font-bold text-[#241913] shadow-[0_2px_0_#1B1410]">
                            SPACE
                          </span>
                          <span className="text-xs font-bold text-[#3D2816]">
                            Aksi / Tombol HP
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right 4 Pixel-Art Tools with Vertical Dividers */}
                    <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:grid-cols-4 sm:divide-x divide-[#DFCFA9] md:col-span-9">
                      {TOOL_ORDER.map((toolId) => {
                        const tool = TOOL_CONFIG[toolId];
                        return (
                          <div
                            key={toolId}
                            tabIndex={0}
                            className="group relative flex cursor-help flex-col items-center justify-center px-2 py-1.5 text-center transition-transform duration-100 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3586E8]"
                          >
                            <div className="flex h-12 items-center justify-center">
                              <PixelToolSvg tool={toolId} size={44} />
                            </div>
                            <div className="mt-0.5 font-pixel text-[11.5px] font-bold text-[#241913]">
                              {tool.name}
                            </div>
                            <div className="text-[11px] font-semibold text-[#5C4430]">
                              {tool.shortName}
                            </div>

                            {/* Hover / Focus Pixel Tooltip */}
                            <div
                              role="tooltip"
                              className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 w-48 -translate-x-1/2 border-[2.5px] border-[#1B1410] bg-[#FFFDF4] px-3 py-2 text-center opacity-0 shadow-[inset_0_0_0_1.5px_#E6C25A,0_4px_0_#1B1410] transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                            >
                              <div className="font-pixel text-[11px] font-bold text-[#241913]">
                                {tool.name}
                              </div>
                              <div className="mt-0.5 text-[11px] font-semibold leading-snug text-[#5C4430]">
                                {tool.roleHint}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <p className="mt-2 border-t-2 border-[#DFCFA9] pt-2 text-center text-[11px] font-bold text-[#4D3622]">
                    Pompa Sumur Air dengan SPACE saat stok menipis · Pantau cuaca (Cerah/Hujan/Panas) · Halau semua Pokémon liar sebelum senja!
                  </p>
                </div>
              </>
            )}

            {screenMode === 'ROOM_LOBBY' && room && (
              <div className="mt-3 w-full">
                {/* Room Code Nameplate Header + Targets */}
                <div className="rpg-card-shell relative flex flex-wrap items-center justify-between gap-3 bg-[#FAF3DF] px-4 py-3">
                  <RpgCornerStuds size="md" />
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center overflow-hidden border-[2.5px] border-[#1B1410] bg-[#FFF5D8]">
                      <div className="flex h-11 w-10 items-center justify-center border-r-2 border-[#1B1410] bg-[#FCE07E] text-[#241913]">
                        <KeyRound className="h-4 w-4" />
                      </div>
                      <div className="px-3 py-1 leading-tight">
                        <span className="block font-pixel text-[9.5px] font-bold uppercase tracking-wider text-[#6D4726]">
                          Kode Room
                        </span>
                        <span className="font-mono-tabular text-lg font-bold tracking-widest text-[#241913]">
                          {room.code}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCopy}
                      className="pixel-btn-sm flex h-10 items-center gap-1.5 bg-[#FFFDF8] px-4 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFF2CC] whitespace-nowrap"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#2D8A56]" />
                          <span>Disalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Salin Kode</span>
                        </>
                      )}
                    </button>

                    {isHost && onBroadcastOwlbearInvite && (
                      <button
                        type="button"
                        onClick={onBroadcastOwlbearInvite}
                        className="pixel-btn-sm flex h-10 items-center gap-1.5 bg-[#2D6B4F] px-4 font-pixel text-xs font-bold text-[#FFF8DE] hover:bg-[#245A41] whitespace-nowrap"
                      >
                        {obrBroadcastSent ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#A7F3D0]" />
                            <span>Terkirim ke Meja</span>
                          </>
                        ) : (
                          <>
                            <Send className="h-3.5 w-3.5" />
                            <span>Undang Meja Owlbear</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Scaled Order Preview */}
                  <div className="flex items-center gap-3.5 border-[2.5px] border-[#1B1410] bg-[#FFF9EA] px-3.5 py-2 text-xs font-bold text-[#241913]">
                    <span className="hidden sm:inline font-pixel text-[11px] text-[#6D4726]">
                      Target Pesanan
                    </span>
                    <span className="flex items-center gap-1 font-mono-tabular">
                      <BerrySvg type="oran" size={18} /> {room.targets.oran}
                    </span>
                    <span className="flex items-center gap-1 font-mono-tabular">
                      <BerrySvg type="chesto" size={18} /> {room.targets.chesto}
                    </span>
                    <span className="flex items-center gap-1 font-mono-tabular">
                      <BerrySvg type="sitrus" size={18} /> {room.targets.sitrus}
                    </span>
                  </div>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="mt-3 border-[3px] border-[#7F1D1D] bg-[#FFE4E2] px-4 py-2 text-center text-xs font-bold text-[#8E221D]"
                  >
                    {errorMsg}
                  </div>
                )}

                {/* Room Stage Selector */}
                <div className="pixel-panel-emerald mt-3 flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5">
                  <span className="font-pixel text-xs font-bold uppercase tracking-wider text-[#2D5E43]">
                    Tingkat Kesulitan
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isHost ? (
                      <>
                        {STAGE_ORDER.map((stageNum) => {
                          const cfg = STAGE_CONFIG[stageNum];
                          const active = activeRoomStage === stageNum;
                          return (
                            <button
                              key={stageNum}
                              type="button"
                              onClick={() => onSelectStage(stageNum)}
                              aria-pressed={active}
                              className={`pixel-btn-sm px-3 py-1 font-pixel text-xs font-bold whitespace-nowrap ${
                                active
                                  ? 'text-white'
                                  : 'bg-[#FFFDF6] text-[#241913] hover:bg-[#FFF2CC]'
                              }`}
                              style={
                                active
                                  ? { backgroundColor: cfg.accentColor }
                                  : undefined
                              }
                            >
                              {cfg.label}
                            </button>
                          );
                        })}
                      </>
                    ) : (
                      <span
                        className="border-2 border-[#1B1410] px-3 py-1 font-pixel text-xs font-bold text-white whitespace-nowrap"
                        style={{
                          backgroundColor:
                            STAGE_CONFIG[activeRoomStage].accentColor,
                        }}
                      >
                        {STAGE_CONFIG[activeRoomStage].label} (Dipilih Host)
                      </span>
                    )}

                    {onOpenBlender && (
                      <button
                        type="button"
                        onClick={onOpenBlender}
                        className="pixel-btn-sm flex items-center gap-1 bg-[#EC4899] px-3 py-1 font-pixel text-xs font-bold text-white hover:bg-[#DB2777] whitespace-nowrap"
                      >
                        <Sparkles className="h-3 w-3 shrink-0" />
                        <span>Berry Blender</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 6 Trainer Slots */}
                <div className="mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#3D2C1D]">
                    <span className="font-pixel tabular-nums">
                      Daftar Pemain ({room.members.length}/{room.maxPlayers})
                      {room.members.length > 5 ? ' · Kebun 4×4' : ''}
                      {(room.spectatorCount ?? 0) > 0
                        ? ` · ${room.spectatorCount} Penonton`
                        : ''}
                      {coopTransport === 'owlbear' ? ' · Owlbear' : ''}
                    </span>
                    <span className="font-pixel text-[11px]">
                      {isSpectator ? 'Mode Penonton' : 'W A S D · SPACE'}
                    </span>
                  </div>

                  <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: room.maxPlayers }, (_, slot) => {
                      const member = room.members.find((m) => m.slotIndex === slot);
                      if (!member) {
                        return (
                          <div
                            key={slot}
                            className="flex items-center justify-between border-2 border-dashed border-[#6D8B60] bg-[#EEF8DC] px-3.5 py-2.5 text-xs font-semibold text-[#56704A]"
                          >
                            <span>
                              <span className="font-pixel text-[11px]">P{slot + 1}</span> · Menunggu pemain...
                            </span>
                          </div>
                        );
                      }
                      const isSelf = member.id === playerId;
                      return (
                        <div
                          key={member.id}
                          className={`flex items-center justify-between border-[2.5px] border-[#1B1410] px-3.5 py-2.5 shadow-[0_3px_0_#1B1410] ${
                            isSelf ? 'bg-[#FCE07E]' : 'bg-[#FAF3DF]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#1B1410] font-pixel text-[11px] font-bold text-white"
                              style={{ backgroundColor: member.capColor }}
                            >
                              P{slot + 1}
                            </span>
                            <div className="min-w-0 leading-tight">
                              <div className="truncate text-sm font-bold text-[#241913]">
                                {member.name}
                                {isSelf ? ' (Anda)' : ''}
                              </div>
                              <div className="text-[11px] font-semibold text-[#5C4430]">
                                {member.isHost ? 'Host Room' : 'Tamu'}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`font-pixel text-[11px] font-bold whitespace-nowrap ${
                              member.isHost
                                ? 'text-[#B45309]'
                                : member.isReady
                                  ? 'text-[#1F7A4D]'
                                  : 'text-[#8C7057]'
                            }`}
                          >
                            {member.isHost
                              ? 'Host'
                              : member.isReady
                                ? 'Siap'
                                : 'Menunggu'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="pixel-btn flex items-center gap-2 bg-[#FFFDF8] px-5 py-2.5 font-pixel text-xs sm:text-sm font-bold text-[#241913] hover:bg-[#FFF2CC] whitespace-nowrap"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Keluar Room</span>
                  </button>

                  {isHost ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs font-bold text-[#3D2C1D]">
                        {room.members.length < MIN_ROOM_PLAYERS_TO_START
                          ? 'Menunggu minimal 1 teman bergabung...'
                          : !allGuestsReady
                            ? 'Menunggu semua tamu menekan Siap...'
                            : 'Semua siap! Silakan mulai.'}
                      </span>
                      <button
                        type="button"
                        disabled={!canHostStart}
                        onClick={onStartGame}
                        className={`pixel-btn flex items-center gap-2 px-6 py-2.5 font-pixel text-sm sm:text-base font-bold text-white whitespace-nowrap ${
                          canHostStart
                            ? 'bg-[#D94136] hover:bg-[#C6352A]'
                            : 'cursor-not-allowed bg-[#CBBAA4] opacity-80'
                        }`}
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Mulai Permainan</span>
                      </button>
                    </div>
                  ) : isSpectator ? (
                    <div className="flex items-center gap-2 border-2 border-[#1B1410] bg-[#E8F4FD] px-4 py-2 text-xs font-extrabold text-[#1E3A5F]">
                      <Eye className="h-4 w-4 text-[#2563EB]" />
                      <span>
                        Mode Penonton · Tetap menonton sampai keluar room
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleReady(!me?.isReady)}
                      className={`pixel-btn flex items-center gap-2 px-6 py-2.5 font-pixel text-sm sm:text-base font-bold text-white whitespace-nowrap ${
                        me?.isReady
                          ? 'bg-[#DF7E13] hover:bg-[#CE710B]'
                          : 'bg-[#2BA668] hover:bg-[#229259]'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                      <span>{me?.isReady ? 'Batal Siap' : 'Saya Siap!'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
