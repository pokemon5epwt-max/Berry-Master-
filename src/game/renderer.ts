import {
  BERRY_MASTER_POS,
  BERRY_META,
  CRITTER_META,
  DELIVERY_CRATE_POS,
  PLOT_SIZE,
  SEED_BAG_STATIONS,
  TOOL_CONFIG,
  WAREHOUSE_BOUNDS,
  WATER_WELL_POS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getPlotSize,
} from './constants.ts';
import type { ClientWorldView } from './clientView.ts';
import type {
  BerryPlotState,
  BerryType,
  CritterKind,
  Particle,
  PlayerState,
  ToolRackState,
  ToolType,
  WildPokemonState,
} from './types.ts';

const BERRY_TREE_SPRITE_SRC =
  '/assets/aistudio/1795972900785-fd78adf7-271b-4140-aed0-bbf545f0d579-01a22852-1b6a-7365-8a72-39c6b7a84092-removebg-preview_75b31553.png';
const CHESTO_BERRY_SPRITE_SRC = '/assets/aistudio/chestoberry_bae42b54.png';
const PEST_SPRITE_SRC =
  '/assets/aistudio/ideogram-4-6_a_aku_ingin_pertahanka-removebg-preview_5814628c.png';

const PX_FONT_DISPLAY = '"Silkscreen", monospace';
const PX_FONT_BODY = '"Plus Jakarta Sans", sans-serif';
const OUTLINE = '#1B1410';

let berryTreeSpriteImg: HTMLImageElement | null = null;
let berryTreeSpriteReady = false;

function getBerryTreeSprite(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!berryTreeSpriteImg) {
    const img = new Image();
    img.onload = () => {
      berryTreeSpriteReady = img.naturalWidth > 0;
    };
    img.src = BERRY_TREE_SPRITE_SRC;
    berryTreeSpriteImg = img;
  }
  return berryTreeSpriteReady ? berryTreeSpriteImg : null;
}

let chestoBerrySpriteImg: HTMLImageElement | null = null;
let chestoBerrySpriteReady = false;

function getChestoBerrySprite(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!chestoBerrySpriteImg) {
    const img = new Image();
    img.onload = () => {
      chestoBerrySpriteReady = img.naturalWidth > 0;
    };
    img.src = CHESTO_BERRY_SPRITE_SRC;
    chestoBerrySpriteImg = img;
  }
  return chestoBerrySpriteReady ? chestoBerrySpriteImg : null;
}

let pestSpriteImg: HTMLImageElement | null = null;
let pestSpriteReady = false;

function getPestSprite(): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  if (!pestSpriteImg) {
    const img = new Image();
    img.onload = () => {
      pestSpriteReady = img.naturalWidth > 0;
    };
    img.src = PEST_SPRITE_SRC;
    pestSpriteImg = img;
  }
  return pestSpriteReady ? pestSpriteImg : null;
}

interface PestSpriteRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  scale: number;
  naturalFacing: 1 | -1;
}

const PEST_SPRITE_ATLAS: Record<CritterKind, PestSpriteRect> = {
  zigzagoon: { sx: 20, sy: 11, sw: 160, sh: 119, scale: 0.34, naturalFacing: -1 },
  linoone: { sx: 303, sy: 28, sw: 182, sh: 92, scale: 0.38, naturalFacing: -1 },
  wurmple: { sx: 28, sy: 171, sw: 103, sh: 146, scale: 0.29, naturalFacing: 1 },
  cascoon: { sx: 210, sy: 263, sw: 88, sh: 72, scale: 0.45, naturalFacing: -1 },
  dustox: { sx: 370, sy: 250, sw: 117, sh: 87, scale: 0.52, naturalFacing: -1 },
  taillow: { sx: 25, sy: 370, sw: 144, sh: 118, scale: 0.36, naturalFacing: -1 },
  swellow: { sx: 325, sy: 355, sw: 160, sh: 138, scale: 0.4, naturalFacing: -1 },
};

interface TreeSpriteRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  scale: number;
  anchorY: number;
}

// Left column = Oran, Middle column = Green leafy base for Chesto, Right column = Sitrus
// Rows: 0 = seed sprout, 1 = young leafy bush, 2 = full leafy tree, 3 = fruiting tree
const TREE_SPRITE_ATLAS: Record<
  BerryType,
  [TreeSpriteRect, TreeSpriteRect, TreeSpriteRect, TreeSpriteRect]
> = {
  oran: [
    { sx: 146, sy: 54, sw: 23, sh: 27, scale: 1.15, anchorY: 11 },
    { sx: 133, sy: 108, sw: 48, sh: 41, scale: 1.0, anchorY: 13 },
    { sx: 123, sy: 177, sw: 72, sh: 70, scale: 0.88, anchorY: 17 },
    { sx: 103, sy: 264, sw: 113, sh: 104, scale: 0.74, anchorY: 20 },
  ],
  chesto: [
    { sx: 295, sy: 54, sw: 23, sh: 27, scale: 1.15, anchorY: 11 },
    { sx: 282, sy: 108, sw: 50, sh: 41, scale: 1.0, anchorY: 13 },
    { sx: 267, sy: 169, sw: 86, sh: 80, scale: 0.82, anchorY: 18 },
    // Ripe Chesto uses the green leafy canopy (row 2) decorated with the new Chesto Berry asset
    { sx: 267, sy: 169, sw: 86, sh: 80, scale: 0.94, anchorY: 20 },
  ],
  sitrus: [
    { sx: 442, sy: 55, sw: 24, sh: 26, scale: 1.15, anchorY: 11 },
    { sx: 427, sy: 106, sw: 56, sh: 43, scale: 0.96, anchorY: 13 },
    { sx: 413, sy: 169, sw: 91, sh: 81, scale: 0.8, anchorY: 18 },
    { sx: 405, sy: 264, sw: 116, sh: 103, scale: 0.73, anchorY: 20 },
  ],
};

// Crisp integer-snapped pixel frame box (GBA/DS RPG style)
function drawPixelBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  border = OUTLINE,
  innerTrim?: string,
  shadow = true
): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);

  if (shadow) {
    ctx.fillStyle = 'rgba(27, 20, 16, 0.28)';
    ctx.fillRect(rx + 3, ry + 3, rw, rh);
  }
  ctx.fillStyle = border;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = fill;
  ctx.fillRect(rx + 2, ry + 2, rw - 4, rh - 4);
  if (innerTrim) {
    ctx.fillStyle = innerTrim;
    ctx.fillRect(rx + 2, ry + 2, rw - 4, 2);
    ctx.fillRect(rx + 2, ry + rh - 4, rw - 4, 2);
    ctx.fillRect(rx + 2, ry + 2, 2, rh - 4);
    ctx.fillRect(rx + rw - 4, ry + 2, 2, rh - 4);
  }
}

// Offscreen-cached pixel sprite stamp renderer for crisp 16-bit sprites
const spriteCache = new Map<string, HTMLCanvasElement>();
const treeVariantCache = new Map<string, HTMLCanvasElement>();
let meadowBaseCanvas: HTMLCanvasElement | null = null;

function getFilteredTreeCanvas(
  spriteImg: HTMLImageElement,
  cacheKey: string,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dw: number,
  dh: number,
  filterCss: string
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  let cached = treeVariantCache.get(cacheKey);
  if (cached) return cached;

  const off = document.createElement('canvas');
  off.width = Math.max(1, dw);
  off.height = Math.max(1, dh);
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.imageSmoothingEnabled = false;
  octx.filter = filterCss;
  octx.drawImage(spriteImg, sx, sy, sw, sh, 0, 0, off.width, off.height);
  octx.filter = 'none';
  treeVariantCache.set(cacheKey, off);
  cached = off;
  return cached;
}

function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  cacheKey: string,
  grid: string[],
  palette: Record<string, string>,
  cx: number,
  cy: number,
  pxSize = 2,
  flipX = false
): void {
  const h = grid.length;
  const w = grid[0]?.length ?? 0;
  if (w === 0 || h === 0) return;

  let cached = spriteCache.get(cacheKey);
  if (!cached && typeof document !== 'undefined') {
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    if (octx) {
      for (let r = 0; r < h; r++) {
        const row = grid[r];
        for (let c = 0; c < w; c++) {
          const ch = row[c];
          if (ch === '.' || ch === ' ') continue;
          const color = palette[ch];
          if (!color) continue;
          octx.fillStyle = color;
          octx.fillRect(c, r, 1, 1);
        }
      }
    }
    spriteCache.set(cacheKey, off);
    cached = off;
  }

  const dw = w * pxSize;
  const dh = h * pxSize;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(cx), Math.round(cy));
  if (flipX) ctx.scale(-1, 1);
  if (cached) {
    ctx.drawImage(cached, Math.round(-dw / 2), Math.round(-dh / 2), dw, dh);
  } else {
    for (let r = 0; r < h; r++) {
      const row = grid[r];
      for (let c = 0; c < w; c++) {
        const ch = row[c];
        const color = palette[ch];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(-dw / 2 + c * pxSize, -dh / 2 + r * pxSize, pxSize, pxSize);
      }
    }
  }
  ctx.restore();
}

// ============================================================================
// 16-BIT GBA / DS POKÉMON PIXEL SPRITE MATRICES
// ============================================================================

const ODDISH_SPRITE = [
  '....OO..OO..OO..',
  '...OggOOgGOOgGO.',
  '..OgGGOgGOOgGGO.',
  '...OgGgGOGgGGO..',
  '....OOOOOOOOO...',
  '...OggggggggGO..',
  '....OOOOOOOOO...',
  '...OBBBBBBBBBO..',
  '..OBBbbBBBBbbBO.',
  '..OBBBRRBBBRRBO.',
  '..OBBBBBBBBBBBBO',
  '..OBBBBbbBBBBBO.',
  '...OBBBBBBBBBO..',
  '...OOBBO.OBBOO..',
  '..OBBBO...OBBBO.',
  '..OOOO.....OOOO.',
];

const BELLSPROUT_SPRITE = [
  '.....OOOOOO.....',
  '....OyyyyyyO....',
  '...OyyYYYYyyO...',
  '...OyyOyyOyyO...',
  '..OyyyYYYYyyyO..',
  '..OyyYYYYYYyyO..',
  '...OyyOOOOyyO...',
  '....OOppppOO....',
  '......OggO......',
  '..OOO.OgGO.OOO..',
  '.OgGGOOgGOOgGGO.',
  '..OggGOgGOOggO..',
  '...OOOOGGOOOO...',
  '......OggO......',
  '.....Og..gO.....',
  '....OOO..OOO....',
];

const CHERUBI_SPRITE = [
  '.......OOO......',
  '......OgGGO.....',
  '.....OgGGgGO....',
  '......OggOO.....',
  '......OggO......',
  '...OOOOggOOOO...',
  '..OppppppppppO..',
  '.OppPPPPPPPPppO.',
  '.OpPWWPPPPWWPpO.',
  '.OpPOOPPPPOOPpO.',
  '.OppPPpmmPPPppO.',
  '..OppppppppppO..',
  '...OoppOOppooO..',
  '..OoppO..OpppoO.',
  '..OOOO....OOOO..',
  '................',
];

const HAY_BALE_SPRITE = [
  '.OOOOOOOOOOOOOO.',
  'OyyyyYYYYYyyyyyO',
  'OyYYyyyyYYYYyyyo',
  'ObbbbbbbbbbbbbbO',
  'OyYYYYyyyyYYYYyO',
  'OyyYYYYyyyyYYyyO',
  'OooooooooooooooO',
  'ObbbbbbbbbbbbbbO',
  'OoooYYYYooooYYoO',
  'OooooooooooooooO',
  '.OOOOOOOOOOOOOO.',
];

const BUSH_SPRITE = [
  '....OOOOOOOO....',
  '..OOlLLLLLLlOO..',
  '.OlLLLggggLLLLo.',
  'OlLLggggggggLLlo',
  'OgGggGGGGGGggGgO',
  'OgGGgGggggGGgGgO',
  'OgGGGGggggGGGGgO',
  'OddgGGGGGGGGgddO',
  '.OddddddddddddO.',
  '..OOOOOOOOOOOO..',
];

const MEADOW_PATCHES = Array.from({ length: 64 }, (_, i) => ({
  x: 44 + ((i * 179) % (WORLD_WIDTH - 88)),
  y: 72 + ((i * 131) % (WORLD_HEIGHT - 104)),
  kind: i % 4,
}));

const GARDEN_FENCE_POSTS = [
  { x: 276, y: 142 },
  { x: 332, y: 142 },
  { x: 388, y: 142 },
  { x: 444, y: 142 },
  { x: 806, y: 142 },
  { x: 862, y: 142 },
  { x: 918, y: 142 },
  { x: 974, y: 142 },
];

const FOREST_TREES = [
  { x: 1125, y: 120, r: 48, shade: 0, autumn: false, fruits: true },
  { x: 1205, y: 185, r: 54, shade: 1, autumn: true, fruits: false },
  { x: 1150, y: 265, r: 44, shade: 2, autumn: false, fruits: true },
  { x: 1220, y: 350, r: 56, shade: 0, autumn: true, fruits: false },
  { x: 1160, y: 440, r: 46, shade: 1, autumn: false, fruits: false },
  { x: 1225, y: 525, r: 52, shade: 2, autumn: true, fruits: false },
  { x: 1145, y: 610, r: 50, shade: 0, autumn: false, fruits: true },
  { x: 1215, y: 695, r: 56, shade: 1, autumn: true, fruits: false },
  { x: 1035, y: 78, r: 46, shade: 1, autumn: false, fruits: true },
  { x: 965, y: 64, r: 40, shade: 2, autumn: true, fruits: false },
  { x: 295, y: 68, r: 44, shade: 0, autumn: false, fruits: true },
  { x: 395, y: 64, r: 40, shade: 1, autumn: false, fruits: false },
  { x: 92, y: 70, r: 48, shade: 2, autumn: true, fruits: false },
  { x: 110, y: 722, r: 42, shade: 1, autumn: false, fruits: true },
  { x: 205, y: 734, r: 38, shade: 0, autumn: false, fruits: false },
  { x: 430, y: 736, r: 36, shade: 2, autumn: true, fruits: false },
  { x: 650, y: 736, r: 38, shade: 1, autumn: false, fruits: true },
  { x: 870, y: 734, r: 40, shade: 0, autumn: true, fruits: false },
  { x: 1020, y: 724, r: 46, shade: 2, autumn: false, fruits: true },
];

const HAY_BALE_SPOTS = [
  { x: 74, y: 684 },
  { x: 116, y: 686 },
  { x: 94, y: 662 },
  { x: 1004, y: 174 },
  { x: 1044, y: 176 },
  { x: 1022, y: 642 },
  { x: 1062, y: 644 },
];

const BERRY_BUSH_SPOTS: Array<{ x: number; y: number; berry: BerryType }> = [
  { x: 438, y: 98, berry: 'chesto' },
  { x: 954, y: 112, berry: 'oran' },
  { x: 1034, y: 244, berry: 'sitrus' },
  { x: 1054, y: 392, berry: 'oran' },
  { x: 1022, y: 540, berry: 'chesto' },
  { x: 360, y: 704, berry: 'sitrus' },
  { x: 548, y: 706, berry: 'oran' },
  { x: 774, y: 704, berry: 'chesto' },
];

const AMBIENT_POKEMON_SPOTS: Array<{
  kind: 'oddish' | 'bellsprout' | 'cherubi';
  x: number;
  y: number;
  flipX?: boolean;
  phase: number;
}> = [
  { kind: 'oddish', x: 982, y: 120, flipX: true, phase: 0.4 },
  { kind: 'cherubi', x: 1018, y: 274, flipX: false, phase: 1.5 },
  { kind: 'bellsprout', x: 1020, y: 416, flipX: true, phase: 2.3 },
  { kind: 'oddish', x: 516, y: 710, flipX: false, phase: 3.1 },
  { kind: 'cherubi', x: 740, y: 712, flipX: true, phase: 4.0 },
  { kind: 'bellsprout', x: 266, y: 92, flipX: false, phase: 5.2 },
];

export function renderClientWorld(
  ctx: CanvasRenderingContext2D,
  view: ClientWorldView,
  localPlayerId: string | null
): void {
  const t = view.worldClock;
  const snap = view.snapshot;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (view.shakeTimer > 0) {
    const mag = view.shakeIntensity * (view.shakeTimer / 0.2);
    ctx.translate(
      Math.round((Math.random() - 0.5) * mag * 2),
      Math.round((Math.random() - 0.5) * mag * 2)
    );
  }

  const isExpandedGrid = snap.plots.length > 9;
  const plotSize = getPlotSize(snap.plots.length);

  // 1. GBA/DS Pixel Meadow Tiles & Wildflowers
  drawMeadowGround(ctx, t);

  // 2. Sandy Dirt Roads, Pond & Chunky Wooden Fences
  drawPathsAndFence(ctx, t, isExpandedGrid);

  // 3. Hay Bales & Perimeter Berry Bushes
  drawHayBalesAndBushes(ctx, t);

  // 4. Left-Side Wooden Warehouse Building & Tool Racks
  drawWarehouse(ctx, view, t);

  // 4b. Warehouse Seed Bag Counter (Oran, Chesto, Sitrus)
  drawSeedBagStations(ctx, view, localPlayerId, t);

  // 5. Pixel Stone Water Well
  drawWaterWell(ctx, view, t);

  // 6. Berry Master NPC (Straw Hat) & Wooden Delivery Chest
  drawBerryMasterAndCrate(ctx, view, t);

  // 7. Raised Soil Beds (3x3 or 4x4)
  for (const plot of snap.plots) {
    drawPlotSoilBase(ctx, plot, t, plotSize);
  }

  // 8. Depth-Sorted Entities (Berry Trees, Players, Wild Pests, Ambient Critters)
  type Drawable = { y: number; draw: () => void };
  const drawables: Drawable[] = [];

  for (const plot of snap.plots) {
    drawables.push({
      y: plot.y + 8,
      draw: () => drawPlotPlant(ctx, plot, t, plotSize),
    });
  }

  for (const critterSpot of AMBIENT_POKEMON_SPOTS) {
    drawables.push({
      y: critterSpot.y,
      draw: () => drawAmbientPokemon(ctx, critterSpot, t),
    });
  }

  for (const player of view.renderPlayers.values()) {
    drawables.push({
      y: player.y,
      draw: () => drawPlayer(ctx, player, view, player.id === localPlayerId, t),
    });
  }

  for (const critter of view.renderCritters.values()) {
    drawables.push({
      y: critter.y,
      draw: () => drawCritter(ctx, critter, t),
    });
  }

  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) {
    item.draw();
  }

  // 9. Plot Status Overlays (Pixel Droplet, Pixel Growth/Vitality Bars)
  for (const plot of snap.plots) {
    drawPlotStatusOverlay(ctx, plot, t, plotSize);
  }

  // 10. Layered Pixel Forest Border
  drawForestBorder(ctx, t);

  // 11. Ambient Butterflies (clear/heatwave only)
  if (snap.weather !== 'rainy') {
    for (const b of view.butterflies) {
      drawButterfly(ctx, b.x, b.y, b.phase, b.color);
    }
  }

  // 12. Weather Particles
  drawWeatherParticles(ctx, view, t);

  // 13. Morning-to-Dusk Atmosphere & Pixel Lantern Glows
  drawAtmosphereAndLanterns(ctx, view, t);

  // 14. Berry Master Pixel Speech Bubble
  if (view.berryMasterSpeech && snap.phase !== 'LOBBY') {
    drawBerryMasterSpeech(ctx, view.berryMasterSpeech, view.berryMasterSpeechTimer);
  }

  // 15. Pixel Particles & Popups
  for (const p of view.particles) {
    drawParticle(ctx, p);
  }

  // 16. Local Player Contextual [SPACE] Pixel Prompt
  if (snap.phase === 'PLAYING' && view.localPrompt) {
    drawInteractionPrompt(ctx, view.localPrompt);
  }

  ctx.restore();
}

function drawMeadowGround(ctx: CanvasRenderingContext2D, t: number): void {
  // Cached static Gen-3/Gen-4 lush tile meadow checkerboard
  if (!meadowBaseCanvas && typeof document !== 'undefined') {
    const off = document.createElement('canvas');
    off.width = WORLD_WIDTH;
    off.height = WORLD_HEIGHT;
    const octx = off.getContext('2d');
    if (octx) {
      octx.fillStyle = '#68B647';
      octx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      const tile = 32;
      for (let gx = 0; gx < WORLD_WIDTH; gx += tile) {
        for (let gy = 0; gy < WORLD_HEIGHT; gy += tile) {
          const alt = ((gx / tile) + (gy / tile)) % 2 === 0;
          if (alt) {
            octx.fillStyle = '#70BE4E';
            octx.fillRect(gx, gy, tile, tile);
          }
          // Subtle 16-bit grass blades inside tiles
          if ((gx * 3 + gy * 5) % 11 === 0) {
            octx.fillStyle = '#539936';
            octx.fillRect(gx + 8, gy + 12, 4, 2);
            octx.fillRect(gx + 10, gy + 10, 2, 4);
            octx.fillStyle = '#85D462';
            octx.fillRect(gx + 10, gy + 10, 2, 2);
          }
        }
      }
      meadowBaseCanvas = off;
    }
  }

  if (meadowBaseCanvas) {
    ctx.drawImage(meadowBaseCanvas, 0, 0);
  } else {
    ctx.fillStyle = '#68B647';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  // Pixel grass tufts, clovers & wildflowers
  for (const d of MEADOW_PATCHES) {
    const px = Math.round(d.x);
    const py = Math.round(d.y);
    const sway = Math.round(Math.sin(t * 2.2 + d.x * 0.02)) * 2;

    ctx.fillStyle = '#3B7529';
    ctx.fillRect(px - 4, py - 4, 2, 4);
    ctx.fillRect(px + sway, py - 6, 2, 6);
    ctx.fillRect(px + 4, py - 4, 2, 4);

    if (d.kind === 0) {
      ctx.fillStyle = '#FFFDF2';
      ctx.fillRect(px - 4, py - 8, 2, 2);
      ctx.fillRect(px + 2, py - 8, 2, 2);
      ctx.fillRect(px - 4, py - 4, 2, 2);
      ctx.fillRect(px + 2, py - 4, 2, 2);
      ctx.fillStyle = '#F6C453';
      ctx.fillRect(px - 1, py - 6, 2, 2);
    } else if (d.kind === 1) {
      ctx.fillStyle = '#FF9EB8';
      ctx.fillRect(px + 2, py - 8, 4, 4);
      ctx.fillStyle = '#FFFDF2';
      ctx.fillRect(px + 3, py - 7, 2, 2);
    } else if (d.kind === 2) {
      ctx.fillStyle = '#80D8FF';
      ctx.fillRect(px - 4, py - 8, 4, 4);
      ctx.fillStyle = '#FFF3B0';
      ctx.fillRect(px - 3, py - 7, 2, 2);
    }
  }
}

function drawFencePost(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = 'rgba(27, 20, 16, 0.22)';
  ctx.fillRect(rx - 5, ry + 3, 12, 4);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(rx - 7, ry - 22, 14, 26);
  ctx.fillStyle = '#9C6238';
  ctx.fillRect(rx - 5, ry - 18, 10, 20);
  ctx.fillStyle = '#C98F5A';
  ctx.fillRect(rx - 5, ry - 20, 10, 4);
  ctx.fillRect(rx - 3, ry - 21, 6, 2);
  // Highlight edge
  ctx.fillStyle = '#E6B47E';
  ctx.fillRect(rx - 4, ry - 19, 4, 2);
}

function drawPathsAndFence(
  ctx: CanvasRenderingContext2D,
  t: number,
  isExpandedGrid: boolean
): void {
  ctx.save();

  // Crisp pixel-tile sandy dirt road network
  const roadSegments = [
    { x: 236, y: 342, w: 196, h: 98 },
    { x: 246, y: 170, w: 112, h: 465 },
    { x: 422, y: 138, w: 374, h: 96 },
    isExpandedGrid
      ? { x: 392, y: 164, w: 542, h: 478 }
      : { x: 408, y: 204, w: 486, h: 416 },
  ];

  // Outer grass-to-dirt dark border
  ctx.fillStyle = '#4A7A31';
  for (const s of roadSegments) {
    ctx.fillRect(s.x - 6, s.y - 6, s.w + 12, s.h + 12);
  }
  // Stepped dirt curb
  ctx.fillStyle = '#8C5C36';
  for (const s of roadSegments) {
    ctx.fillRect(s.x - 3, s.y - 3, s.w + 6, s.h + 6);
  }
  // Warm sandy dirt base
  ctx.fillStyle = '#D7A977';
  for (const s of roadSegments) {
    ctx.fillRect(s.x, s.y, s.w, s.h);
  }

  // GBA pixel pebbles & dither texture on dirt path
  for (let gx = 260; gx < 884; gx += 32) {
    for (let gy = 156; gy < 622; gy += 32) {
      if ((gx + gy) % 7 === 0) {
        ctx.fillStyle = '#BC8954';
        ctx.fillRect(gx, gy, 6, 4);
        ctx.fillStyle = '#E8BE8E';
        ctx.fillRect(gx, gy, 4, 2);
      } else if ((gx * 3 + gy) % 5 === 0) {
        ctx.fillStyle = '#C4925E';
        ctx.fillRect(gx + 10, gy + 8, 4, 2);
      }
    }
  }

  // Pixel-art GBA/DS pond beside Berry Master's stall
  const pondX = 814;
  const pondY = 66;
  const pondW = 100;
  const pondH = 54;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(pondX - 3, pondY - 3, pondW + 6, pondH + 6);
  ctx.fillStyle = '#8C6648';
  ctx.fillRect(pondX, pondY, pondW, pondH);
  ctx.fillStyle = '#387EC9';
  ctx.fillRect(pondX + 5, pondY + 5, pondW - 10, pondH - 10);
  ctx.fillStyle = '#4E9AE8';
  ctx.fillRect(pondX + 7, pondY + 8, pondW - 14, pondH - 16);

  const shim = Math.round(Math.sin(t * 2.5)) * 4;
  ctx.fillStyle = '#92D0FF';
  ctx.fillRect(pondX + 16 + shim, pondY + 15, 20, 3);
  ctx.fillRect(pondX + 48 - shim, pondY + 34, 24, 3);

  // Pixel cobblestone apron under Water Well
  const wellPadX = WATER_WELL_POS.x - 56;
  const wellPadY = WATER_WELL_POS.y - 12;
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(wellPadX - 2, wellPadY - 2, 116, 90);
  ctx.fillStyle = '#ACA494';
  ctx.fillRect(wellPadX, wellPadY, 112, 86);
  ctx.fillStyle = '#C8C0B0';
  for (let cx = wellPadX + 6; cx < wellPadX + 104; cx += 18) {
    for (let cy = wellPadY + 6; cy < wellPadY + 76; cy += 16) {
      ctx.fillRect(cx, cy, 12, 10);
    }
  }

  // Chunky GBA pixel wooden fences framing the garden perimeter
  const rails = [
    { x1: 274, x2: 454, y: 132 },
    { x1: 804, x2: 976, y: 132 },
    { x1: 392, x2: 960, y: 678 },
  ];
  for (const r of rails) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(r.x1, r.y - 2, r.x2 - r.x1, 10);
    ctx.fillStyle = '#B88152';
    ctx.fillRect(r.x1 + 2, r.y, r.x2 - r.x1 - 4, 6);
    ctx.fillStyle = '#D9A572';
    ctx.fillRect(r.x1 + 2, r.y, r.x2 - r.x1 - 4, 2);
  }
  for (const p of GARDEN_FENCE_POSTS) {
    drawFencePost(ctx, p.x, p.y);
  }
  for (let bx = 396; bx <= 960; bx += 56) {
    drawFencePost(ctx, bx, 686);
  }

  ctx.restore();
}

function drawHayBalesAndBushes(
  ctx: CanvasRenderingContext2D,
  t: number
): void {
  const hayPalette: Record<string, string> = {
    O: OUTLINE,
    y: '#E0AE38',
    Y: '#F7D25E',
    o: '#C48E24',
    b: '#8C4E22',
  };
  for (const h of HAY_BALE_SPOTS) {
    drawPixelSprite(ctx, 'hay_bale', HAY_BALE_SPRITE, hayPalette, h.x, h.y, 3, false);
  }

  const bushPalette: Record<string, string> = {
    O: OUTLINE,
    l: '#58B54A',
    L: '#82DB66',
    g: '#3C8C38',
    G: '#62C252',
    d: '#286429',
    o: '#2E722E',
  };

  const chestoImg = getChestoBerrySprite();
  for (const bush of BERRY_BUSH_SPOTS) {
    drawPixelSprite(ctx, 'berry_bush', BUSH_SPRITE, bushPalette, bush.x, bush.y, 3, false);

    // Pixel berries tucked on the bush
    const meta = BERRY_META[bush.berry];
    const pulse = Math.round(Math.sin(t * 2 + bush.x) * 0.5);
    for (const [bx, by] of [
      [-10, -4 + pulse],
      [8, -6],
      [-1, 3],
    ]) {
      if (bush.berry === 'chesto' && chestoImg) {
        ctx.drawImage(chestoImg, bush.x + bx - 5, bush.y + by - 5, 10, 10);
      } else {
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(bush.x + bx - 3, bush.y + by - 3, 6, 6);
        ctx.fillStyle = meta.color;
        ctx.fillRect(bush.x + bx - 2, bush.y + by - 2, 4, 4);
        ctx.fillStyle = meta.highlight;
        ctx.fillRect(bush.x + bx - 2, bush.y + by - 2, 2, 2);
      }
    }
  }
}

function drawAmbientPokemon(
  ctx: CanvasRenderingContext2D,
  spot: (typeof AMBIENT_POKEMON_SPOTS)[number],
  t: number
): void {
  const step = Math.round(Math.sin(t * 3.2 + spot.phase));
  const bobY = step > 0 ? -2 : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(27, 20, 16, 0.25)';
  ctx.fillRect(Math.round(spot.x - 10), Math.round(spot.y + 12), 20, 4);

  if (spot.kind === 'oddish') {
    const pal: Record<string, string> = {
      O: OUTLINE,
      g: '#3B9446',
      G: '#6AD16A',
      B: '#335399',
      b: '#5478C4',
      R: '#E83E3E',
    };
    drawPixelSprite(
      ctx,
      'ambient_oddish',
      ODDISH_SPRITE,
      pal,
      spot.x,
      spot.y + bobY,
      2,
      Boolean(spot.flipX)
    );
  } else if (spot.kind === 'bellsprout') {
    const swayX = Math.round(Math.sin(t * 2.4 + spot.phase)) * 2;
    const pal: Record<string, string> = {
      O: OUTLINE,
      y: '#E5BD38',
      Y: '#FFF082',
      p: '#E87398',
      g: '#429B48',
      G: '#72CF68',
    };
    drawPixelSprite(
      ctx,
      'ambient_bellsprout',
      BELLSPROUT_SPRITE,
      pal,
      spot.x + swayX,
      spot.y + bobY,
      2,
      Boolean(spot.flipX)
    );
  } else {
    const pal: Record<string, string> = {
      O: OUTLINE,
      g: '#4AA852',
      G: '#7CE078',
      p: '#E86C96',
      P: '#FF9EC2',
      W: '#FFFFFF',
      m: '#B83C66',
      o: '#C44D78',
    };
    drawPixelSprite(
      ctx,
      'ambient_cherubi',
      CHERUBI_SPRITE,
      pal,
      spot.x,
      spot.y + bobY,
      2,
      Boolean(spot.flipX)
    );
  }
}

function drawWarehouse(
  ctx: CanvasRenderingContext2D,
  view: ClientWorldView,
  t: number
): void {
  const b = WAREHOUSE_BOUNDS;
  const racks = view.snapshot.racks;

  ctx.save();

  // Crisp pixel building shadow + stone foundation
  ctx.fillStyle = 'rgba(27, 20, 16, 0.26)';
  ctx.fillRect(b.x + 6, b.y + 10, b.width, b.height);

  drawPixelBox(ctx, b.x, b.y + 6, b.width, b.height, '#9E9388', OUTLINE, undefined, false);

  // Wooden porch floor
  drawPixelBox(ctx, b.x, b.y, b.width, b.height - 6, '#E4C69C', OUTLINE, '#F4DFC0', false);

  // Horizontal pixel timber planks + nail pixels
  for (let py = b.y + 52; py < b.y + b.height - 16; py += 32) {
    ctx.fillStyle = '#B88D5E';
    ctx.fillRect(b.x + 12, py, b.width - 24, 2);
    ctx.fillStyle = '#734828';
    ctx.fillRect(b.x + 56, py - 5, 3, 3);
    ctx.fillRect(b.x + b.width - 20, py - 5, 3, 3);
  }

  // Left whitewashed barn wall
  drawPixelBox(ctx, b.x, b.y, 48, b.height - 6, '#F4EDE0', OUTLINE, '#FFFFFF', false);

  // Timber cross-beams & pixel barn window
  ctx.fillStyle = '#8F593C';
  ctx.fillRect(b.x + 5, b.y + 72, 38, 8);
  ctx.fillRect(b.x + 5, b.y + b.height - 34, 38, 8);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(b.x + 12, b.y + 104, 24, 20);
  ctx.fillStyle = '#4A3321';
  ctx.fillRect(b.x + 14, b.y + 106, 20, 16);
  ctx.fillStyle = '#7CCBFF';
  ctx.fillRect(b.x + 16, b.y + 108, 16, 12);
  ctx.fillStyle = '#4A3321';
  ctx.fillRect(b.x + 23, b.y + 108, 2, 12);
  ctx.fillRect(b.x + 16, b.y + 113, 16, 2);

  // Wooden pixel silo tucked on lower-left barn wall
  const siloX = b.x + 10;
  const siloY = b.y + b.height - 118;
  drawPixelBox(ctx, siloX, siloY, 30, 68, '#B88255', OUTLINE, undefined, false);
  ctx.fillStyle = '#7E4D2C';
  ctx.fillRect(siloX + 2, siloY + 18, 26, 4);
  ctx.fillRect(siloX + 2, siloY + 42, 26, 4);
  drawPixelBox(ctx, siloX + 2, siloY - 12, 26, 14, '#CBD5E1', OUTLINE, '#F8FAFC', false);

  // GBA/DS Sky-Blue Shingled Corrugated Barn Roof
  drawPixelBox(ctx, b.x - 8, b.y - 20, b.width + 16, 64, '#368FD9', OUTLINE, undefined, false);
  for (let sx = b.x + 4; sx < b.x + b.width - 4; sx += 22) {
    ctx.fillStyle = '#6DC0FA';
    ctx.fillRect(sx, b.y - 16, 8, 52);
    ctx.fillStyle = '#21639E';
    ctx.fillRect(sx + 8, b.y - 16, 4, 52);
  }
  ctx.fillStyle = '#FFF9EB';
  ctx.fillRect(b.x - 5, b.y + 36, b.width + 10, 5);

  // Emerald-Gold Pixel Barn Signboard
  drawPixelBox(
    ctx,
    b.x + 14,
    b.y + 6,
    b.width - 28,
    30,
    '#2D6B4F',
    OUTLINE,
    '#E6C25A',
    true
  );
  ctx.fillStyle = '#FFF9E6';
  ctx.font = `700 11.5px ${PX_FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Gudang Kebun', b.x + b.width / 2, b.y + 21);

  // Pixel Paper Lanterns on awning corners
  const dayProgress =
    view.snapshot.phase === 'LOBBY'
      ? 0.12
      : Math.max(
          0,
          Math.min(
            1,
            1 - view.snapshot.timeRemaining / Math.max(1, view.snapshot.totalDuration)
          )
        );
  const duskBoost = Math.max(0, Math.min(1, (dayProgress - 0.35) / 0.65));
  const lanternGlow =
    (view.snapshot.weather === 'rainy' ? Math.max(0.45, duskBoost) : duskBoost) * 0.35 +
    0.22 +
    Math.sin(t * 2.8) * 0.05;

  for (const lx of [b.x + 14, b.x + b.width - 14]) {
    ctx.fillStyle = `rgba(255, 214, 110, ${lanternGlow})`;
    ctx.fillRect(lx - 18, b.y + 42, 36, 36);
    drawPixelBox(
      ctx,
      lx - 6,
      b.y + 50,
      12,
      14,
      duskBoost > 0.35 ? '#FFF3B0' : '#FFE082',
      OUTLINE,
      undefined,
      false
    );
  }

  // Draw Tool Racks
  const dense = racks.length > 6;
  const compact = racks.length > 4;
  for (const rack of racks) {
    drawToolRack(ctx, rack, compact, dense, t);
  }

  ctx.restore();
}

function drawSeedBagStations(
  ctx: CanvasRenderingContext2D,
  view: ClientWorldView,
  localPlayerId: string | null,
  t: number
): void {
  const localPlayer = localPlayerId
    ? view.renderPlayers.get(localPlayerId)
    : undefined;
  const localHasRake = localPlayer?.heldTool === 'garden_rake';

  ctx.save();
  // Pixel wooden seed counter beside upper-right warehouse wall
  const tableX = 248;
  const tableY = 143;
  const tableW = 156;
  const tableH = 34;

  drawPixelBox(ctx, tableX, tableY, tableW, tableH, '#C99560', OUTLINE, '#E2B47E', true);

  for (const st of SEED_BAG_STATIONS) {
    const meta = BERRY_META[st.berryType];
    const isActive = localHasRake && localPlayer?.heldSeed === st.berryType;
    const bob = isActive ? Math.round(Math.sin(t * 5)) * 2 : 0;
    const sx = Math.round(st.x);
    const sy = Math.round(st.y + bob);

    ctx.save();
    ctx.translate(sx, sy);

    if (isActive) {
      ctx.fillStyle = meta.color;
      ctx.fillRect(-16, -15, 32, 2);
      ctx.fillRect(-16, 13, 32, 2);
      ctx.fillRect(-16, -15, 2, 30);
      ctx.fillRect(14, -15, 2, 30);
    }

    // Pixel Burlap Seed Sack
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-8, -12, 16, 4);
    ctx.fillRect(-11, -8, 22, 20);
    ctx.fillStyle = '#E6C896';
    ctx.fillRect(-6, -10, 12, 3);
    ctx.fillRect(-9, -6, 18, 16);
    ctx.fillStyle = '#B87E4B';
    ctx.fillRect(-7, -7, 14, 3);

    // Berry emblem on sack
    const sackChestoImg = st.berryType === 'chesto' ? getChestoBerrySprite() : null;
    if (sackChestoImg) {
      ctx.drawImage(sackChestoImg, -7, -4, 14, 14);
    } else {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-5, -2, 10, 10);
      ctx.fillStyle = meta.color;
      ctx.fillRect(-4, -1, 8, 8);
      ctx.fillStyle = meta.highlight;
      ctx.fillRect(-3, 0, 3, 3);
    }

    // Crisp pixel label tag
    const label = meta.label.replace(' Berry', '');
    drawPixelBox(
      ctx,
      -19,
      12,
      38,
      14,
      isActive ? meta.color : '#FFFDF5',
      OUTLINE,
      undefined,
      false
    );
    ctx.fillStyle = isActive ? '#FFFFFF' : '#241913';
    ctx.font = `700 8px ${PX_FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 19);

    ctx.restore();
  }

  ctx.restore();
}

function drawToolRack(
  ctx: CanvasRenderingContext2D,
  rack: ToolRackState,
  compact: boolean,
  dense: boolean,
  t: number
): void {
  const cfg = TOOL_CONFIG[rack.toolType];
  const rx = rack.x;
  const ry = rack.y;
  const isOccupied = rack.occupiedByPlayerId !== null;
  const boxH = dense ? 50 : compact ? 56 : 68;
  const boxY = Math.round(ry - boxH / 2 + 2);
  const boxX = Math.round(rx - 38);
  const boxW = 136;

  ctx.save();
  drawPixelBox(
    ctx,
    boxX,
    boxY,
    boxW,
    boxH,
    isOccupied ? '#EADCC5' : '#FAF3DC',
    isOccupied ? '#7A6350' : OUTLINE,
    isOccupied ? undefined : '#E6C25A',
    !isOccupied
  );

  // Left pixel tool frame box
  const iconCx = Math.round(rx - 15);
  const iconCy = Math.round(ry + (dense ? 1 : -1));
  const slotSize = dense ? 30 : compact ? 32 : 36;
  drawPixelBox(
    ctx,
    iconCx - slotSize / 2,
    iconCy - slotSize / 2,
    slotSize,
    slotSize,
    isOccupied ? '#DFD0B7' : '#FFFDF5',
    isOccupied ? '#9C8770' : cfg.accentColor,
    undefined,
    false
  );

  const iconScale = dense ? 0.72 : compact ? 0.8 : 0.92;
  const titleOffsetY = dense ? 7 : compact ? 8 : 10;
  const statusOffsetY = dense ? 9 : compact ? 9 : 11;

  if (!isOccupied) {
    const bob = Math.round(Math.sin(t * 2.5 + ry));
    drawToolIcon(ctx, rack.toolType, iconCx, iconCy + bob, iconScale, rack);

    ctx.fillStyle = '#241913';
    ctx.font = `700 ${dense ? '9.5px' : compact ? '10px' : '10.5px'} ${PX_FONT_BODY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(rack.shortName, rx + 8, ry - titleOffsetY);

    let statusLabel = 'Tersedia';
    let statusColor = '#2D8A56';
    if (rack.toolType === 'wailmer_pail') {
      statusLabel = `Air ${rack.pailWater}/${rack.maxPailWater}`;
      statusColor = rack.pailWater > 0 ? '#2563EB' : '#D64541';
    } else if (rack.toolType === 'harvest_basket') {
      statusLabel = `Isi ${rack.basketBerries.length}/${rack.maxBasketCapacity}`;
      statusColor = rack.basketBerries.length > 0 ? '#B45309' : '#6E5A4C';
    }
    ctx.fillStyle = statusColor;
    ctx.font = `700 ${dense ? '9px' : compact ? '9.5px' : '10px'} ${PX_FONT_DISPLAY}`;
    ctx.fillText(statusLabel, rx + 8, ry + statusOffsetY);
  } else {
    ctx.save();
    ctx.globalAlpha = 0.32;
    drawToolIcon(ctx, rack.toolType, iconCx, iconCy, dense ? 0.7 : compact ? 0.78 : 0.88, rack);
    ctx.restore();

    ctx.fillStyle = '#6E5640';
    ctx.font = `700 ${dense ? '9.5px' : compact ? '9.5px' : '10.5px'} ${PX_FONT_BODY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(rack.shortName, rx + 8, ry - titleOffsetY);

    ctx.fillStyle = '#9E3B2E';
    ctx.font = `700 ${dense ? '9px' : '9.5px'} ${PX_FONT_BODY}`;
    const owner = (rack.occupiedByName ?? '').slice(0, 9);
    ctx.fillText(`Dipakai ${owner}`, rx + 8, ry + statusOffsetY);
  }

  ctx.restore();
}

export function drawToolIcon(
  ctx: CanvasRenderingContext2D,
  tool: ToolType,
  x: number,
  y: number,
  scale = 1,
  rack?: ToolRackState
): void {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  if (tool === 'wailmer_pail') {
    // Pixel Wailmer Watering Can
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-10, -14, 16, 4); // handle outline
    ctx.fillRect(8, -11, 10, 6); // spout outline
    ctx.fillRect(-14, -7, 26, 18); // body outline

    ctx.fillStyle = '#6FB4FA';
    ctx.fillRect(-8, -13, 12, 2);
    ctx.fillStyle = '#3E87DE';
    ctx.fillRect(10, -9, 6, 3);
    ctx.fillRect(-12, -5, 22, 10);
    ctx.fillStyle = '#7AC0FF';
    ctx.fillRect(-10, -5, 10, 3);
    // Cream belly
    ctx.fillStyle = '#FFF2CE';
    ctx.fillRect(-12, 5, 22, 4);
    ctx.fillStyle = '#C49A52';
    ctx.fillRect(-7, 5, 2, 4);
    ctx.fillRect(-1, 5, 2, 4);
    ctx.fillRect(5, 5, 2, 4);
    // Eyes
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-7, -1, 2, 3);
    ctx.fillRect(3, -1, 2, 3);
  } else if (tool === 'harvest_basket') {
    // Pixel Harvest Basket
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-9, -14, 18, 4);
    ctx.fillRect(-11, -10, 3, 6);
    ctx.fillRect(8, -10, 3, 6);
    ctx.fillRect(-14, -6, 28, 7);
    ctx.fillRect(-12, 1, 24, 11);

    ctx.fillStyle = '#B57439';
    ctx.fillRect(-7, -12, 14, 2);
    ctx.fillStyle = '#F6C885';
    ctx.fillRect(-12, -4, 24, 3);
    ctx.fillStyle = '#C4813F';
    ctx.fillRect(-10, 1, 20, 9);
    ctx.fillStyle = '#E9AE68';
    ctx.fillRect(-8, 3, 4, 2);
    ctx.fillRect(0, 3, 4, 2);
    ctx.fillRect(6, 3, 2, 2);
    ctx.fillRect(-4, 6, 4, 2);
    ctx.fillRect(4, 6, 4, 2);

    if (rack && rack.basketBerries.length > 0) {
      rack.basketBerries.forEach((b, idx) => {
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(-8 + idx * 6, -9, 6, 6);
        ctx.fillStyle = BERRY_META[b].color;
        ctx.fillRect(-7 + idx * 6, -8, 4, 4);
      });
    }
  } else if (tool === 'garden_rake') {
    // Stepped pixel diagonal rake
    ctx.fillStyle = OUTLINE;
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(-10 + i * 3, 8 - i * 3, 5, 5);
    }
    ctx.fillStyle = '#B87B42';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(-9 + i * 3, 9 - i * 3, 3, 3);
    }
    // Green rake head
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(0, -12, 12, 12);
    ctx.fillStyle = '#4CA86B';
    ctx.fillRect(2, -10, 8, 8);
    ctx.fillStyle = '#82E398';
    ctx.fillRect(3, -9, 4, 4);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(4, -14, 2, 4);
    ctx.fillRect(8, -12, 2, 4);
    ctx.fillRect(10, -8, 4, 2);
  } else if (tool === 'defender_whistle') {
    // Pixel Brass/Coral Whistle
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-12, -5, 16, 16);
    ctx.fillRect(2, -9, 12, 10);
    ctx.fillStyle = '#E8734A';
    ctx.fillRect(-10, -3, 12, 12);
    ctx.fillStyle = '#F7AE52';
    ctx.fillRect(2, -7, 10, 6);
    ctx.fillStyle = '#FFF3B0';
    ctx.fillRect(-7, 0, 5, 5);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-5, 1, 2, 2);
  }

  ctx.restore();
}

function drawWaterWell(
  ctx: CanvasRenderingContext2D,
  view: ClientWorldView,
  t: number
): void {
  const { x, y, radius } = WATER_WELL_POS;
  const wellWater = view.snapshot.wellWater;
  const maxWell = Math.max(1, view.snapshot.maxWellWater);
  const ratio = Math.max(0, Math.min(1, wellWater / maxWell));
  const isLow = wellWater <= 3;

  ctx.save();
  // Pixel Stone Rim
  drawPixelBox(ctx, x - radius, y - 34, radius * 2, 68, '#B8B5AD', OUTLINE, '#DFDCD4', true);
  drawPixelBox(ctx, x - radius + 8, y - 26, (radius - 8) * 2, 52, '#7E7A72', OUTLINE, undefined, false);

  // Dynamic pixel water surface
  if (ratio > 0) {
    const waterScale = 0.48 + ratio * 0.52;
    const ww = Math.round((radius - 10) * 2 * waterScale);
    const wh = Math.round(48 * waterScale);
    ctx.fillStyle = '#489DE8';
    ctx.fillRect(Math.round(x - ww / 2), Math.round(y - wh / 2), ww, wh);
    ctx.fillStyle = '#8AD2FF';
    ctx.fillRect(Math.round(x - ww / 2 + 4), Math.round(y - wh / 2 + 4), Math.max(6, ww - 16), 4);

    if (ratio >= 0.3) {
      ctx.fillStyle = '#5BB86B';
      ctx.fillRect(Math.round(x + 6), Math.round(y + 4), 10, 8);
      ctx.fillStyle = '#FFACC4';
      ctx.fillRect(Math.round(x + 9), Math.round(y + 5), 4, 4);
    }

    const rPulse = Math.floor((t * 3) % 3);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(x - 10 - rPulse * 3, y - 4, 14 + rPulse * 6, 2);
  }

  if (view.wellRippleTimer > 0) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 20, y - 14, 40, 28);
  }

  // Timber Posts & Stepped Blue Pixel Roof
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(x - 36, y - 44, 10, 44);
  ctx.fillRect(x + 26, y - 44, 10, 44);
  ctx.fillStyle = '#8A5734';
  ctx.fillRect(x - 34, y - 42, 6, 40);
  ctx.fillRect(x + 28, y - 42, 6, 40);

  // Stepped Pixel Shingled Roof
  drawPixelBox(ctx, x - 44, y - 50, 88, 16, '#4389C8', OUTLINE, '#78B9F2', false);
  drawPixelBox(ctx, x - 34, y - 60, 68, 12, '#539CE0', OUTLINE, '#8EC8FA', false);
  drawPixelBox(ctx, x - 20, y - 68, 40, 10, '#6BB0ED', OUTLINE, undefined, false);

  // Well Post Lantern
  drawPixelBox(ctx, x + 26, y - 36, 10, 12, '#FFE082', OUTLINE, undefined, false);

  // Pixel Hand Pump
  const pumpX = x + radius + 8;
  const pumpY = y - 2;
  const pumpDown = view.wellPumpTimer > 0 ? Math.round(Math.sin((view.wellPumpTimer / 0.4) * Math.PI * 2) * 5) : 0;
  drawPixelBox(ctx, pumpX - 6, pumpY - 22, 12, 26, '#5C768D', OUTLINE, '#8BA6BE', false);
  drawPixelBox(ctx, pumpX - 18, pumpY - 12, 14, 8, '#5C768D', OUTLINE, undefined, false);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(pumpX + 2, pumpY - 20 + pumpDown, 18, 6);
  ctx.fillStyle = '#8A5734';
  ctx.fillRect(pumpX + 4, pumpY - 19 + pumpDown, 12, 4);
  ctx.fillStyle = '#E07A5F';
  ctx.fillRect(pumpX + 14, pumpY - 20 + pumpDown, 6, 6);

  // Pixel Water Gauge Badge
  const cardW = 104;
  const cardH = 30;
  const cardX = x - cardW / 2;
  const cardY = y + 40;
  drawPixelBox(
    ctx,
    cardX,
    cardY,
    cardW,
    cardH,
    isLow ? '#FFF1F0' : '#FAF3DC',
    isLow ? '#991B1B' : OUTLINE,
    isLow ? undefined : '#E6C25A',
    true
  );

  // Pixel Droplet Icon
  ctx.fillStyle = isLow ? '#EF4444' : '#3B82F6';
  ctx.fillRect(cardX + 11, cardY + 6, 4, 4);
  ctx.fillRect(cardX + 9, cardY + 10, 8, 5);

  ctx.fillStyle = isLow ? '#B91C1C' : '#1E40AF';
  ctx.font = `700 10px ${PX_FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${wellWater}/${maxWell}`, cardX + 22, cardY + 11);

  ctx.fillStyle = '#5C4430';
  ctx.font = `700 9px ${PX_FONT_BODY}`;
  ctx.textAlign = 'right';
  ctx.fillText('Sumur', cardX + cardW - 7, cardY + 11);

  const barX = cardX + 22;
  const barY = cardY + 19;
  const barW = cardW - 30;
  ctx.fillStyle = '#D5DFEB';
  ctx.fillRect(barX, barY, barW, 6);
  if (ratio > 0) {
    ctx.fillStyle = isLow ? '#EF4444' : '#3B82F6';
    ctx.fillRect(barX, barY, Math.max(4, Math.round(barW * ratio)), 6);
  }

  ctx.restore();
}

function drawBerryMasterAndCrate(
  ctx: CanvasRenderingContext2D,
  view: ClientWorldView,
  t: number
): void {
  const mx = BERRY_MASTER_POS.x;
  const my = BERRY_MASTER_POS.y;
  const cx = DELIVERY_CRATE_POS.x;
  const cy = DELIVERY_CRATE_POS.y;

  ctx.save();
  // Pixel Farmhouse Stall Counter
  drawPixelBox(ctx, 482, 56, 294, 82, '#F7F1E3', OUTLINE, '#FFFFFF', true);

  // Coral-Red Pixel Roof Canopy
  drawPixelBox(ctx, 476, 40, 306, 28, '#DE4956', OUTLINE, undefined, false);
  for (let sx = 490; sx < 766; sx += 26) {
    ctx.fillStyle = '#F78A94';
    ctx.fillRect(sx, 43, 10, 22);
    ctx.fillStyle = '#A62B36';
    ctx.fillRect(sx + 10, 43, 4, 22);
  }
  ctx.fillStyle = '#FFF6DF';
  ctx.fillRect(480, 65, 298, 4);

  // Pixel Berry Jam Jars on Left Counter
  drawPixelBox(ctx, 495, 84, 12, 16, '#4685E8', OUTLINE, undefined, false);
  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(497, 86, 8, 3);
  drawPixelBox(ctx, 510, 86, 12, 14, '#F080A8', OUTLINE, undefined, false);
  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(512, 88, 8, 3);

  // Pixel Counter Lantern
  drawPixelBox(ctx, mx + 70, my - 30, 12, 14, '#FFE082', OUTLINE, undefined, false);

  // Pixel Berry Master NPC wearing Straw Hat
  const isCheering = view.berryMasterCheerTimer > 0;
  const bob = isCheering
    ? -Math.round(Math.abs(Math.sin(t * 11)) * 6)
    : Math.round(Math.sin(t * 2.6)) * 2;
  ctx.save();
  ctx.translate(mx, my + bob);

  // Ground shadow
  ctx.fillStyle = 'rgba(27, 20, 16, 0.2)';
  ctx.fillRect(-13, 12 - Math.round(bob * 0.4), 26, 6);

  // Green vest torso
  drawPixelBox(ctx, -12, -2, 24, 18, '#538C5E', OUTLINE, '#78B584', false);
  // Waving pixel hand
  const waveOffset = isCheering ? Math.round(Math.sin(t * 14) * 4) : Math.round(Math.sin(t * 4) * 2);
  drawPixelBox(ctx, 11, -3 + waveOffset, 8, 8, '#FFE0C4', OUTLINE, undefined, false);

  // Pixel Face
  drawPixelBox(ctx, -10, -18, 20, 16, '#FFE0C4', OUTLINE, undefined, false);
  // Eyes + Bushy White Mustache
  ctx.fillStyle = OUTLINE;
  if (isCheering) {
    ctx.fillRect(-6, -12, 4, 2);
    ctx.fillRect(2, -12, 4, 2);
  } else {
    ctx.fillRect(-5, -13, 2, 3);
    ctx.fillRect(3, -13, 2, 3);
  }
  ctx.fillStyle = '#F4978E';
  ctx.fillRect(-8, -9, 3, 2);
  ctx.fillRect(5, -9, 3, 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-6, -8, 12, 3);

  // Pixel Straw Hat with Green Ribbon
  drawPixelBox(ctx, -18, -22, 36, 7, '#F0CC73', OUTLINE, '#FFF0B0', false);
  drawPixelBox(ctx, -11, -30, 22, 10, '#F5D88A', OUTLINE, '#FFF3C4', false);
  ctx.fillStyle = '#2D6B4F';
  ctx.fillRect(-9, -23, 18, 3);
  ctx.restore();

  // Emerald-Gold Pixel Nameplate for Berry Master
  drawPixelBox(ctx, mx - 48, my + 22, 96, 20, '#FFFDF5', OUTLINE, '#E6C25A', true);
  ctx.fillStyle = '#241913';
  ctx.font = `700 9.5px ${PX_FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Berry Master', mx, my + 32);

  // Pixel Wooden Delivery Storage Chest ("Peti Setoran")
  const crateScale =
    view.crateBounceTimer > 0
      ? 1 + Math.sin((view.crateBounceTimer / 0.35) * Math.PI) * 0.14
      : 1;
  const anyBasketHasBerries = view.snapshot.racks.some(
    (r) => r.toolType === 'harvest_basket' && r.basketBerries.length > 0
  );

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(crateScale, crateScale);

  if (anyBasketHasBerries && view.snapshot.phase === 'PLAYING') {
    const pulse = Math.sin(t * 6) > 0;
    ctx.fillStyle = pulse ? '#F59E0B' : '#FDE047';
    ctx.fillRect(-43, -27, 86, 3);
    ctx.fillRect(-43, 24, 86, 3);
    ctx.fillRect(-43, -27, 3, 54);
    ctx.fillRect(40, -27, 3, 54);
  }

  drawPixelBox(ctx, -38, -22, 76, 44, '#C9894B', OUTLINE, '#E8AD6E', true);
  // Plank grooves
  ctx.fillStyle = '#8C5426';
  ctx.fillRect(-35, -7, 70, 2);
  ctx.fillRect(-35, 7, 70, 2);
  // Iron corner brackets
  ctx.fillStyle = '#5D6370';
  ctx.fillRect(-36, -20, 7, 7);
  ctx.fillRect(29, -20, 7, 7);
  ctx.fillRect(-36, 13, 7, 7);
  ctx.fillRect(29, 13, 7, 7);
  // Pixel berry badge on chest lid
  drawPixelBox(ctx, -11, -11, 22, 22, '#FFF8EC', OUTLINE, undefined, false);
  ctx.fillStyle = '#E85D5A';
  ctx.fillRect(-6, 0, 5, 5);
  ctx.fillStyle = '#4E8DF5';
  ctx.fillRect(1, 0, 5, 5);
  ctx.fillStyle = '#52B788';
  ctx.fillRect(-2, -6, 5, 5);

  ctx.restore();

  // Emerald-Gold Pixel Nameplate for Peti Setoran
  drawPixelBox(ctx, cx - 46, cy + 26, 92, 20, '#FFFDF5', OUTLINE, '#E6C25A', true);
  ctx.fillStyle = '#241913';
  ctx.font = `700 9.5px ${PX_FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Peti Setoran', cx, cy + 36);

  ctx.restore();
}

function drawPlotSoilBase(
  ctx: CanvasRenderingContext2D,
  plot: BerryPlotState,
  t: number,
  plotSize: number
): void {
  const half = PLOT_SIZE / 2;
  const scale = plotSize / PLOT_SIZE;
  const shakeX = plot.shakeTimer > 0 ? Math.round(Math.sin(t * 55) * 3) : 0;

  ctx.save();
  ctx.translate(plot.x + shakeX, plot.y);
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }

  // Pixel Wooden Log Frame
  drawPixelBox(ctx, -half, -half, PLOT_SIZE, PLOT_SIZE, '#8C5636', OUTLINE, undefined, true);

  // Pixel Highlight Wood Rails
  ctx.fillStyle = '#C48A5A';
  for (let lx = -half + 14; lx <= half - 22; lx += 18) {
    ctx.fillRect(lx, -half + 3, 12, 4);
    ctx.fillRect(lx, half - 7, 12, 4);
  }
  for (let ly = -half + 14; ly <= half - 22; ly += 18) {
    ctx.fillRect(-half + 3, ly, 4, 12);
    ctx.fillRect(half - 7, ly, 4, 12);
  }

  // Square Pixel Corner Posts
  for (const [cx, cy] of [
    [-half - 1, -half - 1],
    [half - 11, -half - 1],
    [-half - 1, half - 11],
    [half - 11, half - 11],
  ]) {
    drawPixelBox(ctx, cx, cy, 12, 12, '#A86E42', OUTLINE, '#E0AE7B', false);
  }

  // Stepped Pixel Soil Interior
  const moist = Math.max(0, Math.min(1, plot.waterLevel));
  const isEmpty = plot.stage === 'empty';
  const isDry =
    !isEmpty && plot.stage !== 'withered' && (plot.needsWater || moist < 0.3);
  const isWithered = plot.stage === 'withered';
  const soilColor = isWithered
    ? '#8D6746'
    : isEmpty
      ? '#7D4C2F'
      : isDry
        ? '#CFA672'
        : '#6E4025';

  drawPixelBox(
    ctx,
    -half + 9,
    -half + 9,
    PLOT_SIZE - 18,
    PLOT_SIZE - 18,
    soilColor,
    OUTLINE,
    undefined,
    false
  );

  // Pixel Soil Furrows or Dry Cracks
  if (isDry || isWithered) {
    ctx.fillStyle = isWithered ? '#5D3F26' : '#91683F';
    ctx.fillRect(-30, -18, 12, 2);
    ctx.fillRect(-20, -16, 2, 10);
    ctx.fillRect(14, -22, 14, 2);
    ctx.fillRect(12, 16, 14, 2);
    ctx.fillRect(24, 18, 2, 10);
    ctx.fillRect(-26, 20, 14, 2);
  } else {
    ctx.fillStyle = isEmpty ? 'rgba(38, 18, 8, 0.25)' : 'rgba(38, 18, 8, 0.36)';
    for (let fy = -24; fy <= 24; fy += 18) {
      ctx.fillRect(-32, fy, 64, 4);
    }
  }

  // Pixel Weeds creeping from corners
  if (plot.hasWeeds && !isEmpty && plot.stage !== 'withered') {
    for (const [wx, wy] of [
      [-28, 26],
      [24, 25],
      [22, -22],
      [-22, -22],
    ]) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(wx - 7, wy - 7, 14, 10);
      ctx.fillStyle = '#479443';
      ctx.fillRect(wx - 5, wy - 5, 10, 6);
      ctx.fillStyle = '#7EE068';
      ctx.fillRect(wx - 4, wy - 8, 3, 5);
      ctx.fillRect(wx + 2, wy - 9, 3, 6);
    }
  }

  // Pixel Berry Corner Emblem & 3-Harvest Square Pips
  if (plot.berryType && !isEmpty) {
    const meta = BERRY_META[plot.berryType];
    drawPixelBox(ctx, -half + 6, -half + 6, 12, 12, meta.color, OUTLINE, undefined, false);
    ctx.fillStyle = meta.highlight;
    ctx.fillRect(-half + 8, -half + 8, 3, 3);

    if (plot.stage !== 'withered') {
      for (let h = 0; h < 3; h++) {
        const px = -half + 21 + h * 9;
        const py = -half + 8;
        drawPixelBox(
          ctx,
          px,
          py,
          7,
          7,
          h < plot.harvestsRemaining ? '#FDE047' : '#574233',
          OUTLINE,
          undefined,
          false
        );
      }
    }
  }

  if (plot.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 120, 100, ${plot.hitFlash * 2})`;
    ctx.fillRect(-half, -half, PLOT_SIZE, PLOT_SIZE);
  }

  ctx.restore();
}

function drawPlotPlant(
  ctx: CanvasRenderingContext2D,
  plot: BerryPlotState,
  t: number,
  plotSize: number
): void {
  const sway = Math.round(Math.sin(t * 2.1 + plot.id) * 2);
  const pop =
    plot.popTimer > 0
      ? 1 + Math.sin((plot.popTimer / 0.35) * Math.PI) * 0.18
      : 1;
  const gridScale = plotSize < PLOT_SIZE ? 0.88 : 1;

  ctx.save();
  ctx.translate(plot.x, plot.y + 4);
  ctx.scale(pop * gridScale, pop * gridScale);

  if (plot.stage === 'empty' || !plot.berryType) {
    ctx.fillStyle = 'rgba(38, 18, 8, 0.26)';
    ctx.fillRect(-10, -4, 20, 4);
    ctx.restore();
    return;
  }

  const meta = BERRY_META[plot.berryType];

  const spriteImg = getBerryTreeSprite();

  if (plot.stage === 'withered') {
    if (spriteImg) {
      const rect = TREE_SPRITE_ATLAS[plot.berryType][2];
      const dw = Math.round(rect.sw * rect.scale * 0.9);
      const dh = Math.round(rect.sh * rect.scale * 0.78);
      const dx = Math.round(-dw / 2);
      const dy = Math.round(rect.anchorY - dh);

      const witheredFilter =
        'grayscale(0.55) sepia(0.95) hue-rotate(-14deg) saturate(1.1) brightness(0.66)';
      const cachedWithered = getFilteredTreeCanvas(
        spriteImg,
        `withered_${plot.berryType}`,
        rect.sx,
        rect.sy,
        rect.sw,
        rect.sh,
        dw,
        dh,
        witheredFilter
      );
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (cachedWithered) {
        ctx.drawImage(cachedWithered, dx, dy, dw, dh);
      } else {
        ctx.drawImage(
          spriteImg,
          rect.sx,
          rect.sy,
          rect.sw,
          rect.sh,
          dx,
          dy,
          dw,
          dh
        );
      }
      ctx.restore();
    } else {
      // Organic gnarled dry shrub stump fallback (never cross-shaped)
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(-6, -6, 12, 16);
      ctx.fillRect(-10, 4, 20, 6);
      ctx.fillRect(-14, -14, 10, 8);
      ctx.fillRect(4, -16, 10, 8);
      ctx.fillStyle = '#6E4A30';
      ctx.fillRect(-4, -4, 8, 12);
      ctx.fillRect(-8, 6, 16, 3);
      ctx.fillStyle = '#8E5F39';
      ctx.fillRect(-12, -12, 6, 4);
      ctx.fillRect(6, -14, 6, 4);
    }

    // Scattered fallen dry brown/amber leaves around the roots
    for (const [lx, ly, col] of [
      [-18, 10, '#A36634'],
      [-11, 15, '#7E4D27'],
      [13, 9, '#B87A40'],
      [18, 14, '#7E4D27'],
      [2, 16, '#965B2D'],
    ] as const) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(lx - 3, ly - 2, 6, 4);
      ctx.fillStyle = col;
      ctx.fillRect(lx - 2, ly - 1, 4, 2);
    }

    ctx.restore();
    return;
  }

  const isDry = plot.needsWater || plot.waterLevel < 0.3;

  if (spriteImg) {
    const rowIdx =
      plot.stage === 'seed'
        ? 0
        : plot.stage === 'mature'
          ? plot.growthProgress < 0.45
            ? 1
            : 2
          : plot.stage === 'flowering'
            ? 2
            : 3;

    const rect = TREE_SPRITE_ATLAS[plot.berryType][rowIdx];
    const dw = Math.round(rect.sw * rect.scale);
    const dh = Math.round(rect.sh * rect.scale);
    const swayAmt = rowIdx === 0 ? 0.2 : rowIdx === 1 ? 0.3 : 0.45;
    const dx = Math.round(-dw / 2 + sway * swayAmt);
    const dy = Math.round(rect.anchorY - dh);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const cachedDry = isDry
      ? getFilteredTreeCanvas(
          spriteImg,
          `dry_${plot.berryType}_${rowIdx}`,
          rect.sx,
          rect.sy,
          rect.sw,
          rect.sh,
          dw,
          dh,
          'sepia(0.42) saturate(0.8) brightness(0.95)'
        )
      : null;
    if (cachedDry) {
      ctx.drawImage(cachedDry, dx, dy, dw, dh);
    } else {
      ctx.drawImage(
        spriteImg,
        rect.sx,
        rect.sy,
        rect.sw,
        rect.sh,
        dx,
        dy,
        dw,
        dh
      );
    }
    ctx.restore();

    if (plot.stage === 'flowering') {
      const spriteBlossoms = [
        { bx: -15, by: -20 },
        { bx: 15, by: -19 },
        { bx: -6, by: -31 },
        { bx: 9, by: -29 },
        { bx: 0, by: -12 },
      ];
      for (const bl of spriteBlossoms) {
        const fx = Math.round(bl.bx + sway * 0.45);
        const fy = Math.round(bl.by);
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(fx - 4, fy - 4, 8, 8);
        ctx.fillStyle = plot.berryType === 'sitrus' ? '#FFFBEB' : '#FFFDF5';
        ctx.fillRect(fx - 3, fy - 3, 6, 6);
        ctx.fillStyle = plot.berryType === 'sitrus' ? '#F59E0B' : meta.color;
        ctx.fillRect(fx - 1, fy - 1, 2, 2);
      }

      if (!plot.needsWater && !plot.hasWeeds) {
        for (let m = 0; m < 4; m++) {
          const ang = t * 2.4 + plot.id + m * 1.6;
          const px = Math.round(Math.cos(ang) * (16 + m * 3));
          const py = Math.round(-18 + Math.sin(ang * 1.4) * 10);
          ctx.fillStyle = '#FFF4A3';
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
      }
    } else if (plot.stage === 'ripe') {
      if (plot.berryType === 'chesto') {
        const chestoImg = getChestoBerrySprite();
        const fruitSpots = [
          [-18, -39],
          [12, -41],
          [-24, -23],
          [0, -28],
          [20, -24],
          [-7, -15],
        ] as const;
        for (const [fx, fy] of fruitSpots) {
          const bx = Math.round(fx + sway * 0.45);
          const by = Math.round(fy);
          if (chestoImg) {
            ctx.drawImage(chestoImg, bx - 7, by - 7, 14, 14);
          } else {
            ctx.fillStyle = OUTLINE;
            ctx.fillRect(bx - 5, by - 5, 10, 10);
            ctx.fillStyle = meta.color;
            ctx.fillRect(bx - 4, by - 4, 8, 5);
            ctx.fillStyle = '#F5D6A3';
            ctx.fillRect(bx - 3, by + 1, 6, 3);
          }
        }
      }

      if (!plot.hasWeeds) {
        const twinkle = Math.sin(t * 5 + plot.id) > 0;
        ctx.fillStyle = twinkle ? '#FFF38C' : '#FDE047';
        for (const [sx, sy] of [
          [-24, -34],
          [24, -26],
        ]) {
          ctx.fillRect(sx - 1, sy - 4, 2, 8);
          ctx.fillRect(sx - 4, sy - 1, 8, 2);
        }
      }
    }

    ctx.restore();
    return;
  }

  // Fallback pixel sprout/tree while atlas finishes loading
  drawPixelBox(ctx, -12, -16, 24, 20, '#58B54A', OUTLINE, undefined, false);
  ctx.restore();
}

function drawPlotStatusOverlay(
  ctx: CanvasRenderingContext2D,
  plot: BerryPlotState,
  t: number,
  plotSize: number
): void {
  if (plot.stage === 'empty' || plot.stage === 'withered') return;

  ctx.save();
  const half = PLOT_SIZE / 2;
  const scale = plotSize / PLOT_SIZE;
  ctx.translate(plot.x, plot.y);
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }

  // Stepped Golden Pixel Rim when ripe and clean
  if (plot.stage === 'ripe' && !plot.hasWeeds) {
    const bright = Math.sin(t * 5 + plot.id) > 0;
    ctx.fillStyle = bright ? '#FFE066' : '#F59E0B';
    ctx.fillRect(-half - 3, -half - 3, PLOT_SIZE + 6, 3);
    ctx.fillRect(-half - 3, half, PLOT_SIZE + 6, 3);
    ctx.fillRect(-half - 3, -half - 3, 3, PLOT_SIZE + 6);
    ctx.fillRect(half, -half - 3, 3, PLOT_SIZE + 6);
  }

  // Pixel Water Droplet Cue when thirsty
  if (plot.needsWater) {
    const bob = Math.round(Math.sin(t * 4 + plot.id) * 2);
    const bx = half - 14;
    const by = -half + 12 + bob;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bx - 4, by - 7, 8, 13);
    ctx.fillRect(bx - 6, by - 2, 12, 7);
    ctx.fillStyle = '#2563EB';
    ctx.fillRect(bx - 2, by - 5, 4, 9);
    ctx.fillRect(bx - 4, by - 1, 8, 5);
    ctx.fillStyle = '#93C5FD';
    ctx.fillRect(bx - 2, by, 2, 3);
  }

  // Stepped Pixel Bottom Progress / Vitality Bar
  if (plot.vitality < 76) {
    const bw = 56;
    const ratio = plot.vitality / 100;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-bw / 2, 41, bw, 8);
    ctx.fillStyle = '#3B281E';
    ctx.fillRect(-bw / 2 + 2, 43, bw - 4, 4);
    ctx.fillStyle = ratio > 0.45 ? '#F59E0B' : '#EF4444';
    ctx.fillRect(-bw / 2 + 2, 43, Math.max(3, Math.round((bw - 4) * ratio)), 4);
  } else if (plot.stage !== 'ripe') {
    const bw = 52;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-bw / 2, 41, bw, 7);
    ctx.fillStyle = '#3B281E';
    ctx.fillRect(-bw / 2 + 2, 43, bw - 4, 3);
    ctx.fillStyle = '#6FD18E';
    ctx.fillRect(
      -bw / 2 + 2,
      43,
      Math.max(3, Math.round((bw - 4) * plot.growthProgress)),
      3
    );
  }

  ctx.restore();
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  view: ClientWorldView,
  isLocal: boolean,
  t: number
): void {
  const stepBounce = Math.round(Math.abs(Math.sin(player.walkPhase)) * 3);
  const footSwing = Math.round(Math.sin(player.walkPhase) * 3);

  ctx.save();
  ctx.translate(Math.round(player.x), Math.round(player.y));

  // Local player pixel highlight frame
  if (isLocal) {
    ctx.fillStyle = '#FFF8D6';
    ctx.fillRect(-18, 12, 36, 2);
    ctx.fillRect(-18, 18, 36, 2);
    ctx.fillRect(-20, 14, 2, 4);
    ctx.fillRect(18, 14, 2, 4);
  }

  if (player.whistleAnimTimer > 0) {
    const r = Math.round(24 + (0.35 - player.whistleAnimTimer) * 40);
    ctx.strokeStyle = '#E76F51';
    ctx.lineWidth = 3;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
  }

  // Ground Shadow
  ctx.fillStyle = 'rgba(27, 20, 16, 0.25)';
  ctx.fillRect(-14, 12, 28, 6);

  ctx.translate(0, -stepBounce);

  // Pixel Backpack
  drawPixelBox(ctx, -12, -4, 24, 12, '#8C5E3C', OUTLINE, undefined, false);

  // Pixel Boots
  drawPixelBox(ctx, -11, 8 + Math.round(footSwing * 0.4), 9, 6, '#5C3C2A', OUTLINE, undefined, false);
  drawPixelBox(ctx, 2, 8 - Math.round(footSwing * 0.4), 9, 6, '#5C3C2A', OUTLINE, undefined, false);

  // Pixel Overalls
  drawPixelBox(ctx, -11, -3, 22, 13, '#F2D69E', OUTLINE, undefined, false);
  ctx.fillStyle = '#E9A825';
  ctx.fillRect(-5, 2, 3, 3);
  ctx.fillRect(2, 2, 3, 3);

  // Trainer Scarf
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(-11, -5, 22, 5);
  ctx.fillStyle = player.scarfColor;
  ctx.fillRect(-9, -4, 18, 3);

  // Pixel Head
  drawPixelBox(ctx, -12, -23, 24, 19, '#FFE2C8', OUTLINE, undefined, false);

  // Cheeks + Blinking Pixel Eyes
  const ex = Math.round(player.facingX * 2);
  const ey = Math.round(player.facingY * 1.5);
  ctx.fillStyle = '#F4978E';
  ctx.fillRect(-8 + ex, -9 + ey, 3, 2);
  ctx.fillRect(5 + ex, -9 + ey, 3, 2);

  const blinking = (t + player.slotIndex * 1.7) % 4.5 > 4.34;
  ctx.fillStyle = OUTLINE;
  if (blinking) {
    ctx.fillRect(-6 + ex, -12 + ey, 4, 2);
    ctx.fillRect(2 + ex, -12 + ey, 4, 2);
  } else {
    ctx.fillRect(-5 + ex, -14 + ey, 3, 4);
    ctx.fillRect(2 + ex, -14 + ey, 3, 4);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-5 + ex, -14 + ey, 1, 1);
    ctx.fillRect(2 + ex, -14 + ey, 1, 1);
  }

  // GBA Trainer Cap
  drawPixelBox(ctx, -13, -27, 26, 12, player.capColor, OUTLINE, undefined, false);
  // Cap Visor
  drawPixelBox(
    ctx,
    -11 + Math.round(ex * 1.1),
    -17 + Math.round(ey * 0.5),
    22,
    5,
    player.capColor,
    OUTLINE,
    undefined,
    false
  );
  // White Poké emblem
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(-3, -24, 6, 4);

  const heldRack = player.heldRackId
    ? view.snapshot.racks.find((r) => r.rackId === player.heldRackId)
    : undefined;

  if (player.heldTool) {
    const sideX = player.facingX >= 0 ? 18 : -18;
    drawToolIcon(ctx, player.heldTool, sideX, 2, 0.85, heldRack);

    if (
      heldRack &&
      (player.heldTool === 'wailmer_pail' || player.heldTool === 'harvest_basket')
    ) {
      const badgeY = Math.round(-44 + Math.sin(t * 3 + player.slotIndex));
      drawPixelBox(
        ctx,
        -24,
        badgeY - 10,
        48,
        20,
        '#FFFDF5',
        TOOL_CONFIG[player.heldTool].accentColor,
        undefined,
        false
      );

      drawToolIcon(ctx, player.heldTool, -10, badgeY, 0.48, heldRack);

      ctx.fillStyle =
        player.heldTool === 'wailmer_pail'
          ? heldRack.pailWater > 0
            ? '#2563EB'
            : '#DC2626'
          : '#B45309';
      ctx.font = `700 9.5px ${PX_FONT_DISPLAY}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const counterText =
        player.heldTool === 'wailmer_pail'
          ? `${heldRack.pailWater}/${heldRack.maxPailWater}`
          : `${heldRack.basketBerries.length}/${heldRack.maxBasketCapacity}`;
      ctx.fillText(counterText, -1, badgeY + 0.5);
    } else if (player.heldTool === 'garden_rake' && player.heldSeed) {
      const seedMeta = BERRY_META[player.heldSeed];
      const badgeY = Math.round(-44 + Math.sin(t * 3 + player.slotIndex));
      drawPixelBox(ctx, -28, badgeY - 10, 56, 20, '#FFFDF5', seedMeta.color, undefined, false);
      drawBerryFruit(ctx, player.heldSeed, -16, badgeY, 0.72);
      ctx.fillStyle = '#241913';
      ctx.font = `700 8.5px ${PX_FONT_DISPLAY}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(seedMeta.label.replace(' Berry', ''), -6, badgeY + 0.5);
    }
  }

  // Pixel Nameplate below boots
  const label = isLocal ? `${player.name} (Anda)` : player.name;
  ctx.font = `700 10px ${PX_FONT_BODY}`;
  const textW = ctx.measureText(label).width;
  const pillW = Math.max(54, Math.round(textW + 22));
  const pillH = 18;
  const pillY = 20;

  drawPixelBox(
    ctx,
    -pillW / 2,
    pillY,
    pillW,
    pillH,
    isLocal ? '#FFF8D6' : '#FFFDF5',
    isLocal ? OUTLINE : '#6B523E',
    undefined,
    isLocal
  );

  ctx.fillStyle = player.capColor;
  ctx.fillRect(-pillW / 2 + 6, pillY + 6, 6, 6);

  ctx.fillStyle = '#241913';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, -pillW / 2 + 15, pillY + pillH / 2 + 0.5);

  ctx.restore();
}

function drawBerryFruit(
  ctx: CanvasRenderingContext2D,
  type: BerryType,
  x: number,
  y: number,
  scale = 1
): void {
  const meta = BERRY_META[type];
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);

  const chestoImg = type === 'chesto' ? getChestoBerrySprite() : null;
  if (chestoImg) {
    ctx.drawImage(chestoImg, -8, -8, 16, 16);
  } else {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = meta.color;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.fillStyle = meta.highlight;
    ctx.fillRect(-3, -3, 3, 3);
    ctx.fillStyle = meta.leaf;
    ctx.fillRect(-3, -8, 6, 3);
  }

  ctx.restore();
}

function drawCritter(
  ctx: CanvasRenderingContext2D,
  c: WildPokemonState,
  t: number
): void {
  const meta = CRITTER_META[c.kind];
  const isFlying = meta.isFlying && c.state !== 'stunned';
  const isEvolved = (c.evolutionLevel ?? meta.evolutionLevel) > 1;
  const hop =
    c.state === 'stunned'
      ? 0
      : isFlying
        ? 8 + Math.round(Math.sin(t * 10 + c.id) * 3)
        : Math.round(Math.abs(Math.sin(c.walkPhase)) * 3);

  ctx.save();
  ctx.translate(Math.round(c.x), Math.round(c.y));

  // Ground Shadow
  ctx.fillStyle = 'rgba(27, 20, 16, 0.28)';
  ctx.fillRect(isFlying ? -12 : -16, 12, isFlying ? 24 : 32, 5);

  // Subtle Evolution Aura under evolved pests
  if (isEvolved && c.state !== 'fleeing') {
    const auraPulse = Math.sin(t * 6 + c.id) > 0;
    ctx.fillStyle = auraPulse ? meta.accentColor : '#FDE047';
    ctx.globalAlpha = 0.42;
    ctx.fillRect(-19, 10, 38, 6);
    ctx.globalAlpha = 1;
  }

  ctx.translate(0, -hop);

  const squashX = c.squash > 0 ? 1 + c.squash * 0.25 : 1;
  const squashY = c.squash > 0 ? Math.max(0.75, 1 - c.squash * 0.2) : 1;
  ctx.scale(squashX, squashY);

  const spriteSheet = getPestSprite();
  const rect = PEST_SPRITE_ATLAS[c.kind];
  const dw = Math.round(rect.sw * rect.scale);
  const dh = Math.round(rect.sh * rect.scale);

  ctx.save();
  const flipDir = c.facingX === rect.naturalFacing ? 1 : -1;
  ctx.scale(flipDir, 1);

  if (spriteSheet) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      spriteSheet,
      rect.sx,
      rect.sy,
      rect.sw,
      rect.sh,
      Math.round(-dw / 2),
      Math.round(14 - dh),
      dw,
      dh
    );
  } else {
    drawPixelBox(ctx, -14, -14, 28, 28, meta.accentColor, OUTLINE, undefined, false);
  }

  if (c.hitFlash > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillRect(Math.round(-dw / 2), Math.round(14 - dh), dw, dh);
  }
  ctx.restore();

  // Swellow visibly carrying stolen ripe Berry in its claws
  if (c.stolenBerry) {
    drawBerryFruit(ctx, c.stolenBerry, 0, 12, 0.9);
  }

  ctx.restore();

  if (c.state === 'stunned') {
    for (let s = 0; s < 3; s++) {
      const ang = t * 5 + (s * Math.PI * 2) / 3;
      const sx = Math.round(c.x + Math.cos(ang) * 16);
      const sy = Math.round(c.y - 26 + Math.sin(ang) * 4);
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }
  }

  if (c.state !== 'fleeing') {
    const startX = c.x - ((c.maxHp - 1) * 11) / 2;
    const pipY = Math.round(c.y - dh + 2);
    for (let p = 0; p < c.maxHp; p++) {
      const px = Math.round(startX + p * 11);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(px - 4, pipY - 4, 8, 8);
      ctx.fillStyle = p < c.hp ? meta.accentColor : '#78685E';
      ctx.fillRect(px - 2, pipY - 2, 4, 4);
    }

    if (isEvolved) {
      const label = meta.name.toUpperCase();
      ctx.save();
      ctx.font = `700 8.5px ${PX_FONT_DISPLAY}`;
      const lw = Math.round(ctx.measureText(label).width + 10);
      const lx = Math.round(c.x - lw / 2);
      const ly = pipY - 19;
      drawPixelBox(ctx, lx, ly, lw, 13, '#1B1410', meta.accentColor, undefined, false);
      ctx.fillStyle = '#FFE484';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, Math.round(c.x), ly + 6.5);
      ctx.restore();
    }
  }
}

function drawForestBorder(ctx: CanvasRenderingContext2D, t: number): void {
  const greens = [
    { outer: '#3D8E3B', mid: '#56AC4C', inner: '#7ED460' },
    { outer: '#337D32', mid: '#4C9E42', inner: '#72C458' },
    { outer: '#459B43', mid: '#63B855', inner: '#8BE06D' },
  ];
  const autumns = [
    { outer: '#B07032', mid: '#D49852', inner: '#F0C575' },
    { outer: '#BA7C3C', mid: '#DCAA62', inner: '#F6D48A' },
  ];

  for (const tree of FOREST_TREES) {
    const pal = tree.autumn
      ? autumns[tree.shade % autumns.length]
      : greens[tree.shade % greens.length];
    const sway = Math.round(Math.sin(t * 1.4 + tree.x * 0.01));
    const tx = Math.round(tree.x + sway);
    const ty = Math.round(tree.y);
    const r = Math.round(tree.r);

    ctx.save();
    ctx.translate(tx, ty);

    // Pixel Ground Shadow
    ctx.fillStyle = 'rgba(27, 20, 16, 0.22)';
    ctx.fillRect(-Math.round(r * 0.7), Math.round(r * 0.45), Math.round(r * 1.4), Math.round(r * 0.35));

    // Pixel Trunk
    drawPixelBox(ctx, -9, Math.round(r * 0.12), 18, Math.round(r * 0.52), '#73452A', OUTLINE, undefined, false);

    // Classic GBA Stepped Canopy Blocks with Thick Dark Outline
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-Math.round(r * 0.78), -Math.round(r * 0.38), Math.round(r * 1.56), Math.round(r * 0.72));
    ctx.fillRect(-Math.round(r * 0.56), -Math.round(r * 0.68), Math.round(r * 1.12), Math.round(r * 1.1));

    ctx.fillStyle = pal.outer;
    ctx.fillRect(-Math.round(r * 0.72), -Math.round(r * 0.32), Math.round(r * 1.44), Math.round(r * 0.6));
    ctx.fillRect(-Math.round(r * 0.5), -Math.round(r * 0.62), Math.round(r * 1.0), Math.round(r * 0.96));

    ctx.fillStyle = pal.mid;
    ctx.fillRect(-Math.round(r * 0.56), -Math.round(r * 0.52), Math.round(r * 1.08), Math.round(r * 0.64));

    ctx.fillStyle = pal.inner;
    ctx.fillRect(-Math.round(r * 0.38), -Math.round(r * 0.52), Math.round(r * 0.64), Math.round(r * 0.34));

    if (tree.fruits) {
      for (const [fx, fy] of [
        [-Math.round(r * 0.32), 0],
        [Math.round(r * 0.22), -Math.round(r * 0.22)],
        [Math.round(r * 0.06), Math.round(r * 0.14)],
      ]) {
        ctx.fillStyle = OUTLINE;
        ctx.fillRect(fx - 4, fy - 4, 8, 8);
        ctx.fillStyle = '#F25F6E';
        ctx.fillRect(fx - 3, fy - 3, 6, 6);
        ctx.fillStyle = '#FFC2C9';
        ctx.fillRect(fx - 2, fy - 2, 2, 2);
      }
    }

    ctx.restore();
  }
}

function drawButterfly(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  phase: number,
  color: string
): void {
  const flap = Math.sin(phase * 4) > 0 ? 4 : 2;
  const rx = Math.round(x);
  const ry = Math.round(y);
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(rx - flap - 1, ry - 3, flap * 2 + 2, 6);
  ctx.fillStyle = color;
  ctx.fillRect(rx - flap, ry - 2, flap, 4);
  ctx.fillRect(rx + 1, ry - 2, flap, 4);
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.alpha);
  const px = Math.round(p.x);
  const py = Math.round(p.y);

  if (p.kind === 'ring') {
    const r = Math.round(p.radius);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = Math.max(2, Math.round(4 * p.alpha + 1));
    ctx.strokeRect(px - r, py - r, r * 2, r * 2);
  } else if (p.kind === 'float_text' && p.text) {
    ctx.font = `700 12px ${PX_FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = OUTLINE;
    ctx.strokeText(p.text, px, py);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, px, py);
  } else if (p.kind === 'note') {
    ctx.fillStyle = p.color;
    ctx.font = `700 14px ${PX_FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('♪', px, py);
  } else {
    const r = Math.max(2, Math.round(p.radius));
    ctx.fillStyle = p.color;
    ctx.fillRect(px - r, py - r, r * 2, r * 2);
  }

  ctx.restore();
}

function drawInteractionPrompt(
  ctx: CanvasRenderingContext2D,
  prompt: NonNullable<ClientWorldView['localPrompt']>
): void {
  const text = `SPACE · ${prompt.label}`;

  ctx.save();
  ctx.font = `700 10.5px ${PX_FONT_DISPLAY}`;
  const textW = ctx.measureText(text).width;
  const boxW = Math.round(textW + 22);
  const boxH = 24;
  const px = Math.round(Math.max(60, Math.min(WORLD_WIDTH - 60, prompt.x)));
  const py = Math.round(Math.max(68, prompt.y));

  drawPixelBox(
    ctx,
    px - boxW / 2,
    py - boxH / 2,
    boxW,
    boxH,
    '#FAF3DC',
    OUTLINE,
    prompt.accentColor,
    true
  );

  ctx.fillStyle = '#241913';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px, py + 0.5);
  ctx.restore();
}

function drawWeatherParticles(
  ctx: CanvasRenderingContext2D,
  view: ClientWorldView,
  t: number
): void {
  const weather = view.snapshot.weather;
  if (weather === 'sunny') return;

  ctx.save();
  if (weather === 'rainy') {
    ctx.fillStyle = 'rgba(165, 212, 255, 0.72)';
    for (const wp of view.weatherParticles) {
      ctx.globalAlpha = wp.alpha;
      const rx = Math.round(wp.x);
      const ry = Math.round(wp.y);
      ctx.fillRect(rx, ry, 2, 8);
      ctx.fillRect(rx - 2, ry + 6, 2, 6);
    }
  } else if (weather === 'heatwave') {
    for (const wp of view.weatherParticles) {
      const shimmer = 0.24 + Math.sin(t * 3 + wp.x * 0.05) * 0.14;
      ctx.globalAlpha = Math.max(0.08, shimmer);
      ctx.fillStyle = '#FDE68A';
      ctx.fillRect(Math.round(wp.x) - 2, Math.round(wp.y) - 2, 4, 4);
    }
  }
  ctx.restore();
}

function drawAtmosphereAndLanterns(
  ctx: CanvasRenderingContext2D,
  view: ClientWorldView,
  t: number
): void {
  const snap = view.snapshot;
  const dayProgress =
    snap.phase === 'LOBBY'
      ? 0.12
      : Math.max(
          0,
          Math.min(1, 1 - snap.timeRemaining / Math.max(1, snap.totalDuration))
        );

  const goldenFactor = Math.max(0, Math.min(1, (dayProgress - 0.4) / 0.35));
  const twilightFactor = Math.max(0, Math.min(1, (dayProgress - 0.72) / 0.28));

  ctx.save();

  if (goldenFactor > 0) {
    const warmAlpha = goldenFactor * 0.14 * (1 - twilightFactor * 0.45);
    ctx.fillStyle = `rgba(245, 148, 66, ${warmAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }
  if (twilightFactor > 0) {
    const duskAlpha = twilightFactor * 0.24;
    ctx.fillStyle = `rgba(48, 42, 92, ${duskAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  if (snap.weather === 'rainy') {
    ctx.fillStyle = 'rgba(72, 115, 168, 0.14)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  } else if (snap.weather === 'heatwave') {
    ctx.fillStyle = 'rgba(255, 185, 68, 0.11)';
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  const lanternPower =
    snap.weather === 'rainy'
      ? Math.max(0.45, Math.max(goldenFactor * 0.65, twilightFactor))
      : Math.max(goldenFactor * 0.65, twilightFactor);

  if (lanternPower > 0.05) {
    ctx.globalCompositeOperation = 'lighter';
    const flicker = 1 + Math.sin(t * 4.5) * 0.04;
    const lanterns = [
      { x: WAREHOUSE_BOUNDS.x + WAREHOUSE_BOUNDS.width - 14, y: WAREHOUSE_BOUNDS.y + 58, r: 120 },
      { x: WAREHOUSE_BOUNDS.x + 14, y: WAREHOUSE_BOUNDS.y + 58, r: 100 },
      { x: WATER_WELL_POS.x + 30, y: WATER_WELL_POS.y - 30, r: 100 },
      { x: BERRY_MASTER_POS.x + 75, y: BERRY_MASTER_POS.y - 24, r: 120 },
    ];
    for (const l of lanterns) {
      const rad = Math.round(l.r * (0.75 + lanternPower * 0.35) * flicker);
      ctx.fillStyle = `rgba(255, 214, 110, ${(0.22 * lanternPower).toFixed(3)})`;
      ctx.fillRect(l.x - rad, l.y - rad, rad * 2, rad * 2);
      ctx.fillStyle = `rgba(255, 232, 150, ${(0.28 * lanternPower).toFixed(3)})`;
      ctx.fillRect(l.x - Math.round(rad * 0.5), l.y - Math.round(rad * 0.5), rad, rad);
    }
  }

  ctx.restore();
}

function drawBerryMasterSpeech(
  ctx: CanvasRenderingContext2D,
  text: string,
  remainingTimer: number
): void {
  const alpha = Math.max(0, Math.min(1, remainingTimer / 0.35));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `700 11px ${PX_FONT_BODY}`;
  const paddingX = 12;
  const textW = ctx.measureText(text).width;
  const boxW = Math.round(Math.min(256, textW + paddingX * 2));
  const boxH = 28;
  const anchorX = BERRY_MASTER_POS.x - 24;
  const boxX = Math.round(anchorX - boxW);
  const boxY = Math.round(BERRY_MASTER_POS.y - 26);

  drawPixelBox(ctx, boxX, boxY, boxW, boxH, '#FAF3DC', OUTLINE, '#2D6B4F', true);

  // Pixel speech tail
  ctx.fillStyle = OUTLINE;
  ctx.fillRect(anchorX - 2, boxY + 9, 10, 10);
  ctx.fillStyle = '#FAF3DC';
  ctx.fillRect(anchorX - 4, boxY + 11, 8, 6);

  ctx.fillStyle = '#241913';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, boxX + boxW / 2, boxY + boxH / 2 + 0.5, boxW - 14);
  ctx.restore();
}
