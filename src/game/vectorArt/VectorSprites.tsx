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
import {
  getJrpgElementCssFilter,
  selectJrpgDragonSprite,
} from './jrpgSpriteEngine';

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

function matColors(mat: MaterialSlotId) {
  switch (mat) {
    case 'MAT-01':
      return { base: '#d97706', light: '#fde68a', dark: '#7c2d12', ink: '#290f05' };
    case 'MAT-02':
      return { base: '#cbd5e1', light: '#ffffff', dark: '#475569', ink: '#0f172a' };
    case 'MAT-03':
      return { base: '#facc15', light: '#fef9c3', dark: '#92400e', ink: '#2e1604' };
    case 'MAT-04':
      return { base: '#f3ede0', light: '#ffffff', dark: '#8c8376', ink: '#1c1917' };
  }
}

function resolveSvgDragonPalette(
  color: ColorSlotId,
  secondaryColor?: ColorSlotId
) {
  const c = COLOR_CATALOG[color] ?? COLOR_CATALOG['Y-C01'];
  const sec = secondaryColor ? COLOR_CATALOG[secondaryColor] : null;
  const isDarkCoat = color === 'Y-R02' || color === 'Y-M02' || color === 'Y-P02';

  const ink =
    color === 'Y-M02'
      ? '#120d26'
      : color === 'Y-P01'
      ? '#6b4f12'
      : mixHex(c.outlineHex, '#0c0816', 0.35);

  const mid = c.primaryHex;
  const lit = c.highlightHex;
  const shade = isDarkCoat ? mixHex(mid, '#05030a', 0.48) : mixHex(mid, ink, 0.36);

  let rim: string | null = null;
  if (color === 'Y-R02') rim = '#d896ff';
  else if (color === 'Y-M02') rim = '#a5b4fc';
  else if (color === 'Y-P02') rim = '#ff6b4a';
  else if (color === 'Y-R04') rim = '#ccfbf1';
  else if (color === 'Y-P01') rim = '#fef08a';
  else if (color === 'Y-C03') rim = '#fef08a';

  const belly =
    color === 'Y-M01'
      ? '#2dd4bf'
      : color === 'Y-P02'
      ? '#fb923c'
      : color === 'Y-M02'
      ? '#818cf8'
      : color === 'Y-R02'
      ? '#a855f7'
      : c.accentHex;

  const eye =
    color === 'Y-M01'
      ? '#2dd4bf'
      : color === 'Y-P02'
      ? '#ffbe0b'
      : color === 'Y-P01'
      ? '#38bdf8'
      : color === 'Y-R02'
      ? '#f0abfc'
      : color === 'Y-M02'
      ? '#67e8f9'
      : '#fef08a';

  const wingMembrane =
    color === 'Y-P01'
      ? '#fffdf5'
      : color === 'Y-P02'
      ? '#e11d48'
      : color === 'Y-M02'
      ? '#312e81'
      : color === 'Y-R02'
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
    secondaryLit: sec ? sec.highlightHex : null,
  };
}

function starPath(cx: number, cy: number, outerR: number, innerR: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

// ============================================================================
// 1. VECTOR DRAGON SVG (MODERN ARCADE 4-AXIS GENETICS + OPTIONAL RIDER)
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
  const w = width ?? size;
  const h = height ?? size;

  // In live browser UI (Title Screen, Lair, Breeding, World Map), render the Post-SNES JRPG sprite
  if (typeof window !== 'undefined') {
    const sel = selectJrpgDragonSprite(dragon, loadout);
    const cssFilter = sel.needsElementShader
      ? getJrpgElementCssFilter(
          sel.hasBuiltInRider ? 'X-C01' : dragon.body,
          dragon.color
        )
      : undefined;
    const isGhost = dragon.color === 'Y-R04';
    return (
      <img
        src={sel.src}
        alt={`${bodySpec.name} Dragon`}
        width={w}
        height={h}
        draggable={false}
        className={`object-contain select-none ${className}`}
        style={{
          transform: flipX ? 'scaleX(-1)' : undefined,
          filter: cssFilter,
          opacity: isGhost ? 0.86 : undefined,
        }}
      />
    );
  }

  const pal = resolveSvgDragonPalette(dragon.color, dragon.secondaryColor);
  const isNoble = bodySpec.isNoble;
  const isDrake = dragon.body === 'X-C01';
  const isDragon = dragon.body === 'X-C02';
  const isWyvern = dragon.body === 'X-C03';
  const isRampant = dragon.body === 'X-C04';

  const isEastLung = dragon.body === 'X-N01';
  const isSeaDragon = dragon.body === 'X-N02';
  const isFeatheredSerpent = dragon.body === 'X-N03';
  const isThickLinnorm = dragon.body === 'X-N04';

  const isAngel = dragon.color === 'Y-P01' || dragon.propulsion === 'W-P01';
  const isDemon = dragon.color === 'Y-P02' || dragon.propulsion === 'W-P02';
  const isFeather = dragon.propulsion === 'W-W02' || isAngel;
  const isBlade = dragon.propulsion === 'W-W04';
  const isSpiked = dragon.propulsion === 'W-W03' || isDemon;
  const isGhost = dragon.color === 'Y-R04';
  const isHeavyMaw = dragon.head === 'Z-03';

  // Common torso path (species-specific modern arcade silhouette)
  const commonTorsoD = isRampant
    ? 'M 43 69 Q 40 50 51 39 Q 65 36 70 50 Q 71 67 57 73 Q 47 74 43 69 Z'
    : isDrake
    ? 'M 33 61 L 41 47 L 64 44 L 77 55 L 70 70 L 43 71 Z'
    : isWyvern
    ? 'M 35 61 Q 47 48 67 49 Q 76 55 69 66 Q 53 69 35 61 Z'
    : 'M 34 60 Q 45 46 65 46 Q 77 53 72 66 Q 57 72 40 68 Z';

  // Continuous tapered Noble serpentine ribbon path (thick shoulder tapering sleekly to tail tip!)
  const nobleRibbonD = isThickLinnorm
    ? 'M 86 35 C 74 52, 60 30, 44 45 C 31 58, 22 52, 13 48 C 21 63, 35 72, 49 60 C 61 49, 73 70, 88 53 Z'
    : isFeatheredSerpent
    ? 'M 87 38 C 75 51, 60 32, 44 47 C 31 59, 21 53, 13 48 C 21 59, 34 67, 48 56 C 61 45, 74 63, 88 49 Z'
    : 'M 86 36 C 75 51, 60 31, 44 46 C 31 59, 21 53, 13 48 C 21 61, 35 69, 49 58 C 61 47, 74 67, 88 51 Z';

  // Reusable Modern Arcade Wing renderer (back + foreground)
  const renderWing = (isBack: boolean) => {
    const fillMem = isBack ? pal.wingMembraneDark : pal.wingMembrane;
    const fillSpar = isBack ? pal.shade : pal.lit;
    const span = isDrake ? 34 : isWyvern ? 48 : isRampant ? 42 : 44;
    const sx = isRampant ? 52 : 53;
    const sy = isRampant ? 46 : 53;
    const ex = sx - span * (isFeather ? 0.56 : 0.5);
    const ey = sy - (isRampant ? 26 : 22);
    const tx = sx - span * (isBlade ? 1.12 : 1.04);
    const ty = sy - (isRampant ? 14 : 9);

    if (isFeather) {
      const primFill = isAngel
        ? isBack
          ? '#cbd5e1'
          : '#ffffff'
        : isBack
        ? pal.shade
        : pal.lit;
      const tipFill = isAngel ? '#facc15' : isBack ? pal.ink : pal.mid;
      const wingPath = `M ${sx} ${sy} L ${ex} ${ey} L ${tx} ${ty} L ${tx + span * 0.24} ${sy + 3} L ${tx + span * 0.16} ${sy + 7} L ${tx + span * 0.42} ${sy + 9} L ${tx + span * 0.38} ${sy + 12} L ${tx + span * 0.62} ${sy + 10} L ${tx + span * 0.62} ${sy + 13} L ${sx - 4} ${sy + 7} Z`;
      return (
        <g
          transform={isBack ? 'translate(6, -5) scale(0.86)' : undefined}
          className={animated ? (isBack ? 'vec-wing-back' : 'vec-wing') : undefined}
        >
          <defs>
            <clipPath id={`fw-${uid}-${isBack ? 'b' : 'f'}`}>
              <path d={wingPath} />
            </clipPath>
          </defs>
          <path d={wingPath} fill={primFill} stroke="none" />
          <g clipPath={`url(#fw-${uid}-${isBack ? 'b' : 'f'})`} stroke="none">
            <path
              d={`M ${tx - 4} ${ty - 2} L ${tx + span * 0.28} ${sy + 14} L ${sx} ${sy + 14} L ${sx} ${sy + 26} L ${tx - 8} ${sy + 26} Z`}
              fill={tipFill}
            />
            <path
              d={`M ${sx} ${sy - 2} L ${ex} ${ey} L ${tx * 0.72 + sx * 0.28} ${(ey + ty) * 0.5 + 3} L ${ex + 4} ${sy + 1} L ${sx - 4} ${sy + 3} Z`}
              fill={isAngel ? '#fef08a' : isBack ? pal.mid : pal.accent}
            />
          </g>
          <path d={wingPath} fill="none" stroke={pal.ink} strokeWidth="2.4" />
          <path
            d={`M ${ex} ${ey + 4} L ${tx + span * 0.24} ${sy + 3} M ${ex + 5} ${ey + 7} L ${tx + span * 0.42} ${sy + 9} M ${ex + 10} ${ey + 10} L ${tx + span * 0.62} ${sy + 10}`}
            stroke={pal.ink}
            strokeWidth="1.5"
            fill="none"
          />
        </g>
      );
    }

    if (isBlade) {
      const bladeD = `M ${sx + 2} ${sy} L ${ex} ${ey} L ${tx} ${ty} L ${sx - span * 0.78} ${sy + 6} L ${sx - span * 0.6} ${sy + 1} L ${sx - span * 0.44} ${sy + 9} L ${sx - 5} ${sy + 6} Z`;
      return (
        <g
          transform={isBack ? 'translate(6, -5) scale(0.86)' : undefined}
          className={animated ? (isBack ? 'vec-wing-back' : 'vec-wing') : undefined}
        >
          <path d={bladeD} fill={fillMem} stroke={pal.ink} strokeWidth="2.4" />
          <path
            d={`M ${sx + 2} ${sy} L ${ex} ${ey} L ${tx} ${ty} L ${ex + 4} ${ey + 6} Z`}
            fill={isBack ? pal.lit : '#ffffff'}
            opacity={isBack ? 0.45 : 0.85}
            stroke="none"
          />
          <line
            x1={ex + 2}
            y1={ey + 5}
            x2={tx + 6}
            y2={ty + 4}
            stroke={pal.accent}
            strokeWidth="2"
          />
          <path d={bladeD} fill="none" stroke={pal.ink} strokeWidth="2.4" />
        </g>
      );
    }

    // Bat / Spiked / Demon scalloped dragon wing
    const f1x = sx - span * 0.72;
    const f1y = sy + 10;
    const f2x = sx - span * 0.38;
    const f2y = sy + 12;
    const batD = `M ${sx} ${sy} L ${ex} ${ey} L ${tx} ${ty} Q ${sx - span * 0.86} ${sy + 2} ${f1x} ${f1y} Q ${sx - span * 0.54} ${sy + 2} ${f2x} ${f2y} Q ${sx - span * 0.18} ${sy + 3} ${sx - 5} ${sy + 6} Z`;

    return (
      <g
        transform={isBack ? 'translate(6, -5) scale(0.86)' : undefined}
        className={animated ? (isBack ? 'vec-wing-back' : 'vec-wing') : undefined}
      >
        <defs>
          <clipPath id={`bw-${uid}-${isBack ? 'b' : 'f'}`}>
            <path d={batD} />
          </clipPath>
        </defs>
        <path d={batD} fill={fillMem} stroke="none" />
        <g clipPath={`url(#bw-${uid}-${isBack ? 'b' : 'f'})`} stroke="none">
          <path
            d={`M ${sx} ${sy} L ${ex} ${ey} L ${f2x} ${f2y} L ${sx - 5} ${sy + 8} Z`}
            fill={pal.wingMembraneDark}
          />
          {isDemon && (
            <path
              d={`M ${ex + 3} ${ey + 4} L ${tx + 5} ${ty + 5} M ${ex + 3} ${ey + 5} L ${f1x + 3} ${f1y - 4}`}
              stroke="#ff9e00"
              strokeWidth="2"
              fill="none"
            />
          )}
          {dragon.color === 'Y-M04' && pal.secondaryLit && (
            <polygon
              points={`${ex - 2},${ey} ${ex - 9},${ey + 4} ${f1x - 4},${f1y} ${f1x + 6},${f1y}`}
              fill={pal.secondaryLit}
            />
          )}
          {dragon.color === 'Y-M02' && (
            <g fill="#ffffff">
              <path d={starPath((ex + f1x) * 0.5, (ey + f1y) * 0.5, 3.2, 1.1)} />
              <path d={starPath((ex + f2x) * 0.5, (ey + f2y) * 0.5 + 1, 2.4, 0.9)} />
            </g>
          )}
        </g>
        <path d={batD} fill="none" stroke={pal.ink} strokeWidth="2.4" />
        {/* Wing-finger spars */}
        <path
          d={`M ${ex} ${ey + 1} L ${f1x} ${f1y} M ${ex} ${ey + 1} L ${f2x} ${f2y}`}
          stroke={pal.ink}
          strokeWidth="2"
          fill="none"
        />
        {/* Muscular leading-edge wing spar */}
        <path
          d={`M ${sx} ${sy} L ${ex} ${ey} L ${tx} ${ty}`}
          stroke={pal.ink}
          strokeWidth="5.6"
          fill="none"
        />
        <path
          d={`M ${sx} ${sy} L ${ex} ${ey} L ${tx} ${ty}`}
          stroke={fillSpar}
          strokeWidth="2.6"
          fill="none"
        />
        {pal.rim && !isBack && (
          <path
            d={`M ${sx - 2} ${sy - 1.5} L ${ex} ${ey - 1.5} L ${tx + 2} ${ty - 1}`}
            stroke={pal.rim}
            strokeWidth="1.5"
            fill="none"
          />
        )}
        {/* Oversized wing-elbow thumb spike for Spiked & Demon wings */}
        {isSpiked && (
          <>
            <polygon
              points={`${ex - 3},${ey + 1} ${ex + 2},${ey - 11} ${ex + 5},${ey + 1}`}
              fill={isDemon ? '#fb923c' : pal.accent}
              stroke={pal.ink}
              strokeWidth="1.9"
            />
            <polygon
              points={`${f1x - 2},${f1y - 2} ${f1x - 5},${f1y + 6} ${f1x + 3},${f1y - 1}`}
              fill={isDemon ? '#fb923c' : pal.accent}
              stroke={pal.ink}
              strokeWidth="1.6"
            />
          </>
        )}
      </g>
    );
  };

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
        <radialGradient id={`aura-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pal.lit} stopOpacity="0.32" />
          <stop offset="100%" stopColor={pal.mid} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`torso-clip-${uid}`}>
          <path d={commonTorsoD} />
        </clipPath>
        <clipPath id={`noble-clip-${uid}`}>
          <path d={nobleRibbonD} />
        </clipPath>
      </defs>

      {/* Subtle atmospheric glow */}
      <ellipse cx="58" cy="56" rx="46" ry="29" fill={`url(#aura-${uid})`} />

      <g className={animated ? 'vec-float' : undefined}>
        {isNoble ? (
          /* ================================================================
             WINGLESS NOBLE SERPENTINE LOOP DRAGON (CONTINUOUS TAPERED RIBBON)
             ================================================================ */
          <g stroke={pal.ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
            {/* Axis-W Stylized Propulsion Wake */}
            {isAngel ? (
              <g fill="#fef08a" stroke="#ffffff" strokeWidth="1.4" opacity="0.82">
                <polygon points="62,40 46,20 36,28 52,44" />
                <polygon points="44,48 28,32 22,40 38,52" />
              </g>
            ) : isDemon ? (
              <g stroke="none" opacity="0.82">
                <polygon points="64,38 52,22 58,39" fill="#ff9e00" />
                <polygon points="45,45 33,31 41,47" fill="#f43f5e" />
                <polygon points="28,53 16,42 25,55" fill="#ff9e00" />
              </g>
            ) : dragon.propulsion === 'W-A03' ? (
              /* Wind Plume slipstream speed ribbons */
              <g fill="none" stroke={pal.accent} strokeWidth="2.4" opacity="0.82">
                <path d="M 70 30 Q 52 24 38 34" />
                <path d="M 56 66 Q 38 74 22 64" />
                <path d="M 38 40 Q 22 36 10 44" />
              </g>
            ) : dragon.propulsion === 'W-A02' ? (
              /* Sea Water crescent foam crests */
              <g fill="none" stroke="#67e8f9" strokeWidth="2.4" opacity="0.84">
                <path d="M 66 32 Q 54 22 46 34" />
                <path d="M 52 68 Q 38 76 30 66" />
                <path d="M 30 44 Q 20 36 14 46" />
              </g>
            ) : dragon.propulsion === 'W-A04' ? (
              /* Rime / Ash crystalline diamonds */
              <g fill={pal.lit} stroke={pal.ink} strokeWidth="1.4" opacity="0.86">
                <polygon points="60,26 65,32 60,38 55,32" />
                <polygon points="36,64 41,70 36,76 31,70" />
                <polygon points="22,38 26,43 22,48 18,43" />
              </g>
            ) : (
              /* W-A01 Cloud Mist crisp outlined cumulus curls */
              <g fill="#ffffff" stroke={pal.ink} strokeWidth="1.5" opacity="0.84">
                <circle cx="58" cy="30" r="7" />
                <circle cx="65" cy="29" r="5" />
                <circle cx="38" cy="68" r="6.5" />
                <circle cx="44" cy="67" r="4.5" />
                <circle cx="22" cy="42" r="5" />
              </g>
            )}

            {/* Species Tail Fin / Plume / Axe Tip */}
            {isSeaDragon ? (
              <path
                d="M 16 49 Q 8 34 2 37 Q 9 48 2 60 Q 9 63 16 49 Z"
                fill={pal.wingMembrane}
              />
            ) : isFeatheredSerpent ? (
              <polygon
                points="16,49 4,37 8,45 1,49 8,53 4,61"
                fill={pal.accent}
              />
            ) : isThickLinnorm ? (
              <polygon
                points="16,46 6,38 1,49 6,60 16,52"
                fill={pal.lit}
              />
            ) : (
              <path
                d="M 16 49 Q 9 39 2 43 L 7 49 L 1 54 Q 9 60 16 49 Z"
                fill={pal.accent}
              />
            )}

            {/* Dorsal Sail-Fin (Sea Dragon) or Crisp Angular Dorsal Spines / Plumes / Scutes */}
            {isSeaDragon ? (
              <path
                d="M 78 40 L 71 27 L 64 36 L 56 26 L 47 40 L 38 37 L 28 48 L 19 46 L 22 52 L 45 48 L 62 41 L 80 43 Z"
                fill={pal.wingMembrane}
                strokeWidth="2.1"
              />
            ) : isThickLinnorm ? (
              <g fill={pal.accent} strokeWidth="2">
                <polygon points="75,39 70,30 62,32 65,41" />
                <polygon points="56,39 49,31 42,35 46,44" />
                <polygon points="36,48 29,41 23,44 27,51" />
              </g>
            ) : (
              <g fill={isFeatheredSerpent ? pal.lit : pal.accent} strokeWidth="2">
                <polygon points="76,40 70,28 65,41" />
                <polygon points="62,40 54,27 49,42" />
                <polygon points="44,47 36,37 32,50" />
                <polygon points="28,51 22,42 19,52" />
              </g>
            )}

            {/* Unified Continuous Tapered Ribbon Body with Hard-Edge Cel Shading */}
            <path d={nobleRibbonD} fill={pal.mid} stroke="none" />
            <g clipPath={`url(#noble-clip-${uid})`} stroke="none">
              {/* Top dorsal highlight band */}
              <path
                d="M 86 35 C 74 51, 60 30, 44 45 C 31 58, 22 52, 13 48 L 13 40 C 30 40, 58 24, 88 32 Z"
                fill={pal.lit}
              />
              {/* Bottom shadow + segmented ventral belly plate band */}
              <path
                d="M 13 50 C 21 62, 35 71, 49 59 C 61 48, 74 68, 88 52 L 88 60 C 70 76, 30 78, 13 56 Z"
                fill={pal.belly}
              />
              {/* Ventral plate rib ticks */}
              <path
                d="M 30 57 L 28 65 M 40 57 L 39 66 M 51 52 L 52 60 M 62 49 L 61 58 M 73 53 L 72 62"
                stroke={pal.ink}
                strokeWidth="1.5"
                opacity="0.45"
                fill="none"
              />
              {/* Special Coat Overlays */}
              {dragon.color === 'Y-M04' && (
                <path
                  d="M 32 48 L 36 65 M 48 40 L 52 60 M 65 39 L 69 60 M 78 40 L 81 58"
                  stroke={pal.secondaryLit ?? '#ffe838'}
                  strokeWidth="4"
                  fill="none"
                />
              )}
              {dragon.color === 'Y-M02' && (
                <g fill="#ffffff">
                  <path d={starPath(35, 56, 3.3, 1.1)} />
                  <path d={starPath(54, 46, 3.8, 1.3)} />
                  <path d={starPath(72, 52, 3.0, 1.0)} />
                </g>
              )}
              {dragon.color === 'Y-M01' && (
                <path
                  d="M 32 50 L 35 63 M 45 45 L 48 59 M 58 43 L 61 57 M 72 45 L 75 58"
                  stroke="#1c1917"
                  strokeWidth="2.4"
                  fill="none"
                />
              )}
              {dragon.color === 'Y-P02' && (
                <path
                  d="M 22 52 L 38 58 L 54 45 L 70 54 L 84 44"
                  stroke="#ff9e00"
                  strokeWidth="2.4"
                  fill="none"
                />
              )}
              {dragon.color === 'Y-M03' && (
                <path
                  d="M 20 50 Q 48 39 84 42"
                  stroke="#ffffff"
                  strokeWidth="2.8"
                  opacity="0.82"
                  fill="none"
                />
              )}
              {dragon.color === 'Y-C03' && (
                <path
                  d="M 24 52 L 38 56 L 46 47 L 58 50 L 72 44 L 82 48"
                  stroke="#fef08a"
                  strokeWidth="2.3"
                  fill="none"
                />
              )}
            </g>

            {/* One Bold Continuous Outer Ink Contour + Dark-Coat Dorsal Rim */}
            <path d={nobleRibbonD} fill="none" stroke={pal.ink} strokeWidth="2.6" />
            {pal.rim && (
              <path
                d="M 85 36 C 74 51, 60 31, 44 46 C 31 58, 22 52, 16 49"
                fill="none"
                stroke={pal.rim}
                strokeWidth="1.7"
              />
            )}

            {/* Species Foreground Limbs, Flippers & Collars */}
            {isSeaDragon && (
              <g fill={pal.lit} strokeWidth="2.1">
                <polygon points="44,58 34,74 24,69 34,58" />
                <polygon points="69,56 62,73 52,69 60,56" />
              </g>
            )}
            {(isEastLung || isThickLinnorm) && (
              <g>
                <polygon
                  points={
                    isThickLinnorm
                      ? '73,54 78,66 72,72 67,70 69,63 65,55'
                      : '73,54 77,65 72,70 68,68 70,62 67,55'
                  }
                  fill={pal.mid}
                  strokeWidth="2.1"
                />
                <polygon
                  points="71,69 80,70 74,73 78,76 68,71"
                  fill={pal.accent}
                  strokeWidth="1.5"
                />
                {isEastLung && (
                  <>
                    <polygon
                      points="49,57 52,67 48,72 44,70 46,64 43,58"
                      fill={pal.mid}
                      strokeWidth="2.1"
                    />
                    <polygon
                      points="47,71 55,72 50,75 53,77 44,72"
                      fill={pal.accent}
                      strokeWidth="1.5"
                    />
                  </>
                )}
              </g>
            )}
            {isFeatheredSerpent && (
              /* Quetzalcoatl Geometric Feather-Fan Collar */
              <polygon
                points="84,38 76,22 73,31 66,27 72,39 69,54 77,60 85,48"
                fill={pal.accent}
                strokeWidth="2.1"
              />
            )}
            {isEastLung && (
              /* Imperial Swept Mane Tufts */
              <polygon
                points="85,37 73,26 77,35 69,34 79,43"
                fill={pal.accent}
                strokeWidth="2.0"
              />
            )}
          </g>
        ) : (
          /* ================================================================
             COMMON WINGED DRAGON (SCULPTED MODERN ARCADE ANATOMY)
             ================================================================ */
          <g stroke={pal.ink} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
            {/* 1. Back Wing */}
            {renderWing(true)}

            {/* 2. Sculpted Tapered Tail (filled polygon, not stick stroke) */}
            <g>
              <path
                d={
                  isWyvern
                    ? 'M 42 56 Q 24 72 10 53 Q 6 43 13 37 L 15 40 Q 12 45 16 51 Q 27 65 44 65 Z'
                    : isDrake
                    ? 'M 42 54 Q 26 62 14 53 L 14 58 Q 27 70 44 67 Z'
                    : 'M 42 56 Q 25 65 13 54 L 13 57 Q 26 70 44 65 Z'
                }
                fill={pal.mid}
              />
              {/* Tail tip spade / Drake club / Wyvern neon venom stinger */}
              <polygon
                points={
                  isWyvern
                    ? '14,39 3,31 9,41 5,48 16,42'
                    : isDrake
                    ? '16,52 6,48 2,55 6,62 16,59'
                    : '15,55 5,49 9,56 5,62'
                }
                fill={isWyvern ? '#8eff1a' : pal.accent}
                strokeWidth="2"
              />
            </g>

            {/* 3. Far Sculpted Legs */}
            <polygon
              points={
                isDrake
                  ? '45,64 40,74 45,82 51,82 48,74 52,65'
                  : '46,64 41,73 46,81 50,81 47,73 51,65'
              }
              fill={pal.shade}
              strokeWidth="2.1"
            />
            <polygon
              points="46,80 55,82 49,84 53,86 44,83"
              fill={pal.accent}
              strokeWidth="1.4"
            />
            {isDragon && (
              <>
                <polygon
                  points="63,63 67,72 70,80 74,80 71,72 68,63"
                  fill={pal.shade}
                  strokeWidth="2.1"
                />
                <polygon
                  points="69,79 77,81 72,83 75,85 68,82"
                  fill={pal.accent}
                  strokeWidth="1.4"
                />
              </>
            )}

            {/* 4. Sculpted Species Torso + Clipped Cel Lighting & Coat Shaders */}
            <path d={commonTorsoD} fill={pal.mid} stroke="none" />
            <g clipPath={`url(#torso-clip-${uid})`} stroke="none">
              {/* Top-lit bright cel plane */}
              <ellipse cx="57" cy="46" rx="22" ry="10" fill={pal.lit} />
              {/* Underside cel shadow */}
              <ellipse cx="53" cy="68" rx="24" ry="9" fill={pal.shade} />
              {/* Segmented belly armor plates */}
              <ellipse
                cx={isRampant ? 64 : 58}
                cy={isRampant ? 56 : 66}
                rx={isRampant ? 7 : isDrake ? 15 : 13}
                ry={isRampant ? 13 : 6.5}
                fill={pal.belly}
              />
              <path
                d="M 48 61 L 46 71 M 55 61 L 53 71 M 62 61 L 60 71 M 68 61 L 66 71"
                stroke={pal.ink}
                strokeWidth="1.5"
                opacity="0.42"
                fill="none"
              />

              {/* Axis-Y Special Coat Shaders */}
              {dragon.color === 'Y-M04' && (
                <g fill={pal.secondaryLit ?? '#ffe838'}>
                  <polygon points="44,44 49,44 44,65 40,63" />
                  <polygon points="53,44 58,44 53,65 49,63" />
                  <polygon points="62,44 67,44 62,65 58,63" />
                </g>
              )}
              {dragon.color === 'Y-M01' && (
                <>
                  <ellipse cx="57" cy="57" rx="10" ry="5" fill="#2dd4bf" />
                  <path
                    d="M 47 50 Q 45 58 49 66 M 54 49 Q 52 58 56 66 M 61 50 Q 59 58 63 66"
                    stroke="#1c1917"
                    strokeWidth="2.5"
                    fill="none"
                  />
                </>
              )}
              {dragon.color === 'Y-M02' && (
                <g fill="#ffffff">
                  <path d={starPath(48, 55, 3.6, 1.2)} />
                  <path d={starPath(59, 52, 4.1, 1.4)} />
                  <path d={starPath(65, 60, 2.7, 1.0)} />
                </g>
              )}
              {dragon.color === 'Y-P02' && (
                <path
                  d="M 42 58 L 51 53 L 59 59 L 69 54"
                  stroke="#ff9e00"
                  strokeWidth="2.4"
                  fill="none"
                />
              )}
              {dragon.color === 'Y-M03' && (
                <g fill="#ffffff" opacity="0.78">
                  <polygon points="47,44 53,44 45,72 40,72" />
                  <polygon points="58,44 62,44 54,72 51,72" />
                </g>
              )}
              {dragon.color === 'Y-C03' && (
                <path
                  d="M 43 59 L 52 53 L 56 58 L 67 52"
                  stroke="#fef08a"
                  strokeWidth="2.4"
                  fill="none"
                />
              )}
              {isDrake && (
                <polygon
                  points="57,46 70,48 67,57 55,55"
                  fill={pal.lit}
                  stroke={pal.ink}
                  strokeWidth="1.8"
                />
              )}
            </g>
            {/* Torso bold outline + dark-coat top rim */}
            <path d={commonTorsoD} fill="none" stroke={pal.ink} strokeWidth="2.6" />
            {pal.rim && (
              <path
                d={
                  isRampant
                    ? 'M 43 53 Q 49 38 64 41'
                    : 'M 41 49 Q 55 44 69 48'
                }
                fill="none"
                stroke={pal.rim}
                strokeWidth="1.7"
              />
            )}

            {/* Near Hind Leg + Forelegs / Rampant Slashing Foreclaws */}
            <polygon
              points={
                isDrake
                  ? '50,65 46,75 51,83 57,83 54,75 58,66'
                  : '51,65 47,74 52,82 56,82 53,74 56,66'
              }
              fill={pal.mid}
              strokeWidth="2.1"
            />
            <polygon
              points="52,81 61,83 55,85 59,87 50,84"
              fill={pal.accent}
              strokeWidth="1.4"
            />

            {isDragon && (
              <>
                <polygon
                  points="66,63 70,73 74,81 78,81 75,72 71,63"
                  fill={pal.mid}
                  strokeWidth="2.1"
                />
                <polygon
                  points="73,80 82,82 76,84 79,86 72,83"
                  fill={pal.accent}
                  strokeWidth="1.4"
                />
              </>
            )}

            {isRampant && (
              <g>
                <polygon
                  points="64,49 77,50 84,45 83,51 75,56 63,56"
                  fill={pal.lit}
                  strokeWidth="2.1"
                />
                <polygon
                  points="82,45 91,42 85,49 92,50 82,52"
                  fill={pal.accent}
                  strokeWidth="1.5"
                />
              </g>
            )}

            {/* 5. Sculpted Tapered S-Curve Neck + Dorsal Spikes */}
            <path
              d={
                isRampant
                  ? 'M 63 45 Q 67 36 71 31 L 78 38 Q 73 46 69 52 Z'
                  : 'M 64 48 Q 69 40 74 35 L 81 42 Q 75 50 70 57 Z'
              }
              fill={pal.mid}
              strokeWidth="2.5"
            />
            <polygon
              points={isRampant ? '65,41 60,34 69,37' : '66,45 62,38 71,41'}
              fill={pal.accent}
              strokeWidth="1.6"
            />

            {/* 6. Mounted Rider (placed cleanly in front of near wing shoulder) */}
            {/* Rendered in shared section below */}

            {/* 7. Foreground Wing */}
            {renderWing(false)}
          </g>
        )}

        {/* ================================================================
            MOUNTED MODERN ARCADE DRAGON KNIGHT RIDER (OPTIONAL)
            ================================================================ */}
        {loadout && (() => {
          const armCol = matColors(loadout.armourMaterial);
          const helmCol = matColors(loadout.helmetMaterial);
          const weapCol = matColors(loadout.weaponMaterial);
          const relicHex = getGemElementHex(loadout.leftHandElement);
          const ink = '#120d1f';
          const hasCrown =
            loadout.helmet === 'H-REG-02' ||
            loadout.helmet === 'H-REG-03' ||
            Boolean(loadout.equippedCrownId);

          return (
            <g
              transform={
                isNoble
                  ? 'translate(62, 34)'
                  : isRampant
                  ? 'translate(57, 36)'
                  : 'translate(59, 44)'
              }
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              {/* Saddle harness */}
              <polygon
                points="-8,1 -5,-3 6,-3 9,1 5,4 -5,4"
                fill="#5c2d16"
                stroke={ink}
                strokeWidth="1.8"
              />
              {/* Angular two-tone heroic banner cape with gold trim */}
              <polygon
                points="-2,-13 -14,-11 -24,-5 -19,-1 -22,3 -5,0"
                fill={loadout.helmet === 'H-REG-03' ? '#7c3aed' : '#e11d48'}
                stroke={ink}
                strokeWidth="1.9"
              />
              <line x1="-4" y1="-11.5" x2="-20" y2="-5.5" stroke="#facc15" strokeWidth="1.3" />

              {/* Cuirass + Shoulder Pauldron */}
              <polygon
                points="-6,-15 6,-15 5,-1 -5,-1"
                fill={armCol.base}
                stroke={ink}
                strokeWidth="2"
              />
              <polygon points="-6,-15 -1,-15 -1,-1 -5,-1" fill={armCol.dark} stroke="none" />
              <polygon points="1,-14 5,-14 3,-4 1,-4" fill={armCol.light} stroke="none" />
              <polygon
                points="-6,-15 6,-15 5,-1 -5,-1"
                fill="none"
                stroke={ink}
                strokeWidth="2"
              />
              <polygon
                points="-5,-14 2,-15 3,-10 -5,-10"
                fill={armCol.light}
                stroke={ink}
                strokeWidth="1.6"
              />

              {/* Sculpted Knight Helmet + Visor */}
              <polygon
                points="-6,-17 -5,-24 1,-26 7,-23 7,-18 2,-14 -5,-15"
                fill={helmCol.base}
                stroke={ink}
                strokeWidth="2"
              />
              <polygon points="1,-22 7,-21 6,-18.5 1,-19" fill="#090d16" stroke="none" />

              {/* Sovereign Crown or Plume */}
              {hasCrown ? (
                <g>
                  <polygon
                    points="-6,-24 -6.5,-31 -2,-27 0.5,-33 3,-27 7,-31 6,-24"
                    fill={loadout.helmet === 'H-REG-03' ? '#38bdf8' : '#facc15'}
                    stroke={loadout.helmet === 'H-REG-03' ? '#0c4a6e' : '#422006'}
                    strokeWidth="1.7"
                  />
                  <polygon
                    points="0.5,-29 2,-27 0.5,-25 -1,-27"
                    fill={loadout.helmet === 'H-REG-03' ? '#ffffff' : '#ef4444'}
                    stroke="none"
                  />
                </g>
              ) : (
                <path
                  d="M -1 -25 Q -10 -32 -17 -25 L -12 -24 Q -7 -23 -2 -23 Z"
                  fill="#f97316"
                  stroke={ink}
                  strokeWidth="1.6"
                />
              )}

              {/* Left-Hand Kite Shield / Relic Emblem */}
              <polygon
                points="-7,-13 1,-13 1,-6 -3,-1 -7,-6"
                fill={armCol.base}
                stroke={ink}
                strokeWidth="1.7"
              />
              <polygon
                points="-5.5,-11.5 -0.5,-11.5 -0.5,-6.5 -3,-3 -5.5,-6.5"
                fill={relicHex}
                stroke="none"
              />

              {/* Distinct Right-Hand Weapon (WP-01..WP-04) */}
              <g transform="translate(5, -8)">
                {loadout.weapon === 'WP-01' && (
                  <>
                    <polygon
                      points="-8,-2 33,-1 39,0 33,1.5 -8,3"
                      fill={weapCol.base}
                      stroke={ink}
                      strokeWidth="1.8"
                    />
                    <polygon
                      points="-7,-1.8 36,-0.4 33,0.2 -7,0.3"
                      fill={weapCol.light}
                      stroke="none"
                    />
                    <polygon
                      points="-1,-5.5 9,0 -1,5.5 -3,0"
                      fill={weapCol.light}
                      stroke={ink}
                      strokeWidth="1.7"
                    />
                    <polygon
                      points="23,1 13,8 18,6 15,11 28,1.5"
                      fill="#facc15"
                      stroke={ink}
                      strokeWidth="1.4"
                    />
                  </>
                )}
                {loadout.weapon === 'WP-02' && (
                  <>
                    <path
                      d="M 6 -13 Q 16 -6 14 0 Q 16 6 6 13"
                      fill="none"
                      stroke={ink}
                      strokeWidth="4.8"
                    />
                    <path
                      d="M 6 -13 Q 16 -6 14 0 Q 16 6 6 13"
                      fill="none"
                      stroke={weapCol.base}
                      strokeWidth="2.4"
                    />
                    <polyline
                      points="6,-12.5 1,0 6,12.5"
                      fill="none"
                      stroke="#fef3c7"
                      strokeWidth="1.4"
                    />
                    <line x1="1" y1="0" x2="23" y2="0" stroke={ink} strokeWidth="3.4" />
                    <line x1="1" y1="0" x2="23" y2="0" stroke={weapCol.light} strokeWidth="1.8" />
                    <polygon
                      points="20,-3.5 28,0 20,3.5"
                      fill="#ffffff"
                      stroke={ink}
                      strokeWidth="1.4"
                    />
                  </>
                )}
                {loadout.weapon === 'WP-03' && (
                  <>
                    <line x1="-4" y1="3" x2="17" y2="-2" stroke={ink} strokeWidth="4.8" />
                    <line x1="-4" y1="3" x2="17" y2="-2" stroke="#78350f" strokeWidth="2.4" />
                    <polygon
                      points="12,-12 22,-10.5 22,7 12,8"
                      fill={weapCol.base}
                      stroke={ink}
                      strokeWidth="1.9"
                    />
                    <rect x="13.5" y="-10.5" width="4" height="17" fill={weapCol.light} stroke="none" />
                  </>
                )}
                {loadout.weapon === 'WP-04' && (
                  <>
                    <polygon
                      points="0,-2 24,-12 30,-11.5 25,-6 2,2.5"
                      fill={weapCol.light}
                      stroke={ink}
                      strokeWidth="1.9"
                    />
                    <polygon
                      points="1,0 26,-10 25,-6 2,2.5"
                      fill={weapCol.base}
                      stroke="none"
                    />
                    <polygon
                      points="-2,-6 1.5,-6 4,5 0.5,5"
                      fill="#facc15"
                      stroke={ink}
                      strokeWidth="1.6"
                    />
                  </>
                )}
              </g>
            </g>
          );
        })()}

        {/* ================================================================
            SCULPTED MODERN ARCADE DRAGON HEAD (AXIS Z)
            ================================================================ */}
        <g
          transform={
            isNoble
              ? 'translate(87, 41)'
              : isRampant
              ? 'translate(80, 32)'
              : 'translate(83, 37)'
          }
          stroke={pal.ink}
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          {/* Back Horns / Frill / Crest (Axis Z) */}
          {dragon.head === 'Z-01' && (
            <>
              <path d="M -2 -8 Q -13 -22 -25 -17 Q -15 -11 -7 -3 Z" fill={pal.accent} />
              <path d="M -6 -3 Q -17 -9 -23 -4 Q -14 0 -7 2 Z" fill={pal.lit} strokeWidth="2.1" />
            </>
          )}
          {dragon.head === 'Z-02' && (
            <>
              <polygon
                points="-2,-7 -17,-22 -21,-12 -26,-6 -20,0 -23,7 -8,6"
                fill={pal.wingMembrane}
              />
              <path
                d="M -5 -2 L -16 -17 M -5 -2 L -22 -6 M -5 -2 L -19 4"
                stroke={pal.accent}
                strokeWidth="1.8"
                fill="none"
              />
            </>
          )}
          {dragon.head === 'Z-04' && (
            <>
              <polygon points="5,-10 -15,-18 -23,-10 -14,-3 -5,-2" fill={pal.lit} />
              <polygon
                points="-15,-18 -23,-10 -14,-3 -6,-7"
                fill={pal.shade}
                stroke="none"
              />
              <line x1="-5" y1="-10" x2="-15" y2="-13" stroke={pal.eye} strokeWidth="1.8" />
            </>
          )}
          {isHeavyMaw && (
            <polygon points="-4,-7 -15,-15 -12,-5" fill={pal.accent} strokeWidth="2.1" />
          )}

          {/* Demon forward-curved crown horn */}
          {dragon.color === 'Y-P02' && (
            <polygon points="1,-10 -6,-21 5,-15 3,-9" fill="#fb923c" strokeWidth="1.9" />
          )}

          {/* Angel Radiant Halo */}
          {isAngel && (
            <g fill="none">
              <ellipse cx="-1" cy="-17" rx="9.5" ry="2.8" stroke="#facc15" strokeWidth="3" />
              <ellipse cx="-1" cy="-17" rx="9.5" ry="2.8" stroke="#ffffff" strokeWidth="1.1" />
            </g>
          )}

          {/* Lower Jaw + Lower Fang */}
          <polygon
            points={
              isHeavyMaw
                ? '-4,2 18,4 15,11 -2,8'
                : '-4,2 15,3.5 12,8.5 -2,7.5'
            }
            fill={pal.shade}
          />
          <polygon
            points={isHeavyMaw ? '10,3.5 12.2,-1 14,3.8' : '9.5,3 11.4,0 13,3.3'}
            fill="#ffffff"
            strokeWidth="1.1"
          />

          {/* Angular Upper Cranium & Snout with Hard-Edge Cel Plane */}
          <path
            d={
              isHeavyMaw
                ? 'M -9 2 L -8 -8 L 2 -11.5 L 11 -9 L 21 -5.5 L 22 1.5 L 18 3.5 L 1 3 Z'
                : 'M -9 2 L -8 -8 L 2 -11.5 L 11 -9 L 18 -4.5 L 19.5 1.5 L 15.5 3.5 L 1 3 Z'
            }
            fill={pal.mid}
          />
          <path
            d={
              isHeavyMaw
                ? 'M -8 -4 L 2 -11 L 21 -5.5 L 20 -1.5 L 4 -4.5 Z'
                : 'M -8 -4 L 2 -11 L 18 -4.5 L 17 -1.5 L 4 -4.5 Z'
            }
            fill={pal.lit}
            stroke="none"
          />
          {pal.rim && (
            <path
              d={
                isHeavyMaw
                  ? 'M -7 -8.5 L 2 -11.2 L 20 -5.5'
                  : 'M -7 -8.5 L 2 -11.2 L 17 -4.8'
              }
              fill="none"
              stroke={pal.rim}
              strokeWidth="1.5"
            />
          )}
          <path
            d={
              isHeavyMaw
                ? 'M -9 2 L -8 -8 L 2 -11.5 L 11 -9 L 21 -5.5 L 22 1.5 L 18 3.5 L 1 3 Z'
                : 'M -9 2 L -8 -8 L 2 -11.5 L 11 -9 L 18 -4.5 L 19.5 1.5 L 15.5 3.5 L 1 3 Z'
            }
            fill="none"
            stroke={pal.ink}
            strokeWidth="2.4"
          />

          {/* Heavy Maw Nose-Horn Ram Blade */}
          {isHeavyMaw && (
            <polygon points="15,-6.5 22,-14.5 20.5,-5" fill={pal.accent} strokeWidth="1.9" />
          )}

          {/* Upper Fang + Nostril Slit */}
          <polygon points="11.5,2.8 13.5,7 15.5,2.8" fill="#ffffff" strokeWidth="1.2" />
          <polygon
            points={isHeavyMaw ? '15.5,-3.5 18.8,-4.8 18,-2.8' : '12.5,-3.5 15.8,-4.8 15,-2.8'}
            fill={pal.ink}
            stroke="none"
          />

          {/* Fierce Geometric Arcade Eye + Slit Pupil + Glint + Brow */}
          <polygon points="0,-5.5 8.5,-4.2 6.2,-0.8 1,-1.5" fill={pal.eye} strokeWidth="1.9" />
          <polygon points="5.3,-4.9 6.6,-3 5.2,-1.1 4.1,-3" fill="#090912" stroke="none" />
          <circle cx="3" cy="-4" r="1.1" fill="#ffffff" stroke="none" />
          <line x1="-1.5" y1="-8" x2="9.8" y2="-5.2" stroke={pal.ink} strokeWidth="2.6" />

          {/* East Asian Lung Flowing Whiskers */}
          {isEastLung && (
            <g fill="none" stroke={pal.accent} strokeWidth="1.9">
              <path d="M 14 -1.5 Q 4 -13 -14 -9" />
              <path d="M 13 1.5 Q 2 11 -13 7" />
            </g>
          )}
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
            <polygon points="9,51 47,12 57,7 52,17 14,55" fill={m.base} />
            <polygon points="10,50 47,12 55,9 49,15 12,52" fill={m.light} stroke="none" />
            <polygon points="9,51 47,12 57,7 52,17 14,55" fill="none" />
            <polygon points="12,37 27,52 17,53 11,47" fill={m.light} />
            <polygon points="35,24 49,31 41,31 45,38 30,29" fill="#facc15" strokeWidth="1.9" />
          </>
        )}
        {weapon === 'WP-02' && (
          <>
            <path d="M 20 10 Q 44 22 40 32 Q 44 42 20 54" fill="none" stroke={m.ink} strokeWidth="7.5" />
            <path d="M 20 10 Q 44 22 40 32 Q 44 42 20 54" fill="none" stroke={m.base} strokeWidth="3.8" />
            <polyline points="20,11 13,32 20,53" fill="none" stroke="#fef3c7" strokeWidth="2" />
            <line x1="13" y1="32" x2="50" y2="32" stroke={m.ink} strokeWidth="5" />
            <line x1="13" y1="32" x2="50" y2="32" stroke={m.light} strokeWidth="2.4" />
            <polygon points="45,25 57,32 45,39 48,32" fill="#ffffff" strokeWidth="2.2" />
          </>
        )}
        {weapon === 'WP-03' && (
          <>
            <line x1="12" y1="53" x2="43" y2="22" stroke={m.ink} strokeWidth="7.8" />
            <line x1="12" y1="53" x2="43" y2="22" stroke="#78350f" strokeWidth="4" />
            <g transform="rotate(45 43 19)">
              <polygon points="30,10 56,10 58,19 56,28 30,28 28,19" fill={m.base} />
              <rect x="33" y="11.5" width="20" height="6" fill={m.light} stroke="none" />
              <polygon points="30,10 56,10 58,19 56,28 30,28 28,19" fill="none" />
            </g>
          </>
        )}
        {weapon === 'WP-04' && (
          <>
            <polygon points="17,45 45,11 55,8 51,18 22,50" fill={m.light} />
            <polygon points="19,47 49,13 51,18 22,50" fill={m.base} stroke="none" />
            <polygon points="17,45 45,11 55,8 51,18 22,50" fill="none" />
            <polygon points="11,38 15,35 28,48 24,52" fill="#facc15" strokeWidth="2.2" />
            <line x1="9" y1="55" x2="18" y2="46" stroke="#78350f" strokeWidth="5" />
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
      <g stroke="#120d1f" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
        {form === 'LH-01' && (
          <>
            <polygon points="14,10 50,10 50,34 32,56 14,34" fill="#cbd5e1" />
            <polygon points="20,16 44,16 44,33 32,48 20,33" fill={col} />
            <polygon points="22,18 35,18 22,34" fill="#ffffff" opacity="0.55" stroke="none" />
          </>
        )}
        {form === 'LH-02' && (
          <>
            <ellipse cx="32" cy="34" rx="22" ry="11" fill="none" stroke={col} strokeWidth="2.4" opacity="0.7" />
            <circle cx="32" cy="17" r="8.5" fill={col} />
            <circle cx="17" cy="42" r="8.5" fill={col} />
            <circle cx="47" cy="42" r="8.5" fill={col} />
            <circle cx="29" cy="14" r="2.8" fill="#ffffff" stroke="none" />
            <circle cx="14" cy="39" r="2.6" fill="#ffffff" stroke="none" />
            <circle cx="44" cy="39" r="2.6" fill="#ffffff" stroke="none" />
          </>
        )}
        {form === 'LH-03' && (
          <>
            <line x1="32" y1="57" x2="32" y2="23" stroke="#120d1f" strokeWidth="7.5" />
            <line x1="32" y1="57" x2="32" y2="23" stroke="#92400e" strokeWidth="4" />
            <polygon points="32,6 44,18 32,30 20,18" fill={col} />
            <polygon points="32,9 39,18 32,18" fill="#ffffff" opacity="0.65" stroke="none" />
          </>
        )}
        {form === 'LH-04' && (
          <>
            <polygon points="9,49 45,15 57,8 49,21 14,54" fill={col} />
            <polygon points="44,14 57,8 49,21 46,16" fill="#ffffff" strokeWidth="2" />
            <line x1="17" y1="45" x2="46" y2="18" stroke="#ffffff" strokeWidth="2.2" />
          </>
        )}
      </g>
    </svg>
  );
};

// Re-export EggItem convenience type so callers have clean imports
export type { EggItem };
