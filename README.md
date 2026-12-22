<div align="center">

<img src="media/title.png" width="420" alt="Flagella title screen: the flagellar motor, cut open and turning">

# Flagella

**The tiniest engine on Earth.**

A one-thumb roguelite about the bacterial flagellar motor, and a long-read on how it works,
both drawn live from cryo-EM structures, sphere by sphere.

[**Play the game**](https://sosejjdawgg.github.io/flagella-motor/play/) &nbsp;·&nbsp;
[**Read about the motor**](https://sosejjdawgg.github.io/flagella-motor/) &nbsp;·&nbsp;
[Build it](#play-and-build)

</div>

---

## The machine

A rotary engine 45 nanometres across, assembled by the cell from about two dozen kinds of protein. Protons fall through
the stators and turn it at around a hundred revolutions a second (sodium motors spin over a thousand). It can reverse
in a few milliseconds. Here it is, cut in half, outside at the top, every part named:

```text
                         _.-""""-._                           FliD  the cap: its five arms fold each new
                         (  FliD  )                                 FliC into place, every few milliseconds
                         '-.____.-'
                          |::::::|                            FILAMENT  FliC x ~20,000 in 11 protofilaments
                           |::::::|                             ~20 nm wide, 5-10 um long, a helix
                            /::::::/                            hollow: each new FliC is pushed up a 2 nm
                           /::::::/                             channel inside and added at the tip
                          |::::::|
                         \::::::\                               spun counter-clockwise (seen from outside),
                          \::::::\                              the helices bundle and push the cell
                           |::::::|
                           |======|                           FlgK + FlgL  junction: soft hook, stiff tail
                           /%%%%%%/                           HOOK  FlgE x ~120, 55 nm: a universal joint
                          |%%%%%%|                              bends ~90 degrees so a bundle turns as one
   ~  ~  ~  ~  ~  ~  ~  ~ |%%%%%%| ~  ~  ~  ~  ~  ~  ~  ~     ~ outside the cell ~
   ;' ;' ;' ;' ;' ;' ;' ; |%%%%%%| ; '; '; '; '; '; '; ';     LPS   the sugar fringe
 oOoOoOoOoOoOoOoOoOoOoO[LL]|    |[LL]oOoOoOoOoOoOoOoOoOoOoO   OUTER MEMBRANE
 oOoOoOoOoOoOoOoOoOoOoO[LL]|    |[LL]oOoOoOoOoOoOoOoOoOoOoO     L RING   FlgH x 26
                           |    |                               bushings: the rod spins inside
 =#=#=#=#=[PEG]=#=#=#=#[PP]|ROD |[PP]#=#=#=#=[PEG]=#=#=#=#=   PEPTIDOGLYCAN   the wall
           | |             |FlgB|             | |               P RING  FlgI x 26.  PEG: MotB grips the wall
           | |             |FlgC|             | |             ROD   FlgB, C, F, G: the driveshaft,
     MotB  | |             |FlgF|             | |  MotB         ~25 nm across the periplasm
           | |             |FlgG|             | |
       .---+-+---.      .--+----+--.      .---+-+---.         STATORS  MotA x 5 round MotB x 2, up to 11:
oOoOoOo| H+  v   |      | MS MS MS |      |   v  H+ |oOoOoOo    each proton through turns MotA 36 degrees
oOoOoOo| MotA (@)|======|   FliF   |======|(@) MotA |oOoOoOo  INNER MEMBRANE
       '----+----'      '----++----'      '----+----'         MS RING  FliF x 34: the plate under the rod
         .--+-------.    .---++---.    .-------+--.           C RING  45 nm across, 34-fold, the rotor:
         | FliG >>> |    |  FlhA  |    | <<< FliG |             FliG x 34    the teeth MotA pushes on
         |----------|    |  FlhB  |    |----------|             FliM x 34    CheY-P docks here and the motor
         |   FliM   |    | FliPQR |    |   FliM   |                          reverses in milliseconds
         |----------|    '---++---'    |----------|             FliN x ~100  the bowl, it hands cargo inward
         |   FliN   |        ||        |   FliN   |           EXPORT GATE  FlhA x 9, FlhB, FliP/Q/R: the door
         '-----+----'    .---++---.    '----+-----'             every rod, hook and tail protein goes through
               \---FliH--| FliI6  |--FliH---/                 ATPase   FliI x 6 + FliJ, on FliH spokes,
                         '--FliJ--'                             unfolds and feeds the subunits in
         |<---------------  45nm  --------------->|
                         cytoplasm
```

<sub>Proportions are squeezed to fit a terminal; part names, copy numbers and order are from the Salmonella and E. coli
structures (see [Sources](#sources)). Real size: some 1,500 of these rotors would fit side by side across a human hair.</sub>

## The game

You are a rod-shaped bacterium. Swim up a river of cytoplasm, collect protons, and digest the horde with lysozyme,
slime trails and stator rings. Bacteriophages float in from the banks, land and inject new enemies into the stream.
As you level up, your own motor evolves, from a bare prototype rotor to an eleven-stator MEGAMOTOR:

<p align="center"><img src="media/tiers.png" width="640" alt="The player's five motor tiers, from a bare rotor to the MEGAMOTOR"></p>

## The site

A quiet, illustrated long-read: the anatomy, the stator, the switch that reverses it, and its cousin ATP synthase.
Every figure is the same renderer as the game, live: drag to orbit, cut deeper, add CheY-P.

<p align="center"><a href="https://sosejjdawgg.github.io/flagella-motor/"><img src="media/site.png" width="720" alt="The Flagella website: The flagellar motor"></a></p>

A nav bar on every page links the motor, [the videos](https://sosejjdawgg.github.io/flagella-motor/films/), [the music
and score lab](https://sosejjdawgg.github.io/flagella-motor/music/) and the game.

## Open source and free to use

Everything here is open source, free and available for anyone to use: the game, the code, the videos, the music and
the illustrations. If you use it commercially, please credit **FLAGELLANS: Study and Play** and link to
https://sosejjdawgg.github.io/flagella-motor/.

## Repository layout

| Path | What |
| --- | --- |
| `src/` | The game: plain ES modules. `config.js` holds every balance number, `mol.js` the molecular renderer |
| `index.html` | Runs the modules directly, for development |
| `flagella.html` | The built game: one file, no dependencies, works offline |
| `site/` | The website's hand-written pages |
| `study/` | The study guides, their diagrams and the flashcards (published at `/study/`) |
| `tools/` | `bundle.cjs` builds `flagella.html`; `build_site.cjs` builds the website into `docs/` |
| `music/`, `icon.png`, `media/` | Game assets, and the images in this README |
| `docs/` | What GitHub Pages serves (from the `website` branch): the site at `/`, the game at `/play/` |
| `vape-kayak/`, `docs/vape-kayak/` | Archive: the older parody game whose engine Flagella grew from. Nothing in Flagella uses it |

## Play and build

New to the code? Start with [HANDOVER.md](HANDOVER.md): the code map, build steps, deploy and gotchas on one page. `node tools/tour.cjs` runs a headless regression pass (needs Playwright).

```
node tools/bundle.cjs     # -> flagella.html (one file, no dependencies, works offline)
```

Or serve the repository root (`python3 -m http.server`) and open `index.html` to run the modules directly.
Saves go to `localStorage['flagella.v1']`. The developer menu is still there:
tap the version number on the title screen and enter **1980**. Besides runs, builds, spawns and the boss, it can force the motor
tier (AUTO, 0-4), grant the MEGAMOTOR, drop phages on either bank (or stop them landing), and change the music.

**The lane widens as you go.** It starts about 176 px wide and steps out by 8 px every 250 µm (each step eases in),
reaching about 250 px by the end of the neuron, before extracellular space blows it wide open (`BIOMES.WIDEN`). The banks
are walls of membrane rather than a shoreline, so they are drawn quietly (`BIOMES.BANK_ALPHA`); the toxic-edge warning
after 1500 µm stays bright.

**Kinesins walk the walls.** Along the inside of each lane wall runs a microtubule (alternating alpha and beta tubulin),
and kinesins walk up it hand over hand, hauling purple cargo vesicles. Each cycle is two steps. The rear head lets go,
kicking off a phosphate, swings forward over its partner and lands two dimers ahead, so its feet never slide. The
coiled-coil stalk twists, the cargo drags, lurches and settles, and the cargo tumbles inside its bilayer. They are
scenery: you overtake them (`KINESIN` in `config.js`; the developer menu can spawn them or switch them off).

**Settings → Music and sound** has every audio option, saved per device:

| Option | Choices |
| --- | --- |
| Music | on / off, volume 0-100% in tens |
| In a run | FLAGELLANS (the default: the adaptive score, see below), by area (the track changes with the scenery), shuffle (a new order each run), Riding a UFO, Arabian Dancer, chiptune, boss theme, silence |
| Menus | FLAGELLANS, chiptune, Riding a UFO, Arabian Dancer, boss theme, silence |
| Boss fight | FLAGELLANS, boss theme, no change (keep the run's music), Riding a UFO, Arabian Dancer, chiptune, silence |
| Muffle in menus | on / off (the low-pass that dims the music behind pause and level-up screens) |
| Sound FX | on / off, volume 0-100% |

Picking a track plays it straight away, so you can hear it before you leave the page.

**FLAGELLANS, the adaptive score** (`src/score.js`) is written live by a small 16-bit sample chip, in the sound of the FLAGELLANS tapes: a choir drone, a pocket-watch tick, glass pings, a tone that rises forever, brass hits, tape hiss and mains hum, with dark analog-synth pads and sequenced bass. It follows the run: calm and eerie at first, then bass, drums and the lead motif as things close in (each step up arrives on a phrase, after a one-bar build), an emergency when you're one hit from death, its own key per area, and the boss. Engine upgrades change the arrangement, not just the tempo, and other permanent upgrades each add their own colour. `node tools/score_preview.cjs` renders example runs to listen to.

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

The code still uses the old names inside (`kayak`, `vape`, `swan`...), because the engine started life as another game (archived in `vape-kayak/`).
Everything the player sees is new. This table is the key:

| In code | On screen |
|---|---|
| kayak (player) | bacterium with a flagellar motor |
| vape / bigVape (XP) | proton / ATP |
| cash / tea | sugar (a glucose ring) / chaperone (a two-ring barrel) |
| biomes: canal, desert, volcano, sea | Cytoplasm, Cell Wall, The Neuron, Extracellular Space |
| distance in metres | micrometres (µM) |
| swan, pap, tumble, piranha, mozzie, croc | phage, antibody, tau tangle, Bdellovibrio, free radical, amoeba |
| puffer, gull, cutter (fires shells) | spore (resists damage), antibiotic capsules (dive in flocks), jumbo phage (fires DNA darts) |
| orca pods | kinesin convoys: giant kinesins charging heads first, a cargo vesicle slung behind |
| barge, pier, bridge deck, lock gate | microtubule (alpha/beta tubulin), septum (solid, pink), a see-through lipid bilayer you pass under, a pink membrane wall with a channel protein at the gap |
| (new, scenery) | kinesins walking hand over hand up a microtubule along each lane wall |
| debris: trolley, barrel, cone | amyloid plaque, ribosome, misfolded protein |
| sandbar, vortex, vines, red banks | lipid raft, proton pump, branched actin filaments, toxic membranes |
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

## The website (site/)

A long-read about the flagellar motor, with live figures drawn by the same renderer. Sections:
- a hero motor;
- a numbered anatomy figure you can drag to turn, with a deeper cutaway;
- the stator;
- the switch, with an "Add CheY-P" button;
- self-assembly;
- ATP synthase;
- the motor in numbers;
- further reading.

The game gets one quiet line near the end.

Build it with `node tools/bundle.cjs && node tools/build_site.cjs`. That writes the site into `docs/` (leaving
`docs/vape-kayak/` alone), which GitHub Pages serves at the site root, with the game at `/play/`. Figures render
only while on screen, and respect reduced-motion.

## The molecular renderer (src/mol.js, src/lab.js)

The motors are not sprites. They are built sphere by sphere, at roughly real size in nanometres, and drawn every
frame by a small software renderer written for pixel art. It follows David Goodsell's *Illustrate* method:

1. **Spheres into a depth buffer.** Each sphere is rasterised into a z-buffer, along with which part and which
   protein subunit won each pixel.
2. **Outlines from the buffer, not from geometry.** Black wherever depth jumps (silhouettes), and a darker seam
   wherever two different subunits touch. That seam is why each of the 34 C-ring subunits reads on its own.
3. **Screen-space ambient occlusion.** Eight samples per pixel, so crevices go dark: the slot under each stator, the
   grooves between subunits.
4. **Five-tone ramps and a 4x4 Bayer dither.** Colour is never blended. Each part has its own ramp, picked from the
   reel, so the motors sit with the game's pixel art.
5. **A cutaway.** The front half of the envelope can be removed (SHELL), or a quarter wedge through the rings too
   (DEEP), in the style of a textbook cross-section.

### The models (from cryo-EM structures)

**Flagellar motor:**
- a 34-fold C-ring (FliG, FliM, FliN) with FliG's torque helices on its rim;
- a 34-fold MS-ring;
- a helical rod, spinning inside the P ring (cell wall) and L ring (outer membrane);
- a curved hook, then an 11-protofilament filament coiled into a helix;
- the export gate (a FlhA nonamer) and the FliI ATPase hexamer, held on FliH spokes;
- 11 stators. Each is a MotA5 ring turning about a MotB2 axle that is anchored in the peptidoglycan;
- the full envelope: both membranes, the cell wall mesh, and the LPS sugar fringe.

**How the motor moves:**
- The stators always turn clockwise.
- To reverse, CheY-P docks on the C-ring and the ring widens. The rotor then meets the stators from their other
  side and turns the other way. The lab's REVERSE button shows this.

**ATP synthase:**
- a 10-subunit c-ring and subunit a;
- the gamma crankshaft;
- an alpha3/beta3 head, held still by the side stalk;
- protons flowing in and ATP leaving. In reverse, it burns ATP and pumps protons instead.

**Stator close-up:** MotA's helix bundles turning around MotB, meshing with a sweep of FliG teeth.

### The player: a bacterium whose motor evolves

The player is no longer a hand-drawn sprite. It is a rod-shaped cell built by the same renderer:
- an envelope shell of lipid heads, with an eyespot at the front;
- its flagellar motor laid open at the rear pole like the title's cutaway, every ring stacked in order and turning: C ring, stators round the MS ring, inner membrane, wall and P ring, outer membrane and L ring, hook, filament;
- its flagella turning faster the faster you swim.

The motor visibly evolves through a run, and each step is announced with a MOTOR UPGRADE banner:

| Tier | Reached at | What you see |
|---|---|---|
| 0 | level 1 | Prototype: a bare 8-part rotor in a single membrane, one pale stub of a flagellum |
| 1 | level 4 | A real motor: 12-part C ring with FliG teeth, MS ring, four spinning stators, both membranes, a gold filament |
| 2 | level 9 | 14-part C ring, six stators, the export gate and ATPase on spokes, the wall and P ring, two flagella in a bundle |
| 3 | level 16 | 16-part C ring, eight stators, L ring and sugar fringe, three flagella, two lateral motors turning on the flanks |
| 4 | level 25, or MEGAMOTOR | A double 18-part C ring, eleven stators wider than the cell, four flagella, four lateral motors |

The motor grows with each tier, and protons fall through every stator. The sprite has 40 frames a turn, so the rings spin without strobing.

Small sprites use an outer outline (`outer: true`), so thin filaments keep their colour instead of turning into lines.

### Phages landing on the shore

The reel's T4 phage, rebuilt in spheres:
- a faceted, elongated icosahedral head with darker pentons;
- a twisting, contractile tail sheath around an inner tube;
- a baseplate on six jointed tail fibres.

In the canal biomes (config `LANDERS`), a phage drifts in from beyond a bank and its shadow grows where it will land. It plants its legs on the shore, contracts its sheath so the tube punches through, and pumps a DNA strand into the river. That releases a brood of enemies, and the empty husk stays on the shore. Landings get more frequent with distance. Dev hook: `__vc.spawnLander(-1 | 1)`.

### Where you see it

- **Title screen:** the hero motor, cut open and turning, with protons falling through the stators. Its filament
  rises up behind the name.
- **MOTOR LAB** (a title button):
  - three machines: MOTOR, SYNTHASE and STATOR;
  - drag to orbit, and zoom with + and -;
  - cutaway OFF, SHELL or DEEP;
  - callout labels with leader lines;
  - a speed control with an honest "shown N times slower than life" readout;
  - REVERSE;
  - a rotating fact line.
- **In game, baked at boot:**
  - ATP synthase towers are 24 turning frames laid over the old plinth, so the beam and lamp position are
    unchanged;
  - Stator Ring orbs are MotA crowns spinning on their axles;
  - C-ring hoops are rings of real FliG/FliM/FliN subunits, turning;
  - Lysozyme Burst is a cloud of tumbling lysozyme, two lobes and a cleft;
  - Slime Trail is tangled strands of biofilm sugar;
  - Proton Pulse is an expanding shell of glowing protons;
  - a popped stator throws its five MotA subunits apart.

**Cost:** about 10 to 30 ms for a full-screen render. Live views re-render at most every 45 ms, and drop to half
resolution on slow devices.

### Sources

- Structures and mechanism:
  - [CryoEM structures reveal how the bacterial flagellum rotates and switches direction](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11087270/)
  - [Nature Microbiology 2024, MS-ring/C-ring supercomplex](https://link.springer.com/10.1038/s41564-024-01674-1)
  - [Frontiers in Microbiology review, 2022](https://frontiersin.org/journals/microbiology/articles/10.3389/fmicb.2022.911114/full)
  - [eLife, Vibrio motor by cryo-ET](https://elifesciences.org/articles/61446.pdf)
- Rendering method:
  - [Illustrate (Scripps)](https://ccsb.scripps.edu/illustrate)
  - [Goodsell, Autin and Olson, *Structure* 2019](https://pubmed.ncbi.nlm.nih.gov/31519398/)
  - [Garrison et al. on the aesthetics of molecular illustration](https://vis.uib.no/wp-content/papercite-data/pdfs/garrison-aestheticsmol.pdf)

## Next steps (not done yet)

- **The motor as the mechanic.** The reel's chapter 6 suggests the real hook, which the MOTOR LAB now shows: a
  **reverse** button. In game, the cell would tumble and pick a new heading.
- **Bosses for synthase 2 and 3**, again homages to retro games, picked from the reel:
  - fatty acid synthase as a *Tetris*-like assembly line;
  - a *Breakout* jumbo phage that you break by bouncing protons;
  - dynein against kinesin on a two-lane microtubule, in the style of *Frogger*.
- **Self-assembly intro** (chapter 12): the motor's rings stacking one by one as the title animation.
- **Fatty acid synthase and the Kai clock** are still unused.
- New boss sounds to replace the Nokia beeps, if the Snake homage should go too.
