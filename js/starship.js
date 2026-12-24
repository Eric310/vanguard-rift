import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { classById, colorById, sanitizePattern, trailById } from "./ships.js";
import { drawEmblem, sanitizeLogo, sanitizeShipName } from "./emblems.js";

const hullCache = new Map();
let pass4ShipProto = null;
let pass4ShipState = "idle";
const pendingShipSwaps = [];

function ensurePass4Ship() {
  if (pass4ShipProto || pass4ShipState === "loading") return;
  pass4ShipState = "loading";
  new GLTFLoader().load(
    "./assets/models/vanguard_ship_pass4.glb",
    (gltf) => {
      pass4ShipProto = gltf.scene;
      pass4ShipProto.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            if (typeof m.envMapIntensity === "number") m.envMapIntensity = 1.55;
            m.needsUpdate = true;
          }
        }
      });
      pass4ShipState = "ready";
      while (pendingShipSwaps.length) {
        const job = pendingShipSwaps.shift();
        applyPass4ShipToGroup(job.group, job.fallback, job.accent, job.hullHex);
      }
    },
    undefined,
    () => {
      pass4ShipState = "error";
    }
  );
}

function applyPass4ShipToGroup(group, fallback, accent, hullHex) {
  if (!pass4ShipProto || !group) return;
  if (fallback && fallback.parent === group) {
    group.remove(fallback);
  }
  if (group.getObjectByName("pass4-ship-glb")) return;
  const model = pass4ShipProto.clone(true);
  model.name = "pass4-ship-glb";
  if (hullHex) {
    const tint = new THREE.Color(hullHex);
    model.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mat = o.material.clone();
      if (mat.name === "Mat_SpaceShip_Navy") {
        mat.color.lerp(tint, 0.35);
      } else if (mat.name === "Mat_SpaceShip_Hull") {
        mat.color.lerp(tint, 0.14);
      }
      if (typeof mat.envMapIntensity === "number") mat.envMapIntensity = 1.55;
      o.material = mat;
    });
  }
  group.add(model);
  // Twin main rear nozzles + twin nacelle nozzles in Three.js space (-Z tail)
  addPlume(group, 0.263, -0.019, -2.32, 0.16, 1.05, accent);
  addPlume(group, -0.263, -0.019, -2.32, 0.16, 1.05, accent);
  addPlume(group, 1.809, -0.009, -2.18, 0.11, 0.80, accent);
  addPlume(group, -1.809, -0.009, -2.18, 0.11, 0.80, accent);
  addNavLights(group, 2.08, 0.14);
  group.userData.pass4Ship = true;
}

ensurePass4Ship();
let activeHull = null;
let activeTrail = "#5cf0ff";

function canvasTexture(canvas, srgb = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function sobelNormal(height) {
  const w = height.width;
  const h = height.height;
  const src = height.getContext("2d").getImageData(0, 0, w, h).data;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const img = ctx.createImageData(w, h);
  const at = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx =
        at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1) -
        (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1));
      const dy =
        at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1) -
        (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1));
      let nx = dx * 3.1;
      let ny = dy * 3.1;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * w + x) * 4;
      img.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

function makeHullMaps() {
  if (hullCache.has("aztec")) return hullCache.get("aztec");
  const size = 1024;
  const albedo = document.createElement("canvas");
  const height = document.createElement("canvas");
  const rough = document.createElement("canvas");
  const metal = document.createElement("canvas");
  const emit = document.createElement("canvas");
  for (const c of [albedo, height, rough, metal, emit]) {
    c.width = size;
    c.height = size;
  }
  const a = albedo.getContext("2d");
  const ht = height.getContext("2d");
  const r = rough.getContext("2d");
  const m = metal.getContext("2d");
  const e = emit.getContext("2d");
  a.fillStyle = "#8d97a3";
  a.fillRect(0, 0, size, size);
  ht.fillStyle = "#787878";
  ht.fillRect(0, 0, size, size);
  r.fillStyle = "#4a4a4a";
  r.fillRect(0, 0, size, size);
  m.fillStyle = "#e6e6e6";
  m.fillRect(0, 0, size, size);
  e.fillStyle = "#000000";
  e.fillRect(0, 0, size, size);

  const cell = size / 24;
  for (let row = 0; row < 24; row++) {
    const shift = row % 2 === 0 ? 0 : cell * 0.5;
    for (let col = -1; col < 25; col++) {
      const x = col * cell + shift;
      const y = row * cell;
      const n = hash(row * 19.7 + col * 7.3);
      const tone = 176 + Math.floor(n * 52);
      a.fillStyle = `rgb(${tone},${tone + 4},${tone + 10})`;
      a.fillRect(x + 1.2, y + 1.2, cell - 2.4, cell - 2.4);
      ht.fillStyle = n > 0.55 ? "#a4a4a4" : "#646464";
      ht.fillRect(x + 1.2, y + 1.2, cell - 2.4, cell - 2.4);
      const roughTone = 22 + Math.floor(hash(row * 4.2 + col) * 46);
      r.fillStyle = `rgb(${roughTone},${roughTone},${roughTone})`;
      r.fillRect(x + 1.2, y + 1.2, cell - 2.4, cell - 2.4);
      m.fillStyle = n > 0.35 ? "#f2f2f2" : "#c8c8c8";
      m.fillRect(x + 1.2, y + 1.2, cell - 2.4, cell - 2.4);
      // Rivets along the panel lip.
      ht.fillStyle = "#d0d0d0";
      a.fillStyle = "rgba(230, 236, 242, 0.55)";
      for (const [rx, ry] of [[3, 3], [cell - 5, 3], [3, cell - 5], [cell - 5, cell - 5]]) {
        ht.beginPath();
        ht.arc(x + rx, y + ry, 1.3, 0, Math.PI * 2);
        ht.fill();
        a.beginPath();
        a.arc(x + rx, y + ry, 1.1, 0, Math.PI * 2);
        a.fill();
      }
      if (hash(row * 11.1 + col * 3.7) > 0.72) {
        a.fillStyle = "rgba(62, 54, 44, 0.32)";
        a.fillRect(x + 5, y + cell * 0.42, cell * 0.5, 2);
      }
      if (row % 4 === 1 && col % 3 === 0 && col >= 0) {
        e.fillStyle = "#ffe7c8";
        e.fillRect(x + cell * 0.26, y + cell * 0.4, cell * 0.46, cell * 0.14);
        a.fillStyle = "#f6e6cc";
        a.fillRect(x + cell * 0.26, y + cell * 0.4, cell * 0.46, cell * 0.14);
      }
    }
  }

  const maps = {
    map: canvasTexture(albedo, true),
    normalMap: canvasTexture(sobelNormal(height), false),
    roughnessMap: canvasTexture(rough, false),
    metalnessMap: canvasTexture(metal, false),
    emissiveMap: canvasTexture(emit, true),
  };
  const packed = { ...maps, albedo, emit };
  hullCache.set("aztec", packed);
  return packed;
}

function hexRgb(hex) {
  const n = parseInt(String(hex).replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function paintPattern(ctx, size, pattern, hullHex) {
  const [hr, hg, hb] = hexRgb(hullHex);
  if (pattern === "stripes") {
    ctx.fillStyle = "rgba(245, 248, 252, 0.82)";
    ctx.fillRect(size * 0.18, 0, size * 0.07, size);
    ctx.fillRect(size * 0.30, 0, size * 0.035, size);
    ctx.fillStyle = `rgba(${Math.min(255, hr + 40)},${Math.min(255, hg + 40)},${Math.min(255, hb + 40)},0.55)`;
    ctx.fillRect(size * 0.62, 0, size * 0.05, size);
  } else if (pattern === "chevron") {
    ctx.strokeStyle = "rgba(255, 196, 64, 0.88)";
    ctx.lineWidth = 18;
    for (let y = -40; y < size + 40; y += 72) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size * 0.5, y + 46);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(18, 16, 12, 0.55)";
    ctx.lineWidth = 6;
    for (let y = -40; y < size + 40; y += 72) {
      ctx.beginPath();
      ctx.moveTo(0, y + 16);
      ctx.lineTo(size * 0.5, y + 62);
      ctx.lineTo(size, y + 16);
      ctx.stroke();
    }
  } else if (pattern === "hex") {
    ctx.strokeStyle = "rgba(236, 244, 255, 0.55)";
    ctx.lineWidth = 2;
    const r = 28;
    for (let row = 0; row < 22; row++) {
      for (let col = 0; col < 22; col++) {
        const cx = col * r * 1.7 + (row % 2) * r * 0.85;
        const cy = row * r * 1.48;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i + Math.PI / 6;
          const x = cx + Math.cos(a) * r * 0.72;
          const y = cy + Math.sin(a) * r * 0.72;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  } else if (pattern === "camo") {
    for (let i = 0; i < 90; i++) {
      const x = hash(i * 3.1) * size;
      const y = hash(i * 7.7) * size;
      const w = 28 + hash(i * 2.2) * 70;
      const h = 18 + hash(i * 4.4) * 46;
      const shade = hash(i * 9.1) > 0.5 ? 0.42 : 1.25;
      ctx.fillStyle = `rgba(${Math.min(255, hr * shade)},${Math.min(255, hg * shade)},${Math.min(255, hb * shade)},0.42)`;
      ctx.fillRect(x, y, w, h);
    }
  } else if (pattern === "starlight") {
    ctx.strokeStyle = "rgba(232, 196, 96, 0.9)";
    ctx.lineWidth = 5;
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (size / 8) * i);
      ctx.lineTo(size, (size / 8) * i);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255, 236, 180, 0.9)";
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 5.5) * size;
      const y = hash(i * 8.8) * size;
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + hash(i) * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function patternedMaps(pattern, hullHex) {
  const key = `${pattern}:${hullHex}`;
  if (hullCache.has(key)) return hullCache.get(key);
  const base = makeHullMaps();
  const size = base.albedo.width;
  const albedo = document.createElement("canvas");
  const emit = document.createElement("canvas");
  albedo.width = emit.width = size;
  albedo.height = emit.height = size;
  const a = albedo.getContext("2d");
  const e = emit.getContext("2d");
  a.drawImage(base.albedo, 0, 0);
  e.drawImage(base.emit, 0, 0);
  const img = a.getImageData(0, 0, size, size);
  const [hr, hg, hb] = hexRgb(hullHex);
  for (let i = 0; i < img.data.length; i += 4) {
    const lum = img.data[i] / 255;
    img.data[i] = Math.min(255, hr * (0.38 + lum * 0.78));
    img.data[i + 1] = Math.min(255, hg * (0.38 + lum * 0.78));
    img.data[i + 2] = Math.min(255, hb * (0.38 + lum * 0.78));
  }
  a.putImageData(img, 0, 0);
  paintPattern(a, size, pattern, hullHex);
  if (pattern === "starlight") {
    e.fillStyle = "rgba(255, 214, 120, 0.55)";
    for (let i = 1; i < 8; i++) e.fillRect(0, (size / 8) * i, size, 4);
  }
  const maps = {
    map: canvasTexture(albedo, true),
    normalMap: base.normalMap,
    roughnessMap: base.roughnessMap,
    metalnessMap: base.metalnessMap,
    emissiveMap: canvasTexture(emit, true),
  };
  if (hullCache.size > 40) {
    const oldest = [...hullCache.keys()].find((k) => k !== "aztec");
    if (oldest) hullCache.delete(oldest);
  }
  hullCache.set(key, maps);
  return maps;
}

function hullMaterial(tint = 0xe7edf2, pattern = null, hullHex = null) {
  const maps = hullHex ? patternedMaps(sanitizePattern(pattern), hullHex) : makeHullMaps();
  return new THREE.MeshPhysicalMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughnessMap: maps.roughnessMap,
    metalnessMap: maps.metalnessMap,
    roughness: 0.38,
    metalness: 0.64,
    clearcoat: 0.28,
    clearcoatRoughness: 0.26,
    emissiveMap: maps.emissiveMap,
    emissive: new THREE.Color(pattern === "starlight" ? 0xffe2a0 : 0xffe2c0),
    emissiveIntensity: pattern === "starlight" ? 0.34 : 0.2,
    color: hullHex ? 0xffffff : tint,
    envMapIntensity: 1.45,
  });
}

function shipHull() {
  return activeHull || hullMaterial();
}

function glowMat(color, intensity = 1.5) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    metalness: 0.25,
    roughness: 0.28,
  });
}

function darkMat() {
  return new THREE.MeshStandardMaterial({ color: 0x1a222c, metalness: 0.78, roughness: 0.3 });
}

function glassMat() {
  return new THREE.MeshPhysicalMaterial({
    color: 0x1a4a68,
    metalness: 0.05,
    roughness: 0.04,
    transmission: 0.42,
    transparent: true,
    opacity: 0.78,
    emissive: 0x3ec8ff,
    emissiveIntensity: 0.28,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
  });
}

function beveledPlate(width, height, depth) {
  const shape = new THREE.Shape();
  const w = width / 2;
  const h = height / 2;
  shape.moveTo(-w, -h);
  shape.lineTo(w, -h);
  shape.lineTo(w, h);
  shape.lineTo(-w, h);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: Math.min(0.035, depth * 0.45),
    bevelSize: 0.028,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function flatPlate(span, chord, thickness) {
  const geo = beveledPlate(span, chord, thickness);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

let plumeGradTex = null;
function getPlumeGradient() {
  if (plumeGradTex) return plumeGradTex;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, "rgba(255,255,255,0.0)");
  g.addColorStop(0.35, "rgba(180,245,255,0.45)");
  g.addColorStop(0.82, "rgba(240,252,255,0.95)");
  g.addColorStop(1.0, "rgba(255,255,255,1.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  plumeGradTex = new THREE.CanvasTexture(c);
  return plumeGradTex;
}

function addPlume(group, x, y, z, radius, length, accent) {
  const grad = getPlumeGradient();
  const outer = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 1.1, length * 1.15, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: accent || 0x3fe0ff, map: grad, transparent: true, opacity: 0.52, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(x, y, z);
  outer.name = "flame";
  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 0.52, length * 0.78, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf7feff, map: grad, transparent: true, opacity: 0.88, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  );
  inner.rotation.x = -Math.PI / 2;
  inner.position.set(x, y, z + length * 0.1);
  inner.name = "flame-core";
  group.add(outer, inner);
}

function addNacelle(group, x, y, z, length, accent, scale = 1) {
  const hull = shipHull();
  const pod = new THREE.Group();
  pod.position.set(x, y, z);
  group.add(pod);
  group = pod;
  x = 0;
  y = 0;
  z = 0;
  const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.2 * scale, length, 28), hull);
  nacelle.rotation.x = Math.PI / 2;
  nacelle.position.set(x, y, z);
  group.add(nacelle);
  const intake = new THREE.Mesh(new THREE.TorusGeometry(0.17 * scale, 0.028 * scale, 8, 22), darkMat());
  intake.position.set(x, y, z + length * 0.5);
  group.add(intake);
  const scoop = new THREE.Mesh(
    new THREE.SphereGeometry(0.12 * scale, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xff7a3a, emissive: 0xff4a18, emissiveIntensity: 1.8, roughness: 0.28 })
  );
  scoop.position.set(x, y, z + length * 0.52);
  scoop.name = "intake-glow";
  group.add(scoop);
  for (let i = 0; i < 4; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.175 * scale, 0.016 * scale, 6, 20), glowMat(accent, 1.35));
    coil.position.set(x, y, z - length * 0.28 + i * length * 0.16);
    group.add(coil);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.06 * scale, length * 0.55), glowMat(accent, 1.8));
  grille.position.set(x + Math.sign(x || 1) * 0.18 * scale, y, z);
  group.add(grille);
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.13 * scale, 0.28 * scale, 22, 1, true), darkMat());
  bell.rotation.x = Math.PI / 2;
  bell.position.set(x, y, z - length * 0.56);
  group.add(bell);
  const throat = new THREE.Mesh(new THREE.CircleGeometry(0.12 * scale, 18), glowMat(accent, 2.2));
  throat.position.set(x, y, z - length * 0.5);
  throat.name = "throat";
  group.add(throat);
  addPlume(group, x, y, z - length * 0.78, 0.13 * scale, length * 0.62, accent);
  return pod;
}

function addNavLights(group, span, y = 0.22) {
  const lights = [
    ["nav-port", -span, 0xff3b3b],
    ["nav-starboard", span, 0x3bff7a],
    ["nav-tail", 0, 0xf4f7ff],
  ];
  for (const [name, x, color] of lights) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color }));
    lamp.position.set(x, y, name === "nav-tail" ? -1.15 : 0.15);
    lamp.name = name;
    group.add(lamp);
  }
  for (const side of [-1, 1]) {
    const strobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.038, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    strobe.position.set(side * span * 0.92, y + 0.12, -0.15);
    strobe.name = side < 0 ? "strobe-port" : "strobe-starboard";
    group.add(strobe);
  }
}

function addMarkings(group, livery, slot, registry, y, z, scale = 1) {
  const stripe = new THREE.Mesh(beveledPlate(1.55 * scale, 0.14 * scale, 0.03), glowMat(livery, 0.75));
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.set(0, y, z);
  group.add(stripe);

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, 256, 128);
  g.fillStyle = "#f4f7fb";
  g.font = "700 78px sans-serif";
  g.textAlign = "center";
  g.fillText(`P${slot}`, 128, 88);
  const numeral = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7 * scale, 0.35 * scale),
    new THREE.MeshBasicMaterial({ map: canvasTexture(canvas, true), transparent: true, depthWrite: false })
  );
  numeral.rotation.x = -Math.PI / 2;
  numeral.position.set(0, y + 0.04, z - 0.35);
  group.add(numeral);

  const tag = document.createElement("canvas");
  tag.width = 256;
  tag.height = 64;
  const t = tag.getContext("2d");
  t.fillStyle = "#d5dde6";
  t.font = "700 36px sans-serif";
  t.fillText(registry, 12, 44);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.18),
    new THREE.MeshBasicMaterial({ map: canvasTexture(tag, true), transparent: true })
  );
  plate.position.set(0.55, y - 0.08, z + 0.2);
  plate.rotation.y = 0.4;
  group.add(plate);
}

function addCanopy(group, x, y, z, sx, sy, sz) {
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 16), glassMat());
  canopy.scale.set(sx, sy, sz);
  canopy.position.set(x, y, z);
  canopy.name = "canopy";
  group.add(canopy);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 20), darkMat());
  frame.scale.set(sx, sz * 0.7, 1);
  frame.rotation.x = Math.PI / 2.4;
  frame.position.set(x, y - 0.02, z);
  group.add(frame);
  const cabin = new THREE.PointLight(0x9fe7ff, 0.45, 2.2);
  cabin.position.set(x, y, z);
  group.add(cabin);
}

function buildLancer(group, hull, accent, livery, slot) {
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 2.5, 28), hull);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.04, -0.15);
  group.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 28), hull);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.04, 1.55);
  group.add(nose);
  const spine = new THREE.Mesh(flatPlate(0.18, 1.8, 0.1), hull);
  spine.position.set(0, 0.26, -0.1);
  group.add(spine);
  addCanopy(group, 0, 0.3, 0.62, 0.85, 0.55, 1.55);
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.34, 0);
  finShape.lineTo(0.28, 0);
  finShape.lineTo(0.08, 0.62);
  finShape.lineTo(-0.16, 0.5);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 1 });
  finGeo.translate(0, 0, -0.022);
  const fin = new THREE.Mesh(finGeo, hull);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(0.02, 0.2, -0.72);
  group.add(fin);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(flatPlate(1.85, 0.62, 0.07), hull);
    wing.rotation.z = side * -0.08;
    wing.rotation.y = side * 0.42;
    wing.position.set(side * 0.92, 0.02, -0.28);
    group.add(wing);
    const tip = new THREE.Mesh(flatPlate(0.28, 0.22, 0.06), hull);
    tip.position.set(side * 1.72, 0.04, -0.62);
    tip.rotation.y = side * 0.42;
    group.add(tip);
    const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.042, 0.78, 8), hull);
    pylon.rotation.z = side * 1.05;
    pylon.position.set(side * 0.82, -0.02, -0.88);
    group.add(pylon);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.7, 10), darkMat());
    gun.rotation.x = Math.PI / 2;
    gun.position.set(side * 0.28, -0.08, 0.85);
    group.add(gun);
    addNacelle(group, side * 1.18, -0.02, -1.18, 1.75, accent, 0.92);
  }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 12), glowMat(accent, 1.5));
  dish.scale.set(1, 1, 0.38);
  dish.position.set(0, -0.12, 1.22);
  group.add(dish);
  addNavLights(group, 1.55, 0.16);
  addMarkings(group, livery, slot, `VR-L${slot}`, 0.24, -0.05, 0.7);
}

function buildBulwark(group, hull, accent, livery, slot) {
  const disc = new THREE.Mesh(new THREE.SphereGeometry(1.45, 48, 28), hull);
  disc.scale.set(1.55, 0.2, 1.15);
  disc.position.set(0, 0.28, 0.15);
  group.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.06, 10, 48), hull);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.15, 0.85, 1);
  rim.position.set(0, 0.28, 0.15);
  group.add(rim);
  for (const side of [-1, 1]) {
    const notch = new THREE.Mesh(beveledPlate(0.62, 0.72, 0.16), hull);
    notch.rotation.x = -Math.PI / 2;
    notch.position.set(side * 0.72, 0.22, -1.18);
    group.add(notch);
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.58, 18), hull);
  tower.position.set(0, 0.64, 0.05);
  group.add(tower);
  addCanopy(group, 0, 0.96, 0.08, 1.15, 0.55, 1.2);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 1.7, 22), hull);
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, -0.12, -0.15);
  group.add(belly);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 14), glowMat(accent, 1.6));
  dish.scale.set(1, 1, 0.38);
  dish.position.set(0, -0.12, 0.78);
  group.add(dish);
  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(beveledPlate(0.1, 1.25, 0.07), hull);
    pylon.rotation.y = side * -0.5;
    pylon.position.set(side * 0.9, 0.02, 0.12);
    group.add(pylon);
    addNacelle(group, side * 1.48, 0.02, -0.18, 2.1, accent, 1);
  }
  addNavLights(group, 2.1, 0.34);
  addMarkings(group, livery, slot, `VR-B${slot}`, 0.52, 0.15, 1);
}

function buildWayfarer(group, hull, accent, livery, slot) {
  const bar = new THREE.Mesh(beveledPlate(2.7, 0.46, 0.22), hull);
  bar.rotation.x = -Math.PI / 2;
  bar.position.set(0, 0.22, 1.15);
  group.add(bar);
  const sensor = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), glowMat(0x9ad8ff, 1.2));
  sensor.position.set(0, 0.4, 1.15);
  group.add(sensor);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 2.5, 22), hull);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 0.05, -0.05);
  group.add(boom);
  addCanopy(group, 0, 0.34, 0.38, 1, 0.7, 1.15);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 28), glowMat(accent, 1.5));
  dish.rotation.x = Math.PI / 2;
  dish.position.set(0, -0.05, 0.85);
  group.add(dish);
  const dishRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.03, 8, 28), darkMat());
  dishRing.position.set(0, -0.05, 0.85);
  group.add(dishRing);
  const pods = [
    [-1.15, 0.18, -0.35],
    [1.15, 0.18, -0.35],
    [-0.72, -0.22, -0.85],
    [0.72, -0.22, -0.85],
  ];
  for (const [x, y, z] of pods) addNacelle(group, x, y, z, 1.2, accent, 0.8);
  addNavLights(group, 1.4, 0.28);
  addMarkings(group, livery, slot, `VR-W${slot}`, 0.38, 0.2, 0.85);
}

function attachFit(group, fit, accent) {
  const pods = fit.pods || "pulse";
  const nacelles = fit.nacelles || "standard";
  const utility = fit.utility || "none";
  const metal = shipHull();

  if (pods !== "pulse") {
    for (const side of [-1, 1]) {
      if (pods === "plasma") {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.85, 14), metal);
        cannon.rotation.x = Math.PI / 2;
        cannon.position.set(side * 0.95, -0.02, 0.55);
        group.add(cannon);
        const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), glowMat(0xff8a4a, 1.6));
        muzzle.position.set(side * 0.95, -0.02, 1.0);
        group.add(muzzle);
      } else if (pods === "spread") {
        for (const fan of [-0.18, 0, 0.18]) {
          const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.55, 10), metal);
          barrel.rotation.x = Math.PI / 2;
          barrel.rotation.y = fan;
          barrel.position.set(side * 1.05, 0.02, 0.45);
          group.add(barrel);
        }
      } else if (pods === "torpedo") {
        const tube = new THREE.Mesh(beveledPlate(0.3, 0.72, 0.18), metal);
        tube.rotation.x = Math.PI / 2;
        tube.position.set(side * 0.9, -0.08, 0.2);
        group.add(tube);
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 10), glowMat(0xffc14d, 1.2));
        tip.rotation.x = Math.PI / 2;
        tip.position.set(side * 0.9, -0.08, 0.62);
        group.add(tip);
      } else if (pods === "beam") {
        const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.15, 12), glowMat(0x9af6ff, 1.3));
        emitter.rotation.x = Math.PI / 2;
        emitter.position.set(side * 0.82, 0.04, 0.7);
        group.add(emitter);
      }
    }
  }

  if (nacelles !== "standard") {
    for (const side of [-1, 1]) {
      if (nacelles === "overdrive") {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 18), glowMat(accent, 1.8));
        ring.position.set(side * 1.2, 0.02, -0.9);
        group.add(ring);
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.55, 10), glowMat(accent, 1.4));
        spike.rotation.x = -Math.PI / 2;
        spike.position.set(side * 1.2, 0.02, -1.85);
        group.add(spike);
      } else if (nacelles === "endurance") {
        const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.7, 14), metal);
        cell.rotation.x = Math.PI / 2;
        cell.position.set(side * 1.22, 0.02, -0.2);
        group.add(cell);
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 16), glowMat(0x7dff9a, 1.1));
        band.position.set(side * 1.22, 0.02, -0.2);
        group.add(band);
      } else if (nacelles === "shield") {
        const pylon = new THREE.Mesh(beveledPlate(0.18, 0.3, 0.42), metal);
        pylon.position.set(side * 0.7, 0.28, -0.2);
        group.add(pylon);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), glowMat(0x7eb6ff, 1.5));
        cap.position.set(side * 0.7, 0.52, -0.2);
        group.add(cap);
      }
    }
  }

  if (utility === "sensor") {
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), metal);
    dish.rotation.x = -Math.PI / 2;
    dish.position.set(0, 0.55, 0.15);
    group.add(dish);
    const feed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowMat(0x9af6ff, 1.4));
    feed.position.set(0, 0.72, 0.15);
    group.add(feed);
  } else if (utility === "repair") {
    const emitter = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 18), glowMat(0x7dff9a, 1.4));
    emitter.rotation.x = Math.PI / 2;
    emitter.position.set(0, 0.42, 0.85);
    group.add(emitter);
  } else if (utility === "emp") {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat(0xc9a0ff, 1.6));
    core.position.set(0, 0.48, 1.05);
    group.add(core);
  }
}

function roundPlate(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function flatDecal(w, h) {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  return geo;
}

function nameDecal(w, h) {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function plateMaterial(canvas) {
  const map = canvasTexture(canvas, true);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
}

function addIdentity(group, look) {
  const name = sanitizeShipName(look && look.shipName) || "VANGUARD";
  const logo = sanitizeLogo(look && look.shipLogo);
  const plate = document.createElement("canvas");
  plate.width = 512;
  plate.height = 192;
  const ctx = plate.getContext("2d");
  ctx.translate(256, 96);
  ctx.rotate(Math.PI);
  ctx.translate(-256, -96);
  ctx.clearRect(0, 0, 512, 192);
  ctx.fillStyle = "rgba(6, 12, 24, 0.94)";
  roundPlate(ctx, 6, 8, 500, 176, 28);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 224, 138, 0.95)";
  ctx.lineWidth = 6;
  ctx.stroke();
  drawEmblem(ctx, logo, 22, 20, 152);
  ctx.fillStyle = "#f4f7fb";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let font = 64;
  ctx.font = `700 ${font}px sans-serif`;
  while (font > 28 && ctx.measureText(name).width > 300) {
    font -= 2;
    ctx.font = `700 ${font}px sans-serif`;
  }
  ctx.fillText(name, 188, 100);

  const hull = new THREE.Mesh(nameDecal(1.38, 0.52), plateMaterial(plate));
  hull.position.set(0, 0.36, -0.18);
  hull.name = "ship-nameplate";
  group.add(hull);

  // Wing emblem + upright Stanley nameplate on both wings (no mirrored X UV flip)
  const badge = document.createElement("canvas");
  badge.width = 128;
  badge.height = 128;
  const bctx = badge.getContext("2d");
  bctx.translate(64, 64);
  bctx.rotate(Math.PI);
  bctx.translate(-64, -64);
  bctx.clearRect(0, 0, 128, 128);
  bctx.fillStyle = "rgba(6, 12, 24, 0.92)";
  bctx.beginPath();
  bctx.arc(64, 64, 58, 0, Math.PI * 2);
  bctx.fill();
  bctx.strokeStyle = "rgba(255, 224, 138, 0.85)";
  bctx.lineWidth = 5;
  bctx.stroke();
  drawEmblem(bctx, logo, 16, 16, 96);
  const wingBadgeMat = plateMaterial(badge);
  const wingBadgeGeo = nameDecal(0.44, 0.44);

  const wingPlate = document.createElement("canvas");
  wingPlate.width = 256;
  wingPlate.height = 80;
  const wctx = wingPlate.getContext("2d");
  wctx.translate(128, 40);
  wctx.rotate(Math.PI);
  wctx.translate(-128, -40);
  wctx.clearRect(0, 0, 256, 80);
  wctx.fillStyle = "rgba(6, 12, 24, 0.88)";
  roundPlate(wctx, 4, 6, 248, 68, 14);
  wctx.fill();
  wctx.strokeStyle = "rgba(255, 224, 138, 0.9)";
  wctx.lineWidth = 4;
  wctx.stroke();
  wctx.fillStyle = "#f4f7fb";
  wctx.textAlign = "center";
  wctx.textBaseline = "middle";
  let wfont = 40;
  wctx.font = `700 ${wfont}px sans-serif`;
  while (wfont > 20 && wctx.measureText(name).width > 218) {
    wfont -= 2;
    wctx.font = `700 ${wfont}px sans-serif`;
  }
  wctx.fillText(name, 128, 42);
  const wingNameMat = plateMaterial(wingPlate);
  const wingNameGeo = nameDecal(0.76, 0.24);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingBadgeGeo, wingBadgeMat);
    wing.position.set(side * 1.12, 0.14, -0.26);
    wing.name = "wing-emblem";
    group.add(wing);

    const wname = new THREE.Mesh(wingNameGeo, wingNameMat);
    wname.position.set(side * 1.12, 0.145, -0.78);
    wname.name = "wing-nameplate";
    group.add(wname);
  }
}

export function fitKey(fit) {
  const f = fit || {};
  return `${f.hull || "lancer"}:${f.pods || "pulse"}:${f.nacelles || "standard"}:${f.utility || "none"}`;
}

export function makeStarship(colorId, classId = "lancer", slot = 1, fit = null, look = null) {
  const col = colorById(colorId);
  const resolved = fit || { hull: classId, pods: "pulse", nacelles: "standard", utility: "none" };
  const klass = classById(resolved.hull || classId);
  const pattern = sanitizePattern(look && look.pattern);
  const trail = trailById(look && look.trailColor);
  const livery = col.trim;
  const accent = trail.glow;
  const g = new THREE.Group();
  const hull = hullMaterial(0xffffff, pattern, col.hull);
  activeHull = hull;
  activeTrail = accent;
  ensurePass4Ship();
  if (pass4ShipProto) {
    applyPass4ShipToGroup(g, null, accent, col.hull);
  } else {
    const fallback = new THREE.Group();
    fallback.name = "procedural-ship-fallback";
    if (klass.id === "bulwark") buildBulwark(fallback, hull, accent, livery, slot);
    else if (klass.id === "wayfarer") buildWayfarer(fallback, hull, accent, livery, slot);
    else buildLancer(fallback, hull, accent, livery, slot);
    g.add(fallback);
    pendingShipSwaps.push({ group: g, fallback, accent, hullHex: col.hull });
  }

  // Bold twin forward-facing orange-amber retro-thruster braking jets on front nacelle bows
  const retroGroup = new THREE.Group();
  retroGroup.name = "retro-group";
  const retroOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff8418,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const retroCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff4d4,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const retroConeGeo = new THREE.ConeGeometry(0.32, 2.85, 20, 1, true);
  retroConeGeo.rotateX(Math.PI / 2);
  retroConeGeo.translate(0, 0, 1.425);
  const retroCoreGeo = new THREE.ConeGeometry(0.16, 1.95, 16, 1, true);
  retroCoreGeo.rotateX(Math.PI / 2);
  retroCoreGeo.translate(0, 0, 0.975);
  for (const sx of [-1.42, 1.42]) {
    const outer = new THREE.Mesh(retroConeGeo, retroOuterMat.clone());
    outer.position.set(sx, 0.06, 1.35);
    outer.name = "retro-flame";
    outer.visible = false;
    const core = new THREE.Mesh(retroCoreGeo, retroCoreMat.clone());
    core.position.set(sx, 0.06, 1.35);
    core.name = "retro-core";
    core.visible = false;
    retroGroup.add(outer, core);
  }
  const retroLight = new THREE.PointLight(0xff9a38, 0, 12);
  retroLight.position.set(0, 0.25, 2.6);
  retroLight.name = "retro-light";
  retroGroup.add(retroLight);
  g.add(retroGroup);

  const light = new THREE.PointLight(accent, 0.85, 8);
  light.position.set(0, 0.08, -2.25);
  light.name = "trail-light";
  g.add(light);
  addIdentity(g, look);
  activeHull = null;
  g.userData.starship = true;
  g.userData.classId = klass.id;
  g.userData.fitKey = fitKey(resolved);
  g.userData.trailColor = trail.id;
  g.userData.rainbow = trail.id === "rainbow";
  return g;
}

export function updateStarship(mesh, time, boosting, throttle = 0.5, braking = false) {
  const rainbow = mesh.userData && mesh.userData.rainbow;
  const hue = rainbow ? (time * 0.35) % 1 : 0;
  const thr = Math.max(0, Math.min(1.85, boosting ? 1.85 : Math.max(0, throttle)));
  mesh.traverse((o) => {
    if (o.name === "flame" || o.name === "flame-core") {
      const pulse = 1 + Math.sin(time * 18 + o.position.x) * 0.08;
      const hoverFade = (thr <= 0.05 && !boosting) ? 0.04 : 1.0;
      const brakeDim = braking ? 0.08 : 1.0;
      const baseScale = (boosting ? 2.35 : 0.12 + thr * 1.35) * brakeDim * hoverFade;
      o.scale.z = baseScale * pulse;
      if (o.material) {
        const alphaScale = (boosting ? 1 : Math.min(1, thr * 1.15)) * brakeDim * hoverFade;
        o.material.opacity = (boosting ? 0.96 : o.name === "flame-core" ? 0.9 : 0.48) * alphaScale;
        if (rainbow && o.name === "flame") o.material.color.setHSL(hue, 0.9, 0.58);
      }
    }
    if (o.name === "retro-flame" || o.name === "retro-core") {
      o.visible = !!braking;
      if (braking) {
        const pulse = 1 + Math.sin(time * 28 + o.position.x * 3) * 0.16;
        o.scale.set(1.12 + Math.sin(time * 22) * 0.1, 1.12 + Math.cos(time * 22) * 0.1, 1.35 * pulse);
        if (o.material) o.material.opacity = o.name === "retro-core" ? 0.98 : 0.86;
      }
    }
    if (o.name === "retro-light") {
      o.intensity = braking ? 2.6 + Math.sin(time * 24) * 0.4 : 0;
    }
    if (rainbow && o.name === "trail-light" && o.color) o.color.setHSL(hue, 0.85, 0.6);
    if (o.name === "strobe-port") o.visible = Math.sin(time * 6) > 0;
    if (o.name === "strobe-starboard") o.visible = Math.sin(time * 6 + Math.PI) > 0;
    if (o.name === "nav-port" || o.name === "nav-starboard" || o.name === "nav-tail") {
      o.visible = Math.sin(time * 3.2) > -0.35;
    }
  });
}

export { hullMaterial, glowMat, darkMat, glassMat, beveledPlate, flatPlate, addNacelle, addNavLights, addPlume };
