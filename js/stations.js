/** Deep-space refueling pit stops and orbital repair targets. */

import * as THREE from "three";

export function makeRefuelStation() {
  const g = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xb7c4d2, metalness: 0.72, roughness: 0.32 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x7dffb0, emissive: 0x3dff9a, emissiveIntensity: 0.8, roughness: 0.4 });
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.4, 16), hull);
  tank.rotation.z = Math.PI / 2;
  const tankB = tank.clone();
  tankB.position.y = -0.85;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.12, 10, 28), glow);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), hull);
  mast.position.y = 1.2;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glow);
  lamp.position.y = 2.3;
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.06, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x1a3a68, metalness: 0.4, roughness: 0.35, emissive: 0x123050, emissiveIntensity: 0.35 })
  );
  panel.position.set(0, 0.9, 0);
  const panelB = panel.clone();
  panelB.position.y = -1.5;
  const beacon = new THREE.PointLight(0x7dffb0, 2.2, 18);
  beacon.position.set(0, 1.6, 0);
  g.add(tank, tankB, ring, mast, lamp, panel, panelB, beacon);
  g.scale.setScalar(3.2);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function makeRepairTarget(kind) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xc5d0dc, metalness: 0.65, roughness: 0.35 });
  const accent = new THREE.MeshStandardMaterial({
    color: 0xffc14d,
    emissive: 0xffa020,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  if (kind === "telescope") {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.2, 12), metal);
    tube.rotation.z = Math.PI / 2.4;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal);
    dish.position.set(0.8, 0.4, 0);
    g.add(tube, dish);
  } else if (kind === "station") {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.6, 10), metal);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.1, 8, 20), accent);
    g.add(hub, ring);
  } else if (kind === "relay") {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.4, 8), metal);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), accent);
    dish.position.y = 1.1;
    g.add(mast, dish);
  } else {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 0.4, 10), accent);
    base.position.y = -0.2;
    g.add(dome, base);
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
