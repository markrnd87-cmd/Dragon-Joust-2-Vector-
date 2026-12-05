/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Dragon Joust — Physical Falling-Sand Resource & Gem Sprites + Physics Helpers
 *
 * Replaces generic placeholder rectangles with crisp pixel-art sand sprites stamped
 * directly into WorkbookSandMatrix:
 * - GEM-01..GEM-08: Faceted crystalline GemCrystal sprites (explode in Energy Nova when swallowed & jettisoned)
 * - SHEEP: Animated wool SheepWool sprites that wander and skip on ledges & floor
 * - ROAST_LAMB: Sizzling seared RoastLamb meal sprites (created when Fire or Lightning hits a live Sheep; eat-only!)
 * - MET-01..MET-06: Invulnerable Coins & Ingots (InvulnMetal) that can be physically kicked and blasted around the arena
 * - CROWN, BONES, INGREDIENTS, ROYALS: Distinct pixel-art icons
 */

import { CargoItem, RoyalPerson } from './types';

export interface ArenaLedgeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PhysicalPickupBody {
  id: string;
  item: CargoItem;
  x: number;
  y: number;
  vx: number;
  vy: number;
  floatingCrown: boolean;
  facing: 1 | -1;
  wanderTimer: number;
  hopTimer: number;
  hopPhase: number;
  kickCooldown: number;
  spinPhase: number;
  armedNova?: boolean;
  novaOwnerPlayer?: boolean;
  novaFuse?: number;
  royalShielded?: boolean;
  royalShieldPulse?: number;
}

// ============================================================================
// PURE RESOURCE STATE & PHYSICS HELPERS
// ============================================================================

export function isMetalCargo(item: CargoItem): boolean {
  return item.kind === 'METAL';
}

export function roastSheepItem(item: CargoItem): CargoItem {
  if (item.kind !== 'SHEEP') return item;
  return {
    id: item.id,
    kind: 'ROAST_LAMB',
    name: 'Roast Lamb',
    weight: 2,
  };
}

/**
 * Calculates the significant Dragon XP reward for feeding/digesting a captured Royal.
 * Sovereigns (Kings/Queens) grant 650 XP; Heirs (Princes/Princesses) grant 450 XP;
 * young Royals grant 300 XP.
 */
export function calculateRoyalFeastXp(royal: RoyalPerson): number {
  if (royal.rank === 'BIO-04') return 650;
  if (royal.rank === 'BIO-03') return 450;
  return 300;
}

/**
 * Activates the Golden Magic Royal Shield on an unshielded Royal arena pickup when damaged.
 * Protects the Royal inside a floating golden bubble with a crown until picked up/swallowed.
 * Returns true on the first activation, false if already shielded or not a Royal.
 */
export function triggerRoyalMagicShield(pk: PhysicalPickupBody): boolean {
  if (pk.item.kind !== 'ROYAL' || pk.royalShielded) return false;
  pk.royalShielded = true;
  pk.royalShieldPulse = 0;
  pk.vx *= 0.2;
  pk.vy = Math.min(pk.vy, -65);
  pk.kickCooldown = 0.5;
  return true;
}

function wrapDeltaX(dx: number, arenaW: number): number {
  let d = dx;
  if (d > arenaW / 2) d -= arenaW;
  if (d < -arenaW / 2) d += arenaW;
  return d;
}

/**
 * Checks whether a pickup body is currently resting on a ledge or the arena floor.
 * Returns the supporting ledge (or null if on floor / airborne) and grounded status.
 */
function findSupportLedge(
  x: number,
  y: number,
  ledges: readonly ArenaLedgeRect[],
  halfHeight: number
): ArenaLedgeRect | null {
  for (let i = 0; i < ledges.length; i++) {
    const l = ledges[i];
    if (
      x >= l.x + 6 &&
      x <= l.x + l.w - 6 &&
      Math.abs(y + halfHeight - l.y) <= 4
    ) {
      return l;
    }
  }
  return null;
}

/**
 * Steps live Wool Sheep AI & physics:
 * - Wanders gently back and forth across ledges & the arena floor
 * - Reverses at ledge edges so sheep graze naturally without walking off cliffs
 * - Periodically skips/hops playfully into the air with bouncy wool legs!
 */
export function stepSheepBehavior(
  pk: PhysicalPickupBody,
  dt: number,
  ledges: readonly ArenaLedgeRect[],
  arenaW: number,
  arenaH: number,
  randFn: () => number = Math.random
): void {
  const halfH = 16;
  const floorY = arenaH - 42;

  pk.kickCooldown = Math.max(0, pk.kickCooldown - dt);
  pk.wanderTimer -= dt;
  pk.hopTimer -= dt;

  const support = findSupportLedge(pk.x, pk.y, ledges, halfH);
  const onFloor = pk.y >= floorY - 2;
  const grounded = (support !== null || onFloor) && Math.abs(pk.vy) < 28;

  // Periodic direction changes while wandering
  if (pk.wanderTimer <= 0) {
    pk.wanderTimer = 1.6 + randFn() * 2.4;
    if (randFn() < 0.55) {
      pk.facing = pk.facing === 1 ? -1 : 1;
    }
  }

  // Keep grazing sheep from blindly stepping off ledge edges unless blasted/kicked fast
  if (support && Math.abs(pk.vx) < 95) {
    if (pk.x <= support.x + 18 && pk.facing === -1) {
      pk.facing = 1;
    } else if (pk.x >= support.x + support.w - 18 && pk.facing === 1) {
      pk.facing = -1;
    }
  }

  // Gentle trot velocity toward facing direction (blended so explosions/kicks still knock sheep around!)
  const trotSpeed = 42;
  if (grounded) {
    const targetVx = pk.facing * trotSpeed;
    pk.vx += (targetVx - pk.vx) * Math.min(1, dt * 6);
    pk.hopPhase += dt * (Math.abs(pk.vx) * 0.04 + 0.5);

    // Playful skipping hop!
    if (pk.hopTimer <= 0) {
      pk.vy = -(135 + randFn() * 45);
      pk.vx = pk.facing * (54 + randFn() * 28);
      pk.hopTimer = 1.15 + randFn() * 1.9;
    }
  } else {
    pk.hopPhase += dt * 3.5;
  }

  // Gravity & vertical integration
  const prevY = pk.y;
  pk.vy = Math.min(460, pk.vy + 430 * dt);
  pk.x = ((pk.x + pk.vx * dt) % arenaW + arenaW) % arenaW;
  pk.y += pk.vy * dt;

  // Ledge landing
  if (pk.vy > 0) {
    for (let i = 0; i < ledges.length; i++) {
      const l = ledges[i];
      if (
        pk.x >= l.x + 6 &&
        pk.x <= l.x + l.w - 6 &&
        prevY + halfH <= l.y + 8 &&
        pk.y + halfH >= l.y
      ) {
        pk.y = l.y - halfH;
        pk.vy = pk.vy > 180 ? -pk.vy * 0.25 : 0;
        break;
      }
    }
  }

  // Arena ceiling & floor bounds
  if (pk.y < 36) {
    pk.y = 36;
    pk.vy = Math.abs(pk.vy) * 0.35;
  }
  if (pk.y > floorY) {
    pk.y = floorY;
    pk.vy = pk.vy > 180 ? -pk.vy * 0.25 : 0;
  }
}

/**
 * Steps Royal Family Defender behavior in the Joust Arena:
 * - While unshielded: walks and hops across ledges & the floor just like sheep.
 * - Once damaged & protected by the Magic Royal Shield: hovers gently inside a glowing
 *   golden bubble with a crown, immune to further harm/kicks/explosions until picked up!
 */
export function stepRoyalBehavior(
  pk: PhysicalPickupBody,
  dt: number,
  ledges: readonly ArenaLedgeRect[],
  arenaW: number,
  arenaH: number,
  randFn: () => number = Math.random
): void {
  if (!pk.royalShielded) {
    stepSheepBehavior(pk, dt, ledges, arenaW, arenaH, randFn);
    return;
  }

  // Protected inside the Magic Royal Shield golden bubble — float safely in place!
  pk.kickCooldown = Math.max(0, pk.kickCooldown - dt);
  pk.royalShieldPulse = (pk.royalShieldPulse ?? 0) + dt;
  const drag = Math.pow(0.05, dt);
  pk.vx *= drag;
  pk.vy *= drag;
  if (Math.abs(pk.vx) < 2) pk.vx = 0;
  if (Math.abs(pk.vy) < 2) pk.vy = 0;

  const hoverVy = Math.sin(pk.royalShieldPulse * 3.2) * 14;
  pk.x = ((pk.x + pk.vx * dt) % arenaW + arenaW) % arenaW;
  pk.y += (pk.vy + hoverVy) * dt;

  // Keep the golden bubble cleanly floating within easy reach above the floor & below the ceiling
  const minY = 66;
  const maxY = arenaH - 64;
  if (pk.y < minY) {
    pk.y = minY;
    pk.vy = Math.max(0, pk.vy);
  } else if (pk.y > maxY) {
    pk.y = maxY;
    pk.vy = Math.min(0, pk.vy);
  }
}

/**
 * Steps rigid-body physics for Gems, Roast Lamb, Invulnerable Metals, Bones, and Ingredients.
 * Invulnerable Metals have higher restitution (0.54) so they bounce, clatter, and ricochet
 * dramatically when kicked or exploded around the Joust arena!
 */
export function stepPhysicalPickupBody(
  pk: PhysicalPickupBody,
  dt: number,
  ledges: readonly ArenaLedgeRect[],
  arenaW: number,
  arenaH: number
): { hitTerrain: boolean } {
  const halfH = 14;
  const floorY = arenaH - 42;
  const isMetal = isMetalCargo(pk.item);
  const restitution = isMetal ? 0.54 : 0.32;
  let hitTerrain = false;

  pk.kickCooldown = Math.max(0, pk.kickCooldown - dt);

  const prevY = pk.y;
  pk.vy = Math.min(560, pk.vy + 440 * dt);
  pk.x = ((pk.x + pk.vx * dt) % arenaW + arenaW) % arenaW;
  pk.y += pk.vy * dt;

  // Spin coins/ingots/gems while moving fast
  if (Math.abs(pk.vx) > 22 || Math.abs(pk.vy) > 40) {
    pk.spinPhase += dt * (Math.abs(pk.vx) * 0.032 + 2.2);
  }

  let grounded = false;

  // Ledge collision (top landing & underside bounce for fast-kicked/exploded items)
  for (let i = 0; i < ledges.length; i++) {
    const l = ledges[i];
    if (pk.x >= l.x + 4 && pk.x <= l.x + l.w - 4) {
      if (pk.vy > 0 && prevY + halfH <= l.y + 10 && pk.y + halfH >= l.y) {
        pk.y = l.y - halfH;
        hitTerrain = true;
        if (Math.abs(pk.vy) > 75) {
          pk.vy = -pk.vy * restitution;
          pk.vx *= isMetal ? 0.88 : 0.78;
        } else {
          pk.vy = 0;
          grounded = true;
        }
        break;
      } else if (
        pk.vy < 0 &&
        prevY - halfH >= l.y + l.h - 10 &&
        pk.y - halfH <= l.y + l.h
      ) {
        pk.y = l.y + l.h + halfH;
        pk.vy = Math.abs(pk.vy) * restitution;
        hitTerrain = true;
        break;
      }
    }
  }

  // Ceiling bounce
  if (pk.y < 32) {
    pk.y = 32;
    pk.vy = Math.abs(pk.vy) * restitution;
    hitTerrain = true;
  }

  // Floor bounce
  if (pk.y >= floorY) {
    pk.y = floorY;
    hitTerrain = true;
    if (Math.abs(pk.vy) > 75) {
      pk.vy = -pk.vy * restitution;
      pk.vx *= isMetal ? 0.88 : 0.78;
    } else {
      pk.vy = 0;
      grounded = true;
    }
  }

  // Ground drag vs light air drag
  if (grounded) {
    const drag = Math.pow(isMetal ? 0.14 : 0.06, dt);
    pk.vx *= drag;
    if (Math.abs(pk.vx) < 4) pk.vx = 0;
  } else {
    pk.vx *= Math.pow(0.84, dt);
  }

  return { hitTerrain };
}

/**
 * Physically kicks an arena pickup (especially invulnerable Coins & Ingots!) when a
 * dragon flies past it without crouching to eat it.
 * Returns true if a physical kick impulse was applied.
 */
export function applyDragonKickToPickup(
  pk: PhysicalPickupBody,
  dragonX: number,
  dragonY: number,
  dragonVx: number,
  dragonVy: number,
  dragonScale: number,
  arenaW: number
): boolean {
  if (pk.floatingCrown || pk.royalShielded || pk.kickCooldown > 0) return false;
  const speedSq = dragonVx * dragonVx + dragonVy * dragonVy;
  if (speedSq < 900) return false; // Dragon must be moving (>30 px/s) to kick

  const dx = wrapDeltaX(pk.x - dragonX, arenaW);
  const dy = pk.y - dragonY;
  const kickRadius = 38 * dragonScale;
  const distSq = dx * dx + dy * dy;
  if (distSq > kickRadius * kickRadius) return false;

  const isMetal = isMetalCargo(pk.item);
  const dist = Math.max(8, Math.sqrt(distSq));
  const dirX = Math.abs(dragonVx) > 25 ? Math.sign(dragonVx) : dx / dist;
  const speed = Math.sqrt(speedSq);
  const boost = isMetal ? 1.45 : 1.05;

  pk.vx = dirX * Math.max(150, speed * boost) + (dx / dist) * 65;
  pk.vy = Math.min(-130, dragonVy * 0.55 - (isMetal ? 175 : 135));
  pk.kickCooldown = 0.28;
  pk.facing = dirX >= 0 ? 1 : -1;
  return true;
}

/**
 * Blasts physical pickups (especially invulnerable Metals, Gems, Sheep, Roast Lamb)
 * outward and upward when a Mortar, Gem Energy Nova, Warhammer slam, or Dragon Death explodes!
 * Returns true if the pickup was within the blast radius and launched.
 */
export function applyExplosionImpulseToPickup(
  pk: PhysicalPickupBody,
  blastX: number,
  blastY: number,
  blastRadius: number,
  blastStrength: number,
  arenaW: number
): boolean {
  if (pk.floatingCrown || pk.royalShielded) return false;
  const dx = wrapDeltaX(pk.x - blastX, arenaW);
  const dy = pk.y - blastY;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > blastRadius) return false;

  const falloff = 1 - dist / blastRadius;
  const safeDist = Math.max(10, dist);
  const nx = dx / safeDist;
  const ny = dy / safeDist;
  const metalBonus = isMetalCargo(pk.item) ? 1.32 : 1.0;
  const impulse = blastStrength * (0.45 + 0.55 * falloff) * metalBonus;

  pk.vx += nx * impulse;
  pk.vy += ny * impulse * 0.72 - impulse * 0.62;
  // Clamp extreme speeds so coins/ingots stay readable and fun to watch ricochet
  pk.vx = Math.max(-580, Math.min(580, pk.vx));
  pk.vy = Math.max(-520, Math.min(460, pk.vy));
  pk.kickCooldown = 0.16;
  return true;
}

export type InstantPickupTarget =
  | { kind: 'PICKUP'; index: number; dist: number }
  | { kind: 'STUNNED_MONSTER'; index: number; dist: number };

/**
 * Selects the best instant single-button pickup target within `reachPx` (screen-wrap-aware):
 * 1. Prioritizes any unclaimed Floating Crown within reach.
 * 2. Otherwise selects the closest non-armed arena pickup or stunned monster egg within reach.
 */
export function findBestInstantPickupTarget(params: {
  playerX: number;
  playerY: number;
  arenaW: number;
  reachPx?: number;
  pickups: readonly {
    x: number;
    y: number;
    armedNova?: boolean;
    isFloatingCrown?: boolean;
  }[];
  monsters: readonly {
    x: number;
    y: number;
    isStunnedEgg: boolean;
  }[];
}): InstantPickupTarget | null {
  const { playerX, playerY, arenaW, pickups, monsters } = params;
  const reachPx = params.reachPx ?? 96;

  // 1. Prioritize Floating Crowns within reach
  let bestCrownIdx = -1;
  let bestCrownDist = Infinity;
  for (let i = 0; i < pickups.length; i++) {
    const pk = pickups[i];
    if (pk.armedNova || !pk.isFloatingCrown) continue;
    const dx = wrapDeltaX(pk.x - playerX, arenaW);
    const dy = pk.y - playerY;
    const dist = Math.hypot(dx, dy);
    if (dist <= reachPx && dist < bestCrownDist) {
      bestCrownDist = dist;
      bestCrownIdx = i;
    }
  }
  if (bestCrownIdx !== -1) {
    return { kind: 'PICKUP', index: bestCrownIdx, dist: bestCrownDist };
  }

  // 2. Otherwise find closest non-armed pickup or stunned monster egg within reach
  let best: InstantPickupTarget | null = null;

  for (let i = 0; i < pickups.length; i++) {
    const pk = pickups[i];
    if (pk.armedNova) continue;
    const dx = wrapDeltaX(pk.x - playerX, arenaW);
    const dy = pk.y - playerY;
    const dist = Math.hypot(dx, dy);
    if (dist <= reachPx && (!best || dist < best.dist)) {
      best = { kind: 'PICKUP', index: i, dist };
    }
  }

  for (let i = 0; i < monsters.length; i++) {
    const mon = monsters[i];
    if (!mon.isStunnedEgg) continue;
    const dx = wrapDeltaX(mon.x - playerX, arenaW);
    const dy = mon.y - playerY;
    const dist = Math.hypot(dx, dy);
    if (dist <= reachPx && (!best || dist < best.dist)) {
      best = { kind: 'STUNNED_MONSTER', index: i, dist };
    }
  }

  return best;
}

