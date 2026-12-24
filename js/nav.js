/** In-flight navigation map, corner radar, and plotted courses. */

import { GALAXIES } from "./galaxies.js";
import { CITIES } from "./cities.js";
import { SOLAR_BODIES, SECTOR_BODIES } from "./solar.js";
import { ORBIT_LAYOUTS, WORMHOLE_PORTALS } from "./orbit-layouts.js";

const SECTOR_OF = {
  mercury: "mercury",
  venus: "venus",
  earth: "earth",
  moon: "earth",
  mars: "mars",
  phobos: "mars",
  deimos: "mars",
  jupiter: "jupiter",
  io: "jupiter",
  europa: "jupiter",
  ganymede: "jupiter",
  callisto: "jupiter",
  saturn: "saturn",
  titan: "saturn",
  enceladus: "saturn",
  uranus: "uranus",
  titania: "uranus",
  miranda: "uranus",
  neptune: "neptune",
  triton: "neptune",
  pluto: "pluto",
  charon: "pluto",
  wormhole: "wormhole",
  wormhole_return: "veyra",
  haven: "earth",
  arcadia: "mars",
  veyra: "veyra",
  nyx: "nyx",
  lumen: "veyra",
  vesper: "vesper",
  ravel: "ravel",
  eddy: "eddy",
  tidehaven: "ravel",
  nacre: "nacre",
  cinder: "cinder",
  brim: "brim",
  halo: "cinder",
  ember: "ember",
  command: "earth",
};

function node(id, name, kind, galaxy, x, y, lx = 10, ly = -8) {
  return { id, name, kind, galaxy, x, y, lx, ly, sector: SECTOR_OF[id] || id };
}

export const NAV_NODES = [
  node("mercury", "Mercury", "planet", "milkyway", 0.12, 0.42),
  node("venus", "Venus", "planet", "milkyway", 0.2, 0.58),
  node("earth", "Earth", "planet", "milkyway", 0.3, 0.4),
  node("moon", "Moon", "moon", "milkyway", 0.34, 0.3),
  node("haven", "Haven One", "city", "milkyway", 0.36, 0.52),
  node("command", "Fleet Command", "city", "milkyway", 0.28, 0.62),
  node("mars", "Mars", "planet", "milkyway", 0.46, 0.46),
  node("phobos", "Phobos", "moon", "milkyway", 0.49, 0.36),
  node("deimos", "Deimos", "moon", "milkyway", 0.51, 0.42),
  node("arcadia", "Arcadia", "city", "milkyway", 0.54, 0.58),
  node("jupiter", "Jupiter", "planet", "milkyway", 0.64, 0.4),
  node("io", "Io", "moon", "milkyway", 0.61, 0.3),
  node("europa", "Europa", "moon", "milkyway", 0.67, 0.28),
  node("ganymede", "Ganymede", "moon", "milkyway", 0.7, 0.34),
  node("callisto", "Callisto", "moon", "milkyway", 0.72, 0.48),
  node("saturn", "Saturn", "planet", "milkyway", 0.8, 0.5),
  node("titan", "Titan", "moon", "milkyway", 0.84, 0.38),
  node("enceladus", "Enceladus", "moon", "milkyway", 0.77, 0.62),
  node("uranus", "Uranus", "planet", "milkyway", 0.84, 0.30, -52, -10),
  node("titania", "Titania", "moon", "milkyway", 0.82, 0.16, -46, -6),
  node("miranda", "Miranda", "moon", "milkyway", 0.90, 0.19, 10, -4),
  node("neptune", "Neptune", "planet", "milkyway", 0.90, 0.47, 12, -8),
  node("triton", "Triton", "moon", "milkyway", 0.94, 0.36, -44, -8),
  node("pluto", "Pluto", "planet", "milkyway", 0.86, 0.68, -42, -6),
  node("charon", "Charon", "moon", "milkyway", 0.82, 0.80, -48, 4),
  node("wormhole", "Wormhole -> Andromeda", "wormhole", "milkyway", 0.93, 0.84, -148, 22),
  node("veyra", "Veyra", "planet", "andromeda", 0.28, 0.38),
  node("nyx", "Nyx", "planet", "andromeda", 0.48, 0.52),
  node("lumen", "Lumen", "city", "andromeda", 0.38, 0.66),
  node("vesper", "Vesper Sphere", "dyson", "andromeda", 0.68, 0.4),
  node("wormhole_return", "Wormhole -> Solar System", "wormhole", "andromeda", 0.84, 0.76),
  node("ravel", "Ravel", "planet", "whirlpool", 0.3, 0.4),
  node("eddy", "Eddy", "planet", "whirlpool", 0.5, 0.56),
  node("tidehaven", "Tidehaven", "city", "whirlpool", 0.4, 0.68),
  node("nacre", "Nacre Sphere", "dyson", "whirlpool", 0.7, 0.38),
  node("cinder", "Cinder", "planet", "sombrero", 0.32, 0.42),
  node("brim", "Brim", "planet", "sombrero", 0.52, 0.56),
  node("halo", "Halo", "city", "sombrero", 0.42, 0.68),
  node("ember", "Ember Sphere", "dyson", "sombrero", 0.72, 0.4),
];

const NODE_BY_ID = Object.fromEntries(NAV_NODES.map((item) => [item.id, item]));

export function navNode(id) {
  return NODE_BY_ID[id] || null;
}

function sectorNode(state) {
  const sector = (state && state.sector) || "earth";
  return NODE_BY_ID[sector] || NODE_BY_ID.earth;
}

function arrivedAt(state, stop) {
  if (!state || !stop) return false;
  if (state.phase === "warp") return false;
  if (stop.kind === "city") {
    if (stop.id === "command") return state.dockCity === "command" && (state.phase === "dock" || state.phase === "cityfly");
    return state.dockCity === stop.id && (state.phase === "dock" || state.phase === "cityfly");
  }
  if (stop.kind === "dyson") return state.sector === stop.id && (state.phase === "dyson" || state.insideDyson || state.phase === "stage" || state.phase === "briefing");
  if ((state.phase === "recon" || state.phase === "eva") && (state.reconWorld === stop.id || state.flyBody === stop.id)) return true;
  return state.sector === stop.sector;
}

function stopDistance(state, me, stop) {
  if (!state || !stop) return 0;
  const here = sectorNode(state);
  const lateral = me ? Math.hypot(me.x || 0, me.y || 0) : 0;
  if (state.sector === stop.sector || (stop.kind === "city" && state.dockCity === stop.id)) {
    const remain = Math.max(0.04, 1 - (state.progress || 0));
    return Math.round(remain * 3600 + lateral * 18);
  }
  const dx = stop.x - here.x;
  const dy = stop.y - here.y;
  return Math.round(4200 + Math.hypot(dx, dy) * 18000 + lateral * 18);
}

function headingLabel(state, me, stop, projected) {
  if (projected && projected.visible) {
    const dx = projected.x - 640;
    const dy = 360 - projected.y;
    const deg = (Math.atan2(dx, dy) * 180) / Math.PI;
    return Math.round((deg + 360) % 360);
  }
  const here = sectorNode(state);
  const dx = stop.x - here.x + ((me && me.x) || 0) * 0.002;
  const dy = here.y - stop.y;
  return Math.round(((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360);
}

function dangerHere(state) {
  if (!state) return false;
  return !!((state.enemies && state.enemies.length) || (state.hazards && state.hazards.length) || state.boss);
}

export function createNav() {
  const screen = document.getElementById("nav-screen");
  const canvas = document.getElementById("nav-map");
  const radar = document.getElementById("radar");
  const courseEl = document.getElementById("nav-course");
  const statusEl = document.getElementById("nav-status");
  const marker = document.getElementById("waypoint-marker");
  const readout = document.getElementById("waypoint-readout");
  const galaxyBar = document.getElementById("nav-galaxies");
  let open = false;
  let galaxy = "milkyway";
  let course = [];
  let selected = "";
  let lastState = null;
  let lastLocal = null;
  const landBtn = document.getElementById("btn-nav-land");
  const goBtn = document.getElementById("btn-nav-go");

  function legMetrics(fromNode, toNode) {
    if (!fromNode || !toNode) return { label: "0 km", sec: 0 };
    if (toNode.kind === "wormhole" || fromNode.galaxy !== toNode.galaxy) {
      return { label: "2.5M ly (Wormhole)", sec: 42 };
    }
    const d = Math.hypot((toNode.x || 0) - (fromNode.x || 0), (toNode.y || 0) - (fromNode.y || 0));
    if (fromNode.sector === toNode.sector) {
      const km = Math.max(380, Math.round(d * 24000));
      return { label: km.toLocaleString("en-US") + " km", sec: Math.max(8, Math.round(km / 180)) };
    }
    const mkm = Math.max(45, Math.round(d * 5800));
    const sec = Math.max(12, Math.round(d * 115));
    const label = mkm >= 1000 ? (mkm / 1000).toFixed(2) + " B km" : mkm + " M km";
    return { label, sec };
  }

  function fmtEta(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.max(0, Math.round(sec % 60));
    return m + ":" + String(s).padStart(2, "0");
  }

  function paintLandButton() {
    if (!landBtn) return;
    const item = NODE_BY_ID[selected];
    const landable = !!(item && (item.kind === "planet" || item.kind === "moon"));
    landBtn.classList.toggle("hidden", !landable);
    landBtn.textContent = landable ? `LAND & EXPLORE · ${item.name.toUpperCase()}` : "LAND & EXPLORE";
  }

  function nodesFor(galaxyId) {
    return NAV_NODES.filter((item) => item.galaxy === galaxyId);
  }

  function paintGalaxies() {
    if (!galaxyBar) return;
    galaxyBar.innerHTML = "";
    for (const item of GALAXIES) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.short;
      button.classList.toggle("on", item.id === galaxy);
      button.addEventListener("click", () => {
        galaxy = item.id;
        paintGalaxies();
        drawMap(lastState, lastLocal);
      });
      galaxyBar.appendChild(button);
    }
  }

  function paintCourse() {
    if (goBtn) {
      goBtn.classList.toggle("hidden", course.length === 0);
      const first = NODE_BY_ID[course[0]];
      goBtn.textContent = first ? `WARP TO ${first.name.toUpperCase()}` : "WARP TO NEXT STOP";
    }
    if (!courseEl) return;
    if (!course.length) {
      courseEl.textContent = "No route plotted. Click any planet, moon, station, or the Wormhole to build a multi-stop route.";
      return;
    }
    let prev = sectorNode(lastState);
    let totalSec = 0;
    const parts = course.map((id, index) => {
      const item = NODE_BY_ID[id];
      const m = legMetrics(prev, item);
      totalSec += m.sec;
      prev = item || prev;
      return `${index + 1}. ${(item && item.name) || id} (${m.label} · ETA ${fmtEta(m.sec)})`;
    });
    courseEl.textContent = parts.join("  ->  ") + `   |   TOTAL ETA ${fmtEta(totalSec)}`;
  }

  function mapPoint(item, width, height) {
    return { x: 36 + item.x * (width - 72), y: 28 + item.y * (height - 56) };
  }

  function hitNode(px, py) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = ((px - rect.left) / rect.width) * canvas.width;
    const y = ((py - rect.top) / rect.height) * canvas.height;
    let best = null;
    let bestD = 22;
    for (const item of nodesFor(galaxy)) {
      const point = mapPoint(item, canvas.width, canvas.height);
      const dist = Math.hypot(point.x - x, point.y - y);
      if (dist < bestD) {
        best = item;
        bestD = dist;
      }
    }
    return best;
  }

  function drawMap(state, localId) {
    if (!canvas) return;
    const g = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    g.clearRect(0, 0, width, height);
    g.fillStyle = "#04101c";
    g.fillRect(0, 0, width, height);
    g.strokeStyle = "rgba(92, 240, 255, 0.12)";
    for (let x = 36; x < width; x += 48) {
      g.beginPath();
      g.moveTo(x, 20);
      g.lineTo(x, height - 20);
      g.stroke();
    }
    if (galaxy === "milkyway") {
      g.fillStyle = "#ffe08a";
      g.beginPath();
      g.arc(28, height * 0.48, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffe08a";
      g.font = "12px Rajdhani, sans-serif";
      g.fillText("SUN", 16, height * 0.48 + 24);
    }

    const plotted = course.map((id) => NODE_BY_ID[id]).filter((item) => item && item.galaxy === galaxy);
    if (plotted.length) {
      const origin = sectorNode(state);
      const chain = origin && origin.galaxy === galaxy && origin.id !== plotted[0].id ? [origin, ...plotted] : plotted;
      g.save();
      g.strokeStyle = "#5cf0ff";
      g.shadowColor = "#5cf0ff";
      g.shadowBlur = 18;
      g.lineWidth = 3.2;
      g.setLineDash([10, 6]);
      g.lineDashOffset = -(performance.now() * 0.04) % 32;
      g.beginPath();
      chain.forEach((item, index) => {
        const point = mapPoint(item, width, height);
        if (index === 0) g.moveTo(point.x, point.y);
        else g.lineTo(point.x, point.y);
      });
      g.stroke();
      g.setLineDash([]);
      g.shadowBlur = 0;
      g.font = "11px Rajdhani, sans-serif";
      for (let i = 0; i < chain.length - 1; i++) {
        const p1 = mapPoint(chain[i], width, height);
        const p2 = mapPoint(chain[i + 1], width, height);
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5 - 6;
        const m = legMetrics(chain[i], chain[i + 1]);
        g.fillStyle = "rgba(4, 16, 28, 0.85)";
        g.fillRect(mx - 34, my - 11, 68, 14);
        g.fillStyle = "#ffe08a";
        g.fillText(m.label, mx - 30, my);
      }
      g.restore();
    }

    const missionDest = state && state.missionDest;
    for (const item of nodesFor(galaxy)) {
      const point = mapPoint(item, width, height);
      const current = state && (state.sector === item.sector || state.dockCity === item.id || state.reconWorld === item.id);
      if (dangerHere(state) && current) {
        g.strokeStyle = "rgba(255, 90, 70, 0.9)";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(point.x, point.y, 16, 0, Math.PI * 2);
        g.stroke();
      }
      if (missionDest && (missionDest === item.id || missionDest === item.sector)) {
        g.strokeStyle = "#ffe08a";
        g.lineWidth = 2;
        g.strokeRect(point.x - 11, point.y - 11, 22, 22);
      }
      if (item.kind === "wormhole") {
        g.save();
        g.strokeStyle = "#b37dff";
        g.shadowColor = "#7c4dff";
        g.shadowBlur = 14;
        g.lineWidth = 2.4;
        g.beginPath();
        g.arc(point.x, point.y, 10, 0, Math.PI * 2);
        g.stroke();
        g.strokeStyle = "#5cf0ff";
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(point.x, point.y, 6, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "#120626";
        g.beginPath();
        g.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
        g.fill();
        g.restore();
      } else {
        g.fillStyle = item.kind === "city" ? "#ffe2a8" : item.kind === "dyson" ? "#ffb347" : item.kind === "moon" ? "#c5d4e8" : "#9ad8ff";
        g.beginPath();
        g.arc(point.x, point.y, item.kind === "moon" ? 4 : 7, 0, Math.PI * 2);
        g.fill();
      }
      const stopIdx = course.indexOf(item.id);
      if (stopIdx >= 0) {
        g.fillStyle = "#ffe08a";
        g.font = "bold 11px Rajdhani, sans-serif";
        g.fillText(String(stopIdx + 1), point.x - 16, point.y + 4);
      }
      if (course.includes(item.id)) {
        g.strokeStyle = "#5cf0ff";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(point.x, point.y, 12, 0, Math.PI * 2);
        g.stroke();
      }
      if (selected === item.id) {
        g.strokeStyle = "#ffe08a";
        g.lineWidth = 2;
        g.beginPath();
        g.arc(point.x, point.y, 15, 0, Math.PI * 2);
        g.stroke();
      }
      g.font = item.kind === "planet" || item.kind === "wormhole" ? "bold 12px Rajdhani, sans-serif" : "11px Rajdhani, sans-serif";
      const tx = point.x + (item.lx != null ? item.lx : 10);
      const ty = point.y + (item.ly != null ? item.ly : -8);
      const tw = g.measureText(item.name).width;
      g.fillStyle = "rgba(4, 14, 26, 0.72)";
      g.fillRect(tx - 3, ty - 11, tw + 6, 14);
      g.fillStyle = item.kind === "wormhole" ? "#d8b4ff" : current ? "#ffffff" : "#dff0ff";
      g.fillText(item.name, tx, ty);
    }

    if (state && state.players) {
      const anchor = sectorNode(state);
      if (anchor.galaxy === galaxy) {
        for (const player of state.players) {
          const point = mapPoint(anchor, width, height);
          const px = point.x - (player.x || 0) * 1.4;
          const py = point.y - (player.y || 0) * 1.4;
          g.fillStyle = player.id === localId ? "#7dffc4" : "#ff8ad8";
          g.beginPath();
          g.moveTo(px, py - 7);
          g.lineTo(px + 5, py + 5);
          g.lineTo(px - 5, py + 5);
          g.closePath();
          g.fill();
        }
      }
    }
  }

  function drawRadar(state, localId) {
    if (!radar) return;
    const g = radar.getContext("2d");
    const size = radar.width;
    const mid = size / 2;
    g.clearRect(0, 0, size, size);
    g.fillStyle = "rgba(4, 12, 22, 0.82)";
    g.beginPath();
    g.arc(mid, mid, mid - 2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(92, 240, 255, 0.45)";
    g.lineWidth = 1;
    g.beginPath();
    g.arc(mid, mid, mid - 3, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(mid, mid, mid * 0.55, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "rgba(92, 240, 255, 0.2)";
    g.beginPath();
    g.moveTo(mid, 6);
    g.lineTo(mid, size - 6);
    g.moveTo(6, mid);
    g.lineTo(size - 6, mid);
    g.stroke();
    if (!state) return;
    const me = (state.players || []).find((player) => player.id === localId) || (state.players || [])[0];
    const ox = me ? me.x : 0;
    const oy = me ? me.y : 0;
    const oz = state.z || 0;
    const plot = (x, y, z, color, radius) => {
      const px = mid - (x - ox) * 4.2;
      const py = mid - (z - oz) * 1.15 - (y - oy) * 1.6;
      if (Math.hypot(px - mid, py - mid) > mid - 6) return;
      g.fillStyle = color;
      g.beginPath();
      g.arc(px, py, radius, 0, Math.PI * 2);
      g.fill();
    };
    for (const hazard of state.hazards || []) plot(hazard.x, hazard.y, hazard.z, "#ffb347", 2.4);
    for (const enemy of state.enemies || []) plot(enemy.x, enemy.y, enemy.z, "#ff6b4a", 2.6);
    if (state.boss) plot(state.boss.x, state.boss.y, state.boss.z, "#ff4fd8", 4);
    for (const repair of state.repairs || []) if (!repair.done) plot(repair.x, repair.y, repair.z, "#ffe08a", 2.2);
    for (const player of state.players || []) {
      if (player.id === (me && me.id)) continue;
      plot(player.x, player.y, player.z || oz, "#ff8ad8", 3);
    }
    g.fillStyle = "#7dffc4";
    g.beginPath();
    g.moveTo(mid, mid - 6);
    g.lineTo(mid + 4, mid + 4);
    g.lineTo(mid - 4, mid + 4);
    g.closePath();
    g.fill();
  }

  function advanceCourse(state) {
    while (course.length && arrivedAt(state, NODE_BY_ID[course[0]])) course.shift();
    paintCourse();
  }

  function updateWaypoint(state, localId, projectBody) {
    if (!marker || !readout) return;
    const stop = NODE_BY_ID[course[0]];
    if (!stop || !state) {
      marker.classList.add("hidden");
      readout.classList.add("hidden");
      return;
    }
    const me = (state.players || []).find((player) => player.id === localId) || (state.players || [])[0];
    const projected = projectBody ? projectBody(stop.id) : null;
    const distance = stopDistance(state, me, stop);
    const heading = headingLabel(state, me, stop, projected);
    readout.classList.remove("hidden");
    const etaSec = Math.max(4, Math.round(distance / Math.max(18, (me && Math.abs(me.speed || 0)) || 32)));
    const etaTxt = fmtEta(etaSec);
    readout.textContent = `NEXT: ${stop.name.toUpperCase()}  ·  STOP 1/${course.length}  ·  ${distance.toLocaleString("en-US")} km  ·  ETA ${etaTxt}  ·  HDG ${String(heading).padStart(3, "0")}`;
    marker.classList.remove("hidden");
    if (projected && projected.visible) {
      marker.style.left = `${(projected.x / 1280) * 100}%`;
      marker.style.top = `${(projected.y / 720) * 100}%`;
      marker.classList.remove("edge");
    } else {
      const rad = (heading * Math.PI) / 180;
      const x = 640 + Math.sin(rad) * 280;
      const y = 360 - Math.cos(rad) * 180;
      marker.style.left = `${(Math.max(80, Math.min(1200, x)) / 1280) * 100}%`;
      marker.style.top = `${(Math.max(90, Math.min(620, y)) / 720) * 100}%`;
      marker.classList.add("edge");
    }
    marker.querySelector("span").textContent = stop.name;
  }

  if (canvas) {
    canvas.addEventListener("click", (event) => {
      const item = hitNode(event.clientX, event.clientY);
      if (!item) return;
      selected = item.id;
      if (course[course.length - 1] !== item.id) course.push(item.id);
      paintCourse();
      paintLandButton();
      drawMap(lastState, lastLocal);
    });
  }

  paintGalaxies();
  paintCourse();

  return {
    isOpen() {
      return open;
    },
    course() {
      return course.slice();
    },
    nextStop() {
      return course.length ? (NODE_BY_ID[course[0]] || null) : null;
    },
    selected() {
      return selected;
    },
    select(id) {
      if (!NODE_BY_ID[id]) return "";
      selected = id;
      paintLandButton();
      drawMap(lastState, lastLocal);
      return selected;
    },
    setOpen(next) {
      open = !!next;
      if (screen) screen.classList.toggle("hidden", !open);
      const fact = document.getElementById("fact-card");
      if (fact && open) fact.classList.add("hidden");
      if (open) {
        const state = lastState;
        if (state && state.galaxy) galaxy = state.galaxy;
        paintGalaxies();
        drawMap(lastState, lastLocal);
      }
    },
    toggle() {
      this.setOpen(!open);
    },
    plot(id) {
      if (!NODE_BY_ID[id]) return course.slice();
      course.push(id);
      paintCourse();
      drawMap(lastState, lastLocal);
      return course.slice();
    },
    clear() {
      course = [];
      selected = "";
      paintCourse();
      paintLandButton();
      drawMap(lastState, lastLocal);
    },
    update(state, localId, projectBody) {
      lastState = state;
      lastLocal = localId;
      if (state) advanceCourse(state);
      if (open) drawMap(state, localId);
      drawRadar(state, localId);
      updateWaypoint(state, localId, projectBody);
      if (statusEl && state) {
        const danger = dangerHere(state) ? "DANGER ZONE" : "CLEAR LANE";
        const objective = state.missionTitle ? `OBJECTIVE  ${state.missionTitle}` : "NO ACTIVE MISSION";
        statusEl.textContent = `${String(state.sector || "earth").toUpperCase()}  ·  ${danger}  ·  ${objective}`;
      }
      if (radar) radar.classList.toggle("hidden", !state);
    },
    hideFlight() {
      if (radar) radar.classList.add("hidden");
      if (marker) marker.classList.add("hidden");
      if (readout) readout.classList.add("hidden");
      this.setOpen(false);
    },
  };
}

export function solarBodiesForSector(sector) {
  return SECTOR_BODIES[sector] || [];
}

export function bodyName(id) {
  return (SOLAR_BODIES[id] && SOLAR_BODIES[id].name) || (CITIES[id] && CITIES[id].name) || id;
}
