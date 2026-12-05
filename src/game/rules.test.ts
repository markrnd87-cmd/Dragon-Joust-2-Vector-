/**
 * Dragon Joust 2 : Vector — Prism Verification Invariants & Vector Engine Unit Tests
 * Run via: npx --yes tsx --test src/game/rules.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bondRoyalToDragon,
  buildDynamicPlanarGarrison,
  buildOrderedGauntletWaves,
  calculateCastleWeeklyTax,
  calculateDragonMaxHp,
  calculateDragonScale,
  calculateHexDistance,
  calculateReturnHexRange,
  calculateStomachCapacity,
  regurgitateMonsterIntoSettlement,
  relocateCrownAtomically,
  resolveDeterministicAutoBattle,
  resolveDragonPermadeathBoneDrop,
  revertRecapturedRoyal,
  severBondOnDragonDeath,
  transformRemainsToPlanarDragon,
  validateBreedingAttempt,
  verifyCrownUniqueness,
} from './rules';
import {
  CrownArtifact,
  DragonEntity,
  LairOrCastle,
  MonsterEntity,
  RiderLoadout,
  RoyalPerson,
} from './types';
import { computeBreedingGeneticsOdds } from './geneticsOdds';
import {
  advanceSerpentineHistory,
  computeDragonMouthPose,
  createSerpentineHistory,
  evaluateRampantClawAttack,
  evaluateWyvernStingerAttack,
  getCommonDragonAnatomySpec,
  sampleSerpentineSpine,
} from './vectorArt/vectorDragonCanvas';
import {
  calculateElementalCombatDamage,
  computeMortarLaunchVelocity,
  evaluateBreathWeaponHitbox,
  evaluateRelicAbilityHitbox,
} from './vectorArt/vectorArenaEffects';
import { createBowState, stepBow } from './bow';
import { createWarhammerState, stepWarhammer } from './warhammer';
import {
  BIOME_EGG_LAIR_SETUPS,
  createEggEscapeState,
  stepEggEscapeScroll,
  triggerEggSnatchEscape,
} from './eggStealing';
import {
  generateInfiniteArenaStage,
  generateRandomDragonAndRider,
} from './infiniteDragons';
import {
  findBestInstantPickupTarget,
  PhysicalPickupBody,
  roastSheepItem,
  triggerRoyalMagicShield,
} from './resourceSprites';
import { BODY_CATALOG, PROPULSION_CATALOG } from './catalogs';

function makeTestDragon(overrides: Partial<DragonEntity> = {}): DragonEntity {
  return {
    id: 'drg-1',
    name: 'Ignis',
    factionId: 'PLAYER',
    level: 1,
    xp: 0,
    hp: 110,
    maxHp: 110,
    body: 'X-C02',
    color: 'Y-C01',
    head: 'Z-01',
    propulsion: 'W-W01',
    dormantColor: 'Y-C02',
    dormantPropulsion: 'W-A01',
    stomachCargo: [],
    bondedRoyalId: null,
    breedingCooldownDays: 0,
    catalystGemDigested: null,
    catalystIngotDigested: false,
    hasFlownThisTurn: false,
    ...overrides,
  };
}

function makeTestSettlement(overrides: Partial<LairOrCastle> = {}): LairOrCastle {
  return {
    id: 'lair-1',
    name: 'Highland Aerie',
    archetypeId: 'LAIR-01',
    environmentId: 'ENV-03',
    plane: 'Mortal',
    cardinalRealm: 'Mainland',
    hexQ: 0,
    hexR: 0,
    ownerFactionId: 'PLAYER',
    linkedCrownId: null,
    garrisonDragons: [],
    monsterDefenders: [],
    hatcheryEggs: [],
    hatcheryUpgraded: false,
    sheepCount: 4,
    hostages: [],
    royalCourt: [],
    cryptRemains: [],
    treasury: {
      bronzeCoins: 50,
      silverCoins: 60,
      goldCoins: 10,
      bronzeIngots: 2,
      silverIngots: 2,
      goldIngots: 1,
      bulkDragonBone: 4,
      gems: {
        'GEM-01': 2,
        'GEM-02': 1,
        'GEM-03': 1,
        'GEM-04': 0,
        'GEM-05': 1,
        'GEM-06': 1,
        'GEM-07': 1,
        'GEM-08': 0,
      },
      ingredients: {
        'ING-01': 2,
        'ING-02': 2,
        'ING-03': 2,
        'ING-04': 2,
      },
    },
    forgedToday: false,
    ...overrides,
  };
}

test('Section 1.2: Level-to-Size Growth formulas (Scale, Stomach, Range)', () => {
  assert.equal(calculateDragonScale(1), 0.65);
  assert.equal(calculateDragonScale(10), 1.64);

  const wyvernLv1 = makeTestDragon({ body: 'X-C03', head: 'Z-01', level: 1 });
  assert.equal(calculateStomachCapacity(wyvernLv1), 8);

  const linnormLv10 = makeTestDragon({ body: 'X-N04', head: 'Z-03', level: 10 });
  assert.equal(calculateStomachCapacity(linnormLv10), 64);
});

test('P1: Bone & Afterlife Conservation — Living drops once; Skeleton/Angel/Demon drop 0 bones', () => {
  const living = makeTestDragon({ level: 5 });
  const firstDeath = resolveDragonPermadeathBoneDrop(living);
  assert.ok(firstDeath.droppedRemains);
  assert.equal(firstDeath.droppedRemains.weight, 4 + 5 * 2);

  const secondDrop = resolveDragonPermadeathBoneDrop(firstDeath.deadDragon);
  assert.equal(secondDrop.droppedRemains, null);

  for (const state of ['Y-M01', 'Y-P01', 'Y-P02'] as const) {
    const afterlifeDragon = makeTestDragon({ color: state, level: 8 });
    const res = resolveDragonPermadeathBoneDrop(afterlifeDragon);
    assert.equal(res.droppedRemains, null);
  }
});

test('P2 & P3: Crown Uniqueness and Two-Key Castle Taxation', () => {
  const crowns: CrownArtifact[] = [
    {
      id: 'crown-main',
      name: 'Sun-Crown of Heartland',
      linkedCastleId: 'castle-1',
      isPlanar: false,
      isCardinalNoble: false,
      location: {
        type: 'WORN',
        holderType: 'KNIGHT',
        holderId: 'k-1',
        factionId: 'PLAYER',
        settlementId: 'castle-1',
      },
    },
  ];
  assert.equal(verifyCrownUniqueness(crowns), true);

  const castle = makeTestSettlement({
    id: 'castle-1',
    archetypeId: 'LAIR-05',
    ownerFactionId: 'PLAYER',
    linkedCrownId: 'crown-main',
  });

  assert.equal(calculateCastleWeeklyTax(castle, crowns), 120);

  const vaultedCrowns = relocateCrownAtomically(crowns, 'crown-main', {
    type: 'VAULT',
    settlementId: 'lair-1',
    factionId: 'PLAYER',
  });
  assert.equal(calculateCastleWeeklyTax(castle, vaultedCrowns), 60);

  const stolenCrowns = relocateCrownAtomically(crowns, 'crown-main', {
    type: 'WILD_POI',
    poiId: 'poi-roost-1',
    hexQ: 3,
    hexR: -2,
  });
  assert.equal(calculateCastleWeeklyTax(castle, stolenCrowns), 0);
});

test('P4: Garrison Cap & Slot Order with Stationed Dragon Knight in Final Wave', () => {
  const d1 = makeTestDragon({ id: 'd1', name: 'Scout', level: 2, maxHp: 110 });
  const d2 = makeTestDragon({ id: 'd2', name: 'Titan', level: 7, maxHp: 280 });
  const d3 = makeTestDragon({ id: 'd3', name: 'Guard', level: 4, maxHp: 160 });

  const lair = makeTestSettlement({
    garrisonDragons: [d1, d2, d3],
  });

  const dummyLoadout: RiderLoadout = {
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
  };

  const waves = buildOrderedGauntletWaves(lair, {
    name: 'Sir Aldric',
    loadout: dummyLoadout,
    woundedTurns: 0,
  });

  assert.equal(waves.length, 3);
  assert.equal(waves[0].dragon.id, 'd1');
  assert.equal(waves[1].dragon.id, 'd3');
  assert.equal(waves[2].dragon.id, 'd2');
  assert.equal(waves[2].riderType, 'DRAGON_KNIGHT');
});

test('P5 & P6: Castle No-Breeding Boundary & Afterlife Sterility + Noble Propulsion', () => {
  const sire = makeTestDragon({ id: 'sire' });
  const dam = makeTestDragon({ id: 'dam' });

  const castle = makeTestSettlement({ archetypeId: 'LAIR-05' });
  assert.equal(validateBreedingAttempt(castle, sire, dam).valid, false);

  const naturalLair = makeTestSettlement({ archetypeId: 'LAIR-01' });
  assert.equal(validateBreedingAttempt(naturalLair, sire, dam).valid, true);

  const skeletonSire = makeTestDragon({ id: 'skel', color: 'Y-M01' });
  assert.equal(validateBreedingAttempt(naturalLair, skeletonSire, dam).valid, false);

  const nobleDragon = makeTestDragon({
    id: 'noble-east',
    body: 'X-N01',
    propulsion: 'W-A01',
    level: 8,
  });
  const { droppedRemains } = resolveDragonPermadeathBoneDrop(nobleDragon);
  assert.ok(droppedRemains);
  const { planarDragon, gemRewardCount } = transformRemainsToPlanarDragon(
    droppedRemains,
    'Y-P01',
    'PLAYER'
  );
  assert.equal(planarDragon.body, 'X-N01');
  assert.equal(planarDragon.color, 'Y-P01');
  assert.equal(gemRewardCount, 3);
});

test('P7 & P8: Stomach Weight Penalty, Star Void Immunity & Hex Range Bound', () => {
  const regularDragon = makeTestDragon({
    body: 'X-C02',
    level: 1,
    stomachCargo: [
      { id: 'c1', kind: 'METAL', metalId: 'MET-06', name: 'Gold Ingot', weight: 7, quantity: 2 },
    ],
  });
  const unloadedDragon = makeTestDragon({ body: 'X-C02', level: 1, stomachCargo: [] });
  const starVoidDragon = makeTestDragon({
    body: 'X-C02',
    color: 'Y-M02',
    level: 1,
    stomachCargo: [
      { id: 'c1', kind: 'METAL', metalId: 'MET-06', name: 'Gold Ingot', weight: 7, quantity: 2 },
    ],
  });

  const baseRange = calculateReturnHexRange(unloadedDragon);
  const loadedRange = calculateReturnHexRange(regularDragon);
  const voidRange = calculateReturnHexRange(starVoidDragon);

  assert.ok(loadedRange < baseRange);
  assert.equal(voidRange, baseRange);
  assert.equal(calculateHexDistance(0, 0, 3, -1), 3);
});

test('P9: 1:1 Dynasty Bond, Atomic Severance & Recapture Reversion', () => {
  const dummyLoadout: RiderLoadout = {
    helmet: 'H-REG-01',
    helmetMaterial: 'MAT-02',
    equippedCrownId: null,
    armour: 'A-03',
    armourMaterial: 'MAT-02',
    weapon: 'WP-04',
    weaponMaterial: 'MAT-02',
    leftHandForm: 'LH-02',
    leftHandElement: 'Arcane',
    leftHandMaterial: 'MAT-02',
  };
  const princess: RoyalPerson = {
    id: 'roy-1',
    name: 'Princess Aurelia',
    gender: 'F',
    rank: 'BIO-03',
    originFactionId: 'FAC-01',
    currentFactionId: 'PLAYER',
    isForceWed: true,
    isHostage: false,
    maturationDaysRemaining: 0,
    spouseId: 'roy-2',
    bondedDragonId: null,
    isGovernor: false,
    woundedTurns: 0,
    hasTiara: true,
    loadout: dummyLoadout,
  };
  const mount = makeTestDragon({ id: 'drg-99' });

  const { updatedRoyal, updatedDragon } = bondRoyalToDragon(princess, mount);
  assert.equal(updatedRoyal.bondedDragonId, 'drg-99');
  assert.equal(updatedDragon.bondedRoyalId, 'roy-1');

  const afterDeath = severBondOnDragonDeath([updatedRoyal], 'drg-99');
  assert.equal(afterDeath[0].bondedDragonId, null);

  const reverted = revertRecapturedRoyal(afterDeath[0], 'FAC-01');
  assert.equal(reverted.currentFactionId, 'FAC-01');
  assert.equal(reverted.isForceWed, false);
  assert.equal(reverted.isHostage, false);
});

test('P10: Dynamic Planar Top-4 Roster assigns Dragon God / Draco Diablo to Wave 4', () => {
  const consecrated = [
    makeTestDragon({ id: 'a1', level: 9, color: 'Y-P01', maxHp: calculateDragonMaxHp('X-C02', 9) }),
    makeTestDragon({ id: 'a2', level: 6, color: 'Y-P01', maxHp: calculateDragonMaxHp('X-C02', 6) }),
  ];
  const roster = buildDynamicPlanarGarrison('Heaven', consecrated);
  assert.equal(roster.length, 4);
  assert.equal(roster[3].level, 9);
  assert.equal(roster[3].specialTitle, 'Dragon God');
});

test('P12: Deterministic Auto-Battle Replay produces bit-identical outcomes', () => {
  const attacker = makeTestDragon({ level: 5, hp: 198, maxHp: 198 });
  const def = [makeTestDragon({ id: 'wild-1', level: 2, hp: 110, maxHp: 110 })];
  const loot = [{ id: 's1', kind: 'SHEEP' as const, name: 'Sheep', weight: 3 as const }];

  const runA = resolveDeterministicAutoBattle({
    seed: 424242,
    attackerDragon: attacker,
    attackerLoadout: null,
    defenderDragons: def,
    defenderMonsters: [],
    availableLoot: loot,
  });

  const runB = resolveDeterministicAutoBattle({
    seed: 424242,
    attackerDragon: attacker,
    attackerLoadout: null,
    defenderDragons: def,
    defenderMonsters: [],
    availableLoot: loot,
  });

  assert.deepEqual(runA, runB);
  assert.equal(runA.victory, true);
});

test('P13: Monster Cap, Atomic Banner Flip & Even Wave Spread', () => {
  const d1 = makeTestDragon({ id: 'd1' });
  const d2 = makeTestDragon({ id: 'd2' });
  const lair = makeTestSettlement({
    ownerFactionId: 'PLAYER',
    garrisonDragons: [d1, d2],
    monsterDefenders: [],
  });

  const makeWildMonster = (id: string): MonsterEntity => ({
    id,
    typeId: 'M-T01',
    name: 'Pterodactyl',
    primaryColor: 'Y-C04',
    bannerFactionId: 'NEUTRAL',
    assignedWaveSlot: 1,
    weight: 4,
    hp: 55,
    maxHp: 55,
    isBoss: false,
  });

  const r1 = regurgitateMonsterIntoSettlement(lair, makeWildMonster('m1'));
  assert.equal(r1.accepted, true);
  assert.equal(r1.updatedSettlement.monsterDefenders[0].bannerFactionId, 'PLAYER');

  const r2 = regurgitateMonsterIntoSettlement(r1.updatedSettlement, makeWildMonster('m2'));
  assert.equal(r2.accepted, true);
  assert.equal(r2.updatedSettlement.monsterDefenders[1].assignedWaveSlot, 2);
});

test('Vector Dragon Kinematics: Snake.io Serpentine Spine, Mouth Pose & Species Attacks', () => {
  const hist = createSerpentineHistory(200, 200, 0);
  for (let i = 1; i <= 15; i++) {
    advanceSerpentineHistory(hist, 200 + i * 8, 200 - Math.sin(i * 0.3) * 18, 0.2);
  }
  const spine = sampleSerpentineSpine(hist, 320, 195, 0.2, 6.5);
  assert.equal(spine.length, 14);
  assert.ok(spine[0].x > spine[spine.length - 1].x);

  const dragonMouth = computeDragonMouthPose({
    x: 400,
    y: 300,
    facing: 1,
    pitchAngle: 0,
    dragon: makeTestDragon({ body: 'X-C02' }),
  });
  const rampantMouth = computeDragonMouthPose({
    x: 400,
    y: 300,
    facing: 1,
    pitchAngle: 0,
    dragon: makeTestDragon({ body: 'X-C04' }),
  });
  assert.ok(rampantMouth.mouthY < dragonMouth.mouthY);

  assert.equal(getCommonDragonAnatomySpec('X-C04').hasFrontClawAttack, true);
  assert.equal(getCommonDragonAnatomySpec('X-C03').hasRearStingerAttack, true);

  const clawHit = evaluateRampantClawAttack({
    attackerX: 300,
    attackerY: 300,
    attackerFacing: 1,
    attackerDragon: makeTestDragon({ body: 'X-C04', level: 4 }),
    targetX: 360,
    targetY: 295,
  });
  assert.equal(clawHit.hit, true);

  const stingerHit = evaluateWyvernStingerAttack({
    attackerX: 300,
    attackerY: 300,
    attackerFacing: 1,
    attackerDragon: makeTestDragon({ body: 'X-C03', level: 4 }),
    targetX: 235,
    targetY: 300,
  });
  assert.equal(stingerHit.hit, true);
});

test('Vector Arena Combat: Breath/Relic Hitboxes & Elemental Affinities', () => {
  assert.equal(
    evaluateBreathWeaponHitbox({
      headSlot: 'Z-01',
      originX: 200,
      originY: 300,
      aimAngle: 0,
      targetX: 320,
      targetY: 305,
    }),
    true
  );

  const mortarVel = computeMortarLaunchVelocity(0);
  assert.ok(mortarVel.vx > 0 && mortarVel.vy < 0);

  assert.equal(
    evaluateRelicAbilityHitbox({
      form: 'LH-03',
      originX: 300,
      originY: 300,
      facing: 1,
      animTime: 0,
      targetX: 444,
      targetY: 180,
    }),
    true
  );

  // Fire vs Fire = IMMUNE
  const immune = calculateElementalCombatDamage({
    baseDamage: 25,
    attackColor: 'Y-C01',
    defenderColor: 'Y-C01',
  });
  assert.equal(immune.isImmune, true);
  assert.equal(immune.finalDamage, 0);

  // Fire vs Frost = WEAK (Super Effective)
  const weak = calculateElementalCombatDamage({
    baseDamage: 25,
    attackColor: 'Y-C01',
    defenderColor: 'Y-C02',
  });
  assert.equal(weak.isSuperEffective, true);
  assert.ok(weak.finalDamage > 25);
});

test('Vector Genetics Odds Calculator, Warbow & Warhammer Weapons', () => {
  const sire = makeTestDragon({ id: 's1', color: 'Y-C01', body: 'X-C02' });
  const dam = makeTestDragon({ id: 'd1', color: 'Y-C02', body: 'X-C03' });
  const lair = makeTestSettlement();
  const odds = computeBreedingGeneticsOdds(sire, dam, lair.archetypeId, lair.cardinalRealm, 0);
  assert.ok(odds.colorOdds.length >= 2);
  assert.ok(odds.bodyOdds.length >= 2);

  const bow = createBowState();
  bow.cooldown = 0;
  const bowEv = stepBow({
    bow,
    dt: 0.016,
    anchorX: 200,
    anchorY: 200,
    facing: 1,
    arenaW: 1200,
    arenaH: 680,
    enemyDragon: { x: 420, y: 200, hp: 100, radius: 26 },
    monsters: [],
  });
  assert.ok(bowEv.firedArrow);

  const wh = createWarhammerState();
  const whEv = stepWarhammer({
    hammer: wh,
    dt: 0.016,
    anchorX: 200,
    anchorY: 200,
    facing: 1,
    arenaW: 1200,
    arenaH: 680,
    enemyDragon: { x: 350, y: 200, hp: 100, radius: 26 },
    monsters: [],
  });
  assert.equal(whEv.startedSpin360, true);
});

test('Egg-Stealing POI Escape Gauntlet, Infinite Dragons & Physical Pickups', () => {
  const setup = BIOME_EGG_LAIR_SETUPS['ENV-01'];
  assert.ok(setup.protectorLedges.length >= 2);

  let esc = createEggEscapeState({
    environmentId: 'ENV-01',
    rarity: 'Rare',
  });
  esc = triggerEggSnatchEscape(esc, { motherAlive: true, arenaW: 1200, arenaH: 680 });
  assert.equal(esc.phase, 'ESCAPING');
  const stepRes = stepEggEscapeScroll(esc, {
    dt: 0.1,
    playerX: 300,
    playerY: 320,
    arenaH: 680,
    motherAlive: true,
  });
  assert.ok(stepRes.deltaScrollPx > 0);

  // Infinite Dragons P6 compliance
  for (let i = 0; i < 12; i++) {
    const rolled = generateRandomDragonAndRider(Math.random, { level: 3 });
    const isNoble = BODY_CATALOG[rolled.dragon.body].isNoble;
    const prop = PROPULSION_CATALOG[rolled.dragon.propulsion];
    if (isNoble) {
      assert.ok(prop.mode === 'Loop' || prop.mode === 'PlanarOverride');
    } else {
      assert.ok(prop.mode === 'Flap' || prop.mode === 'PlanarOverride');
    }
  }
  const stage = generateInfiniteArenaStage(Math.random, 2, 'ENV-01');
  assert.equal(stage.waves.length, 4);

  // Pickups: Sheep roast & Royal Magic Shield
  const lamb = roastSheepItem({ id: 'sh-1', kind: 'SHEEP', name: 'Sheep', weight: 3 });
  assert.equal(lamb.kind, 'ROAST_LAMB');

  const royalPk: PhysicalPickupBody = {
    id: 'rpk-1',
    x: 310,
    y: 300,
    vx: 0,
    vy: 0,
    item: {
      id: 'roy-pk-1',
      kind: 'ROYAL',
      royal: {
        id: 'roy-test',
        name: 'Prince Rowan',
        gender: 'M',
        rank: 'BIO-03',
        originFactionId: 'FAC-01',
        currentFactionId: 'FAC-01',
        isForceWed: false,
        isHostage: false,
        maturationDaysRemaining: 0,
        spouseId: null,
        bondedDragonId: null,
        isGovernor: false,
        woundedTurns: 0,
        hasTiara: false,
        loadout: {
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
        },
      },
      name: 'Prince Rowan',
      weight: 3,
    },
    floatingCrown: false,
    facing: 1,
    wanderTimer: 1,
    hopTimer: 1,
    hopPhase: 0,
    kickCooldown: 0,
    spinPhase: 0,
  };
  const found = findBestInstantPickupTarget({
    playerX: 300,
    playerY: 300,
    arenaW: 1200,
    pickups: [royalPk],
    monsters: [],
  });
  assert.ok(found);
  triggerRoyalMagicShield(royalPk);
  assert.equal(royalPk.royalShielded, true);
});
