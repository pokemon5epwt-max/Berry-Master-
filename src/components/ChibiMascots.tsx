import React, { useEffect, useState } from 'react';
import type { BerryType } from '../game/types.ts';

/**
 * Pixel-Art Chibi Farmer Mascot (24x24 pixel grid, thick #4A2816 outlines)
 * Waves gently and blinks periodically.
 */
export const ChibiFarmerMascot: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 24 24"
    shapeRendering="crispEdges"
    className={`chibi-bob select-none ${className}`}
    aria-hidden="true"
  >
    {/* Ground Shadow */}
    <rect x="6" y="21" width="12" height="2" fill="#4A2816" opacity="0.2" />

    {/* Cap Outline */}
    <rect x="7" y="1" width="10" height="1" fill="#4A2816" />
    <rect x="5" y="2" width="2" height="1" fill="#4A2816" />
    <rect x="17" y="2" width="2" height="1" fill="#4A2816" />
    <rect x="4" y="3" width="1" height="4" fill="#4A2816" />
    <rect x="19" y="3" width="1" height="4" fill="#4A2816" />
    {/* Cap Visor Outline */}
    <rect x="4" y="7" width="16" height="1" fill="#4A2816" />

    {/* Cap Red Fill + White Emblem + Highlight */}
    <rect x="7" y="2" width="10" height="5" fill="#EF5B47" />
    <rect x="5" y="3" width="2" height="4" fill="#EF5B47" />
    <rect x="17" y="3" width="2" height="4" fill="#EF5B47" />
    <rect x="7" y="2" width="8" height="1" fill="#FF8473" />
    <rect x="10" y="3" width="4" height="3" fill="#FFFDF8" />
    <rect x="11" y="4" width="2" height="1" fill="#3B9AE1" />

    {/* Hair Tufts & Face Outline */}
    <rect x="4" y="8" width="1" height="5" fill="#4A2816" />
    <rect x="19" y="8" width="1" height="5" fill="#4A2816" />
    <rect x="5" y="13" width="1" height="1" fill="#4A2816" />
    <rect x="18" y="13" width="1" height="1" fill="#4A2816" />
    <rect x="6" y="14" width="12" height="1" fill="#4A2816" />

    {/* Hair & Skin Fill */}
    <rect x="5" y="8" width="2" height="2" fill="#6E4427" />
    <rect x="17" y="8" width="2" height="2" fill="#6E4427" />
    <rect x="7" y="8" width="10" height="6" fill="#FFE0C2" />
    <rect x="5" y="10" width="2" height="3" fill="#FFE0C2" />
    <rect x="17" y="10" width="2" height="3" fill="#FFE0C2" />

    {/* Rosy Cheeks */}
    <rect x="6" y="12" width="2" height="1" fill="#FF949D" />
    <rect x="16" y="12" width="2" height="1" fill="#FF949D" />

    {/* Cute Smile */}
    <rect x="11" y="12" width="2" height="1" fill="#B5654B" />

    {/* Blinking Eyes */}
    <g className="chibi-blink">
      <rect x="8" y="10" width="2" height="2" fill="#3B2314" />
      <rect x="14" y="10" width="2" height="2" fill="#3B2314" />
      <rect x="8" y="10" width="1" height="1" fill="#FFFDF8" />
      <rect x="14" y="10" width="1" height="1" fill="#FFFDF8" />
    </g>

    {/* Scarf + Body Outline */}
    <rect x="6" y="15" width="12" height="1" fill="#4A2816" />
    <rect x="5" y="16" width="1" height="4" fill="#4A2816" />
    <rect x="17" y="16" width="1" height="4" fill="#4A2816" />
    <rect x="6" y="20" width="11" height="1" fill="#4A2816" />

    {/* Golden Scarf */}
    <rect x="7" y="15" width="10" height="2" fill="#FFE066" />
    <rect x="6" y="16" width="2" height="1" fill="#F5B041" />

    {/* Green Overalls & Cream Shirt */}
    <rect x="6" y="17" width="11" height="3" fill="#4BA868" />
    <rect x="8" y="17" width="1" height="1" fill="#FFE066" />
    <rect x="14" y="17" width="1" height="1" fill="#FFE066" />

    {/* Boots */}
    <rect x="6" y="20" width="4" height="2" fill="#7D4A28" stroke="#4A2816" strokeWidth="0.6" />
    <rect x="13" y="20" width="4" height="2" fill="#7D4A28" stroke="#4A2816" strokeWidth="0.6" />
    <rect x="6" y="21" width="4" height="1" fill="#4A2816" />
    <rect x="13" y="21" width="4" height="1" fill="#4A2816" />

    {/* Left Resting Arm */}
    <rect x="4" y="16" width="2" height="3" fill="#FFF2D6" />
    <rect x="3" y="16" width="1" height="3" fill="#4A2816" />
    <rect x="4" y="19" width="2" height="1" fill="#4A2816" />

    {/* Waving Right Arm (greeting the title) */}
    <g className="chibi-wave-arm">
      <rect x="18" y="13" width="3" height="3" fill="#4A2816" />
      <rect x="18" y="14" width="2" height="2" fill="#FFE0C2" />
      <rect x="17" y="15" width="2" height="2" fill="#FFF2D6" />
    </g>
  </svg>
);

/**
 * Pixel-Art Chibi Garden Pokémon Mascot (24x24 pixel grid, thick #4A2816 outlines)
 * Fluffy caramel squirrel-critter with leafy head sprout, waving paw & blinking eyes.
 */
export const ChibiPokemonMascot: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 24 24"
    shapeRendering="crispEdges"
    className={`chibi-bob select-none ${className}`}
    style={{ animationDelay: '0.45s' }}
    aria-hidden="true"
  >
    {/* Ground Shadow */}
    <rect x="5" y="21" width="14" height="2" fill="#4A2816" opacity="0.2" />

    {/* Cute Leafy Head Sprout */}
    <rect x="11" y="1" width="3" height="1" fill="#4A2816" />
    <rect x="10" y="2" width="1" height="2" fill="#4A2816" />
    <rect x="14" y="2" width="1" height="1" fill="#4A2816" />
    <rect x="11" y="2" width="3" height="2" fill="#5AC97B" />
    <rect x="11" y="2" width="2" height="1" fill="#89EA9D" />
    <rect x="11" y="4" width="2" height="1" fill="#4A2816" />

    {/* Fluffy Curled Tail (Right Side) */}
    <rect x="17" y="10" width="4" height="1" fill="#4A2816" />
    <rect x="21" y="11" width="1" height="5" fill="#4A2816" />
    <rect x="20" y="16" width="1" height="2" fill="#4A2816" />
    <rect x="17" y="18" width="3" height="1" fill="#4A2816" />
    <rect x="17" y="11" width="4" height="5" fill="#D58A4E" />
    <rect x="18" y="12" width="2" height="3" fill="#F4B77D" />
    <rect x="17" y="16" width="3" height="2" fill="#D58A4E" />

    {/* Rounded Ears */}
    <rect x="6" y="4" width="3" height="1" fill="#4A2816" />
    <rect x="5" y="5" width="1" height="3" fill="#4A2816" />
    <rect x="6" y="5" width="3" height="3" fill="#E8A66D" />
    <rect x="7" y="6" width="1" height="2" fill="#FFABC1" />

    <rect x="14" y="4" width="3" height="1" fill="#4A2816" />
    <rect x="17" y="5" width="1" height="3" fill="#4A2816" />
    <rect x="14" y="5" width="3" height="3" fill="#E8A66D" />
    <rect x="15" y="6" width="1" height="2" fill="#FFABC1" />

    {/* Head Outline & Fur */}
    <rect x="9" y="5" width="5" height="1" fill="#4A2816" />
    <rect x="5" y="8" width="1" height="5" fill="#4A2816" />
    <rect x="17" y="8" width="1" height="5" fill="#4A2816" />
    <rect x="6" y="6" width="11" height="7" fill="#E8A66D" />
    <rect x="8" y="6" width="7" height="2" fill="#F5BC84" />

    {/* Cream Face Patch & Rosy Cheeks */}
    <rect x="7" y="11" width="9" height="3" fill="#FFF4D6" />
    <rect x="6" y="11" width="2" height="1" fill="#FF8FA3" />
    <rect x="15" y="11" width="2" height="1" fill="#FF8FA3" />
    <rect x="11" y="11" width="1" height="1" fill="#B55D45" />

    {/* Blinking Eyes */}
    <g className="chibi-blink" style={{ animationDelay: '1.1s' }}>
      <rect x="8" y="9" width="2" height="2" fill="#3B2314" />
      <rect x="13" y="9" width="2" height="2" fill="#3B2314" />
      <rect x="8" y="9" width="1" height="1" fill="#FFFDF8" />
      <rect x="13" y="9" width="1" height="1" fill="#FFFDF8" />
    </g>

    {/* Chubby Body Outline & Cream Belly */}
    <rect x="6" y="14" width="11" height="1" fill="#4A2816" opacity="0.2" />
    <rect x="5" y="13" width="1" height="7" fill="#4A2816" />
    <rect x="17" y="13" width="1" height="7" fill="#4A2816" />
    <rect x="6" y="20" width="11" height="1" fill="#4A2816" />
    <rect x="6" y="13" width="11" height="7" fill="#E8A66D" />
    <rect x="8" y="14" width="7" height="5" fill="#FFF4D6" />

    {/* Little Feet */}
    <rect x="7" y="20" width="3" height="2" fill="#C97B42" />
    <rect x="13" y="20" width="3" height="2" fill="#C97B42" />
    <rect x="7" y="21" width="3" height="1" fill="#4A2816" />
    <rect x="13" y="21" width="3" height="1" fill="#4A2816" />

    {/* Waving Left Paw (toward the title) */}
    <g className="chibi-wave-paw">
      <rect x="2" y="12" width="3" height="3" fill="#4A2816" />
      <rect x="3" y="13" width="2" height="2" fill="#FFF4D6" />
      <rect x="4" y="14" width="2" height="2" fill="#E8A66D" />
    </g>

    {/* Right Resting Paw */}
    <rect x="15" y="15" width="2" height="2" fill="#FFF4D6" />
  </svg>
);

/**
 * Pixel-Art Mini Berry Charm (14x14 pixel grid) with gentle wobble animation
 */
export const PixelBerryMini: React.FC<{
  type: BerryType;
  size?: number;
  delay?: string;
  className?: string;
}> = ({ type, size = 24, delay = '0s', className = '' }) => {
  if (type === 'chesto') {
    return (
      <img
        src="/assets/aistudio/chestoberry_bae42b54.png"
        alt="Chesto Berry"
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className={`berry-wobble inline-block shrink-0 object-contain select-none ${className}`}
        style={{ animationDelay: delay }}
      />
    );
  }

  const palette =
    type === 'oran'
      ? { body: '#4E8DF5', shine: '#A8CCFF', shade: '#2D60BA' }
      : { body: '#F4C430', shine: '#FFF3A8', shade: '#C99212' };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      shapeRendering="crispEdges"
      className={`berry-wobble select-none ${className}`}
      style={{ animationDelay: delay }}
      aria-hidden="true"
    >
      {/* Leaf & Stem Outline */}
      <rect x="5" y="1" width="4" height="1" fill="#4A2816" />
      <rect x="4" y="2" width="6" height="1" fill="#5AC97B" />
      <rect x="6" y="1" width="2" height="1" fill="#89EA9D" />

      {/* Berry Outline */}
      <rect x="4" y="3" width="6" height="1" fill="#4A2816" />
      <rect x="2" y="4" width="2" height="1" fill="#4A2816" />
      <rect x="10" y="4" width="2" height="1" fill="#4A2816" />
      <rect x="1" y="5" width="1" height="5" fill="#4A2816" />
      <rect x="12" y="5" width="1" height="5" fill="#4A2816" />
      <rect x="2" y="10" width="2" height="1" fill="#4A2816" />
      <rect x="10" y="10" width="2" height="1" fill="#4A2816" />
      <rect x="4" y="11" width="6" height="1" fill="#4A2816" />

      {/* Berry Body */}
      <rect x="4" y="4" width="6" height="7" fill={palette.body} />
      <rect x="2" y="5" width="2" height="5" fill={palette.body} />
      <rect x="10" y="5" width="2" height="5" fill={palette.body} />

      {/* Bottom Pixel Shade */}
      <rect x="4" y="10" width="6" height="1" fill={palette.shade} />
      <rect x="9" y="8" width="2" height="2" fill={palette.shade} />

      {/* Pixel Shine */}
      <rect x="4" y="5" width="2" height="2" fill={palette.shine} />
    </svg>
  );
};

const BERRY_MASTER_ASSET_SRC = '/assets/aistudio/kakek_b5cdd9c3.png';
const LOTAD_ASSET_SRC = '/assets/aistudio/Pokemans_270_1ce3be2d.webp';

let cachedLotadCleanDataUrl: string | null = null;
let lotadCleanPromise: Promise<string> | null = null;

function cleanAndCropLotadSprite(src: string): Promise<string> {
  if (cachedLotadCleanDataUrl) {
    return Promise.resolve(cachedLotadCleanDataUrl);
  }
  if (lotadCleanPromise) {
    return lotadCleanPromise;
  }

  lotadCleanPromise = new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      reject(new Error('No DOM environment'));
      return;
    }

    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          reject(new Error('Invalid image size'));
          return;
        }

        const workCanvas = document.createElement('canvas');
        workCanvas.width = w;
        workCanvas.height = h;
        const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
        if (!workCtx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }

        workCtx.imageSmoothingEnabled = false;
        workCtx.clearRect(0, 0, w, h);
        workCtx.drawImage(img, 0, 0);

        const imgData = workCtx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const total = w * h;
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const isOuterBackgroundPixel = (idx: number): boolean => {
          const offset = idx * 4;
          const r = data[offset];
          const g = data[offset + 1];
          const b = data[offset + 2];
          const a = data[offset + 3];
          if (a < 180) return true;
          return r < 14 && g < 14 && b < 14;
        };

        const enqueueIfBg = (x: number, y: number) => {
          if (x < 0 || x >= w || y < 0 || y >= h) return;
          const idx = y * w + x;
          if (visited[idx]) return;
          if (isOuterBackgroundPixel(idx)) {
            visited[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          enqueueIfBg(x, 0);
          enqueueIfBg(x, h - 1);
        }
        for (let y = 1; y < h - 1; y++) {
          enqueueIfBg(0, y);
          enqueueIfBg(w - 1, y);
        }

        while (head < tail) {
          const idx = queue[head++];
          const offset = idx * 4;
          data[offset] = 0;
          data[offset + 1] = 0;
          data[offset + 2] = 0;
          data[offset + 3] = 0;

          const x = idx % w;
          const y = (idx - x) / w;
          if (x > 0) enqueueIfBg(x - 1, y);
          if (x + 1 < w) enqueueIfBg(x + 1, y);
          if (y > 0) enqueueIfBg(x, y - 1);
          if (y + 1 < h) enqueueIfBg(x, y + 1);
        }

        // Strip faint semi-transparent WebP edge streaks anywhere outside solid pixels
        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const offset = (y * w + x) * 4;
            if (data[offset + 3] < 140) {
              data[offset] = 0;
              data[offset + 1] = 0;
              data[offset + 2] = 0;
              data[offset + 3] = 0;
              continue;
            }
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }

        if (maxX < minX || maxY < minY) {
          cachedLotadCleanDataUrl = src;
          resolve(src);
          return;
        }

        workCtx.putImageData(imgData, 0, 0);

        const pad = 2;
        const sx = Math.max(0, minX - pad);
        const sy = Math.max(0, minY - pad);
        const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
        const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = sw;
        outCanvas.height = sh;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          reject(new Error('Output canvas context unavailable'));
          return;
        }
        outCtx.imageSmoothingEnabled = false;
        outCtx.drawImage(workCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

        const dataUrl = outCanvas.toDataURL('image/png');
        cachedLotadCleanDataUrl = dataUrl;
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load Lotad sprite'));
    img.src = src;
  });

  return lotadCleanPromise;
}

const BerryMasterFallbackSvg: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 26 36"
    shapeRendering="crispEdges"
    className={`chibi-bob select-none ${className}`}
    aria-hidden="true"
  >
    <rect x="6" y="33" width="14" height="2" fill="#1B1410" opacity="0.25" />
    <rect x="8" y="2" width="10" height="8" fill="#FAD2B4" />
    <rect x="6" y="6" width="2" height="2" fill="#F8FAFC" />
    <rect x="18" y="6" width="2" height="2" fill="#F8FAFC" />
    <rect x="10" y="6" width="1" height="2" fill="#1E293B" />
    <rect x="15" y="6" width="1" height="2" fill="#1E293B" />
    <rect x="9" y="9" width="8" height="2" fill="#FFFFFF" />
    <rect x="7" y="13" width="12" height="10" fill="#5D7744" />
    <rect x="8" y="23" width="10" height="9" fill="#4A4A48" />
  </svg>
);

const LotadFallbackSvg: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <svg
    viewBox="0 0 28 24"
    shapeRendering="crispEdges"
    className={`chibi-bob select-none ${className}`}
    style={{ animationDelay: '0.4s' }}
    aria-hidden="true"
  >
    <rect x="6" y="21" width="16" height="2" fill="#1B3A24" opacity="0.2" />
    <rect x="4" y="3" width="19" height="7" fill="#52BA4A" />
    <rect x="6" y="11" width="15" height="7" fill="#2466B5" />
    <rect x="4" y="16" width="8" height="2" fill="#F4C430" />
    <rect x="6" y="19" width="2" height="2" fill="#1D4E8F" />
    <rect x="19" y="19" width="2" height="2" fill="#1D4E8F" />
  </svg>
);

/**
 * Berry Master Elder Mascot (left side of Home Menu & Room Lobby header)
 */
export const BerryMasterMascot: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return <BerryMasterFallbackSvg className={className} />;
  }

  return (
    <img
      src={BERRY_MASTER_ASSET_SRC}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setImgError(true)}
      className={`chibi-bob select-none object-contain drop-shadow-[0_4px_0_rgba(27,20,16,0.28)] ${className}`}
    />
  );
};

/**
 * Lotad Mascot (right side of Home Menu & Room Lobby header)
 * Strips black/dark WebP edge background and crops tightly around the sprite.
 */
export const LotadMascot: React.FC<{ className?: string }> = ({
  className = '',
}) => {
  const [cleanSrc, setCleanSrc] = useState<string | null>(cachedLotadCleanDataUrl);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    if (cachedLotadCleanDataUrl) {
      setCleanSrc(cachedLotadCleanDataUrl);
      return () => {
        active = false;
      };
    }

    cleanAndCropLotadSprite(LOTAD_ASSET_SRC)
      .then((url) => {
        if (active) setCleanSrc(url);
      })
      .catch(() => {
        if (active) setImgError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (imgError) {
    return <LotadFallbackSvg className={className} />;
  }

  if (!cleanSrc) {
    return <LotadFallbackSvg className={className} />;
  }

  return (
    <img
      src={cleanSrc}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setImgError(true)}
      className={`chibi-bob pixelated select-none object-contain drop-shadow-[0_4px_0_rgba(27,20,16,0.28)] ${className}`}
      style={{ animationDelay: '0.4s' }}
    />
  );
};

