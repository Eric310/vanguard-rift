/** Automatic mission arrow and objective text for the flight HUD. */

import { navNode } from "./nav.js";

const DEST_LABEL = {
  mercury: "MERCURY",
  venus: "VENUS",
  earth: "EARTH",
  mars: "MARS",
  jupiter: "JUPITER",
  saturn: "SATURN",
  uranus: "URANUS",
  neptune: "NEPTUNE",
  pluto: "PLUTO",
  veyra: "VEYRA",
  nyx: "NYX",
  ravel: "RAVEL",
  eddy: "EDDY",
  cinder: "CINDER",
  brim: "BRIM",
  vesper: "VESPER SPHERE",
  nacre: "NACRE SPHERE",
  ember: "EMBER SPHERE",
};

const DEST_SECTOR = {
  mercury: "mercury",
  venus: "venus",
  earth: "earth",
  mars: "mars",
  jupiter: "jupiter",
  saturn: "saturn",
  uranus: "uranus",
  neptune: "neptune",
  pluto: "pluto",
  veyra: "veyra",
  nyx: "nyx",
  ravel: "ravel",
  eddy: "eddy",
  cinder: "cinder",
  brim: "brim",
  vesper: "vesper",
  nacre: "nacre",
  ember: "ember",
};

function nearest(items, me, z) {
  let best = null;
  let bestD = Infinity;
  for (const item of items || []) {
    const d = Math.hypot((item.x || 0) - (me.x || 0), (item.y || 0) - (me.y || 0), (item.z || z) - z);
    if (d < bestD) {
      best = item;
      bestD = d;
    }
  }
  return best ? { item: best, distance: bestD } : null;
}

function headingOf(me, target, z) {
  const dx = (me.x || 0) - (target.x || 0);
  const dz = (target.z || z) - z;
  return Math.round(((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360);
}

function countLabel(have, need) {
  return `${Math.max(0, Math.floor(have || 0))}/${Math.max(1, Math.floor(need || 1))}`;
}

export function missionSector(dest) {
  return DEST_SECTOR[dest] || dest || "";
}

export function missionGuide(state, localId) {
  if (!state || !state.players) return null;
  const me = state.players.find((player) => player.id === localId) || state.players[0];
  if (!me) return null;
  const z = state.z || 0;
  const missionActive = !!(state.missionTitle && !state.missionDone);
  const surveyActive = !state.missionTitle && (state.galaxy || "milkyway") === "milkyway" && (state.phase === "stage" || state.phase === "briefing" || state.phase === "recon" || state.phase === "eva" || state.phase === "flyover");
  const chainActive = !!state.objectiveText && (state.phase === "stage" || state.phase === "briefing" || state.phase === "skim");
  if (!missionActive && !surveyActive && !state.missionDone && !chainActive) return null;

  const dest = state.missionDest || "";
  const destSector = missionSector(dest);
  const away = !!(missionActive && destSector && state.sector !== destSector && state.phase !== "warp");
  let objective = "";
  let target = null;
  let bodyId = "";

  if (state.objectiveText && !away && state.phase !== "warp") {
    objective = state.objectiveText;
    if (state.beacon) target = state.beacon;
  } else if (state.missionDone) {
    objective = "RETURN TO FLEET COMMAND";
    bodyId = "earth";
  } else if (away) {
    objective = `WARP TO ${DEST_LABEL[dest] || String(dest).toUpperCase()}`;
    bodyId = dest;
  } else if (state.phase === "warp" && missionActive) {
    objective = `WARP TO ${DEST_LABEL[dest] || String(state.warpDest || dest).toUpperCase()}`;
    bodyId = dest;
  } else if (state.missionObjective === "recon" || state.phase === "recon" || state.phase === "eva") {
    const site = nearest((state.sites || []).filter((item) => !item.scanned), me, me.z || z);
    if ((state.phase === "recon" || state.phase === "eva") && site) {
      objective = state.phase === "eva" ? "SCAN SAMPLE (PRESS R)" : "SCAN RECON SITE (PRESS R)";
      target = site.item;
    } else if (state.missionObjective === "recon" && (state.scans || 0) >= (state.objectiveNeed || 1)) {
      objective = "RETURN TO FLEET COMMAND";
      bodyId = dest || state.sector;
    } else {
      objective = state.phase === "eva" ? "BOARD SHIP" : state.phase === "recon" ? "SCAN RECON SITE (PRESS R)" : "RECON DROP";
      bodyId = state.reconWorld || dest || state.sector;
    }
  } else if (state.missionObjective === "repair" || surveyActive) {
    const repair = nearest((state.repairs || []).filter((item) => !item.done), me, z);
    if (repair) {
      objective = surveyActive && !state.missionTitle
        ? `REPAIR SITE ${countLabel((state.repairs || []).filter((item) => item.done).length, (state.repairs || []).length)}`
        : "REPAIR SITE";
      target = repair.item;
    } else if (surveyActive) {
      objective = "SURVEY COMPLETE";
      bodyId = state.sector;
    }
  }

  if (!objective && state.boss) {
    objective = `DESTROY ${String(state.boss.name || "BOSS").toUpperCase()}`;
    target = state.boss;
  } else if (!objective && state.missionObjective === "boss") {
    objective = "DESTROY BOSS";
    bodyId = dest;
  } else if (!objective && state.missionObjective === "defend") {
    objective = `DEFEND RELAY ${countLabel(state.objectiveHave, state.objectiveNeed)}`;
    const enemy = nearest(state.enemies, me, z);
    target = enemy ? enemy.item : null;
    if (!target) bodyId = dest;
  } else if (!objective && state.missionObjective === "debris") {
    objective = `CLEAR DEBRIS ${countLabel(state.objectiveHave, state.objectiveNeed)}`;
    const hazard = nearest(state.hazards, me, z);
    const enemy = nearest(state.enemies, me, z);
    target = (hazard && hazard.item) || (enemy && enemy.item) || null;
  } else if (!objective && (state.missionObjective === "alien" || state.missionObjective === "squadron")) {
    const verb = state.missionObjective === "alien" ? "DESTROY ALIENS" : "DESTROY RAIDERS";
    objective = `${verb} ${countLabel(state.objectiveHave, state.objectiveNeed)}`;
    const enemy = nearest(state.enemies, me, z);
    target = enemy ? enemy.item : null;
    if (!target) bodyId = dest;
  } else if (!objective && missionActive) {
    objective = String(state.missionTitle || "MISSION").toUpperCase();
    bodyId = dest;
  }

  if (!objective) return null;

  let distance = 0;
  let heading = 0;
  if (target) {
    distance = Math.round(Math.hypot((target.x || 0) - me.x, (target.y || 0) - me.y, (target.z || z) - z) * 42);
    heading = headingOf(me, target, z);
  } else if (away || state.phase === "warp") {
    const here = navNode(state.sector || "earth");
    const there = navNode(dest || state.warpTarget || "");
    distance = Math.round(6400 + Math.max(0, 1 - (state.warpT || state.progress || 0)) * 2800);
    if (here && there) heading = Math.round(((Math.atan2(there.x - here.x, here.y - there.y) * 180) / Math.PI + 360) % 360);
    else heading = 0;
  } else {
    distance = Math.round(Math.max(0, 1 - (state.progress || 0)) * 3600);
    heading = 0;
  }

  return {
    objective,
    distance,
    heading,
    target,
    bodyId,
    showWarp: away,
    dest,
  };
}
