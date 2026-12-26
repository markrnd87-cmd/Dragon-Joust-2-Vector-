/**
 * Dragon Joust 2 : Vector — Smooth Illustrated Vector Canvas 2D Dragon, Rider & Monster Renderer
 * Styled with bold comic ink outlines, cel-shaded gradients, specular highlights, and lively squash/stretch.
 */

import {
  BODY_CATALOG,
  COLOR_CATALOG,
  FACTION_TEMPLATES,
  GEM_CATALOG,
} from '../catalogs';
import { calculateDragonScale } from '../rules';
import {
  DragonEntity,
  GemElement,
  MaterialSlotId,
  MonsterEntity,
  RiderLoadout,
} from '../types';
import { getJrpgDragonDrawable } from './jrpgSpriteEngine';

// ============================================================================
// 1. SNAKE.IO PATH-FOLLOWING SERPENTINE KINEMATICS (PURE & UNIT-TESTABLE)
// ============================================================================

export interface SerpentineJoint {
  x: number;
  y: number;
  angle: number;
}

export interface SerpentineBreadcrumb {
  x: number;
  y: number;
}

export interface SerpentinePathHistory {
  breadcrumbs: SerpentineBreadcrumb[];
  lastX: number;
  lastY: number;
  lastAngle: number;
}

export const NOBLE_SPINE_JOINT_COUNT = 14;
export const BASE_NOBLE_SEGMENT_SPACING = 6.5;
export const DRAGON_RIG_BASE_PIXEL_SCALE = 1.85;

export function createSerpentineHistory(
  headX: number,
  headY: number,
  headAngle = 0,
  segmentSpacing = BASE_NOBLE_SEGMENT_SPACING,
  jointCount = NOBLE_SPINE_JOINT_COUNT
): SerpentinePathHistory {
  const breadcrumbs: SerpentineBreadcrumb[] = [];
  const totalArc = segmentSpacing * (jointCount + 2);
  const step = 2.0;
  const count = Math.ceil(totalArc / step);

  for (let i = 0; i <= count; i++) {
    const distBehind = i * step;
    const wave = Math.sin(i * 0.25) * 3.5 * Math.min(1, i / 6);
    const nx = -Math.sin(headAngle);
    const ny = Math.cos(headAngle);
    breadcrumbs.push({
      x: headX - Math.cos(headAngle) * distBehind + nx * wave,
      y: headY - Math.sin(headAngle) * distBehind + ny * wave,
    });
  }

  return {
    breadcrumbs,
    lastX: headX,
    lastY: headY,
    lastAngle: headAngle,
  };
}

export function shiftSerpentineHistory(
  history: SerpentinePathHistory,
  dx: number,
  dy: number
): void {
  for (let i = 0; i < history.breadcrumbs.length; i++) {
    history.breadcrumbs[i].x += dx;
    history.breadcrumbs[i].y += dy;
  }
  history.lastX += dx;
  history.lastY += dy;
}

export function advanceSerpentineHistory(
  history: SerpentinePathHistory,
  headX: number,
  headY: number,
  headAngle: number,
  maxTrailLengthPx = 280
): void {
  const dx = headX - history.lastX;
  const dy = headY - history.lastY;
  const dist = Math.hypot(dx, dy);

  if (dist > 300) {
    shiftSerpentineHistory(history, dx, dy);
    history.lastAngle = headAngle;
    return;
  }

  history.lastAngle = headAngle;

  if (dist >= 1.25) {
    const steps = Math.min(12, Math.max(1, Math.floor(dist / 2.2)));
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      history.breadcrumbs.unshift({
        x: history.lastX + dx * u,
        y: history.lastY + dy * u,
      });
    }
    history.lastX = headX;
    history.lastY = headY;
  } else if (history.breadcrumbs.length > 0) {
    history.breadcrumbs[0].x = headX;
    history.breadcrumbs[0].y = headY;
  }

  let acc = 0;
  for (let i = 0; i < history.breadcrumbs.length - 1; i++) {
    const segLen = Math.hypot(
      history.breadcrumbs[i + 1].x - history.breadcrumbs[i].x,
      history.breadcrumbs[i + 1].y - history.breadcrumbs[i].y
    );
    acc += segLen;
    if (acc > maxTrailLengthPx && i > 16) {
      history.breadcrumbs.length = i + 2;
      break;
    }
  }
}

export function sampleSerpentineSpine(
  history: SerpentinePathHistory,
  headX: number,
  headY: number,
  headAngle: number,
  segmentSpacing: number,
  jointCount = NOBLE_SPINE_JOINT_COUNT,
  animTime = 0,
  slitherAmplitude = 1.6
): SerpentineJoint[] {
  const pts = history.breadcrumbs;
  const joints: SerpentineJoint[] = [
    {
      x: headX,
      y: headY,
      angle: headAngle,
    },
  ];

  if (pts.length === 0) {
    for (let k = 1; k < jointCount; k++) {
      joints.push({
        x: headX - Math.cos(headAngle) * segmentSpacing * k,
        y: headY - Math.sin(headAngle) * segmentSpacing * k,
        angle: headAngle,
      });
    }
    return joints;
  }

  let ptIdx = 0;
  let accumDist = 0;

  for (let k = 1; k < jointCount; k++) {
    const targetDist = k * segmentSpacing;
    while (ptIdx < pts.length - 1) {
      const segDx = pts[ptIdx + 1].x - pts[ptIdx].x;
      const segDy = pts[ptIdx + 1].y - pts[ptIdx].y;
      const segLen = Math.hypot(segDx, segDy);
      if (accumDist + segLen >= targetDist || segLen < 0.0001) {
        const remain = Math.max(0, targetDist - accumDist);
        const t = segLen > 0.0001 ? Math.min(1, remain / segLen) : 0;
        const bx = pts[ptIdx].x + segDx * t;
        const by = pts[ptIdx].y + segDy * t;
        const prev = joints[k - 1];
        const ang = Math.atan2(prev.y - by, prev.x - bx);
        const taper = Math.min(1, k / 3);
        const wave = Math.sin(animTime * 6.5 - k * 0.65) * slitherAmplitude * taper;
        const nx = -Math.sin(ang);
        const ny = Math.cos(ang);
        joints.push({
          x: bx + nx * wave,
          y: by + ny * wave,
          angle: ang,
        });
        break;
      }
      accumDist += segLen;
      ptIdx++;
    }

    if (joints.length <= k) {
      const prev = joints[k - 1];
      joints.push({
        x: prev.x - Math.cos(prev.angle) * segmentSpacing,
        y: prev.y - Math.sin(prev.angle) * segmentSpacing,
        angle: prev.angle,
      });
    }
  }

  return joints;
}

// ============================================================================
// 2. MOUTH POSE, ANATOMY SPECS & SPECIAL ATTACK EVALUATORS
// ============================================================================

export interface DragonMouthPose {
  mouthX: number;
  mouthY: number;
  headDirAngle: number;
  scale: number;
  pixelScale: number;
  localMouthX: number;
  localMouthY: number;
}

export function computeDragonMouthPose(params: {
  x: number;
  y: number;
  facing: 1 | -1;
  pitchAngle: number;
  dragon: Pick<DragonEntity, 'body' | 'head' | 'level'>;
  isCrouching?: boolean;
  jawGlowProgress?: number;
  squashX?: number;
  squashY?: number;
}): DragonMouthPose {
  const {
    x,
    y,
    facing,
    pitchAngle,
    dragon,
    isCrouching = false,
    jawGlowProgress = 0.7,
    squashX = 1,
    squashY = 1,
  } = params;

  const scale = calculateDragonScale(dragon.level);
  const pixelScale = DRAGON_RIG_BASE_PIXEL_SCALE * scale;
  const bodySpec = BODY_CATALOG[dragon.body];

  let neckX = 0;
  let neckY = 0;
  let headDirAngle = pitchAngle;

  if (bodySpec.isNoble) {
    neckX = 0;
    neckY = 0;
    headDirAngle = pitchAngle;
  } else {
    const f = facing;
    const crouchY = isCrouching ? 3.5 : 0;
    const isRampant = dragon.body === 'X-C04';
    neckX = (isRampant ? 12 : 15) * f;
    neckY = (isRampant ? -12 : -7) + crouchY;
    headDirAngle = f === 1 ? 0 : Math.PI;
  }

  const ca = Math.cos(headDirAngle);
  const sa = Math.sin(headDirAngle);
  const upSign = ca >= -0.2 ? 1 : -1;
  const ux = sa * upSign;
  const uy = -ca * upSign;

  const craniumX = neckX + ca * 3.5;
  const craniumY = neckY + sa * 3.5;
  const snoutX = craniumX + ca * 6.5 + ux * 0.6;
  const snoutY = craniumY + sa * 6.5 + uy * 0.6;

  const jawOpenAngle =
    headDirAngle + (0.22 + jawGlowProgress * 0.45 + (isCrouching ? 0.35 : 0)) * upSign;
  const jawLen = dragon.head === 'Z-03' ? 7.2 : 5.8;
  const jawTipX = craniumX + Math.cos(jawOpenAngle) * jawLen;
  const jawTipY = craniumY + Math.sin(jawOpenAngle) * jawLen;

  const localMouthX = (snoutX + jawTipX) * 0.5 + ca * 1.6;
  const localMouthY = (snoutY + jawTipY) * 0.5 + sa * 1.6;

  return {
    mouthX: x + localMouthX * pixelScale * squashX,
    mouthY: y + localMouthY * pixelScale * squashY,
    headDirAngle,
    scale,
    pixelScale,
    localMouthX,
    localMouthY,
  };
}

export interface CommonDragonAnatomySpec {
  body: DragonEntity['body'];
  hindLegCount: 0 | 2;
  foreLegCount: 0 | 2;
  totalLegs: 0 | 2 | 4;
  groundedFourLegs: boolean;
  rearingUpright: boolean;
  hasFrontClawAttack: boolean;
  hasRearStingerAttack: boolean;
  tailSegmentCount: number;
  wingArchetype:
    | 'ARMORED_PINION'
    | 'ROYAL_BROAD_BAT'
    | 'SWEPT_WING_ARM'
    | 'HERALDIC_MANTLE'
    | 'WINGLESS_NOBLE';
}

export function getCommonDragonAnatomySpec(body: DragonEntity['body']): CommonDragonAnatomySpec {
  switch (body) {
    case 'X-C01':
      return {
        body,
        hindLegCount: 2,
        foreLegCount: 0,
        totalLegs: 2,
        groundedFourLegs: false,
        rearingUpright: false,
        hasFrontClawAttack: false,
        hasRearStingerAttack: false,
        tailSegmentCount: 5,
        wingArchetype: 'ARMORED_PINION',
      };
    case 'X-C02':
      return {
        body,
        hindLegCount: 2,
        foreLegCount: 2,
        totalLegs: 4,
        groundedFourLegs: true,
        rearingUpright: false,
        hasFrontClawAttack: false,
        hasRearStingerAttack: false,
        tailSegmentCount: 6,
        wingArchetype: 'ROYAL_BROAD_BAT',
      };
    case 'X-C03':
      return {
        body,
        hindLegCount: 2,
        foreLegCount: 0,
        totalLegs: 2,
        groundedFourLegs: false,
        rearingUpright: false,
        hasFrontClawAttack: false,
        hasRearStingerAttack: true,
        tailSegmentCount: 9,
        wingArchetype: 'SWEPT_WING_ARM',
      };
    case 'X-C04':
      return {
        body,
        hindLegCount: 2,
        foreLegCount: 2,
        totalLegs: 4,
        groundedFourLegs: false,
        rearingUpright: true,
        hasFrontClawAttack: true,
        hasRearStingerAttack: false,
        tailSegmentCount: 5,
        wingArchetype: 'HERALDIC_MANTLE',
      };
    default:
      return {
        body,
        hindLegCount: body === 'X-N01' ? 2 : 0,
        foreLegCount: body === 'X-N01' || body === 'X-N04' ? 2 : 0,
        totalLegs: body === 'X-N01' ? 4 : body === 'X-N04' ? 2 : 0,
        groundedFourLegs: false,
        rearingUpright: false,
        hasFrontClawAttack: false,
        hasRearStingerAttack: false,
        tailSegmentCount: NOBLE_SPINE_JOINT_COUNT,
        wingArchetype: 'WINGLESS_NOBLE',
      };
  }
}

function wrapArenaDeltaX(
  fromX: number,
  toX: number,
  arenaW: number,
  disableWrap = false
): number {
  let dx = toX - fromX;
  if (!disableWrap && arenaW > 0) {
    if (dx > arenaW * 0.5) dx -= arenaW;
    if (dx < -arenaW * 0.5) dx += arenaW;
  }
  return dx;
}

export interface RampantClawAttackEvaluation {
  canStrike: boolean;
  hit: boolean;
  clawOriginX: number;
  clawOriginY: number;
  signedForwardDx: number;
  dy: number;
  reachPx: number;
  damage: number;
  poiseDamage: number;
  knockbackVx: number;
  knockbackVy: number;
  cooldownSec: number;
}

export function evaluateRampantClawAttack(params: {
  attackerX: number;
  attackerY: number;
  attackerFacing: 1 | -1;
  attackerDragon: Pick<DragonEntity, 'body' | 'level'>;
  targetX: number;
  targetY: number;
  targetRadius?: number;
  arenaW?: number;
  disableHorizontalWrap?: boolean;
}): RampantClawAttackEvaluation {
  const {
    attackerX,
    attackerY,
    attackerFacing,
    attackerDragon,
    targetX,
    targetY,
    targetRadius = 24,
    arenaW = 1200,
    disableHorizontalWrap = false,
  } = params;

  const scale = calculateDragonScale(attackerDragon.level);
  const pixelScale = DRAGON_RIG_BASE_PIXEL_SCALE * scale;
  const clawOriginX = attackerX + attackerFacing * 17 * pixelScale;
  const clawOriginY = attackerY - 5.5 * pixelScale;
  const canStrike = attackerDragon.body === 'X-C04';

  const dx = wrapArenaDeltaX(attackerX, targetX, arenaW, disableHorizontalWrap);
  const signedForwardDx = dx * attackerFacing;
  const dy = targetY - clawOriginY;
  const reachPx = 76 * scale + targetRadius;
  const verticalSpanPx = 54 * scale + targetRadius * 0.65;

  const hit =
    canStrike &&
    signedForwardDx >= -4 * scale &&
    signedForwardDx <= reachPx &&
    Math.abs(dy) <= verticalSpanPx;

  return {
    canStrike,
    hit,
    clawOriginX,
    clawOriginY,
    signedForwardDx,
    dy,
    reachPx,
    damage: Math.round(18 + attackerDragon.level * 2.5),
    poiseDamage: 28,
    knockbackVx: attackerFacing * 245,
    knockbackVy: -115,
    cooldownSec: 0.85,
  };
}

export interface WyvernStingerAttackEvaluation {
  canStrike: boolean;
  hit: boolean;
  stingerOriginX: number;
  stingerOriginY: number;
  signedRearDx: number;
  dy: number;
  reachPx: number;
  damage: number;
  poiseDamage: number;
  status: 'CORRODE';
  knockbackVx: number;
  knockbackVy: number;
  cooldownSec: number;
}

export function evaluateWyvernStingerAttack(params: {
  attackerX: number;
  attackerY: number;
  attackerFacing: 1 | -1;
  attackerDragon: Pick<DragonEntity, 'body' | 'level'>;
  targetX: number;
  targetY: number;
  targetRadius?: number;
  arenaW?: number;
  disableHorizontalWrap?: boolean;
}): WyvernStingerAttackEvaluation {
  const {
    attackerX,
    attackerY,
    attackerFacing,
    attackerDragon,
    targetX,
    targetY,
    targetRadius = 24,
    arenaW = 1200,
    disableHorizontalWrap = false,
  } = params;

  const scale = calculateDragonScale(attackerDragon.level);
  const pixelScale = DRAGON_RIG_BASE_PIXEL_SCALE * scale;
  const stingerOriginX = attackerX - attackerFacing * 52 * pixelScale;
  const stingerOriginY = attackerY + 1.5 * pixelScale;
  const canStrike = attackerDragon.body === 'X-C03';

  const dx = wrapArenaDeltaX(attackerX, targetX, arenaW, disableHorizontalWrap);
  const signedRearDx = -dx * attackerFacing;
  const dy = targetY - attackerY;
  const reachPx = 122 * scale + targetRadius;
  const verticalSpanPx = 56 * scale + targetRadius * 0.65;

  const hit =
    canStrike &&
    signedRearDx >= 10 * scale &&
    signedRearDx <= reachPx &&
    Math.abs(dy) <= verticalSpanPx;

  return {
    canStrike,
    hit,
    stingerOriginX,
    stingerOriginY,
    signedRearDx,
    dy,
    reachPx,
    damage: Math.round(16 + attackerDragon.level * 2.2),
    poiseDamage: 24,
    status: 'CORRODE',
    knockbackVx: -attackerFacing * 235,
    knockbackVy: -95,
    cooldownSec: 0.9,
  };
}

// ============================================================================
// 3. MATERIAL & ELEMENT PALETTE HELPERS FOR MODERN ARCADE VECTOR CEL-SHADING
// ============================================================================

interface ArcadeMaterialPalette {
  base: string;
  light: string;
  dark: string;
  ink: string;
  trim: string;
}

function getMaterialColors(mat: MaterialSlotId): ArcadeMaterialPalette {
  switch (mat) {
    case 'MAT-01': // Bronze
      return {
        base: '#d97706',
        light: '#fde68a',
        dark: '#7c2d12',
        ink: '#290f05',
        trim: '#fbbf24',
      };
    case 'MAT-02': // Silver
      return {
        base: '#cbd5e1',
        light: '#ffffff',
        dark: '#475569',
        ink: '#0f172a',
        trim: '#e2e8f0',
      };
    case 'MAT-03': // Gold
      return {
        base: '#facc15',
        light: '#fef9c3',
        dark: '#92400e',
        ink: '#2e1604',
        trim: '#ffffff',
      };
    case 'MAT-04': // Dragon Bone
      return {
        base: '#f3ede0',
        light: '#ffffff',
        dark: '#8c8376',
        ink: '#1c1917',
        trim: '#fef3c7',
      };
  }
}

export function getGemElementHex(el: GemElement | string): string {
  for (const g of Object.values(GEM_CATALOG)) {
    if (g.element === el) return g.hex;
  }
  return '#38bdf8';
}

interface ArcadeDragonPalette {
  ink: string;
  mid: string;
  lit: string;
  shade: string;
  belly: string;
  accent: string;
  rim: string | null;
  eye: string;
  wingMembrane: string;
  wingMembraneDark: string;
  secondaryMid: string | null;
  secondaryLit: string | null;
  isDarkCoat: boolean;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const parse = (h: string) => {
    const clean = h.replace('#', '');
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : clean;
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r1, g1, b1] = parse(hexA);
  const [r2, g2, b2] = parse(hexB);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function resolveArcadeDragonPalette(
  dragon: DragonEntity,
  hitFlash: boolean
): ArcadeDragonPalette {
  if (hitFlash) {
    return {
      ink: '#ffffff',
      mid: '#ffffff',
      lit: '#ffffff',
      shade: '#f8fafc',
      belly: '#ffffff',
      accent: '#ffffff',
      rim: '#ffffff',
      eye: '#ffffff',
      wingMembrane: '#ffffff',
      wingMembraneDark: '#e2e8f0',
      secondaryMid: '#ffffff',
      secondaryLit: '#ffffff',
      isDarkCoat: false,
    };
  }

  const c = COLOR_CATALOG[dragon.color] ?? COLOR_CATALOG['Y-C01'];
  const sec = dragon.secondaryColor ? COLOR_CATALOG[dragon.secondaryColor] : null;
  const isDarkCoat =
    dragon.color === 'Y-R02' || dragon.color === 'Y-M02' || dragon.color === 'Y-P02';

  // Ensure crisp dark arcade ink outline while preserving iconic Star Void / Angel outlines
  const ink =
    dragon.color === 'Y-M02'
      ? '#120d26'
      : dragon.color === 'Y-P01'
      ? '#6b4f12'
      : mixHex(c.outlineHex, '#0c0816', 0.35);

  const mid = c.primaryHex;
  const lit = c.highlightHex;
  const shade = isDarkCoat
    ? mixHex(mid, '#05030a', 0.48)
    : mixHex(mid, ink, 0.36);

  // High-contrast rim light so dark coats pop unmistakably against dark arenas
  let rim: string | null = null;
  if (dragon.color === 'Y-R02') rim = '#d896ff';
  else if (dragon.color === 'Y-M02') rim = '#a5b4fc';
  else if (dragon.color === 'Y-P02') rim = '#ff6b4a';
  else if (dragon.color === 'Y-R04') rim = '#ccfbf1';
  else if (dragon.color === 'Y-P01') rim = '#fef08a';
  else if (dragon.color === 'Y-C03') rim = '#fef08a';

  const belly =
    dragon.color === 'Y-M01'
      ? '#2dd4bf'
      : dragon.color === 'Y-P02'
      ? '#fb923c'
      : dragon.color === 'Y-M02'
      ? '#818cf8'
      : dragon.color === 'Y-R02'
      ? '#a855f7'
      : c.accentHex;

  const eye =
    dragon.color === 'Y-M01'
      ? '#2dd4bf'
      : dragon.color === 'Y-P02'
      ? '#ffbe0b'
      : dragon.color === 'Y-P01'
      ? '#38bdf8'
      : dragon.color === 'Y-C02'
      ? '#fef08a'
      : dragon.color === 'Y-R02'
      ? '#f0abfc'
      : dragon.color === 'Y-M02'
      ? '#67e8f9'
      : '#fef08a';

  const wingMembrane =
    dragon.color === 'Y-P01'
      ? '#fffdf5'
      : dragon.color === 'Y-P02'
      ? '#e11d48'
      : dragon.color === 'Y-M02'
      ? '#312e81'
      : dragon.color === 'Y-R02'
      ? '#6b21a8'
      : mixHex(lit, mid, 0.42);

  const wingMembraneDark = mixHex(wingMembrane, ink, 0.42);

  return {
    ink,
    mid,
    lit,
    shade,
    belly,
    accent: c.accentHex,
    rim,
    eye,
    wingMembrane,
    wingMembraneDark,
    secondaryMid: sec ? sec.primaryHex : null,
    secondaryLit: sec ? sec.highlightHex : null,
    isDarkCoat,
  };
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

// ============================================================================
// 4. MODERN ARCADE VECTOR DRAGON HEAD & RIDER SUB-RENDERERS
// ============================================================================

function drawVectorDragonHead(
  ctx: CanvasRenderingContext2D,
  dragon: DragonEntity,
  pal: ArcadeDragonPalette,
  jawGlowProgress: number,
  isCrouching: boolean,
  hitFlash: boolean,
  animTime: number
) {
  const isHeavyMaw = dragon.head === 'Z-03';
  const isLung = dragon.body === 'X-N01';
  const jawOpen = 0.14 + jawGlowProgress * 0.44 + (isCrouching ? 0.32 : 0);
  const snoutLen = isHeavyMaw ? 22 : 19;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // --- Back Crest / Horns (Axis Z Silhouette) ---
  if (dragon.head === 'Z-01') {
    // Horned: Bold sweeping twin curved battle horns with cel facet
    ctx.fillStyle = pal.accent;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.4;

    // Upper grand horn
    ctx.beginPath();
    ctx.moveTo(-2, -8);
    ctx.quadraticCurveTo(-13, -22, -26, -18);
    ctx.quadraticCurveTo(-15, -12, -7, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hard cel highlight strip along upper horn
    if (!hitFlash) {
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -9);
      ctx.quadraticCurveTo(-14, -18, -22, -17);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Lower cheek horn
    ctx.fillStyle = pal.lit;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.quadraticCurveTo(-17, -9, -24, -4);
    ctx.quadraticCurveTo(-14, 0, -7, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (dragon.head === 'Z-02') {
    // Frilled: Sharp geometric cobra-crest fan with glowing radial spines
    ctx.fillStyle = pal.wingMembrane;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-2, -7);
    ctx.lineTo(-17, -22);
    ctx.lineTo(-22, -12);
    ctx.lineTo(-27, -6);
    ctx.lineTo(-21, 0);
    ctx.lineTo(-24, 7);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright frill band
    if (!hitFlash) {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2.0;
      for (const [tx, ty] of [
        [-16, -18],
        [-23, -6],
        [-20, 4],
      ]) {
        ctx.beginPath();
        ctx.moveTo(-5, -2);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }
  } else if (dragon.head === 'Z-04') {
    // Armored Crest: Swept angular knight-helm crest fin with glowing vent slits
    ctx.fillStyle = pal.lit;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(6, -10);
    ctx.lineTo(-16, -19);
    ctx.lineTo(-24, -10);
    ctx.lineTo(-15, -3);
    ctx.lineTo(-6, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shadow lower facet on crest
    if (!hitFlash) {
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.moveTo(-16, -19);
      ctx.lineTo(-24, -10);
      ctx.lineTo(-15, -3);
      ctx.lineTo(-6, -7);
      ctx.closePath();
      ctx.fill();

      // Glowing elemental vent slit
      ctx.strokeStyle = pal.eye;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-5, -10);
      ctx.lineTo(-15, -13);
      ctx.stroke();
    }
  } else if (isHeavyMaw) {
    // Heavy Maw: Stubby armored back-skull horns
    ctx.fillStyle = pal.accent;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-4, -7);
    ctx.lineTo(-16, -15);
    ctx.lineTo(-13, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Planar Demon forward-hooked crown horns
  if (dragon.color === 'Y-P02' && !hitFlash) {
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1, -10);
    ctx.lineTo(-6, -22);
    ctx.lineTo(5, -16);
    ctx.lineTo(3, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // --- Articulated Lower Jaw ---
  ctx.save();
  ctx.translate(1, 2.5);
  ctx.rotate(jawOpen);

  ctx.fillStyle = pal.shade;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-5, -1);
  ctx.lineTo(isHeavyMaw ? 19 : 15, 0);
  ctx.lineTo(isHeavyMaw ? 16 : 12, isHeavyMaw ? 7.5 : 5.5);
  ctx.lineTo(-2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jaw chin armor highlight
  if (!hitFlash) {
    ctx.fillStyle = pal.belly;
    ctx.beginPath();
    ctx.moveTo(2, 3.5);
    ctx.lineTo(isHeavyMaw ? 15 : 11, 2.5);
    ctx.lineTo(isHeavyMaw ? 14 : 10, isHeavyMaw ? 6 : 4.6);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Lower fang(s)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(12.2, isHeavyMaw ? -5.2 : -3.8);
  ctx.lineTo(14.2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // --- Inner Throat Elemental Charge Glow ---
  if (jawGlowProgress > 0.05) {
    const glowR = 12 * jawGlowProgress + 4;
    const glowGrad = ctx.createRadialGradient(11, 2, 1, 11, 2, glowR);
    glowGrad.addColorStop(0, '#ffffff');
    glowGrad.addColorStop(0.5, pal.lit);
    glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(11, 2, glowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Sculpted Angular Upper Cranium & Snout ---
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-10, 2);
  ctx.lineTo(-9, -8);
  ctx.lineTo(2, -12);
  ctx.lineTo(11, -9.5);
  ctx.lineTo(snoutLen, isHeavyMaw ? -6 : -4.5);
  ctx.lineTo(snoutLen + 1.5, 1.5);
  ctx.lineTo(snoutLen - 3, 3.5);
  ctx.lineTo(1, 3.2);
  ctx.closePath();

  ctx.fillStyle = pal.mid;
  ctx.fill();

  // Crisp 2-tone cel lighting clipped cleanly inside cranium
  if (!hitFlash) {
    ctx.save();
    ctx.clip();

    // Bright upper ridge plane
    ctx.fillStyle = pal.lit;
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.lineTo(2, -13);
    ctx.lineTo(snoutLen + 2, -5);
    ctx.lineTo(snoutLen, -1.5);
    ctx.lineTo(4, -5);
    ctx.closePath();
    ctx.fill();

    // Crisp lower jaw-cheek shadow plane
    ctx.fillStyle = pal.shade;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(6, 0);
    ctx.lineTo(snoutLen + 2, 2);
    ctx.lineTo(snoutLen, 6);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();

    // Tiger Stripe snout chevron for Dual-Element
    if (dragon.color === 'Y-M04' && pal.secondaryLit) {
      ctx.fillStyle = pal.secondaryLit;
      ctx.beginPath();
      ctx.moveTo(6, -11);
      ctx.lineTo(10, -10);
      ctx.lineTo(8, -2);
      ctx.lineTo(4, -2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Bold outer ink contour + dark-coat top rim
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  if (pal.rim && !hitFlash) {
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7, -8.5);
    ctx.lineTo(2, -11.5);
    ctx.lineTo(snoutLen - 1, -5.5);
    ctx.stroke();
  }
  ctx.restore();

  // Upper fangs
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(12, 2.8);
  ctx.lineTo(14, 7.2);
  ctx.lineTo(16.2, 2.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp angled nostril slit
  ctx.fillStyle = pal.ink;
  ctx.beginPath();
  ctx.moveTo(snoutLen - 5.5, -4);
  ctx.lineTo(snoutLen - 2.2, -5.2);
  ctx.lineTo(snoutLen - 3, -3.2);
  ctx.closePath();
  ctx.fill();

  // Heavy Maw oversized nose horn blade
  if (isHeavyMaw) {
    ctx.fillStyle = pal.accent;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(snoutLen - 6, -6.5);
    ctx.lineTo(snoutLen + 1, -15);
    ctx.lineTo(snoutLen - 0.5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Fierce Geometric Arcade Dragon Eye + Sharp Brow Ridge
  ctx.fillStyle = pal.eye;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0.2, -5.8);
  ctx.lineTo(8.8, -4.4);
  ctx.lineTo(6.5, -0.8);
  ctx.lineTo(1.2, -1.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Vertical predator slit pupil + crisp white specular glint
  if (!hitFlash) {
    ctx.fillStyle = '#090912';
    ctx.beginPath();
    ctx.moveTo(5.6, -5.1);
    ctx.lineTo(6.9, -3.1);
    ctx.lineTo(5.5, -1.2);
    ctx.lineTo(4.4, -3.1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3.2, -4.2, 1.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heavy angled brow ridge
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-1.5, -8.2);
  ctx.lineTo(10, -5.4);
  ctx.stroke();

  // East Asian Lung flowing imperial dragon whiskers
  if (isLung && !hitFlash) {
    const wWave = Math.sin(animTime * 8) * 2.5;
    ctx.strokeStyle = pal.accent;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(snoutLen - 4, -1.5);
    ctx.quadraticCurveTo(4, -14 + wWave, -15, -10 - wWave * 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(snoutLen - 5, 1.5);
    ctx.quadraticCurveTo(2, 12 - wWave, -14, 8 + wWave * 0.6);
    ctx.stroke();
  }

  // Angel Radiant Halo
  if (dragon.color === 'Y-P01') {
    const hy = -18 + Math.sin(animTime * 4.5) * 1.4;
    ctx.save();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(-1, hy, 10, 3, -0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(-1, hy, 10, 3, -0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawVectorRider(
  ctx: CanvasRenderingContext2D,
  loadout: RiderLoadout,
  animTime: number,
  hitFlash: boolean,
  weaponSpinAngle?: number,
  weaponThrownOutOfHand?: boolean
) {
  const armourCol = getMaterialColors(loadout.armourMaterial);
  const helmCol = getMaterialColors(loadout.helmetMaterial);
  const weapCol = getMaterialColors(loadout.weaponMaterial);
  const relicHex = getGemElementHex(loadout.leftHandElement);
  const ink = hitFlash ? '#ffffff' : '#120d1f';
  const capeWave = Math.sin(animTime * 9.5) * 4;
  const hasCrown =
    loadout.helmet === 'H-REG-02' ||
    loadout.helmet === 'H-REG-03' ||
    Boolean(loadout.equippedCrownId);

  ctx.save();
  ctx.scale(1.16, 1.16);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // --- Grounded Saddle Harness & Stirrup Seat ---
  ctx.fillStyle = hitFlash ? '#ffffff' : '#5c2d16';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-9, 1);
  ctx.lineTo(-6, -3);
  ctx.lineTo(7, -3);
  ctx.lineTo(10, 1);
  ctx.lineTo(6, 4);
  ctx.lineTo(-6, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // --- Crisp Angular Heroic Banner Cape ---
  const capeMain = hitFlash
    ? '#ffffff'
    : loadout.helmet === 'H-REG-03'
    ? '#7c3aed'
    : hasCrown
    ? '#dc2626'
    : '#e11d48';
  const capeShade = hitFlash ? '#ffffff' : mixHex(capeMain, '#120d1f', 0.38);

  ctx.fillStyle = capeMain;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-2, -14);
  ctx.lineTo(-16, -12 + capeWave * 0.7);
  ctx.lineTo(-27, -6 + capeWave * 1.25);
  ctx.lineTo(-21, -2 + capeWave * 0.9);
  ctx.lineTo(-25, 3 + capeWave * 1.1);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.fill();

  if (!hitFlash) {
    // Cape shadow fold
    ctx.fillStyle = capeShade;
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(-21, -2 + capeWave * 0.9);
    ctx.lineTo(-25, 3 + capeWave * 1.1);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();

    // Gold trim accent stripe along top edge of cape
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, -12.5);
    ctx.lineTo(-23, -6.5 + capeWave * 1.15);
    ctx.stroke();
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-2, -14);
  ctx.lineTo(-16, -12 + capeWave * 0.7);
  ctx.lineTo(-27, -6 + capeWave * 1.25);
  ctx.lineTo(-21, -2 + capeWave * 0.9);
  ctx.lineTo(-25, 3 + capeWave * 1.1);
  ctx.lineTo(-6, 0);
  ctx.closePath();
  ctx.stroke();

  // --- Rider Armored Leg / Boot locked into saddle ---
  ctx.fillStyle = hitFlash ? '#ffffff' : armourCol.dark;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-2, -3);
  ctx.lineTo(5, -2);
  ctx.lineTo(4, 4);
  ctx.lineTo(-3, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // --- Distinct Armor Cuirass (A-01 .. A-04) ---
  ctx.fillStyle = hitFlash ? '#ffffff' : armourCol.base;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (loadout.armour === 'A-01') {
    // Full Plate: Broad heroic trapezoidal chest & beveled waist
    ctx.moveTo(-7.5, -16);
    ctx.lineTo(7.5, -16);
    ctx.lineTo(6, -1);
    ctx.lineTo(-5.5, -1);
    ctx.closePath();
  } else if (loadout.armour === 'A-04') {
    // Runic Mantle: High collared arcane mantle shoulders
    ctx.moveTo(-8.5, -18.5);
    ctx.lineTo(-3, -15);
    ctx.lineTo(4, -15);
    ctx.lineTo(7.5, -17.5);
    ctx.lineTo(6.5, -1);
    ctx.lineTo(-6.5, -1);
    ctx.closePath();
  } else {
    // Scale Mail (A-02) & Flight Harness (A-03)
    ctx.moveTo(-6.5, -15.5);
    ctx.lineTo(6.5, -15.5);
    ctx.lineTo(5.5, -1);
    ctx.lineTo(-5.5, -1);
    ctx.closePath();
  }
  ctx.fill();

  if (!hitFlash) {
    // Hard-edge shadow half on back of torso
    ctx.fillStyle = armourCol.dark;
    ctx.beginPath();
    ctx.moveTo(-6.5, -15.5);
    ctx.lineTo(-1, -15.5);
    ctx.lineTo(-1.5, -1);
    ctx.lineTo(-5.5, -1);
    ctx.closePath();
    ctx.fill();

    // Armor-specific vector detail
    if (loadout.armour === 'A-01') {
      // Crisp white specular slash across plate
      ctx.fillStyle = armourCol.light;
      ctx.beginPath();
      ctx.moveTo(0.5, -14.5);
      ctx.lineTo(5.5, -14.5);
      ctx.lineTo(3.5, -4);
      ctx.lineTo(0.5, -4);
      ctx.closePath();
      ctx.fill();
    } else if (loadout.armour === 'A-02') {
      // Crisp geometric V-chevron scales
      ctx.strokeStyle = armourCol.light;
      ctx.lineWidth = 1.4;
      for (const sy of [-12, -8, -4.5]) {
        ctx.beginPath();
        ctx.moveTo(-3, sy - 1);
        ctx.lineTo(1.5, sy + 1.5);
        ctx.lineTo(5, sy - 1);
        ctx.stroke();
      }
    } else if (loadout.armour === 'A-03') {
      // Sleek Flight Harness leather cross-straps
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-5, -14);
      ctx.lineTo(5, -3);
      ctx.moveTo(5, -14);
      ctx.lineTo(-5, -3);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0.5, -8.5, 2.0, 0, Math.PI * 2);
      ctx.fill();
    } else if (loadout.armour === 'A-04') {
      // Glowing elemental rune diamond on Runic Mantle
      ctx.fillStyle = relicHex;
      ctx.beginPath();
      ctx.moveTo(1.5, -12.5);
      ctx.lineTo(4.5, -8.5);
      ctx.lineTo(1.5, -4.5);
      ctx.lineTo(-1.5, -8.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.1;
  ctx.stroke();

  // Heroic Shoulder Pauldron (A-01 & A-02)
  if (loadout.armour === 'A-01' || loadout.armour === 'A-02') {
    ctx.fillStyle = hitFlash ? '#ffffff' : armourCol.light;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-6, -15);
    ctx.lineTo(2, -16.5);
    ctx.lineTo(4, -10.5);
    ctx.lineTo(-5.5, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // --- Distinct Helmets & Sovereign Crowns (H-01..H-04, H-REG-01..03) ---
  ctx.save();
  ctx.translate(0.5, -21);

  if (loadout.helmet === 'H-01') {
    // Greathelm: Flat-topped angular crusader bucket helm
    ctx.fillStyle = hitFlash ? '#ffffff' : helmCol.base;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6.5, -6.5);
    ctx.lineTo(7, -6.5);
    ctx.lineTo(7.5, 4.5);
    ctx.lineTo(2, 6);
    ctx.lineTo(-6, 4.5);
    ctx.closePath();
    ctx.fill();
    if (!hitFlash) {
      ctx.fillStyle = helmCol.light;
      ctx.fillRect(1, -5.5, 3, 10);
      // T-visor cross
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0.5, -2.2, 6.2, 2.2);
      ctx.fillRect(3.2, -2.2, 2.0, 6.2);
    }
    ctx.stroke();
  } else if (loadout.helmet === 'H-03') {
    // Visored Hood: Swept pointed ranger cowl with glowing eyes
    ctx.fillStyle = hitFlash ? '#ffffff' : helmCol.dark;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-12, -2 + capeWave * 0.25);
    ctx.lineTo(-4, -8);
    ctx.lineTo(6.5, -6);
    ctx.lineTo(7.5, 3.5);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!hitFlash) {
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(6.8, -2.8);
      ctx.lineTo(6.2, 2.5);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      // Glowing scout visor eye
      ctx.fillStyle = relicHex;
      ctx.beginPath();
      ctx.moveTo(2.2, -1.2);
      ctx.lineTo(5.8, -1.0);
      ctx.lineTo(4.6, 0.8);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Sleek sculpted knight helm base (Sallet H-02, War-Crest H-04, Regalia H-REG)
    ctx.fillStyle = hitFlash ? '#ffffff' : helmCol.base;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7.5, 2.5);
    ctx.lineTo(-6, -5.5);
    ctx.lineTo(1, -7.5);
    ctx.lineTo(7.5, -4);
    ctx.lineTo(8.5, 1.5);
    ctx.lineTo(3, 5.5);
    ctx.lineTo(-5.5, 5);
    ctx.closePath();
    ctx.fill();
    if (!hitFlash) {
      // Crisp metallic highlight band
      ctx.fillStyle = helmCol.light;
      ctx.beginPath();
      ctx.moveTo(-2, -6.5);
      ctx.lineTo(4, -5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-2, -1);
      ctx.closePath();
      ctx.fill();

      // Aggressive angular visor slit
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.moveTo(1.5, -2.2);
      ctx.lineTo(7.8, -1.2);
      ctx.lineTo(7.2, 1.4);
      ctx.lineTo(1.5, 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.stroke();
  }

  // Helmet Toppers: Plumes, War-Crests, Tiara, Castle Crown, Planar Artifact Crown
  if (hasCrown) {
    const isPlanarCrown = loadout.helmet === 'H-REG-03';
    const crownBase = hitFlash ? '#ffffff' : isPlanarCrown ? '#38bdf8' : '#facc15';
    const crownRim = hitFlash ? '#ffffff' : isPlanarCrown ? '#e0f2fe' : '#fef08a';
    const crownFloat = isPlanarCrown ? -2.5 + Math.sin(animTime * 6) * 1.4 : 0;

    ctx.save();
    ctx.translate(0, crownFloat);
    ctx.fillStyle = crownBase;
    ctx.strokeStyle = isPlanarCrown ? '#0c4a6e' : '#422006';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-7, -5.5);
    ctx.lineTo(-7.5, -13.5);
    ctx.lineTo(-2.5, -9);
    ctx.lineTo(0.5, -16);
    ctx.lineTo(3.5, -9);
    ctx.lineTo(8, -13.5);
    ctx.lineTo(7, -5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!hitFlash) {
      // Center crown jewel + gleam
      ctx.fillStyle = isPlanarCrown ? '#ffffff' : '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0.5, -11.5);
      ctx.lineTo(2.3, -9.2);
      ctx.lineTo(0.5, -7);
      ctx.lineTo(-1.3, -9.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = crownRim;
      ctx.beginPath();
      ctx.arc(0.5, -14.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (loadout.helmet === 'H-REG-01') {
    // Jeweled Royal Tiara
    ctx.fillStyle = hitFlash ? '#ffffff' : '#facc15';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5, -5.5);
    ctx.lineTo(1, -11.5);
    ctx.lineTo(6.5, -5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!hitFlash) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(1, -8.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (loadout.helmet === 'H-02') {
    // Plumed Sallet: Bold flowing dynamic arcade plume
    ctx.fillStyle = hitFlash ? '#ffffff' : '#f97316';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1, -7.5);
    ctx.quadraticCurveTo(-11, -16 + capeWave * 0.4, -20, -8 + capeWave * 0.7);
    ctx.lineTo(-14, -6 + capeWave * 0.5);
    ctx.lineTo(-18, -3 + capeWave * 0.6);
    ctx.quadraticCurveTo(-9, -4, -2, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!hitFlash) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-3, -7);
      ctx.quadraticCurveTo(-10, -12 + capeWave * 0.35, -16, -7.5 + capeWave * 0.6);
      ctx.stroke();
    }
  } else if (loadout.helmet === 'H-04') {
    // War-Crest Helm: Dramatic swept armored battle wings/horns
    ctx.fillStyle = hitFlash ? '#ffffff' : '#facc15';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, -6.5);
    ctx.lineTo(-12, -16);
    ctx.lineTo(-6, -12);
    ctx.lineTo(-14, -10);
    ctx.lineTo(-3, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // --- Left-Hand Elemental Relic (LH-01 .. LH-04) ---
  ctx.save();
  ctx.translate(-3.5, -8.5);
  if (loadout.leftHandForm === 'LH-01') {
    // Beveled Heraldic Kite Shield with Elemental Gem Core
    ctx.fillStyle = hitFlash ? '#ffffff' : armourCol.base;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-5.5, -6.5);
    ctx.lineTo(5.5, -6.5);
    ctx.lineTo(5.5, 1);
    ctx.lineTo(0, 8);
    ctx.lineTo(-5.5, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!hitFlash) {
      ctx.fillStyle = relicHex;
      ctx.beginPath();
      ctx.moveTo(-3.4, -4.4);
      ctx.lineTo(3.4, -4.4);
      ctx.lineTo(3.4, 0.5);
      ctx.lineTo(0, 5.2);
      ctx.lineTo(-3.4, 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(-2.4, -3.4);
      ctx.lineTo(1.5, -3.4);
      ctx.lineTo(-2.4, 1);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (loadout.leftHandForm === 'LH-02') {
    // Floating Faceted Crystal Orb + Orbit Ring
    const oy = -4 + Math.sin(animTime * 6.5) * 2.2;
    if (!hitFlash) {
      ctx.strokeStyle = relicHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-5, oy, 7.5, 2.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = hitFlash ? '#ffffff' : relicHex;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-5, oy, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!hitFlash) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6.4, oy - 1.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (loadout.leftHandForm === 'LH-03') {
    // Ornate Battle Staff + Blazing Crystal Diamond
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-5, 6);
    ctx.lineTo(-8, -17);
    ctx.stroke();
    ctx.strokeStyle = hitFlash ? '#ffffff' : '#92400e';
    ctx.lineWidth = 2.3;
    ctx.stroke();

    ctx.fillStyle = hitFlash ? '#ffffff' : relicHex;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-8, -23.5);
    ctx.lineTo(-3.8, -17.5);
    ctx.lineTo(-8, -12.5);
    ctx.lineTo(-12.2, -17.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // LH-04: Poised Glowing Elemental Javelin
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(9, -9.5);
    ctx.stroke();
    ctx.strokeStyle = hitFlash ? '#ffffff' : relicHex;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7, -12);
    ctx.lineTo(15, -10.5);
    ctx.lineTo(8, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // --- Bold Punchy Right-Hand Weapon (WP-01 .. WP-04) ---
  if (!weaponThrownOutOfHand) {
    ctx.save();
    ctx.translate(5.5, -8.5);
    if (weaponSpinAngle !== undefined && loadout.weapon === 'WP-03') {
      ctx.rotate(weaponSpinAngle);
    }

    if (loadout.weapon === 'WP-01') {
      // Iconic Tournament Sky-Lance: Bold Tapered Cone + Vamplate + Snapping Pennant
      ctx.fillStyle = hitFlash ? '#ffffff' : weapCol.base;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, -2.5);
      ctx.lineTo(39, -1.0);
      ctx.lineTo(45, 0);
      ctx.lineTo(39, 1.4);
      ctx.lineTo(-10, 3.6);
      ctx.closePath();
      ctx.fill();

      if (!hitFlash) {
        // Crisp bright top bevel along lance shaft
        ctx.fillStyle = weapCol.light;
        ctx.beginPath();
        ctx.moveTo(-8, -2.2);
        ctx.lineTo(42, -0.4);
        ctx.lineTo(39, 0.2);
        ctx.lineTo(-8, 0.4);
        ctx.closePath();
        ctx.fill();

        // Bold tournament spiral stripe bands
        ctx.strokeStyle = weapCol.dark;
        ctx.lineWidth = 1.8;
        for (const lx of [10, 18, 26]) {
          ctx.beginPath();
          ctx.moveTo(lx, -1.8);
          ctx.lineTo(lx - 2.5, 2.2);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Conical Vamplate Hand-Guard
      ctx.fillStyle = hitFlash ? '#ffffff' : weapCol.light;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-1, -6.5);
      ctx.lineTo(10, 0);
      ctx.lineTo(-1, 6.5);
      ctx.lineTo(-3, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dynamic Split-Tail Tournament Pennant
      const penWave = Math.sin(animTime * 13) * 2.2;
      ctx.fillStyle = hitFlash ? '#ffffff' : '#facc15';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(27, 1.2);
      ctx.lineTo(14, 9.5 + penWave);
      ctx.lineTo(20, 6.5 + penWave * 0.6);
      ctx.lineTo(16, 12.5 + penWave * 1.1);
      ctx.lineTo(32, 1.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (loadout.weapon === 'WP-02') {
      // Sculpted Recurve Battle Warbow + Nocked Broadhead Arrow
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.moveTo(7, -14);
      ctx.quadraticCurveTo(17, -6, 15, 0);
      ctx.quadraticCurveTo(17, 6, 7, 14);
      ctx.stroke();
      ctx.strokeStyle = hitFlash ? '#ffffff' : weapCol.base;
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Taut luminous string
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(7, -13.5);
      ctx.lineTo(1, 0);
      ctx.lineTo(7, 13.5);
      ctx.stroke();

      // Nocked broadhead arrow
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(25, 0);
      ctx.stroke();
      ctx.strokeStyle = hitFlash ? '#ffffff' : weapCol.light;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = hitFlash ? '#ffffff' : '#ffffff';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(22, -3.5);
      ctx.lineTo(30, 0);
      ctx.lineTo(22, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (loadout.weapon === 'WP-03') {
      // Heavy Beveled War-Maul + Spin Motion Arc
      if (weaponSpinAngle !== undefined && !hitFlash) {
        ctx.strokeStyle = weapCol.light;
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 21, -1.6, 0.25);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(-5, 3);
      ctx.lineTo(18, -2);
      ctx.stroke();
      ctx.strokeStyle = hitFlash ? '#ffffff' : '#78350f';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Faceted Hammer Head + Back Spike
      ctx.fillStyle = hitFlash ? '#ffffff' : weapCol.base;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(13, -12.5);
      ctx.lineTo(24, -11);
      ctx.lineTo(24, 7.5);
      ctx.lineTo(13, 8.5);
      ctx.closePath();
      ctx.fill();
      if (!hitFlash) {
        ctx.fillStyle = weapCol.light;
        ctx.fillRect(14.5, -11, 4.5, 18);
      }
      ctx.stroke();
    } else {
      // WP-04: Heroic Swept Broadsword / Sabre
      ctx.fillStyle = hitFlash ? '#ffffff' : weapCol.light;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, -2.5);
      ctx.lineTo(26, -13);
      ctx.lineTo(32, -12.5);
      ctx.lineTo(27, -6.5);
      ctx.lineTo(2, 2.5);
      ctx.closePath();
      ctx.fill();
      if (!hitFlash) {
        ctx.fillStyle = weapCol.base;
        ctx.beginPath();
        ctx.moveTo(1, 0);
        ctx.lineTo(28, -10.5);
        ctx.lineTo(27, -6.5);
        ctx.lineTo(2, 2.5);
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();

      // Gilded Crossguard
      ctx.fillStyle = hitFlash ? '#ffffff' : '#facc15';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-2.5, -6.5);
      ctx.lineTo(1.5, -6.5);
      ctx.lineTo(4.5, 5.5);
      ctx.lineTo(0.5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// 5. MULTI-LAYERED MODERN ARCADE WING RENDERER (COMMON & PLANAR DRAGONS)
// ============================================================================

function drawVectorWing(
  ctx: CanvasRenderingContext2D,
  dragon: DragonEntity,
  pal: ArcadeDragonPalette,
  flapSin: number,
  isBackWing: boolean,
  hitFlash: boolean
) {
  const isAngel = dragon.propulsion === 'W-P01' || dragon.color === 'Y-P01';
  const isDemon = dragon.propulsion === 'W-P02' || dragon.color === 'Y-P02';
  const isFeather = dragon.propulsion === 'W-W02' || isAngel;
  const isBlade = dragon.propulsion === 'W-W04';
  const isSpiked = dragon.propulsion === 'W-W03' || isDemon;

  const isDrake = dragon.body === 'X-C01';
  const isWyvern = dragon.body === 'X-C03';
  const isRampant = dragon.body === 'X-C04';

  const span = isDrake ? 34 : isWyvern ? 50 : isRampant ? 43 : 44;
  const liftY = flapSin * (isDrake ? 22 : isWyvern ? 34 : 30) - (isBackWing ? 6 : 0);

  ctx.save();
  if (isBackWing) {
    ctx.translate(6, -6);
    ctx.scale(0.86, 0.86);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const memFill = hitFlash
    ? '#ffffff'
    : isBackWing
    ? pal.wingMembraneDark
    : pal.wingMembrane;
  const sparFill = hitFlash ? '#ffffff' : isBackWing ? pal.shade : pal.lit;
  const ink = pal.ink;

  // Helper for wing shoulder -> elbow -> tip joints (swept slightly back to keep rider silhouette clear!)
  const elbowX = -span * (isFeather ? 0.54 : 0.49);
  const elbowY = liftY - (isRampant ? 24 : 18);
  const tipX = -span * (isBlade ? 1.15 : 1.06);
  const tipY = liftY - (isRampant ? 12 : 6);

  if (isFeather) {
    // --- Crisp Layered Modern Arcade Feathered / Angelic Wings ---
    const primaryFeatherFill = hitFlash
      ? '#ffffff'
      : isAngel
      ? isBackWing
        ? '#e2e8f0'
        : '#ffffff'
      : isBackWing
      ? pal.shade
      : pal.lit;
    const tipTrimFill = hitFlash
      ? '#ffffff'
      : isAngel
      ? '#facc15'
      : isBackWing
      ? pal.ink
      : pal.mid;

    // 1. Primary Swept Flight Feathers (crisp pointed geometric blades)
    const feathers = [
      { tip: [tipX, tipY], inner: [tipX + span * 0.24, liftY + 8], root: [elbowX, elbowY + 5] },
      { tip: [tipX + span * 0.16, liftY + 12], inner: [tipX + span * 0.42, liftY + 14], root: [elbowX + 4, elbowY + 8] },
      { tip: [tipX + span * 0.38, liftY + 18], inner: [tipX + span * 0.62, liftY + 15], root: [elbowX + 9, elbowY + 11] },
      { tip: [tipX + span * 0.62, liftY + 18], inner: [-4, 6], root: [-2, -2] },
    ];

    ctx.fillStyle = primaryFeatherFill;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(elbowX, elbowY);
    for (const f of feathers) {
      ctx.lineTo(f.tip[0], f.tip[1]);
      ctx.lineTo(f.inner[0], f.inner[1]);
    }
    ctx.closePath();
    ctx.fill();

    // High-contrast feather tip band (ensures readability against white clouds & dark skies!)
    if (!hitFlash) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = tipTrimFill;
      ctx.beginPath();
      ctx.moveTo(tipX - 4, tipY - 4);
      ctx.lineTo(tipX + span * 0.26, liftY + 18);
      ctx.lineTo(tipX + span * 0.68, liftY + 22);
      ctx.lineTo(-4, 12);
      ctx.lineTo(-4, 24);
      ctx.lineTo(tipX - 10, liftY + 24);
      ctx.closePath();
      ctx.fill();

      // Secondary covert plumage layer (clean 2-tier arcade step)
      ctx.fillStyle = isAngel ? '#fef08a' : isBackWing ? pal.mid : pal.accent;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(tipX * 0.72, (elbowY + tipY) * 0.5 + 4);
      ctx.lineTo(elbowX + 4, liftY + 4);
      ctx.lineTo(-4, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Re-stroke clean crisp wing outline
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Crisp feather separation lines
    if (!hitFlash) {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      for (const f of feathers.slice(0, 3)) {
        ctx.beginPath();
        ctx.moveTo(f.root[0], f.root[1]);
        ctx.lineTo(f.inner[0], f.inner[1]);
        ctx.stroke();
      }
    }
  } else if (isBlade) {
    // --- Razor-Sharp Aerospace Scythe Blade Wings ---
    ctx.fillStyle = memFill;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX * 0.74, liftY + 9);
    ctx.lineTo(tipX * 0.58, liftY + 3);
    ctx.lineTo(tipX * 0.42, liftY + 12);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();

    if (!hitFlash) {
      // Hard-edge metallic bevel highlight plane
      ctx.save();
      ctx.clip();
      ctx.fillStyle = isBackWing ? pal.lit : '#ffffff';
      ctx.globalAlpha = isBackWing ? 0.45 : 0.85;
      ctx.beginPath();
      ctx.moveTo(2, -4);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(elbowX + 4, elbowY + 7);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.restore();
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Glowing razor energy rib
    if (!hitFlash) {
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(elbowX + 2, elbowY + 5);
      ctx.lineTo(tipX * 0.86, tipY + 4);
      ctx.stroke();
    }
  } else {
    // --- Classic Scalloped Dragon Bat / Spiked / Demon Wings ---
    const finger1X = -span * 0.72;
    const finger1Y = liftY + 13;
    const finger2X = -span * 0.38;
    const finger2Y = liftY + 15;

    ctx.fillStyle = memFill;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(tipX, tipY);
    ctx.quadraticCurveTo(-span * 0.86, liftY + 4, finger1X, finger1Y);
    ctx.quadraticCurveTo(-span * 0.54, liftY + 4, finger2X, finger2Y);
    ctx.quadraticCurveTo(-span * 0.18, liftY + 5, -5, 6);
    ctx.closePath();
    ctx.fill();

    // Crisp 2-tone cel lighting & special shaders inside wing membrane
    if (!hitFlash) {
      ctx.save();
      ctx.clip();

      // Darker inner shadow web near body
      ctx.fillStyle = pal.wingMembraneDark;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(finger2X, finger2Y);
      ctx.lineTo(-5, 8);
      ctx.closePath();
      ctx.fill();

      // Demon glowing magma wing veins
      if (isDemon) {
        ctx.strokeStyle = '#ff9e00';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(elbowX + 4, elbowY + 5);
        ctx.lineTo(tipX * 0.85, tipY + 6);
        ctx.moveTo(elbowX + 4, elbowY + 6);
        ctx.lineTo(finger1X + 4, finger1Y - 4);
        ctx.stroke();
      }

      // Dual-Element wing stripe
      if (dragon.color === 'Y-M04' && pal.secondaryLit) {
        ctx.fillStyle = pal.secondaryLit;
        ctx.beginPath();
        ctx.moveTo(elbowX - 2, elbowY);
        ctx.lineTo(elbowX - 10, elbowY + 4);
        ctx.lineTo(finger1X - 4, finger1Y);
        ctx.lineTo(finger1X + 6, finger1Y);
        ctx.closePath();
        ctx.fill();
      }

      // Star Void wing stars
      if (dragon.color === 'Y-M02') {
        ctx.fillStyle = '#ffffff';
        drawFourPointStar(ctx, (elbowX + finger1X) * 0.5, (elbowY + finger1Y) * 0.5, 3.6, 1.3);
        drawFourPointStar(ctx, (elbowX + finger2X) * 0.5, (elbowY + finger2Y) * 0.5 + 2, 2.6, 1.0);
      }
      ctx.restore();
    }

    // Bold membrane outline
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Structural Wing-Finger Spars
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(elbowX, elbowY + 1);
    ctx.lineTo(finger1X, finger1Y);
    ctx.moveTo(elbowX, elbowY + 1);
    ctx.lineTo(finger2X, finger2Y);
    ctx.stroke();

    // Muscular Leading-Edge Wing-Arm Spar (gives bold readable silhouette!)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.strokeStyle = sparFill;
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Dark-coat wing rim-highlight along leading edge
    if (pal.rim && !hitFlash && !isBackWing) {
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2, -5.5);
      ctx.lineTo(elbowX, elbowY - 1.5);
      ctx.lineTo(tipX * 0.94, tipY - 1);
      ctx.stroke();
    }

    // Spiked / Demon oversized wing-elbow thumb claw!
    if (isSpiked) {
      ctx.fillStyle = hitFlash ? '#ffffff' : isDemon ? '#fb923c' : pal.accent;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(elbowX - 4, elbowY + 1);
      ctx.lineTo(elbowX + 2, elbowY - 13);
      ctx.lineTo(elbowX + 6, elbowY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Secondary trailing edge spur
      ctx.beginPath();
      ctx.moveTo(finger1X - 3, finger1Y - 2);
      ctx.lineTo(finger1X - 6, finger1Y + 7);
      ctx.lineTo(finger1X + 3, finger1Y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ============================================================================
// 6. MAIN MODERN ARCADE VECTOR DRAGON & RIDER RENDERER
// ============================================================================

function drawNoblePropulsionWake(
  ctx: CanvasRenderingContext2D,
  dragon: DragonEntity,
  pal: ArcadeDragonPalette,
  spine: SerpentineJoint[],
  scale: number,
  animTime: number,
  hitFlash: boolean
) {
  if (hitFlash) return;
  const prop = dragon.propulsion;
  const isAngel = prop === 'W-P01' || dragon.color === 'Y-P01';
  const isDemon = prop === 'W-P02' || dragon.color === 'Y-P02';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isAngel) {
    // Radiant Celestial Feather-Light Arcs flanking the front coil
    for (let k = 2; k <= 8; k += 3) {
      const j = spine[k];
      if (!j) continue;
      ctx.save();
      ctx.translate(j.x, j.y);
      ctx.rotate(j.angle);
      const wingReach = (24 - k * 1.4) * scale;
      const flutter = Math.sin(animTime * 8 + k) * 4 * scale;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(2 * scale, side * 6 * scale);
        ctx.lineTo(-10 * scale, side * (wingReach + flutter));
        ctx.lineTo(-18 * scale, side * (wingReach * 0.55));
        ctx.lineTo(-8 * scale, side * 5 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (isDemon) {
    // Hellfire Jagged Flame Barbs & Ember Chains trailing the coil
    for (let k = 2; k < spine.length - 1; k += 2) {
      const j = spine[k];
      const barb = (14 - k * 0.6) * scale;
      ctx.save();
      ctx.translate(j.x, j.y);
      ctx.rotate(j.angle);
      ctx.fillStyle = k % 4 === 0 ? '#ff9e00' : '#f43f5e';
      ctx.globalAlpha = 0.72;
      const flick = Math.sin(animTime * 11 + k * 1.3) * 3 * scale;
      ctx.beginPath();
      ctx.moveTo(0, -6 * scale);
      ctx.lineTo(-barb * 1.2, -barb + flick);
      ctx.lineTo(-barb * 0.4, -3 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, 6 * scale);
      ctx.lineTo(-barb * 1.2, barb - flick);
      ctx.lineTo(-barb * 0.4, 3 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (prop === 'W-A03') {
    // Wind Plume: Razor-sharp aero slipstream ribbons & speed chevrons
    for (let k = 2; k < spine.length - 1; k += 2) {
      const j = spine[k];
      const spread = (16 - k * 0.7) * scale;
      ctx.save();
      ctx.translate(j.x, j.y);
      ctx.rotate(j.angle);
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 2.2 * scale;
      ctx.beginPath();
      ctx.moveTo(4 * scale, -spread);
      ctx.lineTo(-14 * scale, -spread * 0.65);
      ctx.moveTo(4 * scale, spread);
      ctx.lineTo(-14 * scale, spread * 0.65);
      ctx.stroke();
      ctx.restore();
    }
  } else if (prop === 'W-A02') {
    // Sea Water: Dynamic crescent foam wave-crests
    for (let k = 2; k < spine.length - 1; k += 3) {
      const j = spine[k];
      const r = (13 - k * 0.6) * scale;
      ctx.save();
      ctx.translate(j.x, j.y);
      ctx.rotate(j.angle);
      ctx.strokeStyle = '#67e8f9';
      ctx.globalAlpha = 0.68;
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.arc(-4 * scale, -r * 0.85, r * 0.6, 0.3, Math.PI * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-4 * scale, r * 0.85, r * 0.6, -Math.PI * 1.15, -0.3);
      ctx.stroke();
      ctx.restore();
    }
  } else if (prop === 'W-A04') {
    // Rime / Ash: Crystalline frost/cinder diamonds
    for (let k = 2; k < spine.length - 1; k += 2) {
      const j = spine[k];
      const d = (6.5 - k * 0.25) * scale;
      if (d <= 1.5) continue;
      const side = k % 4 === 0 ? 1 : -1;
      const ox = j.x - Math.sin(j.angle) * side * (14 * scale);
      const oy = j.y + Math.cos(j.angle) * side * (14 * scale);
      ctx.fillStyle = pal.lit;
      ctx.strokeStyle = pal.ink;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ox, oy - d);
      ctx.lineTo(ox + d * 0.7, oy);
      ctx.lineTo(ox, oy + d);
      ctx.lineTo(ox - d * 0.7, oy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // W-A01 Cloud Mist: Crisp stylized arcade cumulus curls with high-contrast rim
    for (let k = 2; k < spine.length - 1; k += 2) {
      const j = spine[k];
      const puffR = (10.5 - k * 0.48) * scale;
      if (puffR <= 2.4) continue;
      const side = k % 4 === 2 ? 1 : -1;
      const wobble = Math.sin(animTime * 5 + k) * 3.5 * scale;
      const cx = j.x - Math.sin(j.angle) * (side * 13 * scale + wobble);
      const cy = j.y + Math.cos(j.angle) * (side * 13 * scale + wobble);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = pal.ink;
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, puffR, 0, Math.PI * 2);
      ctx.arc(cx + puffR * 0.72, cy - puffR * 0.25, puffR * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawModularDragonAndRider(params: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  facing: 1 | -1;
  pitchAngle: number;
  animTime: number;
  flapPhase: number;
  dragon: DragonEntity;
  loadout: RiderLoadout | null;
  isCrouching: boolean;
  jawGlowProgress: number;
  parryShieldActive: boolean;
  hitFlash: boolean;
  squashX?: number;
  squashY?: number;
  serpentineHistory?: SerpentinePathHistory;
  weaponSpinAngle?: number;
  weaponThrownOutOfHand?: boolean;
  clawSlashPhase?: number;
  stingerStrikePhase?: number;
}) {
  const {
    ctx,
    x,
    y,
    facing,
    pitchAngle,
    animTime,
    flapPhase,
    dragon,
    loadout,
    isCrouching,
    jawGlowProgress,
    parryShieldActive,
    hitFlash,
    squashX = 1,
    squashY = 1,
    serpentineHistory,
    weaponSpinAngle,
    weaponThrownOutOfHand,
    clawSlashPhase = 0,
    stingerStrikePhase = 0,
  } = params;

  const scale = calculateDragonScale(dragon.level);
  const bodySpec = BODY_CATALOG[dragon.body];
  const pal = resolveArcadeDragonPalette(dragon, hitFlash);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (dragon.color === 'Y-R04') {
    // Spectral Ghost subtle translucency
    ctx.globalAlpha = 0.86 + Math.sin(animTime * 6) * 0.08;
  }

  const jrpgResolved = getJrpgDragonDrawable(dragon, loadout, hitFlash);
  if (jrpgResolved) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (bodySpec.isNoble) {
      // A. WINGLESS NOBLE DRAGON — POST-SNES JRPG SPRITE + ELEMENTAL PROPULSION WAKE
      const worldSpacing = BASE_NOBLE_SEGMENT_SPACING * DRAGON_RIG_BASE_PIXEL_SCALE * scale;
      const spine = serpentineHistory
        ? sampleSerpentineSpine(
            serpentineHistory,
            x,
            y,
            pitchAngle,
            worldSpacing,
            NOBLE_SPINE_JOINT_COUNT,
            animTime,
            2.2 * scale
          )
        : sampleSerpentineSpine(
            createSerpentineHistory(x, y, pitchAngle, worldSpacing, NOBLE_SPINE_JOINT_COUNT),
            x,
            y,
            pitchAngle,
            worldSpacing,
            NOBLE_SPINE_JOINT_COUNT,
            animTime,
            2.2 * scale
          );

      // Keep Axis-W elemental propulsion wake trailing behind the serpent
      drawNoblePropulsionWake(ctx, dragon, pal, spine, scale, animTime, hitFlash);

      const swimPulse = Math.sin(animTime * 6.5);
      const drawSize = 156 * scale;
      const centerAnchorX = x - Math.cos(pitchAngle) * 28 * scale;
      const centerAnchorY = y - Math.sin(pitchAngle) * 28 * scale;

      ctx.save();
      ctx.translate(centerAnchorX, centerAnchorY);
      ctx.rotate(pitchAngle);
      if (Math.cos(pitchAngle) < -0.15) {
        ctx.scale(1, -1);
      }
      ctx.scale(
        squashX * (1 + swimPulse * 0.032),
        squashY * (1 - swimPulse * 0.032)
      );
      ctx.drawImage(
        jrpgResolved.drawable,
        -drawSize * 0.5,
        -drawSize * 0.5,
        drawSize,
        drawSize
      );

      // Breath charge glow right at Noble dragon's open jaws
      if (jawGlowProgress > 0.05 && !hitFlash) {
        const glowR = (8 + jawGlowProgress * 12) * scale;
        const gx = drawSize * 0.34;
        const gy = -drawSize * 0.06;
        const gGrad = ctx.createRadialGradient(gx, gy, 1, gx, gy, glowR);
        gGrad.addColorStop(0, '#ffffff');
        gGrad.addColorStop(0.5, pal.lit);
        gGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
      // Mounted Rider nestled cleanly inside Noble serpent's local transform so dives stay locked
      if (loadout) {
        ctx.save();
        ctx.translate(14 * scale, -18 * scale);
        ctx.scale(scale * 0.62, scale * 0.62);
        drawVectorRider(
          ctx,
          loadout,
          animTime,
          hitFlash,
          weaponSpinAngle,
          weaponThrownOutOfHand
        );
        ctx.restore();
      }
      ctx.restore();
    } else {
      // B. COMMON WINGED DRAGON — POST-SNES JRPG SPRITE WITH DYNAMIC WING-BEAT & COMBAT VFX
      const isDrake = dragon.body === 'X-C01';
      const isWyvern = dragon.body === 'X-C03';
      const isRampant = dragon.body === 'X-C04';

      const flapSin = Math.sin(flapPhase);
      const crouchY = isCrouching ? 5.5 : 0;
      const flapBobY = -flapSin * 3.8;
      const beatSx = 1 + flapSin * 0.042;
      const beatSy = 1 - flapSin * 0.052;
      const lungeX =
        isRampant && clawSlashPhase > 0
          ? Math.sin(clawSlashPhase * Math.PI) * 10
          : isWyvern && stingerStrikePhase > 0
          ? -Math.sin(stingerStrikePhase * Math.PI) * 8
          : 0;

      const drawSize =
        (isRampant ? 156 : jrpgResolved.hasBuiltInRider ? 154 : 146) * scale;
      const offsetY = (jrpgResolved.hasBuiltInRider ? -8 : -4) * scale;

      ctx.save();
      ctx.translate(x + lungeX * facing * scale, y + (flapBobY + crouchY * 0.45) * scale);
      ctx.scale(facing * squashX * beatSx, squashY * beatSy);
      ctx.rotate(Math.max(-0.34, Math.min(0.34, pitchAngle * 0.36 * facing)));

      ctx.drawImage(
        jrpgResolved.drawable,
        -drawSize * 0.5,
        -drawSize * 0.5 + offsetY,
        drawSize,
        drawSize
      );

      // Breath charge glow right at dragon's open jaws
      if (jawGlowProgress > 0.05 && !hitFlash) {
        const glowR = (9 + jawGlowProgress * 13) * scale;
        const gx = (isRampant ? 38 : 46) * scale;
        const gy = (isRampant ? -30 : -16) * scale + offsetY;
        const gGrad = ctx.createRadialGradient(gx, gy, 1, gx, gy, glowR);
        gGrad.addColorStop(0, '#ffffff');
        gGrad.addColorStop(0.5, pal.lit);
        gGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(gx, gy, glowR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rampant active front claw slash crescent wave
      if (isRampant && clawSlashPhase > 0.05 && !hitFlash) {
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4.5 * scale;
        ctx.beginPath();
        ctx.arc(42 * scale, -8 * scale, 26 * scale, -1.05, 0.92);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.6 * scale;
        ctx.beginPath();
        ctx.arc(45 * scale, -8 * scale, 31 * scale, -0.88, 0.78);
        ctx.stroke();
        ctx.restore();
      }

      // Wyvern active neon-lime venom stinger lash crescent
      if (isWyvern && stingerStrikePhase > 0.05 && !hitFlash) {
        ctx.save();
        ctx.strokeStyle = '#8eff1a';
        ctx.lineWidth = 4.2 * scale;
        ctx.beginPath();
        ctx.arc(-58 * scale, -10 * scale, 22 * scale, Math.PI * 0.52, Math.PI * 1.48);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.arc(-60 * scale, -10 * scale, 18 * scale, Math.PI * 0.6, Math.PI * 1.4);
        ctx.stroke();
        ctx.restore();
      }

      // Mounted Rider overlay when sprite doesn't already include the bespoke FFT Dragon Knight
      if (loadout && !jrpgResolved.hasBuiltInRider) {
        const saddleX = isRampant ? -4 : isDrake ? 2 : isWyvern ? 4 : 4;
        const saddleY = isRampant ? -30 : isDrake ? -18 : isWyvern ? -15 : -20;
        ctx.save();
        ctx.translate(saddleX * scale, saddleY * scale + offsetY * 0.5);
        ctx.scale(scale * 0.62, scale * 0.62);
        drawVectorRider(
          ctx,
          loadout,
          animTime,
          hitFlash,
          weaponSpinAngle,
          weaponThrownOutOfHand
        );
        ctx.restore();
      } else if (
        loadout &&
        jrpgResolved.hasBuiltInRider &&
        !hitFlash &&
        (loadout.equippedCrownId ||
          loadout.helmet === 'H-REG-02' ||
          loadout.helmet === 'H-REG-03')
      ) {
        // Sovereign Crown emblem above the bespoke mounted Dragon Knight's helm
        const isHighCrown = loadout.helmet === 'H-REG-03';
        ctx.save();
        ctx.translate(10 * scale, -44 * scale + offsetY);
        ctx.fillStyle = isHighCrown ? '#38bdf8' : '#facc15';
        ctx.strokeStyle = '#3b1806';
        ctx.lineWidth = 1.8 * scale;
        ctx.beginPath();
        ctx.moveTo(-7 * scale, 3 * scale);
        ctx.lineTo(-8 * scale, -5 * scale);
        ctx.lineTo(-3 * scale, -1 * scale);
        ctx.lineTo(0, -8 * scale);
        ctx.lineTo(3 * scale, -1 * scale);
        ctx.lineTo(8 * scale, -5 * scale);
        ctx.lineTo(7 * scale, 3 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
    }
  } else if (bodySpec.isNoble) {
    // ------------------------------------------------------------------------
    // A. WINGLESS NOBLE LOOP DRAGON — SLEEK CONTINUOUS TAPERED RIBBON SILHOUETTE
    // ------------------------------------------------------------------------
    const worldSpacing = BASE_NOBLE_SEGMENT_SPACING * DRAGON_RIG_BASE_PIXEL_SCALE * scale;
    const spine = serpentineHistory
      ? sampleSerpentineSpine(
          serpentineHistory,
          x,
          y,
          pitchAngle,
          worldSpacing,
          NOBLE_SPINE_JOINT_COUNT,
          animTime,
          2.2 * scale
        )
      : sampleSerpentineSpine(
          createSerpentineHistory(x, y, pitchAngle, worldSpacing, NOBLE_SPINE_JOINT_COUNT),
          x,
          y,
          pitchAngle,
          worldSpacing,
          NOBLE_SPINE_JOINT_COUNT,
          animTime,
          2.2 * scale
        );

    const isEastLung = dragon.body === 'X-N01';
    const isSeaDragon = dragon.body === 'X-N02';
    const isFeatheredSerpent = dragon.body === 'X-N03';
    const isThickLinnorm = dragon.body === 'X-N04';

    const baseRad =
      (isThickLinnorm ? 16.5 : isSeaDragon ? 13.5 : isFeatheredSerpent ? 11.5 : 13.0) * scale;

    // 1. Axis-W Stylized Energy Wake behind ribbon
    drawNoblePropulsionWake(ctx, dragon, pal, spine, scale, animTime, hitFlash);

    // 2. Precompute continuous left (dorsal) & right (ventral) contour rails
    const dorsalPts: { x: number; y: number }[] = [];
    const ventralPts: { x: number; y: number }[] = [];
    const radii: number[] = [];

    for (let k = 0; k < spine.length; k++) {
      const curr = spine[k];
      const u = k / (spine.length - 1);
      // Muscular chest bulge around k=1..3, clean sleek taper to tail tip
      const chestBulge = k <= 3 ? 0.92 + Math.sin((k / 3) * Math.PI * 0.75) * 0.16 : 1;
      const r = Math.max(2.2 * scale, baseRad * chestBulge * (1 - Math.pow(u, 1.35) * 0.84));
      radii.push(r);

      const upSign = Math.cos(curr.angle) >= -0.15 ? 1 : -1;
      const nx = Math.sin(curr.angle) * upSign;
      const ny = -Math.cos(curr.angle) * upSign;

      dorsalPts.push({ x: curr.x + nx * r, y: curr.y + ny * r });
      ventralPts.push({ x: curr.x - nx * r, y: curr.y - ny * r });
    }

    // 3. Species-specific Back Appendages (Fins, Legs, Tail Fluke/Plume/Axe)
    const tailJoint = spine[spine.length - 1];
    const prevTail = spine[spine.length - 2] ?? tailJoint;
    const tailAng = Math.atan2(prevTail.y - tailJoint.y, prevTail.x - tailJoint.x);

    // Tail Fin / Fan / Axe Tip
    ctx.save();
    ctx.translate(tailJoint.x, tailJoint.y);
    ctx.rotate(tailAng);
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.4;
    if (isSeaDragon) {
      // Broad Crescent Aquatic Tail Fluke
      ctx.fillStyle = pal.wingMembrane;
      ctx.beginPath();
      ctx.moveTo(4 * scale, 0);
      ctx.quadraticCurveTo(-10 * scale, -18 * scale, -24 * scale, -15 * scale);
      ctx.quadraticCurveTo(-13 * scale, 0, -24 * scale, 15 * scale);
      ctx.quadraticCurveTo(-10 * scale, 18 * scale, 4 * scale, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isFeatheredSerpent) {
      // Vivid Quetzalcoatl Geometric Tail Plume Fan
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(2 * scale, 0);
      ctx.lineTo(-22 * scale, -14 * scale);
      ctx.lineTo(-17 * scale, -5 * scale);
      ctx.lineTo(-27 * scale, 0);
      ctx.lineTo(-17 * scale, 5 * scale);
      ctx.lineTo(-22 * scale, 14 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!hitFlash) {
        ctx.fillStyle = pal.lit;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-14 * scale, -7 * scale);
        ctx.lineTo(-18 * scale, 0);
        ctx.lineTo(-14 * scale, 7 * scale);
        ctx.closePath();
        ctx.fill();
      }
    } else if (isThickLinnorm) {
      // Heavy Spiked Tail-Axe / Mace Blade
      ctx.fillStyle = pal.lit;
      ctx.beginPath();
      ctx.moveTo(3 * scale, -3 * scale);
      ctx.lineTo(-14 * scale, -13 * scale);
      ctx.lineTo(-22 * scale, 0);
      ctx.lineTo(-14 * scale, 13 * scale);
      ctx.lineTo(3 * scale, 3 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // East Asian Lung: Swept Imperial Flame-Tuft Spear Tail
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(4 * scale, 0);
      ctx.quadraticCurveTo(-6 * scale, -12 * scale, -22 * scale, -6 * scale);
      ctx.lineTo(-15 * scale, 0);
      ctx.lineTo(-24 * scale, 4 * scale);
      ctx.quadraticCurveTo(-8 * scale, 12 * scale, 4 * scale, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Sea Dragon Dorsal Sail-Fin Webbing along spine
    if (isSeaDragon) {
      ctx.fillStyle = hitFlash ? '#ffffff' : pal.wingMembrane;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let k = 1; k < spine.length - 1; k++) {
        const curr = spine[k];
        const upSign = Math.cos(curr.angle) >= -0.15 ? 1 : -1;
        const nx = Math.sin(curr.angle) * upSign;
        const ny = -Math.cos(curr.angle) * upSign;
        const finH = (radii[k] + (13 - k * 0.65) * scale) * (k % 2 === 1 ? 1.1 : 0.85);
        const fx = curr.x + nx * finH;
        const fy = curr.y + ny * finH;
        if (k === 1) ctx.moveTo(dorsalPts[k].x, dorsalPts[k].y);
        ctx.lineTo(fx, fy);
      }
      for (let k = spine.length - 2; k >= 1; k--) {
        ctx.lineTo(dorsalPts[k].x, dorsalPts[k].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Crisp Angular Dorsal Ridge Spines / Feather Chevrons / Armored Scutes
      for (let k = 1; k < spine.length - 2; k++) {
        const curr = spine[k];
        const next = spine[k + 1];
        const upSign = Math.cos(curr.angle) >= -0.15 ? 1 : -1;
        const nx = Math.sin(curr.angle) * upSign;
        const ny = -Math.cos(curr.angle) * upSign;
        const spineLen =
          (isThickLinnorm ? 9.5 : isFeatheredSerpent ? 11.5 : 10.5) *
          scale *
          (1 - k / (spine.length * 1.15));

        ctx.fillStyle = hitFlash
          ? '#ffffff'
          : isFeatheredSerpent && k % 2 === 0
          ? pal.lit
          : pal.accent;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dorsalPts[k].x, dorsalPts[k].y);
        if (isThickLinnorm) {
          // Chunky trapezoidal armor scute
          ctx.lineTo(
            dorsalPts[k].x + nx * spineLen,
            dorsalPts[k].y + ny * spineLen
          );
          ctx.lineTo(
            dorsalPts[k + 1].x + nx * spineLen * 0.85,
            dorsalPts[k + 1].y + ny * spineLen * 0.85
          );
        } else {
          // Swept-back razor dorsal blade / plume
          ctx.lineTo(
            next.x + nx * (radii[k] + spineLen),
            next.y + ny * (radii[k] + spineLen)
          );
        }
        ctx.lineTo(dorsalPts[k + 1].x, dorsalPts[k + 1].y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // 4. Unified Continuous Tapered Serpentine Ribbon Body!
    const buildRibbonPath = () => {
      ctx.beginPath();
      ctx.moveTo(dorsalPts[0].x, dorsalPts[0].y);
      for (let k = 1; k < dorsalPts.length; k++) {
        ctx.lineTo(dorsalPts[k].x, dorsalPts[k].y);
      }
      const last = spine[spine.length - 1];
      ctx.lineTo(
        last.x - Math.cos(tailAng) * 5 * scale,
        last.y - Math.sin(tailAng) * 5 * scale
      );
      for (let k = ventralPts.length - 1; k >= 0; k--) {
        ctx.lineTo(ventralPts[k].x, ventralPts[k].y);
      }
      ctx.closePath();
    };

    buildRibbonPath();
    ctx.fillStyle = pal.mid;
    ctx.fill();

    // Clipped 2-tone cel lighting, belly armor plates & coat shaders inside continuous ribbon
    if (!hitFlash) {
      ctx.save();
      buildRibbonPath();
      ctx.clip();

      // Top dorsal bright cel-lit band
      ctx.beginPath();
      ctx.moveTo(dorsalPts[0].x, dorsalPts[0].y);
      for (let k = 1; k < dorsalPts.length; k++) {
        ctx.lineTo(dorsalPts[k].x, dorsalPts[k].y);
      }
      for (let k = spine.length - 1; k >= 0; k--) {
        ctx.lineTo(spine[k].x, spine[k].y);
      }
      ctx.closePath();
      ctx.fillStyle = pal.lit;
      ctx.fill();

      // Lower shadow band
      ctx.beginPath();
      ctx.moveTo(spine[0].x, spine[0].y);
      for (let k = 1; k < spine.length; k++) {
        ctx.lineTo(spine[k].x, spine[k].y);
      }
      for (let k = ventralPts.length - 1; k >= 0; k--) {
        ctx.lineTo(ventralPts[k].x, ventralPts[k].y);
      }
      ctx.closePath();
      ctx.fillStyle = pal.shade;
      ctx.fill();

      // Continuous armored belly strip along ventral edge
      ctx.beginPath();
      for (let k = 0; k < spine.length; k++) {
        const bx = spine[k].x * 0.48 + ventralPts[k].x * 0.52;
        const by = spine[k].y * 0.48 + ventralPts[k].y * 0.52;
        if (k === 0) ctx.moveTo(bx, by);
        else ctx.lineTo(bx, by);
      }
      for (let k = ventralPts.length - 1; k >= 0; k--) {
        ctx.lineTo(ventralPts[k].x, ventralPts[k].y);
      }
      ctx.closePath();
      ctx.fillStyle = pal.belly;
      ctx.fill();

      // Crisp ventral belly plate rib ticks
      ctx.strokeStyle = pal.ink;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.6 * scale;
      for (let k = 1; k < spine.length - 1; k++) {
        const bx = spine[k].x * 0.45 + ventralPts[k].x * 0.55;
        const by = spine[k].y * 0.45 + ventralPts[k].y * 0.55;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(ventralPts[k].x, ventralPts[k].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Axis-Y Special Coat Shaders clipped cleanly inside ribbon
      if (dragon.color === 'Y-M04') {
        // Bold Razor Tiger Stripes
        ctx.strokeStyle = pal.secondaryLit ?? '#ffe838';
        ctx.lineWidth = 4.5 * scale;
        for (let k = 1; k < spine.length - 1; k += 2) {
          ctx.beginPath();
          ctx.moveTo(dorsalPts[k].x, dorsalPts[k].y);
          ctx.lineTo(ventralPts[k].x, ventralPts[k].y);
          ctx.stroke();
        }
      } else if (dragon.color === 'Y-M02') {
        // Star Void 4-point arcade stars
        ctx.fillStyle = '#ffffff';
        for (let k = 1; k < spine.length - 2; k += 2) {
          const sx = spine[k].x + Math.sin(animTime * 3 + k) * radii[k] * 0.25;
          const sy = spine[k].y - radii[k] * 0.15;
          drawFourPointStar(ctx, sx, sy, 3.8 * scale, 1.3 * scale);
        }
      } else if (dragon.color === 'Y-M01') {
        // Skeleton bone rib cutouts + glowing teal soul-core spine
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 2.4 * scale;
        for (let k = 1; k < spine.length - 1; k++) {
          ctx.beginPath();
          ctx.moveTo(dorsalPts[k].x, dorsalPts[k].y);
          ctx.lineTo(ventralPts[k].x, ventralPts[k].y);
          ctx.stroke();
        }
        ctx.strokeStyle = '#2dd4bf';
        ctx.lineWidth = 2.6 * scale;
        ctx.beginPath();
        ctx.moveTo(spine[0].x, spine[0].y);
        for (let k = 1; k < spine.length - 1; k++) {
          ctx.lineTo(spine[k].x, spine[k].y);
        }
        ctx.stroke();
      } else if (dragon.color === 'Y-M03') {
        // Metallic hard-edge chrome specular ribbon
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 3.2 * scale;
        ctx.beginPath();
        for (let k = 0; k < spine.length - 2; k++) {
          const hx = spine[k].x * 0.35 + dorsalPts[k].x * 0.65;
          const hy = spine[k].y * 0.35 + dorsalPts[k].y * 0.65;
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.stroke();
      } else if (dragon.color === 'Y-P02') {
        // Demon glowing molten magma crack line
        ctx.strokeStyle = '#ff9e00';
        ctx.lineWidth = 2.5 * scale;
        ctx.beginPath();
        for (let k = 0; k < spine.length - 1; k++) {
          const jx = spine[k].x + (k % 2 === 0 ? 2 : -2) * scale;
          const jy = spine[k].y + (k % 2 === 0 ? -2 : 2) * scale;
          if (k === 0) ctx.moveTo(jx, jy);
          else ctx.lineTo(jx, jy);
        }
        ctx.stroke();
      } else if (dragon.color === 'Y-C03') {
        // Lightning jagged electric bolt stripe
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4 * scale;
        ctx.beginPath();
        for (let k = 1; k < spine.length - 2; k++) {
          const jx = spine[k].x + (k % 2 === 0 ? 3 : -3) * scale;
          const jy = spine[k].y + (k % 2 === 0 ? -3 : 3) * scale;
          if (k === 1) ctx.moveTo(jx, jy);
          else ctx.lineTo(jx, jy);
        }
        ctx.stroke();
      }

      ctx.restore();
    }

    // One single crisp continuous outer ink contour around the entire ribbon!
    buildRibbonPath();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // High-contrast dorsal rim highlight for dark coats so they pop on dark backdrops!
    if (pal.rim && !hitFlash) {
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(dorsalPts[0].x, dorsalPts[0].y);
      for (let k = 1; k < dorsalPts.length - 1; k++) {
        ctx.lineTo(dorsalPts[k].x, dorsalPts[k].y);
      }
      ctx.stroke();
    }

    // 5. Species-Specific Foreground Limbs, Flippers & Collars
    if (isSeaDragon) {
      // Hydrodynamic Pectoral & Pelvic Paddle Flippers
      for (const k of [3, 7]) {
        const curr = spine[k];
        if (!curr) continue;
        const r = radii[k];
        const upSign = Math.cos(curr.angle) >= -0.15 ? 1 : -1;
        const flap = Math.sin(animTime * 7 + k) * 0.25;
        ctx.save();
        ctx.translate(curr.x, curr.y);
        ctx.rotate(curr.angle + flap * upSign);
        if (upSign < 0) ctx.scale(1, -1);
        ctx.fillStyle = hitFlash ? '#ffffff' : pal.lit;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(2 * scale, r * 0.45);
        ctx.lineTo(-10 * scale, r * 2.1);
        ctx.lineTo(-22 * scale, r * 1.45);
        ctx.lineTo(-12 * scale, r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (isEastLung || isThickLinnorm) {
      // Sculpted Muscular Clawed Legs (4 on East Lung, 2 heavy forelegs on North Linnorm)
      const legJoints = isEastLung ? [3, 8] : [3];
      for (const k of legJoints) {
        const curr = spine[k];
        if (!curr) continue;
        const r = radii[k];
        const upSign = Math.cos(curr.angle) >= -0.15 ? 1 : -1;
        const swing = Math.sin(animTime * 6.5 + k) * 0.2;
        const thick = isThickLinnorm ? 1.35 : 1.0;

        ctx.save();
        ctx.translate(curr.x, curr.y);
        ctx.rotate(curr.angle + swing);
        if (upSign < 0) ctx.scale(1, -1);

        // Muscular upper thigh + forearm polygon
        ctx.fillStyle = hitFlash ? '#ffffff' : pal.mid;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(4 * scale * thick, r * 0.35);
        ctx.lineTo(-2 * scale * thick, r * 1.2);
        ctx.lineTo(6 * scale * thick, r * 1.75);
        ctx.lineTo(1 * scale * thick, r * 1.9);
        ctx.lineTo(-7 * scale * thick, r * 1.25);
        ctx.lineTo(-4 * scale * thick, r * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sharp geometric talons
        ctx.fillStyle = hitFlash ? '#ffffff' : pal.accent;
        ctx.beginPath();
        ctx.moveTo(4 * scale * thick, r * 1.65);
        ctx.lineTo(12 * scale * thick, r * 1.75);
        ctx.lineTo(6 * scale * thick, r * 2.05);
        ctx.lineTo(10 * scale * thick, r * 2.25);
        ctx.lineTo(1 * scale * thick, r * 1.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Species Collar behind head (Feathered Serpent Quetzalcoatl Fan or East Lung Imperial Mane)
    if ((isFeatheredSerpent || isEastLung) && spine[1]) {
      const j1 = spine[1];
      const upSign = Math.cos(j1.angle) >= -0.15 ? 1 : -1;
      ctx.save();
      ctx.translate(j1.x, j1.y);
      ctx.rotate(j1.angle);
      if (upSign < 0) ctx.scale(1, -1);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.2;

      if (isFeatheredSerpent) {
        // Layered geometric Quetzalcoatl feather-fan collar
        ctx.fillStyle = hitFlash ? '#ffffff' : pal.accent;
        ctx.beginPath();
        ctx.moveTo(4 * scale, -4 * scale);
        ctx.lineTo(-6 * scale, -22 * scale);
        ctx.lineTo(-10 * scale, -13 * scale);
        ctx.lineTo(-17 * scale, -17 * scale);
        ctx.lineTo(-11 * scale, -5 * scale);
        ctx.lineTo(-14 * scale, 12 * scale);
        ctx.lineTo(-5 * scale, 18 * scale);
        ctx.lineTo(4 * scale, 5 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // East Asian Lung flowing swept mane tufts
        ctx.fillStyle = hitFlash ? '#ffffff' : pal.accent;
        ctx.beginPath();
        ctx.moveTo(3 * scale, -7 * scale);
        ctx.lineTo(-11 * scale, -18 * scale);
        ctx.lineTo(-7 * scale, -9 * scale);
        ctx.lineTo(-15 * scale, -10 * scale);
        ctx.lineTo(-5 * scale, -2 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Mounted Rider securely seated in saddle at spine[2]
    if (loadout && spine[2]) {
      const sJoint = spine[2];
      const movingRight = Math.cos(sJoint.angle) >= -0.05;
      const upSign = movingRight ? 1 : -1;
      const nx = Math.sin(sJoint.angle) * upSign;
      const ny = -Math.cos(sJoint.angle) * upSign;
      const riderFacing: 1 | -1 = movingRight ? 1 : -1;
      const seatOffset = radii[2] * 0.72;

      // Smoothly lean rider with the dragon's pitch so vertical dives & climbs look natural and locked to the saddle
      const normPitch = movingRight
        ? Math.atan2(Math.sin(sJoint.angle), Math.cos(sJoint.angle))
        : Math.atan2(Math.sin(sJoint.angle), -Math.cos(sJoint.angle));
      const riderRot = movingRight ? normPitch * 0.72 : -normPitch * 0.72;

      ctx.save();
      ctx.translate(sJoint.x + nx * seatOffset, sJoint.y + ny * seatOffset);
      ctx.rotate(riderRot);
      ctx.scale(riderFacing * scale * 1.06, scale * 1.06);
      drawVectorRider(ctx, loadout, animTime, hitFlash, weaponSpinAngle, weaponThrownOutOfHand);
      ctx.restore();
    }

    // 7. Bold Hero Noble Dragon Head at spine[0]
    const headJoint = spine[0];
    ctx.save();
    ctx.translate(headJoint.x, headJoint.y);
    ctx.rotate(headJoint.angle);
    if (Math.cos(headJoint.angle) < -0.15) {
      ctx.scale(1, -1);
    }
    ctx.scale(scale * 1.28, scale * 1.28);
    drawVectorDragonHead(ctx, dragon, pal, jawGlowProgress, isCrouching, hitFlash, animTime);
    ctx.restore();
  } else {
    // ------------------------------------------------------------------------
    // B. COMMON WINGED DRAGON — BOLD SCULPTED MODERN ARCADE VECTOR ANATOMY
    // ------------------------------------------------------------------------
    const isDrake = dragon.body === 'X-C01';
    const isDragon = dragon.body === 'X-C02';
    const isWyvern = dragon.body === 'X-C03';
    const isRampant = dragon.body === 'X-C04';

    const flapSin = Math.sin(flapPhase);
    const crouchY = isCrouching ? 5.5 : 0;
    // Slight arcade presence boost (~1.22x) bringing snout cleanly to computeDragonMouthPose
    const visualScale = scale * 1.22;

    ctx.translate(x, y);
    ctx.scale(facing * visualScale * squashX, visualScale * squashY);
    ctx.rotate(Math.max(-0.32, Math.min(0.32, pitchAngle * 0.35 * facing)));

    // 1. Far / Back Wing (darkened & offset for strong 2.5D depth)
    ctx.save();
    ctx.translate(isRampant ? -3 : -1, (isRampant ? -13 : -6) + crouchY * 0.4);
    drawVectorWing(ctx, dragon, pal, flapSin, true, hitFlash);
    ctx.restore();

    // 2. Sculpted Tapered Tail (filled polygon, never a stick line!)
    ctx.save();
    const tailWag = Math.sin(animTime * 6.8) * 6;
    const stingerWhip =
      stingerStrikePhase > 0 ? Math.sin(stingerStrikePhase * Math.PI) * 20 : 0;
    const tailLen = isWyvern ? 62 + stingerWhip : isDrake ? 36 : isRampant ? 42 : 44;
    const tipX = -tailLen;
    const tipY = (isRampant ? -8 : -3) - tailWag * 0.7;
    const midX = -tailLen * 0.52;
    const midY = (isRampant ? 12 : 10) + tailWag;
    const baseHalf = isDrake ? 8.5 : isWyvern ? 5.5 : 6.8;

    ctx.fillStyle = pal.mid;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -baseHalf * 0.6 + 2 + crouchY * 0.3);
    ctx.quadraticCurveTo(midX, midY - baseHalf * 0.55, tipX, tipY - 1.5);
    ctx.lineTo(tipX, tipY + 1.5);
    ctx.quadraticCurveTo(midX, midY + baseHalf * 0.7, -10, baseHalf * 0.9 + 2 + crouchY * 0.3);
    ctx.closePath();
    ctx.fill();

    // Crisp shadow underside on tail
    if (!hitFlash) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.moveTo(-10, 2 + crouchY * 0.3);
      ctx.quadraticCurveTo(midX, midY + 1, tipX, tipY);
      ctx.lineTo(tipX, tipY + 12);
      ctx.lineTo(-10, 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();

    // Tail ridge spikes
    if (!hitFlash) {
      ctx.fillStyle = pal.accent;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.6;
      for (const u of [0.32, 0.62]) {
        const sx = -10 * (1 - u) * (1 - u) + 2 * (1 - u) * u * midX + u * u * tipX;
        const sy =
          (2 + crouchY * 0.3) * (1 - u) * (1 - u) +
          2 * (1 - u) * u * (midY - 3) +
          u * u * tipY;
        ctx.beginPath();
        ctx.moveTo(sx + 3, sy);
        ctx.lineTo(sx - 2, sy - 6.5);
        ctx.lineTo(sx - 4, sy + 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Species Tail Tip (Wyvern Venom Stinger / Drake Club Axe / Classic Arrow Spade)
    ctx.fillStyle = hitFlash ? '#ffffff' : isWyvern ? '#8eff1a' : pal.accent;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    if (isWyvern) {
      ctx.moveTo(tipX + 4, tipY);
      ctx.lineTo(tipX - 15, tipY - 8);
      ctx.lineTo(tipX - 8, tipY);
      ctx.lineTo(tipX - 13, tipY + 7);
      ctx.closePath();
    } else if (isDrake) {
      ctx.moveTo(tipX + 4, tipY - 3);
      ctx.lineTo(tipX - 10, tipY - 8);
      ctx.lineTo(tipX - 15, tipY);
      ctx.lineTo(tipX - 10, tipY + 8);
      ctx.lineTo(tipX + 4, tipY + 3);
      ctx.closePath();
    } else {
      ctx.moveTo(tipX + 3, tipY);
      ctx.lineTo(tipX - 11, tipY - 6.5);
      ctx.lineTo(tipX - 7, tipY);
      ctx.lineTo(tipX - 11, tipY + 6.5);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();

    // Wyvern active venom lash crescent flash!
    if (isWyvern && stingerStrikePhase > 0.05 && !hitFlash) {
      ctx.strokeStyle = '#8eff1a';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(tipX - 4, tipY, 16, Math.PI * 0.55, Math.PI * 1.45);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Sculpted Muscular Digitigrade Legs + Sharp Talons
    const drawSculptedLeg = (
      hipX: number,
      hipY: number,
      kneeX: number,
      kneeY: number,
      footX: number,
      footY: number,
      thickness: number,
      isFarLeg: boolean
    ) => {
      ctx.save();
      ctx.fillStyle = hitFlash ? '#ffffff' : isFarLeg ? pal.shade : pal.mid;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.2;

      // Sculpted thigh + shin polygon
      ctx.beginPath();
      ctx.moveTo(hipX - thickness * 0.7, hipY);
      ctx.lineTo(hipX + thickness * 0.75, hipY + 1);
      ctx.lineTo(kneeX + thickness * 0.45, kneeY);
      ctx.lineTo(footX + thickness * 0.3, footY);
      ctx.lineTo(footX - thickness * 0.35, footY);
      ctx.lineTo(kneeX - thickness * 0.55, kneeY + 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Forward-raked 2-claw talon foot
      ctx.fillStyle = hitFlash ? '#ffffff' : pal.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(footX - 2, footY - 1.5);
      ctx.lineTo(footX + 9.5, footY + 0.5);
      ctx.lineTo(footX + 3, footY + 2.2);
      ctx.lineTo(footX + 7.5, footY + 4.8);
      ctx.lineTo(footX - 3, footY + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const legBob = Math.sin(flapPhase + 0.8) * 2.5;
    const hindThick = isDrake ? 6.4 : isWyvern ? 4.4 : 5.2;

    // Far hind leg + far foreleg (for 4-legged Dragon)
    drawSculptedLeg(-10, 6, -15, 14, -9, 23 + legBob, hindThick, true);
    if (isDragon) {
      drawSculptedLeg(7, 6, 12, 14, 15, 22 - legBob * 0.4, 4.4, true);
    }

    // 4. Sculpted Aerodynamic Torso + Hard-Edge Cel Shading + Belly Armor
    const buildTorsoPath = () => {
      ctx.beginPath();
      if (isRampant) {
        // Upright Heraldic Lion-Dragon Chest
        ctx.moveTo(-12, 12 + crouchY * 0.3);
        ctx.quadraticCurveTo(-15, -6 + crouchY * 0.3, -4, -18 + crouchY * 0.3);
        ctx.quadraticCurveTo(10, -21 + crouchY * 0.3, 15, -6 + crouchY * 0.3);
        ctx.quadraticCurveTo(16, 10 + crouchY * 0.3, 2, 16 + crouchY * 0.3);
        ctx.quadraticCurveTo(-8, 17 + crouchY * 0.3, -12, 12 + crouchY * 0.3);
      } else if (isDrake) {
        // Heavy Armored Wedge Juggernaut
        ctx.moveTo(-22, 4 + crouchY * 0.3);
        ctx.lineTo(-14, -10 + crouchY * 0.3);
        ctx.lineTo(9, -13 + crouchY * 0.3);
        ctx.lineTo(22, -2 + crouchY * 0.3);
        ctx.lineTo(15, 13 + crouchY * 0.3);
        ctx.lineTo(-12, 14 + crouchY * 0.3);
      } else if (isWyvern) {
        // Lean Supersonic Raptor Fuselage
        ctx.moveTo(-20, 4 + crouchY * 0.3);
        ctx.quadraticCurveTo(-8, -9 + crouchY * 0.3, 12, -8 + crouchY * 0.3);
        ctx.quadraticCurveTo(21, -2 + crouchY * 0.3, 14, 9 + crouchY * 0.3);
        ctx.quadraticCurveTo(-2, 12 + crouchY * 0.3, -20, 4 + crouchY * 0.3);
      } else {
        // Classic Royal Apex Dragon Silhouette
        ctx.moveTo(-21, 3 + crouchY * 0.3);
        ctx.quadraticCurveTo(-10, -11 + crouchY * 0.3, 10, -11 + crouchY * 0.3);
        ctx.quadraticCurveTo(22, -4 + crouchY * 0.3, 17, 9 + crouchY * 0.3);
        ctx.quadraticCurveTo(2, 15 + crouchY * 0.3, -15, 11 + crouchY * 0.3);
      }
      ctx.closePath();
    };

    buildTorsoPath();
    ctx.fillStyle = pal.mid;
    ctx.fill();

    if (!hitFlash) {
      ctx.save();
      buildTorsoPath();
      ctx.clip();

      // Top-lit crisp cel highlight plane
      ctx.fillStyle = pal.lit;
      ctx.beginPath();
      ctx.ellipse(2, -10 + crouchY * 0.3, 22, 10, -0.15, 0, Math.PI * 2);
      ctx.fill();

      // Lower underside cel shadow plane
      ctx.fillStyle = pal.shade;
      ctx.beginPath();
      ctx.ellipse(-2, 11 + crouchY * 0.3, 24, 9, -0.05, 0, Math.PI * 2);
      ctx.fill();

      // Segmented Geometric Belly Armor Plates
      ctx.fillStyle = pal.belly;
      ctx.beginPath();
      if (isRampant) {
        ctx.ellipse(9, 1 + crouchY * 0.3, 7, 13, -0.22, -Math.PI * 0.5, Math.PI * 0.5);
      } else {
        ctx.ellipse(4, 9 + crouchY * 0.3, isDrake ? 15 : 13, 6.5, -0.1, 0, Math.PI * 2);
      }
      ctx.fill();

      // Belly plate rib lines
      ctx.strokeStyle = pal.ink;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.5;
      for (const bx of [-5, 1, 7, 13]) {
        ctx.beginPath();
        ctx.moveTo(bx, 4 + crouchY * 0.3);
        ctx.lineTo(bx - 2, 14 + crouchY * 0.3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Axis-Y Special Coat Overlays clipped cleanly inside torso!
      if (dragon.color === 'Y-M04') {
        ctx.fillStyle = pal.secondaryLit ?? '#ffe838';
        for (const sx of [-11, -3, 5]) {
          ctx.beginPath();
          ctx.moveTo(sx, -14);
          ctx.lineTo(sx + 4.5, -14);
          ctx.lineTo(sx - 1, 7);
          ctx.lineTo(sx - 4.5, 5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (dragon.color === 'Y-M02') {
        ctx.fillStyle = '#ffffff';
        drawFourPointStar(ctx, -7, -2, 3.6, 1.2);
        drawFourPointStar(ctx, 4, -5, 4.2, 1.4);
        drawFourPointStar(ctx, 9, 3, 2.8, 1.0);
        drawFourPointStar(ctx, -1, 4, 2.4, 0.9);
      } else if (dragon.color === 'Y-M01') {
        // Bold dark rib gaps + glowing teal soul-fire heart
        ctx.fillStyle = '#2dd4bf';
        ctx.beginPath();
        ctx.ellipse(2, 0, 10, 5, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 2.6;
        for (const rx of [-8, -2, 4, 10]) {
          ctx.beginPath();
          ctx.moveTo(rx, -7);
          ctx.quadraticCurveTo(rx - 2, 1, rx + 2, 9);
          ctx.stroke();
        }
      } else if (dragon.color === 'Y-P02') {
        // Glowing molten magma veins
        ctx.strokeStyle = '#ff9e00';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-13, 1);
        ctx.lineTo(-4, -4);
        ctx.lineTo(3, 2);
        ctx.lineTo(13, -3);
        ctx.stroke();
      } else if (dragon.color === 'Y-M03') {
        // Crisp 2-band diagonal chrome specular reflections
        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.beginPath();
        ctx.moveTo(-8, -14);
        ctx.lineTo(-2, -14);
        ctx.lineTo(-10, 14);
        ctx.lineTo(-15, 14);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(3, -14);
        ctx.lineTo(6.5, -14);
        ctx.lineTo(-1, 14);
        ctx.lineTo(-4, 14);
        ctx.closePath();
        ctx.fill();
      } else if (dragon.color === 'Y-C03') {
        // Crisp Lightning flank bolt
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-12, 2);
        ctx.lineTo(-3, -4);
        ctx.lineTo(1, 1);
        ctx.lineTo(11, -5);
        ctx.stroke();
      }

      // Drake armored shoulder plate badge
      if (isDrake) {
        ctx.fillStyle = pal.lit;
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(2, -11 + crouchY * 0.3);
        ctx.lineTo(15, -9 + crouchY * 0.3);
        ctx.lineTo(12, 0 + crouchY * 0.3);
        ctx.lineTo(0, -2 + crouchY * 0.3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }

    // Crisp outer torso ink outline + dark-coat top rim highlight
    buildTorsoPath();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    if (pal.rim && !hitFlash) {
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-14, -7 + crouchY * 0.3);
      ctx.quadraticCurveTo(0, -13 + crouchY * 0.3, 14, -9 + crouchY * 0.3);
      ctx.stroke();
    }

    // Near hind leg + near foreleg / Rampant slashing claws
    drawSculptedLeg(-5, 7, -9, 15, -3, 24 - legBob * 0.5, hindThick, false);

    if (isDragon) {
      drawSculptedLeg(10, 6, 15, 14, 19, 23 + legBob * 0.5, 4.6, false);
    } else if (isRampant) {
      const slashSwing =
        clawSlashPhase > 0 ? Math.sin(clawSlashPhase * Math.PI) * 18 : 0;
      ctx.save();
      ctx.fillStyle = hitFlash ? '#ffffff' : pal.lit;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.3;
      // Muscular raised striking forearm
      ctx.beginPath();
      ctx.moveTo(8, -7);
      ctx.lineTo(20 + slashSwing * 0.55, -5 - slashSwing * 0.35);
      ctx.lineTo(27 + slashSwing, -11 - slashSwing * 0.2);
      ctx.lineTo(25 + slashSwing, -5 - slashSwing * 0.15);
      ctx.lineTo(18 + slashSwing * 0.5, 1 - slashSwing * 0.25);
      ctx.lineTo(7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Razor outstretched talons
      ctx.fillStyle = hitFlash ? '#ffffff' : pal.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(25 + slashSwing, -11 - slashSwing * 0.2);
      ctx.lineTo(34 + slashSwing, -14 - slashSwing * 0.2);
      ctx.lineTo(28 + slashSwing, -7 - slashSwing * 0.15);
      ctx.lineTo(35 + slashSwing, -6 - slashSwing * 0.15);
      ctx.lineTo(25 + slashSwing, -4 - slashSwing * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bold multi-band arcade crescent slash wave during Rampant claw strike!
      if (clawSlashPhase > 0.05 && !hitFlash) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(25, -5, 18, -1.0, 0.9);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(27, -5, 22, -0.85, 0.75);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Sculpted Tapered S-Curve Neck + Dorsal Crest Spikes + Hero Head
    const neckX = isRampant ? 13 : 17;
    const neckY = (isRampant ? -20 : -11) + crouchY;

    ctx.fillStyle = pal.mid;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(7, -8 + crouchY * 0.4);
    ctx.quadraticCurveTo(11, -15 + crouchY * 0.6, neckX - 2, neckY - 5);
    ctx.lineTo(neckX + 4, neckY + 3);
    ctx.quadraticCurveTo(16, -3 + crouchY * 0.5, 13, 3 + crouchY * 0.4);
    ctx.closePath();
    ctx.fill();

    if (!hitFlash) {
      // Neck ventral armor stripe
      ctx.save();
      ctx.clip();
      ctx.fillStyle = pal.belly;
      ctx.beginPath();
      ctx.moveTo(11, 4 + crouchY * 0.4);
      ctx.quadraticCurveTo(17, -2 + crouchY * 0.5, neckX + 5, neckY + 4);
      ctx.lineTo(neckX + 1, neckY + 1);
      ctx.quadraticCurveTo(13, -3 + crouchY * 0.5, 8, 2 + crouchY * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.stroke();

    // Neck dorsal spikes
    if (!hitFlash) {
      ctx.fillStyle = pal.accent;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(9, -11 + crouchY * 0.5);
      ctx.lineTo(5, -18 + crouchY * 0.5);
      ctx.lineTo(13, -14 + crouchY * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(neckX + 3, neckY - 1);
    drawVectorDragonHead(ctx, dragon, pal, jawGlowProgress, isCrouching, hitFlash, animTime);
    ctx.restore();

    // 6. Mounted Hero Rider in Saddle (seated cleanly forward of wing shoulder for crisp silhouette!)
    if (loadout) {
      ctx.save();
      ctx.translate(isRampant ? 1 : 3, (isRampant ? -15 : -9.5) + crouchY * 0.35);
      drawVectorRider(ctx, loadout, animTime, hitFlash, weaponSpinAngle, weaponThrownOutOfHand);
      ctx.restore();
    }

    // 7. Near / Foreground Wing (anchored cleanly behind saddle so rider stays readable)
    ctx.save();
    ctx.translate(isRampant ? -7 : -6, (isRampant ? -9 : -2.5) + crouchY * 0.4);
    drawVectorWing(ctx, dragon, pal, flapSin, false, hitFlash);
    ctx.restore();
  }

  // Active LH-01 Parry Ward Shield Bubble (crisp faceted modern arcade energy shield)
  if (parryShieldActive) {
    ctx.restore();
    ctx.save();
    const shieldHex = loadout ? getGemElementHex(loadout.leftHandElement) : '#38bdf8';
    const r = 52 * scale;
    const grad = ctx.createRadialGradient(x, y, r * 0.35, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.04)');
    grad.addColorStop(0.72, `${shieldHex}33`);
    grad.addColorStop(1, `${shieldHex}cc`);
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rotating inner arcade shield ring
    ctx.strokeStyle = shieldHex;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(x, y, r - 5, animTime * 3, animTime * 3 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

// ============================================================================
// 7. VECTOR MONSTER RENDERER (ALL 16 REGULAR & BOSS MONSTERS + STUNNED EGG)
// ============================================================================

export function drawModularMonster(params: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  facing: 1 | -1;
  flapPhase: number;
  monster: MonsterEntity;
  isStunnedEggState: boolean;
}) {
  const { ctx, x, y, facing, flapPhase, monster, isStunnedEggState } = params;
  const c = COLOR_CATALOG[monster.primaryColor] ?? COLOR_CATALOG['Y-C01'];
  const bannerHex = FACTION_TEMPLATES[monster.bannerFactionId]?.bannerHex ?? '#94a3b8';
  const scale = monster.isBoss ? 1.32 : 1.0;

  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isStunnedEggState) {
    // Capture-ready glowing spotted Monster Egg with pulsing bubble!
    const bob = Math.sin(flapPhase * 2.2) * 3;
    ctx.translate(0, bob);

    // Soft capture ring
    ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 22 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spotted egg silhouette
    const eggGrad = ctx.createRadialGradient(-4, -6, 2, 0, 0, 16 * scale);
    eggGrad.addColorStop(0, '#ffffff');
    eggGrad.addColorStop(0.45, c.highlightHex);
    eggGrad.addColorStop(1, c.primaryHex);
    ctx.fillStyle = eggGrad;
    ctx.strokeStyle = c.outlineHex;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 2, 12 * scale, 15 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Faction sash ribbon
    ctx.fillStyle = bannerHex;
    ctx.fillRect(-10 * scale, 0, 20 * scale, 5 * scale);
    ctx.strokeRect(-10 * scale, 0, 20 * scale, 5 * scale);

    ctx.restore();
    return;
  }

  ctx.scale(facing * scale, scale);
  const wingY = Math.sin(flapPhase) * 16;

  // Special Boss silhouette: Ophanim (Spinning Radiant Wheel)
  if (monster.typeId === 'M-B07') {
    ctx.save();
    ctx.rotate(flapPhase * 0.5);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 2;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 22, Math.sin(a) * 22, 5, 3, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 22, Math.sin(a) * 22, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Inner glowing eye core
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Far wing
  ctx.fillStyle = c.primaryHex;
  ctx.strokeStyle = c.outlineHex;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -3);
  ctx.quadraticCurveTo(-10, -20 + wingY * 0.7, -22, -8 + wingY);
  ctx.quadraticCurveTo(-12, 2 + wingY * 0.4, -2, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Body
  const bodyGrad = ctx.createRadialGradient(2, -4, 2, 0, 0, 18);
  bodyGrad.addColorStop(0, c.highlightHex);
  bodyGrad.addColorStop(0.65, c.primaryHex);
  bodyGrad.addColorStop(1, c.outlineHex);
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = c.outlineHex;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 1, 15, 11, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Faction Banner Pennant draped on saddle/collar
  ctx.fillStyle = bannerHex;
  ctx.strokeStyle = '#1b1428';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-4, -9);
  ctx.lineTo(-18, -14 + Math.sin(flapPhase) * 3);
  ctx.lineTo(-14, -7);
  ctx.lineTo(-4, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head + Beak / Horns
  ctx.fillStyle = c.highlightHex;
  ctx.strokeStyle = c.outlineHex;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(13, -5, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Beak or Demon Horns
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(19, -7);
  ctx.lineTo(29, -4);
  ctx.lineTo(19, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive Angry Eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(15, -6, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(16, -6, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Angry eyebrow
  ctx.strokeStyle = c.outlineHex;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(11, -10);
  ctx.lineTo(19, -8);
  ctx.stroke();

  // Near Wing
  ctx.fillStyle = c.highlightHex;
  ctx.strokeStyle = c.outlineHex;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(2, -2);
  ctx.quadraticCurveTo(-12, -22 + wingY, -26, -6 + wingY);
  ctx.quadraticCurveTo(-14, 6 + wingY * 0.5, -2, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Boss Golden Crown Halo
  if (monster.isBoss) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(8, -13);
    ctx.lineTo(9, -20);
    ctx.lineTo(13, -15);
    ctx.lineTo(16, -21);
    ctx.lineTo(18, -13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
