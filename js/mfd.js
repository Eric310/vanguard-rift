/**
 * Vanguard Rift v15.11 — 4 Live Animated Aerospace MFD Screens
 * MFD_Left        (20 fps): Propulsion & Reactor Telemetry
 * MFD_CenterLeft  (24 fps): 3D Orbital Radar & Nav Compass
 * MFD_CenterRight (30 fps): Attitude & Flight Director
 * MFD_Right       (12 fps): Target Wireframe, Systems & Mission Status
 */

import * as THREE from "three";
import { ORBIT_LAYOUTS } from "./orbit-layouts.js";
import { missionGuide } from "./guide.js";

const W = 640;
const H = 400;

const C = {
  bg: "#04070B",
  panel: "#08101A",
  grid: "rgba(63, 224, 255, 0.14)",
  gridDim: "rgba(63, 224, 255, 0.07)",
  cyan: "#3FE0FF",
  emerald: "#4CFFB0",
  amber: "#FFB02E",
  red: "#FF4D4D",
  magenta: "#FF5CE1",
  white: "#E8F6FF",
  muted: "#6C8BA3",
  frame: "rgba(63, 224, 255, 0.42)",
};

const FONT = "'B612 Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

function makeCanvas() {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  return cv;
}

function drawStaticFrame(ctx, title, tag) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle scanline / smoked glass gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "rgba(18, 42, 66, 0.24)");
  grad.addColorStop(0.5, "rgba(4, 7, 11, 0.0)");
  grad.addColorStop(1, "rgba(10, 26, 44, 0.26)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Outer aerospace bezel frame
  ctx.strokeStyle = C.frame;
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  // Top header bar
  ctx.fillStyle = "rgba(63, 224, 255, 0.10)";
  ctx.fillRect(7, 7, W - 14, 28);
  ctx.strokeStyle = "rgba(63, 224, 255, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(7, 35);
  ctx.lineTo(W - 7, 35);
  ctx.stroke();

  ctx.font = `700 14px ${FONT}`;
  ctx.fillStyle = C.cyan;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(title, 16, 21);

  ctx.font = `700 12px ${FONT}`;
  ctx.fillStyle = C.muted;
  ctx.textAlign = "right";
  ctx.fillText(tag, W - 16, 21);

  // Corner registration ticks
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 2;
  const L = 12;
  for (const [x, y, dx, dy] of [
    [6, 6, 1, 1],
    [W - 6, 6, -1, 1],
    [6, H - 6, 1, -1],
    [W - 6, H - 6, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * L, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * L);
    ctx.stroke();
  }
}

function drawHoverHighlight(ctx, hovered) {
  if (!hovered) return;
  ctx.save();
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.fillStyle = "rgba(63, 224, 255, 0.06)";
  ctx.fillRect(4, 4, W - 8, H - 8);
  ctx.restore();
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Precomputed 3D wireframe primitives for MFD_Right target display
// ---------------------------------------------------------------------------
function makeSphereWire(latN = 6, lonN = 10) {
  const verts = [];
  const edges = [];
  for (let i = 0; i <= latN; i++) {
    const phi = (i / latN) * Math.PI;
    for (let j = 0; j < lonN; j++) {
      const th = (j / lonN) * Math.PI * 2;
      verts.push([Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)]);
      const idx = i * lonN + j;
      const nextLon = i * lonN + ((j + 1) % lonN);
      edges.push([idx, nextLon]);
      if (i < latN) edges.push([idx, idx + lonN]);
    }
  }
  return { verts, edges };
}

function makeShipWire() {
  const verts = [
    [0, 0, 1.25],    // nose
    [-0.45, 0.14, 0.15],
    [0.45, 0.14, 0.15],
    [0, 0.28, -0.35],
    [-1.15, -0.06, -0.75],
    [1.15, -0.06, -0.75],
    [-0.35, -0.14, -0.95],
    [0.35, -0.14, -0.95],
  ];
  const edges = [
    [0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3],
    [1, 4], [2, 5], [4, 6], [5, 7], [6, 7], [3, 6], [3, 7], [0, 4], [0, 5],
  ];
  return { verts, edges };
}

function makeBeaconWire() {
  const verts = [
    [0, 1.1, 0], [0, -1.1, 0],
    [0.75, 0, 0], [-0.75, 0, 0], [0, 0, 0.75], [0, 0, -0.75],
  ];
  const edges = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2],
  ];
  return { verts, edges };
}

const WIRE_PLANET = makeSphereWire(5, 10);
const WIRE_SHIP = makeShipWire();
const WIRE_BEACON = makeBeaconWire();

export function createCockpitMFDs() {
  const specs = [
    { name: "MFD_Left",        title: "PROPULSION / REACTOR",    tag: "SYS-1  20Hz", interval: 1 / 20 },
    { name: "MFD_CenterLeft",  title: "3D ORBITAL RADAR / NAV",  tag: "NAV-2  24Hz", interval: 1 / 24 },
    { name: "MFD_CenterRight", title: "ATTITUDE / FLIGHT DIR",   tag: "FLT-3  30Hz", interval: 1 / 30 },
    { name: "MFD_Right",       title: "TARGET / SYSTEMS / MSN",  tag: "TAC-4  12Hz", interval: 1 / 12 },
  ];

  const screens = {};
  for (const s of specs) {
    const base = makeCanvas();
    drawStaticFrame(base.getContext("2d"), s.title, s.tag);
    const cv = makeCanvas();
    const ctx = cv.getContext("2d");
    ctx.drawImage(base, 0, 0);
    const tex = new THREE.CanvasTexture(cv);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.96,
      roughness: 0.14,
      metalness: 0.08,
      fog: false,
    });

    screens[s.name] = {
      ...s,
      base,
      canvas: cv,
      ctx,
      texture: tex,
      material: mat,
      mesh: null,
      acc: s.interval, // force draw on first frame
      drawCount: 0,
    };
  }

  // Rolling telemetry buffers (200 samples)
  const reactorWave = new Float32Array(200);
  const tempWave = new Float32Array(200);
  for (let i = 0; i < 200; i++) {
    reactorWave[i] = 0.45 + Math.sin(i * 0.14) * 0.06;
    tempWave[i] = 0.36 + Math.cos(i * 0.1) * 0.03;
  }
  let wavePtr = 0;
  let hoveredName = null;
  const radarRanges = [140, 280, 520];
  let radarRangeIdx = 1;
  let targetIndex = 0;
  let lastTargetList = [];
  let damageFlash = 0;
  let prevHp = 100;

  function bindToBridge(bridgeRoot) {
    if (!bridgeRoot) return [];
    const bound = [];
    bridgeRoot.traverse((obj) => {
      if (obj.isMesh && screens[obj.name]) {
        obj.material = screens[obj.name].material;
        obj.userData.mfdName = obj.name;
        screens[obj.name].mesh = obj;
        bound.push(obj);
      }
    });
    return bound;
  }

  function gatherTargets(state, me) {
    const list = [];
    const sec = (state && state.sector) || "earth";
    const bodies = ORBIT_LAYOUTS[sec] || [];
    const mx = me ? me.x : 0;
    const my = me ? me.y : 0;
    const mz = me ? (me.z || 0) : 0;

    for (const e of (state && state.enemies) || []) {
      const dist = Math.hypot(e.x - mx, e.y - my, e.z - mz);
      list.push({
        kind: "hostile",
        name: (e.type || "HOSTILE").toUpperCase(),
        x: e.x, y: e.y, z: e.z,
        dist,
        color: C.red,
        hp: e.hp,
      });
    }
    for (const b of bodies) {
      const bx = b.pos[0], by = b.pos[1], bz = b.pos[2];
      const dist = Math.hypot(bx - mx, by - my, bz - mz);
      list.push({
        kind: "planet",
        name: (b.label || b.id || "BODY").toUpperCase(),
        x: bx, y: by, z: bz,
        dist,
        radius: b.scale || 10,
        color: C.cyan,
      });
    }
    for (const h of (state && state.hazards) || []) {
      if (h.kind === "gate") {
        const dist = Math.hypot(h.x - mx, h.y - my, h.z - mz);
        list.push({
          kind: "beacon",
          name: "NAV GATE",
          x: h.x, y: h.y, z: h.z,
          dist,
          color: C.magenta,
        });
      }
    }
    list.sort((a, b) => (a.kind === "hostile" ? -1 : 0) - (b.kind === "hostile" ? -1 : 0) || a.dist - b.dist);
    lastTargetList = list;
    if (targetIndex >= list.length) targetIndex = 0;
    return list;
  }

  // -------------------------------------------------------------------------
  // MFD 1: Propulsion & Reactor (20 fps)
  // -------------------------------------------------------------------------
  function drawLeft(ctx, state, me, time) {
    const throttle = me && me.throttle != null ? me.throttle : 0.45;
    const speed = me ? Math.abs(me.speed || 0) : 0;
    const boosting = !!(me && (me.boosting || (state && state.cruise)));
    const braking = !!(me && me.braking);
    const power = me && me.power != null ? clamp(me.power, 0, 100) : 100;
    const nova = me && me.nova != null ? clamp(me.nova, 0, 100) : 50;
    const thrustNorm = clamp(boosting ? 1.0 : Math.abs(throttle), 0, 1);

    // Push rolling sample
    const loadVal = clamp(0.22 + thrustNorm * 0.62 + (boosting ? 0.14 : 0) + Math.sin(time * 7.5) * 0.035, 0.05, 0.98);
    const tempVal = clamp(0.28 + thrustNorm * 0.45 + (boosting ? 0.18 : 0) + Math.cos(time * 3.1) * 0.02, 0.1, 0.96);
    reactorWave[wavePtr] = loadVal;
    tempWave[wavePtr] = tempVal;
    wavePtr = (wavePtr + 1) % 200;

    // 270-degree thrust arc (left side)
    const cx = 132, cy = 158, r = 82;
    const aStart = Math.PI * 0.75;
    const aSpan = Math.PI * 1.5;

    ctx.lineWidth = 14;
    ctx.strokeStyle = "rgba(63, 224, 255, 0.14)";
    ctx.beginPath();
    ctx.arc(cx, cy, r, aStart, aStart + aSpan);
    ctx.stroke();

    const arcCol = boosting ? C.amber : braking ? C.red : C.cyan;
    ctx.strokeStyle = arcCol;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, r, aStart, aStart + aSpan * thrustNorm);
    ctx.stroke();

    // Tick marks around arc
    ctx.strokeStyle = C.muted;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      const a = aStart + (i / 10) * aSpan;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      ctx.lineTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20));
      ctx.stroke();
    }

    // Center speed readout
    ctx.textAlign = "center";
    ctx.fillStyle = C.white;
    ctx.font = `700 32px ${FONT}`;
    ctx.fillText(speed.toFixed(0), cx, cy - 2);
    ctx.fillStyle = C.muted;
    ctx.font = `700 12px ${FONT}`;
    ctx.fillText("u/s", cx, cy + 20);
    ctx.fillStyle = arcCol;
    ctx.fillText(`THR ${Math.round(throttle * 100)}%`, cx, cy + 44);

    // BOOST / RETRO / BRAKE flags
    const drawFlag = (x, y, label, active, col) => {
      ctx.fillStyle = active ? col : "rgba(63, 224, 255, 0.06)";
      ctx.strokeStyle = active ? col : "rgba(108, 139, 163, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.fillRect(x, y, 74, 22);
      ctx.strokeRect(x, y, 74, 22);
      ctx.fillStyle = active ? "#04070B" : C.muted;
      ctx.font = `700 12px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText(label, x + 37, y + 11);
    };
    drawFlag(22, 248, "BOOST", boosting, C.amber);
    drawFlag(102, 248, "RETRO", throttle < -0.02, C.magenta);
    drawFlag(182, 248, "BRAKE", braking, C.red);

    // Commanded vs actual vertical throttle tape
    const tx = 248, ty = 56, tw = 22, th = 178;
    ctx.strokeStyle = C.frame;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx, ty, tw, th);
    const actH = clamp(speed / 60, 0, 1) * th;
    ctx.fillStyle = "rgba(76, 255, 176, 0.35)";
    ctx.fillRect(tx + 2, ty + th - actH, tw - 4, actH);
    const cmdY = ty + th - clamp(throttle, 0, 1) * th;
    ctx.fillStyle = C.cyan;
    ctx.fillRect(tx - 5, cmdY - 2, tw + 10, 4);
    ctx.fillStyle = C.muted;
    ctx.font = `700 10px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("CMD", tx + tw / 2, ty - 8);

    // Reactor rolling 200-sample waveform + temp sparkline (right upper)
    const wx = 294, wy = 52, ww = 326, wh = 126;
    ctx.fillStyle = C.panel;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 1;
    for (let g = 1; g < 4; g++) {
      ctx.beginPath();
      ctx.moveTo(wx, wy + (wh * g) / 4);
      ctx.lineTo(wx + ww, wy + (wh * g) / 4);
      ctx.stroke();
    }
    ctx.strokeStyle = C.frame;
    ctx.strokeRect(wx, wy, ww, wh);

    // Draw reactor output waveform (emerald)
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 200; i++) {
      const idx = (wavePtr + i) % 200;
      const px = wx + (i / 199) * ww;
      const py = wy + wh - reactorWave[idx] * (wh - 14) - 6;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Draw temp sparkline (amber)
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 200; i++) {
      const idx = (wavePtr + i) % 200;
      const px = wx + (i / 199) * ww;
      const py = wy + wh - tempWave[idx] * (wh - 14) - 6;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText(`REACTOR ${Math.round(loadVal * 100)}%`, wx + 8, wy + 13);
    ctx.textAlign = "right";
    ctx.fillStyle = C.amber;
    ctx.fillText(`CORE ${Math.round(310 + tempVal * 420)}K`, wx + ww - 8, wy + 13);

    // 3 Nacelle status chips
    const nacelles = [
      { id: "PORT NAC", pct: Math.round(92 + thrustNorm * 8), col: C.cyan },
      { id: "CORE DRV", pct: Math.round(88 + loadVal * 12), col: C.emerald },
      { id: "STBD NAC", pct: Math.round(91 + thrustNorm * 9), col: C.cyan },
    ];
    nacelles.forEach((n, idx) => {
      const nx = 294 + idx * 111;
      const ny = 192;
      ctx.fillStyle = C.panel;
      ctx.fillRect(nx, ny, 104, 54);
      ctx.strokeStyle = boosting ? C.amber : C.frame;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(nx, ny, 104, 54);
      ctx.textAlign = "left";
      ctx.fillStyle = C.muted;
      ctx.font = `700 10px ${FONT}`;
      ctx.fillText(n.id, nx + 7, ny + 14);
      ctx.fillStyle = boosting ? C.amber : n.col;
      ctx.font = `700 18px ${FONT}`;
      ctx.fillText(`${n.pct}%`, nx + 7, ny + 36);
      ctx.fillStyle = C.emerald;
      ctx.font = `700 10px ${FONT}`;
      ctx.textAlign = "right";
      ctx.fillText("NOM", nx + 97, ny + 38);
    });

    // 20-segment POWER & NOVA LED bars (real game values)
    const drawLedBar = (y, label, val, col) => {
      ctx.textAlign = "left";
      ctx.fillStyle = C.white;
      ctx.font = `700 13px ${FONT}`;
      ctx.fillText(label, 22, y + 12);
      const lit = Math.round((clamp(val, 0, 100) / 100) * 20);
      for (let s = 0; s < 20; s++) {
        const sx = 98 + s * 23;
        ctx.fillStyle = s < lit ? col : "rgba(63, 224, 255, 0.10)";
        ctx.fillRect(sx, y, 18, 22);
      }
      ctx.textAlign = "right";
      ctx.fillStyle = col;
      ctx.fillText(`${Math.round(val)}%`, W - 20, y + 12);
    };
    drawLedBar(302, "POWER", power, C.cyan);
    drawLedBar(342, "NOVA", nova, nova >= 99 ? C.magenta : C.emerald);
  }

  // -------------------------------------------------------------------------
  // MFD 2: 3D Orbital Radar & Nav Compass (24 fps)
  // -------------------------------------------------------------------------
  function drawCenterLeft(ctx, state, me, time) {
    const yaw = me ? (me.yaw || 0) : 0;
    const hdgDeg = ((Math.round(((-yaw * 180) / Math.PI) % 360) + 360) % 360);
    const maxR = radarRanges[radarRangeIdx];

    // Top scrolling heading tape
    const tx = 18, ty = 44, tw = W - 36, th = 32;
    ctx.fillStyle = C.panel;
    ctx.fillRect(tx, ty, tw, th);
    ctx.strokeStyle = C.frame;
    ctx.lineWidth = 1;
    ctx.strokeRect(tx, ty, tw, th);

    ctx.save();
    ctx.beginPath();
    ctx.rect(tx + 2, ty + 2, tw - 4, th - 4);
    ctx.clip();
    const pxPerDeg = 4.2;
    const centerX = W / 2;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = "center";
    for (let d = -80; d <= 80; d += 5) {
      const deg = ((Math.floor(hdgDeg / 5) * 5 + d) + 360) % 360;
      const diff = d - (hdgDeg % 5);
      const x = centerX + diff * pxPerDeg;
      const major = deg % 15 === 0;
      ctx.strokeStyle = major ? C.cyan : C.muted;
      ctx.beginPath();
      ctx.moveTo(x, ty + th);
      ctx.lineTo(x, ty + th - (major ? 10 : 5));
      ctx.stroke();
      if (major) {
        const lbl = deg === 0 ? "N" : deg === 90 ? "E" : deg === 180 ? "S" : deg === 270 ? "W" : String(deg).padStart(3, "0");
        ctx.fillStyle = deg % 90 === 0 ? C.emerald : C.white;
        ctx.fillText(lbl, x, ty + 12);
      }
    }
    ctx.restore();

    // Center heading bug box
    ctx.fillStyle = C.bg;
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 1.5;
    ctx.fillRect(centerX - 28, ty + 2, 56, 20);
    ctx.strokeRect(centerX - 28, ty + 2, 56, 20);
    ctx.fillStyle = C.cyan;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(String(hdgDeg).padStart(3, "0") + "°", centerX, ty + 13);

    // Tilted 3D Orbital Radar Disc (0.55 vertical squash)
    const cx = W / 2, cy = 232;
    const rx = 210, ry = rx * 0.55;

    // Concentric range ellipses
    for (let k = 1; k <= 3; k++) {
      ctx.strokeStyle = k === 3 ? C.frame : C.grid;
      ctx.lineWidth = k === 3 ? 1.8 : 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy, (rx * k) / 3, (ry * k) / 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Crosshairs
    ctx.strokeStyle = C.grid;
    ctx.beginPath();
    ctx.moveTo(cx - rx, cy); ctx.lineTo(cx + rx, cy);
    ctx.moveTo(cx, cy - ry); ctx.lineTo(cx, cy + ry);
    ctx.stroke();

    // 0.25 Hz rotating sweep line + phosphor sector
    const sweepAng = (time * 0.25 * Math.PI * 2) % (Math.PI * 2);
    for (let s = 0; s < 10; s++) {
      const a = sweepAng - s * 0.055;
      ctx.strokeStyle = `rgba(63, 224, 255, ${(0.28 * (1 - s / 10)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
      ctx.stroke();
    }

    // Plot blips in ship-centred coordinates (log-scale distance + elevation stalks!)
    const mx = me ? me.x : 0;
    const my = me ? me.y : 0;
    const mz = me ? (me.z || 0) : 0;
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);

    const drawBlip = (wx, wy, wz, col, size, label) => {
      const dx = wx - mx;
      const dy = wy - my;
      const dz = wz - mz;
      // Rotate into ship heading space (forward = +Z -> up on radar)
      const localF = dx * syaw + dz * cyaw;
      const localR = -(dx * cyaw - dz * syaw);
      const horiz = Math.hypot(localR, localF);
      const logNorm = clamp(Math.log1p(horiz) / Math.log1p(maxR), 0, 0.98);
      const ang = Math.atan2(-localF, localR); // -localF so forward is top (-Y)
      const bx = cx + Math.cos(ang) * rx * logNorm;
      const by = cy + Math.sin(ang) * ry * logNorm;
      const elevPx = clamp((dy / (maxR * 0.35)) * 46, -54, 54);
      const tipY = by - elevPx;

      // Brighten if sweep recently passed
      let dAng = ((sweepAng - ang) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const boost = dAng < 0.55 ? 1.0 : 0.72;

      // Elevation stalk: solid above ecliptic, dotted below
      ctx.save();
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.65 * boost;
      ctx.lineWidth = 1.4;
      if (dy < 0) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx, tipY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Base foot tick on disc
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.45 * boost;
      ctx.fillRect(bx - 2, by - 1, 4, 2);

      // Blip head
      ctx.globalAlpha = boost;
      ctx.beginPath();
      ctx.arc(bx, tipY, size, 0, Math.PI * 2);
      ctx.fill();
      if (label) {
        ctx.font = `700 10px ${FONT}`;
        ctx.textAlign = "left";
        ctx.fillText(label, bx + size + 4, tipY + 1);
      }
      ctx.restore();
    };

    const sec = (state && state.sector) || "earth";
    const bodies = ORBIT_LAYOUTS[sec] || [];
    for (const b of bodies) {
      drawBlip(b.pos[0], b.pos[1], b.pos[2], C.cyan, 4.5, (b.label || b.id || "").slice(0, 7).toUpperCase());
    }
    for (const h of (state && state.hazards) || []) {
      drawBlip(h.x, h.y, h.z, h.kind === "gate" ? C.magenta : C.amber, h.kind === "gate" ? 4 : 2.5, h.kind === "gate" ? "GATE" : null);
    }
    for (const e of (state && state.enemies) || []) {
      drawBlip(e.x, e.y, e.z, C.red, 3.8, null);
    }

    // Center own-ship chevron
    ctx.fillStyle = C.emerald;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7);
    ctx.lineTo(cx - 6, cy + 5);
    ctx.lineTo(cx + 6, cy + 5);
    ctx.closePath();
    ctx.fill();

    // Bottom nav telemetry bar (Range, Target Bearing/ETA)
    const tgt = lastTargetList[targetIndex] || lastTargetList[0];
    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillStyle = C.cyan;
    ctx.fillText(`RNG ${maxR}u [CLICK]`, 18, H - 22);
    if (tgt) {
      const spd = Math.max(1, me ? Math.abs(me.speed || 0) : 0);
      const eta = spd > 2 ? fmtTime(tgt.dist / spd) : "--:--";
      ctx.textAlign = "right";
      ctx.fillStyle = C.emerald;
      ctx.fillText(`OBJ ${tgt.name.slice(0, 10)} · ${Math.round(tgt.dist)}u · ETA ${eta}`, W - 18, H - 22);
    }
  }

  // -------------------------------------------------------------------------
  // MFD 3: Attitude & Flight Director (30 fps)
  // -------------------------------------------------------------------------
  function drawCenterRight(ctx, state, me) {
    const pitch = me ? (me.pitch || 0) : 0;
    const bank = me ? (me.bank || 0) : 0;
    const speed = me ? Math.abs(me.speed || 0) : 0;
    const antiGrav = !!(me && me.antiGrav);

    const cx = W / 2, cy = 205;
    const hw = 185, hh = 132;

    // Clipped artificial horizon box
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - hw, cy - hh, hw * 2, hh * 2);
    ctx.clip();

    ctx.translate(cx, cy);
    ctx.rotate(-bank);
    const pitchPx = (pitch * 180) / Math.PI * 4.4;

    // Sky / Ground split
    ctx.fillStyle = "#081C2E";
    ctx.fillRect(-360, -360 + pitchPx, 720, 360);
    ctx.fillStyle = "#17110C";
    ctx.fillRect(-360, pitchPx, 720, 360);

    // Ecliptic horizon line
    ctx.strokeStyle = C.cyan;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-240, pitchPx);
    ctx.lineTo(240, pitchPx);
    ctx.stroke();

    // 5-degree pitch ladder
    ctx.font = `700 11px ${FONT}`;
    ctx.textBaseline = "middle";
    for (let deg = -30; deg <= 30; deg += 5) {
      if (deg === 0) continue;
      const py = pitchPx - deg * 4.4;
      const w = deg % 10 === 0 ? 54 : 28;
      ctx.strokeStyle = deg > 0 ? C.cyan : C.amber;
      ctx.lineWidth = 1.6;
      if (deg < 0) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(-w, py); ctx.lineTo(-14, py);
      ctx.moveTo(14, py); ctx.lineTo(w, py);
      ctx.stroke();
      ctx.setLineDash([]);
      if (deg % 10 === 0) {
        ctx.fillStyle = deg > 0 ? C.cyan : C.amber;
        ctx.textAlign = "right";
        ctx.fillText(String(deg), -w - 6, py);
        ctx.textAlign = "left";
        ctx.fillText(String(deg), w + 6, py);
      }
    }
    ctx.restore();

    // Horizon box border
    ctx.strokeStyle = C.frame;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - hw, cy - hh, hw * 2, hh * 2);

    // Top roll bank arc (-60 to +60 deg)
    const rArc = 114;
    ctx.strokeStyle = C.muted;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rArc, -Math.PI * 0.83, -Math.PI * 0.17);
    ctx.stroke();
    for (const d of [-60, -45, -30, -15, 0, 15, 30, 45, 60]) {
      const a = -Math.PI / 2 + (d * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rArc, cy + Math.sin(a) * rArc);
      ctx.lineTo(cx + Math.cos(a) * (rArc + (d % 30 === 0 ? 8 : 5)), cy + Math.sin(a) * (rArc + (d % 30 === 0 ? 8 : 5)));
      ctx.stroke();
    }
    // Bank pointer
    const bAng = -Math.PI / 2 - clamp(bank, -1.0, 1.0);
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(bAng) * (rArc - 6), cy + Math.sin(bAng) * (rArc - 6), 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Prograde velocity marker (emerald circle + wings)
    const steerX = me && me.input ? (me.input.steerX || 0) : 0;
    const steerY = me && me.input ? (me.input.steerY || 0) : 0;
    const pgx = cx + clamp(steerX * 42, -90, 90);
    const pgy = cy - clamp(steerY * 34, -70, 70);
    ctx.strokeStyle = C.emerald;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pgx, pgy, 7, 0, Math.PI * 2);
    ctx.moveTo(pgx - 16, pgy); ctx.lineTo(pgx - 7, pgy);
    ctx.moveTo(pgx + 7, pgy); ctx.lineTo(pgx + 16, pgy);
    ctx.moveTo(pgx, pgy - 7); ctx.lineTo(pgx, pgy - 13);
    ctx.stroke();

    // Magenta waypoint flight-director cue
    const tgt = lastTargetList[targetIndex] || lastTargetList[0];
    if (tgt && me) {
      const dx = tgt.x - me.x, dy = tgt.y - me.y, dz = tgt.z - (me.z || 0);
      const yaw = me.yaw || 0;
      const lf = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const lr = -(dx * Math.cos(yaw) - dz * Math.sin(yaw));
      const relYaw = Math.atan2(lr, Math.max(0.1, Math.abs(lf)));
      const relPit = Math.atan2(dy, Math.hypot(lr, lf) || 1) - pitch;
      const fdx = cx + clamp(relYaw * 140, -hw + 18, hw - 18);
      const fdy = cy - clamp(relPit * 140, -hh + 18, hh - 18);
      ctx.strokeStyle = C.magenta;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fdx, fdy - 9); ctx.lineTo(fdx + 9, fdy);
      ctx.lineTo(fdx, fdy + 9); ctx.lineTo(fdx - 9, fdy);
      ctx.closePath();
      ctx.stroke();
    }

    // Fixed orange/amber center ship waterline symbol
    ctx.strokeStyle = C.amber;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy); ctx.lineTo(cx - 12, cy); ctx.lineTo(cx - 12, cy + 8);
    ctx.moveTo(cx + 38, cy); ctx.lineTo(cx + 12, cy); ctx.lineTo(cx + 12, cy + 8);
    ctx.stroke();
    ctx.fillStyle = C.amber;
    ctx.fillRect(cx - 2, cy - 2, 4, 4);

    // Left Speed Tape
    const sx = 18, sy = 73, sw = 98, sh = 264;
    ctx.fillStyle = C.panel;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = C.frame;
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.fillStyle = C.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("SPD u/s", sx + sw / 2, sy + 14);
    ctx.fillStyle = C.cyan;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(speed.toFixed(0), sx + sw / 2, cy);
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = C.emerald;
    ctx.fillText(me && me.speedZone ? me.speedZone : "INNER SYS", sx + sw / 2, sy + sh - 18);

    // Right Nearest-Body Range Tape
    const rx2 = W - 116, ry2 = 73;
    ctx.fillStyle = C.panel;
    ctx.fillRect(rx2, ry2, sw, sh);
    ctx.strokeStyle = C.frame;
    ctx.strokeRect(rx2, ry2, sw, sh);
    ctx.fillStyle = C.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText("RNG u", rx2 + sw / 2, ry2 + 14);
    const nearestDist = tgt ? Math.round(tgt.dist) : 0;
    ctx.fillStyle = C.white;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(tgt ? String(nearestDist) : "---", rx2 + sw / 2, cy);
    ctx.font = `700 11px ${FONT}`;
    ctx.fillStyle = C.amber;
    ctx.fillText(`PIT ${Math.round((pitch * 180) / Math.PI)}°`, rx2 + sw / 2, ry2 + sh - 18);

    // Bottom G-ON / ANTI-G status badge
    const gx = cx - 96, gy = H - 44, gw = 192, gh = 28;
    ctx.fillStyle = antiGrav ? "rgba(76, 255, 176, 0.20)" : "rgba(63, 224, 255, 0.14)";
    ctx.strokeStyle = antiGrav ? C.emerald : C.cyan;
    ctx.lineWidth = 1.8;
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeRect(gx, gy, gw, gh);
    ctx.fillStyle = antiGrav ? C.emerald : C.cyan;
    ctx.font = `700 14px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(antiGrav ? "ANTI-G  [HOVER]" : "G-ON  [ORBITAL]", cx, gy + 14);
  }

  // -------------------------------------------------------------------------
  // MFD 4: Target Wireframe, Systems & Mission (12 fps)
  // -------------------------------------------------------------------------
  // MFD 4 (v3): NEXT TARGET steering display - readable on mobile with all floating HUD hidden.
  function resolveNextTarget(state, me) {
    if (!state || !me) return null;
    let guide = null;
    try { guide = missionGuide(state, me.id); } catch { guide = null; }
    let pos = null;
    let name = "";
    if (guide) {
      name = guide.objective || "";
      if (guide.target) pos = guide.target;
      else if (guide.bodyId) {
        const bodies = ORBIT_LAYOUTS[state.sector || "earth"] || [];
        const b = bodies.find((x) => x.id === guide.bodyId);
        if (b) pos = { x: b.pos[0], y: b.pos[1], z: b.pos[2] };
      }
    }
    if (!pos && state.beacon) pos = state.beacon;
    if (!pos) {
      const list = lastTargetList.filter((t) => t.kind === "hostile");
      const t = list[0] || lastTargetList[0];
      if (t) { pos = t; if (!name) name = t.name; }
    }
    if (!name) name = state.objectiveText || state.missionTitle || "NEXT WAYPOINT";
    name = String(name).toUpperCase();
    name = name.replace(/^OBJECTIVE:\s*/, "").replace(/\s+—\s+/, " · ");
    if (!pos) return { name, pos: null };
    return { name, pos };
  }

  function drawNextTarget(ctx, state, me, time) {
    const tgt = resolveNextTarget(state, me);
    ctx.fillStyle = "#020a12";
    ctx.fillRect(0, 0, W, H);

    // Header band
    ctx.fillStyle = "rgba(63, 224, 255, 0.16)";
    ctx.fillRect(20, 44, W - 40, 38);
    ctx.textAlign = "center";
    ctx.fillStyle = "#7ef0ff";
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText("NEXT TARGET", W / 2, 71);

    // Target name with generous left/right safe margin so portrait never clips
    const rawName = tgt ? tgt.name : "NO TARGET";
    ctx.fillStyle = "#ffe08a";
    ctx.font = `800 18px ${FONT}`;
    const maxNameW = W - 156;
    let line1 = rawName, line2 = "";
    if (ctx.measureText(rawName).width > maxNameW) {
      const words = rawName.split(" ");
      line1 = "";
      for (const w of words) {
        const cand = line1 ? line1 + " " + w : w;
        if (ctx.measureText(cand).width <= maxNameW) line1 = cand;
        else line2 = line2 ? line2 + " " + w : w;
      }
      if (!line1) { line1 = rawName; line2 = ""; }
      while (line2.length > 4 && ctx.measureText(line2 + "…").width > maxNameW) line2 = line2.slice(0, -1);
      if (line2 && line2 !== rawName && (line1 + " " + line2).length < rawName.length) line2 += "…";
    }
    ctx.textAlign = "center";
    const nameCx = W / 2 - 14;
    if (line2) {
      ctx.fillText(line1, nameCx, 102);
      ctx.fillText(line2, nameCx, 122);
    } else {
      ctx.fillText(line1, nameCx, 112);
    }

    // Subtle divider below target name so DISTANCE never crowds the title
    ctx.strokeStyle = "rgba(126, 240, 255, 0.24)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(28, 134); ctx.lineTo(W - 28, 134); ctx.stroke();

    ctx.save();
    ctx.translate(0, 128);
    ctx.scale(1, 0.72);

    // Steering scope on the left
    const cx = 152, cy = 205, R = 116;
    ctx.strokeStyle = "rgba(126, 240, 255, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
    ctx.stroke();
    // centre ring = on-course zone
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 19, 0, Math.PI * 2); ctx.stroke();

    let yawErr = 0, pitchErr = 0, dist = 0, heading = 0, aligned = false, behind = false;
    const have = !!(tgt && tgt.pos && me);
    if (have) {
      const p = tgt.pos;
      const dx = (p.x || 0) - me.x;
      const dy = (p.y || 0) - (me.y || 0);
      const dz = (p.z != null ? p.z : (state.z || 0)) - (me.z || 0);
      dist = Math.hypot(dx, dy, dz);
      const yaw = me.yaw || 0, pitch = me.pitch || 0;
      const cp = Math.cos(pitch);
      const fx = Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = Math.cos(yaw) * cp;
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const ux = -Math.sin(yaw) * Math.sin(pitch), uy = Math.cos(pitch), uz = -Math.cos(yaw) * Math.sin(pitch);
      const lf = dx * fx + dy * fy + dz * fz;
      const lr = -(dx * rx + dz * rz);
      const lu = dx * ux + dy * uy + dz * uz;
      yawErr = Math.atan2(lr, lf);
      pitchErr = Math.atan2(lu, Math.hypot(lf, lr));
      behind = lf < 0;
      aligned = !behind && Math.hypot(yawErr, pitchErr) <= (6 * Math.PI) / 180;
      const gz = me.z != null ? me.z : (state.z || 0);
      heading = (Math.round((Math.atan2((p.x || 0) - me.x, (p.z != null ? p.z : gz) - gz) * 180) / Math.PI) + 360) % 360;
    }

    const col = aligned ? "#3dff8a" : "#ffb347";
    if (have) {
      const nx = clamp(yawErr / (Math.PI * 0.45), -1, 1);
      const ny = clamp(pitchErr / (Math.PI * 0.35), -1, 1);
      const mag = Math.hypot(nx, ny);
      const sx = mag > 1 ? nx / mag : nx;
      const sy = mag > 1 ? ny / mag : ny;
      const mx = cx + sx * (R - 14);
      const my = cy - sy * (R - 14);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 4;
      if (aligned) {
        ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();
      } else {
        const ang = Math.atan2(my - cy, mx - cx);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(mx, my); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx + Math.cos(ang) * 15, my + Math.sin(ang) * 15);
        ctx.lineTo(mx + Math.cos(ang + 2.5) * 17, my + Math.sin(ang + 2.5) * 17);
        ctx.lineTo(mx + Math.cos(ang - 2.5) * 17, my + Math.sin(ang - 2.5) * 17);
        ctx.closePath(); ctx.fill();
      }
    }

    // Right column: distance, heading, steer cue (safe right margin so portrait never clips)
    const tx = 294;
    const boxW = W - tx - 28;
    ctx.textAlign = "left";
    ctx.fillStyle = "#9fd8ea";
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText("DISTANCE", tx, 78);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 38px ${FONT}`;
    ctx.fillText(have ? `${Math.round(dist * 42)} km` : "---", tx, 120);
    ctx.fillStyle = "#9fd8ea";
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText("HEADING", tx, 166);
    ctx.fillStyle = "#ffffff";
    ctx.font = `800 38px ${FONT}`;
    ctx.fillText(have ? `HDG ${String(heading).padStart(3, "0")}` : "---", tx, 208);

    let cue = "NO TARGET LOCK";
    if (have) {
      if (aligned) cue = "ON COURSE";
      else if (behind) cue = yawErr >= 0 ? "TURN RIGHT ↻" : "TURN LEFT ↺";
      else {
        const parts = [];
        if (Math.abs(yawErr) > (6 * Math.PI) / 180) parts.push(yawErr > 0 ? "STEER RIGHT ▶" : "◀ STEER LEFT");
        if (Math.abs(pitchErr) > (6 * Math.PI) / 180) parts.push(pitchErr > 0 ? "STEER UP ▲" : "STEER DOWN ▼");
        cue = parts.join("  ") || "ON COURSE";
      }
    }
    ctx.fillStyle = aligned ? "rgba(61,255,138,0.18)" : "rgba(255,179,71,0.16)";
    ctx.fillRect(tx - 6, 240, boxW, 92);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(tx - 6, 240, boxW, 92);
    ctx.fillStyle = col;
    ctx.font = `800 22px ${FONT}`;
    const lines = cue.split("  ");
    lines.forEach((ln, i) => ctx.fillText(ln, tx + 4, lines.length === 1 ? 294 : 276 + i * 32));
    ctx.restore();

    // Footer: low-power warning takes priority when power < 25%, else yaw/pitch offset
    ctx.textAlign = "center";
    if (me && me.power != null && me.power < 25) {
      const pulse = 0.65 + 0.35 * Math.sin(time * 6);
      ctx.fillStyle = `rgba(255, 179, 71, ${pulse.toFixed(2)})`;
      ctx.font = `800 17px ${FONT}`;
      ctx.fillText("LOW POWER — EASE BOOST OR DOCK HAVEN", W / 2, H - 10);
    } else {
      ctx.fillStyle = "#9fd8ea";
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText(have ? `OFF BY  YAW ${Math.round((yawErr * 180) / Math.PI)}°   PITCH ${Math.round((pitchErr * 180) / Math.PI)}°` : "", W / 2, H - 10);
    }
  }

  function drawRight(ctx, state, me, time) {
    const tgt = lastTargetList[targetIndex] || lastTargetList[0];
    const hp = me && me.hp != null ? clamp(me.hp, 0, 100) : 100;
    const shield = me && me.shield != null ? clamp(me.shield, 0, 100) : 100;
    if (hp < prevHp - 0.5) damageFlash = 1.0;
    prevHp = hp;
    damageFlash = Math.max(0, damageFlash - 0.12);

    // Upper-left: Rotating 3D Wireframe of Target
    const wx = 18, wy = 46, ww = 282, wh = 186;
    ctx.fillStyle = C.panel;
    ctx.fillRect(wx, wy, ww, wh);
    ctx.strokeStyle = C.frame;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(wx, wy, ww, wh);

    const wcx = wx + ww / 2, wcy = wy + wh / 2 + 6;
    const wire = !tgt || tgt.kind === "planet" ? WIRE_PLANET : tgt.kind === "beacon" ? WIRE_BEACON : WIRE_SHIP;
    const wCol = tgt ? tgt.color : C.cyan;
    const rotY = time * 0.85;
    const rotX = 0.35;
    const cY = Math.cos(rotY), sY = Math.sin(rotY);
    const cX = Math.cos(rotX), sX = Math.sin(rotX);
    const scale = 58;

    const proj = wire.verts.map(([vx, vy, vz]) => {
      const x1 = vx * cY - vz * sY;
      const z1 = vx * sY + vz * cY;
      const y2 = vy * cX - z1 * sX;
      const z2 = vy * sX + z1 * cX;
      const p = 2.6 / (2.6 - z2 * 0.45);
      return [wcx + x1 * scale * p, wcy - y2 * scale * p];
    });

    ctx.strokeStyle = wCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const [a, b] of wire.edges) {
      ctx.moveTo(proj[a][0], proj[a][1]);
      ctx.lineTo(proj[b][0], proj[b][1]);
    }
    ctx.stroke();

    ctx.font = `700 12px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillStyle = wCol;
    ctx.fillText(tgt ? `TGT: ${tgt.name.slice(0, 14)}` : "TGT: SCANNING", wx + 8, wy + 15);
    ctx.textAlign = "right";
    ctx.fillStyle = C.white;
    ctx.fillText(tgt ? `${Math.round(tgt.dist)}u` : "---", wx + ww - 8, wy + 15);
    ctx.textAlign = "left";
    ctx.fillStyle = C.muted;
    ctx.font = `700 10px ${FONT}`;
    ctx.fillText(tgt ? `CLASS: ${tgt.kind.toUpperCase()}  [CLICK CYCLE]` : "NO LOCK", wx + 8, wy + wh - 10);

    // Upper-right: Top-Down Ship Silhouette + 4 Live Shield-Quadrant Arcs
    const sx = 314, sy = 46, sw = 308, sh = 186;
    ctx.fillStyle = C.panel;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = C.frame;
    ctx.strokeRect(sx, sy, sw, sh);

    const scx = sx + 96, scy = sy + 96;
    const shNorm = shield / 100;
    const shCol = shNorm > 0.5 ? C.cyan : shNorm > 0.25 ? C.amber : C.red;
    // 4 shield quadrant arcs
    const quads = [
      [-Math.PI * 0.72, -Math.PI * 0.28], // Fore
      [-Math.PI * 0.22,  Math.PI * 0.22], // Stbd
      [ Math.PI * 0.28,  Math.PI * 0.72], // Aft
      [ Math.PI * 0.78,  Math.PI * 1.22], // Port
    ];
    for (const [a0, a1] of quads) {
      ctx.strokeStyle = "rgba(63, 224, 255, 0.14)";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(scx, scy, 58, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = shCol;
      ctx.lineWidth = 8 * clamp(shNorm, 0.2, 1);
      ctx.beginPath();
      ctx.arc(scx, scy, 58, a0, a1);
      ctx.stroke();
    }
    // Ship top-down silhouette
    ctx.fillStyle = damageFlash > 0.1 ? C.red : "#1B3B54";
    ctx.strokeStyle = C.white;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(scx, scy - 36);
    ctx.lineTo(scx + 14, scy - 6);
    ctx.lineTo(scx + 36, scy + 20);
    ctx.lineTo(scx + 12, scy + 28);
    ctx.lineTo(scx, scy + 20);
    ctx.lineTo(scx - 12, scy + 28);
    ctx.lineTo(scx - 36, scy + 20);
    ctx.lineTo(scx - 14, scy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shield & Hull bars beside silhouette
    const bx = sx + 178, bw = 114;
    ctx.textAlign = "left";
    ctx.font = `700 12px ${FONT}`;
    ctx.fillStyle = shCol;
    ctx.fillText(`SHLD ${Math.round(shield)}%`, bx, sy + 52);
    ctx.fillStyle = "rgba(63,224,255,0.14)";
    ctx.fillRect(bx, sy + 62, bw, 14);
    ctx.fillStyle = shCol;
    ctx.fillRect(bx, sy + 62, bw * (shield / 100), 14);

    const hullCol = hp > 55 ? C.emerald : hp > 28 ? C.amber : C.red;
    const flashOn = damageFlash > 0.2 || (hp < 30 && Math.floor(time * 6) % 2 === 0);
    ctx.fillStyle = flashOn ? C.red : hullCol;
    ctx.fillText(`HULL ${Math.round(hp)}%`, bx, sy + 108);
    ctx.fillStyle = "rgba(255,77,77,0.14)";
    ctx.fillRect(bx, sy + 118, bw, 14);
    ctx.fillStyle = flashOn ? C.red : hullCol;
    ctx.fillRect(bx, sy + 118, bw * (hp / 100), 14);

    ctx.fillStyle = C.muted;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText(`HOSTILES: ${((state && state.enemies) || []).length}`, bx, sy + 160);

    // Lower: Live Mission Objectives & Stage Timer (15m Stage 1, 10m later)
    const mx2 = 18, my2 = 244, mw = W - 36, mh = 102;
    ctx.fillStyle = C.panel;
    ctx.fillRect(mx2, my2, mw, mh);
    ctx.strokeStyle = C.frame;
    ctx.strokeRect(mx2, my2, mw, mh);

    const stageNum = (state && state.stage) || 1;
    const stTime = (state && state.stageTime) || 0;
    const stageLimit = (state && state.stageLimit) || 184;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = "left";
    ctx.fillStyle = C.cyan;
    ctx.fillText(`MISSION · STAGE ${stageNum} · ${((state && state.sector) || "EARTH").toUpperCase()}`, mx2 + 10, my2 + 18);
    ctx.textAlign = "right";
    ctx.fillStyle = C.amber;
    ctx.fillText(`T+ ${fmtTime(stTime)} / ${fmtTime(stageLimit)}`, mx2 + mw - 10, my2 + 18);

    const steps = (state && state.steps) || [];
    ctx.textAlign = "left";
    ctx.font = `700 12px ${FONT}`;
    if (steps.length) {
      steps.slice(0, 3).forEach((st, idx) => {
        ctx.fillStyle = st.done ? C.emerald : C.white;
        const mark = st.done ? "[OK]" : "[>>]";
        ctx.fillText(`${mark} ${(st.label || st.text || "OBJECTIVE").slice(0, 44)}`, mx2 + 12, my2 + 44 + idx * 20);
      });
    } else {
      ctx.fillStyle = C.white;
      ctx.fillText(`[>>] ${((state && state.objective) || "PATROL SECTOR & ENGAGE HOSTILES").slice(0, 48)}`, mx2 + 12, my2 + 48);
      ctx.fillStyle = C.muted;
      ctx.fillText(`SCORE: ${String((state && state.score) || 0).padStart(7, "0")}   WAVE: ${(state && state.wave) || 1}`, mx2 + 12, my2 + 74);
    }

    // Master Caution / Warning Ribbon
    const ry3 = H - 40;
    const warn = hp < 35 || shield < 15 || (state && state.phase === "warning");
    ctx.fillStyle = warn ? "rgba(255, 77, 77, 0.28)" : "rgba(76, 255, 176, 0.14)";
    ctx.strokeStyle = warn ? C.red : C.emerald;
    ctx.lineWidth = 1.5;
    ctx.fillRect(18, ry3, W - 36, 24);
    ctx.strokeRect(18, ry3, W - 36, 24);
    ctx.textAlign = "center";
    ctx.font = `700 13px ${FONT}`;
    ctx.fillStyle = warn ? C.red : C.emerald;
    ctx.fillText(warn ? "MASTER WARNING · CHECK SHIELDS / HULL" : "ALL SYSTEMS NOMINAL · FLIGHT READY", W / 2, ry3 + 12);
  }

  function update(state, me, dt, time) {
    gatherTargets(state, me);
    const drawers = {
      MFD_Left: drawLeft,
      MFD_CenterLeft: drawCenterLeft,
      MFD_CenterRight: drawNextTarget,
      MFD_Right: drawRight,
    };
    for (const key of Object.keys(screens)) {
      const s = screens[key];
      s.acc += dt || 0.016;
      if (s.acc >= s.interval) {
        s.acc = s.acc % s.interval;
        s.ctx.drawImage(s.base, 0, 0);
        drawers[key](s.ctx, state, me, time);
        drawHoverHighlight(s.ctx, hoveredName === key);
        s.texture.needsUpdate = true;
        s.drawCount++;
      }
    }
  }

  return {
    screens,
    bindToBridge,
    update,
    setHover(name) { hoveredName = name || null; },
    cycleRadarRange() {
      radarRangeIdx = (radarRangeIdx + 1) % radarRanges.length;
      return radarRanges[radarRangeIdx];
    },
    cycleTarget() {
      if (lastTargetList.length > 0) targetIndex = (targetIndex + 1) % lastTargetList.length;
      return lastTargetList[targetIndex] || null;
    },
    getStats() {
      return Object.fromEntries(Object.entries(screens).map(([k, v]) => [k, { drawCount: v.drawCount, bound: !!v.mesh }]));
    },
  };
}
