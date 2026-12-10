import React, { useState } from 'react';
import { Maximize2, PanelTopOpen, Sparkles, Users } from 'lucide-react';
import type { OwlbearRoomInvite } from '../game/owlbear.ts';
import { BerryMasterMascot, LotadMascot, PixelBerryMini } from './ChibiMascots.tsx';

interface OwlbearPopoverProps {
  playerName: string;
  invite: OwlbearRoomInvite | null;
  onLaunchModal: (joinCode?: string) => void;
  onExpandInPopover: () => void;
}

export const OwlbearPopover: React.FC<OwlbearPopoverProps> = ({
  playerName,
  invite,
  onLaunchModal,
  onExpandInPopover,
}) => {
  const [launching, setLaunching] = useState(false);

  const handleOpenModal = (code?: string) => {
    setLaunching(true);
    onLaunchModal(code);
    window.setTimeout(() => setLaunching(false), 1200);
  };

  return (
    <div className="cozy-pokopia-backdrop flex h-screen w-screen flex-col justify-between p-2.5">
      <div className="pixel-emerald-frame relative flex h-full w-full flex-col justify-between p-[5px]">
        <div className="pixel-emerald-gold-trim flex h-full w-full flex-col justify-between p-[3px]">
          <div className="cozy-pokopia-backdrop flex h-full flex-col justify-between border-[3px] border-[#1B1410] px-3.5 py-3">
            {/* Header Mascots & Title */}
            <div className="flex flex-col items-center text-center">
              <div className="flex items-center justify-center gap-3">
                <BerryMasterMascot className="h-14 w-auto" />
                <div className="flex flex-col items-center">
                  <div className="flex items-center gap-1">
                    <PixelBerryMini type="oran" size={16} delay="0s" />
                    <PixelBerryMini type="chesto" size={16} delay="0.4s" />
                    <PixelBerryMini type="sitrus" size={16} delay="0.8s" />
                  </div>
                  <h1 className="mt-1 font-pixel text-base font-bold leading-tight text-[#241913]">
                    Berry Master Farm
                  </h1>
                  <span className="mt-1 border-2 border-[#1B1410] bg-[#2D6B4F] px-2.5 py-0.5 font-pixel text-[9.5px] font-bold tracking-widest text-[#FFF8DE] shadow-[inset_0_0_0_1px_#E6C25A]">
                    OWLBEAR CO-OP
                  </span>
                </div>
                <LotadMascot className="h-12 w-auto" />
              </div>

              <p className="mt-2 text-xs font-semibold leading-snug text-[#3D2C1D]">
                Halo <span className="font-extrabold text-[#2D6B4F]">{playerName}</span>! Buka kebun Berry langsung di meja Owlbear Rodeo.
              </p>
            </div>

            {/* Active Table Invite Banner */}
            {invite && (
              <div className="border-[3px] border-[#1B1410] bg-[#FCE07E] px-3 py-2 shadow-[0_3px_0_#1B1410]">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 leading-tight">
                    <div className="font-pixel text-[9.5px] font-bold uppercase tracking-wider text-[#6D4726]">
                      Undangan Meja
                    </div>
                    <div className="truncate text-xs font-bold text-[#241913]">
                      {invite.hostName} ·{' '}
                      <span className="font-mono-tabular font-bold">{invite.code}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={launching}
                    onClick={() => handleOpenModal(invite.code)}
                    className="pixel-btn-sm flex shrink-0 items-center gap-1 bg-[#2BA668] px-3 py-1.5 font-pixel text-xs font-bold text-white hover:bg-[#229259]"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Gabung</span>
                  </button>
                </div>
              </div>
            )}

            {/* Launch Actions */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={launching}
                onClick={() => handleOpenModal()}
                className="pixel-btn flex w-full items-center justify-center gap-2 bg-[#DF7E13] px-4 py-2.5 font-pixel text-xs sm:text-sm font-bold text-white hover:bg-[#CE710B]"
              >
                <Maximize2 className="h-4 w-4" />
                <span>{launching ? 'Membuka Kebun...' : 'Main Layar Penuh'}</span>
              </button>

              <button
                type="button"
                onClick={onExpandInPopover}
                className="pixel-btn-sm flex w-full items-center justify-center gap-2 bg-[#FFFDF5] px-4 py-2 font-pixel text-xs font-bold text-[#241913] hover:bg-[#FFF2CC]"
              >
                <PanelTopOpen className="h-3.5 w-3.5" />
                <span>Buka di Jendela Popover</span>
              </button>

              <div className="mt-0.5 flex items-center justify-center gap-1 text-[10.5px] font-bold text-[#4D3622]">
                <Sparkles className="h-3 w-3 text-[#D97706]" />
                <span>Mode Solo &amp; Co-op 4–6 Pemain · Kontrol WASD + SPACE</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
