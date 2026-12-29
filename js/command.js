/** Monumental Fleet Command Post (v4 Cinematic): Blender-baked PBR hull plating,
 * three-point dramatic lighting, illuminated docking lanes, and instanced fleets. */

import * as THREE from "three";

const DOCKED = 1000;
const SHUTTLES = 180;

function hullGeometry() {
  const geo = new THREE.ConeGeometry(0.18, 0.9, 5);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function loadCommandTex(url, rx, ry, srgb = true) {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (srgb && "colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeCommandPost() {
  const root = new THREE.Group();
  root.userData.command = true;

  // Blender 4.3.2 baked metallic hull panel albedo + lit command-deck viewport emissive
  const hullMap = loadCommandTex("./assets/textures/command_hull_albedo.jpg", 3, 2, true);
  const deckEmit = loadCommandTex("./assets/textures/command_hull_emissive.jpg", 3, 2, true);

  const hull = new THREE.MeshStandardMaterial({
    color: 0xc8d8e8,
    map: hullMap,
    metalness: 0.88,
    roughness: 0.24,
  });
  const citadelMat = new THREE.MeshStandardMaterial({
    color: 0xb0c2d6,
    map: hullMap,
    emissive: 0xffffff,
    emissiveMap: deckEmit,
    emissiveIntensity: 1.35,
    metalness: 0.84,
    roughness: 0.28,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x1b2636,
    map: hullMap,
    metalness: 0.78,
    roughness: 0.34,
  });
  const gunmetal = new THREE.MeshStandardMaterial({
    color: 0x2d3c4e,
    metalness: 0.92,
    roughness: 0.22,
  });
  const glow = new THREE.MeshStandardMaterial({
    color: 0xa8e8ff,
    emissive: 0x4ae8ff,
    emissiveIntensity: 1.65,
    metalness: 0.25,
    roughness: 0.2,
  });
  const warm = new THREE.MeshStandardMaterial({
    color: 0xffe4b0,
    emissive: 0xffa63e,
    emissiveIntensity: 1.35,
    metalness: 0.2,
    roughness: 0.3,
  });

  // Central armored spine with structural ribs
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.8, 48, 24), hull);
  spine.rotation.x = Math.PI / 2;
  root.add(spine);

  for (let rz = -20; rz <= 20; rz += 5) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.34, 8, 28), gunmetal);
    collar.position.z = rz;
    root.add(collar);
  }

  // Multi-tiered Command Citadel with Blender-baked lit viewport bands
  const citadel = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 9.0, 11.5, 12), citadelMat);
  citadel.position.z = -8;
  root.add(citadel);

  const upperCrown = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 6.4, 3.4, 12), gunmetal);
  upperCrown.position.set(0, 7.1, -8);
  root.add(upperCrown);

  // Structural armor buttresses around the citadel
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 13.0, 3.4), dark);
    fin.position.set(Math.cos(a) * 8.2, 0.4, -8 + Math.sin(a) * 8.2);
    fin.rotation.y = -a;
    root.add(fin);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 11.2, 0.22), glow);
    strip.position.set(Math.cos(a) * 9.8, 0.4, -8 + Math.sin(a) * 9.8);
    strip.rotation.y = -a;
    root.add(strip);
  }

  // Spire & rotating tactical comms dish
  const tower = new THREE.Mesh(new THREE.BoxGeometry(3.0, 7.8, 3.0), citadelMat);
  tower.position.set(0, 11.2, -8);
  root.add(tower);

  const commsArray = new THREE.Group();
  commsArray.name = "comms-array";
  commsArray.position.set(0, 15.8, -8);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 0.4, 0.7, 16, 1, true), gunmetal);
  dish.rotation.x = Math.PI * 0.18;
  commsArray.add(dish);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), glow);
  beacon.position.set(0, 1.35, 0);
  beacon.name = "command-beacon";
  commsArray.add(beacon);
  root.add(commsArray);

  // Subtle volumetric core halo ring around the citadel
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x38d8ff,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const coreHalo = new THREE.Mesh(new THREE.RingGeometry(10.5, 29.0, 48), haloMat);
  coreHalo.position.set(0, 0, -8);
  coreHalo.name = "core-halo";
  root.add(coreHalo);

  // Stacked spacedock rings with dual metallic & glowing trims
  const rings = new THREE.Group();
  rings.name = "dock-rings";
  const ringSpecs = [
    [14, -16],
    [18, -8],
    [22, 0],
    [26, 8],
    [20, 16],
    [16, 22],
  ];
  for (const [radius, z] of ringSpecs) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.36, 10, 64), glow);
    ring.position.z = z;
    rings.add(ring);
    const deck = new THREE.Mesh(new THREE.TorusGeometry(radius, 1.05, 8, 48), dark);
    deck.position.z = z;
    rings.add(deck);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.9, 0.18, 6, 48), gunmetal);
    trim.position.z = z;
    rings.add(trim);
  }
  root.add(rings);

  const slipGeo = new THREE.BoxGeometry(1.6, 0.2, 2.5);
  const slips = new THREE.InstancedMesh(slipGeo, warm, 240);
  const dummy = new THREE.Object3D();
  let slip = 0;
  for (const [radius, z] of ringSpecs) {
    const count = 40;
    for (let i = 0; i < count && slip < 240; i++) {
      const ang = (i / count) * Math.PI * 2;
      dummy.position.set(Math.cos(ang) * (radius - 1.65), Math.sin(ang) * (radius - 1.65), z);
      dummy.lookAt(0, 0, z);
      dummy.updateMatrix();
      slips.setMatrixAt(slip++, dummy.matrix);
    }
  }
  slips.instanceMatrix.needsUpdate = true;
  slips.name = "berths";
  root.add(slips);

  const fleetMat = new THREE.MeshStandardMaterial({
    color: 0xdce6f2,
    metalness: 0.88,
    roughness: 0.24,
  });
  const fleet = new THREE.InstancedMesh(hullGeometry(), fleetMat, DOCKED);
  for (let i = 0; i < DOCKED; i++) {
    const ring = ringSpecs[i % ringSpecs.length];
    const ang = (i / DOCKED) * Math.PI * 2 * 7 + (i % 7) * 0.2;
    const radius = ring[0] - 2.4 - (i % 3) * 0.35;
    dummy.position.set(Math.cos(ang) * radius, Math.sin(ang) * radius, ring[1] + ((i % 5) - 2) * 0.35);
    dummy.lookAt(dummy.position.x * 1.2, dummy.position.y * 1.2, ring[1]);
    dummy.rotateZ(ang);
    dummy.scale.setScalar(0.85 + (i % 4) * 0.08);
    dummy.updateMatrix();
    fleet.setMatrixAt(i, dummy.matrix);
  }
  fleet.instanceMatrix.needsUpdate = true;
  fleet.name = "docked-fleet";
  fleet.frustumCulled = false;
  root.add(fleet);

  const shuttles = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.38, 0.12, 0.78),
    new THREE.MeshStandardMaterial({
      color: 0xa6e4ff,
      emissive: 0x46c8ff,
      emissiveIntensity: 0.9,
      metalness: 0.5,
      roughness: 0.3,
    }),
    SHUTTLES
  );
  shuttles.name = "shuttles";
  shuttles.frustumCulled = false;
  root.add(shuttles);
  root.userData.shuttleCount = SHUTTLES;
  root.userData.rings = rings;

  // Armored Command Bay throat + strobing approach runway beacons
  const bay = new THREE.Group();
  bay.name = "command-bay";
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 0.55, 28), dark);
  pad.rotation.x = Math.PI / 2;
  bay.add(pad);
  const bayRing = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.16, 10, 36), glow);
  bay.add(bayRing);
  const innerBayRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.3, 0.14, 10, 36),
    warm
  );
  innerBayRing.position.z = 0.32;
  bay.add(innerBayRing);
  const innerBayGlow = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 28),
    new THREE.MeshBasicMaterial({ color: 0xff9a38, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  innerBayGlow.position.z = 0.30;
  bay.add(innerBayGlow);
  bay.position.set(0, 0, 24);
  root.add(bay);

  const approachGroup = new THREE.Group();
  approachGroup.name = "approach-beacons";
  for (let i = 0; i < 6; i++) {
    const zPos = 27.5 + i * 3.8;
    for (const sx of [-4.6, 4.6]) {
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 8),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x5cf0ff : 0xffb85c })
      );
      lamp.position.set(sx, 0, zPos);
      lamp.userData.idx = i;
      approachGroup.add(lamp);
    }
  }
  root.add(approachGroup);

  // Cinematic Three-Point Lighting Rig (warm solar key, cool cyan rim, amber bay glow)
  const keyLight = new THREE.PointLight(0xffe6c4, 4.2, 130, 1.2);
  keyLight.position.set(34, 24, 30);
  root.add(keyLight);

  const rimLight = new THREE.PointLight(0x46d8ff, 3.8, 120, 1.2);
  rimLight.position.set(-32, 14, -24);
  root.add(rimLight);

  const bayLight = new THREE.PointLight(0xff9c3c, 3.2, 55, 1.4);
  bayLight.position.set(0, 1.2, 26);
  bayLight.name = "bay-light";
  root.add(bayLight);

  return root;
}

export function updateCommandPost(post, time) {
  if (!post) return;
  const rings = post.userData.rings;
  if (rings) rings.rotation.z = time * 0.018;
  const comms = post.getObjectByName("comms-array");
  if (comms) comms.rotation.y = time * 0.35;
  const beacon = post.getObjectByName("command-beacon");
  if (beacon) beacon.scale.setScalar(1 + Math.sin(time * 4.2) * 0.16);
  const halo = post.getObjectByName("core-halo");
  if (halo && halo.material) halo.material.opacity = 0.11 + Math.sin(time * 1.4) * 0.035;
  const bayLight = post.getObjectByName("bay-light");
  if (bayLight) bayLight.intensity = 2.8 + Math.sin(time * 2.6) * 0.55;

  // Sequenced runway approach strobes
  const approach = post.getObjectByName("approach-beacons");
  if (approach) {
    const wave = (time * 3.2) % 6;
    for (const lamp of approach.children) {
      const idx = lamp.userData.idx || 0;
      const dist = Math.abs(wave - idx);
      const pulse = dist < 1.1 ? 1.65 - dist * 0.55 : 0.72;
      lamp.scale.setScalar(pulse);
    }
  }

  const shuttles = post.getObjectByName("shuttles");
  if (!shuttles) return;
  const dummy = new THREE.Object3D();
  const count = post.userData.shuttleCount || SHUTTLES;
  for (let i = 0; i < count; i++) {
    const lane = 28 + (i % 9) * 3.2;
    const ang = time * (0.12 + (i % 5) * 0.02) + i * 0.37;
    dummy.position.set(Math.cos(ang) * lane, Math.sin(ang * 0.7) * 8 + ((i % 6) - 3), -20 + ((time * 8 + i * 3) % 56));
    dummy.rotation.set(0, ang, 0);
    dummy.updateMatrix();
    shuttles.setMatrixAt(i, dummy.matrix);
  }
  shuttles.instanceMatrix.needsUpdate = true;
}
