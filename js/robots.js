/** Articulated EVA explorer and surface survey robot rigs. */

import * as THREE from "three";
import { colorById } from "./ships.js";

function pbr(color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34,
    metalness: 0.62,
    ...extra,
  });
}

function plate(w, h, d, mat, name) {
  const mesh = limb(new THREE.BoxGeometry(w, h, d), mat, name);
  return mesh;
}

function limb(geo, mat, name) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function makeArticulatedRig(options = {}) {
  const robot = !!options.robot;
  const accent = new THREE.Color(options.accent || (robot ? "#5cf0ff" : colorById(options.color || "cyan").glow));
  const shell = robot ? 0xb7c4d2 : 0xe7eef6;
  const joint = 0x1a2230;
  const root = new THREE.Group();
  root.name = robot ? "survey-robot" : "eva-explorer";

  const pelvis = new THREE.Group();
  pelvis.name = "pelvis";
  pelvis.position.y = 0.92;
  root.add(pelvis);
  pelvis.add(limb(new THREE.BoxGeometry(0.34, 0.16, 0.22), pbr(shell), "pelvis-mesh"));

  const torso = new THREE.Group();
  torso.name = "torso";
  torso.position.y = 0.16;
  pelvis.add(torso);
  torso.add(limb(new THREE.BoxGeometry(0.42, 0.46, 0.26), pbr(shell, { metalness: robot ? 0.72 : 0.48, roughness: 0.28 }), "torso-mesh"));
  const chestPlate = plate(0.34, 0.22, 0.06, pbr(robot ? 0x8ea0b4 : 0xf4f7fb, { metalness: 0.78, roughness: 0.22 }), "chest-plate");
  chestPlate.position.set(0, 0.3, 0.15);
  torso.add(chestPlate);
  const belt = plate(0.4, 0.05, 0.28, pbr(accent, { emissive: accent, emissiveIntensity: 0.55, metalness: 0.5 }), "belt-light");
  belt.position.set(0, 0.08, 0.02);
  torso.add(belt);
  const core = limb(
    new THREE.CylinderGeometry(0.07, 0.07, 0.04, 12),
    pbr(accent, { emissive: accent, emissiveIntensity: 1.15, metalness: 0.35, roughness: 0.18 }),
    "chest-core"
  );
  core.rotation.x = Math.PI / 2;
  core.position.set(0, 0.28, 0.14);
  torso.add(core);

  const neck = new THREE.Group();
  neck.name = "neck";
  neck.position.y = 0.3;
  torso.add(neck);
  neck.add(limb(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 8), pbr(joint, { metalness: 0.7 }), "neck-mesh"));

  const head = new THREE.Group();
  head.name = "head";
  head.position.y = 0.16;
  neck.add(head);
  if (robot) {
    head.add(limb(new THREE.BoxGeometry(0.28, 0.22, 0.26), pbr(0xd5dee8, { metalness: 0.55 }), "head-mesh"));
    const optic = limb(new THREE.BoxGeometry(0.2, 0.06, 0.04), pbr(accent, { emissive: accent, emissiveIntensity: 1.1 }), "visor");
    optic.position.set(0, 0.02, 0.14);
    head.add(optic);
  } else {
    head.add(limb(new THREE.SphereGeometry(0.2, 16, 12), pbr(shell, { metalness: 0.18, roughness: 0.4 }), "head-mesh"));
    const visor = limb(
      new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      pbr(0x102033, { metalness: 0.9, roughness: 0.12, emissive: accent, emissiveIntensity: 0.28 }),
      "visor"
    );
    visor.rotation.x = Math.PI;
    visor.position.set(0, 0.02, 0.06);
    head.add(visor);
  }

  for (const side of [-1, 1]) {
    const tag = side < 0 ? "l" : "r";
    const shoulder = new THREE.Group();
    shoulder.name = `shoulder-${tag}`;
    shoulder.position.set(side * 0.28, 0.16, 0);
    torso.add(shoulder);
    shoulder.add(limb(new THREE.SphereGeometry(0.07, 10, 8), pbr(joint, { metalness: 0.82, roughness: 0.28 }), `shoulder-joint-${tag}`));
    const pauldron = plate(0.16, 0.08, 0.18, pbr(shell, { metalness: 0.74, roughness: 0.24 }), `pauldron-${tag}`);
    pauldron.position.set(side * 0.04, 0.06, 0);
    shoulder.add(pauldron);
    const upper = new THREE.Group();
    upper.name = `upper-arm-${tag}`;
    upper.position.y = -0.04;
    shoulder.add(upper);
    const upperMesh = limb(new THREE.CapsuleGeometry(0.055, 0.2, 4, 8), pbr(shell), `upper-arm-mesh-${tag}`);
    upperMesh.position.y = -0.14;
    upper.add(upperMesh);
    const elbow = new THREE.Group();
    elbow.name = `elbow-${tag}`;
    elbow.position.y = -0.28;
    upper.add(elbow);
    elbow.add(limb(new THREE.SphereGeometry(0.05, 8, 6), pbr(joint, { metalness: 0.7 }), `elbow-joint-${tag}`));
    const forearm = new THREE.Group();
    forearm.name = `forearm-${tag}`;
    elbow.add(forearm);
    const foreMesh = limb(new THREE.CapsuleGeometry(0.048, 0.18, 4, 8), pbr(shell), `forearm-mesh-${tag}`);
    foreMesh.position.y = -0.13;
    forearm.add(foreMesh);
    const bracer = plate(0.09, 0.14, 0.09, pbr(robot ? 0x6f8296 : 0xd5dee8, { metalness: 0.8, roughness: 0.2 }), `bracer-${tag}`);
    bracer.position.y = -0.12;
    forearm.add(bracer);
    const hand = limb(new THREE.BoxGeometry(0.08, 0.08, 0.1), pbr(joint), `hand-${tag}`);
    hand.position.y = -0.26;
    forearm.add(hand);
    if (side > 0) {
      const scanner = limb(
        new THREE.CylinderGeometry(0.03, 0.04, 0.16, 8),
        pbr(accent, { emissive: accent, emissiveIntensity: 0.6 }),
        "scanner"
      );
      scanner.rotation.x = Math.PI / 2;
      scanner.position.set(0, -0.26, 0.08);
      forearm.add(scanner);
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 1.6, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0x5cf0ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
      );
      beam.name = "scan-beam";
      beam.rotation.x = Math.PI / 2;
      beam.position.set(0, -0.26, 0.9);
      beam.visible = false;
      forearm.add(beam);
    }

    const hip = new THREE.Group();
    hip.name = `hip-${tag}`;
    hip.position.set(side * 0.11, -0.06, 0);
    pelvis.add(hip);
    hip.add(limb(new THREE.SphereGeometry(0.065, 8, 6), pbr(joint, { metalness: 0.7 }), `hip-joint-${tag}`));
    const thigh = new THREE.Group();
    thigh.name = `thigh-${tag}`;
    hip.add(thigh);
    const thighMesh = limb(new THREE.CapsuleGeometry(0.07, 0.24, 4, 8), pbr(shell), `thigh-mesh-${tag}`);
    thighMesh.position.y = -0.18;
    thigh.add(thighMesh);
    const knee = new THREE.Group();
    knee.name = `knee-${tag}`;
    knee.position.y = -0.34;
    thigh.add(knee);
    knee.add(limb(new THREE.SphereGeometry(0.055, 8, 6), pbr(joint, { metalness: 0.82, roughness: 0.28 }), `knee-joint-${tag}`));
    const guard = plate(0.12, 0.1, 0.08, pbr(shell, { metalness: 0.7, roughness: 0.26 }), `knee-guard-${tag}`);
    guard.position.set(0, 0.02, 0.06);
    knee.add(guard);
    const shin = new THREE.Group();
    shin.name = `shin-${tag}`;
    knee.add(shin);
    const shinMesh = limb(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), pbr(shell), `shin-mesh-${tag}`);
    shinMesh.position.y = -0.16;
    shin.add(shinMesh);
    const greave = plate(0.11, 0.18, 0.08, pbr(robot ? 0x7d90a4 : 0xe8eef4, { metalness: 0.76, roughness: 0.22 }), `greave-${tag}`);
    greave.position.set(0, -0.14, 0.05);
    shin.add(greave);
    const boot = limb(new THREE.BoxGeometry(0.12, 0.08, 0.22), pbr(joint, { metalness: 0.45 }), `boot-${tag}`);
    boot.position.set(0, -0.32, 0.04);
    shin.add(boot);
  }

  const pack = limb(new THREE.BoxGeometry(0.28, 0.36, 0.16), pbr(joint, { metalness: 0.55 }), "backpack");
  pack.position.set(0, 0.22, -0.2);
  torso.add(pack);
  for (const side of [-1, 1]) {
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.28, 8),
      new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.85 })
    );
    flame.name = side < 0 ? "thruster-l" : "thruster-r";
    flame.position.set(side * 0.08, 0.0, -0.22);
    flame.rotation.x = Math.PI;
    flame.visible = false;
    torso.add(flame);
  }

  root.userData.accent = accent;
  root.userData.robot = robot;
  return root;
}

export function updateArticulatedRig(rig, time, pose = {}) {
  if (!rig) return;
  const moving = !!pose.moving;
  const jumping = !!pose.jumping;
  const scanning = !!pose.scanning;
  const boosting = !!pose.boosting;
  const phase = time * (moving ? 8.5 : 1.6);
  const swing = moving && !jumping ? Math.sin(phase) : 0;
  const pelvis = rig.getObjectByName("pelvis");
  const torso = rig.getObjectByName("torso");
  const head = rig.getObjectByName("head");
  if (pelvis) pelvis.position.y = 0.92 + (moving && !jumping ? Math.abs(Math.sin(phase)) * 0.035 : Math.sin(time * 1.7) * 0.012);
  if (torso) {
    torso.rotation.x = jumping ? -0.18 : moving ? 0.08 : 0.02;
    torso.rotation.z = moving ? swing * 0.04 : 0;
  }
  if (head) {
    const look = pose.lookYaw || 0;
    head.rotation.y = scanning ? look : moving ? look * 0.35 : Math.sin(time * 0.7) * 0.35 + look * 0.5;
    head.rotation.x = scanning ? -0.18 : Math.sin(time * 0.9) * 0.05;
  }

  for (const side of ["l", "r"]) {
    const sign = side === "l" ? 1 : -1;
    const thigh = rig.getObjectByName(`thigh-${side}`);
    const knee = rig.getObjectByName(`knee-${side}`);
    const upper = rig.getObjectByName(`upper-arm-${side}`);
    const elbow = rig.getObjectByName(`elbow-${side}`);
    if (jumping) {
      if (thigh) thigh.rotation.x = -0.55;
      if (knee) knee.rotation.x = 0.9;
      if (upper) upper.rotation.x = -0.35;
      if (elbow) elbow.rotation.x = -0.4;
    } else {
      if (thigh) thigh.rotation.x = swing * 0.55 * sign;
      if (knee) knee.rotation.x = Math.max(0, -swing * sign) * 0.7;
      if (upper) upper.rotation.x = scanning && side === "r" ? -1.15 : -swing * 0.5 * sign;
      if (elbow) elbow.rotation.x = scanning && side === "r" ? -0.35 : -0.15 - Math.max(0, swing * sign) * 0.25;
    }
  }

  const beam = rig.getObjectByName("scan-beam");
  if (beam) beam.visible = scanning;
  const flameL = rig.getObjectByName("thruster-l");
  const flameR = rig.getObjectByName("thruster-r");
  const thrust = jumping || boosting;
  if (flameL) {
    flameL.visible = thrust;
    flameL.scale.y = 0.8 + Math.sin(time * 18) * 0.25;
  }
  if (flameR) {
    flameR.visible = thrust;
    flameR.scale.y = 0.8 + Math.cos(time * 18) * 0.25;
  }
}

export function rigLimbNames(rig) {
  const names = [];
  rig.traverse((o) => {
    if (o.name) names.push(o.name);
  });
  return names;
}
