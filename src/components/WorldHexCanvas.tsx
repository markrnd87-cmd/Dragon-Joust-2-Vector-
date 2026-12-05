/**
 * Dragon Joust 2 : Vector — Smooth Illustrated Vector World Hex Map Canvas
 *
 * Renders:
 * - Handcrafted storybook vector biome hex tiles (Volcanic, Alpine, Storm, Acid Marsh,
 *   Pastoral Heartland, Dragon Graveyard, Open Sea, Celestial Heaven, Brimstone Hell)
 * - Bold-inked vector Castles, Natural Lairs, Planar Citadels & POI landmarks
 * - Return Flight (Gold) & 2x Ferry Rebase (Sky) rings + sortie path preview
 * - Live vector Dragon & Rider sprites patrolling and soaring across the hex map
 */

import React, { useEffect, useRef } from 'react';
import {
  BODY_CATALOG,
  COLOR_CATALOG,
  FACTION_TEMPLATES,
  LAIR_ARCHETYPE_CATALOG,
} from '../game/catalogs';
import {
  advanceSerpentineHistory,
  createSerpentineHistory,
  drawModularDragonAndRider,
} from '../game/renderSprites';
import { calculateCastleWeeklyTax, calculateHexDistance } from '../game/rules';
import {
  CrownArtifact,
  DragonEntity,
  EnvironmentId,
  LairOrCastle,
  MapPoi,
  PlaneId,
  RiderLoadout,
} from '../game/types';
import {
  ActiveWorldMapFlight,
  createActiveWorldFlight,
  stepActiveWorldFlight,
  WorldMapFlightDescriptor,
} from '../game/worldMapFlight';
import type { HexTileCell } from './WorldHexMap';

export const MAP_VIRTUAL_W = 1020;
export const MAP_VIRTUAL_H = 670;
export const MAP_CX = 510;
export const MAP_CY = 335;
export const MAP_HEX_R = 35;

export function axialToMapPixel(
  q: number,
  r: number,
  centerX = MAP_CX,
  centerY = MAP_CY,
  hexRadius = MAP_HEX_R
): { x: number; y: number } {
  const x = centerX + hexRadius * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
  const y = centerY + hexRadius * ((3 / 2) * r);
  return { x, y };
}

interface FlightSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface WorldHexCanvasProps {
  plane: PlaneId;
  hexCells: HexTileCell[];
  visiblePois: MapPoi[];
  visibleSettlements: LairOrCastle[];
  crowns: CrownArtifact[];
  activeSettlement: LairOrCastle;
  selectedDragon: DragonEntity | null;
  selectedDragonLoadout: RiderLoadout | null;
  returnRange: number;
  ferryRange: number;
  selectedHexCoords: { q: number; r: number };
  hoveredHexCoords: { q: number; r: number } | null;
  activeHexCell: HexTileCell | undefined;
  zoom: number;
  pan: { x: number; y: number };
  showFogOfWar: boolean;
  activeFlight: WorldMapFlightDescriptor | null;
  onSelectHex: (cell: HexTileCell) => void;
  onHoverHex: (coords: { q: number; r: number } | null) => void;
  onDoubleClickPoi: (poi: MapPoi) => void;
  onPanChange: (nextPan: { x: number; y: number }) => void;
  onZoomChange: (nextZoom: number) => void;
  onFlightMidpoint?: (flightId: string) => void;
  onFlightComplete?: (flightId: string) => void;
}

const HEX_BIOME_STYLE: Record<
  EnvironmentId | 'SEA',
  { top: string; bottom: string; border: string; highlight: string }
> = {
  'ENV-01': { top: '#7c2d12', bottom: '#451a03', border: '#291528', highlight: '#fb923c' },
  'ENV-02': { top: '#bae6fd', bottom: '#38bdf8', border: '#1e3a5f', highlight: '#ffffff' },
  'ENV-03': { top: '#6366f1', bottom: '#312e81', border: '#1e1b4b', highlight: '#fde047' },
  'ENV-04': { top: '#22c55e', bottom: '#14532d', border: '#064e3b', highlight: '#bef264' },
  'ENV-05': { top: '#65d43d', bottom: '#16a34a', border: '#14532d', highlight: '#dcfce7' },
  'ENV-06': { top: '#475569', bottom: '#1e293b', border: '#0f172a', highlight: '#5eead4' },
  'ENV-P01': { top: '#fef9c3', bottom: '#facc15', border: '#713f12', highlight: '#ffffff' },
  'ENV-P02': { top: '#881337', bottom: '#3f0815', border: '#1c050a', highlight: '#fb923c' },
  SEA: { top: '#38bdf8', bottom: '#0284c7', border: '#0369a1', highlight: '#e0f2fe' },
};

function tracePointyHexPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const rad = ((60 * i - 30) * Math.PI) / 180;
    const vx = cx + radius * Math.cos(rad);
    const vy = cy + radius * Math.sin(rad);
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

function drawRoundedBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Draws an illustrated storybook vector biome tile inside a pointy-top hex.
 */
function drawVectorHexTile(
  ctx: CanvasRenderingContext2D,
  cell: HexTileCell,
  cx: number,
  cy: number,
  t: number,
  dimmed: boolean
) {
  const key: EnvironmentId | 'SEA' = cell.isSeaChannel ? 'SEA' : cell.environmentId;
  const st = HEX_BIOME_STYLE[key];
  const hash = Math.abs(cell.q * 73 + cell.r * 31) % 4;

  ctx.save();
  if (dimmed) ctx.globalAlpha = 0.28;

  // Base hex gradient fill
  tracePointyHexPath(ctx, cx, cy, MAP_HEX_R - 0.6);
  const grad = ctx.createLinearGradient(cx, cy - MAP_HEX_R, cx, cy + MAP_HEX_R);
  grad.addColorStop(0, st.top);
  grad.addColorStop(1, st.bottom);
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip decorative terrain art inside hex
  ctx.save();
  ctx.clip();

  // Top-edge soft sunlit bevel highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy - 15);
  ctx.lineTo(cx, cy - 33);
  ctx.lineTo(cx + 28, cy - 15);
  ctx.stroke();

  if (key === 'SEA') {
    // Gentle animated sparkling sea waves
    const waveShift = Math.sin(t * 2.2 + cell.q * 0.9 + cell.r * 0.6) * 3;
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 16 + waveShift, cy - 5);
    ctx.quadraticCurveTo(cx - 8 + waveShift, cy - 10, cx + waveShift, cy - 5);
    ctx.quadraticCurveTo(cx + 8 + waveShift, cy, cx + 16 + waveShift, cy - 5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 12 - waveShift * 0.7, cy + 9);
    ctx.quadraticCurveTo(cx - 4 - waveShift * 0.7, cy + 5, cx + 4 - waveShift * 0.7, cy + 9);
    ctx.stroke();
  } else if (!cell.settlement && !cell.poi) {
    if (key === 'ENV-05') {
      // Pastoral Heartland: cute round cartoon pine tufts & wildflowers
      const ox = (hash - 1.5) * 4;
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx - 9 + ox, cy + 2, 7, 0, Math.PI * 2);
      ctx.arc(cx + 8 + ox * 0.5, cy - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 10, 2.2, 0, Math.PI * 2);
      ctx.arc(cx - 11, cy - 10, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'ENV-01') {
      // Volcanic Caldera: mini volcano cone + glowing magma pool
      ctx.fillStyle = '#44403c';
      ctx.strokeStyle = '#291528';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 11);
      ctx.lineTo(cx - 4, cy - 8);
      ctx.lineTo(cx + 4, cy - 8);
      ctx.lineTo(cx + 14, cy + 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const glow = 0.75 + Math.sin(t * 4 + hash) * 0.25;
      ctx.fillStyle = `rgba(251, 146, 60, ${glow})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 8, 5, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'ENV-02') {
      // Alpine Glacier: snow-capped triangular peaks
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy + 12);
      ctx.lineTo(cx - 3, cy - 11);
      ctx.lineTo(cx + 10, cy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 4);
      ctx.lineTo(cx - 3, cy - 11);
      ctx.lineTo(cx + 2, cy - 4);
      ctx.closePath();
      ctx.fill();
    } else if (key === 'ENV-03') {
      // Storm Peaks: crag + crackling yellow bolt glint
      ctx.fillStyle = '#4338ca';
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy + 12);
      ctx.lineTo(cx, cy - 10);
      ctx.lineTo(cx + 13, cy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (Math.sin(t * 5 + hash * 1.7) > 0.3) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy - 14);
        ctx.lineTo(cx + 2, cy - 5);
        ctx.lineTo(cx + 7, cy - 4);
        ctx.lineTo(cx + 3, cy + 4);
        ctx.stroke();
      }
    } else if (key === 'ENV-04') {
      // Acid Marsh: bubbly neon lime pools
      ctx.fillStyle = '#a3e635';
      ctx.strokeStyle = '#14532d';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx - 4, cy + 4, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ecfccb';
      ctx.beginPath();
      ctx.arc(cx - 7, cy + 3, 2, 0, Math.PI * 2);
      ctx.arc(cx + 2, cy + 5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'ENV-06') {
      // Dragon Graveyard: curved ivory ribs + teal spirit glow
      ctx.strokeStyle = '#e7e5e4';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(cx, cy + 6, 10, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(cx + Math.sin(t * 3 + hash) * 3, cy - 5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'ENV-P01') {
      // Heaven: fluffy golden-white cloud puffs
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(cx - 7, cy + 3, 7, 0, Math.PI * 2);
      ctx.arc(cx + 3, cy + 1, 9, 0, Math.PI * 2);
      ctx.arc(cx + 11, cy + 4, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (key === 'ENV-P02') {
      // Hell: jagged obsidian horns + ember glow
      ctx.fillStyle = '#27272a';
      ctx.strokeStyle = '#09090b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 10);
      ctx.lineTo(cx - 4, cy - 9);
      ctx.lineTo(cx + 2, cy + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(cx + 7, cy + 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();

  // Crisp hex ink border
  tracePointyHexPath(ctx, cx, cy, MAP_HEX_R - 0.6);
  ctx.strokeStyle = st.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a crisp vector Castle, Natural Lair, or Planar Citadel directly on the hex map.
 */
function drawVectorSettlement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  settlement: LairOrCastle,
  isSelected: boolean,
  hasCrown: boolean,
  animTime: number
) {
  const fac = FACTION_TEMPLATES[settlement.ownerFactionId];
  const spec = LAIR_ARCHETYPE_CATALOG[settlement.archetypeId];
  const isHeaven = settlement.archetypeId === 'LAIR-P01';
  const isHell = settlement.archetypeId === 'LAIR-P02';
  const isForge = settlement.archetypeId === 'LAIR-02';
  const isCrypt = settlement.archetypeId === 'LAIR-03';
  const isMini = settlement.archetypeId === 'LAIR-M01';

  const wallCol = isHeaven
    ? '#fef9c3'
    : isHell
    ? '#3f1d28'
    : isForge
    ? '#78716c'
    : isCrypt
    ? '#cbd5e1'
    : '#f5f5f4';
  const roofCol = isHeaven ? '#facc15' : isHell ? '#e11d48' : isForge ? '#f97316' : fac.bannerHex;

  ctx.save();

  // Active staging airbase animated ring
  if (isSelected) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 27 + Math.sin(animTime * 4) * 1.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(24, 18, 43, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + 13, spec.isCastle ? 22 : 19, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1b1428';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';

  if (spec.isCastle) {
    // Side Towers
    ctx.fillStyle = wallCol;
    ctx.beginPath();
    ctx.roundRect(x - 19, y - 9, 10, 21, 2);
    ctx.roundRect(x + 9, y - 9, 10, 21, 2);
    ctx.fill();
    ctx.stroke();

    // Central Keep
    ctx.fillStyle = wallCol;
    ctx.beginPath();
    ctx.roundRect(x - 11, y - 16, 22, 28, 2);
    ctx.fill();
    ctx.stroke();

    // Conical Roofs
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(x - 21, y - 8);
    ctx.lineTo(x - 14, y - 20);
    ctx.lineTo(x - 7, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 7, y - 8);
    ctx.lineTo(x + 14, y - 20);
    ctx.lineTo(x + 21, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - 13, y - 15);
    ctx.lineTo(x, y - 28);
    ctx.lineTo(x + 13, y - 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gate Arch
    ctx.fillStyle = '#3b1806';
    ctx.beginPath();
    ctx.arc(x, y + 7, 4.5, Math.PI, 0);
    ctx.lineTo(x + 4.5, y + 12);
    ctx.lineTo(x - 4.5, y + 12);
    ctx.closePath();
    ctx.fill();

    // Faction Flag
    ctx.beginPath();
    ctx.moveTo(x, y - 28);
    ctx.lineTo(x, y - 36);
    ctx.stroke();
    ctx.fillStyle = fac.bannerHex;
    ctx.beginPath();
    ctx.moveTo(x, y - 36);
    ctx.lineTo(x + 12, y - 33);
    ctx.lineTo(x, y - 29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Mountain Cavern / Dragon Roost
    const sc = isMini ? 0.84 : 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.fillStyle = wallCol;
    ctx.beginPath();
    ctx.moveTo(-20, 12);
    ctx.lineTo(-9, -15);
    ctx.lineTo(0, -7);
    ctx.lineTo(9, -19);
    ctx.lineTo(20, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cavern entrance
    ctx.fillStyle = isForge ? '#f97316' : '#1e1b4b';
    ctx.beginPath();
    ctx.moveTo(-7, 12);
    ctx.quadraticCurveTo(0, -6, 7, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Faction Banner
    ctx.beginPath();
    ctx.moveTo(9, -19);
    ctx.lineTo(9, -30);
    ctx.stroke();
    ctx.fillStyle = fac.bannerHex;
    ctx.beginPath();
    ctx.moveTo(9, -30);
    ctx.lineTo(21, -26);
    ctx.lineTo(9, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Tax-Generating Sovereign Crown Halo
  if (hasCrown) {
    const cy = y - 33 + Math.sin(animTime * 4) * 1.5;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 7, cy + 4);
    ctx.lineTo(x - 8, cy - 3);
    ctx.lineTo(x - 3, cy + 1);
    ctx.lineTo(x, cy - 5);
    ctx.lineTo(x + 3, cy + 1);
    ctx.lineTo(x + 8, cy - 3);
    ctx.lineTo(x + 7, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Garrison Wave Pips
  for (let i = 0; i < spec.maxDragons; i++) {
    const occupied = i < settlement.garrisonDragons.length;
    const ox = (i - (spec.maxDragons - 1) / 2) * 7.5;
    ctx.fillStyle = occupied ? '#4ade80' : '#334155';
    ctx.strokeStyle = '#1b1428';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x + ox, y + 17, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Rounded Illustrated Name Plaque
  const label =
    settlement.name.length > 22 ? `${settlement.name.slice(0, 20)}..` : settlement.name;
  ctx.font = '700 9.5px "Nunito", system-ui, sans-serif';
  const tw = Math.max(66, ctx.measureText(label).width + 14);
  const plaqueY = spec.isCastle ? y - 50 : y - 44;
  ctx.fillStyle = 'rgba(24, 18, 43, 0.94)';
  drawRoundedBadge(ctx, x - tw / 2, plaqueY, tw, 16, 6);
  ctx.fill();
  ctx.strokeStyle = isSelected ? '#facc15' : fac.bannerHex;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = isSelected ? '#fef08a' : '#fffdf7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, plaqueY + 8.5);

  ctx.restore();
}

/**
 * Draws a crisp illustrated vector POI landmark on the hex map.
 */
function drawVectorPoi(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  poi: MapPoi,
  animTime: number
) {
  const hasStolenCrown = Boolean(poi.stolenCrownId);
  const gateOpen = poi.planarGateOpenTurns > 0;
  const bob = Math.sin(animTime * 4 + x * 0.15) * 2;

  ctx.save();

  if (gateOpen) {
    ctx.fillStyle = 'rgba(217, 70, 239, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, 24 + Math.sin(animTime * 5) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  if (hasStolenCrown) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 3]);
    ctx.beginPath();
    ctx.arc(x, y, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Circular storybook badge behind POI icon
  ctx.fillStyle = 'rgba(24, 18, 43, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 13, 17, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = poi.archetypeId === 'POI-09' ? '#fef3c7' : '#fff7ed';
  ctx.strokeStyle = '#1b1428';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(x, y - 2, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (poi.archetypeId === 'POI-09') {
    // Egg Nest with Rarity Egg!
    const rarity = poi.nestEgg?.rarity ?? 'Common';
    const eggCol =
      rarity === 'Planar'
        ? '#f43f5e'
        : rarity === 'Mythic'
        ? '#c084fc'
        : rarity === 'Rare'
        ? '#38bdf8'
        : '#facc15';
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = eggCol;
    ctx.beginPath();
    ctx.ellipse(x, y - 2 + bob * 0.4, 7.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x - 2.5, y - 5 + bob * 0.4, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (poi.archetypeId === 'POI-01') {
    // Pastoral Village Cottage
    ctx.fillStyle = '#f5deb3';
    ctx.fillRect(x - 8, y - 2, 16, 11);
    ctx.strokeRect(x - 8, y - 2, 16, 11);
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(x - 11, y - 1);
    ctx.lineTo(x, y - 12);
    ctx.lineTo(x + 11, y - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (poi.archetypeId === 'POI-02') {
    // Crystal Mine
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 8);
    ctx.lineTo(x - 2, y - 10);
    ctx.lineTo(x + 5, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x + 6, y - 6);
    ctx.lineTo(x + 11, y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (poi.archetypeId === 'POI-03') {
    // Wild Roost
    ctx.fillStyle = '#78716c';
    ctx.beginPath();
    ctx.moveTo(x - 11, y + 9);
    ctx.lineTo(x, y - 11);
    ctx.lineTo(x + 11, y + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(x, y - 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (poi.archetypeId === 'POI-04') {
    // Holy Shrine
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 9, y + 4, 18, 4.5);
    ctx.strokeRect(x - 9, y + 4, 18, 4.5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 7, y - 6, 4, 10);
    ctx.fillRect(x + 3, y - 6, 4, 10);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y - 1, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (poi.archetypeId === 'POI-05') {
    // Hell Rift
    ctx.fillStyle = '#9f1239';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 3.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (poi.archetypeId === 'POI-06') {
    // Dragon Graveyard Skull
    ctx.fillStyle = '#e7e5e4';
    ctx.beginPath();
    ctx.arc(x, y - 1, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#14b8a6';
    ctx.beginPath();
    ctx.arc(x - 2.5, y - 1.5, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 2.5, y - 1.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Treasure Vault
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(x - 9, y - 6, 18, 13, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating Stolen Crown Beacon
  if (hasStolenCrown) {
    const cy = y - 21 + bob;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#422006';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 7, cy + 3);
    ctx.lineTo(x - 8, cy - 3);
    ctx.lineTo(x - 3, cy + 1);
    ctx.lineTo(x, cy - 5);
    ctx.lineTo(x + 3, cy + 1);
    ctx.lineTo(x + 8, cy - 3);
    ctx.lineTo(x + 7, cy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Rounded Label Plaque
  const shortName = poi.name.split(' (')[0];
  const label = shortName.length > 18 ? `${shortName.slice(0, 16)}..` : shortName;
  ctx.font = '700 8.8px "Nunito", system-ui, sans-serif';
  const tw = Math.max(58, ctx.measureText(label).width + 12);
  const plaqueY = y - 35;
  ctx.fillStyle = 'rgba(24, 18, 43, 0.92)';
  drawRoundedBadge(ctx, x - tw / 2, plaqueY, tw, 15, 5);
  ctx.fill();
  ctx.strokeStyle = hasStolenCrown
    ? '#facc15'
    : poi.archetypeId === 'POI-09'
    ? '#f59e0b'
    : '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = hasStolenCrown ? '#fef08a' : '#fffdf7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, plaqueY + 8);

  ctx.restore();
}

export const WorldHexCanvas: React.FC<WorldHexCanvasProps> = ({
  plane,
  hexCells,
  visiblePois,
  visibleSettlements,
  crowns,
  activeSettlement,
  selectedDragon,
  selectedDragonLoadout,
  returnRange,
  ferryRange,
  selectedHexCoords,
  hoveredHexCoords,
  activeHexCell,
  zoom,
  pan,
  showFogOfWar,
  activeFlight,
  onSelectHex,
  onHoverHex,
  onDoubleClickPoi,
  onPanChange,
  onZoomChange,
  onFlightMidpoint,
  onFlightComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const propsRef = useRef({
    plane,
    hexCells,
    visiblePois,
    visibleSettlements,
    crowns,
    activeSettlement,
    selectedDragon,
    selectedDragonLoadout,
    returnRange,
    ferryRange,
    selectedHexCoords,
    hoveredHexCoords,
    activeHexCell,
    zoom,
    pan,
    showFogOfWar,
    onFlightMidpoint,
    onFlightComplete,
  });
  propsRef.current = {
    plane,
    hexCells,
    visiblePois,
    visibleSettlements,
    crowns,
    activeSettlement,
    selectedDragon,
    selectedDragonLoadout,
    returnRange,
    ferryRange,
    selectedHexCoords,
    hoveredHexCoords,
    activeHexCell,
    zoom,
    pan,
    showFogOfWar,
    onFlightMidpoint,
    onFlightComplete,
  };

  const activeFlightRef = useRef<ActiveWorldMapFlight | null>(null);
  const flightSparksRef = useRef<FlightSpark[]>([]);
  const lastFlightIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeFlight) {
      activeFlightRef.current = null;
      lastFlightIdRef.current = null;
      return;
    }
    if (lastFlightIdRef.current !== activeFlight.id) {
      lastFlightIdRef.current = activeFlight.id;
      const fromPx = axialToMapPixel(activeFlight.fromQ, activeFlight.fromR);
      const toPx = axialToMapPixel(activeFlight.toQ, activeFlight.toR);
      activeFlightRef.current = createActiveWorldFlight(
        activeFlight,
        fromPx.x,
        fromPx.y,
        toPx.x,
        toPx.y
      );
      flightSparksRef.current = [];
    }
  }, [activeFlight]);

  const dragRef = useRef({
    dragging: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    startPanX: 0,
    startPanY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const patrolSerp = createSerpentineHistory(MAP_CX, MAP_CY, 0);

    let animId = 0;
    let t = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.005, (now - lastNow) / 1000));
      lastNow = now;
      t += dt;

      const P = propsRef.current;

      // Crisp 2x internal resolution for buttery-smooth vector lines
      const targetW = MAP_VIRTUAL_W * 2;
      const targetH = MAP_VIRTUAL_H * 2;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(2, 2);

      // Rich Illustrated Backdrop per Plane
      const bgGrad = ctx.createLinearGradient(0, 0, 0, MAP_VIRTUAL_H);
      if (P.plane === 'Heaven') {
        bgGrad.addColorStop(0, '#1d4ed8');
        bgGrad.addColorStop(0.55, '#60a5fa');
        bgGrad.addColorStop(1, '#fef3c7');
      } else if (P.plane === 'Hell') {
        bgGrad.addColorStop(0, '#1c050a');
        bgGrad.addColorStop(0.6, '#450a0a');
        bgGrad.addColorStop(1, '#7f1d1d');
      } else {
        bgGrad.addColorStop(0, '#0c4a6e');
        bgGrad.addColorStop(0.5, '#0369a1');
        bgGrad.addColorStop(1, '#075985');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, MAP_VIRTUAL_W, MAP_VIRTUAL_H);

      // Subtle animated ocean/cloud ripples across the background
      ctx.save();
      ctx.strokeStyle =
        P.plane === 'Heaven'
          ? 'rgba(255,255,255,0.22)'
          : P.plane === 'Hell'
          ? 'rgba(251,146,60,0.14)'
          : 'rgba(186,230,253,0.14)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 7; col++) {
          const rx = col * 165 + ((row % 2) * 80) + Math.sin(t * 0.7 + row) * 14;
          const ry = row * 105 + 36;
          ctx.beginPath();
          ctx.moveTo(rx - 18, ry);
          ctx.quadraticCurveTo(rx, ry - 6, rx + 18, ry);
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.save();
      ctx.translate(MAP_CX + P.pan.x, MAP_CY + P.pan.y);
      ctx.scale(P.zoom, P.zoom);
      ctx.translate(-MAP_CX, -MAP_CY);

      // Cardinal Realm banners on Mortal World
      if (P.plane === 'Mortal') {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '700 11px "Fredoka", system-ui, sans-serif';
        const drawBanner = (text: string, bx: number, by: number, col: string) => {
          const w = ctx.measureText(text).width + 18;
          ctx.fillStyle = 'rgba(24, 18, 43, 0.78)';
          drawRoundedBadge(ctx, bx - w / 2, by - 10, w, 20, 8);
          ctx.fill();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.textBaseline = 'middle';
          ctx.fillText(text, bx, by);
        };
        drawBanner('NORTH REALM · FROST-ASH WASTES', MAP_CX, 40, '#7dd3fc');
        drawBanner('SOUTH REALM · CORAL & ACID ATOLLS', MAP_CX, 642, '#86efac');
        drawBanner('EAST · CLOUD-SPIRE', 872, 138, '#fde047');
        drawBanner('WEST · SUN-PLUME MESAS', 152, 524, '#fdba74');
        ctx.restore();
      }

      // Layer 1: Smooth Vector Biome Hex Tiles
      for (let i = 0; i < P.hexCells.length; i++) {
        const cell = P.hexCells[i];
        const { x, y } = axialToMapPixel(cell.q, cell.r);
        const isDimmedByFog = P.showFogOfWar && !cell.explored;
        drawVectorHexTile(ctx, cell, x, y, t, isDimmedByFog);

        const distFromActive = calculateHexDistance(
          P.activeSettlement.hexQ,
          P.activeSettlement.hexR,
          cell.q,
          cell.r
        );
        const inReturnRange =
          P.activeSettlement.plane === P.plane &&
          Boolean(P.selectedDragon) &&
          distFromActive <= P.returnRange;
        const inFerryRange =
          P.activeSettlement.plane === P.plane &&
          Boolean(P.selectedDragon) &&
          distFromActive > P.returnRange &&
          distFromActive <= P.ferryRange;

        const isSelectedHex =
          P.selectedHexCoords.q === cell.q && P.selectedHexCoords.r === cell.r;
        const isHoveredHex =
          P.hoveredHexCoords?.q === cell.q && P.hoveredHexCoords?.r === cell.r;

        if (isSelectedHex || isHoveredHex) {
          tracePointyHexPath(ctx, x, y, MAP_HEX_R - 1.8);
          ctx.strokeStyle = isSelectedHex ? '#ffffff' : 'rgba(255, 255, 255, 0.88)';
          ctx.lineWidth = isSelectedHex ? 3 : 2;
          ctx.stroke();
        } else if (inReturnRange) {
          tracePointyHexPath(ctx, x, y, MAP_HEX_R - 1.8);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else if (inFerryRange) {
          tracePointyHexPath(ctx, x, y, MAP_HEX_R - 1.8);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        if (!cell.settlement && !cell.poi && !isDimmedByFog) {
          ctx.font = '700 7.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = inReturnRange
            ? 'rgba(255, 251, 235, 0.82)'
            : 'rgba(255, 255, 255, 0.42)';
          ctx.fillText(`${cell.q},${cell.r}`, x, y + 23);
        }
      }

      // Layer 2: Return Flight Ring (Solid Gold) & 2x Ferry Rebase Ring (Dashed Sky)
      const originPx = axialToMapPixel(P.activeSettlement.hexQ, P.activeSettlement.hexR);
      if (P.selectedDragon && P.activeSettlement.plane === P.plane) {
        const rPx = P.returnRange * MAP_HEX_R * 1.54;
        const ferryPx = P.ferryRange * MAP_HEX_R * 1.54;

        ctx.save();
        ctx.beginPath();
        ctx.arc(originPx.x, originPx.y, rPx, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(250, 204, 21, 0.05)';
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(originPx.x, originPx.y, ferryPx, 0, Math.PI * 2);
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Layer 3: Preview Sortie Flight Path
      if (
        P.activeHexCell &&
        (P.activeHexCell.q !== P.activeSettlement.hexQ ||
          P.activeHexCell.r !== P.activeSettlement.hexR)
      ) {
        const targetPx = axialToMapPixel(P.activeHexCell.q, P.activeHexCell.r);
        const dist = calculateHexDistance(
          P.activeSettlement.hexQ,
          P.activeSettlement.hexR,
          P.activeHexCell.q,
          P.activeHexCell.r
        );
        const lineCol =
          dist <= P.returnRange
            ? '#facc15'
            : dist <= P.ferryRange
            ? '#38bdf8'
            : '#f43f5e';

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(originPx.x, originPx.y);
        ctx.lineTo(targetPx.x, targetPx.y);
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = lineCol;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.setLineDash([]);

        const midX = (originPx.x + targetPx.x) / 2;
        const midY = (originPx.y + targetPx.y) / 2 - 12;
        ctx.fillStyle = '#18122b';
        drawRoundedBadge(ctx, midX - 28, midY - 9, 56, 18, 6);
        ctx.fill();
        ctx.strokeStyle = lineCol;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#fffdf7';
        ctx.font = '700 9.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${dist} HEX`, midX, midY);
        ctx.restore();
      }

      // Layer 4: Vector POI Landmarks
      for (let i = 0; i < P.visiblePois.length; i++) {
        const poi = P.visiblePois[i];
        const pos = axialToMapPixel(poi.hexQ, poi.hexR);
        drawVectorPoi(ctx, pos.x, pos.y, poi, t);
      }

      // Layer 5: Vector Castles, Natural Lairs & Planar Citadels
      for (let i = 0; i < P.visibleSettlements.length; i++) {
        const settlement = P.visibleSettlements[i];
        const pos = axialToMapPixel(settlement.hexQ, settlement.hexR);
        const isSel = settlement.id === P.activeSettlement.id;
        const spec = LAIR_ARCHETYPE_CATALOG[settlement.archetypeId];
        const hasCrown =
          spec.isCastle && calculateCastleWeeklyTax(settlement, P.crowns) > 0;
        drawVectorSettlement(ctx, pos.x, pos.y, settlement, isSel, hasCrown, t);
      }

      // Layer 6: Ambient Stationed Vector Dragon Patrol
      const flight = activeFlightRef.current;
      if (!flight && P.selectedDragon && P.activeSettlement.plane === P.plane) {
        const isNoble = BODY_CATALOG[P.selectedDragon.body].isNoble;
        const orbitAngle = t * 1.45;
        const ox = originPx.x + Math.cos(orbitAngle) * 20;
        const oy = originPx.y - 16 + Math.sin(orbitAngle) * 10;
        const vx = -Math.sin(orbitAngle) * 20;
        const vy = Math.cos(orbitAngle) * 10;
        const pitch = Math.atan2(vy, vx);
        const facing: 1 | -1 = vx < 0 ? -1 : 1;

        if (isNoble) {
          advanceSerpentineHistory(patrolSerp, ox, oy, pitch);
        }

        ctx.fillStyle = 'rgba(24, 18, 43, 0.34)';
        ctx.beginPath();
        ctx.ellipse(ox + 3, oy + 18, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(0.4, 0.4);
        ctx.translate(-ox, -oy);
        drawModularDragonAndRider({
          ctx,
          x: ox,
          y: oy,
          facing,
          pitchAngle: isNoble ? pitch : pitch * 0.25,
          animTime: t,
          flapPhase: t * 9.5,
          dragon: P.selectedDragon,
          loadout: P.selectedDragonLoadout,
          isCrouching: false,
          jawGlowProgress: 0.15,
          parryShieldActive: false,
          hitFlash: false,
          serpentineHistory: isNoble ? patrolSerp : undefined,
        });
        ctx.restore();
      }

      // Layer 7: Active Cross-Map Vector Dragon Flight
      if (flight) {
        const fromPx = axialToMapPixel(flight.fromQ, flight.fromR);
        const toPx = axialToMapPixel(flight.toQ, flight.toR);
        const { sample, justHitMidpoint, justCompleted } = stepActiveWorldFlight(
          flight,
          dt,
          fromPx.x,
          fromPx.y,
          toPx.x,
          toPx.y
        );

        const colSpec = COLOR_CATALOG[flight.dragon.color] ?? COLOR_CATALOG['Y-C01'];
        const isFerry = flight.kind === 'FERRY_REBASE';
        const isNoble = BODY_CATALOG[flight.dragon.body].isNoble;

        // Spawn smooth glowing circular wake sparks
        const sparkCount = isFerry ? 3 : 2;
        for (let s = 0; s < sparkCount; s++) {
          const sparkCol = isFerry
            ? s === 0
              ? '#e0f2fe'
              : '#38bdf8'
            : flight.hasCargoGlint && s === 0
            ? '#fde047'
            : s === 0
            ? colSpec.highlightHex
            : colSpec.accentHex;
          flightSparksRef.current.push({
            x: sample.x - Math.cos(sample.pitchAngle) * 14 + (Math.random() - 0.5) * 8,
            y: sample.y - Math.sin(sample.pitchAngle) * 14 + (Math.random() - 0.5) * 8,
            vx: -Math.cos(sample.pitchAngle) * 18 + (Math.random() - 0.5) * 14,
            vy: -Math.sin(sample.pitchAngle) * 18 + (Math.random() - 0.5) * 14,
            life: 0,
            maxLife: 0.35 + Math.random() * 0.25,
            color: sparkCol,
            size: Math.random() < 0.4 ? 3.8 : 2.5,
          });
        }

        if (justHitMidpoint || justCompleted) {
          for (let b = 0; b < 18; b++) {
            const ang = (b / 18) * Math.PI * 2;
            const spd = 25 + Math.random() * 55;
            flightSparksRef.current.push({
              x: sample.x,
              y: sample.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 0,
              maxLife: 0.45,
              color: b % 2 === 0 ? '#ffffff' : isFerry ? '#38bdf8' : colSpec.accentHex,
              size: 4,
            });
          }
        }

        // Curved flight trajectory
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(fromPx.x, fromPx.y);
        const ctrlX = (fromPx.x + toPx.x) / 2;
        const ctrlY = (fromPx.y + toPx.y) / 2 - (isFerry ? 46 : 32);
        ctx.quadraticCurveTo(ctrlX, ctrlY, toPx.x, toPx.y);
        ctx.strokeStyle = isFerry
          ? 'rgba(56, 189, 248, 0.78)'
          : sample.isReturning
          ? 'rgba(74, 222, 128, 0.8)'
          : 'rgba(250, 204, 21, 0.82)';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Draw glowing vector sparks
        const sparks = flightSparksRef.current;
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          const alpha = 1 - sp.life / sp.maxLife;
          ctx.fillStyle = sp.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size * alpha, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Altitude ground shadow
        const shadowScale = Math.max(0.55, 1 - sample.altitudePx / 95);
        ctx.fillStyle = 'rgba(24, 18, 43, 0.38)';
        ctx.beginPath();
        ctx.ellipse(
          sample.shadowX,
          sample.shadowY,
          20 * shadowScale,
          7 * shadowScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Draw soaring vector Dragon & Rider
        ctx.save();
        ctx.translate(sample.x, sample.y);
        ctx.scale(sample.scale, sample.scale);
        ctx.translate(-sample.x, -sample.y);
        drawModularDragonAndRider({
          ctx,
          x: sample.x,
          y: sample.y,
          facing: sample.facing,
          pitchAngle: isNoble ? sample.pitchAngle : sample.pitchAngle * 0.25,
          animTime: t,
          flapPhase: t * 14,
          dragon: flight.dragon,
          loadout: flight.loadout,
          isCrouching: false,
          jawGlowProgress: isFerry ? 0.3 : 0.75,
          parryShieldActive: false,
          hitFlash: false,
          serpentineHistory: isNoble ? flight.serpentineHistory : undefined,
        });
        ctx.restore();

        // Overhead callout badge
        ctx.save();
        const tag =
          flight.kind === 'FERRY_REBASE'
            ? `2x Ferry · ${flight.dragon.name}`
            : sample.isReturning
            ? `Returning · ${flight.dragon.name}`
            : `Sortie · ${flight.dragon.name}`;
        ctx.font = '700 10px "Nunito", system-ui, sans-serif';
        const tw = ctx.measureText(tag).width + 16;
        const bx = sample.x - tw / 2;
        const by = sample.y - 36;
        ctx.fillStyle = 'rgba(24, 18, 43, 0.94)';
        drawRoundedBadge(ctx, bx, by, tw, 18, 6);
        ctx.fill();
        ctx.strokeStyle = isFerry ? '#38bdf8' : sample.isReturning ? '#4ade80' : '#facc15';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = '#fffdf7';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, sample.x, by + 9.5);
        ctx.restore();

        if (justHitMidpoint && P.onFlightMidpoint) {
          P.onFlightMidpoint(flight.id);
        }
        if (justCompleted && P.onFlightComplete) {
          const doneId = flight.id;
          activeFlightRef.current = null;
          P.onFlightComplete(doneId);
        }
      }

      ctx.restore();
      ctx.restore();

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  const pickHexAtPointer = (clientX: number, clientY: number): HexTileCell | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const scaleX = MAP_VIRTUAL_W / rect.width;
    const scaleY = MAP_VIRTUAL_H / rect.height;
    const canvasX = (clientX - rect.left) * scaleX;
    const canvasY = (clientY - rect.top) * scaleY;

    const worldX = (canvasX - (MAP_CX + pan.x)) / zoom + MAP_CX;
    const worldY = (canvasY - (MAP_CY + pan.y)) / zoom + MAP_CY;

    let bestCell: HexTileCell | null = null;
    let bestDist = MAP_HEX_R * 0.96;
    for (let i = 0; i < hexCells.length; i++) {
      const c = hexCells[i];
      const pos = axialToMapPixel(c.q, c.r);
      const d = Math.hypot(worldX - pos.x, worldY - pos.y);
      if (d < bestDist) {
        bestDist = d;
        bestCell = c;
      }
    }
    return bestCell;
  };

  return (
    <canvas
      ref={canvasRef}
      width={MAP_VIRTUAL_W * 2}
      height={MAP_VIRTUAL_H * 2}
      aria-label="Strategic Vector World Hex Map"
      className="w-full h-full cursor-pointer"
      onMouseDown={(e) => {
        dragRef.current = {
          dragging: true,
          moved: false,
          startClientX: e.clientX,
          startClientY: e.clientY,
          startPanX: pan.x,
          startPanY: pan.y,
        };
      }}
      onMouseMove={(e) => {
        if (dragRef.current.dragging) {
          const dx = e.clientX - dragRef.current.startClientX;
          const dy = e.clientY - dragRef.current.startClientY;
          if (Math.hypot(dx, dy) > 5) {
            dragRef.current.moved = true;
            const canvas = canvasRef.current;
            const scale = canvas ? MAP_VIRTUAL_W / Math.max(1, canvas.clientWidth) : 1;
            onPanChange({
              x: Math.max(-340, Math.min(340, dragRef.current.startPanX + dx * scale)),
              y: Math.max(-260, Math.min(260, dragRef.current.startPanY + dy * scale)),
            });
            return;
          }
        }
        const hit = pickHexAtPointer(e.clientX, e.clientY);
        onHoverHex(hit ? { q: hit.q, r: hit.r } : null);
      }}
      onMouseUp={(e) => {
        const wasDrag = dragRef.current.moved;
        dragRef.current.dragging = false;
        dragRef.current.moved = false;
        if (!wasDrag) {
          const hit = pickHexAtPointer(e.clientX, e.clientY);
          if (hit) onSelectHex(hit);
        }
      }}
      onMouseLeave={() => {
        dragRef.current.dragging = false;
        onHoverHex(null);
      }}
      onDoubleClick={(e) => {
        const hit = pickHexAtPointer(e.clientX, e.clientY);
        if (hit?.poi) onDoubleClickPoi(hit.poi);
      }}
      onWheel={(e) => {
        const delta = e.deltaY < 0 ? 0.12 : -0.12;
        const next = Math.max(0.75, Math.min(1.6, Number((zoom + delta).toFixed(2))));
        onZoomChange(next);
      }}
    />
  );
};
