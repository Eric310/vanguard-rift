/** Monumental Fleet Command Post: stacked spacedock rings and instanced fleets. */

import * as THREE from "three";

const DOCKED = 1000;
const SHUTTLES = 180;

function hullGeometry() {
  const geo = new THREE.ConeGeometry(0.18, 0.9, 5);
  geo.rotateX(Math.PI / 2);
  return geo;
}

export function makeCommandPost() {
  const root = new THREE.Group();
  root.userData.command = true;

  const hull = new THREE.MeshStandardMaterial({ color: 0xb7c4d0, metalness: 0.86, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a3544, metalness: 0.7, roughness: 0.4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x5cf0ff, emissiveIntensity: 1.15, metalness: 0.35, roughness: 0.28 });
  const warm = new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc878, emissiveIntensity: 0.9, metalness: 0.2, roughness: 0.35 });

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.6, 46, 20), hull);
  spine.rotation.x = Math.PI / 2;
  root.add(spine);

  const citadel = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 8.5, 10, 8), hull);
  citadel.position.z = -8;
  root.add(citadel);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 7.5, 3.2), dark);
  tower.position.set(0, 7.2, -8);
  root.add(tower);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), glow);
  beacon.position.set(0, 11.4, -8);
  beacon.name = "command-beacon";
  root.add(beacon);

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
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.38, 8, 64), glow);
    ring.position.z = z;
    rings.add(ring);
    const deck = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.9, 6, 48), dark);
    deck.position.z = z;
    rings.add(deck);
  }
  root.add(rings);

  const slipGeo = new THREE.BoxGeometry(1.6, 0.18, 2.4);
  const slips = new THREE.InstancedMesh(slipGeo, warm, 240);
  const dummy = new THREE.Object3D();
  let slip = 0;
  for (const [radius, z] of ringSpecs) {
    const count = 40;
    for (let i = 0; i < count && slip < 240; i++) {
      const ang = (i / count) * Math.PI * 2;
      dummy.position.set(Math.cos(ang) * (radius - 1.6), Math.sin(ang) * (radius - 1.6), z);
      dummy.lookAt(0, 0, z);
      dummy.updateMatrix();
      slips.setMatrixAt(slip++, dummy.matrix);
    }
  }
  slips.instanceMatrix.needsUpdate = true;
  slips.name = "berths";
  root.add(slips);

  const fleet = new THREE.InstancedMesh(hullGeometry(), new THREE.MeshStandardMaterial({ color: 0xd5dee8, metalness: 0.8, roughness: 0.32 }), DOCKED);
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
    new THREE.BoxGeometry(0.35, 0.12, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x8fd4ff, emissive: 0x3aa0c8, emissiveIntensity: 0.45, metalness: 0.4, roughness: 0.4 }),
    SHUTTLES
  );
  shuttles.name = "shuttles";
  shuttles.frustumCulled = false;
  root.add(shuttles);
  root.userData.shuttleCount = SHUTTLES;
  root.userData.rings = rings;

  const bay = new THREE.Group();
  bay.name = "command-bay";
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.4, 24), dark);
  pad.rotation.x = Math.PI / 2;
  bay.add(pad);
  const bayRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.12, 8, 32), glow);
  bay.add(bayRing);
  bay.position.set(0, 0, 24);
  root.add(bay);

  const light = new THREE.PointLight(0xd8f2ff, 2.2, 80);
  light.position.set(0, 8, 6);
  root.add(light);
  return root;
}

export function updateCommandPost(post, time) {
  if (!post) return;
  const rings = post.userData.rings;
  if (rings) rings.rotation.z = time * 0.015;
  const beacon = post.getObjectByName("command-beacon");
  if (beacon) beacon.scale.setScalar(1 + Math.sin(time * 4) * 0.12);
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
