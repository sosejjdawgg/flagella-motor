// ============================================================================
//  FLAGELLA — every balance number lives in this file.
//  A fork of the canal-runner engine, reskinned as a bacterium driven by its flagellar motor.
//  Units: pixels (logical 360-wide screen), seconds, px/s unless noted.
// ============================================================================

export const VERSION = '0.1.0';
// Developer options: tap the version number on the title screen, then enter this code.
export const DEV_CODE = '1980';

export const VIEW = {
  W: 360,            // logical width (fixed)
  H_MIN: 640,        // 9:16
  H_MAX: 800,        // taller phones get more river instead of black bars
  PLAYER_Y: 0.68,    // the bacterium sits this far down the screen
};

// GINGER keeps its old name in code, but here it is flagellin gold: the colour of the motor and its tail.
// VAPE = proton cyan, CASH = sugar lime, TEA = chaperone violet. ENEMY = thin outline on hostiles (stator pink).
export const COLORS = { BG: '#000000', FG: '#ffffff', GINGER: '#f5b70a', ENEMY: '#ff3d8b', VAPE: '#4fe3ff', CASH: '#a6e23a', TEA: '#a77bff' };

export const WORLD = { PX_PER_M: 20 };

export const PLAYER = {
  SPEED_START: 105,       // scroll speed at 0 m
  SPEED_MAX: 190,         // scroll speed at SPEED_RAMP_M
  SPEED_RAMP_M: 2600,
  NUDGE: 250,             // lateral impulse per tap
  NUDGE_FRICTION: 7,      // higher = shorter, sharper nudge
  HOLD_REPEAT: 0.15,      // holding a side repeats the nudge
  TILT_SPEED: 230,        // max lateral speed from tilt
  TILT_FULL_DEG: 22,      // tilt angle for full speed
  HIT_W: 4, HIT_H: 12,    // half-size of the (forgiving) hitbox
  HP: 100,                // starting health; shown as a percentage of this
  HIT_DMG: 34,            // health lost per hit (enemy, debris, sandbar, vortex core, red bank)
  INVULN_HIT: 1.3,
  INVULN_LEVELUP: 1.2,
  PICKUP_R: 13,
  MAGNET_R: 34,
  MAGNET_PULL: 320,
};

export const ENGINE = {      // Flagellar Motor (meta unlock): every proton is a kick of thrust
  SPEED_MULT: 1.1,
  TUNING_SPEED: 0.02,                    // extra base speed per Engine Tuning level
  BURST_ADD: [24, 28, 33, 38, 45, 52],   // per vape, indexed by Engine Tuning level (0 = engine only)
  BURST_CAP: [80, 100, 120, 140, 165, 190], // top speed reached at the fifth tuning level
  BURST_DECAY: 1.5,              // exponential decay rate
  SHAKE: 0.75,
};

// cosmetic: every so often the cell pumps protons in and vents a cloud of spent ions behind it
export const VAPING = { EVERY: [3.5, 7], DRAG: 0.6, EXHALE: 1.0, PUFF_EVERY: 0.11 };

export const XP = {
  // protons-worth of XP to clear level `lvl`. First level-up lands at FIRST vapes, then each level costs more.
  FIRST: 50, STEP: 20, CURVE: 1.5,
  need: (lvl) => Math.round(XP.FIRST + XP.STEP * (lvl - 1) + XP.CURVE * (lvl - 1) * (lvl - 1)),
  VAPE: 1, BIG_VAPE: 5,
};

export const PICKUPS = {
  BIG_MULT: 5,
  BIG_CHANCE: 0.05,          // chance a pattern vape is upgraded to a big one
  SPIN_BASE: 5, SPIN_BIG: 2.5,
  SPIN_ACCEL: 2.2,           // rad/s gained per second on screen
  TEA_CHUNK_CHANCE: 0.07,    // chance a chunk has a cup of tea (heals a heart)...
  TEA_HURT_MULT: 3,          // ...multiplied when you're below full health
  TEA_HEAL: 34,
  TEA_FULL_XP: 5,            // XP instead, if already at full health
  CASH_VALUE: 5,
  CASH_CHUNK_CHANCE: 0.3,    // chance a chunk hides a cash bag
  DENSITY_PER_M: 0.00012,    // extra vapes in patterns per metre travelled
};

export const BIOMES = {
  NAMES: ['CYTOPLASM', 'CELL WALL', 'THE NEURON', 'EXTRACELLULAR SPACE'],
  EDGE_MARGIN: 50,           // the water never comes closer than this to the screen edge, so some bank always shows
  // riverbanks: [bright edge, land colour] per biome. The land fades to black towards the screen edges
  // through ordered dither. FADE rows are [distance from the edge, band width, pixel density].
  // the reel's membranes: pale cyan inner membrane, lime outer membrane with its sugar fringe, then tau-tangle magenta
  BANK_COLORS: [['#7fe8f0', '#1f7f9a'], ['#c8f04a', '#5f8f1f'], ['#ff4fa8', '#8a1f5a'], ['#ff4fa8', '#8a1f5a']],
  DECK_COLORS: ['#7fe8f0', '#c8f04a', '#b48cff', '#b48cff'],   // bridge membranes (never pink: pink is the septums)
  BANK_FADE: [[0, 12, 1], [12, 24, 0.5], [36, 36, 0.25]],   // like the PICO-8 cart: solid, chequered, sparse
  BANK_DITHER_PX: 3,         // size of one dither square (a PICO-8 pixel is about 3 of ours)
  DESERT_AT: 650,            // metres where the blend into the cell wall starts
  JUNGLE_AT: 1700,
  SEA_AT: 2500,              // the neuron's axon opens out into the open medium (level 4)
  BLEND: 220,                // metres a transition takes
  WIDTH: [176, 178, 180, 3600],   // lane width per biome before widening (the sea is so wide the banks leave the screen)
  // the lane widens in steps as you go: STEP px every EVERY metres (each step eases in over RAMP metres), up to MAX,
  // until the open medium takes over. About 176 px at the start, ~250 by the neuron's end
  WIDEN: { EVERY: 250, STEP: 8, RAMP: 70, MAX: 262 },
  // the banks are walls of membrane now, not a shoreline: kept quiet so the molecules read first
  BANK_ALPHA: { land: 0.5, edge: 0.65, deco: 0.45, prop: 0.8, danger: 0.9 },
  MEANDER: 52,               // max sideways wander of the canal centre
  CHUNK_GAP: [150, 130, 105, 90],// clear water between chunks
  // chunk pattern weights per biome [canal, desert, jungle]
  CHUNKS: {
    snake:    [5, 3, 3],
    lanes:    [3, 2, 1],
    cluster:  [1, 5, 2],
    barge:    [3, 2, 1],
    bridge:   [2, 1, 0.5],
    lock:     [1.5, 0.5, 0],
    debris:   [2, 1, 1],
    vortex:   [0.6, 1.5, 4],
    sandbars: [0, 4, 0],
    vines:    [0, 0, 5],
  },
};

// Shield from the shop: recharge time in seconds per level. Big enemies (crocs) ignore it.
// Ramming: while boosting, the very tip of the kayak destroys any enemy it hits, at the cost of some boost.
// The rest of the kayak stays vulnerable. (Boost comes from the Vape Engine.)
export const RAM = { MIN_BURST: 30, TIP_Y: 17, TIP_W: 3, TIP_H: 4, BOOST_KEEP: 0.5, BOOST_KEEP_BIG: 0.2 };

// (code still calls it the sea) Level 4: OPEN MEDIUM, outside the cell. Lighthouses are ATP SYNTHASE towers: each
// one's proton beam points at the next. Reaching one isn't food, but it powers up every weapon.
// Kinesins: scenery, walking hand over hand up microtubules laid along the inside of each lane wall, hauling
// vesicles of cargo. They never hurt you; you just overtake them. Canal biomes only.
export const KINESIN = {
  EVERY: [7, 13],         // seconds between new walkers
  CYCLE: 1.5,             // seconds for one full cycle: two steps, each head striding two tubulin dimers. Unhurried
  MAX: 2,                 // alive at once
  // CARGO VOLLEY: swim too close to a walker and it takes offence: it winds up (its vesicle blinks and swells), then flings cargo packets
  // at you one after another, always from where it is now. Each packet homes in on you with a limited turn rate, so a
  // sharp side-step makes it overshoot, and it slows, shrinks and fizzles out after a couple of seconds
  START_M: 150,           // they only walk past harmlessly before this (a walker that spawned earlier arms itself once you pass it)
  PROVOKE: 62,            // come this close to its body on the wall (px) and it attacks...
  PROVOKE_CARGO: 34,      // ...or this close to the vesicle it holds out, so swimming through any part of it counts. Down the middle of the lane it leaves you alone
  REARM: 4,               // seconds after a volley before it can be provoked again
  WARN: 0.5,              // seconds of wind-up
  SHOTS: 4, SHOTS_PER_KM: 1, SHOT_EVERY: 0.36,   // packets per volley (more further in), seconds between them
  SHOT_SPEED: 155,        // launch speed relative to you...
  SHOT_TURN: 2.0,         // ...turning at most this many radians a second towards you...
  SHOT_LIFE: 2.4,         // ...for this long, slowing and shrinking all the way, then gone
  SHOT_R: 6,
  DMG: 0.8,               // each packet that hits does this fraction of a normal hit
  ALPHA: 0.85,
  TRACK_ALPHA: 0.45,      // the microtubule track along the wall
  TRACK: ['#9fe0b0', '#4fa878'],   // alpha- and beta-tubulin: one dimer is 24 px (the walkers are drawn double), the kinesin step
};

// Phages landing on the shore: they drift in from beyond the bank (their shadow grows where they will land),
// plant their legs, contract their tail and inject a burst of enemies into the river. Canal biomes only.
export const LANDERS = {
  START_M: 120,           // none before this
  EVERY: 10,              // seconds between landings at the start...
  EVERY_MIN: 4.5,         // ...shrinking with distance, to this
  EVERY_PER_KM: 0.45,     // 1 / (1 + km * this)
  FALL: 2.4, LAND: 0.45, INJECT: 1.4,   // seconds in each phase
  LEAD: 175,              // px ahead of the player where it injects (it lands further up, the river brings it to you)
  BROOD: [2, 3, 4, 5],    // enemies injected, by biome
  TYPES: [['swan', 'swan', 'pap'], ['swan', 'tumble'], ['swan', 'piranha', 'tumble'], ['swan', 'pap']],
  PUSH: 70,               // how fast the brood shoots out into the river
};

export const SEA = {
  SPEED_MULT: 0.5,            // forward drift is slower out here: it's an arena, not a race
  CAM_FOLLOW: 3,              // how quickly the camera catches the kayak
  // free roam: in open water you paddle any direction with a floating analog stick (or arrows / WASD)
  ROAM_SPEED: 135,            // top paddling speed (x Big Paddle; the Vape Engine's boost adds on top)
  ROAM_ACCEL: 14,             // snappy, like DOGPARK: she's at the stick's speed almost at once...
  ROAM_STOP: 12,              // ...and stops almost at once when you let go
  JOY_DEAD: 0.16, JOY_MIN: 0.34, JOY_CURVE: 1.5,   // DOGPARK's throttle: a dead zone, a slow creep, then up to full
  CURRENT: 0,
  DASH_MUL: 2.6, DASH_T: 0.24, DASH_CD: 1.1,       // dash: tap (or a second finger / Space): a burst you can't be hurt during
  AREA: 0.85,                 // her weapons reach a little less far out here
  TURN: 9,                    // how fast the kayak swings round to face her heading
  PLAYER_Y: 0.55,             // the kayak sits nearer the middle of the screen at sea
  CAM_LEAD: 0.4, CAM_LEAD_MAX: 90,   // the camera looks ahead in the direction you paddle
  PICKUP_EVERY: 1.3,          // a patch of vapes appears off screen around you this often
  CULL: 1000,                 // pickups and hazards this far away are tidied up
  RATE: 2.4,                  // enemies/sec when the sea starts...
  RATE_GROWTH: 0.045,         // ...growing by this fraction every second you survive
  WAVE_EVERY: 16,             // seconds between surround waves
  WAVE_BASE: 18, WAVE_GROW: 6, // a wave is a full ring of this many (+ GROW per wave)
  ENEMY_SPEED: 1.3,           // everything homes in on you, at this multiple of its normal speed...
  SPEED_GROWTH: 0.003,        // ...plus this much faster per second at sea
  HP_TAU: 50,                 // enemy health grows x2.7 every this many seconds at sea: the sea always wins in the end
  DESPAWN: 950,               // enemies this far away give up
  MAX_ALIVE: 280,
  TABLE: { swan: 2, pap: 3, piranha: 3, mozzie: 3, croc: 0.5, puffer: 1 },
  HP_MULT: 1,                 // sea enemy health x (1 + (build power / POWER_REF)^2): barely tougher for an ordinary build,
  POWER_REF: 13,              // much tougher for a stacked one (build power = weapon levels + 3 per evolution + half passive levels)
  VAPE_CLUSTERS: 3,           // vape patches scattered per sea chunk
  LIGHTS: false,              // ATP synthases out in the medium: off until they get a new boss
  LIGHT_FIRST_M: 60,          // the first lighthouse, this far into the sea (nearly dead ahead)
  LIGHT_GAP_M: [120, 170],     // forward distance between lighthouses
  LIGHT_SIDE: [180, 460],     // and sideways
  LIGHT_R: 44,                // paddle this close to visit
  LIGHT_DMG: 0.1,             // +10% damage to every weapon per synthase reached
  BEAM_LEN: 1200, BEAM_SPREAD: 0.11,
  // killer whale pods: can't be vaped. Warned by a dotted line, then a pod sweeps across, surfacing and diving.
  // Only surfaced convoys can hit you, and a hit sends the cell spinning. Zorya defence doesn't help.
  ORCA_FIRST: 14, ORCA_EVERY: [9, 14], ORCA_EVERY_MIN: 5,   // seconds; the gap shrinks the longer you survive
  ORCA_WARN: 1.5, ORCA_SPEED: 250, ORCA_GAP: 62, ORCA_HIT_LEN: 26, ORCA_HIT_W: 11,
  ORCA_POD: [3, 8], ORCA_POD_GROW: 45,                     // pod size: +1 whale per this many seconds at sea
  ORCA_HIT: 1.6, ORCA_KNOCK: 330, ORCA_FLIP: 0.8,         // damage (x a normal hit), shove, seconds spinning
  GULL_FIRST: 25, GULL_EVERY: [7, 11], GULL_FLOCK: [5, 9],
  VORTEX_CHANCE: 0.12,        // whirlpools out at sea, per chunk
};

// Synthase bosses (boss.js): each ATP synthase in the open medium starts a fight, each a homage to a retro classic.
// The first is Snake, reskinned as a TYPE IV PILUS: it grows one pilin at a time, like the reel's chapter 5.
export const BOSS = {
  ORDER: [],                              // bosses at synthases out in the open medium: none for now
  // the guardian: crossing this invisible line (all the way across, bank to bank) as the medium opens starts the
  // Pilus. 0.6 of the way through the neuron-to-medium blend: free-roam has started and the water is wide enough
  GUARD_AT: 0.6,
  LCD: { FLOOR: '#0e2a10', GRID: '#24502a', EDGE: '#8bac0f', SNAKE: '#9bbc0f', HEAD: '#c4e04a', SNAKE_DARK: '#0f380f' },
  SNAKE: {
    N: 26, CELL: 16,                      // a 26x26 grid round the lighthouse (its 2x2 middle is a wall)
    START_LEN: 6, EGGS: 3,                // eggs on the board at once
    TICK: 0.15, TICK_MIN: 0.085, TICK_PER_SEG: 0.0025,   // seconds per step: it speeds up as it grows
    EGG_GROW: 1, PLAYER_EGG: 1,           // segments gained per egg (snake), flagellum lengths gained per egg (you)
    CUT: 3, STUN: 0.6, DIE_AT: 4,         // hitting your tail costs it 3 segments; at 4 or fewer it's finished
    AGGRO_CELLS: 6,                       // it hunts you when you're this close and it's at least as long as your tail
    EGG_R: 15, HEAD_R: 11, BODY_R: 10, TAIL_GAP: 17,
    HP: 3,                                // three hits and he's dead (a slice, him hitting your tail, or a crash)
    HIT_SPEED: [1, 0.78, 0.6],            // step time per phase: every hit makes him faster...
    HIT_AGGRO: [6, 10, 99],               // ...and angrier: how close you must be before he hunts you
    HIT_INV: 1.4,                         // after a hit he can't be hit again for this long
    BREAK_AT: 1,                          // with this many lives left he smashes the walls: the arena wraps round
    LOOK: [0, 0.35, 0.6],                 // seconds ahead he predicts you, per phase
    SLICE_FROM: 4, SLICE_R: 11, SLICE_CD: 0.35,   // your tail slices its body from the 5th segment back (the neck is guarded); one kayak per slice
    INTRO: 4.1, REWARD_CASH: 50, REWARD_LEVELS: 3,
    // the arrival, in seconds, while you're held still: the screen blinks, bars wipe it to black and open again on the
    // arena, the grid builds out from the middle, the border races round and slams shut, the snake slithers in. No words
    T_BLINK: [0, 0.9], T_WIPE: [0.9, 1.35], T_OPEN: [1.5, 1.9], T_GRID: [1.7, 2.5], T_WALL: [2.4, 3.0], T_SNAKE: 3.1,
  },
};

// JUMBO PHAGES (code: cutters): they keep their distance, circle you and fire DNA darts (code: shells).
export const SHIPS = {
  FLEET_FIRST: 28, FLEET_EVERY: [18, 26], FLEET: [3, 6], FLEET_GROW: 60,   // +1 boat per this many seconds at sea
  RANGE: 175, FIRE_EVERY: 2.2, SHELL_SPEED: 150, SHELL_LIFE: 3.2, SPREAD: 0.12,
};

export const IMMUNITY = { COOLDOWN: [10, 8, 5, 3, 2], RADIUS: 21 };

// Late game: the membranes go toxic and hurt on contact, and extra hazards hug the sides.
export const BANKS = {
  DANGER_AT_M: 1500,          // distance where the banks go live
  PUSH: 170,                  // shove back toward the middle after touching one
  SIDE_DEBRIS_CHANCE: 0.7,    // per chunk: debris tucked against a bank
  SIDE_BARGE_CHANCE: 0.25,    // per chunk: a moored barge against a bank
};

export const HAZARDS = {
  DEBRIS: { trolley: [12, 9], barrel: [6, 5], cone: [6, 5] },   // collision half-sizes [w, h] per kind
  VORTEX_R: 64, VORTEX_PULL: 300, VORTEX_CORE: 9,
  VORTEX_JUNGLE_MULT: 1.6,
  SANDBAR_SLOW: 0.45, VINE_SLOW: 0.55, VINE_STEER: 0.35,
  SLOW_RECOVER: 0.3,           // after a snag, speed climbs back steadily: this much of full speed per second
  BARGE_MOVE_CHANCE_PER_KM: 0.3,
  BARGE_VX: 18,
  FAKE_REVEAL: 120,            // heat-haze fakes vanish this close
};

// mode: drift = floats down, steering at you. chase = hunts you once close.
// turn = how sharply a chaser can change heading (rad/s): low = easy to side-step.
// stamina = seconds of chasing before it gives up and drifts off.
export const ENEMIES = {
  // swan = PHAGE, pap = ANTIBODY, tumble = TAU TANGLE, piranha = BDELLOVIBRIO (a bacterium that eats bacteria),
  // mozzie = FREE RADICAL, croc = AMOEBA, puffer = SPORE, gull = ANTIBIOTIC, cutter = JUMBO PHAGE.
  // hp: one level-1 lysozyme burst (9 damage) kills a phage or antibody in the cytoplasm. Wall and neuron enemies
  // are tougher, and every enemy gains HP_GROWTH_PER_KM, so damage upgrades are needed to keep one-shotting.
  swan:    { hp: 6,  r: 6, speed: 22, steer: 9,  mode: 'drift',  xp: 1, drop: 0.4 },
  pap:     { hp: 8,  r: 6, speed: 46, steer: 0,  mode: 'chase',  xp: 2, drop: 0.5, turn: 0.9, stamina: 5 },
  tumble:  { hp: 11, r: 6, speed: 30, steer: 70, mode: 'bounce', xp: 1, drop: 0.4 },
  piranha: { hp: 15, r: 5, speed: 66, steer: 0,  mode: 'chase',  xp: 2, drop: 0.45, turn: 1.3, stamina: 6 },
  mozzie:  { hp: 3,  r: 3, speed: 84, steer: 0,  mode: 'chase',  xp: 1, drop: 0.25, turn: 2.0, stamina: 7 },
  croc:    { hp: 70, r: 9, speed: 26, steer: 14, mode: 'drift',  xp: 8, drop: 1, big: true, tea: 0.3 },   // tea: chance to drop a chaperone
  // open sea only. resist: fraction of vape damage shrugged off
  puffer:  { hp: 16, r: 7, speed: 30, steer: 0,  mode: 'drift',  xp: 5, drop: 1, resist: 0.65 },   // spore: a hard coat shrugs off most of it
  gull:    { hp: 6,  r: 5, speed: 190, steer: 0, mode: 'dive',   xp: 1, drop: 0.2 },                // antibiotic capsules: dive in V flocks
  cutter:  { hp: 90, r: 12, speed: 70, steer: 0, mode: 'ship',   xp: 14, drop: 1, big: true },      // jumbo phage: keeps its distance and fires DNA
};

export const SPAWN = {
  START_M: 50,                       // no enemies before this
  RATE: [0.55, 1.2, 3.2],             // enemies/sec per biome at biome start
  RATE_GROWTH_PER_KM: 0.7,           // multiplicative growth: rate *= 1 + km * this
  // enemy numbers also follow the player's level, so slow levellers aren't swamped and strong builds get a horde
  LEVEL_BASE: 0.55, LEVEL_PER: 0.045, LEVEL_MAX: 1.8,
  MAX_ALIVE: 150,
  HP_GROWTH_PER_KM: 0.35,           // enemy hp *= 1 + km * this
  PACK_CHANCE: [0.05, 0.15, 0.45],   // chance a spawn is a pack
  PACK_SIZE: [3, 5, 9],
  BEHIND_CHANCE: [0, 0.1, 0.25],     // chasers that come from behind
  CHASE_RANGE: 240,
  TABLE: [                           // weights per biome
    { swan: 5, pap: 2 },
    { swan: 1, pap: 4, tumble: 4, croc: 0.4 },
    { pap: 2, piranha: 5, mozzie: 6, croc: 0.8 },
  ],
};

// ---- In-run weapons. Each array entry is one level. -------------------------
export const WEAPONS = {
  cloud: {
    // each puff hits each enemy ONCE for `dmg`. Level 1 one-shots the canal's swans and paps;
    // tougher biomes (and enemy health growth with distance) need the upgrades.
    name: 'LYSOZYME BURST', maxLvl: 6, speed: 95,
    levels: [
      { dirs: 1, dmg: 9,  cd: 1.05, size: 13, life: 0.5, prox: 95 },
      { dirs: 1, dmg: 12, cd: 0.9,  size: 15, life: 0.55, prox: 115 },
      { dirs: 3, dmg: 14, cd: 0.85, size: 16, life: 0.6 },
      { dirs: 3, dmg: 17, cd: 0.75, size: 18, life: 0.65 },
      { dirs: 4, dmg: 21, cd: 0.7,  size: 20, life: 0.7 },
      { dirs: 6, dmg: 26, cd: 0.6,  size: 22, life: 0.75 },
    ],
    evo: { dirs: 8, dmg: 48, cd: 0.5, size: 26, life: 0.8 },   // gene duplication adds no directions once evolved
    desc: ['', 'MORE ENZYME, FASTER', 'THREE DIRECTIONS, ALWAYS ON', 'BIGGER, STRONGER', 'FOUR DIRECTIONS', 'SIX DIRECTIONS'],
  },
  trail: {
    name: 'SLIME TRAIL', maxLvl: 5, tick: 0.25, every: 0.1,
    levels: [
      { dmg: 3, r: 11, life: 1.2 }, { dmg: 4, r: 13, life: 1.5 }, { dmg: 6, r: 15, life: 1.8 },
      { dmg: 8, r: 17, life: 2.2 }, { dmg: 10, r: 20, life: 2.6 },
    ],
    evo: { dmg: 18, r: 34, life: 4 },
    desc: ['A STICKY WAKE THAT DIGESTS ENEMIES', 'THICKER SLIME', 'STRONGER SLIME', 'LONGER TRAIL', 'MUCH THICKER SLIME'],
  },
  nova: {
    name: 'PROTON PULSE', maxLvl: 5, expand: 300,
    levels: [
      { dmg: 12, cd: 6, r: 85 }, { dmg: 18, cd: 5.4, r: 105 }, { dmg: 24, cd: 4.8, r: 125 },
      { dmg: 32, cd: 4.2, r: 150 }, { dmg: 42, cd: 3.6, r: 175 },
    ],
    evo: { dmg: 95, cd: 2.8, r: 440 },
    desc: ['THE MEMBRANE DUMPS ITS PROTON GRADIENT IN ONE BLAST', 'BIGGER PULSE', 'FASTER, STRONGER', 'BIGGER PULSE', 'HUGE PULSE'],
  },
  storm: {
    // each orbiting cloud pops on the first enemy it touches (one hit for `dmg`), then regrows after `respawn` seconds
    name: 'STATOR RING', maxLvl: 5, spin: 3.2, grow: 0.25,
    levels: [
      { n: 2, dmg: 10, r: 9,  orbit: 36, respawn: 3.5 }, { n: 3, dmg: 12, r: 10, orbit: 40, respawn: 3.0 },
      { n: 3, dmg: 15, r: 11, orbit: 46, respawn: 2.6 }, { n: 4, dmg: 18, r: 12, orbit: 52, respawn: 2.2 },
      { n: 5, dmg: 22, r: 13, orbit: 58, respawn: 1.8 },
    ],
    evo: { n: 7, dmg: 40, r: 11, orbit: 62, outer: 4, respawn: 1.0 },   // gene duplication adds no stators once evolved
    desc: ['STATORS CIRCLE THE CELL LIKE THE MOTOR\'S OWN RING AND POP ON ENEMIES', 'THIRD STATOR', 'WIDER, STRONGER', 'FOURTH STATOR', 'FIFTH STATOR'],
  },
};

// ---- In-run passives. Value is per level. -----------------------------------
export const PASSIVES = {
  lungs:  { name: 'BIGGER GRADIENT', maxLvl: 5, per: 0.2, desc: '+20% SIZE FOR EVERY BURST, RING AND TRAIL' },
  extra:  { name: 'GENE DUPLICATION', maxLvl: 3, desc: '+1 COPY OF EVERY WEAPON EXCEPT SLIME TRAIL',
            novaGap: 0.3, miniRing: { size: 0.55, side: 55, up: 1.4 } },   // extra Big Vape Clouds follow 0.3s apart; extra rings are small, drift sideways and forward
  rings:  { name: 'C-RINGS',  maxLvl: 5, desc: 'SHEDS COPIES OF THE MOTOR\'S C-RING: GROWING HOOPS THAT CUT THROUGH ENEMIES', speed: 60, band: 7,
            levels: [{ dmg: 10, cd: 3.2, r: 42, life: 1.4 }, { dmg: 14, cd: 2.9, r: 52, life: 1.5 }, { dmg: 18, cd: 2.6, r: 62, life: 1.6 },
                     { dmg: 24, cd: 2.3, r: 74, life: 1.7 }, { dmg: 30, cd: 2.0, r: 88, life: 1.8 }] },
  chain:  { name: 'CHEY SWITCH', maxLvl: 5, per: 0.08, desc: '-8% COOLDOWNS. THE MESSENGER FLIPS THE MOTOR FASTER' },
  linger: { name: 'BIOFILM',     maxLvl: 5, per: 0.15, desc: '+15% DURATION FOR EVERY BURST AND TRAIL' },
  magnet: { name: 'CHEMOTAXIS',   maxLvl: 5, per: 0.3,  desc: '+30% PICKUP RANGE. SMELL THE FOOD' },
  paddle: { name: 'LONGER FLAGELLUM',  maxLvl: 3, per: 0.12, desc: '+12% STEERING' },
  hivis:  { name: 'THICKER WALL', maxLvl: 3, per: 34,   desc: '+34% MAX HEALTH AND A FULL HEAL' },
};

// weapon at max level + this passive (any level) => evolution offered
export const EVOLUTIONS = {
  cloud: { needs: 'lungs',  name: 'LYSIS',          desc: 'EIGHT DIRECTIONS. NON-STOP. ENORMOUS.' },
  storm: { needs: 'chain',  name: 'MEGAMOTOR',      desc: 'SEVEN MOTORS, ONE PROPELLER. A DOUBLE RING OF STATORS.' },
  nova:  { needs: 'rings',  name: 'ION STORM',       desc: 'THE WHOLE GRADIENT AT ONCE. CLEARS THE SCREEN.' },
  trail: { needs: 'linger', name: 'SUGAR COAT',     desc: 'A VAST, LINGERING WAKE OF CAPSULE SLIME.' },
};

export const LEVELUP = { OWNED_WEIGHT: 3, NEW_WEIGHT: 1, EVO_WEIGHT: 8, FILLER_CASH: 10 };

// ---- Between-run shop. costs[] length = max level. --------------------------
export const SHOP = [
  { id: 'engine',  name: 'FLAGELLAR MOTOR', costs: [40], desc: 'EVERY PROTON = SPEED BURST.', flavour: 'THE TINIEST ENGINE ON EARTH.' },
  { id: 'turbo',   name: 'MORE STATORS',  costs: [70, 140, 240, 360, 500], desc: 'FASTER, BIGGER SPEED BURSTS.', needs: 'engine', flavour: 'EACH STATOR ADDS TORQUE. UP TO 11.' },
  { id: 'starter', name: 'PRIMED ENZYME', costs: [80, 220], desc: 'START WITH A STRONGER BURST.', flavour: 'FOLDED AND READY BEFORE YOU HATCH.' },
  { id: 'xp',      name: 'GENE TRANSFER', costs: [30, 60, 100, 160, 240], desc: '+10% XP.', per: 0.1, flavour: 'BORROW YOUR NEIGHBOUR\'S BEST GENES.' },
  { id: 'cash',    name: 'GLYCOLYSIS',    costs: [30, 60, 100, 160, 240], desc: '+20% SUGAR.', per: 0.2, flavour: 'SPLIT THE SUGAR. KEEP THE CHANGE.' },
  { id: 'magnet',  name: 'MAGNETOSOMES',  costs: [25, 50, 90, 140, 200], desc: '+15% PICKUP RANGE.', per: 0.15, flavour: 'A CHAIN OF TINY MAGNETS INSIDE YOU.' },
  { id: 'heart',   name: 'CAPSULE',       costs: [60, 120, 200, 300], desc: '+25% MAX HEALTH.', per: 25, flavour: 'A THICK SUGAR COAT. HARD TO SWALLOW.' },
  { id: 'immunity', name: 'ZORYA DEFENCE', costs: [80, 150, 250, 400, 600], desc: 'SHIELD KILLS ENEMIES ON TOUCH.', flavour: 'ANTI-PHAGE. RECHARGE 10S, THEN 8, 5, 3, 2.' },
];

// ---- flavour text: real facts from the molecular-motor films that inspired this fork -----------
export const FLAVOUR = {
  DEATH_TITLES: ['LYSED!', 'LYSED!', 'DIGESTED!', 'DENATURED!'],
  TIPS: [
    'A FLAGELLAR MOTOR SPINS UP TO 100 TURNS A SECOND.',
    'THE MOTOR CAN REVERSE IN A FRACTION OF A SECOND. THEN YOU TUMBLE.',
    'PROTONS FLOWING THROUGH THE STATORS TURN THE ROTOR.',
    'THE TAIL GROWS FROM THE TIP, ONE SUBUNIT AT A TIME.',
    'EVERY FULL TURN OF ATP SYNTHASE MAKES THREE ATP.',
    'KINESIN WALKS IN 8 NANOMETRE STEPS. ONE ATP PER STEP.',
    'CHEY-P DOCKS ON THE C-RING AND FLIPS THE MOTOR.',
    'MO-1 SPINS SEVEN MOTORS INSIDE ONE SHEATH.',
    'BACTERIA HAVE EYES AND A NOSE. THEY SMELL FOOD WITH RECEPTOR ARRAYS.',
    'TYPE IV PILI GRAB, STICK AND PULL. STRONGEST PULL IN BIOLOGY.',
    'THE KAI CLOCK KEEPS 24 HOURS WITH THREE PROTEINS. NO GEARS.',
  ],
  CAUSES: {
    dev: 'PULLED BY A DEVELOPER', snake: 'REELED IN BY THE PILUS', cutter: 'INJECTED BY A JUMBO PHAGE', orca: 'RUN OVER BY A KINESIN CONVOY', kinesin: 'HIT BY KINESIN CARGO', puffer: 'CRACKED ON A SPORE', gull: 'DOSED WITH ANTIBIOTICS',
    barge: 'RAMMED A MICROTUBULE', pier: 'HIT A SEPTUM', gate: 'SHUT OUT BY A PORIN', vortex: 'SUCKED INTO A PROTON PUMP',
    debris: 'CLOGGED BY AMYLOID', bank: 'TOUCHED A TOXIC MEMBRANE', sandbar: 'STUCK IN A LIPID RAFT', swan: 'INFECTED BY A PHAGE', pap: 'TAGGED BY AN ANTIBODY',
    tumble: 'KNOTTED IN TAU', piranha: 'EATEN BY BDELLOVIBRIO', mozzie: 'OXIDISED BY FREE RADICALS', croc: 'SWALLOWED BY AN AMOEBA',
  },
};

// ---- legal / about screen (Settings > About & Legal) -------------------------
export const LEGAL = [
  'ABOUT',
  'A SCIENCE-FLAVOURED ARCADE GAME ABOUT A BACTERIUM AND ITS FLAGELLAR MOTOR. THE BIOLOGY IS SIMPLIFIED FOR PLAY: THE TIPS ARE REAL, THE WEAPONS ARE NOT.',
  'FREE. NO PROFIT.',
  'THIS GAME IS FREE AND NON-COMMERCIAL. NO SALES, NO ADS, NO DONATIONS, NO PROFIT.',
  'PRIVACY',
  'NO ACCOUNTS, NO TRACKING, NO DATA COLLECTED. YOUR PROGRESS IS SAVED ONLY ON THIS DEVICE.',
  'MUSIC',
  'RIDING A UFO AND ARABIAN DANCER BY HARAYU, USED UNDER CREATIVE COMMONS CC-BY 3.0. TRIMMED AND LOOPED FOR THIS GAME. LINKS ARE ON THE GAME PAGE.',
];

export const REWARD = { CASH_PER_100M: 1, CASH_PER_LEVEL: 1 };

export const MUSIC = {
  VOLUME: 0.5,
  MUFFLE_HZ: 550,          // low-pass cutoff while a menu is up
  MUFFLE_GAIN: 0.75,       // and slightly quieter
  XFADE: 2.5,              // seconds to crossfade between tracks
  FADE_IN_FIRST: 5,        // the very first music of a session eases in this slowly
  FADE_IN: 3,              // every later track start
  OPENER: null,            // no opening track in this fork: the biome tracks play from the start
  BIOME_TRACKS: ['ufo', 'arab', 'ufo', 'arab'],
  // what the settings can pick, for runs, menus and boss fights (null in a list = silence)
  NAMES: { score: 'FLAGELLANS', auto: 'BY AREA', shuffle: 'SHUFFLE', ufo: 'RIDING A UFO', arab: 'ARABIAN DANCER', menu: 'CHIPTUNE', snake: 'BOSS THEME', same: 'NO CHANGE', off: 'SILENCE' },
  RUN_CHOICES: ['score', 'auto', 'shuffle', 'ufo', 'arab', 'menu', 'snake', 'off'],
  MENU_CHOICES: ['score', 'menu', 'ufo', 'arab', 'snake', 'off'],
  BOSS_CHOICES: ['score', 'snake', 'same', 'ufo', 'arab', 'menu', 'off'],
  SHUFFLE: ['ufo', 'arab', 'menu', 'snake'],   // cytoplasm, cell wall, neuron, open medium: the track changes with the scenery
  MENU_BPM: 124,
  // loop points are in seconds within the trimmed files; found by waveform matching
  TRACKS: {
    ufo:  { src: 'music/ufo.mp3',  loopStart: 23.690356, loopEnd: 62.607 },   // "Riding a UFO": intro once, then B + A' forever
    arab: { src: 'music/arab.mp3', loopStart: 19.12,     loopEnd: 51.12 },    // "Arabian Dancer": quiet lead-in once, then the 32 s body
  },
};

// ---- end game -----------------------------------------------------------------------------------------------------
// OVERDRIVE: once the build is complete (every weapon evolved, every passive maxed) the run stops handing out upgrades
// and starts climbing. Every TIER_EVERY seconds the tier goes up: enemies get tougher, faster and more numerous, and
// ELITES turn up: big, armoured and marked, worth sugar. The best tier reached is saved: that's the end-game score.
export const OVERDRIVE = {
  TIER_EVERY: 25,              // seconds per tier
  HP: 1.5,                     // enemy health x HP^tier: a complete build deals ~1000 damage a second, so this has to climb fast
  SPEED: 0.07,                 // canal enemies move x (1 + tier * SPEED)
  RATE: 0.25,                  // spawn rate x (1 + tier * RATE)
  ELITE_EVERY: [9, 3.5],       // seconds between elites at tier 1, shrinking to the second number by tier 8
  ELITE_HP: 4000,              // an elite's health at tier 1 (x HP per tier after that): a few seconds of focused fire
  ELITE_SCALE: 2,              // drawn this much bigger, with a hit radius to match
  ELITE_CASH: 3,               // sugar per elite, x tier
  CASH_PER_TIER: 0.25,         // sugar paid at the end of the run x (1 + tier * this)
  // level-ups past a complete build: small stacking mutations instead of filler
  MUT_DMG: 0.08,               // +8% damage per VIRULENCE
  MUT_MAGNET: 0.15,            // +15% pickup range per CHEMOTAXIS+
  FX_MIN: 0.4,                 // your own weapon effects fade as your build grows, down to this opacity,
  FX_POWER: 55,                //   reached at this build power, so enemies and obstacles stay readable
};

export const JUICE = {
  SPEED_FX: 0.5,           // 0..1: how many / how long the speed lines are (1 = original)
  SHAKE_HIT: 6, SHAKE_KILL: 0.6, SHAKE_NOVA: 3, SHAKE_DEATH: 12,
  HITSTOP_DEATH: 0.45, MAX_FLOATERS: 48, MAX_PARTICLES: 500,
};
