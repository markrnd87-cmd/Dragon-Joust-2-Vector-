/**
 * Dragon Joust 2 : Vector — Post-SNES JRPG Sprite Asset Registry & Real-Time Element Shader Cache
 * Loads transparent hand-inked JRPG sprites from /sprites/jrpg/ and caches per-element
 * scale-recolored offscreen canvases + white hit-flash silhouettes for 60fps Canvas 2D rendering.
 */

import { BODY_CATALOG } from '../catalogs';
import { BodySlotId, ColorSlotId, DragonEntity, MaterialSlotId, RiderLoadout } from '../types';

const ALL_PRELOAD_PATHS: string[] = [
  '/sprites/jrpg/body-X-C01.png',
  '/sprites/jrpg/body-X-C02.png',
  '/sprites/jrpg/body-X-C03.png',
  '/sprites/jrpg/body-X-C04.png',
  '/sprites/jrpg/body-X-N01.png',
  '/sprites/jrpg/body-X-N02.png',
  '/sprites/jrpg/body-X-N03.png',
  '/sprites/jrpg/body-X-N04.png',
  '/sprites/jrpg/color-Y-C01.png',
  '/sprites/jrpg/color-Y-C02.png',
  '/sprites/jrpg/color-Y-C03.png',
  '/sprites/jrpg/color-Y-C04.png',
  '/sprites/jrpg/color-Y-R01.png',
  '/sprites/jrpg/color-Y-R02.png',
  '/sprites/jrpg/color-Y-R03.png',
  '/sprites/jrpg/color-Y-R04.png',
  '/sprites/jrpg/color-Y-M01.png',
  '/sprites/jrpg/color-Y-M02.png',
  '/sprites/jrpg/color-Y-M03.png',
  '/sprites/jrpg/color-Y-M04.png',
  '/sprites/jrpg/color-Y-P01.png',
  '/sprites/jrpg/color-Y-P02.png',
  '/sprites/jrpg/rider-weapon-WP-01.png',
  '/sprites/jrpg/rider-material-MAT-01.png',
  '/sprites/jrpg/rider-material-MAT-02.png',
  '/sprites/jrpg/rider-material-MAT-03.png',
  '/sprites/jrpg/rider-material-MAT-04.png',
];

const imageCache = new Map<string, HTMLImageElement>();
const canvasCache = new Map<string, HTMLCanvasElement>();
const hitFlashCache = new Map<string, HTMLCanvasElement>();
let preloaded = false;

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const hh = ((h % 1) + 1) % 1;
  const i = Math.floor(hh * 6);
  const f = hh * 6 - i;
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  switch (i % 6) {
    case 0:
      return [v, t, p];
    case 1:
      return [q, v, p];
    case 2:
      return [p, v, t];
    case 3:
      return [p, q, v];
    case 4:
      return [t, p, v];
    default:
      return [v, p, q];
  }
}

export function preloadJrpgSprites(): void {
  if (preloaded || typeof window === 'undefined' || typeof Image === 'undefined') return;
  preloaded = true;
  for (const src of ALL_PRELOAD_PATHS) {
    getOrLoadImage(src);
  }
}

function getOrLoadImage(src: string): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') return null;
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = src;
    imageCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export interface JrpgDragonSpriteSelection {
  src: string;
  needsElementShader: boolean;
  hasBuiltInRider: boolean;
  /** Default baked color of the source sprite so shader knows whether to skip recoloring */
  bakedColor: ColorSlotId;
}

export function selectJrpgDragonSprite(
  dragon: Pick<DragonEntity, 'body' | 'color'>,
  loadout?: Pick<RiderLoadout, 'weapon' | 'armourMaterial'> | null
): JrpgDragonSpriteSelection {
  const isNoble = BODY_CATALOG[dragon.body].isNoble;

  // Classic Dragon (X-C02) with Sky-Lance Rider uses our bespoke mounted FFT Dragon Knight sprite!
  if (dragon.body === 'X-C02' && loadout && loadout.weapon === 'WP-01') {
    const mat: MaterialSlotId = loadout.armourMaterial ?? 'MAT-02';
    return {
      src: `/sprites/jrpg/rider-material-${mat}.png`,
      needsElementShader: dragon.color !== 'Y-C01',
      hasBuiltInRider: true,
      bakedColor: 'Y-C01',
    };
  }

  // Classic Dragon (X-C02) has all 14 bespoke elemental sprites pre-baked!
  if (dragon.body === 'X-C02') {
    return {
      src: `/sprites/jrpg/color-${dragon.color}.png`,
      needsElementShader: false,
      hasBuiltInRider: false,
      bakedColor: dragon.color,
    };
  }

  // All other 7 Dragon Bodies (X-C01, X-C03, X-C04, X-N01..N04) use their bespoke JRPG species art
  // + real-time scale-preserving element shader when their element differs from their baked coat!
  const bakedColor: ColorSlotId = isNoble ? 'Y-R01' : 'Y-C01';
  return {
    src: `/sprites/jrpg/body-${dragon.body}.png`,
    needsElementShader: dragon.color !== bakedColor,
    hasBuiltInRider: false,
    bakedColor,
  };
}

function buildElementShadedCanvas(
  img: HTMLImageElement,
  color: ColorSlotId,
  hasBuiltInRider: boolean
): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(img, 0, 0);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 10) continue;

    const r = d[i] / 255;
    const g = d[i + 1] / 255;
    const b = d[i + 2] / 255;
    const [hv, sv, vv] = rgbToHsv(r, g, b);

    // Keep dark hand-inked sepia outlines sharp
    if (vv < 0.22) {
      if (color === 'Y-M02') {
        d[i] = 20;
        d[i + 1] = 16;
        d[i + 2] = 46;
      } else if (color === 'Y-P01') {
        d[i] = 72;
        d[i + 1] = 54;
        d[i + 2] = 24;
      }
      continue;
    }

    // Preserve desaturated metallic rider armor when recoloring the mounted knight sprite
    if (hasBuiltInRider && sv < 0.24) {
      continue;
    }

    const isBelly = hv >= 0.08 && hv <= 0.17 && sv < 0.46 && vv > 0.52;
    let nr = r;
    let ng = g;
    let nb = b;
    let na = a;

    switch (color) {
      case 'Y-C01': {
        // Shift golden Noble bodies to Crimson Fire cleanly
        if (!isBelly) {
          [nr, ng, nb] = hsvToRgb(0.025 + (hv - 0.1) * 0.25, Math.min(1, sv * 1.12), vv * 0.9);
        }
        break;
      }
      case 'Y-C02': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.54, sv * 0.42, Math.min(1, vv * 1.08));
        else [nr, ng, nb] = hsvToRgb(0.55 + (hv - 0.05) * 0.2, Math.min(1, sv * 0.95), Math.min(1, vv * 1.05));
        break;
      }
      case 'Y-C03': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.14, 0.55, Math.min(1, vv * 1.08));
        else if (vv > 0.76 && sv > 0.4) [nr, ng, nb] = hsvToRgb(0.14, 0.92, Math.min(1, vv * 1.12));
        else [nr, ng, nb] = hsvToRgb(0.61, Math.min(1, sv * 0.65), vv * 0.68);
        break;
      }
      case 'Y-C04': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.24, sv * 0.75, Math.min(1, vv * 1.05));
        else [nr, ng, nb] = hsvToRgb(0.32 - vv * 0.06, Math.min(1, sv * 1.06), vv * 0.94);
        break;
      }
      case 'Y-R01': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.13, sv * 0.4, Math.min(1, vv * 1.12));
        else [nr, ng, nb] = hsvToRgb(0.115, Math.min(1, sv * 0.96), Math.min(1, vv * 1.08));
        break;
      }
      case 'Y-R02': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.77, 0.42, vv * 0.78);
        else [nr, ng, nb] = hsvToRgb(0.76 + hv * 0.12, Math.min(1, sv * 0.85), Math.min(1, vv * 0.62 + (vv > 0.72 ? 0.18 : 0)));
        break;
      }
      case 'Y-R03': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.49, 0.48, Math.min(1, vv * 1.06));
        else [nr, ng, nb] = hsvToRgb(0.82 - hv * 0.18, Math.min(1, sv * 1.05), Math.min(1, vv * 1.02));
        break;
      }
      case 'Y-R04': {
        [nr, ng, nb] = hsvToRgb(0.47, sv * 0.62, Math.min(1, vv * 1.12));
        na = Math.round(a * 0.86);
        break;
      }
      case 'Y-M01': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.48, 0.65, Math.min(1, vv * 1.02));
        else [nr, ng, nb] = hsvToRgb(0.11, sv * 0.18, Math.min(1, vv * 1.08));
        break;
      }
      case 'Y-M02': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.67, 0.55, vv * 0.85);
        else [nr, ng, nb] = hsvToRgb(0.68, Math.min(1, sv * 0.9), Math.min(1, vv * 0.45 + (vv > 0.74 ? 0.24 : 0)));
        break;
      }
      case 'Y-M03': {
        [nr, ng, nb] = hsvToRgb(0.59, sv * 0.18, Math.min(1, vv * 1.06));
        break;
      }
      case 'Y-M04': {
        const pxIdx = i >> 2;
        const x = pxIdx % w;
        const y = (pxIdx / w) | 0;
        const stripe = Math.floor((x * 2 + y) / 16) % 2 === 1;
        if (stripe && !isBelly) {
          [nr, ng, nb] = hsvToRgb(0.13, Math.min(1, sv * 1.08), Math.min(1, vv * 1.15));
        }
        break;
      }
      case 'Y-P01': {
        if (isBelly) [nr, ng, nb] = hsvToRgb(0.13, 0.65, Math.min(1, vv * 1.12));
        else [nr, ng, nb] = hsvToRgb(0.11, sv * 0.12, Math.min(1, 0.38 + vv * 0.68));
        break;
      }
      case 'Y-P02': {
        if (vv > 0.89 && sv > 0.45) {
          [nr, ng, nb] = hsvToRgb(0.04, 0.96, Math.min(1, vv * 1.05));
        } else if (isBelly) {
          [nr, ng, nb] = hsvToRgb(0.055, 0.92, Math.min(1, vv * 0.96));
        } else {
          [nr, ng, nb] = hsvToRgb(0.95, sv * 0.38, vv * 0.29);
        }
        break;
      }
    }

    d[i] = Math.round(Math.min(1, nr) * 255);
    d[i + 1] = Math.round(Math.min(1, ng) * 255);
    d[i + 2] = Math.round(Math.min(1, nb) * 255);
    d[i + 3] = na;
  }

  ctx.putImageData(imgData, 0, 0);

  // Add subtle golden halo on Angel dragons and twinkling stars on Star Void
  if (color === 'Y-P01') {
    ctx.save();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(w * 0.74, h * 0.24, w * 0.085, h * 0.028, -0.08, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  return canvas;
}

function buildHitFlashCanvas(source: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  return c;
}

export interface ResolvedJrpgDragonDrawable {
  drawable: HTMLImageElement | HTMLCanvasElement;
  hasBuiltInRider: boolean;
}

/**
 * Returns a cached, ready-to-draw JRPG dragon sprite (HTMLImageElement or element-shaded Canvas)
 * for 60fps Canvas 2D Arena & World Map rendering. Returns null only during initial ms preload.
 */
export function getJrpgDragonDrawable(
  dragon: Pick<DragonEntity, 'body' | 'color'>,
  loadout: Pick<RiderLoadout, 'weapon' | 'armourMaterial'> | null,
  hitFlash: boolean
): ResolvedJrpgDragonDrawable | null {
  preloadJrpgSprites();
  const sel = selectJrpgDragonSprite(dragon, loadout);
  const baseImg = getOrLoadImage(sel.src);
  if (!baseImg) return null;

  if (hitFlash) {
    let flashCanvas = hitFlashCache.get(sel.src);
    if (!flashCanvas) {
      flashCanvas = buildHitFlashCanvas(baseImg);
      hitFlashCache.set(sel.src, flashCanvas);
    }
    return { drawable: flashCanvas, hasBuiltInRider: sel.hasBuiltInRider };
  }

  if (!sel.needsElementShader) {
    return { drawable: baseImg, hasBuiltInRider: sel.hasBuiltInRider };
  }

  const cacheKey = `${sel.src}|${dragon.color}`;
  let shaded = canvasCache.get(cacheKey);
  if (!shaded) {
    shaded = buildElementShadedCanvas(baseImg, dragon.color, sel.hasBuiltInRider);
    canvasCache.set(cacheKey, shaded);
  }
  return { drawable: shaded, hasBuiltInRider: sel.hasBuiltInRider };
}

/**
 * CSS filter approximation for non-X-C02 React UI <img> cards so every body×element
 * combination immediately reflects its element palette even outside Canvas 2D.
 */
export function getJrpgElementCssFilter(
  body: BodySlotId,
  color: ColorSlotId
): string | undefined {
  if (body === 'X-C02') return undefined; // All 14 X-C02 elements are pre-baked!
  const isNoble = BODY_CATALOG[body].isNoble;
  if (isNoble && color === 'Y-R01') return undefined;
  if (!isNoble && color === 'Y-C01') return undefined;

  // Noble base is Sun-Gold (hue ~42deg); Common base is Crimson-Fire (hue ~10deg)
  const shift = isNoble ? -32 : 0;
  switch (color) {
    case 'Y-C01':
      return `hue-rotate(${shift - 8}deg) saturate(1.25) brightness(0.92)`;
    case 'Y-C02':
      return `hue-rotate(${185 + shift}deg) saturate(1.1) brightness(1.06)`;
    case 'Y-C03':
      return `hue-rotate(${205 + shift}deg) saturate(0.85) brightness(0.86) contrast(1.12)`;
    case 'Y-C04':
      return `hue-rotate(${95 + shift}deg) saturate(1.25) brightness(0.96)`;
    case 'Y-R01':
      return `hue-rotate(${32 + shift}deg) saturate(1.15) brightness(1.08)`;
    case 'Y-R02':
      return `hue-rotate(${265 + shift}deg) saturate(1.05) brightness(0.72) contrast(1.18)`;
    case 'Y-R03':
      return `hue-rotate(${285 + shift}deg) saturate(1.3) brightness(1.02)`;
    case 'Y-R04':
      return `hue-rotate(${155 + shift}deg) saturate(0.75) brightness(1.12) opacity(0.86)`;
    case 'Y-M01':
      return `saturate(0.18) brightness(1.12) contrast(1.08)`;
    case 'Y-M02':
      return `hue-rotate(${230 + shift}deg) saturate(1.2) brightness(0.64) contrast(1.28)`;
    case 'Y-M03':
      return `hue-rotate(${195 + shift}deg) saturate(0.22) brightness(1.06) contrast(1.12)`;
    case 'Y-M04':
      return `hue-rotate(${16 + shift}deg) saturate(1.35) contrast(1.16)`;
    case 'Y-P01':
      return `saturate(0.32) brightness(1.28) contrast(1.04)`;
    case 'Y-P02':
      return `hue-rotate(${-12 + shift}deg) saturate(1.25) brightness(0.62) contrast(1.35)`;
    default:
      return undefined;
  }
}
