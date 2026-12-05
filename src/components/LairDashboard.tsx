/**
 * Dragon Joust 2 : Vector — 3-Tab Illustrated SVG Lair & Royal Court Command Dashboard
 *
 *   TAB 1: Lair Slots, Captured Monsters, Stomach Cargo Tray & 2x Dragon Ferrying
 *   TAB 2: Dragon Breeding Den, 4-Axis Mendelian/Catalyst Probabilities, Hatchery & Crypt Ossuary
 *   TAB 3: Royal Court, Hostage Dungeon, 1:1 Bonding, Weapon/Relic Forge & Hoard Inventory
 */

import React, { useMemo, useState } from 'react';
import {
  ARMOUR_CATALOG,
  BODY_CATALOG,
  COLOR_CATALOG,
  FACTION_TEMPLATES,
  formatGemElementLabel,
  GEM_CATALOG,
  getElementDisplayName,
  HEAD_CATALOG,
  HELMET_CATALOG,
  INGREDIENT_CATALOG,
  LAIR_ARCHETYPE_CATALOG,
  LEFT_HAND_CATALOG,
  MATERIAL_CATALOG,
  MONSTER_CATALOG,
  PROPULSION_CATALOG,
  WEAPON_CATALOG,
} from '../game/catalogs';
import { computeBreedingGeneticsOdds } from '../game/geneticsOdds';
import { calculateRoyalFeastXp } from '../game/resourceSprites';
import {
  calculateCastleWeeklyTax,
  calculateDragonMaxHp,
  calculateDragonScale,
  calculateHexDistance,
  calculateReturnHexRange,
  calculateSettlementHoardThreat,
  calculateStomachCapacity,
  calculateStomachCargoWeight,
  validateBreedingAttempt,
} from '../game/rules';
import {
  ArmourSlotId,
  CargoItem,
  CrownArtifact,
  DragonEntity,
  FactionState,
  GemElement,
  GemSlotId,
  HelmetSlotId,
  IngredientSlotId,
  IntactRemains,
  LairOrCastle,
  LeftHandFormId,
  MaterialSlotId,
  RoyalPerson,
  WeaponSlotId,
} from '../game/types';
import {
  VectorDragonSvg,
  VectorEggSvg,
  VectorMonsterSvg,
  VectorRelicSvg,
  VectorResourceSvg,
  VectorRoyalPortraitSvg,
  VectorSettlementSvg,
  VectorWeaponSvg,
} from '../game/vectorArt/VectorSprites';

export type LairDashboardTabId =
  | 'TAB_GARRISON_MONSTERS_FERRY'
  | 'TAB_BREEDING_GENETICS'
  | 'TAB_DYNASTY_FORGE_INVENTORY';

interface LairDashboardProps {
  settlement: LairOrCastle;
  allSettlements: LairOrCastle[];
  factions: Record<string, FactionState>;
  crowns: CrownArtifact[];
  initialTab?: LairDashboardTabId;
  onClose: () => void;
  onSelectSettlement: (settlementId: string) => void;
  onReorderGarrisonSlot: (dragonId: string, direction: 'UP' | 'DOWN') => void;
  onAssignMonsterWaveSlot: (monsterId: string, waveSlot: 1 | 2 | 3 | 4) => void;
  onFerryRebaseDragon: (targetSettlement: LairOrCastle, dragonId: string) => void;
  onRegurgitateItem: (dragonId: string, cargoItem: CargoItem) => void;
  onDigestItem: (dragonId: string, cargoItem: CargoItem) => void;
  onFeedFromStores: (dragonId: string, foodType: 'SHEEP' | 'INGOT' | 'BONE' | GemSlotId) => void;
  onBreedDragons: (sireId: string, damId: string) => void;
  onReanimateIntactRemains: (remainsId: string) => void;
  onBreakDownIntactRemains: (remainsId: string) => void;
  onAssembleScratchSkeleton: (desiredLevel: number) => void;
  onBondRoyalToDragon: (royalId: string, dragonId: string, gemId: GemSlotId) => void;
  onWedRoyals: (royalAId: string, royalBId: string, isForcedHostageWedding: boolean) => void;
  onStripHostageRegalia: (hostageId: string) => void;
  onRansomHostage: (hostageId: string) => void;
  onFeedHostageToDragon: (hostageId: string, dragonId: string) => void;
  onForgeLeftHandRelic: (
    form: LeftHandFormId,
    element: GemElement,
    material: MaterialSlotId,
    recipientId?: string
  ) => void;
  onForgeRightHandWeapon: (
    weapon: WeaponSlotId,
    material: MaterialSlotId,
    armour?: ArmourSlotId,
    helmet?: HelmetSlotId,
    recipientId?: string
  ) => void;
}

export const LairDashboard: React.FC<LairDashboardProps> = ({
  settlement,
  allSettlements,
  factions,
  crowns,
  initialTab = 'TAB_GARRISON_MONSTERS_FERRY',
  onClose,
  onSelectSettlement,
  onReorderGarrisonSlot,
  onAssignMonsterWaveSlot,
  onFerryRebaseDragon,
  onRegurgitateItem,
  onDigestItem,
  onFeedFromStores,
  onBreedDragons,
  onReanimateIntactRemains,
  onBreakDownIntactRemains,
  onAssembleScratchSkeleton,
  onBondRoyalToDragon,
  onWedRoyals,
  onStripHostageRegalia,
  onRansomHostage,
  onFeedHostageToDragon,
  onForgeLeftHandRelic,
  onForgeRightHandWeapon,
}) => {
  const [activeTab, setActiveTab] = useState<LairDashboardTabId>(initialTab);

  const spec = LAIR_ARCHETYPE_CATALOG[settlement.archetypeId];
  const hoard = calculateSettlementHoardThreat(settlement, crowns);
  const weeklyTax = calculateCastleWeeklyTax(settlement, crowns);
  const playerFaction = factions.PLAYER;

  const hasCrownOfWest = crowns.some(
    (c) =>
      c.id === 'crown-west' &&
      (c.location.type === 'WORN' || c.location.type === 'VAULT') &&
      c.location.factionId === 'PLAYER'
  );
  const hasCrownOfSouth = crowns.some(
    (c) =>
      c.id === 'crown-south' &&
      (c.location.type === 'WORN' || c.location.type === 'VAULT') &&
      c.location.factionId === 'PLAYER'
  );

  const ownedDestinationSettlements = useMemo(
    () =>
      allSettlements.filter(
        (s) => s.ownerFactionId === 'PLAYER' && s.id !== settlement.id
      ),
    [allSettlements, settlement.id]
  );
  const [ferryTargetByDragon, setFerryTargetByDragon] = useState<Record<string, string>>({});

  const [sireId, setSireId] = useState<string>(settlement.garrisonDragons[0]?.id ?? '');
  const [damId, setDamId] = useState<string>(
    settlement.garrisonDragons[1]?.id ?? settlement.garrisonDragons[0]?.id ?? ''
  );
  const [scratchLevel, setScratchLevel] = useState<number>(3);
  const [catalystGemFeed, setCatalystGemFeed] = useState<GemSlotId>('GEM-01');

  const [bondRoyalId, setBondRoyalId] = useState<string>(settlement.royalCourt[0]?.id ?? '');
  const [bondDragonId, setBondDragonId] = useState<string>(settlement.garrisonDragons[0]?.id ?? '');
  const [hostageFeedDragonId, setHostageFeedDragonId] = useState<string>(
    settlement.garrisonDragons[0]?.id ?? ''
  );
  const resolvedHostageFeedDragonId = settlement.garrisonDragons.some(
    (d) => d.id === hostageFeedDragonId
  )
    ? hostageFeedDragonId
    : settlement.garrisonDragons[0]?.id ?? '';
  const [forgeRecipientId, setForgeRecipientId] = useState<string>('KNIGHT');
  const [forgeLeftForm, setForgeLeftForm] = useState<LeftHandFormId>(
    playerFaction?.knight.loadout.leftHandForm ?? 'LH-01'
  );
  const [forgeLeftElement, setForgeLeftElement] = useState<GemElement>(
    playerFaction?.knight.loadout.leftHandElement ?? 'Fire'
  );
  const [forgeLeftMaterial, setForgeLeftMaterial] = useState<MaterialSlotId>(
    playerFaction?.knight.loadout.leftHandMaterial ?? 'MAT-02'
  );
  const [forgeRightWeapon, setForgeRightWeapon] = useState<WeaponSlotId>(
    playerFaction?.knight.loadout.weapon ?? 'WP-01'
  );
  const [forgeRightMaterial, setForgeRightMaterial] = useState<MaterialSlotId>(
    playerFaction?.knight.loadout.weaponMaterial ?? 'MAT-02'
  );
  const [forgeArmour, setForgeArmour] = useState<ArmourSlotId>(
    playerFaction?.knight.loadout.armour ?? 'A-01'
  );
  const [forgeHelmet, setForgeHelmet] = useState<HelmetSlotId>(
    playerFaction?.knight.loadout.helmet ?? 'H-01'
  );

  const sire =
    settlement.garrisonDragons.find((d) => d.id === sireId) ??
    settlement.garrisonDragons[0];
  const dam =
    settlement.garrisonDragons.find((d) => d.id === damId) ??
    settlement.garrisonDragons[1] ??
    settlement.garrisonDragons[0];

  const breedValidation =
    sire && dam
      ? validateBreedingAttempt(settlement, sire, dam)
      : { valid: false, reason: 'Select two stationed dragons.' };

  const geneticsReport = useMemo(() => {
    if (!sire || !dam) return null;
    return computeBreedingGeneticsOdds(
      sire,
      dam,
      settlement.archetypeId,
      settlement.cardinalRealm,
      spec.incubationBonus
    );
  }, [dam, settlement.archetypeId, settlement.cardinalRealm, sire, spec.incubationBonus]);

  const predictedOffspringPreview: DragonEntity | null = useMemo(() => {
    if (!sire || !dam || !geneticsReport) return null;
    const topBody = (geneticsReport.bodyOdds[0]?.id ?? sire.body) as DragonEntity['body'];
    const topColor = (geneticsReport.colorOdds[0]?.id ?? sire.color) as DragonEntity['color'];
    const topHead = (geneticsReport.headOdds[0]?.id ?? sire.head) as DragonEntity['head'];
    const topProp = (geneticsReport.propulsionOdds[0]?.id ??
      sire.propulsion) as DragonEntity['propulsion'];
    const maxHp = calculateDragonMaxHp(topBody, 1);

    return {
      id: 'preview-offspring',
      name: `Predicted ${COLOR_CATALOG[topColor].name} ${BODY_CATALOG[topBody].name}`,
      factionId: 'PLAYER',
      level: 1,
      xp: 0,
      hp: maxHp,
      maxHp,
      body: topBody,
      color: topColor,
      secondaryColor: topColor === 'Y-M04' ? dam.color : undefined,
      head: topHead,
      propulsion: topProp,
      dormantColor: dam.color,
      dormantPropulsion: dam.propulsion,
      stomachCargo: [],
      bondedRoyalId: null,
      breedingCooldownDays: 0,
      catalystGemDigested: null,
      catalystIngotDigested: false,
      hasFlownThisTurn: false,
    };
  }, [dam, geneticsReport, sire]);

  const getMaterialStock = (mat: MaterialSlotId): { count: number; label: string; needed: number } => {
    const needed = MATERIAL_CATALOG[mat].ingotCost;
    if (mat === 'MAT-01') {
      return { count: settlement.treasury.bronzeIngots, label: 'Bronze Ingots', needed };
    }
    if (mat === 'MAT-02') {
      return { count: settlement.treasury.silverIngots, label: 'Silver Ingots', needed };
    }
    if (mat === 'MAT-03') {
      return { count: settlement.treasury.goldIngots, label: 'Gold Ingots', needed };
    }
    return { count: settlement.treasury.bulkDragonBone, label: 'Bulk Dragon Bone', needed };
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col w-screen h-screen bg-[#f4ebd0] text-[#1e1b2e] overflow-hidden select-none">
      {/* Top Illustrated Command Header */}
      <header className="relative flex items-center justify-between px-6 py-3 vec-bar border-b-4 border-[#18122b]">
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-[#fef3c7] border-2 border-[#facc15] flex items-center justify-center shrink-0 shadow-[0_4px_0_#18122b]">
            <VectorSettlementSvg
              archetypeId={settlement.archetypeId}
              ownerFactionId={settlement.ownerFactionId}
              hasCrown={spec.isCastle && weeklyTax > 0}
              size={60}
            />
          </div>

          <div className="min-w-0">
            <span className="font-display text-xs font-bold text-[#fde047] uppercase block truncate tabular-nums">
              {spec.name} · Hex ({settlement.hexQ}, {settlement.hexR}) · {settlement.cardinalRealm}
            </span>
            <h1 className="font-display text-xl font-bold text-white leading-tight truncate">
              {settlement.name} — Lair Command
            </h1>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-xs font-bold text-[#cbd5e1]">Airbase:</span>
              <div className="flex items-center gap-1.5 flex-wrap">
                {allSettlements
                  .filter((s) => s.ownerFactionId === 'PLAYER')
                  .map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onSelectSettlement(s.id)}
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border-2 transition-colors cursor-pointer ${
                        s.id === settlement.id
                          ? 'bg-[#facc15] text-[#291704] border-white'
                          : 'bg-[#2c214a] text-[#e2e8f0] border-[#564385] hover:border-[#facc15]'
                      }`}
                    >
                      {s.name} ({s.garrisonDragons.length}/
                      {LAIR_ARCHETYPE_CATALOG[s.archetypeId].maxDragons})
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-5 shrink-0">
          <div className="text-right space-y-0.5 text-xs">
            <span className="text-[#e2e8f0] block">
              Hoard Threat:{' '}
              <strong className="text-[#fde047] font-mono tabular-nums">
                {hoard.score} ({hoard.tier})
              </strong>
            </span>
            {spec.isCastle ? (
              <span className="text-[#86efac] block font-bold">
                Castle Tax: <strong className="font-mono tabular-nums">+{weeklyTax} Silver/wk</strong>
              </span>
            ) : (
              <span className="text-[#bae6fd] block font-bold">
                Incubation Bonus: <strong className="font-mono tabular-nums">-{spec.incubationBonus} Turn(s)</strong>
              </span>
            )}
            <span className="font-mono text-[#cbd5e1] block tabular-nums">
              Silver <strong className="text-white">{settlement.treasury.silverCoins}</strong> ·
              Gold <strong className="text-[#fde047]">{settlement.treasury.goldCoins}</strong> ·
              Sheep <strong className="text-[#86efac]">{settlement.sheepCount}/{spec.maxSheep}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="vec-btn vec-btn-gold px-5 py-2.5 text-sm"
          >
            World Map
          </button>
        </div>
      </header>

      {/* 3-Tab Illustrated Navigation Bar */}
      <nav
        aria-label="Lair Manager Tabs"
        className="grid grid-cols-3 gap-3 px-6 py-3 bg-[#e9dcb8] border-b-3 border-[#2d1e3e]"
      >
        <button
          type="button"
          data-testid="lair-tab-1"
          onClick={() => setActiveTab('TAB_GARRISON_MONSTERS_FERRY')}
          className={`flex items-center justify-between p-3 rounded-2xl border-3 text-left transition-all cursor-pointer ${
            activeTab === 'TAB_GARRISON_MONSTERS_FERRY'
              ? 'bg-[#fffdf7] border-[#2d1e3e] shadow-[0_4px_0_#2d1e3e]'
              : 'bg-[#fdf6e3]/75 border-[#b8a378] hover:border-[#2d1e3e]'
          }`}
        >
          <div className="min-w-0 pr-2">
            <span className="font-display text-xs font-bold text-[#b45309] uppercase block">
              Tab 1 · Garrison &amp; Airlift
            </span>
            <span className="font-display text-base font-bold text-[#1e1b2e] block truncate">
              1. Lair Slots, Monsters &amp; Ferrying
            </span>
            <span className="text-xs font-semibold text-[#57534e] block tabular-nums">
              {settlement.garrisonDragons.length}/{spec.maxDragons} Dragons ·{' '}
              {settlement.monsterDefenders.length}/{spec.maxMonsters} Wingmen
            </span>
          </div>
          {settlement.garrisonDragons[0] && (
            <div className="w-16 h-12 rounded-xl bg-[#e0f2fe] border-2 border-[#2d1e3e]/30 flex items-center justify-center shrink-0">
              <VectorDragonSvg dragon={settlement.garrisonDragons[0]} width={58} height={46} animated={false} />
            </div>
          )}
        </button>

        <button
          type="button"
          data-testid="lair-tab-2"
          onClick={() => setActiveTab('TAB_BREEDING_GENETICS')}
          className={`flex items-center justify-between p-3 rounded-2xl border-3 text-left transition-all cursor-pointer ${
            activeTab === 'TAB_BREEDING_GENETICS'
              ? 'bg-[#fffdf7] border-[#2d1e3e] shadow-[0_4px_0_#2d1e3e]'
              : 'bg-[#fdf6e3]/75 border-[#b8a378] hover:border-[#2d1e3e]'
          }`}
        >
          <div className="min-w-0 pr-2">
            <span className="font-display text-xs font-bold text-[#15803d] uppercase block">
              Tab 2 · Hatchery &amp; Ossuary
            </span>
            <span className="font-display text-base font-bold text-[#1e1b2e] block truncate">
              2. Dragon Breeding &amp; Genetics
            </span>
            <span className="text-xs font-semibold text-[#57534e] block tabular-nums">
              {settlement.hatcheryEggs.length}/{spec.maxEggs} Eggs ·{' '}
              {settlement.cryptRemains.length} Crypt Remains
            </span>
          </div>
          <div className="w-16 h-12 rounded-xl bg-[#dcfce7] border-2 border-[#2d1e3e]/30 flex items-center justify-center shrink-0">
            <VectorEggSvg color={sire?.color ?? 'Y-C01'} rarity="Rare" size={44} />
          </div>
        </button>

        <button
          type="button"
          data-testid="lair-tab-3"
          onClick={() => setActiveTab('TAB_DYNASTY_FORGE_INVENTORY')}
          className={`flex items-center justify-between p-3 rounded-2xl border-3 text-left transition-all cursor-pointer ${
            activeTab === 'TAB_DYNASTY_FORGE_INVENTORY'
              ? 'bg-[#fffdf7] border-[#2d1e3e] shadow-[0_4px_0_#2d1e3e]'
              : 'bg-[#fdf6e3]/75 border-[#b8a378] hover:border-[#2d1e3e]'
          }`}
        >
          <div className="min-w-0 pr-2">
            <span className="font-display text-xs font-bold text-[#6d28d9] uppercase block">
              Tab 3 · Court, Armory &amp; Hoard
            </span>
            <span className="font-display text-base font-bold text-[#1e1b2e] block truncate">
              3. Captives, Dynasty &amp; Forge
            </span>
            <span className="text-xs font-semibold text-[#57534e] block tabular-nums">
              {settlement.hostages.length} Captives · {settlement.royalCourt.length} Royals
            </span>
          </div>
          <div className="w-16 h-12 rounded-xl bg-[#ede9fe] border-2 border-[#2d1e3e]/30 flex items-center justify-center shrink-0">
            <VectorWeaponSvg weapon={forgeRightWeapon} material={forgeRightMaterial} size={42} />
          </div>
        </button>
      </nav>

      {/* =====================================================================
          TAB 1: LAIR SLOTS, CAPTURED MONSTERS & DRAGON FERRYING
         ===================================================================== */}
      {activeTab === 'TAB_GARRISON_MONSTERS_FERRY' && (
        <div className="grid flex-1 grid-cols-12 gap-5 p-5 overflow-y-auto">
          <div className="col-span-7 space-y-4">
            <div className="p-4 vec-panel space-y-3">
              <div className="flex items-center justify-between border-b-2 border-[#e5d5b3] pb-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1e1b2e]">
                    Garrison Wave Slots (1–{spec.maxDragons})
                  </h2>
                  <p className="text-xs font-medium text-[#57534e] mt-0.5">
                    Reorder defense waves, feed or regurgitate stomach spoils, or airlift dragons via 2x Ferry Rebase.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-xl text-xs font-mono font-bold text-[#9a3412] bg-[#fef3c7] border-2 border-[#2d1e3e] tabular-nums">
                  {settlement.garrisonDragons.length}/{spec.maxDragons} Occupied
                </span>
              </div>

              <div className="space-y-3">
                {Array.from({ length: spec.maxDragons }).map((_, slotIdx) => {
                  const dragon = settlement.garrisonDragons[slotIdx];
                  if (!dragon) {
                    return (
                      <div
                        key={`empty-slot-${slotIdx}`}
                        className="p-4 rounded-2xl bg-[#f8f1dd] border-2 border-dashed border-[#b8a378] flex items-center justify-between"
                      >
                        <div>
                          <span className="font-display text-sm font-bold text-[#64748b] block">
                            Wave Slot {slotIdx + 1} — Open Berth
                          </span>
                          <span className="text-xs font-medium text-[#57534e] mt-0.5 block">
                            Ready for hatched offspring, reanimated skeletons, or 2x Ferry rebased mounts.
                          </span>
                        </div>
                      </div>
                    );
                  }

                  const cap = calculateStomachCapacity(dragon);
                  const wt = calculateStomachCargoWeight(dragon.stomachCargo);
                  const bondedRoyal = settlement.royalCourt.find(
                    (r) => r.id === dragon.bondedRoyalId
                  );
                  const riderLoadout = bondedRoyal
                    ? bondedRoyal.loadout
                    : slotIdx === settlement.garrisonDragons.length - 1
                    ? playerFaction.knight.loadout
                    : null;
                  const returnRange = calculateReturnHexRange(
                    dragon,
                    riderLoadout,
                    hasCrownOfWest,
                    hasCrownOfSouth
                  );
                  const ferryRange = returnRange * 2;

                  const selectedTargetId =
                    ferryTargetByDragon[dragon.id] ??
                    ownedDestinationSettlements[0]?.id ??
                    '';
                  const targetSet = ownedDestinationSettlements.find(
                    (s) => s.id === selectedTargetId
                  );
                  const targetDist = targetSet
                    ? calculateHexDistance(
                        settlement.hexQ,
                        settlement.hexR,
                        targetSet.hexQ,
                        targetSet.hexR
                      )
                    : 0;
                  const targetMaxCap = targetSet
                    ? LAIR_ARCHETYPE_CATALOG[targetSet.archetypeId].maxDragons
                    : 0;
                  const targetHasRoom = targetSet
                    ? targetSet.garrisonDragons.length < targetMaxCap
                    : false;
                  const canFerry =
                    Boolean(targetSet) &&
                    targetDist <= ferryRange &&
                    targetHasRoom &&
                    !dragon.hasFlownThisTurn;

                  return (
                    <div
                      key={dragon.id}
                      className="p-3.5 vec-subpanel space-y-3"
                    >
                      <div className="flex items-start gap-4">
                        <div className="relative w-40 h-26 rounded-2xl bg-gradient-to-b from-[#bae6fd] via-[#e0f2fe] to-[#fef3c7] border-2 border-[#2d1e3e] flex items-center justify-center overflow-hidden shrink-0">
                          <VectorDragonSvg
                            dragon={dragon}
                            loadout={riderLoadout}
                            width={142}
                            height={102}
                          />
                          <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-lg font-display text-xs font-bold text-[#291704] bg-[#facc15] border border-[#2d1e3e]">
                            W{slotIdx + 1}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-display text-base font-bold text-[#1e1b2e]">
                                  {dragon.name} (Lv.{dragon.level})
                                </h3>
                                {dragon.hasFlownThisTurn && (
                                  <span className="px-2 py-0.5 text-[11px] font-bold text-[#9a3412] bg-[#fef3c7] border border-[#f59e0b] rounded-lg">
                                    Flew Today
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-[#57534e]">
                                {getElementDisplayName(dragon.color, dragon.secondaryColor)}{' '}
                                {BODY_CATALOG[dragon.body].name} ·{' '}
                                {HEAD_CATALOG[dragon.head].name} (
                                {HEAD_CATALOG[dragon.head].breathShape}) ·{' '}
                                {PROPULSION_CATALOG[dragon.propulsion].name}
                              </p>
                              <p className="text-xs text-[#0369a1] font-bold mt-0.5">
                                Rider:{' '}
                                {bondedRoyal
                                  ? `${bondedRoyal.name} (1:1 Bonded Royal)`
                                  : slotIdx === settlement.garrisonDragons.length - 1
                                  ? `${playerFaction.knight.name} (Dragon Knight — Final Wave)`
                                  : 'Feral Wingman Mount'}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={slotIdx === 0}
                                onClick={() => onReorderGarrisonSlot(dragon.id, 'UP')}
                                className="vec-btn vec-btn-slate px-2.5 py-1 text-xs"
                              >
                                ↑ Wave
                              </button>
                              <button
                                type="button"
                                disabled={slotIdx === settlement.garrisonDragons.length - 1}
                                onClick={() => onReorderGarrisonSlot(dragon.id, 'DOWN')}
                                className="vec-btn vec-btn-slate px-2.5 py-1 text-xs"
                              >
                                ↓ Wave
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#e5d5b3] text-xs">
                            <div className="flex items-center gap-3 font-mono font-bold tabular-nums">
                              <span className="text-[#15803d]">
                                HP {dragon.hp}/{dragon.maxHp}
                              </span>
                              <span className="text-[#b45309]">XP {dragon.xp}</span>
                              <span className="text-[#0369a1]">
                                Sortie {returnRange}h / Ferry {ferryRange}h
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {dragon.color === 'Y-M01' ? (
                                <button
                                  type="button"
                                  disabled={settlement.treasury.bulkDragonBone < 1}
                                  onClick={() => onFeedFromStores(dragon.id, 'BONE')}
                                  className="vec-btn vec-btn-violet px-2.5 py-1 text-xs"
                                >
                                  Feed Bulk Bone (+25 XP)
                                </button>
                              ) : dragon.color === 'Y-M03' ? (
                                <button
                                  type="button"
                                  disabled={settlement.treasury.bronzeIngots < 1}
                                  onClick={() => onFeedFromStores(dragon.id, 'INGOT')}
                                  className="vec-btn vec-btn-gold px-2.5 py-1 text-xs"
                                >
                                  Feed Ingot (+25 XP)
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={settlement.sheepCount < 1}
                                  onClick={() => onFeedFromStores(dragon.id, 'SHEEP')}
                                  className="vec-btn vec-btn-emerald px-2.5 py-1 text-xs"
                                >
                                  Feed Sheep (+25 XP &amp; Heal)
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 2x Ferry Airlift Bar */}
                      <div className="p-2.5 rounded-xl bg-[#e0f2fe] border-2 border-[#0284c7] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-[#0369a1] uppercase tabular-nums">
                            2x Ferry ({ferryRange}h):
                          </span>
                          {ownedDestinationSettlements.length === 0 ? (
                            <span className="text-[#334155] font-medium">
                              Capture a second Lair or Mid-Sea Mini-Lair to ferry dragons across realms.
                            </span>
                          ) : (
                            <select
                              aria-label={`Ferry destination for ${dragon.name}`}
                              value={selectedTargetId}
                              onChange={(e) =>
                                setFerryTargetByDragon((prev) => ({
                                  ...prev,
                                  [dragon.id]: e.target.value,
                                }))
                              }
                              className="p-1.5 vec-input text-xs"
                            >
                              {ownedDestinationSettlements.map((dest) => {
                                const d = calculateHexDistance(
                                  settlement.hexQ,
                                  settlement.hexR,
                                  dest.hexQ,
                                  dest.hexR
                                );
                                const destCap =
                                  LAIR_ARCHETYPE_CATALOG[dest.archetypeId].maxDragons;
                                return (
                                  <option key={dest.id} value={dest.id}>
                                    {dest.name} ({d} Hexes · {dest.garrisonDragons.length}/
                                    {destCap} Slots)
                                  </option>
                                );
                              })}
                            </select>
                          )}
                        </div>

                        {ownedDestinationSettlements.length > 0 && targetSet && (
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-mono font-bold tabular-nums ${
                                targetDist <= ferryRange
                                  ? 'text-[#15803d]'
                                  : 'text-[#be123c]'
                              }`}
                            >
                              {targetDist}h / {ferryRange}h
                            </span>
                            <button
                              type="button"
                              disabled={!canFerry}
                              onClick={() => onFerryRebaseDragon(targetSet, dragon.id)}
                              className="vec-btn vec-btn-sky px-3 py-1 text-xs"
                            >
                              Ferry to {targetSet.name}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Stomach Cargo Regurgitate vs. Digest Tray */}
                      <div className="pt-1 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-[#475569]">
                          <span>Stomach Cargo Tray (Regurgitate to Lair or Digest for XP)</span>
                          <span className="font-mono text-[#b45309] tabular-nums">
                            {wt}/{cap} wt
                          </span>
                        </div>
                        {dragon.stomachCargo.length === 0 ? (
                          <div className="text-xs text-[#64748b] font-medium">
                            Stomach empty — 0wt load penalty for maximum Return Flight Sortie Range.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            {dragon.stomachCargo.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 p-2 bg-[#fdf6e3] border-2 border-[#d6c5a3] rounded-xl text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-10 h-10 rounded-lg border border-[#d6c5a3] bg-white flex items-center justify-center shrink-0">
                                    <VectorResourceSvg item={item} size={36} />
                                  </div>
                                  <div className="min-w-0">
                                    <span className="font-bold text-[#1e1b2e] block truncate">
                                      {item.name}
                                    </span>
                                    <span className="text-[11px] font-mono font-bold text-[#b45309] tabular-nums">
                                      {item.kind === 'DRAGON_EGG'
                                        ? `${item.weight}wt · ${item.rarity} Egg (${item.egg.turnsRemaining}d)`
                                        : `${item.weight}wt · ${item.kind}`}
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  {item.kind !== 'ROAST_LAMB' && (
                                    <button
                                      type="button"
                                      onClick={() => onRegurgitateItem(dragon.id, item)}
                                      className={`vec-btn px-2 py-1 text-[11px] ${
                                        item.kind === 'DRAGON_EGG'
                                          ? 'vec-btn-gold'
                                          : 'vec-btn-sky'
                                      }`}
                                    >
                                      {item.kind === 'DRAGON_EGG' ? 'Incubate' : 'Regurgitate'}
                                    </button>
                                  )}
                                  {(item.kind === 'SHEEP' ||
                                    item.kind === 'ROAST_LAMB' ||
                                    item.kind === 'ROYAL' ||
                                    item.kind === 'GEM' ||
                                    (item.kind === 'METAL' && dragon.color === 'Y-M03')) && (
                                    <button
                                      type="button"
                                      onClick={() => onDigestItem(dragon.id, item)}
                                      className="vec-btn vec-btn-emerald px-2 py-1 text-[11px]"
                                    >
                                      {item.kind === 'ROAST_LAMB'
                                        ? 'Eat'
                                        : item.kind === 'ROYAL'
                                        ? `Feed (+${calculateRoyalFeastXp(item.royal)})`
                                        : 'Digest'}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right 5 Columns: Monster Wingmen & Ferry Network */}
          <div className="col-span-5 space-y-4">
            <div className="p-4 vec-panel space-y-3">
              <div className="flex items-center justify-between border-b-2 border-[#e5d5b3] pb-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1e1b2e]">
                    Monster Wingmen Slots
                  </h2>
                  <p className="text-xs font-medium text-[#57534e]">
                    Assign captured defenders to Gauntlet Waves W1–W4.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-xl text-xs font-mono font-bold text-[#9a3412] bg-[#fef3c7] border-2 border-[#2d1e3e] tabular-nums">
                  {settlement.monsterDefenders.length}/{spec.maxMonsters}
                </span>
              </div>

              {settlement.monsterDefenders.length === 0 ? (
                <div className="p-4 vec-subpanel text-xs font-medium text-[#57534e]">
                  Knock wild Monsters to 0 HP in the Joust Arena and press [S] or [E] while stunned to capture them, then Regurgitate them into your Lair.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {settlement.monsterDefenders.map((mon) => {
                    const monSpec = MONSTER_CATALOG[mon.typeId];
                    return (
                      <div
                        key={mon.id}
                        className="p-3 vec-subpanel flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-18 h-16 rounded-xl bg-[#fef3c7] border-2 border-[#2d1e3e] flex items-center justify-center shrink-0">
                            <VectorMonsterSvg monster={mon} size={62} />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-[#1e1b2e] truncate">
                                {mon.name}
                              </span>
                              {mon.isBoss && (
                                <span className="px-1.5 py-0.5 rounded-md font-display text-[10px] font-bold text-[#291704] bg-[#facc15] border border-[#2d1e3e]">
                                  BOSS
                                </span>
                              )}
                            </div>
                            <span className="text-xs text-[#57534e] block font-semibold">
                              {COLOR_CATALOG[mon.primaryColor].name} ·{' '}
                              <strong className="text-[#1e1b2e]">
                                {monSpec?.behaviorPolicy ?? 'Brawler'}
                              </strong>
                            </span>
                            <span className="text-xs font-mono font-bold text-[#15803d] block tabular-nums">
                              HP {mon.hp}/{mon.maxHp} · {mon.weight}wt
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="font-display text-[11px] font-bold text-[#64748b] uppercase">
                            Wave
                          </span>
                          <div className="flex items-center gap-1">
                            {([1, 2, 3, 4] as const).map((slot) => (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => onAssignMonsterWaveSlot(mon.id, slot)}
                                className={`px-2 py-1 rounded-lg text-xs font-mono font-bold border-2 cursor-pointer ${
                                  mon.assignedWaveSlot === slot
                                    ? 'bg-[#facc15] text-[#291704] border-[#2d1e3e]'
                                    : 'bg-white text-[#475569] border-[#cbd5e1] hover:border-[#2d1e3e]'
                                }`}
                              >
                                W{slot}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Realm Airbase Ferry Network Overview */}
            <div className="p-4 vec-panel space-y-3">
              <div className="border-b-2 border-[#e5d5b3] pb-2">
                <h2 className="font-display text-base font-bold text-[#0369a1]">
                  2x Ferry Airlift Network
                </h2>
                <p className="text-xs font-medium text-[#57534e]">
                  One-way rebasing between owned Lairs, Mid-Sea Island Mini-Lairs, and Castles doubles flight range.
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                {allSettlements.map((s) => {
                  const dist = calculateHexDistance(
                    settlement.hexQ,
                    settlement.hexR,
                    s.hexQ,
                    s.hexR
                  );
                  const sSpec = LAIR_ARCHETYPE_CATALOG[s.archetypeId];
                  const isOwned = s.ownerFactionId === 'PLAYER';
                  return (
                    <div
                      key={s.id}
                      className={`p-2.5 rounded-xl border-2 flex items-center justify-between ${
                        s.id === settlement.id
                          ? 'bg-[#fef9c3] border-[#2d1e3e]'
                          : isOwned
                          ? 'bg-[#e0f2fe]/60 border-[#38bdf8]'
                          : 'bg-[#f8f1dd] border-[#d6c5a3] opacity-80'
                      }`}
                    >
                      <div>
                        <span className="font-bold text-[#1e1b2e]">{s.name}</span>{' '}
                        <span className="text-[11px] text-[#57534e] font-semibold">
                          ({s.cardinalRealm} · Hex {s.hexQ},{s.hexR})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs font-bold tabular-nums">
                        <span className="text-[#334155]">
                          {s.garrisonDragons.length}/{sSpec.maxDragons}
                        </span>
                        <span
                          className={
                            s.id === settlement.id
                              ? 'text-[#b45309]'
                              : isOwned
                              ? 'text-[#0369a1]'
                              : 'text-[#be123c]'
                          }
                        >
                          {s.id === settlement.id
                            ? 'ACTIVE'
                            : `${dist}h (${isOwned ? 'OWNED' : 'RIVAL'})`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: DRAGON BREEDING, 4-AXIS GENETICS, HATCHERY & CRYPT OSSUARY
         ===================================================================== */}
      {activeTab === 'TAB_BREEDING_GENETICS' && (
        <div className="grid flex-1 grid-cols-12 gap-5 p-5 overflow-y-auto">
          <div className="col-span-8 space-y-4">
            <div className="p-4 vec-panel space-y-4">
              <div className="flex items-center justify-between border-b-2 border-[#e5d5b3] pb-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1e1b2e]">
                    4-Axis Breeding Den &amp; Genetics
                  </h2>
                  <p className="text-xs font-medium text-[#57534e]">
                    Compare Sire and Dam alleles, feed Gem/Ingot catalysts, and splice offspring genetics.
                  </p>
                </div>
                <span className="px-3 py-1 rounded-xl text-xs font-mono font-bold text-[#15803d] bg-[#dcfce7] border-2 border-[#2d1e3e] tabular-nums">
                  Eggs {settlement.hatcheryEggs.length}/{spec.maxEggs}
                </span>
              </div>

              {!spec.allowsBreeding && (
                <div className="p-3 rounded-xl text-xs font-bold text-[#9a3412] bg-[#fef3c7] border-2 border-[#f59e0b]">
                  Castles and Mid-Sea Mini-Lairs have no Breeding Den or Hatchery. Use Tab 1 to 2x Ferry your Sire &amp; Dam to a Natural Mainland Lair or Cardinal Breeding Lair.
                </div>
              )}

              {/* Sire x Predicted Offspring x Dam */}
              <div className="grid grid-cols-3 gap-3">
                {/* Sire */}
                <div className="p-3 vec-subpanel space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="sire-select" className="font-display text-xs font-bold text-[#b45309] uppercase">
                      Sire (Parent A)
                    </label>
                    {sire && (
                      <span className="text-xs font-mono font-bold text-[#57534e] tabular-nums">
                        Lv.{sire.level} · {calculateDragonScale(sire.level)}x
                      </span>
                    )}
                  </div>
                  <select
                    id="sire-select"
                    value={sire?.id ?? ''}
                    onChange={(e) => setSireId(e.target.value)}
                    className="w-full p-1.5 text-xs vec-input"
                  >
                    {settlement.garrisonDragons.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({getElementDisplayName(d.color, d.secondaryColor)}{' '}
                        {BODY_CATALOG[d.body].name})
                      </option>
                    ))}
                  </select>

                  {sire ? (
                    <>
                      <div className="w-full h-28 rounded-xl bg-gradient-to-b from-[#bae6fd] to-[#fef3c7] border-2 border-[#2d1e3e]/40 flex items-center justify-center overflow-hidden">
                        <VectorDragonSvg dragon={sire} width={150} height={110} />
                      </div>
                      <div className="space-y-1 text-xs font-semibold">
                        <div className="flex justify-between">
                          <span className="text-[#57534e]">Fertility:</span>
                          <span
                            className={
                              COLOR_CATALOG[sire.color].isSterile
                                ? 'text-[#be123c] font-bold'
                                : sire.breedingCooldownDays > 0
                                ? 'text-[#b45309]'
                                : 'text-[#15803d] font-bold'
                            }
                          >
                            {COLOR_CATALOG[sire.color].isSterile
                              ? 'Sterile'
                              : sire.breedingCooldownDays > 0
                              ? `Cooldown (${sire.breedingCooldownDays}d)`
                              : 'Ready'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#57534e]">Catalysts:</span>
                          <span className="font-mono text-[#0369a1]">
                            {sire.catalystGemDigested
                              ? GEM_CATALOG[sire.catalystGemDigested].name
                              : 'None'}{' '}
                            · {sire.catalystIngotDigested ? 'Ingot ✓' : 'No Ingot'}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-28 flex items-center justify-center text-xs text-[#64748b]">
                      No Sire Stationed
                    </div>
                  )}
                </div>

                {/* Predicted Offspring */}
                <div className="p-3 rounded-2xl bg-[#fef9c3] border-3 border-[#2d1e3e] space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-xs font-bold text-[#15803d] uppercase">
                        Predicted Offspring
                      </span>
                      <span className="text-xs font-mono font-bold text-[#b45309] tabular-nums">
                        {geneticsReport ? `${geneticsReport.incubationTurns}d Hatch` : ''}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-[#1e1b2e] truncate mt-0.5">
                      {predictedOffspringPreview?.name ?? 'Select Sire & Dam'}
                    </p>
                  </div>

                  {predictedOffspringPreview ? (
                    <div className="w-full h-28 rounded-xl bg-gradient-to-b from-[#dcfce7] to-[#fef3c7] border-2 border-[#2d1e3e]/40 flex items-center justify-center overflow-hidden">
                      <VectorDragonSvg dragon={predictedOffspringPreview} width={145} height={106} />
                    </div>
                  ) : (
                    <div className="h-28 flex items-center justify-center text-xs text-[#64748b]">
                      Awaiting Parent Pair
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {!breedValidation.valid && (
                      <div className="text-xs font-bold text-[#be123c] leading-tight">
                        {breedValidation.reason}
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={!breedValidation.valid}
                      onClick={() => onBreedDragons(sire?.id ?? '', dam?.id ?? '')}
                      className="w-full vec-btn vec-btn-gold py-2 text-xs"
                    >
                      Splice &amp; Lay Egg (30S)
                    </button>
                  </div>
                </div>

                {/* Dam */}
                <div className="p-3 vec-subpanel space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="dam-select" className="font-display text-xs font-bold text-[#0369a1] uppercase">
                      Dam (Parent B)
                    </label>
                    {dam && (
                      <span className="text-xs font-mono font-bold text-[#57534e] tabular-nums">
                        Lv.{dam.level} · {calculateDragonScale(dam.level)}x
                      </span>
                    )}
                  </div>
                  <select
                    id="dam-select"
                    value={dam?.id ?? ''}
                    onChange={(e) => setDamId(e.target.value)}
                    className="w-full p-1.5 text-xs vec-input"
                  >
                    {settlement.garrisonDragons.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({getElementDisplayName(d.color, d.secondaryColor)}{' '}
                        {BODY_CATALOG[d.body].name})
                      </option>
                    ))}
                  </select>

                  {dam ? (
                    <>
                      <div className="w-full h-28 rounded-xl bg-gradient-to-b from-[#bae6fd] to-[#fef3c7] border-2 border-[#2d1e3e]/40 flex items-center justify-center overflow-hidden">
                        <VectorDragonSvg dragon={dam} width={150} height={110} flipX />
                      </div>
                      <div className="space-y-1 text-xs font-semibold">
                        <div className="flex justify-between">
                          <span className="text-[#57534e]">Fertility:</span>
                          <span
                            className={
                              COLOR_CATALOG[dam.color].isSterile
                                ? 'text-[#be123c] font-bold'
                                : dam.breedingCooldownDays > 0
                                ? 'text-[#b45309]'
                                : 'text-[#15803d] font-bold'
                            }
                          >
                            {COLOR_CATALOG[dam.color].isSterile
                              ? 'Sterile'
                              : dam.breedingCooldownDays > 0
                              ? `Cooldown (${dam.breedingCooldownDays}d)`
                              : 'Ready'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#57534e]">Catalysts:</span>
                          <span className="font-mono text-[#0369a1]">
                            {dam.catalystGemDigested
                              ? GEM_CATALOG[dam.catalystGemDigested].name
                              : 'None'}{' '}
                            · {dam.catalystIngotDigested ? 'Ingot ✓' : 'No Ingot'}
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="h-28 flex items-center justify-center text-xs text-[#64748b]">
                      No Dam Stationed
                    </div>
                  )}
                </div>
              </div>

              {/* Pre-Breeding Catalyst Feeder */}
              {sire && dam && (
                <div className="p-3 vec-panel-warm flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-display font-bold text-[#9a3412] uppercase block">
                      Mutation Catalyst Feeder
                    </span>
                    <span className="text-[#57534e] font-medium block mt-0.5">
                      Digesting a Magic Gem biases offspring color by 40%. Both parents digesting Bronze Ingots unlocks Metal Dragon (30–50%).
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Select Catalyst Gem to Feed"
                      value={catalystGemFeed}
                      onChange={(e) => setCatalystGemFeed(e.target.value as GemSlotId)}
                      className="p-1.5 vec-input text-xs"
                    >
                      {Object.values(GEM_CATALOG).map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name} (Stock: {settlement.treasury.gems[g.id]}) →{' '}
                          {COLOR_CATALOG[g.colorLink].name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={settlement.treasury.gems[catalystGemFeed] < 1}
                      onClick={() => onFeedFromStores(sire.id, catalystGemFeed)}
                      className="vec-btn vec-btn-gold px-3 py-1.5 text-xs"
                    >
                      Feed Gem Sire
                    </button>
                    <button
                      type="button"
                      disabled={settlement.treasury.bronzeIngots < 1}
                      onClick={() => onFeedFromStores(sire.id, 'INGOT')}
                      className="vec-btn vec-btn-slate px-3 py-1.5 text-xs"
                    >
                      Ingot Sire ({settlement.treasury.bronzeIngots})
                    </button>
                    <button
                      type="button"
                      disabled={settlement.treasury.bronzeIngots < 1}
                      onClick={() => onFeedFromStores(dam.id, 'INGOT')}
                      className="vec-btn vec-btn-slate px-3 py-1.5 text-xs"
                    >
                      Ingot Dam ({settlement.treasury.bronzeIngots})
                    </button>
                  </div>
                </div>
              )}

              {/* 4-Axis Genetic Locus Matrix */}
              {sire && dam && geneticsReport && (
                <div className="p-3.5 vec-subpanel space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#e5d5b3] pb-2">
                    <h3 className="font-display text-sm font-bold text-[#15803d] uppercase">
                      4-Axis Genetic Locus Matrix
                    </h3>
                    <span className="text-xs font-mono font-bold text-[#57534e] tabular-nums">
                      Dormant: {geneticsReport.mutationCatalysts.dormantAwakenPct}% ·
                      Tiger: {geneticsReport.mutationCatalysts.tigerStripePct}% ·
                      Star Void: {geneticsReport.mutationCatalysts.starVoidPct}% ·
                      Metal: {geneticsReport.mutationCatalysts.metalDragonPct}%
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-3 text-xs">
                    {/* Axis X */}
                    <div className="p-2.5 rounded-xl bg-[#fdf6e3] border-2 border-[#d6c5a3] space-y-1.5">
                      <span className="font-display font-bold text-[#9a3412] uppercase block">
                        Axis X · Body
                      </span>
                      <div className="text-[11px] text-[#57534e]">
                        <div>Sire: <strong className="text-[#1e1b2e]">{BODY_CATALOG[sire.body].name}</strong></div>
                        <div>Dam: <strong className="text-[#1e1b2e]">{BODY_CATALOG[dam.body].name}</strong></div>
                      </div>
                      <div className="pt-1 border-t border-[#e5d5b3] space-y-1">
                        {geneticsReport.bodyOdds.map((o) => (
                          <div key={o.id} className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                            <span className="text-[#1e1b2e] truncate">{o.label}</span>
                            <span className="text-[#15803d] font-bold">{o.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Axis Y */}
                    <div className="p-2.5 rounded-xl bg-[#fdf6e3] border-2 border-[#d6c5a3] space-y-1.5">
                      <span className="font-display font-bold text-[#9a3412] uppercase block">
                        Axis Y · Element
                      </span>
                      <div className="text-[11px] text-[#57534e]">
                        <div>
                          Sire: <strong className="text-[#1e1b2e]">{getElementDisplayName(sire.color, sire.secondaryColor)}</strong>{' '}
                          (Dormant: {COLOR_CATALOG[sire.dormantColor].name})
                        </div>
                        <div>
                          Dam: <strong className="text-[#1e1b2e]">{getElementDisplayName(dam.color, dam.secondaryColor)}</strong>{' '}
                          (Dormant: {COLOR_CATALOG[dam.dormantColor].name})
                        </div>
                        {geneticsReport.dualComboTag && (
                          <div className="text-[#b45309] font-bold mt-0.5">
                            Dual Combo: {geneticsReport.dualComboTag}
                          </div>
                        )}
                      </div>
                      <div className="pt-1 border-t border-[#e5d5b3] space-y-1">
                        {geneticsReport.colorOdds.map((o) => (
                          <div key={o.id} className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                            <span className="text-[#1e1b2e] truncate">{o.label}</span>
                            <span className="text-[#15803d] font-bold">{o.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Axis Z */}
                    <div className="p-2.5 rounded-xl bg-[#fdf6e3] border-2 border-[#d6c5a3] space-y-1.5">
                      <span className="font-display font-bold text-[#9a3412] uppercase block">
                        Axis Z · Head
                      </span>
                      <div className="text-[11px] text-[#57534e]">
                        <div>Sire: <strong className="text-[#1e1b2e]">{HEAD_CATALOG[sire.head].name}</strong> ({HEAD_CATALOG[sire.head].breathShape})</div>
                        <div>Dam: <strong className="text-[#1e1b2e]">{HEAD_CATALOG[dam.head].name}</strong> ({HEAD_CATALOG[dam.head].breathShape})</div>
                      </div>
                      <div className="pt-1 border-t border-[#e5d5b3] space-y-1">
                        {geneticsReport.headOdds.map((o) => (
                          <div key={o.id} className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                            <span className="text-[#1e1b2e]">{o.id} ({HEAD_CATALOG[o.id as DragonEntity['head']].breathShape})</span>
                            <span className="text-[#15803d] font-bold">{o.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Axis W */}
                    <div className="p-2.5 rounded-xl bg-[#fdf6e3] border-2 border-[#d6c5a3] space-y-1.5">
                      <span className="font-display font-bold text-[#9a3412] uppercase block">
                        Axis W · Wings
                      </span>
                      <div className="text-[11px] text-[#57534e]">
                        <div>Sire: <strong className="text-[#1e1b2e]">{PROPULSION_CATALOG[sire.propulsion].name}</strong> (Dormant: {PROPULSION_CATALOG[sire.dormantPropulsion].name})</div>
                        <div>Dam: <strong className="text-[#1e1b2e]">{PROPULSION_CATALOG[dam.propulsion].name}</strong> (Dormant: {PROPULSION_CATALOG[dam.dormantPropulsion].name})</div>
                      </div>
                      <div className="pt-1 border-t border-[#e5d5b3] space-y-1">
                        {geneticsReport.propulsionOdds.map((o) => (
                          <div key={o.id} className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                            <span className="text-[#1e1b2e] truncate">{o.id} ({PROPULSION_CATALOG[o.id as DragonEntity['propulsion']].name})</span>
                            <span className="text-[#15803d] font-bold">{o.pct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right 4 Columns: Hatchery Nests & Crypt Ossuary */}
          <div className="col-span-4 space-y-4">
            <div className="p-4 vec-panel space-y-3">
              <div className="flex items-center justify-between border-b-2 border-[#e5d5b3] pb-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1e1b2e]">
                    Hatchery Nests
                  </h2>
                  <span className="text-xs font-medium text-[#57534e] block">
                    Incubating dragon eggs ready to join your roster.
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-[#b45309] tabular-nums">
                  {settlement.hatcheryEggs.length}/{spec.maxEggs}
                </span>
              </div>

              {settlement.hatcheryEggs.length === 0 ? (
                <div className="p-3 vec-subpanel text-xs font-medium text-[#57534e]">
                  No eggs currently incubating. Splice a fertile Sire &amp; Dam pair to lay an egg.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {settlement.hatcheryEggs.map((egg) => (
                    <div
                      key={egg.id}
                      className="p-3 vec-subpanel flex items-center gap-3"
                    >
                      <div className="w-18 h-16 rounded-xl bg-[#fef3c7] border-2 border-[#2d1e3e] flex items-center justify-center shrink-0">
                        <VectorEggSvg
                          color={egg.offspringTemplate.color}
                          turnsRemaining={egg.turnsRemaining}
                          size={58}
                        />
                      </div>
                      <div className="flex-1 min-w-0 text-xs space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-[#1e1b2e] truncate">
                            {egg.offspringTemplate.name} Egg
                          </span>
                          <span className="px-2 py-0.5 rounded-lg font-mono text-xs font-bold text-[#15803d] bg-[#dcfce7] border border-[#22c55e] tabular-nums">
                            {egg.turnsRemaining}d
                          </span>
                        </div>
                        <span className="text-[#57534e] font-semibold block">
                          Parents: {egg.sireName} × {egg.damName}
                        </span>
                        <span className="text-[11px] font-mono text-[#64748b] block">
                          {egg.offspringTemplate.body} · {egg.offspringTemplate.color} ·{' '}
                          {egg.offspringTemplate.head} · {egg.offspringTemplate.propulsion}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Crypt Ossuary */}
            <div className="p-4 vec-panel space-y-3">
              <div className="border-b-2 border-[#e5d5b3] pb-2">
                <h2 className="font-display text-base font-bold text-[#6d28d9]">
                  Crypt Ossuary
                </h2>
                <span className="text-xs font-mono font-bold text-[#57534e] block tabular-nums">
                  Bulk Bone: {settlement.treasury.bulkDragonBone} · Dark Gems:{' '}
                  {settlement.treasury.gems['GEM-06']}
                </span>
              </div>

              <div className="space-y-2">
                {settlement.cryptRemains.length === 0 ? (
                  <p className="text-xs font-medium text-[#57534e]">
                    No Intact Remains stored. Slay living rival dragons and swallow their bones to reanimate, break down for Bulk Bone, or consecrate/desecrate at Planar POIs.
                  </p>
                ) : (
                  settlement.cryptRemains.map((rem: IntactRemains) => (
                    <div
                      key={rem.id}
                      className="p-2.5 vec-subpanel space-y-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-11 h-11 rounded-xl bg-[#f1f5f9] border-2 border-[#2d1e3e]/40 flex items-center justify-center shrink-0">
                          <VectorResourceSvg
                            item={{
                              id: rem.id,
                              kind: 'INTACT_BONE',
                              remains: rem,
                              name: rem.dragonName,
                              weight: rem.weight,
                            }}
                            size={36}
                          />
                        </div>
                        <div className="min-w-0">
                          <span className="font-bold text-[#1e1b2e] block truncate">
                            {rem.dragonName} (Lv.{rem.level} {BODY_CATALOG[rem.body].name})
                          </span>
                          <span className="text-[11px] font-mono text-[#57534e]">
                            {rem.body} · {rem.head} · {rem.propulsion} · {rem.weight}wt
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            settlement.treasury.gems['GEM-06'] < 1 ||
                            settlement.garrisonDragons.length >= spec.maxDragons
                          }
                          onClick={() => onReanimateIntactRemains(rem.id)}
                          className="vec-btn vec-btn-violet px-3 py-1 text-xs"
                        >
                          Reanimate (1 Gem)
                        </button>
                        <button
                          type="button"
                          onClick={() => onBreakDownIntactRemains(rem.id)}
                          className="vec-btn vec-btn-slate px-3 py-1 text-xs"
                        >
                          +{rem.level * 2} Bone
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="pt-2 border-t-2 border-[#e5d5b3] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>Scratch Lv:</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={scratchLevel}
                    onChange={(e) =>
                      setScratchLevel(Math.max(1, Math.min(10, Number(e.target.value))))
                    }
                    className="w-14 p-1 vec-input text-center font-mono"
                  />
                </div>
                <button
                  type="button"
                  disabled={
                    settlement.treasury.bulkDragonBone < scratchLevel * 4 ||
                    settlement.treasury.gems['GEM-06'] < 1 ||
                    settlement.garrisonDragons.length >= spec.maxDragons
                  }
                  onClick={() => onAssembleScratchSkeleton(scratchLevel)}
                  className="vec-btn vec-btn-violet px-3 py-1.5 text-xs"
                >
                  Assemble ({scratchLevel * 4}B + 1G)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: ROYAL COURT, HOSTAGES, WEAPON & RELIC FORGE, HOARD VAULT
         ===================================================================== */}
      {activeTab === 'TAB_DYNASTY_FORGE_INVENTORY' && (
        <div className="grid flex-1 grid-cols-12 gap-5 p-5 overflow-y-auto">
          {/* Column 1: Royal Court & Hostage Dungeon */}
          <div className="col-span-4 space-y-4">
            <div className="p-4 vec-panel space-y-3">
              <div className="border-b-2 border-[#e5d5b3] pb-2">
                <h2 className="font-display text-base font-bold text-[#1e1b2e]">
                  Royal Court &amp; Bonding
                </h2>
                <span className="text-xs font-semibold text-[#57534e] block tabular-nums">
                  Court {settlement.royalCourt.length}/{spec.maxRoyals} · 1:1 Dragon-Bonding
                </span>
              </div>

              {/* Sovereign Dragon Knight Card */}
              <div className="p-3 vec-panel-warm flex items-center gap-3">
                <VectorRoyalPortraitSvg
                  royal={{
                    gender: 'M',
                    rank: 'BIO-04',
                    originFactionId: 'PLAYER',
                    currentFactionId: 'PLAYER',
                    isHostage: false,
                  }}
                  size={58}
                  className="shrink-0"
                />
                <div className="min-w-0 flex-1 text-xs space-y-0.5">
                  <span className="font-display text-[11px] font-bold text-[#9a3412] uppercase block">
                    Sovereign Dragon Knight
                  </span>
                  <span className="font-display text-sm font-bold text-[#1e1b2e] block truncate">
                    {playerFaction.knight.name}
                  </span>
                  <span className="text-[11px] font-semibold text-[#57534e] block">
                    Right: {MATERIAL_CATALOG[playerFaction.knight.loadout.weaponMaterial].name}{' '}
                    {WEAPON_CATALOG[playerFaction.knight.loadout.weapon].name} · Left:{' '}
                    {playerFaction.knight.loadout.leftHandElement}{' '}
                    {LEFT_HAND_CATALOG[playerFaction.knight.loadout.leftHandForm].name}
                  </span>
                  <span className="text-[11px] font-semibold text-[#57534e] block">
                    Armour: {MATERIAL_CATALOG[playerFaction.knight.loadout.armourMaterial].name}{' '}
                    {ARMOUR_CATALOG[playerFaction.knight.loadout.armour].name} ·{' '}
                    {HELMET_CATALOG[playerFaction.knight.loadout.helmet].name}
                  </span>
                </div>
              </div>

              {/* Royal Court Members */}
              <div className="space-y-2">
                {settlement.royalCourt.map((royal: RoyalPerson) => {
                  const bondedMount = settlement.garrisonDragons.find(
                    (d) => d.id === royal.bondedDragonId
                  );
                  return (
                    <div
                      key={royal.id}
                      className="p-2.5 vec-subpanel flex items-center gap-3 text-xs"
                    >
                      <VectorRoyalPortraitSvg royal={royal} size={50} className="shrink-0" />
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-[#1e1b2e] truncate">
                            {royal.name}
                          </span>
                          <span className="text-[11px] font-mono font-bold text-[#b45309]">
                            {royal.rank === 'BIO-04'
                              ? 'King/Queen'
                              : royal.rank === 'BIO-03'
                              ? 'Prince/Princess'
                              : `Child (${royal.maturationDaysRemaining}d)`}
                          </span>
                        </div>
                        <div className="text-[11px] font-bold text-[#0369a1]">
                          {bondedMount
                            ? `Bonded Mount: ${bondedMount.name} (Lv.${bondedMount.level})`
                            : 'Unbonded — Eligible for Arcane Gem Bonding'}
                        </div>
                        <div className="text-[11px] text-[#57534e]">
                          Gear: {MATERIAL_CATALOG[royal.loadout.weaponMaterial].name}{' '}
                          {WEAPON_CATALOG[royal.loadout.weapon].name} &amp;{' '}
                          {royal.loadout.leftHandElement}{' '}
                          {LEFT_HAND_CATALOG[royal.loadout.leftHandForm].name}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 1:1 Bonding Ritual */}
              <div className="pt-2 border-t-2 border-[#e5d5b3] space-y-2">
                <div className="text-xs font-bold text-[#1e1b2e]">
                  Dragon-Bonding Ritual (1 Arcane Gem — Stock:{' '}
                  {settlement.treasury.gems['GEM-07']})
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Select Royal to Bond"
                    value={bondRoyalId}
                    onChange={(e) => setBondRoyalId(e.target.value)}
                    className="p-1.5 text-xs vec-input"
                  >
                    {settlement.royalCourt
                      .filter((r) => r.rank !== 'BIO-02' && !r.bondedDragonId)
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                  <select
                    aria-label="Select Dragon to Bond"
                    value={bondDragonId}
                    onChange={(e) => setBondDragonId(e.target.value)}
                    className="p-1.5 text-xs vec-input"
                  >
                    {settlement.garrisonDragons
                      .filter((d) => !d.bondedRoyalId)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={
                    !bondRoyalId ||
                    !bondDragonId ||
                    settlement.treasury.gems['GEM-07'] < 1
                  }
                  onClick={() => onBondRoyalToDragon(bondRoyalId, bondDragonId, 'GEM-07')}
                  className="w-full vec-btn vec-btn-sky py-2 text-xs"
                >
                  Bond Royal &amp; Mount (1 Gem)
                </button>
              </div>
            </div>

            {/* Hostage Dungeon */}
            <div className="p-4 vec-panel border-[#be123c] space-y-3">
              <div className="flex items-center justify-between border-b-2 border-[#fecdd3] pb-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#be123c]">
                    Hostage Dungeon
                  </h2>
                  <span className="text-xs font-medium text-[#57534e] block">
                    Feed to Dragons for massive XP, Strip Regalia, Ransom, or Force-Wed.
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-[#be123c] tabular-nums">
                  {settlement.hostages.length}/{spec.maxHostages}
                </span>
              </div>

              {settlement.hostages.length === 0 ? (
                <div className="p-3 vec-subpanel text-xs font-medium text-[#57534e]">
                  No captive Royals in Dungeon. Capture Castle Royal defenders in sorties and Regurgitate them into your Lair to feed to Dragons (+450–650 XP), ransom, strip regalia, or force-wed.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {settlement.garrisonDragons.length > 0 && (
                    <div className="flex items-center gap-2 p-2 vec-panel-warm text-xs">
                      <span className="font-display font-bold text-[#9a3412] whitespace-nowrap">
                        Feed To:
                      </span>
                      <select
                        aria-label="Select Dragon to Feed Captive Royal"
                        value={resolvedHostageFeedDragonId}
                        onChange={(e) => setHostageFeedDragonId(e.target.value)}
                        className="flex-1 p-1 vec-input text-xs"
                      >
                        {settlement.garrisonDragons.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} (Lv {d.level} · {d.hp}/{d.maxHp} HP)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {settlement.hostages.map((hostage) => {
                    const feastXp = calculateRoyalFeastXp(hostage);
                    return (
                      <div
                        key={hostage.id}
                        className="p-2.5 vec-subpanel border-[#fda4af] space-y-2 text-xs"
                      >
                        <div className="flex items-center gap-3">
                          <VectorRoyalPortraitSvg royal={{ ...hostage, isHostage: true }} size={50} className="shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="font-display font-bold text-[#1e1b2e] truncate">
                                {hostage.name}
                              </span>
                              <span className="text-[#b45309] font-mono text-[11px] font-bold">
                                {hostage.hasTiara ? 'Wearing Tiara' : 'Stripped'}
                              </span>
                            </div>
                            <span className="text-[11px] font-semibold text-[#57534e] block">
                              Origin:{' '}
                              {FACTION_TEMPLATES[hostage.originFactionId]?.name ??
                                hostage.originFactionId}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {resolvedHostageFeedDragonId && (
                            <button
                              type="button"
                              onClick={() =>
                                onFeedHostageToDragon(hostage.id, resolvedHostageFeedDragonId)
                              }
                              className="vec-btn vec-btn-crimson px-2.5 py-1 text-xs"
                            >
                              Feed Dragon (+{feastXp} XP)
                            </button>
                          )}
                          {hostage.hasTiara && (
                            <button
                              type="button"
                              onClick={() => onStripHostageRegalia(hostage.id)}
                              className="vec-btn vec-btn-gold px-2.5 py-1 text-xs"
                            >
                              Strip (+5G)
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRansomHostage(hostage.id)}
                            className="vec-btn vec-btn-emerald px-2.5 py-1 text-xs"
                          >
                            Ransom (+120S)
                          </button>
                          {settlement.royalCourt.length > 0 && (
                            <button
                              type="button"
                              disabled={settlement.treasury.silverCoins < 50}
                              onClick={() =>
                                onWedRoyals(settlement.royalCourt[0].id, hostage.id, true)
                              }
                              className="vec-btn vec-btn-sky px-2.5 py-1 text-xs"
                            >
                              Force-Wed (50S)
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Column 2: Right-Hand Weapon & Armour Forge + Left-Hand Relic Forge */}
          <div className="col-span-4 space-y-4">
            <div className="p-3 vec-panel flex items-center justify-between gap-3 text-xs">
              <span className="font-display font-bold text-[#9a3412] uppercase whitespace-nowrap">
                Recipient:
              </span>
              <select
                aria-label="Select Armory Recipient"
                value={forgeRecipientId}
                onChange={(e) => setForgeRecipientId(e.target.value)}
                className="flex-1 p-1.5 vec-input text-xs"
              >
                <option value="KNIGHT">
                  {playerFaction.knight.name} (Dragon Knight Leader)
                </option>
                {settlement.royalCourt
                  .filter((r) => r.rank !== 'BIO-02')
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (Dynasty Rider)
                    </option>
                  ))}
              </select>
            </div>

            {/* Right-Hand Weapon & Armour Forge */}
            <div className="p-4 vec-panel space-y-3">
              <div className="flex items-center justify-between gap-3 border-b-2 border-[#e5d5b3] pb-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1e1b2e]">
                    Weapon &amp; Armour Forge
                  </h2>
                  <span className="text-xs font-semibold text-[#57534e] block">
                    {WEAPON_CATALOG[forgeRightWeapon].name} · {MATERIAL_CATALOG[forgeRightMaterial].name}
                  </span>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-[#fef3c7] border-2 border-[#2d1e3e] flex items-center justify-center shrink-0">
                  <VectorWeaponSvg weapon={forgeRightWeapon} material={forgeRightMaterial} size={52} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="forge-rh-weapon">
                    Right-Hand Weapon
                  </label>
                  <select
                    id="forge-rh-weapon"
                    value={forgeRightWeapon}
                    onChange={(e) => setForgeRightWeapon(e.target.value as WeaponSlotId)}
                    className="w-full p-1.5 vec-input"
                  >
                    {Object.values(WEAPON_CATALOG).map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} (Dmg {w.baseDamage} · Reach +{w.reachBonus})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="forge-rh-mat">
                    Metallurgy / Bone Tier
                  </label>
                  <select
                    id="forge-rh-mat"
                    value={forgeRightMaterial}
                    onChange={(e) => setForgeRightMaterial(e.target.value as MaterialSlotId)}
                    className="w-full p-1.5 vec-input"
                  >
                    {Object.values(MATERIAL_CATALOG).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.powerMultiplier}x Power · {m.weightMultiplier}x Wt)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="forge-armour">
                    Rider Armour
                  </label>
                  <select
                    id="forge-armour"
                    value={forgeArmour}
                    onChange={(e) => setForgeArmour(e.target.value as ArmourSlotId)}
                    className="w-full p-1.5 vec-input"
                  >
                    {Object.values(ARMOUR_CATALOG).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} (+{a.poiseBonus} Poise · {a.baseWeight}wt)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="forge-helmet">
                    Helmet / Regalia
                  </label>
                  <select
                    id="forge-helmet"
                    value={forgeHelmet}
                    onChange={(e) => setForgeHelmet(e.target.value as HelmetSlotId)}
                    className="w-full p-1.5 vec-input"
                  >
                    {Object.values(HELMET_CATALOG)
                      .filter((h) => !h.isCrown)
                      .map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} (+{h.poiseBonus} Poise)
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="p-2.5 vec-subpanel text-xs text-[#475569] flex items-center justify-between">
                <span>{WEAPON_CATALOG[forgeRightWeapon].description}</span>
                <span className="font-mono font-bold text-[#b45309] shrink-0 ml-2 tabular-nums">
                  Stock: {getMaterialStock(forgeRightMaterial).count}{' '}
                  {getMaterialStock(forgeRightMaterial).label}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onForgeRightHandWeapon(
                    forgeRightWeapon,
                    forgeRightMaterial,
                    forgeArmour,
                    forgeHelmet,
                    forgeRecipientId
                  )
                }
                className="w-full vec-btn vec-btn-gold py-2 text-xs"
              >
                Forge &amp; Equip Right-Hand Gear
              </button>
            </div>

            {/* Left-Hand Elemental Relic Forge */}
            <div className="p-4 vec-panel space-y-3">
              <div className="flex items-center justify-between gap-3 border-b-2 border-[#e5d5b3] pb-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#0369a1]">
                    Left-Hand Relic Forge
                  </h2>
                  <span className="text-xs font-semibold text-[#57534e] block">
                    {forgeLeftElement} {LEFT_HAND_CATALOG[forgeLeftForm].name}
                  </span>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-[#e0f2fe] border-2 border-[#2d1e3e] flex items-center justify-center shrink-0">
                  <VectorRelicSvg form={forgeLeftForm} element={forgeLeftElement} size={52} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="forge-lh-form">
                    Relic Form
                  </label>
                  <select
                    id="forge-lh-form"
                    aria-label="Relic Form"
                    value={forgeLeftForm}
                    onChange={(e) => setForgeLeftForm(e.target.value as LeftHandFormId)}
                    className="w-full p-1.5 vec-input"
                  >
                    {Object.values(LEFT_HAND_CATALOG).map((lh) => (
                      <option key={lh.id} value={lh.id}>
                        {lh.name} ({lh.focusCost} FO)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="forge-lh-elem">
                    Gem Element
                  </label>
                  <select
                    id="forge-lh-elem"
                    aria-label="Gem Element"
                    value={forgeLeftElement}
                    onChange={(e) => setForgeLeftElement(e.target.value as GemElement)}
                    className="w-full p-1.5 vec-input"
                  >
                    {Object.values(GEM_CATALOG).map((g) => (
                      <option key={g.id} value={g.element}>
                        {formatGemElementLabel(g.element)} ({settlement.treasury.gems[g.id]})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="forge-lh-mat">
                    Frame Tier
                  </label>
                  <select
                    id="forge-lh-mat"
                    aria-label="Frame Material"
                    value={forgeLeftMaterial}
                    onChange={(e) => setForgeLeftMaterial(e.target.value as MaterialSlotId)}
                    className="w-full p-1.5 vec-input"
                  >
                    {Object.values(MATERIAL_CATALOG).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.weightMultiplier}x wt)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-2.5 vec-subpanel text-xs text-[#475569]">
                Requires 1 {formatGemElementLabel(forgeLeftElement)} Gem + {MATERIAL_CATALOG[forgeLeftMaterial].name}{' '}
                Frame + 1{' '}
                <strong>
                  {INGREDIENT_CATALOG[LEFT_HAND_CATALOG[forgeLeftForm].secondaryIng].name}
                </strong>{' '}
                (Stock:{' '}
                {
                  settlement.treasury.ingredients[
                    LEFT_HAND_CATALOG[forgeLeftForm].secondaryIng
                  ]
                }
                )
              </div>

              <button
                type="button"
                onClick={() =>
                  onForgeLeftHandRelic(
                    forgeLeftForm,
                    forgeLeftElement,
                    forgeLeftMaterial,
                    forgeRecipientId
                  )
                }
                className="w-full vec-btn vec-btn-sky py-2 text-xs"
              >
                Forge &amp; Equip Left-Hand Relic
              </button>
            </div>
          </div>

          {/* Column 3: Lair Treasury Inventory */}
          <div className="col-span-4 space-y-4">
            <div className="p-4 vec-panel space-y-3">
              <div className="border-b-2 border-[#e5d5b3] pb-2">
                <h2 className="font-display text-base font-bold text-[#1e1b2e]">
                  Treasury &amp; Hoard Vault
                </h2>
                <p className="text-xs font-medium text-[#57534e]">
                  Metals, Elemental Gems, Pastured Sheep, Bulk Bone &amp; Sovereign Crowns.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    label: 'Bronze / Silver / Gold Coins',
                    val: `${settlement.treasury.bronzeCoins}B / ${settlement.treasury.silverCoins}S / ${settlement.treasury.goldCoins}G`,
                    item: {
                      id: 'inv-coins',
                      kind: 'METAL' as const,
                      metalId: 'MET-03' as const,
                      name: 'Treasury Coins',
                      weight: 1,
                      quantity: 1,
                    },
                  },
                  {
                    label: 'Bronze / Silver / Gold Ingots',
                    val: `${settlement.treasury.bronzeIngots}B / ${settlement.treasury.silverIngots}S / ${settlement.treasury.goldIngots}G`,
                    item: {
                      id: 'inv-ingots',
                      kind: 'METAL' as const,
                      metalId: 'MET-05' as const,
                      name: 'Forge Ingots',
                      weight: 4,
                      quantity: 1,
                    },
                  },
                  {
                    label: 'Pastured Live Wool Sheep',
                    val: `${settlement.sheepCount} / ${spec.maxSheep} Pens`,
                    item: {
                      id: 'inv-sheep',
                      kind: 'SHEEP' as const,
                      name: 'Live Sheep',
                      weight: 3 as const,
                    },
                  },
                  {
                    label: 'Ossuary Bulk Dragon Bone',
                    val: `${settlement.treasury.bulkDragonBone} Units`,
                    item: {
                      id: 'inv-bone',
                      kind: 'BULK_BONE' as const,
                      name: 'Bulk Bone',
                      weight: 2 as const,
                      quantity: 1,
                    },
                  },
                ].map((entry) => (
                  <div
                    key={entry.label}
                    className="p-2 vec-subpanel flex items-center gap-2.5 text-xs"
                  >
                    <VectorResourceSvg item={entry.item} size={36} className="shrink-0" />
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-[#57534e] block truncate">
                        {entry.label}
                      </span>
                      <strong className="text-xs font-mono font-bold text-[#9a3412] block tabular-nums">
                        {entry.val}
                      </strong>
                    </div>
                  </div>
                ))}
              </div>

              {/* 8 Elemental Magic Gems */}
              <div className="space-y-1.5">
                <span className="font-display text-xs font-bold text-[#9a3412] uppercase block">
                  8 Elemental Magic Gems
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {Object.values(GEM_CATALOG).map((gem) => {
                    const count = settlement.treasury.gems[gem.id];
                    return (
                      <div
                        key={gem.id}
                        className="p-1.5 vec-subpanel text-center flex flex-col items-center space-y-0.5"
                      >
                        <VectorResourceSvg
                          item={{
                            id: `inv-${gem.id}`,
                            kind: 'GEM',
                            gemId: gem.id,
                            name: gem.name,
                            weight: 2,
                          }}
                          size={34}
                        />
                        <span className="text-[10px] font-bold text-[#1e1b2e] block truncate w-full">
                          {formatGemElementLabel(gem.element)}
                        </span>
                        <span className="text-xs font-mono font-bold text-[#b45309] tabular-nums">
                          ×{count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Secondary Ingredients & Crown Vault */}
              <div className="space-y-1.5 pt-2 border-t-2 border-[#e5d5b3]">
                <span className="font-display text-xs font-bold text-[#9a3412] uppercase block">
                  Ingredients &amp; Crown Vault
                </span>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {(Object.keys(INGREDIENT_CATALOG) as IngredientSlotId[]).map((ingId) => {
                    const ing = INGREDIENT_CATALOG[ingId];
                    return (
                      <div
                        key={ingId}
                        className="p-2 vec-subpanel flex items-center justify-between"
                      >
                        <span className="font-semibold text-[#1e1b2e]">{ing.name}</span>
                        <strong className="font-mono font-bold text-[#15803d] tabular-nums">
                          ×{settlement.treasury.ingredients[ingId]}
                        </strong>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1.5 pt-1">
                  {crowns
                    .filter(
                      (c) =>
                        (c.location.type === 'WORN' || c.location.type === 'VAULT') &&
                        c.location.factionId === 'PLAYER'
                    )
                    .map((crown) => (
                      <div
                        key={crown.id}
                        className="p-2 vec-panel-warm flex items-center gap-2.5 text-xs"
                      >
                        <VectorResourceSvg
                          item={{
                            id: crown.id,
                            kind: 'CROWN',
                            crownId: crown.id,
                            name: crown.name,
                            weight: 1,
                          }}
                          size={38}
                          className="shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="font-display font-bold text-[#9a3412] block truncate">
                            {crown.name}
                          </span>
                          <span className="text-[11px] font-mono text-[#57534e] block">
                            Status: {crown.location.type} · Linked: {crown.linkedCastleId}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
