# Dragon Joust 2 : Vector

> **Post-SNES 32-bit JRPG aerial dragon-jousting, 4-axis Mendelian dragon genetics, biological stomach-cargo logistics, side-scrolling egg heists, and dynastic hex-map warfare.**

**Dragon Joust 2 : Vector** pairs **Post-SNES 32-bit Japanese RPG** hand-inked character art (*Chrono Trigger*, *Final Fantasy Tactics*, *King God Castle* aesthetic: dark sepia-indigo ink outlines, warm painterly cel-shading, expressive heroic proportions) with a 2× high-DPI 60fps HTML5 Canvas 2D combat engine (`jrpgSpriteEngine.ts`, `vectorDragonCanvas.ts`, and `vectorArenaEffects.ts`) and scalable UI sprite library (`VectorSprites.tsx`), while preserving 100% of the deep RPG world-building, genetics, and dynastic warfare systems.

---

## Table of Contents

- [Core Features](#core-features)
- [Game Modes](#game-modes)
- [4-Axis Dragon Genetics Matrix](#4-axis-dragon-genetics-matrix)
- [4-Axis Rider Armory & Metallurgy](#4-axis-rider-armory--metallurgy)
- [Egg-Stealing POI & Flappy Escape Gauntlet](#egg-stealing-poi--flappy-escape-gauntlet)
- [Biome Environments & Planar Escalation](#biome-environments--planar-escalation)
- [Strategic Hex World & 3-Tab Lair Command](#strategic-hex-world--3-tab-lair-command)
- [Arena Controls](#arena-controls)
- [Sprite Catalog & Visual Reference (Post-SNES JRPG + Vector)](#sprite-catalog--visual-reference-post-snes-jrpg--vector)
- [Project Architecture](#project-architecture)
- [Getting Started & Scripts](#getting-started--scripts)
- [Automated Test Suite](#automated-test-suite)
- [Tech Stack & License](#tech-stack--license)

---

## Core Features

- **Post-SNES JRPG Art Overhaul & Real-Time Element Shader Engine:**
  - Transparent hand-inked 32-bit JRPG sprites (`public/sprites/jrpg/`) covering all **8 Dragon Body Chassis** (`X-C01`–`X-C04`, `X-N01`–`X-N04`), all **14 Elemental Dragon Coats** (`Y-C01`–`Y-P02`), and the **Mounted *FFT*-Style Dragon Knight + 4 Metallurgy Tiers** (`MAT-01`–`MAT-04`).
  - Real-time Canvas 2D offscreen shader & hit-flash cache (`src/game/vectorArt/jrpgSpriteEngine.ts`) applies scale-preserving elemental palettes across any Body × Element combination at 60fps without muddying hand-inked outlines or metallic rider armor.
  - Dynamic flight squash-and-stretch, wing-beat bobbing, elemental propulsion wakes for Noble dragons, and crisp vector breath/relic/combat VFX layered seamlessly over the painted sprites.
- **Real-Time Aerial Jousting Arena (`2400×1360` 2× High-DPI Vector Canvas):**
  - **Dual Flight Kinematics:** Classic **Flap-and-Glide** physics for Common winged dragons (`X-C01`–`X-C04`) and **360° Serpentine Loop** path-following (Snake.io-style 14-joint continuous tapered dragon ribbon with pitch-aligned saddle riders) for wingless Noble dragons (`X-N01`–`X-N04`).
  - **Species-Specific Anatomy & Signature Attacks:**
    - **Drake (`X-C01`):** Heavy armored wedge torso, 2 thick hind legs, compact armored pinion wings, and spiked club-axe tail; dive-smashes cracked ledges.
    - **Dragon (`X-C02`):** Classic 4-legged royal quadruped with sculpted chest, broad royal wings, and arrow-spade tail; balanced all-rounder.
    - **Wyvern (`X-C03`):** Lean raptor fuselage, 2 hind legs, wide swept wing-arms, and a long venomous barbed tail that auto-lashes enemies behind it (`evaluateWyvernStingerAttack`).
    - **Rampant (`X-C04`):** Rears upright on 2 hind legs with tall heraldic mantle wings; auto-slashes enemies ahead with raised front claws (`evaluateRampantClawAttack`).
  - **Hitbox-Locked Vector Breath Weapons & Left-Hand Elemental Relics:** Wide elemental cones (`Z-01`), screen-wrapping piercing beams (`Z-02`), arcing mortar bombs (`Z-03`), lingering billowing clouds (`Z-04`), ward shields (`LH-01`), 3 orbiting orbs (`LH-02`), vertical sky-to-floor staff pillars (`LH-03`), and screen-wrapping javelins (`LH-04`).
  - **Active Right-Hand Weapons:** Tournament Sky-Lance (`WP-01`), auto-aiming ballistic **Warbow (`WP-02`)** whose arrows arc under gravity and biome crosswinds, 360°-spinning boomerang **Warhammer (`WP-03`)**, and sweeping **Broadsword (`WP-04`)**.
- **Biological Stomach-Cargo Logistics & Interactive Arena Pickups:**
  - Instant single-button gulp (`[E]` / `[S]` / `[ArrowDown]`) swallows Floating Crowns, Dragon Eggs, Defending Royals, Magic Gems, Live Wool Sheep, Roast Lamb, Metals, Intact Dragon Bones, or stunned Monster Eggs directly into your dragon's stomach capacity.
  - **Jettisoned Gem Energy Novas (`[Q]`):** Swallowing a Magic Gem (`GEM-01`–`GEM-08`) and dropping it mid-joust arms an elemental **Energy Nova** that detonates on impact or fuse expiry.
  - **Live Wool Sheep & Roast Lamb:** Sheep wander and hop across arena ledges; Fire or Lightning breath roasts them on the spot into steaming **Roast Lamb** that heals `+35% HP` and `+25 Focus` when eaten.
  - **Castle Royal Families & Golden Magic Royal Shield:** Every castle houses a 4-member Royal Family (King, Queen, Prince, Princess). When a defending royal takes damage in the arena, a **Golden Magic Royal Shield bubble** activates around them so they survive to be swallowed and carried home for dragon feasts (`+450–650 XP`), ransom, regalia stripping, or forced dynastic weddings.

---

## Game Modes

1. **Sovereign Hex Campaign:**
   - Conquer Castles, claim Two-Key Sovereign Crowns, raid **Egg-Stealing Nest POIs (`POI-09`)**, breed 4-axis Noble and Catalyst-Mutated dragons across the 3-Tab Lair Dashboard, and open planar gates to **Heaven** and **Hell**.
2. **Infinite Dragons (Endless Joust Mode — `src/game/infiniteDragons.ts`):**
   - Launch straight into endless aerial combat on a randomly generated 4-axis dragon & rider (`P6`-compliant), battle through 4-wave gauntlets across rotating biomes, reroll your mount anytime with `[R]`, and automatically respawn on a fresh random dragon if defeated.
3. **4-Axis Dragon Lab (`MatrixInspector.tsx`):**
   - Live vector sandbox to inspect and test any combination of Body, Element, Secondary Tiger-Stripe Color, Head, Propulsion, Rider Armory, Breath/Relic FX, and physics sliders, with one-click **Test in Arena** skirmishes.

---

## 4-Axis Dragon Genetics Matrix

Dragons are defined by four independent genetic axes (active + dormant alleles) and grow dynamically from Level 1 to Level 10 (`Scale(L) = 0.65 + 0.11 × (L - 1)`):

| Axis | Code | Variants | Role |
|---|---|---|---|
| **Axis X — Body Chassis** | `X-C01`–`X-C04`<br>`X-N01`–`X-N04` | **Common (Flap):** Drake, Dragon, Wyvern, Rampant<br>**Noble (360° Loop):** East (Asian Lung), South (Sea Dragon), West (Feathered Serpent), North (Thick Linnorm) | Governs leg count, wing silhouette, mass, stomach capacity, hex range, anatomical claw/stinger attacks, and Flap vs. Serpentine Loop physics. |
| **Axis Y — Element & Coat** | `Y-C01`–`Y-C04`<br>`Y-R01`–`Y-R04`<br>`Y-M01`–`Y-M04`<br>`Y-P01`–`Y-P02` | **Common:** Fire, Ice, Lightning, Acid<br>**Rare:** Holy, Dark, Arcane, Ghost<br>**Mythic:** Skeleton, Star Void, Metal, Dual-Element (Tiger Stripe)<br>**Planar:** Angel, Demon | Sets breath element, vector coat gradient & markings, elemental immunity/weakness profile, and Mendelian + Catalyst breeding paths. |
| **Axis Z — Head Geometry** | `Z-01`–`Z-04` | **Horned** (Cone), **Frilled** (Beam), **Heavy Maw** (Mortar Orb), **Armored Crest** (Lingering Cloud) | Controls breath weapon hitbox geometry, range, and stomach bonus (`Z-03` Heavy Maw grants `+6 wt`). |
| **Axis W — Propulsion** | `W-W01`–`W-W04`<br>`W-A01`–`W-A04`<br>`W-P01`–`W-P02` | **Wings:** Bat, Feather, Spiked, Blade<br>**Noble Auras:** Cloud Mist, Sea Water, Wind Plume, Rime / Ash<br>**Planar Overrides:** Angelic, Demonic | Governs flap lift, turn rate, hex range bonus, and wing/aura vector rendering. |

---

## 4-Axis Rider Armory & Metallurgy

| Slot | Options | Highlights |
|---|---|---|
| **Right-Hand Weapon (`WP`)** | `WP-01` Sky-Lance · `WP-02` Warbow · `WP-03` Warhammer · `WP-04` Twin Sabres | Lance joust reach, auto-aiming ballistic Warbow arrows (`WP-02`), 360° spin + homing boomerang Warhammer (`WP-03`), and high-speed clash criticals (`WP-04`). |
| **Left-Hand Relic (`LH`)** | `LH-01` Ward Shield · `LH-02` Orbiting Orbs · `LH-03` Vertical Staff · `LH-04` Wrapping Javelin | Powered by Rider Focus (`20 Focus`); infused with any of the 8 Magic Gems (`GEM-01`–`GEM-08`). |
| **Armour (`A`) & Helmet (`H`)** | `A-01`–`A-04` · `H-01`–`H-04` + Royal Regalia & Sovereign Crowns (`H-REG-01`–`H-REG-03`) | Modifies Poise, damage mitigation, Focus gain on hit (`A-04` Runic Mantle), and Two-Key Castle taxation. |
| **Metallurgy (`MAT`)** | `MAT-01` Bronze · `MAT-02` Silver · `MAT-03` Gold · `MAT-04` Dragon Bone | Scales gear weight and power multiplier; Gold conducts Lightning (`SUPER_STUN`), while Dragon Bone insulates against Lightning and Acid. |

---

## Egg-Stealing POI & Flappy Escape Gauntlet

Raiding an **Egg-Stealing Nest POI (`POI-09`, `src/game/eggStealing.ts`)** triggers a two-phase encounter tailored to all 8 biome environments:

1. **Phase 1 — The Dragon Nest:** Infiltrate the nest ledges where a prized **Dragon Egg** rests under the watch of a territorial **Mother Dragon**. Slay the Mother first for an unopposed escape, or gulp the egg (`[E]`) immediately to trigger the heist.
2. **Phase 2 — Flappy-Style Side-Scroll Escape:** Snatching the egg transforms the arena into a right-to-left scrolling obstacle gauntlet of biome pillars (`drawVectorEscapeGate`). If the Mother Dragon is still alive, she chases you through the gaps, breathing elemental blasts until you clear the required escape distance!

| Egg Rarity | Escape Distance | Mother Level | Incubation | Bonus XP |
|---|---|---|---|---|
| **Common** | `180m` (`1800px`) | Lv. 3 | 2 Turns | `+55 XP` |
| **Rare** | `280m` (`2800px`) | Lv. 4 | 3 Turns | `+90 XP` |
| **Mythic** | `400m` (`4000px`) | Lv. 6 | 4 Turns | `+140 XP` |
| **Planar** | `520m` (`5200px`) | Lv. 7 | 4 Turns | `+200 XP` |

---

## Biome Environments & Planar Escalation

| ID | Biome | Vector Backdrop, Ledges & Floor Hazard |
|---|---|---|
| `ENV-01` | **Volcanic Caldera** | Crimson-orange magma sky, basalt ledges, bubbling molten lava floor (`M-B01` Magma Phoenix). |
| `ENV-02` | **Alpine Glacier** | Crisp glacier sky, low-friction ice ledges, freezing rime hazard floor (`M-B02` Frost Roc). |
| `ENV-03` | **Storm Peaks** | Indigo thunderhead sky, strong crosswind gusts, electrified storm floor (`M-B03` Storm Thunderbird). |
| `ENV-04` | **Acid Canopy & Marsh** | Emerald canopy sky, mossy bough ledges, corrosive venom bog floor (`M-B04` Blight Wyrm). |
| `ENV-05` | **Pastoral Heartland** | Sunlit meadow hills, safe grassy turf floor, wandering wool sheep (`M-B05` Golden Griffin). |
| `ENV-06` | **Dragon Graveyard** | Spectral teal dusk, ossuary bone ledges, ghostly mist floor (`M-B06` Lich Dracolisk). |
| `ENV-P01` | **Celestial Spire (Heaven)** | Radiant golden clouds, marble sanctuary ledges, Top-4 Angelic garrison led by **Dragon God** (`M-B07` Ophanim). |
| `ENV-P02` | **Brimstone Abyss (Hell)** | Hellfire crimson sky, obsidian spires, Top-4 Demonic garrison led by **Draco Diablo** (`M-B08` Pit Fiend). |

---

## Strategic Hex World & 3-Tab Lair Command

The **World Hex Map (`WorldHexMap.tsx` + `WorldHexCanvas.tsx`)** renders an illustrated multi-plane hex board (**Mortal Realm**, **Heaven**, and **Hell**) with smooth vector hex tiles, orbiting garrison dragons, cross-map flying dragon sortie animations, return/2× ferry range rings, and the **3-Tab Lair Command (`LairDashboard.tsx`)**:

1. **Tab 1 — Garrison Slots, Wingman Monsters & 2× Ferry Rebasing:** Order up to 4 garrison dragons into Waves 1–4, assign captured monster wingmen (`P13`), regurgitate or digest stomach cargo, and launch 2× range one-way ferry flights between owned Lairs and Castles.
2. **Tab 2 — Dragon Breeding, 4-Axis Genetics & Crypt Necromancy:** Live Mendelian & Catalyst inheritance calculator (`computeBreedingGeneticsOdds`), pre-breeding Gem/Ingot catalyst feeding, hatchery egg incubation, and Crypt bone reanimation.
3. **Tab 3 — Dynasty Court, Hostage Dungeon, Dual Armory Forge & Treasury Hoard:** Manage royal captives (Feast for `+450–650 XP`, Ransom, Strip Regalia, Forced Wedding), bond Royals 1:1 to dragons (`P9`), forge Right-Hand Weapons/Armour/Helmets and Left-Hand Elemental Relics, and inspect every coin, ingot, gem, bone, and crown in your treasury.

---

## Arena Controls

| Action | Keyboard | Touch / Mouse HUD |
|---|---|---|
| **Steer Left / Right** (Common) or **Turn CCW / CW** (Noble) | `A` / `D` or `←` / `→` | On-screen controls |
| **Flap Wings** (Common) or **Climb / Boost** (Noble) | `W`, `↑`, or `Space` | `Flap` button |
| **Gulp Loot / Snatch Egg / Claim Floating Crown** | `E`, `S`, or `↓` | `Gulp` button |
| **Fire Breath Weapon** | `F` or `K` | `Breath` button |
| **Cast Left-Hand Elemental Relic** | `Shift` or `J` | `Relic` button |
| **Jettison Stomach Cargo / Arm Gem Energy Nova** | `Q` | `Drop` button |
| **Reroll Random Mount** *(Infinite Dragons Mode)* | `R` | `[R] New Dragon` button |
| **Pause / Resume** | `Esc` or `P` | `Pause` button |

---

## Sprite Catalog & Visual Reference (Post-SNES JRPG + Vector)

The **Dragon Bodies, Elemental Coats, and Mounted Dragon Knight** sprites below (`docs/sprites/*.png`, Milestone 1) are rendered in the **Post-SNES 32-bit JRPG** style (*Chrono Trigger* / *Final Fantasy Tactics* / *King God Castle*) and served at runtime from `public/sprites/jrpg/`. Remaining reference categories (`docs/sprites/*.svg`) are generated from `src/game/vectorArt/VectorSprites.tsx` via `npm run export:sprites` and are queued for upcoming JRPG art waves.

### 1. Axis X — Common Winged Dragon Bodies (`X-C01`–`X-C04`)

| Preview | ID & Name | Legs & Stance | Wing Archetype | Signature Combat Trait |
|---|---|---|---|---|
| ![X-C01 Drake](docs/sprites/body-X-C01.png) | `X-C01` **Drake** | **2 thick hind legs** (stocky bipedal) | `ARMORED_PINION` | Heavy knockback resistance; dive-smashes cracked ledges. |
| ![X-C02 Dragon](docs/sprites/body-X-C02.png) | `X-C02` **Dragon** | **4 grounded legs** (classic quadruped) | `ROYAL_BROAD_BAT` | Balanced all-rounder with clean climb-to-dive recovery. |
| ![X-C03 Wyvern](docs/sprites/body-X-C03.png) | `X-C03` **Wyvern** | **2 hind legs** + **long barbed stinger tail** | `SWEPT_WING_ARM` | Highest Common agility & hex range; auto-lashes enemies behind with its venomous tail stinger. |
| ![X-C04 Rampant](docs/sprites/body-X-C04.png) | `X-C04` **Rampant** | **Rearing upright on 2 hind legs** + raised foreclaws | `HERALDIC_MANTLE` | Elevated posture; auto-rakes opponents ahead with a front-leg claw slash. |

### 2. Axis X — Wingless Noble Serpentine Dragon Bodies (`X-N01`–`X-N04`)

| `X-N01` East (Asian Lung) | `X-N02` South (Sea Dragon) | `X-N03` West (Feathered Serpent) | `X-N04` North (Thick Linnorm) |
|---|---|---|---|
| ![X-N01 East Lung](docs/sprites/body-X-N01.png) | ![X-N02 South Sea Dragon](docs/sprites/body-X-N02.png) | ![X-N03 West Feathered Serpent](docs/sprites/body-X-N03.png) | ![X-N04 North Thick Linnorm](docs/sprites/body-X-N04.png) |
| Tightest 360° loop turn radius · whiskers, mane tufts & 4 clawed legs | Low dive drag · dorsal sail-fin webbing, paddle flippers & crescent tail fluke | Highest loop top speed · Quetzalcoatl feather-fan collar & geometric tail plume | Heaviest Noble hauler · thick armored scutes, heavy forelegs & tail-axe blade |

### 3. Axis Y — All 14 Dragon Element, Material & Planar Lineages (`Y-C01`–`Y-P02`)

| Common Tier (`Y-C01`–`Y-C04`) | | | |
|---|---|---|---|
| ![Y-C01 Fire](docs/sprites/color-Y-C01.png)<br>`Y-C01` **Fire** *(Crimson)* | ![Y-C02 Ice](docs/sprites/color-Y-C02.png)<br>`Y-C02` **Ice** *(Glacier Cyan)* | ![Y-C03 Lightning](docs/sprites/color-Y-C03.png)<br>`Y-C03` **Lightning** *(Storm Gold/Blue)* | ![Y-C04 Acid](docs/sprites/color-Y-C04.png)<br>`Y-C04` **Acid** *(Blight Lime)* |

| Rare Tier (`Y-R01`–`Y-R04`) | | | |
|---|---|---|---|
| ![Y-R01 Holy](docs/sprites/color-Y-R01.png)<br>`Y-R01` **Holy** *(Sun-Gold)* | ![Y-R02 Dark](docs/sprites/color-Y-R02.png)<br>`Y-R02` **Dark** *(Umbral Pitch)* | ![Y-R03 Arcane](docs/sprites/color-Y-R03.png)<br>`Y-R03` **Arcane** *(Aether Magenta)* | ![Y-R04 Ghost](docs/sprites/color-Y-R04.png)<br>`Y-R04` **Ghost** *(Spectral Mint)* |

| Mythic Tier (`Y-M01`–`Y-M04`) | | | |
|---|---|---|---|
| ![Y-M01 Skeleton](docs/sprites/color-Y-M01.png)<br>`Y-M01` **Skeleton** *(Bone Ribs)* | ![Y-M02 Star Void](docs/sprites/color-Y-M02.png)<br>`Y-M02` **Star Void** *(Cosmic Starfield)* | ![Y-M03 Metal](docs/sprites/color-Y-M03.png)<br>`Y-M03` **Metal** *(Chrome-Steel)* | ![Y-M04 Dual-Element](docs/sprites/color-Y-M04.png)<br>`Y-M04` **Dual-Element** *(Tiger Stripe)* |

| Planar Tier (`Y-P01`–`Y-P02`) | |
|---|---|
| ![Y-P01 Angel](docs/sprites/color-Y-P01.png)<br>`Y-P01` **Angel** *(Alabaster + Celestial Halo)* | ![Y-P02 Demon](docs/sprites/color-Y-P02.png)<br>`Y-P02` **Demon** *(Obsidian Magma Cracks)* |

### 4. Axis Z — Dragon Heads & Breath Shapes (`Z-01`–`Z-04`)

| `Z-01` Horned (Cone Breath) | `Z-02` Frilled (Piercing Beam) | `Z-03` Heavy Maw (Mortar Orb) | `Z-04` Armored Crest (Cloud) |
|---|---|---|---|
| ![Z-01 Horned](docs/sprites/head-Z-01.svg) | ![Z-02 Frilled](docs/sprites/head-Z-02.svg) | ![Z-03 Heavy Maw](docs/sprites/head-Z-03.svg) | ![Z-04 Armored Crest](docs/sprites/head-Z-04.svg) |

### 5. Axis W — All 10 Propulsion Wings, Noble Auras & Planar Overrides

| Common Wings (`W-W01`–`W-W04`) | | | |
|---|---|---|---|
| ![W-W01 Bat Wings](docs/sprites/propulsion-W-W01.svg)<br>`W-W01` **Bat Wings** | ![W-W02 Feather Wings](docs/sprites/propulsion-W-W02.svg)<br>`W-W02` **Feather Wings** | ![W-W03 Spiked Wings](docs/sprites/propulsion-W-W03.svg)<br>`W-W03` **Spiked Wings** | ![W-W04 Blade Wings](docs/sprites/propulsion-W-W04.svg)<br>`W-W04` **Blade Wings** |

| Noble Auras (`W-A01`–`W-A04`) & Planar Overrides (`W-P01`–`W-P02`) | | | | | |
|---|---|---|---|---|---|
| ![W-A01 Cloud Mist](docs/sprites/propulsion-W-A01.svg)<br>`W-A01` **Cloud Mist** | ![W-A02 Sea Water](docs/sprites/propulsion-W-A02.svg)<br>`W-A02` **Sea Water** | ![W-A03 Wind Plume](docs/sprites/propulsion-W-A03.svg)<br>`W-A03` **Wind Plume** | ![W-A04 Rime Ash](docs/sprites/propulsion-W-A04.svg)<br>`W-A04` **Rime / Ash** | ![W-P01 Angelic](docs/sprites/propulsion-W-P01.svg)<br>`W-P01` **Angelic Wings** | ![W-P02 Demonic](docs/sprites/propulsion-W-P02.svg)<br>`W-P02` **Demonic Wings** |

### 6. Rider Armory: Weapons (`WP-01`–`WP-04`), Relics (`LH-01`–`LH-04`) & Metallurgy (`MAT-01`–`MAT-04`)

| Right-Hand Weapon Icons | | | |
|---|---|---|---|
| ![WP-01 Sky-Lance](docs/sprites/weapon-WP-01.svg)<br>`WP-01` **Jousting Lance** | ![WP-02 Warbow](docs/sprites/weapon-WP-02.svg)<br>`WP-02` **Warbow** | ![WP-03 Warhammer](docs/sprites/weapon-WP-03.svg)<br>`WP-03` **Warhammer** | ![WP-04 Sword](docs/sprites/weapon-WP-04.svg)<br>`WP-04` **Twin Sabres** |

| Mounted Rider + Weapon Previews | | | |
|---|---|---|---|
| ![Rider WP-01](docs/sprites/rider-weapon-WP-01.png)<br>Mounted `WP-01` | ![Rider WP-02](docs/sprites/rider-weapon-WP-02.svg)<br>Mounted `WP-02` | ![Rider WP-03](docs/sprites/rider-weapon-WP-03.svg)<br>Mounted `WP-03` | ![Rider WP-04](docs/sprites/rider-weapon-WP-04.svg)<br>Mounted `WP-04` |

| Left-Hand Elemental Relics (`LH-01`–`LH-04`) | | | |
|---|---|---|---|
| ![LH-01 Ward Shield](docs/sprites/relic-LH-01.svg)<br>`LH-01` **Ward Shield** | ![LH-02 Orbiting Orbs](docs/sprites/relic-LH-02.svg)<br>`LH-02` **Orbiting Orbs** | ![LH-03 Vertical Staff](docs/sprites/relic-LH-03.svg)<br>`LH-03` **Vertical Staff** | ![LH-04 Wrapping Javelin](docs/sprites/relic-LH-04.svg)<br>`LH-04` **Wrapping Javelin** |

| Mounted Rider Metallurgy Tiers (`MAT-01`–`MAT-04`) | | | |
|---|---|---|---|
| ![MAT-01 Bronze](docs/sprites/rider-material-MAT-01.png)<br>`MAT-01` **Bronze** | ![MAT-02 Silver](docs/sprites/rider-material-MAT-02.png)<br>`MAT-02` **Silver** | ![MAT-03 Gold + Crown](docs/sprites/rider-material-MAT-03.png)<br>`MAT-03` **Gold + Crown** | ![MAT-04 Dragon Bone](docs/sprites/rider-material-MAT-04.png)<br>`MAT-04` **Dragon Bone** |

### 7. All 16 Wingman Monsters & Biome Bosses (`M-T01`–`M-T08`, `M-B01`–`M-B08`)

| Regular Wingman Monsters (`M-T01`–`M-T08`) | | | |
|---|---|---|---|
| ![M-T01](docs/sprites/monster-M-T01.svg)<br>`M-T01` **Pterodactyl** | ![M-T02](docs/sprites/monster-M-T02.svg)<br>`M-T02` **Buzzard Knight** | ![M-T03](docs/sprites/monster-M-T03.svg)<br>`M-T03` **Giant Eagle** | ![M-T04](docs/sprites/monster-M-T04.svg)<br>`M-T04` **Seraph** |
| ![M-T05](docs/sprites/monster-M-T05.svg)<br>`M-T05` **Harpy** | ![M-T06](docs/sprites/monster-M-T06.svg)<br>`M-T06` **Gargoyle** | ![M-T07](docs/sprites/monster-M-T07.svg)<br>`M-T07` **Valkyrie** | ![M-T08](docs/sprites/monster-M-T08.svg)<br>`M-T08` **Imp Swarm** |

| Biome Boss Monsters (`M-B01`–`M-B08`) | | | |
|---|---|---|---|
| ![M-B01](docs/sprites/monster-M-B01.svg)<br>`M-B01` **Magma Phoenix** | ![M-B02](docs/sprites/monster-M-B02.svg)<br>`M-B02` **Frost Roc** | ![M-B03](docs/sprites/monster-M-B03.svg)<br>`M-B03` **Thunderbird** | ![M-B04](docs/sprites/monster-M-B04.svg)<br>`M-B04` **Blight Manticore** |
| ![M-B05](docs/sprites/monster-M-B05.svg)<br>`M-B05` **Royal Griffin** | ![M-B06](docs/sprites/monster-M-B06.svg)<br>`M-B06` **Bone Banshee** | ![M-B07](docs/sprites/monster-M-B07.svg)<br>`M-B07` **Ophanim** | ![M-B08](docs/sprites/monster-M-B08.svg)<br>`M-B08` **Pit Fiend** |

### 8. Royal Dynasty Portraits, Dragon Eggs & Core Resources

| Royal Family & Captive Hostage Portraits | | | | |
|---|---|---|---|---|
| ![King](docs/sprites/royal-king.svg)<br>**Sovereign King** (`BIO-04`) | ![Queen](docs/sprites/royal-queen.svg)<br>**Sovereign Queen** (`BIO-04`) | ![Prince](docs/sprites/royal-prince.svg)<br>**Royal Prince** (`BIO-03`) | ![Princess](docs/sprites/royal-princess.svg)<br>**Royal Princess** (`BIO-03`) | ![Hostage](docs/sprites/royal-hostage.svg)<br>**Dungeon Hostage** |

| Dragon Eggs (4 Rarities) & Core Arena Pickups | | | | | | | |
|---|---|---|---|---|---|---|---|
| ![Common Egg](docs/sprites/egg-common.svg)<br>**Common Egg** | ![Rare Egg](docs/sprites/egg-rare.svg)<br>**Rare Egg** | ![Mythic Egg](docs/sprites/egg-mythic.svg)<br>**Mythic Egg** | ![Planar Egg](docs/sprites/egg-planar.svg)<br>**Planar Egg** | ![Sheep](docs/sprites/resource-sheep.svg)<br>**Wool Sheep** | ![Roast Lamb](docs/sprites/resource-roast-lamb.svg)<br>**Roast Lamb** | ![Crown](docs/sprites/resource-crown.svg)<br>**Sovereign Crown** | ![Bone](docs/sprites/resource-bone.svg)<br>**Dragon Bone** |

| Magic Gems (`GEM-01`–`GEM-08`) | | | |
|---|---|---|---|
| ![GEM-01](docs/sprites/resource-GEM-01.svg)<br>`GEM-01` **Fire Gem** | ![GEM-02](docs/sprites/resource-GEM-02.svg)<br>`GEM-02` **Ice Gem** | ![GEM-03](docs/sprites/resource-GEM-03.svg)<br>`GEM-03` **Lightning Gem** | ![GEM-04](docs/sprites/resource-GEM-04.svg)<br>`GEM-04` **Acid Gem** |
| ![GEM-05](docs/sprites/resource-GEM-05.svg)<br>`GEM-05` **Holy Gem** | ![GEM-06](docs/sprites/resource-GEM-06.svg)<br>`GEM-06` **Darkness Gem** | ![GEM-07](docs/sprites/resource-GEM-07.svg)<br>`GEM-07` **Arcane Gem** | ![GEM-08](docs/sprites/resource-GEM-08.svg)<br>`GEM-08` **Ghost Gem** |

| Treasury Metals (`MET-01`–`MET-06`) & Forge Ingredients (`ING-01`–`ING-04`) | | | | |
|---|---|---|---|---|
| ![MET-01](docs/sprites/resource-MET-01.svg)<br>`MET-01` **Bronze Coins** | ![MET-02](docs/sprites/resource-MET-02.svg)<br>`MET-02` **Silver Coins** | ![MET-03](docs/sprites/resource-MET-03.svg)<br>`MET-03` **Gold Coins** | ![MET-04](docs/sprites/resource-MET-04.svg)<br>`MET-04` **Bronze Ingot** | ![MET-05](docs/sprites/resource-MET-05.svg)<br>`MET-05` **Silver Ingot** |
| ![MET-06](docs/sprites/resource-MET-06.svg)<br>`MET-06` **Gold Ingot** | ![ING-01](docs/sprites/resource-ING-01.svg)<br>`ING-01` **Heartwood** | ![ING-02](docs/sprites/resource-ING-02.svg)<br>`ING-02` **Dragon Scale** | ![ING-03](docs/sprites/resource-ING-03.svg)<br>`ING-03` **Quicksilver** | ![ING-04](docs/sprites/resource-ING-04.svg)<br>`ING-04` **Wool / Hide** |

### 9. World Map Biomes (`ENV-01`–`ENV-P02`), Points of Interest (`POI-01`–`POI-09`) & Settlements (`LAIR-01`–`LAIR-P02`)

| Biome Thumbnails (`ENV-01`–`ENV-P02`) | | | |
|---|---|---|---|
| ![ENV-01](docs/sprites/biome-ENV-01.svg)<br>`ENV-01` **Volcanic Caldera** | ![ENV-02](docs/sprites/biome-ENV-02.svg)<br>`ENV-02` **Alpine Glacier** | ![ENV-03](docs/sprites/biome-ENV-03.svg)<br>`ENV-03` **Storm Peaks** | ![ENV-04](docs/sprites/biome-ENV-04.svg)<br>`ENV-04` **Acid Canopy** |
| ![ENV-05](docs/sprites/biome-ENV-05.svg)<br>`ENV-05` **Pastoral Heartland** | ![ENV-06](docs/sprites/biome-ENV-06.svg)<br>`ENV-06` **Dragon Graveyard** | ![ENV-P01](docs/sprites/biome-ENV-P01.svg)<br>`ENV-P01` **Celestial Spire** | ![ENV-P02](docs/sprites/biome-ENV-P02.svg)<br>`ENV-P02` **Brimstone Abyss** |

| Points of Interest (`POI-01`–`POI-08` + `POI-09` Egg Nests) | | | |
|---|---|---|---|
| ![POI-01](docs/sprites/poi-POI-01.svg)<br>`POI-01` **Pastoral Village** | ![POI-02](docs/sprites/poi-POI-02.svg)<br>`POI-02` **Elemental Gem Vein** | ![POI-03](docs/sprites/poi-POI-03.svg)<br>`POI-03` **Wild Dragon Roost** | ![POI-04](docs/sprites/poi-POI-04.svg)<br>`POI-04` **Holy Shrine** |
| ![POI-05](docs/sprites/poi-POI-05.svg)<br>`POI-05` **Unholy Rift Altar** | ![POI-06](docs/sprites/poi-POI-06.svg)<br>`POI-06` **Dragon Graveyard** | ![POI-07](docs/sprites/poi-POI-07.svg)<br>`POI-07` **Mid-Sea Island** | ![POI-08](docs/sprites/poi-POI-08.svg)<br>`POI-08` **Planar Vault** |
| ![POI-09 Common](docs/sprites/poi-POI-09-common.svg)<br>`POI-09` **Common Nest** | ![POI-09 Rare](docs/sprites/poi-POI-09-rare.svg)<br>`POI-09` **Rare Nest** | ![POI-09 Mythic](docs/sprites/poi-POI-09-mythic.svg)<br>`POI-09` **Mythic Nest** | ![POI-09 Planar](docs/sprites/poi-POI-09-planar.svg)<br>`POI-09` **Planar Nest** |

| Castles & Lair Fortresses (`LAIR-01`–`LAIR-P02`) | | | | |
|---|---|---|---|---|
| ![LAIR-01](docs/sprites/lair-LAIR-01.svg)<br>`LAIR-01` **Highland Roost** | ![LAIR-02](docs/sprites/lair-LAIR-02.svg)<br>`LAIR-02` **Forge Cavern** | ![LAIR-03](docs/sprites/lair-LAIR-03.svg)<br>`LAIR-03` **Crypt Hollow** | ![LAIR-04](docs/sprites/lair-LAIR-04.svg)<br>`LAIR-04` **Coastal Aerie** | ![LAIR-05](docs/sprites/lair-LAIR-05.svg)<br>`LAIR-05` **Royal Castle** |
| ![LAIR-06](docs/sprites/lair-LAIR-06.svg)<br>`LAIR-06` **Noble Breeding Lair** | ![LAIR-07](docs/sprites/lair-LAIR-07.svg)<br>`LAIR-07` **Noble Realm Castle** | ![LAIR-M01](docs/sprites/lair-LAIR-M01.svg)<br>`LAIR-M01` **Mid-Sea Mini-Lair** | ![LAIR-P01](docs/sprites/lair-LAIR-P01.svg)<br>`LAIR-P01` **Kingdom of Heaven** | ![LAIR-P02](docs/sprites/lair-LAIR-P02.svg)<br>`LAIR-P02` **Kingdom of Hell** |

---

## Project Architecture

```text
├── docs/sprites/                           # Post-SNES JRPG (.png) + standalone .svg sprites for README visual reference
├── public/sprites/jrpg/                    # 27 transparent Post-SNES JRPG runtime sprites (8 bodies, 14 elements, knight + 4 tiers)
├── index.html                              # HTML entry point & Google Fonts (Fredoka, Nunito, JetBrains Mono)
├── metadata.json                           # App title & description metadata
├── package.json                            # Scripts & dependencies (React 19, Vite 8, Tailwind CSS 4)
├── src/
│   ├── App.tsx                             # Top-level game state machine (Title, Campaign, Infinite, Lair, Lab, Arena)
│   ├── index.css                           # Illustrated vector UI design system (.vec-*) & SVG keyframe animations
│   ├── components/
│   │   ├── TitleScreen.tsx                 # Full-bleed illustrated title panorama & mode launcher
│   │   ├── WorldHexMap.tsx                 # Multi-plane strategic hex UI, range controls & warm parchment dock
│   │   ├── WorldHexCanvas.tsx              # 2x high-DPI smooth vector hex map canvas & flying dragon animations
│   │   ├── LairDashboard.tsx               # 3-Tab Lair & Dynasty Command with JRPG/vector sprites & breeding odds
│   │   ├── JoustArena.tsx                  # 2x high-DPI 60fps aerial jousting, Egg Escape & Infinite Dragons
│   │   └── MatrixInspector.tsx             # Live 4-Axis Dragon Lab & physics configurator
│   └── game/
│       ├── types.ts                        # Domain types (Dragons, Riders, Settlements, Crowns, Cargo, WorldState)
│       ├── catalogs.ts                     # All Dragon (X/Y/Z/W), Rider (A/WP/LH/H/MAT), Monster, Biome & Lair catalogs
│       ├── rules.ts                        # Pure RPG domain rules & Prism invariants (P1–P13)
│       ├── geneticsOdds.ts                 # Pure Mendelian & Catalyst breeding probability calculator
│       ├── worldInit.ts                    # Initial multi-plane world state, factions, settlements, POIs & turn logic
│       ├── worldMapFlight.ts               # World-map dragon sortie & 2x ferry trajectory interpolation
│       ├── renderSprites.ts                # Web Audio procedural sound synthesizer & vector canvas re-exports
│       ├── resourceSprites.ts              # Physical arena pickup kinematics, sheep wandering & royal shield logic
│       ├── bow.ts                          # WP-02 Warbow auto-aiming & gravity/wind arrow ballistics
│       ├── warhammer.ts                    # WP-03 Warhammer 360° spin, homing throw & boomerang return
│       ├── eggStealing.ts                  # POI-09 Egg-Stealing biome setups & Flappy-style side-scroll escape engine
│       ├── infiniteDragons.ts              # Infinite Dragons random 4-axis generator & rotating 4-wave stage loop
│       ├── rules.test.ts                   # Automated unit tests for RPG invariants & vector engine kinematics
│       └── vectorArt/
│           ├── jrpgSpriteEngine.ts         # Post-SNES JRPG sprite asset registry, offscreen element shader & hit-flash cache
│           ├── VectorSprites.tsx           # Reusable React JRPG / .svg sprite components for all game entities
│           ├── vectorDragonCanvas.ts       # High-DPI Canvas 2D JRPG + vector dragon, rider & monster renderer + kinematics
│           ├── vectorArenaEffects.ts       # Combat hitbox math, elemental affinities & vector arena FX renderers
│           └── exportVectorSprites.tsx     # CLI exporter generating standalone .svg files in docs/sprites/
```

---

## Getting Started & Scripts

### Prerequisites

- **Node.js** `>= 20`
- **npm** (or **bun**)

### Installation

```bash
npm install
```

### Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts the Vite development server on `http://localhost:3000`. |
| `npm run build` | Builds the production bundle into `dist/`. |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`). |
| `npm test` | Executes the automated RPG invariant & vector engine unit test suite (`tsx --test src/game/rules.test.ts`). |
| `npm run export:sprites` | Re-exports standalone `.svg` sprites from `VectorSprites.tsx` into `docs/sprites/`. |

---

## Automated Test Suite

The test suite (`src/game/rules.test.ts`) verifies all core RPG invariants and vector engine mechanics:

- **Section 1.2 & `P1`–`P13` Invariants:** Level-to-size scaling, bone conservation, Two-Key Sovereign Crown uniqueness and taxation, garrison wave ordering, Castle no-breeding boundaries, afterlife sterility, stomach load penalties, 1:1 Royal-Dragon bonding, dynamic Planar Top-4 rosters (`Dragon God` / `Draco Diablo`), deterministic auto-battle replay, and monster wave distribution.
- **Vector Dragon Kinematics:** 14-joint Snake.io serpentine spine sampling, rigged mouth poses across all 8 bodies, Rampant front-claw slashes, and Wyvern rear tail-stinger strikes.
- **Vector Arena Combat & Pickups:** Breath weapon (`Z-01`–`Z-04`) and Left-Hand Relic (`LH-01`–`LH-04`) hitbox evaluators, elemental immunities/oppositions, Mendelian + Catalyst breeding odds, Warbow & Warhammer ballistics, Egg-Stealing Flappy escape scrolling, Infinite Dragons `P6` compliance, sheep roasting, and Royal Magic Shields.

---

## Tech Stack & License

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide Icons, Motion
- **Graphics:** Post-SNES 32-bit JRPG Hand-Inked Sprites + Offscreen Canvas 2D Element Shader + React `.svg` Sprite Library
- **Audio:** Procedural Web Audio API Synthesizer (`SoundEngine`)
- **License:** [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
