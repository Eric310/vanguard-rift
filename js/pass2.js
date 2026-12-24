/** Pass 4 Blender robot loader and natural weighted EVA walking gait. */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

const LIMBS = [
  "Root", "Pelvis", "Torso", "Head",
  "Arm_L", "Forearm_L", "Arm_R", "Forearm_R",
  "Thigh_L", "Shin_L", "Foot_L", "Thigh_R", "Shin_R", "Foot_R",
];

let prototype = null;
let loadState = "idle";
let loadError = "";

export function robotLoadState() {
  return { state: loadState, error: loadError, ready: !!prototype };
}

export function loadPass2Robot() {
  if (prototype || loadState === "loading") return;
  loadState = "loading";
  new GLTFLoader().load(
    "./assets/models/vanguard_robot_pass4.glb",
    (gltf) => {
      prototype = gltf.scene;
      prototype.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const mat of mats) {
            if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
            if (typeof mat.envMapIntensity === "number") mat.envMapIntensity = 1.45;
            mat.needsUpdate = true;
          }
        }
      });
      loadState = "ready";
    },
    undefined,
    (err) => {
      loadState = "error";
      loadError = String(err && err.message ? err.message : err);
    }
  );
}

function rememberRest(root) {
  root.traverse((o) => {
    if (!LIMBS.includes(o.name)) return;
    o.userData.rest = o.rotation.clone();
    o.userData.restPos = o.position.clone();
  });
}

export function clonePass2Robot() {
  if (!prototype) return null;
  const root = cloneSkinned(prototype);
  root.name = "pass2-robot";
  root.userData.pass2 = true;
  rememberRest(root);
  const scanner = new THREE.PointLight(0x3fe0ff, 0, 4.5);
  scanner.name = "scanner-light";
  const wrist = root.getObjectByName("Forearm_R") || root.getObjectByName("Arm_R");
  if (wrist) wrist.add(scanner);
  else root.add(scanner);
  return root;
}

function limb(root, name) {
  return root.getObjectByName(name);
}

function dampRot(node, axis, targetOffset, alpha) {
  if (!node || !node.userData.rest) return;
  const target = node.userData.rest[axis] + targetOffset;
  node.rotation[axis] += (target - node.rotation[axis]) * alpha;
}

export function updatePass2Robot(root, time, pose = {}) {
  if (!root) return;
  const moving = !!pose.moving;
  const jumping = !!pose.jumping;
  const scanning = !!pose.scanning;
  const boosting = !!pose.boosting;
  const floaty = pose.floaty !== false;

  // Smooth walk-weight blend so starting, stopping, and scanning never snap
  const prevT = root.userData.lastTime == null ? time - 0.016 : root.userData.lastTime;
  const dt = Math.min(0.05, Math.max(0.001, time - prevT));
  root.userData.lastTime = time;
  const blendAlpha = Math.min(1, dt * 8.5);

  const wantWalk = moving && !jumping ? 1 : 0;
  const walkW = (root.userData.walkW || 0) + (wantWalk - (root.userData.walkW || 0)) * Math.min(1, dt * 6.0);
  root.userData.walkW = walkW;

  // Match stride frequency to actual Europa walking speed (~1.25 m/s -> ~0.82 Hz full 2-step cycle)
  const freq = floaty ? 0.82 : 1.38;
  const phase = (root.userData.walkPhase || 0) + dt * freq * Math.PI * 2 * (0.25 + 0.75 * walkW);
  root.userData.walkPhase = phase;

  const sL = Math.sin(phase);
  const sR = Math.sin(phase + Math.PI);
  const prevS = root.userData.prevSwing || 0;
  root.userData.step = !!(moving && !jumping && prevS * sL < 0 && Math.abs(sL - prevS) > 0.015);
  root.userData.prevSwing = sL;

  // Natural leg swing (negative rot.x swings thigh FORWARD toward +Z; positive rot.x bends knee BACKWARD)
  const stride = (floaty ? 0.44 : 0.52) * walkW;
  const thighL = -sL * stride;
  const thighR = -sR * stride;

  // Natural human knee curve: bends backward (positive rot.x >= 0) during mid-swing & push-off, near-straight on stance
  const swingLiftL = Math.max(0, Math.sin(phase - 0.65));
  const swingLiftR = Math.max(0, Math.sin(phase + Math.PI - 0.65));
  const stanceFlexL = Math.max(0, Math.sin(phase + 0.8)) * 0.14;
  const stanceFlexR = Math.max(0, Math.sin(phase + Math.PI + 0.8)) * 0.14;
  const kneeL = Math.max(0, (swingLiftL * (floaty ? 0.68 : 0.58) + stanceFlexL) * walkW);
  const kneeR = Math.max(0, (swingLiftR * (floaty ? 0.68 : 0.58) + stanceFlexR) * walkW);

  // Ankle pitch: slight dorsiflexion on swing-through, gentle toe-off on push
  const footL = (-swingLiftL * 0.18 + Math.max(0, -sL) * 0.16) * walkW;
  const footR = (-swingLiftR * 0.18 + Math.max(0, -sR) * 0.16) * walkW;

  // Opposite arm swing (when left leg swings forward, right arm swings forward)
  const armAmp = (floaty ? 0.34 : 0.40) * walkW;
  const armL = sL * armAmp;
  const armR = scanning ? -0.95 : sR * armAmp;
  // Natural forward elbow bend (negative rot.x bends forearm forward toward +Z)
  const elbowL = -0.16 - Math.max(0, -sL) * 0.28 * walkW;
  const elbowR = scanning ? -0.55 : (-0.16 - Math.max(0, -sR) * 0.28 * walkW);

  const pelvis = limb(root, "Pelvis");
  const torso = limb(root, "Torso");
  const head = limb(root, "Head");

  const idleBreath = Math.sin(time * 1.45) * 0.012;
  if (pelvis && pelvis.userData.restPos) {
    const bob = Math.abs(Math.sin(phase)) * (floaty ? 0.055 : 0.032) * walkW;
    pelvis.position.y = pelvis.userData.restPos.y + bob + idleBreath * (1 - walkW);
    dampRot(pelvis, "y", -sL * 0.065 * walkW, blendAlpha);
    dampRot(pelvis, "z", sL * 0.032 * walkW, blendAlpha);
  }
  if (torso) {
    const lean = jumping ? -0.14 : (floaty ? 0.07 : 0.09) * walkW + idleBreath * 0.4;
    dampRot(torso, "x", lean, blendAlpha);
    dampRot(torso, "y", sL * 0.085 * walkW, blendAlpha);
    dampRot(torso, "z", -sL * 0.025 * walkW, blendAlpha);
  }
  if (head) {
    const look = pose.lookYaw || 0;
    const targetHeadY = scanning ? look : moving ? look * 0.35 : Math.sin(time * 0.65) * 0.22 + look * 0.45;
    dampRot(head, "y", targetHeadY, blendAlpha);
    dampRot(head, "x", scanning ? -0.18 : 0.02 * walkW, blendAlpha);
  }

  if (jumping) {
    dampRot(limb(root, "Thigh_L"), "x", -0.45, blendAlpha);
    dampRot(limb(root, "Thigh_R"), "x", -0.35, blendAlpha);
    dampRot(limb(root, "Shin_L"), "x", 0.72, blendAlpha);
    dampRot(limb(root, "Shin_R"), "x", 0.62, blendAlpha);
    dampRot(limb(root, "Foot_L"), "x", 0.15, blendAlpha);
    dampRot(limb(root, "Foot_R"), "x", 0.15, blendAlpha);
    dampRot(limb(root, "Arm_L"), "x", -0.38, blendAlpha);
    dampRot(limb(root, "Arm_R"), "x", -0.52, blendAlpha);
    dampRot(limb(root, "Forearm_L"), "x", -0.35, blendAlpha);
    dampRot(limb(root, "Forearm_R"), "x", -0.42, blendAlpha);
  } else {
    dampRot(limb(root, "Thigh_L"), "x", thighL, blendAlpha);
    dampRot(limb(root, "Thigh_R"), "x", thighR, blendAlpha);
    dampRot(limb(root, "Shin_L"), "x", kneeL, blendAlpha);
    dampRot(limb(root, "Shin_R"), "x", kneeR, blendAlpha);
    dampRot(limb(root, "Foot_L"), "x", footL, blendAlpha);
    dampRot(limb(root, "Foot_R"), "x", footR, blendAlpha);
    dampRot(limb(root, "Arm_L"), "x", armL, blendAlpha);
    dampRot(limb(root, "Arm_R"), "x", armR, blendAlpha);
    dampRot(limb(root, "Forearm_L"), "x", elbowL, blendAlpha);
    dampRot(limb(root, "Forearm_R"), "x", elbowR, blendAlpha);
  }

  const light = root.getObjectByName("scanner-light");
  if (light) light.intensity = scanning ? 0.55 + Math.sin(time * 10) * 0.08 : 0;
  const beacon = root.getObjectByName("Backpack_Beacon");
  if (beacon) beacon.visible = true;
  root.userData.boosting = boosting;
}

export function pass2LimbNames(root) {
  const names = [];
  if (!root) return names;
  root.traverse((o) => {
    if (LIMBS.includes(o.name)) names.push(o.name);
  });
  return names;
}
