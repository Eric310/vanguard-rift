import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
let scoutProto = null;
let wardenProto = null;
const pendingScout = [];
const pendingWarden = [];

function prepProto(scene) {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        if (typeof m.envMapIntensity === "number") m.envMapIntensity = 1.65;
        if (typeof m.emissiveIntensity === "number" && m.emissiveIntensity > 0) m.emissiveIntensity *= 1.35;
        m.needsUpdate = true;
      }
    }
  });
  return scene;
}

loader.load(
  "./assets/models/vanguard_alien_scout.glb",
  (gltf) => {
    scoutProto = prepProto(gltf.scene);
    while (pendingScout.length) {
      const job = pendingScout.shift();
      swapInAlienGlb(job.group, job.fallback, scoutProto, job.scale);
    }
  },
  undefined,
  () => {}
);

loader.load(
  "./assets/models/vanguard_alien_warden.glb",
  (gltf) => {
    wardenProto = prepProto(gltf.scene);
    while (pendingWarden.length) {
      const job = pendingWarden.shift();
      swapInAlienGlb(job.group, job.fallback, wardenProto, job.scale);
    }
  },
  undefined,
  () => {}
);

function swapInAlienGlb(group, fallback, proto, scale) {
  if (!group || !proto) return;
  if (fallback && fallback.parent === group) group.remove(fallback);
  if (group.getObjectByName("alien-glb")) return;
  const clone = proto.clone(true);
  clone.name = "alien-glb";
  clone.scale.setScalar(scale);
  group.add(clone);
}

function bio(color, emissive, intensity = 0.7) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: intensity,
    metalness: 0.18,
    roughness: 0.36,
  });
}

function core(color) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 12),
    new THREE.MeshBasicMaterial({ color })
  );
}

function buildFallback(type) {
  const fb = new THREE.Group();
  const violet = type === "warden" || type === "enclave";
  const shell = bio(violet ? 0x3a2458 : 0x1d4a3c, violet ? 0x7a3cff : 0x1dffb0, 0.55);
  const membrane = bio(violet ? 0x6a48a0 : 0x2f8f72, violet ? 0xb48cff : 0x5dffc8, 0.35);
  const saucer = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 12), shell);
  saucer.scale.set(violet ? 1.8 : 1.35, 0.34, violet ? 1.5 : 1.15);
  fb.add(saucer);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(violet ? 1.45 : 1.05, 0.08, 8, 24), membrane);
  rim.rotation.x = Math.PI / 2;
  fb.add(rim);
  fb.add(core(violet ? 0xc9a0ff : 0x5dffc4));
  return fb;
}

export function makeAlien(type) {
  const g = new THREE.Group();
  const isCapital = type === "warden" || type === "enclave" || type === "outpost" || type === "beacon" || type === "hive";
  const scale = type === "warden" || type === "enclave" ? 1.35 : isCapital ? 1.05 : 1.30;
  const proto = isCapital ? wardenProto : scoutProto;

  if (proto) {
    swapInAlienGlb(g, null, proto, scale);
  } else {
    const fb = buildFallback(type);
    g.add(fb);
    (isCapital ? pendingWarden : pendingScout).push({ group: g, fallback: fb, scale });
  }

  const glow = new THREE.PointLight(isCapital ? 0xd06bff : 0x38f6ff, isCapital ? 2.2 : 1.5, 14);
  glow.position.set(0, 1.2, -1.0);
  g.add(glow);
  const rimL = new THREE.PointLight(isCapital ? 0x40f8ff : 0xff5ce6, 1.2, 10);
  rimL.position.set(0, -0.6, 1.4);
  g.add(rimL);
  g.userData.alien = true;
  g.userData.alienType = type;
  g.userData.isCapital = isCapital;
  return g;
}

export function updateAlien(mesh, time) {
  if (mesh.userData && mesh.userData.isCapital) {
    mesh.rotation.y = time * 0.42;
  } else {
    mesh.rotation.y = Math.sin(time * 0.9 + mesh.position.x) * 0.35;
    mesh.rotation.z = Math.cos(time * 1.1 + mesh.position.z * 0.1) * 0.14;
  }
  const pulse = 1 + Math.sin(time * 3.0) * 0.04;
  mesh.scale.setScalar(pulse);
}
