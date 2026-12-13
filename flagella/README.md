# Flagella

*The tiniest engine on Earth.* A fork of the canal-runner/bullet-heaven engine, reskinned around molecules and
the bacterial flagellar motor. You are a rod-shaped bacterium, spinning a gold helical tail. Swim through the
cytoplasm, the cell wall and a dying neuron, then out into the open medium. Collect protons, power the motor,
and digest the horde.

This folder is **self-contained**. It has its own source (`src/`), page, music, icon, save slot and build. Nothing in it
imports from the rest of the repository, so the original game around it can be deleted without touching this.

## Play and build

```
node flagella/tools/bundle.cjs     # -> flagella/flagella.html (one file, no dependencies, works offline)
```

Or serve the folder (`python3 -m http.server` inside `flagella/`) and open `index.html` to run the modules directly.
Saves go to `localStorage['flagella.v1']`, separate from every other game. The developer menu is still there:
tap the version number on the title screen and enter **1980**.

## Where the look comes from

The inspiration is iJEP Studio's reel *18 Molecular Motors Inside Cells* (21 min 36 s, 18 chapters). I sampled it a
frame every 3 seconds (432 frames) and took these things from it:

| Chapter | What's on screen | What the game takes |
|---|---|---|
| 01, 08, 12 Self-assembling flagellar motor | A gold motor in a cut-away cell envelope: bands of pale-cyan inner membrane, the cell wall, a lime outer membrane with yellow-green sugar strands. Pink stators ring the rotor. The tail grows out from the tip. | The player sprite: a gold double membrane, a gold rotor with **pink stators** at the back, and a **gold helical flagellum**. The cytoplasm bank is cyan and the cell-wall bank lime. |
| 02, 18 Zorya and the jumbo phage | Phages (icosahedral heads on legs) land on the cell and inject DNA. Zorya is the cell's anti-phage defence. | **Phages** are the basic enemy and **jumbo phages** are the gunships firing DNA darts. **Zorya Defence** is the shield. |
| 03 Tiniest engine on Earth | E. coli with its flagellum, labelled rotor and stators. A dense crowd of teal, blue, violet and orange proteins on black. | The title line. The background: dim coloured protein blobs drifting past on black. |
| 04 Chemotaxis | "Bacteria have eyes and a nose": a magenta light sensor, receptor arrays, a chain of magnetosomes. | The player's **magenta eyespot**, the **Chemotaxis** passive and the **Magnetosomes** shop upgrade. |
| 05 Type IV pili | A filament built one pilin at a time; it grabs a surface and pulls the cell. | Boss 1 is the **Pilus**: the Snake fight, where it grows one pilin per egg. |
| 06 100 turns a second, then reverse | Cyan proton streams pour through the stators and spin the rotor. CheY-P lets go and the motor reverses. | **Protons** (cyan, with a +) are the XP pickup. The weapons are a **Proton Pulse** and a **Stator Ring**, and the **CheY Switch** passive shortens cooldowns. |
| 07, 17 ATP synthase | A blue-and-lavender head on a stalk, an orange c-ring rotor in the membrane, three ATP per turn. | **ATP** is the big pickup. The lighthouses are **ATP synthase towers**: the beam shines from the rotor at the heart of the head. |
| 10 Fatty acid synthase | Chambers passing a growing chain along | Not used yet (see below). |
| 11 Alzheimer's: kinesin loses its road | Kinesin walking a green microtubule; tau letting go; magenta tau tangles; amber amyloid plaques. | World 3 is **The Neuron**, with magenta banks. **Tau tangles** and **amyloid plaques** are hazards. |
| 13, 14 Kinesin and dynein | Huge tan microtubules; a blue cargo vesicle carried by walking gold heads. | **Microtubules** are the long blockers and **kinesin convoys** are the unstoppable sweeps. |
| 15, 16 MO-1: seven motors, one propeller | Seven gold C-rings with red centres, wrapped in one sheath. | The **C-Rings** passive and the **Megamotor** evolution. |
| 09 Kai clock | Three proteins keeping 24 hours | A loading tip, nothing more yet. |

The palette follows the reel: black, flagellin gold `#f5b70a`, proton cyan `#4fe3ff`, stator pink `#ff3d8b` on every
hostile's outline, lime `#a6e23a`, chaperone violet, and phage teal.

## What changed, piece by piece

The code still uses the old names inside (`kayak`, `vape`, `swan`...), so the engine stays identical to the original.
Everything the player sees is new. This table is the key:

| In code | On screen |
|---|---|
| kayak (player) | bacterium with a flagellar motor |
| vape / bigVape (XP) | proton / ATP |
| cash / tea | sugar (a glucose ring) / chaperone (a two-ring barrel) |
| biomes: canal, desert, volcano, sea | Cytoplasm, Cell Wall, The Neuron, Open Medium |
| distance in metres | micrometres (µM) |
| swan, pap, tumble, piranha, mozzie, croc | phage, antibody, tau tangle, Bdellovibrio, free radical, amoeba |
| puffer, gull, cutter (fires shells) | spore (resists damage), antibiotic capsules (dive in flocks), jumbo phage (fires DNA darts) |
| orca pods | kinesin convoys hauling cargo vesicles |
| barge, pier, lock gate | microtubule, septum, porin gate |
| debris: trolley, barrel, cone | amyloid plaque, ribosome, misfolded protein |
| sandbar, vortex, vines, red banks | lipid raft, proton pump, tau, toxic membranes |
| lighthouses | ATP synthase towers (+10% damage each; each beam points at the next) |
| Snake boss, eggs, tail of kayaks | Pilus, pilins, a tail of daughter cells |
| Vape Cloud, Vapetrail, Big Vape Clouds, Vape Storm | Lysozyme Burst, Slime Trail, Proton Pulse, Stator Ring |
| passives | Bigger Gradient, Gene Duplication, C-Rings, CheY Switch, Biofilm, Chemotaxis, Longer Flagellum, Thicker Wall |
| evolutions | Lysis, Megamotor, Ion Storm, Sugar Coat |
| shop | Flagellar Motor, More Stators, Primed Enzyme, Gene Transfer, Glycolysis, Magnetosomes, Capsule, Zorya Defence |
| status-bar portrait | a cartoon bacterium: pili for hair, a gold membrane, a nucleoid; it wilts and leaks as it takes damage |
| tips and death messages | real facts from the reel ("100 turns a second", "8 nanometre steps"...) |

Removed: every name, likeness, joke and political reference from the original, the opening track (a cover of a
commercial song), the share text and the parody notice. The two CC-BY chiptunes stay, credited in Settings.

## Next steps (not done yet)

- **The motor as the mechanic.** The reel's chapter 6 suggests the real hook: a **reverse** button. The cell
  tumbles and picks a new heading, CheY-P lights up the C-ring, and the stator cloud flips direction.
- **Weapon visuals.** Weapons still draw as white dithered clouds. They should become cyan proton jets, pink
  stator orbs and gold rings.
- **Bosses for synthase 2 and 3**, again homages to retro games, picked from the reel:
  - fatty acid synthase as a *Tetris*-like assembly line;
  - a *Breakout* jumbo phage that you break by bouncing protons;
  - dynein against kinesin on a two-lane microtubule, in the style of *Frogger*.
- **Self-assembly intro** (chapter 12): the motor's rings stacking one by one as the title animation.
- **Fatty acid synthase and the Kai clock** are still unused.
- **Its own music**, and new boss sounds to replace the Nokia beeps if the Snake homage should go too.
