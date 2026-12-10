import React from 'react';
import {
  CheckCircle2,
  Clock,
  CloudRain,
  Droplets,
  Eye,
  Flame,
  Gamepad2,
  Hand,
  LogOut,
  Pause,
  Sun,
  Trees,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  BERRY_META,
  STAGE_CONFIG,
  TOOL_CONFIG,
  TOOL_SKILL_CHECK_META,
  WEATHER_META,
} from '../game/constants.ts';
import type { BerryType, InteractPrompt, WorldSnapshot } from '../game/types.ts';
import { BerrySvg, ToolSvg } from './BerryIcons.tsx';

interface GameHudProps {
  snapshot: WorldSnapshot;
  roomCode: string;
  localPlayerId: string | null;
  localPrompt?: InteractPrompt | null;
  muted: boolean;
  onToggleMute: () => void;
  showMobileControls: boolean;
  onToggleMobileControls: () => void;
  isSolo?: boolean;
  isSpectator?: boolean;
  spectatorCount?: number;
  onTogglePause?: () => void;
  onAction?: () => void;
  onLeaveSpectate?: () => void;
  isOwlbearModal?: boolean;
  onCloseOwlbearModal?: () => void;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const GameHud: React.FC<GameHudProps> = React.memo(({
  snapshot,
  roomCode,
  localPlayerId,
  localPrompt = null,
  muted,
  onToggleMute,
  showMobileControls,
  onToggleMobileControls,
  isSolo = false,
  isSpectator = false,
  spectatorCount = 0,
  onTogglePause,
  onAction,
  onLeaveSpectate,
  isOwlbearModal = false,
  onCloseOwlbearModal,
}) => {
  const isUrgent = snapshot.timeRemaining <= 30;
  const isWellLow = snapshot.wellWater <= 3;
  const healthyTrees = snapshot.plots.filter(
    (p) => p.stage !== 'empty' && p.stage !== 'withered'
  ).length;
  const berryTypes: BerryType[] = ['oran', 'chesto', 'sitrus'];
  const weatherMeta = WEATHER_META[snapshot.weather];

  const localPlayer = isSpectator
    ? null
    : snapshot.players.find((p) => p.id === localPlayerId) ??
      snapshot.players[0] ??
      null;
  const teammates = isSpectator
    ? snapshot.players
    : snapshot.players.filter((p) => p.id !== localPlayer?.id);

  const localRack = localPlayer?.heldRackId
    ? snapshot.racks.find((r) => r.rackId === localPlayer.heldRackId) ?? null
    : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* Top HUD: GBA/DS Emerald-Gold Pixel Windows */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        {/* Left Window: Stage, Timer, Garden Health, Well Water & Weather */}
        <div className="pixel-hud-card flex items-center gap-2.5 sm:gap-3.5 px-3.5 py-2">
          <div
            className="border-2 border-[#1B1410] px-2 py-0.5 font-pixel text-[11px] font-bold text-white whitespace-nowrap"
            style={{
              backgroundColor:
                STAGE_CONFIG[snapshot.stage]?.accentColor ?? '#2BA668',
            }}
            title={STAGE_CONFIG[snapshot.stage]?.label ?? `Stage ${snapshot.stage}`}
          >
            {STAGE_CONFIG[snapshot.stage]?.label ?? `Stage ${snapshot.stage}`}
          </div>

          <span className="h-4 w-[2px] bg-[#D8C18E]" aria-hidden="true" />

          <div className="flex items-center gap-1.5">
            <Clock
              className={`h-4 w-4 ${isUrgent ? 'text-[#D64541]' : 'text-[#6D4726]'}`}
            />
            <span
              className={`font-mono-tabular text-sm sm:text-base font-bold leading-none ${
                isUrgent ? 'text-[#D64541]' : 'text-[#241913]'
              }`}
            >
              {formatTimer(snapshot.timeRemaining)}
            </span>
          </div>

          <span className="h-4 w-[2px] bg-[#D8C18E]" aria-hidden="true" />

          <div
            className="flex items-center gap-1 text-xs sm:text-sm font-bold text-[#2E6B3E]"
            title="Pohon Berry sehat"
          >
            <Trees className="h-4 w-4 text-[#2EB872]" />
            <span className="font-mono-tabular">
              {healthyTrees}/{snapshot.plots.length}
            </span>
          </div>

          <span className="h-4 w-[2px] bg-[#D8C18E]" aria-hidden="true" />

          <div
            className={`flex items-center gap-1 text-xs sm:text-sm font-bold ${
              isWellLow ? 'text-[#D64541]' : 'text-[#1E40AF]'
            }`}
            title="Stok air Sumur"
          >
            <Droplets className="h-4 w-4" />
            <span className="font-mono-tabular">
              {snapshot.wellWater}/{snapshot.maxWellWater}
            </span>
            <span className="hidden xl:inline text-[11px] font-semibold text-[#5C4430]">
              Sumur
            </span>
          </div>

          <span className="h-4 w-[2px] bg-[#D8C18E]" aria-hidden="true" />

          <div
            title={weatherMeta.effectHint}
            className="flex items-center gap-1 text-xs sm:text-sm font-extrabold"
            style={{ color: weatherMeta.accentColor }}
          >
            {snapshot.weather === 'rainy' ? (
              <CloudRain className="h-4 w-4" />
            ) : snapshot.weather === 'heatwave' ? (
              <Flame className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
            <span className="hidden md:inline font-pixel text-[11px]">
              {weatherMeta.label}
            </span>
          </div>
        </div>

        {/* Center Window: Berry Master Order Targets */}
        <div className="pixel-hud-card flex items-center gap-3 sm:gap-4 px-4 py-1.5">
          <span className="hidden lg:inline font-pixel text-[11px] font-bold tracking-wide text-[#2D5E43]">
            Pesanan Berry Master
          </span>
          <span className="hidden lg:inline h-5 w-[2px] bg-[#D8C18E]" aria-hidden="true" />
          <div className="flex items-center gap-2.5 sm:gap-4">
            {berryTypes.map((type) => {
              const cur = snapshot.delivered[type];
              const tgt = snapshot.targets[type];
              const done = cur >= tgt;
              return (
                <div
                  key={type}
                  className={`flex items-center gap-1.5 border-2 px-2 py-0.5 ${
                    done
                      ? 'border-[#2D6B4F] bg-[#E5F7EC]'
                      : 'border-[#D8C18E] bg-[#FFFDF5]'
                  }`}
                >
                  <BerrySvg type={type} size={20} />
                  <div className="flex flex-col leading-tight">
                    <span className="text-[10px] font-bold text-[#5C4430]">
                      {BERRY_META[type].label.replace(' Berry', '')}
                    </span>
                    <span
                      className={`flex items-center gap-1 font-mono-tabular text-xs sm:text-sm font-bold ${
                        done ? 'text-[#1F7A4D]' : 'text-[#241913]'
                      }`}
                    >
                      {Math.min(cur, tgt)}/{tgt}
                      {done && <CheckCircle2 className="h-3.5 w-3.5 text-[#2EB872]" />}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Controls: Mode/Room, Pause (Solo) & Audio Mute */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="pixel-hud-card hidden sm:flex flex-col items-end px-3 py-1 leading-tight">
            <span className="font-pixel text-[9px] font-bold uppercase tracking-wider text-[#2D5E43]">
              {isSolo ? 'Mode' : 'Room'}
            </span>
            <span className="font-mono-tabular text-xs font-bold text-[#241913]">
              {isSolo ? 'SOLO' : roomCode}
            </span>
          </div>

          {isSpectator && (
            <div className="pixel-btn-sm flex h-10 items-center gap-1.5 bg-[#E8F4FD] px-3 font-pixel text-xs font-bold text-[#1E3A5F] whitespace-nowrap">
              <Eye className="h-4 w-4 text-[#2563EB]" />
              <span>Penonton</span>
            </div>
          )}

          {isSpectator && onLeaveSpectate && (
            <button
              type="button"
              onClick={onLeaveSpectate}
              aria-label="Keluar dari Mode Penonton"
              className="pixel-btn-sm flex h-10 items-center gap-1.5 bg-[#FFFDF5] px-3 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFE4E2] whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          )}

          {isSolo && !isSpectator && onTogglePause && (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label="Jeda Permainan"
              title="Jeda Permainan (Esc / P)"
              className="pixel-btn-sm flex h-10 items-center gap-1.5 bg-[#FCE07E] px-3 sm:px-3.5 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFD447] focus-visible:outline-2 focus-visible:outline-[#E07A5F] whitespace-nowrap"
            >
              <Pause className="h-4 w-4" />
              <span className="hidden sm:inline">Jeda</span>
            </button>
          )}

          {!isSpectator && (
            <button
              type="button"
              onClick={onToggleMobileControls}
              aria-label={
                showMobileControls
                  ? 'Sembunyikan Kontrol Sentuh'
                  : 'Tampilkan Kontrol Sentuh'
              }
              aria-pressed={showMobileControls}
              title={
                showMobileControls
                  ? 'Sembunyikan Kontrol Sentuh HP'
                  : 'Tampilkan Kontrol Sentuh HP'
              }
              className={`pixel-btn-sm flex h-10 w-10 items-center justify-center text-[#241913] focus-visible:outline-2 focus-visible:outline-[#E07A5F] ${
                showMobileControls
                  ? 'bg-[#FCE07E] hover:bg-[#FFD447]'
                  : 'bg-[#FFFDF5] hover:bg-[#FFF3CC]'
              }`}
            >
              <Gamepad2 className="h-4.5 w-4.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Nyalakan Suara' : 'Matikan Suara'}
            title={muted ? 'Nyalakan Suara (M)' : 'Matikan Suara (M)'}
            className="pixel-btn-sm flex h-10 w-10 items-center justify-center bg-[#FFFDF5] text-[#241913] hover:bg-[#FFF3CC] focus-visible:outline-2 focus-visible:outline-[#E07A5F]"
          >
            {muted ? <VolumeX className="h-4.5 w-4.5" /> : <Volume2 className="h-4.5 w-4.5" />}
          </button>

          {isOwlbearModal && onCloseOwlbearModal && (
            <button
              type="button"
              onClick={onCloseOwlbearModal}
              aria-label="Tutup dan kembali ke meja Owlbear"
              title="Kembali ke meja Owlbear"
              className="pixel-btn-sm flex h-10 items-center gap-1 bg-[#FFFDF5] px-3 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFE4E2] whitespace-nowrap"
            >
              <X className="h-4 w-4" />
              <span className="hidden sm:inline">Tutup</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Mobile Held-Tool Bar below Top HUD when Touch Controller is active */}
      {!isSpectator && showMobileControls && localPlayer && (
        <div className="mt-1.5 flex justify-center md:hidden">
          <div className="pixel-panel-emerald flex items-center gap-2 px-3 py-1">
            {localPlayer.heldTool && localRack ? (
              <>
                <ToolSvg tool={localPlayer.heldTool} size={18} />
                <span className="font-pixel text-[10.5px] font-bold text-[#241913]">
                  {TOOL_CONFIG[localPlayer.heldTool].shortName}
                </span>
                {localPlayer.heldTool === 'wailmer_pail' && (
                  <span
                    className={`font-mono-tabular text-[11px] font-bold ${
                      localRack.pailWater === 0 ? 'text-[#D64541]' : 'text-[#1E40AF]'
                    }`}
                  >
                    · Air {localRack.pailWater}/{localRack.maxPailWater}
                  </span>
                )}
                {localPlayer.heldTool === 'harvest_basket' && (
                  <span className="font-mono-tabular text-[11px] font-bold text-[#B45309]">
                    · {localRack.basketBerries.length}/{localRack.maxBasketCapacity}
                  </span>
                )}
                {localPlayer.heldTool === 'garden_rake' && (
                  <span className="text-[11px] font-extrabold text-[#2E6B3E]">
                    {localPlayer.heldSeed
                      ? `· Benih ${BERRY_META[localPlayer.heldSeed].label.replace(' Berry', '')}`
                      : '· Ambil benih'}
                  </span>
                )}
                {localPlayer.heldTool === 'defender_whistle' && (
                  <span
                    className={`font-mono-tabular text-[11px] font-bold ${
                      localPlayer.whistleCooldown > 0
                        ? 'text-[#D64541]'
                        : 'text-[#C2410C]'
                    }`}
                  >
                    {localPlayer.whistleCooldown > 0
                      ? `· Jeda ${localPlayer.whistleCooldown.toFixed(1)}d`
                      : '· Siap tiup'}
                  </span>
                )}
                {localPlayer.buffedTool === localPlayer.heldTool && (
                  <span className="text-[11px] font-extrabold text-[#1F7A4D]">
                    · ★ {TOOL_SKILL_CHECK_META[localPlayer.heldTool].buffName}
                  </span>
                )}
              </>
            ) : (
              <span className="text-[11px] font-bold text-[#5C4430]">
                Tangan Kosong · Ambil alat di Gudang kiri
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bottom Bar */}
      <div
        className={`${
          !isSpectator && showMobileControls ? 'hidden md:flex' : 'flex'
        } flex-wrap items-end justify-center gap-2.5`}
      >
        {isSpectator && (
          <div className="pixel-hud-card flex items-center gap-2 bg-[#E8F4FD] px-3.5 py-2">
            <Eye className="h-4 w-4 text-[#2563EB]" />
            <span className="font-pixel text-xs font-bold text-[#1E3A5F]">
              Mode Penonton
              {spectatorCount > 1 ? ` · ${spectatorCount} Penonton` : ''}
            </span>
          </div>
        )}

        {localPlayer && (
          <div className="pixel-hud-card pointer-events-auto flex flex-wrap items-center gap-2.5 sm:gap-3 px-3.5 py-2">
            {/* Local Player Identity */}
            <div className="flex items-center gap-2">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#1B1410] font-pixel text-xs font-bold text-white shadow-[0_2px_0_#1B1410]"
                style={{ backgroundColor: localPlayer.capColor }}
              >
                P{localPlayer.slotIndex + 1}
              </span>
              <div className="flex flex-col leading-tight">
                <span className="max-w-[116px] truncate text-xs font-extrabold text-[#241913]">
                  {localPlayer.name} (Anda)
                </span>
                <span className="text-[10.5px] font-semibold text-[#5C4430]">
                  Gerak: <span className="font-mono-tabular font-bold text-[#241913]">WASD</span>
                </span>
              </div>
            </div>

            <span className="h-7 w-[2px] bg-[#D8C18E]" aria-hidden="true" />

            {/* Held Tool Informative Status */}
            {localPlayer.heldTool && localRack ? (
              <div className="flex items-center gap-2.5">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center border-2 border-[#1B1410]"
                  style={{
                    backgroundColor: `${TOOL_CONFIG[localPlayer.heldTool].accentColor}26`,
                  }}
                >
                  <ToolSvg tool={localPlayer.heldTool} size={24} />
                </span>

                <div className="flex flex-col leading-tight">
                  <div className="flex items-center gap-1.5">
                    <span className="font-pixel text-xs font-bold text-[#241913]">
                      {TOOL_CONFIG[localPlayer.heldTool].shortName}
                    </span>
                    {localPlayer.buffedTool === localPlayer.heldTool && (
                      <span
                        className="text-[10.5px] font-extrabold text-[#1F7A4D]"
                        title={TOOL_SKILL_CHECK_META[localPlayer.heldTool].buffDesc}
                      >
                        ★ {TOOL_SKILL_CHECK_META[localPlayer.heldTool].buffName}
                      </span>
                    )}
                  </div>

                  {localPlayer.heldTool === 'wailmer_pail' && (
                    <div className="mt-0.5 flex items-center gap-2">
                      <span
                        className={`font-mono-tabular text-[11px] font-bold ${
                          localRack.pailWater === 0 ? 'text-[#D64541]' : 'text-[#1E40AF]'
                        }`}
                      >
                        Air: {localRack.pailWater}/{localRack.maxPailWater}
                      </span>
                      <div className="flex items-center gap-0.5" aria-hidden="true">
                        {Array.from({ length: localRack.maxPailWater }, (_, i) => (
                          <span
                            key={i}
                            className={`h-2.5 w-2.5 border border-[#1B1410] ${
                              i < localRack.pailWater ? 'bg-[#3B82F6]' : 'bg-[#E2E8F0]'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {localPlayer.heldTool === 'harvest_basket' && (
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <span
                        className={`font-mono-tabular text-[11px] font-bold ${
                          localRack.basketBerries.length >= localRack.maxBasketCapacity
                            ? 'text-[#B45309]'
                            : 'text-[#6F4518]'
                        }`}
                      >
                        Berry: {localRack.basketBerries.length}/{localRack.maxBasketCapacity}
                      </span>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: localRack.maxBasketCapacity }, (_, i) => {
                          const b = localRack.basketBerries[i];
                          return b ? (
                            <BerrySvg key={i} type={b} size={15} />
                          ) : (
                            <span
                              key={i}
                              className="h-3.5 w-3.5 border border-dashed border-[#BFA582] bg-[#FFFDF5]"
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {localPlayer.heldTool === 'garden_rake' && (
                    <div className="mt-0.5 flex items-center gap-1.5">
                      {localPlayer.heldSeed ? (
                        <>
                          <BerrySvg type={localPlayer.heldSeed} size={14} />
                          <span className="text-[11px] font-extrabold text-[#2E6B3E]">
                            Benih {BERRY_META[localPlayer.heldSeed].label.replace(' Berry', '')}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#5C4430]">
                          Ambil benih di Gudang · Bersih gulma
                        </span>
                      )}
                    </div>
                  )}

                  {localPlayer.heldTool === 'defender_whistle' && (
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        localPlayer.whistleCooldown > 0
                          ? 'text-[#D64541] font-bold'
                          : 'text-[#C2410C]'
                      }`}
                    >
                      {localPlayer.whistleCooldown > 0
                        ? `Jeda ${localPlayer.whistleCooldown.toFixed(1)}d`
                        : 'Siap tiup · Usir hama'}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center border-2 border-dashed border-[#B39B73] bg-[#FFF8E2] text-[#7D654E]">
                  <Hand className="h-4 w-4" />
                </span>
                <div className="flex flex-col leading-tight">
                  <span className="font-pixel text-xs font-bold text-[#241913]">
                    Tangan Kosong
                  </span>
                  <span className="text-[10.5px] font-semibold text-[#5C4430]">
                    Ambil alat di Gudang kiri
                  </span>
                </div>
              </div>
            )}

            {!showMobileControls && (
              <>
                <span className="h-7 w-[2px] bg-[#D8C18E]" aria-hidden="true" />

                {/* Interactive Pixel Action Button */}
                <button
                  type="button"
                  onClick={onAction}
                  disabled={!onAction || snapshot.phase !== 'PLAYING'}
                  className={`pixel-btn-sm flex items-center gap-1.5 px-3.5 py-1.5 font-pixel text-xs font-bold whitespace-nowrap ${
                    localPrompt
                      ? 'bg-[#F59E0B] text-white hover:bg-[#E08A00]'
                      : 'bg-[#FFF8E2] text-[#241913] hover:bg-[#F3E5C2]'
                  }`}
                  title="Tekan SPACE atau klik untuk melakukan aksi"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span className="font-mono-tabular border border-[#1B1410]/40 bg-black/15 px-1.5 py-0.5 text-[10px] font-bold">
                    SPACE
                  </span>
                  <span>
                    {localPrompt
                      ? localPrompt.label
                      : localPlayer.heldTool === 'defender_whistle' &&
                          localPlayer.whistleCooldown > 0
                        ? `Jeda ${localPlayer.whistleCooldown.toFixed(1)}d`
                        : 'Aksi'}
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Co-op Teammate Mini Pixel Status Cards */}
        {teammates.map((p) => {
          const rack = p.heldRackId
            ? snapshot.racks.find((r) => r.rackId === p.heldRackId) ?? null
            : null;
          return (
            <div
              key={p.id}
              className="pixel-panel-emerald flex items-center gap-2 px-2.5 py-1.5"
            >
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center border-2 border-[#1B1410] font-pixel text-[10px] font-bold text-white"
                style={{ backgroundColor: p.capColor }}
              >
                P{p.slotIndex + 1}
              </span>
              <span className="max-w-[74px] truncate text-[11px] font-bold text-[#241913]">
                {p.name}
              </span>
              {p.heldTool && rack ? (
                <div className="flex items-center gap-1 border-l-2 border-[#D8C18E] pl-1.5">
                  <ToolSvg tool={p.heldTool} size={18} />
                  {p.buffedTool === p.heldTool && (
                    <span
                      className="text-[11px] font-extrabold text-[#1F7A4D]"
                      title={`Buff Aktif: ${TOOL_SKILL_CHECK_META[p.heldTool].buffName}`}
                    >
                      ★
                    </span>
                  )}
                  {p.heldTool === 'wailmer_pail' && (
                    <span className="font-mono-tabular text-[11px] font-bold text-[#1E40AF]">
                      {rack.pailWater}/{rack.maxPailWater}
                    </span>
                  )}
                  {p.heldTool === 'garden_rake' && p.heldSeed && (
                    <BerrySvg type={p.heldSeed} size={14} />
                  )}
                  {p.heldTool === 'harvest_basket' && (
                    <span className="font-mono-tabular text-[11px] font-bold text-[#B45309]">
                      {rack.basketBerries.length}/{rack.maxBasketCapacity}
                    </span>
                  )}
                </div>
              ) : (
                <span className="border-l-2 border-[#D8C18E] pl-1.5 text-[10.5px] font-semibold text-[#7A6350]">
                  Kosong
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
