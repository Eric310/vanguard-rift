import { ORBIT_LAYOUTS } from "./orbit-layouts.js";
import { createWorld, setInput, stepWorld, snapshot, drainEvents, applyDockService, applyFit, applyLook, enterDock, leaveDock, sanitizeFit, beginRecon, beginLand, landAndExplore, liftOff, requestBoard, requestWarp, enterDyson, beginFlyover, endFlyover, beginSkim, endSkim, applyMaintenance, STAGES, DESTINATIONS, applySectorFreeFlight
} from "./sim.js";
import { CODEX } from "./codex.js";
import { DISCOVERIES, chainFor } from "./learn.js";
import { SOLAR_BODIES, bodiesForSector } from "./solar.js";
import { DECKS } from "./interior.js";
import { GALAXIES, galaxyById } from "./galaxies.js";
import { CITIES } from "./cities.js";
import { createRenderer } from "./render.js";
import { createAudio } from "./audio.js";
import { createNarrator } from "./narrator.js";
import { createNet, apiBase } from "./net.js";
import { SHIP_COLORS, SHIP_CLASSES, HULL_PATTERNS, TRAIL_COLORS, colorById, sanitizeHullColor, sanitizePattern, sanitizeTrail } from "./ships.js";
import { createNav } from "./nav.js";
import { createVoice } from "./voice.js";
import { createTouch, detectTouchDevice } from "./touch.js";
import { createGamepad } from "./gamepad.js";
import { missionGuide } from "./guide.js";
import { EMBLEMS, drawEmblem, emblemUrl, sanitizeLogo, sanitizeShipName } from "./emblems.js";

let canvas = document.getElementById("game");
const renderer = createRenderer(canvas);
if (renderer.canvas) canvas = renderer.canvas;
const audio = createAudio();
const narrator = createNarrator();
const net = createNet();
const nav = createNav();
if (typeof window !== 'undefined') window.__v15Nav = nav;
const voice = createVoice((to, data) => net.signal(to, data));
const touch = createTouch();
const isTouchFirst = detectTouchDevice();
const savedTouch = localStorage.getItem("vr-touch");
touch.setEnabled(savedTouch == null ? isTouchFirst : savedTouch === "1");
document.body.classList.toggle("touch-device", isTouchFirst);
document.body.classList.toggle("touch-on", touch.enabled);
let gpFrame = { active: false, connected: false, steerX: 0, steerY: 0, lookX: 0, lookY: 0, throttle: 0, reverse: 0, throttleUp: false, throttleDown: false, dash: false, fire: false, stop: false, scan: false, missile: false, nova: false };
const gamepad = createGamepad({
  onAction(action) {
    const inFlight = mode === "solo" || mode === "coop";
    if (action === "camCockpit" && inFlight) { cameraMode = "cockpit"; syncCamLabel(); audio.ui(); }
    else if (action === "camChase" && inFlight) { cameraMode = "chase"; syncCamLabel(); audio.ui(); }
    else if (action === "camBird" && inFlight) { cameraMode = "bird"; syncCamLabel(); audio.ui(); }
    else if (action === "camInterior" && inFlight) { cameraMode = "interior"; syncCamLabel(); audio.ui(); }
    else if (action === "cycleTarget" && inFlight && renderer.cycleMFDTarget) { renderer.cycleMFDTarget(); audio.ui(); }
    else if (action === "toggleGravity" && inFlight && !modalOpen()) { toggleGravity(); audio.ui(); }
    else if (action === "toggleNav" && inFlight) { nav.toggle(); audio.ui(); }
    else if (action === "toggleMenu" && inFlight) { returnToTitle(); audio.ui(); }
    else if (action === "resetLook" && cameraMode === "cockpit") { applyCockpitLookDeg(0, 0); }
  },
});

const titleScreen = document.getElementById("title-screen");
const lobbyScreen = document.getElementById("lobby-screen");
const missionScreen = document.getElementById("mission-screen");
const dockScreen = document.getElementById("dock-screen");
const galaxyScreen = document.getElementById("galaxy-screen");
const hud = document.getElementById("hud");
const dockBtn = document.getElementById("btn-dock");
const callsignInput = document.getElementById("callsign");
const joinCodeInput = document.getElementById("join-code");
const roomCodeEl = document.getElementById("room-code");
const inviteEl = document.getElementById("invite-url");
const slotsEl = document.getElementById("slots");
const lobbyError = document.getElementById("lobby-error");
const launchBtn = document.getElementById("btn-launch");
const copyBtn = document.getElementById("btn-copy");
const muteBtn = document.getElementById("btn-mute");
const autofireBtn = document.getElementById("btn-autofire");

const keys = new Set();
let autoFire = false;
let color = sanitizeHullColor(localStorage.getItem("vr-color") || "cyan");
let pattern = sanitizePattern(localStorage.getItem("vr-pattern") || "solid");
let trailColor = sanitizeTrail(localStorage.getItem("vr-trail") || "ion");
let shipName = sanitizeShipName(localStorage.getItem("vr-ship-name") || "");
let shipLogo = sanitizeLogo(localStorage.getItem("vr-ship-logo") || "star");
let shipClass = localStorage.getItem("vr-class") || "lancer";
let activeLaunchId = "";
let fit = sanitizeFit(JSON.parse(localStorage.getItem("vr-fit") || "null") || {}, shipClass);
shipClass = fit.hull;
let callsign = localStorage.getItem("vr-name") || "Pilot";
let missions = [];
let dockCity = "";
let startDest = "earth";
let mapGalaxy = "milkyway";
let galaxyFrom = "title";
let scanHeld = false;
let dockFrom = "title";
let loadout = JSON.parse(localStorage.getItem("vr-loadout") || "null") || { hp: 100, shield: 2, power: 100, weapon: 1, missiles: 0 };
callsignInput.value = callsign;

let mode = "title";
let world = null;
let localId = "p1";
let remoteState = null;
let lobby = null;
let last = performance.now();
let attractTime = 0;
let inputAcc = 0;
let aimX = 0;
let evaLook = 0;
let evaPointerX = null;
let aimY = 0;
let pointerOnCanvas = false;
const savedMouseSteer = localStorage.getItem("vr-mouse-steer");
let mouseSteer = savedMouseSteer != null ? savedMouseSteer === "1" : !isTouchFirst;
// Touch-capable laptops report maxTouchPoints > 0, which switched mouse steering OFF by default.
// Once a real mouse moves (and the pilot has not explicitly saved M-STEER: OFF), turn mouse steering on.
let mouseSteerAutoOk = savedMouseSteer == null;
let smoothSteerX = 0;
let smoothSteerY = 0;
let cockpitDraggingLook = false;
let cockpitLookLastX = 0;
let cockpitLookLastY = 0;
let cockpitLookYawDeg = 0;
let cockpitLookPitchDeg = 0;
let cockpitBoostPulseUntil = 0;
let wheelThrottleDelta = 0;
window.addEventListener("wheel", (e) => { if (modalOpen()) return; wheelThrottleDelta += e.deltaY < 0 ? 1 : -1; }, { passive: true });
let lastSteerAt = performance.now();
let startStage = 1;
let cameraMode = "cockpit";
function vrIsAppleTouchDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS 13+ Safari reports a desktop Mac user agent
  return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
}
const VR_IOS = vrIsAppleTouchDevice();
// iOS/iPadOS: default to MED (DPR 1.0, 512 shadow map, no bloom targets) unless the player saved a choice.
const vrSavedQuality = localStorage.getItem("vr-quality");
let quality = vrSavedQuality === "med" ? "med" : vrSavedQuality === "high" ? "high" : VR_IOS ? "med" : "high";
let factsOn = true;
let interiorDeck = "bridge";
let interiorWalk = 0;
const camBtn = document.getElementById("btn-cam");

function syncCamLabel() {
  camBtn.textContent = cameraMode === "bird" ? "CAM: BIRD'S EYE" : cameraMode === "cockpit" ? "CAM: COCKPIT" : cameraMode === "interior" ? "CAM: INTERIOR" : "CAM: CHASE";
  renderer.setCameraMode(cameraMode === "interior" ? "chase" : cameraMode);
  const canopy = document.getElementById("cockpit-frame");
  if (canopy) canopy.classList.add("hidden");
  syncCockpitBtn();
}

function syncCockpitBtn() {
  const b = document.getElementById("touch-cockpit");
  if (!b) return;
  b.classList.toggle("active", cameraMode === "cockpit");
  b.setAttribute("aria-pressed", cameraMode === "cockpit" ? "true" : "false");
}
function toggleCockpitView() {
  cameraMode = cameraMode === "cockpit" ? "chase" : "cockpit";
  syncCamLabel();
}
function toggleCamera() {
  cameraMode = cameraMode === "chase" ? "bird" : cameraMode === "bird" ? "cockpit" : cameraMode === "cockpit" ? "interior" : "chase";
  syncCamLabel();
}

function readKnowledge() {
  try {
    const parsed = JSON.parse(localStorage.getItem("vr-knowledge") || "[]");
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function readCompleted() {
  try {
    const parsed = JSON.parse(localStorage.getItem("vr-missions-done") || "[]");
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

let completedMissions = readCompleted();

function rememberMission(id) {
  const key = String(id || "").slice(0, 48);
  if (!key || completedMissions.includes(key)) return;
  completedMissions.push(key);
  localStorage.setItem("vr-missions-done", JSON.stringify(completedMissions));
}

function setCodexStatus(text) {
  const status = document.getElementById("codex-status");
  if (status) status.textContent = text || "";
}

function progressPayload() {
  return {
    version: 1,
    knowledge: readKnowledge(),
    missionPoints: Number(localStorage.getItem("vr-mission-points") || 0),
    completedMissions,
    shipName,
    shipLogo,
  };
}

function saveProgressFile() {
  const blob = new Blob([JSON.stringify(progressPayload(), null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "vanguard-rift-knowledge.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  setCodexStatus("Saved vanguard-rift-knowledge.json");
}

async function loadProgressFile(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    setCodexStatus("That file is not valid JSON.");
    return;
  }
  if (!data || typeof data !== "object" || !Array.isArray(data.knowledge)) {
    setCodexStatus("This file is missing a knowledge list.");
    return;
  }
  const known = new Set(DISCOVERIES.map((entry) => entry.id));
  const incoming = data.knowledge.filter((id) => known.has(id));
  const merged = [...new Set([...readKnowledge(), ...incoming])];
  localStorage.setItem("vr-knowledge", JSON.stringify(merged));
  const points = Number(data.missionPoints);
  if (Number.isFinite(points)) {
    const next = Math.max(Number(localStorage.getItem("vr-mission-points") || 0), Math.max(0, Math.round(points)));
    localStorage.setItem("vr-mission-points", String(next));
  }
  if (Array.isArray(data.completedMissions)) {
    const ids = data.completedMissions.filter((id) => typeof id === "string").map((id) => id.slice(0, 48));
    completedMissions = [...new Set([...completedMissions, ...ids])];
    localStorage.setItem("vr-missions-done", JSON.stringify(completedMissions));
  }
  if (typeof data.shipName === "string") shipName = sanitizeShipName(data.shipName);
  if (typeof data.shipLogo === "string") shipLogo = sanitizeLogo(data.shipLogo);
  saveLook();
  renderColors();
  if (world) applyLook(world, localId, currentLook());
  paintCodex();
  setCodexStatus(`Loaded ${merged.length} knowledge entries.`);
}

function paintCodex() {
  const list = document.getElementById("codex-list");
  const unlocked = new Set(readKnowledge());
  const learned = DISCOVERIES.filter((entry) => unlocked.has(entry.id));
  const notes = learned.map((entry) => `<article><h3>${entry.title}</h3><p>${entry.body}</p></article>`).join("");
  const base = CODEX.map((entry) => `<article><h3>${entry.title}</h3><p>${entry.body}</p></article>`).join("");
  const emblem = EMBLEMS.find((item) => item.id === shipLogo);
  const shipLine = `${shipName || "unnamed"} · ${emblem ? emblem.name : "Star"}`;
  list.innerHTML = `<article><h3>Universe Knowledge ${learned.length}/${DISCOVERIES.length}</h3><p>Field notes unlock when you reach a mission beacon. Mission points this browser: ${Number(localStorage.getItem("vr-mission-points") || 0)}. Completed missions: ${completedMissions.length}. Ship: ${shipLine}.</p></article>${notes}${base}`;
}

let seenDiscovery = "";

function noteDiscovery(state) {
  const box = document.getElementById("discovery");
  const know = document.getElementById("hud-knowledge");
  const saved = readKnowledge();
  const live = new Set([...saved, ...((state && state.knowledge) || [])]);
  if (know) know.textContent = `UNIVERSE KNOWLEDGE ${live.size}/${DISCOVERIES.length}`;
  if (!box) return;
  const disc = state && state.discovery;
  if (!disc || mode !== "solo" && mode !== "coop" && mode !== "play") {
    box.classList.add("hidden");
    return;
  }
  if (disc.id !== seenDiscovery) {
    seenDiscovery = disc.id;
    if (!saved.includes(disc.id)) {
      saved.push(disc.id);
      localStorage.setItem("vr-knowledge", JSON.stringify(saved));
      const pts = Number(localStorage.getItem("vr-mission-points") || 0) + (disc.points || 0);
      localStorage.setItem("vr-mission-points", String(pts));
    }
  }
  box.classList.remove("hidden");
  document.getElementById("discovery-title").textContent = disc.title;
  document.getElementById("discovery-body").textContent = disc.body;
  document.getElementById("discovery-points").textContent = disc.points ? `+${disc.points} MISSION POINTS` : "LOGGED TO THE KNOWLEDGE BASE";
}

function openCodex() {
  paintCodex();
  document.getElementById("codex-screen").classList.remove("hidden");
}

function paintBodyLabels(state) {
  const root = document.getElementById("body-labels");
  const card = document.getElementById("fact-card");
  if (!root || !state || (state.galaxy && state.galaxy !== "milkyway")) {
    if (root) root.innerHTML = "";
    if (card) card.classList.add("hidden");
    return;
  }
  const labels = renderer.projectLabels(state);
  root.innerHTML = labels.map((item) => `<button type="button" class="body-label" data-body="${item.id}" style="left:${item.x}px;top:${item.y}px">${item.name || item.id}</button>`).join("");
  const vw = window.innerWidth || 1280;
  const focus = labels.slice().sort((a, b) => Math.abs((a.centerX ?? a.x) - vw * 0.5) - Math.abs((b.centerX ?? b.x) - vw * 0.5))[0];
  const info = focus && SOLAR_BODIES[focus.id];
  if (card && factsOn && info && (state.phase === "stage" || state.phase === "flyover" || state.phase === "briefing")) {
    card.classList.remove("hidden");
    card.innerHTML = `<b>${info.name}</b><br>${info.fact}<br><i>${info.mission}</i>`;
    const onRight = (focus.centerX ?? focus.x) > vw * 0.52;
    card.style.left = onRight ? "auto" : "18px";
    card.style.right = onRight ? "18px" : "auto";
    card.style.top = onRight ? "245px" : "";
    card.style.bottom = onRight ? "auto" : "";
  } else if (card) card.classList.add("hidden");
}

function clockLabel(seconds) {
  const s = Math.max(0, seconds || 0);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${r.toFixed(1).padStart(4, "0")}`;
}

function paintSectors() {
  document.querySelectorAll(".solar-map .sector").forEach((btn) => {
    btn.classList.toggle("on", Number(btn.dataset.stage) === startStage);
  });
}

function bindSectors(root) {
  root.querySelectorAll(".sector").forEach((btn) => {
    btn.addEventListener("click", () => {
      startStage = Number(btn.dataset.stage) || 1;
      paintSectors();
      if (net.connected && lobby) net.sector(startStage);
      audio.ui();
    });
  });
}
bindSectors(document.getElementById("title-map"));
bindSectors(document.getElementById("lobby-map"));

function show(screen) {
  titleScreen.classList.toggle("hidden", screen !== "title");
  lobbyScreen.classList.toggle("hidden", screen !== "lobby");
  missionScreen.classList.toggle("hidden", screen !== "missions");
  dockScreen.classList.toggle("hidden", screen !== "dock");
  galaxyScreen.classList.toggle("hidden", screen !== "galaxy");
  const launcher = document.getElementById("launcher-screen");
  if (launcher) launcher.classList.toggle("hidden", screen !== "launcher");
  hud.classList.toggle("hidden", screen !== "play");
  document.body.classList.toggle("on-home", screen === "title");
  if (screen !== "play") {
    const box = document.getElementById("discovery");
    if (box) box.classList.add("hidden");
  }
  if (screen === "play") seenDiscovery = "";
  mode = screen;
}

function saveFit() {
  fit = sanitizeFit(fit, fit.hull);
  shipClass = fit.hull;
  localStorage.setItem("vr-fit", JSON.stringify(fit));
  localStorage.setItem("vr-class", shipClass);
}

function renderClasses() {
  const row = document.getElementById("class-row");
  if (!row) return;
  row.innerHTML = "";
  for (const klass of SHIP_CLASSES) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = klass.name;
    b.title = klass.blurb;
    b.className = klass.id === shipClass ? "on" : "";
    b.addEventListener("click", () => {
      fit.hull = klass.id;
      saveFit();
      renderClasses();
      if (net.connected && lobby) net.update(callsignInput.value, color, shipClass, fit, currentLook());
      audio.ui();
    });
    row.appendChild(b);
  }
}

function missionLabel(m) {
  const status = m.status === "solved" ? `SOLVED · ${m.callsign} · ${m.score}` : m.status === "active" ? "ACTIVE" : "OPEN";
  return `${m.title} · ${m.dest} · ${m.objective} · ${m.difficulty} · ${status}`;
}

function renderMissionList(root, canLaunch) {
  if (!root) return;
  root.innerHTML = "";
  if (!missions.length) {
    root.innerHTML = `<div class="mission-item">No sorties posted yet.</div>`;
    return;
  }
  for (const m of missions) {
    const item = document.createElement("div");
    item.className = "mission-item";
    item.textContent = missionLabel(m);
    const brief = document.createElement("div");
    brief.textContent = m.briefing;
    item.appendChild(brief);
    if (canLaunch && m.status !== "solved") {
      const go = document.createElement("button");
      go.type = "button";
      go.textContent = "Launch";
      go.addEventListener("click", () => launchMission(m));
      item.appendChild(go);
    }
    root.appendChild(item);
  }
}

function renderMissions() {
  renderMissionList(document.getElementById("mission-board"), true);
  renderMissionList(document.getElementById("lobby-missions"), !!(lobby && net.playerId === lobby.hostId));
  renderMissionList(document.getElementById("dock-missions"), mode !== "coop" || (lobby && net.playerId === lobby.hostId));
}

const MISSION_FETCH_TIMEOUT_MS = 7000;
let staticMissions = [];

function loadLocalMissions() {
  try { return JSON.parse(localStorage.getItem("vr_static_missions") || "[]") || []; } catch { return []; }
}
function saveLocalMissions(list) {
  try { localStorage.setItem("vr_static_missions", JSON.stringify(list.slice(-24))); } catch {}
}

function setMissionStatus(text) {
  const form = document.getElementById("mission-form");
  if (!form) return;
  let el = document.getElementById("mission-sync-status");
  if (!el) {
    el = document.createElement("div");
    el.id = "mission-sync-status";
    el.className = "mission-item";
    el.style.opacity = "0.85";
    el.style.fontSize = "0.85em";
    form.insertAdjacentElement("afterend", el);
  }
  el.textContent = text || "";
  el.style.display = text ? "" : "none";
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = MISSION_FETCH_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function mergeMissions(baseList, serverList, localList) {
  const out = [];
  const seen = new Set();
  for (const list of [serverList || [], baseList || [], localList || []]) {
    for (const m of list) {
      if (!m || !m.id || seen.has(m.id)) continue;
      seen.add(m.id);
      out.push(m);
    }
  }
  return out;
}

async function refreshMissions() {
  const local = loadLocalMissions();
  const baseUrl = apiBase();
  const [staticData, serverData] = await Promise.all([
    fetchJsonWithTimeout("./missions.json", {}, 4000),
    fetchJsonWithTimeout(`${baseUrl}/missions`, {}, MISSION_FETCH_TIMEOUT_MS),
  ]);
  if (staticData && Array.isArray(staticData.missions)) staticMissions = staticData.missions;
  const serverList = serverData && Array.isArray(serverData.missions) ? serverData.missions : null;
  missions = mergeMissions(staticMissions, serverList || [], local);
  if (serverList) setMissionStatus(`Shared board live · ${serverList.length} server sortie${serverList.length === 1 ? "" : "s"}`);
  else setMissionStatus("Offline mode · showing local & default sorties");
  renderMissions();
}

const DOCK_LABELS = {
  haven: ["HAVEN ONE", "Earth–Moon Lagrange"],
  arcadia: ["ARCADIA CYLINDER", "Mars–Jupiter corridor"],
  lumen: ["LUMEN SPINDLE", "Andromeda Rift"],
  tidehaven: ["TIDEHAVEN", "Whirlpool Expanse"],
  halo: ["HALO CYLINDER", "Sombrero Core"],
  command: ["FLEET COMMAND", "Vanguard Citadel · 1,000-ship spacedock"],
};

function paintDock() {
  const label = DOCK_LABELS[dockCity] || DOCK_LABELS.haven;
  document.getElementById("dock-name").textContent = label[0];
  document.getElementById("dock-where").textContent = label[1];
  const rows = [
    ["refit-hull", "hull", [["lancer", "Lancer"], ["bulwark", "Bulwark"], ["wayfarer", "Wayfarer"]]],
    ["refit-pods", "pods", [["pulse", "Pulse"], ["plasma", "Heavy Plasma"], ["spread", "Spread Shot"], ["torpedo", "Torpedo Pods"], ["beam", "Beam Laser"]]],
    ["refit-nacelles", "nacelles", [["standard", "Standard"], ["overdrive", "Overdrive"], ["endurance", "Endurance"], ["shield", "Shield Pylons"]]],
    ["refit-utility", "utility", [["none", "None"], ["sensor", "Sensor Dish"], ["repair", "Repair Pulse"], ["emp", "EMP Core"]]],
  ];
  for (const [id, key, options] of rows) {
    const row = document.getElementById(id);
    row.innerHTML = "";
    for (const [value, label] of options) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.className = fit[key] === value ? "on" : "";
      b.addEventListener("click", () => {
        fit[key] = value;
        saveFit();
        if (world) applyFit(world, localId, fit);
        if (mode === "dock" && net.connected && lobby) net.refit(fit, { color, pattern, trailColor });
        paintDock();
        audio.ui();
      });
      row.appendChild(b);
    }
  }
  renderMissions();
  renderColors();
  const prints = world && world.players[0] ? world.players[0].blueprints : loadout.blueprints || 0;
  const intel = world && world.players[0] ? world.players[0].intel : loadout.intel || 0;
  const printLabel = document.getElementById("dock-blueprints");
  if (printLabel) printLabel.textContent = `Blueprints ${prints || 0} · Intel ${intel || 0}`;
}

function openDock(city, from) {
  dockCity = DOCK_LABELS[city] ? city : "haven";
  dockFrom = from || mode;
  if (!world && !(lobby && net.connected)) {
    startSolo("");
  }
  if (world && (mode === "solo" || mode === "play" || mode === "title" || mode === "dock")) enterDock(world, dockCity);
  if (lobby && net.connected) net.dock(dockCity);
  paintDock();
  show(world && world.phase === "cityfly" ? "play" : "dock");
  if (world) mode = "solo";
}

function applyLocalService(action) {
  if (world) applyDockService(world, localId, action);
  if (action === "recharge" || action === "repair") loadout.power = 100;
  if (action === "repair") {
    loadout.hp = 100;
    loadout.shield = 3;
  }
  if (action === "weapon") loadout.weapon = Math.min(3, (loadout.weapon || 1) + 1);
  if (action === "missile") loadout.missiles = Math.min(16, (loadout.missiles || 0) + 6);
  if (action === "blueprint" && (loadout.blueprints || 0) > 0) {
    loadout.blueprints -= 1;
    loadout.weapon = Math.min(3, (loadout.weapon || 1) + 1);
  }
  if (action === "intel" && (loadout.intel || 0) > 0) loadout.intel = 0;
  const prints = world && world.players[0] ? world.players[0].blueprints : loadout.blueprints || 0;
  const label = document.getElementById("dock-blueprints");
  if (label) label.textContent = `Blueprints ${prints || 0}`;
  localStorage.setItem("vr-loadout", JSON.stringify(loadout));
  if (lobby && net.connected) net.service(action);
}

function launchMission(mission) {
  audio.unlock();
  if (lobby && net.connected) {
    net.launch("", mission.id);
    return;
  }
  localId = "p1";
  world = createWorld({
    mode: "solo",
    mission,
    missionId: mission.id,
    players: [{ id: "p1", name: callsignInput.value || "Pilot", color, pattern, trailColor, shipName, shipLogo, shipClass, fit, loadout }],
  });
  show("play");
  mode = "solo";
}

function modalOpen() {
  return ["codex-screen", "debrief-screen", "galaxy-screen", "mission-screen", "lobby-screen", "title-screen", "dock-screen", "nav-screen", "launcher-screen"].some((id) => {
    const el = document.getElementById(id);
    return el && !el.classList.contains("hidden");
  });
}

function flightState() {
  if (mode === "solo" && world) return world;
  if (mode === "coop" && remoteState) return remoteState;
  return null;
}

function mouseSteerAxes() {
  const now = performance.now();
  const dt = Math.min(0.05, Math.max(0, (now - lastSteerAt) / 1000));
  lastSteerAt = now;
  const blend = 1 - Math.exp(-dt * 12);
  const state = flightState();
  const flying = state && (mode === "solo" || mode === "coop") && state.phase !== "eva" && !cockpitDraggingLook && !modalOpen() && pointerOnCanvas;
  if (!mouseSteer || !flying) {
    smoothSteerX += (0 - smoothSteerX) * Math.max(blend, 0.35);
    smoothSteerY += (0 - smoothSteerY) * Math.max(blend, 0.35);
    return { steerX: 0, steerY: 0 };
  }
  // Calm, progressive mouse curve: radial deadzone near centre, soft ramp outward, capped peak gain.
  const dead = 0.06;
  const MOUSE_MAX_STEER = 0.72;
  const mag = Math.hypot(aimX, aimY);
  let wantX = 0;
  let wantY = 0;
  if (mag > dead) {
    const scaled = Math.min(1, (mag - dead) / (1 - dead));
    const curved = (0.25 * scaled + 0.75 * scaled * scaled) * MOUSE_MAX_STEER;
    wantX = Math.max(-1, Math.min(1, (aimX / mag) * curved));
    wantY = Math.max(-1, Math.min(1, (aimY / mag) * curved));
  }
  smoothSteerX += (wantX - smoothSteerX) * blend;
  smoothSteerY += (wantY - smoothSteerY) * blend;
  return { steerX: smoothSteerX, steerY: smoothSteerY };
}

let gravityOn = true;
function syncGravityLabel() {
  const btn = document.getElementById("btn-gravity");
  if (btn) btn.textContent = gravityOn ? "GRAV: ON" : "ANTI-GRAV";
}
function toggleGravity() {
  gravityOn = !gravityOn;
  syncGravityLabel();
  audio.ui();
}
const gravBtn = document.getElementById("btn-gravity");
if (gravBtn) gravBtn.addEventListener("click", toggleGravity);
syncGravityLabel();

function syncMouseSteerLabel() {
  const btn = document.getElementById("btn-mouse-steer");
  if (btn) btn.textContent = mouseSteer ? "M-STEER: ON" : "M-STEER: OFF";
}

// Collapsible off-to-the-side HUD drawers (collapsed by default on mobile/touch; toggleable everywhere)
const RADIO_TOAST_MS = 5000;
let lastRadioText = "";
let radioChangedAt = 0;
let radioUnread = false;
let radioFadeTimer = 0;
let activeDrawer = null; // "hud" | "actions" | "system" | "radio" | null

function isCompactHud() {
  return isTouchFirst || window.innerWidth <= 950 || window.innerHeight <= 540 || document.body.classList.contains("touch-on");
}

function syncCompactHudMode() {
  const compact = isCompactHud();
  document.body.classList.toggle("mobile-hud", compact);
  if (!compact && activeDrawer) {
    setHudDrawer(null);
  }
}

function setHudDrawer(name) {
  const next = activeDrawer === name ? null : name;
  activeDrawer = next;
  const map = {
    hud: { panel: document.getElementById("hud-center-panel"), tab: document.getElementById("tab-hud") },
    actions: { panel: document.getElementById("hud-cluster-left"), tab: document.getElementById("tab-actions") },
    system: { panel: document.getElementById("hud-cluster-right"), tab: document.getElementById("tab-system") },
    radio: { panel: document.getElementById("hud-radio-drawer"), tab: document.getElementById("tab-radio") },
  };
  for (const [k, item] of Object.entries(map)) {
    const open = next === k;
    if (item.panel) item.panel.classList.toggle("drawer-open", open);
    if (item.tab) {
      item.tab.classList.toggle("active", open);
      item.tab.setAttribute("aria-expanded", open ? "true" : "false");
    }
  }
  if (next === "radio") {
    radioUnread = false;
    const dot = document.getElementById("tab-radio-dot");
    if (dot) dot.classList.add("hidden");
  }
}

for (const tabBtn of document.querySelectorAll(".hud-edge-tab[data-drawer]")) {
  tabBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setHudDrawer(tabBtn.dataset.drawer);
    audio.ui();
  });
}
for (const closeBtn of document.querySelectorAll("[data-close-drawer]")) {
  closeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setHudDrawer(null);
    audio.ui();
  });
}
window.addEventListener("resize", syncCompactHudMode);
syncCompactHudMode();
syncMouseSteerLabel();
syncCamLabel();

function updateRadioToast(text) {
  const clean = (text || "").trim();
  const radioEl = document.getElementById("hud-radio");
  const drawerBody = document.getElementById("hud-radio-drawer-body");
  const dot = document.getElementById("tab-radio-dot");
  const now = performance.now();

  if (clean && clean !== lastRadioText) {
    lastRadioText = clean;
    narrator.onRadio(clean);
    radioChangedAt = now;
    // Fade on a wall-clock timer as well as on frame updates, so the toast still
    // dismisses ~5 s after it appears even if rendering is stalled or very slow.
    if (radioFadeTimer) clearTimeout(radioFadeTimer);
    radioFadeTimer = setTimeout(() => {
      radioFadeTimer = 0;
      const el = document.getElementById("hud-radio");
      if (el && lastRadioText) el.classList.add("radio-faded");
    }, RADIO_TOAST_MS + 50);
    radioUnread = activeDrawer !== "radio";
    if (drawerBody) drawerBody.textContent = clean;
    if (dot) dot.classList.toggle("hidden", !radioUnread);
  }
  if (!radioEl) return;
  if (!clean) {
    radioEl.textContent = "";
    radioEl.classList.add("radio-faded");
    return;
  }
  radioEl.textContent = clean;
  const elapsed = now - radioChangedAt;
  const shouldFade = elapsed >= RADIO_TOAST_MS || activeDrawer === "radio";
  radioEl.classList.toggle("radio-faded", shouldFade);
}

function toggleMouseSteer() {
  mouseSteerAutoOk = false;
  mouseSteer = !mouseSteer;
  localStorage.setItem("vr-mouse-steer", mouseSteer ? "1" : "0");
  if (!mouseSteer) {
    smoothSteerX = 0;
    smoothSteerY = 0;
  }
  syncMouseSteerLabel();
}

function evaActive() {
  const state = flightState();
  return !!(state && state.phase === "eva");
}

function nearParkedShip() {
  const state = flightState();
  const me = state && (state.players || []).find((player) => player.id === localId);
  if (!state || !me) return false;
  return Math.hypot(me.x - (state.parkX || 0), me.z - (state.parkZ || state.z || 0)) < 6.5;
}

function currentInput() {
  const steer = mouseSteerAxes();
  const pad = touch.read();
  const stick = touch.enabled && pad.active;
  const eva = evaActive();
  evaLook *= 0.82;
  const turn = (keys.has("KeyE") && !nearParkedShip() ? 1 : 0) - (keys.has("KeyQ") ? 1 : 0);
  const wd = wheelThrottleDelta;
  wheelThrottleDelta = 0;
  const gp = gpFrame;
  const gpSteer = Math.abs(gp.steerX) > 0 || Math.abs(gp.steerY) > 0;
  const gpAim = !eva && cameraMode !== "cockpit" && (Math.abs(gp.lookX) > 0 || Math.abs(gp.lookY) > 0);
  return {
    up: keys.has("KeyW") || keys.has("ArrowUp"),
    down: keys.has("KeyS") || keys.has("ArrowDown"),
    pitchUp: keys.has("ArrowUp"),
    pitchDown: keys.has("ArrowDown"),
    throttleUp: keys.has("KeyW") || keys.has("Equal") || keys.has("NumpadAdd") || gp.throttleUp || (touch.enabled && pad.throttleUp),
    throttleDown: keys.has("KeyS") || keys.has("Minus") || keys.has("NumpadSubtract") || gp.throttleDown || (touch.enabled && pad.throttleDown),
    stop: keys.has("KeyX") || gp.stop || (touch.enabled && pad.stop),
    throttleSet: touch.enabled ? pad.throttleSet : null,
    strafeLeft: keys.has("KeyQ"),
    strafeRight: !eva && keys.has("KeyE"),
    wheelDelta: wd,
    left: keys.has("KeyA") || keys.has("ArrowLeft"),
    right: keys.has("KeyD") || keys.has("ArrowRight"),
    fire: !eva && ((keys.has("Space") && !autoFire) || gp.fire),
    dash: keys.has("ShiftLeft") || keys.has("ShiftRight") || pad.dash || gp.dash || performance.now() < cockpitBoostPulseUntil,
    nova: !eva && (keys.has("KeyB") || gp.nova),
    antiGrav: !gravityOn,
    scan: keys.has("KeyR") || scanHeld || (!eva && gp.scan),
    missile: !eva && (keys.has("KeyQ") || pad.missile || gp.missile),
    jump: eva && (keys.has("Space") || gp.fire),
    board: eva && ((keys.has("KeyE") || gp.scan) && nearParkedShip()),
    look: eva ? Math.max(-1, Math.min(1, turn + evaLook + gp.lookX)) : 0,
    aimX: gpAim ? gp.lookX : aimX,
    aimY: gpAim ? -gp.lookY : aimY,
    steerX: gpSteer ? gp.steerX : stick ? pad.steerX : eva ? 0 : steer.steerX,
    steerY: gpSteer ? gp.steerY : stick ? pad.steerY : eva ? 0 : steer.steerY,
  };
}


function syncTouchLabel() {
  const btn = document.getElementById("btn-touch");
  if (btn) btn.textContent = touch.enabled ? "TOUCH: ON" : "TOUCH: OFF";
}

function syncVoiceLabel() {
  const btn = document.getElementById("btn-voice");
  if (!btn) return;
  btn.textContent = !voice.enabled ? "VOICE: OFF" : voice.muted ? "VOICE: MUTE" : "VOICE: ON";
}

function projectNavBody(state, id) {
  if (!state || !renderer.projectLabels) return null;
  const labels = renderer.projectLabels(state) || [];
  const hit = labels.find((item) => item.id === id);
  if (hit) return { x: hit.x, y: hit.y, visible: true };
  return null;
}

function hideMissionGuide() {
  const guide = document.getElementById("mission-guide");
  const pip = document.getElementById("mission-pip");
  const warp = document.getElementById("btn-warp-mission");
  if (guide) guide.classList.add("hidden");
  if (pip) pip.classList.add("hidden");
  if (warp) warp.classList.add("hidden");
}

function updateMissionGuide(state, id) {
  const guideEl = document.getElementById("mission-guide");
  const arrow = document.getElementById("mission-arrow");
  const objectiveEl = document.getElementById("mission-objective-text");
  const rangeEl = document.getElementById("mission-range");
  const warpBtn = document.getElementById("btn-warp-mission");
  const pip = document.getElementById("mission-pip");
  const flying = mode === "solo" || mode === "coop" || mode === "play";
  const guide = flying && state ? missionGuide(state, id) : null;
  if (!guide || !guideEl) {
    hideMissionGuide();
    return;
  }
  guideEl.classList.remove("hidden");
  objectiveEl.textContent = guide.objective;
  rangeEl.textContent = `${guide.distance} km  ·  HDG ${String(guide.heading).padStart(3, "0")}`;
  const hostOk = mode !== "coop" || (lobby && net.playerId === lobby.hostId);
  warpBtn.classList.toggle("hidden", !(guide.showWarp && hostOk));
  warpBtn.dataset.dest = guide.dest || "";

  let projected = null;
  if (guide.target && renderer.projectPoint) projected = renderer.projectPoint(guide.target.x, guide.target.y, guide.target.z);
  else if (guide.bodyId && renderer.projectLabels) {
    const label = (renderer.projectLabels(state) || []).find((item) => item.id === guide.bodyId);
    if (label) projected = { x: label.x, y: label.y, visible: true };
  }
  let angle = guide.heading;
  if (projected && projected.visible) {
    angle = (Math.atan2(projected.x - 640, 360 - projected.y) * 180) / Math.PI;
    pip.classList.remove("hidden");
    pip.style.left = `${(projected.x / 1280) * 100}%`;
    pip.style.top = `${(projected.y / 720) * 100}%`;
  } else if (pip) {
    pip.classList.add("hidden");
  }
  arrow.style.transform = `rotate(${angle}deg)`;
}

function warpToMission() {
  const dest = document.getElementById("btn-warp-mission")?.dataset.dest;
  if (!dest) return;
  if (mode === "solo" && world) requestWarp(world, dest);
  else if (mode === "coop") net.warp(dest);
}

function refreshNav(state, id) {
  const flying = mode === "solo" || mode === "coop" || mode === "play";
  if (!flying || !state) {
    nav.hideFlight();
    return;
  }
  nav.update(state, id, (bodyId) => projectNavBody(state, bodyId));
  const fact = document.getElementById("fact-card");
  if (fact && nav.isOpen()) fact.classList.add("hidden");
  if (voice.enabled && state.players) voice.syncPeers(state.players.map((player) => player.id));
}

function inviteUrl(code) {
  const url = new URL(location.href);
  url.searchParams.set("room", code);
  url.searchParams.delete("capture");
  url.searchParams.delete("scenario");
  return url.toString();
}

function currentLook() {
  return { color, pattern, trailColor, shipName, shipLogo };
}

function saveLook() {
  color = sanitizeHullColor(color);
  pattern = sanitizePattern(pattern);
  trailColor = sanitizeTrail(trailColor);
  shipName = sanitizeShipName(shipName);
  shipLogo = sanitizeLogo(shipLogo);
  localStorage.setItem("vr-color", color);
  localStorage.setItem("vr-pattern", pattern);
  localStorage.setItem("vr-trail", trailColor);
  localStorage.setItem("vr-ship-name", shipName);
  localStorage.setItem("vr-ship-logo", shipLogo);
}

function syncLook(rebuild = true) {
  saveLook();
  if (rebuild) renderColors();
  if (world) applyLook(world, localId, currentLook());
  if (net.connected && lobby) {
    if (mode === "dock" || (world && world.phase === "dock")) net.refit(fit, currentLook());
    else net.update(callsignInput.value, color, shipClass, fit, currentLook());
  }
}

function fillCustomBay(root) {
  if (!root) return;
  root.innerHTML = "";
  const nameTitle = document.createElement("h3");
  nameTitle.textContent = "SHIP NAME";
  const nameRow = document.createElement("div");
  nameRow.className = "ship-name-row";
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "ship-name";
  nameInput.maxLength = 24;
  nameInput.placeholder = "Name your ship (e.g. Stanley)";
  nameInput.value = shipName;
  nameInput.setAttribute("aria-label", "Ship name");
  nameInput.addEventListener("input", () => {
    shipName = sanitizeShipName(nameInput.value);
    syncLook(false);
  });
  nameRow.appendChild(nameInput);

  const logoTitle = document.createElement("h3");
  logoTitle.textContent = "SHIP EMBLEM";
  const logoRow = document.createElement("div");
  logoRow.className = "logo-grid";
  for (const emblem of EMBLEMS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "logo-btn" + (emblem.id === shipLogo ? " on" : "");
    b.dataset.logo = emblem.id;
    b.title = emblem.name;
    b.setAttribute("aria-label", emblem.name);
    const canvas = document.createElement("canvas");
    canvas.width = 48;
    canvas.height = 48;
    const ctx = canvas.getContext("2d");
    drawEmblem(ctx, emblem.id, 2, 2, 44);
    b.appendChild(canvas);
    b.addEventListener("click", () => {
      shipLogo = emblem.id;
      syncLook();
      audio.ui();
    });
    logoRow.appendChild(b);
  }

  const hullTitle = document.createElement("h3");
  hullTitle.textContent = "HULL COLOR";
  const hullRow = document.createElement("div");
  hullRow.className = "swatches";
  for (const c of SHIP_COLORS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch" + (c.id === color ? " on" : "");
    b.style.background = c.hull;
    b.style.color = c.glow;
    b.title = c.name;
    b.dataset.hull = c.id;
    b.addEventListener("click", () => {
      color = c.id;
      syncLook();
      audio.ui();
    });
    hullRow.appendChild(b);
  }
  const hullPick = document.createElement("input");
  hullPick.type = "color";
  hullPick.value = colorById(color).hull;
  hullPick.title = "Custom hull color";
  hullPick.setAttribute("aria-label", "Custom hull color");
  hullPick.addEventListener("input", () => {
    color = hullPick.value;
    syncLook(false);
  });
  hullRow.appendChild(hullPick);

  const patternTitle = document.createElement("h3");
  patternTitle.textContent = "HULL PATTERN";
  const patternRow = document.createElement("div");
  patternRow.className = "patterns";
  for (const item of HULL_PATTERNS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pattern-btn" + (item.id === pattern ? " on" : "");
    b.textContent = item.name;
    b.dataset.pattern = item.id;
    b.addEventListener("click", () => {
      pattern = item.id;
      syncLook();
      audio.ui();
    });
    patternRow.appendChild(b);
  }

  const trailTitle = document.createElement("h3");
  trailTitle.textContent = "EXHAUST TRAIL";
  const trailRow = document.createElement("div");
  trailRow.className = "swatches";
  for (const t of TRAIL_COLORS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch" + (t.id === trailColor ? " on" : "");
    b.style.background = t.glow;
    b.style.color = t.glow;
    b.title = t.name;
    b.dataset.trail = t.id;
    b.addEventListener("click", () => {
      trailColor = t.id;
      syncLook();
      audio.ui();
    });
    trailRow.appendChild(b);
  }
  const trailPick = document.createElement("input");
  trailPick.type = "color";
  trailPick.value = trailColor.startsWith("#") ? trailColor : TRAIL_COLORS.find((t) => t.id === trailColor)?.glow || "#4aa8ff";
  trailPick.title = "Custom exhaust color";
  trailPick.setAttribute("aria-label", "Custom exhaust color");
  trailPick.addEventListener("input", () => {
    trailColor = trailPick.value;
    syncLook(false);
  });
  trailRow.appendChild(trailPick);
  root.append(nameTitle, nameRow, logoTitle, logoRow, hullTitle, hullRow, patternTitle, patternRow, trailTitle, trailRow);
}

function renderColors() {
  const row = document.getElementById("color-row");
  if (row) row.innerHTML = "";
  fillCustomBay(document.getElementById("title-custom"));
  fillCustomBay(document.getElementById("lobby-custom"));
  fillCustomBay(document.getElementById("dock-custom"));
}

function renderSlots() {
  slotsEl.innerHTML = "";
  const players = lobby ? lobby.players : [];
  for (let i = 0; i < 4; i++) {
    const p = players[i];
    const slot = document.createElement("div");
    slot.className = "slot" + (p ? "" : " empty");
    const pip = document.createElement("div");
    pip.className = "pip";
    const meta = document.createElement("div");
    if (p) {
      pip.style.background = colorById(p.color).glow;
      meta.innerHTML = `<div class="who"></div><div class="role"></div>`;
      meta.querySelector(".who").textContent = p.name;
      meta.querySelector(".role").textContent = p.host ? "Squadron lead" : "Wingmate";
    } else {
      meta.innerHTML = `<div class="who">Open berth</div><div class="role">Waiting</div>`;
    }
    slot.appendChild(pip);
    slot.appendChild(meta);
    slotsEl.appendChild(slot);
  }
  const code = lobby ? lobby.code : "";
  roomCodeEl.textContent = code || "----";
  inviteEl.textContent = code ? inviteUrl(code) : "";
  copyBtn.disabled = !code;
  const isHost = lobby && net.playerId === lobby.hostId;
  launchBtn.disabled = !(isHost && players.length >= 1);
  launchBtn.textContent = players.length > 1 ? "Launch Squadron" : "Launch Solo Wing";
}

function setError(text) {
  lobbyError.textContent = text || "";
}

const RING_FLASH_MS = 450;
let ringFlashAt = 0;
let ringFlashPrev = 0;
function updateHud(state, id) {
  if (!state) return;
  syncCamLabel();
  const me = state.players.find((p) => p.id === id) || state.players[0];
  document.getElementById("hud-score").textContent = `SCORE ${String(me ? me.score : state.score).padStart(7, "0")}`;
  document.getElementById("hud-stage").textContent = state.boss
    ? `STAGE ${state.stage}  ·  ${state.stageName || "SECTOR"}`
    : state.waveName || state.stageName || "STAGE";
  document.getElementById("hud-progress").style.width = `${Math.round((state.progress || 0) * 100)}%`;
  const route = document.getElementById("hud-route");
  const sector = state.sector || "earth";
  route.textContent = state.phase === "warp"
    ? `WARP  ·  ${state.warpDest || "NEXT SECTOR"}`
    : sector === "mercury" ? "MERCURY" : sector === "venus" ? "VENUS" : sector === "mars" ? "MARS / PHOBOS & DEIMOS" : sector === "jupiter" ? "JUPITER / GALILEAN MOONS" : sector === "saturn" ? "SATURN / RINGS & MOONS" : sector === "uranus" ? "URANUS / RINGS & MOONS" : sector === "neptune" ? "NEPTUNE / TRITON" : sector === "pluto" ? "PLUTO / CHARON & WORMHOLE" : sector === "wormhole" ? "WORMHOLE PORTAL -> ANDROMEDA" : sector === "earth" ? "EARTH / MOON" : sector === "veyra" ? "ANDROMEDA / VEYRA" : sector === "nyx" ? "ANDROMEDA / NYX" : sector === "ravel" ? "WHIRLPOOL / RAVEL" : sector === "eddy" ? "WHIRLPOOL / EDDY" : sector === "cinder" ? "SOMBRERO / CINDER" : sector === "brim" ? "SOMBRERO / BRIM" : String(sector || "SECTOR").toUpperCase();
  const hudStageEl = document.getElementById("hud-stage");
  if (state.missionTitle && (!hudStageEl || state.missionTitle !== hudStageEl.textContent)) route.textContent = state.missionTitle;
  const hintEl = document.getElementById("hud-hint");
  if (hintEl) {
    if (isTouchFirst || document.body.classList.contains("touch-device")) {
      hintEl.style.display = "none";
    } else {
      hintEl.style.opacity = (state.time || 0) > 8 ? "0" : "0.92";
    }
  }
  if (state.cruise) route.textContent += "  ·  SUPER-CRUISE";
  updateRadioToast(state.briefing || state.radio || "");
  narrator.onState(state);
  const warp = document.getElementById("hud-warp");
  if (state.phase === "warp") {
    warp.classList.remove("hidden");
    document.getElementById("hud-warp-dest").textContent = `HYPER-WARP  ·  ${state.warpDest || "NEXT SECTOR"}`;
    document.getElementById("hud-warp-speed").textContent = state.warpSpeed || "";
  } else warp.classList.add("hidden");
  document.getElementById("hud-multi").textContent = `MULTIPLIER x${me ? me.combo.toFixed(1) : "1.0"} · LIVES ${Math.max(0, state.sharedLives)}`;
  const power = me ? me.power : 100;
  document.getElementById("hud-power").style.width = `${Math.max(0, power)}%`;
  const thrEl = document.getElementById("hud-throttle");
  const spdEl = document.getElementById("hud-speed");
  if (me && thrEl && spdEl) {
    const thrVal = me.boosting ? 185 : Math.round((me.throttle == null ? 0.42 : me.throttle) * 100);
    thrEl.style.width = `${Math.max(0, Math.min(100, Math.abs(thrVal)))}%`;
    const spd = Math.round(Math.abs(me.speed || 0));
    const zone = me.speedZone ? `${me.speedZone} · ` : "";
    spdEl.textContent = me.boosting ? `${zone}BOOST · ${spd} u/s` : me.braking ? `${zone}RETRO · ${spd} u/s` : thrVal === 0 ? `${zone}HOVER · 0%` : `${zone}${thrVal}% · ${spd} u/s`;
    if (touch.syncThrottle) touch.syncThrottle(me.throttle == null ? 0.30 : me.throttle);
  }
  document.getElementById("hud-power-alert").classList.toggle("hidden", !(power < 25));
  const canDock = state.phase === "stage" || state.phase === "clear" || state.phase === "briefing" || state.phase === "dyson";
  dockBtn.classList.toggle("hidden", !canDock);
  const commandBtn = document.getElementById("btn-command");
  if (commandBtn) commandBtn.classList.toggle("hidden", !canDock);
  const reconBtn = document.getElementById("btn-recon");
  const scanBtn = document.getElementById("btn-scan");
  const liftBtn = document.getElementById("btn-liftoff");
  const dysonBtn = document.getElementById("btn-dyson");
  reconBtn.classList.toggle("hidden", !(state.phase === "stage" || state.phase === "briefing"));
  scanBtn.classList.toggle("hidden", !(state.phase === "recon" || state.phase === "dyson" || state.phase === "stage" || state.phase === "briefing" || (state.dyson && state.phase === "stage")));
  scanBtn.classList.toggle("primary", !!(state.beacon && state.beacon.scan && state.beacon.inRange));
  if (state.beacon && state.beacon.scan) {
    scanBtn.textContent = state.beacon.inRange ? "IN RANGE — PRESS R TO SCAN" : "SCAN BEACON";
  } else if (state.phase === "stage" && (state.galaxy || "milkyway") === "milkyway") {
    scanBtn.textContent = "SCAN BEACON";
  } else {
    scanBtn.textContent = state.phase === "eva" ? "SCAN / COLLECT" : "SCAN";
  }
  liftBtn.classList.toggle("hidden", state.phase !== "recon");
  const landBtn = document.getElementById("btn-land");
  const boardBtn = document.getElementById("btn-board");
  const evaRange = document.getElementById("eva-range");
  const evaFact = document.getElementById("eva-fact");
  if (landBtn) {
    landBtn.classList.toggle("hidden", state.phase !== "recon" || !!state.landing);
    landBtn.textContent = (state.reconAlt == null ? 1 : state.reconAlt) < 0.22 ? "EXIT SHIP" : "LAND & EXIT SHIP";
  }
  if (boardBtn) boardBtn.classList.toggle("hidden", state.phase !== "eva");
  if (evaRange) {
    const showRange = state.phase === "eva" && me;
    evaRange.classList.toggle("hidden", !showRange);
    if (showRange) {
      const dist = Math.hypot(me.x - (state.parkX || 0), me.z - (state.parkZ || state.z || 0));
      evaRange.textContent = `SHIP BEACON  ${dist.toFixed(1)}`;
    }
  }
  if (evaFact) {
    evaFact.classList.toggle("hidden", !state.surfaceFact);
    evaFact.textContent = state.surfaceFact || "";
  }
  if (state.phase === "eva") scanBtn.classList.remove("hidden");
  if (dysonBtn) dysonBtn.classList.toggle("hidden", !(state.dyson && (state.phase === "stage" || state.phase === "briefing")));
  if (state.phase === "recon") {
    route.textContent = `RECON  ·  ${String(state.reconLabel || state.reconWorld || state.sector || "").toUpperCase()}  ·  ${String(state.reconSky || "").toUpperCase()}  ·  SCANS ${state.scans || 0}`;
  }
  if (state.phase === "eva") {
    route.textContent = `EVA  ·  ${String(state.reconLabel || state.reconWorld || "").toUpperCase()}  ·  ${String(state.reconSky || "").toUpperCase()}  ·  SAMPLES ${state.scans || 0}`;
  }
  if (state.phase === "dyson") route.textContent = `DYSON INTERIOR  ·  ${String(state.sector || "").toUpperCase()}`;
  if (cameraMode === "interior") {
    const deck = DECKS.find((item) => item.id === interiorDeck);
    route.textContent = deck ? deck.name.toUpperCase() : "SHIP INTERIOR";
  }
  if (state.phase === "cityfly") route.textContent = `${state.cityLeg === "out" ? "EXIT" : "ENTRY"}  ·  ${String(state.dockCity || "CITY").toUpperCase()}`;
  if (state.charging) route.textContent += "  ·  COLLECTOR CHARGE";
  dockBtn.textContent = state.galaxy === "andromeda" ? "DOCK LUMEN" : state.galaxy === "whirlpool" ? "DOCK TIDEHAVEN" : state.galaxy === "sombrero" ? "DOCK HALO" : (state.sector === "mars" || state.sector === "jupiter") ? "DOCK ARCADIA" : "DOCK HAVEN";
  document.getElementById("hud-banner").textContent = state.banner || (state.over ? (state.victory ? "SURVEY COMPLETE" : "VANGUARD LOST") : "");
  {
    const bannerEl = document.getElementById("hud-banner");
    const ringBonus = /RING BONUS/.test(bannerEl.textContent || "");
    bannerEl.classList.toggle("ring-bonus", ringBonus);
    let flashEl = document.getElementById("ring-flash");
    if (!flashEl && ringBonus) {
      flashEl = document.createElement("div");
      flashEl.id = "ring-flash";
      (document.getElementById("hud") || document.body).appendChild(flashEl);
    }
    // Ring bonus: brief, subtle edge glow driven by the wall clock (never a full-screen wash,
    // and never held on screen by slow frames, because it expires in real time).
    const rf = state.ringFlash || 0;
    if (rf > 0.5 && rf > ringFlashPrev + 0.3) ringFlashAt = performance.now();
    ringFlashPrev = rf;
    if (!flashEl && ringFlashAt) {
      flashEl = document.createElement("div");
      flashEl.id = "ring-flash";
      (document.getElementById("hud") || document.body).appendChild(flashEl);
    }
    if (flashEl) {
      const age = ringFlashAt ? (performance.now() - ringFlashAt) / RING_FLASH_MS : 1;
      flashEl.style.opacity = age < 1 ? String((1 - age) * 0.6) : "0";
    }
  }
  const eff = document.getElementById("hud-efficiency");
  if (eff) eff.textContent = `EFFICIENCY ${Math.round(state.efficiency == null ? 100 : state.efficiency)} · UPKEEP ${(state.upkeep || 0).toFixed(2)} · WEAR ${Math.round(state.wear || 0)}`;
  const clock = document.getElementById("hud-clock");
  if (clock) clock.textContent = `GST ${clockLabel(state.gst || state.time)} · SHIP ${clockLabel(state.shipTime)} · PTS ${state.missionPoints || 0}`;
  noteDiscovery(state);
  if (state.chainDone && activeLaunchId) rememberMission(activeLaunchId);
  if (state.missionDone && state.missionId) rememberMission(state.missionId);
  const flyBtn = document.getElementById("btn-flyover");
  const maintBtn = document.getElementById("btn-maintain");
  if (flyBtn) flyBtn.classList.toggle("hidden", !((state.phase === "stage" || state.phase === "flyover") && (state.galaxy || "milkyway") === "milkyway"));
  if (flyBtn) flyBtn.textContent = state.phase === "flyover" ? "END FLYOVER" : "FLYOVER";
  const skimBtn = document.getElementById("btn-skim");
  if (skimBtn) {
    const skimOk = state.phase === "skim" || ((state.phase === "stage" || state.phase === "briefing" || state.phase === "flyover" || state.phase === "clear") && (state.galaxy || "milkyway") === "milkyway");
    skimBtn.classList.toggle("hidden", !skimOk);
    skimBtn.textContent = state.phase === "skim" ? "EXIT SKIM" : "LUNAR SKIM";
  }
  if (state.phase === "skim" && route) route.textContent = "LOW-ALTITUDE LUNAR SKIM  ·  EARTH ON THE HORIZON";
  if (maintBtn) maintBtn.classList.toggle("hidden", !(state.phase === "stage" || state.phase === "flyover"));
  const rel = document.getElementById("relativity");
  if (rel) rel.classList.toggle("hidden", !(state.phase === "warp" && (state.warpT || 0) > 0.28));
  const deckBar = document.getElementById("deck-bar");
  if (deckBar) deckBar.classList.toggle("hidden", cameraMode !== "interior");
  const canopy = document.getElementById("cockpit-frame");
  if (canopy) canopy.classList.toggle("hidden", cameraMode !== "cockpit");
  if (state.over && state.debrief) {
    document.getElementById("debrief-screen").classList.remove("hidden");
    document.getElementById("debrief-text").textContent = state.debrief;
  }
  paintBodyLabels(state);
  if (me) {
    document.getElementById("hud-hull").style.width = `${Math.max(0, (me.hp / me.maxHp) * 100)}%`;
    document.getElementById("hud-shield").style.width = `${Math.max(0, (me.shield / (me.maxShield || 3)) * 100)}%`;
    document.getElementById("hud-nova").style.width = `${Math.max(0, me.special)}%`;
    document.getElementById("hud-wpn").textContent = `WPN ${me.weapon} · MSL ${me.missiles}`;
  }
  const wing = document.getElementById("hud-wing");
  wing.replaceChildren();
  const wingPeople = [];
  if (me) wingPeople.push(me);
  for (const p of state.players) {
    if (!me || p.id !== me.id) wingPeople.push(p);
  }
  wingPeople.forEach((p, index) => {
    if (index) wing.append(document.createTextNode("   "));
    const span = document.createElement("span");
    span.className = "ship-call";
    const dot = document.createElement("i");
    dot.className = "speak-dot" + (voice.speaking(p.id) ? " on" : "");
    const badge = document.createElement("img");
    badge.className = "ship-badge";
    badge.alt = "";
    badge.src = emblemUrl(p.shipLogo || "star");
    const label = document.createElement("b");
    label.textContent = p.shipName || p.name;
    span.append(dot, badge, label);
    if (p.shipName && p.shipName !== p.name) {
      const who = document.createElement("i");
      who.textContent = p.name;
      span.append(who);
    }
    if (!me || p.id !== me.id) {
      const stat = document.createElement("i");
      stat.textContent = !p.alive ? "LOST" : p.downed ? "DOWN" : String(Math.round(p.hp));
      span.append(stat);
    }
    wing.append(span);
  });
  refreshNav(state, id);
  updateMissionGuide(state, id);
  const boss = document.getElementById("hud-boss");
  if (state.boss) {
    boss.classList.remove("hidden");
    document.getElementById("hud-boss-name").textContent = state.boss.name || "DREADNOUGHT";
    document.getElementById("hud-boss-bar").style.width = `${Math.max(0, (state.boss.hp / state.boss.maxHp) * 100)}%`;
  } else boss.classList.add("hidden");
}

async function ensureNet() {
  net.on({
      lobby(msg) {
      lobby = msg;
      voice.setLocalId(net.playerId);
      if (voice.enabled && msg.players) voice.syncPeers(msg.players.map((player) => player.id));
      if (msg.startStage) startStage = msg.startStage;
      if (msg.missions) missions = mergeMissions(staticMissions, msg.missions, loadLocalMissions());
      paintSectors();
      renderSlots();
      renderMissions();
      if (msg.dockCity && mode !== "play") {
        dockCity = msg.dockCity;
        paintDock();
        show("dock");
      }
    },
    missions(msg) {
      missions = mergeMissions(staticMissions, msg.missions || [], loadLocalMissions());
      renderMissions();
    },
    created(msg) {
      lobby = { code: msg.code, hostId: net.playerId, players: [] };
      setError("");
      renderSlots();
    },
    joined() {
      setError("");
    },
    error(msg) {
      setError(msg.message || "Hangar error");
    },
    start() {
      world = null;
      remoteState = null;
      localId = net.playerId;
      voice.setLocalId(localId);
      show("play");
      mode = "coop";
    },
    signal(msg) {
      voice.handleSignal(msg.from, msg.data);
    },
    snapshot(msg) {
      remoteState = msg.state;
      if (msg.state && msg.state.events) renderer.handleEvents(msg.state.events, audio);
      if (msg.state && msg.state.phase === "dock") {
        dockCity = msg.state.dockCity || dockCity || "haven";
        const me = msg.state.players.find((p) => p.id === localId);
        if (me && me.fit) {
          fit = sanitizeFit(me.fit, me.shipClass);
          shipClass = fit.hull;
        }
        paintDock();
        show("dock");
      } else if (mode === "dock" && msg.state && msg.state.phase !== "dock") {
        show("play");
        mode = "coop";
      }
    },
    close() {
      if (mode === "coop") setError("Lost connection to the hangar.");
    },
  });
  await net.connect();
}

const SOLO_DIFFS = ["easy", "standard", "veteran", "ace"];
let soloDifficulty = (() => {
  try {
    const saved = localStorage.getItem("vr-difficulty");
    return SOLO_DIFFS.includes(saved) ? saved : "easy";
  } catch { return "easy"; }
})();
function syncDifficultyLabel() {
  const btn = document.getElementById("btn-difficulty");
  if (btn) btn.textContent = `DIFFICULTY: ${soloDifficulty.toUpperCase()}`;
}
syncDifficultyLabel();
const diffBtn = document.getElementById("btn-difficulty");
if (diffBtn) {
  diffBtn.addEventListener("click", () => {
    const idx = SOLO_DIFFS.indexOf(soloDifficulty);
    soloDifficulty = SOLO_DIFFS[(idx + 1) % SOLO_DIFFS.length];
    try { localStorage.setItem("vr-difficulty", soloDifficulty); } catch {}
    syncDifficultyLabel();
  });
}

function startSolo(scenario) {
  disarmWeapons();
  localId = "p1";
  world = createWorld({
    mode: "solo",
    scenario: scenario || "",
    difficulty: soloDifficulty,
    startStage,
    dest: startDest,
    players: [{ id: "p1", name: callsignInput.value || "Pilot", color, pattern, trailColor, shipName, shipLogo, shipClass, fit, loadout }],
  });
  show("play");
  mode = "solo";
  syncCamLabel();
  voice.setLocalId(localId);
  audio.unlock();
}

function returnToTitle() {
  disarmWeapons();
  world = null;
  remoteState = null;
  nav.hideFlight();
  hideMissionGuide();
  voice.setTalking(false);
  if (lobby) net.leave();
  lobby = null;
  cameraMode = "cockpit";
  interiorDeck = "bridge";
  interiorWalk = 0;
  for (const id of ["codex-screen", "debrief-screen", "nav-screen", "galaxy-screen", "mission-screen", "dock-screen", "lobby-screen", "launcher-screen"]) {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  }
  const maint = document.getElementById("maint-panel");
  if (maint) maint.classList.add("hidden");
  syncCamLabel();
  show("title");
}

const HOME_MISSIONS = [
  {
    id: "assassin-ambush-mars",
    title: "Assassin Ambush — Mars (FREE)",
    blurb: "Free mission: descend from Mars orbit onto the Earth-built Jezero colony and defend it from Stanley's assassin aliens in 0.38 g Martian gravity.",
    kind: "mars-ambush",
  },
  ...STAGES.map((stage) => ({
    id: `stage-${stage.id}`,
    title: stage.name,
    blurb: chainFor(stage.sector).blurb,
    kind: "stage",
    stage: stage.id,
  })),
  { id: "europa-eva", title: "Europa EVA Survey", blurb: "Land on the ice, walk the ridge, and log the ocean under the crust.", kind: "eva", dest: "europa" },
  { id: "lunar-skim", title: "Low-Altitude Lunar Skim", blurb: "Glide low over the cratered, airless Moon with Earth on the horizon.", kind: "skim" },
  ...["mercury", "venus", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"].map((id) => ({
    id: `explore-${id}`,
    title: chainFor(id).title,
    blurb: chainFor(id).blurb,
    kind: "dest",
    dest: id,
  })),
  {
    id: "alien-first-contact",
    title: "First Contact · Veyra Rift",
    blurb: "Enter Andromeda's Veyra Rift to intercept Blender alien scouts and a Warden ring-cruiser.",
    kind: "alien",
    dest: "veyra",
  },
  ...["mars", "jupiter", "saturn"].map((id) => ({
    id: `repair-${id}`,
    title: `${DESTINATIONS[id].label} Survey`,
    blurb: chainFor(id).blurb,
    kind: "repair",
    dest: id,
  })),
];

function renderHomeMissions() {
  const root = document.getElementById("launcher-grid");
  if (!root) return;
  root.innerHTML = "";
  const grid = root;
  for (const mission of HOME_MISSIONS) {
    const card = document.createElement("article");
    card.className = "mission-launch";
    card.dataset.mission = mission.id;
    const title = document.createElement("b");
    title.textContent = mission.title;
    const blurb = document.createElement("span");
    blurb.textContent = mission.blurb;
    const go = document.createElement("button");
    go.type = "button";
    go.className = "primary";
    go.textContent = "LAUNCH";
    go.addEventListener("click", () => launchHomeMission(mission));
    card.append(title, blurb, go);
    grid.appendChild(card);
  }
}

function launchHomeMission(mission) {
  audio.unlock();
  audio.ui();
  if (mission && mission.kind === "mars-ambush") {
    launchMarsAmbush();
    return;
  }
  disarmWeapons();
  activeLaunchId = mission && mission.id || "";
  if (mission.kind === "stage") {
    startStage = mission.stage;
    startDest = "";
    startSolo("");
    return;
  }
  if (mission.kind === "dest" || mission.kind === "repair") {
    localId = "p1";
    world = createWorld({
      mode: "solo",
      dest: mission.dest,
      startStage: DESTINATIONS[mission.dest] ? DESTINATIONS[mission.dest].stage : 1,
      players: [{ id: "p1", name: callsignInput.value || "Pilot", color, pattern, trailColor, shipName, shipLogo, shipClass, fit, loadout }],
    });
    show("play");
    mode = "solo";
    return;
  }
  if (mission.kind === "alien") {
    localId = "p1";
    world = createWorld({
      mode: "solo",
      dest: mission.dest || "veyra",
      startStage: 5,
      mission: {
        id: "alien-first-contact",
        title: "FIRST CONTACT · VEYRA RIFT",
        dest: "veyra",
        faction: "alien",
        objective: "alien",
        briefing: "Alien scouts and a Warden ring-cruiser detected dead ahead in Andromeda's Veyra Rift.",
      },
      players: [{ id: "p1", name: callsignInput.value || "Pilot", color, pattern, trailColor, shipName, shipLogo, shipClass, fit, loadout }],
    });
    // Guarantee immediate visible Blender alien formation dead ahead of the player
    if (world && Array.isArray(world.enemies)) {
      const baseZ = world.z || 0;
      const formation = [
        { type: "warden", x: 0.0, y: 0.8, z: baseZ + 19, hp: 18, maxHp: 18 },
        { type: "scout", x: -5.4, y: 0.4, z: baseZ + 14, hp: 5, maxHp: 5 },
        { type: "scout", x: 5.4, y: 0.6, z: baseZ + 15, hp: 5, maxHp: 5 },
        { type: "crescent", x: -3.0, y: -1.1, z: baseZ + 17, hp: 5, maxHp: 5 },
        { type: "crescent", x: 3.2, y: 1.9, z: baseZ + 18, hp: 5, maxHp: 5 },
      ];
      for (const f of formation) {
        world.nextId = (world.nextId || 100) + 1;
        world.enemies.unshift({
          id: world.nextId,
          type: f.type,
          faction: "alien",
          x: f.x,
          y: f.y,
          z: f.z,
          vx: 0,
          vy: 0,
          vz: 0,
          hp: f.hp,
          maxHp: f.maxHp,
          fire: 2.4,
          phase: Math.random() * 6.28,
        });
      }
    }
    show("play");
    mode = "solo";
    return;
  }
  if (mission.kind === "eva") {
    startStage = 3;
    startDest = "jupiter";
    startSolo("");
    if (world) landAndExplore(world, mission.dest || "europa");
    return;
  }
  if (mission.kind === "skim") {
    startStage = 1;
    startDest = "earth";
    startSolo("");
    if (world) {
      beginSkim(world);
      world.objectiveText = "HOLD THE LOW SKIM — EARTH RISING ON THE HORIZON";
      world.briefing = "Steady glide over the cratered Moon with Earth on the horizon.";
      world.radio = world.briefing;
    }
  }
}

function syncQualityLabel() {
  const text = quality === "med" ? "QUALITY: MED" : "QUALITY: HIGH";
  const titleBtn = document.getElementById("btn-quality");
  const hudBtn = document.getElementById("btn-quality-hud");
  if (titleBtn) titleBtn.textContent = text;
  if (hudBtn) hudBtn.textContent = text;
}

function toggleQuality() {
  quality = quality === "high" ? "med" : "high";
  localStorage.setItem("vr-quality", quality);
  renderer.setQuality(quality);
  syncQualityLabel();
}

function syncMuteLabel() {
  muteBtn.textContent = audio.muted ? "Unmute" : "Mute";
}

function syncMusicLabel() {
  const btn = document.getElementById("btn-music");
  if (btn) btn.textContent = audio.musicOn ? "MUSIC: ON" : "MUSIC: OFF";
}

function toggleMusic() {
  audio.toggleMusic();
  syncMusicLabel();
}

function syncAutoLabel() {
  autofireBtn.textContent = "Auto-fire: Off";
}

function disarmWeapons() {
  autoFire = false;
  keys.delete("Space");
  scanHeld = false;
  if (touch.disarm) touch.disarm();
  localStorage.setItem("vr-auto", "0");
  syncAutoLabel();
}
disarmWeapons();

document.getElementById("btn-solo").addEventListener("click", () => {
  audio.unlock();
  audio.ui();
  startSolo("");
});

document.getElementById("btn-friends").addEventListener("click", async () => {
  audio.unlock();
  audio.ui();
  show("lobby");
  renderSlots();
  try {
    await ensureNet();
    const params = new URLSearchParams(location.search);
    const room = (params.get("room") || "").toUpperCase();
    if (room.length === 4) {
      joinCodeInput.value = room;
      net.join(room, callsignInput.value, color, shipClass, fit, currentLook());
    }
  } catch (err) {
    setError(err.message || "Could not reach the rift server");
  }
});

document.getElementById("btn-lobby-back").addEventListener("click", () => {
  if (net.connected) net.leave();
  lobby = null;
  show("title");
});

document.getElementById("btn-create").addEventListener("click", async () => {
  audio.ui();
  callsign = callsignInput.value;
  localStorage.setItem("vr-name", callsign);
  try {
    await ensureNet();
    net.create(callsign, color, shipClass, fit, currentLook());
  } catch (err) {
    setError(err.message || "Could not reach the rift server");
  }
});

document.getElementById("btn-join").addEventListener("click", async () => {
  audio.ui();
  try {
    await ensureNet();
    net.join(joinCodeInput.value, callsignInput.value, color, shipClass, fit, currentLook());
  } catch (err) {
    setError(err.message || "Could not reach the rift server");
  }
});

copyBtn.addEventListener("click", async () => {
  if (!lobby || !lobby.code) return;
  const text = inviteUrl(lobby.code);
  try {
    await navigator.clipboard.writeText(text);
    copyBtn.textContent = "Copied";
    setTimeout(() => {
      copyBtn.textContent = "Copy Invite";
    }, 1200);
  } catch {
    inviteEl.textContent = text;
  }
});

launchBtn.addEventListener("click", () => {
  audio.ui();
  const scenario = new URLSearchParams(location.search).get("scenario") || "";
  net.launch(scenario);
});

muteBtn.addEventListener("click", () => {
  audio.unlock();
  audio.toggle();
  syncMuteLabel();
});

autofireBtn.addEventListener("click", () => {
  disarmWeapons();
  audio.ui();
});

callsignInput.addEventListener("change", () => {
  callsign = callsignInput.value;
  localStorage.setItem("vr-name", callsign);
  if (net.connected && lobby) net.update(callsign, color, shipClass, fit, currentLook());
});

function trackPointer(e) {
  const rect = canvas.getBoundingClientRect();
  const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
  pointerOnCanvas = inside;
  if (!inside || modalOpen()) return;
  aimX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  aimY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  if (evaActive()) {
    if (evaPointerX != null) evaLook = Math.max(-1, Math.min(1, (e.clientX - evaPointerX) / 48));
    evaPointerX = e.clientX;
  } else {
    evaPointerX = null;
    evaLook = 0;
  }
}
function applyCockpitLookDeg(yawDeg, pitchDeg) {
  cockpitLookYawDeg = Math.max(-60, Math.min(60, yawDeg));
  cockpitLookPitchDeg = Math.max(-30, Math.min(30, pitchDeg));
  if (renderer.setCockpitLook) {
    renderer.setCockpitLook((cockpitLookYawDeg * Math.PI) / 180, (cockpitLookPitchDeg * Math.PI) / 180);
  }
}

window.addEventListener("pointermove", (e) => {
  if (mouseSteerAutoOk && !mouseSteer && e.pointerType === "mouse") {
    mouseSteer = true;
    syncMouseSteerLabel();
  }
  trackPointer(e);
  if (cameraMode === "cockpit" && cockpitDraggingLook) {
    const dx = e.clientX - cockpitLookLastX;
    const dy = e.clientY - cockpitLookLastY;
    cockpitLookLastX = e.clientX;
    cockpitLookLastY = e.clientY;
    applyCockpitLookDeg(cockpitLookYawDeg - dx * 0.22, cockpitLookPitchDeg - dy * 0.16);
    return;
  }
  if (cameraMode === "cockpit" && pointerOnCanvas && !modalOpen() && renderer.pickCockpitMFD) {
    const hit = renderer.pickCockpitMFD(aimX, aimY);
    renderer.setMFDHover(hit);
    canvas.style.cursor = hit ? "pointer" : "";
  } else if (renderer.setMFDHover) {
    renderer.setMFDHover(null);
  }
});

window.addEventListener("pointerdown", (e) => {
  trackPointer(e);
  if (cameraMode === "cockpit" && pointerOnCanvas && !modalOpen()) {
    if (e.button === 2 || (e.pointerType === "touch" && e.target === canvas)) {
      cockpitDraggingLook = true;
      cockpitLookLastX = e.clientX;
      cockpitLookLastY = e.clientY;
      return;
    }
    if (e.button === 0 && renderer.pickCockpitMFD) {
      const hit = renderer.pickCockpitMFD(aimX, aimY);
      if (hit) {
        audio.ui();
        if (hit === "MFD_Left") cockpitBoostPulseUntil = performance.now() + 2600;
        else if (hit === "MFD_CenterLeft") renderer.cycleMFDRadarRange();
        else if (hit === "MFD_CenterRight") toggleGravity();
        else if (hit === "MFD_Right") renderer.cycleMFDTarget();
      }
    }
  }
});

const touchCockpitBtn = document.getElementById("touch-cockpit");
if (touchCockpitBtn) {
  touchCockpitBtn.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (mode === "solo" || mode === "coop") toggleCockpitView();
  });
}
window.addEventListener("pointercancel", () => { cockpitDraggingLook = false; });
window.addEventListener("pointerup", (e) => {
  if (e.button === 2 || e.pointerType === "touch") cockpitDraggingLook = false;
});
canvas.addEventListener("contextmenu", (e) => {
  if (cameraMode === "cockpit") e.preventDefault();
});
canvas.addEventListener("dblclick", () => {
  if (cameraMode === "cockpit") applyCockpitLookDeg(0, 0);
});

if (typeof window !== "undefined") {
  window.__v15SetCockpitLook = (yawDeg, pitchDeg) => applyCockpitLookDeg(yawDeg, pitchDeg);
  window.__v15SetCameraMode = (m) => { cameraMode = m; syncCamLabel(); };
  window.__v15GetDebug = () => ({
    cameraMode,
    difficulty: soloDifficulty,
    getWorld: () => world,
    mouseSteer,
    touchEnabled: touch.enabled,
    isTouchFirst,
    activeDrawer,
    radioFaded: document.getElementById("hud-radio")?.classList.contains("radio-faded") ?? null,
    radioText: lastRadioText,
    throttle: world && world.players[0] ? world.players[0].throttle : null,
    speed: world && world.players[0] ? world.players[0].speed : null,
    yaw: world && world.players[0] ? world.players[0].yaw : null,
    pitch: world && world.players[0] ? world.players[0].pitch : null,
    stageTime: world ? world.stageTime : 0,
    phase: world ? world.phase : "",
    mfdStats: renderer.getMFDStats ? renderer.getMFDStats() : {},
    look: renderer.getCockpitLook ? renderer.getCockpitLook() : { yaw: 0, pitch: 0 },
    bullets: world ? (world.bullets || []).length : 0,
    me: world && world.players && world.players[0] ? {
      x: world.players[0].x, y: world.players[0].y, z: world.players[0].z,
      yaw: world.players[0].yaw, pitch: world.players[0].pitch,
      speed: world.players[0].speed, throttle: world.players[0].throttle,
      antiGrav: world.players[0].antiGrav,
    } : null,
  });
}
document.documentElement.addEventListener("pointerleave", () => {
  pointerOnCanvas = false;
});
function releaseStuckInputs() {
  pointerOnCanvas = false;
  disarmWeapons();
}
window.addEventListener("blur", releaseStuckInputs);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) releaseStuckInputs();
});

window.addEventListener("keydown", (e) => {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === "KeyM" && !e.repeat && (mode === "solo" || mode === "coop")) {
    nav.toggle();
  }
  if (e.code === "KeyT") voice.setTalking(true);
  if (e.code === "KeyN" && !e.repeat && !(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) toggleMusic();
  if (e.code === "KeyC" && !e.repeat && (mode === "solo" || mode === "coop")) toggleCamera();
  if (e.code === "KeyV" && !e.repeat && (mode === "solo" || mode === "coop") && !modalOpen()) toggleMouseSteer();
  if (e.code === "KeyG" && !e.repeat && (mode === "solo" || mode === "coop") && !modalOpen()) toggleGravity();
  if (e.code === "KeyH" && !e.repeat && (mode === "solo" || mode === "coop") && !modalOpen() && !(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) && window.__edgeHud && window.__edgeHud.toggleHud) window.__edgeHud.toggleHud();
  if (e.code === "Home" && cameraMode === "cockpit") applyCockpitLookDeg(0, 0);
  if (e.code === "KeyF" && !e.repeat) disarmWeapons();
  if (e.code === "Enter" && (mode === "solo" || mode === "coop")) {
    const state = mode === "solo" && world ? world : remoteState;
    if (state && state.over) returnToTitle();
  }
  audio.unlock();
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  if (e.code === "KeyT") voice.setTalking(false);
});

const CAPTURE_MODE = typeof location !== "undefined" && location.search.includes("capture=1");
// While the standalone Mars Ambush mission is open it owns the screen, so the main #game
// render loop skips simulation + rendering (0 main GPU frames) and resumes on exit.
let mainRenderPaused = false;
let mainFramesRendered = 0;
window.__vrMainFrames = () => mainFramesRendered;
window.__vrMainRenderPaused = () => mainRenderPaused;
function frame(now) {
  if (mainRenderPaused) {
    last = now;
    requestAnimationFrame(frame);
    return;
  }
  mainFramesRendered++;
  if (CAPTURE_MODE && window.__v15ManualCapture) {
    requestAnimationFrame(frame);
    return;
  }
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  attractTime += dt;
  try {
    drawFrame(dt);
  } catch (err) {
    console.error("Vanguard Rift frame failed", err);
    if (renderer.recoverFromRenderError) renderer.recoverFromRenderError(err);
  }
  requestAnimationFrame(frame);
}
if (typeof window !== "undefined") {
  window.__stepFrame = (fixedDt = 1 / 60) => {
    attractTime += fixedDt;
    drawFrame(fixedDt);
  };
}

function drawFrame(dt) {
  gpFrame = gamepad.poll();
  if ((mode === "solo" || mode === "coop") && cameraMode === "cockpit" && !modalOpen() && (gpFrame.lookX || gpFrame.lookY)) {
    applyCockpitLookDeg(cockpitLookYawDeg - gpFrame.lookX * dt * 110, cockpitLookPitchDeg - gpFrame.lookY * dt * 75);
  }

  if (mode === "title" || mode === "lobby" || mode === "beauty" || mode === "missions" || mode === "launcher") {
    renderer.drawHangar(attractTime, color, mode === "missions" || mode === "launcher" ? "title" : mode, shipClass, fit, currentLook());
  } else   if (mode === "galaxy") {
    renderer.drawHangar(attractTime, color, "title", shipClass, fit, currentLook());
  } else if (mode === "dock") {
    if (world && world.phase === "dock") if (!window.__v15SimPaused) stepWorld(world, dt);
    renderer.drawDock(dockCity || "haven", attractTime, color, shipClass, fit, 1, "dock", currentLook());
  } else if (mode === "solo" && world) {
    setInput(world, localId, currentInput());
    stepWorld(world, dt);
    const events = drainEvents(world);
    renderer.handleEvents(events, audio);
    const state = snapshot(world);
    if (state.phase === "dock" || state.phase === "cityfly") {
      dockCity = state.dockCity || dockCity;
      renderer.drawDock(dockCity, world.time, color, shipClass, fit, state.cityPass, state.phase === "dock" ? "dock" : state.cityLeg, currentLook());
      if (state.phase === "dock") {
        paintDock();
        show("dock");
      } else {
        show("play");
        mode = "solo";
        updateHud(state, localId);
      }
    } else if (state.phase === "recon") {
      renderer.drawRecon(state, localId, world.time, dt);
      show("play");
      mode = "solo";
      updateHud(state, localId);
    } else if (state.phase === "eva") {
      renderer.drawEva(state, localId, world.time, dt);
      show("play");
      mode = "solo";
      updateHud(state, localId);
    } else if (state.phase === "skim") {
      renderer.drawSkim(state, localId, world.time);
      show("play");
      mode = "solo";
      updateHud(state, localId);
    } else if (state.phase === "dyson") {
      renderer.drawDyson(state, localId, world.time, dt);
      show("play");
      mode = "solo";
      updateHud(state, localId);
    } else if (cameraMode === "interior") {
      if (keys.has("KeyA") || keys.has("ArrowLeft")) interiorWalk -= dt * 3;
      if (keys.has("KeyD") || keys.has("ArrowRight")) interiorWalk += dt * 3;
      interiorWalk = Math.max(-4, Math.min(4, interiorWalk));
      renderer.drawInterior(world.time, interiorDeck, interiorWalk);
      show("play");
      mode = "solo";
      updateHud(state, localId);
    } else {
      renderer.draw(state, localId, world.time, dt, nav.course());
      updateHud(state, localId);
    }
    if (state.missionDone && state.missionId && !world.reported) {
      world.reported = true;
      const local = loadLocalMissions();
      const hit = local.find((m) => m.id === state.missionId);
      if (hit) {
        hit.status = "solved";
        hit.callsign = callsignInput.value;
        hit.score = state.score;
        saveLocalMissions(local);
      }
      const missionId = String(state.missionId);
      if (!missionId.startsWith("local-")) {
        fetchJsonWithTimeout(`${apiBase()}/missions/complete`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ id: missionId, callsign: callsignInput.value || "Pilot", score: state.score || 0 }),
        }).finally(() => refreshMissions());
      } else {
        refreshMissions();
      }
    }
  } else if (mode === "coop") {
    inputAcc += dt;
    if (inputAcc >= 1 / 30) {
      inputAcc = 0;
      net.input(currentInput());
    }
    if (remoteState && (remoteState.phase === "dock" || remoteState.phase === "cityfly")) {
      dockCity = remoteState.dockCity || dockCity;
      renderer.drawDock(dockCity, remoteState.time || attractTime, color, shipClass, fit, remoteState.cityPass, remoteState.phase === "dock" ? "dock" : remoteState.cityLeg, currentLook());
      if (remoteState.phase === "dock") {
        paintDock();
        show("dock");
      } else updateHud(remoteState, localId);
    } else if (remoteState && remoteState.phase === "recon") {
      renderer.drawRecon(remoteState, localId, remoteState.time || attractTime, dt);
      updateHud(remoteState, localId);
    } else if (remoteState && remoteState.phase === "eva") {
      renderer.drawEva(remoteState, localId, remoteState.time || attractTime, dt);
      updateHud(remoteState, localId);
    } else if (remoteState && remoteState.phase === "skim") {
      renderer.drawSkim(remoteState, localId, remoteState.time || attractTime);
      updateHud(remoteState, localId);
    } else if (remoteState && remoteState.phase === "dyson") {
      renderer.drawDyson(remoteState, localId, remoteState.time || attractTime, dt);
      updateHud(remoteState, localId);
    } else if (remoteState && cameraMode === "interior") {
      renderer.drawInterior(remoteState.time || attractTime, interiorDeck, interiorWalk);
      updateHud(remoteState, localId);
    } else if (remoteState) {
      renderer.draw(remoteState, localId, remoteState.time || attractTime, dt);
      updateHud(remoteState, localId);
    } else renderer.drawHangar(attractTime, color, "lobby", shipClass, fit, currentLook());
  }
}

renderColors();
renderClasses();
syncMuteLabel();
syncMusicLabel();
syncAutoLabel();
syncTouchLabel();
syncVoiceLabel();
renderSlots();
refreshMissions();
show("title");

document.querySelectorAll(".city").forEach((btn) => {
  btn.addEventListener("click", () => {
    audio.ui();
    openDock(btn.dataset.city, mode === "lobby" ? "lobby" : "title");
  });
});
document.getElementById("btn-open-missions").addEventListener("click", () => {
  audio.ui();
  renderHomeMissions();
  show("launcher");
});
document.getElementById("btn-launcher-back").addEventListener("click", () => {
  audio.ui();
  show("title");
});
document.getElementById("btn-missions").addEventListener("click", () => {
  audio.ui();
  renderMissions();
  show("missions");
  refreshMissions();
});
document.getElementById("btn-mission-close").addEventListener("click", () => show(lobby ? "lobby" : "title"));
document.getElementById("mission-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const mission = {
    title: document.getElementById("mission-title").value.trim(),
    briefing: document.getElementById("mission-brief").value.trim(),
    dest: document.getElementById("mission-dest").value,
    objective: document.getElementById("mission-objective").value,
    faction: document.getElementById("mission-faction").value,
    difficulty: document.getElementById("mission-diff").value,
  };
  if (!mission.title || !mission.briefing) {
    setMissionStatus("Please enter both a mission title and briefing.");
    return;
  }
  if (lobby && net.connected) {
    net.mission(mission);
    setMissionStatus("Mission shared live with squadron");
    audio.ui();
    return;
  }
  setMissionStatus("Posting mission to shared board...");
  const saved = await fetchJsonWithTimeout(`${apiBase()}/missions`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mission, callsign: callsignInput.value || "Pilot" }),
  });
  if (saved && saved.mission) {
    missions = mergeMissions(staticMissions, [saved.mission, ...missions], loadLocalMissions());
    renderMissions();
    setMissionStatus(`Shared live across devices · "${saved.mission.title}"`);
    refreshMissions();
  } else {
    const local = loadLocalMissions();
    local.push({
      id: "local-" + Date.now(),
      ...mission,
      status: "open",
      callsign: "",
      score: 0,
      author: callsignInput.value || "Pilot",
    });
    saveLocalMissions(local);
    missions = mergeMissions(staticMissions, missions, local);
    renderMissions();
    setMissionStatus("Offline · saved locally in this browser");
  }
  audio.ui();
});
document.getElementById("btn-recharge").addEventListener("click", () => applyLocalService("recharge"));
document.getElementById("btn-repair").addEventListener("click", () => applyLocalService("repair"));
document.getElementById("btn-up-weapon").addEventListener("click", () => applyLocalService("weapon"));
document.getElementById("btn-up-missile").addEventListener("click", () => applyLocalService("missile"));
document.getElementById("btn-undock").addEventListener("click", () => {
  audio.ui();
  if (world && world.phase === "dock") {
    leaveDock(world);
    show("play");
    mode = "solo";
    return;
  }
  if (lobby && net.connected) {
    net.undock();
    show("lobby");
    return;
  }
  localId = "p1";
  world = createWorld({
    mode: "solo",
    scenario: "dock",
    dockCity: dockCity || "haven",
    startStage: dockCity === "arcadia" ? 2 : 1,
    players: [{ id: "p1", name: callsignInput.value || "Pilot", color, pattern, trailColor, shipName, shipLogo, shipClass, fit, loadout }],
  });
  leaveDock(world);
  show("play");
  mode = "solo";
});
dockBtn.addEventListener("click", () => {
  const state = mode === "solo" && world ? snapshot(world) : remoteState;
  const sector = state && state.sector;
  const galaxy = state && state.galaxy;
  const city =
    galaxy === "andromeda" ? "lumen" :
    galaxy === "whirlpool" ? "tidehaven" :
    galaxy === "sombrero" ? "halo" :
    sector === "mars" || sector === "jupiter" ? "arcadia" : "haven";
  openDock(city, mode);
});

function renderGalaxyMap() {
  const list = document.getElementById("galaxy-list");
  const worlds = document.getElementById("galaxy-worlds");
  list.innerHTML = "";
  worlds.innerHTML = "";
  for (const galaxy of GALAXIES) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = galaxy.name;
    b.className = galaxy.id === mapGalaxy ? "on" : "";
    b.addEventListener("click", () => {
      mapGalaxy = galaxy.id;
      renderGalaxyMap();
    });
    list.appendChild(b);
  }
  const galaxy = galaxyById(mapGalaxy);
  for (const worldInfo of galaxy.worlds) {
    const row = document.createElement("div");
    row.className = "galaxy-dest";
    row.dataset.dest = worldInfo.id;
    const name = document.createElement("span");
    name.textContent = worldInfo.name;
    const warp = document.createElement("button");
    warp.type = "button";
    warp.textContent = "WARP";
    warp.addEventListener("click", () => chooseWorld(worldInfo));
    const land = document.createElement("button");
    land.type = "button";
    land.className = "land-explore";
    land.textContent = "LAND & EXPLORE";
    land.addEventListener("click", () => landFromMap(worldInfo.id));
    row.append(name, warp, land);
    worlds.appendChild(row);
  }
  for (const city of galaxy.cities) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `Dock at ${city.name}`;
    b.addEventListener("click", () => openDock(city.id, galaxyFrom));
    worlds.appendChild(b);
  }
  for (const sphere of galaxy.spheres || []) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = `Warp to ${sphere.name}`;
    b.addEventListener("click", () => chooseWorld(sphere));
    worlds.appendChild(b);
  }
  const command = document.createElement("button");
  command.type = "button";
  command.textContent = "Dock at Fleet Command";
  command.addEventListener("click", () => openDock("command", galaxyFrom));
  worlds.appendChild(command);
}

function landFromMap(destId) {
  const flying = world || remoteState;
  if (!flying) {
    if (mode === "lobby") return;
    startSolo();
  }
  if (mode === "solo" && world) landAndExplore(world, destId);
  else net.landExplore(destId);
  nav.setOpen(false);
  show("play");
  mode = world ? "solo" : "coop";
}

function chooseWorld(worldInfo) {
  startDest = worldInfo.id;
  if (worldInfo.stage && worldInfo.stage <= 4) startStage = worldInfo.stage;
  paintSectors();
  if (lobby && net.connected) net.dest(worldInfo.id);
  const flying = world || remoteState;
  if (flying && (mode === "solo" || mode === "coop" || mode === "play")) {
    if (mode === "solo" && world) requestWarp(world, worldInfo.id);
    else net.warp(worldInfo.id);
    show("play");
    mode = world ? "solo" : "coop";
    return;
  }
  show(galaxyFrom === "lobby" ? "lobby" : "title");
}

function openGalaxy(from) {
  galaxyFrom = from || mode;
  renderGalaxyMap();
  show("galaxy");
}

document.getElementById("btn-warp-mission").addEventListener("click", () => {
  audio.ui();
  warpToMission();
});

document.getElementById("btn-nav").addEventListener("click", () => {
  if (mode === "solo" || mode === "coop") nav.toggle();
});
document.getElementById("btn-nav-close").addEventListener("click", () => nav.setOpen(false));
document.getElementById("btn-nav-close-2").addEventListener("click", () => nav.setOpen(false));
document.getElementById("btn-nav-clear").addEventListener("click", () => nav.clear());
const navGoBtn = document.getElementById("btn-nav-go");
if (navGoBtn) {
  navGoBtn.addEventListener("click", () => {
    const next = nav.nextStop ? nav.nextStop() : null;
    if (!next) return;
    audio.ui();
    nav.setOpen(false);
    const targetSector = next.id === "wormhole" ? "wormhole" : next.id === "wormhole_return" ? "pluto" : next.sector;
    if (mode === "solo" && world) {
      requestWarp(world, targetSector);
    } else if (net && net.warp) {
      net.warp(targetSector);
    }
  });
}
document.getElementById("btn-nav-land").addEventListener("click", () => {
  const id = nav.selected();
  if (!id) return;
  landFromMap(id);
});
document.getElementById("btn-voice").addEventListener("click", async () => {
  audio.unlock();
  if (!voice.enabled) {
    await voice.setEnabled(true);
  } else if (!voice.muted) {
    voice.setMuted(true);
  } else {
    voice.setMuted(false);
  }
  syncVoiceLabel();
  const state = flightState();
  if (voice.enabled && state && state.players) voice.syncPeers(state.players.map((player) => player.id));
});
document.getElementById("btn-music").addEventListener("click", () => {
  audio.unlock();
  toggleMusic();
});

document.getElementById("btn-touch").addEventListener("click", () => {
  const next = !touch.enabled;
  touch.setEnabled(next);
  document.body.classList.toggle("touch-on", next);
  localStorage.setItem("vr-touch", next ? "1" : "0");
  syncTouchLabel();
});

document.getElementById("btn-home").addEventListener("click", () => {
  audio.ui();
  returnToTitle();
});
document.getElementById("btn-skim").addEventListener("click", () => {
  if (!(mode === "solo" && world)) return;
  if (world.phase === "skim") endSkim(world);
  else beginSkim(world);
  audio.ui();
});
renderHomeMissions();
document.getElementById("btn-galaxy").addEventListener("click", () => openGalaxy("title"));
document.getElementById("btn-galaxy-hud").addEventListener("click", () => openGalaxy(mode));
document.getElementById("btn-galaxy-close").addEventListener("click", () => {
  if (galaxyFrom === "solo" || galaxyFrom === "coop" || galaxyFrom === "play") {
    show("play");
    mode = world ? "solo" : "coop";
  } else show(galaxyFrom === "lobby" ? "lobby" : "title");
});
document.getElementById("btn-recon").addEventListener("click", () => {
  if (mode === "solo" && world) beginRecon(world);
  else net.recon();
});
document.getElementById("btn-liftoff").addEventListener("click", () => {
  if (mode === "solo" && world) liftOff(world);
  else net.liftoff();
});
document.getElementById("btn-land").addEventListener("click", () => {
  if (mode === "solo" && world) beginLand(world);
  else net.land();
});
document.getElementById("btn-board").addEventListener("click", () => {
  if (mode === "solo" && world) requestBoard(world, localId);
  else net.board();
});
document.getElementById("btn-codex").addEventListener("click", openCodex);
document.getElementById("btn-codex-title").addEventListener("click", openCodex);
document.getElementById("btn-codex-close").addEventListener("click", () => document.getElementById("codex-screen").classList.add("hidden"));
document.getElementById("btn-save-knowledge").addEventListener("click", saveProgressFile);
document.getElementById("btn-load-knowledge").addEventListener("click", () => document.getElementById("knowledge-file").click());
document.getElementById("knowledge-file").addEventListener("change", (ev) => {
  const file = ev.target.files && ev.target.files[0];
  if (file) loadProgressFile(file);
  ev.target.value = "";
});
document.getElementById("btn-facts").addEventListener("click", () => {
  factsOn = !factsOn;
});
document.getElementById("btn-flyover").addEventListener("click", () => {
  const state = world || remoteState;
  if (!state) return;
  if (state.phase === "flyover") {
    if (world) endFlyover(world);
    else net.flyover("");
    return;
  }
  const body = (bodiesForSector(state.sector)[1] || bodiesForSector(state.sector)[0] || "moon");
  if (world) beginFlyover(world, body);
  else net.flyover(body);
});
document.getElementById("btn-maintain").addEventListener("click", () => {
  document.getElementById("maint-panel").classList.toggle("hidden");
});
document.getElementById("maint-panel").addEventListener("click", (e) => {
  const task = e.target && e.target.dataset ? e.target.dataset.task : "";
  if (!task) return;
  if (world) applyMaintenance(world, localId, task);
  else net.maintain(task);
});
document.getElementById("btn-restart").addEventListener("click", () => {
  document.getElementById("debrief-screen").classList.add("hidden");
  startSolo("");
});
const deckBar = document.getElementById("deck-bar");
deckBar.innerHTML = DECKS.map((deck) => `<button type="button" data-deck="${deck.id}">${deck.name}</button>`).join("");
deckBar.addEventListener("click", (e) => {
  const id = e.target && e.target.dataset ? e.target.dataset.deck : "";
  if (!id) return;
  interiorDeck = id;
  interiorWalk = 0;
});
document.getElementById("body-labels").addEventListener("click", (e) => {
  const id = e.target && e.target.dataset ? e.target.dataset.body : "";
  if (!id) return;
  if (world) beginFlyover(world, id);
  else net.flyover(id);
});
const scanBtn = document.getElementById("btn-scan");
scanBtn.addEventListener("pointerdown", () => { scanHeld = true; });
scanBtn.addEventListener("pointerup", () => { scanHeld = false; });
scanBtn.addEventListener("click", () => { scanHeld = true; setTimeout(() => { scanHeld = false; }, 500); });
document.getElementById("btn-blueprint").addEventListener("click", () => applyLocalService("blueprint"));
document.getElementById("btn-intel").addEventListener("click", () => applyLocalService("intel"));
document.getElementById("btn-command").addEventListener("click", () => openDock("command", mode));
document.getElementById("btn-command-title").addEventListener("click", () => openDock("command", "title"));
document.getElementById("btn-dyson").addEventListener("click", () => {
  if (mode === "solo" && world) enterDyson(world);
  else net.dyson();
});
requestAnimationFrame(frame);

const params = new URLSearchParams(location.search);
const capture = params.get("capture");
if (params.get("room")) document.getElementById("btn-friends").click();
if (capture === "combat" || capture === "chaos" || capture === "boss" || capture === "mars" || capture === "warp") {
  startSolo(capture);
}
camBtn.addEventListener("click", () => {
  toggleCamera();
  audio.ui();
});
syncCamLabel();
syncMouseSteerLabel();
document.getElementById("btn-mouse-steer").addEventListener("click", () => {
  toggleMouseSteer();
  audio.ui();
});
renderer.setQuality(quality);
syncQualityLabel();
document.getElementById("btn-quality").addEventListener("click", () => {
  toggleQuality();
  audio.ui();
});
document.getElementById("btn-quality-hud").addEventListener("click", () => {
  toggleQuality();
  audio.ui();
});
document.getElementById("btn-menu").addEventListener("click", () => {
  audio.ui();
  returnToTitle();
});

if (capture === "beauty") {
  show("title");
  titleScreen.classList.add("hidden");
  mode = "beauty";
}
if (capture === "bird") {
  cameraMode = "bird";
  syncCamLabel();
  startSolo("combat");
}
if (capture === "dock") {
  openDock("haven", "title");
}
if (capture === "command") {
  openDock("command", "title");
  if (world) {
    world.cityPass = 0.55;
    world.phase = "cityfly";
    world.cityLeg = "in";
  }
}
if (capture === "cityfly") {
  openDock("haven", "title");
  if (world) {
    world.phase = "cityfly";
    world.cityLeg = "in";
    world.cityPass = 0.62;
  }
}
if (capture === "alien") {
  startSolo("alien");
}
if (capture === "missions") {
  show("missions");
  refreshMissions();
}
if (capture === "galaxy") {
  openGalaxy("title");
}
if (capture === "recon") {
  startSolo("combat");
  setTimeout(() => {
    if (world) {
      world.phase = "stage";
      beginRecon(world);
      world.reconAlt = 0.18;
    }
  }, 400);
}
if (capture === "andromeda") {
  startDest = "veyra";
  startSolo("");
}
if (capture === "sphere") {
  startDest = "vesper";
  startSolo("");
  setTimeout(() => {
    if (!world) return;
    world.phase = "stage";
  }, 200);
}
if (capture === "dyson") {
  startDest = "vesper";
  startSolo("");
  setTimeout(() => {
    if (!world) return;
    world.phase = "stage";
    enterDyson(world);
    world.dysonPass = 0.45;
  }, 300);
}
if (capture === "lobby") {
  document.getElementById("btn-friends").click();
  setTimeout(() => document.getElementById("btn-create").click(), 400);
}
if (capture === "cockpit") {
  startSolo("");
  cameraMode = "cockpit";
  syncCamLabel();
}
if (capture === "interior") {
  startSolo("");
  setTimeout(() => {
    cameraMode = "interior";
    interiorDeck = "science";
    syncCamLabel();
  }, 500);
}
if (capture === "label") {
  startSolo("");
}
if (capture === "refuel") {
  startSolo("");
  setTimeout(() => {
    if (!world) return;
    world.phase = "stage";
    const station = world.stations[0];
    if (station) {
      station.x = 4.2;
      station.y = 1.1;
      station.z = world.z + 18;
      station.used = false;
    }
    world.banner = "REFUEL STATION";
    world.bannerTimer = 8;
  }, 900);
}
if (capture === "upkeep") {
  startSolo("");
  setTimeout(() => {
    if (!world) return;
    world.phase = "stage";
    world.wear = 28;
    world.upkeep = 0.64;
    world.banner = "DEBRIS FIELD  ·  HULL UPKEEP RISING";
    world.bannerTimer = 8;
    document.getElementById("maint-panel").classList.remove("hidden");
  }, 900);
}
if (capture === "relativity") {
  startSolo("");
  setTimeout(() => {
    if (!world) return;
    world.phase = "stage";
    for (const p of world.players) p.power = 100;
    requestWarp(world, "veyra");
    world.warpT = 0.62;
    world.time = 18.4;
    world.shipTime = 14.6;
    world.warpSpeed = "1.08 c";
  }, 700);
}
if (capture === "rocks") {
  startSolo("");
  setInterval(() => {
    if (!world) return;
    world.phase = "stage";
    let rock = world.hazards.find((h) => h.kind === "asteroid" || h.kind === "meteor" || h.kind === "debris" || h.kind === "comet");
    if (!rock) {
      rock = { id: 9001, kind: "asteroid", x: 0, y: 0, z: world.z + 12, r: 4.6, spin: 0.4, spinV: 0.2, vx: 0, vy: 0, hit: false };
      world.hazards.push(rock);
    }
    rock.kind = "asteroid";
    rock.x = -1.6;
    rock.y = 0.15;
    rock.z = world.z + 12;
    rock.r = 4.8;
    rock.hit = false;
  }, 50);
}
if (capture === "dread") {
  startDest = "veyra";
  startSolo("boss");
}

window.Vanguard = {
  startSolo,
  getMode: () => mode,
  getLobby: () => lobby,
  getState: () => (mode === "solo" && world ? snapshot(world) : remoteState),
  tick: (steps = 1) => {
    if (mode !== "solo" || !world) return null;
    const n = Math.max(1, Math.min(240, steps | 0));
    for (let i = 0; i < n; i++) {
      setInput(world, localId, currentInput());
      stepWorld(world, 0.05);
    }
    const state = snapshot(world);
    updateHud(state, localId);
    return state;
  },
  setEvaShot: (mode) => renderer.setEvaShot && renderer.setEvaShot(mode),
  inspectEva: () => (renderer.inspectEva ? renderer.inspectEva() : null),
  projectLocal: () => {
    const state = mode === "solo" && world ? snapshot(world) : remoteState;
    const me = state && (state.players || []).find((player) => player.id === localId);
    if (!me || !renderer.projectPoint) return null;
    return {
      ship: renderer.projectPoint(me.x, me.y, me.z),
      park: renderer.projectPoint(state.parkX || 0, 0.85, state.parkZ || state.z || 0),
      aim: renderer.projectPoint(me.x - (me.aimX || 0) * 7, me.y + (me.aimY || 0) * 4.5, (state.z || 0) + 28),
      bank: me.bank || 0,
      x: me.x,
      aimX: me.aimX || 0,
      camera: renderer.getCameraMode ? renderer.getCameraMode() : cameraMode,
    };
  },
  openNav: () => nav.setOpen(true),
  plotCourse: (id) => nav.plot(id),
  selectNav: (id) => nav.select(id),
  getCourse: () => nav.course(),
  audioState: () => audio.inspect(),
  setTouch: (on) => {
    touch.setEnabled(!!on);
    document.body.classList.toggle("touch-on", !!on);
    localStorage.setItem("vr-touch", on ? "1" : "0");
    syncTouchLabel();
  },
  createRoom: async () => {
    show("lobby");
    await ensureNet();
    net.create(callsignInput.value, color, shipClass, fit, currentLook());
  },
};


if (typeof window !== "undefined") {
  window.__v15OrbitDebug = {
    getWorld() { return world; },
    gotoSector(sec) {
      if (!world) return false;
      const d = DESTINATIONS[sec];
      if (!d) return false;
      world.sector = d.sector;
      world.galaxy = d.galaxy;
      world.palette = d.palette;
      world.phase = "stage";
      world.phaseTimer = 0;
      applySectorFreeFlight(world, d.sector);
      world.enemies = [];
      world.hazards = [];
      world.boss = null;
      world.banner = "";
      world.bannerTimer = 0;
      world.wormholeCooldown = 0;
      for (const pl of world.players) {
        pl.x = 0; pl.y = 0; pl.z = 0; pl.yaw = 0; pl.pitch = 0; pl.throttle = 0.45; pl.speed = 18; pl.braking = false;
      }
      return true;
    },
    getState() {
      if (!world) return null;
      const p = world.players.find((pl) => pl.id === localId) || world.players[0];
      if (!p) return null;
      const bodies = (ORBIT_LAYOUTS[world.sector || "earth"] || []).map((b) => {
        const dx = p.x - b.pos[0], dy = p.y - b.pos[1], dz = (p.z || 0) - b.pos[2];
        const dist = Math.hypot(dx, dy, dz);
        return {
          id: b.id, x: b.pos[0], y: b.pos[1], z: b.pos[2], radius: b.scale,
          dist: Number(dist.toFixed(2)), clearanceRatio: Number((dist / b.scale).toFixed(3)),
          angleRad: Number(Math.atan2(dx, dz).toFixed(4)),
        };
      });
      return {
        phase: world.phase, sector: world.sector,
        x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)), z: Number((p.z || 0).toFixed(2)),
        yaw: Number((p.yaw || 0).toFixed(4)), pitch: Number((p.pitch || 0).toFixed(4)),
        throttle: Number((p.throttle == null ? 0.42 : p.throttle).toFixed(3)),
        speed: Number((p.speed || 0).toFixed(2)), braking: !!p.braking, bodies,
      };
    },
    setShipPose({ x, y, z, yaw, pitch, bank, throttle, speed, boosting, braking }) {
      if (!world) return false;
      const p = world.players.find((pl) => pl.id === localId) || world.players[0];
      if (!p) return false;
      if (x != null) p.x = x;
      if (y != null) p.y = y;
      if (z != null) { p.z = z; world.z = z; }
      if (yaw != null) p.yaw = yaw;
      if (pitch != null) p.pitch = pitch;
      if (bank != null) p.bank = bank;
      if (throttle != null) p.throttle = throttle;
      if (speed != null) p.speed = speed;
      if (boosting != null) p.boosting = boosting;
      if (braking != null) p.braking = braking;
      world.efficiency = 100; world.wear = 0; world.over = false;
      return true;
    },
    setSector(sector) {
      if (!world) return false;
      world.sector = sector; world.phase = "stage";
      const p = world.players.find((pl) => pl.id === localId) || world.players[0];
      if (p) { p.x = 0; p.y = 0; p.z = 0; p.yaw = 0; p.pitch = 0; p.throttle = 0.42; world.z = 0; }
      return true;
    },
    pauseSim(flag) { window.__v15SimPaused = !!flag; },
    renderNow(dt = 1 / 30) {
      if (!world) return;
      const snap = snapshot(world);
      renderer.draw(snap, localId, dt);
      paintBodyLabels(snap);
      updateHud(snap, localId);
    },
  };
}

import { initEdgeHud } from "./edgehud.js";
initEdgeHud();


// ---------------------------------------------------------------------------
// Free mission: "Assassin Ambush — Mars" (standalone Three.js mission module)
// Loaded on demand so the main game bundle stays unchanged until it is launched.
// ---------------------------------------------------------------------------
let marsAmbushMission = null;
let marsAmbushLoading = false;
// Mobile/iOS: shrink the hidden main canvas backing store (and free its shadow map) while Mars is open,
// so two large WebGL backbuffers + shadow maps never sit in iOS GPU memory at the same time.
let mainCanvasSaved = null;
function vrIsMobileGpuDevice() {
  if (VR_IOS) return true;
  const ua = navigator.userAgent || "";
  if (/Android|Mobile|Silk|Kindle/i.test(ua)) return true;
  return (navigator.maxTouchPoints || 0) > 0 && Math.min(window.innerWidth || 1280, window.innerHeight || 720) <= 900;
}
function suspendMainRenderForMars() {
  mainRenderPaused = true;
  const game = document.getElementById("game");
  if (!game) return;
  game.style.visibility = "hidden";
  if (vrIsMobileGpuDevice() && !mainCanvasSaved) {
    mainCanvasSaved = { w: game.width, h: game.height };
    try { if (renderer.releaseShadowMapForSuspend) renderer.releaseShadowMapForSuspend(); } catch {}
    game.width = 1;
    game.height = 1;
  }
}
function resumeMainRenderAfterMars() {
  const game = document.getElementById("game");
  if (game) {
    if (mainCanvasSaved) {
      game.width = mainCanvasSaved.w;
      game.height = mainCanvasSaved.h;
      mainCanvasSaved = null;
      try { renderer.setQuality(quality); } catch {}
    }
    game.style.visibility = "";
  }
  mainRenderPaused = false;
  last = performance.now();
}
window.__vrPauseMainRender = (paused) => { if (paused) suspendMainRenderForMars(); else resumeMainRenderAfterMars(); };

async function launchMarsAmbush() {
  if (marsAmbushMission || marsAmbushLoading) return;
  marsAmbushLoading = true;
  narrator.onMarsAmbush();
  suspendMainRenderForMars();
  const root = document.getElementById("mars-ambush-root");
  try {
    audio.unlock();
  } catch {}
  root.classList.remove("hidden");
  root.innerHTML = '<div class="mars-ambush-loading">LOADING ASSASSIN AMBUSH — MARS…</div>';
  document.body.classList.add("mars-ambush-active");
  try {
    const mod = await import("./mars_ambush.js");
    root.innerHTML = "";
    marsAmbushMission = await mod.createMarsAmbushMission({
      container: root,
      assetBase: (() => {
        // Resolve against the site folder so it works at / locally and at /vanguard-rift/ on GitHub Pages
        const u = new URL(document.baseURI);
        const dir = u.pathname.endsWith("/") ? u.pathname : u.pathname.replace(/[^/]*$/, "");
        return u.origin + dir + "assets/";
      })(),
      showMenu: false,
      onExit: () => exitMarsAmbush(),
    });
    window.__marsAmbush = marsAmbushMission;
  } catch (err) {
    console.error("Assassin Ambush — Mars failed to start", err);
    root.innerHTML = '<div class="mars-ambush-loading">Could not load Assassin Ambush — Mars.<br><button type="button" id="mars-ambush-fail-back">Return to Vanguard Rift</button></div>';
    const b = document.getElementById("mars-ambush-fail-back");
    if (b) b.addEventListener("click", () => exitMarsAmbush());
  } finally {
    marsAmbushLoading = false;
  }
}
function exitMarsAmbush() {
  const root = document.getElementById("mars-ambush-root");
  if (marsAmbushMission) {
    try { marsAmbushMission.dispose(); } catch (err) { console.warn(err); }
  }
  marsAmbushMission = null;
  window.__marsAmbush = null;
  if (root) {
    root.innerHTML = "";
    root.classList.add("hidden");
  }
  document.body.classList.remove("mars-ambush-active");
  mode = "title";
  show("title");
  resumeMainRenderAfterMars();
}
{
  const btn = document.getElementById("btn-mars-ambush");
  if (btn) btn.addEventListener("click", () => { audio.ui(); launchMarsAmbush(); });
}
window.__launchMarsAmbush = launchMarsAmbush;
