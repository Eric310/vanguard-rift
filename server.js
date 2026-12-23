import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import {
  createWorld,
  setInput,
  stepWorld,
  snapshot,
  drainEvents,
  sanitizeName,
  sanitizeColor,
  sanitizePattern,
  sanitizeTrail,
  sanitizeShipName,
  sanitizeLogo,
  sanitizeClass,
  sanitizeFit,
  applyLook,
  applyFit,
  sanitizeMission,
  applyDockService,
  enterDock,
  leaveDock,
  requestWarp,
  beginRecon,
  beginLand,
  landAndExplore,
  liftOff,
  requestBoard,
  enterDyson,
  beginFlyover,
  endFlyover,
  applyMaintenance,
} from "./js/sim.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT = __dirname;
const PUBLIC_PREFIXES = ["/index.html", "/css/", "/js/", "/textures/", "/public/textures/", "/assets/", "/public/assets/"];
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".json": "application/json; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".txt": "text/plain; charset=utf-8",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".hdr": "application/octet-stream",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

const rooms = new Map();
const clients = new Map();
const MAX_MISSIONS = 200;
const MISSIONS_FILE = process.env.MISSIONS_FILE || path.join(os.tmpdir(), "vanguard-rift-missions.json");
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_POSTS = 20;
const postRateByIp = new Map();
const missionBoard = [];
let nextClient = 1;
let nextMission = 1;

function publicMission(m) {
  return {
    id: m.id,
    title: m.title,
    briefing: m.briefing,
    dest: m.dest,
    objective: m.objective,
    difficulty: m.difficulty,
    faction: m.faction,
    status: m.status,
    callsign: m.callsign || "",
    author: m.author || "Pilot",
    score: m.score || 0,
    createdAt: m.createdAt || 0,
  };
}

function saveMissionBoard() {
  try {
    const tmp = `${MISSIONS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ missions: missionBoard }, null, 2), "utf8");
    fs.renameSync(tmp, MISSIONS_FILE);
  } catch {}
}

function loadMissionBoard() {
  try {
    if (!fs.existsSync(MISSIONS_FILE)) return;
    const parsed = JSON.parse(fs.readFileSync(MISSIONS_FILE, "utf8"));
    const list = Array.isArray(parsed && parsed.missions) ? parsed.missions : [];
    for (const item of list.slice(-MAX_MISSIONS)) {
      if (!item || typeof item !== "object") continue;
      const clean = sanitizeMission(item);
      const id = typeof item.id === "string" && /^m\d+$/.test(item.id) ? item.id : `m${nextMission++}`;
      const num = Number(id.slice(1));
      if (Number.isFinite(num) && num >= nextMission) nextMission = num + 1;
      missionBoard.push({
        id,
        ...clean,
        status: item.status === "solved" ? "solved" : item.status === "active" ? "active" : "open",
        callsign: sanitizeName(item.callsign || ""),
        score: Math.max(0, Math.min(9999999, Number(item.score) || 0)),
        author: sanitizeName(item.author || "Pilot"),
        createdAt: Number(item.createdAt) || Date.now(),
      });
    }
  } catch {}
}
loadMissionBoard();

function checkPostRate(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = fwd || (req.socket && req.socket.remoteAddress) || "unknown";
  const now = Date.now();
  if (postRateByIp.size > 1000) {
    for (const [k, list] of postRateByIp) {
      const kept = list.filter((t) => now - t < RATE_WINDOW_MS);
      if (kept.length) postRateByIp.set(k, kept);
      else postRateByIp.delete(k);
    }
  }
  const recent = (postRateByIp.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_POSTS) {
    postRateByIp.set(ip, recent);
    return false;
  }
  recent.push(now);
  postRateByIp.set(ip, recent);
  return true;
}

function validateMissionInput(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "Invalid mission payload";
  const rawTitle = String(raw.title || "").replace(/[^\w \-.,'!?]/g, "").trim();
  const rawBrief = String(raw.briefing || "").replace(/[^\w \-.,'!?]/g, "").trim();
  if (!rawTitle) return "Mission title is required";
  if (!rawBrief) return "Mission briefing is required";
  return null;
}

function addMission(raw, callsign) {
  if (missionBoard.length >= MAX_MISSIONS) {
    const solvedIdx = missionBoard.findIndex((m) => m.status === "solved");
    if (solvedIdx >= 0) missionBoard.splice(solvedIdx, 1);
    else missionBoard.shift();
  }
  const clean = sanitizeMission(raw);
  const mission = {
    id: `m${nextMission++}`,
    ...clean,
    status: "open",
    callsign: "",
    score: 0,
    author: sanitizeName(callsign || "Pilot"),
    createdAt: Date.now(),
  };
  missionBoard.push(mission);
  saveMissionBoard();
  return mission;
}

function broadcastBoard() {
  const payload = { type: "missions", missions: missionBoard.map(publicMission) };
  for (const client of clients.values()) send(client.ws, payload);
  for (const room of rooms.values()) broadcast(room, lobbyPayload(room));
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeCode() {
  for (let n = 0; n < 40; n++) {
    let code = "";
    for (let i = 0; i < 4; i++) code += ALPHABET[(Math.random() * ALPHABET.length) | 0];
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}

function lobbyPayload(room) {
  return {
    type: "lobby",
    code: room.code,
    hostId: room.hostId,
    playing: !!room.world,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      pattern: p.pattern || "solid",
      trailColor: p.trailColor || "ion",
      shipName: p.shipName || "",
      shipLogo: p.shipLogo || "star",
      shipClass: p.shipClass || "lancer",
      fit: p.fit || sanitizeFit({}, p.shipClass),
      host: p.id === room.hostId,
    })),
    startStage: room.startStage || 1,
    startDest: room.startDest || "",
    dockCity: room.dockCity || "",
    missions: missionBoard.map(publicMission),
  };
}

function broadcast(room, msg) {
  for (const p of room.players) {
    const c = clients.get(p.id);
    if (c) send(c.ws, msg);
  }
}

function leaveRoom(client) {
  if (!client.room) return;
  const room = rooms.get(client.room);
  client.room = null;
  if (!room) return;
  room.players = room.players.filter((p) => p.id !== client.id);
  if (room.world) {
    const pl = room.world.players.find((p) => p.id === client.id);
    if (pl) {
      pl.alive = false;
      pl.downed = false;
    }
  }
  if (room.players.length === 0) {
    rooms.delete(room.code);
    return;
  }
  if (room.hostId === client.id) room.hostId = room.players[0].id;
  broadcast(room, lobbyPayload(room));
}

function safeJoinCode(code) {
  return String(code || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4);
}

function handleMessage(client, raw) {
  if (typeof raw !== "string" || raw.length > 60000) return;
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  if (!msg || typeof msg.type !== "string") return;

  if (msg.type === "create") {
    leaveRoom(client);
    if (rooms.size >= 80) {
      send(client.ws, { type: "error", message: "Hangar is full. Try again in a moment." });
      return;
    }
    const code = makeCode();
    const room = {
      code,
      hostId: client.id,
      players: [],
      world: null,
      inputs: new Map(),
      startStage: 1,
      startDest: "",
    };
    client.name = sanitizeName(msg.name);
    client.color = sanitizeColor(msg.color);
    client.pattern = sanitizePattern(msg.pattern);
    client.trailColor = sanitizeTrail(msg.trailColor);
    client.shipName = sanitizeShipName(msg.shipName);
    client.shipLogo = sanitizeLogo(msg.shipLogo);
    client.shipClass = sanitizeClass(msg.shipClass);
    client.fit = sanitizeFit(msg.fit || {}, client.shipClass);
    client.shipClass = client.fit.hull;
    client.room = code;
    room.players.push({ id: client.id, name: client.name, color: client.color, pattern: client.pattern, trailColor: client.trailColor, shipName: client.shipName, shipLogo: client.shipLogo, shipClass: client.shipClass, fit: client.fit });
    rooms.set(code, room);
    send(client.ws, { type: "created", code });
    broadcast(room, lobbyPayload(room));
    return;
  }

  if (msg.type === "join") {
    const code = safeJoinCode(msg.code);
    const room = rooms.get(code);
    if (!room) {
      send(client.ws, { type: "error", message: "No hangar found for that code." });
      return;
    }
    if (room.world) {
      send(client.ws, { type: "error", message: "That squadron has already launched." });
      return;
    }
    if (room.players.length >= 4) {
      send(client.ws, { type: "error", message: "That hangar is full (4 pilots)." });
      return;
    }
    leaveRoom(client);
    client.name = sanitizeName(msg.name);
    client.color = sanitizeColor(msg.color);
    client.pattern = sanitizePattern(msg.pattern);
    client.trailColor = sanitizeTrail(msg.trailColor);
    client.shipName = sanitizeShipName(msg.shipName);
    client.shipLogo = sanitizeLogo(msg.shipLogo);
    client.shipClass = sanitizeClass(msg.shipClass);
    client.fit = sanitizeFit(msg.fit || {}, client.shipClass);
    client.shipClass = client.fit.hull;
    client.room = code;
    room.players.push({ id: client.id, name: client.name, color: client.color, pattern: client.pattern, trailColor: client.trailColor, shipName: client.shipName, shipLogo: client.shipLogo, shipClass: client.shipClass, fit: client.fit });
    send(client.ws, { type: "joined", code });
    broadcast(room, lobbyPayload(room));
    return;
  }

  if (msg.type === "profile") {
    client.name = sanitizeName(msg.name);
    client.color = sanitizeColor(msg.color);
    client.pattern = sanitizePattern(msg.pattern);
    client.trailColor = sanitizeTrail(msg.trailColor);
    client.shipName = sanitizeShipName(msg.shipName);
    client.shipLogo = sanitizeLogo(msg.shipLogo);
    client.shipClass = sanitizeClass(msg.shipClass);
    client.fit = sanitizeFit(msg.fit || {}, client.shipClass);
    client.shipClass = client.fit.hull;
    const room = rooms.get(client.room);
    if (!room) return;
    const slot = room.players.find((p) => p.id === client.id);
    if (slot) {
      slot.name = client.name;
      slot.color = client.color;
      slot.pattern = client.pattern;
      slot.trailColor = client.trailColor;
      slot.shipName = client.shipName;
      slot.shipLogo = client.shipLogo;
      slot.shipClass = client.shipClass;
      slot.fit = client.fit;
    }
    if (room.world) {
      applyLook(room.world, client.id, { color: client.color, pattern: client.pattern, trailColor: client.trailColor, shipName: client.shipName, shipLogo: client.shipLogo });
      return;
    }
    broadcast(room, lobbyPayload(room));
    return;
  }

  if (msg.type === "launch") {
    const room = rooms.get(client.room);
    if (!room || room.hostId !== client.id || room.world) return;
    if (room.players.length < 1) return;
    const scenario = typeof msg.scenario === "string" ? msg.scenario.slice(0, 12) : "";
    const allowed = ["combat", "chaos", "boss", "mars", "warp", "alien", "dock"].includes(scenario) ? scenario : "";
    const mission = msg.missionId ? missionBoard.find((m) => m.id === msg.missionId) : null;
    if (mission) mission.status = "active";
    room.dockCity = "";
    room.world = createWorld({
      mode: "coop",
      scenario: mission ? "" : allowed,
      mission: mission || null,
      missionId: mission ? mission.id : null,
      startStage: room.startStage || 1,
      dest: room.startDest || "",
      dockCity: allowed === "dock" ? "haven" : "",
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        pattern: p.pattern,
        trailColor: p.trailColor,
        shipName: p.shipName,
        shipLogo: p.shipLogo,
        shipClass: p.shipClass,
        fit: p.fit,
        loadout: p.loadout,
      })),
    });
    broadcast(room, { type: "start", code: room.code, scenario: allowed });
    const state = snapshot(room.world);
    drainEvents(room.world);
    broadcast(room, { type: "snapshot", state });
    return;
  }

  if (msg.type === "input") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    const input = msg.input || {};
    setInput(room.world, client.id, {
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
      board: !!input.board,
      look: Number(input.look) || 0,
      aimX: Number(input.aimX) || 0,
      aimY: Number(input.aimY) || 0,
      steerX: Number(input.steerX) || 0,
      steerY: Number(input.steerY) || 0,
    });
    return;
  }

  if (msg.type === "sector") {
    const room = rooms.get(client.room);
    if (!room || room.hostId !== client.id || room.world) return;
    const stage = Math.max(1, Math.min(4, Number(msg.stage) || 1));
    room.startStage = stage;
    room.startDest = stage === 1 ? "earth" : stage === 2 ? "mars" : stage === 3 ? "jupiter" : "saturn";
    broadcast(room, { ...lobbyPayload(room), startStage: stage });
    return;
  }

  if (msg.type === "dest") {
    const room = rooms.get(client.room);
    if (!room || room.hostId !== client.id || room.world) return;
    const dest = String(msg.dest || "").slice(0, 16);
    room.startDest = dest;
    broadcast(room, lobbyPayload(room));
    return;
  }

  if (msg.type === "warp") {
    const room = rooms.get(client.room);
    if (!room || !room.world || room.hostId !== client.id) return;
    requestWarp(room.world, String(msg.dest || "").slice(0, 16));
    return;
  }

  if (msg.type === "recon") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    beginRecon(room.world);
    return;
  }

  if (msg.type === "dyson") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    enterDyson(room.world);
    return;
  }

  if (msg.type === "liftoff") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    liftOff(room.world);
    return;
  }

  if (msg.type === "land") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    beginLand(room.world);
    return;
  }

  if (msg.type === "landexplore") {
    const room = rooms.get(client.room);
    if (!room || !room.world || room.hostId !== client.id) return;
    landAndExplore(room.world, String(msg.dest || "").slice(0, 16));
    return;
  }

  if (msg.type === "board") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    requestBoard(room.world, client.id);
    return;
  }

  if (msg.type === "flyover") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    if (room.world.phase === "flyover") endFlyover(room.world);
    else beginFlyover(room.world, String(msg.body || "").slice(0, 16));
    return;
  }

  if (msg.type === "maintain") {
    const room = rooms.get(client.room);
    if (!room || !room.world) return;
    applyMaintenance(room.world, client.id, String(msg.task || "").slice(0, 16));
    return;
  }

  if (msg.type === "mission") {
    addMission(msg.mission || msg, client.name);
    broadcastBoard();
    return;
  }

  if (msg.type === "dock") {
    const room = rooms.get(client.room);
    const city = ["haven", "arcadia", "lumen", "tidehaven", "halo", "command"].includes(msg.city) ? msg.city : "haven";
    if (room && room.world) {
      if (room.hostId !== client.id) return;
      enterDock(room.world, city);
      return;
    }
    if (room) {
      if (room.hostId !== client.id) return;
      room.dockCity = city;
      broadcast(room, lobbyPayload(room));
      return;
    }
    send(client.ws, { type: "dock", city });
    return;
  }

  if (msg.type === "service") {
    const room = rooms.get(client.room);
    if (!room) return;
    const action = ["recharge", "repair", "weapon", "missile", "blueprint", "intel"].includes(msg.action) ? msg.action : "";
    if (!action) return;
    if (room.world && room.world.phase === "dock") applyDockService(room.world, client.id, action);
    const slot = room.players.find((p) => p.id === client.id);
    if (slot) {
      slot.loadout = slot.loadout || { hp: 100, shield: 2, power: 100, weapon: 1, missiles: 0 };
      if (action === "recharge" || action === "repair") slot.loadout.power = 100;
      if (action === "repair") {
        slot.loadout.hp = 100;
        slot.loadout.shield = 3;
      }
      if (action === "weapon") slot.loadout.weapon = Math.min(3, (slot.loadout.weapon || 1) + 1);
      if (action === "missile") slot.loadout.missiles = Math.min(16, (slot.loadout.missiles || 0) + 6);
    }
    if (!room.world) broadcast(room, lobbyPayload(room));
    return;
  }

  if (msg.type === "refit") {
    const room = rooms.get(client.room);
    if (!room) return;
    const fit = sanitizeFit(msg.fit || {}, msg.fit && msg.fit.hull);
    const slot = room.players.find((p) => p.id === client.id);
    if (slot) {
      slot.fit = fit;
      slot.shipClass = fit.hull;
    }
    client.fit = fit;
    client.shipClass = fit.hull;
    if (msg.color != null) client.color = sanitizeColor(msg.color);
    if (msg.pattern != null) client.pattern = sanitizePattern(msg.pattern);
    if (msg.trailColor != null) client.trailColor = sanitizeTrail(msg.trailColor);
    if (msg.shipName != null) client.shipName = sanitizeShipName(msg.shipName);
    if (msg.shipLogo != null) client.shipLogo = sanitizeLogo(msg.shipLogo);
    if (slot) {
      slot.color = client.color;
      slot.pattern = client.pattern;
      slot.trailColor = client.trailColor;
      slot.shipName = client.shipName;
      slot.shipLogo = client.shipLogo;
    }
    if (room.world && room.world.phase === "dock") {
      applyFit(room.world, client.id, fit);
      applyLook(room.world, client.id, { color: client.color, pattern: client.pattern, trailColor: client.trailColor, shipName: client.shipName, shipLogo: client.shipLogo });
    }
    if (!room.world) broadcast(room, lobbyPayload(room));
    return;
  }

  if (msg.type === "undock") {
    const room = rooms.get(client.room);
    if (!room || room.hostId !== client.id) return;
    if (room.world && room.world.phase === "dock") {
      leaveDock(room.world);
      return;
    }
    room.dockCity = "";
    broadcast(room, lobbyPayload(room));
    return;
  }

  if (msg.type === "signal") {
    const room = rooms.get(client.room);
    if (!room || !msg.data || typeof msg.data !== "object") return;
    const to = String(msg.to || "");
    if (!room.players.some((p) => p.id === to) || to === client.id) return;
    const target = clients.get(to);
    if (!target || target.room !== room.code) return;
    const data = {};
    if (msg.data.description && typeof msg.data.description === "object") {
      const type = msg.data.description.type === "answer" ? "answer" : msg.data.description.type === "offer" ? "offer" : "";
      const sdp = typeof msg.data.description.sdp === "string" ? msg.data.description.sdp.slice(0, 48000) : "";
      if (type && sdp) data.description = { type, sdp };
    }
    if (msg.data.candidate && typeof msg.data.candidate === "object") {
      data.candidate = {
        candidate: String(msg.data.candidate.candidate || "").slice(0, 1000),
        sdpMid: msg.data.candidate.sdpMid == null ? null : String(msg.data.candidate.sdpMid).slice(0, 32),
        sdpMLineIndex: Number.isFinite(Number(msg.data.candidate.sdpMLineIndex)) ? Number(msg.data.candidate.sdpMLineIndex) : null,
      };
    }
    if (!data.description && !data.candidate) return;
    send(target.ws, { type: "signal", from: client.id, data });
    return;
  }

  if (msg.type === "leave") {
    leaveRoom(client);
    send(client.ws, { type: "left" });
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 16384) {
        reject(new Error("too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const CORS_PATHS = new Set(["/health", "/missions", "/missions/complete"]);
function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (origin === "https://eric310.github.io") return true;
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin);
}
function applyCors(req, res) {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin");
  if (!isAllowedOrigin(origin)) return;
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
}

function serveStatic(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (CORS_PATHS.has(url.pathname)) {
    applyCors(req, res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
  }
  if (url.pathname === "/health") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  if (url.pathname === "/missions" && req.method === "GET") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ missions: missionBoard.map(publicMission) }));
    return;
  }
  if (url.pathname === "/missions" && req.method === "POST") {
    if (!checkPostRate(req)) {
      res.writeHead(429, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Too many missions posted; try again shortly." }));
      return;
    }
    readBody(req)
      .then((text) => {
        const body = JSON.parse(text || "{}");
        const raw = body && typeof body === "object" && body.mission && typeof body.mission === "object" ? body.mission : body;
        const err = validateMissionInput(raw);
        if (err) {
          res.writeHead(400, { "content-type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: err }));
          return;
        }
        const author = sanitizeName((body && (body.callsign || body.author)) || (raw && (raw.author || raw.callsign)) || "Pilot");
        const mission = addMission(raw, author);
        broadcastBoard();
        res.writeHead(201, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ mission: publicMission(mission) }));
      })
      .catch((err) => {
        const status = err && err.message === "too large" ? 413 : 400;
        res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: status === 413 ? "payload too large" : "bad mission" }));
      });
    return;
  }
  if (url.pathname === "/missions/complete" && req.method === "POST") {
    readBody(req)
      .then((text) => {
        const body = JSON.parse(text || "{}");
        const id = typeof body.id === "string" ? body.id.slice(0, 32) : "";
        const mission = id ? missionBoard.find((m) => m.id === id) : null;
        if (mission) {
          mission.status = "solved";
          mission.callsign = sanitizeName(body.callsign);
          mission.score = Math.max(0, Math.min(9999999, Number(body.score) || 0));
          saveMissionBoard();
          broadcastBoard();
        }
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: true, found: !!mission }));
      })
      .catch((err) => {
        const status = err && err.message === "too large" ? 413 : 400;
        res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: status === 413 ? "payload too large" : "bad request" }));
      });
    return;
  }

  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const allowed = PUBLIC_PREFIXES.some((prefix) => rel === prefix || rel.startsWith(prefix));
  if (!allowed || rel.includes("..")) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  const diskRel = rel.startsWith("/textures/") || rel.startsWith("/assets/") ? path.join("public", rel) : rel;
  const file = path.normalize(path.join(CLIENT, diskRel));
  if (!file.startsWith(CLIENT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(file);
    res.writeHead(200, {
      "content-type": MIME[ext] || "application/octet-stream",
      "cache-control": "no-cache",
    });
    res.end(data);
  });
}

const server = http.createServer(serveStatic);
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 65536 });

wss.on("connection", (ws) => {
  const id = `p${nextClient++}`;
  const client = { id, ws, room: null, name: "Pilot", color: "cyan", pattern: "solid", trailColor: "ion", shipClass: "lancer", fit: null };
  clients.set(id, client);
  send(ws, { type: "welcome", id });
  send(ws, { type: "missions", missions: missionBoard.map(publicMission) });

  ws.on("message", (data) => {
    const now = Date.now();
    client.bucket = (client.bucket || 0) + 1;
    if (!client.windowStart || now - client.windowStart > 1000) {
      client.windowStart = now;
      client.bucket = 1;
    }
    if (client.bucket > 240) return;
    handleMessage(client, typeof data === "string" ? data : data.toString("utf8"));
  });

  ws.on("close", () => {
    leaveRoom(client);
    clients.delete(id);
  });
});

let last = Date.now();
let snapAcc = 0;
setInterval(() => {
  const now = Date.now();
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  snapAcc += dt;
  const emit = snapAcc >= 1 / 30;
  if (emit) snapAcc = 0;
  for (const room of rooms.values()) {
    if (!room.world) continue;
    stepWorld(room.world, dt);
    if (emit) {
      const state = snapshot(room.world);
      drainEvents(room.world);
      broadcast(room, { type: "snapshot", state });
    }
    if (room.world.missionDone && room.world.missionId) {
      const mission = missionBoard.find((m) => m.id === room.world.missionId);
      if (mission && mission.status !== "solved") {
        mission.status = "solved";
        const lead = room.world.players[0];
        mission.callsign = lead ? lead.name : "Pilot";
        mission.score = room.world.score;
        saveMissionBoard();
        broadcastBoard();
      }
    }
    if (room.world.over) {
      room.overTimer = (room.overTimer || 0) + dt;
      if (room.overTimer > 12) {
        room.world = null;
        room.overTimer = 0;
        broadcast(room, lobbyPayload(room));
      }
    }
  }
}, 1000 / 60);

server.listen(PORT, HOST, () => {
  console.log(`Vanguard Rift listening on http://127.0.0.1:${PORT}`);
});
