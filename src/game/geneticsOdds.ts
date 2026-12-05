import {
  BODY_CATALOG,
  COLOR_CATALOG,
  GEM_CATALOG,
  getDualComboTag,
  getElementDisplayName,
} from './catalogs';
import { ColorSlotId, DragonEntity } from './types';

export interface GeneticTraitProbability {
  id: string;
  label: string;
  pct: number;
  note?: string;
}

export interface BreedingGeneticsReport {
  bodyOdds: GeneticTraitProbability[];
  colorOdds: GeneticTraitProbability[];
  headOdds: GeneticTraitProbability[];
  propulsionOdds: GeneticTraitProbability[];
  dualComboTag: string | null;
  mutationCatalysts: {
    metalDragonPct: number;
    starVoidPct: number;
    tigerStripePct: number;
    gemCatalystColor: ColorSlotId | null;
    gemCatalystPct: number;
    dormantAwakenPct: number;
  };
  incubationTurns: number;
}

/**
 * Computes deterministic inheritance & catalyst mutation probabilities for a Sire x Dam pair.
 */
export function computeBreedingGeneticsOdds(
  sire: DragonEntity,
  dam: DragonEntity,
  archetypeId: string,
  cardinalRealm: string,
  incubationBonus: number
): BreedingGeneticsReport {
  const isNobleLair = archetypeId === 'LAIR-06';

  const realmBodyMap: Record<string, string> = {
    East: 'X-N01',
    South: 'X-N02',
    West: 'X-N03',
    North: 'X-N04',
  };
  const favoredBody = isNobleLair ? realmBodyMap[cardinalRealm] : undefined;
  const bodyMap = new Map<string, { pct: number; note?: string }>();
  const addPct = (
    map: Map<string, { pct: number; note?: string }>,
    key: string,
    delta: number,
    note?: string
  ) => {
    const prev = map.get(key) ?? { pct: 0 };
    map.set(key, { pct: prev.pct + delta, note: note ?? prev.note });
  };

  if (favoredBody && (sire.body === favoredBody || dam.body === favoredBody)) {
    addPct(bodyMap, favoredBody, 70, 'Noble Lair Realm Resonance');
    addPct(bodyMap, sire.body, 15);
    addPct(bodyMap, dam.body, 15);
  } else {
    addPct(bodyMap, sire.body, 50, 'Sire Chassis');
    addPct(bodyMap, dam.body, 50, 'Dam Chassis');
  }

  const bodyOdds: GeneticTraitProbability[] = Array.from(bodyMap.entries()).map(([id, v]) => ({
    id,
    label: `${id} (${BODY_CATALOG[id as keyof typeof BODY_CATALOG]?.name ?? id})`,
    pct: Math.round(v.pct),
    note: v.note,
  }));

  const sireTier = COLOR_CATALOG[sire.color].tier;
  const damTier = COLOR_CATALOG[dam.color].tier;
  const bothIngots = sire.catalystIngotDigested && dam.catalystIngotDigested;
  const metalDragonPct = bothIngots ? (archetypeId === 'LAIR-02' ? 50 : 30) : 0;
  const starVoidPct =
    sireTier === 'Rare' &&
    damTier === 'Rare' &&
    sire.color !== dam.color &&
    (archetypeId === 'LAIR-01' || isNobleLair)
      ? 25
      : 0;
  const tigerStripePct =
    sire.color !== dam.color
      ? (cardinalRealm === 'West' && isNobleLair) ||
        sire.color === 'Y-M04' ||
        dam.color === 'Y-M04'
        ? 30
        : 15
      : 0;

  const dualCombo = getDualComboTag(sire.color, dam.color);
  const dualComboTag = dualCombo
    ? `${dualCombo.comboName} (${dualCombo.chemistrySummary})`
    : null;
  const catalystGem = sire.catalystGemDigested || dam.catalystGemDigested;
  const gemCatalystColor = catalystGem ? GEM_CATALOG[catalystGem].colorLink : null;
  const remainAfterSpecial = Math.max(0, 100 - metalDragonPct - starVoidPct - tigerStripePct);
  const gemCatalystPct = gemCatalystColor ? Math.round(remainAfterSpecial * 0.4) : 0;
  const mendelianPool = Math.max(0, remainAfterSpecial - gemCatalystPct);

  const colorMap = new Map<string, { pct: number; note?: string }>();
  if (metalDragonPct > 0) addPct(colorMap, 'Y-M03', metalDragonPct, 'Dual Ingot Catalyst');
  if (starVoidPct > 0) addPct(colorMap, 'Y-M02', starVoidPct, 'Rare x Rare Cosmic Mutation');
  if (tigerStripePct > 0) {
    addPct(
      colorMap,
      'Y-M04',
      tigerStripePct,
      dualCombo ? `Dual-Element (${dualCombo.comboName})` : 'Dual-Element Tiger Hybrid'
    );
  }
  if (gemCatalystColor && gemCatalystPct > 0) {
    addPct(colorMap, gemCatalystColor, gemCatalystPct, 'Digested Gem Catalyst');
  }
  addPct(colorMap, sire.color, mendelianPool * 0.45, 'Sire Active');
  addPct(colorMap, dam.color, mendelianPool * 0.45, 'Dam Active');
  addPct(colorMap, sire.dormantColor, mendelianPool * 0.05, 'Sire Dormant');
  addPct(colorMap, dam.dormantColor, mendelianPool * 0.05, 'Dam Dormant');

  const colorOdds: GeneticTraitProbability[] = Array.from(colorMap.entries())
    .map(([id, v]) => ({
      id,
      label:
        id === 'Y-M04'
          ? `${id} (${getElementDisplayName(
              'Y-M04',
              sire.color !== dam.color ? dam.color : sire.secondaryColor
            )})`
          : `${id} (${COLOR_CATALOG[id as ColorSlotId]?.name ?? id})`,
      pct: Math.max(1, Math.round(v.pct)),
      note: v.note,
    }))
    .sort((a, b) => b.pct - a.pct);

  const headMap = new Map<string, { pct: number; note?: string }>();
  addPct(headMap, sire.head, 50, 'Sire Head');
  addPct(headMap, dam.head, 50, 'Dam Head');
  const headOdds: GeneticTraitProbability[] = Array.from(headMap.entries()).map(([id, v]) => ({
    id,
    label: id,
    pct: Math.round(v.pct),
    note: v.note,
  }));

  const dormantAwakenPct = isNobleLair ? 50 : 35;
  const propMap = new Map<string, { pct: number; note?: string }>();
  addPct(propMap, sire.propulsion, 42, 'Sire Active');
  addPct(propMap, dam.propulsion, 42, 'Dam Active');
  addPct(propMap, sire.dormantPropulsion, 8, 'Sire Dormant');
  addPct(propMap, dam.dormantPropulsion, 8, 'Dam Dormant');

  const propulsionOdds: GeneticTraitProbability[] = Array.from(propMap.entries()).map(
    ([id, v]) => ({
      id,
      label: id,
      pct: Math.round(v.pct),
      note: v.note,
    })
  );

  return {
    bodyOdds,
    colorOdds,
    headOdds,
    propulsionOdds,
    dualComboTag,
    mutationCatalysts: {
      metalDragonPct,
      starVoidPct,
      tigerStripePct,
      gemCatalystColor,
      gemCatalystPct,
      dormantAwakenPct,
    },
    incubationTurns: Math.max(1, 4 - incubationBonus),
  };
}
