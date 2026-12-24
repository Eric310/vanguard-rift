[... earlier output omitted: 1670 lines, 66402 characters dropped from the start ...]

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
function frame(now) {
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
