/**
 * Dragon Joust 2 : Vector — 4-Axis Dragon Genetics & Rider Armory Lab
 * Live high-DPI vector canvas preview with interactive breath/relic showcases,
 * Noble figure-8 serpentine kinematics, and physics tuning controls.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  ARMOUR_CATALOG,
  BODY_CATALOG,
  COLOR_CATALOG,
  ENVIRONMENT_CATALOG,
  formatGemElementLabel,
  getElementDisplayName,
  HEAD_CATALOG,
  HELMET_CATALOG,
  LEFT_HAND_CATALOG,
  MATERIAL_CATALOG,
  PROPULSION_CATALOG,
  WEAPON_CATALOG,
} from '../game/catalogs';
import {
  advanceSerpentineHistory,
  computeDragonMouthPose,
  createSerpentineHistory,
  drawModularDragonAndRider,
} from '../game/renderSprites';
import {
  calculateDragonMass,
  calculateDragonMaxHp,
  calculateDragonScale,
  calculateReturnHexRange,
  calculateRiderGearWeight,
  calculateStomachCapacity,
} from '../game/rules';
import {
  ArmourSlotId,
  BodySlotId,
  ColorSlotId,
  DragonEntity,
  EnvironmentId,
  GemElement,
  HeadSlotId,
  HelmetSlotId,
  LeftHandFormId,
  MaterialSlotId,
  PhysicsTuningConfig,
  PropulsionSlotId,
  RiderLoadout,
  WeaponSlotId,
} from '../game/types';
import {
  drawVectorArenaBackdrop,
  drawVectorBreathEffect,
  drawVectorRelicEffect,
} from '../game/vectorArt/vectorArenaEffects';
import { VectorRelicSvg, VectorWeaponSvg } from '../game/vectorArt/VectorSprites';

interface MatrixInspectorProps {
  dragon: DragonEntity;
  loadout: RiderLoadout;
  physicsTuning: PhysicsTuningConfig;
  onUpdateDragonGenes: (updates: Partial<DragonEntity>) => void;
  onUpdateRiderLoadout: (updates: Partial<RiderLoadout>) => void;
  onUpdatePhysicsTuning: (updates: Partial<PhysicsTuningConfig>) => void;
  onLaunchSandboxSkirmish: () => void;
  onClose: () => void;
}

export const MatrixInspector: React.FC<MatrixInspectorProps> = ({
  dragon,
  loadout,
  physicsTuning,
  onUpdateDragonGenes,
  onUpdateRiderLoadout,
  onUpdatePhysicsTuning,
  onLaunchSandboxSkirmish,
  onClose,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewEnv, setPreviewEnv] = useState<EnvironmentId>('ENV-05');
  const [showBreath, setShowBreath] = useState<boolean>(true);
  const [showRelic, setShowRelic] = useState<boolean>(false);
  const [flipPreview, setFlipPreview] = useState<boolean>(false);

  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 440;
    const H = 240;
    canvas.width = W * 2;
    canvas.height = H * 2;

    const isNoble = BODY_CATALOG[dragon.body].isNoble;
    const loopPosAt = (time: number) => {
      const lx = W * 0.5 + Math.sin(time * 1.45) * 105;
      const ly = H * 0.52 + Math.sin(time * 2.9) * 40;
      const vx = Math.cos(time * 1.45) * 105 * 1.45;
      const vy = Math.cos(time * 2.9) * 40 * 2.9;
      return { x: lx, y: ly, angle: Math.atan2(vy, vx) };
    };

    const startPose = loopPosAt(0);
    const serpHistory = createSerpentineHistory(startPose.x, startPose.y, startPose.angle);
    if (isNoble) {
      for (let warmT = -1.6; warmT <= 0; warmT += 0.02) {
        const wp = loopPosAt(warmT);
        advanceSerpentineHistory(serpHistory, wp.x, wp.y, wp.angle);
      }
    }

    let animId = 0;
    let t = 0;
    const render = () => {
      t += 0.018;
      ctx.save();
      ctx.scale(2, 2);

      // Illustrated Vector Biome Backdrop
      drawVectorArenaBackdrop(ctx, previewEnv, W, H, t);

      let drawX = flipPreview ? W * 0.64 : W * 0.36;
      let drawY = H * 0.54 + Math.sin(t * 2.6) * 8;
      let drawPitch = Math.sin(t * 1.5) * 0.12;
      let drawFacing: 1 | -1 = flipPreview ? -1 : 1;

      if (isNoble) {
        // Subtle dashed figure-8 flight path guide
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.12) {
          const gx = W * 0.5 + Math.sin(a) * 105;
          const gy = H * 0.52 + Math.sin(a * 2) * 40;
          if (a === 0) ctx.moveTo(gx, gy);
          else ctx.lineTo(gx, gy);
        }
        ctx.stroke();
        ctx.restore();

        const lp = loopPosAt(t);
        drawX = lp.x;
        drawY = lp.y;
        drawPitch = lp.angle;
        drawFacing = Math.cos(lp.angle) >= 0 ? 1 : -1;
        advanceSerpentineHistory(serpHistory, drawX, drawY, drawPitch);
      }

      // Live Vector Breath Effect
      if (showBreath) {
        const mouth = computeDragonMouthPose({
          x: drawX,
          y: drawY,
          facing: drawFacing,
          pitchAngle: drawPitch,
          dragon,
          jawGlowProgress: 0.9,
        });
        const aimAngle = isNoble ? mouth.headDirAngle : drawFacing === 1 ? 0 : Math.PI;
        const cycle = (t * 0.65) % 1;
        const mortarX = mouth.mouthX + Math.cos(aimAngle) * 140 * cycle;
        const mortarY = mouth.mouthY + Math.sin(aimAngle) * 140 * cycle - 40 * Math.sin(cycle * Math.PI);
        drawVectorBreathEffect({
          ctx,
          headSlot: dragon.head,
          colorSlot: dragon.color,
          secondaryColor: dragon.secondaryColor,
          originX: mouth.mouthX,
          originY: mouth.mouthY,
          aimAngle,
          age: cycle,
          maxAge: 1,
          mortarX,
          mortarY,
          mortarDetonated: cycle > 0.72,
          beamLength: 230,
          arenaW: W,
        });
      }

      // Live Vector Left-Hand Relic Effect
      if (showRelic) {
        const cycle = (t * 0.6) % 1;
        drawVectorRelicEffect({
          ctx,
          form: loadout.leftHandForm,
          element: loadout.leftHandElement,
          originX: drawX,
          originY: drawY,
          facing: drawFacing,
          dragonScale: calculateDragonScale(dragon.level),
          animTime: t,
          age: cycle,
          maxAge: 1,
          pillarTopY: 16,
          pillarBottomY: H - 38,
          javelinX: drawX + drawFacing * (36 + cycle * 190),
          javelinY: drawY,
          arenaW: W,
        });
      }

      // Live Vector Dragon & Rider
      drawModularDragonAndRider({
        ctx,
        x: drawX,
        y: drawY,
        facing: drawFacing,
        pitchAngle: drawPitch,
        animTime: t,
        flapPhase: t * 8.5,
        dragon,
        loadout,
        isCrouching: false,
        jawGlowProgress: showBreath ? 0.9 : 0.2,
        parryShieldActive: showRelic && loadout.leftHandForm === 'LH-01',
        hitFlash: false,
        serpentineHistory: isNoble ? serpHistory : undefined,
      });

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [dragon, loadout, previewEnv, showBreath, showRelic, flipPreview]);

  const scale = calculateDragonScale(dragon.level);
  const stomachCap = calculateStomachCapacity(dragon);
  const mass = calculateDragonMass(dragon.body, dragon.color, dragon.level);
  const gearWt = calculateRiderGearWeight(loadout);
  const hexRange = calculateReturnHexRange(dragon, loadout);

  return (
    <div className="fixed inset-0 z-30 flex flex-col w-screen h-screen bg-[#f4ebd0] text-[#1e1b2e] overflow-hidden select-none">
      {/* Top Header */}
      <div className="flex items-center justify-between px-6 py-3.5 vec-bar border-b-4 border-[#18122b]">
        <div>
          <span className="font-display text-xs font-bold text-[#fde047] uppercase block">
            4-Axis Dragon Genetics · Rider Armory · Vector Showcase
          </span>
          <h1 className="font-display text-xl font-bold text-white leading-tight">
            4-Axis Dragon Lab &amp; Sandbox
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onLaunchSandboxSkirmish}
            className="vec-btn vec-btn-emerald px-5 py-2.5 text-sm"
          >
            Test in Arena
          </button>
          <button
            type="button"
            onClick={onClose}
            className="vec-btn vec-btn-gold px-5 py-2.5 text-sm"
          >
            World Map
          </button>
        </div>
      </div>

      {/* 3-Column Lab Workspace */}
      <div className="grid flex-1 grid-cols-12 gap-5 p-5 overflow-y-auto">
        {/* Column 1: Live Vector Preview Stage & Biome/FX Controls */}
        <div className="col-span-4 space-y-4">
          <div className="p-4 vec-panel space-y-3">
            <div className="flex items-center justify-between border-b-2 border-[#e5d5b3] pb-1.5">
              <span className="font-display text-sm font-bold text-[#1e1b2e]">
                Live Vector Stage
              </span>
              <span className="text-xs font-mono font-bold text-[#b45309] tabular-nums">
                Lv.{dragon.level}
              </span>
            </div>
            <div className="vec-stage overflow-hidden">
              <canvas ref={previewCanvasRef} className="w-full h-52 block" />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setShowBreath((v) => !v)}
                className={`vec-btn px-3 py-1 text-xs ${
                  showBreath ? 'vec-btn-gold' : 'vec-btn-slate'
                }`}
              >
                {showBreath ? 'Breath FX: On' : 'Breath FX: Off'}
              </button>
              <button
                type="button"
                onClick={() => setShowRelic((v) => !v)}
                className={`vec-btn px-3 py-1 text-xs ${
                  showRelic ? 'vec-btn-sky' : 'vec-btn-slate'
                }`}
              >
                {showRelic ? 'Relic FX: On' : 'Relic FX: Off'}
              </button>
              <button
                type="button"
                onClick={() => setFlipPreview((v) => !v)}
                className="vec-btn vec-btn-slate px-3 py-1 text-xs"
              >
                Facing: {flipPreview ? 'Left' : 'Right'}
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-[#57534e] block mb-1" htmlFor="preview-env">
                Stage Biome Backdrop
              </label>
              <select
                id="preview-env"
                value={previewEnv}
                onChange={(e) => setPreviewEnv(e.target.value as EnvironmentId)}
                className="w-full p-2 text-xs vec-input"
              >
                {Object.values(ENVIRONMENT_CATALOG).map((env) => (
                  <option key={env.id} value={env.id}>
                    {env.name} ({env.hazardName})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 vec-subpanel">
                <span className="text-[#64748b] text-[11px] font-bold uppercase block">Level / Scale</span>
                <strong className="text-sm font-mono font-bold text-[#b45309] tabular-nums">
                  Lv.{dragon.level} ({scale}x)
                </strong>
              </div>
              <div className="p-2.5 vec-subpanel">
                <span className="text-[#64748b] text-[11px] font-bold uppercase block">Max HP / Mass</span>
                <strong className="text-sm font-mono font-bold text-[#15803d] tabular-nums">
                  {dragon.maxHp} HP · {mass} Mass
                </strong>
              </div>
              <div className="p-2.5 vec-subpanel">
                <span className="text-[#64748b] text-[11px] font-bold uppercase block">Stomach Cap</span>
                <strong className="text-sm font-mono font-bold text-[#9a3412] tabular-nums">
                  {stomachCap} wt (Gear {gearWt}wt)
                </strong>
              </div>
              <div className="p-2.5 vec-subpanel">
                <span className="text-[#64748b] text-[11px] font-bold uppercase block">Flight Range</span>
                <strong className="text-sm font-mono font-bold text-[#0369a1] tabular-nums">
                  {hexRange}h (Ferry {hexRange * 2}h)
                </strong>
              </div>
            </div>
          </div>

          {/* Equipped Rider Armory SVG Preview */}
          <div className="p-4 vec-panel-warm flex items-center justify-around gap-4">
            <div className="flex flex-col items-center gap-1">
              <div className="w-16 h-16 rounded-2xl bg-white border-2 border-[#2d1e3e] flex items-center justify-center">
                <VectorWeaponSvg weapon={loadout.weapon} material={loadout.weaponMaterial} size={50} />
              </div>
              <span className="text-xs font-bold text-[#1e1b2e]">
                {WEAPON_CATALOG[loadout.weapon].name}
              </span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="w-16 h-16 rounded-2xl bg-white border-2 border-[#2d1e3e] flex items-center justify-center">
                <VectorRelicSvg form={loadout.leftHandForm} element={loadout.leftHandElement} size={50} />
              </div>
              <span className="text-xs font-bold text-[#1e1b2e]">
                {loadout.leftHandElement} {LEFT_HAND_CATALOG[loadout.leftHandForm].name}
              </span>
            </div>
          </div>
        </div>

        {/* Column 2: 4-Axis Dragon Matrix */}
        <div className="col-span-4 p-4 vec-panel space-y-3">
          <h2 className="font-display text-base font-bold text-[#1e1b2e] border-b-2 border-[#e5d5b3] pb-1.5">
            4-Axis Dragon Genetics
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-[#57534e] block mb-1" htmlFor="drg-level">
                Growth Level (1 Hatchling 0.65x → 10 Elder 1.65x)
              </label>
              <input
                id="drg-level"
                type="range"
                min={1}
                max={10}
                value={dragon.level}
                onChange={(e) => {
                  const lv = Number(e.target.value);
                  const mHp = calculateDragonMaxHp(dragon.body, lv);
                  onUpdateDragonGenes({ level: lv, maxHp: mHp, hp: mHp });
                }}
                className="w-full accent-[#f59e0b]"
              />
            </div>

            <div>
              <label className="font-bold text-[#57534e] block mb-1" htmlFor="axis-x-body">
                Axis X — Body Chassis (Common Flap vs. Noble Loop)
              </label>
              <select
                id="axis-x-body"
                value={dragon.body}
                onChange={(e) => {
                  const b = e.target.value as BodySlotId;
                  const mHp = calculateDragonMaxHp(b, dragon.level);
                  onUpdateDragonGenes({ body: b, maxHp: mHp, hp: mHp });
                }}
                className="w-full p-2 vec-input"
              >
                {Object.values(BODY_CATALOG).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id}: {b.name} ({b.isNoble ? 'Noble Loop' : 'Common Flap'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-[#57534e] block mb-1" htmlFor="axis-y-color">
                Axis Y — Element, Material &amp; Planar Lineage
              </label>
              <select
                id="axis-y-color"
                value={dragon.color}
                onChange={(e) => onUpdateDragonGenes({ color: e.target.value as ColorSlotId })}
                className="w-full p-2 vec-input"
              >
                {Object.values(COLOR_CATALOG).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}: {c.name} ({c.tier})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-[#57534e] block mb-1" htmlFor="axis-z-head">
                Axis Z — Head Module &amp; Breath Shape
              </label>
              <select
                id="axis-z-head"
                value={dragon.head}
                onChange={(e) => onUpdateDragonGenes({ head: e.target.value as HeadSlotId })}
                className="w-full p-2 vec-input"
              >
                {Object.values(HEAD_CATALOG).map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.id}: {h.name} ({h.breathShape})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-[#57534e] block mb-1" htmlFor="axis-w-prop">
                Axis W — Propulsion (Wings vs. Noble Aura)
              </label>
              <select
                id="axis-w-prop"
                value={dragon.propulsion}
                onChange={(e) =>
                  onUpdateDragonGenes({ propulsion: e.target.value as PropulsionSlotId })
                }
                className="w-full p-2 vec-input"
              >
                {Object.values(PROPULSION_CATALOG).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id}: {p.name} ({p.mode})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 vec-subpanel space-y-1.5">
              <div className="font-display font-bold text-[#9a3412] uppercase">
                Dormant Alleles &amp; Breath Profile
              </div>
              <div className="text-[#334155]">
                Element:{' '}
                <strong className="text-[#b45309]">
                  {getElementDisplayName(dragon.color, dragon.secondaryColor)}
                </strong>{' '}
                · Breath:{' '}
                <strong className="text-[#15803d]">{HEAD_CATALOG[dragon.head].breathShape}</strong>
              </div>
              <div className="text-[#57534e]">
                Dormant Element: <strong className="text-[#1e1b2e]">{COLOR_CATALOG[dragon.dormantColor].name}</strong> · Dormant Prop:{' '}
                <strong className="text-[#1e1b2e]">{PROPULSION_CATALOG[dragon.dormantPropulsion].name}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Column 3: 4-Axis Rider Armory + Physics Tuning */}
        <div className="col-span-4 space-y-4">
          <div className="p-4 vec-panel space-y-3">
            <h2 className="font-display text-base font-bold text-[#1e1b2e] border-b-2 border-[#e5d5b3] pb-1.5">
              4-Axis Rider Armory
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-[#57534e] block mb-1" htmlFor="rider-helm">
                  Axis H — Helmet &amp; Royal Regalia
                </label>
                <select
                  id="rider-helm"
                  value={loadout.helmet}
                  onChange={(e) => onUpdateRiderLoadout({ helmet: e.target.value as HelmetSlotId })}
                  className="w-full p-2 vec-input"
                >
                  {Object.values(HELMET_CATALOG).map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.id}: {h.name} (+{h.poiseBonus} Poise)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#57534e] block mb-1" htmlFor="rider-armour">
                  Axis A — Armour
                </label>
                <select
                  id="rider-armour"
                  value={loadout.armour}
                  onChange={(e) => onUpdateRiderLoadout({ armour: e.target.value as ArmourSlotId })}
                  className="w-full p-2 vec-input"
                >
                  {Object.values(ARMOUR_CATALOG).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id}: {a.name} ({a.baseWeight}wt)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-[#57534e] block mb-1" htmlFor="rider-weapon">
                  Axis WP — Right-Hand Weapon
                </label>
                <select
                  id="rider-weapon"
                  value={loadout.weapon}
                  onChange={(e) => onUpdateRiderLoadout({ weapon: e.target.value as WeaponSlotId })}
                  className="w-full p-2 vec-input"
                >
                  {Object.values(WEAPON_CATALOG).map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.id}: {w.name} (Reach +{w.reachBonus} · Dmg {w.baseDamage})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="rider-lh-form">
                    Axis LH — Left-Hand Relic
                  </label>
                  <select
                    id="rider-lh-form"
                    value={loadout.leftHandForm}
                    onChange={(e) =>
                      onUpdateRiderLoadout({ leftHandForm: e.target.value as LeftHandFormId })
                    }
                    className="w-full p-2 vec-input"
                  >
                    {Object.values(LEFT_HAND_CATALOG).map((lh) => (
                      <option key={lh.id} value={lh.id}>
                        {lh.name} ({lh.focusCost} FO)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#57534e] block mb-1" htmlFor="rider-lh-elem">
                    Magic Gem Element
                  </label>
                  <select
                    id="rider-lh-elem"
                    value={loadout.leftHandElement}
                    onChange={(e) =>
                      onUpdateRiderLoadout({ leftHandElement: e.target.value as GemElement })
                    }
                    className="w-full p-2 vec-input"
                  >
                    {(['Fire', 'Frost', 'Lightning', 'Venom', 'Holy', 'Dark', 'Arcane', 'Ghost'] as const).map(
                      (el) => (
                        <option key={el} value={el}>
                          {formatGemElementLabel(el)}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-[#57534e] block mb-1" htmlFor="rider-mat">
                  Crafting Material Tier
                </label>
                <select
                  id="rider-mat"
                  value={loadout.weaponMaterial}
                  onChange={(e) => {
                    const mat = e.target.value as MaterialSlotId;
                    onUpdateRiderLoadout({
                      helmetMaterial: mat,
                      armourMaterial: mat,
                      weaponMaterial: mat,
                      leftHandMaterial: mat,
                    });
                  }}
                  className="w-full p-2 vec-input"
                >
                  {Object.values(MATERIAL_CATALOG).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id}: {m.name} ({m.weightMultiplier}x Weight · {m.powerMultiplier}x Power)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Flight Physics Tuning */}
          <div className="p-4 vec-panel space-y-3">
            <h2 className="font-display text-base font-bold text-[#1e1b2e] border-b-2 border-[#e5d5b3] pb-1.5">
              Flight Physics Tuning
            </h2>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <label className="font-mono font-bold text-[#334155] tabular-nums" htmlFor="tune-grav">
                  Gravity ({physicsTuning.gravity})
                </label>
                <input
                  id="tune-grav"
                  type="range"
                  min={250}
                  max={750}
                  value={physicsTuning.gravity}
                  onChange={(e) => onUpdatePhysicsTuning({ gravity: Number(e.target.value) })}
                  className="accent-[#f59e0b]"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="font-mono font-bold text-[#334155] tabular-nums" htmlFor="tune-flap">
                  Flap Impulse ({physicsTuning.flapImpulse})
                </label>
                <input
                  id="tune-flap"
                  type="range"
                  min={180}
                  max={420}
                  value={physicsTuning.flapImpulse}
                  onChange={(e) => onUpdatePhysicsTuning({ flapImpulse: Number(e.target.value) })}
                  className="accent-[#f59e0b]"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="font-mono font-bold text-[#334155] tabular-nums" htmlFor="tune-loop">
                  Noble Loop ({physicsTuning.nobleLoopSpeed})
                </label>
                <input
                  id="tune-loop"
                  type="range"
                  min={150}
                  max={360}
                  value={physicsTuning.nobleLoopSpeed}
                  onChange={(e) =>
                    onUpdatePhysicsTuning({ nobleLoopSpeed: Number(e.target.value) })
                  }
                  className="accent-[#f59e0b]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
