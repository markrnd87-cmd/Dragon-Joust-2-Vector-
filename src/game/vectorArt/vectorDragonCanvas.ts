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
// 3. MATERIAL & ELEMENT PALETTE HELPERS FOR VECTOR CEL-SHADING
// ============================================================================

function getMaterialColors(mat: MaterialSlotId): {
  base: string;
  light: string;
  dark: string;
  ink: string;
} {
  switch (mat) {
    case 'MAT-01': // Bronze
      return { base: '#d97706', light: '#fcd34d', dark: '#92400e', ink: '#3b1806' };
    case 'MAT-02': // Silver
      return { base: '#cbd5e1', light: '#f8fafc', dark: '#64748b', ink: '#1e293b' };
    case 'MAT-03': // Gold
      return { base: '#facc15', light: '#fef9c3', dark: '#a16207', ink: '#422006' };
    case 'MAT-04': // Dragon Bone
      return { base: '#f5f0e1', light: '#ffffff', dark: '#a8a29e', ink: '#292524' };
  }
}

export function getGemElementHex(el: GemElement | string): string {
  for (const g of Object.values(GEM_CATALOG)) {
    if (g.element === el) return g.hex;
  }
  return '#38bdf8';
}

// ============================================================================
// 4. ILLUSTRATED VECTOR DRAGON HEAD & RIDER SUB-RENDERERS
// ============================================================================

function drawVectorDragonHead(
  ctx: CanvasRenderingContext2D,
  dragon: DragonEntity,
  jawGlowProgress: number,
  isCrouching: boolean,
  hitFlash: boolean,
  animTime: number
) {
  const c = COLOR_CATALOG[dragon.color];
  const ink = hitFlash ? '#ffffff' : c.outlineHex;
  const primary = hitFlash ? '#ffffff' : c.primaryHex;
  const highlight = hitFlash ? '#ffffff' : c.highlightHex;
  const accent = hitFlash ? '#ffffff' : c.accentHex;
  const secondary = dragon.secondaryColor ? COLOR_CATALOG[dragon.secondaryColor] : null;

  const jawOpen = 0.14 + jawGlowProgress * 0.42 + (isCrouching ? 0.3 : 0);

  // Back horn / frill crest behind head
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (dragon.head === 'Z-01') {
    // Horned: Sweeping twin curved ivory/accent horns
    ctx.fillStyle = accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-2, -7);
    ctx.quadraticCurveTo(-13, -18, -22, -16);
    ctx.quadraticCurveTo(-11, -10, -5, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.quadraticCurveTo(-17, -9, -23, -5);
    ctx.quadraticCurveTo(-13, -2, -7, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (dragon.head === 'Z-02') {
    // Frilled: Radiant fan-fin crest behind skull
    ctx.fillStyle = highlight;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-3, -6);
    ctx.quadraticCurveTo(-16, -20, -24, -10);
    ctx.quadraticCurveTo(-20, -4, -24, 2);
    ctx.quadraticCurveTo(-14, 7, -4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Frill ribs
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    for (const [tx, ty] of [
      [-19, -11],
      [-18, -3],
      [-17, 3],
    ]) {
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
  } else if (dragon.head === 'Z-04') {
    // Armored Crest: Thick swept crown plate
    ctx.fillStyle = highlight;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(4, -9);
    ctx.lineTo(-16, -15);
    ctx.lineTo(-20, -7);
    ctx.lineTo(-10, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Lower jaw (articulated open when breathing or gulping)
  ctx.save();
  ctx.translate(2, 2);
  ctx.rotate(jawOpen);
  ctx.fillStyle = primary;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-4, -1);
  ctx.lineTo(dragon.head === 'Z-03' ? 16 : 13, 0);
  ctx.quadraticCurveTo(10, 6, -3, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower fang
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(11, -3.5);
  ctx.lineTo(13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Breath charge inner mouth glow
  if (jawGlowProgress > 0.05) {
    const glowGrad = ctx.createRadialGradient(10, 2, 1, 10, 2, 11 * jawGlowProgress + 4);
    glowGrad.addColorStop(0, '#ffffff');
    glowGrad.addColorStop(0.45, highlight);
    glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(10, 2, 11 * jawGlowProgress + 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Upper Cranium & Snout (PvZ/Angry Birds expressive shape)
  const snoutLen = dragon.head === 'Z-03' ? 19 : 16;
  const headGrad = ctx.createLinearGradient(0, -10, 0, 8);
  headGrad.addColorStop(0, highlight);
  headGrad.addColorStop(0.55, primary);
  headGrad.addColorStop(1, secondary ? secondary.primaryHex : primary);

  ctx.fillStyle = headGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.quadraticCurveTo(-8, -11, 3, -10);
  ctx.quadraticCurveTo(11, -9, snoutLen, -4);
  ctx.quadraticCurveTo(snoutLen + 2, 1, snoutLen - 2, 3);
  ctx.lineTo(2, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper fangs
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(11, 2.5);
  ctx.lineTo(12.5, 6.2);
  ctx.lineTo(14.5, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Nostril puff
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(snoutLen - 4, -4, 1.8, 1.1, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Heavy Maw chin-plate / horn nose
  if (dragon.head === 'Z-03') {
    ctx.fillStyle = accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(snoutLen - 5, -6);
    ctx.lineTo(snoutLen - 1, -12);
    ctx.lineTo(snoutLen - 1, -5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Expressive Angry-Birds-style Dragon Eye + Bold Brow Ridge
  ctx.fillStyle = dragon.color === 'Y-M01' ? '#2dd4bf' : '#fef08a';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(4.5, -4, 4.2, 3.6, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Slit pupil + glossy highlight
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(5.8, -4, 1.4, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(3.4, -5.2, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Determined brow ridge
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-0.5, -7.8);
  ctx.lineTo(9.2, -5.8);
  ctx.stroke();

  // Angel Halo / Demon Crown Horns for Planar lineages
  if (dragon.color === 'Y-P01') {
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-2, -16 + Math.sin(animTime * 4) * 1.2, 8.5, 2.6, -0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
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
  const ink = hitFlash ? '#ffffff' : '#1b1428';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Flowing Heroic Cape behind rider
  const capeWave = Math.sin(animTime * 9) * 3.5;
  ctx.fillStyle = hitFlash ? '#ffffff' : '#e11d48';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -12);
  ctx.quadraticCurveTo(-15, -10 + capeWave, -21, -2 + capeWave * 1.2);
  ctx.quadraticCurveTo(-13, 2 + capeWave * 0.5, -3, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Torso / Armour Cuirass
  ctx.fillStyle = hitFlash ? '#ffffff' : armourCol.base;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-6, -14, 12, 13, 4);
  ctx.fill();
  ctx.stroke();

  // Glossy chest highlight
  ctx.fillStyle = armourCol.light;
  ctx.beginPath();
  ctx.ellipse(1, -10, 3, 2, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // Rider Head + Helmet / Sovereign Crown
  ctx.fillStyle = hitFlash ? '#ffffff' : helmCol.base;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -19, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Visor slit
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(1, -20.5, 5.5, 2.6, 1);
  ctx.fill();

  // Helmet plume or Sovereign Crown!
  if (
    loadout.helmet === 'H-REG-02' ||
    loadout.helmet === 'H-REG-03' ||
    loadout.equippedCrownId
  ) {
    ctx.fillStyle = loadout.helmet === 'H-REG-03' ? '#38bdf8' : '#facc15';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -24);
    ctx.lineTo(-5, -31);
    ctx.lineTo(-1, -26);
    ctx.lineTo(1, -32);
    ctx.lineTo(4, -26);
    ctx.lineTo(7, -30);
    ctx.lineTo(6, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (loadout.helmet === 'H-02' || loadout.helmet === 'H-04') {
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2, -25);
    ctx.quadraticCurveTo(-10, -31 + capeWave * 0.4, -15, -24 + capeWave * 0.5);
    ctx.quadraticCurveTo(-8, -23, -2, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Left-Hand Elemental Relic Emblem on shoulder/off-hand
  ctx.save();
  ctx.translate(-3, -7);
  if (loadout.leftHandForm === 'LH-01') {
    // Kite Shield
    ctx.fillStyle = relicHex;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-4, -5);
    ctx.lineTo(4, -5);
    ctx.lineTo(4, 1);
    ctx.lineTo(0, 6);
    ctx.lineTo(-4, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (loadout.leftHandForm === 'LH-02') {
    // Glowing Orb
    ctx.fillStyle = relicHex;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-4, -3 + Math.sin(animTime * 6) * 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (loadout.leftHandForm === 'LH-03') {
    // Staff
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-5, 5);
    ctx.lineTo(-7, -14);
    ctx.stroke();
    ctx.fillStyle = relicHex;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-7, -15, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Javelin ready
    ctx.strokeStyle = relicHex;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(8, -8);
    ctx.stroke();
  }
  ctx.restore();

  // Right-Hand Weapon
  if (!weaponThrownOutOfHand) {
    ctx.save();
    ctx.translate(5, -8);
    if (weaponSpinAngle !== undefined && loadout.weapon === 'WP-03') {
      ctx.rotate(weaponSpinAngle);
    }

    if (loadout.weapon === 'WP-01') {
      // Iconic Sky-Lance extending forward!
      ctx.fillStyle = weapCol.base;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-8, -1.5);
      ctx.lineTo(36, -0.5);
      ctx.lineTo(40, 0);
      ctx.lineTo(36, 1.5);
      ctx.lineTo(-8, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Lance guard cone & pennant
      ctx.fillStyle = weapCol.light;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(22, 1);
      ctx.lineTo(14, 7 + Math.sin(animTime * 11) * 1.5);
      ctx.lineTo(28, 2);
      ctx.closePath();
      ctx.fill();
    } else if (loadout.weapon === 'WP-02') {
      // Mounted Warbow
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(4, 0, 12, -1.15, 1.15);
      ctx.stroke();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(9, -11);
      ctx.lineTo(2, 0);
      ctx.lineTo(9, 11);
      ctx.stroke();
      // Nocked arrow
      ctx.strokeStyle = weapCol.light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.lineTo(20, 0);
      ctx.stroke();
    } else if (loadout.weapon === 'WP-03') {
      // Heavy Warhammer
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.lineTo(16, -2);
      ctx.stroke();
      ctx.fillStyle = weapCol.base;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(12, -10, 9, 16, 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Broadsword
      ctx.fillStyle = weapCol.light;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(24, -10);
      ctx.lineTo(27, -9);
      ctx.lineTo(23, -5);
      ctx.lineTo(1, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Crossguard
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-1, -5);
      ctx.lineTo(3, 4);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================================
// 5. WING RENDERER FOR COMMON & PLANAR WINGED DRAGONS
// ============================================================================

function drawVectorWing(
  ctx: CanvasRenderingContext2D,
  dragon: DragonEntity,
  flapSin: number,
  isBackWing: boolean,
  hitFlash: boolean
) {
  const c = COLOR_CATALOG[dragon.color];
  const ink = hitFlash ? '#ffffff' : c.outlineHex;
  const primary = hitFlash ? '#ffffff' : c.primaryHex;
  const highlight = hitFlash ? '#ffffff' : c.highlightHex;
  const accent = hitFlash ? '#ffffff' : c.accentHex;

  const isFeather =
    dragon.propulsion === 'W-W02' ||
    dragon.propulsion === 'W-P01' ||
    dragon.color === 'Y-P01';
  const isBlade = dragon.propulsion === 'W-W04';
  const isSpiked =
    dragon.propulsion === 'W-W03' ||
    dragon.propulsion === 'W-P02' ||
    dragon.color === 'Y-P02';
  const isDrake = dragon.body === 'X-C01';
  const isWyvern = dragon.body === 'X-C03';

  const span = isDrake ? 28 : isWyvern ? 42 : 36;
  const liftY = flapSin * (isDrake ? 20 : 28) - (isBackWing ? 5 : 0);

  ctx.save();
  if (isBackWing) {
    ctx.globalAlpha = 0.85;
    ctx.translate(4, -5);
    ctx.scale(0.86, 0.86);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const membraneGrad = ctx.createLinearGradient(0, -18, -span, liftY);
  membraneGrad.addColorStop(0, isBackWing ? primary : highlight);
  membraneGrad.addColorStop(1, isFeather ? '#ffffff' : primary);

  ctx.fillStyle = hitFlash ? '#ffffff' : membraneGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;

  if (isFeather) {
    // Layered Feathered Angel / Bird Wing
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.quadraticCurveTo(-span * 0.45, liftY - 18, -span, liftY - 6);
    ctx.quadraticCurveTo(-span * 0.85, liftY + 6, -span * 0.72, liftY + 2);
    ctx.quadraticCurveTo(-span * 0.55, liftY + 12, -span * 0.44, liftY + 5);
    ctx.quadraticCurveTo(-span * 0.25, liftY + 14, -4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Feather detail lines
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    for (let f = 1; f <= 3; f++) {
      const u = f / 4;
      ctx.beginPath();
      ctx.moveTo(-span * u * 0.4, (liftY - 8) * u);
      ctx.lineTo(-span * u, liftY + 4);
      ctx.stroke();
    }
  } else if (isBlade) {
    // Sleek Swept Razor Blade Wing
    ctx.beginPath();
    ctx.moveTo(2, -4);
    ctx.lineTo(-span * 0.55, liftY - 16);
    ctx.lineTo(-span * 1.12, liftY - 2);
    ctx.lineTo(-span * 0.6, liftY + 6);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Metallic bevel edge
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-span * 0.55, liftY - 14);
    ctx.lineTo(-span * 1.05, liftY - 2);
    ctx.stroke();
  } else {
    // Classic Scalloped Bat / Dragon / Demon Wing
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.quadraticCurveTo(-span * 0.45, liftY - 18, -span, liftY - 5);
    ctx.quadraticCurveTo(-span * 0.78, liftY + 4, -span * 0.68, liftY + 10);
    ctx.quadraticCurveTo(-span * 0.48, liftY + 2, -span * 0.36, liftY + 12);
    ctx.quadraticCurveTo(-span * 0.16, liftY + 4, -4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wing struts
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-span * 0.42, (liftY - 12) * 0.85);
    ctx.lineTo(-span * 0.68, liftY + 9);
    ctx.moveTo(-span * 0.42, (liftY - 12) * 0.85);
    ctx.lineTo(-span * 0.36, liftY + 11);
    ctx.stroke();

    // Wing thumb claw / spike
    if (isSpiked) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(-span * 0.44, liftY - 13);
      ctx.lineTo(-span * 0.38, liftY - 22);
      ctx.lineTo(-span * 0.32, liftY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ============================================================================
// 6. MAIN VECTOR DRAGON & RIDER RENDERER (COMMON WINGED & NOBLE SERPENTINE)
// ============================================================================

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
  const c = COLOR_CATALOG[dragon.color];
  const secondary = dragon.secondaryColor ? COLOR_CATALOG[dragon.secondaryColor] : null;
  const ink = hitFlash ? '#ffffff' : c.outlineHex;
  const primary = hitFlash ? '#ffffff' : c.primaryHex;
  const highlight = hitFlash ? '#ffffff' : c.highlightHex;
  const accent = hitFlash ? '#ffffff' : c.accentHex;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (dragon.color === 'Y-R04') {
    // Spectral Ghost subtle translucency
    ctx.globalAlpha = 0.84 + Math.sin(animTime * 6) * 0.08;
  }

  if (bodySpec.isNoble) {
    // ------------------------------------------------------------------------
    // A. WINGLESS NOBLE LOOP DRAGON (SNAKE.IO PATH-FOLLOWING VECTOR RIBBON)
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

    const baseRad =
      (dragon.body === 'X-N04' ? 14 : dragon.body === 'X-N03' ? 9.5 : 11.5) * scale;

    // 1. Axis-W Flowing Aura Trail puffs behind serpentine body
    const auraColor =
      dragon.color === 'Y-P01'
        ? '#fef08a'
        : dragon.color === 'Y-P02'
        ? '#f43f5e'
        : c.accentHex;
    for (let k = spine.length - 1; k >= 2; k -= 2) {
      const j = spine[k];
      const puffR = (7 - k * 0.35) * scale;
      if (puffR <= 1) continue;
      ctx.save();
      ctx.globalAlpha = 0.38;
      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.arc(
        j.x + Math.cos(animTime * 5 + k) * 5 * scale,
        j.y + Math.sin(animTime * 4 + k * 1.2) * 5 * scale,
        puffR,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }

    // 2. Draw articulated overlapping cel-shaded scales from tail to neck
    for (let k = spine.length - 1; k >= 1; k--) {
      const curr = spine[k];
      const u = k / (spine.length - 1);
      const r = Math.max(3.2 * scale, baseRad * (1 - Math.pow(u, 1.25) * 0.72));

      // Sea Dragon webbed paddle fins
      if (dragon.body === 'X-N02' && (k === 3 || k === 6 || k === 9)) {
        ctx.save();
        ctx.translate(curr.x, curr.y);
        ctx.rotate(curr.angle);
        const finFlap = Math.sin(animTime * 7 + k) * 0.25;
        ctx.fillStyle = highlight;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.5);
        ctx.quadraticCurveTo(-8 * scale, r * 1.9 + finFlap * 10, -14 * scale, r * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Dorsal ridge spine
      if (k % 2 === 1 && k < spine.length - 1) {
        const upSign = Math.cos(curr.angle) >= -0.2 ? 1 : -1;
        const nx = Math.sin(curr.angle) * upSign;
        const ny = -Math.cos(curr.angle) * upSign;
        ctx.fillStyle = accent;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(curr.x + Math.cos(curr.angle) * 3 * scale, curr.y + Math.sin(curr.angle) * 3 * scale);
        ctx.lineTo(curr.x + nx * (r + 7 * scale), curr.y + ny * (r + 7 * scale));
        ctx.lineTo(curr.x - Math.cos(curr.angle) * 4 * scale, curr.y - Math.sin(curr.angle) * 4 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Segment orb
      const isTigerStripe = dragon.color === 'Y-M04' && k % 2 === 1;
      const segColor = isTigerStripe && secondary ? secondary.primaryHex : primary;
      const segGrad = ctx.createRadialGradient(
        curr.x - r * 0.28,
        curr.y - r * 0.32,
        r * 0.15,
        curr.x,
        curr.y,
        r
      );
      segGrad.addColorStop(0, isTigerStripe && secondary ? secondary.highlightHex : highlight);
      segGrad.addColorStop(0.7, segColor);
      segGrad.addColorStop(1, ink);

      ctx.fillStyle = hitFlash ? '#ffffff' : segGrad;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(curr.x, curr.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Star Void twinkling starfield sparkles
      if (dragon.color === 'Y-M02' && k % 2 === 0) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(curr.x + Math.sin(animTime * 4 + k) * r * 0.4, curr.y - r * 0.2, 1.8 * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Skeleton bone rib markings
      if (dragon.color === 'Y-M01') {
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(curr.x, curr.y, r * 0.62, 0.3, Math.PI - 0.3);
        ctx.stroke();
      }

      // East Lung / North Linnorm articulated legs
      if (
        (dragon.body === 'X-N01' && (k === 3 || k === 8)) ||
        (dragon.body === 'X-N04' && k === 3)
      ) {
        ctx.save();
        ctx.translate(curr.x, curr.y);
        ctx.rotate(curr.angle);
        const legSwing = Math.sin(animTime * 6 + k) * 4 * scale;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 5 * scale;
        ctx.beginPath();
        ctx.moveTo(0, r * 0.5);
        ctx.lineTo(legSwing, r * 1.45);
        ctx.stroke();
        ctx.strokeStyle = primary;
        ctx.lineWidth = 3 * scale;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. West Feathered Serpent flared hood crest behind head
    if (dragon.body === 'X-N03' && spine[1]) {
      const j1 = spine[1];
      ctx.save();
      ctx.translate(j1.x, j1.y);
      ctx.rotate(j1.angle);
      ctx.fillStyle = highlight;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(-2 * scale, 0, 10 * scale, 15 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. Mounted Rider at spine[2]
    if (loadout && spine[2]) {
      const sJoint = spine[2];
      const riderFacing: 1 | -1 = Math.cos(sJoint.angle) >= -0.1 ? 1 : -1;
      ctx.save();
      ctx.translate(sJoint.x, sJoint.y - 8 * scale);
      ctx.scale(riderFacing * scale * 0.92, scale * 0.92);
      drawVectorRider(ctx, loadout, animTime, hitFlash, weaponSpinAngle, weaponThrownOutOfHand);
      ctx.restore();
    }

    // 5. Noble Dragon Head at spine[0] aligned to flight angle
    const headJoint = spine[0];
    ctx.save();
    ctx.translate(headJoint.x, headJoint.y);
    ctx.rotate(headJoint.angle);
    if (Math.cos(headJoint.angle) < -0.15) {
      ctx.scale(1, -1);
    }
    ctx.scale(scale * 1.08, scale * 1.08);
    drawVectorDragonHead(ctx, dragon, jawGlowProgress, isCrouching, hitFlash, animTime);
    ctx.restore();
  } else {
    // ------------------------------------------------------------------------
    // B. COMMON WINGED DRAGON (DRAKE, DRAGON, WYVERN, RAMPANT)
    // ------------------------------------------------------------------------
    const isDrake = dragon.body === 'X-C01';
    const isWyvern = dragon.body === 'X-C03';
    const isRampant = dragon.body === 'X-C04';

    const flapSin = Math.sin(flapPhase);
    const crouchY = isCrouching ? 6 : 0;

    ctx.translate(x, y);
    ctx.scale(facing * scale * squashX, scale * squashY);
    ctx.rotate(Math.max(-0.32, Math.min(0.32, pitchAngle * 0.35 * facing)));

    // 1. Far / Back Wing
    ctx.save();
    ctx.translate(isRampant ? -2 : 0, isRampant ? -12 : -5 + crouchY * 0.4);
    drawVectorWing(ctx, dragon, flapSin, true, hitFlash);
    ctx.restore();

    // 2. Articulated Tail (Wyvern has long 9-segment barbed stinger tail!)
    ctx.save();
    const tailWag = Math.sin(animTime * 6.5) * 6;
    const stingerWhip = stingerStrikePhase > 0 ? Math.sin(stingerStrikePhase * Math.PI) * 18 : 0;
    const tailLen = isWyvern ? 62 + stingerWhip : isDrake ? 34 : 42;
    ctx.strokeStyle = ink;
    ctx.lineWidth = isDrake ? 13 : 10;
    ctx.beginPath();
    ctx.moveTo(-12, 4 + crouchY * 0.3);
    ctx.quadraticCurveTo(-tailLen * 0.5, 10 + tailWag, -tailLen, -2 - tailWag * 0.7);
    ctx.stroke();

    ctx.strokeStyle = primary;
    ctx.lineWidth = isDrake ? 8.5 : 6;
    ctx.stroke();

    // Tail tip spade / Wyvern venomous stinger barb
    const tipX = -tailLen;
    const tipY = -2 - tailWag * 0.7;
    ctx.fillStyle = isWyvern ? '#8eff1a' : accent;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (isWyvern) {
      ctx.moveTo(tipX + 4, tipY);
      ctx.lineTo(tipX - 14, tipY - 6);
      ctx.lineTo(tipX - 7, tipY);
      ctx.lineTo(tipX - 11, tipY + 6);
      ctx.closePath();
    } else {
      ctx.moveTo(tipX + 2, tipY);
      ctx.lineTo(tipX - 9, tipY - 5);
      ctx.lineTo(tipX - 6, tipY + 5);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 3. Hind Legs (Drake, Dragon, Wyvern, Rampant)
    const drawLeg = (lx: number, ly: number, bendX: number, footY: number, isBack: boolean) => {
      ctx.save();
      ctx.strokeStyle = ink;
      ctx.lineWidth = isDrake ? 10 : 7.5;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + bendX, ly + (footY - ly) * 0.55);
      ctx.lineTo(lx + bendX + 4, footY);
      ctx.stroke();
      ctx.strokeStyle = isBack ? primary : highlight;
      ctx.lineWidth = isDrake ? 6 : 4;
      ctx.stroke();
      // Talons
      ctx.fillStyle = accent;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(lx + bendX + 3, footY - 1);
      ctx.lineTo(lx + bendX + 10, footY + 1);
      ctx.lineTo(lx + bendX + 3, footY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    const legBob = Math.sin(flapPhase + 0.8) * 2.5;
    drawLeg(-10, 6, -5, 22 + legBob, true);
    drawLeg(-6, 7, -2, 23 - legBob * 0.5, false);

    // Forelegs for Dragon (4 grounded) or Rampant (slashing upright front claws!)
    if (dragon.body === 'X-C02') {
      drawLeg(10, 7, 4, 22 + legBob * 0.6, false);
    } else if (isRampant) {
      const slashSwing = clawSlashPhase > 0 ? Math.sin(clawSlashPhase * Math.PI) * 18 : 0;
      ctx.save();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(20 + slashSwing * 0.6, -2 - slashSwing * 0.4);
      ctx.lineTo(27 + slashSwing, -8 - slashSwing * 0.2);
      ctx.stroke();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 4;
      ctx.stroke();
      // Glowing claw arc during active Rampant slash!
      if (clawSlashPhase > 0.05) {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(24, -4, 16, -0.9, 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Muscular Illustrated Torso + Belly Plates
    const bodyGrad = ctx.createRadialGradient(2, -6, 3, 0, 2, 26);
    bodyGrad.addColorStop(0, highlight);
    bodyGrad.addColorStop(0.6, primary);
    bodyGrad.addColorStop(1, ink);

    ctx.fillStyle = hitFlash ? '#ffffff' : bodyGrad;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    if (isRampant) {
      ctx.ellipse(2, -1 + crouchY * 0.3, 15, 19, -0.35, 0, Math.PI * 2);
    } else if (isDrake) {
      ctx.ellipse(0, 2 + crouchY * 0.3, 22, 15, -0.08, 0, Math.PI * 2);
    } else if (isWyvern) {
      ctx.ellipse(0, 2 + crouchY * 0.3, 19, 11.5, -0.15, 0, Math.PI * 2);
    } else {
      ctx.ellipse(0, 2 + crouchY * 0.3, 21, 13.5, -0.1, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Segmented cream/accent belly plates
    ctx.fillStyle = hitFlash ? '#ffffff' : accent;
    ctx.globalAlpha = dragon.color === 'Y-R04' ? 0.6 : 0.88;
    ctx.beginPath();
    ctx.ellipse(3, 7 + crouchY * 0.3, isDrake ? 14 : 12, 5.5, -0.1, 0, Math.PI);
    ctx.fill();
    ctx.globalAlpha = dragon.color === 'Y-R04' ? 0.85 : 1;

    // Axis-Y special coat overlays (Tiger Stripes, Starfield, Skeleton Ribs, Demon Magma Cracks)
    if (!hitFlash) {
      if (dragon.color === 'Y-M04') {
        ctx.strokeStyle = secondary ? secondary.highlightHex : '#ffe838';
        ctx.lineWidth = 3.2;
        for (const sx of [-10, -2, 6]) {
          ctx.beginPath();
          ctx.moveTo(sx, -8);
          ctx.lineTo(sx - 4, 8);
          ctx.stroke();
        }
      } else if (dragon.color === 'Y-M02') {
        ctx.fillStyle = '#ffffff';
        for (const [sx, sy] of [
          [-8, -2],
          [2, -5],
          [8, 2],
          [-2, 4],
        ]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (dragon.color === 'Y-M01') {
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 2;
        for (const rx of [-8, -2, 4]) {
          ctx.beginPath();
          ctx.moveTo(rx, -5);
          ctx.quadraticCurveTo(rx - 2, 2, rx + 2, 8);
          ctx.stroke();
        }
      } else if (dragon.color === 'Y-P02') {
        ctx.strokeStyle = '#ff9e00';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(-2, -3);
        ctx.lineTo(6, 2);
        ctx.lineTo(12, -1);
        ctx.stroke();
      } else if (dragon.color === 'Y-M03') {
        // Metallic chrome specular streak
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -5);
        ctx.lineTo(10, -7);
        ctx.stroke();
      }
    }

    // 5. Arched Neck & Expressive Head
    const neckX = isRampant ? 14 : 18;
    const neckY = (isRampant ? -19 : -11) + crouchY;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(10, -2 + crouchY * 0.4);
    ctx.quadraticCurveTo(15, -10 + crouchY * 0.7, neckX, neckY);
    ctx.stroke();
    ctx.strokeStyle = primary;
    ctx.lineWidth = 8.5;
    ctx.stroke();

    ctx.save();
    ctx.translate(neckX + 4, neckY - 1);
    drawVectorDragonHead(ctx, dragon, jawGlowProgress, isCrouching, hitFlash, animTime);
    ctx.restore();

    // 6. Mounted Rider in Saddle (drawn between torso and near wing for depth!)
    if (loadout) {
      ctx.save();
      ctx.translate(isRampant ? 0 : 1, (isRampant ? -13 : -7) + crouchY * 0.4);
      drawVectorRider(ctx, loadout, animTime, hitFlash, weaponSpinAngle, weaponThrownOutOfHand);
      ctx.restore();
    }

    // 7. Near / Foreground Wing
    ctx.save();
    ctx.translate(isRampant ? -4 : -2, (isRampant ? -10 : -4) + crouchY * 0.4);
    drawVectorWing(ctx, dragon, flapSin, false, hitFlash);
    ctx.restore();
  }

  // Active LH-01 Parry Ward Shield Bubble
  if (parryShieldActive) {
    ctx.restore();
    ctx.save();
    const shieldHex = loadout ? getGemElementHex(loadout.leftHandElement) : '#38bdf8';
    const r = 48 * scale;
    const grad = ctx.createRadialGradient(x, y, r * 0.3, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.05)');
    grad.addColorStop(0.75, `${shieldHex}44`);
    grad.addColorStop(1, `${shieldHex}cc`);
    ctx.fillStyle = grad;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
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
