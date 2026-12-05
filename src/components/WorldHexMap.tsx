import React, { useMemo, useState } from 'react';
import {
  BODY_CATALOG,
  COLOR_CATALOG,
  ENVIRONMENT_CATALOG,
  FACTION_TEMPLATES,
  HELMET_CATALOG,
  LAIR_ARCHETYPE_CATALOG,
} from '../game/catalogs';
import {
  calculateCastleWeeklyTax,
  calculateHexDistance,
  calculateReturnHexRange,
  calculateStomachCapacity,
  calculateStomachCargoWeight,
} from '../game/rules';
import { WorldMapFlightDescriptor } from '../game/worldMapFlight';
import {
  CardinalRealm,
  DragonEntity,
  EnvironmentId,
  LairOrCastle,
  MapPoi,
  PlaneId,
  RiderLoadout,
  WorldState,
} from '../game/types';
import {
  VectorBiomeThumbSvg,
  VectorDragonSvg,
  VectorPoiSvg,
  VectorResourceSvg,
  VectorSettlementSvg,
} from '../game/vectorArt/VectorSprites';
import { LairDashboardTabId } from './LairDashboard';
import { WorldHexCanvas } from './WorldHexCanvas';

interface WorldHexMapProps {
  world: WorldState;
  activeSettlement: LairOrCastle;
  selectedDragon: DragonEntity | null;
  selectedDragonLoadout: RiderLoadout | null;
  activeFlight: WorldMapFlightDescriptor | null;
  onSelectPlane: (plane: PlaneId) => void;
  onSelectSettlement: (settlementId: string) => void;
  onSelectDragon: (dragonId: string) => void;
  onLaunchManualSortieToPoi: (poi: MapPoi) => void;
  onLaunchManualSortieToSettlement: (target: LairOrCastle) => void;
  onLaunchAutoSortieToPoi: (poi: MapPoi, dragonId: string) => void;
  onFerryRebaseDragon: (targetSettlement: LairOrCastle, dragonId: string) => void;
  onPerformPlanarRitualAtPoi: (
    poi: MapPoi,
    action: 'CONSECRATE' | 'DESECRATE' | 'OPEN_GATE'
  ) => void;
  onOpenLairDashboard: (tab?: LairDashboardTabId) => void;
  onOpenMatrixInspector: () => void;
  onEndTurnDay: () => void;
  onFlightMidpoint?: (flightId: string) => void;
  onFlightComplete?: (flightId: string) => void;
  onSkipFlight?: () => void;
}

export interface HexTileCell {
  q: number;
  r: number;
  realm: CardinalRealm;
  environmentId: EnvironmentId;
  isSeaChannel: boolean;
  settlement?: LairOrCastle;
  poi?: MapPoi;
  explored: boolean;
}

function axialToPixel(q: number, r: number, centerX: number, centerY: number, hexRadius = 38) {
  const x = centerX + hexRadius * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
  const y = centerY + hexRadius * ((3 / 2) * r);
  return { x, y };
}

/**
 * Deterministic biome & Cardinal Realm classifier for any axial coordinate (q, r)
 */
export function classifyHexTerrain(
  q: number,
  r: number,
  plane: PlaneId,
  settlement?: LairOrCastle,
  poi?: MapPoi
): { realm: CardinalRealm; environmentId: EnvironmentId; isSeaChannel: boolean } {
  if (plane === 'Heaven') {
    return { realm: 'Heaven', environmentId: 'ENV-P01', isSeaChannel: false };
  }
  if (plane === 'Hell') {
    return { realm: 'Hell', environmentId: 'ENV-P02', isSeaChannel: false };
  }
  if (settlement) {
    return {
      realm: settlement.cardinalRealm,
      environmentId: settlement.environmentId,
      isSeaChannel: settlement.cardinalRealm === 'Sea',
    };
  }
  if (poi) {
    return {
      realm: poi.cardinalRealm,
      environmentId: poi.environmentId,
      isSeaChannel: poi.cardinalRealm === 'Sea',
    };
  }

  const dist = calculateHexDistance(0, 0, q, r);

  if (dist <= 3) {
    if (q <= -2 && r <= 0) return { realm: 'Mainland', environmentId: 'ENV-01', isSeaChannel: false };
    if (q >= 1 && r >= 1) return { realm: 'Mainland', environmentId: 'ENV-06', isSeaChannel: false };
    if (q === 0 && r === 0) return { realm: 'Mainland', environmentId: 'ENV-03', isSeaChannel: false };
    if (r <= -2) return { realm: 'Mainland', environmentId: 'ENV-02', isSeaChannel: false };
    if (q <= -2 && r >= 2) return { realm: 'Mainland', environmentId: 'ENV-04', isSeaChannel: false };
    return { realm: 'Mainland', environmentId: 'ENV-05', isSeaChannel: false };
  }

  if (dist >= 4 && dist <= 5) {
    return { realm: 'Sea', environmentId: 'ENV-03', isSeaChannel: true };
  }

  const { x, y } = axialToPixel(q, r, 0, 0, 10);
  if (Math.abs(x) >= Math.abs(y)) {
    if (x > 0) {
      return { realm: 'East', environmentId: 'ENV-03', isSeaChannel: false };
    } else {
      return { realm: 'West', environmentId: 'ENV-01', isSeaChannel: false };
    }
  } else {
    if (y > 0) {
      return { realm: 'South', environmentId: 'ENV-04', isSeaChannel: false };
    } else {
      return { realm: 'North', environmentId: 'ENV-02', isSeaChannel: false };
    }
  }
}

const BIOME_LABELS: Record<EnvironmentId, string> = {
  'ENV-01': 'Volcanic Caldera',
  'ENV-02': 'Alpine Glacier',
  'ENV-03': 'Storm Peaks',
  'ENV-04': 'Acid Canopy & Marsh',
  'ENV-05': 'Pastoral Heartland',
  'ENV-06': 'Dragon Graveyard',
  'ENV-P01': 'Celestial Spire (Heaven)',
  'ENV-P02': 'Brimstone Abyss (Hell)',
};

export const WorldHexMap: React.FC<WorldHexMapProps> = ({
  world,
  activeSettlement,
  selectedDragon,
  selectedDragonLoadout,
  activeFlight,
  onSelectPlane,
  onSelectSettlement,
  onSelectDragon,
  onLaunchManualSortieToPoi,
  onLaunchManualSortieToSettlement,
  onLaunchAutoSortieToPoi,
  onFerryRebaseDragon,
  onPerformPlanarRitualAtPoi,
  onOpenLairDashboard,
  onOpenMatrixInspector,
  onEndTurnDay,
  onFlightMidpoint,
  onFlightComplete,
  onSkipFlight,
}) => {
  const [selectedHexCoords, setSelectedHexCoords] = useState<{ q: number; r: number }>({
    q: activeSettlement.hexQ,
    r: activeSettlement.hexR,
  });
  const [hoveredHexCoords, setHoveredHexCoords] = useState<{ q: number; r: number } | null>(null);
  const [zoom, setZoom] = useState<number>(1.0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showFogOfWar, setShowFogOfWar] = useState<boolean>(false);

  const playerFaction = world.factions.PLAYER;
  const hasCrownOfWest = world.crowns.some(
    (c) =>
      c.id === 'crown-west' &&
      (c.location.type === 'WORN' || c.location.type === 'VAULT') &&
      c.location.factionId === 'PLAYER'
  );
  const hasCrownOfSouth = world.crowns.some(
    (c) =>
      c.id === 'crown-south' &&
      (c.location.type === 'WORN' || c.location.type === 'VAULT') &&
      c.location.factionId === 'PLAYER'
  );

  const returnRange = selectedDragon
    ? calculateReturnHexRange(
        selectedDragon,
        selectedDragonLoadout,
        hasCrownOfWest,
        hasCrownOfSouth
      )
    : 0;
  const ferryRange = returnRange * 2;

  const visibleSettlements = world.settlements.filter(
    (s) => s.plane === world.activePlaneView
  );
  const visiblePois = world.pois.filter((p) => p.plane === world.activePlaneView);

  const heavenGateOpen =
    world.pois.some((p) => p.archetypeId === 'POI-04' && p.planarGateOpenTurns > 0) ||
    world.settlements.some(
      (s) => s.archetypeId === 'LAIR-P01' && s.ownerFactionId === 'PLAYER'
    );
  const hellGateOpen =
    world.pois.some((p) => p.archetypeId === 'POI-05' && p.planarGateOpenTurns > 0) ||
    world.settlements.some(
      (s) => s.archetypeId === 'LAIR-P02' && s.ownerFactionId === 'PLAYER'
    );

  const ownedPlayerSettlements = world.settlements.filter(
    (s) => s.ownerFactionId === 'PLAYER' && s.plane === world.activePlaneView
  );
  const hoodVisionBonus =
    selectedDragonLoadout ? HELMET_CATALOG[selectedDragonLoadout.helmet].rangeVisionBonus : 0;

  const hexCells: HexTileCell[] = useMemo(() => {
    const cells: HexTileCell[] = [];
    const qMin = world.activePlaneView === 'Mortal' ? -8 : -4;
    const qMax = world.activePlaneView === 'Mortal' ? 9 : 4;
    const rMin = world.activePlaneView === 'Mortal' ? -6 : -3;
    const rMax = world.activePlaneView === 'Mortal' ? 6 : 3;

    for (let q = qMin; q <= qMax; q++) {
      for (let r = rMin; r <= rMax; r++) {
        if (Math.abs(q + r) <= (world.activePlaneView === 'Mortal' ? 9 : 4)) {
          const settlement = visibleSettlements.find(
            (s) => s.hexQ === q && s.hexR === r
          );
          const poi = visiblePois.find((p) => p.hexQ === q && p.hexR === r);
          const terrain = classifyHexTerrain(
            q,
            r,
            world.activePlaneView,
            settlement,
            poi
          );

          let explored = world.activePlaneView !== 'Mortal';
          for (const owned of ownedPlayerSettlements) {
            const baseVision = owned.archetypeId === 'LAIR-01' ? 7 : 5;
            const d = calculateHexDistance(owned.hexQ, owned.hexR, q, r);
            if (d <= baseVision + hoodVisionBonus) {
              explored = true;
              break;
            }
          }
          if (
            poi?.stolenCrownId ||
            (settlement && LAIR_ARCHETYPE_CATALOG[settlement.archetypeId].isCastle)
          ) {
            explored = true;
          }

          cells.push({
            q,
            r,
            realm: terrain.realm,
            environmentId: terrain.environmentId,
            isSeaChannel: terrain.isSeaChannel,
            settlement,
            poi,
            explored,
          });
        }
      }
    }
    return cells;
  }, [
    hoodVisionBonus,
    ownedPlayerSettlements,
    visiblePois,
    visibleSettlements,
    world.activePlaneView,
  ]);

  const activeHexCell =
    hexCells.find(
      (c) =>
        c.q === (hoveredHexCoords?.q ?? selectedHexCoords.q) &&
        c.r === (hoveredHexCoords?.r ?? selectedHexCoords.r)
    ) ??
    hexCells.find(
      (c) => c.q === activeSettlement.hexQ && c.r === activeSettlement.hexR
    ) ??
    hexCells[0];

  const inspectedDist = activeHexCell
    ? calculateHexDistance(
        activeSettlement.hexQ,
        activeSettlement.hexR,
        activeHexCell.q,
        activeHexCell.r
      )
    : 0;
  const isFlightInProgress = Boolean(activeFlight);

  return (
    <div className="flex w-screen h-screen bg-[#0c4a6e] text-[#fffdf7] overflow-hidden select-none">
      {/* Left Interactive Vector World Hex Map */}
      <div className="relative flex-1 h-full overflow-hidden">
        {/* Top Illustrated Command Bar */}
        <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-3 px-4 py-2.5 vec-bar rounded-2xl">
          <div className="flex items-center gap-4 min-w-0">
            <div className="whitespace-nowrap shrink-0">
              <span className="font-display text-xs font-bold text-[#fde047] uppercase tracking-wide block leading-tight tabular-nums">
                Day {world.day} · Week {world.week}
              </span>
              <span className="font-display text-base font-bold text-white leading-tight">
                {activeSettlement.name}
              </span>
            </div>

            {/* Plane Toggles (Mortal / Heaven / Hell) */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#18122b] border-2 border-[#3f3159] shrink-0">
              <button
                type="button"
                onClick={() => onSelectPlane('Mortal')}
                className={`px-3 py-1 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  world.activePlaneView === 'Mortal'
                    ? 'bg-[#facc15] text-[#291704]'
                    : 'text-[#cbd5e1] hover:text-white'
                }`}
              >
                Mortal
              </button>
              <button
                type="button"
                onClick={() => onSelectPlane('Heaven')}
                className={`px-3 py-1 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  world.activePlaneView === 'Heaven'
                    ? 'bg-[#fef08a] text-[#291704]'
                    : 'text-[#fde68a] hover:text-white'
                }`}
              >
                Heaven{heavenGateOpen ? ' ★' : ''}
              </button>
              <button
                type="button"
                onClick={() => onSelectPlane('Hell')}
                className={`px-3 py-1 rounded-lg text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  world.activePlaneView === 'Hell'
                    ? 'bg-[#e11d48] text-white'
                    : 'text-[#fda4af] hover:text-white'
                }`}
              >
                Hell{hellGateOpen ? ' ★' : ''}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenLairDashboard('TAB_GARRISON_MONSTERS_FERRY')}
              className="vec-btn vec-btn-slate px-3 py-1.5 text-xs"
            >
              1. Slots &amp; Ferry
            </button>
            <button
              type="button"
              onClick={() => onOpenLairDashboard('TAB_BREEDING_GENETICS')}
              className="vec-btn vec-btn-emerald px-3 py-1.5 text-xs"
            >
              2. Breeding
            </button>
            <button
              type="button"
              onClick={() => onOpenLairDashboard('TAB_DYNASTY_FORGE_INVENTORY')}
              className="vec-btn vec-btn-violet px-3 py-1.5 text-xs"
            >
              3. Court &amp; Forge
            </button>
            <button
              type="button"
              onClick={onOpenMatrixInspector}
              className="vec-btn vec-btn-sky px-3 py-1.5 text-xs"
            >
              4-Axis Lab
            </button>
            <button
              type="button"
              onClick={onEndTurnDay}
              className="vec-btn vec-btn-gold px-4 py-1.5 text-xs"
            >
              End Day
            </button>
          </div>
        </div>

        {/* Cardinal Realm Quick-Focus & Zoom Toolbar */}
        <div className="absolute top-[80px] left-3 z-20 flex items-center gap-1.5 px-3 py-1.5 vec-bar rounded-xl">
          <span className="pr-1 font-display text-xs font-bold text-[#fde047]">
            Map:
          </span>
          <button
            type="button"
            onClick={() => {
              setPan({ x: 0, y: 0 });
              setZoom(1.0);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-[#2c214a] border border-[#564385] hover:border-[#facc15] cursor-pointer"
          >
            Mainland
          </button>
          <button
            type="button"
            onClick={() => {
              setPan({ x: 0, y: 170 });
              setZoom(1.15);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-bold text-[#bae6fd] bg-[#2c214a] border border-[#564385] hover:border-[#facc15] cursor-pointer"
          >
            North
          </button>
          <button
            type="button"
            onClick={() => {
              setPan({ x: -240, y: 50 });
              setZoom(1.15);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-bold text-[#fde68a] bg-[#2c214a] border border-[#564385] hover:border-[#facc15] cursor-pointer"
          >
            East
          </button>
          <button
            type="button"
            onClick={() => {
              setPan({ x: 20, y: -170 });
              setZoom(1.15);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-bold text-[#a7f3d0] bg-[#2c214a] border border-[#564385] hover:border-[#facc15] cursor-pointer"
          >
            South
          </button>
          <button
            type="button"
            onClick={() => {
              setPan({ x: 230, y: -30 });
              setZoom(1.15);
            }}
            className="px-2.5 py-1 rounded-lg text-xs font-bold text-[#fed7aa] bg-[#2c214a] border border-[#564385] hover:border-[#facc15] cursor-pointer"
          >
            West
          </button>
          <span className="text-[#564385] px-0.5">|</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-[#2c214a] border border-[#564385] hover:border-[#facc15] cursor-pointer"
            aria-label="Zoom In Hex Map"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
            className="px-2.5 py-1 rounded-lg text-xs font-bold text-white bg-[#2c214a] border border-[#564385] hover:border-[#facc15] cursor-pointer"
            aria-label="Zoom Out Hex Map"
          >
            -
          </button>
          <button
            type="button"
            onClick={() => setShowFogOfWar((f) => !f)}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
              showFogOfWar
                ? 'bg-[#facc15]/20 border-[#facc15] text-[#fef08a]'
                : 'bg-[#2c214a] border-[#564385] text-[#cbd5e1]'
            }`}
          >
            {showFogOfWar ? 'Fog: On' : 'Fog: Off'}
          </button>
        </div>

        {/* Full-Bleed Smooth Vector Hex Map Canvas */}
        <WorldHexCanvas
          plane={world.activePlaneView}
          hexCells={hexCells}
          visiblePois={visiblePois}
          visibleSettlements={visibleSettlements}
          crowns={world.crowns}
          activeSettlement={activeSettlement}
          selectedDragon={selectedDragon}
          selectedDragonLoadout={selectedDragonLoadout}
          returnRange={returnRange}
          ferryRange={ferryRange}
          selectedHexCoords={selectedHexCoords}
          hoveredHexCoords={hoveredHexCoords}
          activeHexCell={activeHexCell}
          zoom={zoom}
          pan={pan}
          showFogOfWar={showFogOfWar}
          activeFlight={activeFlight}
          onSelectHex={(cell) => {
            setSelectedHexCoords({ q: cell.q, r: cell.r });
            if (cell.settlement && cell.settlement.ownerFactionId === 'PLAYER') {
              onSelectSettlement(cell.settlement.id);
            }
          }}
          onHoverHex={setHoveredHexCoords}
          onDoubleClickPoi={(poi) => {
            if (!isFlightInProgress) {
              onLaunchManualSortieToPoi(poi);
            }
          }}
          onPanChange={setPan}
          onZoomChange={setZoom}
          onFlightMidpoint={onFlightMidpoint}
          onFlightComplete={onFlightComplete}
        />

        {/* Active Dragon Map Flight Banner */}
        {activeFlight && (
          <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-5 py-2.5 vec-bar rounded-2xl border-2 border-[#facc15]">
            <span className="font-display text-sm font-bold text-[#fef08a] whitespace-nowrap">
              {activeFlight.label}
            </span>
            {onSkipFlight && (
              <button
                type="button"
                onClick={onSkipFlight}
                className="vec-btn vec-btn-gold px-3 py-1 text-xs"
              >
                Skip Flight
              </button>
            )}
          </div>
        )}

        {/* Bottom Map Range & Biome Key */}
        <div className="absolute bottom-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-4 px-4 py-2 text-xs vec-bar rounded-xl">
          <div className="flex items-center gap-3 font-bold tabular-nums">
            <span className="text-[#fde047]">
              Gold Ring: Return Sortie ({returnRange}h)
            </span>
            <span className="text-[#564385]">|</span>
            <span className="text-[#7dd3fc]">
              Dashed Blue: 2x Ferry Rebase ({ferryRange}h)
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold text-[#e2e8f0]">
            <span className="text-[#86efac]">Heartland</span>
            <span>·</span>
            <span className="text-[#fdba74]">Volcanic</span>
            <span>·</span>
            <span className="text-[#bae6fd]">Alpine</span>
            <span>·</span>
            <span className="text-[#fde047]">Storm</span>
            <span>·</span>
            <span className="text-[#bef264]">Acid Marsh</span>
            <span>·</span>
            <span className="text-[#5eead4]">Graveyard</span>
          </div>
        </div>
      </div>

      {/* Right Parchment & Storybook Command Dock */}
      <aside className="w-[440px] h-full bg-[#fdf6e3] text-[#1e1b2e] border-l-4 border-[#2d1e3e] flex flex-col justify-between overflow-y-auto p-4 space-y-3.5 shadow-[-8px_0_24px_rgba(24,18,43,0.3)]">
        <div className="space-y-3.5">
          {/* 1. Inspected Hex Sector Card with Crisp Vector SVG Emblem */}
          {activeHexCell && (() => {
            const hasCrown =
              activeHexCell.settlement &&
              LAIR_ARCHETYPE_CATALOG[activeHexCell.settlement.archetypeId].isCastle &&
              calculateCastleWeeklyTax(activeHexCell.settlement, world.crowns) > 0;

            return (
              <div className="p-3.5 vec-panel space-y-2.5">
                <div className="flex items-center justify-between border-b-2 border-[#e5d5b3] pb-1.5">
                  <span className="font-display text-xs font-bold text-[#9a3412] uppercase tabular-nums">
                    Sector ({activeHexCell.q}, {activeHexCell.r})
                  </span>
                  <span className="text-xs font-mono font-bold text-[#475569] tabular-nums">
                    {inspectedDist} Hex Away
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="font-display text-lg font-bold text-[#1e1b2e] truncate leading-tight">
                      {activeHexCell.settlement
                        ? activeHexCell.settlement.name
                        : activeHexCell.poi
                        ? activeHexCell.poi.name
                        : activeHexCell.isSeaChannel
                        ? 'Open Sea Channel'
                        : BIOME_LABELS[activeHexCell.environmentId]}
                    </h2>
                    <p className="text-xs font-semibold text-[#57534e]">
                      <strong className="text-[#1e1b2e]">{activeHexCell.realm}</strong> ·{' '}
                      {ENVIRONMENT_CATALOG[activeHexCell.environmentId].hazardName}
                    </p>
                  </div>

                  {/* Crisp Illustrated SVG Emblem */}
                  <div className="w-20 h-20 rounded-2xl bg-[#fef3c7] border-2 border-[#2d1e3e] flex items-center justify-center shrink-0 shadow-[0_3px_0_rgba(45,30,62,0.16)]">
                    {activeHexCell.poi ? (
                      <VectorPoiSvg
                        archetypeId={activeHexCell.poi.archetypeId}
                        rarity={activeHexCell.poi.nestEgg?.rarity}
                        hasStolenCrown={Boolean(activeHexCell.poi.stolenCrownId)}
                        size={68}
                      />
                    ) : activeHexCell.settlement ? (
                      <VectorSettlementSvg
                        archetypeId={activeHexCell.settlement.archetypeId}
                        ownerFactionId={activeHexCell.settlement.ownerFactionId}
                        hasCrown={Boolean(hasCrown)}
                        size={72}
                      />
                    ) : (
                      <VectorBiomeThumbSvg
                        environmentId={activeHexCell.environmentId}
                        size={64}
                      />
                    )}
                  </div>
                </div>

                {/* Contextual POI Actions */}
                {activeHexCell.poi && selectedDragon && (
                  <div className="pt-2 border-t-2 border-[#e5d5b3] space-y-2">
                    <div className="text-xs font-bold text-[#475569] tabular-nums">
                      Defenders: {activeHexCell.poi.guardianDragons.length} Dragons ·{' '}
                      {activeHexCell.poi.guardianMonsters.length} Wingmen ·{' '}
                      {activeHexCell.poi.lootCargo.length} Loot
                    </div>
                    {activeHexCell.poi.archetypeId === 'POI-09' && activeHexCell.poi.nestEgg && (
                      <div className="p-2.5 rounded-xl bg-[#fef3c7] border-2 border-[#d97706] text-xs space-y-0.5">
                        <div className="font-display font-bold text-[#9a3412]">
                          ★ {activeHexCell.poi.nestEgg.rarity} Egg Nest ({Math.ceil(activeHexCell.poi.nestEgg.escapeLengthPx / 10)}m Escape)
                        </div>
                        <div className="text-[#57534e] font-medium">
                          Slay the defending Mother Dragon or snatch the egg and outfly her through the gauntlet.
                        </div>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          isFlightInProgress ||
                          (activeHexCell.poi.plane === activeSettlement.plane &&
                            inspectedDist > returnRange) ||
                          selectedDragon.hasFlownThisTurn
                        }
                        onClick={() => onLaunchManualSortieToPoi(activeHexCell.poi!)}
                        className="vec-btn vec-btn-gold px-3.5 py-1.5 text-xs"
                      >
                        {activeHexCell.poi.archetypeId === 'POI-09'
                          ? 'Egg-Steal Sortie'
                          : 'Launch Sortie'}
                      </button>
                      {selectedDragon.bondedRoyalId && (
                        <button
                          type="button"
                          disabled={
                            isFlightInProgress ||
                            (activeHexCell.poi.plane === activeSettlement.plane &&
                              inspectedDist > returnRange) ||
                            selectedDragon.hasFlownThisTurn
                          }
                          onClick={() =>
                            onLaunchAutoSortieToPoi(activeHexCell.poi!, selectedDragon.id)
                          }
                          className="vec-btn vec-btn-sky px-3.5 py-1.5 text-xs"
                        >
                          Auto-Battle
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Contextual Settlement Actions */}
                {activeHexCell.settlement &&
                  activeHexCell.settlement.id !== activeSettlement.id &&
                  selectedDragon && (
                    <div className="pt-2 border-t-2 border-[#e5d5b3] space-y-2">
                      {LAIR_ARCHETYPE_CATALOG[activeHexCell.settlement.archetypeId].isCastle && (
                        <div className="flex items-center justify-between text-xs font-bold text-[#9a3412]">
                          <span>
                            ♛ Royal Court: {activeHexCell.settlement.royalCourt.length}
                          </span>
                          <span className="text-[#57534e]">
                            {activeHexCell.settlement.royalCourt.length > 0
                              ? '1 Royal defends Wave 1'
                              : 'Court Captured'}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#475569] truncate">
                          {FACTION_TEMPLATES[activeHexCell.settlement.ownerFactionId].name} (
                          {activeHexCell.settlement.garrisonDragons.length} Waves)
                        </span>
                        {activeHexCell.settlement.ownerFactionId === 'PLAYER' ? (
                          <button
                            type="button"
                            disabled={
                              isFlightInProgress ||
                              inspectedDist > ferryRange ||
                              selectedDragon.hasFlownThisTurn
                            }
                            onClick={() =>
                              onFerryRebaseDragon(activeHexCell.settlement!, selectedDragon.id)
                            }
                            className="vec-btn vec-btn-sky px-3.5 py-1.5 text-xs"
                          >
                            2x Ferry Rebase
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={
                              isFlightInProgress ||
                              inspectedDist > returnRange ||
                              selectedDragon.hasFlownThisTurn
                            }
                            onClick={() =>
                              onLaunchManualSortieToSettlement(activeHexCell.settlement!)
                            }
                            className="vec-btn vec-btn-crimson px-3.5 py-1.5 text-xs"
                          >
                            Siege Gauntlet
                          </button>
                        )}
                      </div>
                    </div>
                  )}
              </div>
            );
          })()}

          {/* 2. Staging Airbase Summary & Treasury */}
          <div className="p-3.5 vec-panel-warm space-y-2.5">
            <div className="flex items-center justify-between border-b-2 border-[#e5c98a] pb-1.5">
              <span className="font-display text-xs font-bold text-[#9a3412] uppercase">
                Staging Airbase
              </span>
              <span className="text-xs font-mono font-bold text-[#57534e] tabular-nums">
                Hex ({activeSettlement.hexQ}, {activeSettlement.hexR})
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="flex items-center gap-1.5 p-2 vec-subpanel">
                <VectorResourceSvg
                  item={{ id: 'hud-silv', kind: 'METAL', metalId: 'MET-02', name: 'Silver', weight: 1, quantity: 1 }}
                  size={30}
                  className="shrink-0"
                />
                <div className="text-xs leading-tight">
                  <span className="text-[#64748b] block text-[10px] font-bold uppercase">Silver</span>
                  <strong className="text-[#1e1b2e] font-mono tabular-nums">
                    {activeSettlement.treasury.silverCoins}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-1.5 p-2 vec-subpanel">
                <VectorResourceSvg
                  item={{ id: 'hud-gold', kind: 'METAL', metalId: 'MET-03', name: 'Gold', weight: 1, quantity: 1 }}
                  size={30}
                  className="shrink-0"
                />
                <div className="text-xs leading-tight">
                  <span className="text-[#64748b] block text-[10px] font-bold uppercase">Gold</span>
                  <strong className="text-[#b45309] font-mono tabular-nums">
                    {activeSettlement.treasury.goldCoins}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-1.5 p-2 vec-subpanel">
                <VectorResourceSvg
                  item={{ id: 'hud-sheep', kind: 'SHEEP', name: 'Sheep', weight: 3 }}
                  size={30}
                  className="shrink-0"
                />
                <div className="text-xs leading-tight">
                  <span className="text-[#64748b] block text-[10px] font-bold uppercase">Sheep</span>
                  <strong className="text-[#15803d] font-mono tabular-nums">
                    {activeSettlement.sheepCount}
                  </strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => onOpenLairDashboard('TAB_GARRISON_MONSTERS_FERRY')}
                className="vec-btn vec-btn-slate px-2 py-1.5 text-xs"
              >
                1. Slots
              </button>
              <button
                type="button"
                onClick={() => onOpenLairDashboard('TAB_BREEDING_GENETICS')}
                className="vec-btn vec-btn-emerald px-2 py-1.5 text-xs"
              >
                2. Breed
              </button>
              <button
                type="button"
                onClick={() => onOpenLairDashboard('TAB_DYNASTY_FORGE_INVENTORY')}
                className="vec-btn vec-btn-violet px-2 py-1.5 text-xs"
              >
                3. Court
              </button>
            </div>

            <div className="pt-1 flex flex-wrap gap-1.5">
              {world.settlements
                .filter((s) => s.ownerFactionId === 'PLAYER')
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelectSettlement(s.id);
                      setSelectedHexCoords({ q: s.hexQ, r: s.hexR });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border-2 cursor-pointer transition-colors ${
                      s.id === activeSettlement.id
                        ? 'bg-[#facc15] text-[#291704] border-[#2d1e3e]'
                        : 'bg-white text-[#334155] border-[#d6c5a3] hover:border-[#2d1e3e]'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
            </div>
          </div>

          {/* 3. Stationed Garrison Dragons with Crisp VectorDragonSvg Cards */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#1e1b2e]">
                Garrison Roster (1–{activeSettlement.garrisonDragons.length})
              </h3>
              <span className="text-xs font-mono font-bold text-[#57534e] tabular-nums">
                {activeSettlement.garrisonDragons.length}/
                {LAIR_ARCHETYPE_CATALOG[activeSettlement.archetypeId].maxDragons} Slots
              </span>
            </div>

            <div className="space-y-2">
              {activeSettlement.garrisonDragons.map((dragon, idx) => {
                const isSelected = selectedDragon?.id === dragon.id;
                const bondedRoyal = activeSettlement.royalCourt.find(
                  (r) => r.id === dragon.bondedRoyalId
                );
                const riderLoadout = bondedRoyal ? bondedRoyal.loadout : playerFaction.knight.loadout;
                const rngHex = calculateReturnHexRange(
                  dragon,
                  riderLoadout,
                  hasCrownOfWest,
                  hasCrownOfSouth
                );
                const cargoWt = calculateStomachCargoWeight(dragon.stomachCargo);
                const maxWt = calculateStomachCapacity(dragon);

                return (
                  <button
                    key={dragon.id}
                    type="button"
                    onClick={() => onSelectDragon(dragon.id)}
                    className={`w-full text-left p-2.5 rounded-2xl border-2 transition-all cursor-pointer flex items-center gap-3 ${
                      isSelected
                        ? 'bg-[#fef9c3] border-[#2d1e3e] shadow-[0_4px_0_#2d1e3e]'
                        : 'bg-white border-[#d6c5a3] hover:border-[#2d1e3e]'
                    }`}
                  >
                    <div className="w-20 h-14 rounded-xl bg-gradient-to-b from-[#e0f2fe] to-[#fef3c7] border-2 border-[#2d1e3e]/30 flex items-center justify-center overflow-hidden shrink-0">
                      <VectorDragonSvg
                        dragon={dragon}
                        loadout={riderLoadout}
                        width={76}
                        height={58}
                        animated={isSelected}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-[#1e1b2e] truncate">
                          #{idx + 1} {dragon.name} (Lv.{dragon.level})
                        </span>
                        <span className="text-xs font-mono font-bold text-[#b45309] shrink-0 tabular-nums">
                          {rngHex}h / {rngHex * 2}h
                        </span>
                      </div>
                      <div className="text-xs text-[#57534e] mt-0.5 flex items-center justify-between font-semibold">
                        <span className="truncate">
                          {COLOR_CATALOG[dragon.color].name} {BODY_CATALOG[dragon.body].name} · HP{' '}
                          <span className="font-mono font-bold text-[#15803d] tabular-nums">
                            {dragon.hp}/{dragon.maxHp}
                          </span>{' '}
                          ·{' '}
                          <span className="font-mono font-bold text-[#9a3412] tabular-nums">
                            {cargoWt}/{maxWt}wt
                          </span>
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Quick Sortie Target Directory */}
          {selectedDragon && (
            <div className="space-y-2">
              <h3 className="font-display text-sm font-bold text-[#1e1b2e]">
                Sortie Targets &amp; Rituals
              </h3>

              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {visiblePois.map((poi) => {
                  const dist = calculateHexDistance(
                    activeSettlement.hexQ,
                    activeSettlement.hexR,
                    poi.hexQ,
                    poi.hexR
                  );
                  const inRange =
                    (poi.plane === activeSettlement.plane && dist <= returnRange) ||
                    (poi.plane === 'Heaven' && heavenGateOpen) ||
                    (poi.plane === 'Hell' && hellGateOpen);

                  return (
                    <div
                      key={poi.id}
                      onMouseEnter={() => setHoveredHexCoords({ q: poi.hexQ, r: poi.hexR })}
                      onMouseLeave={() => setHoveredHexCoords(null)}
                      className="p-2.5 vec-subpanel space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold text-[#1e1b2e]">
                          {poi.name}
                        </span>
                        <span className="text-xs font-mono font-bold text-[#64748b] tabular-nums">
                          {dist} Hex
                        </span>
                      </div>
                      {poi.archetypeId === 'POI-09' && poi.nestEgg && (
                        <div className="flex items-center justify-between text-xs font-bold text-[#9a3412] bg-[#fef3c7] border border-[#f59e0b] rounded-lg px-2 py-0.5 tabular-nums">
                          <span>{poi.nestEgg.rarity} Egg</span>
                          <span>{Math.ceil(poi.nestEgg.escapeLengthPx / 10)}m Escape</span>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={
                            isFlightInProgress ||
                            !inRange ||
                            selectedDragon.hasFlownThisTurn ||
                            playerFaction.knight.woundedTurns > 0
                          }
                          onClick={() => onLaunchManualSortieToPoi(poi)}
                          className="vec-btn vec-btn-gold px-3 py-1 text-xs"
                        >
                          {poi.archetypeId === 'POI-09' ? 'Egg-Steal' : 'Joust Sortie'}
                        </button>

                        {selectedDragon.bondedRoyalId && (
                          <button
                            type="button"
                            disabled={
                              isFlightInProgress || !inRange || selectedDragon.hasFlownThisTurn
                            }
                            onClick={() => onLaunchAutoSortieToPoi(poi, selectedDragon.id)}
                            className="vec-btn vec-btn-sky px-3 py-1 text-xs"
                          >
                            Auto-Battle
                          </button>
                        )}

                        {poi.archetypeId === 'POI-04' && (
                          <>
                            <button
                              type="button"
                              disabled={activeSettlement.cryptRemains.length === 0}
                              onClick={() => onPerformPlanarRitualAtPoi(poi, 'CONSECRATE')}
                              className="vec-btn vec-btn-slate px-2.5 py-1 text-xs"
                            >
                              Consecrate
                            </button>
                            <button
                              type="button"
                              onClick={() => onPerformPlanarRitualAtPoi(poi, 'OPEN_GATE')}
                              className="vec-btn vec-btn-gold px-2.5 py-1 text-xs"
                            >
                              Heaven Gate
                            </button>
                          </>
                        )}

                        {poi.archetypeId === 'POI-05' && (
                          <>
                            <button
                              type="button"
                              disabled={activeSettlement.cryptRemains.length === 0}
                              onClick={() => onPerformPlanarRitualAtPoi(poi, 'DESECRATE')}
                              className="vec-btn vec-btn-violet px-2.5 py-1 text-xs"
                            >
                              Desecrate
                            </button>
                            <button
                              type="button"
                              onClick={() => onPerformPlanarRitualAtPoi(poi, 'OPEN_GATE')}
                              className="vec-btn vec-btn-crimson px-2.5 py-1 text-xs"
                            >
                              Hellgate
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Campaign Log */}
        <div className="p-3 vec-subpanel space-y-1">
          <div className="font-display text-xs font-bold text-[#9a3412] uppercase">
            Campaign Log
          </div>
          <div className="space-y-1 max-h-20 overflow-y-auto text-xs font-medium text-[#475569]">
            {world.combatLog.slice(0, 3).map((entry, idx) => (
              <div key={idx} className="leading-snug">
                {entry}
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
};
