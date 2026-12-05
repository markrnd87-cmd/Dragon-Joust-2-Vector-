/**
 * Dragon Joust 2 : Vector — Automated SVG Sprite Catalog Exporter
 * Renders every React SVG sprite component in src/game/vectorArt/VectorSprites.tsx
 * directly to standalone .svg files in docs/sprites/ for the GitHub README.
 *
 * Run via: npx tsx src/game/vectorArt/exportVectorSprites.tsx
 */

import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BODY_CATALOG,
  COLOR_CATALOG,
  ENVIRONMENT_CATALOG,
  GEM_CATALOG,
  HEAD_CATALOG,
  INGREDIENT_CATALOG,
  LAIR_ARCHETYPE_CATALOG,
  LEFT_HAND_CATALOG,
  MATERIAL_CATALOG,
  METAL_CATALOG,
  MONSTER_CATALOG,
  PROPULSION_CATALOG,
  WEAPON_CATALOG,
} from '../catalogs';
import {
  BodySlotId,
  ColorSlotId,
  EggRarityTier,
  EnvironmentId,
  GemSlotId,
  HeadSlotId,
  IngredientSlotId,
  LairArchetypeId,
  LeftHandFormId,
  MaterialSlotId,
  MetalResourceId,
  MonsterTypeId,
  PoiArchetypeId,
  PropulsionSlotId,
  RiderLoadout,
  WeaponSlotId,
} from '../types';
import {
  VectorBiomeThumbSvg,
  VectorDragonSvg,
  VectorEggSvg,
  VectorMonsterSvg,
  VectorPoiSvg,
  VectorRelicSvg,
  VectorResourceSvg,
  VectorRoyalPortraitSvg,
  VectorSettlementSvg,
  VectorWeaponSvg,
} from './VectorSprites';

const OUT_DIR = path.resolve(process.cwd(), 'docs/sprites');

function writeSvgFile(filename: string, element: React.ReactElement) {
  let markup = renderToStaticMarkup(element);
  if (!markup.includes('xmlns=')) {
    markup = markup.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  }
  const fullPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(fullPath, `${markup}\n`, 'utf8');
}

function makeLoadout(overrides: Partial<RiderLoadout> = {}): RiderLoadout {
  return {
    helmet: 'H-01',
    helmetMaterial: 'MAT-02',
    equippedCrownId: null,
    armour: 'A-01',
    armourMaterial: 'MAT-02',
    weapon: 'WP-01',
    weaponMaterial: 'MAT-02',
    leftHandForm: 'LH-01',
    leftHandElement: 'Fire',
    leftHandMaterial: 'MAT-02',
    ...overrides,
  };
}

export function exportAllVectorCatalogSvgs(): number {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Remove old legacy .png files from docs/sprites/ so the folder is 100% pure .svg
  for (const existing of fs.readdirSync(OUT_DIR)) {
    if (existing.endsWith('.png') || existing.endsWith('.svg')) {
      fs.unlinkSync(path.join(OUT_DIR, existing));
    }
  }

  let count = 0;
  const save = (name: string, el: React.ReactElement) => {
    writeSvgFile(name, el);
    count++;
  };

  // 1. Axis X — All 8 Dragon Bodies (4 Common Winged + 4 Wingless Noble Serpentine)
  for (const bodyId of Object.keys(BODY_CATALOG) as BodySlotId[]) {
    const isNoble = BODY_CATALOG[bodyId].isNoble;
    save(
      `body-${bodyId}.svg`,
      <VectorDragonSvg
        dragon={{
          body: bodyId,
          color: isNoble ? 'Y-R01' : 'Y-C01',
          head: 'Z-01',
          propulsion: isNoble ? 'W-A01' : 'W-W01',
          level: 4,
        }}
        size={96}
        animated={false}
      />
    );
  }

  // 2. Axis Y — All 14 Dragon Element / Material / Planar Lineages
  for (const colorId of Object.keys(COLOR_CATALOG) as ColorSlotId[]) {
    save(
      `color-${colorId}.svg`,
      <VectorDragonSvg
        dragon={{
          body: 'X-C02',
          color: colorId,
          secondaryColor: colorId === 'Y-M04' ? 'Y-C03' : undefined,
          head: 'Z-01',
          propulsion:
            colorId === 'Y-P01'
              ? 'W-P01'
              : colorId === 'Y-P02'
              ? 'W-P02'
              : 'W-W01',
          level: 5,
        }}
        size={96}
        animated={false}
      />
    );
  }

  // 3. Axis Z — All 4 Dragon Head & Breath Geometries
  for (const headId of Object.keys(HEAD_CATALOG) as HeadSlotId[]) {
    save(
      `head-${headId}.svg`,
      <VectorDragonSvg
        dragon={{
          body: 'X-C02',
          color: 'Y-C01',
          head: headId,
          propulsion: 'W-W01',
          level: 5,
        }}
        size={96}
        animated={false}
      />
    );
  }

  // 4. Axis W — All 10 Propulsion Wing & Noble Aura Types
  for (const propId of Object.keys(PROPULSION_CATALOG) as PropulsionSlotId[]) {
    const mode = PROPULSION_CATALOG[propId].mode;
    save(
      `propulsion-${propId}.svg`,
      <VectorDragonSvg
        dragon={{
          body: mode === 'Loop' ? 'X-N01' : 'X-C02',
          color:
            propId === 'W-P01'
              ? 'Y-P01'
              : propId === 'W-P02'
              ? 'Y-P02'
              : 'Y-C02',
          head: 'Z-02',
          propulsion: propId,
          level: 5,
        }}
        size={96}
        animated={false}
      />
    );
  }

  // 5. Rider Right-Hand Weapons (WP-01..WP-04) & Standalone Weapon Icons
  for (const wpId of Object.keys(WEAPON_CATALOG) as WeaponSlotId[]) {
    save(
      `weapon-${wpId}.svg`,
      <VectorWeaponSvg weapon={wpId} material="MAT-03" size={64} />
    );
    save(
      `rider-weapon-${wpId}.svg`,
      <VectorDragonSvg
        dragon={{
          body: 'X-C02',
          color: 'Y-C01',
          head: 'Z-01',
          propulsion: 'W-W01',
          level: 5,
        }}
        loadout={makeLoadout({ weapon: wpId, weaponMaterial: 'MAT-03' })}
        size={96}
        animated={false}
      />
    );
  }

  // 6. Rider Left-Hand Elemental Relics (LH-01..LH-04)
  const relicElements: Record<LeftHandFormId, 'Fire' | 'Arcane' | 'Holy' | 'Lightning'> = {
    'LH-01': 'Fire',
    'LH-02': 'Arcane',
    'LH-03': 'Holy',
    'LH-04': 'Lightning',
  };
  for (const lhId of Object.keys(LEFT_HAND_CATALOG) as LeftHandFormId[]) {
    save(
      `relic-${lhId}.svg`,
      <VectorRelicSvg form={lhId} element={relicElements[lhId]} size={64} />
    );
  }

  // 7. Rider Metallurgy Tiers (MAT-01..MAT-04) Mounted on Dragon
  for (const matId of Object.keys(MATERIAL_CATALOG) as MaterialSlotId[]) {
    save(
      `rider-material-${matId}.svg`,
      <VectorDragonSvg
        dragon={{
          body: 'X-C02',
          color: 'Y-C02',
          head: 'Z-01',
          propulsion: 'W-W01',
          level: 5,
        }}
        loadout={makeLoadout({
          helmet: matId === 'MAT-03' ? 'H-REG-02' : 'H-01',
          helmetMaterial: matId,
          armourMaterial: matId,
          weaponMaterial: matId,
          leftHandMaterial: matId,
          equippedCrownId: matId === 'MAT-03' ? 'crown-demo' : null,
        })}
        size={96}
        animated={false}
      />
    );
  }

  // 8. All 16 Wingman Monsters & Biome Bosses (M-T01..M-T08, M-B01..M-B08)
  for (const monId of Object.keys(MONSTER_CATALOG) as MonsterTypeId[]) {
    const spec = MONSTER_CATALOG[monId];
    save(
      `monster-${monId}.svg`,
      <VectorMonsterSvg
        monster={{
          typeId: monId,
          primaryColor: spec.defaultColor,
          bannerFactionId: 'FAC-01',
          isBoss: spec.isBoss,
        }}
        size={80}
      />
    );
  }

  // 9. Dragon Eggs (All 4 Rarities: Common, Rare, Mythic, Planar)
  const eggRarityColors: Record<EggRarityTier, ColorSlotId> = {
    Common: 'Y-C01',
    Rare: 'Y-R03',
    Mythic: 'Y-M02',
    Planar: 'Y-P01',
  };
  for (const rarity of ['Common', 'Rare', 'Mythic', 'Planar'] as EggRarityTier[]) {
    save(
      `egg-${rarity.toLowerCase()}.svg`,
      <VectorEggSvg color={eggRarityColors[rarity]} rarity={rarity} size={72} />
    );
  }

  // 10. Royals (King, Queen, Prince, Princess & Captive Hostage)
  save(
    'royal-king.svg',
    <VectorRoyalPortraitSvg
      royal={{
        gender: 'M',
        rank: 'BIO-04',
        originFactionId: 'PLAYER',
        currentFactionId: 'PLAYER',
        isHostage: false,
      }}
      size={64}
    />
  );
  save(
    'royal-queen.svg',
    <VectorRoyalPortraitSvg
      royal={{
        gender: 'F',
        rank: 'BIO-04',
        originFactionId: 'FAC-01',
        currentFactionId: 'FAC-01',
        isHostage: false,
      }}
      size={64}
    />
  );
  save(
    'royal-prince.svg',
    <VectorRoyalPortraitSvg
      royal={{
        gender: 'M',
        rank: 'BIO-03',
        originFactionId: 'FAC-02',
        currentFactionId: 'FAC-02',
        isHostage: false,
      }}
      size={64}
    />
  );
  save(
    'royal-princess.svg',
    <VectorRoyalPortraitSvg
      royal={{
        gender: 'F',
        rank: 'BIO-03',
        originFactionId: 'FAC-03',
        currentFactionId: 'FAC-03',
        isHostage: false,
      }}
      size={64}
    />
  );
  save(
    'royal-hostage.svg',
    <VectorRoyalPortraitSvg
      royal={{
        gender: 'F',
        rank: 'BIO-03',
        originFactionId: 'FAC-01',
        currentFactionId: 'FAC-01',
        isHostage: true,
      }}
      size={64}
    />
  );

  // 11. Core Resources: Sheep, Roast Lamb, Sovereign Crown, Dragon Bone
  save(
    'resource-sheep.svg',
    <VectorResourceSvg
      item={{ id: 'sheep', kind: 'SHEEP', name: 'Live Wool Sheep', weight: 3 }}
      size={64}
    />
  );
  save(
    'resource-roast-lamb.svg',
    <VectorResourceSvg
      item={{ id: 'lamb', kind: 'ROAST_LAMB', name: 'Roast Lamb', weight: 2 }}
      size={64}
    />
  );
  save(
    'resource-crown.svg',
    <VectorResourceSvg
      item={{
        id: 'crown',
        kind: 'CROWN',
        crownId: 'crown-1',
        name: 'Sovereign Crown',
        weight: 1,
      }}
      size={64}
    />
  );
  save(
    'resource-bone.svg',
    <VectorResourceSvg
      item={{
        id: 'bone',
        kind: 'BULK_BONE',
        name: 'Dragon Bone',
        weight: 2,
        quantity: 1,
      }}
      size={64}
    />
  );

  // 12. All 8 Magic Gems (GEM-01..GEM-08)
  for (const gemId of Object.keys(GEM_CATALOG) as GemSlotId[]) {
    save(
      `resource-${gemId}.svg`,
      <VectorResourceSvg
        item={{
          id: gemId,
          kind: 'GEM',
          gemId,
          name: GEM_CATALOG[gemId].name,
          weight: 1,
        }}
        size={64}
      />
    );
  }

  // 13. All 6 Metals (Coins & Bullion Ingots: MET-01..MET-06)
  for (const metId of Object.keys(METAL_CATALOG) as MetalResourceId[]) {
    save(
      `resource-${metId}.svg`,
      <VectorResourceSvg
        item={{
          id: metId,
          kind: 'METAL',
          metalId: metId,
          name: METAL_CATALOG[metId].name,
          weight: METAL_CATALOG[metId].weight,
          quantity: 1,
        }}
        size={64}
      />
    );
  }

  // 14. All 4 Forge Ingredients (ING-01..ING-04)
  for (const ingId of Object.keys(INGREDIENT_CATALOG) as IngredientSlotId[]) {
    save(
      `resource-${ingId}.svg`,
      <VectorResourceSvg
        item={{
          id: ingId,
          kind: 'INGREDIENT',
          ingId,
          name: INGREDIENT_CATALOG[ingId].name,
          weight: 2,
        }}
        size={64}
      />
    );
  }

  // 15. All 8 Biome Environment Thumbnails (ENV-01..ENV-P02)
  for (const envId of Object.keys(ENVIRONMENT_CATALOG) as EnvironmentId[]) {
    save(
      `biome-${envId}.svg`,
      <VectorBiomeThumbSvg environmentId={envId} size={64} />
    );
  }

  // 16. All 9 Points of Interest (POI-01..POI-08 + POI-09 4 Egg Rarities)
  const poiIds: PoiArchetypeId[] = [
    'POI-01',
    'POI-02',
    'POI-03',
    'POI-04',
    'POI-05',
    'POI-06',
    'POI-07',
    'POI-08',
    'POI-09',
  ];
  for (const poiId of poiIds) {
    if (poiId === 'POI-09') {
      for (const r of ['Common', 'Rare', 'Mythic', 'Planar'] as EggRarityTier[]) {
        save(
          `poi-POI-09-${r.toLowerCase()}.svg`,
          <VectorPoiSvg archetypeId="POI-09" rarity={r} size={64} />
        );
      }
    } else {
      save(
        `poi-${poiId}.svg`,
        <VectorPoiSvg archetypeId={poiId} size={64} />
      );
    }
  }

  // 17. All 10 Settlement, Castle & Lair Archetypes (LAIR-01..LAIR-P02)
  for (const lairId of Object.keys(LAIR_ARCHETYPE_CATALOG) as LairArchetypeId[]) {
    const isCastle = LAIR_ARCHETYPE_CATALOG[lairId].isCastle;
    save(
      `lair-${lairId}.svg`,
      <VectorSettlementSvg
        archetypeId={lairId}
        ownerFactionId="PLAYER"
        hasCrown={isCastle}
        size={72}
      />
    );
  }

  return count;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const total = exportAllVectorCatalogSvgs();
  console.log(`Exported ${total} standalone .svg sprites to docs/sprites/`);
}
