# Handover: Flagella

Read this file to pick the project up in a new chat. It holds what you need to know and nothing else.

## What it is

**Flagella** is a pixel-art browser roguelite: a bacterium swims up a lane, levels up its flagellar motor, and ends in a boss fight. It comes with a long-read website about the bacterial flagellar motor. It started as the parody game "Angela Rayner's: Vape Kayak", which now sits in `vape-kayak/` as an archive. Don't develop that folder.

- Repo: `sosejjdawgg/flagella-motor`
- Site: https://sosejjdawgg.github.io/flagella-motor/
- Game: https://sosejjdawgg.github.io/flagella-motor/play/
- Archive: https://sosejjdawgg.github.io/flagella-motor/vape-kayak/

## Branches and deploy

- **`website`** is the live branch. GitHub Pages serves the `docs/` folder from it.
- Development has been done on a Claude session branch, then pushed to both branches:
  `git push origin HEAD:<session-branch> HEAD:website`
- The repo's **default branch is still `ccr-75d22997-l5oywq`**. Set it to `website` in GitHub Settings → Branches. The old `ccr-*` branches can then be deleted.
- Pages deploys sometimes fail with "Deployment failed, try again later" or a timeout. A fresh commit retriggers it.
- Check a deploy: `gh api repos/sosejjdawgg/flagella-motor/actions/runs`

## Build (no npm, no dependencies)

```
node tools/bundle.cjs       # src/*.js -> flagella.html (one self-contained file)
node tools/build_site.cjs   # site/ + bundle -> docs/ (root = site, docs/play/ = game); leaves docs/vape-kayak/ alone
node tools/seo_check.cjs    # titles, structured data, links and sitemap of the built site, must print "problems: none"
node tools/tour.cjs         # headless Playwright regression: screenshots into tour-out/, must print "errors: none"
```

### Site nav, footer and Music page

- `tools/nav.cjs` writes the site-wide nav bar (logo, The motor, a Videos dropdown listing every video, Music, Open source, GitHub, Play) and the footer with the open-source notice. Styles are `site/nav.css`, the phone menu and chapter highlighting are `site/nav.js`.
- Pages put `<!--SITENAV-->` and `<!--SITEFOOT-->` where they go; `build_site.cjs` (main page, 404, Music) and `build_films.cjs` (Videos pages) fill them. The main page's chapter links are `SECTIONS` in `build_site.cjs`.
- **Music** (`docs/music/`) is the FLAGELLANS score lab, from `musiclab/index.html`. It plays the live score from `docs/js/score.js` (copied from `src/score.js`). The two recorded runs are committed by hand in `docs/music/media/`; render new ones with `node tools/score_preview.cjs`.

### Site name and SEO

- The site is **FLAGELLANS: Study and Play**, tagline "The #1 website for interactive flagellar study". `SITE_NAME`/`TAGLINE` live in `tools/nav.cjs`. The game is still called Flagella.
- `tools/seo.cjs` writes the main page's `<head>` (title, description, canonical, Open Graph/Twitter, JSON-LD WebSite + Organization + LearningResource + FAQPage) into `<!--SEO-->`, and the visible FAQ into `<!--FAQ-->`. FAQ answers must match the page's facts.
- The game page's SEO tags (VideoGame JSON-LD) are in the root `index.html`. `media/og.png` (1200x630) is the share image; `build_site.cjs` copies it and writes `robots.txt`.
- Titles and descriptions lead with what people search for, not the site name. Keep titles unique and under about 65 characters.
- `tools/sitemap.cjs` writes the sitemap; `lastmod` is the day a page's own sources last changed in git. A `robots.txt` in a sub-folder is ignored by crawlers, so on github.io the sitemap has to be submitted in Google Search Console and Bing Webmaster Tools.
- Google dropped FAQ rich results in May 2026. The FAQPage data is kept for other search engines. The flashcards use Google's Education Q&A (`Quiz`) markup, which is still supported.
- Fonts are served from `site/fonts/` (`fontLinks` in `tools/nav.cjs`), not from Google.

### Study guides (`docs/study/`)

- One page per topic students search for: structure and function, types of flagella, cilia vs flagella, run and tumble, flashcards. `study/pages.cjs` holds titles, descriptions, sources and images; `study/<slug>.html` holds the text; `study/flashcards.json` the cards. `build_site.cjs` builds them through `tools/build_study.cjs`.
- To add a guide: add an entry to `pages.cjs` and its HTML file, and it joins the hub, the main page, the "Keep studying" cards and the sitemap. Aim each guide at a question no other page answers, open with the short answer, and source every claim.
- `node tools/diagrams.cjs` redraws the diagrams and share cards into `study/img/` (Playwright and ffmpeg). The labelled motor is rendered from the site's own 3D model.
- Videos: only the tick-tock motor film is on the site. Reel 00 and the game trailer were retired on 2026-12-21; their old addresses redirect to `films/`.

### Main page layout and the cast

- Order: hero, "Start here" (what the motor is), "Who found it, and when" (timeline, sourced in Further reading), then the 3D explorer, then the chapters.
- Calm layout: each chapter shows a label, the opening paragraph and "The simple version" (written for ages 12+); the rest sits in a "Read more" drop-down (`details.more`). Fig. 1's extra controls and the sources fold away too. Part notes in the Fig. 1 list open on hover or tap.
- `site/cast.js` puts the game's own sprites on the page, straight from `src/gfx.js` (copied to `docs/js/gfx.js`; the page carries a hidden `<canvas id="game">` because gfx.js looks for one). It drives the "Meet the cast" cards (tap to wake) and the kinesin you feed with ATP (one ATP per step; it stops when it runs out).

### Videos (`docs/films/`)

- `films/films.json` lists the videos. **The first entry is the primary video**: it leads the landing page (`docs/films/index.html`) and the main page's video section (`<!--FILM-->` in `site/index.html`). Any other entry gets its own page and a card under the primary one.
- `node tools/build_films.cjs` builds the landing page, the other video pages, `.vtt` captions (when `caps` is not empty), redirects for retired pages (`RETIRED`) and the sitemap. Run `build_site.cjs` too, because the nav and main page also show the primary video. The shared player is `tools/films.cjs`, `films/player.css` and `films/player.js`.
- Media is committed by hand in `docs/films/media/` as `<slug>.mp4` and `<slug>.jpg`. Keep each MP4 under about 30 MB.
- A 16:9 version is picked up on its own: add `<slug>-wide.mp4` and `<slug>-wide.jpg`, then rebuild. Screens 900px and up then play the wide one, and phones keep the vertical one.
- `chapters` (`[seconds, colour, name, note]`) makes the "Jump to a part" list.

- The game page checks `play/version.json` (uncached) on load. If a browser served a stale copy, it reloads itself as `play/?v=<build>`, so testers always get the newest build.
- **Always run both build steps before committing.** `docs/` and `flagella.html` are committed build output.
- To run without bundling, serve the repo root and open `index.html` (ES modules).

## Code map (`src/`)

| File | Role |
| --- | --- |
| `config.js` | **All tuning lives here.** Sections: `VIEW, COLORS, WORLD, PLAYER, ENGINE, VAPING, XP, PICKUPS, BIOMES, RAM, KINESIN, LANDERS, SEA, BOSS, SHIPS, IMMUNITY, BANKS, HAZARDS, ENEMIES, SPAWN, WEAPONS, PASSIVES, EVOLUTIONS, LEVELUP, SHOP, FLAVOUR, LEGAL, REWARD, MUSIC, JUICE`. |
| `game.js` | State `G`, update loop, lane geometry, chunk generator `CHUNKS`, hazards and collision, enemies, sea/convoy/phage fleets, landers, kinesins. |
| `render.js` | Draws the world: banks, hazards (two passes: decks before septums), clouds, convoys, player, effects, HUD. |
| `gfx.js` | Canvas setup, 3×5 pixel font, every sprite (`SPR`), kinesin walk-cycle painter `makeKinesin`. |
| `mol.js` | Small sphere-based 3D molecule renderer: player cell motor, stators, phage, ATP synthase. |
| `lab.js` | Bakes molecule sprites; Motor Lab screen (labelled cutaway, visibility-dimmed labels); capsule and vent effects. |
| `boss.js` | Pilus boss. |
| `main.js` | Modes and screens: title, settings, audio page, shop, and so on. Exposes the debug handle `window.__vc`. |
| `platform.js` | Save (`localStorage['flagella.v1']`), input, SFX, volume. |
| `music.js` | Music player and bus. |
| `score.js` | The adaptive FLAGELLANS score: a 16-bit sample chip (BRR-encoded 32 kHz samples, chip echo) and the composition. It follows a `mood` that `moodOf()` in `main.js` builds every frame. See below. |
| `dev.js` | Developer menu: tap the version on the title screen and enter `1980`. Tabs: RUN, BUILD, SPAWN, WORLD, OPEN, BOSS, SAVE, DEBUG. |

Other folders:
- `site/` is the long-read website source.
- `media/` holds README images.
- `music/` holds the tracks.
- `vape-kayak/` is the archive.

### Legacy names in code

Code names are still kayak-era. The README has the full table.

| Code name | What it is in the game |
| --- | --- |
| kayak | player cell |
| vape | proton |
| bigVape | ATP |
| cash | sugar |
| tea | chaperone |
| orca / pod | kinesin convoy |
| barge | microtubule |
| pier | septum (deadly, pink) |
| deck | bridge membrane (passable) |
| gate | membrane wall with a pore |
| vine | actin |
| lighthouse | ATP synthase |
| swan / pap / tumble / piranha / mozzie / croc / puffer / gull / cutter | phage / antibody / tau / Bdellovibrio / free radical / amoeba / spore / antibiotic / jumbo phage |

## Conventions and gotchas

- **Art style:** hard-edged pixels only, with no arcs and no `fillText`.
- **Colours:** pink means solid and deadly membrane. See-through bridge decks are biome-tinted, never pink.
- **Hazard pool reorders on death** (`Pool.sweep` swaps the last item into the gap). Anything that must draw in a fixed order needs separate passes. This caused the "invisible septum" bug.
- **Lane width** steps up every 250 µm up to the open medium (`BIOMES.WIDEN`). Banks are drawn dim (`BIOMES.BANK_ALPHA`).
- **Kinesins** walk the walls and, past 150 µm, attack if you swim within `PROVOKE` px of their body or `PROVOKE_CARGO` px of the vesicle they hold out (then rest `REARM` s before they can be provoked again; walkers spawned before 150 µm wake up once you pass it): the vesicle winds up (blinks, swells), then fires a volley of cargo packets from wherever it is now. Packets home in on you with a limited turn rate, ride along with the scroll, and slow, shrink and fizzle after `SHOT_LIFE`; a hit does `DMG` of a normal hit (`G.cargo`, `KINESIN` in `config.js`). Rare: at most 2 alive, one every 7-13 s.
- **Debug handle `window.__vc`** (in `main.js`) is used by `tools/tour.cjs`:
  `G`, `DEV`, `SPR`, `hazards`, `enemies`, `newRun`, `devJump`, `orcaPod`, `fleet`, `devBoss`, `centreAt`, `face`, `LAB`, and others.
- **Headless tests** fake `requestAnimationFrame` and step with `__step(n)` (see the top of `tools/tour.cjs`).
- **Saves migrate older fields.** Dev settings key is `flagella.dev`, falling back to `vapekayak.dev`.

## Recent state (December 2026)

These are the latest shipped changes, all live:
- Bridge decks redrawn as lipid bilayers.
- Kinesins walking up both lane walls on a microtubule track.
- Convoy redrawn as a giant striding kinesin; underwater it's now an out-of-focus kinesin silhouette (`SPR.orcaShadow`).
- Bank props redrawn in biome colours: porin beta-barrel, phospholipid, proton, ATP, chemoreceptor, dendrite.
- Lock gates are pink membrane with a channel protein.
- Actin filaments replace the vines.
- Microtubules use tubulin colours.

Earlier changes:
- Music and sound settings page.
- Sugar-capsule shield.
- Stepped lane widening.
- Motor Lab labels dim when their part is hidden.
- Septum draw-order fix.

## Site figures (WebGL)

- `site/glmol.js` draws the site's figures with WebGL2, from the same `mol.js` models and palette as the game.
  Spheres are ray-traced impostors. A screen-space pass adds outlines, subunit seams, AO and fog, then applies the
  five-tone ramps. Pixel mode (the default) renders at half size and uses a Bayer dither, matching the game's
  look. The **Smooth** button in Fig. 1 switches every figure to full resolution.
- The page opens on the Fig. 1 explorer (no separate hero picture): a sticky section bar, a short title, the motor with a
  "Drag to explore" call to action, the parts list beside it, and guided views (`data-tour`, `TOURS` in `site.js`).
- `site/site.js` builds the figures: Fig. 1 explorer (orbit, Ctrl+wheel/pinch/buttons zoom, cutaway slider,
  click or hover to pick parts, CheY-P reverse, protons, speed, full screen), stator, switch, assembly (7 steps,
  driven by a per-sphere `birth` value in the vertex shader) and ATP synthase. Without WebGL2 it falls back to
  `mol.js`'s software `View`.
- `mol.js` exports `partTables()` for this. Rotation, switch and cutaway in the shader mirror `View.draw`, so keep
  the two in step if you change one.

## Player cell

- `bacterium(tier)` in `mol.js`: the envelope is built as nested shells, one more per tier (inner membrane, wall, outer
  membrane, sugar fringe, capsule), and `bakeCells` cuts away the near half (`CELL_CUT`) so the cytoplasm shows: a
  supercoiled nucleoid turning with the motor, drifting ribosomes, plasmids (tier 2+) and ATP granules (tier 3+).
  Flagella are kept short so the cell, not the tail, reads first.

## End game: OVERDRIVE

- When the build is complete (every weapon evolved, every passive maxed), the run enters **OVERDRIVE** (`OVERDRIVE` in
  `config.js`, `updateOverdrive` in `game.js`). Every 25 s the tier rises: enemy health x1.5 per tier, a little faster,
  more of them. **Elites** (`spawnElite`) arrive every few seconds: double size, pink brackets, a health bar, immune
  to the capsule shield, worth sugar. End-of-run sugar is multiplied by tier. `save.bestOd` is the end-game score.
- Level-ups past a complete build offer stacking mutations (VIRULENCE damage, SHARPER NOSE pickup range) via `G.mut`.
- Clutter control: your own weapon effects draw *under* hazards and enemies and thin out as build power grows
  (`OVERDRIVE.FX_MIN/FX_POWER`, `FXA` in `render.js`). Evolved Lysis and Megamotor no longer gain Gene Duplication
  copies. Stators are flagellin gold, not pink (pink = harmful). Enemies get a black halo; solid hazards in your column
  ahead get blinking pink brackets (`drawWarnings`).
- Dev menu RUN tab: OVERDRIVE +1, SPAWN ELITE. `window.__vc.maxBuild()` maxes everything for headless tests.

## Music: the adaptive FLAGELLANS score

- The default track for runs, menus and the boss (save field `scoreV` moved old saves onto it once). The old tracks are still in Settings, Music and sound.
- `moodOf()` in `main.js` hands it: `i` intensity (time survived, distance, weighted enemies and cargo near you, open medium, overdrive), `d` danger (by hits left: 1 hit = 1, 2 hits = 0.35), `rush` (engine burst right now), `gear` (engine + stators, 0-6), `power` (build strength x damage), the shop levels, biome, overdrive tier, boss, death, level and hp.
- Rhythm layers (bass, drums, lead) only change on phrase boundaries, with tier hysteresis (`TIER_UP`/`TIER_DOWN`). A step up gets a one-bar build (snare roll, noise riser, the pad filter opening, a beat of silence) and lands on a brass hit. Pads, filters, tempo, tick rate and the endless rising tone move continuously.
- Engine upgrades change the arrangement while the engine is pushing: sixteenth-note bass (2+), arpeggios (3+), breakbeat (4+), lead runs and offbeat brass (5+), the `drive` chord progression (6). Each stator adds a Euclidean metal tick.
- Stingers (level-up at most every 20 s, buy, area, overdrive, boss, win, death, hit) go out unmuffled.
- `node tools/score_preview.cjs [outdir]` renders example runs offline to WAV and MP3 (Playwright; about real time). `__vc.musicState().score` shows the live state.

## Ideas not done
- Repo description and topics: the API is blocked from the cloud sandbox, so set them by hand in GitHub.
