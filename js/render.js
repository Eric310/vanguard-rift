import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { colorById, lookKey, trailById } from "./ships.js";
import { createPlanetField } from "./planets.js";
import { createWormholePortal, updateWormholePortal } from "./wormhole.js";
import { ORBIT_LAYOUTS, WORMHOLE_PORTALS } from "./orbit-layouts.js";
import { fitKey, makeStarship, updateStarship, hullMaterial, glowMat, darkMat, glassMat, beveledPlate, flatPlate, addNacelle, addNavLights } from "./starship.js";
import { makeAlien, updateAlien } from "./aliens.js";
import { makeOneillCity, updateCity } from "./cities.js";
import { makeGalaxySky } from "./galaxies.js";
import { makeHaze, makeSite, makeTerrain, surfaceFor } from "./recon.js";
import { landingFor, makeEvaSky, makeSampleNode } from "./eva.js";
import { makeArticulatedRig, rigLimbNames, updateArticulatedRig } from "./robots.js";
import { europaMapsReady, landingHeight, makeLandingDressing, makeLandingTerrain, stepLandingDressing } from "./surface.js";
import { clonePass2Robot, loadPass2Robot, pass2LimbNames, robotLoadState, updatePass2Robot } from "./pass2.js";
import { createSkimRig } from "./skim.js";
import { isDyson, makeCollectorRing, makeDysonInterior, makeDysonSphere, updateDyson, updateDysonInterior } from "./dyson.js";
import { makeCommandPost, updateCommandPost } from "./command.js";
import { createBackdrop } from "./backdrop.js";
import { makeShipInterior, updateShipInterior, DECKS } from "./interior.js";
import { createCockpitMFDs } from "./mfd.js";
import { makeRefuelStation, makeRepairTarget } from "./stations.js";
import { SOLAR_BODIES } from "./solar.js";
import { createReentryScene } from "./reentry.js";

const PALETTES = {
  earth: {
    bg: 0x02040c,
    fog: 0x061018,
    hemi: 0x6f8fb8,
    key: 0xfff1d2,
    rim: 0x7eb6ff,
    asteroid: 0x8b93a6,
    gate: 0x5cf0ff,
    trench: false,
  },
  mars: {
    bg: 0x120806,
    fog: 0x2a120c,
    hemi: 0xc48468,
    key: 0xffe0c4,
    rim: 0xff8a62,
    asteroid: 0x8a4a42,
    gate: 0xffb080,
    trench: false,
  },
  jupiter: {
    bg: 0x08060c,
    fog: 0x1a120c,
    hemi: 0xc4b49a,
    key: 0xfff0d8,
    rim: 0xffc48a,
    asteroid: 0x9a8a72,
    gate: 0xffd27a,
    trench: false,
  },
  saturn: {
    bg: 0x07060a,
    fog: 0x16120c,
    hemi: 0xd8c8a0,
    key: 0xfff4dc,
    rim: 0xf0d8a0,
    asteroid: 0xb0a48c,
    gate: 0xffe2a0,
    trench: false,
  },
  andromeda: {
    bg: 0x0c0614,
    fog: 0x1a1024,
    hemi: 0xc9a0ff,
    key: 0xffe6c8,
    rim: 0xd8a0ff,
    asteroid: 0x8a7098,
    gate: 0xe0b0ff,
    trench: false,
  },
  whirlpool: {
    bg: 0x041014,
    fog: 0x0c2428,
    hemi: 0x7dffe0,
    key: 0xe8fff8,
    rim: 0xffd0ea,
    asteroid: 0x6a9090,
    gate: 0x7dffe0,
    trench: false,
  },
  sombrero: {
    bg: 0x100804,
    fog: 0x241408,
    hemi: 0xffc48a,
    key: 0xfff0d0,
    rim: 0xffb060,
    asteroid: 0xa87848,
    gate: 0xffd27a,
    trench: false,
  },
  debris: {
    bg: 0x050814,
    fog: 0x0a1830,
    hemi: 0x8eb6ff,
    key: 0xb9d7ff,
    rim: 0x5cf0ff,
    asteroid: 0x8b93a6,
    gate: 0x5cf0ff,
    trench: false,
  },
};

function mat(color, emissive, intensity = 0.35) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: emissive || color,
    emissiveIntensity: intensity,
    metalness: 0.45,
    roughness: 0.38,
    flatShading: true,
  });
}

function makeShip(colorId, classId, slot, fit, look) {
  return makeStarship(colorId, classId, slot, fit, look);
}

function shipLook(source) {
  return {
    pattern: source && source.pattern,
    trailColor: source && source.trailColor,
    shipName: source && source.shipName,
    shipLogo: source && source.shipLogo,
  };
}

let trailSpriteTex = null;
function trailSprite() {
  if (trailSpriteTex) return trailSpriteTex;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, "rgba(255,255,255,1)");
  glow.addColorStop(0.28, "rgba(255,255,255,0.72)");
  glow.addColorStop(0.62, "rgba(255,255,255,0.22)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 64, 64);
  trailSpriteTex = new THREE.CanvasTexture(canvas);
  trailSpriteTex.colorSpace = THREE.SRGBColorSpace;
  return trailSpriteTex;
}

const trailBack = new THREE.Vector3();
function shipExhaustBack(mesh) {
  trailBack.set(0, 0, -1).applyQuaternion(mesh.quaternion);
  return trailBack;
}

function makeExhaustTrail(trailColor) {
  const trail = trailById(trailColor);
  const group = new THREE.Group();
  group.name = "exhaust-trail";
  const outerGeo = new THREE.ConeGeometry(0.36, 4.4, 20, 1, true);
  outerGeo.rotateX(-Math.PI / 2);
  outerGeo.translate(0, 0, -2.2);
  const coreGeo = new THREE.ConeGeometry(0.18, 3.0, 16, 1, true);
  coreGeo.rotateX(-Math.PI / 2);
  coreGeo.translate(0, 0, -1.5);
  const outerMat = new THREE.MeshBasicMaterial({
    color: trail.glow,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xe6faff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const outer = new THREE.Mesh(outerGeo, outerMat);
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(outer, core);
  group.userData.outer = outer;
  group.userData.core = core;
  group.userData.trailColor = trail.id;
  group.userData.rainbow = trail.id === "rainbow";
  return group;
}

function stepExhaustTrail(trail, origin, time, dt, boosting, quality, back, throttle = 0.45, braking = false) {
  if (!trail || !trail.userData || !trail.userData.outer) return;
  const thr = boosting ? 1.65 : Math.max(0, throttle == null ? 0.45 : throttle);
  const active = !braking && (boosting || thr > 0.05);
  trail.visible = active;
  if (!active) return;
  const bx = back ? back.x : 0;
  const by = back ? back.y : 0;
  const bz = back ? back.z : -1;
  trail.position.set(origin.x + bx * 2.05, origin.y + by * 2.05 + 0.04, origin.z + bz * 2.05);
  trail.lookAt(trail.position.x - bx, trail.position.y - by, trail.position.z - bz);
  const pulse = 1 + Math.sin(time * 24) * 0.06;
  const lenScale = (boosting ? 1.55 : 0.25 + thr * 0.95) * pulse;
  const radScale = boosting ? 1.15 : 0.55 + thr * 0.45;
  trail.userData.outer.scale.set(radScale, radScale, lenScale);
  trail.userData.core.scale.set(radScale * 0.9, radScale * 0.9, lenScale * 0.92);
  trail.userData.outer.material.opacity = boosting ? 0.52 : Math.min(0.42, thr * 0.42);
  trail.userData.core.material.opacity = boosting ? 0.78 : Math.min(0.62, thr * 0.62);
  if (trail.userData.rainbow) trail.userData.outer.material.color.setHSL((time * 0.35) % 1, 0.9, 0.58);
}

function quenchTrail(trail) {
  if (!trail) return;
  const pos = trail.geometry.attributes.position;
  const life = trail.userData.life;
  for (let i = 0; i < pos.count; i++) {
    life[i] = 0;
    pos.setXYZ(i, 9999, 9999, 9999);
  }
  pos.needsUpdate = true;
  trail.visible = false;
}

let robotDroneProto = null;
let robotDroneState = "idle";
const robotDronePending = [];

function ensureRobotDroneModel() {
  if (robotDroneProto || robotDroneState === "loading") return;
  robotDroneState = "loading";
  new GLTFLoader().load(
    "./assets/models/vanguard_robot_hd.glb?v=1514",
    (gltf) => {
      robotDroneProto = gltf.scene;
      robotDroneProto.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const mat of mats) {
            if (typeof mat.envMapIntensity === "number") mat.envMapIntensity = 1.35;
            mat.needsUpdate = true;
          }
        }
      });
      robotDroneState = "ready";
      while (robotDronePending.length) {
        const job = robotDronePending.shift();
        applyRobotDroneToGroup(job.group, job.fallback, job.opts);
      }
    },
    undefined,
    () => {
      robotDroneState = "error";
    }
  );
  if (typeof window !== "undefined") {
    window.__v15RobotDroneState = () => ({ state: robotDroneState, ready: !!robotDroneProto });
  }
}

function applyRobotDroneToGroup(group, fallback, opts = {}) {
  if (!robotDroneProto || !group || group.getObjectByName("cinematic-robot-hd")) return;
  const model = robotDroneProto.clone(true);
  model.name = "cinematic-robot-hd";
  const visorCol = new THREE.Color(opts.visorColor ?? 0x22e8ff);
  const thrusterCol = new THREE.Color(opts.thrusterColor ?? 0x38b6ff);
  const visorMats = [];
  const thrusterMats = [];

  model.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mat = o.material.clone();
    o.material = mat;
    const n = mat.name || "";
    if (n.includes("Visor_Glow")) {
      mat.color.copy(visorCol);
      mat.emissive.copy(visorCol);
      mat.emissiveIntensity = 2.6;
      visorMats.push(mat);
    } else if (n.includes("Thruster_Glow")) {
      mat.color.copy(thrusterCol);
      mat.emissive.copy(thrusterCol);
      mat.emissiveIntensity = 2.8;
      thrusterMats.push(mat);
    } else if (opts.hostile && n.includes("Titanium_Brushed")) {
      mat.color.setHex(0x8892a2);
    }
    mat.needsUpdate = true;
  });

  const sc = opts.scale ?? 1.15;
  model.scale.setScalar(sc);
  const baseY = opts.offsetY ?? 0;
  model.position.set(opts.offsetX ?? 0, baseY, opts.offsetZ ?? 0);
  if (opts.rotY) model.rotation.y = opts.rotY;
  group.add(model);
  if (fallback) fallback.visible = false;

  group.userData.robotRig = {
    model,
    head: model.getObjectByName("Head_Assembly"),
    armL: model.getObjectByName("Arm_L"),
    armR: model.getObjectByName("Arm_R"),
    visorMats,
    thrusterMats,
    baseY,
    seed: Math.random() * Math.PI * 2,
  };
}

function attachRobotDrone(group, fallback, opts = {}) {
  ensureRobotDroneModel();
  if (robotDroneProto) {
    applyRobotDroneToGroup(group, fallback, opts);
  } else {
    robotDronePending.push({ group, fallback, opts });
  }
}

function updateRobotDrone(group, time) {
  const rig = group && group.userData && group.userData.robotRig;
  if (!rig) return;
  const s = rig.seed;
  rig.model.position.y = rig.baseY + Math.sin(time * 2.8 + s) * 0.08;
  if (rig.head) rig.head.rotation.y = Math.sin(time * 1.4 + s) * 0.22;
  if (rig.armL) rig.armL.rotation.x = Math.sin(time * 2.4 + s) * 0.12;
  if (rig.armR) rig.armR.rotation.x = Math.sin(time * 2.4 + s + Math.PI) * 0.12;
  const pulse = 2.25 + 0.65 * Math.sin(time * 5.2 + s);
  for (const m of rig.visorMats) m.emissiveIntensity = pulse;
  const tPulse = 2.45 + 0.75 * Math.sin(time * 7.4 + s);
  for (const m of rig.thrusterMats) m.emissiveIntensity = tPulse;
}

function makeEnemy(type) {
  const g = new THREE.Group();
  const hostile = type === "gunship" ? 0x6a4a88 : type === "interceptor" ? 0x8a3048 : 0x6a3030;
  const accent = type === "gunship" ? 0xc9a0ff : type === "interceptor" ? 0xff6aa8 : 0xff6a4a;
  const hull = hullMaterial(hostile);
  hull.emissive = new THREE.Color(accent);
  hull.emissiveIntensity = 0.16;
  if (type === "fighter" || type === "interceptor") {
    const wide = type === "interceptor";
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, wide ? 2.1 : 2.4, 20), hull);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 20), hull);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = wide ? -1.4 : -1.55;
    g.add(nose);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), glassMat());
    canopy.scale.set(0.8, 0.5, 1.3);
    canopy.position.set(0, 0.22, -0.35);
    canopy.name = "canopy";
    g.add(canopy);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(flatPlate(wide ? 1.7 : 1.35, 0.48, 0.06), hull);
      wing.rotation.y = side * 0.35;
      wing.position.set(side * (wide ? 0.95 : 0.78), 0, 0.15);
      g.add(wing);
      const nacelle = addNacelle(g, side * (wide ? 1.15 : 0.95), -0.04, 0.85, 1.15, accent, 0.72);
      nacelle.rotation.y = Math.PI;
    }
    addNavLights(g, wide ? 1.45 : 1.2, 0.12);
  } else if (type === "gunship") {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 2.8, 22), hull);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.3, 20), hull);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -1.9;
    g.add(nose);
    const bridge = new THREE.Mesh(beveledPlate(1.1, 1.3, 0.45), hull);
    bridge.position.set(0, 0.7, -0.2);
    g.add(bridge);
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), glassMat());
    canopy.scale.set(1.2, 0.55, 1.1);
    canopy.position.set(0, 0.95, -0.35);
    canopy.name = "canopy";
    g.add(canopy);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(flatPlate(0.7, 1.6, 0.22), hull);
      pod.position.set(side * 1.15, -0.05, 0.2);
      g.add(pod);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 12), darkMat());
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(side * 1.15, -0.05, -0.9);
      g.add(barrel);
      const nacelle = addNacelle(g, side * 0.7, -0.35, 1.15, 1.3, accent, 0.85);
      nacelle.rotation.y = Math.PI;
    }
    addNavLights(g, 1.5, 0.4);
  } else {
    const fallback = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), hull);
    fallback.add(core);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 24), hull);
    ring.rotation.x = Math.PI / 2;
    fallback.add(ring);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 1.25, 12), darkMat());
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.9;
    fallback.add(barrel);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), glowMat(accent, 1.8));
    eye.position.z = -0.42;
    eye.name = "intake-glow";
    fallback.add(eye);
    addNavLights(fallback, 0.7, 0.2);
    g.add(fallback);
    g.userData.isRobotDrone = true;
    attachRobotDrone(g, fallback, { visorColor: accent, thrusterColor: 0xff8833, hostile: true, scale: 1.2 });
  }
  const lamp = new THREE.PointLight(accent, 0.45, 5);
  lamp.position.set(0, 0.1, 0.8);
  g.add(lamp);
  g.userData.enemyShip = true;
  return g;
}

function rockGeometry(radius) {
  const geo = new THREE.IcosahedronGeometry(radius, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.78 + 0.22 * Math.sin(x * 3.1 + y * 2.4) * Math.cos(z * 2.7 + x);
    pos.setXYZ(i, x * n, y * n * 0.92, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

function holoScreen(title, accent) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#041018";
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = accent;
  ctx.font = "700 22px sans-serif";
  ctx.fillText(title, 16, 32);
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 5; i++) ctx.fillRect(16, 48 + i * 13, 80 + (i * 27) % 140, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92 });
}

function makeCockpitRig() {
  const g = new THREE.Group();
  const mfd = createCockpitMFDs();
  g.userData.mfd = mfd;
  g.userData.mfdMeshes = [];

  const planetBounce = new THREE.PointLight(0x55a8ff, 1.5, 4.6);
  planetBounce.position.set(0, 0.38, -0.88);
  g.add(planetBounce);
  g.userData.planetBounce = planetBounce;

  const mfdBounce = new THREE.PointLight(0x3fe0ff, 0.75, 2.4);
  mfdBounce.position.set(0, -0.16, -0.62);
  g.add(mfdBounce);
  g.userData.mfdBounce = mfdBounce;

  const warmFill = new THREE.PointLight(0xffdfb8, 0.65, 3.4);
  warmFill.position.set(0, 0.28, 0.12);
  g.add(warmFill);

  const sideFillL = new THREE.PointLight(0x7cc8ff, 0.35, 2.2);
  sideFillL.position.set(-0.55, -0.05, -0.22);
  const sideFillR = new THREE.PointLight(0x7cc8ff, 0.35, 2.2);
  sideFillR.position.set(0.55, -0.05, -0.22);
  g.add(sideFillL, sideFillR);

  const fallback = new THREE.Group();
  const fbDash = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.3, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.5, metalness: 0.6 })
  );
  fbDash.position.set(0, -0.45, -0.95);
  fallback.add(fbDash);
  g.add(fallback);

  new GLTFLoader().load(
    "./assets/models/vanguard_bridge_hd.glb?v=1511",
    (gltf) => {
      const hd = gltf.scene;
      hd.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          m.fog = false;
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          if (o.name === "CanopyGlass") {
            m.transparent = true;
            m.opacity = 0.045;
            m.depthWrite = false;
            m.roughness = 0.06;
            m.metalness = 0.12;
          }
          m.needsUpdate = true;
        }
      });
      g.userData.mfdMeshes = mfd.bindToBridge(hd);
      g.userData.flightStick = hd.getObjectByName("FlightStick") || null;
      g.userData.throttleLever = hd.getObjectByName("ThrottleLever") || null;
      fallback.visible = false;
      g.add(hd);
      g.userData.blenderBridge = hd;
    },
    undefined,
    (err) => { console.warn("Cockpit GLB load failed:", err); }
  );
  g.position.set(0, 0, 0);
  return g;
}

function makeBoss(crimson) {
  const g = new THREE.Group();
  const hull = hullMaterial(crimson ? 0x8a4050 : 0x8a96a8);
  hull.emissive = new THREE.Color(crimson ? 0x3a1018 : 0x102030);
  hull.emissiveIntensity = 0.16;
  const plate = hullMaterial(0xb0bcc8);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.6, 12.5, 28), hull);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.05, 4.6, 28), hull);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -8.2;
  g.add(nose);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(flatPlate(6.6, 3.3, 0.32), plate);
    wing.position.set(side * 4.6, -0.2, 0.4);
    wing.rotation.z = side * 0.08;
    g.add(wing);
    const nacelle = addNacelle(g, side * 3.3, -0.7, 2.4, 3.6, crimson ? 0xff6a4a : 0x7ad7ff, 2.4);
    nacelle.rotation.y = Math.PI;
    const battery = new THREE.Mesh(beveledPlate(0.7, 1.4, 0.35), plate);
    battery.position.set(side * 2.4, 0.9, -1.4);
    g.add(battery);
  }
  const bridge = new THREE.Mesh(beveledPlate(2.3, 2.7, 1.15), plate);
  bridge.position.set(0, 2.15, -1.2);
  g.add(bridge);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.7, 18, 12), glassMat());
  canopy.scale.set(1.3, 0.55, 1.2);
  canopy.position.set(0, 2.7, -1.5);
  canopy.name = "canopy";
  g.add(canopy);
  const spine = new THREE.Mesh(beveledPlate(0.4, 8.2, 0.42), plate);
  spine.rotation.x = Math.PI / 2;
  spine.position.set(0, 2.3, 1.2);
  g.add(spine);
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.7, 20, 14),
    new THREE.MeshBasicMaterial({ color: crimson ? 0xff6a4a : 0x7af6ff })
  );
  core.position.set(0, 0.15, -4.2);
  core.name = "intake-glow";
  g.add(core);
  for (let i = 0; i < 10; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.07, 8, 28), plate);
    rib.position.z = -4.2 + i * 1.05;
    g.add(rib);
  }
  addNavLights(g, 6.4, 0.4);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  g.userData.turrets = [];
  g.userData.weaks = [];
  return g;
}

const SPACE_DARK = 0x020612;

function showWebglNotice(detail) {
  const notice = document.getElementById("webgl-notice");
  if (!notice) return;
  notice.classList.remove("hidden");
  const text = notice.querySelector("p");
  if (text && detail) text.textContent = detail;
}

function probeWebGL2() {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    if (!gl) return false;
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

function replaceGameCanvas(canvas) {
  const next = document.createElement("canvas");
  next.id = canvas.id || "game";
  next.width = canvas.width || 1280;
  next.height = canvas.height || 720;
  next.style.background = "#020612";
  canvas.replaceWith(next);
  return next;
}

function createFallbackRenderer(canvas) {
  if (canvas) canvas.style.background = "#020612";
  showWebglNotice("This browser could not start WebGL, so the space scene cannot draw. Menus still work. Turn on hardware acceleration, or open the game in Chrome or Edge.");
  const noop = () => {};
  return {
    ok: false,
    canvas,
    handleEvents: noop,
    setHangarColor: noop,
    setQuality: () => "med",
    getQuality: () => "med",
    setCameraMode: noop,
    getCameraMode: () => "chase",
    drawHangar: noop,
    drawDock: noop,
    draw: noop,
    drawRecon: noop,
    drawEva: noop,
    drawDyson: noop,
    drawInterior: () => "bridge",
    projectLabels: () => [],
    projectPoint: () => null,
    recoverFromRenderError: noop,
  };
}

function requestWebGL2(canvas, attrs) {
  try {
    return canvas.getContext("webgl2", attrs);
  } catch {
    return null;
  }
}

function createGLRenderer(canvas) {
  const attempts = [
    { antialias: true, alpha: false, preserveDrawingBuffer: typeof location !== "undefined" && location.search.includes("capture=1"), powerPreference: "high-performance", failIfMajorPerformanceCaveat: false },
    { antialias: false, alpha: false, failIfMajorPerformanceCaveat: false },
    { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: "default", failIfMajorPerformanceCaveat: false },
  ];
  let target = canvas;
  let lastError = null;
  for (let i = 0; i < attempts.length; i++) {
    const context = requestWebGL2(target, attempts[i]);
    if (!context) {
      lastError = new Error("WebGL context was null");
      try {
        target = replaceGameCanvas(target);
      } catch {
        break;
      }
      continue;
    }
    try {
      const renderer = new THREE.WebGLRenderer({ canvas: target, context, ...attempts[i] });
      if (!renderer.getContext()) throw new Error("WebGL context was null");
      return { renderer, canvas: target, attempt: i };
    } catch (err) {
      lastError = err;
      try {
        target = replaceGameCanvas(target);
      } catch {
        break;
      }
    }
  }
  const error = lastError || new Error("WebGL unavailable");
  error.canvas = target;
  throw error;
}

export function createRenderer(canvas) {
  if (canvas) canvas.style.background = "#020612";
  if (!probeWebGL2()) return createFallbackRenderer(canvas);
  let created;
  try {
    created = createGLRenderer(canvas);
  } catch (err) {
    console.error("Vanguard Rift WebGL init failed", err);
    return createFallbackRenderer((err && err.canvas) || canvas);
  }
  try {
    return buildScene(created.renderer, created.canvas, created.attempt);
  } catch (err) {
    console.error("Vanguard Rift scene init failed", err);
    return createFallbackRenderer(created.canvas);
  }
}

function vrIsAppleTouchDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS 13+ Safari reports a desktop Mac user agent
  return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
}
const VR_IOS = vrIsAppleTouchDevice();
function buildScene(renderer, canvas, attempt) {
  let quality = attempt > 0 ? "med" : "high";
  // iOS/iPadOS: skip the bloom composer entirely so its half-float render targets are never allocated.
  let useComposer = attempt === 0 && !VR_IOS;
  renderer.setPixelRatio(attempt > 0 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  const initW = Math.min(1920, Math.max(1280, window.innerWidth || 1920));
  const initH = Math.min(1080, Math.max(720, window.innerHeight || 1080));
  renderer.setSize(initW, initH, false);
  renderer.setClearColor(SPACE_DARK, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping || THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.66;
  renderer.shadowMap.enabled = attempt === 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.clear();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SPACE_DARK);
  const camera = new THREE.PerspectiveCamera(62, 1280 / 720, 0.35, 650);
  const hemi = new THREE.HemisphereLight(0x8eb6ff, 0x080810, 0.42);
  const key = new THREE.DirectionalLight(0xfff1d2, 1.85);
  key.position.set(48, 28, -18);
  key.castShadow = attempt === 0;
  key.shadow.mapSize.set(VR_IOS ? 512 : 2048, VR_IOS ? 512 : 2048);
  key.shadow.bias = -0.00028;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 2.4;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 220;
  key.shadow.camera.left = -36;
  key.shadow.camera.right = 36;
  key.shadow.camera.top = 36;
  key.shadow.camera.bottom = -36;
  scene.add(key.target);
  const rim = new THREE.DirectionalLight(0x5cf0ff, 0.22);
  rim.position.set(-8, 2, 10);
  scene.add(hemi, key, rim);
  const planets = createPlanetField(scene, renderer.capabilities.getMaxAnisotropy(), renderer);
  const wormholePortal = createWormholePortal();
  scene.add(wormholePortal);
  const reentry = createReentryScene(renderer);
  scene.add(reentry.root);
  let reentryActive = false;
  function setReentryMode(active) {
    if (reentryActive === active) return;
    reentryActive = active;
    if (!active) reentry.hide();
    stars.visible = !active;
    nebula.visible = !active;
    renderer.toneMappingExposure = active ? 0.68 : 0.66;
    key.intensity = active ? 0.30 : 1.85;
    hemi.intensity = active ? 0.18 : 0.42;
    rim.intensity = active ? 0.12 : 0.22;
    if (useComposer && bloom && typeof bloom.strength === "number") {
      if (active) {
        bloom.enabled = true;
        bloom.strength = 0.34;
        bloom.radius = 0.52;
        bloom.threshold = 0.74;
      } else {
        const high = quality === "high";
        bloom.enabled = high && useComposer;
        bloom.strength = high ? 0.22 : 0.05;
        bloom.radius = 0.4;
        bloom.threshold = 0.55;
      }
    }
  }

  // Live 3D Route Plotter flight-path ribbon & pulsing waypoint beacons
  const routeGroup = new THREE.Group();
  routeGroup.visible = false;
  const routeLineGeo = new THREE.BufferGeometry();
  const routeLineMat = new THREE.LineBasicMaterial({ color: 0x5cf0ff, transparent: true, opacity: 0.88, fog: false, depthWrite: false });
  const routeLine = new THREE.Line(routeLineGeo, routeLineMat);
  routeLine.frustumCulled = false;
  routeGroup.add(routeLine);
  const routeRings = [];
  for (let i = 0; i < 6; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.2, 0.14, 10, 32),
      new THREE.MeshBasicMaterial({ color: i === 0 ? 0xffe08a : 0x5cf0ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    ring.visible = false;
    routeGroup.add(ring);
    routeRings.push(ring);
  }
  scene.add(routeGroup);

  function updateRouteRibbon(state, me, routeStops, time) {
    if (!state || !me || !routeStops || !routeStops.length || (state.phase !== "stage" && state.phase !== "briefing")) {
      routeGroup.visible = false;
      return;
    }
    const sec = state.sector || "earth";
    const layout = ORBIT_LAYOUTS[sec] || [];
    const portal = WORMHOLE_PORTALS[sec] || null;
    const pts = [new THREE.Vector3(me.x, me.y - 0.35, me.z || state.z || 0)];
    let ringIdx = 0;
    for (const r of routeRings) r.visible = false;

    for (let s = 0; s < routeStops.length && pts.length < 7; s++) {
      const stopId = routeStops[s];
      let target = null;
      if (portal && (stopId === portal.id || stopId === "wormhole" || stopId === "wormhole_return")) {
        target = new THREE.Vector3(portal.pos[0], portal.pos[1], portal.pos[2]);
      } else {
        const body = layout.find((b) => b.id === stopId);
        if (body) target = new THREE.Vector3(body.pos[0], body.pos[1], body.pos[2]);
      }
      if (!target && s === 0) {
        const yaw = me.yaw || 0;
        target = new THREE.Vector3(me.x + Math.sin(yaw) * 18, me.y + 4, (me.z || 0) + 120);
      }
      if (target) {
        if (s === 0) {
          const start = pts[0];
          const dir = target.clone().sub(start);
          const dist = dir.length();
          if (dist > 14) {
            for (const frac of [0.22, 0.48, 0.74]) {
              if (ringIdx >= routeRings.length) break;
              const p = start.clone().addScaledVector(dir, frac);
              const ring = routeRings[ringIdx++];
              ring.visible = true;
              ring.position.copy(p);
              ring.lookAt(target);
              const pulse = 0.85 + 0.25 * Math.sin(time * 4.5 - frac * 6.0);
              ring.scale.setScalar(pulse);
            }
          }
        }
        pts.push(target);
      }
    }
    if (pts.length < 2) {
      routeGroup.visible = false;
      return;
    }
    routeLineGeo.setFromPoints(pts);
    routeGroup.visible = true;
  }

  let composer = null;
  let bloom = { enabled: false, strength: 0 };
  if (useComposer) {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.22, 0.4, 0.55);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch (err) {
      console.warn("Vanguard Rift post-processing unavailable, drawing directly", err);
      composer = null;
      useComposer = false;
      bloom = { enabled: false, strength: 0 };
    }
  }

  function present() {
    if (planets && planets.updateLod) planets.updateLod(camera.position);
    try {
      if (useComposer && composer) composer.render();
      else renderer.render(scene, camera);
    } catch (err) {
      if (useComposer) {
        useComposer = false;
        bloom.enabled = false;
        renderer.render(scene, camera);
        return;
      }
      if (renderer.shadowMap.enabled) {
        renderer.shadowMap.enabled = false;
        renderer.render(scene, camera);
        return;
      }
      throw err;
    }
  }

  const starGeo = new THREE.BufferGeometry();
  const starCount = 900;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 180;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 100;
    starPos[i * 3 + 2] = Math.random() * 260;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdde8ff, size: 2.0, sizeAttenuation: false, transparent: true, opacity: 0.85 }));
  scene.add(stars);

  const nebula = new THREE.Group();
  scene.add(nebula);
  function rebuildNebula(palette) {
    while (nebula.children.length) {
      const c = nebula.children.pop();
      c.material.map?.dispose();
      c.material.dispose();
    }
    const colors = palette === "mars" ? ["#ff7a4a", "#c45a32", "#7a2818"] : palette === "jupiter" || palette === "saturn" ? ["#e0b070", "#c48a4a", "#6a4a28"] : ["#3a6cff", "#7eb6ff", "#1aa7c4"];
    for (let i = 0; i < 7; i++) {
      const c = document.createElement("canvas");
      c.width = 128;
      c.height = 128;
      const g = c.getContext("2d");
      const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
      grd.addColorStop(0, colors[i % colors.length]);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }));
      sprite.scale.set(40 + i * 6, 24 + i * 3, 1);
      sprite.position.set((i - 3) * 16, (i % 3) * 6 - 4, 40 + i * 18);
      nebula.add(sprite);
    }
  }
  rebuildNebula("earth");

  const trench = new THREE.Group();
  const trenchMat = mat(0x4a1820, 0xff4f6a, 0.12);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 16, 220), trenchMat);
    wall.position.set(side * 14, 0, 80);
    trench.add(wall);
  }
  trench.visible = false;
  scene.add(trench);

  const hangarShip = makeShip("cyan", "lancer", 1);
  const hangarDrone = new THREE.Group();
  hangarDrone.visible = false;
  attachRobotDrone(hangarDrone, null, { visorColor: 0x22e8ff, thrusterColor: 0x38b6ff, hostile: false, scale: 0.95 });
  scene.add(hangarDrone);
  const planetShine = new THREE.DirectionalLight(0x7eb6ff, 0.55);
  planetShine.position.set(-18, 4, 8);
  scene.add(planetShine);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0c1424);
  const envDome = new THREE.Mesh(
    new THREE.SphereGeometry(28, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x1a2a44, side: THREE.BackSide })
  );
  envScene.add(envDome);
  const addSoftbox = (color, pos, scale) => {
    const box = new THREE.Mesh(
      new THREE.PlaneGeometry(scale[0], scale[1]),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    box.position.set(pos[0], pos[1], pos[2]);
    box.lookAt(0, 0, 0);
    envScene.add(box);
  };
  addSoftbox(0xfff6e6, [12, 14, 10], [16, 10]);
  addSoftbox(0xaad8ff, [-14, 8, -6], [18, 12]);
  addSoftbox(0xd8eeff, [0, 18, -4], [22, 14]);
  addSoftbox(0x3a5a84, [0, -14, 6], [24, 18]);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  const cities = {
    haven: makeOneillCity("haven"),
    arcadia: makeOneillCity("arcadia"),
    lumen: makeOneillCity("lumen"),
    tidehaven: makeOneillCity("tidehaven"),
    halo: makeOneillCity("halo"),
  };
  for (const city of Object.values(cities)) {
    city.visible = false;
    scene.add(city);
  }
  const skyCache = new Map();
  function skyTexture(galaxyId) {
    if (!skyCache.has(galaxyId)) {
      const tex = new THREE.CanvasTexture(makeGalaxySky(galaxyId));
      tex.colorSpace = THREE.SRGBColorSpace;
      skyCache.set(galaxyId, tex);
    }
    return skyCache.get(galaxyId);
  }
  const tunnel = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(7 + i * 0.15, 0.04, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.0 })
    );
    ring.userData.slot = i;
    tunnel.add(ring);
  }
  tunnel.visible = false;
  scene.add(tunnel);
  const reconRoot = new THREE.Group();
  reconRoot.visible = false;
  scene.add(reconRoot);
  let reconLod = -1;
  let reconWorld = "";
  const reconSites = new Map();
  const evaRoot = new THREE.Group();
  evaRoot.visible = false;
  scene.add(evaRoot);
  const evaCrew = new Map();
  const evaRobots = new Map();
  const skimRig = createSkimRig();
  scene.add(skimRig.root);
  let skimShip = null;
  const puffMat = new THREE.SpriteMaterial({
    color: 0xe7f4ff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const evaPuffs = [];
  let evaWorld = "";
  let evaQuality = "";
  let evaLamp = null;
  let evaShot = "";
  let evaInspect = { textureSize: 0, explorerLimbs: [], robots: 0, glb: false, mapsReady: false, robotSource: "", robotPos: [] };
  loadPass2Robot();
  ensureRobotDroneModel();
  const outposts = new THREE.Group();
  scene.add(outposts);
  function seedOutposts() {
    const spots = [
      ["beacon", 18, 8, 40],
      ["hive", -16, 7, 46],
      ["enclave", 20, 10, 50],
    ];
    for (const [type, x, y, z] of spots) {
      const mesh = makeAlien(type);
      mesh.position.set(x, y, z);
      mesh.userData.spot = type;
      outposts.add(mesh);
    }
  }
  seedOutposts();

  function markShadows(root, cast = true, receive = true) {
    if (!root) return;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const glow = o.name === "flame" || o.name === "flame-core" || o.name === "strobe-port" || o.name === "strobe-starboard" || o.name === "beacon-lamp" || o.name === "approach" || o.name === "nav-port" || o.name === "nav-starboard" || o.name === "nav-tail" || o.name === "intake-glow" || o.name === "throat" || o.name === "holo" || o.name === "canopy";
      const glassy = o.material && o.material.transparent && o.material.opacity < 0.92;
      o.castShadow = cast && !glow && !glassy;
      o.receiveShadow = receive && !glow;
    });
  }

  function aimSun(target, extent, lift = 28) {
    key.target.position.copy(target);
    key.target.updateMatrixWorld();
    key.position.set(target.x + 26, target.y + lift, target.z - 18);
    const cam = key.shadow.camera;
    cam.left = -extent;
    cam.right = extent;
    cam.top = extent;
    cam.bottom = -extent;
    cam.near = 1;
    cam.far = extent * 6;
    cam.updateProjectionMatrix();
    key.castShadow = renderer.shadowMap.enabled;
  }

  const dysonExterior = {};
  const dysonInterior = {};
  for (const id of ["vesper", "nacre", "ember"]) {
    dysonExterior[id] = makeDysonSphere(id);
    dysonInterior[id] = makeDysonInterior(id);
    dysonExterior[id].visible = false;
    dysonInterior[id].visible = false;
    markShadows(dysonExterior[id]);
    markShadows(dysonInterior[id]);
    scene.add(dysonExterior[id], dysonInterior[id]);
  }
  const collector = makeCollectorRing("vesper");
  collector.visible = false;
  markShadows(collector);
  scene.add(collector);

  function hideDyson() {
    for (const mesh of Object.values(dysonExterior)) mesh.visible = false;
    for (const mesh of Object.values(dysonInterior)) mesh.visible = false;
    collector.visible = false;
  }

  function placeDyson(id, z, time, scale, pos) {
    hideDyson();
    const sphere = dysonExterior[id] || dysonExterior.vesper;
    sphere.visible = true;
    sphere.position.copy(pos);
    sphere.scale.setScalar(scale);
    updateDyson(sphere, time);
    collector.visible = true;
    collector.position.set(0, 0.8, z + 18);
    collector.rotation.z = time * 0.2;
    return sphere;
  }

  const contact = (() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const g = canvas.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    grd.addColorStop(0, "rgba(0,0,0,0.78)");
    grd.addColorStop(0.42, "rgba(0,0,0,0.32)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  })();

  for (const city of Object.values(cities)) markShadows(city);
  markShadows(hangarShip);
  const commandPost = makeCommandPost();
  commandPost.visible = false;
  scene.add(commandPost);
  const backdrop = createBackdrop(scene);

  const shipKey = new THREE.DirectionalLight(0xfff6e8, 1.35);
  shipKey.position.set(3, 5, 4);
  const shipRim = new THREE.DirectionalLight(0x9ad8ff, 0.85);
  shipRim.position.set(-4, 2, -3);
  scene.add(shipKey, shipRim);
  let cameraMode = "cockpit";
  let camBlend = 0;
  const smoothCamPos = new THREE.Vector3();
  const smoothCamLook = new THREE.Vector3();
  let smoothCamReady = false;
  hangarShip.position.set(0, 0, 0);
  scene.add(hangarShip);

  const actors = {
    players: new Map(),
    enemies: new Map(),
    hazards: new Map(),
    pickups: new Map(),
    repairs: new Map(),
    stations: new Map(),
    bullets: [],
  };
  const shipInterior = makeShipInterior();
  scene.add(shipInterior);
  const rockMap = new THREE.TextureLoader().load("./assets/textures/rocky_terrain_02/rocky_terrain_02_diff_1k.jpg");
  rockMap.colorSpace = THREE.SRGBColorSpace;
  rockMap.wrapS = THREE.RepeatWrapping;
  rockMap.wrapT = THREE.RepeatWrapping;
  const rockNormal = new THREE.TextureLoader().load("./assets/textures/rocky_terrain_02/rocky_terrain_02_nor_gl_1k.jpg");
  rockNormal.wrapS = THREE.RepeatWrapping;
  rockNormal.wrapT = THREE.RepeatWrapping;
  const boulderProto = new THREE.Group();
  {
    const bGeo = new THREE.DodecahedronGeometry(0.65, 1);
    const bMat = new THREE.MeshStandardMaterial({
      map: rockMap,
      normalMap: rockNormal,
      roughness: 0.92,
      metalness: 0.05,
    });
    const bMesh = new THREE.Mesh(bGeo, bMat);
    bMesh.scale.set(1.15, 0.78, 0.95);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    boulderProto.add(bMesh);
  }
  const cockpitRig = makeCockpitRig();
  scene.add(cockpitRig);
  let cockpitLookYaw = 0;
  let cockpitLookPitch = 0;
  let smoothLookYaw = 0;
  let smoothLookPitch = 0;
  const cockpitRaycaster = new THREE.Raycaster();
  const PLANET_BOUNCE_COLORS = {
    earth: 0x4aa8ff, moon: 0xc8d4e2, mars: 0xe86f3a, phobos: 0xb09884, deimos: 0xa89280,
    jupiter: 0xe5b070, europa: 0xb8d8f0, io: 0xf0cc58, ganymede: 0xb8aa98, callisto: 0x8e8074,
    saturn: 0xf2d694, titan: 0xe0a850, enceladus: 0xd8f0ff, uranus: 0x7ae2f0, neptune: 0x4678ff,
    pluto: 0xd8b89e, mercury: 0xb8b0a6, venus: 0xf2c872, sun: 0xffd27a,
    veyra: 0x8c6cff, nyx: 0x5c8aff, ravel: 0xff70a6, eddy: 0x4cffd0, cinder: 0xff6a3a, brim: 0xffb040,
  };
  scene.add(camera);
  cockpitRig.visible = false;
  let bossMesh = null;
  let beaconMesh = null;
  let guideChevron = null;
  let reticle = null;
  let paletteName = "earth";
  const streaks = new THREE.Group();
  const streakMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, fog: false, depthWrite: false });
  for (let i = 0; i < 180; i++) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 18)]);
    const line = new THREE.Line(geo, streakMat);
    line.userData.seed = Math.random();
    line.frustumCulled = false;
    streaks.add(line);
  }
  scene.add(streaks);
  const bursts = [];
  const labels = document.getElementById("labels");

  function applyPalette(name) {
    hemi.intensity = 0.42;
    key.intensity = 1.85;
    if (name === paletteName && scene.fog) return;
    paletteName = name;
    const p = PALETTES[name] || PALETTES.earth;
    scene.background = new THREE.Color(p.bg);
    scene.fog = new THREE.Fog(p.fog, 90, 340);
    scene.userData.paletteBg = p.bg;
    hemi.color.set(p.hemi);
    key.color.set(p.key);
    rim.color.set(p.rim);
    trench.visible = !!p.trench;
    rebuildNebula(name);
  }
  applyPalette("earth");

  function ensureReticle() {
    if (reticle) return reticle;
    reticle = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.035, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0x9af6ff })
    );
    reticle.add(ring);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    reticle.add(dot);
    scene.add(reticle);
    return reticle;
  }

  function syncMap(map, list, factory, update) {
    const seen = new Set();
    for (const item of list || []) {
      seen.add(item.id);
      let mesh = map.get(item.id);
      if (!mesh) {
        mesh = factory(item);
        map.set(item.id, mesh);
        scene.add(mesh);
      }
      update(mesh, item);
    }
    for (const [id, mesh] of map) {
      if (!seen.has(id)) {
        if (mesh.userData && mesh.userData.trail) scene.remove(mesh.userData.trail);
        scene.remove(mesh);
        map.delete(id);
      }
    }
  }



  // --- EVA ground contact -------------------------------------------------
  // Plants articulated EVA figures so the lowest sole vertex rests on the
  // highest rendered surface under the feet (terrain mesh raycast + landing pad),
  // correcting model pivot offsets, walk-cycle hip bob / knee bend and slopes.
  const evaGroundRay = new THREE.Raycaster();
  const evaGroundVec = new THREE.Vector3();
  const evaGroundDown = new THREE.Vector3(0, -1, 0);
  function evaSurfaceMeshes() {
    const list = [];
    reconRoot.updateMatrixWorld(true);
    evaRoot.updateMatrixWorld(true);
    reconRoot.traverse((o) => {
      if (o.isMesh && o.geometry && o.geometry.type === "PlaneGeometry" && o.visible) list.push(o);
    });
    evaRoot.traverse((o) => {
      if (o.isMesh && o.visible && /^landing-pad/.test(o.name || "")) list.push(o);
    });
    return list;
  }
  function evaSurfaceY(meshes, x, z, fallback) {
    evaGroundRay.set(evaGroundVec.set(x, 60, z), evaGroundDown);
    evaGroundRay.far = 140;
    const hits = evaGroundRay.intersectObjects(meshes, false);
    return hits.length ? hits[0].point.y : fallback;
  }
  function lowestSoleY(mesh) {
    let minY = Infinity;
    const feet = ["Foot_L", "Foot_R"].map((n) => mesh.getObjectByName(n)).filter(Boolean);
    const roots = feet.length ? feet : [mesh];
    for (const r of roots) {
      r.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          evaGroundVec.fromBufferAttribute(pos, i);
          if (o.isSkinnedMesh && o.applyBoneTransform) o.applyBoneTransform(i, evaGroundVec);
          evaGroundVec.applyMatrix4(o.matrixWorld);
          if (evaGroundVec.y < minY) minY = evaGroundVec.y;
        }
      });
    }
    return minY;
  }
  function plantEvaOnGround(mesh, meshes, fallbackGround, airborne = 0) {
    if (!mesh) return null;
    mesh.updateMatrixWorld(true);
    const pts = [];
    for (const n of ["Foot_L", "Foot_R"]) {
      const f = mesh.getObjectByName(n);
      if (f) {
        const wp = new THREE.Vector3();
        f.getWorldPosition(wp);
        pts.push([wp.x, wp.z]);
      }
    }
    const wp = new THREE.Vector3();
    mesh.getWorldPosition(wp);
    pts.push([wp.x, wp.z]);
    let ground = -Infinity;
    for (const [x, z] of pts) {
      const y = evaSurfaceY(meshes, x, z, fallbackGround);
      if (y > ground) ground = y;
    }
    if (!Number.isFinite(ground)) ground = fallbackGround;
    const sole = lowestSoleY(mesh);
    if (!Number.isFinite(sole)) return null;
    const want = ground + 0.008 + Math.max(0, airborne);
    mesh.position.y += want - sole;
    mesh.updateMatrixWorld(true);
    mesh.userData.groundContact = { soleY: sole, groundY: ground, shift: want - sole };
    return mesh.userData.groundContact;
  }

  function burst(x, y, z, size) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    const n = (quality === "med" ? 5 : 12) + Math.floor(size * (quality === "med" ? 4 : 9));
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.12 + Math.random() * 0.18 * size, 6, 6),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb347 : 0xff5a3a, transparent: true, opacity: 1 })
      );
      p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
      group.add(p);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0.9 })
    );
    group.add(ring);
    scene.add(group);
    bursts.push({ group, life: 1.15 + size * 0.25, max: 1.15 + size * 0.25 });
  }


  const ringFlashes = [];
  // Pre-built, reused ring-bonus effects: no geometry/material creation (and no shader churn)
  // at the moment the ship passes through a ring, which used to hitch on slow phones.
  const ringFlashPool = [];
  const burstPool = [];
  function buildRingFlash() {
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.05, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x9ffcff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const halo = new THREE.Mesh(
      new THREE.CircleGeometry(0.96, 40),
      new THREE.MeshBasicMaterial({ color: 0x5cf0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    group.add(ring, halo);
    group.visible = false;
    scene.add(group);
    return { group, ring, halo };
  }
  function buildBurst() {
    const group = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 6, 6),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb347 : 0xff5a3a, transparent: true, opacity: 0 })
      );
      p.userData.v = new THREE.Vector3();
      group.add(p);
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.06, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, opacity: 0 })
    );
    group.add(ring);
    group.visible = false;
    scene.add(group);
    return group;
  }
  for (let i = 0; i < 3; i++) ringFlashPool.push(buildRingFlash());
  for (let i = 0; i < 3; i++) burstPool.push(buildBurst());
  function pooledBurst(x, y, z) {
    const group = burstPool.find((g) => !g.visible);
    if (!group) return;
    group.position.set(x, y, z);
    group.visible = true;
    for (const child of group.children) {
      child.material.opacity = 1;
      child.scale.setScalar(1);
      child.position.set(0, 0, 0);
      if (child.userData.v) child.userData.v.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    }
    bursts.push({ group, life: 1.45, max: 1.45, pooled: true });
  }
  function ringBonusFlash(x, y, z, r) {
    const item = ringFlashPool.find((f) => !f.group.visible) || ringFlashPool[0];
    let f = ringFlashes.find((e) => e.group === item.group);
    if (!f) {
      f = { group: item.group, ring: item.ring, halo: item.halo, life: 0.7, max: 0.7, base: r };
      ringFlashes.push(f);
    }
    f.life = 0.7;
    f.base = r;
    item.group.position.set(x, y, z);
    item.group.scale.setScalar(r);
    item.group.visible = true;
    item.ring.material.opacity = 0.95;
    item.halo.material.opacity = 0.32;
    pooledBurst(x, y, z);
  }
  function stepRingFlashes(dt) {
    for (let i = ringFlashes.length - 1; i >= 0; i--) {
      const f = ringFlashes[i];
      f.life -= dt;
      const t = Math.max(0, f.life / f.max);
      f.group.scale.setScalar(f.base * (1 + (1 - t) * 0.35));
      f.ring.material.opacity = 0.95 * t;
      f.halo.material.opacity = 0.32 * t;
      if (f.life <= 0) {
        f.group.visible = false;
        ringFlashes.splice(i, 1);
      }
    }
  }

  function handleEvents(events, audio) {
    if (!events) return;
    for (const ev of events) {
      if (ev.kind === "shot" && audio) audio.shot();
      else if (ev.kind === "boom") {
        burst(ev.x || 0, ev.y || 0, ev.z || 0, ev.size || 1);
        if (audio) audio.explosion(ev.size || 1);
      } else if (ev.kind === "spark") burst(ev.x || 0, ev.y || 0, ev.z || 0, 0.4);
      else if (ev.kind === "ring") {
        ringBonusFlash(ev.x || 0, ev.y || 0, ev.z || 0, ev.r || 8);
        if (audio && audio.ring) audio.ring();
      }
      else if (ev.kind === "power" && audio) audio.power();
      else if (ev.kind === "shield" && audio) audio.shield();
      else if (ev.kind === "hurt" && audio) audio.hurt();
      else if (ev.kind === "dash" && audio) audio.dash();
      else if (ev.kind === "nova") {
        burst(ev.x || 0, ev.y || 0, (ev.z || 0) + 8, 2.2);
        if (audio) audio.nova();
      } else if (ev.kind === "bossWarn" && audio) audio.bossWarn();
      else if (ev.kind === "wave" || ev.kind === "clear") {
        if (audio) audio.wave();
      }
    }
  }

  function stepBursts(dt) {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      const fade = Math.max(0, b.life / b.max);
      for (const child of b.group.children) {
        if (child.userData.v) {
          child.position.addScaledVector(child.userData.v, dt);
          child.material.opacity = fade;
        } else {
          child.scale.setScalar(1 + (1 - fade) * 8);
          child.material.opacity = fade;
        }
      }
      if (b.life <= 0) {
        if (b.pooled) b.group.visible = false;
        else scene.remove(b.group);
        bursts.splice(i, 1);
      }
    }
  }

  function placeCameraHangar(time) {
    hangarShip.visible = true;
    camera.position.set(Math.sin(time * 0.25) * 1.2, 1.4, 6.2);
    camera.lookAt(0, 0.2, 0);
    hangarShip.rotation.y = time * 0.7;
    hangarShip.rotation.x = Math.sin(time * 0.6) * 0.08;
    hangarShip.position.set(-1.6, -0.2, 0);
  }

  function hideCombat(keepEva = false) {
    hangarDrone.visible = false;
    wormholePortal.visible = false;
    routeGroup.visible = false;
    shipInterior.visible = false;
    cockpitRig.visible = false;
    for (const map of [actors.players, actors.enemies, actors.hazards, actors.pickups, actors.repairs, actors.stations]) {
      for (const mesh of map.values()) {
        if (mesh.userData && mesh.userData.trail) scene.remove(mesh.userData.trail);
        scene.remove(mesh);
      }
      map.clear();
    }
    if (hangarShip.userData.trail) hangarShip.userData.trail.visible = false;
    for (const b of actors.bullets) scene.remove(b);
    actors.bullets.length = 0;
    if (bossMesh) {
      scene.remove(bossMesh);
      bossMesh = null;
    }
    if (beaconMesh) beaconMesh.visible = false;
    if (guideChevron) guideChevron.visible = false;
    if (reticle) reticle.visible = false;
    if (labels) labels.innerHTML = "";
    contact.visible = false;
    hideDyson();
    commandPost.visible = false;
    skimRig.root.visible = false;
    if (skimShip) skimShip.visible = false;
    if (!keepEva) {
      evaRoot.visible = false;
      for (const mesh of evaCrew.values()) scene.remove(mesh);
      evaCrew.clear();
      for (const mesh of evaRobots.values()) scene.remove(mesh);
      evaRobots.clear();
      if (evaLamp) evaLamp.visible = false;
    }
  }

  function updateLabels(state, localId) {
    if (!labels) return;
    labels.innerHTML = "";
    for (const p of state.players || []) {
      if (p.id === localId || !p.alive) continue;
      const v = new THREE.Vector3(p.x, p.y + 1.3, p.z);
      v.project(camera);
      if (v.z > 1) continue;
      const el = document.createElement("div");
      el.className = "wing-label";
      el.textContent = p.downed ? `${p.shipName || p.name} DOWN` : (p.shipName || p.name);
      el.style.left = `${(v.x * 0.5 + 0.5) * 100}%`;
      el.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`;
      el.style.color = colorById(p.color).glow;
      labels.appendChild(el);
    }
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    showWebglNotice("The 3D view lost its graphics context. Reload the page to restore the space scene.");
  });


  // v15.12: keep renderer size + camera aspect matched to the on-screen canvas (iPhone portrait/landscape)
  function fitToStage() {
    let rw = Math.min(1920, Math.max(1280, window.innerWidth || 1920));
    let rh = Math.min(1080, Math.max(720, window.innerHeight || 1080));
    const cw = canvas.clientWidth || 0;
    const ch = canvas.clientHeight || 0;
    const aspect = cw > 0 && ch > 0 ? cw / ch : 16 / 9;
    if (Math.abs(aspect - 16 / 9) > 0.02) {
      const longSide = 1280;
      if (aspect >= 1) { rw = longSide; rh = Math.round(longSide / aspect); }
      else { rh = longSide; rw = Math.round(longSide * aspect); }
    }
    renderer.setSize(rw, rh, false);
    if (composer) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(rw, rh);
    }
    camera.aspect = rw / rh;
    camera.updateProjectionMatrix();
  }
  let fitTimer = 0;
  const scheduleFit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitToStage, 120); };
  window.addEventListener("resize", scheduleFit);
  window.addEventListener("orientationchange", scheduleFit);
  setTimeout(fitToStage, 0);

  return {
    ok: true,
    canvas,
    recoverFromRenderError() {
      useComposer = false;
      bloom.enabled = false;
      renderer.shadowMap.enabled = false;
      key.castShadow = false;
    },
    handleEvents,
    setHangarColor(colorId) {
      scene.remove(hangarShip);
      const next = makeShip(colorId);
      hangarShip.copy(next);
      // replace by swapping visibility object
      scene.add(next);
      hangarShip.userData.live = next;
    },
    setQuality(level) {
      quality = level === "med" ? "med" : "high";
      const high = quality === "high";
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, high ? 1.5 : 1));
      fitToStage();
      renderer.shadowMap.enabled = high && attempt === 0;
      key.castShadow = high && attempt === 0;
      if (key.shadow.map) {
        key.shadow.map.dispose();
        key.shadow.map = null;
      }
      key.shadow.mapSize.set(high ? 2048 : VR_IOS ? 512 : 1024, high ? 2048 : VR_IOS ? 512 : 1024);
      bloom.enabled = high && useComposer;
      bloom.strength = high ? 0.22 : 0.05;
      stars.material.size = high ? 0.35 : 0.22;
      reconLod = -1;
      return quality;
    },
    getQuality() {
      return quality;
    },
    releaseShadowMapForSuspend() {
      if (key && key.shadow && key.shadow.map) {
        key.shadow.map.dispose();
        key.shadow.map = null;
      }
    },
    setCameraMode(mode) {
      cameraMode = mode === "bird" || mode === "cockpit" || mode === "interior" || mode === "chase" ? mode : "cockpit";
    },
    getCameraMode() {
      return cameraMode;
    },
    setCockpitLook(yawRad, pitchRad) {
      cockpitLookYaw = Math.max(-1.05, Math.min(1.05, yawRad || 0));
      cockpitLookPitch = Math.max(-0.53, Math.min(0.53, pitchRad || 0));
    },
    getCockpitLook() {
      return { yaw: cockpitLookYaw, pitch: cockpitLookPitch };
    },
    pickCockpitMFD(ndcX, ndcY) {
      if (cameraMode !== "cockpit" || !cockpitRig.visible) return null;
      const list = cockpitRig.userData.mfdMeshes || [];
      if (!list.length) return null;
      cockpitRaycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
      const hits = cockpitRaycaster.intersectObjects(list, false);
      return hits.length ? (hits[0].object.userData.mfdName || hits[0].object.name) : null;
    },
    setMFDHover(name) {
      if (cockpitRig.userData.mfd) cockpitRig.userData.mfd.setHover(name);
    },
    cycleMFDRadarRange() {
      return cockpitRig.userData.mfd ? cockpitRig.userData.mfd.cycleRadarRange() : 280;
    },
    cycleMFDTarget() {
      return cockpitRig.userData.mfd ? cockpitRig.userData.mfd.cycleTarget() : null;
    },
    getMFDStats() {
      return cockpitRig.userData.mfd ? cockpitRig.userData.mfd.getStats() : {};
    },
    setEvaShot(mode) {
      evaShot = mode === "close" || mode === "wide" || mode === "walk" ? mode : "";
    },
    inspectEva() {
      const load = robotLoadState();
      return {
        ...evaInspect,
        explorerLimbs: (evaInspect.explorerLimbs || []).slice(),
        robotPos: (evaInspect.robotPos || []).map((p) => ({ ...p })),
        glb: load.ready,
        glbState: load.state,
        glbError: load.error,
        mapsReady: europaMapsReady(),
      };
    },
    drawHangar(time, colorId, layout = "title", classId = "lancer", fit = null, look = null) {
      hideCombat();
      if (layout === "title") {
        hangarShip.visible = false;
        if (hangarShip.userData.live) hangarShip.userData.live.visible = false;
        if (hangarShip.userData.trail) hangarShip.userData.trail.visible = false;
        hangarDrone.visible = false;
        for (const city of Object.values(cities)) city.visible = false;
        outposts.visible = false;
        tunnel.visible = false;
        reconRoot.visible = false;
        trench.visible = false;
        streaks.visible = false;
        contact.visible = false;
        hideDyson();
        planets.hideAll();
        scene.background = new THREE.Color(0x02040a);
        scene.fog = null;
        setReentryMode(true);
        reentry.update(time, camera);
        present();
        return;
      }
      setReentryMode(false);
      hangarShip.visible = false;
      for (const city of Object.values(cities)) city.visible = false;
      outposts.visible = false;
      tunnel.visible = false;
      reconRoot.visible = false;
      const hangarKey = `${lookKey(colorId, look && look.pattern, look && look.trailColor, look && look.shipLogo, look && look.shipName)}:${classId}:${fitKey(fit || { hull: classId })}`;
      if (!hangarShip.userData.live || hangarShip.userData.color !== hangarKey) {
        if (hangarShip.userData.live) scene.remove(hangarShip.userData.live);
        const live = makeShip(colorId || "cyan", classId || "lancer", 1, fit, look);
        markShadows(live);
        scene.add(live);
        hangarShip.userData.live = live;
        hangarShip.userData.color = hangarKey;
      }
      const live = hangarShip.userData.live;
      live.visible = true;
      applyPalette("earth");
      trench.visible = false;
      planets.place("hangar", 0, time, "hangar");
      key.position.set(-2, 8, 10);
      planetShine.position.set(-10, 3, 6);
      planetShine.intensity = 1.15;
      shipKey.position.set(4, 6, 5);
      shipRim.position.set(-5, 2, -2);
      streaks.visible = false;
      camera.fov = layout === "beauty" ? 42 : 62;
      camera.up.set(0, 1, 0);
      camera.updateProjectionMatrix();
      const lobby = layout === "lobby";
      const beauty = layout === "beauty";
      live.scale.setScalar(beauty ? 1.55 : lobby ? 1.15 : 1.2);
      live.position.set(beauty ? 0 : lobby ? -6.4 : 2.6, beauty ? 0 : -0.35, 0);
      live.rotation.y = beauty ? -0.85 : time * 0.45;
      hangarDrone.visible = !lobby;
      if (hangarDrone.visible) {
        hangarDrone.position.set(beauty ? 2.55 : -0.15, (beauty ? 0.35 : 0.65) + Math.sin(time * 2.1) * 0.1, beauty ? 1.0 : 1.65);
        hangarDrone.rotation.y = Math.PI * 0.82 + Math.sin(time * 0.7) * 0.18;
        updateRobotDrone(hangarDrone, time);
      }
      live.rotation.z = beauty ? 0.04 : Math.sin(time * 0.8) * 0.06;
      live.rotation.x = beauty ? 0.08 : 0.1;
      const parkedHome = layout === "title";
      updateStarship(live, time, !parkedHome && !beauty);
      live.traverse((o) => {
        if (o.name === "flame" || o.name === "flame-core") o.visible = !parkedHome;
        if (o.name === "trail-light") o.intensity = parkedHome ? 0 : 0.85;
      });
      if (parkedHome || beauty) {
        quenchTrail(hangarShip.userData.trail);
      } else {
        if (!hangarShip.userData.trail || hangarShip.userData.trail.userData.trailColor !== ((look && look.trailColor) || "ion")) {
          if (hangarShip.userData.trail) scene.remove(hangarShip.userData.trail);
          hangarShip.userData.trail = makeExhaustTrail(look && look.trailColor);
          scene.add(hangarShip.userData.trail);
        }
        hangarShip.userData.trail.visible = true;
        stepExhaustTrail(hangarShip.userData.trail, live.position, time, 0.016, true, quality, shipExhaustBack(live));
      }
      if (beauty) {
        camera.position.set(4.6, 1.7, 5.8);
        camera.lookAt(0, 0.15, 0.1);
      } else if (lobby) {
        camera.position.set(-2.2, 1.3, 8.2);
        camera.lookAt(-5.6, 0.05, 0);
      } else {
        camera.position.set(-0.2, 1.5, 7.2);
        camera.lookAt(1.6, 0.15, 0);
      }
      stars.position.set(0, 0, 0);
      contact.visible = false;
      hideDyson();
      aimSun(live.position, 8, 10);
      present();
    },
    draw(state, localId, time, dt, routeStops = []) {
      setReentryMode(false);
      shipInterior.visible = false;
      shipKey.intensity = 1.35;
      shipRim.intensity = 0.85;
      hangarShip.visible = false;
      if (hangarShip.userData.live) hangarShip.userData.live.visible = false;
      if (hangarShip.userData.trail) hangarShip.userData.trail.visible = false;
      for (const city of Object.values(cities)) city.visible = false;
      reconRoot.visible = false;
      for (const mesh of reconSites.values()) mesh.visible = false;
      applyPalette(state.palette || "earth");
      const galaxyId = state.galaxy || "milkyway";
      if (state.phase === "warp" && state.warpGalaxy) scene.background = skyTexture(state.warpTarget === "veyra" || state.warpTarget === "nyx" || state.warpTarget === "vesper" ? "andromeda" : state.warpTarget === "ravel" || state.warpTarget === "eddy" || state.warpTarget === "nacre" ? "whirlpool" : "sombrero");
      else if (galaxyId !== "milkyway") scene.background = skyTexture(galaxyId);
      else scene.background = new THREE.Color((PALETTES[state.palette || "earth"] || PALETTES.earth).bg);
      const me = (state.players || []).find((p) => p.id === localId) || state.players[0];
      const z = state.z || 0;

      for (const p of state.players || []) {
        const mesh = actors.players.get(p.id);
        const key = `${lookKey(p.color, p.pattern, p.trailColor, p.shipLogo, p.shipName)}:${fitKey(p.fit || { hull: p.shipClass })}:${p.slot || 1}`;
        if (mesh && mesh.userData.loadKey !== key) {
          if (mesh.userData.trail) scene.remove(mesh.userData.trail);
          scene.remove(mesh);
          actors.players.delete(p.id);
        }
      }
      syncMap(
        actors.players,
        (state.players || []).filter((p) => p.alive || p.downed),
        (p) => {
          const mesh = makeShip(p.color, p.shipClass, p.slot || 1, p.fit, shipLook(p));
          mesh.userData.loadKey = `${lookKey(p.color, p.pattern, p.trailColor, p.shipLogo, p.shipName)}:${fitKey(p.fit || { hull: p.shipClass })}:${p.slot || 1}`;
          markShadows(mesh);
          return mesh;
        },
        (mesh, p) => {
          mesh.position.set(p.x, p.y, p.z);
          mesh.scale.setScalar(1.05);
          mesh.rotation.order = "YXZ";
          const freeOrbit = state.phase === "stage" || state.phase === "briefing";
          mesh.rotation.y = freeOrbit ? (p.yaw || 0) : (p.roll || 0);
          mesh.rotation.x = freeOrbit ? -(p.pitch || 0) : (p.pitch || 0);
          mesh.rotation.z = p.bank || 0;
          mesh.visible = true;
          const boosting = !!(p.boosting || state.cruise);
          updateStarship(mesh, time, boosting, p.throttle == null ? 0.45 : p.throttle, !!p.braking);
          if (!mesh.userData.trail) {
            mesh.userData.trail = makeExhaustTrail(p.trailColor);
            scene.add(mesh.userData.trail);
          }
          mesh.userData.trail.visible = mesh.visible && cameraMode !== "cockpit";
          stepExhaustTrail(mesh.userData.trail, mesh.position, time, dt, boosting, quality, shipExhaustBack(mesh), p.throttle, !!p.braking);
        }
      );

      syncMap(
        actors.enemies,
        state.enemies || [],
        (e) => (e.faction === "alien" ? makeAlien(e.type) : makeEnemy(e.type)),
        (mesh, e) => {
          mesh.position.set(e.x, e.y, e.z);
          mesh.rotation.z = e.faction === "alien" ? 0 : e.spin || 0;
          mesh.rotation.y = e.faction === "alien" ? 0 : Math.PI;
          if (e.faction === "alien") updateAlien(mesh, time);
          else if (mesh.userData.isRobotDrone) updateRobotDrone(mesh, time);
          else updateStarship(mesh, time, false);
          if (e.flash > 0) mesh.scale.setScalar(1.08);
          else if (e.faction !== "alien") mesh.scale.setScalar(1);
        }
      );

      for (const h of state.hazards || []) {
        const mesh = actors.hazards.get(h.id);
        const rocky = h.kind !== "gate" && h.kind !== "mine" && h.kind !== "pylon";
        if (mesh && (mesh.userData.kind !== h.kind || (rocky && boulderProto && !mesh.userData.boulder))) {
          scene.remove(mesh);
          actors.hazards.delete(h.id);
        }
      }
      syncMap(
        actors.hazards,
        state.hazards || [],
        (h) => {
          if (h.kind === "gate") {
            const mesh = new THREE.Mesh(
              new THREE.TorusGeometry(h.r, 0.28, 8, 28),
              new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: paletteName === "crimson" ? 0xff6a4a : 0x5cf0ff, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 })
            );
            mesh.userData.kind = h.kind;
            return mesh;
          }
          if (h.kind === "mine" || h.kind === "pylon") {
            const mesh = new THREE.Mesh(
              new THREE.OctahedronGeometry(h.r, 0),
              new THREE.MeshStandardMaterial({ color: 0xff6a4a, emissive: 0xff3b2a, emissiveIntensity: 0.7, flatShading: true })
            );
            mesh.userData.kind = h.kind;
            return mesh;
          }
          if (boulderProto) {
            const rock = boulderProto.clone(true);
            rock.userData.boulder = true;
            rock.userData.kind = h.kind;
            rock.scale.setScalar(Math.max(0.55, h.r * 0.55));
            rock.traverse((o) => {
              if (!o.isMesh || !o.material) return;
              o.material = o.material.clone();
              if (h.kind === "comet") o.material.color = new THREE.Color(0xd8e8f4);
              if (h.kind === "meteor") o.material.color = new THREE.Color(0xc47848);
              if (h.kind === "debris") o.material.color = new THREE.Color(0xb0b8c4);
            });
            return rock;
          }
          const rock = new THREE.Mesh(
            rockGeometry(h.r),
            new THREE.MeshStandardMaterial({
              color: h.kind === "comet" ? 0xd8e8f4 : h.kind === "meteor" ? 0xc47848 : 0xffffff,
              map: rockMap,
              normalMap: rockNormal,
              roughness: 0.86,
              metalness: 0.08,
            })
          );
          rock.castShadow = true;
          rock.receiveShadow = true;
          rock.userData.kind = h.kind;
          return rock;
        },
        (mesh, h) => {
          mesh.position.set(h.x, h.y, h.z);
          if (h.kind === "gate") {
            // Gate rings always face the pilot straight-on down the Z flight path,
            // gently spinning around their rim (never tumbling sideways like asteroids).
            mesh.rotation.set(0, 0, h.spin * 0.5);
          } else {
            mesh.rotation.x = h.spin;
            mesh.rotation.y = h.spin * 0.7;
          }
          if (mesh.userData.boulder) mesh.scale.setScalar(Math.max(0.7, h.r * 0.62));
        }
      );

      syncMap(
        actors.pickups,
        state.pickups || [],
        (p) => {
          const colors = { weapon: 0x5cf0ff, shield: 0x7ad7ff, missile: 0xffc14d, nova: 0xff4fd8, repair: 0x7dff9a };
          return new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 1.15, 1.15),
            new THREE.MeshStandardMaterial({ color: colors[p.type] || 0xffffff, emissive: colors[p.type] || 0xffffff, emissiveIntensity: 0.9 })
          );
        },
        (mesh, p) => {
          mesh.position.set(p.x, p.y, p.z);
          mesh.rotation.y = time * 2;
          mesh.rotation.x = time;
        }
      );

      syncMap(
        actors.repairs,
        state.repairs || [],
        (site) => {
          const g = makeRepairTarget(site.kind);
          const dronePivot = new THREE.Group();
          dronePivot.position.set(1.35, 0.35, 0);
          g.add(dronePivot);
          g.userData.repairDrone = dronePivot;
          attachRobotDrone(dronePivot, null, { visorColor: 0x22e8ff, thrusterColor: 0x38b6ff, hostile: false, scale: 0.78, rotY: Math.PI * 0.5 });
          return g;
        },
        (mesh, site) => {
          mesh.position.set(site.x, site.y, site.z);
          mesh.rotation.y = time * 0.4;
          mesh.visible = !site.done;
          if (mesh.userData.repairDrone) updateRobotDrone(mesh.userData.repairDrone, time);
        }
      );
      syncMap(
        actors.stations,
        state.stations || [],
        () => makeRefuelStation(),
        (mesh, station) => {
          mesh.position.set(station.x, station.y, station.z);
          mesh.rotation.y = time * 0.5;
          mesh.scale.setScalar(station.used ? 0.85 : 1);
        }
      );

      const bullets = state.bullets || [];
      while (actors.bullets.length < bullets.length) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.6), new THREE.MeshBasicMaterial({ color: 0x9af6ff }));
        actors.bullets.push(mesh);
        scene.add(mesh);
      }
      while (actors.bullets.length > bullets.length) {
        const mesh = actors.bullets.pop();
        scene.remove(mesh);
      }
      bullets.forEach((b, i) => {
        const mesh = actors.bullets[i];
        mesh.position.set(b.x, b.y, b.z);
        mesh.material.color.set(b.friendly ? (b.kind === "plasma" ? 0xff4fd8 : b.kind === "missile" ? 0xffc14d : 0x9af6ff) : 0xff6b6b);
        mesh.scale.set(b.friendly ? 1.2 : 1, b.friendly ? 1.2 : 1, b.friendly ? 1.4 : 1);
        mesh.lookAt(b.x + (b.vx || 0), b.y + (b.vy || 0), b.z + (b.vz || 1));
      });

      if (state.boss) {
        if (!bossMesh) {
          bossMesh = makeBoss(state.palette === "crimson");
          bossMesh.scale.setScalar(1.9);
          scene.add(bossMesh);
        }
        bossMesh.position.set(state.boss.x, state.boss.y, state.boss.z);
        bossMesh.rotation.y = Math.PI * 0.78;
        bossMesh.rotation.x = -0.06;
        updateStarship(bossMesh, time, false);
        const weakRoot = bossMesh.userData;
        if (!weakRoot.built) {
          for (const t of state.boss.turrets || []) {
            const turret = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff8ae8 }));
            turret.position.set(t.ox, t.oy, -3.2);
            bossMesh.add(turret);
          }
          for (const w of state.boss.weak || []) {
            const weak = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10), new THREE.MeshBasicMaterial({ color: 0x7af6ff }));
            weak.position.set(w.ox, w.oy, -3.6);
            bossMesh.add(weak);
            weakRoot.weaks.push(weak);
          }
          weakRoot.built = true;
        }
        (state.boss.weak || []).forEach((w, i) => {
          const mesh = weakRoot.weaks[i];
          if (!mesh) return;
          mesh.visible = true;
          mesh.material.color.set(w.open ? 0x9af6ff : 0x442233);
          mesh.scale.setScalar(w.open ? 1.15 + Math.sin(time * 8) * 0.1 : 0.7);
        });
      } else if (bossMesh) {
        scene.remove(bossMesh);
        bossMesh = null;
      }

      if (me) {
        const r = ensureReticle();
        r.visible = state.phase !== "warp";
        const rFree = state.phase === "stage" || state.phase === "briefing";
        if (rFree) {
          const rCp = Math.cos(me.pitch || 0);
          const rFx = Math.sin(me.yaw || 0) * rCp, rFy = Math.sin(me.pitch || 0), rFz = Math.cos(me.yaw || 0) * rCp;
          const rRx = -Math.cos(me.yaw || 0), rRz = Math.sin(me.yaw || 0);
          const rUx = -Math.sin(me.yaw || 0) * Math.sin(me.pitch || 0), rUy = rCp, rUz = -Math.cos(me.yaw || 0) * Math.sin(me.pitch || 0);
          r.position.set(
            me.x + rFx * 32 + rRx * ((me.aimX || 0) * 5.5) + rUx * ((me.aimY || 0) * 3.8),
            me.y + rFy * 32 + rUy * ((me.aimY || 0) * 3.8),
            (me.z || 0) + rFz * 32 + rRz * ((me.aimX || 0) * 5.5) + rUz * ((me.aimY || 0) * 3.8)
          );
        } else {
          r.position.set(me.x - (me.aimX || 0) * 7, me.y + (me.aimY || 0) * 4.5, z + 28);
        }
        r.lookAt(camera.position);
        const shake = (state.shake || 0) * 0.35;
        const pull = state.boss ? 12.2 : 8.6;
        const wantBird = cameraMode === "bird" && state.phase !== "warp" ? 1 : 0;
        const cockpit = cameraMode === "cockpit" && state.phase !== "warp";
        cockpitRig.visible = cockpit;
        if (cockpit) {
          const freeOrbitC = state.phase === "stage" || state.phase === "briefing";
          const cYaw = freeOrbitC ? (me.yaw || 0) : 0;
          const cPitch = freeOrbitC ? (me.pitch || 0) : 0;
          const cBank = (me.bank || 0) * 0.55;
          const cShipZ = freeOrbitC ? (me.z || 0) : z;
          const cpC = Math.cos(cPitch);
          const fwd = new THREE.Vector3(Math.sin(cYaw) * cpC, Math.sin(cPitch), Math.cos(cYaw) * cpC).normalize();
          const upRef = new THREE.Vector3(0, 1, 0);
          const basisM = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), fwd, upRef);
          const shipQuat = new THREE.Quaternion().setFromRotationMatrix(basisM);
          const bankQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -cBank);
          shipQuat.multiply(bankQuat);

          const pilotOrigin = new THREE.Vector3(me.x, me.y + 0.42, cShipZ);
          cockpitRig.position.copy(pilotOrigin);
          cockpitRig.quaternion.copy(shipQuat);

          const lookAlpha = 1 - Math.exp(-Math.min(0.05, dt || 0.016) * 18);
          smoothLookYaw += (cockpitLookYaw - smoothLookYaw) * lookAlpha;
          smoothLookPitch += (cockpitLookPitch - smoothLookPitch) * lookAlpha;
          const swayLocal = new THREE.Vector3(
            -(me.bank || 0) * 0.032,
            -((me.input && me.input.steerY) || 0) * 0.018,
            (me.boosting ? 0.028 : 0) + (me.braking ? -0.022 : 0)
          );
          swayLocal.applyQuaternion(shipQuat);
          camera.fov = 70;
          camera.position.copy(pilotOrigin).add(swayLocal);
          const lookQuat = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(smoothLookPitch, smoothLookYaw, 0, "YXZ")
          );
          camera.quaternion.copy(shipQuat).multiply(lookQuat);
          camera.updateProjectionMatrix();

          const stick = cockpitRig.userData.flightStick;
          if (stick) {
            const stX = (me.input && me.input.steerX) || 0;
            const stY = (me.input && me.input.steerY) || 0;
            stick.rotation.x = -stY * 0.28;
            stick.rotation.z = -stX * 0.30;
          }
          const thr = cockpitRig.userData.throttleLever;
          if (thr) {
            const tVal = me.throttle == null ? 0.45 : me.throttle;
            thr.rotation.x = -(tVal - 0.5) * 0.52;
          }

          const pb = cockpitRig.userData.planetBounce;
          if (pb) {
            const bodies = ORBIT_LAYOUTS[state.sector || "earth"] || [];
            let bestCol = PLANET_BOUNCE_COLORS[state.sector] || 0x55a8ff;
            let bestD = Infinity;
            for (const b of bodies) {
              const d = Math.hypot(b.pos[0] - me.x, b.pos[1] - me.y, b.pos[2] - cShipZ);
              if (d < bestD) {
                bestD = d;
                const key = (b.id || "").toLowerCase();
                if (PLANET_BOUNCE_COLORS[key]) bestCol = PLANET_BOUNCE_COLORS[key];
              }
            }
            pb.color.lerp(new THREE.Color(bestCol), 0.08);
            pb.intensity = 1.45 + (me.boosting ? 0.25 : 0);
          }

          if (cockpitRig.userData.mfd) {
            cockpitRig.userData.mfd.update(state, me, dt || 0.016, time);
          }
        }
        camBlend += (wantBird - camBlend) * Math.min(1, dt * 3.2);
        const freeOrbit = state.phase === "stage" || state.phase === "briefing";
        const myYaw = freeOrbit ? (me.yaw || 0) : 0;
        const myPitch = freeOrbit ? (me.pitch || 0) : 0;
        const cp = Math.cos(myPitch);
        const fx = Math.sin(myYaw) * cp;
        const fy = Math.sin(myPitch);
        const fz = Math.cos(myYaw) * cp;
        const shipZ = freeOrbit ? (me.z || 0) : z;
        const chasePos = freeOrbit
          ? new THREE.Vector3(
              me.x - fx * pull + (Math.random() - 0.5) * shake,
              me.y - fy * pull + 2.15 + (Math.random() - 0.5) * shake,
              shipZ - fz * pull
            )
          : new THREE.Vector3(
              me.x * 0.35 + (Math.random() - 0.5) * shake,
              me.y + 2.25 + (Math.random() - 0.5) * shake,
              z - pull
            );
        const chaseLook = freeOrbit
          ? new THREE.Vector3(me.x + fx * 18, me.y + fy * 18 + 0.35, shipZ + fz * 18)
          : new THREE.Vector3(me.x * 0.55 - (me.aimX || 0) * 2, me.y + 0.35 + (me.aimY || 0) * 1.2, z + 16);
        const birdPos = freeOrbit
          ? new THREE.Vector3(me.x - fx * 9, me.y + 15.5, shipZ - fz * 9)
          : new THREE.Vector3(me.x * 0.12, me.y + 15.5, z - 7.5);
        const birdLook = freeOrbit
          ? new THREE.Vector3(me.x + fx * 14, me.y - 0.4, shipZ + fz * 14)
          : new THREE.Vector3(me.x * 0.2 - (me.aimX || 0) * 3, me.y - 0.4, z + 16);
        camera.up.set(0, 1, 0);
        if (!cockpit) {
          camera.fov = 62;
          const wantPos = new THREE.Vector3().lerpVectors(chasePos, birdPos, camBlend);
          const wantLook = chaseLook.clone().lerp(birdLook, camBlend);
          const clampedDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
          const camAlpha = 1 - Math.exp(-9.0 * clampedDt);
          if (!smoothCamReady || smoothCamPos.distanceTo(wantPos) > 45 || (typeof window !== "undefined" && window.__v15SnapCamera)) {
            smoothCamPos.copy(wantPos);
            smoothCamLook.copy(wantLook);
            smoothCamReady = true;
            if (typeof window !== "undefined") window.__v15SnapCamera = false;
          } else {
            smoothCamPos.lerp(wantPos, camAlpha);
            smoothCamLook.lerp(wantLook, camAlpha);
          }
          camera.position.copy(smoothCamPos);
          camera.lookAt(smoothCamLook);
          camera.updateProjectionMatrix();
        }
        const localMesh = actors.players.get(me.id);
        if (localMesh) localMesh.visible = !cockpit;
        const sZ = (state.phase === "stage" || state.phase === "briefing") ? (me.z || 0) : z;
        shipKey.position.set(me.x + 4, me.y + 6, sZ - 2);
        shipRim.position.set(me.x - 5, me.y + 2, sZ + 3);
      }

      stars.visible = false;
      nebula.visible = false;
      stars.position.z = z;
      nebula.position.z = z;
      trench.position.z = z;
      backdrop.update(state, time, camera);
      const warping = state.phase === "warp";
      if (me && (state.phase === "stage" || state.phase === "briefing") && !isDyson(state.sector)) { key.position.set(280, 32, 84); key.intensity = 2.95; hemi.intensity = 0.035; hemi.color.setHex(0xd8dce4); rim.intensity = 0.03; key.target.position.set(0, 0, 80); key.target.updateMatrixWorld(); }
      else if (me) aimSun(new THREE.Vector3(me.x, me.y, z + 8), isDyson(state.sector) ? 42 : 28, 26);
      else key.position.set(warping ? 6 : 40, warping ? 12 : 24, warping ? z - 28 : z - 18);
      contact.visible = false;
      if (warping) {
        if (isDyson(state.warpTarget)) {
          planets.hideAll();
          placeDyson(state.warpTarget, z, time, 8 + (state.warpT || 0) * 16, new THREE.Vector3(0, 3.5, z + 64 - (state.warpT || 0) * 10));
        } else {
          hideDyson();
          planets.placeWarp(state.warpTarget || "mars", z, state.warpT || 0);
        }
        streaks.visible = true;
        streakMat.opacity = 0.95;
        streaks.children.forEach((line, i) => {
          const seed = line.userData.seed;
          const ang = seed * Math.PI * 2 + i * 0.17;
          const rad = 6 + (seed * 28);
          const x = Math.cos(ang) * rad;
          const y = Math.sin(ang) * rad * 0.62;
          const zz = z + 6 + ((time * 160 + seed * 80) % 90);
          line.position.set(x * 1.15, y * 1.15, zz);
          line.scale.set(1, 1, (state.warpGalaxy ? 6.5 : 3.2) + (state.warpT || 0) * 5);
        });
        nebula.visible = false;
      } else {
        if (isDyson(state.sector)) {
          planets.hideAll();
          placeDyson(state.sector, z, time, 22, new THREE.Vector3(6, 3.2, z + 58));
        } else {
          hideDyson();
          if (state.phase === "flyover") planets.placeFlyover(state.flyBody || "moon", z, time, state.flyOrbit || 0);
          else planets.place(state.sector || "earth", z, time, "combat");
        }
        streaks.visible = false;
        streakMat.opacity = 0;
        nebula.visible = true;
        const sector = state.sector || "earth";
        outposts.visible = galaxyId !== "milkyway";
        outposts.children.forEach((mesh) => {
          const spot = mesh.userData.spot;
          mesh.visible =
            (sector === "earth" && spot === "beacon") ||
            (sector === "mars" && spot === "hive") ||
            ((sector === "jupiter" || sector === "saturn" || galaxyId !== "milkyway") && spot === "enclave");
          mesh.position.z = z + 48;
          updateAlien(mesh, time);
        });
        const cityId =
          sector === "earth" ? "haven" :
          sector === "mars" ? "arcadia" :
          galaxyId === "andromeda" ? "lumen" :
          galaxyId === "whirlpool" ? "tidehaven" :
          galaxyId === "sombrero" ? "halo" : "";
        const city = cities[cityId];
        if (city) {
          city.visible = true;
          const cx = sector === "earth" ? 68 : sector === "mars" ? 64 : 74;
        const cy = sector === "earth" ? 28 : 26;
        let cz = Math.max(z + 95, 112);
        const secBodies = ORBIT_LAYOUTS[sector] || [];
        let fx = cx, fy = cy;
        for (const b of secBodies) {
          const dx = fx - b.pos[0], dy = fy - b.pos[1], dz = cz - b.pos[2];
          const d = Math.hypot(dx, dy, dz);
          const minClear = b.scale * 1.9 + 24;
          if (d < minClear && d > 0.001) {
            const sc = minClear / d;
            fx = b.pos[0] + dx * sc;
            fy = b.pos[1] + dy * sc;
            cz = b.pos[2] + dz * sc;
          }
        }
        city.position.set(fx, fy, cz);
          city.scale.setScalar(0.42);
          city.rotation.set(0.2, 0.6, 0.1);
          updateCity(city, time);
        }
        commandPost.visible = sector !== "wormhole";
        commandPost.position.set(sector === "earth" ? 22 : -24, 8, z + 78);
        commandPost.scale.setScalar(0.28);
        commandPost.rotation.set(0.15, 0.4, 0);
        updateCommandPost(commandPost, time);
      }
      if (warping) {
        outposts.visible = false;
        tunnel.visible = true;
        const rush = state.warpGalaxy ? 1.8 : 1;
        tunnel.children.forEach((ring) => {
          const slot = ring.userData.slot;
          ring.position.set(0, 1.2, z + 8 + ((time * 90 * rush + slot * 8) % 120));
          ring.material.opacity = 0.18 + (state.warpT || 0) * 0.45;
          ring.scale.setScalar(1 + slot * 0.08);
        });
        streakMat.opacity = state.warpGalaxy ? 1 : 0.95;
      } else {
        tunnel.visible = false;
      }
      if (cameraMode === "cockpit" && !warping) {
        camera.fov = 72;
      } else {
        const targetFov = warping ? (state.warpGalaxy ? 86 : 78) : camBlend > 0.5 ? 58 : state.cruise ? 74 : 62;
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
      }
      camera.updateProjectionMatrix();
      if (state.beacon) {
        if (!beaconMesh) {
          beaconMesh = new THREE.Group();
          const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.48, 0),
            new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xff6b1a, emissiveIntensity: 1.3, roughness: 0.3, metalness: 0.2 })
          );
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(1.05, 0.055, 8, 28),
            new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85 })
          );
          ring.rotation.x = Math.PI / 2;
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.045, 0.045, 5.6, 8),
            new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.45, depthWrite: false })
          );
          beam.position.y = 2.8;
          const tip = new THREE.Mesh(
            new THREE.ConeGeometry(0.32, 0.8, 4),
            new THREE.MeshBasicMaterial({ color: 0xfff6d2, transparent: true, opacity: 0.8 })
          );
          tip.position.y = 5.6;
          beaconMesh.add(core, ring, beam, tip);
          scene.add(beaconMesh);
        }
        beaconMesh.visible = true;
        beaconMesh.position.set(state.beacon.x, state.beacon.y, state.beacon.z);
        beaconMesh.rotation.y = time * 1.6;
        const pulse = 1 + Math.sin(time * 4) * 0.12;
        beaconMesh.scale.setScalar(state.beacon.scan ? pulse * 1.15 : pulse);
        if (me && (state.phase === "stage" || state.phase === "briefing")) {
          if (!guideChevron) {
            guideChevron = new THREE.Group();
            const cone = new THREE.Mesh(
              new THREE.ConeGeometry(0.46, 1.4, 4),
              new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.96, depthWrite: false })
            );
            cone.rotation.x = Math.PI / 2;
            const glow = new THREE.Mesh(
              new THREE.SphereGeometry(0.2, 10, 8),
              new THREE.MeshBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0.9, depthWrite: false })
            );
            guideChevron.add(cone, glow);
            scene.add(guideChevron);
          }
          const ox = me.x;
          const oy = me.y;
          const oz = state.z || 0;
          const dx = state.beacon.x - ox;
          const dy = state.beacon.y - oy;
          const dz = state.beacon.z - oz;
          const len = Math.hypot(dx, dy, dz) || 1;
          const dist = Math.min(12, Math.max(7.5, len * 0.22));
          guideChevron.visible = true;
          guideChevron.position.set(ox + (dx / len) * dist, oy + (dy / len) * dist + 0.45, oz + (dz / len) * dist);
          guideChevron.lookAt(state.beacon.x, state.beacon.y, state.beacon.z);
          guideChevron.scale.setScalar(1 + Math.sin(time * 6) * 0.08);
        } else if (guideChevron) guideChevron.visible = false;
      } else if (beaconMesh) {
        beaconMesh.visible = false;
        if (guideChevron) guideChevron.visible = false;
      }
      const activePortal = (state.phase === "stage" || state.phase === "briefing") ? (state.wormhole || WORMHOLE_PORTALS[state.sector] || null) : null;
      updateWormholePortal(wormholePortal, activePortal, time, camera.position);
      updateRouteRibbon(state, me, routeStops, time);
      stepBursts(dt); stepRingFlashes(dt);
      updateLabels(state, localId);
      present();
    },
    drawDock(cityId, time, colorId, classId, fit = null, pass = 1, leg = "dock", look = null) {
      setReentryMode(false);
      hideCombat();
      hangarShip.visible = false;
      outposts.visible = false;
      reconRoot.visible = false;
      backdrop.root.visible = false;
      stars.visible = false;
      applyPalette(cityId === "arcadia" ? "mars" : "earth");
      planets.hideAll();
      streaks.visible = false;
      nebula.visible = false;
      const command = cityId === "command";
      const city = cities[cityId] || cities.haven;
      for (const item of Object.values(cities)) item.visible = !command && item === city;
      commandPost.visible = command;
      const galaxyId = cityId === "lumen" ? "andromeda" : cityId === "tidehaven" ? "whirlpool" : cityId === "halo" ? "sombrero" : "milkyway";
      if (galaxyId !== "milkyway") scene.background = skyTexture(galaxyId);
      const dockKey = `${lookKey(colorId, look && look.pattern, look && look.trailColor, look && look.shipLogo, look && look.shipName)}:${classId}:${fitKey(fit || { hull: classId })}`;
      if (!hangarShip.userData.live || hangarShip.userData.color !== dockKey) {
        if (hangarShip.userData.live) scene.remove(hangarShip.userData.live);
        const live = makeShip(colorId || "cyan", classId || "lancer", 1, fit, look);
        markShadows(live);
        scene.add(live);
        hangarShip.userData.live = live;
        hangarShip.userData.color = dockKey;
      }
      const live = hangarShip.userData.live;
      live.visible = true;
      live.scale.setScalar(0.9);
      const u = Math.max(0, Math.min(1, pass == null ? 1 : pass));
      if (command) {
        commandPost.position.set(0, 0, 0);
        commandPost.scale.setScalar(1);
        commandPost.rotation.set(0.07, 0.38 + Math.sin(time * 0.12) * 0.05, 0);
        updateCommandPost(commandPost, time);
        const zShip = leg === "out" ? 18 + u * 24 : 54 - u * 28;
        live.position.set(1.2, 0.6, zShip);
        camera.fov = 48;
        const driftX = Math.sin(time * 0.18) * 2.2;
        const driftY = Math.cos(time * 0.14) * 1.1;
        camera.position.set(25 - u * 9 + driftX, 13.5 - u * 4.5 + driftY, 54 - u * 16);
        camera.lookAt(0, 1.8, 1.5);
        aimSun(new THREE.Vector3(0, 4, -4), 64, 34);
      } else {
        city.position.set(0, 0, 0);
        city.scale.setScalar(1);
        city.rotation.set(0, Math.PI / 2, 0);
        updateCity(city, time);
        const zShip = leg === "out" ? 2 + u * 16 : -8 + u * 10;
        live.position.set(0, 0.15, zShip);
        camera.fov = 64;
        camera.position.set(0, 0.85, zShip - 6.2);
        camera.lookAt(0, 0.15, zShip + 12);
        aimSun(new THREE.Vector3(0, 0, zShip), 16, 12);
      }
      live.rotation.set(0, 0, 0);
      updateStarship(live, time, true);
      if (!hangarShip.userData.trail || hangarShip.userData.trail.userData.trailColor !== ((look && look.trailColor) || "ion")) {
        if (hangarShip.userData.trail) scene.remove(hangarShip.userData.trail);
        hangarShip.userData.trail = makeExhaustTrail(look && look.trailColor);
        scene.add(hangarShip.userData.trail);
      }
      hangarShip.userData.trail.visible = true;
      stepExhaustTrail(hangarShip.userData.trail, live.position, time, 0.016, true, quality, shipExhaustBack(live));
      camera.up.set(0, 1, 0);
      camera.updateProjectionMatrix();
      planetShine.intensity = 0.35;
      present();
    },
    drawDyson(state, localId, time, dt) {
      setReentryMode(false);
      hideCombat();
      hangarShip.visible = false;
      if (hangarShip.userData.live) hangarShip.userData.live.visible = false;
      for (const city of Object.values(cities)) city.visible = false;
      outposts.visible = false;
      tunnel.visible = false;
      reconRoot.visible = false;
      backdrop.root.visible = false;
      stars.visible = false;
      planets.hideAll();
      const id = state.sector || "vesper";
      const interior = dysonInterior[id] || dysonInterior.vesper;
      for (const mesh of Object.values(dysonInterior)) mesh.visible = mesh === interior;
      for (const mesh of Object.values(dysonExterior)) mesh.visible = false;
      const z = state.z || 0;
      const pass = state.dysonPass || 0;
      interior.position.set(0, 0.2, z + 16);
      interior.scale.setScalar(1);
      updateDysonInterior(interior, time);
      commandPost.visible = false;
      applyPalette(state.palette || "andromeda");
      if ((state.galaxy || "milkyway") !== "milkyway") scene.background = skyTexture(state.galaxy);
      const me = (state.players || []).find((p) => p.id === localId) || state.players[0];
      syncMap(
        actors.players,
        (state.players || []).filter((p) => p.alive || p.downed),
        (p) => {
          const mesh = makeShip(p.color, p.shipClass, p.slot || 1, p.fit, shipLook(p));
          markShadows(mesh);
          return mesh;
        },
        (mesh, p) => {
          mesh.position.set(p.x, p.y, p.z);
          mesh.scale.setScalar(1.05);
          mesh.rotation.z = p.bank || 0;
          updateStarship(mesh, time, false);
          if (!mesh.userData.trail) {
            mesh.userData.trail = makeExhaustTrail(p.trailColor);
            scene.add(mesh.userData.trail);
          }
          mesh.userData.trail.visible = mesh.visible;
          stepExhaustTrail(mesh.userData.trail, mesh.position, time, dt, false, quality, shipExhaustBack(mesh));
        }
      );
      syncMap(
        actors.enemies,
        state.enemies || [],
        (e) => makeAlien(e.type),
        (mesh, e) => {
          mesh.position.set(e.x, e.y, e.z);
          updateAlien(mesh, time);
        }
      );
      for (const site of state.sites || []) {
        let mesh = reconSites.get(site.id);
        if (!mesh) {
          mesh = makeSite(site.kind);
          reconSites.set(site.id, mesh);
          scene.add(mesh);
        }
        mesh.visible = true;
        mesh.position.set(site.x, site.y || 0.4, site.z);
        mesh.scale.setScalar(0.7);
      }
      if (me) {
        camera.fov = 68;
        camera.up.set(0, 1, 0);
        camera.position.set(me.x * 0.25, me.y + 2.4, z - 7);
        camera.lookAt(1.6, 0.8, z + 16);
        camera.updateProjectionMatrix();
        aimSun(new THREE.Vector3(0, 0.4, z + 8), 22, 18);
      }
      stepBursts(dt || 0.016); stepRingFlashes(dt || 0.016);
      present();
    },
    drawRecon(state, localId, time, dt) {
      setReentryMode(false);
      hideCombat();
      hangarShip.visible = false;
      if (hangarShip.userData.live) hangarShip.userData.live.visible = false;
      for (const city of Object.values(cities)) city.visible = false;
      outposts.visible = false;
      tunnel.visible = false;
      reconRoot.visible = true;
      evaRoot.visible = false;
      const worldId = state.reconWorld || surfaceFor(state.sector || "earth");
      const alt = state.reconAlt == null ? 1 : state.reconAlt;
      const lod = alt > 0.66 ? 0 : alt > 0.33 ? 1 : 2;
      if (lod !== reconLod || worldId !== reconWorld) {
        while (reconRoot.children.length) reconRoot.remove(reconRoot.children[0]);
        reconSites.clear();
        reconRoot.add(makeTerrain(worldId, lod, quality));
        const hazeColor = worldId === "mars" ? 0xc46a3a : worldId === "europa" ? 0xd8ecff : 0x8ab4d8;
        const haze = makeHaze(hazeColor);
        const hazeOpacity = alt > 0.66 ? 0.08 : alt > 0.33 ? 0.14 : 0.22;
        haze.traverse((o) => {
          if (o.material) o.material.opacity = hazeOpacity;
        });
        reconRoot.add(haze);
        reconLod = lod;
        reconWorld = worldId;
      }
      const z = state.z || 0;
      const groundY = -0.4 - alt * 6.5;
      reconRoot.position.set(0, groundY, z + 20);
      if (isDyson(state.sector)) {
        planets.hideAll();
        placeDyson(state.sector, z, time, 16, new THREE.Vector3(10, 8, z + 70));
      } else {
        planets.place(state.sector || "earth", z, time, "recon");
      }
      applyPalette(state.palette || "earth");
      hemi.intensity = 0.16;
      key.intensity = 2.4;
      if ((state.galaxy || "milkyway") !== "milkyway") scene.background = skyTexture(state.galaxy);
      backdrop.root.visible = false;

      const me = (state.players || []).find((p) => p.id === localId) || state.players[0];
      const shipY = groundY + 0.85 + alt * 3.4;
      syncMap(
        actors.players,
        (state.players || []).filter((p) => p.alive || p.downed),
        (p) => {
          const mesh = makeShip(p.color, p.shipClass, p.slot || 1, p.fit, shipLook(p));
          markShadows(mesh);
          return mesh;
        },
        (mesh, p) => {
          mesh.position.set(p.x, shipY, p.z);
          mesh.scale.setScalar(1.05);
          mesh.rotation.z = p.bank || 0;
          updateStarship(mesh, time, false);
          if (!mesh.userData.trail) {
            mesh.userData.trail = makeExhaustTrail(p.trailColor);
            scene.add(mesh.userData.trail);
          }
          mesh.userData.trail.visible = mesh.visible;
          stepExhaustTrail(mesh.userData.trail, mesh.position, time, dt, false, quality, shipExhaustBack(mesh));
        }
      );
      syncMap(
        actors.enemies,
        state.enemies || [],
        (e) => makeAlien(e.type),
        (mesh, e) => {
          mesh.position.set(e.x, e.y + 1.2, e.z);
          updateAlien(mesh, time);
        }
      );

      const reveal = alt > 0.72 ? 0 : alt > 0.4 ? 0.55 : 1;
      for (const site of state.sites || []) {
        let mesh = reconSites.get(site.id);
        if (!mesh) {
          mesh = makeSite(site.kind);
          reconSites.set(site.id, mesh);
          scene.add(mesh);
        }
        mesh.visible = reveal > 0;
        mesh.position.set(site.x, groundY + 0.05, site.z);
        const detail = alt > 0.4 ? 0.45 : 1;
        mesh.scale.setScalar(detail * (site.scanned ? 1.05 : 1));
        mesh.traverse((o) => {
          if (o.name === "beacon-lamp") o.visible = !site.tagged || Math.sin(time * 6) > 0;
        });
      }
      for (const [id, mesh] of reconSites) {
        if (!(state.sites || []).some((s) => s.id === id)) {
          scene.remove(mesh);
          reconSites.delete(id);
        }
      }

      if (me) {
        camera.fov = 58;
        camera.up.set(0, 1, 0);
        camera.position.set(me.x * 0.3, shipY + 2.2 + alt * 4, z - 9 - alt * 3);
        camera.lookAt(me.x * 0.2, groundY + 0.6, z + 14);
        camera.updateProjectionMatrix();
        aimSun(new THREE.Vector3(me.x, groundY + 1, z + 8), 28, 24);
        contact.visible = true;
        contact.position.set(me.x + 1.1, groundY + 0.12, me.z - 0.2);
        const spread = 2.2 + alt * 5.2;
        contact.scale.set(spread * 1.45, spread, 1);
        contact.material.opacity = 0.4 + (1 - alt) * 0.5;
      }
      stars.visible = false;
      stars.position.z = z;
      stepBursts(dt || 0.016); stepRingFlashes(dt || 0.016);
      present();
    },
    drawEva(state, localId, time, dt) {
      setReentryMode(false);
      hideCombat(true);
      hangarShip.visible = false;
      if (hangarShip.userData.live) hangarShip.userData.live.visible = false;
      for (const city of Object.values(cities)) city.visible = false;
      outposts.visible = false;
      tunnel.visible = false;
      reconRoot.visible = true;
      evaRoot.visible = true;
      const landing = landingFor(state.sector || "earth");
      const worldId = state.reconWorld || landing.id;
      if (evaWorld !== worldId || evaQuality !== quality) {
        while (reconRoot.children.length) reconRoot.remove(reconRoot.children[0]);
        while (evaRoot.children.length) evaRoot.remove(evaRoot.children[0]);
        reconSites.clear();
        const terrain = makeLandingTerrain(worldId, quality);
        reconRoot.add(terrain);
        evaRoot.add(makeLandingDressing(worldId, quality));
        evaRoot.add(makeEvaSky(landing));
        evaWorld = worldId;
        evaQuality = quality;
        evaInspect.textureSize = terrain.userData.textureSize || 0;
        reconLod = 2;
        reconWorld = worldId;
      }
      const parkZ = state.parkZ || state.z || 0;
      reconRoot.position.set(0, 0, parkZ);
      evaRoot.position.set(0, 0, parkZ);
      planets.hideAll();
      applyPalette(state.palette || "earth");
      scene.background = new THREE.Color(worldId === "mars" ? 0x2a120c : worldId === "titan" ? 0x1a1208 : 0x02040c);
      scene.fog = new THREE.Fog(worldId === "mars" || worldId === "mercury" ? 0x3a1c12 : worldId === "titan" ? 0x2a1c0c : worldId === "europa" ? 0x8aa8c0 : 0x081018, 22, 78);
      const europa = worldId === "europa";
      hemi.color.set(europa ? 0xffc48a : 0x8eb6ff);
      hemi.groundColor.set(europa ? 0x1a2838 : 0x080810);
      hemi.intensity = europa ? 0.52 : 0.28;
      key.color.set(europa ? 0xfff4e4 : 0xfff1d2);
      key.intensity = europa ? 2.55 : 2.15;
      rim.color.set(0x7ad8ff);
      rim.intensity = europa ? 0.72 : 0.55;
      rim.position.set(-10, 3.2, parkZ + 8);
      aimSun(new THREE.Vector3(state.parkX || 0, 0.3, parkZ), europa ? 20 : 26, europa ? 7.2 : 10);
      key.shadow.radius = europa ? 1.15 : 2.4;
      backdrop.root.visible = false;
      stars.visible = true;
      stars.position.set(0, 0, parkZ);
      evaInspect.mapsReady = worldId !== "europa" || europaMapsReady();
      evaInspect.textureSize = worldId === "europa" ? 2048 : evaInspect.textureSize;

      const shipMesh = actors.players.get("parked-ship") || makeShip((state.players[0] && state.players[0].color) || "cyan", (state.players[0] && state.players[0].shipClass) || "lancer", 1, state.players[0] && state.players[0].fit, shipLook(state.players[0] || {}));
      if (!actors.players.get("parked-ship")) {
        markShadows(shipMesh);
        actors.players.set("parked-ship", shipMesh);
        scene.add(shipMesh);
      }
      shipMesh.visible = true;
      shipMesh.position.set(state.parkX || 0, 0.85, parkZ);
      shipMesh.rotation.set(0, 0, 0);
      shipMesh.scale.setScalar(1.05);
      updateStarship(shipMesh, time, false);
      shipMesh.traverse((o) => {
        if (o.name === "flame" || o.name === "flame-core") o.visible = false;
        if (o.name === "trail-light") o.intensity = 0;
      });

      let beacon = evaRoot.getObjectByName("board-beacon");
      if (!beacon) {
        beacon = new THREE.Mesh(
          new THREE.TorusGeometry(2.4, 0.08, 8, 28),
          new THREE.MeshBasicMaterial({ color: 0x7dffc4 })
        );
        beacon.rotation.x = Math.PI / 2;
        beacon.name = "board-beacon";
        evaRoot.add(beacon);
      }
      beacon.position.set(state.parkX || 0, 0.12, 0);
      beacon.scale.setScalar(1 + Math.sin(time * 3) * 0.06);

      for (const site of state.sites || []) {
        let mesh = reconSites.get(site.id);
        if (!mesh) {
          mesh = makeSampleNode(site.kind);
          reconSites.set(site.id, mesh);
          scene.add(mesh);
        }
        mesh.visible = true;
        mesh.position.set(site.x, landingHeight(worldId, site.x, site.z - parkZ), site.z);
        const crystal = mesh.getObjectByName("sample-crystal");
        if (crystal) {
          crystal.position.y = 0.7 + Math.sin(time * 3 + site.x) * 0.08;
          crystal.material.emissiveIntensity = site.scanned ? 0.12 : 0.42;
        }
      }
      for (const [id, mesh] of reconSites) {
        if (!(state.sites || []).some((s) => s.id === id)) {
          scene.remove(mesh);
          reconSites.delete(id);
        }
      }

      const glbReady = robotLoadState().ready;
      evaInspect.glb = glbReady;
      const live = new Set();
      for (const p of state.players || []) {
        if (!p.onFoot) continue;
        live.add(p.id);
        let mesh = evaCrew.get(p.id);
        const wantGlb = glbReady;
        if (!mesh || mesh.userData.color !== p.color || !!mesh.userData.pass2 !== wantGlb) {
          if (mesh) scene.remove(mesh);
          mesh = wantGlb ? clonePass2Robot() : makeArticulatedRig({ color: p.color });
          mesh.scale.setScalar(wantGlb ? 1.02 : 1.55);
          mesh.userData.color = p.color;
          markShadows(mesh);
          evaCrew.set(p.id, mesh);
          scene.add(mesh);
        }
        const ground = landingHeight(worldId, p.x, p.z - parkZ);
        mesh.visible = true;
        mesh.position.set(p.x, ground + (p.y || 0), p.z);
        mesh.rotation.y = p.yaw || 0;
        const pose = {
          moving: !!p.evaMoving,
          jumping: !p.grounded,
          scanning: !!p.scanning,
          boosting: !!p.boosting,
          floaty: worldId === "europa",
        };
        if (mesh.userData.pass2) updatePass2Robot(mesh, time, pose);
        else updateArticulatedRig(mesh, time, pose);
        if (p.id === localId) evaInspect.explorerLimbs = mesh.userData.pass2 ? pass2LimbNames(mesh) : rigLimbNames(mesh);
      }
      for (const [id, mesh] of evaCrew) {
        if (!live.has(id)) {
          scene.remove(mesh);
          evaCrew.delete(id);
        }
      }

      const groundMeshes = evaSurfaceMeshes();
      for (const p of state.players || []) {
        if (!p.onFoot) continue;
        const cm = evaCrew.get(p.id);
        if (cm) plantEvaOnGround(cm, groundMeshes, landingHeight(worldId, p.x, p.z - parkZ), p.grounded === false ? (p.y || 0) : 0);
      }
      const robotLive = new Set();
      const robotPos = [];
      for (const robot of state.robots || []) {
        robotLive.add(robot.id);
        let mesh = evaRobots.get(robot.id);
        if (!mesh || !!mesh.userData.pass2 !== glbReady) {
          if (mesh) scene.remove(mesh);
          mesh = glbReady ? clonePass2Robot() : makeArticulatedRig({ robot: true });
          mesh.scale.setScalar(glbReady ? 1.02 : 1.6);
          markShadows(mesh);
          evaRobots.set(robot.id, mesh);
          scene.add(mesh);
        }
        const ground = landingHeight(worldId, robot.x, robot.z - parkZ);
        mesh.visible = true;
        mesh.position.set(robot.x, ground, robot.z);
        mesh.rotation.y = robot.yaw || 0;
        const pose = {
          moving: !!robot.moving,
          scanning: !!robot.scanning,
          lookYaw: robot.lookYaw || 0,
          floaty: worldId === "europa",
        };
        if (mesh.userData.pass2) updatePass2Robot(mesh, time + robot.id * 0.37, pose);
        else updateArticulatedRig(mesh, time + robot.id, pose);
        const contact = plantEvaOnGround(mesh, groundMeshes, ground, 0);
        robotPos.push({ id: robot.id, x: robot.x, y: mesh.position.y, z: robot.z, moving: !!robot.moving, scanning: !!robot.scanning, soleY: contact ? contact.soleY : null, groundY: contact ? contact.groundY : null });
      }
      for (const [id, mesh] of evaRobots) {
        if (!robotLive.has(id)) {
          scene.remove(mesh);
          evaRobots.delete(id);
        }
      }
      evaInspect.robots = evaRobots.size;
      evaInspect.robotSource = glbReady ? "vanguard_robot_pass4.glb" : "fallback";
      evaInspect.robotPos = robotPos;
      if (typeof window !== "undefined") {
        window.__v15EvaRobotProbe = (state.robots || []).map((r) => {
          const m = evaRobots.get(r.id);
          return {
            id: r.id,
            x: r.x,
            z: r.z,
            yaw: m ? m.rotation.y : (r.yaw || 0),
            moving: !!r.moving,
            scanning: !!r.scanning,
          };
        });
      }

      const me = (state.players || []).find((p) => p.id === localId) || state.players[0];
      if (me) {
        if (!evaLamp) {
          evaLamp = new THREE.SpotLight(0xfff1cc, 2.4, 18, 0.42, 0.4, 1);
          scene.add(evaLamp);
          scene.add(evaLamp.target);
        }
        evaLamp.visible = true;
        const yaw = me.yaw || 0;
        const meGround = landingHeight(worldId, me.x, me.z - parkZ) + (me.y || 0);
        evaLamp.position.set(me.x, meGround + 1.6, me.z);
        evaLamp.target.position.set(me.x + Math.sin(yaw) * 6, meGround + 0.4, me.z + Math.cos(yaw) * 6);
        camera.up.set(0, 1, 0);
        if (evaShot === "close") {
          camera.fov = 44;
          camera.position.set(me.x - 3.4, meGround + 1.7, me.z + 1.6);
          camera.lookAt(me.x + 1.1, meGround + 1.55, me.z + 0.3);
        } else if (evaShot === "wide") {
          camera.fov = 54;
          camera.position.set((state.parkX || 0) - 7.4, 3.6, (state.parkZ || me.z) - 8.6);
          camera.lookAt((state.parkX || 0) + 0.8, 0.9, (state.parkZ || me.z) + 2.8);
        } else if (evaShot === "walk") {
          const parkX = state.parkX || 0;
          const mate = (state.robots || []).slice().sort((a, b) => Math.hypot(b.x - parkX, b.z - parkZ) - Math.hypot(a.x - parkX, a.z - parkZ))[0];
          const tx = mate ? mate.x : me.x;
          const tz = mate ? mate.z : me.z;
          const gy = landingHeight(worldId, tx, tz - parkZ);
          camera.fov = 46;
          camera.position.set(tx + 2.6, gy + 1.5, tz + 2.4);
          camera.lookAt(tx - 0.15, gy + 1.05, tz);
        } else {
          camera.fov = 62;
          camera.position.set(me.x - Math.sin(yaw) * 5.4, meGround + 2.5, me.z - Math.cos(yaw) * 5.4);
          camera.lookAt(me.x, meGround + 1.25, me.z);
        }
        camera.updateProjectionMatrix();
      }
      stepLandingDressing(evaRoot, time);
      for (const mesh of [...evaCrew.values(), ...evaRobots.values()]) {
        if (!mesh.userData.step) continue;
        mesh.userData.step = false;
        if (evaPuffs.length > 28) {
          const old = evaPuffs.shift();
          evaRoot.remove(old);
        }
        const puff = new THREE.Sprite(puffMat.clone());
        puff.position.set(mesh.position.x, mesh.position.y + 0.08, mesh.position.z);
        puff.scale.setScalar(0.22);
        puff.userData.life = 0.65;
        evaRoot.add(puff);
        evaPuffs.push(puff);
      }
      for (let i = evaPuffs.length - 1; i >= 0; i--) {
        const puff = evaPuffs[i];
        puff.userData.life -= dt || 0.016;
        puff.position.y += (dt || 0.016) * 0.35;
        puff.scale.setScalar(0.22 + (0.65 - Math.max(0, puff.userData.life)) * 0.7);
        puff.material.opacity = Math.max(0, puff.userData.life) * 0.7;
        if (puff.userData.life <= 0) {
          evaRoot.remove(puff);
          evaPuffs.splice(i, 1);
        }
      }
      stepBursts(dt || 0.016); stepRingFlashes(dt || 0.016);
      present();
    },
    drawSkim(state, localId, time) {
      setReentryMode(false);
      hideCombat();
      hangarShip.visible = false;
      if (hangarShip.userData.live) hangarShip.userData.live.visible = false;
      for (const city of Object.values(cities)) city.visible = false;
      outposts.visible = false;
      reconRoot.visible = false;
      evaRoot.visible = false;
      backdrop.root.visible = false;
      planets.hideAll();
      stars.visible = false;
      nebula.visible = false;
      streaks.visible = false;
      tunnel.visible = false;
      skimRig.root.visible = true;
      const z = state.z || 0;
      skimRig.update(z, time);
      scene.background = new THREE.Color(0x02040c);
      scene.fog = null;
      applyPalette("earth");
      hemi.color.set(0x9eb6d8);
      hemi.groundColor.set(0x2a241c);
      hemi.intensity = 0.95;
      key.color.set(0xfff4e0);
      key.intensity = 3.6;
      key.position.set(-6, 22, z + 6);
      rim.color.set(0x7ad8ff);
      rim.intensity = 0.7;
      const me = (state.players || []).find((p) => p.id === localId) || (state.players || [])[0];
      if (!skimShip) {
        skimShip = makeShip((me && me.color) || "cyan", (me && me.shipClass) || "lancer", 1, me && me.fit, shipLook(me || {}));
        markShadows(skimShip, true, false);
        scene.add(skimShip);
      }
      const shipMesh = skimShip;
      shipMesh.visible = true;
      const sx = me ? me.x : 0;
      const sy = me ? me.y : -0.2;
      const bank = me ? me.bank || 0 : 0;
      const pitch = me ? me.pitch || 0.1 : 0.1;
      shipMesh.position.set(sx, sy, z);
      shipMesh.rotation.set(pitch, 0, bank);
      updateStarship(shipMesh, time, false);
      camera.fov = 54;
      camera.up.set(0, 1, 0);
      camera.position.set(sx, sy + 1.95, z - 6.8);
      camera.lookAt(sx, sy - 0.35, z + 18);
      camera.updateProjectionMatrix();
      present();
    },
    drawInterior(time, deckId, walkX) {
      setReentryMode(false);
      hideCombat();
      cockpitRig.visible = false;
      hangarShip.visible = false;
      if (hangarShip.userData.live) hangarShip.userData.live.visible = false;
      planets.hideAll();
      backdrop.root.visible = false;
      shipInterior.visible = true;
      const placed = updateShipInterior(shipInterior, time, deckId, walkX);
      camera.fov = 62;
      camera.up.set(0, 1, 0);
      camera.position.set(placed.x, 1.62, 3.55);
      camera.lookAt(placed.x, 1.15, -1.4);
      camera.updateProjectionMatrix();
      scene.background = new THREE.Color(0x070b12);
      hemi.intensity = 1.05;
      key.intensity = 1.55;
      key.position.set(placed.x + 1.2, 4.6, 4.8);
      key.target.position.set(placed.x, 1.1, -0.6);
      key.target.updateMatrixWorld();
      shipKey.intensity = 1.35;
      shipKey.position.set(placed.x - 0.8, 2.6, 2.8);
      shipRim.intensity = 0.7;
      shipRim.position.set(placed.x + 2.2, 1.7, -1.6);
      present();
      return placed.deck;
    },
    projectLabels(state) {
      camera.updateMatrixWorld(true);
      const w = canvas.clientWidth || window.innerWidth || 1280;
      const h = canvas.clientHeight || window.innerHeight || 720;
      const camPos = new THREE.Vector3();
      const camDir = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      camera.getWorldDirection(camDir);

      const projectBody = (id, pos, radius, customName) => {
        const toBody = pos.clone().sub(camPos);
        const forwardDist = toBody.dot(camDir);
        if (forwardDist <= radius * 0.35) return null;
        const c = pos.clone().project(camera);
        if (c.z < -1 || c.z >= 1) return null;
        const top = pos.clone().add(new THREE.Vector3(0, radius * 0.96, 0)).project(camera);
        const centerX = (c.x * 0.5 + 0.5) * w;
        const centerY = (-c.y * 0.5 + 0.5) * h;
        const topY = (-top.y * 0.5 + 0.5) * h;
        const pxRadius = Math.abs(centerY - topY);
        if (centerX < -pxRadius || centerX > w + pxRadius || centerY < -pxRadius || centerY > h + pxRadius) return null;
        const labelX = Math.max(64, Math.min(w - 64, centerX));
        const labelY = Math.max(158, Math.min(h - 72, topY - 12));
        return {
          id,
          name: customName || (SOLAR_BODIES[id] && SOLAR_BODIES[id].name) || (id.charAt(0).toUpperCase() + id.slice(1)),
          x: Math.round(labelX),
          y: Math.round(labelY),
          centerX: Math.round(centerX),
          centerY: Math.round(centerY),
          pxRadius: Number(pxRadius.toFixed(2)),
          dist: Number(forwardDist.toFixed(2)),
          near: pxRadius > 140 || radius > 18,
        };
      };

      if (!state || state.phase === "flyover") {
        const body = planets.bodies[state && state.flyBody];
        if (!body || !body.visible) return [];
        body.updateWorldMatrix(true, false);
        const pos = new THREE.Vector3();
        body.getWorldPosition(pos);
        const p = projectBody(state.flyBody, pos, body.scale.x);
        const out = p ? [p] : [];
        if (typeof window !== "undefined") window.__v15PlanetProbe = out;
        return out;
      }

      const allPts = planets.labelPoints(state.sector || "earth");
      const whPortal = WORMHOLE_PORTALS[state.sector || "earth"];
      if (whPortal && (state.phase === "stage" || state.phase === "briefing")) {
        allPts.push({
          id: whPortal.id,
          customName: whPortal.label,
          position: new THREE.Vector3(whPortal.pos[0], whPortal.pos[1], whPortal.pos[2]),
          radius: whPortal.radius || 14.5,
        });
      }
      const isOccluded = (target) => {
        const ray = target.position.clone().sub(camPos);
        const tDist = ray.length();
        if (tDist < 0.01) return false;
        const dir = ray.divideScalar(tDist);
        for (const other of allPts) {
          if (other.id === target.id) continue;
          const oc = other.position.clone().sub(camPos);
          const proj = oc.dot(dir);
          if (proj <= 0 || proj >= tDist) continue;
          const perpSq = oc.lengthSq() - proj * proj;
          if (perpSq < (other.radius * 0.96) * (other.radius * 0.96)) return true;
        }
        return false;
      };
      const out = [];
      for (const item of allPts) {
        if (isOccluded(item)) continue;
        const p = projectBody(item.id, item.position, item.radius, item.customName);
        if (p) {
          if (p.y < 138) p.y = 138;
          out.push(p);
        }
      }
      if (typeof window !== "undefined") window.__v15PlanetProbe = out;
      return out;
    },
    projectPoint(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      return {
        x: (v.x * 0.5 + 0.5) * 1280,
        y: (-v.y * 0.5 + 0.5) * 720,
        visible: v.z < 1,
        behind: v.z >= 1,
      };
    },
  };
}
