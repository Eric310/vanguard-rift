import * as THREE from "three";

const SURFACE = {
  earth: { low: 0x1d4f8a, high: 0x3f7a45, rock: 0x8a8478, map: "moon.jpg" },
  moon: { low: 0x6e6a64, high: 0xb0aaa0, rock: 0x4a4742, map: "moon.jpg", normal: "moon_normal.jpg" },
  mars: { low: 0x8a3a22, high: 0xc46a3a, rock: 0x5a2818, map: "mars.jpg" },
  europa: { low: 0xc8d8e8, high: 0xf4fbff, rock: 0x8aa0b4, map: "europa.jpg" },
  veyra: { low: 0x4a2870, high: 0xc9a15a, rock: 0x2a1840 },
  nyx: { low: 0x3a4458, high: 0xb0b8c4, rock: 0x242830 },
  ravel: { low: 0x145868, high: 0x3d8f78, rock: 0x0c3038 },
  eddy: { low: 0x6a7c88, high: 0xd8d0c4, rock: 0x3a4850 },
  cinder: { low: 0x4a180c, high: 0xc45a28, rock: 0x2a1008 },
  brim: { low: 0x6a3a18, high: 0xe0b060, rock: 0x3a2010 },
  saturn: { low: 0xc8b48a, high: 0xf0e0b8, rock: 0x8a7858, map: "saturn.jpg" },
  titan: { low: 0x8a6230, high: 0xd2a15a, rock: 0x5a3a1c, map: "titan.jpg" },
  jupiter: { low: 0xc4a070, high: 0xe8d0a0, rock: 0x8a6840, map: "jupiter.jpg" },
  mercury: { low: 0x6a6258, high: 0xb0a898, rock: 0x3e3832, map: "mercury.jpg" },
  venus: { low: 0x8a5a28, high: 0xd2a05a, rock: 0x5a3818, map: "venus_surface.jpg" },
  pluto: { low: 0x8a7a68, high: 0xe4d2b8, rock: 0x5a4a3c, map: "pluto.jpg" },
  enceladus: { low: 0xd5e4ee, high: 0xf7fbff, rock: 0x9aafc0, map: "enceladus.jpg" },
  io: { low: 0xc4a03a, high: 0xf0d878, rock: 0x8a4a18, map: "io.jpg" },
  ganymede: { low: 0x6a6258, high: 0xc8c0b0, rock: 0x3e3832, map: "ganymede.jpg" },
  callisto: { low: 0x4a4038, high: 0x9a8c78, rock: 0x2a2420, map: "callisto.jpg" },
  miranda: { low: 0xb7c4c8, high: 0xe7eef0, rock: 0x7d8b90, map: "enceladus.jpg" },
  triton: { low: 0xc5d0c8, high: 0xf2efe4, rock: 0x8a9088, map: "pluto.jpg" },
  phobos: { low: 0x6a5848, high: 0x9a8870, rock: 0x3a3028, map: "phobos.jpg" },
  vesper: { low: 0x2a2040, high: 0xd7c6ff, rock: 0x6a5a88 },
  nacre: { low: 0x143838, high: 0xc8fff2, rock: 0x3a6868 },
  ember: { low: 0x3a2010, high: 0xffd2a4, rock: 0x8a5830 },
};

const texCache = new Map();
const loader = new THREE.TextureLoader();

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function loadSurface(file, srgb = true) {
  if (texCache.has(file)) return texCache.get(file);
  const tex = loader.load("./textures/" + file);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 16;
  tex.repeat.set(1.45, 2.05);
  texCache.set(file, tex);
  return tex;
}

function loadRockNormal() {
  if (texCache.has("rock-nor")) return texCache.get("rock-nor");
  const tex = loader.load("./assets/textures/rocky_terrain_02/rocky_terrain_02_nor_gl_1k.jpg");
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  tex.anisotropy = 8;
  texCache.set("rock-nor", tex);
  return tex;
}

export function surfaceFor(sector) {
  if (sector === "earth") return "moon";
  if (sector === "mars") return "mars";
  if (sector === "jupiter") return "europa";
  if (sector === "saturn") return "titan";
  if (sector === "uranus") return "miranda";
  if (sector === "neptune") return "triton";
  if (sector === "mercury") return "mercury";
  if (sector === "venus") return "venus";
  if (sector === "pluto") return "pluto";
  return SURFACE[sector] ? sector : "moon";
}

export function makeTerrain(worldId, lod, quality = "high") {
  const look = SURFACE[worldId] || SURFACE.moon;
  const high = quality !== "med";
  const segs = lod >= 2 ? (high ? 128 : 72) : lod === 1 ? (high ? 64 : 40) : 20;
  const geo = new THREE.PlaneGeometry(90, 140, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n = hash(x * 0.17 + z * 0.11) * 0.55 + hash(x * 0.41 - z * 0.23) * 0.3 + hash(x * 0.9 + z * 0.7) * 0.15;
    let h = (n - 0.45) * (lod >= 2 ? 2.2 : lod === 1 ? 1.5 : 0.8);
    if (lod >= 1) {
      const cx = Math.floor(x / 9);
      const cz = Math.floor(z / 11);
      const dx = x - cx * 9;
      const dz = z - cz * 11;
      const crater = Math.hypot(dx, dz);
      if (crater < 3.2) h -= (3.2 - crater) * (lod >= 2 ? 0.62 : 0.32);
      const ridge = Math.abs(Math.sin(x * 0.18 + z * 0.07)) * Math.cos(z * 0.11);
      h += ridge * (lod >= 2 ? 0.85 : 0.42);
      h += Math.sin(x * 0.09 - z * 0.06) * (lod >= 2 ? 0.38 : 0.16);
    }
    if (lod >= 2) {
      h += Math.sin(x * 0.35) * Math.cos(z * 0.22) * 0.32;
      h += Math.sin(x * 1.1 + z * 0.8) * 0.1;
    }
    pos.setY(i, h);
    color.set(h > 0.4 ? look.high : h < -0.4 ? look.low : look.rock);
    colors.push(color.r, color.g, color.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const map = look.map ? loadSurface(look.map) : null;
  const normalMap = look.normal ? loadSurface(look.normal, false) : loadRockNormal();
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: !map,
      map,
      normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      bumpMap: map,
      bumpScale: 0.28,
      roughness: 0.9,
      metalness: 0.04,
      flatShading: lod < 1,
    })
  );
  mesh.userData.lod = lod;
  mesh.receiveShadow = true;
  mesh.castShadow = high;
  return mesh;
}

function mat(color, emissive, intensity = 0.4) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: emissive || color,
    emissiveIntensity: intensity,
    metalness: 0.35,
    roughness: 0.42,
  });
}

export function makeSite(kind) {
  const g = new THREE.Group();
  if (kind === "spire") {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 6.5, 12), mat(0x2a2438, 0x6a48a0, 0.25));
    shaft.position.y = 3.2;
    g.add(shaft);
    const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat(0xc9a0ff, 0xb48cff, 1.2));
    tip.position.y = 6.7;
    g.add(tip);
  } else if (kind === "relay") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 16), mat(0x3a4654, 0x1a2830, 0.2));
    base.position.y = 0.25;
    g.add(base);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.2, 10), mat(0x8aa0b4, 0x5cf0ff, 0.4));
    mast.position.y = 1.9;
    g.add(mast);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd8e6f0, 0x9af6ff, 0.5));
    dish.rotation.x = -0.8;
    dish.position.y = 3.4;
    g.add(dish);
  } else if (kind === "dome") {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3d6a62, 0x5dffc4, 0.35));
    g.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.08, 8, 24), mat(0x7dffc4, 0x7dffc4, 0.8));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  } else if (kind === "turret") {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 0.6, 12), mat(0x4a3040, 0xff6a4a, 0.25));
    base.position.y = 0.3;
    g.add(base);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 10), mat(0xff8a62, 0xff4a2a, 0.6));
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.8, 0.7);
    g.add(barrel);
  } else {
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 10), mat(0x1d4a3c, 0x7dffd2, 0.7));
    beacon.position.y = 1.1;
    g.add(beacon);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshBasicMaterial({ color: 0x7dffd2 }));
    lamp.position.y = 2.3;
    lamp.name = "beacon-lamp";
    g.add(lamp);
  }
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 0.08, 20),
    mat(0x2a3340, 0x5cf0ff, 0.15)
  );
  pad.position.y = 0.04;
  g.add(pad);
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.name !== "beacon-lamp";
    o.receiveShadow = true;
  });
  return g;
}

export function makeHaze(color) {
  const haze = new THREE.Group();
  haze.name = "haze";
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(62, 70, 16, 32, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false })
  );
  band.position.set(0, 7.5, 34);
  haze.add(band);
  haze.userData.shell = band;
  return haze;
}
