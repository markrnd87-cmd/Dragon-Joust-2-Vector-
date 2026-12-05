/**
 * Dragon Joust 2 : Vector — Combat Hitbox Math, Elemental Affinities & Smooth Vector Arena Effects
 * Replaces legacy WorkbookSandMatrix & pixelfx overlays with crisp 60fps Canvas 2D vector art.
 */

import { COLOR_CATALOG, FACTION_TEMPLATES, GEM_CATALOG } from '../catalogs';
import { BowState } from '../bow';
import { BiomeEggLairSetup, EggEscapeGate } from '../eggStealing';
import { ArenaLedgeRect, PhysicalPickupBody } from '../resourceSprites';
import {
  ArmourSlotId,
  ColorSlotId,
  EnvironmentId,
  GemElement,
  HeadSlotId,
  LeftHandFormId,
  MaterialSlotId,
  RiderLoadout,
} from '../types';
import { WARHAMMER_SPIN_RADIUS, WarhammerState } from '../warhammer';
import { getGemElementHex } from './vectorDragonCanvas';

// ============================================================================
// 1. EXACT HITBOX CONSTANTS (SHARED BY VECTOR PAINTER & COMBAT COLLISION)
// ============================================================================

export const BREATH_HITBOX_SPEC = {
  'Z-01': {
    arenaRange: 196,
    halfAngleRad: 0.38,
    durationSec: 0.9,
    tickIntervalSec: 0.22,
    baseDamage: 18,
    baseDamagePerTick: 18,
    poiseDamage: 22,
  },
  'Z-02': {
    arenaRange: 580,
    maxLengthArena: 580,
    arenaHalfWidth: 20,
    durationSec: 0.65,
    tickIntervalSec: 0.18,
    baseDamage: 24,
    baseDamagePerTick: 24,
    poiseDamage: 26,
  },
  'Z-03': {
    flightSpeedArena: 340,
    launchSpeedArena: 340,
    launchVyArena: -125,
    gravityArena: 390,
    orbRadiusArena: 22,
    blastRadiusArena: 72,
    durationSec: 1.15,
    tickIntervalSec: 0.24,
    baseDamage: 36,
    baseDamagePerTick: 36,
    poiseDamage: 45,
  },
  'Z-04': {
    forwardOffsetArena: 92,
    rxArena: 104,
    ryArena: 64,
    durationSec: 2.2,
    tickIntervalSec: 0.26,
    baseDamage: 14,
    baseDamagePerTick: 14,
    poiseDamage: 16,
  },
} as const;

export function computeMortarLaunchVelocity(aimAngle: number): { vx: number; vy: number } {
  const speed = BREATH_HITBOX_SPEC['Z-03'].launchSpeedArena;
  const horizontalBias = Math.abs(Math.cos(aimAngle));
  return {
    vx: Math.cos(aimAngle) * speed,
    vy: Math.sin(aimAngle) * speed - 95 * horizontalBias,
  };
}

export const RELIC_HITBOX_SPEC = {
  'LH-01': {
    radiusArena: 58,
    halfAngleRad: 1.15,
    durationSec: 1.6,
    contactDamage: 24,
    baseDamage: 24,
    poiseDamage: 38,
  },
  'LH-02': {
    orbitRxArena: 54,
    orbitRyArena: 42,
    orbHitRadiusArena: 26,
    angularSpeed: 5.0,
    durationSec: 5.0,
    contactDamage: 16,
    baseDamage: 16,
    poiseDamage: 18,
  },
  'LH-03': {
    forwardOffsetArena: 144,
    halfWidthArena: 36,
    durationSec: 0.85,
    tickIntervalSec: 0.22,
    baseDamage: 30,
    poiseDamage: 32,
  },
  'LH-04': {
    speedArena: 580,
    speedArenaPerSec: 580,
    arenaRange: 720,
    hitRadiusArena: 24,
    durationSec: 1.4,
    baseDamage: 34,
    poiseDamage: 30,
  },
} as const;

// ============================================================================
// 2. ELEMENTAL AFFINITY, STATUS & COMBAT DAMAGE MATH
// ============================================================================

export type CombatStatusKind =
  | 'BURN'
  | 'CHILL'
  | 'STUN'
  | 'SUPER_STUN'
  | 'CORRODE'
  | 'DRAIN_FOCUS'
  | 'SILVER_BANE';

export type DragonElementAffinity = 'IMMUNE' | 'RESIST' | 'NEUTRAL' | 'WEAK';

export function colorSlotToStatusKind(colorId: ColorSlotId): CombatStatusKind {
  switch (colorId) {
    case 'Y-C01':
    case 'Y-M03':
    case 'Y-M04':
      return 'BURN';
    case 'Y-C02':
      return 'CHILL';
    case 'Y-C03':
      return 'STUN';
    case 'Y-C04':
      return 'CORRODE';
    case 'Y-R01':
    case 'Y-P01':
      return 'SILVER_BANE';
    case 'Y-R02':
    case 'Y-M01':
    case 'Y-P02':
      return 'DRAIN_FOCUS';
    case 'Y-R03':
    case 'Y-M02':
      return 'STUN';
    case 'Y-R04':
      return 'CHILL';
    default:
      return 'BURN';
  }
}

export function gemElementToStatusKind(element: GemElement | string): CombatStatusKind {
  switch (element) {
    case 'Fire':
      return 'BURN';
    case 'Frost':
      return 'CHILL';
    case 'Lightning':
      return 'STUN';
    case 'Venom':
      return 'CORRODE';
    case 'Holy':
      return 'SILVER_BANE';
    case 'Dark':
    case 'Bone':
      return 'DRAIN_FOCUS';
    case 'Arcane':
    case 'Void':
      return 'STUN';
    case 'Ghost':
      return 'CHILL';
    default:
      return 'BURN';
  }
}

function normalizeElementKey(color?: ColorSlotId, element?: GemElement | string): string {
  if (color) {
    return COLOR_CATALOG[color]?.element ?? 'Fire';
  }
  return element ?? 'Fire';
}

export function evaluateElementalAffinity(
  incomingElement: string,
  defenderColor: ColorSlotId,
  defenderSecondaryColor?: ColorSlotId
): {
  affinity: DragonElementAffinity;
  damageMult: number;
  isImmune: boolean;
  isResisted: boolean;
  isSuperEffective: boolean;
} {
  const defPrimary = COLOR_CATALOG[defenderColor]?.element ?? 'Fire';
  const defSecond = defenderSecondaryColor ? COLOR_CATALOG[defenderSecondaryColor]?.element : null;

  if (incomingElement === defPrimary || (defSecond && incomingElement === defSecond)) {
    return {
      affinity: 'IMMUNE',
      damageMult: 0,
      isImmune: true,
      isResisted: false,
      isSuperEffective: false,
    };
  }

  // Classic oppositions
  const isWeak =
    (incomingElement === 'Fire' && defPrimary === 'Frost') ||
    (incomingElement === 'Frost' && defPrimary === 'Fire') ||
    (incomingElement === 'Holy' &&
      (defPrimary === 'Dark' || defPrimary === 'Ghost' || defPrimary === 'Bone' || defenderColor === 'Y-P02')) ||
    (incomingElement === 'Dark' && (defPrimary === 'Holy' || defenderColor === 'Y-P01')) ||
    (incomingElement === 'Lightning' && defPrimary === 'Metal') ||
    (incomingElement === 'Venom' && defPrimary === 'Metal');

  if (isWeak) {
    return {
      affinity: 'WEAK',
      damageMult: 1.55,
      isImmune: false,
      isResisted: false,
      isSuperEffective: true,
    };
  }

  const isResist =
    (defenderColor === 'Y-M01' && (incomingElement === 'Venom' || incomingElement === 'Fire')) ||
    (defenderColor === 'Y-M03' && incomingElement === 'Fire');

  if (isResist) {
    return {
      affinity: 'RESIST',
      damageMult: 0.4,
      isImmune: false,
      isResisted: true,
      isSuperEffective: false,
    };
  }

  return {
    affinity: 'NEUTRAL',
    damageMult: 1.0,
    isImmune: false,
    isResisted: false,
    isSuperEffective: false,
  };
}

export function calculateElementalCombatDamage(params: {
  baseDamage: number;
  attackerLevel?: number;
  attackerColor?: ColorSlotId;
  attackColor?: ColorSlotId;
  attackerElement?: GemElement | string;
  attackElement?: GemElement | string;
  defenderColor: ColorSlotId;
  defenderSecondaryColor?: ColorSlotId;
  defenderLoadout?: RiderLoadout | null;
  defenderArmour?: ArmourSlotId | null;
  defenderArmourMaterial?: MaterialSlotId | null;
  defenderHelmetMaterial?: MaterialSlotId | null;
}): {
  finalDamage: number;
  poiseDamage: number;
  focusGainDefender: number;
  focusDeltaDefender: number;
  statusApplied: CombatStatusKind | undefined;
  isCritOpposition: boolean;
  isSuperEffective: boolean;
  isImmune: boolean;
  isResisted: boolean;
  affinity: DragonElementAffinity;
} {
  const {
    baseDamage,
    attackerLevel = 1,
    defenderColor,
    defenderSecondaryColor,
    defenderLoadout,
  } = params;

  const attackerColor = params.attackerColor ?? params.attackColor;
  const attackerElement = params.attackerElement ?? params.attackElement;
  const defenderArmour = params.defenderArmour ?? defenderLoadout?.armour ?? null;
  const defenderArmourMaterial =
    params.defenderArmourMaterial ?? defenderLoadout?.armourMaterial ?? null;
  const defenderHelmetMaterial =
    params.defenderHelmetMaterial ?? defenderLoadout?.helmetMaterial ?? null;

  const incomingKey = normalizeElementKey(attackerColor, attackerElement);
  const affinityEval = evaluateElementalAffinity(
    incomingKey,
    defenderColor,
    defenderSecondaryColor
  );

  if (affinityEval.isImmune) {
    return {
      finalDamage: 0,
      poiseDamage: 0,
      focusGainDefender: 0,
      focusDeltaDefender: 0,
      statusApplied: undefined,
      isCritOpposition: false,
      isSuperEffective: false,
      isImmune: true,
      isResisted: false,
      affinity: 'IMMUNE',
    };
  }

  const levelScale = 1 + Math.max(0, attackerLevel - 1) * 0.06;
  let mult = levelScale * affinityEval.damageMult;
  let isCritOpposition = affinityEval.isSuperEffective;
  let statusApplied: CombatStatusKind | undefined = affinityEval.isResisted
    ? undefined
    : attackerColor
    ? colorSlotToStatusKind(attackerColor)
    : attackerElement
    ? gemElementToStatusKind(attackerElement)
    : 'BURN';

  const isDarkAttack =
    attackerColor === 'Y-R02' || attackerColor === 'Y-P02' || attackerElement === 'Dark';
  const isLightningAttack = attackerColor === 'Y-C03' || attackerElement === 'Lightning';
  const isVenomAttack = attackerColor === 'Y-C04' || attackerElement === 'Venom';

  const hasGoldGear =
    defenderArmourMaterial === 'MAT-03' || defenderHelmetMaterial === 'MAT-03';
  const hasDragonBoneGear =
    defenderArmourMaterial === 'MAT-04' && defenderHelmetMaterial === 'MAT-04';

  if (isLightningAttack) {
    if (hasGoldGear) {
      mult *= 1.35;
      statusApplied = 'SUPER_STUN';
      isCritOpposition = true;
    } else if (hasDragonBoneGear) {
      mult *= 0.75;
      statusApplied = undefined;
    }
  }

  if (isVenomAttack && hasDragonBoneGear) {
    mult *= 0.75;
    statusApplied = undefined;
  }

  let focusGainDefender = 0;
  let focusDeltaDefender = isDarkAttack ? -8 : 0;
  if (defenderArmour === 'A-04') {
    mult *= 0.7;
    focusGainDefender = 12;
    focusDeltaDefender = 12;
  }

  const finalDamage = Math.max(1, Math.round(baseDamage * mult));
  const poiseDamage = Math.round(
    finalDamage * (isVenomAttack && statusApplied === 'CORRODE' ? 1.35 : 0.85)
  );

  return {
    finalDamage,
    poiseDamage,
    focusGainDefender,
    focusDeltaDefender,
    statusApplied,
    isCritOpposition,
    isSuperEffective: isCritOpposition,
    isImmune: false,
    isResisted: affinityEval.isResisted,
    affinity: affinityEval.affinity,
  };
}

// ============================================================================
// 3. GEOMETRIC HITBOX EVALUATORS
// ============================================================================

export function wrapDeltaX(fromX: number, toX: number, arenaWidth = 1200): number {
  let dx = toX - fromX;
  if (dx > arenaWidth / 2) dx -= arenaWidth;
  if (dx < -arenaWidth / 2) dx += arenaWidth;
  return dx;
}

export function evaluateBreathWeaponHitbox(params: {
  headSlot: HeadSlotId;
  originX: number;
  originY: number;
  aimAngle: number;
  targetX: number;
  targetY: number;
  targetRadius?: number;
  beamEffectiveLengthArena?: number;
  mortarCurrentX?: number;
  mortarCurrentY?: number;
  mortarDetonated?: boolean;
  arenaWidth?: number;
}): boolean {
  const {
    headSlot,
    originX,
    originY,
    aimAngle,
    targetX,
    targetY,
    targetRadius = 24,
    beamEffectiveLengthArena,
    mortarCurrentX,
    mortarCurrentY,
    mortarDetonated = false,
    arenaWidth = 1200,
  } = params;

  if (headSlot === 'Z-01') {
    const spec = BREATH_HITBOX_SPEC['Z-01'];
    const dx = wrapDeltaX(originX, targetX, arenaWidth);
    const dy = targetY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > spec.arenaRange + targetRadius) return false;
    if (dist <= targetRadius * 0.85) return true;
    const angleToTarget = Math.atan2(dy, dx);
    let diff = angleToTarget - aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const angularSlack = Math.atan2(targetRadius, Math.max(12, dist));
    return Math.abs(diff) <= spec.halfAngleRad + angularSlack;
  }

  if (headSlot === 'Z-02') {
    const spec = BREATH_HITBOX_SPEC['Z-02'];
    const maxLen = beamEffectiveLengthArena ?? spec.arenaRange;
    const dirX = Math.cos(aimAngle);
    const dirY = Math.sin(aimAngle);
    const steps = Math.ceil(maxLen / 16);
    for (let s = 0; s <= steps; s++) {
      const distAlong = Math.min(maxLen, s * 16);
      const bx = (((originX + dirX * distAlong) % arenaWidth) + arenaWidth) % arenaWidth;
      const by = originY + dirY * distAlong;
      const dx = wrapDeltaX(bx, targetX, arenaWidth);
      const dy = targetY - by;
      if (Math.hypot(dx, dy) <= spec.arenaHalfWidth + targetRadius) {
        return true;
      }
    }
    return false;
  }

  if (headSlot === 'Z-03') {
    const spec = BREATH_HITBOX_SPEC['Z-03'];
    const mx = mortarCurrentX ?? originX;
    const my = mortarCurrentY ?? originY;
    const dx = wrapDeltaX(mx, targetX, arenaWidth);
    const dy = targetY - my;
    const hitR = mortarDetonated ? spec.blastRadiusArena : spec.orbRadiusArena;
    return Math.hypot(dx, dy) <= hitR + targetRadius;
  }

  const spec = BREATH_HITBOX_SPEC['Z-04'];
  const cloudCx =
    (((originX + Math.cos(aimAngle) * spec.forwardOffsetArena) % arenaWidth) + arenaWidth) %
    arenaWidth;
  const cloudCy = originY + Math.sin(aimAngle) * spec.forwardOffsetArena;
  const dx = wrapDeltaX(cloudCx, targetX, arenaWidth);
  const dy = targetY - cloudCy;
  const rx = spec.rxArena + targetRadius;
  const ry = spec.ryArena + targetRadius;
  return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1.0;
}

export function evaluateRelicAbilityHitbox(params: {
  form: LeftHandFormId;
  originX: number;
  originY: number;
  facing: 1 | -1;
  dragonScale?: number;
  animTime: number;
  targetX: number;
  targetY: number;
  targetRadius?: number;
  pillarTopY?: number;
  pillarBottomY?: number;
  javelinCurrentX?: number;
  javelinCurrentY?: number;
  arenaWidth?: number;
}): boolean {
  const {
    form,
    originX,
    originY,
    facing,
    dragonScale = 1,
    animTime,
    targetX,
    targetY,
    targetRadius = 24,
    pillarTopY = 16,
    pillarBottomY = 636,
    javelinCurrentX,
    javelinCurrentY,
    arenaWidth = 1200,
  } = params;

  if (form === 'LH-01') {
    const spec = RELIC_HITBOX_SPEC['LH-01'];
    const dx = wrapDeltaX(originX, targetX, arenaWidth);
    const dy = targetY - originY;
    const dist = Math.hypot(dx, dy);
    if (dist > spec.radiusArena * Math.max(0.85, dragonScale) + targetRadius) return false;
    return facing === 1 ? dx >= -12 : dx <= 12;
  }

  if (form === 'LH-02') {
    const spec = RELIC_HITBOX_SPEC['LH-02'];
    const scaleMult = Math.max(0.85, dragonScale);
    for (let s = 0; s < 3; s++) {
      const ang = animTime * spec.angularSpeed + (s * Math.PI * 2) / 3;
      const ox =
        (((originX + Math.cos(ang) * spec.orbitRxArena * scaleMult) % arenaWidth) + arenaWidth) %
        arenaWidth;
      const oy = originY + Math.sin(ang) * spec.orbitRyArena * scaleMult;
      const dx = wrapDeltaX(ox, targetX, arenaWidth);
      const dy = targetY - oy;
      if (Math.hypot(dx, dy) <= spec.orbHitRadiusArena + targetRadius * 0.7) {
        return true;
      }
    }
    return false;
  }

  if (form === 'LH-03') {
    const spec = RELIC_HITBOX_SPEC['LH-03'];
    const colX =
      (((originX + facing * spec.forwardOffsetArena) % arenaWidth) + arenaWidth) % arenaWidth;
    const dx = Math.abs(wrapDeltaX(colX, targetX, arenaWidth));
    if (dx > spec.halfWidthArena + targetRadius) return false;
    return targetY + targetRadius >= pillarTopY && targetY - targetRadius <= pillarBottomY;
  }

  const spec = RELIC_HITBOX_SPEC['LH-04'];
  const jx = javelinCurrentX ?? originX + facing * 36;
  const jy = javelinCurrentY ?? originY;
  const dx = wrapDeltaX(jx, targetX, arenaWidth);
  const dy = targetY - jy;
  return Math.hypot(dx, dy) <= spec.hitRadiusArena + targetRadius;
}

// ============================================================================
// 4. VECTOR ARENA BACKDROP, LEDGES & ANIMATED HAZARD FLOOR
// ============================================================================

const BIOME_VECTOR_PALETTE: Record<
  EnvironmentId,
  {
    skyTop: string;
    skyMid: string;
    skyBot: string;
    mountainFar: string;
    mountainNear: string;
    cloudFill: string;
    ledgeTop: string;
    ledgeBody: string;
    ledgeInk: string;
    hazardTop: string;
    hazardDeep: string;
    accent: string;
  }
> = {
  'ENV-01': {
    skyTop: '#2b1322',
    skyMid: '#7c2d12',
    skyBot: '#f97316',
    mountainFar: '#451a1b',
    mountainNear: '#291517',
    cloudFill: 'rgba(253, 186, 116, 0.22)',
    ledgeTop: '#fb923c',
    ledgeBody: '#44403c',
    ledgeInk: '#1c1917',
    hazardTop: '#facc15',
    hazardDeep: '#dc2626',
    accent: '#fdba74',
  },
  'ENV-02': {
    skyTop: '#0c4a6e',
    skyMid: '#38bdf8',
    skyBot: '#e0f2fe',
    mountainFar: '#7dd3fc',
    mountainNear: '#0284c7',
    cloudFill: 'rgba(255, 255, 255, 0.65)',
    ledgeTop: '#ffffff',
    ledgeBody: '#7dd3fc',
    ledgeInk: '#0c4a6e',
    hazardTop: '#bae6fd',
    hazardDeep: '#0369a1',
    accent: '#e0f2fe',
  },
  'ENV-03': {
    skyTop: '#1e1b4b',
    skyMid: '#4338ca',
    skyBot: '#818cf8',
    mountainFar: '#312e81',
    mountainNear: '#1e293b',
    cloudFill: 'rgba(224, 231, 255, 0.28)',
    ledgeTop: '#cbd5e1',
    ledgeBody: '#475569',
    ledgeInk: '#0f172a',
    hazardTop: '#fde047',
    hazardDeep: '#312e81',
    accent: '#fef08a',
  },
  'ENV-04': {
    skyTop: '#064e3b',
    skyMid: '#15803d',
    skyBot: '#86efac',
    mountainFar: '#166534',
    mountainNear: '#14532d',
    cloudFill: 'rgba(187, 247, 208, 0.25)',
    ledgeTop: '#84cc16',
    ledgeBody: '#713f12',
    ledgeInk: '#1a2e05',
    hazardTop: '#bef264',
    hazardDeep: '#3f6212',
    accent: '#a3e635',
  },
  'ENV-05': {
    skyTop: '#1d8cf8',
    skyMid: '#5ecbff',
    skyBot: '#dcf4ff',
    mountainFar: '#7cb8e8',
    mountainNear: '#4d9b58',
    cloudFill: 'rgba(255, 255, 255, 0.85)',
    ledgeTop: '#65c449',
    ledgeBody: '#a16207',
    ledgeInk: '#2f1c0b',
    hazardTop: '#4ade80',
    hazardDeep: '#15803d',
    accent: '#fef08a',
  },
  'ENV-06': {
    skyTop: '#0f172a',
    skyMid: '#134e4a',
    skyBot: '#2dd4bf',
    mountainFar: '#1e293b',
    mountainNear: '#0f172a',
    cloudFill: 'rgba(153, 246, 228, 0.2)',
    ledgeTop: '#f5f5f4',
    ledgeBody: '#a8a29e',
    ledgeInk: '#1c1917',
    hazardTop: '#5eead4',
    hazardDeep: '#115e59',
    accent: '#99f6e4',
  },
  'ENV-P01': {
    skyTop: '#2563eb',
    skyMid: '#60a5fa',
    skyBot: '#fef3c7',
    mountainFar: '#fde68a',
    mountainNear: '#fef9c3',
    cloudFill: 'rgba(255, 255, 255, 0.9)',
    ledgeTop: '#ffffff',
    ledgeBody: '#fde047',
    ledgeInk: '#854d0e',
    hazardTop: '#ffffff',
    hazardDeep: '#facc15',
    accent: '#fef08a',
  },
  'ENV-P02': {
    skyTop: '#18050a',
    skyMid: '#7f1d1d',
    skyBot: '#e11d48',
    mountainFar: '#450a0a',
    mountainNear: '#1c070b',
    cloudFill: 'rgba(251, 113, 133, 0.2)',
    ledgeTop: '#fb7185',
    ledgeBody: '#27272a',
    ledgeInk: '#09090b',
    hazardTop: '#fb923c',
    hazardDeep: '#9f1239',
    accent: '#fda4af',
  },
};

export function drawVectorArenaBackdrop(
  ctx: CanvasRenderingContext2D,
  envId: EnvironmentId,
  width: number,
  height: number,
  animTime: number,
  scrollOffsetPx = 0
) {
  const pal = BIOME_VECTOR_PALETTE[envId] ?? BIOME_VECTOR_PALETTE['ENV-05'];

  // 1. Vibrant Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.55, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Stylized Sun / Moon / Celestial Disc
  ctx.save();
  const sunX = width * 0.78;
  const sunY = height * 0.2;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 120);
  sunGrad.addColorStop(0, 'rgba(255,255,255,0.9)');
  sunGrad.addColorStop(0.32, `${pal.accent}99`);
  sunGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Drifting Illustrated Clouds (PvZ / Angry Birds puffy layered arcs)
  ctx.fillStyle = pal.cloudFill;
  for (let i = 0; i < 6; i++) {
    const cx =
      (((i * 235 - animTime * (12 + (i % 3) * 5) - scrollOffsetPx * 0.15) % (width + 240)) +
        (width + 240)) %
        (width + 240) -
      120;
    const cy = 62 + (i % 3) * 56;
    const cw = 52 + (i % 2) * 26;
    ctx.beginPath();
    ctx.arc(cx, cy, cw * 0.42, 0, Math.PI * 2);
    ctx.arc(cx + cw * 0.4, cy - 8, cw * 0.5, 0, Math.PI * 2);
    ctx.arc(cx + cw * 0.85, cy, cw * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Far Parallax Mountain Peaks
  ctx.fillStyle = pal.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, height);
  const farShift = (scrollOffsetPx * 0.2) % 300;
  for (let mx = -300; mx <= width + 300; mx += 150) {
    const px = mx - farShift;
    const peakY = height * 0.58 + Math.sin(mx * 0.017) * 55;
    ctx.lineTo(px + 75, peakY);
    ctx.lineTo(px + 150, height * 0.78);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // 5. Near Rolling Hills / Spires
  ctx.fillStyle = pal.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, height);
  const nearShift = (scrollOffsetPx * 0.42) % 240;
  for (let hx = -240; hx <= width + 240; hx += 120) {
    const px = hx - nearShift;
    const hillY = height * 0.74 + Math.cos(hx * 0.022) * 38;
    ctx.quadraticCurveTo(px + 60, hillY - 36, px + 120, height * 0.86);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

export function drawVectorLedge(
  ctx: CanvasRenderingContext2D,
  ledge: ArenaLedgeRect,
  envId: EnvironmentId,
  cracked = false
) {
  const pal = BIOME_VECTOR_PALETTE[envId] ?? BIOME_VECTOR_PALETTE['ENV-05'];

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Drop shadow beneath ledge
  ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
  ctx.beginPath();
  ctx.roundRect(ledge.x + 3, ledge.y + 6, ledge.w, ledge.h, 10);
  ctx.fill();

  // Main beveled ledge body
  ctx.fillStyle = pal.ledgeBody;
  ctx.strokeStyle = pal.ledgeInk;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(ledge.x, ledge.y, ledge.w, ledge.h, 10);
  ctx.fill();
  ctx.stroke();

  // Illustrated Top Cap (Grass turf, Snow crust, Magma rim, Golden clouds)
  ctx.fillStyle = pal.ledgeTop;
  ctx.beginPath();
  ctx.roundRect(ledge.x + 2, ledge.y + 1, ledge.w - 4, Math.min(10, ledge.h * 0.46), [8, 8, 4, 4]);
  ctx.fill();

  // Glossy edge highlight
  ctx.fillStyle = 'rgba(255,255,255,0.32)';
  ctx.fillRect(ledge.x + 12, ledge.y + 3, Math.max(10, ledge.w - 24), 2.5);

  // Subtle stone/brick or crack detail lines
  ctx.strokeStyle = pal.ledgeInk;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.35;
  for (let bx = ledge.x + 34; bx < ledge.x + ledge.w - 20; bx += 42) {
    ctx.beginPath();
    ctx.moveTo(bx, ledge.y + 9);
    ctx.lineTo(bx, ledge.y + ledge.h - 2);
    ctx.stroke();
  }

  if (cracked) {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    const cx = ledge.x + ledge.w * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - 10, ledge.y + 2);
    ctx.lineTo(cx - 2, ledge.y + ledge.h * 0.5);
    ctx.lineTo(cx + 8, ledge.y + ledge.h - 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawVectorHazardFloor(
  ctx: CanvasRenderingContext2D,
  envId: EnvironmentId,
  width: number,
  height: number,
  animTime: number
) {
  const pal = BIOME_VECTOR_PALETTE[envId] ?? BIOME_VECTOR_PALETTE['ENV-05'];
  const floorTop = height - 38;

  ctx.save();
  const grad = ctx.createLinearGradient(0, floorTop, 0, height);
  grad.addColorStop(0, pal.hazardTop);
  grad.addColorStop(0.4, pal.hazardDeep);
  grad.addColorStop(1, pal.ledgeInk);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, floorTop);
  for (let x = 0; x <= width; x += 28) {
    const wave = Math.sin(x * 0.03 + animTime * 3.8) * 4.5;
    ctx.lineTo(x, floorTop + wave);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Bold cartoon shoreline / crest stroke
  ctx.strokeStyle = pal.ledgeInk;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= width; x += 28) {
    const wave = Math.sin(x * 0.03 + animTime * 3.8) * 4.5;
    if (x === 0) ctx.moveTo(x, floorTop + wave);
    else ctx.lineTo(x, floorTop + wave);
  }
  ctx.stroke();

  // Rising bubbles / sparkles along bottom hazard
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let b = 0; b < 14; b++) {
    const bx = ((b * 93 + animTime * 18) % width);
    const phase = (animTime * 1.4 + b * 0.37) % 1;
    const by = floorTop + 14 - phase * 22;
    const br = (1 - phase) * 4.5 + 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// 5. VECTOR BREATH WEAPON, RELIC, WARBOW & WARHAMMER RENDERERS
// ============================================================================

export function drawVectorBreathEffect(params: {
  ctx: CanvasRenderingContext2D;
  headSlot: HeadSlotId;
  colorSlot: ColorSlotId;
  secondaryColor?: ColorSlotId;
  originX: number;
  originY: number;
  aimAngle: number;
  age: number;
  maxAge: number;
  mortarX?: number;
  mortarY?: number;
  mortarDetonated?: boolean;
  beamLength?: number;
  arenaW: number;
}) {
  const {
    ctx,
    headSlot,
    colorSlot,
    secondaryColor,
    originX,
    originY,
    aimAngle,
    age,
    maxAge,
    mortarX,
    mortarY,
    mortarDetonated,
    beamLength,
    arenaW,
  } = params;

  const c = COLOR_CATALOG[colorSlot] ?? COLOR_CATALOG['Y-C01'];
  const c2 = secondaryColor ? COLOR_CATALOG[secondaryColor] : c;
  const u = Math.min(1, age / Math.max(0.01, maxAge));
  const fade = u < 0.8 ? 1 : Math.max(0, (1 - u) / 0.2);

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (headSlot === 'Z-01') {
    // Wide-Angle Elemental Cone with rolling puffs & sparks
    const range = BREATH_HITBOX_SPEC['Z-01'].arenaRange * Math.min(1, u * 4.5 + 0.2);
    const spread = BREATH_HITBOX_SPEC['Z-01'].halfAngleRad;
    ctx.translate(originX, originY);
    ctx.rotate(aimAngle);

    const grad = ctx.createLinearGradient(0, 0, range, 0);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, c.highlightHex);
    grad.addColorStop(0.7, c.primaryHex);
    grad.addColorStop(1, `${c2.primaryHex}00`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, range, -spread, spread);
    ctx.closePath();
    ctx.fill();

    // Animated elemental billows inside cone
    for (let i = 0; i < 9; i++) {
      const t = ((age * 3.5 + i * 0.14) % 1);
      const px = 16 + t * (range - 20);
      const py = Math.sin(i * 2.1 + age * 12) * px * Math.tan(spread) * 0.72;
      const pr = (7 + t * 18) * (1 - t * 0.3);
      ctx.fillStyle = i % 2 === 0 ? c.highlightHex : c2.accentHex;
      ctx.globalAlpha = fade * (0.85 - t * 0.55);
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (headSlot === 'Z-02') {
    // Piercing Focused Beam (with screen-wrap support)
    const len = beamLength ?? BREATH_HITBOX_SPEC['Z-02'].arenaRange;
    const pulse = 1 + Math.sin(age * 42) * 0.22;
    const drawSegment = (sx: number, sy: number, ex: number, ey: number) => {
      ctx.strokeStyle = c.primaryHex;
      ctx.lineWidth = 26 * pulse;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = c.highlightHex;
      ctx.lineWidth = 14 * pulse;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6 * pulse;
      ctx.stroke();
    };

    const ex = originX + Math.cos(aimAngle) * len;
    const ey = originY + Math.sin(aimAngle) * len;
    drawSegment(originX, originY, ex, ey);
    if (ex > arenaW) {
      drawSegment(originX - arenaW, originY, ex - arenaW, ey);
    } else if (ex < 0) {
      drawSegment(originX + arenaW, originY, ex + arenaW, ey);
    }
  } else if (headSlot === 'Z-03') {
    // Arcing Mortar Orb / Detonation Blast
    const mx = mortarX ?? originX;
    const my = mortarY ?? originY;
    if (mortarDetonated) {
      const blastR = BREATH_HITBOX_SPEC['Z-03'].blastRadiusArena * (0.55 + u * 0.6);
      const bGrad = ctx.createRadialGradient(mx, my, 4, mx, my, blastR);
      bGrad.addColorStop(0, '#ffffff');
      bGrad.addColorStop(0.35, c.highlightHex);
      bGrad.addColorStop(0.75, `${c.primaryHex}cc`);
      bGrad.addColorStop(1, `${c.primaryHex}00`);
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(mx, my, blastR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(mx, my, blastR * 0.82, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const orbR = 17 + Math.sin(age * 28) * 2.5;
      const oGrad = ctx.createRadialGradient(mx - 4, my - 4, 2, mx, my, orbR);
      oGrad.addColorStop(0, '#ffffff');
      oGrad.addColorStop(0.45, c.highlightHex);
      oGrad.addColorStop(1, c.primaryHex);
      ctx.fillStyle = oGrad;
      ctx.strokeStyle = c.outlineHex;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(mx, my, orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Z-04 Lingering Billowing Elemental Cloud
    const spec = BREATH_HITBOX_SPEC['Z-04'];
    const cx =
      (((originX + Math.cos(aimAngle) * spec.forwardOffsetArena) % arenaW) + arenaW) % arenaW;
    const cy = originY + Math.sin(aimAngle) * spec.forwardOffsetArena;
    const expand = Math.min(1, u * 3.5 + 0.3);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + age * 0.9;
      const px = cx + Math.cos(a) * spec.rxArena * 0.45 * expand;
      const py = cy + Math.sin(a) * spec.ryArena * 0.45 * expand;
      const pr = (30 + (i % 3) * 10) * expand;
      const cGrad = ctx.createRadialGradient(px, py, 3, px, py, pr);
      cGrad.addColorStop(0, i % 2 === 0 ? c.highlightHex : c2.accentHex);
      cGrad.addColorStop(0.65, `${c.primaryHex}aa`);
      cGrad.addColorStop(1, `${c.primaryHex}00`);
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawVectorRelicEffect(params: {
  ctx: CanvasRenderingContext2D;
  form: LeftHandFormId;
  element: GemElement;
  originX: number;
  originY: number;
  facing: 1 | -1;
  dragonScale: number;
  animTime: number;
  age: number;
  maxAge: number;
  pillarTopY?: number;
  pillarBottomY?: number;
  javelinX?: number;
  javelinY?: number;
  arenaW: number;
}) {
  const {
    ctx,
    form,
    element,
    originX,
    originY,
    facing,
    dragonScale,
    animTime,
    age,
    maxAge,
    pillarTopY = 20,
    pillarBottomY = 636,
    javelinX,
    javelinY,
    arenaW,
  } = params;

  const col = getGemElementHex(element);
  const fade = Math.max(0, 1 - Math.max(0, age / maxAge - 0.8) * 5);

  ctx.save();
  ctx.globalAlpha = fade;

  if (form === 'LH-01') {
    const r = RELIC_HITBOX_SPEC['LH-01'].radiusArena * Math.max(0.85, dragonScale);
    ctx.strokeStyle = col;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(originX, originY, r, facing === 1 ? -1.2 : Math.PI - 1.2, facing === 1 ? 1.2 : Math.PI + 1.2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else if (form === 'LH-02') {
    const spec = RELIC_HITBOX_SPEC['LH-02'];
    const mult = Math.max(0.85, dragonScale);
    for (let s = 0; s < 3; s++) {
      const ang = animTime * spec.angularSpeed + (s * Math.PI * 2) / 3;
      const ox =
        (((originX + Math.cos(ang) * spec.orbitRxArena * mult) % arenaW) + arenaW) % arenaW;
      const oy = originY + Math.sin(ang) * spec.orbitRyArena * mult;
      const g = ctx.createRadialGradient(ox - 3, oy - 3, 2, ox, oy, 15);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, col);
      g.addColorStop(1, `${col}22`);
      ctx.fillStyle = g;
      ctx.strokeStyle = '#1b1428';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ox, oy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (form === 'LH-03') {
    const spec = RELIC_HITBOX_SPEC['LH-03'];
    const colX = (((originX + facing * spec.forwardOffsetArena) % arenaW) + arenaW) % arenaW;
    const w = spec.halfWidthArena * 2;
    const pGrad = ctx.createLinearGradient(colX - w * 0.5, 0, colX + w * 0.5, 0);
    pGrad.addColorStop(0, `${col}00`);
    pGrad.addColorStop(0.25, `${col}cc`);
    pGrad.addColorStop(0.5, '#ffffff');
    pGrad.addColorStop(0.75, `${col}cc`);
    pGrad.addColorStop(1, `${col}00`);
    ctx.fillStyle = pGrad;
    ctx.fillRect(colX - w * 0.5, pillarTopY, w, pillarBottomY - pillarTopY);
  } else {
    const jx = javelinX ?? originX + facing * 36;
    const jy = javelinY ?? originY;
    ctx.save();
    ctx.translate(jx, jy);
    ctx.scale(facing, 1);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#1b1428';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, -3);
    ctx.lineTo(14, -4);
    ctx.lineTo(28, 0);
    ctx.lineTo(14, 4);
    ctx.lineTo(-26, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(20, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawVectorBowArrows(
  ctx: CanvasRenderingContext2D,
  bow: BowState,
  material: MaterialSlotId
) {
  if (bow.arrows.length === 0) return;
  const tipHex =
    material === 'MAT-01'
      ? '#fbbf24'
      : material === 'MAT-03'
      ? '#fef08a'
      : material === 'MAT-04'
      ? '#ffffff'
      : '#e2e8f0';

  for (const arrow of bow.arrows) {
    ctx.save();
    ctx.translate(arrow.x, arrow.y);
    ctx.rotate(arrow.angle);

    // Motion swoosh trail
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.lineTo(-8, 0);
    ctx.stroke();

    // Wooden shaft
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();

    // Fletching feathers
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-12, -4);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 4);
    ctx.closePath();
    ctx.fill();

    // Metallic arrowhead
    ctx.fillStyle = tipHex;
    ctx.strokeStyle = '#1b1428';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -4);
    ctx.lineTo(15, 0);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

export function drawVectorWarhammer(
  ctx: CanvasRenderingContext2D,
  hammer: WarhammerState,
  anchorX: number,
  anchorY: number,
  material: MaterialSlotId
) {
  if (hammer.phase === 'IDLE') return;

  const headColor =
    material === 'MAT-01'
      ? '#d97706'
      : material === 'MAT-03'
      ? '#facc15'
      : material === 'MAT-04'
      ? '#f5f0e1'
      : '#cbd5e1';

  ctx.save();
  // Spinning 360° golden motion arc
  if (hammer.phase === 'SPINNING_360') {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(
      anchorX,
      anchorY,
      WARHAMMER_SPIN_RADIUS,
      0,
      hammer.spinProgress * Math.PI * 2 * hammer.facingAtLaunch,
      hammer.facingAtLaunch < 0
    );
    ctx.stroke();
  }

  // Spinning hammer body
  ctx.translate(hammer.x, hammer.y);
  ctx.rotate(hammer.spinAngle);

  // Spin blur ring
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.stroke();

  // Handle
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(8, 0);
  ctx.stroke();

  // Maul head
  ctx.fillStyle = headColor;
  ctx.strokeStyle = '#1b1428';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(4, -12, 13, 24, 3);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// ============================================================================
// 6. VECTOR ARENA PICKUPS (SHEEP, ROAST LAMB, GEMS, METALS, ROYALS, CROWNS, EGGS)
// ============================================================================

export function drawVectorPickup(
  ctx: CanvasRenderingContext2D,
  pk: PhysicalPickupBody,
  animTime: number
) {
  ctx.save();
  ctx.translate(pk.x, pk.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const item = pk.item;

  if (item.kind === 'SHEEP') {
    ctx.scale(pk.facing, 1);
    const bounce = Math.abs(Math.sin(pk.hopPhase * 5)) * 2.5;
    ctx.translate(0, -bounce);

    // Legs
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 3.5;
    const legSwing = Math.sin(pk.hopPhase * 9) * 3;
    ctx.beginPath();
    ctx.moveTo(-7, 6);
    ctx.lineTo(-7 - legSwing, 15);
    ctx.moveTo(5, 6);
    ctx.lineTo(5 + legSwing, 15);
    ctx.stroke();

    // Fluffy wool cloud body (super charming PvZ/Angry Birds style!)
    ctx.fillStyle = '#fafaf9';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(-7, 0, 8.5, 0, Math.PI * 2);
    ctx.arc(0, -3, 9.5, 0, Math.PI * 2);
    ctx.arc(7, 0, 8, 0, Math.PI * 2);
    ctx.arc(0, 4, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Clean inner wool blend
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute sheep face & ears
    ctx.fillStyle = '#44403c';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(12, 1, 6.2, 5.2, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wide cute eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(13.5, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(14.3, 0, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'ROAST_LAMB') {
    // Steaming sizzling golden Roast Lamb haunch!
    ctx.fillStyle = '#f5f5f4';
    ctx.strokeStyle = '#292524';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(6, -3, 12, 6, 3);
    ctx.fill();
    ctx.stroke();

    const meatGrad = ctx.createRadialGradient(-4, -3, 2, -2, 0, 14);
    meatGrad.addColorStop(0, '#fbbf24');
    meatGrad.addColorStop(0.55, '#b45309');
    meatGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = meatGrad;
    ctx.beginPath();
    ctx.ellipse(-3, 0, 13, 9, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rising savory steam wisps
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    for (const sx of [-6, 0, 6]) {
      const drift = Math.sin(animTime * 5 + sx) * 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, -11);
      ctx.quadraticCurveTo(sx + drift, -17, sx - drift, -22);
      ctx.stroke();
    }
  } else if (item.kind === 'GEM') {
    const spec = GEM_CATALOG[item.gemId];
    const hexCol = spec?.hex ?? '#38bdf8';
    const pulse = pk.armedNova
      ? 1 + Math.sin(animTime * 28) * 0.22
      : 1 + Math.sin(animTime * 4) * 0.06;
    ctx.scale(pulse, pulse);

    if (pk.armedNova) {
      ctx.fillStyle = `${hexCol}55`;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Faceted Octahedral Crystal
    ctx.fillStyle = hexCol;
    ctx.strokeStyle = pk.armedNova ? '#ffffff' : '#1b1428';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(12, -3);
    ctx.lineTo(9, 10);
    ctx.lineTo(0, 16);
    ctx.lineTo(-9, 10);
    ctx.lineTo(-12, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright crystal facet
    ctx.fillStyle = 'rgba(255,255,255,0.58)';
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(6, -3);
    ctx.lineTo(0, 4);
    ctx.lineTo(-6, -3);
    ctx.closePath();
    ctx.fill();
  } else if (item.kind === 'METAL') {
    const isCoin =
      item.metalId === 'MET-01' || item.metalId === 'MET-02' || item.metalId === 'MET-03';
    const isBronze = item.metalId === 'MET-01' || item.metalId === 'MET-04';
    const isSilver = item.metalId === 'MET-02' || item.metalId === 'MET-05';
    const base = isBronze ? '#d97706' : isSilver ? '#cbd5e1' : '#facc15';
    const light = isBronze ? '#fde68a' : isSilver ? '#ffffff' : '#fef9c3';
    const ink = isBronze ? '#451a03' : isSilver ? '#1e293b' : '#422006';

    ctx.scale(Math.max(0.45, Math.abs(Math.cos(pk.spinPhase))), 1);
    ctx.fillStyle = base;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;

    if (isCoin) {
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = light;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Forged Bullion Ingot
      ctx.beginPath();
      ctx.moveTo(-12, -7);
      ctx.lineTo(12, -7);
      ctx.lineTo(16, 7);
      ctx.lineTo(-16, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = light;
      ctx.fillRect(-9, -4, 18, 3.5);
    }
  } else if (item.kind === 'CROWN') {
    const bob = Math.sin(animTime * 4) * 4;
    ctx.translate(0, bob);

    // Radiant golden aura
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();

    // Jeweled Sovereign Crown
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-15, 8);
    ctx.lineTo(-16, -9);
    ctx.lineTo(-6, -1);
    ctx.lineTo(0, -13);
    ctx.lineTo(6, -1);
    ctx.lineTo(16, -9);
    ctx.lineTo(15, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crown jewels
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-8, 2, 2.2, 0, Math.PI * 2);
    ctx.arc(8, 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'ROYAL') {
    const bannerHex = FACTION_TEMPLATES[item.royal.originFactionId]?.bannerHex ?? '#be123c';
    ctx.save();
    if (!pk.royalShielded) {
      ctx.scale(pk.facing, 1);
    }

    // Royal robe & cloak
    ctx.fillStyle = bannerHex;
    ctx.strokeStyle = '#1b1428';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-9, 14);
    ctx.lineTo(-6, -4);
    ctx.lineTo(6, -4);
    ctx.lineTo(9, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -9, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(2.5, -9, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Crown / Tiara
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-5, -14);
    ctx.lineTo(-4, -20);
    ctx.lineTo(0, -16);
    ctx.lineTo(4, -20);
    ctx.lineTo(5, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Golden Magic Royal Shield Bubble + Floating Crown Crest!
    if (pk.royalShielded) {
      const bGrad = ctx.createRadialGradient(-6, -6, 4, 0, 0, 26);
      bGrad.addColorStop(0, 'rgba(255,255,255,0.45)');
      bGrad.addColorStop(0.65, 'rgba(250,204,21,0.22)');
      bGrad.addColorStop(1, 'rgba(250,204,21,0.75)');
      ctx.fillStyle = bGrad;
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (item.kind === 'DRAGON_EGG') {
    const ec = COLOR_CATALOG[item.egg.offspringTemplate.color] ?? COLOR_CATALOG['Y-C01'];
    // Woven nest cradle underneath
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#3b1806';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 12, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spotted glossy Dragon Egg
    const eggGrad = ctx.createRadialGradient(-5, -7, 2, 0, 0, 18);
    eggGrad.addColorStop(0, '#ffffff');
    eggGrad.addColorStop(0.35, ec.highlightHex);
    eggGrad.addColorStop(1, ec.primaryHex);
    ctx.fillStyle = eggGrad;
    ctx.strokeStyle = ec.outlineHex;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Egg spots
    ctx.fillStyle = ec.accentHex;
    ctx.beginPath();
    ctx.arc(-5, -4, 3.2, 0, Math.PI * 2);
    ctx.arc(5, 3, 4, 0, Math.PI * 2);
    ctx.arc(-2, 8, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'INTACT_BONE' || item.kind === 'BULK_BONE') {
    ctx.fillStyle = '#f5f5f4';
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-12, -4, 24, 8, 3);
    ctx.fill();
    ctx.stroke();
    for (const [bx, by] of [
      [-12, -4],
      [-12, 4],
      [12, -4],
      [12, 4],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Ingredient satchel / scale / vial
    ctx.fillStyle = '#a855f7';
    ctx.strokeStyle = '#1b1428';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3, -3, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ============================================================================
// 7. EGG-STEALING ESCAPE OBSTACLE PILLARS & NEST CRADLE
// ============================================================================

export function drawVectorEscapeGate(
  ctx: CanvasRenderingContext2D,
  gate: EggEscapeGate,
  setup: BiomeEggLairSetup,
  arenaH: number
) {
  const halfW = gate.width * 0.5;
  const gapTop = gate.gapCenterY - gate.gapHeight * 0.5;
  const gapBottom = gate.gapCenterY + gate.gapHeight * 0.5;
  const floorY = arenaH - 36;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = setup.columnOutlineHex;

  const drawColumn = (x: number, y: number, w: number, h: number, capAtBottom: boolean) => {
    if (h <= 4) return;
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, setup.columnOutlineHex);
    grad.addColorStop(0.28, setup.columnPrimaryHex);
    grad.addColorStop(0.6, setup.columnHighlightHex);
    grad.addColorStop(1, setup.columnPrimaryHex);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Flared PvZ/Flappy-style architectural cap lip
    const capY = capAtBottom ? y + h - 18 : y;
    ctx.fillStyle = setup.columnHighlightHex;
    ctx.beginPath();
    ctx.roundRect(x - 6, capY, w + 12, 18, 6);
    ctx.fill();
    ctx.stroke();
  };

  drawColumn(gate.x - halfW, 0, gate.width, gapTop, true);
  drawColumn(gate.x - halfW, gapBottom, gate.width, Math.max(0, floorY - gapBottom), false);

  ctx.restore();
}

export interface VectorParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  age: number;
  maxAge: number;
  shape: 'CIRCLE' | 'STAR' | 'RING';
}

export function drawVectorParticles(
  ctx: CanvasRenderingContext2D,
  particles: readonly VectorParticle[]
) {
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const u = Math.min(1, p.age / Math.max(0.01, p.maxAge));
    const alpha = Math.max(0, 1 - u);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.shape === 'RING') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.5, 5 * (1 - u));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * (0.4 + u * 1.4), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'STAR') {
      ctx.translate(p.x, p.y);
      ctx.rotate(u * 4);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#1b1428';
      ctx.lineWidth = 1.6;
      const rOuter = p.radius * (1 - u * 0.35);
      const rInner = rOuter * 0.45;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const ang = (k * Math.PI) / 5;
        const rad = k % 2 === 0 ? rOuter : rInner;
        if (k === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(1.5, p.radius * (1 - u * 0.5)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
