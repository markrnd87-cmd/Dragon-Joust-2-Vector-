/**
 * Dragon Joust 2 : Vector — Handcrafted Illustrated SVG Sprite Library
 * Crisp PvZ / Angry Birds styled vector components with bold ink outlines,
 * rich gradients, expressive eyes, and GPU-composited animations.
 */

import React, { useId } from 'react';
import {
  BODY_CATALOG,
  COLOR_CATALOG,
  FACTION_TEMPLATES,
  GEM_CATALOG,
} from '../catalogs';
import {
  CargoItem,
  ColorSlotId,
  DragonEntity,
  EggItem,
  EggRarityTier,
  EnvironmentId,
  FactionId,
  GemElement,
  LairArchetypeId,
  LeftHandFormId,
  MaterialSlotId,
  MonsterEntity,
  PoiArchetypeId,
  RiderLoadout,
  RoyalPerson,
  WeaponSlotId,
} from '../types';
import { getGemElementHex } from './vectorDragonCanvas';

function matColors(mat: MaterialSlotId) {
  switch (mat) {
    case 'MAT-01':
      return { base: '#d97706', light: '#fde68a', dark: '#92400e', ink: '#3b1806' };
    case 'MAT-02':
      return { base: '#cbd5e1', light: '#ffffff', dark: '#64748b', ink: '#1e293b' };
    case 'MAT-03':
      return { base: '#facc15', light: '#fef9c3', dark: '#a16207', ink: '#422006' };
    case 'MAT-04':
      return { base: '#f5f0e1', light: '#ffffff', dark: '#a8a29e', ink: '#292524' };
  }
}

// ============================================================================
// 1. VECTOR DRAGON SVG (4-AXIS GENETICS + OPTIONAL RIDER)
// ============================================================================

export const VectorDragonSvg: React.FC<{
  dragon: Pick<
    DragonEntity,
    'body' | 'color' | 'secondaryColor' | 'head' | 'propulsion' | 'level'
  >;
  loadout?: RiderLoadout | null;
  size?: number;
  width?: number;
  height?: number;
  flipX?: boolean;
  animated?: boolean;
  className?: string;
}> = ({
  dragon,
  loadout = null,
  size = 96,
  width,
  height,
  flipX = false,
  animated = true,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bodySpec = BODY_CATALOG[dragon.body];
  const c = COLOR_CATALOG[dragon.color] ?? COLOR_CATALOG['Y-C01'];
  const c2 = dragon.secondaryColor ? COLOR_CATALOG[dragon.secondaryColor] : null;
  const isNoble = bodySpec.isNoble;
  const isWyvern = dragon.body === 'X-C03';
  const isRampant = dragon.body === 'X-C04';
  const isDrake = dragon.body === 'X-C01';
  const isFeather =
    dragon.propulsion === 'W-W02' ||
    dragon.propulsion === 'W-P01' ||
    dragon.color === 'Y-P01';
  const isBlade = dragon.propulsion === 'W-W04';
  const isDemon = dragon.color === 'Y-P02' || dragon.propulsion === 'W-P02';
  const isAngel = dragon.color === 'Y-P01';
  const isGhost = dragon.color === 'Y-R04';

  const w = width ?? size;
  const h = height ?? size;

  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 120 100"
      className={`select-none overflow-visible ${className}`}
      style={{
        transform: flipX ? 'scaleX(-1)' : undefined,
        opacity: isGhost ? 0.88 : 1,
      }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`body-${uid}`} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor={c.highlightHex} />
          <stop offset="65%" stopColor={c.primaryHex} />
          <stop offset="100%" stopColor={c.outlineHex} />
        </radialGradient>
        <linearGradient id={`wing-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isFeather ? '#ffffff' : c.highlightHex} />
          <stop offset="100%" stopColor={c.primaryHex} />
        </linearGradient>
        <radialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c.accentHex} stopOpacity="0.48" />
          <stop offset="100%" stopColor={c.primaryHex} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft elemental ground/air glow */}
      <ellipse cx="60" cy="56" rx="46" ry="30" fill={`url(#aura-${uid})`} />

      <g className={animated ? 'vec-float' : undefined}>
        {isNoble ? (
          /* WINGLESS NOBLE SERPENTINE LOOP DRAGON */
          <g stroke={c.outlineHex} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
            {/* Axis-W Aura Cloud Puffs */}
            <g opacity="0.48" stroke="none">
              <circle cx="24" cy="60" r="9" fill={c.accentHex} />
              <circle cx="42" cy="40" r="10" fill={c.highlightHex} />
              <circle cx="62" cy="68" r="9" fill={c.accentHex} />
            </g>
            {/* Winding S-curve serpentine body */}
            <path
              d="M 14 54 Q 24 72 38 56 Q 52 38 66 54 Q 78 66 86 44"
              fill="none"
              stroke={c.outlineHex}
              strokeWidth={dragon.body === 'X-N04' ? 22 : dragon.body === 'X-N03' ? 14 : 18}
            />
            <path
              d="M 14 54 Q 24 72 38 56 Q 52 38 66 54 Q 78 66 86 44"
              fill="none"
              stroke={`url(#body-${uid})`}
              strokeWidth={dragon.body === 'X-N04' ? 16 : dragon.body === 'X-N03' ? 9 : 12.5}
            />
            {/* Dorsal spines along coil */}
            <path
              d="M 28 57 L 25 46 L 34 53 M 47 45 L 48 33 L 55 43 M 67 52 L 70 40 L 75 49"
              fill={c.accentHex}
              strokeWidth="2"
            />
            {/* Subtype trait: Sea fins or Lung legs */}
            {dragon.body === 'X-N02' && (
              <path
                d="M 42 58 Q 34 74 26 68 Z M 65 59 Q 60 75 52 69 Z"
                fill={c.highlightHex}
                strokeWidth="2.2"
              />
            )}
            {(dragon.body === 'X-N01' || dragon.body === 'X-N04') && (
              <path d="M 54 55 L 50 68 L 57 69 M 74 56 L 72 68 L 79 68" fill="none" strokeWidth="3.5" />
            )}
            {/* Tiger stripes */}
            {dragon.color === 'Y-M04' && (
              <path
                d="M 32 54 L 38 64 M 50 41 L 55 51 M 70 50 L 74 60"
                stroke={c2?.highlightHex ?? '#ffe838'}
                strokeWidth="3.5"
              />
            )}
            {/* Star Void sparkles */}
            {dragon.color === 'Y-M02' && (
              <g fill="#ffffff" stroke="none">
                <circle cx="34" cy="59" r="1.8" />
                <circle cx="52" cy="46" r="2.2" />
                <circle cx="72" cy="54" r="1.8" />
              </g>
            )}
          </g>
        ) : (
          /* COMMON WINGED DRAGON */
          <g stroke={c.outlineHex} strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
            {/* Back Wing */}
            <g className={animated ? 'vec-wing-back' : undefined}>
              <path
                d={
                  isBlade
                    ? 'M 55 48 L 28 16 L 14 26 L 34 40 Z'
                    : 'M 55 48 Q 34 14 14 26 Q 24 38 28 45 Q 40 39 46 50 Z'
                }
                fill={c.primaryHex}
                opacity="0.86"
              />
            </g>

            {/* Tail (Wyvern has long venomous barbed tail) */}
            <path
              d={
                isWyvern
                  ? 'M 42 58 Q 22 72 10 52 Q 4 42 12 36'
                  : 'M 42 58 Q 24 66 13 54'
              }
              fill="none"
              stroke={c.outlineHex}
              strokeWidth={isDrake ? 11 : 8.5}
            />
            <path
              d={
                isWyvern
                  ? 'M 42 58 Q 22 72 10 52 Q 4 42 12 36'
                  : 'M 42 58 Q 24 66 13 54'
              }
              fill="none"
              stroke={c.primaryHex}
              strokeWidth={isDrake ? 6.5 : 4.5}
            />
            <polygon
              points={isWyvern ? '12,36 4,30 8,40 16,38' : '15,54 7,49 9,59'}
              fill={isWyvern ? '#8eff1a' : c.accentHex}
              strokeWidth="2"
            />

            {/* Legs */}
            <path
              d={
                isRampant
                  ? 'M 48 64 L 42 82 L 50 83 M 56 64 L 54 82 L 62 83 M 68 50 L 82 46 L 86 52'
                  : dragon.body === 'X-C02'
                  ? 'M 46 62 L 42 80 L 49 80 M 64 62 L 66 80 L 73 80'
                  : 'M 49 62 L 45 80 L 53 81 M 57 62 L 56 80 L 64 81'
              }
              fill="none"
              stroke={c.outlineHex}
              strokeWidth={isDrake ? 7.5 : 6}
            />
            <path
              d={
                isRampant
                  ? 'M 48 64 L 42 82 L 50 83 M 56 64 L 54 82 L 62 83 M 68 50 L 82 46 L 86 52'
                  : dragon.body === 'X-C02'
                  ? 'M 46 62 L 42 80 L 49 80 M 64 62 L 66 80 L 73 80'
                  : 'M 49 62 L 45 80 L 53 81 M 57 62 L 56 80 L 64 81'
              }
              fill="none"
              stroke={c.highlightHex}
              strokeWidth={isDrake ? 3.8 : 2.8}
            />

            {/* Torso */}
            <ellipse
              cx="56"
              cy={isRampant ? 54 : 58}
              rx={isRampant ? 15 : isDrake ? 22 : 19}
              ry={isRampant ? 19 : isDrake ? 15 : 13}
              transform={isRampant ? 'rotate(-18 56 54)' : undefined}
              fill={`url(#body-${uid})`}
            />
            {/* Belly plate */}
            <path
              d="M 44 64 Q 58 72 70 62 Q 58 66 44 64 Z"
              fill={c.accentHex}
              stroke="none"
              opacity="0.88"
            />

            {/* Special coat details */}
            {dragon.color === 'Y-M04' && (
              <path
                d="M 46 49 L 42 63 M 56 47 L 52 64 M 65 49 L 61 63"
                stroke={c2?.highlightHex ?? '#ffe838'}
                strokeWidth="3.2"
              />
            )}
            {dragon.color === 'Y-M01' && (
              <path
                d="M 47 51 Q 44 58 48 64 M 55 50 Q 52 58 56 65 M 63 51 Q 60 58 64 64"
                stroke="#1c1917"
                strokeWidth="2.2"
                fill="none"
              />
            )}
            {dragon.color === 'Y-M02' && (
              <g fill="#ffffff" stroke="none">
                <circle cx="48" cy="55" r="1.8" />
                <circle cx="58" cy="52" r="2.2" />
                <circle cx="64" cy="59" r="1.5" />
              </g>
            )}
            {isDemon && (
              <path
                d="M 45 58 L 54 55 L 62 60 L 69 56"
                stroke="#ff9e00"
                strokeWidth="2.2"
                fill="none"
              />
            )}

            {/* Arched Neck */}
            <path
              d={isRampant ? 'M 64 44 Q 72 34 78 32' : 'M 68 52 Q 76 42 82 38'}
              fill="none"
              stroke={c.outlineHex}
              strokeWidth="12"
            />
            <path
              d={isRampant ? 'M 64 44 Q 72 34 78 32' : 'M 68 52 Q 76 42 82 38'}
              fill="none"
              stroke={c.primaryHex}
              strokeWidth="7.5"
            />

            {/* Foreground Wing */}
            <g className={animated ? 'vec-wing' : undefined}>
              <path
                d={
                  isFeather
                    ? 'M 54 52 Q 30 12 8 28 Q 16 40 23 36 Q 28 48 36 42 Q 44 54 50 56 Z'
                    : isBlade
                    ? 'M 54 52 L 26 16 L 4 30 L 32 46 L 48 56 Z'
                    : 'M 54 52 Q 32 14 8 28 Q 18 39 22 47 Q 32 39 38 50 Q 46 44 50 56 Z'
                }
                fill={`url(#wing-${uid})`}
              />
              {!isFeather && !isBlade && (
                <path
                  d="M 32 30 L 22 46 M 32 30 L 38 49"
                  stroke={c.outlineHex}
                  strokeWidth="2"
                />
              )}
            </g>
          </g>
        )}

        {/* Mounted Rider (optional) */}
        {loadout && (
          <g transform={isNoble ? 'translate(62, 34)' : isRampant ? 'translate(54, 29)' : 'translate(56, 36)'}>
            {/* Cape */}
            <path d="M -2 2 Q -14 4 -19 12 Q -10 13 -2 9 Z" fill="#e11d48" stroke="#1b1428" strokeWidth="1.8" />
            {/* Armour */}
            <rect
              x="-5"
              y="0"
              width="10"
              height="12"
              rx="3"
              fill={matColors(loadout.armourMaterial).base}
              stroke="#1b1428"
              strokeWidth="2"
            />
            {/* Helmet */}
            <circle
              cx="0"
              cy="-5"
              r="5.5"
              fill={matColors(loadout.helmetMaterial).base}
              stroke="#1b1428"
              strokeWidth="2"
            />
            <rect x="1" y="-6.5" width="4.5" height="2" rx="1" fill="#0f172a" />
            {/* Crown if Sovereign */}
            {(loadout.helmet === 'H-REG-02' || loadout.helmet === 'H-REG-03' || loadout.equippedCrownId) && (
              <polygon
                points="-5,-9 -4,-15 -1,-11 1,-16 4,-11 6,-14 5,-9"
                fill={loadout.helmet === 'H-REG-03' ? '#38bdf8' : '#facc15'}
                stroke="#422006"
                strokeWidth="1.5"
              />
            )}
            {/* Right-hand Sky-Lance / Weapon silhouette */}
            <path
              d="M 4 4 L 30 1 L 34 2 L 30 4 L 4 6 Z"
              fill={matColors(loadout.weaponMaterial).light}
              stroke="#1b1428"
              strokeWidth="1.6"
            />
          </g>
        )}

        {/* Expressive Dragon Head (Axis Z) */}
        <g
          transform={isNoble ? 'translate(86, 40)' : isRampant ? 'translate(81, 30)' : 'translate(84, 36)'}
          stroke={c.outlineHex}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {/* Head Crest / Horns */}
          {dragon.head === 'Z-01' && (
            <path
              d="M -2 -6 Q -12 -18 -20 -15 Q -10 -9 -4 -2 Z"
              fill={c.accentHex}
            />
          )}
          {dragon.head === 'Z-02' && (
            <path
              d="M -2 -6 Q -15 -18 -22 -8 Q -17 -2 -20 4 Q -10 7 -3 2 Z"
              fill={c.highlightHex}
            />
          )}
          {dragon.head === 'Z-04' && (
            <polygon points="3,-8 -14,-14 -18,-5 -8,-1" fill={c.highlightHex} />
          )}

          {/* Angel Halo */}
          {isAngel && (
            <ellipse
              cx="-2"
              cy="-16"
              rx="9"
              ry="2.8"
              fill="none"
              stroke="#facc15"
              strokeWidth="2.6"
            />
          )}

          {/* Lower Jaw */}
          <path
            d={dragon.head === 'Z-03' ? 'M -2 2 L 17 5 Q 12 10 -2 7 Z' : 'M -2 2 L 14 4 Q 10 8 -2 6 Z'}
            fill={c.primaryHex}
          />
          {/* Upper Head & Snout */}
          <path
            d={
              dragon.head === 'Z-03'
                ? 'M -8 2 Q -8 -10 4 -9 Q 13 -8 21 -2 Q 21 3 16 4 L 0 3 Z'
                : 'M -8 2 Q -8 -10 3 -9 Q 12 -8 18 -3 Q 19 2 14 3 L 0 3 Z'
            }
            fill={`url(#body-${uid})`}
          />
          {/* Fang */}
          <polygon points="10,3 12,7 14,3" fill="#ffffff" strokeWidth="1.2" />
          {/* Expressive Eye + Gloss */}
          <ellipse
            cx="4"
            cy="-3.5"
            rx="4"
            ry="3.4"
            fill={dragon.color === 'Y-M01' ? '#2dd4bf' : '#fef08a'}
            strokeWidth="1.8"
          />
          <ellipse cx="5.2" cy="-3.5" rx="1.4" ry="2.4" fill="#0f172a" stroke="none" />
          <circle cx="3" cy="-4.6" r="1.2" fill="#ffffff" stroke="none" />
          {/* Fierce Eyebrow */}
          <line x1="-1" y1="-7.5" x2="9" y2="-5.5" stroke={c.outlineHex} strokeWidth="2.6" />
        </g>
      </g>
    </svg>
  );
};

// ============================================================================
// 2. VECTOR MONSTER SVG
// ============================================================================

export const VectorMonsterSvg: React.FC<{
  monster: Pick<MonsterEntity, 'typeId' | 'primaryColor' | 'bannerFactionId' | 'isBoss'>;
  size?: number;
  className?: string;
}> = ({ monster, size = 72, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const c = COLOR_CATALOG[monster.primaryColor] ?? COLOR_CATALOG['Y-C01'];
  const bannerHex = FACTION_TEMPLATES[monster.bannerFactionId]?.bannerHex ?? '#94a3b8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`select-none overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`mon-${uid}`} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor={c.highlightHex} />
          <stop offset="70%" stopColor={c.primaryHex} />
          <stop offset="100%" stopColor={c.outlineHex} />
        </radialGradient>
      </defs>

      {monster.typeId === 'M-B07' ? (
        <g className="vec-bob">
          <circle cx="50" cy="50" r="30" fill="none" stroke="#facc15" strokeWidth="8" />
          <circle cx="50" cy="50" r="30" fill="none" stroke="#713f12" strokeWidth="2.2" />
          {[0, 60, 120, 180, 240, 300].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = 50 + Math.cos(rad) * 30;
            const cy = 50 + Math.sin(rad) * 30;
            return (
              <g key={deg}>
                <circle cx={cx} cy={cy} r="6.5" fill="#ffffff" stroke="#713f12" strokeWidth="2" />
                <circle cx={cx} cy={cy} r="2.8" fill="#0ea5e9" />
              </g>
            );
          })}
          <circle cx="50" cy="50" r="14" fill="#fef08a" stroke="#713f12" strokeWidth="3" />
          <circle cx="50" cy="50" r="5" fill="#0284c7" />
        </g>
      ) : (
        <g
          className="vec-bob"
          stroke={c.outlineHex}
          strokeWidth="2.8"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {/* Back wing */}
          <path d="M 48 48 Q 30 16 14 34 Q 28 46 42 52 Z" fill={c.primaryHex} opacity="0.82" />
          {/* Faction Pennant */}
          <path
            d="M 44 40 L 20 30 L 26 42 L 44 48 Z"
            fill={bannerHex}
            stroke="#1b1428"
            strokeWidth="2.2"
          />
          {/* Body */}
          <ellipse cx="48" cy="54" rx="20" ry="15" fill={`url(#mon-${uid})`} />
          {/* Head */}
          <circle cx="67" cy="44" r="12" fill={c.highlightHex} />
          {/* Beak */}
          <polygon points="77,40 93,45 77,50" fill="#facc15" />
          {/* Eye */}
          <circle cx="70" cy="42" r="4.5" fill="#ffffff" strokeWidth="2" />
          <circle cx="71.5" cy="42" r="2.1" fill="#0f172a" stroke="none" />
          <line x1="64" y1="36" x2="76" y2="39" stroke={c.outlineHex} strokeWidth="2.8" />
          {/* Foreground Wing */}
          <path d="M 52 50 Q 28 18 10 42 Q 26 56 46 58 Z" fill={c.highlightHex} />
          {/* Boss Crown */}
          {monster.isBoss && (
            <polygon
              points="59,32 61,21 66,28 70,19 74,28 78,22 76,32"
              fill="#facc15"
              stroke="#422006"
              strokeWidth="2"
            />
          )}
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 3. VECTOR DRAGON EGG SVG
// ============================================================================

export const VectorEggSvg: React.FC<{
  color: ColorSlotId;
  rarity?: EggRarityTier;
  turnsRemaining?: number;
  size?: number;
  className?: string;
}> = ({ color, rarity = 'Common', size = 64, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const c = COLOR_CATALOG[color] ?? COLOR_CATALOG['Y-C01'];
  const glowHex =
    rarity === 'Planar'
      ? '#f43f5e'
      : rarity === 'Mythic'
      ? '#c084fc'
      : rarity === 'Rare'
      ? '#38bdf8'
      : '#facc15';

  return (
    <svg width={size} height={size} viewBox="0 0 80 80" className={`select-none ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id={`egg-${uid}`} cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="32%" stopColor={c.highlightHex} />
          <stop offset="100%" stopColor={c.primaryHex} />
        </radialGradient>
        <radialGradient id={`eggglow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={glowHex} stopOpacity="0.45" />
          <stop offset="100%" stopColor={glowHex} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="40" r="36" fill={`url(#eggglow-${uid})`} />
      {/* Woven Nest */}
      <ellipse cx="40" cy="60" rx="26" ry="9" fill="#92400e" stroke="#3b1806" strokeWidth="2.8" />
      <path d="M 19 60 Q 40 67 61 60" fill="none" stroke="#d97706" strokeWidth="2.4" />
      {/* Egg Shell */}
      <g className="vec-bob">
        <path
          d="M 40 12 C 55 12 61 32 60 47 C 59 58 51 64 40 64 C 29 64 21 58 20 47 C 19 32 25 12 40 12 Z"
          fill={`url(#egg-${uid})`}
          stroke={c.outlineHex}
          strokeWidth="3"
        />
        {/* Spots */}
        <circle cx="32" cy="34" r="5" fill={c.accentHex} opacity="0.9" />
        <circle cx="48" cy="44" r="6" fill={c.accentHex} opacity="0.85" />
        <circle cx="36" cy="52" r="4" fill={glowHex} opacity="0.9" />
        {/* Gloss specular */}
        <ellipse cx="32" cy="24" rx="4" ry="7" transform="rotate(-22 32 24)" fill="#ffffff" opacity="0.65" />
      </g>
    </svg>
  );
};

// ============================================================================
// 4. VECTOR RESOURCE / CARGO ITEM SVG
// ============================================================================

export const VectorResourceSvg: React.FC<{
  item: CargoItem;
  size?: number;
  className?: string;
}> = ({ item, size = 48, className = '' }) => {
  const uid = useId().replace(/:/g, '');

  if (item.kind === 'DRAGON_EGG') {
    return (
      <VectorEggSvg
        color={item.egg.offspringTemplate.color}
        rarity={item.rarity}
        size={size}
        className={className}
      />
    );
  }

  if (item.kind === 'MONSTER') {
    return <VectorMonsterSvg monster={item.monster} size={size} className={className} />;
  }

  if (item.kind === 'ROYAL') {
    return <VectorRoyalPortraitSvg royal={item.royal} size={size} className={className} />;
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`select-none ${className}`} aria-hidden="true">
      {item.kind === 'SHEEP' && (
        <g stroke="#1c1917" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          <line x1="22" y1="42" x2="20" y2="54" strokeWidth="4" />
          <line x1="36" y1="42" x2="38" y2="54" strokeWidth="4" />
          <circle cx="20" cy="34" r="10" fill="#ffffff" />
          <circle cx="30" cy="28" r="12" fill="#ffffff" />
          <circle cx="40" cy="34" r="10" fill="#ffffff" />
          <circle cx="30" cy="38" r="11" fill="#ffffff" />
          <ellipse cx="30" cy="34" rx="14" ry="10" fill="#ffffff" stroke="none" />
          <ellipse cx="47" cy="35" rx="8" ry="6.5" fill="#44403c" />
          <circle cx="49" cy="33.5" r="2.6" fill="#ffffff" stroke="none" />
          <circle cx="50" cy="33.5" r="1.2" fill="#0f172a" stroke="none" />
        </g>
      )}

      {item.kind === 'ROAST_LAMB' && (
        <g stroke="#292524" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
          <rect x="38" y="28" width="16" height="8" rx="4" fill="#f5f5f4" />
          <ellipse cx="27" cy="34" rx="18" ry="13" fill="#b45309" />
          <ellipse cx="25" cy="30" rx="11" ry="6" fill="#fbbf24" stroke="none" opacity="0.65" />
          <path d="M 20 18 Q 23 12 19 7 M 29 16 Q 32 10 28 5" fill="none" stroke="#ffffff" strokeWidth="2.4" opacity="0.85" />
        </g>
      )}

      {item.kind === 'GEM' && (() => {
        const hex = GEM_CATALOG[item.gemId]?.hex ?? '#38bdf8';
        return (
          <g stroke="#1b1428" strokeWidth="2.6" strokeLinejoin="round">
            <defs>
              <linearGradient id={`gem-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="35%" stopColor={hex} />
                <stop offset="100%" stopColor="#1b1428" />
              </linearGradient>
            </defs>
            <polygon points="32,8 50,24 44,48 32,56 20,48 14,24" fill={`url(#gem-${uid})`} />
            <polygon points="32,14 42,24 32,36 22,24" fill="#ffffff" opacity="0.52" stroke="none" />
          </g>
        );
      })()}

      {item.kind === 'METAL' && (() => {
        const isCoin =
          item.metalId === 'MET-01' || item.metalId === 'MET-02' || item.metalId === 'MET-03';
        const isBronze = item.metalId === 'MET-01' || item.metalId === 'MET-04';
        const isSilver = item.metalId === 'MET-02' || item.metalId === 'MET-05';
        const fill = isBronze ? '#d97706' : isSilver ? '#cbd5e1' : '#facc15';
        const hi = isBronze ? '#fde68a' : isSilver ? '#ffffff' : '#fef9c3';
        const ink = isBronze ? '#451a03' : isSilver ? '#1e293b' : '#422006';
        return isCoin ? (
          <g stroke={ink} strokeWidth="2.6">
            <circle cx="26" cy="36" r="14" fill={fill} />
            <circle cx="38" cy="28" r="14" fill={fill} />
            <circle cx="38" cy="28" r="8.5" fill="none" stroke={hi} strokeWidth="2.2" />
          </g>
        ) : (
          <g stroke={ink} strokeWidth="2.6" strokeLinejoin="round">
            <polygon points="16,22 48,22 56,44 8,44" fill={fill} />
            <polygon points="20,26 44,26 47,32 17,32" fill={hi} stroke="none" opacity="0.8" />
          </g>
        );
      })()}

      {item.kind === 'CROWN' && (
        <g stroke="#422006" strokeWidth="2.8" strokeLinejoin="round">
          <polygon points="10,46 8,20 22,32 32,14 42,32 56,20 54,46" fill="#facc15" />
          <rect x="10" y="42" width="44" height="7" rx="3" fill="#eab308" />
          <circle cx="32" cy="36" r="4" fill="#ef4444" strokeWidth="1.5" />
          <circle cx="19" cy="37" r="3" fill="#38bdf8" strokeWidth="1.5" />
          <circle cx="45" cy="37" r="3" fill="#22c55e" strokeWidth="1.5" />
        </g>
      )}

      {(item.kind === 'INTACT_BONE' || item.kind === 'BULK_BONE') && (
        <g stroke="#1c1917" strokeWidth="2.6" fill="#f5f5f4">
          <rect x="16" y="26" width="32" height="12" rx="4" />
          <circle cx="16" cy="25" r="6" />
          <circle cx="16" cy="39" r="6" />
          <circle cx="48" cy="25" r="6" />
          <circle cx="48" cy="39" r="6" />
        </g>
      )}

      {item.kind === 'INGREDIENT' && (
        <g stroke="#1b1428" strokeWidth="2.6" strokeLinejoin="round">
          {item.ingId === 'ING-01' ? (
            <>
              <rect x="27" y="34" width="10" height="20" rx="3" fill="#92400e" />
              <circle cx="32" cy="24" r="15" fill="#22c55e" />
              <circle cx="27" cy="20" r="5" fill="#86efac" stroke="none" />
            </>
          ) : item.ingId === 'ING-02' ? (
            <>
              <path d="M 32 10 L 50 30 L 42 52 L 32 56 L 22 52 L 14 30 Z" fill="#9333ea" />
              <path d="M 32 16 L 42 30 L 32 42 L 22 30 Z" fill="#e879f9" stroke="none" opacity="0.7" />
            </>
          ) : item.ingId === 'ING-03' ? (
            <>
              <rect x="26" y="10" width="12" height="9" rx="2" fill="#94a3b8" />
              <circle cx="32" cy="38" r="16" fill="#e2e8f0" />
              <path d="M 24 32 A 8 8 0 0 1 34 28" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <rect x="14" y="18" width="36" height="28" rx="12" fill="#e7e5e4" />
              <path d="M 18 32 Q 32 24 46 32" fill="none" stroke="#a8a29e" strokeWidth="3" />
            </>
          )}
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 5. VECTOR ROYAL PORTRAIT SVG
// ============================================================================

export const VectorRoyalPortraitSvg: React.FC<{
  royal: Pick<RoyalPerson, 'gender' | 'rank' | 'originFactionId' | 'currentFactionId' | 'isHostage'>;
  size?: number;
  className?: string;
}> = ({ royal, size = 56, className = '' }) => {
  const bannerHex = FACTION_TEMPLATES[royal.currentFactionId]?.bannerHex ?? '#be123c';
  const isKingQueen = royal.rank === 'BIO-04';

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`select-none ${className}`} aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="#fef3c7" stroke="#2d1e3e" strokeWidth="3" />
      {/* Royal Robe */}
      <path d="M 14 57 Q 18 38 32 38 Q 46 38 50 57 Z" fill={bannerHex} stroke="#1b1428" strokeWidth="2.6" />
      <path d="M 27 39 L 32 48 L 37 39" fill="#facc15" stroke="#1b1428" strokeWidth="1.8" />
      {/* Hair */}
      <circle
        cx="32"
        cy="27"
        r="13"
        fill={royal.gender === 'F' ? '#b45309' : '#451a03'}
        stroke="#1b1428"
        strokeWidth="2.4"
      />
      {/* Face */}
      <circle cx="32" cy="29" r="10.5" fill="#fde68a" stroke="#1b1428" strokeWidth="2.4" />
      {/* Eyes */}
      <circle cx="28.5" cy="28" r="1.8" fill="#0f172a" />
      <circle cx="35.5" cy="28" r="1.8" fill="#0f172a" />
      <path d="M 29 33 Q 32 35.5 35 33" fill="none" stroke="#7c2d12" strokeWidth="1.8" strokeLinecap="round" />
      {/* Crown or Tiara */}
      <polygon
        points={
          isKingQueen
            ? '20,20 21,9 27,15 32,7 37,15 43,9 44,20'
            : '22,20 24,12 29,17 32,10 35,17 40,12 42,20'
        }
        fill="#facc15"
        stroke="#422006"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Captive prison bars if hostage */}
      {royal.isHostage && (
        <g stroke="#334155" strokeWidth="3" opacity="0.82">
          <line x1="20" y1="6" x2="20" y2="58" />
          <line x1="32" y1="4" x2="32" y2="60" />
          <line x1="44" y1="6" x2="44" y2="58" />
        </g>
      )}
    </svg>
  );
};

// ============================================================================
// 6. VECTOR SETTLEMENT / CASTLE / LAIR SVG
// ============================================================================

export const VectorSettlementSvg: React.FC<{
  archetypeId: LairArchetypeId;
  ownerFactionId?: FactionId;
  hasCrown?: boolean;
  size?: number;
  className?: string;
}> = ({ archetypeId, ownerFactionId = 'PLAYER', hasCrown = false, size = 64, className = '' }) => {
  const banner = FACTION_TEMPLATES[ownerFactionId]?.bannerHex ?? '#facc15';
  const isCastle =
    archetypeId === 'LAIR-05' ||
    archetypeId === 'LAIR-07' ||
    archetypeId === 'LAIR-P01' ||
    archetypeId === 'LAIR-P02';
  const isHeaven = archetypeId === 'LAIR-P01';
  const isHell = archetypeId === 'LAIR-P02';
  const isForge = archetypeId === 'LAIR-02';
  const isCrypt = archetypeId === 'LAIR-03';
  const isMini = archetypeId === 'LAIR-M01';

  const wallColor = isHeaven
    ? '#fef9c3'
    : isHell
    ? '#3f1d28'
    : isForge
    ? '#57534e'
    : isCrypt
    ? '#cbd5e1'
    : '#d6d3d1';
  const roofColor = isHeaven
    ? '#facc15'
    : isHell
    ? '#e11d48'
    : isForge
    ? '#ea580c'
    : isCrypt
    ? '#0f766e'
    : banner;

  return (
    <svg width={size} height={size} viewBox="0 0 80 80" className={`select-none ${className}`} aria-hidden="true">
      {/* Ground island mound */}
      <ellipse
        cx="40"
        cy="66"
        rx={isMini ? 24 : 32}
        ry="9"
        fill={isHeaven ? '#fde047' : isHell ? '#991b1b' : '#4ade80'}
        stroke="#1b1428"
        strokeWidth="2.8"
      />
      {isCastle ? (
        <g stroke="#1b1428" strokeWidth="2.8" strokeLinejoin="round">
          {/* Side towers */}
          <rect x="14" y="32" width="14" height="32" rx="2" fill={wallColor} />
          <rect x="52" y="32" width="14" height="32" rx="2" fill={wallColor} />
          {/* Center Keep */}
          <rect x="26" y="22" width="28" height="42" rx="2" fill={wallColor} />
          {/* Spired roofs */}
          <polygon points="11,33 21,17 31,33" fill={roofColor} />
          <polygon points="49,33 59,17 69,33" fill={roofColor} />
          <polygon points="24,23 40,7 56,23" fill={roofColor} />
          {/* Gate Arch */}
          <path d="M 34 64 L 34 50 A 6 6 0 0 1 46 50 L 46 64 Z" fill="#3b1806" />
          {/* Banner flag */}
          <line x1="40" y1="8" x2="40" y2="2" stroke="#1b1428" strokeWidth="2.4" />
          <polygon points="40,2 56,6 40,10" fill={banner} strokeWidth="1.8" />
        </g>
      ) : (
        <g stroke="#1b1428" strokeWidth="2.8" strokeLinejoin="round">
          {/* Dragon Mountain Cavern / Roost */}
          <path d="M 12 64 L 28 24 L 40 34 L 52 18 L 68 64 Z" fill={wallColor} />
          <path d="M 30 64 Q 40 38 50 64 Z" fill={isForge ? '#f97316' : '#1e1b4b'} />
          {/* Roost Banner */}
          <line x1="52" y1="18" x2="52" y2="6" stroke="#1b1428" strokeWidth="2.6" />
          <polygon points="52,6 68,10 52,15" fill={banner} strokeWidth="2" />
        </g>
      )}
      {hasCrown && (
        <polygon
          points="30,14 31,5 36,10 40,3 44,10 49,5 50,14"
          fill="#facc15"
          stroke="#422006"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
};

// ============================================================================
// 7. VECTOR POI SVG (ALL 9 POIs INCLUDING EGG NESTS)
// ============================================================================

export const VectorPoiSvg: React.FC<{
  archetypeId: PoiArchetypeId;
  rarity?: EggRarityTier;
  hasStolenCrown?: boolean;
  size?: number;
  className?: string;
}> = ({ archetypeId, rarity = 'Common', hasStolenCrown = false, size = 56, className = '' }) => {
  if (archetypeId === 'POI-09') {
    const col: ColorSlotId =
      rarity === 'Planar'
        ? 'Y-P01'
        : rarity === 'Mythic'
        ? 'Y-M02'
        : rarity === 'Rare'
        ? 'Y-R03'
        : 'Y-C01';
    return <VectorEggSvg color={col} rarity={rarity} size={size} className={className} />;
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`select-none ${className}`} aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#fef3c7" stroke="#2d1e3e" strokeWidth="2.8" />
      {archetypeId === 'POI-01' && (
        /* Pastoral Village Cottage + Sheep */
        <g stroke="#1b1428" strokeWidth="2.4" strokeLinejoin="round">
          <rect x="16" y="30" width="26" height="20" rx="2" fill="#f5deb3" />
          <polygon points="12,31 29,15 46,31" fill="#e11d48" />
          <rect x="25" y="38" width="8" height="12" fill="#78350f" />
          <circle cx="48" cy="45" r="6" fill="#ffffff" />
          <circle cx="53" cy="45" r="2.5" fill="#44403c" />
        </g>
      )}
      {archetypeId === 'POI-02' && (
        /* Elemental Crystal Mine */
        <g stroke="#1b1428" strokeWidth="2.4" strokeLinejoin="round">
          <polygon points="12,50 28,20 46,50" fill="#64748b" />
          <polygon points="34,50 44,24 54,50" fill="#38bdf8" />
          <polygon points="22,50 32,14 42,50" fill="#facc15" />
        </g>
      )}
      {archetypeId === 'POI-03' && (
        /* Wild Dragon Roost Crag */
        <g stroke="#1b1428" strokeWidth="2.4" strokeLinejoin="round">
          <polygon points="12,52 32,14 52,52" fill="#78716c" />
          <path d="M 22 24 Q 32 16 42 24 L 32 30 Z" fill="#e11d48" />
        </g>
      )}
      {archetypeId === 'POI-04' && (
        /* Holy Shrine / Heaven Gate */
        <g stroke="#422006" strokeWidth="2.4" strokeLinejoin="round">
          <rect x="16" y="44" width="32" height="8" rx="2" fill="#fde047" />
          <rect x="20" y="22" width="6" height="22" fill="#ffffff" />
          <rect x="38" y="22" width="6" height="22" fill="#ffffff" />
          <path d="M 16 24 Q 32 8 48 24 Z" fill="#facc15" />
          <circle cx="32" cy="33" r="6" fill="#38bdf8" />
        </g>
      )}
      {archetypeId === 'POI-05' && (
        /* Unholy Hell Rift Altar */
        <g stroke="#1b1428" strokeWidth="2.4" strokeLinejoin="round">
          <ellipse cx="32" cy="34" rx="14" ry="18" fill="#9f1239" />
          <ellipse cx="32" cy="34" rx="7" ry="11" fill="#fb923c" />
          <rect x="14" y="46" width="36" height="7" rx="2" fill="#27272a" />
        </g>
      )}
      {archetypeId === 'POI-06' && (
        /* Dragon Graveyard Ribcage */
        <g stroke="#1c1917" strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M 16 48 Q 14 24 32 22 Q 50 24 48 48" stroke="#f5f5f4" strokeWidth="5" />
          <path d="M 16 48 Q 14 24 32 22 Q 50 24 48 48" />
          <circle cx="32" cy="40" r="8" fill="#e7e5e4" />
          <circle cx="29" cy="39" r="2" fill="#14b8a6" stroke="none" />
          <circle cx="35" cy="39" r="2" fill="#14b8a6" stroke="none" />
        </g>
      )}
      {(archetypeId === 'POI-07' || archetypeId === 'POI-08') && (
        /* Island / Planar Vault */
        <g stroke="#1b1428" strokeWidth="2.4" strokeLinejoin="round">
          <rect x="16" y="24" width="32" height="24" rx="5" fill="#f59e0b" />
          <rect x="16" y="22" width="32" height="10" rx="4" fill="#facc15" />
          <circle cx="32" cy="35" r="4" fill="#38bdf8" />
        </g>
      )}
      {hasStolenCrown && (
        <polygon
          points="20,16 21,6 27,12 32,4 37,12 43,6 44,16"
          fill="#facc15"
          stroke="#422006"
          strokeWidth="2"
        />
      )}
    </svg>
  );
};

// ============================================================================
// 8. VECTOR BIOME THUMBNAIL & EQUIPMENT ICONS
// ============================================================================

export const VectorBiomeThumbSvg: React.FC<{
  environmentId: EnvironmentId;
  size?: number;
  className?: string;
}> = ({ environmentId, size = 56, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const themes: Record<
    EnvironmentId,
    { sky1: string; sky2: string; hill: string; feature: string }
  > = {
    'ENV-01': { sky1: '#450a0a', sky2: '#f97316', hill: '#44403c', feature: '#facc15' },
    'ENV-02': { sky1: '#0369a1', sky2: '#bae6fd', hill: '#ffffff', feature: '#38bdf8' },
    'ENV-03': { sky1: '#1e1b4b', sky2: '#818cf8', hill: '#475569', feature: '#fde047' },
    'ENV-04': { sky1: '#064e3b', sky2: '#86efac', hill: '#15803d', feature: '#bef264' },
    'ENV-05': { sky1: '#0284c7', sky2: '#bae6fd', hill: '#22c55e', feature: '#fde047' },
    'ENV-06': { sky1: '#0f172a', sky2: '#14b8a6', hill: '#a8a29e', feature: '#99f6e4' },
    'ENV-P01': { sky1: '#2563eb', sky2: '#fef3c7', hill: '#ffffff', feature: '#facc15' },
    'ENV-P02': { sky1: '#1c050a', sky2: '#e11d48', hill: '#27272a', feature: '#fb923c' },
  };
  const t = themes[environmentId] ?? themes['ENV-05'];

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`rounded-xl select-none ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={`bio-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.sky1} />
          <stop offset="100%" stopColor={t.sky2} />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="12" fill={`url(#bio-${uid})`} stroke="#2d1e3e" strokeWidth="3" />
      <circle cx="46" cy="18" r="7" fill={t.feature} opacity="0.92" />
      <path d="M 4 50 L 22 26 L 38 42 L 50 30 L 60 50 L 60 60 L 4 60 Z" fill={t.hill} stroke="#2d1e3e" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
};

export const VectorWeaponSvg: React.FC<{
  weapon: WeaponSlotId;
  material: MaterialSlotId;
  size?: number;
  className?: string;
}> = ({ weapon, material, size = 48, className = '' }) => {
  const m = matColors(material);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`select-none ${className}`} aria-hidden="true">
      <g stroke={m.ink} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        {weapon === 'WP-01' && (
          <>
            <polygon points="10,50 48,12 56,8 52,16 14,54" fill={m.base} />
            <polygon points="14,38 26,50 18,52 12,46" fill={m.light} />
            <polygon points="36,24 46,32 32,32" fill="#facc15" strokeWidth="1.8" />
          </>
        )}
        {weapon === 'WP-02' && (
          <>
            <path d="M 20 12 Q 46 32 20 52" fill="none" stroke="#92400e" strokeWidth="5" />
            <line x1="20" y1="12" x2="20" y2="52" stroke="#fef3c7" strokeWidth="2" />
            <line x1="14" y1="32" x2="50" y2="32" stroke={m.base} strokeWidth="3" />
            <polygon points="46,26 56,32 46,38" fill={m.light} />
          </>
        )}
        {weapon === 'WP-03' && (
          <>
            <line x1="14" y1="52" x2="42" y2="24" stroke="#78350f" strokeWidth="5.5" />
            <rect
              x="31"
              y="10"
              width="22"
              height="16"
              rx="4"
              transform="rotate(45 42 18)"
              fill={m.base}
            />
          </>
        )}
        {weapon === 'WP-04' && (
          <>
            <polygon points="18,46 46,12 54,10 50,18 22,50" fill={m.light} />
            <line x1="12" y1="38" x2="26" y2="52" stroke="#facc15" strokeWidth="4.5" />
            <line x1="10" y1="54" x2="18" y2="46" stroke="#78350f" strokeWidth="4.5" />
          </>
        )}
      </g>
    </svg>
  );
};

export const VectorRelicSvg: React.FC<{
  form: LeftHandFormId;
  element: GemElement;
  size?: number;
  className?: string;
}> = ({ form, element, size = 48, className = '' }) => {
  const col = getGemElementHex(element);
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`select-none ${className}`} aria-hidden="true">
      <g stroke="#1b1428" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        {form === 'LH-01' && (
          <>
            <path d="M 16 12 L 48 12 L 48 34 Q 48 48 32 56 Q 16 48 16 34 Z" fill={col} />
            <path d="M 24 20 L 40 20 L 40 34 Q 40 42 32 47 Q 24 42 24 34 Z" fill="#ffffff" opacity="0.35" stroke="none" />
          </>
        )}
        {form === 'LH-02' && (
          <>
            <circle cx="32" cy="18" r="9" fill={col} />
            <circle cx="18" cy="42" r="9" fill={col} />
            <circle cx="46" cy="42" r="9" fill={col} />
            <circle cx="29" cy="15" r="3" fill="#ffffff" stroke="none" />
          </>
        )}
        {form === 'LH-03' && (
          <>
            <line x1="32" y1="56" x2="32" y2="20" stroke="#78350f" strokeWidth="5.5" />
            <circle cx="32" cy="16" r="10" fill={col} />
            <circle cx="29" cy="13" r="3.5" fill="#ffffff" stroke="none" />
          </>
        )}
        {form === 'LH-04' && (
          <>
            <polygon points="10,48 46,16 56,10 48,22 14,52" fill={col} />
            <line x1="18" y1="44" x2="46" y2="18" stroke="#ffffff" strokeWidth="2.2" />
          </>
        )}
      </g>
    </svg>
  );
};

// Re-export EggItem convenience type so callers have clean imports
export type { EggItem };
