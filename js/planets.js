import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { WORLD_LOOK, makeWorldCanvas } from "./galaxies.js";
import { createTextureLodManager, LOD_BODIES } from "./textureLod.js";

const TEX = "./textures/";
const MODELS = "./assets/models/";

import { ORBIT_LAYOUTS } from "./orbit-layouts.js";

function vrIsAppleTouchPlanets() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
}
const vrAppleTouchPlanets = vrIsAppleTouchPlanets();
function vrDownscalePlanetTex(tex, maxSide) {
  const img = tex && tex.image;
  if (!img) return;
  const w = img.width || img.naturalWidth || 0;
  const h = img.height || img.naturalHeight || 0;
  if (!w || !h || Math.max(w, h) <= maxSide) return;
  const k = maxSide / Math.max(w, h);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  tex.image = c;
  tex.needsUpdate = true;
}
export { ORBIT_LAYOUTS };

function sphere(radius, segs = 128) {
  const s = Math.max(64, segs);
  return new THREE.SphereGeometry(radius, s, Math.max(48, Math.round(s * 0.5)));
}

function hazeShell(color, radius = 1.06) {
  return new THREE.Mesh(
    sphere(radius, 64),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.075,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    })
  );
}

function atmosphereMaterial(color, power, intensity) {
  return new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(color) },
      power: { value: power },
      intensity: { value: intensity },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float power;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float ndv = abs(dot(normalize(vNormal), normalize(vView)));
        float fresnel = pow(1.0 - ndv, power);
        float limb = smoothstep(0.02, 0.55, fresnel);
        gl_FragColor = vec4(glowColor, limb * intensity);
      }
    `,
    side: THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// Night-side city lights shell that glows ONLY on Earth's shadowed dark hemisphere
function makeEarthNightShell(nightTex) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      nightMap: { value: nightTex },
      sunDir: { value: new THREE.Vector3(280, 32, 4).normalize() },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D nightMap;
      uniform vec3 sunDir;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      void main() {
        float ndl = dot(normalize(vWorldNormal), normalize(sunDir));
        float nightMask = smoothstep(0.08, -0.16, ndl);
        vec3 lights = texture2D(nightMap, vUv).rgb * vec3(1.45, 1.02, 0.52);
        float lum = dot(lights, vec3(0.299, 0.587, 0.114));
        gl_FragColor = vec4(lights * 2.25, nightMask * smoothstep(0.025, 0.32, lum));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(sphere(1.003, 96), mat);
  mesh.userData.nightMat = mat;
  return mesh;
}

export function createPlanetField(scene, maxAnisotropy = 16, renderer = null) {
  const loader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const root = new THREE.Group();
  scene.add(root);

  const aniso = Math.max(4, Math.min(16, maxAnisotropy || 16));
  const lod = createTextureLodManager({ renderer, maxAnisotropy: aniso });
  const placeholderTex = new THREE.DataTexture(new Uint8Array([96, 102, 112, 255]), 1, 1, THREE.RGBAFormat);
  placeholderTex.colorSpace = THREE.SRGBColorSpace;
  placeholderTex.needsUpdate = true;

  function loadTex(file, srgb = true) {
    const tex = loader.load(TEX + file, (t) => {
      // iOS/iPadOS: planet JPGs (e.g. 3840x1920 Earth + clouds) are downscaled to <=1024 px before GPU upload.
      if (vrAppleTouchPlanets) vrDownscalePlanetTex(t, 1024);
    });
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = aniso;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  function makeEarth() {
    const group = new THREE.Group();
    const surface = new THREE.Mesh(
      sphere(1, 128),
      new THREE.MeshPhongMaterial({
        map: placeholderTex,
        specularMap: loadTex("earth_specular.jpg", false),
        specular: new THREE.Color(0x3a5a7a),
        shininess: 18,
        fog: false,
      })
    );
    const nightShell = makeEarthNightShell(loadTex("earth_night.jpg", true));
    const clouds = new THREE.Mesh(
      sphere(1.016, 96),
      new THREE.MeshLambertMaterial({
        map: loadTex("earth_clouds.jpg", true),
        alphaMap: loadTex("earth_clouds.jpg", false),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        fog: false,
      })
    );
    clouds.renderOrder = 2;
    const air = new THREE.Mesh(sphere(1.024, 96), atmosphereMaterial(0x5eb2ff, 3.6, 0.72));
    air.renderOrder = 4;
    group.add(surface, nightShell, clouds, air);
    group.userData.clouds = clouds;
    group.userData.surface = surface;
    group.userData.nightShell = nightShell;
    surface.rotation.y = 2.15;
    nightShell.rotation.y = 2.15;
    clouds.rotation.y = 2.15;
    return group;
  }

  function makeMoon() {
    const fallback = new THREE.Mesh(
      sphere(1, 128),
      new THREE.MeshStandardMaterial({
        map: placeholderTex,
        normalScale: new THREE.Vector2(1.85, 1.85),
        roughness: 0.93,
        metalness: 0.02,
        fog: false,
      })
    );
    fallback.rotation.y = 0.35;
    const group = new THREE.Group();
    group.add(fallback);
    group.userData.surface = fallback;
    group.userData.blenderLoaded = false;

    // Upgrade to Blender physically displaced high-detail Moon GLB!
    gltfLoader.load(
      MODELS + "vanguard_moon_hd.glb",
      (gltf) => {
        const hd = gltf.scene;
        hd.traverse((o) => {
          if (!o.isMesh || !o.material) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            m.fog = false;
            if (m.map) {
              m.map.colorSpace = THREE.SRGBColorSpace;
              m.map.anisotropy = aniso;
            }
            if (m.normalMap) {
              m.normalMap.anisotropy = aniso;
              m.normalScale = new THREE.Vector2(1.65, 1.65);
            }
            if (typeof m.roughness === "number") m.roughness = 0.94;
            if (m.color) m.color.setHex(0xeeeae2);
            m.needsUpdate = true;
          }
        });
        hd.rotation.y = fallback.rotation.y;
        group.remove(fallback);
        group.add(hd);
        group.userData.surface = hd;
        group.userData.blenderLoaded = true;
        lod.reapplyBody("moon");
      },
      undefined,
      () => {}
    );
    return group;
  }

  function makeBody(file, opts = {}) {
    const useLod = Boolean(opts.lodId && LOD_BODIES.has(opts.lodId));
    const map = useLod ? placeholderTex : loadTex(file, true);
    const rocky = (opts.roughness ?? 0.86) > 0.65;
    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: !useLod && rocky ? loadTex(file, false) : null,
      bumpScale: !useLod && rocky ? (opts.bumpScale ?? 0.055) : 0,
      roughness: opts.roughness ?? 0.86,
      metalness: opts.metalness ?? 0.03,
      fog: false,
    });
    const mesh = new THREE.Mesh(sphere(1, opts.segs || 128), mat);
    if (opts.scale) mesh.scale.set(...opts.scale);
    if (opts.spinY != null) mesh.rotation.y = opts.spinY;
    const group = new THREE.Group();
    group.add(mesh);
    if (opts.rim) {
      group.add(new THREE.Mesh(sphere(1.032, 72), atmosphereMaterial(opts.rim, opts.rimPower || 2.8, opts.rimIntensity || 0.35)));
      if (!opts.noHaze) group.add(hazeShell(opts.rim, 1.07));
    }
    group.userData.surface = mesh;

    // Upgrade Mars to Blender physically displaced GLB when requested
    if (opts.blenderGlb) {
      gltfLoader.load(
        MODELS + opts.blenderGlb,
        (gltf) => {
          const hd = gltf.scene;
          hd.traverse((o) => {
            if (!o.isMesh || !o.material) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              m.fog = false;
              if (m.map) {
                m.map.colorSpace = THREE.SRGBColorSpace;
                m.map.anisotropy = aniso;
              }
              if (typeof m.roughness === "number") m.roughness = opts.roughness ?? 0.88;
              m.needsUpdate = true;
            }
          });
          hd.rotation.y = mesh.rotation.y;
          group.remove(mesh);
          group.add(hd);
          group.userData.surface = hd;
          group.userData.blenderLoaded = true;
          if (opts.lodId) lod.reapplyBody(opts.lodId);
        },
        undefined,
        () => {}
      );
    }
    return group;
  }

  function makeCanvasBody(id) {
    {
      const ctex = loadTex("exo_" + id + ".jpg", true);
      const lookX = WORLD_LOOK[id] || {};
      const isSolid = id === "nyx" || id === "ravel" || id === "cinder";
      const grp = makeGiant(ctex, 4, {
        shear: isSolid ? 0.0 : 0.004,
        contrast: id === "cinder" ? 1.12 : 1.06,
        sat: id === "ravel" ? 1.12 : 1.08,
        rim: lookX.air || 0xffffff,
        rimAmt: id === "cinder" ? 0.16 : 0.24,
        lavaGlow: id === "cinder" ? 0.65 : 0.0,
      });
      return grp;
    }
    const tex = new THREE.CanvasTexture(makeWorldCanvas(id));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    const look = WORLD_LOOK[id] || {};
    const mesh = new THREE.Mesh(
      sphere(1, 96),
      new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.04, roughness: 0.82, metalness: 0.04, fog: false })
    );
    const group = new THREE.Group();
    group.add(mesh);
    if (look.rim) group.add(new THREE.Mesh(sphere(1.03, 64), atmosphereMaterial(look.rim, 2.8, 0.35)), hazeShell(look.rim, 1.07));
    group.userData.surface = mesh;
    return group;
  }

  function makeVenus() {
    const group = makeBody("venus_surface.jpg", { roughness: 0.85, spinY: 0.7 });
    const clouds = new THREE.Mesh(
      sphere(1.02, 96),
      new THREE.MeshStandardMaterial({
        map: loadTex("venus_atmosphere.jpg", true),
        transparent: true,
        opacity: 0.82,
        roughness: 0.75,
        depthWrite: false,
        fog: false,
      })
    );
    group.add(clouds);
    group.add(new THREE.Mesh(sphere(1.055, 64), atmosphereMaterial(0xf0d2a0, 2.5, 0.62)));
    group.add(hazeShell(0xf0d2a0, 1.1));
    group.userData.clouds = clouds;
    return group;
  }

  function makeSaturn() {
    const group = makeGiant(placeholderTex, 1, { shear: 0.0042, contrast: 1.32, sat: 1.45, rim: 0xf2d090, rimAmt: 0.10 });
    const ringTex = loadTex("saturn_ring.png", true);
    ringTex.wrapS = THREE.ClampToEdgeWrapping;
    const geo = new THREE.RingGeometry(1.28, 2.42, 192, 4);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const r = Math.hypot(x, y);
      const u = (r - 1.28) / (2.42 - 1.28);
      uv.setXY(i, u, 0.5);
    }
    const ring = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: ringTex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.94,
        roughness: 0.82,
        metalness: 0.04,
        emissive: new THREE.Color(0x524632),
        emissiveMap: ringTex,
        emissiveIntensity: 0.48,
        depthWrite: false,
        fog: false,
      })
    );
    ring.renderOrder = 3;
    ring.rotation.x = Math.PI / 2.38;
    ring.rotation.y = 0.14;
    group.add(ring);
    group.userData.ring = ring;
    return group;
  }

  function makeUranus() {
    const group = makeGiant("uranus.jpg", 2, { shear: 0.0035, contrast: 1.22, sat: 1.15, rim: 0x9ee8f2, rimAmt: 0.22, tilt: 1.707 });
    // Signature 97.8-degree axial tilt + delicate translucent ice-dust rings
    const ringCanvas = document.createElement("canvas");
    ringCanvas.width = 256;
    ringCanvas.height = 16;
    const g = ringCanvas.getContext("2d");
    const grd = g.createLinearGradient(0, 0, 256, 0);
    grd.addColorStop(0.0, "rgba(96,112,126,0)");
    grd.addColorStop(0.14, "rgba(104,122,136,0.42)");
    grd.addColorStop(0.20, "rgba(86,100,114,0.05)");
    grd.addColorStop(0.46, "rgba(112,132,146,0.48)");
    grd.addColorStop(0.53, "rgba(86,100,114,0.04)");
    grd.addColorStop(0.82, "rgba(132,152,168,0.68)");
    grd.addColorStop(0.90, "rgba(104,120,134,0.12)");
    grd.addColorStop(1.0, "rgba(96,112,126,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 16);
    const ringTex = new THREE.CanvasTexture(ringCanvas);
    ringTex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.RingGeometry(1.42, 1.66, 160, 2);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - 1.42) / (1.66 - 1.42), 0.5);
    }
    const ring = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        map: ringTex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        fog: false,
      })
    );
    // Nearly vertical tilted ring plane (97.8 deg)
    // Ring lies in Uranus's equatorial plane: tilted 97.8 deg with the planet
    ring.renderOrder = 3;
    ring.rotation.x = Math.PI / 2 + 1.707;
    group.add(ring);
    group.userData.ring = ring;
    return group;
  }

  function makeGiant(mapOrFile, profile, opts = {}) {
    const map = typeof mapOrFile === "string" ? loadTex(mapOrFile, true) : mapOrFile;
    map.wrapS = THREE.RepeatWrapping;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uTime: { value: 0 },
        uProfile: { value: profile },
        uShear: { value: opts.shear ?? 0.005 },
        uContrast: { value: opts.contrast ?? 1.06 },
        uSunDir: { value: new THREE.Vector3(240, 56, -72).normalize() },
        uRim: { value: new THREE.Color(opts.rim ?? 0xffffff) },
        uRimAmt: { value: opts.rimAmt ?? 0.16 },
        uSat: { value: opts.sat ?? 1.0 },
        uLavaGlow: { value: opts.lavaGlow ?? 0.0 },
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vP = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform float uTime; uniform int uProfile; uniform float uShear; uniform float uContrast;
        uniform vec3 uSunDir; uniform vec3 uRim; uniform float uRimAmt; uniform float uSat; uniform float uLavaGlow;
        varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        float g(float x, float c, float w) { return exp(-pow((x - c) / w, 2.0)); }
        float jet(float lat) {
          float a = abs(lat);
          if (uProfile == 1) {
            // Saturn (Cassini ISS): broad +400 m/s equatorial super-rotation, alternating temperate jets
            return 1.0 * g(lat, 0.0, 22.0) + 0.28 * g(a, 47.0, 4.0) - 0.12 * g(a, 39.0, 3.5) + 0.22 * g(a, 61.0, 3.5) - 0.10 * g(a, 55.0, 3.0);
          } else if (uProfile == 2) {
            // Uranus (Voyager 2 / Keck / JWST): retrograde equator (-100 m/s), prograde ~+250 m/s at +-60 deg
            return -0.35 * g(lat, 0.0, 18.0) + 0.85 * g(a, 60.0, 14.0);
          } else if (uProfile == 3) {
            // Neptune (Voyager 2 / Hubble): supersonic retrograde equatorial jet (-400 m/s), prograde ~+250 m/s at +-70 deg
            return -1.0 * g(lat, 0.0, 24.0) + 0.55 * g(a, 70.0, 9.0);
          }
          // Exoplanet gas/atmosphere worlds: gentle alternating bands
          return 0.6 * g(lat, 0.0, 14.0) + 0.25 * sin(lat * 0.16) * smoothstep(80.0, 40.0, a);
        }
        void main() {
          float lat = (vUv.y - 0.5) * 180.0;
          float du = -jet(lat) * uTime * uShear * smoothstep(88.0, 70.0, abs(lat));
          vec3 c = texture2D(uMap, vec2(fract(vUv.x + du), vUv.y)).rgb;
          c = pow(max(c, vec3(0.0001)), vec3(uContrast));
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          c = clamp(mix(vec3(lum), c, uSat), 0.0, 1.0);
          vec3 N = normalize(vN); vec3 L = normalize(uSunDir); vec3 V = normalize(cameraPosition - vP);
          float ndl = dot(N, L); float ndv = clamp(dot(N, V), 0.0, 1.0);
          float wrapNdl = clamp((ndl + 0.26) / 1.26, 0.0, 1.0);
          float term = smoothstep(-0.30, 0.36, ndl);
          float dayLit = pow(wrapNdl, 1.12) * term;
          float nightFill = 0.095 + 0.035 * pow(ndv, 0.65);
          float lit = (nightFill + 1.04 * dayLit) * (0.82 + 0.18 * pow(ndv, 0.25));
          float rim = pow(1.0 - ndv, 4.4) * smoothstep(-0.16, 0.40, ndl) * uRimAmt;
          float lavaMask = uLavaGlow * smoothstep(0.42, 0.85, c.r) * (1.0 - smoothstep(0.0, 0.55, dayLit));
          vec3 col = c * max(lit, lavaMask) + uRim * rim;
          gl_FragColor = vec4(col, 1.0);
        }`,
      fog: false,
    });
    const mesh = new THREE.Mesh(sphere(1, 128), mat);
    const group = new THREE.Group();
    group.add(mesh);
    if (opts.tilt) mesh.rotation.x = opts.tilt;
    group.userData.surface = mesh;
    group.userData.bandMat = mat;
    return group;
  }

  function makeJupiter() {
    const map = placeholderTex;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    const jupMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: map },
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(240, 56, -72).normalize() },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldNorm;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNorm = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vWorldNorm;
        varying vec3 vWorldPos;

        // Real NASA Cassini (PIA02829/PIA02831), Voyager 1 (PIA02855), and Hubble OPAL
        // zonal wind velocity profile relative to System III magnetic rotation (9h 55.5m)
        float zonalJet(float lat) {
          float eq  =  1.00 * exp(-pow(lat / 8.5, 2.0));            // System I Equatorial super-rotation (+120 m/s east)
          float neb = -0.24 * exp(-pow((lat - 17.5) / 3.2, 2.0));   // NEB north flank retrograde (-25 m/s west)
          float ntb =  1.12 * exp(-pow((lat - 23.5) / 2.8, 2.0));   // NTB prograde jet (+145 m/s east)
          float seb = -0.48 * exp(-pow((lat + 17.0) / 3.0, 2.0));   // SEB north of GRS retrograde (-55 m/s west)
          float stb =  0.40 * exp(-pow((lat + 27.0) / 3.2, 2.0));   // South tropical jet south of GRS (+45 m/s east)
          float mid =  0.18 * sin(lat * 0.42) * smoothstep(58.0, 28.0, abs(lat));
          return (eq + neb + ntb + seb + stb + mid) * smoothstep(78.0, 52.0, abs(lat));
        }

        void main() {
          vec2 uv = vUv;
          float lat = (uv.y - 0.5) * 180.0;

          // Great Red Spot center in public/textures/jupiter.jpg (u=0.369, v=0.380 -> ~21.6 deg S)
          vec2 grsC = vec2(0.369, 0.380);
          vec2 dGrs = uv - grsC;
          if (dGrs.x > 0.5) dGrs.x -= 1.0;
          if (dGrs.x < -0.5) dGrs.x += 1.0;
          vec2 oval = vec2(dGrs.x / 0.032, dGrs.y / 0.026);
          float ovalR = length(oval);

          // Protect the cohesive GRS vortex core from being sheared apart by adjacent SEB jets
          float grsProtect = smoothstep(0.85, 1.45, ovalR);

          // Differential zonal band shear (eastward prograde = -du in Three.js SphereGeometry UV)
          float jet = zonalJet(lat) * grsProtect;
          float shearDu = -jet * uTime * 0.0065;
          vec2 shearedUv = vec2(fract(uv.x + shearDu), uv.y);

          // Gentle counter-clockwise anticyclonic swirl inside the Great Red Spot (Cassini PIA02829)
          if (ovalR < 1.15) {
            float w = smoothstep(1.15, 0.20, ovalR) * smoothstep(0.0, 0.18, ovalR);
            float swirlAng = uTime * 0.40 * w;
            float ca = cos(swirlAng);
            float sa = sin(swirlAng);
            vec2 rotOval = vec2(oval.x * ca - oval.y * sa, oval.x * sa + oval.y * ca);
            vec2 grsUv = vec2(fract(grsC.x + rotOval.x * 0.032), clamp(grsC.y + rotOval.y * 0.026, 0.002, 0.998));
            shearedUv = mix(shearedUv, grsUv, smoothstep(1.15, 0.65, ovalR));
          }

          vec3 texCol = texture2D(uMap, shearedUv).rgb;
          // Rich NASA photographic contrast on cloud bands
          texCol = pow(max(texCol, vec3(0.0001)), vec3(1.06));

          vec3 N = normalize(vWorldNorm);
          vec3 L = normalize(uSunDir);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float ndl = dot(N, L);
          float ndv = clamp(dot(N, V), 0.0, 1.0);

          // Smooth curved Jovian penumbra + gentle night-side atmospheric scatter
          float wrapNdl = clamp((ndl + 0.26) / 1.26, 0.0, 1.0);
          float term = smoothstep(-0.30, 0.36, ndl);
          float dayLit = pow(wrapNdl, 1.12) * term;
          float nightFill = 0.095 + 0.035 * pow(ndv, 0.65);
          float limb = pow(ndv, 0.25);
          float lit = (nightFill + 1.04 * dayLit) * (0.82 + 0.18 * limb);

          // Subtle warm upper-haze Fresnel along sunlit limb
          float rim = pow(1.0 - ndv, 4.4) * smoothstep(-0.16, 0.40, ndl) * 0.18;
          vec3 col = texCol * lit + vec3(1.0, 0.80, 0.56) * rim;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      fog: false,
    });
    const mesh = new THREE.Mesh(sphere(1, 128), jupMat);
    mesh.rotation.y = 3.45;
    const group = new THREE.Group();
    group.add(mesh);
    group.add(new THREE.Mesh(sphere(1.028, 72), atmosphereMaterial(0xffc88a, 5.2, 0.09)));
    group.userData.surface = mesh;
    group.userData.jupiterMat = jupMat;
    return group;
  }

  const bodies = {
    earth: makeEarth(),
    moon: makeMoon(),
    mars: makeBody("mars.jpg", { lodId: "mars", rim: 0xff8a62, rimIntensity: 0.38, spinY: 1.1, blenderGlb: "vanguard_mars_hd.glb" }),
    phobos: makeBody("phobos.jpg", { segs: 80, scale: [1.22, 0.9, 1.04], roughness: 0.95, blenderGlb: "vanguard_phobos_hd.glb" }),
    deimos: makeBody("phobos.jpg", { segs: 72, scale: [1.18, 0.88, 0.96], roughness: 0.95, blenderGlb: "vanguard_deimos_hd.glb" }),
    jupiter: makeJupiter(),
    europa: makeBody("europa.jpg", { lodId: "europa", segs: 96, roughness: 0.58, bumpScale: 0.045, rim: 0xd8ecff, rimIntensity: 0.24, noHaze: true }),
    saturn: makeSaturn(),
    mercury: makeBody("mercury.jpg", { lodId: "mercury", segs: 128, roughness: 0.93, bumpScale: 0.06, spinY: 0.5, blenderGlb: "vanguard_mercury_hd.glb" }),
    venus: makeVenus(),
    io: makeBody("io.jpg", { segs: 96, roughness: 0.82, bumpScale: 0.05 }),
    ganymede: makeBody("ganymede.jpg", { segs: 96, roughness: 0.86, bumpScale: 0.05 }),
    callisto: makeBody("callisto.jpg", { segs: 96, roughness: 0.9, bumpScale: 0.055 }),
    titan: makeBody("titan.jpg", { lodId: "titan", segs: 96, roughness: 0.82, bumpScale: 0.04, rim: 0xd8a24c, rimPower: 4.8, rimIntensity: 0.12, noHaze: true }),
    enceladus: makeBody("enceladus.jpg", { segs: 96, roughness: 0.76, bumpScale: 0.055, rim: 0xc4e8ff, rimPower: 5.0, rimIntensity: 0.09, noHaze: true }),
    uranus: makeUranus(),
    titania: makeBody("titania.jpg", { segs: 96, roughness: 0.86, bumpScale: 0.05 }),
    miranda: makeBody("miranda.jpg", { segs: 96, roughness: 0.88, bumpScale: 0.055 }),
    neptune: makeGiant("neptune.jpg", 3, { shear: 0.0048, contrast: 1.30, sat: 1.35, rim: 0x4a82ff, rimAmt: 0.26 }),
    triton: makeBody("triton.jpg", { segs: 96, roughness: 0.8, bumpScale: 0.05, rim: 0xd8d0e8, rimIntensity: 0.18, noHaze: true }),
    pluto: makeBody("pluto.jpg", { lodId: "pluto", segs: 112, roughness: 0.86, bumpScale: 0.05, blenderGlb: "vanguard_pluto_hd.glb" }),
    charon: makeBody("pluto.jpg", { segs: 96, roughness: 0.91, bumpScale: 0.05, blenderGlb: "vanguard_charon_hd.glb" }),
    veyra: makeCanvasBody("veyra"),
    nyx: makeCanvasBody("nyx"),
    ravel: makeCanvasBody("ravel"),
    eddy: makeCanvasBody("eddy"),
    cinder: makeCanvasBody("cinder"),
    brim: makeCanvasBody("brim"),
  };
  for (const [id, body] of Object.entries(bodies)) {
    body.visible = false;
    root.add(body);
    if (LOD_BODIES.has(id)) {
      lod.registerBody(id, body, { fallbackFile: id + ".jpg" });
    }
  }

  function hideAll() {
    for (const body of Object.values(bodies)) body.visible = false;
  }

  function place(sector, z, time, mode) {
    hideAll();
    const layout = ORBIT_LAYOUTS[sector] || ORBIT_LAYOUTS.earth;
    for (const item of layout) {
      const body = bodies[item.id];
      body.visible = true;
      if (mode === "hangar") {
        body.position.set(item.pos[0], item.pos[1], item.pos[2]);
      } else if (mode === "recon") {
        body.position.set(item.pos[0], item.pos[1], item.pos[2] + z);
      } else {
        // Real 3D world-space orbital positions so the player can fly directly up to and 360° around ANY world!
        body.position.set(item.pos[0], item.pos[1], item.pos[2]);
      }
      body.scale.setScalar(item.scale);
      const surface = body.userData.surface;
      // Relative real rotation periods (Jupiter 9.9h fastest; Venus retrograde 243d; Mercury 58.6d; Pluto 6.4d)
      const SPIN = { jupiter: 0.070, saturn: 0.064, neptune: 0.044, uranus: 0.040, earth: 0.018, mars: 0.0175, mercury: 0.0025, venus: -0.0018, pluto: 0.006, charon: 0.006 };
      const spinRate = SPIN[item.id] != null ? SPIN[item.id] : (body.userData.bandMat ? 0.03 : 0.004);
      const rotY = mode === "hangar" && item.id === "earth"
        ? 0.9
        : (item.face || 0) + (mode === "combat" ? time * spinRate : 0);
      if (surface) surface.rotation.y = rotY;
      if (body.userData.jupiterMat) body.userData.jupiterMat.uniforms.uTime.value = time;
      if (body.userData.bandMat) body.userData.bandMat.uniforms.uTime.value = time;
      if (body.userData.nightShell) body.userData.nightShell.rotation.y = rotY;
    if (body.userData.jupiterMat) body.userData.jupiterMat.uniforms.uTime.value = time;
      if (body.userData.clouds) body.userData.clouds.rotation.y = rotY + time * (item.id === "venus" ? -0.035 : 0.006);
      if (body.userData.ring) body.userData.ring.rotation.z = time * 0.008;
    }
  }

  function placeWarp(destSector, z, t) {
    hideAll();
    const id = bodies[destSector] ? destSector : destSector === "earth" ? "earth" : "moon";
    const body = bodies[id] || bodies.mars;
    body.visible = true;
    const grow = 10 + t * 22;
    body.scale.setScalar(grow);
    body.position.set(0, 4, z + 70 - t * 12);
    if (body.userData.surface) body.userData.surface.rotation.y = destSector === "mars" ? 0.15 : 0.4;
    if (destSector === "jupiter") {
      bodies.europa.visible = true;
      bodies.europa.scale.setScalar(2 + t * 7);
      bodies.europa.position.set(16, 8, z + 70 - t * 18);
    }
    if (destSector === "mars") {
      bodies.phobos.visible = true;
      bodies.phobos.scale.setScalar(3.2 + t * 3);
      bodies.phobos.position.set(11, 9, z + 52 - t * 8);
    }
    if (destSector === "earth") {
      bodies.moon.visible = true;
      bodies.moon.scale.setScalar(2 + t * 8);
      bodies.moon.position.set(14, 8, z + 62 - t * 16);
    }
    if (destSector === "saturn" && bodies.saturn.userData.ring) {
      bodies.saturn.userData.ring.rotation.z = t;
    }
  }

  function placeFlyover(bodyId, z, time, orbit) {
    hideAll();
    const body = bodies[bodyId] || bodies.moon;
    body.visible = true;
    const ang = orbit || 0;
    body.scale.setScalar(bodyId === "jupiter" || bodyId === "saturn" ? 18 : 12);
    body.position.set(Math.sin(ang) * 2.2, -1.5 + Math.cos(ang * 0.5) * 0.6, z + 16);
    const rotY = ang * 0.35 + time * 0.02;
    if (body.userData.surface) body.userData.surface.rotation.y = rotY;
    if (body.userData.nightShell) body.userData.nightShell.rotation.y = rotY;
    if (body.userData.clouds) body.userData.clouds.rotation.y = ang * 0.35 + time * 0.04;
    if (body.userData.ring) body.userData.ring.rotation.z = time * 0.02;
  }

  function labelPoints(sector) {
    const layout = ORBIT_LAYOUTS[sector] || [];
    const out = [];
    for (const item of layout) {
      const body = bodies[item.id];
      if (!body || !body.visible) continue;
      body.updateWorldMatrix(true, false);
      const pos = new THREE.Vector3();
      body.getWorldPosition(pos);
      out.push({
        id: item.id,
        position: pos,
        radius: body.scale.x,
      });
    }
    return out;
  }

  function updateLod(cameraPos) {
    lod.update(cameraPos);
  }

  return { place, placeWarp, placeFlyover, labelPoints, hideAll, updateLod, lod, bodies };
}
