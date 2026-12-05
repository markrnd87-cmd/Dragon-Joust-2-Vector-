/**
 * Dragon Joust 2 : Vector — Illustrated SVG Title Screen
 * Crisp Plants vs. Zombies / Angry Birds styled sunlit fantasy panorama
 * with two animated VectorDragonSvg combatants clashing mid-air.
 */

import React, { useEffect } from 'react';
import { DragonEntity, RiderLoadout } from '../game/types';
import { VectorDragonSvg } from '../game/vectorArt/VectorSprites';

interface TitleScreenProps {
  onStartGame: () => void;
  onStartInfiniteMode: () => void;
}

const HERO_PREVIEW_DRAGON: Pick<
  DragonEntity,
  'body' | 'color' | 'secondaryColor' | 'head' | 'propulsion' | 'level'
> = {
  body: 'X-C02',
  color: 'Y-C01',
  head: 'Z-01',
  propulsion: 'W-W01',
  level: 5,
};

const HERO_PREVIEW_LOADOUT: RiderLoadout = {
  helmet: 'H-04',
  helmetMaterial: 'MAT-03',
  equippedCrownId: null,
  armour: 'A-03',
  armourMaterial: 'MAT-03',
  weapon: 'WP-01',
  weaponMaterial: 'MAT-03',
  leftHandForm: 'LH-01',
  leftHandElement: 'Fire',
  leftHandMaterial: 'MAT-03',
};

const RIVAL_PREVIEW_DRAGON: Pick<
  DragonEntity,
  'body' | 'color' | 'secondaryColor' | 'head' | 'propulsion' | 'level'
> = {
  body: 'X-N01',
  color: 'Y-R02',
  secondaryColor: 'Y-P02',
  head: 'Z-03',
  propulsion: 'W-P02',
  level: 7,
};

const RIVAL_PREVIEW_LOADOUT: RiderLoadout = {
  helmet: 'H-03',
  helmetMaterial: 'MAT-02',
  equippedCrownId: null,
  armour: 'A-03',
  armourMaterial: 'MAT-02',
  weapon: 'WP-03',
  weaponMaterial: 'MAT-02',
  leftHandForm: 'LH-02',
  leftHandElement: 'Dark',
  leftHandMaterial: 'MAT-02',
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartGame,
  onStartInfiniteMode,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStartGame();
      } else if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        onStartInfiniteMode();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onStartGame, onStartInfiniteMode]);

  return (
    <div className="relative flex flex-col w-screen h-screen overflow-hidden select-none bg-[#182238]">
      {/* Full-Bleed Illustrated Vector Panorama */}
      <div
        onClick={onStartGame}
        className="relative flex-1 w-full overflow-hidden cursor-pointer"
        title="Click or press Enter to start Campaign"
      >
        {/* Crisp Vector Sky, Mountains, Volcano, Castle & Grazing Sheep Backdrop */}
        <svg
          viewBox="0 0 1440 820"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="titleSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e6fd9" />
              <stop offset="48%" stopColor="#5ab9ff" />
              <stop offset="82%" stopColor="#fde68a" />
              <stop offset="100%" stopColor="#fdba74" />
            </linearGradient>
            <radialGradient id="titleSun" cx="50%" cy="46%" r="42%">
              <stop offset="0%" stopColor="#fffbeb" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#fde047" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#fde047" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="farHill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
            <linearGradient id="midHill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4ade80" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
            <linearGradient id="foreHill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#65d43d" />
              <stop offset="100%" stopColor="#166534" />
            </linearGradient>
            <linearGradient id="fireArc" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#fffbeb" />
              <stop offset="45%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
            <linearGradient id="shadowArc" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="#f5d0fe" />
              <stop offset="45%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#4c1d95" />
            </linearGradient>
          </defs>

          {/* Sunlit Sky & Sunburst */}
          <rect x="0" y="0" width="1440" height="820" fill="url(#titleSky)" />
          <circle cx="720" cy="390" r="360" fill="url(#titleSun)" />

          {/* Sun Rays */}
          <g opacity="0.18" fill="#fffbeb">
            <polygon points="720,390 420,-40 560,-40" />
            <polygon points="720,390 880,-40 1020,-40" />
            <polygon points="720,390 1320,40 1480,180" />
            <polygon points="720,390 -40,180 120,40" />
            <polygon points="720,390 660,-40 780,-40" />
          </g>

          {/* Puffy Storybook Clouds */}
          <g fill="#ffffff" stroke="#cbd5e1" strokeWidth="3" opacity="0.94">
            <g className="vec-float">
              <circle cx="195" cy="145" r="42" />
              <circle cx="245" cy="130" r="52" />
              <circle cx="302" cy="148" r="38" />
              <rect x="190" y="146" width="115" height="38" rx="18" stroke="none" />
            </g>
            <g className="vec-bob">
              <circle cx="1135" cy="138" r="40" />
              <circle cx="1188" cy="122" r="52" />
              <circle cx="1245" cy="140" r="38" />
              <rect x="1130" y="138" width="118" height="36" rx="18" stroke="none" />
            </g>
            <g opacity="0.82">
              <circle cx="520" cy="110" r="24" />
              <circle cx="552" cy="102" r="30" />
              <circle cx="584" cy="112" r="22" />
            </g>
            <g opacity="0.82">
              <circle cx="885" cy="108" r="24" />
              <circle cx="918" cy="98" r="32" />
              <circle cx="950" cy="110" r="22" />
            </g>
          </g>

          {/* Distant Blue Mountain Range */}
          <path
            d="M -20 620 L 140 390 L 290 520 L 470 360 L 660 530 L 840 385 L 1030 515 L 1220 355 L 1460 560 L 1460 820 L -20 820 Z"
            fill="url(#farHill)"
            stroke="#1e3a8a"
            strokeWidth="4"
            strokeLinejoin="round"
            opacity="0.72"
          />

          {/* Left Cartoon Volcano with Lava Glow */}
          <g stroke="#291528" strokeWidth="4.5" strokeLinejoin="round">
            <path d="M -10 690 L 128 380 L 204 380 L 345 690 Z" fill="#57534e" />
            <path d="M 128 380 L 152 440 L 168 415 L 185 450 L 204 380 Z" fill="#f97316" />
            <ellipse cx="166" cy="380" rx="38" ry="11" fill="#facc15" />
            {/* Puffy Volcano Smoke */}
            <circle cx="160" cy="336" r="22" fill="#e2e8f0" opacity="0.72" stroke="none" />
            <circle cx="184" cy="298" r="28" fill="#cbd5e1" opacity="0.62" stroke="none" />
          </g>

          {/* Right Storybook Castle on Cliff */}
          <g transform="translate(1155, 360)" stroke="#1b1428" strokeWidth="4" strokeLinejoin="round">
            <rect x="28" y="88" width="124" height="110" rx="4" fill="#e7e5e4" />
            <rect x="10" y="64" width="38" height="134" rx="4" fill="#d6d3d1" />
            <rect x="132" y="64" width="38" height="134" rx="4" fill="#d6d3d1" />
            <rect x="64" y="34" width="52" height="164" rx="4" fill="#f5f5f4" />
            <polygon points="2,66 29,22 56,66" fill="#e11d48" />
            <polygon points="124,66 151,22 178,66" fill="#e11d48" />
            <polygon points="56,36 90,-14 124,36" fill="#facc15" />
            <path d="M 74 198 L 74 156 A 16 16 0 0 1 106 156 L 106 198 Z" fill="#3b1806" />
            <line x1="90" y1="-14" x2="90" y2="-36" stroke="#1b1428" strokeWidth="4" />
            <polygon points="90,-36 126,-26 90,-16" fill="#facc15" />
          </g>

          {/* Mid Rolling Meadow Hills */}
          <path
            d="M -20 675 Q 310 535 660 635 T 1460 585 L 1460 820 L -20 820 Z"
            fill="url(#midHill)"
            stroke="#14532d"
            strokeWidth="5"
          />

          {/* Foreground Sunlit Green Meadow Cliffs */}
          <path
            d="M -20 630 Q 220 585 450 670 Q 720 750 1010 665 Q 1240 595 1460 645 L 1460 820 L -20 820 Z"
            fill="url(#foreHill)"
            stroke="#14532d"
            strokeWidth="5.5"
          />

          {/* Grazing Storybook Sheep on Left Meadow */}
          {[
            { x: 148, y: 658, scale: 0.92 },
            { x: 245, y: 690, scale: 1.04 },
            { x: 332, y: 668, scale: 0.84 },
            { x: 1185, y: 678, scale: 0.95 },
          ].map((sh, idx) => (
            <g
              key={idx}
              transform={`translate(${sh.x}, ${sh.y}) scale(${sh.scale})`}
              stroke="#1c1917"
              strokeWidth="3.2"
              strokeLinejoin="round"
            >
              <line x1="-10" y1="12" x2="-12" y2="25" strokeWidth="4.5" />
              <line x1="8" y1="12" x2="10" y2="25" strokeWidth="4.5" />
              <circle cx="-11" cy="2" r="11" fill="#ffffff" />
              <circle cx="0" cy="-4" r="13" fill="#ffffff" />
              <circle cx="11" cy="2" r="11" fill="#ffffff" />
              <ellipse cx="0" cy="3" rx="14" ry="10" fill="#ffffff" stroke="none" />
              <ellipse cx="20" cy="4" rx="9" ry="7" fill="#44403c" />
              <circle cx="22.5" cy="2.5" r="2.6" fill="#ffffff" stroke="none" />
              <circle cx="23.5" cy="2.5" r="1.2" fill="#0f172a" stroke="none" />
            </g>
          ))}

          {/* Mid-Air Elemental Breath Clash Arcs & Golden Impact Starburst */}
          <g>
            {/* Left Fire Breath Ribbon */}
            <path
              d="M 480 418 Q 600 375 712 412 Q 605 442 480 432 Z"
              fill="url(#fireArc)"
              stroke="#7c2d12"
              strokeWidth="4"
              strokeLinejoin="round"
              opacity="0.92"
            />
            {/* Right Shadow Breath Ribbon */}
            <path
              d="M 960 412 Q 842 372 728 412 Q 838 442 960 426 Z"
              fill="url(#shadowArc)"
              stroke="#2e1065"
              strokeWidth="4"
              strokeLinejoin="round"
              opacity="0.92"
            />
            {/* Center Starburst Clash */}
            <g className="vec-bob" style={{ transformOrigin: '720px 410px' }}>
              <polygon
                points="720,342 738,386 786,374 752,410 788,448 738,434 720,478 702,434 652,448 688,410 654,374 702,386"
                fill="#fef08a"
                stroke="#713f12"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <circle cx="720" cy="410" r="20" fill="#ffffff" />
            </g>
          </g>
        </svg>

        {/* Left & Right Heroic Vector Dragon Combatants */}
        <div className="absolute inset-0 pointer-events-none flex items-center justify-between px-4 md:px-14 lg:px-24 pb-12">
          <div className="vec-float w-[210px] sm:w-[270px] md:w-[340px] lg:w-[390px] drop-shadow-[0_14px_18px_rgba(24,18,43,0.42)]">
            <VectorDragonSvg
              dragon={HERO_PREVIEW_DRAGON}
              loadout={HERO_PREVIEW_LOADOUT}
              width={390}
              height={325}
              className="w-full h-auto"
            />
          </div>

          <div className="vec-float w-[210px] sm:w-[270px] md:w-[340px] lg:w-[390px] drop-shadow-[0_14px_18px_rgba(24,18,43,0.42)]">
            <VectorDragonSvg
              dragon={RIVAL_PREVIEW_DRAGON}
              loadout={RIVAL_PREVIEW_LOADOUT}
              width={390}
              height={325}
              flipX
              className="w-full h-auto"
            />
          </div>
        </div>

        {/* Center Crest Emblem & Tactile Action Deck */}
        <div className="relative z-10 flex flex-col items-center justify-between h-full py-7 sm:py-10 px-4">
          {/* Storybook Illustrated Logo Crest */}
          <div className="flex flex-col items-center text-center mt-1">
            {/* Sovereign Golden Crown Crest */}
            <svg
              width="78"
              height="48"
              viewBox="0 0 84 52"
              className="mb-1 drop-shadow-[0_4px_0_rgba(45,30,62,0.75)] vec-bob"
              aria-hidden="true"
            >
              <polygon
                points="10,44 6,16 26,28 42,6 58,28 78,16 74,44"
                fill="#facc15"
                stroke="#3b1806"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <rect
                x="10"
                y="38"
                width="64"
                height="9"
                rx="4"
                fill="#eab308"
                stroke="#3b1806"
                strokeWidth="3.5"
              />
              <circle cx="42" cy="31" r="5" fill="#e11d48" stroke="#3b1806" strokeWidth="2.5" />
              <circle cx="24" cy="33" r="4" fill="#38bdf8" stroke="#3b1806" strokeWidth="2.2" />
              <circle cx="60" cy="33" r="4" fill="#22c55e" stroke="#3b1806" strokeWidth="2.2" />
            </svg>

            <h1
              className="font-display font-bold tracking-tight text-5xl sm:text-6xl md:text-7xl leading-none text-[#fff7d6]"
              style={{
                WebkitTextStroke: '3px #2d1e3e',
                paintOrder: 'stroke fill',
                textShadow: '0 6px 0 #2d1e3e, 0 12px 24px rgba(24,18,43,0.45)',
              }}
            >
              DRAGON JOUST
            </h1>

            <div className="mt-2.5 px-5 py-1 rounded-xl bg-[#2d1e3e] border-2 border-[#facc15] shadow-[0_4px_0_#181024]">
              <span className="font-display font-semibold text-sm sm:text-base tracking-wide text-[#fde047]">
                Sovereign Airbases · Dragon Genetics · Aerial Jousting
              </span>
            </div>
          </div>

          {/* Primary Play CTAs */}
          <div className="flex flex-col items-center gap-3.5 mb-4">
            <div className="flex flex-wrap items-center justify-center gap-4">
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onStartGame();
                }}
                className="vec-btn vec-btn-gold px-8 py-3.5 text-lg sm:text-xl min-w-[230px]"
              >
                Play Campaign
              </button>

              <button
                type="button"
                data-testid="start-infinite-dragons-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onStartInfiniteMode();
                }}
                className="vec-btn vec-btn-crimson px-7 py-3.5 text-lg sm:text-xl min-w-[230px]"
                title="Endless 4-wave dragon gauntlets across rotating biomes; respawn on a new random dragon whenever you fall"
              >
                Infinite Dragons
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Crisp Control Footer Bar */}
      <footer className="relative z-20 flex flex-wrap items-center justify-between gap-4 px-5 py-2.5 vec-bar border-t-3 border-b-0">
        <div className="flex items-center gap-3">
          <span className="font-display font-bold text-sm text-[#fde047] whitespace-nowrap">
            DRAGON JOUST 2 : VECTOR
          </span>
        </div>

        <div className="text-xs sm:text-sm font-semibold text-[#e2e8f0] tracking-wide whitespace-nowrap overflow-x-auto">
          WASD Move/Flap · F Breath · S/E Gulp · C Bow/Hammer · Shift Relic · Q Drop/Nova · Enter Start
        </div>
      </footer>
    </div>
  );
};
