import { ORBIT_LAYOUTS, WORMHOLE_PORTALS } from "./orbit-layouts.js";
/** Authoritative flight simulation. Solo runs locally; co-op runs on the server. */

import { canLandOn, landingFor, sectorForBody, surfaceFact } from "./eva.js";
import { chainFor, discoveryById } from "./learn.js";
import { sanitizeLogo, sanitizeShipName } from "./emblems.js";

export { sanitizeLogo, sanitizeShipName };

export const W = 1280;
export const H = 720;

const SHIP_IDS = ["cyan", "magenta", "amber", "lime"];
const PATTERN_IDS = ["solid", "stripes", "chevron", "hex", "camo", "starlight"];
const TRAIL_IDS = ["ion", "plasma", "solar", "emerald", "crimson", "violet", "rainbow"];
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const CLASS_IDS = ["lancer", "bulwark", "wayfarer"];
const POD_IDS = ["pulse", "plasma", "spread", "torpedo", "beam"];
const NACELLE_IDS = ["standard", "overdrive", "endurance", "shield"];
const UTILITY_IDS = ["none", "sensor", "repair", "emp"];
const FLIGHT_SPEED = 24;
export const DESTINATIONS = {
  mercury: { stage: 1, sector: "mercury", palette: "earth", galaxy: "milkyway", name: "Mercury", label: "MERCURY" },
  venus: { stage: 1, sector: "venus", palette: "mars", galaxy: "milkyway", name: "Venus", label: "VENUS" },
  earth: { stage: 1, sector: "earth", palette: "earth", galaxy: "milkyway", name: "Earth / Moon", label: "EARTH / MOON" },
  mars: { stage: 2, sector: "mars", palette: "mars", galaxy: "milkyway", name: "Mars / Phobos", label: "MARS / PHOBOS" },
  jupiter: { stage: 3, sector: "jupiter", palette: "jupiter", galaxy: "milkyway", name: "Jupiter / Europa", label: "JUPITER / EUROPA" },
  saturn: { stage: 4, sector: "saturn", palette: "saturn", galaxy: "milkyway", name: "Saturn / Rings", label: "SATURN / RINGS" },
  uranus: { stage: 4, sector: "uranus", palette: "saturn", galaxy: "milkyway", name: "Uranus", label: "URANUS" },
  neptune: { stage: 4, sector: "neptune", palette: "earth", galaxy: "milkyway", name: "Neptune", label: "NEPTUNE" },
  pluto: { stage: 4, sector: "pluto", palette: "earth", galaxy: "milkyway", name: "Pluto / Charon", label: "PLUTO / CHARON" },
  wormhole: { stage: 4, sector: "wormhole", palette: "andromeda", galaxy: "milkyway", name: "Wormhole -> Andromeda", label: "WORMHOLE PORTAL" },
  veyra: { stage: 5, sector: "veyra", palette: "andromeda", galaxy: "andromeda", name: "Veyra", label: "VEYRA" },
  nyx: { stage: 5, sector: "nyx", palette: "andromeda", galaxy: "andromeda", name: "Nyx", label: "NYX" },
  ravel: { stage: 6, sector: "ravel", palette: "whirlpool", galaxy: "whirlpool", name: "Ravel", label: "RAVEL" },
  eddy: { stage: 6, sector: "eddy", palette: "whirlpool", galaxy: "whirlpool", name: "Eddy", label: "EDDY" },
  cinder: { stage: 7, sector: "cinder", palette: "sombrero", galaxy: "sombrero", name: "Cinder", label: "CINDER" },
  brim: { stage: 7, sector: "brim", palette: "sombrero", galaxy: "sombrero", name: "Brim", label: "BRIM" },
  vesper: { stage: 5, sector: "vesper", palette: "andromeda", galaxy: "andromeda", name: "Vesper Sphere", label: "VESPER SPHERE", dyson: true },
  nacre: { stage: 6, sector: "nacre", palette: "whirlpool", galaxy: "whirlpool", name: "Nacre Sphere", label: "NACRE SPHERE", dyson: true },
  ember: { stage: 7, sector: "ember", palette: "sombrero", galaxy: "sombrero", name: "Ember Sphere", label: "EMBER SPHERE", dyson: true },
};

export const SECTOR_FREEFLIGHT = {
  mercury: { title: "FREE FLIGHT  ·  MERCURY", objective: "ORBIT MERCURY'S CALORIS CRATER BASINS & TERMINATOR", radio: "Mercury orbit clear. Watch the stark 400 C dayside-to-nightside terminator." },
  venus: { title: "FREE FLIGHT  ·  VENUS", objective: "GLIDE AROUND VENUS'S SWIRLING GOLDEN CLOUD DECK", radio: "Venus upper cloud deck ahead. Dense sulfuric clouds trap intense solar heat." },
  earth: { title: "FREE FLIGHT  ·  EARTH / MOON", objective: "EXPLORE EARTH, THE MOON, AND HAVEN ONE ORBITAL", radio: "Earth-Moon corridor open. Plot any Solar System destination on the Nav Map (M)." },
  mars: { title: "FREE FLIGHT  ·  MARS & MOONS", objective: "FLY AROUND MARS, PHOBOS, AND DEIMOS", radio: "Mars orbit reached. Phobos and Deimos are holding steady in close equatorial orbits." },
  jupiter: { title: "FREE FLIGHT  ·  JUPITER & MOONS", objective: "EXPLORE JUPITER'S GREAT RED SPOT & 4 GALILEAN MOONS", radio: "Outer Solar System drive engaged. Io, Europa, Ganymede, and Callisto are on scope." },
  saturn: { title: "FREE FLIGHT  ·  SATURN & RINGS", objective: "EXPLORE SATURN'S MULTI-BAND RINGS, TITAN & ENCELADUS", radio: "Saturn ring plane ahead. Glide around the Cassini Division, Titan, and icy Enceladus." },
  uranus: { title: "FREE FLIGHT  ·  URANUS & MOONS", objective: "ORBIT URANUS'S TILTED RINGS, TITANIA & MIRANDA", radio: "Uranus ice-giant system. Notice the dramatic 97.8-degree axial ring tilt." },
  neptune: { title: "FREE FLIGHT  ·  NEPTUNE & TRITON", objective: "GLIDE PAST NEPTUNE'S COBALT STORMS & TRITON", radio: "Deep outer Solar System. Neptune's supersonic storm bands and retrograde moon Triton ahead." },
  pluto: { title: "FREE FLIGHT  ·  PLUTO & CHARON", objective: "SURVEY PLUTO, CHARON & THE KUIPER WORMHOLE", radio: "Kuiper Belt frontier. The Andromeda Wormhole Portal is pulsing just beyond Charon." },
  wormhole: { title: "FREE FLIGHT  ·  WORMHOLE PORTAL", objective: "FLY THROUGH THE WORMHOLE PORTAL TO ANDROMEDA", radio: "Relativistic Wormhole Portal ahead. Align nose-on and fly through to jump to Andromeda." },
  veyra: { title: "FREE FLIGHT  ·  ANDROMEDA (VEYRA)", objective: "EXPLORE VEYRA, NYX & THE RETURN WORMHOLE", radio: "Welcome to the Andromeda Galaxy. Interstellar drive active — return Wormhole is on scope." },
  nyx: { title: "FREE FLIGHT  ·  ANDROMEDA (NYX)", objective: "SURVEY NYX'S FRACTURED GLACIAL ICE & INDIGO RIFT SEAS", radio: "Andromeda Rift — Nyx orbital lane. Deep indigo rift seas gleam beneath tectonic ice plates." },
  ravel: { title: "FREE FLIGHT  ·  WHIRLPOOL (RAVEL)", objective: "EXPLORE RAVEL'S EMERALD SEAS, EDDY & TIDEHAVEN", radio: "Welcome to the Whirlpool Galaxy. Ravel's oceanic super-Earth and Tidehaven Station are on scope." },
  eddy: { title: "FREE FLIGHT  ·  WHIRLPOOL (EDDY)", objective: "ORBIT EDDY'S SWIRLING STORM BANDS & RAVEL", radio: "Whirlpool Expanse — Eddy orbital lane. High-altitude champagne cloud jets swirl below." },
  cinder: { title: "FREE FLIGHT  ·  SOMBRERO (CINDER)", objective: "SURVEY CINDER'S MOLTEN MAGMA RIFTS, BRIM & HALO", radio: "Welcome to the Sombrero Galaxy. Cinder's volcanic basalt crust and Halo Cylinder are on scope." },
  brim: { title: "FREE FLIGHT  ·  SOMBRERO (BRIM)", objective: "ORBIT BRIM'S AMBER GAS BELTS & CINDER", radio: "Sombrero Core — Brim orbital lane. Burnished bronze and amber cloud decks roll beneath you." },
};

export function applySectorFreeFlight(world, sec) {
  const info = SECTOR_FREEFLIGHT[sec];
  if (!info || !world) return;
  world.missionTitle = "";
  world.mission = null;
  world.missionDone = false;
  world.beacon = null;
  world.steps = [];
  world.waveName = info.title;
  world.stageName = info.title;
  world.objectiveText = info.objective;
  world.briefing = info.radio;
  world.radio = info.radio;
}

export function isDysonDest(id) {
  return !!(DESTINATIONS[id] && DESTINATIONS[id].dyson);
}

export function warpCost(fromGalaxy, toGalaxy) {
  return fromGalaxy && toGalaxy && fromGalaxy !== toGalaxy ? 32 : 10;
}
const OBJECTIVES = ["defend", "squadron", "debris", "boss", "alien", "recon", "repair"];
const DIFFICULTIES = ["easy", "standard", "veteran", "ace"];

export const STAGES = [
  {
    id: 1,
    name: "CISLUNAR SURVEY",
    palette: "earth",
    sector: "earth",
    boss: "LUNAR DREADNOUGHT",
    briefing: "Fly around to the Moon's far side, scan the far-side relay, and collect the mission data pod.",
    radio: "The far side never faces Earth. Round the Moon and find the relay beacon.",
    dest: "Mars / Phobos",
  },
  {
    id: 2,
    name: "RED FRONTIER",
    palette: "mars",
    sector: "mars",
    boss: "PHOBOS WARDEN",
    briefing: "Circle behind Phobos, retrieve the lost Mars telemetry pod, and log the thin atmosphere.",
    radio: "Phobos laps Mars so fast it rises in the west. The telemetry pod is behind it.",
    dest: "Jupiter / Europa",
  },
  {
    id: 3,
    name: "JOVIAN SIEGE",
    palette: "jupiter",
    sector: "jupiter",
    boss: "DREADNOUGHT FLAGSHIP",
    briefing: "Skim Europa's ridge, locate the landing beacon, and log the ocean under the ice.",
    radio: "Tidal heating keeps an ocean under Europa's ice. Skim the ridge and mark the beacon.",
    dest: "Saturn / Rings",
  },
  {
    id: 4,
    name: "RINGWARD PATROL",
    palette: "saturn",
    sector: "saturn",
    boss: "RING DREADNOUGHT",
    briefing: "Deliver power cells to the Saturn ring relay and log the Roche limit.",
    radio: "The rings orbit inside the Roche region. Carry the power cells to the relay.",
    dest: "Earth / Moon",
  },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function nid(world) {
  world.nextId += 1;
  return world.nextId;
}

function pushEvent(world, ev) {
  world.events.push(ev);
  if (world.events.length > 90) world.events.splice(0, world.events.length - 90);
}

export function sanitizeName(name) {
  const cleaned = String(name || "")
    .replace(/[^\w \-]/g, "")
    .trim()
    .slice(0, 12);
  return cleaned || "Pilot";
}

export function sanitizeColor(color) {
  if (SHIP_IDS.includes(color)) return color;
  if (typeof color === "string" && HEX_COLOR.test(color)) return color.toLowerCase();
  return "cyan";
}

export function sanitizePattern(pattern) {
  return PATTERN_IDS.includes(pattern) ? pattern : "solid";
}

export function sanitizeTrail(trail) {
  if (TRAIL_IDS.includes(trail)) return trail;
  if (typeof trail === "string" && HEX_COLOR.test(trail)) return trail.toLowerCase();
  return "ion";
}

export function sanitizeClass(shipClass) {
  return CLASS_IDS.includes(shipClass) ? shipClass : "lancer";
}

export function sanitizeFit(raw = {}, shipClass) {
  const hull = sanitizeClass(raw.hull || shipClass);
  return {
    hull,
    pods: POD_IDS.includes(raw.pods) ? raw.pods : "pulse",
    nacelles: NACELLE_IDS.includes(raw.nacelles) ? raw.nacelles : "standard",
    utility: UTILITY_IDS.includes(raw.utility) ? raw.utility : "none",
  };
}

function applyHullStats(p) {
  const hull = p.fit.hull;
  p.shipClass = hull;
  p.maxHp = hull === "bulwark" ? 130 : hull === "wayfarer" ? 110 : 90;
  p.maxShield = (hull === "bulwark" ? 4 : 3) + (p.fit.nacelles === "shield" ? 1 : 0);
  p.hp = Math.min(p.hp, p.maxHp);
  p.shield = Math.min(p.shield, p.maxShield);
  p.steer = hull === "lancer" ? 17 : hull === "bulwark" ? 11.5 : 13.5;
}

function cleanText(value, max) {
  return String(value || "")
    .replace(/[^\w \-.,'!?]/g, "")
    .trim()
    .slice(0, max);
}

export function sanitizeMission(raw = {}) {
  const dest = DESTINATIONS[raw.dest] ? raw.dest : "earth";
  const objective = OBJECTIVES.includes(raw.objective) ? raw.objective : "squadron";
  const difficulty = DIFFICULTIES.includes(raw.difficulty) ? raw.difficulty : "easy";
  const faction = raw.faction === "alien" || objective === "alien" ? "alien" : "raider";
  return {
    title: cleanText(raw.title, 32) || "Custom Sortie",
    briefing: cleanText(raw.briefing, 140) || "Squadron tasking from the mission board.",
    dest,
    galaxy: DESTINATIONS[dest].galaxy,
    objective,
    difficulty,
    faction,
  };
}

function emptyInput() {
  return { up: false, down: false, left: false, right: false, fire: false, dash: false, nova: false, scan: false, missile: false, jump: false, board: false, look: 0, aimX: 0, aimY: 0, steerX: 0, steerY: 0 };
}

function stageInfo(stage) {
  const base = STAGES[(Math.max(1, stage) - 1) % STAGES.length];
  if (stage <= STAGES.length) return { ...base, id: stage };
  return {
    ...base,
    id: stage,
    name: `${base.name} REPRISE`,
    boss: `${base.boss} REPRISE`,
  };
}

function warpSpeedLabel(t) {
  const u = Math.max(0, Math.min(1, t));
  if (u < 0.28) return `${Math.round(18000 + (u / 0.28) * 260000).toLocaleString("en-US")} km/s`;
  if (u < 0.62) return `${(0.18 + ((u - 0.28) / 0.34) * 2.15).toFixed(2)} c`;
  return `${Math.max(0.12, 2.33 - ((u - 0.62) / 0.38) * 2.05).toFixed(2)} c`;
}

function makePlayer(spec, index, count) {
  const spread = count <= 1 ? [0] : count === 2 ? [-3.2, 3.2] : count === 3 ? [-4.4, 0, 4.4] : [-5.2, -1.8, 1.8, 5.2];
  const load = spec.loadout || {};
  return {
    id: spec.id,
    name: sanitizeName(spec.name),
    color: sanitizeColor(spec.color),
    pattern: sanitizePattern(spec.pattern),
    trailColor: sanitizeTrail(spec.trailColor),
    shipName: sanitizeShipName(spec.shipName),
    shipLogo: sanitizeLogo(spec.shipLogo),
    shipClass: sanitizeClass(spec.shipClass || (spec.fit && spec.fit.hull)),
    fit: sanitizeFit(spec.fit || {}, spec.shipClass),
    slot: index + 1,
    pulseCd: 0,
    blueprints: Math.max(0, Math.min(9, Number(load.blueprints) || 0)),
    intel: Math.max(0, Math.min(20, Number(load.intel) || 0)),
    prevScan: false,
    prevJump: false,
    prevBoard: false,
    charging: false,
    onFoot: false,
    yaw: 0,
    jumpVy: 0,
    grounded: true,
    evaMoving: false,
    x: spread[index] || 0,
    y: 0.4,
    z: 0,
    vx: 0,
    vy: 0,
    bank: 0,
    pitch: 0,
    roll: 0,
    hp: Math.max(20, Math.min(100, Number(load.hp) || 100)),
    maxHp: 100,
    shield: Math.max(0, Math.min(3, Number(load.shield) || 2)),
    maxShield: 3,
    power: Math.max(0, Math.min(100, load.power == null ? 100 : Number(load.power))),
    score: 0,
    combo: 1,
    comboTimer: 0,
    weapon: Math.max(1, Math.min(3, Number(load.weapon) || 1)),
    missiles: Math.max(0, Math.min(16, Number(load.missiles) || 0)),
    special: 40,
    steer: 14,
    fireCd: 0,
    dashCd: 0,
    rollTime: 0,
    invuln: 1.1,
    flash: 0,
    alive: true,
    downed: false,
    downTimer: 0,
    revive: 0,
    input: emptyInput(),
    prevDash: false,
    prevNova: false,
  };
}

export function createWorld(opts = {}) {
  const seed = opts.seed || ((Math.random() * 1e9) | 0);
  const world = {
    seed,
    rand: mulberry32(seed),
    time: 0,
    z: 0,
    nextId: 1,
    mode: opts.mode || "solo",
    scenario: opts.scenario || "",
    difficulty: DIFFICULTIES.includes(opts.difficulty) ? opts.difficulty : (opts.mission && DIFFICULTIES.includes(opts.mission.difficulty) ? opts.mission.difficulty : "easy"),
    mission: opts.mission ? sanitizeMission(opts.mission) : null,
    missionId: opts.missionId || null,
    missionDone: false,
    dockCity: "",
    relayHp: 100,
    objectiveNeed: 0,
    objectiveHave: 0,
    players: [],
    bullets: [],
    shotsFired: 0,
    enemies: [],
    hazards: [],
    pickups: [],
    boss: null,
    events: [],
    stage: 1,
    stageName: STAGES[0].name,
    palette: STAGES[0].palette,
    sector: STAGES[0].sector,
    galaxy: "milkyway",
    arena: false,
    warpDestId: "",
    warpGalaxy: false,
    reconAlt: 1,
    reconWorld: "",
    reconLabel: "",
    reconSky: "",
    landing: false,
    landT: 0,
    parkX: 0,
    parkZ: 0,
    surfaceFact: "",
    surfaceFactTimer: 0,
    insideDyson: false,
    dysonPass: 0,
    dysonApproach: 0,
    cityPass: 0,
    cityLeg: "",
    sites: [],
    scans: 0,
    lifted: false,
    efficiency: 100,
    upkeep: 0.22,
    wear: 0,
    shipTime: 0,
    repairs: [],
    stations: [],
    steps: [],
    unlocked: [],
    missionPoints: 0,
    objectiveText: "",
    beacon: null,
    discovery: null,
    discoveryTimer: 0,
    chainTitle: "",
    chainDone: false,
    nextOffer: "",
    flyBody: "",
    flyOrbit: 0,
    debrief: "",
    briefing: STAGES[0].briefing,
    radio: STAGES[0].radio,
    warpDest: "",
    warpTarget: "",
    warpT: 0,
    warpSpeed: "",
    cruise: false,
    stageTime: 0,
    progress: 0,
    wave: 1,
    waveName: "STAGE 1  ·  LUNA RELAY DEFENSE",
    phase: "briefing",
    phaseTimer: 4.2,
    spawnAcc: 0,
    sharedLives: opts.mode === "coop" ? 6 : 3,
    score: 0,
    banner: "VANGUARD RIFT",
    bannerTimer: 3.8,
    shake: 0,
    over: false,
    victory: false,
    kills: 0,
  };

  const roster = opts.players && opts.players.length ? opts.players : [{ id: "p1", name: "Pilot", color: "cyan" }];
  roster.slice(0, 4).forEach((spec, i) => {
    const player = makePlayer(spec, i, Math.min(4, roster.length));
    applyHullStats(player);
    player.hp = Math.min(player.maxHp, Math.max(player.hp, player.fit.hull === "lancer" ? player.hp : player.maxHp));
    if (player.fit.hull !== "lancer" && (!spec.loadout || spec.loadout.hp == null)) player.hp = player.maxHp;
    if (player.fit.nacelles === "shield" && (!spec.loadout || spec.loadout.shield == null)) player.shield = player.maxShield;
    world.players.push(player);
  });

  const startStage = Math.max(1, Math.min(4, Number(opts.startStage) || 1));
  if (world.scenario === "combat") primeCombat(world);
  else if (world.scenario === "chaos") primeChaos(world);
  else if (world.scenario === "boss") primeBoss(world);
  else if (world.scenario === "mars") primeMars(world);
  else if (world.scenario === "warp") primeWarp(world);
  else if (world.scenario === "alien") primeAlien(world);
  else if (world.scenario === "dock") primeDock(world, opts.dockCity || "haven");
  else if (world.mission) {
    const mDest = world.mission.dest && DESTINATIONS[world.mission.dest] ? world.mission.dest : "";
    if (mDest && DESTINATIONS[mDest].galaxy !== "milkyway") {
      beginArena(world, mDest);
    } else if (mDest) {
      beginSolar(world, mDest, true);
    } else {
      beginStage(world, startStage, true);
    }
    world.stageName = world.mission.title;
    world.waveName = world.mission.title;
    world.objectiveText = world.mission.objectiveText || "INTERCEPT ALIEN SCOUTS & WARDEN RING-CRUISER";
    world.banner = `MISSION  ·  ${world.mission.title}`;
    world.bannerTimer = 4.6;
    world.briefing = world.mission.briefing;
    world.radio = world.mission.briefing;
  }
  else if (opts.dest && DESTINATIONS[opts.dest] && DESTINATIONS[opts.dest].galaxy !== "milkyway") beginArena(world, opts.dest);
  else if (opts.dest && DESTINATIONS[opts.dest]) beginSolar(world, opts.dest, true);
  else beginStage(world, startStage, true);

  return world;
}

export function setInput(world, playerId, input) {
  const p = world.players.find((pl) => pl.id === playerId);
  if (!p || !input) return;
  p.input = {
    up: !!input.up,
    down: !!input.down,
    left: !!input.left,
    right: !!input.right,
    fire: !!input.fire,
    dash: !!input.dash,
    nova: !!input.nova,
    scan: !!input.scan,
    missile: !!input.missile,
    jump: !!input.jump,
    pitchUp: !!input.pitchUp,
    pitchDown: !!input.pitchDown,
    throttleUp: !!input.throttleUp,
    throttleDown: !!input.throttleDown,
    stop: !!input.stop,
    throttleSet: typeof input.throttleSet === "number" && Number.isFinite(input.throttleSet) ? clamp(input.throttleSet, 0, 1) : null,
    strafeLeft: !!input.strafeLeft,
    strafeRight: !!input.strafeRight,
    wheelDelta: Number(input.wheelDelta) || 0,
    antiGrav: !!input.antiGrav,
    board: !!input.board,
    look: clamp(Number(input.look) || 0, -1, 1),
    aimX: clamp(Number(input.aimX) || 0, -1, 1),
    aimY: clamp(Number(input.aimY) || 0, -1, 1),
    steerX: clamp(Number(input.steerX) || 0, -1, 1),
    steerY: clamp(Number(input.steerY) || 0, -1, 1),
  };
}

function livingPlayers(world) {
  return world.players.filter((p) => p.alive && !p.downed);
}

function nearestPlayer(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of livingPlayers(world)) {
    const d = dist2(x, y, p.x, p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function addScore(world, player, amount) {
  if (!player) return;
  const gained = Math.round(amount * player.combo);
  player.score += gained;
  world.score += gained;
  player.combo = Math.min(8, player.combo + 0.25);
  player.comboTimer = 2.4;
  player.special = Math.min(100, player.special + 6);
  pushEvent(world, { kind: "score", x: player.x, y: player.y, z: world.z + 8, text: `+${gained}`, color: player.color });
}

function spawnBullet(world, b) {
  if (world.bullets.length > 260) return;
  world.bullets.push({
    id: nid(world),
    x: b.x,
    y: b.y,
    z: b.z,
    vx: b.vx || 0,
    vy: b.vy || 0,
    vz: b.vz || 0,
    r: b.r || 0.28,
    dmg: b.dmg || 1,
    pierce: !!b.pierce,
    friendly: !!b.friendly,
    kind: b.kind || "laser",
    life: b.life || 2.4,
    owner: b.owner || null,
    turn: b.turn || 0,
    target: b.target || null,
  });
}

function worldDifficulty(world) {
  if (world && world.mission && world.mission.difficulty) return world.mission.difficulty;
  return (world && world.difficulty) || "easy";
}

function difficultyScale(world) {
  const d = worldDifficulty(world);
  if (d === "easy") return 0.58;
  if (d === "ace") return 1.7;
  if (d === "veteran") return 1.35;
  return 1;
}

function spawnEnemy(world, type, x, y, z, extra = {}) {
  const tough = (1 + (world.stage - 1) * 0.35) * difficultyScale(world);
  const alien = extra.faction === "alien" || (world.mission && world.mission.faction === "alien") || ["scout", "crescent", "swarm", "warden", "outpost"].includes(type);
  const base = {
    id: nid(world),
    type,
    faction: alien ? "alien" : "raider",
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: -6,
    hp: 2,
    maxHp: 2,
    shield: 0,
    flash: 0,
    telegraph: 0,
    fireCd: 0.8 + world.rand(),
    age: 0,
    spin: world.rand() * Math.PI,
    score: 100,
    radius: 1.3,
  };
  if (type === "fighter") {
    base.hp = base.maxHp = Math.round(2 * tough);
    base.vz = -10;
    base.score = 120;
  } else if (type === "interceptor") {
    base.hp = base.maxHp = Math.round(3 * tough);
    base.vz = -16;
    base.score = 180;
    base.radius = 1.5;
  } else if (type === "gunship") {
    base.hp = base.maxHp = Math.round(9 * tough);
    base.shield = Math.round(3 * tough);
    base.vz = -5;
    base.score = 340;
    base.radius = 2.1;
  } else if (type === "drone") {
    base.hp = base.maxHp = Math.round(5 * tough);
    base.vz = -4;
    base.score = 250;
    base.radius = 1.4;
  } else if (type === "scout" || type === "crescent") {
    base.hp = base.maxHp = Math.round(3 * tough);
    base.vz = -12;
    base.score = 160;
    base.radius = 1.4;
  } else if (type === "swarm") {
    base.hp = base.maxHp = Math.round(2 * tough);
    base.vz = -14;
    base.score = 110;
    base.radius = 1.15;
  } else if (type === "warden") {
    base.hp = base.maxHp = Math.round(10 * tough);
    base.shield = Math.round(3 * tough);
    base.vz = -4;
    base.score = 420;
    base.radius = 2.2;
  } else if (type === "outpost") {
    base.hp = base.maxHp = Math.round(16 * tough);
    base.vz = -1.2;
    base.score = 500;
    base.radius = 2.4;
  }
  Object.assign(base, extra);
  world.enemies.push(base);
  return base;
}

function spawnHazard(world, kind, x, y, z, extra = {}) {
  world.hazards.push({
    id: nid(world),
    kind,
    x,
    y,
    z,
    r: extra.r || (kind === "gate" ? 7.5 : 1.6 + world.rand() * 1.8),
    spin: world.rand() * 6,
    spinV: (world.rand() - 0.5) * 1.4,
    vx: extra.vx || 0,
    vy: extra.vy || 0,
    hit: false,
  });
}

function spawnPickup(world, x, y, z, type) {
  const kinds = ["weapon", "shield", "missile", "nova", "repair"];
  world.pickups.push({
    id: nid(world),
    type: type || kinds[(world.rand() * kinds.length) | 0],
    x,
    y,
    z,
    age: 0,
  });
}

function beginStage(world, stage, first) {
  const info = stageInfo(stage);
  world.stage = stage;
  world.stageName = info.name;
  world.palette = info.palette;
  world.sector = info.sector;
  world.galaxy = "milkyway";
  world.arena = false;
  world.briefing = info.briefing;
  world.radio = info.radio;
  world.warpDest = "";
  world.warpTarget = "";
  world.warpT = 0;
  world.warpSpeed = "";
  world.stageTime = 0;
  world.progress = 0;
  world.wave = 1;
  world.waveName = `STAGE ${stage}  ·  ${info.name}`;
  world.phase = first ? "briefing" : "briefing";
  world.phaseTimer = first ? 4.2 : 3.4;
  world.spawnAcc = 0;
  world.boss = null;
  world.enemies = [];
  world.hazards = [];
  world.banner = world.waveName;
  world.bannerTimer = 4.2;
  world.dockCity = "";
  pushEvent(world, { kind: "wave", stage });
  seedCorridor(world, 40);
  seedVoyage(world);
  seedChain(world);
}

function beginSolar(world, destId, first) {
  const dest = DESTINATIONS[destId] || DESTINATIONS.earth;
  beginStage(world, dest.stage, first);
  world.sector = dest.sector;
  world.palette = dest.palette;
  world.stageName = dest.name;
  world.waveName = dest.label;
  seedChain(world);
  const chain = chainFor(world.sector);
  if (SECTOR_FREEFLIGHT[world.sector] && world.sector !== "earth") {
    applySectorFreeFlight(world, world.sector);
    world.banner = SECTOR_FREEFLIGHT[world.sector].title;
  } else {
    world.briefing = chain.blurb;
    world.radio = chain.radio;
    world.stageName = chain.title;
    world.banner = chain.title;
  }
}

function seedVoyage(world) {
  world.repairs = [];
  world.stations = [];
  world.stations.push({
    id: nid(world),
    x: 4,
    y: 1.2,
    z: world.z + 48,
    used: false,
  });
}

function seedChain(world) {
  const chain = chainFor(world.sector);
  world.chainTitle = chain.title;
  world.chainDone = false;
  world.nextOffer = "";
  world.steps = chain.steps.map((item) => ({
    prompt: item.prompt,
    x: item.x,
    y: item.y,
    hold: item.hold || 46,
    radius: item.radius || 4.5,
    action: item.action,
    knowledge: item.knowledge,
    points: item.points || 0,
    unlock: item.unlock || "",
    done: false,
  }));
  world.objectiveNeed = world.steps.length;
  world.objectiveHave = 0;
  world.objectiveText = world.steps[0] ? world.steps[0].prompt : "";
  world.waveName = chain.title;
  world.beacon = null;
}

function grantKnowledge(world, id, points) {
  const entry = discoveryById(id);
  if (!entry) return;
  if (!world.unlocked) world.unlocked = [];
  const fresh = !world.unlocked.includes(id);
  if (fresh) world.unlocked.push(id);
  const award = fresh ? points || 0 : 0;
  world.missionPoints = (world.missionPoints || 0) + award;
  world.score += award;
  const pilot = world.players.find((p) => p.alive && !p.downed) || world.players[0];
  if (pilot && award) pilot.score += award;
  world.discovery = { id, title: entry.title, body: entry.body, points: award, tier: entry.tier };
  world.discoveryTimer = 9;
}

function completeStep(world, step) {
  step.done = true;
  world.objectiveHave = world.steps.filter((item) => item.done).length;
  grantKnowledge(world, step.knowledge, step.points || 0);
  const next = world.steps.find((item) => !item.done);
  if (next) {
    world.objectiveText = next.prompt;
    world.banner = step.points ? `+${step.points} MISSION POINTS` : "BEACON REACHED";
  } else {
    world.chainDone = true;
    world.nextOffer = step.unlock || "";
    world.objectiveText = step.unlock
      ? `NEXT MISSION UNLOCKED: ${step.unlock}`
      : "SURVEY COMPLETE — PICK UP YOUR NEXT MISSION";
    world.banner = world.objectiveText;
    world.beacon = null;
  }
  world.bannerTimer = 4.6;
  world.radio = world.discovery ? world.discovery.title : world.radio;
}

function updateChain(world, dt, allowComplete) {
  const step = (world.steps || []).find((item) => !item.done);
  if (!step) {
    world.beacon = null;
    return;
  }
  if (world.phase !== "stage" && world.phase !== "briefing") {
    world.beacon = null;
    return;
  }
  const pilot0 = world.players.find((p) => p.alive && !p.downed) || world.players[0];
  const refZ = (pilot0 && pilot0.z != null) ? pilot0.z : world.z;
  step.z = refZ + (step.hold || 46);
  world.beacon = { x: step.x, y: step.y, z: step.z, scan: step.action === "scan" };
  world.objectiveText = step.prompt;
  if (!allowComplete || (world.phase !== "stage" && world.phase !== "briefing")) return;
  const pilot = world.players.find((p) => p.alive && !p.downed);
  if (!pilot) return;
  pilot.prevChainScan = !!pilot.input.scan;
  const triggerRadius = Math.max(step.radius || 0, 9.0);
  const near = dist2(pilot.x, pilot.y, step.x, step.y) <= triggerRadius ** 2;
  if (world.beacon) world.beacon.inRange = near;
  if (!near) return;
  if (step.action === "scan") {
    if (pilot.input.scan) completeStep(world, step);
  } else completeStep(world, step);
}

function seedAlienPresence(world) {
  if ((world.galaxy || "milkyway") === "milkyway" && !(world.mission && world.mission.faction === "alien")) return;
  if (world.mission && world.mission.faction !== "alien") return;
  if (world.sector === "earth") {
    spawnEnemy(world, "beacon", 16, 6, world.z + 48, { faction: "alien", type: "beacon" });
    spawnEnemy(world, "scout", 12, 4, world.z + 40, { faction: "alien" });
  } else if (world.sector === "mars") {
    spawnEnemy(world, "hive", -14, 5, world.z + 50, { faction: "alien" });
    for (let i = 0; i < 4; i++) spawnEnemy(world, "swarm", -8 + i * 3, 2, world.z + 36 + i * 2, { faction: "alien" });
  } else if (world.sector === "jupiter" || world.sector === "saturn") {
    spawnEnemy(world, "enclave", 14, 7, world.z + 54, { faction: "alien" });
    spawnEnemy(world, "warden", 8, 3, world.z + 42, { faction: "alien" });
  } else if (world.galaxy && world.galaxy !== "milkyway") {
    spawnEnemy(world, "enclave", -12, 6, world.z + 50, { faction: "alien" });
    spawnEnemy(world, "warden", 8, 2, world.z + 40, { faction: "alien" });
    for (let i = 0; i < 5; i++) spawnEnemy(world, "swarm", -8 + i * 3.2, 1.4, world.z + 32 + i * 2, { faction: "alien" });
  }
}

function beginArena(world, destId) {
  const dest = DESTINATIONS[destId] || DESTINATIONS.veyra;
  world.stage = dest.stage;
  world.stageName = dest.name;
  world.palette = dest.palette;
  world.sector = dest.sector;
  world.galaxy = dest.galaxy;
  world.arena = true;
  world.briefing = dest.dyson
    ? `${dest.name}. Fly the collector aperture to super-charge. Alien fleets guard the lattice.`
    : `${dest.name} arena. Alien contacts across the ${dest.galaxy} lane.`;
  world.radio = world.briefing;
  world.phase = "briefing";
  world.phaseTimer = 3.2;
  world.stageTime = 0;
  world.progress = 0;
  world.waveName = dest.label;
  world.banner = dest.name.toUpperCase();
  world.bannerTimer = 4.2;
  world.enemies = [];
  world.hazards = [];
  world.boss = null;
  seedCorridor(world, 36);
  seedChain(world);
  seedAlienPresence(world);
  world.stations = [
    { id: nid(world), x: -6, y: 1.4, z: world.z + 42, used: false },
    { id: nid(world), x: 7, y: -0.6, z: world.z + 68, used: false },
  ];
  world.repairs = [];
  for (let i = 0; i < 4; i++) spawnEnemy(world, i % 2 ? "swarm" : "scout", -8 + i * 4, 1.5, world.z + 38 + i * 3, { faction: "alien" });
  if (dest.dyson) seedDysonGuard(world);
}

function beginMissionWarp(world) {
  const dest = DESTINATIONS[world.mission.dest];
  world.stage = dest.stage;
  world.stageName = world.mission.title;
  world.palette = dest.palette;
  world.sector = dest.sector;
  world.galaxy = dest.galaxy;
  world.arena = dest.galaxy !== "milkyway";
  world.warpGalaxy = false;
  world.warpDestId = dest.sector;
  world.briefing = world.mission.briefing;
  world.radio = world.mission.briefing;
  world.phase = "warp";
  world.phaseTimer = 6.2;
  world.warpDuration = 6.2;
  world.warpDest = dest.name;
  world.warpTarget = dest.sector;
  world.warpT = 0;
  world.warpSpeed = warpSpeedLabel(0);
  world.waveName = world.mission.title;
  world.banner = `HYPER-WARP  ·  ${world.mission.title}`;
  world.bannerTimer = 4.2;
}

function beginMission(world) {
  const dest = DESTINATIONS[world.mission.dest];
  world.stage = dest.stage;
  world.stageName = world.mission.title;
  world.palette = dest.palette;
  world.sector = dest.sector;
  world.briefing = world.mission.briefing;
  world.radio = world.mission.briefing;
  world.phase = "briefing";
  world.phaseTimer = 3.6;
  world.stageTime = 0;
  world.progress = 0;
  world.waveName = world.mission.title;
  world.banner = world.mission.title;
  world.bannerTimer = 4.6;
  world.enemies = [];
  world.hazards = [];
  world.boss = null;
  world.relayHp = 100;
  world.objectiveHave = 0;
  const obj = world.mission.objective;
  world.objectiveNeed = obj === "squadron" ? 16 : obj === "debris" ? 14 : obj === "alien" ? 10 : obj === "defend" ? 36 : obj === "recon" || obj === "repair" ? 4 : 1;
  seedCorridor(world, 36);
  if (obj === "alien" || world.mission.faction === "alien") {
    spawnEnemy(world, "outpost", -10, 2, world.z + 46, { faction: "alien" });
    spawnEnemy(world, "outpost", 11, -1, world.z + 52, { faction: "alien" });
    for (let i = 0; i < 5; i++) spawnEnemy(world, i % 2 ? "swarm" : "scout", -8 + i * 3.4, 1.4, world.z + 34 + i * 2, { faction: "alien" });
  }
  if (obj === "boss") spawnBoss(world);
  if (obj === "recon") {
    world.banner = "RECON DROP AVAILABLE";
    world.radio = "Descend, scan the alien sites, recover a blueprint, then lift off.";
  }
  if (dest.dyson) seedDysonGuard(world);
}

function finishMission(world) {
  if (world.missionDone) return;
  world.missionDone = true;
  world.victory = true;
  world.over = true;
  world.phase = "victory";
  world.banner = "MISSION COMPLETE";
  world.bannerTimer = 8;
  pushEvent(world, { kind: "clear", stage: world.stage });
}

function primeAlien(world) {
  beginStage(world, 2, false);
  world.phase = "stage";
  world.phaseTimer = 0;
  world.banner = "ALIEN SWARM  ·  PHOBOS";
  world.bannerTimer = 3.8;
  world.hazards = [];
  spawnEnemy(world, "hive", -12, 4, world.z + 46, { faction: "alien" });
  spawnEnemy(world, "warden", 6, 2, world.z + 40, { faction: "alien" });
  for (let i = 0; i < 6; i++) spawnEnemy(world, "swarm", -9 + i * 3, 1.2, world.z + 30 + i * 2, { faction: "alien" });
  spawnEnemy(world, "scout", 10, 3, world.z + 28, { faction: "alien" });
  for (const p of world.players) p.input.fire = false;
}

const DOCK_NAMES = {
  haven: "HAVEN ONE",
  arcadia: "ARCADIA CYLINDER",
  lumen: "LUMEN SPINDLE",
  tidehaven: "TIDEHAVEN",
  halo: "HALO CYLINDER",
  command: "FLEET COMMAND",
};

function primeDock(world, city) {
  beginStage(world, city === "arcadia" ? 2 : 1, false);
  world.dockCity = DOCK_NAMES[city] ? city : "haven";
  world.dockResume = "warp";
  world.phase = "cityfly";
  world.cityLeg = "in";
  world.cityPass = 0.42;
  world.phaseTimer = 0;
  world.enemies = [];
  world.hazards = [];
  world.banner = DOCK_NAMES[world.dockCity];
  world.bannerTimer = 4.6;
  world.waveName = world.banner;
}

function beginWarp(world) {
  const here = stageInfo(world.stage);
  const next = stageInfo(world.stage + 1);
  world.phase = "warp";
  world.phaseTimer = 7.4;
  world.warpDuration = 7.4;
  world.warpDest = here.dest || next.name;
  world.warpTarget = next.sector;
  world.warpDestId = "";
  world.warpGalaxy = false;
  world.warpT = 0;
  world.warpSpeed = warpSpeedLabel(0);
  world.boss = null;
  world.enemies = [];
  world.hazards = [];
  world.bullets = [];
  world.banner = `HYPER-WARP  ·  ${next.name}`;
  world.bannerTimer = 4.2;
  world.waveName = `WARP  ·  ${here.dest || next.name}`;
  pushEvent(world, { kind: "wave", stage: world.stage });
}

function seedCorridor(world) {
  const specks = world.hazards.filter((h) => (h.kind === "asteroid" || h.kind === "debris") && h.r <= 0.5);
  if (specks.length >= 2) return;
  const far = [
    { x: -36, y: 8, z: world.z + 170, r: 0.28 },
    { x: 40, y: -6, z: world.z + 220, r: 0.34 },
  ];
  for (const spot of far) {
    if (world.hazards.filter((h) => (h.kind === "asteroid" || h.kind === "debris") && h.r <= 0.5).length >= 2) break;
    spawnHazard(world, "asteroid", spot.x, spot.y, spot.z, { r: spot.r, vx: 0, vy: 0 });
  }
}

function spawnBoss(world) {
  const info = stageInfo(world.stage);
  const hp = Math.round((world.stage === 1 || world.stage % 2 === 1 ? 920 : 1180) + world.players.length * 180 + (world.stage - 1) * 160);
  world.boss = {
    id: nid(world),
    type: "boss",
    name: info.boss,
    x: 0,
    y: 1.2,
    z: world.z + 78,
    hp,
    maxHp: hp,
    flash: 0,
    phase: 1,
    age: 0,
    entered: false,
    fireCd: 0.8,
    spiral: 0,
    weakTimer: 0,
    radius: 8,
    turrets: [
      { ox: -5.2, oy: 0.4, telegraph: 0, cd: 0.5 },
      { ox: 5.2, oy: 0.4, telegraph: 0, cd: 0.9 },
      { ox: 0, oy: -1.4, telegraph: 0, cd: 1.3 },
      { ox: -2.4, oy: 1.8, telegraph: 0, cd: 1.7 },
      { ox: 2.4, oy: 1.8, telegraph: 0, cd: 2.0 },
    ],
    weak: [
      { ox: -3.1, oy: 0.2, open: false },
      { ox: 3.1, oy: 0.2, open: false },
      { ox: 0, oy: 1.6, open: false },
    ],
  };
  world.phase = "boss";
  world.waveName = info.boss;
  world.banner = `WARNING  ·  ${info.boss}`;
  world.bannerTimer = 4.6;
  pushEvent(world, { kind: "bossWarn" });
}

function primeCombat(world) {
  beginStage(world, 1, false);
  world.phase = "stage";
  world.phaseTimer = 0;
  world.banner = "STAGE 1  ·  LUNA RELAY DEFENSE";
  world.bannerTimer = 3.8;
  world.hazards = [];
  spawnHazard(world, "gate", 0, 0.4, world.z + 42, { r: 8 });
  for (let i = 0; i < 6; i++) spawnEnemy(world, "fighter", -8 + i * 3.1, 1.5 + (i % 2), world.z + 36 + i * 3, { vz: -4 });
  spawnEnemy(world, "interceptor", -10, 3, world.z + 30, { vz: -8 });
  spawnEnemy(world, "interceptor", 10, -1, world.z + 33, { vz: -8 });
  spawnEnemy(world, "gunship", 0, 2.5, world.z + 50, { vz: -3 });
  for (const p of world.players) {
    p.weapon = 2;
    p.input.fire = false;
  }
}

function primeChaos(world) {
  beginStage(world, 1, false);
  world.phase = "stage";
  world.phaseTimer = 0;
  world.banner = "POWER SURGE";
  world.bannerTimer = 3.8;
  world.hazards = [];
  spawnHazard(world, "gate", 0, 0.2, world.z + 46, { r: 8.4 });
  spawnEnemy(world, "gunship", -5, 2, world.z + 40, { vz: -2 });
  spawnEnemy(world, "gunship", 6, 1, world.z + 44, { vz: -2 });
  spawnEnemy(world, "drone", -2, 3.5, world.z + 34, { vz: -2 });
  spawnEnemy(world, "drone", 3, -2, world.z + 36, { vz: -2 });
  for (let i = 0; i < 5; i++) spawnEnemy(world, "fighter", -7 + i * 3.4, 0.5, world.z + 28 + i * 2, { vz: -3 });
  spawnPickup(world, -2, 1, world.z + 22, "weapon");
  spawnPickup(world, 2.2, 0.2, world.z + 24, "missile");
  spawnPickup(world, 0, 2.2, world.z + 20, "shield");
  for (const p of world.players) {
    p.weapon = 3;
    p.missiles = 8;
    p.shield = 3;
    p.special = 100;
    p.score = 12840;
    p.combo = 4;
    p.input.fire = false;
  }
  pushEvent(world, { kind: "boom", x: -5, y: 2, z: world.z + 40, size: 1.6 });
  pushEvent(world, { kind: "boom", x: 3, y: -1, z: world.z + 34, size: 1.3 });
  world.shake = 0.45;
}

function primeMars(world) {
  beginStage(world, 2, false);
  world.phase = "stage";
  world.phaseTimer = 0;
  world.banner = "STAGE 2  ·  RED FRONTIER";
  world.bannerTimer = 3.8;
  world.hazards = [];
  spawnHazard(world, "gate", 0, 0.4, world.z + 44, { r: 7.6 });
  for (let i = 0; i < 5; i++) spawnEnemy(world, "fighter", -7 + i * 3.2, 1.2, world.z + 34 + i * 3, { vz: -4 });
  spawnEnemy(world, "gunship", 2, 2.2, world.z + 48, { vz: -3 });
  for (const p of world.players) {
    p.weapon = 2;
    p.input.fire = false;
  }
}

function primeWarp(world) {
  beginStage(world, 1, false);
  beginWarp(world);
  world.phaseTimer = 5.2;
  world.warpDuration = 7.4;
  world.warpT = 0.42;
  world.warpSpeed = warpSpeedLabel(0.42);
  world.banner = "HYPER-WARP  ·  RED FRONTIER";
  world.bannerTimer = 4;
}

function primeBoss(world) {
  beginStage(world, 3, false);
  world.phaseTimer = 0;
  spawnBoss(world);
  world.boss.z = world.z + 34;
  world.boss.entered = true;
  world.banner = "";
  world.bannerTimer = 0;
  world.boss.hp = Math.round(world.boss.maxHp * 0.74);
  world.boss.phase = 2;
  world.boss.weak.forEach((w) => {
    w.open = true;
  });
  world.banner = "";
  world.bannerTimer = 0;
  world.hazards = [];
  for (const p of world.players) {
    p.weapon = 3;
    p.missiles = 6;
    p.shield = 2;
    p.special = 80;
    p.input.fire = false;
  }
}

function firePlayer(world, p) {
  // Align laser aim & wing spawn offsets to the ship's actual 3D heading (yaw, pitch).
  const yaw = p.yaw || 0;
  const pitch = p.pitch || 0;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sy = Math.sin(yaw);
  const cy = Math.cos(yaw);
  const fx = sy * cp;
  const fy = sp;
  const fz = cy * cp;
  // Screen-right unit vector relative to the ship's nose (at yaw=0 facing +Z, screen-right is -X).
  const rightX = -cy;
  const rightY = 0;
  const rightZ = sy;
  // Local up unit vector (Right x Forward).
  const upX = -sy * sp;
  const upY = cp;
  const upZ = -cy * sp;

  const pz = (world.phase === "eva" || world.phase === "stage" || world.phase === "briefing") ? (p.z || 0) : world.z;
  const aimDist = 34;
  const localAimRight = (p.input.aimX || 0) * 5.5;
  const localAimUp = (p.input.aimY || 0) * 3.8;
  const dx = fx * aimDist + rightX * localAimRight + upX * localAimUp;
  const dy = fy * aimDist + rightY * localAimRight + upY * localAimUp;
  const dz = fz * aimDist + rightZ * localAimRight + upZ * localAimUp;
  const len = Math.hypot(dx, dy, dz) || 1;
  const speed = 96;
  const vx = (dx / len) * speed;
  const vy = (dy / len) * speed;
  const vz = (dz / len) * speed;
  const pods = (p.fit && p.fit.pods) || "pulse";
  let shots = p.weapon <= 1 ? [-0.55, 0.55] : p.weapon === 2 ? [-0.7, 0, 0.7] : [-1.1, -0.5, 0, 0.5, 1.1];
  let dmg = p.weapon >= 3 ? 1.15 : 1;
  let kind = p.weapon >= 3 ? "plasma" : "laser";
  let radius = p.weapon >= 3 ? 0.38 : 0.22;
  let life = 1.8;
  if (pods === "plasma") {
    shots = [-0.45, 0.45];
    dmg = 1.85;
    kind = "plasma";
    radius = 0.46;
  } else if (pods === "spread") {
    shots = [-1.6, -0.9, -0.3, 0.3, 0.9, 1.6];
    dmg = 0.72;
  } else if (pods === "beam") {
    shots = [0];
    dmg = 1.45;
    kind = "beam";
    radius = 0.28;
    life = 2.3;
  }
  const sensor = p.fit && p.fit.utility === "sensor" ? 1.25 : 1;
  world.shotsFired = (world.shotsFired || 0) + shots.length;
  for (const ox of shots) {
    const spread = ox * (pods === "spread" ? 4.2 : 1.4);
    spawnBullet(world, {
      x: p.x + fx * 2.4 + rightX * ox - upX * 0.15,
      y: p.y + fy * 2.4 + rightY * ox - upY * 0.15,
      z: pz + fz * 2.4 + rightZ * ox - upZ * 0.15,
      vx: vx + rightX * spread,
      vy: vy + rightY * spread,
      vz: vz + rightZ * spread,
      friendly: true,
      kind,
      dmg: dmg * sensor,
      owner: p.id,
      r: radius,
      life,
      pierce: pods === "beam",
    });
  }
  if (pods === "torpedo") {
    const target = nearestEnemy(world, p.x, p.y);
    spawnBullet(world, {
      x: p.x + fx * 2.0,
      y: p.y + fy * 2.0,
      z: pz + fz * 2.0,
      vx: fx * 36,
      vy: fy * 36,
      vz: fz * 36,
      friendly: true,
      kind: "missile",
      dmg: 2.2 * sensor,
      owner: p.id,
      turn: 3.2,
      target: target ? target.id : null,
      life: 2.6,
      r: 0.34,
    });
  }
  if (p.missiles > 0) {
    p.missiles -= 1;
    const target = nearestEnemy(world, p.x, p.y);
    spawnBullet(world, {
      x: p.x + fx * 2.0,
      y: p.y + fy * 2.0,
      z: pz + fz * 2.0,
      vx: fx * 42,
      vy: fy * 42,
      vz: fz * 42,
      friendly: true,
      kind: "missile",
      dmg: 3.2,
      owner: p.id,
      r: 0.4,
      life: 2.6,
      turn: 5,
      target: target ? target.id : null,
    });
  }
  pushEvent(world, { kind: "shot", x: p.x + fx * 2.0, y: p.y + fy * 2.0, z: pz + fz * 2.0, owner: p.id });
}

function fireMissile(world, p) {
  if (!p || p.missiles <= 0 || world.phase === "dock") return;
  p.missiles -= 1;
  const yaw = p.yaw || 0;
  const pitch = p.pitch || 0;
  const cp = Math.cos(pitch);
  const fx = Math.sin(yaw) * cp;
  const fy = Math.sin(pitch);
  const fz = Math.cos(yaw) * cp;
  const pz = (world.phase === "eva" || world.phase === "stage" || world.phase === "briefing") ? (p.z || 0) : world.z;
  const target = nearestEnemy(world, p.x, p.y);
  spawnBullet(world, {
    x: p.x + fx * 2.0,
    y: p.y + fy * 2.0,
    z: pz + fz * 2.0,
    vx: fx * 42,
    vy: fy * 42,
    vz: fz * 42,
    friendly: true,
    kind: "missile",
    dmg: 3.2,
    owner: p.id,
    r: 0.4,
    life: 2.6,
    turn: 5,
    target: target ? target.id : null,
  });
  pushEvent(world, { kind: "shot", x: p.x, y: p.y, z: world.z + 2, owner: p.id });
}

function nearestEnemy(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const e of world.enemies) {
    const d = dist2(x, y, e.x, e.y) + (e.z - world.z) * 0.15;
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (world.boss) best = best || world.boss;
  return best;
}

function hurtPlayer(world, p, dmg) {
  if (!p.alive || p.downed || p.invuln > 0 || p.rollTime > 0) return;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 0.7;
    p.flash = 1;
    world.wear = Math.min(100, (world.wear || 0) + 2);
    world.upkeep = Math.min(2.4, (world.upkeep || 0.22) + 0.04);
    world.shake = Math.max(world.shake, 0.32);
    pushEvent(world, { kind: "shield", x: p.x, y: p.y, z: world.z, id: p.id });
    return;
  }
  p.hp -= dmg;
  world.wear = Math.min(100, (world.wear || 0) + 4);
  world.upkeep = Math.min(2.4, (world.upkeep || 0.22) + 0.08);
  p.flash = 1;
  p.invuln = 0.8;
  world.shake = Math.max(world.shake, 0.5);
  pushEvent(world, { kind: "hurt", x: p.x, y: p.y, z: world.z, id: p.id });
  if (p.hp <= 0) downPlayer(world, p);
}

function downPlayer(world, p) {
  p.hp = 0;
  p.downed = true;
  p.downTimer = world.mode === "coop" ? 7 : 0;
  p.revive = 0;
  pushEvent(world, { kind: "boom", x: p.x, y: p.y, z: world.z, size: 1.3 });
  if (world.mode !== "coop" || world.players.filter((o) => o.alive).length <= 1) finishDown(world, p);
}

function finishDown(world, p) {
  world.sharedLives -= 1;
  if (world.sharedLives < 0) {
    p.alive = false;
    p.downed = false;
    if (!world.players.some((o) => o.alive)) {
      world.over = true;
      world.phase = "defeat";
      world.banner = "VANGUARD LOST";
      world.bannerTimer = 8;
      pushEvent(world, { kind: "defeat" });
    }
    return;
  }
  p.downed = false;
  p.hp = p.maxHp;
  p.shield = 2;
  p.invuln = 2.1;
  p.x = 0;
  p.y = 0.4;
  pushEvent(world, { kind: "respawn", id: p.id });
}

function killEnemy(world, e, ownerId) {
  const owner = world.players.find((p) => p.id === ownerId) || livingPlayers(world)[0];
  addScore(world, owner, e.score);
  world.kills += 1;
  if (world.mission) {
    const obj = world.mission.objective;
    if (obj === "squadron") world.objectiveHave += 1;
    if (obj === "alien" && e.faction === "alien") world.objectiveHave += 1;
    if (obj === "debris" && (e.type === "interceptor" || e.type === "scout")) world.objectiveHave += 1;
  }
  pushEvent(world, { kind: "boom", x: e.x, y: e.y, z: e.z, size: e.type === "gunship" || e.type === "warden" ? 1.6 : 1.05 });
  world.shake = Math.max(world.shake, e.type === "gunship" ? 0.38 : 0.2);
  if (world.rand() < 0.24 || e.type === "gunship") spawnPickup(world, e.x, e.y, e.z);
  world.enemies = world.enemies.filter((o) => o.id !== e.id);
}

function damageEnemy(world, e, dmg, ownerId) {
  e.flash = 1;
  if (e.shield > 0) {
    e.shield -= dmg;
    pushEvent(world, { kind: "spark", x: e.x, y: e.y, z: e.z });
    if (e.shield < 0) {
      e.hp += e.shield;
      e.shield = 0;
    }
  } else e.hp -= dmg;
  if (e.hp <= 0) killEnemy(world, e, ownerId);
}

function damageBoss(world, dmg, ownerId, hx, hy) {
  const boss = world.boss;
  if (!boss || !boss.entered) return;
  let mult = 1;
  for (const w of boss.weak) {
    if (w.open && dist2(hx, hy, boss.x + w.ox, boss.y + w.oy) < 1.5 * 1.5) mult = 3;
  }
  boss.hp -= dmg * mult;
  boss.flash = 1;
  pushEvent(world, { kind: "spark", x: hx, y: hy, z: boss.z });
  if (boss.hp <= 0) {
    const owner = world.players.find((p) => p.id === ownerId) || livingPlayers(world)[0];
    addScore(world, owner, 8000 + world.stage * 500);
    if (world.mission && world.mission.objective === "boss") {
      world.boss = null;
      finishMission(world);
      return;
    }
    for (let i = 0; i < 7; i++) {
      pushEvent(world, {
        kind: "boom",
        x: boss.x + (world.rand() - 0.5) * 10,
        y: boss.y + (world.rand() - 0.5) * 5,
        z: boss.z + (world.rand() - 0.5) * 4,
        size: 1.8,
      });
    }
    world.shake = 1;
    world.boss = null;
    world.phase = "clear";
    world.phaseTimer = 3.4;
    world.banner = `STAGE ${world.stage} CLEAR`;
    world.bannerTimer = 4.6;
    pushEvent(world, { kind: "clear", stage: world.stage });
  }
}

function updatePlayers(world, dt) {
  if (world.phase === "eva") {
    updateEvaPlayers(world, dt);
    return;
  }
  if (world.phase === "skim") {
    for (const p of world.players) p.z = world.z;
    return;
  }
  const boundX = world.stage % 2 === 0 ? 11 : 15;
  for (const p of world.players) {
    if (!p.alive) continue;
    if (world.phase !== "stage" && world.phase !== "briefing") p.z = world.z;
    p.flash = Math.max(0, p.flash - dt * 4);
    p.invuln = Math.max(0, p.invuln - dt);
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.comboTimer -= dt;
    if (p.comboTimer <= 0) p.combo = Math.max(1, p.combo - dt * 0.8);
    p.special = Math.min(100, p.special + dt * 4.2);

    if (p.downed) {
      p.downTimer -= dt;
      p.y -= 0.4 * dt;
      let helper = null;
      for (const o of world.players) {
        if (o.id !== p.id && o.alive && !o.downed && dist2(o.x, o.y, p.x, p.y) < 3.2 * 3.2) helper = o;
      }
      if (helper) p.revive += dt;
      else p.revive = Math.max(0, p.revive - dt * 0.5);
      if (p.revive >= 1.15) {
        p.downed = false;
        p.hp = 55;
        p.shield = 1;
        p.invuln = 1.6;
        pushEvent(world, { kind: "revive", x: p.x, y: p.y, z: world.z, id: p.id });
      } else if (p.downTimer <= 0) finishDown(world, p);
      continue;
    }

    const freeOrbit = world.phase === "stage" || world.phase === "briefing";
    if (freeOrbit) {
      if (p.throttle == null) p.throttle = 0.30;
      if (p.yaw == null) p.yaw = 0;
      if (p.pitch == null) p.pitch = 0;
      if (p.speed == null) p.speed = 6.6;

      let brakingInput = false;
      if (p.input.stop) {
        if (p.throttle > 0.02 || (p.speed || 0) > 1.2) brakingInput = true;
        p.throttle = 0;
      } else {
        if (typeof p.input.throttleSet === "number" && Number.isFinite(p.input.throttleSet)) {
          if (p.input.throttleSet < p.throttle - 0.01) brakingInput = true;
          p.throttle = clamp(p.input.throttleSet, 0.0, 1.0);
        }
        if (p.input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.65, -0.25, 1.0);
        if (p.input.throttleDown) {
          p.throttle = clamp(p.throttle - dt * 0.75, -0.25, 1.0);
          brakingInput = true;
        }
        if (p.input.wheelDelta) {
          if (p.input.wheelDelta < 0) brakingInput = true;
          p.throttle = clamp(p.throttle + p.input.wheelDelta * 0.08, 0.0, 1.0);
        }
      }

      const keyYaw = (p.input.left ? 1 : 0) - (p.input.right ? 1 : 0);
      const keyPitch = (p.input.pitchUp ? 1 : 0) - (p.input.pitchDown ? 1 : 0);
      const steerYaw = keyYaw || -(p.input.steerX || 0);
      const steerPitch = keyPitch || (p.input.steerY || 0);
      const strafe = (p.input.strafeLeft ? 1 : 0) - (p.input.strafeRight ? 1 : 0);

      p.yaw = wrapAngle(p.yaw + steerYaw * 2.75 * dt);
      p.pitch = clamp(p.pitch + steerPitch * 2.05 * dt, -1.18, 1.18);
      p.bank += (clamp(-steerYaw * 0.82 - strafe * 0.45, -0.92, 0.92) - (p.bank || 0)) * Math.min(1, dt * 11.5);

      // Scale top & boost speed higher in outer Solar System & interstellar sectors while preserving fine low-speed/hover control
      const sec = world.sector || "earth";
      const isInterstellar = ["veyra", "nyx", "ravel", "eddy", "cinder", "brim"].includes(sec) || (world.galaxy && world.galaxy !== "milkyway");
      const isOuter = ["jupiter", "saturn", "uranus", "neptune", "pluto", "wormhole"].includes(sec);
      const sectorMult = isInterstellar ? 2.6 : isOuter ? 1.85 : 1.0;
      p.speedZone = isInterstellar ? "INTERSTELLAR" : isOuter ? "OUTER SYS" : "INNER SYS";
      const cruiseBonus = p.fit && p.fit.nacelles === "overdrive" ? 1.18 : 1;
      const maxCruise = 22 * sectorMult * cruiseBonus;
      const targetSpeed = p.input.dash ? maxCruise * 2.15 : (p.throttle * maxCruise);
      p.braking = !!(brakingInput || p.throttle < -0.02 || (p.speed > targetSpeed + 1.4 && !p.input.dash));
      p.speed += (targetSpeed - p.speed) * Math.min(1, dt * (p.braking ? 6.2 : 5.0));

      const cp = Math.cos(p.pitch);
      const fx = Math.sin(p.yaw) * cp;
      const fy = Math.sin(p.pitch);
      const fz = Math.cos(p.yaw) * cp;
      const rx = Math.cos(p.yaw);
      const rz = -Math.sin(p.yaw);

      const strafeSpeed = 14 * strafe + 7.5 * steerYaw;
      p.vx = fx * p.speed + rx * strafeSpeed;
      p.vy = fy * p.speed;
      p.vz = fz * p.speed + rz * strafeSpeed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z = (p.z || 0) + p.vz * dt;

      // Optional planetary gravity pull (toggleable with G / ANTI-GRAV for dead-still hovering)
      const antiGrav = !!p.input.antiGrav;
      p.antiGrav = antiGrav;
      const sectorBodies = ORBIT_LAYOUTS[sec] || [];
      if (!antiGrav) {
        for (const body of sectorBodies) {
          const dx = body.pos[0] - p.x, dy = body.pos[1] - p.y, dz = body.pos[2] - p.z;
          const d = Math.hypot(dx, dy, dz);
          if (d > body.scale * 1.18 && d < body.scale * 4.5) {
            const pull = Math.min(4.8, (body.scale * 16) / (d * d));
            p.x += (dx / d) * pull * dt;
            p.y += (dy / d) * pull * dt;
            p.z += (dz / d) * pull * dt;
          }
        }
      }
      // Collision-safe minimum-distance clearance shell (radius * 1.18) with smooth tangential sliding
      let inOrbitalProximity = false;
      for (const body of sectorBodies) {
        const bx = body.pos[0], by = body.pos[1], bz = body.pos[2];
        const minR = body.scale * 1.24;
        const dx = p.x - bx, dy = p.y - by, dz = p.z - bz;
        const d = Math.hypot(dx, dy, dz);
        if (d < body.scale * 2.8) inOrbitalProximity = true;
        if (d < minR && d > 0.001) {
          p.x = bx + (dx / d) * minR;
          p.y = by + (dy / d) * minR;
          p.z = bz + (dz / d) * minR;
        }
      }
      if (inOrbitalProximity && !isInterstellar && !isOuter) p.speedZone = "ORBITAL";
      // Fly-through Wormhole Portal transit -> Andromeda (or return -> Solar System)
      const portal = WORMHOLE_PORTALS[sec];
      if (portal && world.phase !== "warp" && (world.wormholeCooldown || 0) <= 0) {
        const wdx = p.x - portal.pos[0], wdy = p.y - portal.pos[1], wdz = p.z - portal.pos[2];
        if (Math.hypot(wdx, wdy, wdz) < (portal.triggerRadius || 13.5)) {
          world.wormholeCooldown = 6.0;
          world.warpDestId = portal.targetSector;
          world.warpGalaxy = true;
          world.phase = "warp";
          world.phaseTimer = 4.2;
          world.warpDuration = 4.2;
          world.warpDest = portal.targetName;
          world.warpTarget = portal.targetSector;
          world.warpT = 0;
          world.warpSpeed = "WORMHOLE RELATIVISTIC TRANSIT";
          world.boss = null;
          world.enemies = [];
          world.hazards = [];
          world.bullets = [];
          world.banner = "WORMHOLE TRANSIT  ·  " + portal.targetName;
          world.bannerTimer = 4.6;
          world.waveName = world.banner;
          for (const pl of world.players) {
            pl.x = 0;
            pl.y = 0;
            pl.z = 0;
            pl.yaw = 0;
            pl.pitch = 0;
          }
        }
      }
      if ((world.wormholeCooldown || 0) > 0) world.wormholeCooldown = Math.max(0, world.wormholeCooldown - dt);
      if (p.slot === 1 || p === world.players[0]) world.z = p.z;
    } else {
      p.braking = false;
      const keyX = (p.input.left ? 1 : 0) - (p.input.right ? 1 : 0);
      const keyY = (p.input.up ? 1 : 0) - (p.input.down ? 1 : 0);
      const ix = keyX || -(p.input.steerX || 0);
      const iy = keyY || p.input.steerY || 0;
      const cruiseBonus = p.fit && p.fit.nacelles === "overdrive" ? 1.18 : 1;
      const speed = (p.rollTime > 0 ? 22 : p.steer || 14) * cruiseBonus;
      p.vx += (ix * speed - p.vx) * Math.min(1, dt * 8);
      p.vy += (iy * speed - p.vy) * Math.min(1, dt * 8);
      p.x = clamp(p.x + p.vx * dt, -boundX, boundX);
      p.y = clamp(p.y + p.vy * dt, -7.5, 8.5);
      p.bank += (clamp(-p.vx / 14, -1, 1) * 0.7 - p.bank) * Math.min(1, dt * 8);
      p.pitch += (clamp(p.vy / 14, -1, 1) * 0.35 - p.pitch) * Math.min(1, dt * 8);
    }

    const dashPressed = p.input.dash && !p.prevDash;
    const novaPressed = p.input.nova && !p.prevNova;
    const missilePressed = p.input.missile && !p.prevMissile;
    p.prevDash = p.input.dash;
    p.prevNova = p.input.nova;
    p.prevMissile = p.input.missile;
    if (missilePressed) fireMissile(world, p);
    p.boosting = !!p.input.dash && world.phase !== "warp";
    if (dashPressed) pushEvent(world, { kind: "dash", x: p.x, y: p.y, z: world.z, id: p.id });
    if (p.boosting) {
      p.rollTime = 0.2;
      p.invuln = Math.max(p.invuln, 0.08);
    } else if (p.rollTime > 0) {
      p.rollTime -= dt;
    }
    p.roll *= Math.max(0, 1 - dt * 8);

    if (novaPressed && p.special >= 100) {
      p.special = 0;
      world.bullets = world.bullets.filter((b) => b.friendly);
      const emp = p.fit && p.fit.utility === "emp";
      for (const e of [...world.enemies]) {
        damageEnemy(world, e, emp ? 11 : 8, p.id);
        if (emp) {
          e.fireCd = Math.max(e.fireCd, 2.4);
          e.vz *= 0.35;
        }
      }
      if (world.boss) damageBoss(world, emp ? 110 : 80, p.id, world.boss.x, world.boss.y);
      world.shake = 0.9;
      pushEvent(world, { kind: "nova", x: p.x, y: p.y, z: world.z + 10, id: p.id });
    }

    if (p.fit && p.fit.utility === "repair") {
      p.pulseCd -= dt;
      if (p.pulseCd <= 0 && p.power > 8) {
        p.pulseCd = 7.5;
        p.hp = Math.min(p.maxHp, p.hp + 6);
        p.power = Math.max(0, p.power - 2);
        if (p.fit.hull === "wayfarer") {
          for (const mate of world.players) {
            if (mate.id !== p.id && mate.alive) mate.hp = Math.min(mate.maxHp, mate.hp + 4);
          }
        }
      }
    }

    if (p.input.fire && p.fireCd <= 0 && world.phase !== "dock") {
      firePlayer(world, p);
      const pods = p.fit && p.fit.pods;
      const base = pods === "plasma" ? 0.18 : pods === "beam" ? 0.16 : p.weapon >= 3 ? 0.1 : 0.12;
      const diff = worldDifficulty(world);
      p.fireCd = p.power <= 0 ? base * (diff === "easy" ? 1.5 : 2.4) : base;
      const shotCost = (pods === "plasma" || pods === "beam" ? 0.65 : 0.45) * (diff === "easy" ? 0.55 : diff === "standard" ? 0.8 : 1.0);
      p.power = Math.max(0, p.power - shotCost);
    }
  }
}

function drainPower(world, dt) {
  if (world.phase === "dock" || world.over) return;
  const diff = worldDifficulty(world);
  const easy = diff === "easy";
  const stage1 = (world.stage || 1) <= 1;
  for (const p of world.players) {
    if (!p.alive) continue;
    if (world.phase === "warp") {
      let drain = world.warpGalaxy ? (easy ? 2.2 : 3.4) : (easy ? 1.3 : 2.1);
      if (p.fit && p.fit.nacelles === "endurance") drain *= 0.62;
      p.power = Math.max(0, p.power - drain * dt);
      continue;
    }
    const activeBoost = !!(p.boosting && p.power > 0);
    const activeFire = !!p.input.fire;
    if (activeBoost || activeFire) {
      let drain = easy ? 0.08 : 0.16;
      if (activeBoost) drain += (p.fit && p.fit.nacelles === "overdrive" ? 2.8 : 2.1) * (easy ? 0.62 : 0.85);
      if (activeFire) drain += easy ? 0.14 : 0.25;
      if (p.fit && p.fit.nacelles === "endurance") drain *= 0.62;
      if (p.fit && p.fit.nacelles === "overdrive") drain *= 1.15;
      p.power = Math.max(0, p.power - drain * dt);
    } else {
      // Gentle passive solar/reactor trickle recharge when cruising off boost & weapons
      let regen = easy ? (stage1 ? 3.4 : 2.8) : diff === "standard" ? (stage1 ? 1.9 : 1.5) : 0.85;
      if (p.fit && p.fit.nacelles === "endurance") regen *= 1.25;
      p.power = Math.min(100, p.power + regen * dt);
    }
  }
}

export function applyDockService(world, playerId, action) {
  const targets = playerId ? world.players.filter((p) => p.id === playerId) : world.players;
  for (const p of targets) {
    if (action === "recharge") p.power = 100;
    if (action === "repair") {
      p.hp = p.maxHp;
      p.shield = p.maxShield;
      p.power = 100;
    }
    if (action === "weapon") p.weapon = Math.min(3, p.weapon + 1);
    if (action === "missile") p.missiles = Math.min(16, p.missiles + 6);
    if (action === "blueprint" && (p.blueprints || 0) > 0) {
      p.blueprints -= 1;
      p.weapon = Math.min(3, p.weapon + 1);
      p.missiles = Math.min(16, p.missiles + 4);
    }
    if (action === "intel" && (p.intel || 0) > 0) {
      const turned = p.intel;
      p.intel = 0;
      p.score += turned * 180;
      world.score += turned * 180;
      if (turned >= 3) p.blueprints = Math.min(9, (p.blueprints || 0) + 1);
      world.banner = `INTEL TURNED IN  ·  ${turned}`;
      world.bannerTimer = 4.2;
      if (world.mission && world.mission.objective === "recon" && world.scans >= world.objectiveNeed) finishMission(world);
    }
  }
}

export function applyFit(world, playerId, fit) {
  const p = world.players.find((pl) => pl.id === playerId);
  if (!p) return;
  p.fit = sanitizeFit(fit, fit && fit.hull);
  applyHullStats(p);
}

export function applyLook(world, playerId, look = {}) {
  const p = world.players.find((pl) => pl.id === playerId);
  if (!p) return;
  if (look.color != null) p.color = sanitizeColor(look.color);
  if (look.pattern != null) p.pattern = sanitizePattern(look.pattern);
  if (look.trailColor != null) p.trailColor = sanitizeTrail(look.trailColor);
  if (look.shipName != null) p.shipName = sanitizeShipName(look.shipName);
  if (look.shipLogo != null) p.shipLogo = sanitizeLogo(look.shipLogo);
}

export function requestWarp(world, destId) {
  const dest = DESTINATIONS[destId];
  if (!dest || world.over || world.phase === "dock" || world.phase === "warp" || world.phase === "cityfly" || world.phase === "dyson") return false;
  const cost = warpCost(world.galaxy || "milkyway", dest.galaxy);
  if (world.players.some((p) => p.alive && p.power < cost)) {
    world.banner = "LOW POWER — DOCK AT SPACE CITY TO RECHARGE";
    world.bannerTimer = 4.6;
    return false;
  }
  for (const p of world.players) p.power = Math.max(0, p.power - cost);
  world.warpDestId = dest.sector;
  world.warpGalaxy = dest.galaxy !== (world.galaxy || "milkyway");
  world.phase = "warp";
  world.phaseTimer = world.warpGalaxy ? 8.2 : 6.2;
  world.warpDuration = world.phaseTimer;
  world.warpDest = dest.name;
  world.warpTarget = dest.sector;
  world.warpT = 0;
  world.warpSpeed = warpSpeedLabel(0);
  world.boss = null;
  world.enemies = [];
  world.hazards = [];
  world.bullets = [];
  world.banner = `WARP SPEED  ·  ${dest.name}`;
  world.bannerTimer = 4.2;
  world.waveName = world.banner;
  return true;
}

function siteKinds() {
  return ["spire", "relay", "dome", "turret", "beacon"];
}

function seedDysonGuard(world) {
  world.sites = [];
  const kinds = siteKinds();
  for (let i = 0; i < 5; i++) {
    world.sites.push({
      id: nid(world),
      kind: kinds[i],
      x: -12 + i * 6,
      y: 1.2,
      z: world.z + 30 + i * 8,
      scanned: false,
      tagged: false,
    });
  }
  spawnEnemy(world, "enclave", 10, 4, world.z + 52, { faction: "alien" });
  spawnEnemy(world, "warden", -8, 2, world.z + 44, { faction: "alien" });
  for (let i = 0; i < 4; i++) spawnEnemy(world, "swarm", -6 + i * 3.4, 1.6, world.z + 34 + i * 2, { faction: "alien" });
  world.radio = "Collector aperture is open. Hold the lane, scan the lattice relays, and charge in the beam.";
}

function chargeDyson(world, dt) {
  const inside = world.phase === "dyson";
  const active = isDysonDest(world.sector) && (inside || world.phase === "stage" || world.phase === "briefing" || world.phase === "recon" || world.phase === "clear");
  for (const p of world.players) {
    p.charging = false;
    if (!active || !p.alive || p.downed) continue;
    const inBeam = inside ? Math.hypot(p.x, p.y) < 7.5 : Math.hypot(p.x, p.y - 0.8) < 3.5;
    if (!inBeam) continue;
    p.charging = true;
    p.power = Math.min(100, p.power + (inside ? 62 : 46) * dt);
  }
}

export function enterDyson(world) {
  if (!world || world.over || !isDysonDest(world.sector)) return false;
  if (world.phase === "dock" || world.phase === "warp" || world.phase === "recon" || world.phase === "dyson" || world.phase === "cityfly") return false;
  world.scenario = "";
  world.phase = "dyson";
  world.insideDyson = true;
  world.dysonPass = 0;
  world.boss = null;
  world.hazards = [];
  world.banner = "ENTRY APERTURE  ·  INSIDE THE SPHERE";
  world.bannerTimer = 4.2;
  world.waveName = "DYSON INTERIOR";
  world.radio = "Star at the centre. Collector rings are charging the cells. Scan the inner relays, then fly the exit aperture.";
  seedDysonGuard(world);
  return true;
}

function exitDyson(world) {
  world.phase = "stage";
  world.insideDyson = false;
  world.dysonPass = 1;
  world.dysonApproach = 0;
  world.banner = "EXIT APERTURE  ·  SPHERE CLEARED";
  world.bannerTimer = 4.2;
  world.waveName = DESTINATIONS[world.sector] ? DESTINATIONS[world.sector].label : "DYSON SPHERE";
  seedCorridor(world, 24);
}

function updateDysonInterior(world, dt) {
  world.dysonPass = Math.min(1, (world.dysonPass || 0) + dt / 10);
  world.progress = world.dysonPass;
  updateDysonSites(world, dt);
  world.spawnAcc += dt;
  if (world.spawnAcc > 1.4 && world.enemies.length < 8) {
    world.spawnAcc = 0;
    spawnEnemy(world, world.rand() < 0.5 ? "swarm" : "warden", (world.rand() - 0.5) * 10, (world.rand() - 0.5) * 5, world.z + 28, { faction: "alien" });
  }
  if (world.dysonPass >= 1) exitDyson(world);
}

function finishCityExit(world) {
  const resume = world.dockResume;
  const city = world.dockCity;
  world.cityLeg = "";
  world.cityPass = 0;
  world.dockCity = "";
  if (resume === "stage") {
    world.phase = world.mission && world.mission.objective === "boss" ? "boss" : "stage";
    world.banner = "EXIT PORTAL  ·  CYLINDER CLEARED";
    world.bannerTimer = 3.8;
    if (!world.boss) seedCorridor(world, 30);
    return;
  }
  if (world.mission) {
    const dest = DESTINATIONS[world.mission.dest];
    if (dest && world.sector === dest.sector) beginMission(world);
    else {
      world.phase = "stage";
      world.banner = `MISSION  ·  WARP TO ${dest ? dest.label : "TARGET"}`;
      world.bannerTimer = 4.2;
    }
    return;
  }
  if (world.scenario === "dock" || world.stageTime < 0.4) {
    world.stage = city === "arcadia" ? 2 : 1;
  }
  beginWarp(world);
}

function tryScan(world, p) {
  const sensor = (p.fit && p.fit.utility === "sensor") || p.fit.hull === "wayfarer";
  const range = sensor ? 9 : 5;
  let site = null;
  let best = range;
  for (const s of world.sites || []) {
    if (s.scanned) continue;
    const d = Math.hypot(s.x - p.x, s.z - world.z);
    if (d < best) {
      best = d;
      site = s;
    }
  }
  if (!site) return;
  site.scanned = true;
  site.tagged = site.kind === "beacon" || sensor;
  world.scans += 1;
  p.intel = Math.min(20, (p.intel || 0) + 1);
  if (world.mission && world.mission.objective === "recon") world.objectiveHave = world.scans;
  addScore(world, p, sensor ? 220 : 140);
  if (world.scans === 3) {
    p.blueprints = Math.min(9, (p.blueprints || 0) + 1);
    world.banner = "BLUEPRINT RECOVERED";
    world.bannerTimer = 3.8;
  }
  pushEvent(world, { kind: "power", x: site.x, y: 1, z: site.z });
}

function updateDysonSites(world, dt) {
  for (const site of world.sites || []) {
    if (site.z < world.z - 6) {
      site.z = world.z + 42 + world.rand() * 16;
      site.x = (world.rand() - 0.5) * 16;
    }
  }
  for (const p of world.players) {
    if (!p.alive || p.downed) continue;
    const pressed = p.input.scan && !p.prevScan;
    p.prevScan = !!p.input.scan;
    if (pressed) tryScan(world, p);
  }
  if (world.bannerTimer <= 0 && world.players.some((p) => p.charging)) {
    world.banner = "COLLECTOR CHARGE";
    world.bannerTimer = 3.8;
  }
}

export function beginRecon(world) {
  if (!world || world.over || world.phase === "dock" || world.phase === "warp" || world.phase === "recon" || world.phase === "cityfly" || world.phase === "dyson") return false;
  if (world.players.some((p) => p.alive && p.power < 6)) {
    world.banner = "LOW POWER — DOCK AT SPACE CITY TO RECHARGE";
    world.bannerTimer = 4.2;
    return false;
  }
  for (const p of world.players) p.power = Math.max(0, p.power - 6);
  world.scenario = "";
  world.phase = "recon";
  world.reconAlt = 1;
  const landing = landingFor(world.sector);
  world.reconWorld = isDysonDest(world.sector) ? world.sector : landing.id;
  world.reconLabel = landing.label;
  world.reconSky = landing.sky;
  world.landing = false;
  world.landT = 0;
  world.surfaceFact = "";
  world.surfaceFactTimer = 0;
  world.objectiveText = "";
  world.beacon = null;
  world.sites = [];
  world.scans = 0;
  world.lifted = false;
  world.boss = null;
  world.enemies = [];
  world.hazards = [];
  const kinds = siteKinds();
  for (let i = 0; i < 5; i++) {
    world.sites.push({
      id: nid(world),
      kind: kinds[i],
      x: -10 + i * 5,
      y: 0,
      z: world.z + 28 + i * 10,
      scanned: false,
      tagged: false,
    });
  }
  world.banner = "RECON DROP  ·  DESCENDING";
  world.bannerTimer = 4.2;
  world.waveName = "PLANETARY RECON";
  world.radio = "Scan spires, relays, domes, and intel beacons. Recover a blueprint, then lift off.";
  return true;
}

export function landAndExplore(world, destId) {
  if (!world || world.over) return false;
  if (world.phase === "dock" || world.phase === "warp" || world.phase === "cityfly" || world.phase === "dyson") return false;
  const body = String(destId || "").slice(0, 16);
  if (!canLandOn(body)) return false;
  const landing = landingFor(body);
  const sector = sectorForBody(landing.id === body || canLandOn(body) ? body : landing.id);
  const dest = DESTINATIONS[sectorForBody(body)] || DESTINATIONS[sector];
  if (!dest || dest.dyson) return false;
  const moving = world.sector !== dest.sector || (world.galaxy || "milkyway") !== dest.galaxy;
  if (moving) {
    const cost = warpCost(world.galaxy || "milkyway", dest.galaxy);
    if (world.players.some((p) => p.alive && p.power < cost)) {
      world.banner = "LOW POWER — DOCK AT SPACE CITY TO RECHARGE";
      world.bannerTimer = 4.6;
      return false;
    }
    for (const p of world.players) p.power = Math.max(0, p.power - cost);
  }
  world.stage = dest.stage;
  world.stageName = dest.name;
  world.palette = dest.palette;
  world.sector = dest.sector;
  world.galaxy = dest.galaxy;
  world.arena = dest.galaxy !== "milkyway";
  world.scenario = "";
  world.mission = null;
  world.objectiveText = `WALK THE ${landing.label} RIDGE — SCAN SAMPLES & LOG THE SURFACE`;
  world.reconWorld = landing.id;
  world.reconLabel = landing.label;
  world.reconSky = landing.sky;
  world.scans = 0;
  world.lifted = false;
  world.boss = null;
  world.enemies = [];
  world.hazards = [];
  world.bullets = [];
  world.insideDyson = false;
  enterEva(world);
  world.banner = `LANDED ON ${landing.label}  ·  EVA READY`;
  world.bannerTimer = 4.2;
  world.waveName = `LANDED ON ${landing.label}`;
  world.briefing = `${landing.sky}. Walk the ridge, scan samples with R, and press E near the ship to lift off.`;
  world.radio = world.briefing;
  return true;
}

export function beginLand(world) {
  if (!world || world.phase !== "recon" || world.landing) return false;
  world.landing = true;
  world.landT = 0;
  world.banner = `LANDING  ·  ${world.reconLabel || "SURFACE"}`;
  world.bannerTimer = 3.8;
  world.radio = "Landing gear down. Suit check, then step onto the surface.";
  return true;
}

function enterEva(world) {
  const landing = landingFor(world.reconWorld || world.sector);
  world.phase = "eva";
  world.landing = false;
  world.reconAlt = 0;
  world.parkX = 0;
  world.parkZ = world.z;
  world.enemies = [];
  world.hazards = [];
  world.sites = [];
  const kinds = ["sample", "recon", "blueprint", "ice", "alien", "sample"];
  for (let i = 0; i < 6; i++) {
    const ang = -0.35 + i * 0.48;
    world.sites.push({
      id: nid(world),
      kind: kinds[i],
      x: i === 0 ? -1.2 : Math.sin(ang) * (6 + i),
      y: 0,
      z: world.z + (i === 0 ? -0.4 : 6 + i * 2.4),
      scanned: false,
      tagged: false,
    });
  }
  for (const p of world.players) {
    if (!p.alive) continue;
    p.onFoot = true;
    p.x = (p.slot - 1) * 1.4 - 1.2;
    p.y = 0;
    p.z = world.z - 5.2;
    p.yaw = 0;
    p.jumpVy = 0;
    p.grounded = true;
    p.vx = 0;
    p.vy = 0;
    p.bank = 0;
    p.scanPose = 0;
    p.boosting = false;
  }
  const robotRing = [
    { x: -5.6, z: world.z - 2.6, tx: -7.2, tz: world.z + 4.2 },
    { x:  5.6, z: world.z - 2.4, tx:  7.4, tz: world.z + 4.4 },
    { x: -5.2, z: world.z + 4.8, tx: -8.6, tz: world.z + 10.2 },
    { x:  5.2, z: world.z + 5.0, tx:  8.4, tz: world.z + 10.4 },
  ];
  world.robots = robotRing.map((pos, i) => ({
    id: i + 1,
    x: pos.x,
    z: pos.z,
    yaw: Math.atan2(pos.tx - pos.x, pos.tz - pos.z),
    moving: true,
    scanning: false,
    scanT: 0,
    lookYaw: 0,
    route: i,
    scanSite: 0,
    tx: pos.tx,
    tz: pos.tz,
  }));
  world.banner = `EVA  ·  ${landing.label}`;
  world.bannerTimer = 4.2;
  world.waveName = `SURFACE  ·  ${landing.label}`;
  world.radio = `${landing.sky}. Walk the site, scan samples, then board the ship.`;
}

function boardShip(world, p) {
  if (!p || !p.onFoot) return false;
  const dist = Math.hypot(p.x - (world.parkX || 0), p.z - (world.parkZ || world.z));
  if (dist > 6.5) {
    world.banner = "WALK TO THE SHIP TO BOARD";
    world.bannerTimer = 3.8;
    return false;
  }
  p.onFoot = false;
  p.x = world.parkX || 0;
  p.y = 0.4;
  p.z = world.z;
  p.jumpVy = 0;
  if (world.players.some((pl) => pl.alive && pl.onFoot)) {
    world.banner = `${p.name || "PILOT"} BOARDED`;
    world.bannerTimer = 3.8;
    return true;
  }
  world.phase = "recon";
  world.reconAlt = 0.16;
  world.surfaceFact = "";
  world.surfaceFactTimer = 0;
  world.banner = "BOARDED  ·  READY TO LIFT OFF";
  world.bannerTimer = 3.8;
  return true;
}

export function requestBoard(world, playerId) {
  if (!world || world.phase !== "eva") return false;
  const p = world.players.find((pl) => pl.id === playerId) || world.players[0];
  if (!p || !p.onFoot) return false;
  p.onFoot = false;
  p.x = world.parkX || 0;
  p.y = 0.4;
  p.z = world.z;
  p.jumpVy = 0;
  if (world.players.some((pl) => pl.alive && pl.onFoot)) {
    world.banner = `${p.name || "PILOT"} BOARDED`;
    world.bannerTimer = 3.8;
    return true;
  }
  world.phase = "recon";
  world.reconAlt = 0.16;
  world.surfaceFact = "";
  world.surfaceFactTimer = 0;
  world.banner = "BOARDED  ·  READY TO LIFT OFF";
  world.bannerTimer = 3.8;
  return true;
}

function collectSample(world, p) {
  const range = 6.2;
  let site = null;
  let best = range;
  for (const s of world.sites || []) {
    if (s.scanned) continue;
    const d = Math.hypot(s.x - p.x, s.z - p.z);
    if (d < best) {
      best = d;
      site = s;
    }
  }
  if (!site) {
    world.banner = "NO SAMPLE IN RANGE";
    world.bannerTimer = 3.8;
    return;
  }
  site.scanned = true;
  site.tagged = true;
  world.scans += 1;
  p.intel = Math.min(20, (p.intel || 0) + 1);
  if (world.mission && world.mission.objective === "recon") world.objectiveHave = world.scans;
  addScore(world, p, site.kind === "blueprint" ? 260 : 160);
  world.efficiency = Math.min(100, (world.efficiency == null ? 100 : world.efficiency) + 2);
  if (site.kind === "blueprint" || world.scans === 3) {
    p.blueprints = Math.min(9, (p.blueprints || 0) + 1);
  }
  world.surfaceFact = surfaceFact(world.reconWorld || "moon", site.kind);
  world.surfaceFactTimer = 5.5;
  if ((world.reconWorld || "") === "europa") grantKnowledge(world, "europa-ocean", 250);
  world.banner = site.kind === "blueprint" ? "BLUEPRINT RECOVERED" : "SAMPLE SCANNED";
  world.bannerTimer = 3.8;
  pushEvent(world, { kind: "power", x: site.x, y: 1, z: site.z });
}

function updateEvaPlayers(world, dt) {
  const landing = landingFor(world.reconWorld || world.sector);
  for (const p of world.players) {
    if (!p.alive || !p.onFoot) continue;
    p.yaw += (p.input.look || 0) * dt * 1.7;
    const keyStrafe = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
    const keyForward = (p.input.up ? 1 : 0) - (p.input.down ? 1 : 0);
    const strafe = keyStrafe || p.input.steerX || 0;
    const forward = keyForward || p.input.steerY || 0;
    const fx = Math.sin(p.yaw);
    const fz = Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);
    const europa = landing.id === "europa";
    const speed = p.grounded ? (europa ? 1.72 : 6.4) : europa ? 1.25 : 4.6;
    const jet = !!p.input.dash;
    p.x = clamp(p.x + (fx * forward + rx * strafe) * speed * dt, -28, 28);
    p.z = clamp(p.z + (fz * forward + rz * strafe) * speed * dt, world.parkZ - 26, world.parkZ + 34);
    p.evaMoving = Math.hypot(strafe, forward) > 0.08;
    const jumpPressed = p.input.jump && !p.prevJump;
    p.prevJump = !!p.input.jump;
    if (jumpPressed && p.grounded) {
      p.jumpVy = landing.jump;
      p.grounded = false;
    }
    if (jet) {
      p.jumpVy += 7.5 * dt;
      p.grounded = false;
    }
    p.jumpVy -= landing.gravity * dt;
    p.y += p.jumpVy * dt;
    if (p.y <= 0) {
      p.y = 0;
      p.jumpVy = 0;
      p.grounded = true;
    }
    const scanPressed = p.input.scan && !p.prevScan;
    p.prevScan = !!p.input.scan;
    if (scanPressed) {
      collectSample(world, p);
      p.scanPose = 1.4;
    }
    if (p.scanPose > 0) p.scanPose -= dt;
    p.boosting = !!p.input.dash;
    const boardPressed = p.input.board && !p.prevBoard;
    p.prevBoard = !!p.input.board;
    if (boardPressed) boardShip(world, p);
  }
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function nextRobotWaypoint(world, robot) {
  const parkX = world.parkX || 0;
  const parkZ = world.parkZ || world.z;
  const sites = world.sites || [];
  robot.route = (robot.route || 0) + 1;
  const slot = robot.route % 4;
  if (slot === 0) {
    robot.tx = parkX + Math.cos(robot.id * 1.55) * 6.4;
    robot.tz = parkZ + Math.sin(robot.id * 1.55) * 6.4;
    robot.scanSite = 0;
    return;
  }
  if (slot === 2) {
    robot.tx = parkX - 7 + robot.id * 3.4;
    robot.tz = parkZ + 9 + (robot.id % 2) * 2.2;
    robot.scanSite = 0;
    return;
  }
  const site = sites[(robot.id + robot.route) % Math.max(1, sites.length)];
  if (site) {
    robot.tx = site.x;
    robot.tz = site.z;
    robot.scanSite = site.id;
  }
}

function updateEva(world, dt) {
  if (world.surfaceFactTimer > 0) world.surfaceFactTimer -= dt;
  if (world.surfaceFactTimer <= 0) world.surfaceFact = "";
  world.progress = Math.min(1, (world.scans || 0) / 6);
  const player = world.players.find((p) => p.alive && p.onFoot);
  for (const robot of world.robots || []) {
    const sites = world.sites || [];
    const crystal = sites.find((s) => s.id === robot.scanSite) || sites.find((s) => Math.hypot(s.x - robot.x, s.z - robot.z) < 2.4);
    if (robot.scanT > 0) {
      robot.scanT -= dt;
      robot.scanning = true;
      robot.moving = false;
      if (crystal) {
        const aim = Math.atan2(crystal.x - robot.x, crystal.z - robot.z);
        robot.yaw = wrapAngle(robot.yaw + wrapAngle(aim - robot.yaw) * Math.min(1, dt * 3.4));
        robot.lookYaw = wrapAngle(aim - robot.yaw);
      }
      if (robot.scanT <= 0) {
        robot.scanning = false;
        nextRobotWaypoint(world, robot);
      }
      continue;
    }
    const parkX = world.parkX || 0;
    const parkZ = world.parkZ || world.z;
    let dx = robot.tx - robot.x;
    let dz = robot.tz - robot.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.65) {
      robot.scanT = 1.8;
      robot.moving = false;
      robot.scanning = true;
      continue;
    }
    // Smooth steering around the landing pad & parked ship (radius 5.0)
    let steerX = dx / dist;
    let steerZ = dz / dist;
    const relPadX = robot.x - parkX;
    const relPadZ = robot.z - parkZ;
    const padDist = Math.hypot(relPadX, relPadZ);
    if (padDist < 5.2 && padDist > 0.01) {
      const push = (5.2 - padDist) / 5.2;
      const rx = relPadX / padDist;
      const rz = relPadZ / padDist;
      // Blend radial push + tangential slide around pad
      const tangSign = (rx * steerZ - rz * steerX) >= 0 ? 1 : -1;
      steerX += rx * push * 1.8 + (-rz * tangSign) * push * 1.2;
      steerZ += rz * push * 1.8 + ( rx * tangSign) * push * 1.2;
    }
    const targetYaw = Math.atan2(steerX, steerZ);
    const turn = wrapAngle(targetYaw - robot.yaw);
    const maxTurnRate = 3.2;
    const stepTurn = Math.max(-maxTurnRate * dt, Math.min(maxTurnRate * dt, turn));
    robot.yaw = wrapAngle(robot.yaw + stepTurn);
    const aligned = Math.abs(wrapAngle(targetYaw - robot.yaw)) < 0.22;
    if (aligned) {
      const speed = (world.reconWorld || "") === "europa" ? 1.25 : 1.75;
      // Move strictly along visual forward (+sin(yaw), +cos(yaw)) -> dot(forward, vel) === +1.0!
      robot.x += Math.sin(robot.yaw) * speed * dt;
      robot.z += Math.cos(robot.yaw) * speed * dt;
      robot.moving = true;
    } else {
      robot.moving = false;
    }
    robot.scanning = false;
    if (player) {
      const px = player.x - robot.x;
      const pz = player.z - robot.z;
      if (Math.hypot(px, pz) < 5) robot.lookYaw = Math.max(-0.55, Math.min(0.55, wrapAngle(Math.atan2(px, pz) - robot.yaw)));
      else robot.lookYaw *= 0.9;
    }
  }
}

export function liftOff(world) {
  if (!world || world.phase !== "recon") return false;
  world.lifted = true;
  world.phase = "stage";
  world.reconAlt = 1;
  world.banner = "LIFTOFF  ·  ORBIT RESTORED";
  world.bannerTimer = 4.2;
  if (world.mission && world.mission.objective === "recon" && world.scans >= world.objectiveNeed) finishMission(world);
  else seedCorridor(world, 28);
  return true;
}

function updateRecon(world, dt) {
  if (world.landing) {
    world.landT = (world.landT || 0) + dt;
    world.reconAlt = Math.max(0, world.reconAlt - dt * 0.85);
    if (world.reconAlt <= 0.001 || world.landT > 1.4) {
      enterEva(world);
      return;
    }
  }
  const diving = world.players.some((p) => p.alive && p.input.down);
  const climbing = world.players.some((p) => p.alive && p.input.up);
  if (!world.landing && world.reconAlt > 0.02 && !climbing) world.reconAlt = Math.max(0, world.reconAlt - dt * (diving ? 0.28 : 0.12));
  if (climbing && !world.landing) world.reconAlt = Math.min(1, world.reconAlt + dt * 0.22);
  if (!world.landing && world.reconAlt <= 0.03) {
    beginLand(world);
  }
  world.progress = 1 - world.reconAlt;
  if (world.reconAlt < 0.45 && world.enemies.length < 3) {
    spawnEnemy(world, "swarm", (world.rand() - 0.5) * 12, 1.2, world.z + 36, { faction: "alien", vz: -6 });
  }
  for (const site of world.sites) {
    if (site.z < world.z - 6) {
      site.z = world.z + 42 + world.rand() * 18;
      site.x = (world.rand() - 0.5) * 16;
    }
  }
  for (const p of world.players) {
    if (!p.alive || p.downed) continue;
    const pressed = p.input.scan && !p.prevScan;
    p.prevScan = !!p.input.scan;
    if (pressed) tryScan(world, p);
  }
  if (world.reconAlt <= 0.02) world.bannerTimer = Math.max(world.bannerTimer, 0.2);
}

export function enterDock(world, city) {
  const resume = world.phase === "stage" || world.phase === "briefing" || world.phase === "clear" || world.phase === "dyson" ? "stage" : world.mission ? "mission" : "warp";
  world.phase = "cityfly";
  world.cityLeg = "in";
  world.cityPass = 0;
  world.insideDyson = false;
  world.dockCity = DOCK_NAMES[city] ? city : "haven";
  world.dockResume = resume;
  world.enemies = [];
  world.hazards = [];
  world.bullets = [];
  world.boss = null;
  world.banner = world.dockCity === "command"
    ? "FLEET COMMAND  ·  APPROACHING CITADEL"
    : `ENTRY PORTAL  ·  ${DOCK_NAMES[world.dockCity] || "SPACE CITY"}`;
  world.bannerTimer = 4.2;
  world.waveName = world.banner;
}

export function leaveDock(world) {
  if (world.phase !== "dock") return;
  world.phase = "cityfly";
  world.cityLeg = "out";
  world.cityPass = 0;
  world.banner = "EXIT PORTAL  ·  FLYING OUT";
  world.bannerTimer = 3.8;
  world.waveName = world.banner;
}

function updateBullets(world, dt) {
  for (const b of world.bullets) {
    if (b.kind === "missile" && b.friendly) {
      const enemy = world.enemies.find((e) => e.id === b.target) || nearestEnemy(world, b.x, b.y);
      const tx = enemy ? enemy.x : b.x;
      const ty = enemy ? enemy.y : b.y;
      const tz = enemy ? enemy.z : b.z + 20;
      b.vx += clamp(tx - b.x, -18, 18) * b.turn * dt;
      b.vy += clamp(ty - b.y, -18, 18) * b.turn * dt;
      b.vz += clamp(tz - b.z, -10, 30) * dt;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.life -= dt;
  }
  world.bullets = world.bullets.filter((b) => b.life > 0 && b.z > world.z - 12 && b.z < world.z + 180);
}

function updateEnemies(world, dt) {
  for (const e of world.enemies) {
    e.age += dt;
    e.flash = Math.max(0, e.flash - dt * 5);
    e.fireCd -= dt;
    e.spin += dt;
    const target = nearestPlayer(world, e.x, e.y);
    e.z += e.vz * dt;
    if (e.type === "fighter" || e.type === "swarm") {
      e.x += Math.sin(e.age * 2.1 + e.spin) * 4 * dt;
      e.y += Math.cos(e.age * 1.6) * 2 * dt;
    } else if (e.type === "interceptor" || e.type === "scout" || e.type === "crescent") {
      if (e.telegraph <= 0 && e.age > 0.4 && !e.dived && target) {
        e.telegraph = 0.4;
        e.dived = true;
      }
      if (e.telegraph > 0) {
        e.telegraph -= dt;
        if (e.telegraph <= 0 && target) {
          e.vx = clamp(target.x - e.x, -8, 8);
          e.vy = clamp(target.y - e.y, -6, 6);
          e.vz = -28;
        }
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (e.type === "gunship" || e.type === "warden") {
      e.x += Math.sin(e.age * 0.8) * 3 * dt;
      if (e.z < world.z + 28) e.vz = -3;
    } else if (e.type === "outpost" || e.type === "beacon" || e.type === "hive" || e.type === "enclave") {
      e.vz = -1.1;
    } else if (e.type === "drone") {
      e.x += Math.cos(e.age * 1.3) * 5 * dt;
      e.y += Math.sin(e.age * 1.7) * 2.4 * dt;
      if (e.z < world.z + 26) e.vz = -2;
    }

    if (e.fireCd <= 0 && target && e.z > world.z + 8 && e.z < world.z + 70) {
      e.telegraph = Math.max(e.telegraph, 0.28);
      e.fireCd = e.type === "gunship" ? 1.15 : 1.5;
      const dz = world.z - e.z;
      const dx = target.x - e.x;
      const dy = target.y - e.y;
      const len = Math.hypot(dx, dy, dz) || 1;
      const spd = e.type === "drone" ? 34 : 28;
      spawnBullet(world, {
        x: e.x,
        y: e.y,
        z: e.z - 1,
        vx: (dx / len) * spd,
        vy: (dy / len) * spd,
        vz: (dz / len) * spd,
        kind: e.type === "drone" ? "beam" : "orb",
        r: 0.32,
        dmg: e.type === "gunship" ? 20 : 14,
        life: 3,
      });
    }

    if (target && Math.abs(e.z - world.z) < 2.4 && dist2(e.x, e.y, target.x, target.y) < (e.radius + 1.1) ** 2) {
      hurtPlayer(world, target, 26);
    }
  }
  world.enemies = world.enemies.filter((e) => e.z > world.z - 8 && e.hp > 0);
}

function updateHazards(world, dt) {
  for (const h of world.hazards) {
    h.spin += h.spinV * dt * 0.6;
    h.x += h.vx * dt * 0.6;
    h.y += h.vy * dt * 0.6;
    if (h.kind === "asteroid" || h.kind === "mine" || h.kind === "meteor" || h.kind === "debris" || h.kind === "comet") {
      for (const p of livingPlayers(world)) {
        const pz = p.z != null ? p.z : world.z;
        const dx = h.x - p.x, dy = h.y - p.y, dz = h.z - pz;
        const d3 = Math.hypot(dx, dy, dz);
        const minR = h.r + 2.2;
        if (d3 < minR) {
          const inv = d3 > 0.001 ? 1 / d3 : 1;
          const nx = d3 > 0.001 ? dx * inv : 1;
          const ny = d3 > 0.001 ? dy * inv : 0.25;
          const nz = d3 > 0.001 ? dz * inv : 0;
          // Solid shield deflection: push asteroid outside shield bubble & bounce away
          h.x = p.x + nx * (minR + 0.4);
          h.y = p.y + ny * (minR + 0.4);
          h.z = pz + nz * (minR + 0.4);
          h.vx = nx * 8.5;
          h.vy = ny * 8.5;
          hurtPlayer(world, p, h.kind === "mine" ? 24 : h.kind === "comet" ? 22 : 18);
          if (h.kind === "mine") h.hit = true;
          pushEvent(world, { kind: "shield", x: p.x, y: p.y, z: pz, id: p.id });
          pushEvent(world, { kind: "boom", x: h.x, y: h.y, z: h.z, size: 0.7 });
        }
      }
    } else if (h.kind === "gate" && !h.hit) {
      // Wide Z window (plus plane-crossing test) so fast / boosting ships never skip the ring between ticks.
      // In stage / free-orbit flight the ship moves in p.z while world.z stays fixed, so measure the
      // ring plane against the ship itself (same convention as asteroid collisions above).
      for (const p of livingPlayers(world)) {
        const pz = p.z != null ? p.z : world.z;
        const dzNow = h.z - pz;
        const prevDz = h.prevDzBy ? h.prevDzBy[p.id] : undefined;
        const crossed = prevDz != null && ((prevDz > 0 && dzNow <= 0) || (prevDz < 0 && dzNow >= 0));
        if (!h.prevDzBy) h.prevDzBy = {};
        h.prevDzBy[p.id] = dzNow;
        if (Math.abs(dzNow) < 2.8 || crossed) {
          const radial = Math.hypot(p.x - h.x, p.y - h.y);
          if (radial > h.r - 0.5 && radial < h.r + 1.3) hurtPlayer(world, p, 16);
          else if (radial <= h.r - 0.5) {
            h.hit = true;
            h.scored = true;
            addScore(world, p, 40);
            world.banner = "+40 RING BONUS";
            world.bannerTimer = 1.8;
            world.ringFlash = 1;
            pushEvent(world, { kind: "ring", x: h.x, y: h.y, z: h.z, r: h.r, id: p.id });
          }
        }
      }
    }
  }
  world.hazards = world.hazards.filter((h) => !h.hit && h.z > world.z - 6);
}

function updateBoss(world, dt) {
  const boss = world.boss;
  if (!boss) return;
  boss.age += dt;
  boss.flash = Math.max(0, boss.flash - dt * 4);
  const hold = world.z + 30;
  if (!boss.entered) {
    boss.z += (hold - boss.z) * Math.min(1, dt * 1.4);
    if (Math.abs(boss.z - hold) < 1.2) boss.entered = true;
  } else {
    boss.z += (hold - boss.z) * Math.min(1, dt * 2);
  }
  boss.x = Math.sin(boss.age * 0.55) * 6.5;
  boss.y = 1.1 + Math.sin(boss.age * 0.9) * 1.1;
  const ratio = boss.hp / boss.maxHp;
  boss.phase = ratio < 0.33 ? 3 : ratio < 0.66 ? 2 : 1;
  boss.weakTimer += dt;
  const open = Math.sin(boss.weakTimer * (boss.phase === 3 ? 1.7 : 1.15)) > -0.1;
  boss.weak.forEach((w, i) => {
    w.open = open && (boss.phase > 1 || i < 2);
  });

  const target = nearestPlayer(world, boss.x, boss.y);
  for (const t of boss.turrets) {
    t.cd -= dt;
    if (t.cd <= 0 && t.telegraph <= 0) {
      t.telegraph = 0.34;
      t.cd = boss.phase === 3 ? 0.7 : 1.05;
    }
    if (t.telegraph > 0) {
      t.telegraph -= dt;
      if (t.telegraph <= 0 && target) {
        const ox = boss.x + t.ox;
        const oy = boss.y + t.oy;
        const dx = target.x - ox;
        const dy = target.y - oy;
        const dz = world.z - boss.z;
        const len = Math.hypot(dx, dy, dz) || 1;
        const n = boss.phase === 1 ? 3 : 5;
        for (let i = 0; i < n; i++) {
          const spread = (i - (n - 1) / 2) * 2.2;
          spawnBullet(world, {
            x: ox,
            y: oy,
            z: boss.z - 2,
            vx: (dx / len) * 30 + spread,
            vy: (dy / len) * 30,
            vz: (dz / len) * 30,
            kind: "orb",
            r: 0.34,
            dmg: 16,
            life: 3.2,
          });
        }
      }
    }
  }

  boss.fireCd -= dt;
  if (boss.fireCd <= 0) {
    boss.fireCd = boss.phase === 3 ? 0.14 : 0.26;
    boss.spiral += 0.42;
    const count = boss.phase >= 2 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const a = boss.spiral + (i * Math.PI * 2) / count;
      spawnBullet(world, {
        x: boss.x,
        y: boss.y,
        z: boss.z - 3,
        vx: Math.cos(a) * 10,
        vy: Math.sin(a) * 8,
        vz: -26,
        kind: "spiral",
        r: 0.32,
        dmg: 14,
        life: 3.4,
      });
    }
  }
}

function collide(world, dt) {
  for (const b of world.bullets) {
    if (!b.friendly) {
      for (const p of world.players) {
        if (!p.alive || p.downed) continue;
        if (Math.abs(b.z - world.z) < 1.6 && dist2(b.x, b.y, p.x, p.y) < (b.r + 1.05) ** 2) {
          b.life = 0;
          hurtPlayer(world, p, b.dmg);
        }
      }
      continue;
    }
    for (const e of world.enemies) {
      if (Math.abs(b.z - e.z) < 1.8 && dist2(b.x, b.y, e.x, e.y) < (b.r + e.radius) ** 2) {
        b.life = 0;
        damageEnemy(world, e, b.dmg, b.owner);
        if (!b.pierce) break;
      }
    }
    if (b.life > 0 && b.friendly) {
      for (const h of world.hazards) {
        if (h.kind !== "asteroid" && h.kind !== "mine" && h.kind !== "meteor" && h.kind !== "debris" && h.kind !== "comet") continue;
        if (Math.abs(b.z - h.z) < h.r + 1 && dist2(b.x, b.y, h.x, h.y) < (h.r + 0.6) ** 2) {
          b.life = 0;
          h.hit = true;
          if (world.mission && world.mission.objective === "debris") world.objectiveHave += 1;
          pushEvent(world, { kind: "boom", x: h.x, y: h.y, z: h.z, size: 0.8 });
          break;
        }
      }
    }
    if (b.life > 0 && world.boss && world.boss.entered) {
      if (Math.abs(b.z - world.boss.z) < 4.5 && dist2(b.x, b.y, world.boss.x, world.boss.y) < 8.5 ** 2) {
        const hx = b.x;
        const hy = b.y;
        b.life = 0;
        damageBoss(world, b.dmg, b.owner, hx, hy);
      }
    }
  }
  world.bullets = world.bullets.filter((b) => b.life > 0);

  for (const item of world.pickups) {
    item.age += dt;
    item.z -= 6 * dt;
    for (const p of world.players) {
      if (!p.alive || p.downed) continue;
      if (Math.abs(item.z - world.z) < 2.2 && dist2(item.x, item.y, p.x, p.y) < 2.4 ** 2) {
        item.taken = true;
        if (item.type === "weapon") p.weapon = Math.min(3, p.weapon + 1);
        if (item.type === "shield") p.shield = Math.min(p.maxShield, p.shield + 1);
        if (item.type === "missile") p.missiles += 8;
        if (item.type === "nova") p.special = 100;
        if (item.type === "repair") p.hp = Math.min(p.maxHp, p.hp + 35);
        addScore(world, p, 50);
        pushEvent(world, { kind: "power", x: item.x, y: item.y, z: item.z, type: item.type, id: p.id });
      }
    }
  }
  world.pickups = world.pickups.filter((p) => !p.taken && p.z > world.z - 4);
}

function director(world, dt) {
  if (world.over) return;
  if (world.discoveryTimer > 0) world.discoveryTimer -= dt;
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.ringFlash > 0) world.ringFlash = Math.max(0, world.ringFlash - dt * 1.6);
  world.shake = Math.max(0, world.shake - dt * 1.5);

  if (world.scenario) {
    world.stageTime += dt;
    if (world.scenario === "warp") {
      world.warpT = Math.min(0.78, (world.warpT || 0.4) + dt * 0.035);
      world.warpSpeed = warpSpeedLabel(world.warpT);
      world.progress = world.warpT;
      return;
    }
    if (world.scenario !== "boss" && world.enemies.length < 4) {
      spawnEnemy(world, "fighter", (world.rand() - 0.5) * 14, (world.rand() - 0.5) * 6, world.z + 55, { vz: -5 });
    }
    if (world.scenario === "boss" && world.boss) {
      world.boss.hp = Math.max(world.boss.maxHp * 0.45, world.boss.hp);
    }
    return;
  }

  if (world.phase === "dock") {
    world.progress = 0;
    return;
  }

  if (world.phase === "cityfly") {
    world.cityPass = Math.min(1, (world.cityPass || 0) + dt / 5.2);
    world.progress = world.cityPass;
    if (world.cityPass >= 1) {
      if (world.cityLeg === "out") finishCityExit(world);
      else {
        world.phase = "dock";
        world.cityLeg = "dock";
        world.banner = `DOCKED  ·  ${DOCK_NAMES[world.dockCity] || "SPACE CITY"}`;
        world.bannerTimer = 4.2;
        world.waveName = world.banner;
      }
    }
    return;
  }

  if (world.phase === "dyson") {
    world.stageTime += dt;
    updateDysonInterior(world, dt);
    return;
  }

  if (world.phase === "recon") {
    world.stageTime += dt;
    updateRecon(world, dt);
    return;
  }

  if (world.phase === "eva") {
    world.stageTime += dt;
    updateEva(world, dt);
    return;
  }

  if (world.phase === "skim") {
    world.stageTime += dt;
    updateSkim(world, dt);
    return;
  }

  if (world.phase === "flyover") {
    world.stageTime += dt;
    updateFlyover(world, dt);
    return;
  }

  if (world.phase === "briefing" || world.phase === "intro") {
    world.phaseTimer -= dt;
    updateChain(world, dt, true);
    if (world.steps && world.steps.length) world.objectiveHave = world.steps.filter((item) => item.done).length;
    if (!(world.discoveryTimer > 0)) world.radio = world.mission ? world.mission.briefing : world.chainTitle ? chainFor(world.sector).radio : world.arena ? world.briefing : stageInfo(world.stage).radio;
    if (world.phaseTimer <= 0) {
      const dest = world.mission && DESTINATIONS[world.mission.dest];
      const atMission = !world.mission || !dest || world.sector === dest.sector;
      world.phase = atMission && world.mission && world.mission.objective === "boss" ? "boss" : "stage";
      world.phaseTimer = 0;
    }
    return;
  }

  if (world.phase === "warp") {
    world.phaseTimer -= dt;
    const dur = world.warpDuration || 7.4;
    world.warpT = Math.max(0, Math.min(1, 1 - world.phaseTimer / dur));
    world.warpSpeed = warpSpeedLabel(world.warpT);
    world.progress = world.warpT;
    if (world.phaseTimer <= 0) {
      if (world.mission) beginMission(world);
      else if (world.warpDestId && DESTINATIONS[world.warpDestId]) {
        const dest = DESTINATIONS[world.warpDestId];
        world.warpDestId = "";
        world.warpGalaxy = false;
        if (dest.galaxy === "milkyway") beginSolar(world, dest.sector, false);
        else beginArena(world, dest.sector);
      } else beginStage(world, world.stage + 1, false);
    }
    return;
  }

  if (world.phase === "stage") {
    world.stageTime += dt;
    if (isDysonDest(world.sector)) {
      updateDysonSites(world, dt);
      world.dysonApproach = (world.dysonApproach || 0) + dt;
      const aligned = world.players.some((p) => p.alive && Math.hypot(p.x, p.y) < 4.4);
      if (aligned && world.dysonApproach > 2.8) {
        enterDyson(world);
        return;
      }
    }
    if (world.mission) {
      const dest = DESTINATIONS[world.mission.dest];
      if (!dest || world.sector === dest.sector) {
        updateMission(world, dt);
        return;
      }
    }
    if ((world.galaxy || "milkyway") === "milkyway" && !world.arena) {
      updateVoyage(world, dt);
      updateChain(world, dt, true);
      const steps = world.steps || [];
      const have = steps.filter((item) => item.done).length;
      world.objectiveHave = have;
      world.objectiveNeed = steps.length || 1;
      world.progress = clamp(have / world.objectiveNeed, 0, 1);
      return;
    }
    const limit = stageLimitFor(world);
    world.progress = clamp(world.stageTime / limit, 0, 1);
    updateVoyage(world, dt);
    updateChain(world, dt, true);
    if (world.steps && world.steps.length && !world.chainDone) {
      const steps = world.steps;
      world.objectiveHave = steps.filter((item) => item.done).length;
      world.objectiveNeed = steps.length;
      world.progress = clamp(world.objectiveHave / world.objectiveNeed, 0, 1);
      world.spawnAcc += dt;
      if (world.spawnAcc >= 3.6 && world.enemies.length < 2) {
        world.spawnAcc = 0;
        spawnEnemy(world, "scout", (world.rand() - 0.5) * 12, (world.rand() - 0.4) * 5, world.z + 70, { faction: "alien", vz: -3 });
      }
      return;
    }
    world.spawnAcc += dt;
    const interval = Math.max(0.38, 0.85 - world.stage * 0.06);
    if (world.spawnAcc >= interval && world.stageTime < limit - 4) {
      world.spawnAcc = 0;
      const roll = world.rand();
      const x = (world.rand() - 0.5) * 16;
      const y = (world.rand() - 0.4) * 7;
      const z = world.z + 62 + world.rand() * 16;
      if (world.arena) spawnEnemy(world, roll < 0.55 ? "swarm" : roll < 0.82 ? "scout" : "warden", x, y, z, { faction: "alien" });
      else if (world.stageTime < 48) spawnEnemy(world, "fighter", x, y, z);
      else if (roll < 0.45) spawnEnemy(world, "fighter", x, y, z);
      else if (roll < 0.7) spawnEnemy(world, "interceptor", x, y, z);
      else if (roll < 0.86) spawnEnemy(world, "drone", x, y, z);
      else spawnEnemy(world, "gunship", x * 0.6, y, z);
      world.wave = 1 + Math.min(4, (world.stageTime / (limit / 4.6)) | 0);
    }
    if (world.arena && world.stageTime >= limit * (168 / 184)) {
      world.phase = "clear";
      world.phaseTimer = 4;
      world.banner = "ARENA CLEAR  ·  OPEN GALAXY MAP";
      world.bannerTimer = 4.6;
      return;
    }
    if (world.arena && world.stageTime >= limit * (144 / 184) && !world.boss) {
      world.phase = "warning";
      world.phaseTimer = 2.4;
      world.banner = "WARNING  ·  DREADNOUGHT";
      world.bannerTimer = 4.2;
      pushEvent(world, { kind: "bossWarn" });
      return;
    }
    if (world.stageTime >= limit) {
      world.phase = "warning";
      world.phaseTimer = 2.8;
      world.banner = `WARNING  ·  ${stageInfo(world.stage).boss}`;
      world.bannerTimer = 4.6;
      pushEvent(world, { kind: "bossWarn" });
    }
    return;
  }

  if (world.phase === "warning") {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) spawnBoss(world);
    return;
  }

  if (world.phase === "clear") {
    world.phaseTimer -= dt;
    world.progress = 1;
    if (world.phaseTimer <= 0) {
      if (world.arena) {
        world.phase = "stage";
        world.stageTime = 8;
        world.banner = "HOLD THE ARENA OR WARP OUT";
        world.bannerTimer = 4.2;
      } else if (world.stage >= STAGES.length) {
        world.victory = true;
        world.over = true;
        world.phase = "victory";
        world.banner = "RIFT SEALED";
        world.bannerTimer = 8;
      } else beginWarp(world);
    }
  }
}

function updateMission(world, dt) {
  const mission = world.mission;
  const pace = mission.difficulty === "easy" ? 1.25 : mission.difficulty === "ace" ? 0.48 : mission.difficulty === "veteran" ? 0.62 : 0.78;
  world.spawnAcc += dt;
  if (world.spawnAcc >= pace && world.enemies.length < 14) {
    world.spawnAcc = 0;
    const x = (world.rand() - 0.5) * 16;
    const y = (world.rand() - 0.4) * 7;
    const z = world.z + 60 + world.rand() * 12;
    if (mission.faction === "alien" || mission.objective === "alien") {
      spawnEnemy(world, world.rand() < 0.5 ? "swarm" : "scout", x, y, z, { faction: "alien" });
    } else if (mission.objective === "debris") {
      if (world.rand() < 0.45) spawnEnemy(world, "interceptor", x * 0.6, y, z + 4);
    } else spawnEnemy(world, world.rand() < 0.55 ? "fighter" : "interceptor", x, y, z);
  }
  if (mission.objective === "defend") {
    world.objectiveHave = world.stageTime;
    for (const e of world.enemies) {
      if (e.z < world.z + 6) world.relayHp -= 8 * dt;
    }
    if (world.relayHp <= 0) {
      world.over = true;
      world.phase = "defeat";
      world.banner = "RELAY LOST";
      world.bannerTimer = 8;
    }
  }
  world.progress = clamp(world.objectiveHave / Math.max(1, world.objectiveNeed), 0, 1);
  if (mission.objective !== "boss" && world.objectiveHave >= world.objectiveNeed && world.relayHp > 0) finishMission(world);
}

export function stepWorld(world, dt) {
  world.time += dt;
  if (!world.over) {
    world.cruise = world.players.some((p) => p.alive && !p.downed && p.input.dash && p.power > 0) && world.phase !== "warp" && world.phase !== "dock" && world.phase !== "cityfly" && world.phase !== "skim";
    let speed = FLIGHT_SPEED + (world.stage - 1) * 1.4;
    if (world.cruise) speed *= 1.85;
    if (world.phase === "warp") speed *= 3.4;
    if (world.phase === "dock") speed = 0;
    if (world.phase === "recon") speed *= world.landing ? 0.08 : 0.35;
    if (world.phase === "eva") speed = 0;
    if (world.phase === "skim") speed = 26;
    if (world.phase === "flyover") speed *= 0.22;
    if (world.phase === "cityfly") speed *= 0.55;
    if (world.phase === "dyson") speed *= 0.72;
    if (world.phase !== "clear" && world.phase !== "dock" && world.phase !== "eva" && world.phase !== "stage" && world.phase !== "briefing") world.z += speed * dt;
    drainPower(world, dt);
    tickEfficiency(world, dt);
    chargeDyson(world, dt);
    if (world.phase !== "eva" && world.phase !== "stage" && world.phase !== "briefing") {
      for (const p of world.players) p.z = world.z;
    }
    updatePlayers(world, dt);
    updateBullets(world, dt);
    updateEnemies(world, dt);
    updateHazards(world, dt);
    updateBoss(world, dt);
    collide(world, dt);
    director(world, dt);
  } else {
    world.shake = Math.max(0, world.shake - dt);
    if (world.bannerTimer > 0) world.bannerTimer -= dt;
  }
  return world;
}

/** v15.13 beginner-friendly mission timers: 15 min for Stage 1, 10 min for later stages. */
export const STAGE1_LIMIT = 900;
export const STAGE_LIMIT = 600;
export const STAGE1_EASY_LIMIT = 180;
export function stageLimitFor(world) {
  const s1 = world && (world.stage || 1) <= 1;
  if (s1 && worldDifficulty(world) === "easy") return STAGE1_EASY_LIMIT;
  return s1 ? STAGE1_LIMIT : STAGE_LIMIT;
}

export function snapshot(world) {
  return {
    time: world.time,
    stageTime: world.stageTime || 0,
    stageLimit: stageLimitFor(world),
    difficulty: worldDifficulty(world),
    z: world.z,
    stage: world.stage,
    stageName: world.stageName,
    palette: world.palette,
    sector: world.sector,
    galaxy: world.galaxy || "milkyway",
    dyson: isDysonDest(world.sector),
    gst: world.time,
    shipTime: world.shipTime || 0,
    efficiency: world.efficiency == null ? 100 : world.efficiency,
    upkeep: world.upkeep || 0,
    wear: world.wear || 0,
    debrief: world.debrief || "",
    flyBody: world.flyBody || "",
    flyOrbit: world.flyOrbit || 0,
    repairs: (world.repairs || []).map((r) => ({ id: r.id, kind: r.kind, x: r.x, y: r.y, z: r.z, done: !!r.done })),
    stations: (world.stations || []).map((s) => ({ id: s.id, x: s.x, y: s.y, z: s.z, used: !!s.used })),
    insideDyson: !!world.insideDyson || world.phase === "dyson",
    dysonPass: world.dysonPass || 0,
    cityPass: world.cityPass || 0,
    cityLeg: world.cityLeg || "",
    charging: world.players.some((p) => p.charging),
    arena: !!world.arena,
    warpGalaxy: !!world.warpGalaxy,
    reconAlt: world.reconAlt == null ? 1 : world.reconAlt,
    reconWorld: world.reconWorld || "",
    reconLabel: world.reconLabel || "",
    reconSky: world.reconSky || "",
    landing: !!world.landing,
    parkX: world.parkX || 0,
    parkZ: world.parkZ || world.z,
    surfaceFact: world.surfaceFactTimer > 0 ? world.surfaceFact : "",
    robots: (world.robots || []).map((r) => ({
      id: r.id,
      x: r.x,
      z: r.z,
      yaw: r.yaw,
      moving: !!r.moving,
      scanning: !!r.scanning,
      lookYaw: r.lookYaw || 0,
    })),
    scans: world.scans || 0,
    sites: (world.sites || []).map((s) => ({ id: s.id, kind: s.kind, x: s.x, y: s.y, z: s.z, scanned: !!s.scanned, tagged: !!s.tagged })),
    objectiveText: world.objectiveText || "",
    beacon: world.beacon ? { x: world.beacon.x, y: world.beacon.y, z: world.beacon.z, scan: !!world.beacon.scan } : null,
    discovery: world.discoveryTimer > 0 && world.discovery ? world.discovery : null,
    knowledge: (world.unlocked || []).slice(),
    knowledgeLevel: (world.unlocked || []).length,
    missionPoints: world.missionPoints || 0,
    nextOffer: world.nextOffer || "",
    chainDone: !!world.chainDone,
    chainTitle: world.chainTitle || "",
    missionTitle: world.mission ? world.mission.title : "",
    missionDest: world.mission ? world.mission.dest : "",
    missionObjective: world.mission ? world.mission.objective : "",
    missionId: world.missionId || "",
    missionDone: !!world.missionDone,
    dockCity: world.dockCity || "",
    relayHp: world.relayHp,
    objectiveHave: world.objectiveHave || 0,
    objectiveNeed: world.objectiveNeed || 0,
    briefing: world.phase === "briefing" ? world.briefing : "",
    radio: world.radio || "",
    warpDest: world.warpDest || "",
    warpTarget: world.warpTarget || "",
    warpT: world.warpT || 0,
    warpSpeed: world.warpSpeed || "",
    cruise: !!world.cruise,
    progress: world.progress,
    wave: world.wave,
    waveName: world.waveName,
    phase: world.phase,
    banner: world.bannerTimer > 0 ? world.banner : "",
    ringFlash: world.ringFlash || 0,
    sharedLives: world.sharedLives,
    score: world.score,
    shake: world.shake,
    over: world.over,
    victory: world.victory,
    mode: world.mode,
    players: world.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      pattern: p.pattern || "solid",
      trailColor: p.trailColor || "ion",
      shipName: p.shipName || "",
      shipLogo: p.shipLogo || "star",
      shipClass: p.shipClass,
      fit: p.fit,
      slot: p.slot,
      power: p.power,
      charging: !!p.charging,
      blueprints: p.blueprints || 0,
      intel: p.intel || 0,
      maxShield: p.maxShield,
      x: p.x,
      y: p.y,
      z: (world.phase === "eva" || world.phase === "stage" || world.phase === "briefing") ? (p.z || 0) : world.z,
      vx: p.vx,
      yaw: p.yaw || 0,
      throttle: p.throttle == null ? 0.42 : p.throttle,
      speed: p.speed == null ? 0 : p.speed,
      speedZone: p.speedZone || "INNER SYS",
      antiGrav: !!p.antiGrav,
      braking: !!p.braking,
      onFoot: !!p.onFoot,
      evaMoving: !!p.evaMoving,
      grounded: p.grounded !== false,
      scanning: (p.scanPose || 0) > 0,
      boosting: !!p.boosting,
      bank: p.bank,
      pitch: p.pitch,
      roll: p.roll,
      aimX: p.input.aimX,
      aimY: p.input.aimY,
      hp: p.hp,
      maxHp: p.maxHp,
      shield: p.shield,
      score: p.score,
      combo: p.combo,
      weapon: p.weapon,
      missiles: p.missiles,
      special: p.special,
      flash: p.flash,
      alive: p.alive,
      downed: p.downed,
      invuln: p.invuln,
      rollTime: p.rollTime,
      boosting: !!p.boosting,
    })),
    wormhole: WORMHOLE_PORTALS[world.sector] || null,
    shotsFired: world.shotsFired || 0,
    bullets: world.bullets.map((b) => ({
      x: b.x,
      y: b.y,
      z: b.z,
      vx: b.vx,
      vy: b.vy,
      vz: b.vz,
      kind: b.kind,
      friendly: b.friendly,
    })),
    enemies: world.enemies.map((e) => ({
      id: e.id,
      type: e.type,
      faction: e.faction || "raider",
      x: e.x,
      y: e.y,
      z: e.z,
      hp: e.hp,
      maxHp: e.maxHp,
      shield: e.shield,
      flash: e.flash,
      telegraph: e.telegraph,
      spin: e.spin,
    })),
    hazards: world.hazards.map((h) => ({
      id: h.id,
      kind: h.kind,
      x: h.x,
      y: h.y,
      z: h.z,
      r: h.r,
      spin: h.spin,
    })),
    pickups: world.pickups.map((p) => ({ id: p.id, type: p.type, x: p.x, y: p.y, z: p.z })),
    boss: world.boss
      ? {
          name: world.boss.name,
          x: world.boss.x,
          y: world.boss.y,
          z: world.boss.z,
          hp: world.boss.hp,
          maxHp: world.boss.maxHp,
          flash: world.boss.flash,
          phase: world.boss.phase,
          entered: world.boss.entered,
          turrets: world.boss.turrets,
          weak: world.boss.weak,
        }
      : null,
    events: world.events.slice(),
  };
}

export function drainEvents(world) {
  const events = world.events;
  world.events = [];
  return events;
}

function updateVoyage(world, dt) {
  for (const station of world.stations || []) {
    if (station.used) continue;
    for (const p of world.players) {
      if (!p.alive || p.downed) continue;
      if (Math.abs(station.z - world.z) < 3.2 && dist2(station.x, station.y, p.x, p.y) < 4.2 ** 2) {
        station.used = true;
        p.power = 100;
        world.efficiency = Math.min(100, (world.efficiency || 0) + 4);
        world.banner = "REFUEL COMPLETE";
        world.bannerTimer = 3.8;
      }
    }
  }
  for (const p of world.players) {
    if (!p.alive || p.downed) continue;
    const pressed = p.input.scan && !p.prevScan;
    p.prevScan = !!p.input.scan;
    if (!pressed) continue;
    const site = (world.repairs || []).find((r) => !r.done && Math.abs(r.z - world.z) < 8 && dist2(r.x, r.y, p.x, p.y) < 36);
    if (!site) continue;
    site.done = true;
    world.efficiency = Math.min(100, (world.efficiency || 0) + 6);
    world.wear = Math.max(0, (world.wear || 0) - 3);
    world.score += 120;
    world.banner = `REPAIRED  ·  ${site.kind.toUpperCase()}`;
    world.bannerTimer = 3.8;
  }
  if (world.cruise) world.wear = Math.min(100, (world.wear || 0) + dt * 0.8);
  for (const p of world.players) {
    if (!p.alive || p.downed) continue;
    if (Math.abs(p.x) > 11 || Math.abs(p.y) > 6.5) {
      world.wear = Math.min(100, (world.wear || 0) + dt * 3.2);
      world.upkeep = Math.min(2.4, (world.upkeep || 0.22) + dt * 0.04);
    }
  }
}

function tickEfficiency(world, dt) {
  if (world.over || world.phase === "dock") return;
  const beta = world.phase === "warp" ? 0.25 + (world.warpT || 0) * 0.7 : world.cruise ? 0.12 : 0.02;
  world.shipTime = (world.shipTime || 0) + dt * Math.sqrt(Math.max(0.08, 1 - beta * beta));
  const drain = (world.upkeep || 0.22) + (world.wear || 0) * 0.012;
  world.efficiency = Math.max(0, (world.efficiency == null ? 100 : world.efficiency) - drain * dt);
  if (world.efficiency <= 0) {
    world.over = true;
    world.victory = false;
    world.phase = "defeat";
    world.banner = "UPKEEP EXHAUSTED";
    world.bannerTimer = 8;
    world.debrief = "Ship efficiency reached zero. Reckless flying and missed maintenance let upkeep outrun the survey. Restart and keep the hull, sensors, and power in trim.";
  }
}

function updateFlyover(world, dt) {
  const lead = world.players.find((p) => p.alive) || world.players[0];
  if (lead) {
    if (lead.input.left) world.flyOrbit += dt * 0.8;
    if (lead.input.right) world.flyOrbit -= dt * 0.8;
  }
  world.progress = 0.5;
}

function updateSkim(world, dt) {
  world.skimT = (world.skimT || 0) + dt;
  world.cruise = false;
  world.shake = 0;
  world.progress = 0.5;
  const t = world.skimT;
  const curve = Math.sin(t * 0.28) * 0.7 + Math.sin(t * 0.11) * 0.3;
  const targetX = curve * 8;
  for (const p of world.players) {
    if (!p.alive) continue;
    const steer = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
    p.skimBias = clamp((p.skimBias || 0) + steer * dt * 2.2, -4, 4);
    const wantX = targetX + p.skimBias;
    const dx = wantX - p.x;
    p.x += dx * Math.min(1, dt * 1.4);
    p.bank = clamp(-dx * 0.09 - curve * 0.28, -0.48, 0.48);
    p.y = -0.2 + Math.sin(t * 0.17) * 0.06;
    p.pitch = 0.1 + Math.abs(p.bank) * 0.16;
    p.onFoot = false;
    p.vx = 0;
    p.vy = 0;
  }
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
}

export function beginSkim(world) {
  if (!world || world.over) return false;
  if (world.phase === "dock" || world.phase === "warp" || world.phase === "cityfly" || world.phase === "dyson") return false;
  world.phase = "skim";
  world.skimT = 0;
  world.enemies = [];
  world.hazards = [];
  world.bullets = [];
  world.boss = null;
  world.shake = 0;
  world.cruise = true;
  world.sector = "earth";
  world.palette = "earth";
  world.galaxy = "milkyway";
  world.banner = "LUNAR SKIM  ·  LOW ALTITUDE";
  world.bannerTimer = 4.2;
  world.waveName = "LOW-ALTITUDE LUNAR SKIM";
  world.radio = "Steady glide. The cratered surface is close. Earth sits on the horizon.";
  grantKnowledge(world, "airless-moon", 100);
  world.objectiveText = "OBJECTIVE: HOLD THE LOW SKIM — THE MOON HAS NO AIR TO SLOW THE DUST";
  for (const p of world.players) {
    if (!p.alive) continue;
    p.onFoot = false;
    p.x = 0;
    p.y = -0.2;
    p.bank = 0;
    p.pitch = 0.1;
    p.skimBias = 0;
  }
  return true;
}

export function endSkim(world) {
  if (!world || world.phase !== "skim") return false;
  world.phase = "stage";
  world.cruise = false;
  world.banner = "RETURN TO SURVEY LANE";
  world.bannerTimer = 3.8;
  world.waveName = stageInfo(world.stage).name;
  return true;
}

export function beginFlyover(world, bodyId) {
  if (!world || world.over || world.phase === "dock" || world.phase === "warp" || world.phase === "cityfly" || world.phase === "dyson") return false;
  if ((world.galaxy || "milkyway") !== "milkyway") return false;
  world.phase = "flyover";
  world.objectiveText = "";
  world.beacon = null;
  world.flyBody = bodyId || (world.sector === "earth" ? "moon" : world.sector);
  world.flyOrbit = 0.4;
  world.banner = `FLYOVER  ·  ${String(world.flyBody).toUpperCase()}`;
  world.bannerTimer = 4.2;
  world.waveName = world.banner;
  return true;
}

export function endFlyover(world) {
  if (!world || world.phase !== "flyover") return false;
  world.phase = "stage";
  world.flyBody = "";
  world.banner = "RETURN TO SURVEY LANE";
  world.bannerTimer = 3.8;
  return true;
}

export function applyMaintenance(world, playerId, task) {
  const p = world.players.find((pl) => pl.id === playerId) || world.players[0];
  if (!p || world.over) return false;
  const jobs = {
    engineering: 5,
    heatshield: 6,
    refuel: 4,
    fabricate: 5,
    calibrate: 4,
  };
  if (!jobs[task]) return false;
  world.wear = Math.max(0, (world.wear || 0) - jobs[task]);
  world.upkeep = Math.max(0.16, (world.upkeep || 0.22) - 0.04);
  world.efficiency = Math.min(100, (world.efficiency || 0) + jobs[task]);
  if (task === "refuel") p.power = 100;
  if (task === "heatshield") p.hp = Math.min(p.maxHp, p.hp + 8);
  world.banner = `MAINTENANCE  ·  ${task.toUpperCase()}`;
  world.bannerTimer = 3.8;
  return true;
}

export function debugCompleteStage(world) {
  world.boss = null;
  world.phase = "clear";
  world.phaseTimer = 0.05;
}

/** Test helper: destroy the current boss so stage flow can be verified. */
export function debugDefeatBoss(world) {
  if (!world.boss) spawnBoss(world);
  world.boss.entered = true;
  damageBoss(world, 99999, world.players[0] && world.players[0].id, world.boss.x, world.boss.y);
}
