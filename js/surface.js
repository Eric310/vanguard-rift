/** Procedural PBR landing-zone maps and biome dressing. */

import * as THREE from "three";

const cache = new Map();

export function biomeFor(worldId) {
  if (["europa", "enceladus", "miranda"].includes(worldId)) return "ice";
  if (["mars", "mercury", "phobos", "io", "venus"].includes(worldId)) return "rust";
  if (["titan"].includes(worldId)) return "dune";
  if (["veyra", "nyx", "ravel", "eddy", "cinder", "brim"].includes(worldId)) return "alien";
  return "crater";
}

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function noise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  return noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17;
}

function canvasTexture(canvas, srgb) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.repeat.set(7, 10);
  tex.needsUpdate = true;
  return tex;
}

function paintBiome(worldId, size) {
  const biome = biomeFor(worldId);
  const albedo = document.createElement("canvas");
  const rough = document.createElement("canvas");
  const height = document.createElement("canvas");
  albedo.width = rough.width = height.width = size;
  albedo.height = rough.height = height.height = size;
  const a = albedo.getContext("2d");
  const r = rough.getContext("2d");
  const h = height.getContext("2d");
  const imgA = a.createImageData(size, size);
  const imgR = r.createImageData(size, size);
  const imgH = h.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const n = fbm(u * 8, v * 8);
      const fine = fbm(u * 28, v * 28);
      let cr = 140;
      let cg = 140;
      let cb = 140;
      let roughness = 210;
      let ht = n * 180 + fine * 40;

      if (biome === "ice") {
        const crack = Math.abs(Math.sin((u * 18 + fbm(u * 6, v * 6) * 2) * Math.PI));
        const linea = Math.abs(Math.sin((v * 9 + u * 3) * Math.PI));
        cr = 198 + n * 40;
        cg = 220 + n * 28;
        cb = 236 + n * 18;
        if (crack < 0.08) {
          cr = 92;
          cg = 128;
          cb = 158;
          ht -= 50;
        }
        if (linea < 0.045) {
          cr = 148;
          cg = 78;
          cb = 58;
          ht -= 18;
        }
        roughness = crack < 0.08 ? 70 : 36 + fine * 28;
        cr = Math.min(255, cr + fine * 18);
        cg = Math.min(255, cg + fine * 12);
      } else if (biome === "rust") {
        const ripple = Math.sin((v * 42 + n * 6) * Math.PI) * 0.5 + 0.5;
        cr = 132 + n * 70 + ripple * 18;
        cg = 62 + n * 36;
        cb = 36 + n * 18;
        ht = n * 140 + ripple * 36 + fine * 24;
        roughness = 190 + fine * 40;
      } else if (biome === "dune") {
        const dune = Math.sin((u * 10 + v * 3 + n) * Math.PI) * 0.5 + 0.5;
        cr = 168 + dune * 50;
        cg = 112 + dune * 36;
        cb = 52 + n * 20;
        ht = dune * 160 + fine * 20;
        roughness = 200;
      } else if (biome === "alien") {
        const crystal = fine > 0.72 ? 1 : 0;
        cr = 28 + n * 36 + crystal * 40;
        cg = 22 + n * 28 + crystal * 70;
        cb = 40 + n * 50 + crystal * 90;
        ht = n * 120 + crystal * 80;
        roughness = crystal ? 60 : 170;
      } else {
        const cx = (u * 6) % 1 - 0.5;
        const cy = (v * 6) % 1 - 0.5;
        const crater = Math.hypot(cx, cy);
        cr = 118 + n * 50;
        cg = 116 + n * 46;
        cb = 112 + n * 42;
        if (worldId === "pluto" || worldId === "triton") {
          cr = 176 + n * 40;
          cg = 168 + n * 36;
          cb = 150 + n * 30;
        }
        if (crater < 0.22) {
          const rim = crater > 0.16 ? 28 : -22;
          cr += rim;
          cg += rim;
          cb += rim;
          ht += crater > 0.16 ? 40 : -36;
        }
        ht = n * 150 + fine * 30;
        roughness = 200 + fine * 30;
      }

      const i = (y * size + x) * 4;
      imgA.data[i] = cr;
      imgA.data[i + 1] = cg;
      imgA.data[i + 2] = cb;
      imgA.data[i + 3] = 255;
      imgR.data[i] = imgR.data[i + 1] = imgR.data[i + 2] = Math.max(0, Math.min(255, roughness));
      imgR.data[i + 3] = 255;
      const hv = Math.max(0, Math.min(255, ht));
      imgH.data[i] = imgH.data[i + 1] = imgH.data[i + 2] = hv;
      imgH.data[i + 3] = 255;
    }
  }
  a.putImageData(imgA, 0, 0);
  r.putImageData(imgR, 0, 0);
  h.putImageData(imgH, 0, 0);
  if (biome === "ice") {
    a.strokeStyle = "rgba(92, 58, 46, 0.55)";
    a.lineWidth = Math.max(1, size / 420);
    h.strokeStyle = "#303030";
    h.lineWidth = a.lineWidth;
    for (let i = 0; i < 18; i++) {
      const x0 = hash(i, 3) * size;
      const y0 = hash(i, 7) * size;
      a.beginPath();
      h.beginPath();
      a.moveTo(x0, y0);
      h.moveTo(x0, y0);
      for (let s = 1; s < 8; s++) {
        const x1 = x0 + (hash(i, s) - 0.45) * size * 0.22;
        const y1 = y0 + s * size * 0.04;
        a.lineTo(x1, y1);
        h.lineTo(x1, y1);
      }
      a.stroke();
      h.stroke();
    }
  }

  const normal = document.createElement("canvas");
  normal.width = normal.height = size;
  const ng = normal.getContext("2d");
  const src = biome === "ice" ? h.getImageData(0, 0, size, size).data : imgH.data;
  const out = ng.createImageData(size, size);
  const strength = biome === "ice" ? 3.2 : 2.4;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = src[(y * size + ((x - 1 + size) % size)) * 4];
      const xr = src[(y * size + ((x + 1) % size)) * 4];
      const yu = src[(((y - 1 + size) % size) * size + x) * 4];
      const yd = src[(((y + 1) % size) * size + x) * 4];
      const dx = (xl - xr) / 255 * strength;
      const dy = (yu - yd) / 255 * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
      out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
      out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  ng.putImageData(out, 0, 0);
  return {
    map: canvasTexture(albedo, true),
    roughnessMap: canvasTexture(rough, false),
    normalMap: canvasTexture(normal, false),
    bumpMap: canvasTexture(height, false),
    size,
  };
}

export function landingMaps(worldId, quality = "high") {
  const size = quality === "med" ? 512 : 1024;
  const key = `${worldId}:${size}`;
  if (!cache.has(key)) cache.set(key, paintBiome(worldId, size));
  return cache.get(key);
}

const europaLoader = new THREE.TextureLoader();
let europaMaps = null;

let europaPending = 0;

function loadEuropaMaps() {
  if (europaMaps) return europaMaps;
  europaPending = 3;
  const make = (file, srgb) => {
    const tex = europaLoader.load(
      "./assets/textures/" + file,
      () => {
        europaPending = Math.max(0, europaPending - 1);
      },
      undefined,
      () => {
        europaPending = Math.max(0, europaPending - 1);
      }
    );
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    tex.repeat.set(6, 8);
    return tex;
  };
  europaMaps = {
    map: make("europa_albedo_p4.jpg", true),
    normalMap: make("europa_normal_p4.jpg", false),
    roughnessMap: make("europa_roughness_p4.jpg", false),
    size: 2048,
  };
  return europaMaps;
}

export function europaMapsReady() {
  return !!europaMaps && europaPending === 0 && !!(europaMaps.map.image && europaMaps.map.image.width);
}

export function landingHeight(worldId, x, z) {
  const biome = biomeFor(worldId);
  const n = fbm(x * 0.08, z * 0.08);
  let h = (n - 0.5) * (biome === "dune" ? 1.1 : biome === "ice" ? 0.95 : 0.7);
  const crater = Math.hypot(((x + 40) % 14) - 7, ((z + 50) % 16) - 8);
  if (crater < 2.6) h -= (2.6 - crater) * (biome === "ice" ? 0.16 : 0.28);
  if (biome === "ice") {
    h += Math.sin(x * 0.22 + z * 0.11) * 0.28;
    h += Math.sin(x * 0.51 - z * 0.33) * 0.12;
  }
  const pad = Math.hypot(x, z);
  if (pad < 4.2) h *= pad / 4.2;
  return h;
}

function applyEuropaDetail(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDetailAngle = { value: (37 * Math.PI) / 180 };
    shader.uniforms.uDetailScale = { value: 2.7 };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uDetailAngle;\nuniform float uDetailScale;\nvec2 vanguardRotateUv(vec2 uv){\n  vec2 c = uv - 0.5;\n  float ca = cos(uDetailAngle);\n  float sa = sin(uDetailAngle);\n  return vec2(ca * c.x - sa * c.y, sa * c.x + ca * c.y) * uDetailScale + 0.5;\n}\n"
      )
      .replace(
        "diffuseColor *= sampledDiffuseColor;",
        "diffuseColor *= sampledDiffuseColor;\n\tvec4 detailAlbedo = texture2D(map, vanguardRotateUv(vMapUv));\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, detailAlbedo.rgb, 0.46);"
      )
      .replace(
        "roughnessFactor *= texelRoughness.g;",
        "roughnessFactor *= texelRoughness.g;\n\troughnessFactor = mix(roughnessFactor, texture2D(roughnessMap, vanguardRotateUv(vRoughnessMapUv)).g, 0.4);"
      )
      .replace(
        "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;",
        "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;\n\tvec3 mapN2 = texture2D( normalMap, vanguardRotateUv(vNormalMapUv) ).xyz * 2.0 - 1.0;\n\tmapN = normalize(mapN + mapN2);"
      );
  };
  material.customProgramCacheKey = () => "europa-p4-detail-37";
}

export function makeLandingTerrain(worldId, quality = "high") {
  const maps = worldId === "europa" ? loadEuropaMaps() : landingMaps(worldId, quality);
  const high = quality !== "med";
  const segs = high ? 128 : 64;
  const geo = new THREE.PlaneGeometry(90, 140, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, landingHeight(worldId, pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const biome = biomeFor(worldId);
  const icy = biome === "ice";
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: maps.map,
      normalMap: maps.normalMap,
      roughnessMap: maps.roughnessMap,
      bumpMap: maps.bumpMap || null,
      bumpScale: high ? 0.18 : 0.08,
      normalScale: new THREE.Vector2(high ? 1.55 : 0.9, high ? 1.55 : 0.9),
      roughness: icy ? 0.64 : 0.88,
      metalness: icy ? 0.04 : 0.04,
      envMapIntensity: icy ? 0.42 : 0.35,
    })
  );
  if (worldId === "europa") applyEuropaDetail(mesh.material);
  mesh.receiveShadow = true;
  mesh.castShadow = high;
  mesh.userData.textureSize = maps.size;
  return mesh;
}

function rockMaterial(worldId, quality) {
  const maps = worldId === "europa" ? loadEuropaMaps() : landingMaps(worldId, quality);
  const icy = biomeFor(worldId) === "ice";
  return new THREE.MeshStandardMaterial({
    map: maps.map,
    normalMap: maps.normalMap,
    roughnessMap: maps.roughnessMap,
    color: icy ? 0xc5d6e4 : 0xffffff,
    roughness: icy ? 0.42 : 0.82,
    metalness: icy ? 0.16 : 0.06,
  });
}

export function makeLandingDressing(worldId, quality = "high") {
  const group = new THREE.Group();
  group.name = "landing-dressing";
  const high = quality !== "med";
  const biome = biomeFor(worldId);
  const mat = rockMaterial(worldId, quality);
  const count = high ? 16 : 8;
  for (let i = 0; i < count; i++) {
    const cluster = new THREE.Group();
    const bits = high ? 3 : 2;
    for (let b = 0; b < bits; b++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + ((i + b) % 4) * 0.12, 0), mat);
      rock.position.set((b - 1) * 0.35, 0.22, (b % 2) * 0.28);
      rock.rotation.set(i * 0.3, b * 0.7, i * 0.2);
      rock.castShadow = high;
      rock.receiveShadow = true;
      cluster.add(rock);
      if (biome === "ice" && b === 0) {
        const frost = new THREE.Mesh(
          new THREE.SphereGeometry(0.16 + (i % 3) * 0.04, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: 0.72, metalness: 0.04 })
        );
        frost.position.set(0.04, 0.28, 0.02);
        frost.scale.set(1.3, 0.45, 1.1);
        cluster.add(frost);
      }
    }
    const ang = i * 1.7;
    const rad = 7 + (i % 5) * 2.6;
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad + 5;
    cluster.position.set(cx, landingHeight(worldId, cx, cz), cz);
    group.add(cluster);
  }

  const pebbles = high ? 28 : 12;
  for (let i = 0; i < pebbles; i++) {
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.06 + (i % 4) * 0.025, 0), mat);
    const ang = i * 2.3;
    const rad = 4.6 + (i % 7) * 1.15;
    const px = Math.cos(ang) * rad;
    const pz = Math.sin(ang) * rad + 3;
    pebble.position.set(px, landingHeight(worldId, px, pz) + 0.04, pz);
    pebble.rotation.set(i * 0.4, i * 0.7, i * 0.2);
    pebble.castShadow = high;
    pebble.receiveShadow = true;
    group.add(pebble);
  }

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.8, 0.16, 48),
    new THREE.MeshStandardMaterial({ color: 0x163154, metalness: 0.78, roughness: 0.26 })
  );
  pad.position.y = 0.06;
  pad.receiveShadow = true;
  pad.castShadow = high;
  pad.name = "landing-pad";
  group.add(pad);
  for (let g = 0; g < 10; g++) {
    const groove = new THREE.Mesh(
      new THREE.TorusGeometry(0.45 + g * 0.3, 0.028, 6, 40),
      new THREE.MeshStandardMaterial({ color: g % 2 ? 0xe8eef4 : 0x8aa0b4, metalness: 0.82, roughness: 0.22 })
    );
    groove.rotation.x = Math.PI / 2;
    groove.position.y = 0.15;
    group.add(groove);
  }
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(3.5, 0.09, 8, 48),
    new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xff6b1a, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.32 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.12;
  group.add(ring);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.09, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: 0x0b1f3a, metalness: 0.65, roughness: 0.32 })
    );
    post.position.set(Math.cos(ang) * 3.4, 0.42, Math.sin(ang) * 3.4);
    post.castShadow = high;
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 8),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffa233 : 0x3fe0ff })
    );
    lamp.position.set(Math.cos(ang) * 3.4, 0.9, Math.sin(ang) * 3.4);
    lamp.name = "pad-beacon";
    group.add(post, lamp);
  }

  const relay = new THREE.Group();
  relay.name = "science-relay";
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 2.6, 10),
    new THREE.MeshStandardMaterial({ color: 0x8aa0b4, metalness: 0.7, roughness: 0.28 })
  );
  mast.position.y = 1.3;
  const dish = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xd5e4f0, metalness: 0.55, roughness: 0.25 })
  );
  dish.rotation.x = -0.9;
  dish.position.y = 2.5;
  dish.name = "relay-dish";
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0x5cf0ff }));
  led.position.set(0.16, 2.15, 0);
  led.name = "relay-led";
  relay.add(mast, dish, led);
  relay.position.set(5.5, landingHeight(worldId, 5.5, 4.5), 4.5);
  group.add(relay);

  const horizon = new THREE.Group();
  horizon.name = "horizon";
  for (let i = 0; i < (high ? 9 : 5); i++) {
    const peak = new THREE.Mesh(
      new THREE.SphereGeometry(7.5 + (i % 3) * 2.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({
        color: biome === "ice" ? 0x8ea9be : biome === "rust" ? 0x6a3424 : 0x3a3834,
        roughness: 0.92,
        flatShading: false,
      })
    );
    peak.scale.set(1.55, 0.45 + (i % 3) * 0.14, 1.05);
    peak.position.set(-36 + i * 9, 1.6, 42 + (i % 2) * 4);
    horizon.add(peak);
  }
  group.add(horizon);

  if (biome === "ice" || biome === "alien" || worldId === "titan") {
    const glow = biome === "ice" ? 0xb8f0ff : biome === "alien" ? 0xc9a0ff : 0xffc14d;
    for (let i = 0; i < (high ? 5 : 2); i++) {
      const iceMat = new THREE.MeshPhysicalMaterial({
        color: 0x7fd4ff,
        emissive: 0x3aa0d8,
        emissiveIntensity: 0.28,
        roughness: 0.06,
        metalness: 0.04,
        transmission: high ? 0.42 : 0,
        thickness: 0.8,
        transparent: true,
        opacity: 0.88,
      });
      const cluster = new THREE.Group();
      const sx = -8 + i * 3.4;
      const sz = 12 + (i % 2) * 2;
      cluster.position.set(sx, landingHeight(worldId, sx, sz), sz);
      for (let s = 0; s < (high ? 5 : 2); s++) {
        const flute = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05 + (s % 2) * 0.03, 0.18 + s * 0.04, 1.8 + s * 0.5 + (i % 3) * 0.25, 5 + (s % 2)),
          iceMat
        );
        flute.position.set((s - 2) * 0.22 + (i % 2) * 0.08, 0.95 + s * 0.22, ((s * 3) % 3) * 0.14 - 0.12);
        flute.rotation.z = (s - 2) * 0.16;
        flute.rotation.x = ((s % 3) - 1) * 0.08;
        flute.rotation.y = s * 0.85;
        flute.castShadow = high;
        cluster.add(flute);
      }
      group.add(cluster);
    }
  }

  if (high) {
    const motes = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 180; i++) {
      pts.push((hash(i, 2) - 0.5) * 36, hash(i, 4) * 3.2, (hash(i, 6) - 0.5) * 36);
    }
    motes.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const dust = new THREE.Points(
      motes,
      new THREE.PointsMaterial({
        color: biome === "ice" ? 0xd8f4ff : biome === "rust" ? 0xe0a070 : 0xd0d6de,
        size: 0.06,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    dust.name = "surface-motes";
    group.add(dust);
  }
  return group;
}

export function stepLandingDressing(root, time) {
  if (!root) return;
  root.traverse((o) => {
    if (o.name === "relay-dish") o.rotation.y = time * 0.6;
    if (o.name === "relay-led") o.visible = Math.sin(time * 6) > -0.2;
    if (o.name === "pad-beacon") o.scale.setScalar(0.85 + Math.sin(time * 4 + o.position.x) * 0.15);
    if (o.name === "surface-motes") {
      o.rotation.y = time * 0.02;
      o.position.y = Math.sin(time * 0.4) * 0.08;
    }
  });
}
