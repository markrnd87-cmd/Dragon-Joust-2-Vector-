import React, { useEffect, useRef, useState } from 'react';
import {
  ARMOUR_CATALOG,
  BODY_CATALOG,
  COLOR_CATALOG,
  ENVIRONMENT_CATALOG,
  GEM_CATALOG,
  HEAD_CATALOG,
  LEFT_HAND_CATALOG,
  MATERIAL_CATALOG,
  MONSTER_CATALOG,
  PROPULSION_CATALOG,
  WEAPON_CATALOG,
} from '../game/catalogs';
import {
  BowState,
  createBowState,
  resetBowState,
  stepBow,
} from '../game/bow';
import {
  BiomeEggLairSetup,
  createEggEscapeState,
  EGG_RARITY_ESCAPE_CONFIG,
  EggEscapeState,
  EggEscapeStepResult,
  stepEggEscapeScroll,
  triggerEggSnatchEscape,
} from '../game/eggStealing';
import {
  generateInfiniteArenaStage,
  generateRandomDragonAndRider,
} from '../game/infiniteDragons';
import {
  advanceSerpentineHistory,
  computeDragonMouthPose,
  createSerpentineHistory,
  drawModularDragonAndRider,
  drawModularMonster,
  evaluateRampantClawAttack,
  evaluateWyvernStingerAttack,
  SerpentinePathHistory,
  shiftSerpentineHistory,
  soundEngine,
} from '../game/renderSprites';
import {
  applyDragonKickToPickup,
  applyExplosionImpulseToPickup,
  ArenaLedgeRect,
  findBestInstantPickupTarget,
  isMetalCargo,
  PhysicalPickupBody,
  roastSheepItem,
  stepPhysicalPickupBody,
  stepRoyalBehavior,
  stepSheepBehavior,
  triggerRoyalMagicShield,
} from '../game/resourceSprites';
import {
  calculateClashScore,
  calculateDragonMass,
  calculateDragonScale,
  calculateLoadRatio,
  calculateStomachCapacity,
  calculateStomachCargoWeight,
  GauntletWaveDescriptor,
  resolveDragonPermadeathBoneDrop,
} from '../game/rules';
import {
  CargoItem,
  ColorSlotId,
  DragonEntity,
  EggRarityTier,
  EnvironmentId,
  GemElement,
  HeadSlotId,
  IntactRemains,
  LeftHandFormId,
  MonsterEntity,
  PhysicsTuningConfig,
  RiderLoadout,
} from '../game/types';
import {
  createWarhammerState,
  resetWarhammerState,
  stepWarhammer,
  WarhammerState,
} from '../game/warhammer';
import {
  BREATH_HITBOX_SPEC,
  calculateElementalCombatDamage,
  CombatStatusKind,
  computeMortarLaunchVelocity,
  drawVectorArenaBackdrop,
  drawVectorBowArrows,
  drawVectorBreathEffect,
  drawVectorEscapeGate,
  drawVectorHazardFloor,
  drawVectorLedge,
  drawVectorParticles,
  drawVectorPickup,
  drawVectorRelicEffect,
  drawVectorWarhammer,
  evaluateBreathWeaponHitbox,
  evaluateRelicAbilityHitbox,
  RELIC_HITBOX_SPEC,
  VectorParticle,
  wrapDeltaX,
} from '../game/vectorArt/vectorArenaEffects';
import { getGemElementHex } from '../game/vectorArt/vectorDragonCanvas';

type CombatElement = GemElement | 'Bone' | 'Void' | 'Metal' | 'Hybrid';

export interface ArenaSessionConfig {
  title: string;
  environmentId: EnvironmentId;
  hexQ: number;
  hexR: number;
  playerDragon: DragonEntity;
  playerRiderName: string;
  playerLoadout: RiderLoadout | null;
  waves: GauntletWaveDescriptor[];
  initialPickups: CargoItem[];
  floatingCrownId: string | null;
  floatingCrownName: string | null;
  infiniteMode?: boolean;
  initialStageNumber?: number;
  eggStealConfig?: {
    biomeSetup: BiomeEggLairSetup;
    eggCargo: Extract<CargoItem, { kind: 'DRAGON_EGG' }>;
    rarity: EggRarityTier;
    escapeLengthPx: number;
  };
}

export interface ArenaOutcome {
  status: 'VICTORY' | 'RETREATED' | 'DEFEATED';
  survivingHp: number;
  xpEarned: number;
  swallowedCargo: CargoItem[];
  claimedCrownId: string | null;
  unclaimedCrownOnFloorId: string | null;
  droppedPlayerCrownId: string | null;
  playerDragonRemains: IntactRemains | null;
  enemyRemainsDropped: IntactRemains[];
  infiniteStats?: {
    stageNumber: number;
    dragonsSlain: number;
    mountsUsed: number;
  };
}

interface JoustArenaProps {
  session: ArenaSessionConfig;
  physicsTuning: PhysicsTuningConfig;
  isPaused: boolean;
  onTogglePause: () => void;
  onComplete: (outcome: ArenaOutcome) => void;
}

interface ArenaPickupActor extends PhysicalPickupBody {
  isFloatingCrown: boolean;
  crownId?: string;
}

function createArenaPickupActor(opts: {
  id: string;
  x: number;
  y: number;
  item: CargoItem;
  vx?: number;
  vy?: number;
  isFloatingCrown?: boolean;
  crownId?: string;
  facing?: 1 | -1;
  armedNova?: boolean;
  novaOwnerPlayer?: boolean;
  novaFuse?: number;
}): ArenaPickupActor {
  const isCrown = opts.isFloatingCrown ?? opts.item.kind === 'CROWN';
  return {
    id: opts.id,
    x: opts.x,
    y: opts.y,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
    item: opts.item,
    isFloatingCrown: isCrown,
    floatingCrown: isCrown,
    crownId:
      opts.crownId ?? (opts.item.kind === 'CROWN' ? opts.item.crownId : undefined),
    facing: opts.facing ?? (Math.random() < 0.5 ? 1 : -1),
    wanderTimer: 0.8 + Math.random() * 1.8,
    hopTimer: 0.7 + Math.random() * 1.6,
    hopPhase: Math.random() * Math.PI * 2,
    kickCooldown: 0,
    spinPhase: 0,
    armedNova: opts.armedNova,
    novaOwnerPlayer: opts.novaOwnerPlayer,
    novaFuse: opts.novaFuse,
  };
}

interface ArenaCombatZone {
  id: string;
  kind: 'BREATH' | 'RELIC';
  fromPlayer: boolean;
  headSlot?: HeadSlotId;
  colorSlot?: ColorSlotId;
  secondaryColorSlot?: ColorSlotId;
  relicForm?: LeftHandFormId;
  element: CombatElement;
  colorHex: string;
  originX: number;
  originY: number;
  aimAngle: number;
  facing: 1 | -1;
  elapsed: number;
  duration: number;
  tickTimer: number;
  tickInterval: number;
  followOwnerMouth?: boolean;
  beamEffectiveLengthArena?: number;
  mortarX?: number;
  mortarY?: number;
  mortarVx?: number;
  mortarVy?: number;
  mortarDetonated?: boolean;
  pillarTopY?: number;
  pillarBottomY?: number;
  javelinX?: number;
  javelinY?: number;
  javelinVx?: number;
}

interface ArenaDamagePopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
}

interface ArenaHudState {
  hp: number;
  maxHp: number;
  poise: number;
  focus: number;
  stomachUsed: number;
  stomachCap: number;
  stomachItems: CargoItem[];
  waveIndex: number;
  totalWaves: number;
  waveLabel: string;
  enemyDragonName: string | null;
  enemyDragonHp: number;
  enemyDragonMaxHp: number;
  activeMonstersCount: number;
  stunnedMonstersCount: number;
  betweenWavesPrompt: boolean;
  claimedCrownName: string | null;
  statusBanner: string | null;
  playerDragonName: string;
  playerDragonSummary: string;
  playerRiderSummary: string;
  environmentId: EnvironmentId;
  stageTitle: string;
  infiniteMode: boolean;
  infiniteStage: number;
  dragonsSlain: number;
  mountsUsed: number;
  startCountdownSec: number;
  victoryCountdownSec: number;
  eggEscapePhase: 'NEST' | 'ESCAPING' | 'ESCAPED' | null;
  eggEscapeRarity: EggRarityTier | null;
  eggEscapeProgress: number;
  eggEscapeRemainingMeters: number;
  eggEscapeGatesCleared: number;
  eggEscapeTotalGates: number;
  eggEscapeMotherChasing: boolean;
}

const ARENA_W = 1200;
const ARENA_H = 680;
const CANVAS_SCALE = 2;

const DEFAULT_LEDGES: ArenaLedgeRect[] = [
  { x: 110, y: 452, w: 260, h: 24 },
  { x: 830, y: 452, w: 260, h: 24 },
  { x: 440, y: 342, w: 320, h: 24 },
  { x: 240, y: 214, w: 210, h: 22 },
  { x: 750, y: 214, w: 210, h: 22 },
];

function isPointInsideLedges(x: number, y: number, ledges: readonly ArenaLedgeRect[]): boolean {
  for (let i = 0; i < ledges.length; i++) {
    const l = ledges[i];
    if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + l.h) {
      return true;
    }
  }
  return false;
}

function getBiomeWindVx(envId: EnvironmentId, animTime: number): number {
  if (envId === 'ENV-03') return Math.sin(animTime * 0.9) * 5.2;
  if (envId === 'ENV-02') return -2.2 + Math.sin(animTime * 0.6) * 1.4;
  if (envId === 'ENV-P01') return Math.cos(animTime * 0.5) * 1.8;
  return Math.sin(animTime * 0.4) * 0.8;
}

export const JoustArena: React.FC<JoustArenaProps> = ({
  session,
  physicsTuning,
  isPaused,
  onTogglePause,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const pausedRef = useRef(isPaused);
  pausedRef.current = isPaused;
  const tuningRef = useRef(physicsTuning);
  tuningRef.current = physicsTuning;

  const isEggStealMode = Boolean(session.eggStealConfig);
  const ledges = isEggStealMode && session.eggStealConfig
    ? [
        session.eggStealConfig.biomeSetup.nestPedestalRect,
        ...session.eggStealConfig.biomeSetup.protectorLedges,
      ]
    : DEFAULT_LEDGES;

  const [hud, setHud] = useState<ArenaHudState>(() => ({
    hp: session.playerDragon.hp,
    maxHp: session.playerDragon.maxHp,
    poise: 100,
    focus: 45,
    stomachUsed: 0,
    stomachCap: calculateStomachCapacity(session.playerDragon),
    stomachItems: [],
    waveIndex: 0,
    totalWaves: session.waves.length,
    waveLabel: session.waves[0]?.dragon.name ?? 'Skirmish',
    enemyDragonName: session.waves[0]?.dragon.name ?? null,
    enemyDragonHp: session.waves[0]?.dragon.hp ?? 0,
    enemyDragonMaxHp: session.waves[0]?.dragon.maxHp ?? 100,
    activeMonstersCount: session.waves[0]?.wingmanMonsters.length ?? 0,
    stunnedMonstersCount: 0,
    betweenWavesPrompt: false,
    claimedCrownName: null,
    statusBanner: null,
    playerDragonName: session.playerDragon.name,
    playerDragonSummary: `${BODY_CATALOG[session.playerDragon.body].name} · ${COLOR_CATALOG[session.playerDragon.color].name} · ${HEAD_CATALOG[session.playerDragon.head].name}`,
    playerRiderSummary: session.playerLoadout
      ? `${WEAPON_CATALOG[session.playerLoadout.weapon].name} + ${LEFT_HAND_CATALOG[session.playerLoadout.leftHandForm].name}`
      : 'Unridden Dragon',
    environmentId: session.environmentId,
    stageTitle: session.title,
    infiniteMode: Boolean(session.infiniteMode),
    infiniteStage: session.initialStageNumber ?? 1,
    dragonsSlain: 0,
    mountsUsed: 1,
    startCountdownSec: 3,
    victoryCountdownSec: 0,
    eggEscapePhase: session.eggStealConfig ? 'NEST' : null,
    eggEscapeRarity: session.eggStealConfig?.rarity ?? null,
    eggEscapeProgress: 0,
    eggEscapeRemainingMeters: session.eggStealConfig
      ? Math.ceil(session.eggStealConfig.escapeLengthPx / 10)
      : 0,
    eggEscapeGatesCleared: 0,
    eggEscapeTotalGates: 0,
    eggEscapeMotherChasing: false,
  }));

  const simRef = useRef<{
    playerDragon: DragonEntity;
    playerRiderName: string;
    playerLoadout: RiderLoadout | null;
    environmentId: EnvironmentId;
    title: string;
    waves: GauntletWaveDescriptor[];
    infiniteMode: boolean;
    infiniteStage: number;
    dragonsSlain: number;
    mountsUsed: number;
    startCountdownTimer: number;
    victoryCountdownTimer: number;
    victoryTimerActive: boolean;
    transitionKind: 'NEXT_WAVE' | 'NEXT_ARENA' | null;
    transitionTimer: number;
    eggEscape: EggEscapeState | null;
    lastEggEscapeStep: EggEscapeStepResult | null;
    scrollOffsetPx: number;
    keys: Set<string>;
    justPressed: Set<string>;
    pointerX: number | undefined;
    pointerY: number | undefined;
    animTime: number;
    shakeTrauma: number;
    hitstopTimer: number;
    waveIndex: number;
    betweenWaves: boolean;
    xpEarned: number;
    claimedCrownId: string | null;
    claimedCrownName: string | null;
    enemyRemainsDropped: IntactRemains[];
    statusBanner: string | null;
    statusBannerTimer: number;
    player: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      pitchAngle: number;
      hp: number;
      maxHp: number;
      poise: number;
      focus: number;
      flapPhase: number;
      isGrounded: boolean;
      isCrouching: boolean;
      jawGlow: number;
      breathCooldown: number;
      relicCooldown: number;
      parryTimer: number;
      orbTimer: number;
      staggerTimer: number;
      chillTimer: number;
      hitFlashTimer: number;
      spawnInvulnTimer: number;
      clashCooldown: number;
      floorHazardCooldown: number;
      clawCooldown: number;
      clawSlashTimer: number;
      stingerCooldown: number;
      stingerStrikeTimer: number;
      squashX: number;
      squashY: number;
      droppedOwnCrown: boolean;
      stomach: CargoItem[];
      serpentineHistory: SerpentinePathHistory;
      bow: BowState;
      warhammer: WarhammerState;
    };
    enemyDragon: {
      entity: DragonEntity;
      loadout: RiderLoadout | null;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      pitchAngle: number;
      hp: number;
      maxHp: number;
      poise: number;
      flapPhase: number;
      aiTimer: number;
      breathCooldown: number;
      jawGlow: number;
      staggerTimer: number;
      chillTimer: number;
      hitFlashTimer: number;
      clawCooldown: number;
      clawSlashTimer: number;
      stingerCooldown: number;
      stingerStrikeTimer: number;
      serpentineHistory: SerpentinePathHistory;
      bow: BowState;
      warhammer: WarhammerState;
    } | null;
    monsters: {
      id: string;
      entity: MonsterEntity;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      hp: number;
      flapPhase: number;
      isStunnedEgg: boolean;
      stunTimer: number;
      hitCooldown: number;
    }[];
    pickups: ArenaPickupActor[];
    combatZones: ArenaCombatZone[];
    damagePopups: ArenaDamagePopup[];
    particles: VectorParticle[];
    continueNextWaveFlag: boolean;
    retreatNowFlag: boolean;
    rerollMountFlag: boolean;
  } | null>(null);

  const finishSession = (status: 'VICTORY' | 'RETREATED' | 'DEFEATED') => {
    if (completedRef.current || !simRef.current) return;
    completedRef.current = true;
    const sim = simRef.current;

    const crownStillOnFloor = sim.pickups.find((pk) => pk.isFloatingCrown && pk.crownId);
    const { droppedRemains } =
      status === 'DEFEATED' && !sim.infiniteMode
        ? resolveDragonPermadeathBoneDrop(sim.playerDragon)
        : { droppedRemains: null };

    onComplete({
      status,
      survivingHp: Math.max(0, Math.round(sim.player.hp)),
      xpEarned: Math.round(sim.xpEarned),
      swallowedCargo: [...sim.player.stomach],
      claimedCrownId: sim.claimedCrownId,
      unclaimedCrownOnFloorId: crownStillOnFloor?.crownId ?? null,
      droppedPlayerCrownId:
        sim.player.droppedOwnCrown && sim.playerLoadout?.equippedCrownId
          ? sim.playerLoadout.equippedCrownId
          : null,
      playerDragonRemains: droppedRemains,
      enemyRemainsDropped: sim.enemyRemainsDropped,
      infiniteStats: sim.infiniteMode
        ? {
            stageNumber: sim.infiniteStage,
            dragonsSlain: sim.dragonsSlain,
            mountsUsed: sim.mountsUsed,
          }
        : undefined,
    });
  };

  useEffect(() => {
    completedRef.current = false;

    const initialPickups: ArenaPickupActor[] = [];
    const pickupSlots = [
      { x: 240, y: 422 },
      { x: 600, y: 312 },
      { x: 960, y: 422 },
      { x: 345, y: 184 },
      { x: 855, y: 184 },
    ];

    session.initialPickups.forEach((item, idx) => {
      const slot = pickupSlots[idx % pickupSlots.length];
      initialPickups.push(
        createArenaPickupActor({
          id: `pk-init-${idx}-${item.id}`,
          x: slot.x + (idx >= 5 ? (idx - 4) * 34 : 0),
          y: slot.y,
          item,
          facing: idx % 2 === 0 ? 1 : -1,
        })
      );
    });

    if (session.floatingCrownId && session.floatingCrownName) {
      initialPickups.push(
        createArenaPickupActor({
          id: `pk-crown-${session.floatingCrownId}`,
          x: 600,
          y: 286,
          item: {
            id: `crown-${session.floatingCrownId}`,
            kind: 'CROWN',
            crownId: session.floatingCrownId,
            name: session.floatingCrownName,
            weight: 1,
          },
          isFloatingCrown: true,
          crownId: session.floatingCrownId,
        })
      );
    }

    let eggEscapeInit: EggEscapeState | null = null;
    if (session.eggStealConfig) {
      const cfg = session.eggStealConfig;
      eggEscapeInit = createEggEscapeState({
        environmentId: session.environmentId,
        rarity: cfg.rarity,
        targetDistancePx: cfg.escapeLengthPx,
      });
      initialPickups.push(
        createArenaPickupActor({
          id: `pk-nest-egg-${cfg.eggCargo.id}`,
          x: cfg.biomeSetup.eggSpawnX,
          y: cfg.biomeSetup.eggSpawnY,
          item: cfg.eggCargo,
        })
      );
    }

    const startX = isEggStealMode ? 220 : 240;
    const startY = 230;

    simRef.current = {
      playerDragon: { ...session.playerDragon },
      playerRiderName: session.playerRiderName,
      playerLoadout: session.playerLoadout ? { ...session.playerLoadout } : null,
      environmentId: session.environmentId,
      title: session.title,
      waves: [...session.waves],
      infiniteMode: Boolean(session.infiniteMode),
      infiniteStage: session.initialStageNumber ?? 1,
      dragonsSlain: 0,
      mountsUsed: 1,
      startCountdownTimer: 3.0,
      victoryCountdownTimer: 0,
      victoryTimerActive: false,
      transitionKind: null,
      transitionTimer: 0,
      eggEscape: eggEscapeInit,
      lastEggEscapeStep: null,
      scrollOffsetPx: 0,
      keys: new Set(),
      justPressed: new Set(),
      pointerX: undefined,
      pointerY: undefined,
      animTime: 0,
      shakeTrauma: 0,
      hitstopTimer: 0,
      waveIndex: 0,
      betweenWaves: false,
      xpEarned: 0,
      claimedCrownId: null,
      claimedCrownName: null,
      enemyRemainsDropped: [],
      statusBanner: null,
      statusBannerTimer: 0,
      player: {
        x: startX,
        y: startY,
        vx: 40,
        vy: 0,
        facing: 1,
        pitchAngle: 0,
        hp: session.playerDragon.hp,
        maxHp: session.playerDragon.maxHp,
        poise: 100,
        focus: 45,
        flapPhase: 0,
        isGrounded: false,
        isCrouching: false,
        jawGlow: 0,
        breathCooldown: 0,
        relicCooldown: 0,
        parryTimer: 0,
        orbTimer: 0,
        staggerTimer: 0,
        chillTimer: 0,
        hitFlashTimer: 0,
        spawnInvulnTimer: 2.2,
        clashCooldown: 0,
        floorHazardCooldown: 0,
        clawCooldown: 0,
        clawSlashTimer: 0,
        stingerCooldown: 0,
        stingerStrikeTimer: 0,
        squashX: 1,
        squashY: 1,
        droppedOwnCrown: false,
        stomach: [],
        serpentineHistory: createSerpentineHistory(startX, startY, 0),
        bow: createBowState(),
        warhammer: createWarhammerState(),
      },
      enemyDragon: null,
      monsters: [],
      pickups: initialPickups,
      combatZones: [],
      damagePopups: [],
      particles: [],
      continueNextWaveFlag: false,
      retreatNowFlag: false,
      rerollMountFlag: false,
    };

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count = 10,
      speed = 180,
      shape: VectorParticle['shape'] = 'CIRCLE'
    ) => {
      const sim = simRef.current;
      if (!sim) return;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.75);
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          radius: shape === 'RING' ? 18 : 3.5 + Math.random() * 4.5,
          color,
          age: 0,
          maxAge: shape === 'RING' ? 0.34 : 0.45 + Math.random() * 0.35,
          shape,
        });
      }
      if (sim.particles.length > 260) {
        sim.particles.splice(0, sim.particles.length - 260);
      }
    };

    const spawnPopup = (x: number, y: number, text: string, color: string) => {
      const sim = simRef.current;
      if (!sim) return;
      sim.damagePopups.push({
        x,
        y,
        vy: -54,
        text,
        color,
        ttl: 1.15,
        maxTtl: 1.15,
      });
    };

    const showBanner = (text: string, sec = 2.2) => {
      const sim = simRef.current;
      if (!sim) return;
      sim.statusBanner = text;
      sim.statusBannerTimer = sec;
    };

    const loadWave = (idx: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const wave = sim.waves[idx];
      if (!wave) return;
      sim.waveIndex = idx;
      sim.betweenWaves = false;
      sim.combatZones.length = 0;

      if (wave.dragon) {
        const ex = isEggStealMode && session.eggStealConfig
          ? session.eggStealConfig.biomeSetup.motherStartPos.x
          : 950;
        const ey = isEggStealMode && session.eggStealConfig
          ? session.eggStealConfig.biomeSetup.motherStartPos.y
          : 225;
        sim.enemyDragon = {
          entity: { ...wave.dragon },
          loadout: wave.loadout ? { ...wave.loadout } : null,
          x: ex,
          y: ey,
          vx: -60,
          vy: 0,
          facing: -1,
          pitchAngle: Math.PI,
          hp: wave.dragon.hp,
          maxHp: wave.dragon.maxHp,
          poise: 100,
          flapPhase: 0,
          aiTimer: 0.4,
          breathCooldown: 2.1,
          jawGlow: 0,
          staggerTimer: 0,
          chillTimer: 0,
          hitFlashTimer: 0,
          clawCooldown: 0.8,
          clawSlashTimer: 0,
          stingerCooldown: 0.8,
          stingerStrikeTimer: 0,
          serpentineHistory: createSerpentineHistory(ex, ey, Math.PI),
          bow: createBowState(),
          warhammer: createWarhammerState(),
        };
      } else {
        sim.enemyDragon = null;
      }

      sim.monsters = wave.wingmanMonsters.map((m, mi) => ({
        id: m.id,
        entity: { ...m },
        x: 780 + (mi % 3) * 110,
        y: 150 + Math.floor(mi / 3) * 120,
        vx: -120,
        vy: 0,
        facing: -1,
        hp: m.hp,
        flapPhase: mi * 1.1,
        isStunnedEgg: false,
        stunTimer: 0,
        hitCooldown: 0,
      }));
    };

    loadWave(0);

    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;
      const code = e.code;
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        onTogglePause();
        return;
      }
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }
      if (!sim.keys.has(code)) {
        sim.justPressed.add(code);
      }
      sim.keys.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current?.keys.delete(e.code);
    };

    const onWindowBlur = () => {
      simRef.current?.keys.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = (now - lastTs) / 1000;
      lastTs = now;
      const dt = Math.min(0.04, Math.max(0.001, rawDt));

      const sim = simRef.current;
      if (!sim) return;

      const tuning = tuningRef.current;
      const p = sim.player;
      const bodySpec = BODY_CATALOG[sim.playerDragon.body];
      const propSpec = PROPULSION_CATALOG[sim.playerDragon.propulsion];

      const blastPickups = (cx: number, cy: number, radius: number, force: number) => {
        for (const pk of sim.pickups) {
          if (pk.isFloatingCrown || pk.item.kind === 'DRAGON_EGG') continue;
          applyExplosionImpulseToPickup(pk, cx, cy, radius, force, ARENA_W);
        }
      };

      const roastSheep = (pk: ArenaPickupActor, cause: 'FIRE' | 'LIGHTNING') => {
        if (pk.item.kind !== 'SHEEP') return;
        pk.item = roastSheepItem(pk.item);
        pk.vy = -120;
        spawnParticles(pk.x, pk.y, '#fb923c', 10, 145, 'STAR');
        spawnPopup(
          pk.x,
          pk.y - 24,
          cause === 'LIGHTNING' ? 'ZAPPED ROAST LAMB!' : 'ROAST LAMB!',
          '#fbbf24'
        );
      };

      const activateRoyalShield = (pk: ArenaPickupActor) => {
        if (pk.item.kind !== 'ROYAL' || pk.royalShielded) return;
        triggerRoyalMagicShield(pk);
        spawnParticles(pk.x, pk.y, '#facc15', 14, 150, 'RING');
        spawnPopup(pk.x, pk.y - 28, 'ROYAL MAGIC SHIELD!', '#fef08a');
      };

      const applyHitToPlayer = (
        rawDmg: number,
        poiseDmg: number,
        focusDelta: number,
        status: CombatStatusKind | undefined,
        label: string,
        color: string,
        meta?: { isImmune?: boolean; isResisted?: boolean; isSuperEffective?: boolean }
      ) => {
        if (p.spawnInvulnTimer > 0) return;
        if (meta?.isImmune) {
          spawnPopup(p.x, p.y - 26, 'IMMUNE!', '#e2e8f0');
          return;
        }
        const dmg = Math.max(0, Math.round(rawDmg));
        p.hp = Math.max(0, p.hp - dmg);
        p.poise = Math.max(0, p.poise - poiseDmg);
        p.focus = Math.max(0, Math.min(100, p.focus + focusDelta));
        p.hitFlashTimer = 0.25;
        sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.34);

        if (status === 'CHILL') p.chillTimer = Math.max(p.chillTimer, 2.2);
        if (status === 'STUN') p.staggerTimer = Math.max(p.staggerTimer, 0.4);
        if (status === 'SUPER_STUN') p.staggerTimer = Math.max(p.staggerTimer, 0.85);

        const suffix = meta?.isSuperEffective ? ' SUPER!' : meta?.isResisted ? ' RESIST' : '';
        spawnPopup(p.x, p.y - 26, `-${dmg} ${label}${suffix}`, color);
        spawnParticles(p.x, p.y, color, 8, 165, 'STAR');

        if (p.poise <= 0) {
          p.poise = 100;
          p.staggerTimer = Math.max(p.staggerTimer, 0.6);
          if (sim.playerLoadout?.equippedCrownId && !p.droppedOwnCrown) {
            p.droppedOwnCrown = true;
            const cid = sim.playerLoadout.equippedCrownId;
            sim.pickups.push(
              createArenaPickupActor({
                id: `pdrop-crown-${cid}`,
                x: p.x,
                y: ARENA_H - 96,
                item: {
                  id: `c-${cid}`,
                  kind: 'CROWN',
                  crownId: cid,
                  name: 'Your Dropped Crown',
                  weight: 1,
                },
                isFloatingCrown: true,
                crownId: cid,
              })
            );
            soundEngine.playCrownDrop();
            spawnPopup(p.x, p.y - 44, 'CROWN KNOCKED LOOSE!', '#facc15');
          }
        }
      };

      const applyHitToEnemyDragon = (
        rawDmg: number,
        poiseDmg: number,
        status: CombatStatusKind | undefined,
        isSuper: boolean,
        label: string,
        color: string,
        meta?: { isImmune?: boolean; isResisted?: boolean }
      ) => {
        const ed = sim.enemyDragon;
        if (!ed || ed.hp <= 0) return;
        if (meta?.isImmune) {
          spawnPopup(ed.x, ed.y - 28, 'IMMUNE!', '#e2e8f0');
          return;
        }
        const dmg = Math.max(1, Math.round(rawDmg));
        ed.hp = Math.max(0, ed.hp - dmg);
        ed.poise = Math.max(0, ed.poise - poiseDmg);
        ed.hitFlashTimer = 0.24;
        sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.28);

        if (status === 'CHILL') ed.chillTimer = Math.max(ed.chillTimer, 2.2);
        if (status === 'STUN') ed.staggerTimer = Math.max(ed.staggerTimer, 0.45);
        if (status === 'SUPER_STUN') ed.staggerTimer = Math.max(ed.staggerTimer, 0.9);
        if (ed.poise <= 0) {
          ed.poise = 100;
          ed.staggerTimer = Math.max(ed.staggerTimer, 0.65);
        }

        const suffix = isSuper ? ' SUPER!' : meta?.isResisted ? ' RESIST' : '';
        spawnPopup(ed.x, ed.y - 30, `-${dmg} ${label}${suffix}`, color);
        spawnParticles(ed.x, ed.y, color, 10, 190, 'STAR');

        if (ed.hp <= 0) {
          sim.dragonsSlain += 1;
          sim.xpEarned += 35 + ed.entity.level * 14;
          p.focus = Math.min(100, p.focus + 30);
          soundEngine.playDragonDefeat();
          spawnParticles(
            ed.x,
            ed.y,
            COLOR_CATALOG[ed.entity.color].highlightHex,
            24,
            240,
            'STAR'
          );
          spawnParticles(ed.x, ed.y, '#ffffff', 2, 0, 'RING');
          spawnPopup(ed.x, ed.y - 38, `${ed.entity.name.toUpperCase()} SLAIN!`, '#facc15');
          blastPickups(ed.x, ed.y, 155, 230);

          const { droppedRemains } = resolveDragonPermadeathBoneDrop(ed.entity);
          if (droppedRemains) {
            sim.enemyRemainsDropped.push(droppedRemains);
            sim.pickups.push(
              createArenaPickupActor({
                id: `pk-erem-${droppedRemains.id}`,
                x: ed.x,
                y: Math.min(430, ed.y + 10),
                vy: 45,
                item: {
                  id: `it-${droppedRemains.id}`,
                  kind: 'INTACT_BONE',
                  remains: droppedRemains,
                  name: `${ed.entity.name} Bones`,
                  weight: droppedRemains.weight,
                },
              })
            );
          }

          if (ed.loadout?.equippedCrownId) {
            const cid = ed.loadout.equippedCrownId;
            sim.pickups.push(
              createArenaPickupActor({
                id: `pk-ecrown-${cid}`,
                x: ed.x,
                y: Math.min(420, ed.y),
                item: {
                  id: `ec-${cid}`,
                  kind: 'CROWN',
                  crownId: cid,
                  name: `${ed.entity.name}'s Crown`,
                  weight: 1,
                },
                isFloatingCrown: true,
                crownId: cid,
              })
            );
            soundEngine.playCrownDrop();
          }
        }
      };

      const applyHitToMonster = (
        mon: (typeof sim.monsters)[number],
        dmg: number,
        isSuper: boolean,
        label: string,
        color: string
      ) => {
        if (mon.isStunnedEgg || mon.hp <= 0) return;
        mon.hp = Math.max(0, mon.hp - Math.round(dmg));
        spawnPopup(
          mon.x,
          mon.y - 20,
          `-${Math.round(dmg)} ${label}${isSuper ? '!' : ''}`,
          color
        );
        spawnParticles(mon.x, mon.y, color, 8, 160, 'STAR');
        if (mon.hp <= 0) {
          mon.isStunnedEgg = true;
          mon.stunTimer = 9.0;
          sim.xpEarned += mon.entity.isBoss ? 40 : 14;
          p.focus = Math.min(100, p.focus + 15);
          soundEngine.playClash(true);
          spawnPopup(mon.x, mon.y - 34, 'STUNNED! GULP [E]', '#fde047');
        }
      };

      const fireBreath = (
        dragon: DragonEntity,
        originX: number,
        originY: number,
        aimAngle: number,
        facing: 1 | -1,
        fromPlayer: boolean
      ) => {
        const spec = BREATH_HITBOX_SPEC[dragon.head];
        const colSpec = COLOR_CATALOG[dragon.color];
        const mortarVel =
          dragon.head === 'Z-03' ? computeMortarLaunchVelocity(aimAngle) : null;

        sim.combatZones.push({
          id: `breath-${Date.now()}-${Math.random()}`,
          kind: 'BREATH',
          fromPlayer,
          headSlot: dragon.head,
          colorSlot: dragon.color,
          secondaryColorSlot: dragon.secondaryColor,
          element: colSpec.element as CombatElement,
          colorHex: colSpec.highlightHex,
          originX,
          originY,
          aimAngle,
          facing,
          elapsed: 0,
          duration: spec.durationSec,
          tickTimer: 0,
          tickInterval: spec.tickIntervalSec,
          followOwnerMouth: dragon.head === 'Z-01' || dragon.head === 'Z-02',
          beamEffectiveLengthArena:
            dragon.head === 'Z-02' ? BREATH_HITBOX_SPEC['Z-02'].arenaRange : undefined,
          mortarX: originX,
          mortarY: originY,
          mortarVx: mortarVel?.vx,
          mortarVy: mortarVel?.vy,
          mortarDetonated: false,
        });
        soundEngine.playBreath(dragon.head);
        spawnParticles(originX, originY, colSpec.highlightHex, 7, 130, 'CIRCLE');
      };

      const detonateGemNova = (pk: ArenaPickupActor) => {
        if (pk.item.kind !== 'GEM') return;
        const gemSpec = GEM_CATALOG[pk.item.gemId];
        const hexCol = gemSpec?.hex ?? '#38bdf8';
        const elem = gemSpec?.element ?? 'Fire';
        const novaRadius = 175;
        soundEngine.playDragonDefeat();
        sim.shakeTrauma = Math.min(1, sim.shakeTrauma + 0.55);
        spawnParticles(pk.x, pk.y, hexCol, 22, 260, 'STAR');
        spawnParticles(pk.x, pk.y, '#ffffff', 2, 0, 'RING');
        spawnPopup(pk.x, pk.y - 26, `${elem.toUpperCase()} GEM NOVA!`, hexCol);
        blastPickups(pk.x, pk.y, novaRadius, 320);

        const ed = sim.enemyDragon;
        if (
          ed &&
          ed.hp > 0 &&
          Math.hypot(wrapDeltaX(pk.x, ed.x, ARENA_W), ed.y - pk.y) <= novaRadius
        ) {
          const res = calculateElementalCombatDamage({
            baseDamage: 46,
            attackerLevel: sim.playerDragon.level,
            attackElement: elem,
            defenderColor: ed.entity.color,
            defenderSecondaryColor: ed.entity.secondaryColor,
            defenderLoadout: ed.loadout,
          });
          applyHitToEnemyDragon(
            res.finalDamage,
            45,
            res.statusApplied,
            res.isSuperEffective,
            'GEM NOVA',
            hexCol,
            { isImmune: res.isImmune, isResisted: res.isResisted }
          );
        }

        for (const mon of sim.monsters) {
          if (mon.isStunnedEgg || mon.hp <= 0) continue;
          if (Math.hypot(wrapDeltaX(pk.x, mon.x, ARENA_W), mon.y - pk.y) <= novaRadius) {
            applyHitToMonster(mon, 58, true, 'GEM NOVA', hexCol);
          }
        }

        if (elem === 'Fire' || elem === 'Lightning') {
          for (const other of sim.pickups) {
            if (
              other.item.kind === 'SHEEP' &&
              Math.hypot(wrapDeltaX(pk.x, other.x, ARENA_W), other.y - pk.y) <= novaRadius
            ) {
              roastSheep(other, elem === 'Lightning' ? 'LIGHTNING' : 'FIRE');
            }
          }
        }
      };

      // --- UPDATE SIMULATION WHEN NOT PAUSED ---
      if (!pausedRef.current) {
        sim.animTime += dt;
        sim.shakeTrauma = Math.max(0, sim.shakeTrauma - dt * 1.9);
        if (sim.statusBannerTimer > 0) {
          sim.statusBannerTimer = Math.max(0, sim.statusBannerTimer - dt);
          if (sim.statusBannerTimer <= 0) sim.statusBanner = null;
        }

        if (sim.retreatNowFlag) {
          sim.retreatNowFlag = false;
          finishSession('RETREATED');
          return;
        }

        if (sim.continueNextWaveFlag) {
          sim.continueNextWaveFlag = false;
          if (sim.betweenWaves && sim.waveIndex + 1 < sim.waves.length) {
            p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.25));
            loadWave(sim.waveIndex + 1);
            showBanner(`Wave ${sim.waveIndex + 1} Engaged!`);
          }
        }

        if (sim.hitstopTimer > 0) {
          sim.hitstopTimer = Math.max(0, sim.hitstopTimer - dt);
        } else if (sim.startCountdownTimer > 0) {
          sim.startCountdownTimer = Math.max(0, sim.startCountdownTimer - dt);
          p.flapPhase += dt * 7;
          if (sim.enemyDragon) sim.enemyDragon.flapPhase += dt * 7;
          sim.justPressed.clear();
        } else if (!sim.betweenWaves) {
          // --- INPUT READING ---
          const leftHeld = sim.keys.has('KeyA') || sim.keys.has('ArrowLeft');
          const rightHeld = sim.keys.has('KeyD') || sim.keys.has('ArrowRight');
          const upHeld =
            sim.keys.has('KeyW') || sim.keys.has('ArrowUp') || sim.keys.has('Space');
          const downHeld = sim.keys.has('KeyS') || sim.keys.has('ArrowDown');

          const flapJustPressed =
            sim.justPressed.has('KeyW') ||
            sim.justPressed.has('ArrowUp') ||
            sim.justPressed.has('Space');
          const breathJustPressed =
            sim.justPressed.has('KeyF') || sim.justPressed.has('KeyK');
          const relicJustPressed =
            sim.justPressed.has('ShiftLeft') ||
            sim.justPressed.has('ShiftRight') ||
            sim.justPressed.has('KeyJ');
          const eatJustPressed =
            sim.justPressed.has('KeyE') ||
            sim.justPressed.has('KeyS') ||
            sim.justPressed.has('ArrowDown');
          const dropJustPressed = sim.justPressed.has('KeyQ');
          const rerollJustPressed =
            sim.infiniteMode &&
            (sim.justPressed.has('KeyR') || sim.rerollMountFlag);
          sim.rerollMountFlag = false;

          // --- COOLDOWNS & TIMERS ---
          p.breathCooldown = Math.max(0, p.breathCooldown - dt);
          p.relicCooldown = Math.max(0, p.relicCooldown - dt);
          p.parryTimer = Math.max(0, p.parryTimer - dt);
          p.orbTimer = Math.max(0, p.orbTimer - dt);
          p.staggerTimer = Math.max(0, p.staggerTimer - dt);
          p.chillTimer = Math.max(0, p.chillTimer - dt);
          p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
          p.spawnInvulnTimer = Math.max(0, p.spawnInvulnTimer - dt);
          p.clashCooldown = Math.max(0, p.clashCooldown - dt);
          p.floorHazardCooldown = Math.max(0, p.floorHazardCooldown - dt);
          p.clawCooldown = Math.max(0, p.clawCooldown - dt);
          p.clawSlashTimer = Math.max(0, p.clawSlashTimer - dt);
          p.stingerCooldown = Math.max(0, p.stingerCooldown - dt);
          p.stingerStrikeTimer = Math.max(0, p.stingerStrikeTimer - dt);
          p.jawGlow = Math.max(0, p.jawGlow - dt * 2.2);
          p.squashX += (1 - p.squashX) * Math.min(1, dt * 11);
          p.squashY += (1 - p.squashY) * Math.min(1, dt * 11);
          p.focus = Math.min(100, p.focus + dt * 5.5);

          // --- PLAYER FLIGHT PHYSICS (COMMON FLAP vs. NOBLE 360° LOOP) ---
          const isEscapingCorridor =
            sim.eggEscape !== null && sim.eggEscape.phase === 'ESCAPING';
          const loadRatio = Math.max(
            0.75,
            calculateLoadRatio(
              { ...sim.playerDragon, stomachCargo: p.stomach },
              sim.playerLoadout,
              false
            )
          );
          const chillMult = p.chillTimer > 0 ? 0.65 : 1.0;
          const mass = calculateDragonMass(
            sim.playerDragon.body,
            sim.playerDragon.color,
            sim.playerDragon.level
          );
          const liftMult = Math.max(0.85, propSpec.flapLiftMod);

          p.isCrouching = downHeld && p.isGrounded && !bodySpec.isNoble;

          if (p.staggerTimer <= 0) {
            if (bodySpec.isNoble) {
              // Noble Snake.io 360° free steering
              const turnRate =
                tuning.nobleTurnRate *
                liftMult *
                (1 / Math.max(0.75, loadRatio)) *
                chillMult;
              if (leftHeld) p.pitchAngle -= turnRate * dt;
              if (rightHeld) p.pitchAngle += turnRate * dt;
              if (upHeld) {
                const target = p.facing === 1 ? -0.45 : Math.PI + 0.45;
                let diff = target - p.pitchAngle;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                p.pitchAngle += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
              }
              if (downHeld) {
                const target = p.facing === 1 ? 0.45 : Math.PI - 0.45;
                let diff = target - p.pitchAngle;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                p.pitchAngle += Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
              }

              const cruise =
                (upHeld ? 310 : 235) *
                liftMult *
                (1 / Math.max(0.8, loadRatio)) *
                chillMult;
              p.vx = Math.cos(p.pitchAngle) * cruise;
              p.vy = Math.sin(p.pitchAngle) * cruise;
              p.facing = Math.cos(p.pitchAngle) >= 0 ? 1 : -1;
              p.flapPhase += dt * 7;
            } else {
              // Common Flap Physics
              const accel =
                560 *
                liftMult *
                (1 / Math.max(0.8, loadRatio)) *
                chillMult;
              if (leftHeld) {
                p.vx -= accel * dt;
                p.facing = -1;
              }
              if (rightHeld) {
                p.vx += accel * dt;
                p.facing = 1;
              }

              const drag =
                p.isGrounded && sim.environmentId === 'ENV-02'
                  ? 0.992
                  : p.isGrounded
                  ? 0.88
                  : 0.978;
              p.vx *= Math.pow(drag, dt * 60);
              const maxHoriz = 365 * liftMult * chillMult;
              p.vx = Math.max(-maxHoriz, Math.min(maxHoriz, p.vx));

              if (flapJustPressed) {
                const lift =
                  (tuning.flapImpulse / Math.max(0.82, Math.sqrt(mass * 0.45) * loadRatio)) *
                  liftMult *
                  chillMult;
                p.vy = Math.min(p.vy * 0.25, 0) - lift;
                p.isGrounded = false;
                p.flapPhase += 2.6;
                p.squashX = 0.88;
                p.squashY = 1.16;
                soundEngine.playFlap();
                spawnParticles(
                  p.x,
                  p.y + 16,
                  COLOR_CATALOG[sim.playerDragon.color].highlightHex,
                  4,
                  80,
                  'CIRCLE'
                );
              }

              p.vy += tuning.gravity * Math.max(0.75, loadRatio * 0.85) * dt;
              if (downHeld && !p.isGrounded) {
                p.vy += 320 * dt;
              }
              p.vy = Math.max(-440, Math.min(430, p.vy));
              p.pitchAngle = Math.max(-0.4, Math.min(0.4, p.vy / 620)) * p.facing;
              p.flapPhase += dt * (p.isGrounded ? 2.5 : 8.5);
            }
          } else {
            p.vy += tuning.gravity * 0.7 * dt;
          }

          // Integrate player position
          const prevY = p.y;
          p.x += p.vx * dt;
          p.y += p.vy * dt;

          if (isEscapingCorridor) {
            p.x = Math.max(180, Math.min(620, p.x));
          } else {
            if (p.x < 0) {
              p.x += ARENA_W;
              shiftSerpentineHistory(p.serpentineHistory, ARENA_W, 0);
            } else if (p.x > ARENA_W) {
              p.x -= ARENA_W;
              shiftSerpentineHistory(p.serpentineHistory, -ARENA_W, 0);
            }
          }

          // Ceiling clamp
          if (p.y < 42) {
            p.y = 42;
            p.vy = Math.abs(p.vy) * 0.35;
          }

          // Ledge landing (skipped during active Flappy escape corridor)
          p.isGrounded = false;
          if (!isEscapingCorridor && p.vy >= 0) {
            const footOffset = 22 * calculateDragonScale(sim.playerDragon.level);
            for (const ledge of ledges) {
              if (
                p.x >= ledge.x - 10 &&
                p.x <= ledge.x + ledge.w + 10 &&
                prevY + footOffset <= ledge.y + 10 &&
                p.y + footOffset >= ledge.y
              ) {
                p.y = ledge.y - footOffset;
                p.vy = 0;
                p.isGrounded = true;
                break;
              }
            }
          }

          // Biome Hazard Floor check
          const floorY = ARENA_H - 54;
          if (p.y >= floorY) {
            p.y = floorY;
            p.vy = -240;
            const immuneFloor =
              sim.environmentId === 'ENV-05' ||
              sim.playerDragon.color === 'Y-M01' ||
              sim.playerDragon.color === 'Y-M03';
            if (!immuneFloor && p.floorHazardCooldown <= 0) {
              p.floorHazardCooldown = 1.0;
              applyHitToPlayer(
                10,
                12,
                0,
                undefined,
                ENVIRONMENT_CATALOG[sim.environmentId].hazardName.toUpperCase(),
                '#fb923c'
              );
            }
          }

          if (bodySpec.isNoble) {
            advanceSerpentineHistory(p.serpentineHistory, p.x, p.y, p.pitchAngle);
          }

          // --- EGG-STEALING SIDE-SCROLL ESCAPE STEP ---
          if (sim.eggEscape && sim.eggEscape.phase === 'ESCAPING') {
            const speedMult = rightHeld ? 1.28 : leftHeld ? 0.8 : 1.0;
            const escStep = stepEggEscapeScroll(sim.eggEscape, {
              dt,
              playerX: p.x,
              playerY: p.y,
              playerRadius: 21 * calculateDragonScale(sim.playerDragon.level),
              arenaH: ARENA_H,
              motherAlive: Boolean(sim.enemyDragon && sim.enemyDragon.hp > 0),
              scrollSpeedMultiplier: speedMult,
            });
            sim.lastEggEscapeStep = escStep;
            sim.scrollOffsetPx += escStep.deltaScrollPx;

            if (escStep.hitObstacle) {
              p.vx += escStep.bounceVx;
              p.vy = escStep.bounceVy;
              applyHitToPlayer(escStep.damage, 0, 0, undefined, 'PILLAR', '#f97316');
              soundEngine.playClash(false);
            }
            if (escStep.justClearedGate) {
              sim.xpEarned += 6;
              spawnPopup(p.x, p.y - 34, `GATE ${sim.eggEscape.gatesCleared}!`, '#38bdf8');
            }
            if (escStep.justEscaped) {
              sim.victoryCountdownTimer = 2.4;
              sim.xpEarned += EGG_RARITY_ESCAPE_CONFIG[sim.eggEscape.rarity].bonusXp;
              soundEngine.playRelicCast();
              spawnPopup(ARENA_W / 2, 180, 'EGG ESCAPED! SAFE FLIGHT HOME!', '#4ade80');
              showBanner('Egg Secured! Returning to Lair...', 3.0);
            }
          }

          // --- PLAYER BREATH WEAPON [F] ---
          if (breathJustPressed && p.breathCooldown <= 0 && p.staggerTimer <= 0) {
            const mouth = computeDragonMouthPose({
              x: p.x,
              y: p.y,
              facing: p.facing,
              pitchAngle: p.pitchAngle,
              dragon: sim.playerDragon,
              isCrouching: p.isCrouching,
              jawGlowProgress: 0.9,
              squashX: p.squashX,
              squashY: p.squashY,
            });
            const aimAngle = bodySpec.isNoble
              ? mouth.headDirAngle
              : p.facing === 1
              ? 0
              : Math.PI;
            fireBreath(
              sim.playerDragon,
              mouth.mouthX,
              mouth.mouthY,
              aimAngle,
              p.facing,
              true
            );
            p.jawGlow = 1.0;
            p.breathCooldown = sim.playerDragon.head === 'Z-03' ? 1.25 : 0.95;
          }

          // --- PLAYER LEFT-HAND RELIC [Shift / J] ---
          if (
            relicJustPressed &&
            sim.playerLoadout &&
            p.relicCooldown <= 0 &&
            p.focus >= 20 &&
            p.staggerTimer <= 0
          ) {
            const form = sim.playerLoadout.leftHandForm;
            const elem = sim.playerLoadout.leftHandElement;
            const hexCol = getGemElementHex(elem);
            const spec = RELIC_HITBOX_SPEC[form];
            p.focus = Math.max(0, p.focus - 20);
            p.relicCooldown = 1.1;
            soundEngine.playRelicCast();

            if (form === 'LH-01') p.parryTimer = spec.durationSec;
            if (form === 'LH-02') p.orbTimer = spec.durationSec;

            sim.combatZones.push({
              id: `relic-${Date.now()}-${Math.random()}`,
              kind: 'RELIC',
              fromPlayer: true,
              relicForm: form,
              element: elem,
              colorHex: hexCol,
              originX: p.x,
              originY: p.y,
              aimAngle: p.facing === 1 ? 0 : Math.PI,
              facing: p.facing,
              elapsed: 0,
              duration: spec.durationSec,
              tickTimer: 0,
              tickInterval: 0.22,
              pillarTopY: 20,
              pillarBottomY: ARENA_H - 40,
              javelinX: p.x + p.facing * 26,
              javelinY: p.y,
              javelinVx:
                form === 'LH-04'
                  ? p.facing * RELIC_HITBOX_SPEC['LH-04'].speedArena
                  : 0,
            });
            spawnPopup(p.x, p.y - 32, `${LEFT_HAND_CATALOG[form].name.toUpperCase()}!`, hexCol);
          }

          // --- PLAYER GULP / SWALLOW [E / S / Down] ---
          if (eatJustPressed && p.staggerTimer <= 0) {
            const cap = calculateStomachCapacity(sim.playerDragon);
            const used = calculateStomachCargoWeight(p.stomach);
            let swallowed = false;

            // 1. Check stunned monster egg capture first
            for (let i = sim.monsters.length - 1; i >= 0; i--) {
              const mon = sim.monsters[i];
              if (!mon.isStunnedEgg) continue;
              if (Math.hypot(wrapDeltaX(p.x, mon.x, ARENA_W), mon.y - p.y) <= 74) {
                if (used + 2 <= cap) {
                  p.stomach.push({
                    id: `mon-egg-${mon.entity.id}`,
                    kind: 'MONSTER',
                    monster: mon.entity,
                    name: `${mon.entity.name} Egg`,
                    weight: 2,
                  });
                  sim.monsters.splice(i, 1);
                  p.jawGlow = 0.85;
                  soundEngine.playGulp();
                  spawnPopup(p.x, p.y - 28, `CAPTURED ${mon.entity.name}!`, '#c084fc');
                  swallowed = true;
                  break;
                } else {
                  spawnPopup(p.x, p.y - 28, 'STOMACH FULL!', '#fb7185');
                }
              }
            }

            // 2. Check Arena Pickups (Crowns, Eggs, Roast Lamb, Sheep, Gems, Metals, Royals, Bones)
            if (!swallowed) {
              const hit = findBestInstantPickupTarget({
                playerX: p.x,
                playerY: p.y,
                arenaW: ARENA_W,
                reachPx: Math.round(78 * calculateDragonScale(sim.playerDragon.level)),
                pickups: sim.pickups,
                monsters: [],
              });
              if (hit && hit.kind === 'PICKUP') {
                const pkIdx = hit.index;
                const pk = sim.pickups[pkIdx];
                if (pk.item.kind === 'CROWN' && pk.crownId) {
                  sim.claimedCrownId = pk.crownId;
                  sim.claimedCrownName = pk.item.name;
                  sim.pickups.splice(pkIdx, 1);
                  p.jawGlow = 0.8;
                  soundEngine.playRelicCast();
                  spawnParticles(pk.x, pk.y, '#facc15', 16, 175, 'STAR');
                  spawnPopup(p.x, p.y - 34, `CLAIMED ${pk.item.name.toUpperCase()}!`, '#facc15');
                } else if (pk.item.kind === 'ROAST_LAMB') {
                  const heal = Math.round(p.maxHp * 0.35);
                  p.hp = Math.min(p.maxHp, p.hp + heal);
                  p.focus = Math.min(100, p.focus + 25);
                  sim.pickups.splice(pkIdx, 1);
                  p.jawGlow = 0.9;
                  soundEngine.playGulp();
                  spawnPopup(p.x, p.y - 28, `+${heal} HP ROAST LAMB!`, '#4ade80');
                } else if (used + pk.item.weight <= cap) {
                  p.stomach.push(pk.item);
                  sim.pickups.splice(pkIdx, 1);
                  p.jawGlow = 0.85;
                  soundEngine.playGulp();
                  spawnPopup(p.x, p.y - 28, `GULPED ${pk.item.name.toUpperCase()}!`, '#fde047');

                  // Trigger Egg-Stealing Phase 2 Flappy Escape immediately!
                  if (
                    pk.item.kind === 'DRAGON_EGG' &&
                    sim.eggEscape &&
                    sim.eggEscape.phase === 'NEST'
                  ) {
                    const motherAlive = Boolean(sim.enemyDragon && sim.enemyDragon.hp > 0);
                    sim.eggEscape = triggerEggSnatchEscape(sim.eggEscape, {
                      motherAlive,
                      arenaW: ARENA_W,
                      arenaH: ARENA_H,
                    });
                    if (sim.enemyDragon && motherAlive) {
                      sim.enemyDragon.x = 76;
                      sim.enemyDragon.facing = 1;
                    }
                    showBanner(
                      motherAlive
                        ? 'EGG SNATCHED! OUTFLY THE MOTHER DRAGON!'
                        : 'EGG SNATCHED! FLY THROUGH THE ESCAPE GAUNTLET!',
                      3.2
                    );
                  }
                } else {
                  spawnPopup(p.x, p.y - 28, 'STOMACH FULL! [Q] DROP', '#fb7185');
                }
              }
            }
          }

          // --- PLAYER JETTISON CARGO / ARM GEM ENERGY NOVA [Q] ---
          if (dropJustPressed && p.stomach.length > 0) {
            const dropped = p.stomach.pop()!;
            const isGem = dropped.kind === 'GEM';
            const mouth = computeDragonMouthPose({
              x: p.x,
              y: p.y,
              facing: p.facing,
              pitchAngle: p.pitchAngle,
              dragon: sim.playerDragon,
            });
            sim.pickups.push(
              createArenaPickupActor({
                id: `drop-${Date.now()}-${dropped.id}`,
                x: mouth.mouthX,
                y: mouth.mouthY,
                vx: p.facing * (isGem ? 340 : 180) + p.vx * 0.35,
                vy: isGem ? -75 : -45,
                item: dropped,
                armedNova: isGem,
                novaOwnerPlayer: true,
                novaFuse: isGem ? 0.55 : undefined,
              })
            );
            soundEngine.playFlap();
            spawnPopup(
              p.x,
              p.y - 28,
              isGem ? `ARMED ${dropped.name.toUpperCase()} NOVA!` : `DROPPED ${dropped.name}`,
              isGem ? '#38bdf8' : '#fde047'
            );
          }

          // --- PLAYER WEAPON AUTOS: WP-02 WARBOW & WP-03 WARHAMMER ---
          const ed = sim.enemyDragon;
          const edRef =
            ed && ed.hp > 0
              ? {
                  x: ed.x,
                  y: ed.y,
                  vx: ed.vx,
                  vy: ed.vy,
                  hp: ed.hp,
                  radius: 26 * calculateDragonScale(ed.entity.level),
                }
              : null;

          if (sim.playerLoadout?.weapon === 'WP-02') {
            const bowEvents = stepBow({
              bow: p.bow,
              dt,
              anchorX: p.x,
              anchorY: p.y - 12,
              facing: p.facing,
              arenaW: ARENA_W,
              arenaH: ARENA_H,
              enemyDragon: edRef,
              monsters: sim.monsters,
              autoFireEnabled: true,
              pointerX: sim.pointerX,
              pointerY: sim.pointerY,
              disableHorizontalWrap: isEscapingCorridor,
              windVx: getBiomeWindVx(sim.environmentId, sim.animTime),
              isSolidTerrainAtArena: (ax, ay) =>
                !isEscapingCorridor && isPointInsideLedges(ax, ay, ledges),
            });
            if (bowEvents.struckEnemyDragonCount > 0) {
              const dmg =
                Math.round(
                  14 *
                    MATERIAL_CATALOG[sim.playerLoadout.weaponMaterial].powerMultiplier
                ) * bowEvents.struckEnemyDragonCount;
              applyHitToEnemyDragon(dmg, 12, undefined, false, 'WARBOW', '#38bdf8');
            }
            for (const mId of bowEvents.struckMonsterIds) {
              const mon = sim.monsters.find((m) => m.id === mId);
              if (mon) applyHitToMonster(mon, 20, false, 'ARROW', '#38bdf8');
            }
          }

          if (sim.playerLoadout?.weapon === 'WP-03') {
            const whEvents = stepWarhammer({
              hammer: p.warhammer,
              dt,
              anchorX: p.x,
              anchorY: p.y - 10,
              facing: p.facing,
              arenaW: ARENA_W,
              arenaH: ARENA_H,
              enemyDragon: edRef,
              monsters: sim.monsters,
              isSolidTerrainAtArena: (ax, ay) =>
                !isEscapingCorridor && isPointInsideLedges(ax, ay, ledges),
            });
            if (whEvents.struckEnemyDragon) {
              const dmg = Math.round(
                28 * MATERIAL_CATALOG[sim.playerLoadout.weaponMaterial].powerMultiplier
              );
              soundEngine.playClash(true);
              applyHitToEnemyDragon(dmg, 36, 'STUN', false, 'WARHAMMER', '#facc15');
            }
            for (const mId of whEvents.struckMonsterIds) {
              const mon = sim.monsters.find((m) => m.id === mId);
              if (mon) applyHitToMonster(mon, 42, false, 'HAMMER', '#facc15');
            }
          }

          // --- PLAYER SPECIES SPECIALS: RAMPANT CLAW (X-C04) & WYVERN STINGER (X-C03) ---
          if (ed && ed.hp > 0 && p.staggerTimer <= 0) {
            if (sim.playerDragon.body === 'X-C04' && p.clawCooldown <= 0) {
              const res = evaluateRampantClawAttack({
                attackerX: p.x,
                attackerY: p.y,
                attackerFacing: p.facing,
                attackerDragon: sim.playerDragon,
                targetX: ed.x,
                targetY: ed.y,
                targetRadius: 26 * calculateDragonScale(ed.entity.level),
                arenaW: ARENA_W,
                disableHorizontalWrap: isEscapingCorridor,
              });
              if (res.hit) {
                p.clawCooldown = res.cooldownSec;
                p.clawSlashTimer = 0.36;
                ed.vx = res.knockbackVx;
                ed.vy = res.knockbackVy;
                soundEngine.playClash(true);
                applyHitToEnemyDragon(res.damage, res.poiseDamage, undefined, false, 'RAMPANT CLAW', '#fb923c');
              }
            } else if (sim.playerDragon.body === 'X-C03' && p.stingerCooldown <= 0) {
              const res = evaluateWyvernStingerAttack({
                attackerX: p.x,
                attackerY: p.y,
                attackerFacing: p.facing,
                attackerDragon: sim.playerDragon,
                targetX: ed.x,
                targetY: ed.y,
                targetRadius: 26 * calculateDragonScale(ed.entity.level),
                arenaW: ARENA_W,
                disableHorizontalWrap: isEscapingCorridor,
              });
              if (res.hit) {
                p.stingerCooldown = res.cooldownSec;
                p.stingerStrikeTimer = 0.36;
                ed.vx = res.knockbackVx;
                ed.vy = res.knockbackVy;
                soundEngine.playClash(true);
                applyHitToEnemyDragon(res.damage, res.poiseDamage, res.status, false, 'WYVERN STINGER', '#a3e635');
              }
            }
          }

          // --- ENEMY DRAGON AI & JOUST CLASH ---
          if (ed && ed.hp > 0) {
            ed.breathCooldown = Math.max(0, ed.breathCooldown - dt);
            ed.staggerTimer = Math.max(0, ed.staggerTimer - dt);
            ed.chillTimer = Math.max(0, ed.chillTimer - dt);
            ed.hitFlashTimer = Math.max(0, ed.hitFlashTimer - dt);
            ed.jawGlow = Math.max(0, ed.jawGlow - dt * 2.2);
            ed.clawCooldown = Math.max(0, ed.clawCooldown - dt);
            ed.clawSlashTimer = Math.max(0, ed.clawSlashTimer - dt);
            ed.stingerCooldown = Math.max(0, ed.stingerCooldown - dt);
            ed.stingerStrikeTimer = Math.max(0, ed.stingerStrikeTimer - dt);

            const edIsNoble = BODY_CATALOG[ed.entity.body].isNoble;
            const isMotherChasing = Boolean(sim.eggEscape && sim.eggEscape.motherChasing);
            const isEscapeFinished = sim.eggEscape?.phase === 'ESCAPED';
            const edChill = ed.chillTimer > 0 ? 0.65 : 1.0;

            if (isMotherChasing && sim.lastEggEscapeStep) {
              const targetX = sim.lastEggEscapeStep.motherTargetX;
              const targetY = sim.lastEggEscapeStep.motherTargetY;
              ed.x += (targetX - ed.x) * Math.min(1, dt * 3.8);
              ed.y += (targetY - ed.y) * Math.min(1, dt * 3.8);
              ed.facing = 1;
              ed.pitchAngle = Math.max(-0.35, Math.min(0.35, (targetY - ed.y) * 0.01));
              ed.flapPhase += dt * 9.5;
            } else if (!isEscapeFinished && ed.staggerTimer <= 0) {
              const dx = wrapDeltaX(ed.x, p.x, ARENA_W);
              const desiredY = p.y - 42;
              ed.facing = dx >= 0 ? 1 : -1;
              if (edIsNoble) {
                const desiredAngle = Math.atan2(desiredY - ed.y, dx);
                let diff = desiredAngle - ed.pitchAngle;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                ed.pitchAngle += Math.max(-2.6 * dt, Math.min(2.6 * dt, diff));
                const spd = (195 + ed.entity.level * 10) * edChill;
                ed.vx = Math.cos(ed.pitchAngle) * spd;
                ed.vy = Math.sin(ed.pitchAngle) * spd;
                ed.facing = Math.cos(ed.pitchAngle) >= 0 ? 1 : -1;
              } else {
                const targetVx = ed.facing * (175 + ed.entity.level * 12) * edChill;
                ed.vx += (targetVx - ed.vx) * Math.min(1, dt * 2.8);
                ed.aiTimer -= dt;
                if (ed.y > desiredY + 18 && ed.aiTimer <= 0) {
                  ed.vy = -240 * edChill;
                  ed.aiTimer = 0.42;
                  ed.flapPhase += 2.2;
                }
                ed.vy += tuning.gravity * 0.78 * dt;
                ed.vy = Math.max(-340, Math.min(340, ed.vy));
                ed.pitchAngle = Math.max(-0.35, Math.min(0.35, ed.vy / 580)) * ed.facing;
              }
              ed.x += ed.vx * dt;
              ed.y += ed.vy * dt;
              if (ed.x < 0) {
                ed.x += ARENA_W;
                shiftSerpentineHistory(ed.serpentineHistory, ARENA_W, 0);
              } else if (ed.x > ARENA_W) {
                ed.x -= ARENA_W;
                shiftSerpentineHistory(ed.serpentineHistory, -ARENA_W, 0);
              }
              ed.y = Math.max(58, Math.min(ARENA_H - 96, ed.y));
              ed.flapPhase += dt * 7.8;
            }

            if (edIsNoble) {
              advanceSerpentineHistory(ed.serpentineHistory, ed.x, ed.y, ed.pitchAngle);
            }

            // Enemy Dragon Breath Trigger
            const distToPlayer = Math.hypot(wrapDeltaX(ed.x, p.x, ARENA_W), p.y - ed.y);
            const shouldBreath = isMotherChasing
              ? Boolean(sim.lastEggEscapeStep?.motherShouldFireBreath && ed.breathCooldown <= 0)
              : !isEscapeFinished && ed.staggerTimer <= 0 && ed.breathCooldown <= 0 && distToPlayer < 460;

            if (shouldBreath) {
              ed.breathCooldown = isMotherChasing ? 2.6 : 2.9;
              ed.jawGlow = 1.0;
              const edMouth = computeDragonMouthPose({
                x: ed.x,
                y: ed.y,
                facing: ed.facing,
                pitchAngle: ed.pitchAngle,
                dragon: ed.entity,
                jawGlowProgress: 0.9,
              });
              const aim = Math.atan2(
                p.y - edMouth.mouthY,
                isMotherChasing
                  ? Math.max(80, p.x - edMouth.mouthX)
                  : wrapDeltaX(edMouth.mouthX, p.x, ARENA_W)
              );
              fireBreath(ed.entity, edMouth.mouthX, edMouth.mouthY, aim, ed.facing, false);
            }

            // Enemy Dragon Special Claw / Stinger
            if (!isEscapeFinished && !isMotherChasing && ed.staggerTimer <= 0 && p.spawnInvulnTimer <= 0) {
              if (ed.entity.body === 'X-C04' && ed.clawCooldown <= 0) {
                const res = evaluateRampantClawAttack({
                  attackerX: ed.x,
                  attackerY: ed.y,
                  attackerFacing: ed.facing,
                  attackerDragon: ed.entity,
                  targetX: p.x,
                  targetY: p.y,
                  targetRadius: 24 * calculateDragonScale(sim.playerDragon.level),
                  arenaW: ARENA_W,
                });
                if (res.hit) {
                  ed.clawCooldown = res.cooldownSec + 0.35;
                  ed.clawSlashTimer = 0.36;
                  p.vx = res.knockbackVx * 0.72;
                  p.vy = res.knockbackVy * 0.72;
                  soundEngine.playClash(false);
                  applyHitToPlayer(Math.max(8, Math.round(res.damage * 0.65)), 18, 0, undefined, 'RAMPANT CLAW', '#fb923c');
                }
              } else if (ed.entity.body === 'X-C03' && ed.stingerCooldown <= 0) {
                const res = evaluateWyvernStingerAttack({
                  attackerX: ed.x,
                  attackerY: ed.y,
                  attackerFacing: ed.facing,
                  attackerDragon: ed.entity,
                  targetX: p.x,
                  targetY: p.y,
                  targetRadius: 24 * calculateDragonScale(sim.playerDragon.level),
                  arenaW: ARENA_W,
                });
                if (res.hit) {
                  ed.stingerCooldown = res.cooldownSec + 0.35;
                  ed.stingerStrikeTimer = 0.36;
                  p.vx = res.knockbackVx * 0.72;
                  p.vy = res.knockbackVy * 0.72;
                  soundEngine.playClash(false);
                  applyHitToPlayer(Math.max(7, Math.round(res.damage * 0.65)), 16, 0, res.status, 'WYVERN STINGER', '#a3e635');
                }
              }
            }

            // Aerial Joust Collision
            const clashRadius =
              28 * calculateDragonScale(sim.playerDragon.level) +
              26 * calculateDragonScale(ed.entity.level);
            const rawDist = Math.hypot(p.x - ed.x, p.y - ed.y);

            if (rawDist < clashRadius && p.clashCooldown <= 0) {
              if (isMotherChasing) {
                p.clashCooldown = 1.4;
                if (p.spawnInvulnTimer <= 0) {
                  p.hp = Math.max(0, p.hp - 8);
                  p.hitFlashTimer = 0.3;
                  p.vx = Math.max(p.vx, 125);
                  soundEngine.playClash(false);
                  spawnPopup(p.x, p.y - 26, '-8 MOTHER SNAP!', '#fb7185');
                }
                if (sim.eggEscape) sim.eggEscape.motherPursuitLagPx = 240;
                ed.x = Math.max(58, p.x - 210);
              } else {
                p.clashCooldown = 0.65;
                const heightDiff = Math.max(-1, Math.min(1, (ed.y - p.y) / 60));
                const closingSpeed = Math.hypot(p.vx - ed.vx, p.vy - ed.vy);

                const pScore = calculateClashScore({
                  heightAdvantageNormalized: heightDiff,
                  closingSpeed,
                  dragon: sim.playerDragon,
                  loadout: sim.playerLoadout,
                  parryActive: p.parryTimer > 0,
                  heightWeight: tuning.heightAdvantageWeight,
                });
                const eScore = calculateClashScore({
                  heightAdvantageNormalized: -heightDiff,
                  closingSpeed,
                  dragon: ed.entity,
                  loadout: ed.loadout,
                  parryActive: false,
                  heightWeight: tuning.heightAdvantageWeight,
                });

                p.focus = Math.min(100, p.focus + 20);
                sim.hitstopTimer = 0.05;
                sim.shakeTrauma = 0.52;

                const pushAng = Math.atan2(p.y - ed.y, p.x - ed.x);
                p.vx = Math.cos(pushAng) * 255;
                p.vy = Math.sin(pushAng) * 200 - 65;
                ed.vx = -Math.cos(pushAng) * 255;
                ed.vy = -Math.sin(pushAng) * 200 - 65;

                const cx = (p.x + ed.x) * 0.5;
                const cy = (p.y + ed.y) * 0.5;
                spawnParticles(cx, cy, '#fef08a', 14, 210, 'STAR');
                spawnParticles(cx, cy, '#ffffff', 1, 0, 'RING');
                blastPickups(cx, cy, 130, 230);

                if (pScore >= eScore || p.spawnInvulnTimer > 0) {
                  const dmg = Math.round(
                    28 + Math.min(35, Math.max(0, pScore - eScore) * 0.45)
                  );
                  soundEngine.playClash(true);
                  applyHitToEnemyDragon(dmg, 40, undefined, false, 'JOUST CLASH', '#facc15');
                } else {
                  const dmg = Math.round(16 + Math.min(20, (eScore - pScore) * 0.3));
                  soundEngine.playClash(false);
                  applyHitToPlayer(dmg, p.isCrouching ? 45 : 30, 0, undefined, 'CLASH', '#ef4444');
                }
              }
            }
          }

          // --- MONSTER WINGMEN AI & STUNNED EGG CAPTURE ---
          for (const mon of sim.monsters) {
            mon.hitCooldown = Math.max(0, mon.hitCooldown - dt);
            if (mon.isStunnedEgg) {
              mon.stunTimer -= dt;
              mon.y = Math.min(ARENA_H - 72, mon.y + 110 * dt);
              if (mon.stunTimer <= 0) {
                mon.isStunnedEgg = false;
                mon.hp = Math.round(mon.entity.maxHp * 0.5);
              }
              continue;
            }

            const spec = MONSTER_CATALOG[mon.entity.typeId];
            mon.flapPhase += 8 * dt;
            if (spec.behaviorPolicy === 'Swooper') {
              mon.vx = mon.facing * 235;
              mon.vy = Math.sin(sim.animTime * 4) * 55;
            } else if (spec.behaviorPolicy === 'StoopSnatcher') {
              const targetX = sim.pickups[0]?.x ?? p.x;
              mon.facing = targetX >= mon.x ? 1 : -1;
              mon.vx = mon.facing * 165;
              mon.vy = Math.cos(sim.animTime * 3) * 105;
            } else {
              mon.facing = p.x >= mon.x ? 1 : -1;
              mon.vx = mon.facing * 145;
              mon.vy = p.y - 30 > mon.y ? 95 : -95;
            }

            if (sim.eggEscape && sim.eggEscape.phase !== 'NEST') {
              mon.x -= sim.lastEggEscapeStep?.deltaScrollPx ?? 210 * dt;
              continue;
            }

            mon.x = (((mon.x + mon.vx * dt) % ARENA_W) + ARENA_W) % ARENA_W;
            mon.y = Math.max(55, Math.min(ARENA_H - 85, mon.y + mon.vy * dt));

            if (Math.hypot(p.x - mon.x, p.y - mon.y) < 42 && mon.hitCooldown <= 0) {
              mon.hitCooldown = 0.7;
              if (p.y <= mon.y + 16 || p.parryTimer > 0 || p.orbTimer > 0 || p.spawnInvulnTimer > 0) {
                applyHitToMonster(mon, mon.hp + 10, false, 'LANCE', '#a855f7');
              } else {
                applyHitToPlayer(10, 15, 0, undefined, 'SWOOP', '#f87171');
                p.vx = -p.facing * 195;
                p.vy = -115;
                mon.vx = -mon.facing * 210;
                soundEngine.playClash(false);
              }
            }
          }

          // --- COMBAT ZONES (BREATH & LEFT-HAND RELICS) ---
          for (let i = sim.combatZones.length - 1; i >= 0; i--) {
            const zone = sim.combatZones[i];
            zone.elapsed += dt;
            zone.tickTimer -= dt;

            if (zone.followOwnerMouth) {
              if (zone.fromPlayer) {
                const pm = computeDragonMouthPose({
                  x: p.x,
                  y: p.y,
                  facing: p.facing,
                  pitchAngle: p.pitchAngle,
                  dragon: sim.playerDragon,
                  isCrouching: p.isCrouching,
                  jawGlowProgress: Math.max(0.65, p.jawGlow),
                  squashX: p.squashX,
                  squashY: p.squashY,
                });
                zone.originX = pm.mouthX;
                zone.originY = pm.mouthY;
                if (bodySpec.isNoble) zone.aimAngle = pm.headDirAngle;
                else if (zone.facing !== p.facing) zone.aimAngle = Math.PI - zone.aimAngle;
                zone.facing = p.facing;
                p.jawGlow = Math.max(p.jawGlow, 0.55);
              } else if (ed && ed.hp > 0) {
                const em = computeDragonMouthPose({
                  x: ed.x,
                  y: ed.y,
                  facing: ed.facing,
                  pitchAngle: ed.pitchAngle,
                  dragon: ed.entity,
                  jawGlowProgress: Math.max(0.65, ed.jawGlow),
                });
                zone.originX = em.mouthX;
                zone.originY = em.mouthY;
                if (BODY_CATALOG[ed.entity.body].isNoble) zone.aimAngle = em.headDirAngle;
                else if (zone.facing !== ed.facing) zone.aimAngle = Math.PI - zone.aimAngle;
                zone.facing = ed.facing;
                ed.jawGlow = Math.max(ed.jawGlow, 0.55);
              }
            }

            if (zone.kind === 'BREATH' && zone.headSlot === 'Z-03' && !zone.mortarDetonated) {
              zone.mortarVy = (zone.mortarVy ?? 0) + BREATH_HITBOX_SPEC['Z-03'].gravityArena * dt;
              zone.mortarX = (((zone.mortarX ?? zone.originX) + (zone.mortarVx ?? 0) * dt) % ARENA_W + ARENA_W) % ARENA_W;
              zone.mortarY = (zone.mortarY ?? zone.originY) + zone.mortarVy * dt;

              const hitFloor =
                zone.mortarY >= ARENA_H - 58 ||
                (!isEscapingCorridor && isPointInsideLedges(zone.mortarX, zone.mortarY, ledges));
              const hitActor = zone.fromPlayer
                ? (ed &&
                    ed.hp > 0 &&
                    Math.hypot(wrapDeltaX(zone.mortarX, ed.x, ARENA_W), ed.y - zone.mortarY) <= 50) ||
                  sim.monsters.some(
                    (m) =>
                      !m.isStunnedEgg &&
                      m.hp > 0 &&
                      Math.hypot(wrapDeltaX(zone.mortarX!, m.x, ARENA_W), m.y - zone.mortarY!) <= 42
                  )
                : Math.hypot(wrapDeltaX(zone.mortarX, p.x, ARENA_W), p.y - zone.mortarY) <= 46;

              if (hitFloor || hitActor || zone.elapsed >= zone.duration * 0.55) {
                zone.mortarDetonated = true;
                zone.tickTimer = 0;
                spawnParticles(zone.mortarX, zone.mortarY, zone.colorHex, 16, 200, 'STAR');
                blastPickups(zone.mortarX, zone.mortarY, 165, 320);
              }
            }

            if (zone.kind === 'RELIC' && zone.relicForm === 'LH-04') {
              zone.javelinX =
                (((zone.javelinX ?? zone.originX) + (zone.javelinVx ?? 0) * dt) % ARENA_W + ARENA_W) % ARENA_W;
              zone.javelinY = zone.originY;
              if (
                zone.element !== 'Arcane' &&
                zone.element !== 'Ghost' &&
                !isEscapingCorridor &&
                isPointInsideLedges(zone.javelinX, zone.javelinY, ledges)
              ) {
                zone.elapsed = zone.duration;
              }
            }

            if (zone.kind === 'RELIC' && zone.relicForm === 'LH-01' && zone.fromPlayer) {
              zone.originX = p.x;
              zone.originY = p.y;
              zone.facing = p.facing;
            }

            if (zone.tickTimer <= 0) {
              zone.tickTimer = zone.tickInterval;

              const evalZoneHit = (tx: number, ty: number, tr: number): boolean => {
                if (zone.kind === 'BREATH' && zone.headSlot) {
                  return evaluateBreathWeaponHitbox({
                    headSlot: zone.headSlot,
                    originX: zone.originX,
                    originY: zone.originY,
                    aimAngle: zone.aimAngle,
                    targetX: tx,
                    targetY: ty,
                    targetRadius: tr,
                    arenaWidth: ARENA_W,
                    beamEffectiveLengthArena: zone.beamEffectiveLengthArena,
                    mortarCurrentX: zone.mortarX,
                    mortarCurrentY: zone.mortarY,
                    mortarDetonated: zone.mortarDetonated,
                  });
                }
                if (zone.relicForm) {
                  return evaluateRelicAbilityHitbox({
                    form: zone.relicForm,
                    originX: zone.originX,
                    originY: zone.originY,
                    facing: zone.facing,
                    dragonScale: calculateDragonScale(sim.playerDragon.level),
                    animTime: sim.animTime,
                    targetX: tx,
                    targetY: ty,
                    targetRadius: tr,
                    arenaWidth: ARENA_W,
                    pillarTopY: zone.pillarTopY,
                    pillarBottomY: zone.pillarBottomY,
                    javelinCurrentX: zone.javelinX,
                    javelinCurrentY: zone.javelinY,
                  });
                }
                return false;
              };

              if (zone.fromPlayer) {
                if (ed && ed.hp > 0 && evalZoneHit(ed.x, ed.y, 28 * calculateDragonScale(ed.entity.level))) {
                  const baseDmg =
                    zone.kind === 'BREATH' && zone.headSlot
                      ? BREATH_HITBOX_SPEC[zone.headSlot].baseDamagePerTick
                      : zone.relicForm
                      ? RELIC_HITBOX_SPEC[zone.relicForm].baseDamage
                      : 18;
                  const res = calculateElementalCombatDamage({
                    baseDamage: baseDmg,
                    attackerLevel: sim.playerDragon.level,
                    attackColor: zone.colorSlot,
                    attackElement: zone.element,
                    defenderColor: ed.entity.color,
                    defenderSecondaryColor: ed.entity.secondaryColor,
                    defenderLoadout: ed.loadout,
                  });
                  applyHitToEnemyDragon(
                    res.finalDamage,
                    res.poiseDamage,
                    res.statusApplied,
                    res.isSuperEffective,
                    zone.element.toUpperCase(),
                    zone.colorHex,
                    { isImmune: res.isImmune, isResisted: res.isResisted }
                  );
                  if (
                    (zone.headSlot === 'Z-03' && zone.mortarDetonated) ||
                    zone.relicForm === 'LH-04'
                  ) {
                    zone.elapsed = zone.duration;
                  }
                }

                for (const mon of sim.monsters) {
                  if (mon.isStunnedEgg || mon.hp <= 0) continue;
                  if (evalZoneHit(mon.x, mon.y, 22)) {
                    const baseDmg =
                      zone.kind === 'BREATH' && zone.headSlot
                        ? BREATH_HITBOX_SPEC[zone.headSlot].baseDamagePerTick + 6
                        : 22;
                    const res = calculateElementalCombatDamage({
                      baseDamage: baseDmg,
                      attackerLevel: sim.playerDragon.level,
                      attackColor: zone.colorSlot,
                      attackElement: zone.element,
                      defenderColor: mon.entity.primaryColor,
                    });
                    applyHitToMonster(mon, res.finalDamage, res.isSuperEffective, zone.element.toUpperCase(), zone.colorHex);
                  }
                }
              } else if (evalZoneHit(p.x, p.y, 24 * calculateDragonScale(sim.playerDragon.level))) {
                if (p.parryTimer > 0) {
                  zone.fromPlayer = true;
                  zone.aimAngle += Math.PI;
                  if (zone.mortarVx !== undefined) zone.mortarVx = -zone.mortarVx;
                  spawnPopup(p.x, p.y - 26, 'REFLECTED!', '#38bdf8');
                  spawnParticles(p.x, p.y, '#38bdf8', 10, 170, 'RING');
                } else {
                  const baseDmg = zone.headSlot
                    ? Math.round(BREATH_HITBOX_SPEC[zone.headSlot].baseDamagePerTick * 0.62)
                    : 10;
                  const res = calculateElementalCombatDamage({
                    baseDamage: baseDmg,
                    attackerLevel: ed?.entity.level ?? 2,
                    attackColor: zone.colorSlot,
                    attackElement: zone.element,
                    defenderColor: sim.playerDragon.color,
                    defenderSecondaryColor: sim.playerDragon.secondaryColor,
                    defenderLoadout: sim.playerLoadout,
                  });
                  const dmg = isEscapingCorridor
                    ? Math.max(2, Math.round(res.finalDamage * 0.45))
                    : res.finalDamage;
                  applyHitToPlayer(
                    dmg,
                    isEscapingCorridor ? 0 : res.poiseDamage,
                    res.focusDeltaDefender,
                    isEscapingCorridor ? undefined : res.statusApplied,
                    `${zone.element.toUpperCase()} BREATH`,
                    zone.colorHex,
                    {
                      isImmune: res.isImmune,
                      isResisted: res.isResisted,
                      isSuperEffective: res.isSuperEffective,
                    }
                  );
                  if (zone.headSlot === 'Z-03' && zone.mortarDetonated) {
                    zone.elapsed = zone.duration;
                  }
                }
              }

              // Sheep roasting & Royal magic shield reaction to breath/relics
              for (const pk of sim.pickups) {
                if (
                  pk.item.kind === 'SHEEP' &&
                  (zone.element === 'Fire' || zone.element === 'Lightning') &&
                  evalZoneHit(pk.x, pk.y, 24)
                ) {
                  roastSheep(pk, zone.element === 'Lightning' ? 'LIGHTNING' : 'FIRE');
                }
                if (
                  pk.item.kind === 'ROYAL' &&
                  !pk.royalShielded &&
                  evalZoneHit(pk.x, pk.y, 26)
                ) {
                  activateRoyalShield(pk);
                }
              }
            }

            if (zone.elapsed >= zone.duration) {
              sim.combatZones.splice(i, 1);
            }
          }

          // --- PICKUPS PHYSICS, SHEEP WANDERING, ROYALS & ARMED GEM NOVAS ---
          const pScale = calculateDragonScale(sim.playerDragon.level);
          const eScale = ed ? calculateDragonScale(ed.entity.level) : 1;
          for (let i = sim.pickups.length - 1; i >= 0; i--) {
            const pk = sim.pickups[i];
            if (pk.isFloatingCrown || pk.item.kind === 'DRAGON_EGG') continue;

            let hitTerrain = false;
            if (pk.item.kind === 'SHEEP') {
              stepSheepBehavior(pk, dt, ledges, ARENA_W, ARENA_H);
            } else if (pk.item.kind === 'ROYAL') {
              stepRoyalBehavior(pk, dt, ledges, ARENA_W, ARENA_H);
            } else {
              hitTerrain = stepPhysicalPickupBody(pk, dt, ledges, ARENA_W, ARENA_H).hitTerrain;
            }

            if (!pk.armedNova) {
              if (
                !p.isCrouching &&
                !eatJustPressed &&
                applyDragonKickToPickup(pk, p.x, p.y, p.vx, p.vy, pScale, ARENA_W)
              ) {
                if (pk.item.kind === 'ROYAL' && !pk.royalShielded) activateRoyalShield(pk);
                else if (isMetalCargo(pk.item)) spawnParticles(pk.x, pk.y, '#fef08a', 5, 130, 'STAR');
              } else if (
                ed &&
                ed.hp > 0 &&
                applyDragonKickToPickup(pk, ed.x, ed.y, ed.vx, ed.vy, eScale, ARENA_W)
              ) {
                if (pk.item.kind === 'ROYAL' && !pk.royalShielded) activateRoyalShield(pk);
              }
            }

            if (pk.armedNova && pk.item.kind === 'GEM') {
              pk.novaFuse = (pk.novaFuse ?? 0.5) - dt;
              const hitE =
                ed &&
                ed.hp > 0 &&
                Math.hypot(wrapDeltaX(pk.x, ed.x, ARENA_W), ed.y - pk.y) <= 56;
              const hitM = sim.monsters.some(
                (m) =>
                  !m.isStunnedEgg &&
                  m.hp > 0 &&
                  Math.hypot(wrapDeltaX(pk.x, m.x, ARENA_W), m.y - pk.y) <= 46
              );
              if (pk.novaFuse <= 0 || hitTerrain || hitE || hitM) {
                detonateGemNova(pk);
                sim.pickups.splice(i, 1);
              }
            }
          }

          // --- INFINITE DRAGONS MOUNT RESPAWN / REROLL ---
          const respawnRandomMount = (isDeath: boolean) => {
            if (isDeath) {
              spawnParticles(p.x, p.y, COLOR_CATALOG[sim.playerDragon.color].highlightHex, 18, 220, 'STAR');
              spawnPopup(p.x, p.y - 34, `${sim.playerDragon.name} FELL!`, '#f87171');
            }
            const nextLv = Math.min(6, 1 + Math.floor((sim.infiniteStage - 1) / 2));
            const next = generateRandomDragonAndRider(Math.random, {
              level: nextLv,
              idPrefix: `inf-mount-${sim.mountsUsed + 1}-${Date.now()}`,
            });
            sim.playerDragon = next.dragon;
            sim.playerRiderName = next.riderName;
            sim.playerLoadout = next.loadout;
            sim.mountsUsed += 1;

            p.x = 240;
            p.y = 225;
            p.vx = 55;
            p.vy = -40;
            p.facing = 1;
            p.pitchAngle = 0;
            p.hp = next.dragon.maxHp;
            p.maxHp = next.dragon.maxHp;
            p.poise = 100;
            p.focus = 45;
            p.staggerTimer = 0;
            p.chillTimer = 0;
            p.spawnInvulnTimer = 3.0;
            p.serpentineHistory = createSerpentineHistory(240, 225, 0);
            resetBowState(p.bow);
            resetWarhammerState(p.warhammer);
            soundEngine.playRelicCast();
            spawnParticles(240, 225, '#fde047', 16, 180, 'RING');
            spawnPopup(240, 188, `NEW MOUNT: ${next.dragon.name.toUpperCase()}!`, '#facc15');
          };

          if (rerollJustPressed) respawnRandomMount(false);

          if (p.hp <= 0) {
            if (sim.infiniteMode) {
              respawnRandomMount(true);
            } else {
              finishSession('DEFEATED');
              return;
            }
          }

          // --- WAVE COMPLETION / STAGE PROGRESSION / POST-VICTORY LOOT TIMER ---
          const dragonCleared = !ed || ed.hp <= 0;
          const activeMonsLeft = sim.monsters.some((m) => !m.isStunnedEgg && m.hp > 0);

          if (sim.eggEscape) {
            if (sim.eggEscape.phase === 'ESCAPED') {
              sim.victoryCountdownTimer = Math.max(0, sim.victoryCountdownTimer - dt);
              if (sim.victoryCountdownTimer <= 0) {
                finishSession('VICTORY');
                return;
              }
            }
          } else if (dragonCleared && !activeMonsLeft) {
            if (sim.infiniteMode) {
              if (sim.transitionKind === null) {
                if (sim.waveIndex + 1 < sim.waves.length) {
                  sim.transitionKind = 'NEXT_WAVE';
                  sim.transitionTimer = 1.3;
                  spawnPopup(ARENA_W / 2, 180, `WAVE ${sim.waveIndex + 1}/4 CLEARED!`, '#38bdf8');
                } else {
                  sim.transitionKind = 'NEXT_ARENA';
                  sim.transitionTimer = 5.0;
                  sim.victoryCountdownTimer = 5.0;
                  spawnPopup(ARENA_W / 2, 180, 'STAGE CLEARED! NEXT ARENA IN 5s!', '#facc15');
                }
              } else {
                sim.transitionTimer -= dt;
                if (sim.transitionKind === 'NEXT_ARENA') {
                  sim.victoryCountdownTimer = Math.max(0, sim.transitionTimer);
                }
                if (sim.transitionTimer <= 0) {
                  const kind = sim.transitionKind;
                  sim.transitionKind = null;
                  sim.transitionTimer = 0;
                  sim.victoryCountdownTimer = 0;
                  if (kind === 'NEXT_WAVE') {
                    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.2));
                    loadWave(sim.waveIndex + 1);
                  } else if (kind === 'NEXT_ARENA') {
                    const nextStage = generateInfiniteArenaStage(
                      Math.random,
                      sim.infiniteStage + 1,
                      sim.environmentId
                    );
                    sim.infiniteStage = nextStage.stageNumber;
                    sim.environmentId = nextStage.environmentId;
                    sim.title = nextStage.title;
                    sim.waves = nextStage.waves;
                    sim.startCountdownTimer = 3.0;
                    sim.pickups = nextStage.pickups.map((item, idx) => {
                      const slot = pickupSlots[idx % pickupSlots.length];
                      return createArenaPickupActor({
                        id: `pk-s${nextStage.stageNumber}-${idx}-${item.id}`,
                        x: slot.x,
                        y: slot.y,
                        item,
                      });
                    });
                    p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.35));
                    p.poise = 100;
                    loadWave(0);
                  }
                }
              }
            } else if (sim.waveIndex + 1 < sim.waves.length) {
              sim.betweenWaves = true;
            } else if (!sim.victoryTimerActive) {
              sim.victoryTimerActive = true;
              sim.victoryCountdownTimer = 5.0;
              spawnPopup(ARENA_W / 2, 180, 'VICTORY! GRAB SPOILS (5s)', '#4ade80');
            } else {
              sim.victoryCountdownTimer = Math.max(0, sim.victoryCountdownTimer - dt);
              if (sim.victoryCountdownTimer <= 0) {
                finishSession('VICTORY');
                return;
              }
            }
          }

          sim.justPressed.clear();
        }

        // Update particles & floating damage popups
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.age += dt;
          if (pt.age >= pt.maxAge) {
            sim.particles.splice(i, 1);
            continue;
          }
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.shape !== 'RING') pt.vy += 220 * dt;
        }

        for (let i = sim.damagePopups.length - 1; i >= 0; i--) {
          const pop = sim.damagePopups[i];
          pop.ttl -= dt;
          pop.y += pop.vy * dt;
          pop.vy *= 0.92;
          if (pop.ttl <= 0) sim.damagePopups.splice(i, 1);
        }
      }

      // =====================================================================
      // CRISP 2x HIGH-DPI VECTOR RENDER PASS
      // =====================================================================
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.scale(CANVAS_SCALE, CANVAS_SCALE);

        // Screen shake on heavy clashes
        if (sim.shakeTrauma > 0.01) {
          const mag = sim.shakeTrauma * sim.shakeTrauma * 11;
          ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
        }

        // 1. Illustrated Parallax Vector Backdrop
        drawVectorArenaBackdrop(
          ctx,
          sim.environmentId,
          ARENA_W,
          ARENA_H,
          sim.animTime,
          sim.scrollOffsetPx
        );

        // 2. Arena Ledges OR Egg-Stealing Escape Pillars
        const inEscape = sim.eggEscape && sim.eggEscape.phase !== 'NEST';
        if (inEscape && sim.eggEscape && session.eggStealConfig) {
          for (const gate of sim.eggEscape.obstacles) {
            if (gate.x + gate.width < -40 || gate.x - gate.width > ARENA_W + 40) continue;
            drawVectorEscapeGate(ctx, gate, session.eggStealConfig.biomeSetup, ARENA_H);
          }
        } else {
          for (const ledge of ledges) {
            drawVectorLedge(ctx, ledge, sim.environmentId);
          }
        }

        // 3. Animated Vector Biome Hazard Floor
        drawVectorHazardFloor(ctx, sim.environmentId, ARENA_W, ARENA_H, sim.animTime);

        // 4. Vector Pickups (Sheep, Roast Lamb, Gems, Metals, Royals, Crowns, Eggs, Bones)
        for (const pk of sim.pickups) {
          drawVectorPickup(ctx, pk, sim.animTime);
        }

        // 5. Active Vector Breath & Left-Hand Relic Effects
        for (const zone of sim.combatZones) {
          if (zone.kind === 'BREATH' && zone.headSlot && zone.colorSlot) {
            drawVectorBreathEffect({
              ctx,
              headSlot: zone.headSlot,
              colorSlot: zone.colorSlot,
              secondaryColor: zone.secondaryColorSlot,
              originX: zone.originX,
              originY: zone.originY,
              aimAngle: zone.aimAngle,
              age: zone.elapsed,
              maxAge: zone.duration,
              mortarX: zone.mortarX,
              mortarY: zone.mortarY,
              mortarDetonated: zone.mortarDetonated,
              beamLength: zone.beamEffectiveLengthArena,
              arenaW: ARENA_W,
            });
          } else if (zone.kind === 'RELIC' && zone.relicForm) {
            drawVectorRelicEffect({
              ctx,
              form: zone.relicForm,
              element: zone.element as GemElement,
              originX: zone.originX,
              originY: zone.originY,
              facing: zone.facing,
              dragonScale: calculateDragonScale(sim.playerDragon.level),
              animTime: sim.animTime,
              age: zone.elapsed,
              maxAge: zone.duration,
              pillarTopY: zone.pillarTopY,
              pillarBottomY: zone.pillarBottomY,
              javelinX: zone.javelinX,
              javelinY: zone.javelinY,
              arenaW: ARENA_W,
            });
          }
        }

        // 6. Wingman Monsters (Active or Capture-Ready Stunned Eggs)
        for (const mon of sim.monsters) {
          drawModularMonster({
            ctx,
            x: mon.x,
            y: mon.y,
            facing: mon.facing,
            flapPhase: mon.flapPhase,
            monster: mon.entity,
            isStunnedEggState: mon.isStunnedEgg,
          });
        }

        // 7. Enemy Dragon & Rider
        const ed = sim.enemyDragon;
        if (ed && ed.hp > 0) {
          drawModularDragonAndRider({
            ctx,
            x: ed.x,
            y: ed.y,
            facing: ed.facing,
            pitchAngle: ed.pitchAngle,
            animTime: sim.animTime,
            flapPhase: ed.flapPhase,
            dragon: ed.entity,
            loadout: ed.loadout,
            isCrouching: false,
            jawGlowProgress: ed.jawGlow,
            parryShieldActive: false,
            hitFlash: ed.hitFlashTimer > 0,
            serpentineHistory: BODY_CATALOG[ed.entity.body].isNoble
              ? ed.serpentineHistory
              : undefined,
            clawSlashPhase: ed.clawSlashTimer > 0 ? 1 - ed.clawSlashTimer / 0.36 : 0,
            stingerStrikePhase:
              ed.stingerStrikeTimer > 0 ? 1 - ed.stingerStrikeTimer / 0.36 : 0,
          });

          // Crisp overhead HP bar for enemy dragon (cleared above JRPG wings & rider crest)
          const hpRatio = Math.max(0, ed.hp / Math.max(1, ed.maxHp));
          const barW = 72;
          const isTallChassis = ed.entity.body === 'X-C04';
          const barOffsetY = Math.round(
            Math.max(
              isTallChassis ? 86 : 76,
              (isTallChassis ? 98 : 88) * calculateDragonScale(ed.entity.level)
            )
          );
          ctx.fillStyle = '#18122b';
          ctx.beginPath();
          ctx.roundRect(ed.x - barW / 2 - 2, ed.y - barOffsetY, barW + 4, 11, 5);
          ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.roundRect(ed.x - barW / 2, ed.y - barOffsetY + 2, barW * hpRatio, 7, 3);
          ctx.fill();
        }

        // 8. Player Dragon & Rider + Active Warbow / Warhammer Projectiles
        drawVectorBowArrows(ctx, p.bow, sim.playerLoadout?.weaponMaterial ?? 'MAT-02');
        drawVectorWarhammer(
          ctx,
          p.warhammer,
          p.x,
          p.y - 10,
          sim.playerLoadout?.weaponMaterial ?? 'MAT-02'
        );

        drawModularDragonAndRider({
          ctx,
          x: p.x,
          y: p.y,
          facing: p.facing,
          pitchAngle: p.pitchAngle,
          animTime: sim.animTime,
          flapPhase: p.flapPhase,
          dragon: sim.playerDragon,
          loadout: sim.playerLoadout,
          isCrouching: p.isCrouching,
          jawGlowProgress: p.jawGlow,
          parryShieldActive: p.parryTimer > 0,
          hitFlash: p.hitFlashTimer > 0,
          squashX: p.squashX,
          squashY: p.squashY,
          serpentineHistory: bodySpec.isNoble ? p.serpentineHistory : undefined,
          weaponSpinAngle:
            p.warhammer.phase === 'SPINNING_360' ? p.warhammer.spinAngle : undefined,
          weaponThrownOutOfHand:
            p.warhammer.phase === 'THROWN' || p.warhammer.phase === 'RETURNING',
          clawSlashPhase: p.clawSlashTimer > 0 ? 1 - p.clawSlashTimer / 0.36 : 0,
          stingerStrikePhase:
            p.stingerStrikeTimer > 0 ? 1 - p.stingerStrikeTimer / 0.36 : 0,
        });

        // Soft golden spawn protection ring
        if (p.spawnInvulnTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 9. Vector Particles & Bold Comic Damage Popups
        drawVectorParticles(ctx, sim.particles);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pop of sim.damagePopups) {
          const alpha = Math.min(1, pop.ttl / 0.35);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = '800 17px "Fredoka", sans-serif';
          ctx.lineWidth = 4.5;
          ctx.strokeStyle = '#18122b';
          ctx.strokeText(pop.text, pop.x, pop.y);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, pop.y);
          ctx.restore();
        }

        ctx.restore();
      }

      // Sync React HUD at ~15Hz
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.065) {
        hudSyncAccum = 0;
        const ed = sim.enemyDragon;
        const cap = calculateStomachCapacity(sim.playerDragon);
        const used = calculateStomachCargoWeight(p.stomach);
        const stunnedCount = sim.monsters.filter((m) => m.isStunnedEgg).length;
        const activeMons = sim.monsters.filter((m) => !m.isStunnedEgg && m.hp > 0).length;

        setHud({
          hp: Math.round(p.hp),
          maxHp: Math.round(p.maxHp),
          poise: Math.round(p.poise),
          focus: Math.round(p.focus),
          stomachUsed: used,
          stomachCap: cap,
          stomachItems: [...p.stomach],
          waveIndex: sim.waveIndex,
          totalWaves: sim.waves.length,
          waveLabel: sim.waves[sim.waveIndex]?.dragon.name ?? 'Skirmish',
          enemyDragonName: ed && ed.hp > 0 ? ed.entity.name : null,
          enemyDragonHp: ed ? Math.max(0, Math.round(ed.hp)) : 0,
          enemyDragonMaxHp: ed ? Math.round(ed.maxHp) : 100,
          activeMonstersCount: activeMons,
          stunnedMonstersCount: stunnedCount,
          betweenWavesPrompt: sim.betweenWaves,
          claimedCrownName: sim.claimedCrownName,
          statusBanner: sim.statusBanner,
          playerDragonName: sim.playerDragon.name,
          playerDragonSummary: `${BODY_CATALOG[sim.playerDragon.body].name} · ${COLOR_CATALOG[sim.playerDragon.color].name} · ${HEAD_CATALOG[sim.playerDragon.head].name}`,
          playerRiderSummary: sim.playerLoadout
            ? `${WEAPON_CATALOG[sim.playerLoadout.weapon].name} + ${LEFT_HAND_CATALOG[sim.playerLoadout.leftHandForm].name}`
            : 'Unridden Dragon',
          environmentId: sim.environmentId,
          stageTitle: sim.title,
          infiniteMode: sim.infiniteMode,
          infiniteStage: sim.infiniteStage,
          dragonsSlain: sim.dragonsSlain,
          mountsUsed: sim.mountsUsed,
          startCountdownSec: Math.ceil(sim.startCountdownTimer),
          victoryCountdownSec: Math.ceil(sim.victoryCountdownTimer),
          eggEscapePhase: sim.eggEscape?.phase ?? null,
          eggEscapeRarity: sim.eggEscape?.rarity ?? null,
          eggEscapeProgress: sim.lastEggEscapeStep?.progressRatio ?? 0,
          eggEscapeRemainingMeters: sim.lastEggEscapeStep?.remainingMeters ?? 0,
          eggEscapeGatesCleared: sim.eggEscape?.gatesCleared ?? 0,
          eggEscapeTotalGates: sim.eggEscape?.totalGates ?? 0,
          eggEscapeMotherChasing: Boolean(sim.eggEscape?.motherChasing),
        });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [session, onTogglePause, onComplete, isEggStealMode, ledges]);

  const triggerVirtualKey = (code: string, hold = false) => {
    const sim = simRef.current;
    if (!sim) return;
    sim.justPressed.add(code);
    if (hold) sim.keys.add(code);
  };

  const releaseVirtualKey = (code: string) => {
    simRef.current?.keys.delete(code);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim) return;
    const rect = e.currentTarget.getBoundingClientRect();
    sim.pointerX = ((e.clientX - rect.left) / rect.width) * ARENA_W;
    sim.pointerY = ((e.clientY - rect.top) / rect.height) * ARENA_H;
  };

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const focusPct = Math.max(0, Math.min(100, hud.focus));
  const enemyHpPct = Math.max(
    0,
    Math.min(100, (hud.enemyDragonHp / Math.max(1, hud.enemyDragonMaxHp)) * 100)
  );

  return (
    <div className="relative flex flex-col w-screen h-screen overflow-hidden bg-[#18122b] select-none">
      {/* Top Vector HUD Bar */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 vec-bar border-b-4 border-[#18122b]">
        {/* Left: Player Dragon Vitals */}
        <div className="flex items-center gap-4">
          <div className="min-w-[205px]">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-sm font-bold text-[#fde047]">
                {hud.playerDragonName}
              </span>
              <span className="font-mono text-xs font-bold text-white tabular-nums">
                {hud.hp}/{hud.maxHp} HP
              </span>
            </div>
            <div className="mt-1 h-3.5 w-full vec-meter overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#22c55e] to-[#86efac] transition-all duration-100"
                style={{ width: `${hpPct}%` }}
              />
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="flex-1 h-2 vec-meter overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#0ea5e9] to-[#7dd3fc] transition-all duration-100"
                  style={{ width: `${focusPct}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-[#bae6fd] tabular-nums">
                Focus {hud.focus}
              </span>
            </div>
          </div>

          {/* Stomach Cargo Meter */}
          <div className="px-3 py-1.5 rounded-xl bg-[#272042] border-2 border-[#4c4178] text-xs">
            <div className="font-display font-bold text-[#fde047] tabular-nums">
              Stomach {hud.stomachUsed}/{hud.stomachCap} wt
            </div>
            <div className="text-[11px] text-[#e2e8f0] truncate max-w-[165px]">
              {hud.stomachItems.length > 0
                ? hud.stomachItems.map((i) => i.name).join(', ')
                : 'Empty — [E] Gulp loot'}
            </div>
          </div>
        </div>

        {/* Center: Stage / Wave / Enemy Dragon HP */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-bold text-white">
              {hud.stageTitle}
            </span>
            {hud.infiniteMode ? (
              <span
                data-testid="infinite-dragons-hud-badge"
                className="px-2 py-0.5 rounded-lg bg-[#dc2626] border-2 border-[#18122b] font-display text-xs font-bold text-white tabular-nums"
              >
                Stage {hud.infiniteStage} · Slain {hud.dragonsSlain}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-lg bg-[#4338ca] border-2 border-[#18122b] font-display text-xs font-bold text-white tabular-nums">
                Wave {hud.waveIndex + 1}/{hud.totalWaves}
              </span>
            )}
          </div>

          {hud.enemyDragonName ? (
            <div className="mt-1 w-64">
              <div className="flex justify-between text-[11px] font-bold text-[#fecaca]">
                <span>{hud.enemyDragonName}</span>
                <span className="tabular-nums">
                  {hud.enemyDragonHp}/{hud.enemyDragonMaxHp}
                </span>
              </div>
              <div className="h-2.5 w-full vec-meter overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#dc2626] to-[#fb7185] transition-all duration-100"
                  style={{ width: `${enemyHpPct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="mt-1 text-xs font-bold text-[#86efac]">
              {hud.activeMonstersCount > 0
                ? `${hud.activeMonstersCount} Wingmen Remaining`
                : 'Skies Clear!'}
            </div>
          )}
        </div>

        {/* Right: Arena Actions */}
        <div className="flex items-center gap-2">
          {hud.infiniteMode && (
            <button
              type="button"
              data-testid="infinite-reroll-mount-btn"
              onClick={() => {
                if (simRef.current) simRef.current.rerollMountFlag = true;
              }}
              className="vec-btn vec-btn-violet px-3 py-1.5 text-xs"
            >
              [R] New Dragon
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (simRef.current) simRef.current.retreatNowFlag = true;
            }}
            className="vec-btn vec-btn-gold px-3 py-1.5 text-xs"
          >
            {hud.infiniteMode ? 'Exit Mode' : 'Retreat'}
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            className="vec-btn vec-btn-slate px-3 py-1.5 text-xs"
          >
            Pause
          </button>
        </div>
      </div>

      {/* Main Vector Arena Canvas Viewport */}
      <div className="relative flex-1 flex items-center justify-center bg-[#0f0b1e] overflow-hidden">
        <canvas
          ref={canvasRef}
          data-testid="joust-arena-canvas"
          width={ARENA_W * CANVAS_SCALE}
          height={ARENA_H * CANVAS_SCALE}
          onPointerMove={handleCanvasPointerMove}
          className="max-w-full max-h-full w-auto h-auto object-contain shadow-2xl"
        />

        {/* Egg-Stealing Escape Progress HUD */}
        {hud.eggEscapePhase && (
          <div
            data-testid="egg-escape-hud"
            className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 vec-panel-warm flex items-center gap-4 shadow-xl"
          >
            <span className="font-display text-xs font-bold text-[#9a3412] uppercase">
              {hud.eggEscapePhase === 'NEST'
                ? `${hud.eggEscapeRarity} Egg Nest — Gulp [E] to Snatch!`
                : hud.eggEscapePhase === 'ESCAPED'
                ? 'Egg Escaped!'
                : hud.eggEscapeMotherChasing
                ? 'Mother Pursuing! Dodge Pillars!'
                : 'Escape Corridor — Fly Right!'}
            </span>
            {hud.eggEscapePhase === 'ESCAPING' && (
              <>
                <div className="w-36 h-3 vec-meter overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#f59e0b] to-[#22c55e]"
                    style={{ width: `${Math.round(hud.eggEscapeProgress * 100)}%` }}
                  />
                </div>
                <span className="font-mono text-xs font-bold text-[#1e1b2e] tabular-nums">
                  {hud.eggEscapeRemainingMeters}m · Gates {hud.eggEscapeGatesCleared}/
                  {hud.eggEscapeTotalGates}
                </span>
              </>
            )}
          </div>
        )}

        {/* Opening 3-2-1 Countdown Overlay */}
        {hud.startCountdownSec > 0 && (
          <div
            data-testid="joust-start-countdown"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <div className="px-10 py-6 vec-panel text-center shadow-2xl">
              <div className="font-display text-xs font-bold uppercase text-[#b45309]">
                Prepare to Joust
              </div>
              <div className="font-display text-6xl font-bold text-[#1e1b2e] tabular-nums">
                {hud.startCountdownSec}
              </div>
              <div className="mt-1 text-xs font-semibold text-[#57534e]">
                {hud.playerDragonSummary}
              </div>
            </div>
          </div>
        )}

        {/* 5-Second Post-Victory Spoils Countdown */}
        {hud.victoryCountdownSec > 0 && (
          <div
            data-testid="joust-victory-countdown"
            className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 px-6 py-3 vec-panel text-center shadow-2xl"
          >
            <div className="font-display text-base font-bold text-[#15803d] tabular-nums">
              {hud.infiniteMode
                ? `Next Stage in ${hud.victoryCountdownSec}s — Gulp Spoils!`
                : `Victory in ${hud.victoryCountdownSec}s — Grab Crowns & Loot [E]!`}
            </div>
          </div>
        )}

        {/* Transient Status Banner */}
        {hud.statusBanner && (
          <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 px-5 py-2 vec-panel-warm font-display text-sm font-bold text-[#1e1b2e] shadow-xl">
            {hud.statusBanner}
          </div>
        )}

        {/* Between-Waves Campaign Gauntlet Prompt */}
        {hud.betweenWavesPrompt && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#18122b]/70 backdrop-blur-sm">
            <div className="w-full max-w-md p-6 vec-panel text-center space-y-4">
              <div className="font-display text-xs font-bold uppercase text-[#15803d]">
                Wave {hud.waveIndex + 1} Cleared
              </div>
              <h2 className="font-display text-2xl font-bold text-[#1e1b2e]">
                Press Deeper or Fly Home?
              </h2>
              <p className="text-sm font-semibold text-[#475569]">
                Advancing restores 25% HP and engages Wave {hud.waveIndex + 2} of{' '}
                {hud.totalWaves}. Retreating secures everything currently in your stomach!
              </p>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (simRef.current) simRef.current.retreatNowFlag = true;
                  }}
                  className="vec-btn vec-btn-gold py-3 text-sm"
                >
                  Retreat with Spoils
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (simRef.current) simRef.current.continueNextWaveFlag = true;
                  }}
                  className="vec-btn vec-btn-emerald py-3 text-sm"
                >
                  Engage Wave {hud.waveIndex + 2}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tactile Control Strip (Keyboard Hints + Touch Buttons) */}
      <div className="z-20 flex flex-wrap items-center justify-between gap-3 px-4 py-2 vec-bar border-t-4 border-[#18122b] text-xs">
        <div className="flex flex-wrap items-center gap-3 text-[#e2e8f0] font-semibold">
          <span>[A/D] Steer</span>
          <span>[W/Space] Flap</span>
          <span>[F] Breath</span>
          <span>[Shift] Relic</span>
          <span>[E] Gulp Loot</span>
          <span>[Q] Drop / Gem Nova</span>
          <span className="text-[#fde047] font-bold">· {hud.playerRiderSummary}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => triggerVirtualKey('KeyW', true)}
            onPointerUp={() => releaseVirtualKey('KeyW')}
            onPointerLeave={() => releaseVirtualKey('KeyW')}
            className="vec-btn vec-btn-sky px-3 py-1.5 text-xs"
          >
            Flap
          </button>
          <button
            type="button"
            onPointerDown={() => triggerVirtualKey('KeyF')}
            className="vec-btn vec-btn-crimson px-3 py-1.5 text-xs"
          >
            Breath
          </button>
          <button
            type="button"
            onPointerDown={() => triggerVirtualKey('ShiftLeft')}
            className="vec-btn vec-btn-violet px-3 py-1.5 text-xs"
          >
            Relic
          </button>
          <button
            type="button"
            onPointerDown={() => triggerVirtualKey('KeyE')}
            className="vec-btn vec-btn-emerald px-3 py-1.5 text-xs"
          >
            Gulp
          </button>
          <button
            type="button"
            onPointerDown={() => triggerVirtualKey('KeyQ')}
            className="vec-btn vec-btn-gold px-3 py-1.5 text-xs"
          >
            Drop
          </button>
        </div>
      </div>
    </div>
  );
};
