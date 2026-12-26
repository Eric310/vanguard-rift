// =============================================================================
// Vanguard Rift — Free Mission: "Assassin Ambush — Mars"
// Self-contained, plug-and-play Three.js r170 mission module.
//
//   import { createMarsAmbushMission, MARS_AMBUSH_MISSION } from './js/mars_ambush.js';
//   const mission = await createMarsAmbushMission({ container, assetBase, onExit });
//
// Phases: 1) orbital descent & landing approach (real NASA imagery)
//         2) touchdown at the Earth-transported Mars colony town
//         3) assassin ambush combat in realistic 0.38 g Martian gravity (3.72 m/s²)
// =============================================================================
import * as THREE from 'three';
import { GLTFLoader } from './vendor/addons/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from './vendor/addons/utils/SkeletonUtils.js';
import { updatePass2Robot } from './pass2.js';

export const MARS_GRAVITY = 3.72; // m/s²  (Earth 9.81 → ~38 %)

export const MARS_AMBUSH_MISSION = Object.freeze({
  id: 'assassin-ambush-mars',
  title: 'Assassin Ambush — Mars',
  free: true,
  module: 'js/mars_ambush.js',
  description: "Descend from Mars orbit onto the Earth-built Jezero colony and defend it from Stanley's spear-wielding assassin aliens in 0.38 g Martian gravity.",
});

// -----------------------------------------------------------------------------
// Terrain height function (shared by terrain mesh, aliens, player, props)
// -----------------------------------------------------------------------------
function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function hash2(ix, iz) { const h = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function fbm(x, z) { let s = 0, amp = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += amp * vnoise(x * f, z * f); f *= 2.03; amp *= 0.5; } return s; }

export function marsTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = (fbm(x * 0.018 + 3.1, z * 0.018 + 7.7) - 0.47) * 3.2;
  h += (fbm(x * 0.07, z * 0.07) - 0.47) * 0.45;
  const ridgeMask = smoothstep(78, 120, r) * (1 - smoothstep(230, 300, r) * 0.35);
  const ridge = Math.pow(fbm(x * 0.012 + 11.0, z * 0.012 + 5.0), 1.6) * 26.0;
  const rim = Math.pow(Math.max(0, Math.sin(r * 0.045 + fbm(x * 0.01, z * 0.01) * 4.0)), 3.0) * 9.0;
  h += ridgeMask * (ridge + rim);
  const shelf = smoothstep(50, 82, r);
  h *= shelf;
  return h;
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function makeRadialSprite(colorInner, colorOuter) {
  return canvasTexture(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, colorInner); grd.addColorStop(1, colorOuter);
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  });
}

// -----------------------------------------------------------------------------
// Mobile / iOS / iPadOS GPU budget (Safari Jetsam protection).
// iPadOS reports a desktop Mac UA, so also treat MacIntel + multi-touch as iPad.
// -----------------------------------------------------------------------------
export function vrIsAppleTouch() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
}
export function vrIsMobileGpu() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  if (vrIsAppleTouch()) return true;
  const ua = navigator.userAgent || '';
  if (/Android|Mobile|Silk|Kindle/i.test(ua)) return true;
  const touch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
  return touch && Math.min(window.innerWidth || 1280, window.innerHeight || 720) <= 900;
}
const MARS_MOBILE = vrIsMobileGpu();

// Downscale an image/bitmap/canvas so its longest side is <= maxSide. Returns the source unchanged if already small.
function vrDownscaleSource(img, maxSide) {
  if (!img || Array.isArray(img)) return img;
  const w = img.width || img.naturalWidth || 0;
  const h = img.height || img.naturalHeight || 0;
  if (!w || !h || Math.max(w, h) <= maxSide) return img;
  const k = maxSide / Math.max(w, h);
  const nw = Math.max(1, Math.round(w * k));
  const nh = Math.max(1, Math.round(h * k));
  const c = document.createElement('canvas');
  c.width = nw; c.height = nh;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, nw, nh);
  if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap && img.close) { try { img.close(); } catch (_) {} }
  return c;
}
const vrDownscaledSources = new WeakSet();
function vrDownscaleTexture(tex, maxSide) {
  if (!tex || !tex.isTexture || !tex.image || tex.isRenderTargetTexture) return false;
  const src = tex.source;
  if (src && vrDownscaledSources.has(src)) return false;
  const before = tex.image;
  const after = vrDownscaleSource(before, maxSide);
  if (after === before) return false;
  tex.image = after;
  tex.needsUpdate = true;
  if (src) vrDownscaledSources.add(src);
  return true;
}
function vrDownscaleTree(root, maxSide) {
  if (!root) return 0;
  let n = 0;
  const seen = new Set();
  const handle = (t) => { if (t && t.isTexture && !seen.has(t)) { seen.add(t); if (vrDownscaleTexture(t, maxSide)) n++; } };
  root.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const mat of mats) {
      if (!mat) continue;
      for (const k in mat) handle(mat[k]);
      if (mat.uniforms) for (const k in mat.uniforms) { const u = mat.uniforms[k]; if (u) handle(u.value); }
    }
  });
  return n;
}

const GLSL_OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

// -----------------------------------------------------------------------------
// Main factory
// -----------------------------------------------------------------------------
export async function createMarsAmbushMission(opts = {}) {
  const container = opts.container || document.body;
  const assetBase = (opts.assetBase || './assets/').replace(/\/?$/, '/');
  const onExit = typeof opts.onExit === 'function' ? opts.onExit : null;
  const width = () => container.clientWidth || window.innerWidth;
  const height = () => container.clientHeight || window.innerHeight;

  // Mobile/iOS: no MSAA, no preserved drawing buffer (Playwright screenshots read the composited page), DPR capped at 1.0.
  const renderer = opts.renderer || new THREE.WebGLRenderer(MARS_MOBILE
    ? { antialias: false, preserveDrawingBuffer: false, powerPreference: 'default' }
    : { antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  const ownsRenderer = !opts.renderer;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MARS_MOBILE ? 1.0 : 1.75));
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.autoUpdate = !MARS_MOBILE ? renderer.shadowMap.autoUpdate : false;
  renderer.setSize(width(), height());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  if (ownsRenderer) container.appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.style.touchAction = 'none';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, width() / height(), 0.1, 12000);
  const clock = new THREE.Clock();
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();
  const errors = [];

  const state = {
    phase: 'loading', phaseTime: 0, time: 0, score: 0, wave: 0, kills: 0,
    playerHealth: 100, ended: false, victory: false, shots: 0, hits: 0,
    descentDuration: opts.descentDuration ?? 16,
    landingDuration: opts.landingDuration ?? 7,
  };

  // ---------------------------------------------------------------- textures
  const loadTex = (file) => new Promise((res, rej) => texLoader.load(assetBase + 'nasa_mars/' + file, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    res(t);
  }, undefined, () => rej(new Error('texture load failed: ' + file))));

  const [texHemi, texGlobe, texJezero, texHorizon, texRegolith] = await Promise.all([
    loadTex('mars_orbit_valles_marineris_hemisphere_PIA00003.webp'),
    loadTex('mars_orbit_globe_PIA22905.webp'),
    loadTex('mars_descent_jezero_hirise_PIA24331.webp'),
    loadTex('mars_horizon_perseverance_navcam_PIA24422.webp'),
    loadTex('mars_regolith_seamless_PIA24422.webp'),
  ]);
  texRegolith.wrapS = texRegolith.wrapT = THREE.RepeatWrapping;
  texHorizon.wrapS = THREE.RepeatWrapping; texHorizon.wrapT = THREE.ClampToEdgeWrapping;
  if (MARS_MOBILE) {
    // 4096x718 horizon -> 1024x180, 2048x1933 hemisphere -> ~1024x966, 1920x1080 Jezero -> 1024x576 (desktop keeps full resolution)
    for (const t of [texHemi, texGlobe, texJezero, texHorizon, texRegolith]) vrDownscaleTexture(t, 1024);
  }

  // ---------------------------------------------------------------- sky dome
  const skyUniforms = {
    uHorizon: { value: texHorizon },
    uSpace: { value: 1.0 },
    uBandOpacity: { value: 0.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: [
      'uniform sampler2D uHorizon; uniform float uSpace; uniform float uBandOpacity;',
      'varying vec3 vDir;',
      'float hash(vec3 p){ p = fract(p*0.3183099+vec3(0.1,0.2,0.3)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }',
      'void main(){',
      '  vec3 d = normalize(vDir);',
      '  float el = asin(clamp(d.y, -1.0, 1.0));',
      '  float st = step(0.9972, hash(floor(d*420.0)));',
      '  vec3 space = vec3(0.004, 0.004, 0.008) + st * vec3(0.9, 0.9, 1.0);',
      '  float t = clamp(el / 1.35, 0.0, 1.0);',
      '  vec3 sky = mix(vec3(0.60, 0.34, 0.19), vec3(0.22, 0.11, 0.065), pow(t, 0.7));',
      '  vec3 sunDir = normalize(vec3(0.45, 0.32, -0.83));',
      '  float sd = max(dot(d, sunDir), 0.0);',
      '  sky += vec3(0.30, 0.18, 0.09) * pow(sd, 6.0) * 0.45 + vec3(0.9, 0.75, 0.55) * pow(sd, 90.0);',
      '  vec3 col = mix(sky, space, uSpace);',
      '  float az = atan(d.x, -d.z) / 6.2831853 + 0.5;',
      '  float bandBottom = -0.40, bandTop = 0.25;',
      '  float v = (el - bandBottom) / (bandTop - bandBottom);',
      '  if (v > -0.6 && v < 1.0) {',
      '    vec4 band = texture2D(uHorizon, vec2(az, clamp(v, 0.001, 0.999)));',
      '    float fadeTop = 1.0 - smoothstep(0.70, 0.99, v);',
      '    float below = smoothstep(-0.6, 0.0, v);',
      '    vec3 bandCol = band.rgb * vec3(0.92, 0.74, 0.58);',
      '    col = mix(col, bandCol, uBandOpacity * fadeTop * below);',
      '  }',
      '  if (el < bandBottom) {',
      '    float g = smoothstep(-1.2, bandBottom, el);',
      '    col = mix(mix(vec3(0.36, 0.20, 0.12), vec3(0.02,0.015,0.02), uSpace), col, g);',
      '  }',
      '  gl_FragColor = vec4(col, 1.0);',
      GLSL_OUT,
      '}',
    ].join('\n'),
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 32), skyMat);
  sky.frustumCulled = false;
  scene.add(sky);

  // ---------------------------------------------------------------- orbital NASA imagery used during descent
  const globeMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uMap: { value: texGlobe }, uOpacity: { value: 1.0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv;\nvoid main(){ vec4 c = texture2D(uMap, vUv); float l = dot(c.rgb, vec3(0.333)); float a = smoothstep(0.012, 0.05, l); gl_FragColor = vec4(c.rgb, a * uOpacity);' + GLSL_OUT + '}',
  });
  const globe = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), globeMat);
  globe.renderOrder = -5;
  scene.add(globe);

  // Viking hemisphere mosaic on a sphere (black surround keyed out, soft limb)
  const hemiMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uMap: { value: texHemi }, uOpacity: { value: 1.0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vView; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv; varying vec3 vN; varying vec3 vView;\nvoid main(){ vec4 c = texture2D(uMap, vUv); float l = max(c.r, max(c.g, c.b)); float a = smoothstep(0.03, 0.10, l); float rim = pow(1.0 - max(dot(normalize(vN), normalize(vView)), 0.0), 3.0); vec3 col = c.rgb + vec3(0.9, 0.6, 0.4) * rim * 0.35; gl_FragColor = vec4(col, a * uOpacity);' + GLSL_OUT + '}',
  });
  const hemiSphere = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), hemiMat);
  hemiSphere.renderOrder = -4;
  scene.add(hemiSphere);

  const jezeroMat = new THREE.MeshBasicMaterial({ map: texJezero, transparent: true, opacity: 0.0, depthWrite: false });
  const jezeroPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), jezeroMat);
  jezeroPlane.rotation.x = -Math.PI / 2;
  jezeroPlane.renderOrder = -3;
  scene.add(jezeroPlane);

  // ---------------------------------------------------------------- lights
  scene.add(new THREE.HemisphereLight(0xe8c2a0, 0x6a3a24, 0.9));
  const sun = new THREE.DirectionalLight(0xffe2c4, 2.3);
  sun.position.set(45, 60, -80);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xc98a6a, 0.45);
  fill.position.set(-50, 25, 40);
  scene.add(fill);

  // ---------------------------------------------------------------- terrain
  const terrGeo = new THREE.PlaneGeometry(640, 640, 220, 220);
  terrGeo.rotateX(-Math.PI / 2);
  {
    const pos = terrGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, marsTerrainHeight(x, z));
      const tint = 0.9 + 0.2 * fbm(x * 0.05, z * 0.05);
      colors[i * 3] = tint; colors[i * 3 + 1] = tint * 0.97; colors[i * 3 + 2] = tint * 0.95;
    }
    terrGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrGeo.computeVertexNormals();
  }
  const regolithDetail = texRegolith.clone();
  regolithDetail.wrapS = regolithDetail.wrapT = THREE.RepeatWrapping;
  regolithDetail.repeat.set(96, 96);
  regolithDetail.colorSpace = THREE.SRGBColorSpace;
  const terrainMat = new THREE.MeshStandardMaterial({ map: regolithDetail, vertexColors: true, roughness: 0.97, metalness: 0.0, transparent: true, opacity: 0.0 });
  const terrain = new THREE.Mesh(terrGeo, terrainMat);
  terrain.name = 'MarsTerrain';
  scene.add(terrain);

  // rocks / canyon outcrops
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  {
    const p = rockGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const s = 0.75 + 0.5 * hash2(p.getX(i) * 3.1, p.getZ(i) * 2.7 + p.getY(i));
      p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.7, p.getZ(i) * s);
    }
    rockGeo.computeVertexNormals();
  }
  const rockTex = texRegolith.clone();
  rockTex.wrapS = rockTex.wrapT = THREE.RepeatWrapping; rockTex.repeat.set(1.5, 1.5); rockTex.colorSpace = THREE.SRGBColorSpace;
  const rockMat = new THREE.MeshStandardMaterial({ map: rockTex, color: 0xb98a6c, roughness: 0.95, flatShading: true, transparent: true, opacity: 0 });
  const ROCK_COUNT = 260;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let placed = 0, tries = 0;
    while (placed < ROCK_COUNT && tries < 5000) {
      tries++;
      const ang = hash2(tries, 1.3) * Math.PI * 2;
      const rr = 30 + Math.pow(hash2(tries, 7.7), 0.7) * 230;
      const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr;
      if (Math.hypot(x, z - 14) < 16) continue;
      const sc = 0.35 + hash2(tries, 3.3) * (rr > 80 ? 3.2 : 1.1);
      p.set(x, marsTerrainHeight(x, z) + sc * 0.22, z);
      q.setFromEuler(new THREE.Euler(hash2(tries, 5) * 0.6, hash2(tries, 9) * 6.28, hash2(tries, 2) * 0.6));
      s.set(sc * (0.8 + hash2(tries, 4)), sc * 0.8, sc * (0.8 + hash2(tries, 6)));
      m.compose(p, q, s);
      rocks.setMatrixAt(placed, m);
      placed++;
    }
    rocks.count = placed;
  }
  scene.add(rocks);

  // ---------------------------------------------------------------- colony town
  const colony = new THREE.Group(); colony.name = 'MarsColonyTown';
  scene.add(colony);
  const colonyFadeMats = [];
  const blinkers = [];
  const trackMat = (m) => { m.transparent = true; colonyFadeMats.push({ m, base: m.opacity == null ? 1 : m.opacity }); return m; };

  const matHull = trackMat(new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.55, metalness: 0.35 }));
  const matHullDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x6d6f74, roughness: 0.5, metalness: 0.6 }));
  const matOrange = trackMat(new THREE.MeshStandardMaterial({ color: 0xd0662a, roughness: 0.6, metalness: 0.2 }));
  const matWindow = trackMat(new THREE.MeshStandardMaterial({ color: 0x332211, emissive: 0xffc978, emissiveIntensity: 2.2, roughness: 0.3 }));
  const matBeacon = trackMat(new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff3b2f, emissiveIntensity: 3.0 }));
  const matCyan = trackMat(new THREE.MeshStandardMaterial({ color: 0x001a22, emissive: 0x4fd8ff, emissiveIntensity: 2.6 }));
  const matPadLight = trackMat(new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xfff1c0, emissiveIntensity: 3.2 }));
  const matSolar = trackMat(new THREE.MeshStandardMaterial({ color: 0x14213d, roughness: 0.25, metalness: 0.7, emissive: 0x0a1530, emissiveIntensity: 0.4 }));
  const groundY = (x, z) => marsTerrainHeight(x, z);
  function placeOnGround(obj, x, z, sink = 0.05) { obj.position.set(x, groundY(x, z) - sink, z); colony.add(obj); return obj; }

  // landing pad
  const PAD = { x: 0, z: 14, r: 11 };
  const padGroup = new THREE.Group();
  {
    const padMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4a4642, roughness: 0.8, metalness: 0.3 }));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(PAD.r, PAD.r + 0.6, 0.5, 48), padMat);
    pad.position.y = 0.25; padGroup.add(pad);
    const ringMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffb347, emissiveIntensity: 2.0 }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(PAD.r - 1.6, PAD.r - 1.1, 64), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.51; padGroup.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.6, 48), ringMat);
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.51; padGroup.add(ring2);
    const hMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xeeeeee, emissive: 0x888888, emissiveIntensity: 0.4 }));
    for (const dx of [-1.3, 1.3]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.02, 4.2), hMat); bar.position.set(dx, 0.52, 0); padGroup.add(bar); }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.02, 0.45), hMat); cross.position.set(0, 0.52, 0); padGroup.add(cross);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 8), matPadLight);
      lamp.position.set(Math.cos(a) * (PAD.r + 0.9), 0.35, Math.sin(a) * (PAD.r + 0.9));
      padGroup.add(lamp);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialSprite('rgba(255,240,200,0.95)', 'rgba(255,200,120,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.set(1.8, 1.8, 1); glow.position.set(lamp.position.x, 0.85, lamp.position.z);
      padGroup.add(glow);
      blinkers.push({ obj: lamp, glow, phase: i * 0.45, kind: 'chase' });
    }
  }
  placeOnGround(padGroup, PAD.x, PAD.z, 0.1);
  // Walkable surface: the landing pad deck sits 0.40 m above the terrain (pad group sunk 0.10, deck top at +0.50),
  // so characters standing on the pad must stand on the deck, not sink to the terrain underneath it.
  const PAD_DECK_TOP = 0.4;
  function marsWalkHeight(x, z) {
    const terr = marsTerrainHeight(x, z);
    if (Math.hypot(x - PAD.x, z - PAD.z) <= PAD.r) return Math.max(terr, groundY(PAD.x, PAD.z) + PAD_DECK_TOP);
    return terr;
  }

  // geodesic habitat domes
  function makeDome(radius, x, z, tint = 0xbfe6ff) {
    const g = new THREE.Group();
    // Base ring wall with a gap on +Z where the airlock vestibule doorway leads inside (theta 0 = +Z).
    const gapHalf = Math.asin(Math.min(0.9, 1.45 / radius));
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.5, radius + 0.9, 1.0, 40, 1, true, gapHalf, Math.PI * 2 - 2 * gapHalf), trackMat(new THREE.MeshStandardMaterial({ color: 0x6d6f74, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide })));
    base.position.y = 0.5; g.add(base);
    for (const sg of [-1, 1]) {
      const th = sg * gapHalf;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.0, 0.5), matHullDark);
      cap.position.set(Math.sin(th) * (radius + 0.7), 0.5, Math.cos(th) * (radius + 0.7)); cap.rotation.y = th; g.add(cap);
    }
    const shellMat = trackMat(new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.0, side: THREE.DoubleSide, depthWrite: false }));
    const shell = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), shellMat);
    shell.position.y = 1.0; shell.renderOrder = 3; g.add(shell);
    const ribMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.4, metalness: 0.7, wireframe: true, transparent: true, opacity: 0.85 }));
    const ribHemi = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.01, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2), ribMat);
    ribHemi.position.y = 1.0; g.add(ribHemi);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.55, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), trackMat(new THREE.MeshBasicMaterial({ color: 0xffb866, transparent: true, opacity: 0.55 })));
    inner.position.y = 1.0; g.add(inner);
    const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.92, 32), trackMat(new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.6 })));
    floorGlow.rotation.x = -Math.PI / 2; floorGlow.position.y = 0.17; g.add(floorGlow); // flush with terrain (group sunk 0.15)
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3, rr = radius * 0.55;
      const box = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.18, radius * 0.22, radius * 0.18), matHullDark);
      box.position.set(Math.cos(a) * rr, 0.15 + radius * 0.11, Math.sin(a) * rr); g.add(box);
    }
    const lamp = new THREE.PointLight(0xffb060, 18, radius * 6, 1.6); lamp.position.y = radius * 0.5; g.add(lamp);
    // (solid airlock block removed: the hydroponics vestibule below is now a hollow, walk-through airlock)
    placeOnGround(g, x, z, 0.15);
    return g;
  }
  makeDome(9, -26, -8);
  makeDome(7, -20, -28, 0xc8f0d8);
  makeDome(6, 24, -26, 0xbfe6ff);

  // modular colony buildings
  function makeModule(x, z, len, rotY, floors = 1) {
    const g = new THREE.Group();
    const w = 5.2, h = 3.4 * floors;
    // Hollow habitat shell: four walls with a real doorway gap (DOOR_W wide, DOOR_H tall) on the local +Z face,
    // so the player can walk inside through the airlock. Floor sits flush with the terrain (group sunk 0.10).
    const T = 0.18, DOOR_W = 2.6, DOOR_H = 2.8, y0 = 0.08;
    const wall = (sx, sy, sz, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), matHull); m.position.set(px, py, pz); g.add(m); return m; };
    wall(len, h, T, 0, y0 + h / 2, -w / 2 + T / 2);                       // back wall
    wall(T, h, w, -len / 2 + T / 2, y0 + h / 2, 0);                        // left wall
    wall(T, h, w, len / 2 - T / 2, y0 + h / 2, 0);                         // right wall
    const sideLen = (len - DOOR_W) / 2;
    wall(sideLen, h, T, -(DOOR_W / 2 + sideLen / 2), y0 + h / 2, w / 2 - T / 2); // front wall, left of door
    wall(sideLen, h, T, (DOOR_W / 2 + sideLen / 2), y0 + h / 2, w / 2 - T / 2);  // front wall, right of door
    wall(DOOR_W, h - DOOR_H, T, 0, y0 + DOOR_H + (h - DOOR_H) / 2, w / 2 - T / 2); // lintel over the door
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(len - 2 * T, 0.08, w - 2 * T), matHullDark);
    ceil.position.y = y0 + h - 0.04; g.add(ceil);
    const ifloor = new THREE.Mesh(new THREE.BoxGeometry(len - 2 * T, 0.03, w - 2 * T), trackMat(new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.7, metalness: 0.4 })));
    ifloor.position.y = 0.105; ifloor.receiveShadow = true; g.add(ifloor);
    for (let i = 0; i < Math.floor(len / 4); i++) {
      const cx = -len / 2 + 2.0 + i * 4.0;
      if (Math.abs(cx) < 1.6) continue;
      const bunk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.45, 0.9), matOrange); bunk.position.set(cx, 0.35, -w / 2 + T + 0.5); g.add(bunk);
      const bunk2 = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.9), matHullDark); bunk2.position.set(cx, 1.35, -w / 2 + T + 0.5); g.add(bunk2);
    }
    const consoleM = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 0.6), matHullDark); consoleM.position.set(len / 2 - T - 0.4, 0.62, 0.6); g.add(consoleM);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.6), matCyan); screen.position.set(len / 2 - T - 0.72, 1.35, 0.6); screen.rotation.y = -Math.PI / 2; g.add(screen);
    for (const sx of [-len * 0.25, len * 0.25]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(len * 0.32, 0.05, 0.18), trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 2.4 })));
      strip.position.set(sx, y0 + h - 0.12, 0); g.add(strip);
    }
    const inLight = new THREE.PointLight(0xffe2b8, 14, Math.max(len, 8) * 1.3, 1.5); inLight.position.set(0, y0 + h - 0.5, 0); g.add(inLight);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, len, 20, 1, false, 0, Math.PI), matHull);
    roof.rotation.z = Math.PI / 2; roof.position.y = h + 0.6; g.add(roof);
    for (const sx of [-len / 2 + 0.8, len / 2 - 0.8]) for (const sz of [-w / 2 + 0.5, w / 2 - 0.5]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.7, 0.35), matHullDark); leg.position.set(sx, 0.3, sz); g.add(leg);
    }
    const nWin = Math.max(2, Math.floor(len / 2.2));
    for (let f = 0; f < floors; f++) for (let i = 0; i < nWin; i++) {
      const wx = -len / 2 + (i + 0.5) * (len / nWin);
      for (const sz of [-w / 2 - 0.03, w / 2 + 0.03]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.9), matWindow);
        if (sz > 0 && f === 0 && Math.abs(wx) < 2.2) continue; // doorway
        win.position.set(wx, 2.5 + f * 3.4, sz);
        win.rotation.y = sz > 0 ? 0 : Math.PI; g.add(win);
      }
    }
    {
      const st = (sx, sz, px, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.35, sz), matOrange); m.position.set(px, 0.95, pz); g.add(m); };
      st(len + 0.05, 0.06, 0, -w / 2 - 0.02);
      st(0.06, w + 0.05, -len / 2 - 0.02, 0); st(0.06, w + 0.05, len / 2 + 0.02, 0);
      const sl = (len - 2.6) / 2;
      st(sl, 0.06, -(1.3 + sl / 2), w / 2 + 0.02); st(sl, 0.06, 1.3 + sl / 2, w / 2 + 0.02);
    }
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(len * 0.9, 0.08, 0.08), matCyan);
    beacon.position.set(0, h + 0.62, w / 2 + 0.02); g.add(beacon);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), matBeacon);
    top.position.set(0, h + w / 2 + 0.75, 0); g.add(top);
    blinkers.push({ obj: top, phase: x * 0.3, kind: 'blink' });
    g.rotation.y = rotY;
    placeOnGround(g, x, z, 0.1);
    return g;
  }
  makeModule(20, -4, 14, Math.PI / 2, 2);
  makeModule(31, 8, 10, Math.PI / 2, 1);
  makeModule(-8, -40, 16, 0.15, 1);
  makeModule(10, -42, 12, -0.2, 2);
  makeModule(-38, 8, 11, Math.PI / 2 + 0.3, 1);
  makeModule(36, -14, 9, 0.4, 1);
  {
    const tg = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 12, 16), matHull);
    tube.rotation.x = Math.PI / 2; tube.position.set(25.5, 2.2, 2);
    tg.add(tube);
    colony.add(tg);
  }

  // solar arrays
  function makeSolarArray(x, z, rotY, rows = 2, cols = 4) {
    const g = new THREE.Group();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const px = (c - (cols - 1) / 2) * 3.6, pz = (r - (rows - 1) / 2) * 3.4;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.05, 2.1), matHullDark);
      frame.position.set(px, 1.55, pz); frame.rotation.x = -0.45; g.add(frame);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 2.0), matSolar);
      panel.position.set(px, 1.6, pz); panel.rotation.x = -0.45; g.add(panel);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), matHullDark);
      post.position.set(px, 0.8, pz); g.add(post);
    }
    g.rotation.y = rotY;
    placeOnGround(g, x, z, 0.05);
  }
  makeSolarArray(-34, 30, 0.3);
  makeSolarArray(-18, 38, 0.3);
  makeSolarArray(30, 32, -0.25, 2, 3);

  // comms antenna tower
  {
    const g = new THREE.Group();
    const H = 18;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, H, 6), matHullDark);
      leg.position.set(Math.cos(a) * 1.1, H / 2, Math.sin(a) * 1.1);
      g.add(leg);
    }
    for (let y = 2; y < H; y += 2.5) {
      const brace = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 4, 3), matHullDark);
      brace.rotation.x = Math.PI / 2; brace.position.y = y; g.add(brace);
    }
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 12, 0, Math.PI * 2, 0, Math.PI / 3.2), trackMat(new THREE.MeshStandardMaterial({ color: 0xf0ece4, roughness: 0.4, metalness: 0.3, side: THREE.DoubleSide })));
    dish.position.set(0, H - 1, 0); dish.rotation.x = Math.PI * 0.72; dish.rotation.z = 0.4; g.add(dish);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4, 6), matHull); mast.position.y = H + 2; g.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 10), matBeacon); beacon.position.y = H + 4; g.add(beacon);
    blinkers.push({ obj: beacon, phase: 0, kind: 'blink' });
    placeOnGround(g, 42, 16, 0.05);
  }

  // rovers + crates
  function makeRover(x, z, rotY) {
    const g = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 3.2), matHull); chassis.position.y = 1.0; g.add(chassis);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 1.4), matHullDark); deck.position.set(0, 1.55, -0.6); g.add(deck);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), matHullDark); mast.position.set(0, 2.2, 1.1); g.add(mast);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.3), matHull); head.position.set(0, 2.9, 1.1); g.add(head);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), matCyan); eye.position.set(0.15, 2.9, 1.27); g.add(eye);
    const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16);
    const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.9 }));
    for (const sx of [-1.3, 1.3]) for (const sz of [-1.1, 0, 1.1]) {
      const wh = new THREE.Mesh(wheelGeo, wheelMat);
      wh.rotation.z = Math.PI / 2; wh.position.set(sx, 0.5, sz); g.add(wh);
    }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.05, 1.6), matSolar); panel.position.set(0, 1.38, 0.6); g.add(panel);
    g.rotation.y = rotY;
    placeOnGround(g, x, z, 0.0);
  }
  makeRover(14, 30, 0.6);
  makeRover(-12, 30, -2.2);
  function makeCrates(x, z, n) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const s = 1.0 + hash2(i, x) * 0.5;
      const c = new THREE.Mesh(new THREE.BoxGeometry(s * 1.2, s, s), i % 2 ? matOrange : matHull);
      const lvl = i >= 3 ? 1 : 0;
      c.position.set((i % 3) * 1.5 - 1.5, s / 2 + lvl * 1.1, Math.floor(i / 3) % 2 * 1.4);
      c.rotation.y = hash2(i, z) * 0.4; g.add(c);
    }
    placeOnGround(g, x, z, 0.02);
  }
  makeCrates(8, 32, 5); makeCrates(-4, -20, 4); makeCrates(30, 20, 4); makeCrates(-30, -18, 3);

  // walkways
  function makeWalkway(x0, z0, x1, z1) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const segs = Math.max(2, Math.ceil(len / 1.5));
    const g = new THREE.Group();
    const mat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8d8780, roughness: 0.85 }));
    const ang = Math.atan2(x1 - x0, z1 - z0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.5), mat);
      slab.position.set(x, groundY(x, z) + 0.05, z);
      slab.rotation.y = ang;
      g.add(slab);
      if (i % 3 === 0) for (const s of [-1.3, 1.3]) {
        const nx = Math.cos(ang) * s, nz = -Math.sin(ang) * s;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), matCyan);
        l.position.set(x + nx, groundY(x + nx, z + nz) + 0.18, z + nz); g.add(l);
      }
    }
    colony.add(g);
  }
  makeWalkway(0, 25, -20, -1);
  makeWalkway(0, 25, 17, 0);
  makeWalkway(-20, -16, -18, -23);
  makeWalkway(17, -10, 22, -22);
  makeWalkway(0, 3, 0, -36);


  // ---------------------------------------------------------------- colony detail upgrade (10x)
  const colonySpinners = [];
  function makeCanvasTexture(w, h, draw, srgb = true) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  const hullAlbedo = makeCanvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#cfc8bb'; g.fillRect(0, 0, w, h);
    const cols = 4, rows = 6;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = x * (w / cols), py = y * (h / rows);
      const shade = 188 + ((x * 17 + y * 29) % 28);
      g.fillStyle = 'rgb(' + shade + ',' + (shade - 6) + ',' + (shade - 14) + ')';
      g.fillRect(px + 3, py + 3, w / cols - 6, h / rows - 6);
      g.strokeStyle = 'rgba(70,62,54,0.85)'; g.lineWidth = 2;
      g.strokeRect(px + 3, py + 3, w / cols - 6, h / rows - 6);
      g.fillStyle = '#6a6258';
      for (const [rx, ry] of [[10, 10], [w / cols - 12, 10], [10, h / rows - 12], [w / cols - 12, h / rows - 12], [w / cols / 2, 10], [w / cols / 2, h / rows - 12]]) {
        g.beginPath(); g.arc(px + rx, py + ry, 2.2, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#d9d2c6'; g.beginPath(); g.arc(px + rx - 0.6, py + ry - 0.6, 1.0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#6a6258';
      }
    }
    const rust = g.createLinearGradient(0, h * 0.55, 0, h);
    rust.addColorStop(0, 'rgba(140,62,28,0)');
    rust.addColorStop(0.55, 'rgba(150,68,30,0.38)');
    rust.addColorStop(1, 'rgba(112,46,22,0.72)');
    g.fillStyle = rust; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(90,70,55,0.25)';
    for (let i = 0; i < 40; i++) {
      g.beginPath();
      const x = (i * 97) % w, y = (i * 53) % h;
      g.moveTo(x, y); g.lineTo(x + 18 + (i % 7), y + ((i % 5) - 2));
      g.stroke();
    }
  });
  const hullBump = makeCanvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    const cols = 4, rows = 6;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = x * (w / cols), py = y * (h / rows);
      g.fillStyle = '#9a9a9a'; g.fillRect(px + 4, py + 4, w / cols - 8, h / rows - 8);
      g.strokeStyle = '#3a3a3a'; g.lineWidth = 3; g.strokeRect(px + 3, py + 3, w / cols - 6, h / rows - 6);
      g.fillStyle = '#d0d0d0';
      for (const [rx, ry] of [[10, 10], [w / cols - 12, 10], [10, h / rows - 12], [w / cols - 12, h / rows - 12]]) {
        g.beginPath(); g.arc(px + rx, py + ry, 2.4, 0, Math.PI * 2); g.fill();
      }
    }
  }, false);
  const hullRough = makeCanvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = i % 3 ? '#6e6e6e' : '#b0b0b0';
      g.fillRect((i * 37) % w, (i * 19) % h, 18, 8);
    }
    const dust = g.createLinearGradient(0, h * 0.6, 0, h);
    dust.addColorStop(0, 'rgba(180,180,180,0)');
    dust.addColorStop(1, 'rgba(210,210,210,0.8)');
    g.fillStyle = dust; g.fillRect(0, 0, w, h);
  }, false);
  hullAlbedo.repeat.set(2, 1.4);
  hullBump.repeat.set(2, 1.4);
  hullRough.repeat.set(2, 1.4);
  matHull.map = hullAlbedo; matHull.bumpMap = hullBump; matHull.bumpScale = 0.045; matHull.roughnessMap = hullRough; matHull.color.set(0xffffff); matHull.needsUpdate = true;
  matHullDark.map = hullAlbedo; matHullDark.bumpMap = hullBump; matHullDark.bumpScale = 0.03; matHullDark.needsUpdate = true;

  const hazardTex = makeCanvasTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#e0b000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#161616';
    for (let x = -h; x < w + h; x += 28) {
      g.beginPath(); g.moveTo(x, h); g.lineTo(x + 14, h); g.lineTo(x + 14 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill();
    }
  });
  const matHazard = trackMat(new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55, metalness: 0.15 }));
  const matSteel = trackMat(new THREE.MeshStandardMaterial({ color: 0xb7c0c6, roughness: 0.32, metalness: 0.82, map: hullAlbedo, bumpMap: hullBump, bumpScale: 0.02 }));
  const matWhiteTank = trackMat(new THREE.MeshStandardMaterial({ color: 0xe7e4dc, roughness: 0.38, metalness: 0.55, map: hullAlbedo, bumpMap: hullBump, bumpScale: 0.015 }));
  const matGlass = trackMat(new THREE.MeshPhysicalMaterial({ color: 0x8fd0ea, transparent: true, opacity: 0.38, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  const matPlant = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f8a32, roughness: 0.8 }));
  const matGrow = trackMat(new THREE.MeshStandardMaterial({ color: 0x221108, emissive: 0xffb14a, emissiveIntensity: 2.4 }));
  const matAmber = trackMat(new THREE.MeshStandardMaterial({ color: 0x221400, emissive: 0xffb000, emissiveIntensity: 2.8 }));
  const matFrame = trackMat(new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.45, metalness: 0.7 }));
  const matCable = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.85 }));
  const matTrack = trackMat(new THREE.MeshStandardMaterial({ color: 0x6a3a28, roughness: 1, transparent: true, opacity: 0.45 }));

  function signTexture(text, sub) {
    return makeCanvasTexture(512, 160, (g, w, h) => {
      g.fillStyle = '#1b242c'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d7c7a4'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#f3e6c4';
      g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, w / 2, sub ? h * 0.42 : h * 0.52);
      if (sub) { g.font = 'bold 28px sans-serif'; g.fillStyle = '#ffb15a'; g.fillText(sub, w / 2, h * 0.74); }
    });
  }
  function addSign(parent, text, sub, x, y, z, rotY, sw = 3.4, sh = 1.05) {
    const mat = trackMat(new THREE.MeshStandardMaterial({ map: signTexture(text, sub), roughness: 0.5, metalness: 0.2, emissive: 0x332211, emissiveIntensity: 0.25 }));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
    m.position.set(x, y, z); m.rotation.y = rotY;
    parent.add(m);
    return m;
  }
  function addFramedWindow(parent, x, y, z, rotY, ww = 1.15, hh = 0.85) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.22, hh + 0.22, 0.08), matFrame);
    frame.position.set(x, y, z); frame.rotation.y = rotY; parent.add(frame);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), matWindow);
    const nx = Math.sin(rotY) * 0.06, nz = Math.cos(rotY) * 0.06;
    glass.position.set(x + nx, y, z + nz); glass.rotation.y = rotY; parent.add(glass);
    const mull = new THREE.Mesh(new THREE.BoxGeometry(0.05, hh, 0.04), matFrame);
    mull.position.copy(glass.position); mull.rotation.y = rotY; parent.add(mull);
  }
  // Walk-through airlocks: heavy frame, lit threshold, cyan status lights and two auto-sliding door panels
  // that glide open when the player or an assassin comes within 4.5 m. (x, y, z) = centre of the threshold at floor level.
  const airlocks = [];
  const DOOR_OPEN_W = 2.5, DOOR_OPEN_H = 2.75;
  function addAirlock(parent, x, y, z, rotY, kind = 'module') {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY;
    parent.add(g);
    const W = DOOR_OPEN_W, H = DOOR_OPEN_H;
    // frame: two jambs + header
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.26, H + 0.26, 0.42), matFrame);
      jamb.position.set(sx * (W / 2 + 0.13), (H + 0.26) / 2, 0.08); g.add(jamb);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.06, H - 0.1, 0.04), matCyan);
      strip.position.set(sx * (W / 2 + 0.13), H / 2, 0.3); g.add(strip);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(W + 0.52, 0.3, 0.46), matFrame);
    header.position.set(0, H + 0.15, 0.08); g.add(header);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.06), matAmber);
    lamp.position.set(0, H + 0.15, 0.32); g.add(lamp);
    // lit threshold plate on the ground
    const thresh = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.04, 1.1), matHazard);
    thresh.position.set(0, 0.025, 0.25); g.add(thresh);
    const threshGlow = new THREE.Mesh(new THREE.BoxGeometry(W, 0.045, 0.08), matCyan);
    threshGlow.position.set(0, 0.03, 0.72); g.add(threshGlow);
    // sliding door panels (slide sideways into pockets behind the frame)
    const panels = [];
    for (const sx of [-1, 1]) {
      const panel = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(W / 2 + 0.04, H - 0.04, 0.1), matSteel);
      slab.position.y = (H - 0.04) / 2; panel.add(slab);
      for (let i = 0; i < 5; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(W / 2 - 0.12, 0.07, 0.05), matHullDark);
        rib.position.set(0, 0.35 + i * 0.5, 0.07); panel.add(rib);
      }
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.05, H - 0.1, 0.03), matCyan);
      edge.position.set(-sx * (W / 4 - 0.02), H / 2, 0.065); panel.add(edge);
      panel.position.set(sx * W / 4, 0, 0.12);
      g.add(panel);
      panels.push({ panel, sx, closedX: sx * W / 4 });
    }
    for (const sx of [-1, 1]) { // panel pockets
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(W / 2 + 0.1, H + 0.1, 0.2), matHullDark);
      pocket.position.set(sx * (W * 0.75 + 0.1), (H + 0.1) / 2, 0.1); g.add(pocket);
    }
    const porch = new THREE.PointLight(0x9fe8ff, 4, 6, 1.6); porch.position.set(0, H - 0.2, 1.0); g.add(porch);
    airlocks.push({ g, panels, open: 0, kind });
    return g;
  }
  function updateAirlocks(dt) {
    for (const d of airlocks) {
      d.g.updateMatrixWorld(true);
      const wp = new THREE.Vector3(); d.g.getWorldPosition(wp);
      let near = Math.hypot(player.pos.x - wp.x, player.pos.z - wp.z) < 4.5;
      if (!near) for (const a of aliens) { if (!a.dead && Math.hypot(a.pos.x - wp.x, a.pos.z - wp.z) < 4.0) { near = true; break; } }
      const target = near ? 1 : 0;
      d.open += (target - d.open) * Math.min(1, dt * 5.0);
      if (Math.abs(target - d.open) < 0.005) d.open = target;
      for (const p of d.panels) p.panel.position.x = p.closedX + p.sx * d.open * (DOOR_OPEN_W / 2 + 0.02);
    }
  }

  // retrofit frames, airlocks and signs onto existing modules by adding world-space detail groups
  function dressModule(x, z, len, rotY, floors, label) {
    const g = new THREE.Group();
    const w = 5.2, h = 3.4 * floors;
    const nWin = Math.max(2, Math.floor(len / 2.2));
    for (let f = 0; f < floors; f++) for (let i = 0; i < nWin; i++) {
      const wx = -len / 2 + (i + 0.5) * (len / nWin);
      for (const sz of [-1, 1]) { if (sz > 0 && f === 0 && Math.abs(wx) < 2.2) continue; addFramedWindow(g, wx, 2.5 + f * 3.4, sz * (w / 2 + 0.06), sz > 0 ? 0 : Math.PI, 1.25, 0.95); }
    }
    addAirlock(g, 0, 0.1, w / 2 + 0.02, 0, 'module');
    addSign(g, label, 'JEZERO BASE', 0, h + 0.15, w / 2 + 0.18, 0, Math.min(4.2, len * 0.42), 0.9);
    // rooftop HVAC + radiator
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 1.2), matSteel);
    hvac.position.set(-len * 0.22, h + 0.6 + w / 2 + 0.15, 0); g.add(hvac);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 1.1), matHullDark);
      fin.position.set(len * 0.18 + i * 0.16, h + 0.55 + w / 2, 0); g.add(fin);
    }
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.45, 10), matHullDark);
    vent.position.set(len * 0.05, h + 0.85 + w / 2, 0.6); g.add(vent);
    g.rotation.y = rotY;
    placeOnGround(g, x, z, 0.1);
  }
  dressModule(20, -4, 14, Math.PI / 2, 2, 'HAB-01');
  dressModule(31, 8, 10, Math.PI / 2, 1, 'HAB-02');
  dressModule(-8, -40, 16, 0.15, 1, 'HAB-03');
  dressModule(10, -42, 12, -0.2, 2, 'HAB-04');
  dressModule(-38, 8, 11, Math.PI / 2 + 0.3, 1, 'HAB-05');
  dressModule(36, -14, 9, 0.4, 1, 'HAB-06');

  // hydroponic racks inside domes
  function addHydroponics(x, z, radius) {
    const g = new THREE.Group();
    for (let row = 0; row < 3; row++) {
      const rz = (row - 1) * radius * 0.28;
      for (let lvl = 0; lvl < 3; lvl++) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.95, 0.08, 0.55), matHullDark);
        rack.position.set(0, 0.42 + lvl * 0.55, rz); g.add(rack);
        const plants = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.88, 0.28, 0.42), matPlant);
        plants.position.set(0, 0.61 + lvl * 0.55, rz); g.add(plants);
        const grow = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.9, 0.05, 0.12), matGrow);
        grow.position.set(0, 0.85 + lvl * 0.55, rz); g.add(grow);
      }
    }
    // Hollow airlock vestibule: side walls, roof, back wall with a passage into the dome, front wall with doorway.
    {
      const VW = 3.0, VH = 3.0, VD = 3.0, vz = radius + 1.0, vt = 0.16, fy = 0.15;
      const vw = (sx, sy, sz, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), matHull); m.position.set(px, py, pz); g.add(m); };
      vw(vt, VH, VD, -VW / 2 + vt / 2, fy + VH / 2, vz);
      vw(vt, VH, VD, VW / 2 - vt / 2, fy + VH / 2, vz);
      vw(VW, 0.16, VD, 0, fy + VH, vz);
      const dw = 2.3, dh = 2.65, sw = (VW - dw) / 2;
      for (const face of [-1, 1]) {
        const fz = vz + face * (VD / 2 - vt / 2);
        vw(sw, VH, vt, -(dw / 2 + sw / 2), fy + VH / 2, fz);
        vw(sw, VH, vt, (dw / 2 + sw / 2), fy + VH / 2, fz);
        vw(dw, VH - dh, vt, 0, fy + dh + (VH - dh) / 2, fz);
      }
      const vf = new THREE.Mesh(new THREE.BoxGeometry(VW - 2 * vt, 0.03, VD), trackMat(new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.7, metalness: 0.4 })));
      vf.position.set(0, fy + 0.012, vz); g.add(vf);
      const vl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, VD * 0.6), matCyan); vl.position.set(0, fy + VH - 0.12, vz); g.add(vl);
    }
    addAirlock(g, 0, 0.15, radius + 2.5, 0, 'dome');
    addSign(g, 'JEZERO BASE', 'BIO-DOME', 0, 3.15, radius + 2.4, 0, 2.6, 0.7);
    // extra structural ribs
    const ribMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd5dde3, roughness: 0.35, metalness: 0.75 }));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.015, 0.055, 5, 18, Math.PI / 2), ribMat);
      rib.rotation.y = a; rib.rotation.z = Math.PI / 2; rib.position.y = 1.0;
      g.add(rib);
    }
    for (let k = 1; k <= 3; k++) {
      const rr = radius * Math.cos((k / 4) * Math.PI / 2);
      const yy = 1.0 + radius * Math.sin((k / 4) * Math.PI / 2);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Math.max(0.4, rr), 0.045, 5, 28), ribMat);
      ring.rotation.x = Math.PI / 2; ring.position.y = yy; g.add(ring);
    }
    placeOnGround(g, x, z, 0.15);
  }
  addHydroponics(-26, -8, 9);
  addHydroponics(-20, -28, 7);
  addHydroponics(24, -26, 6);

  // Command & Flight Control Tower
  {
    const g = new THREE.Group();
    {
      // Ground floor is hollow with a doorway on +Z; the upper shaft stays solid above the ceiling.
      const S = 6.2, T = 0.2, GH = 3.3, y0 = 0.08, dw = 2.6, dh = 2.8;
      const cw = (sx, sy, sz, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), matHull); m.position.set(px, py, pz); g.add(m); };
      cw(S, GH, T, 0, y0 + GH / 2, -S / 2 + T / 2);
      cw(T, GH, S, -S / 2 + T / 2, y0 + GH / 2, 0);
      cw(T, GH, S, S / 2 - T / 2, y0 + GH / 2, 0);
      const sw = (S - dw) / 2;
      cw(sw, GH, T, -(dw / 2 + sw / 2), y0 + GH / 2, S / 2 - T / 2);
      cw(sw, GH, T, (dw / 2 + sw / 2), y0 + GH / 2, S / 2 - T / 2);
      cw(dw, GH - dh, T, 0, y0 + dh + (GH - dh) / 2, S / 2 - T / 2);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(S, 14.65 - GH, S), matHull);
      upper.position.y = y0 + GH + (14.65 - GH) / 2; g.add(upper);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(S - 2 * T, 0.03, S - 2 * T), trackMat(new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.7, metalness: 0.4 })));
      fl.position.y = 0.095; g.add(fl);
      for (const sx of [-1.8, 1.8]) { const con = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.7), matHullDark); con.position.set(sx, 0.58, -S / 2 + T + 0.45); g.add(con);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), matCyan); scr.position.set(sx, 1.45, -S / 2 + T + 0.82); g.add(scr); }
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.05, 0.2), trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d8, emissiveIntensity: 2.4 })));
      lamp.position.set(0, y0 + GH - 0.12, 0); g.add(lamp);
      const il = new THREE.PointLight(0xffe2b8, 12, 9, 1.5); il.position.set(0, y0 + GH - 0.5, 0); g.add(il);
    }
    for (let f = 0; f < 4; f++) for (const side of [0, 1, 2, 3]) {
      const rot = side * Math.PI / 2;
      const dist = 3.16;
      addFramedWindow(g, Math.sin(rot) * dist, 2.4 + f * 2.6, Math.cos(rot) * dist, rot, 1.3, 1.0);
    }
    const obs = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.6, 3.2, 8), matGlass);
    obs.position.y = 16.2; g.add(obs);
    const obsFrame = new THREE.Mesh(new THREE.CylinderGeometry(4.55, 3.75, 0.22, 8), matSteel);
    obsFrame.position.y = 17.7; g.add(obsFrame);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 4.5, 0.45, 8), matHullDark);
    roof.position.y = 18.0; g.add(roof);
    addAirlock(g, 0, 0.08, 3.12, 0, 'command');
    addSign(g, 'COMMAND', 'FLIGHT CONTROL', 0, 5.6, 3.25, 0, 4.4, 1.2);
    const dishPivot = new THREE.Group();
    dishPivot.position.y = 18.3;
    const dish = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), matWhiteTank);
    dish.rotation.x = Math.PI * 0.62; dishPivot.add(dish);
    const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), matHullDark);
    feed.position.set(0, 0.7, 0.8); feed.rotation.x = 0.7; dishPivot.add(feed);
    g.add(dishPivot);
    colonySpinners.push(dishPivot);
    for (const sx of [-1.6, 1.6]) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 4.2, 6), matSteel);
      ant.position.set(sx, 20.2, -1.2); g.add(ant);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), sx < 0 ? matBeacon : matAmber);
      tip.position.set(sx, 22.3, -1.2); g.add(tip);
      blinkers.push({ obj: tip, phase: sx, kind: 'blink' });
    }
    placeOnGround(g, 2, -18, 0.08);
  }

  // Cryogenic tank farm
  {
    const g = new THREE.Group();
    const tanks = [
      { x: -3.2, z: 0, r: 1.7, h: 6.2, label: 'O2' },
      { x: 0.4, z: 0.2, r: 1.5, h: 5.4, label: 'CH4' },
      { x: 3.6, z: -0.2, r: 1.6, h: 6.6, label: 'O2' },
    ];
    for (const t of tanks) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, t.h, 20), matWhiteTank);
      body.position.set(t.x, t.h / 2 + 0.4, t.z); g.add(body);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(t.r, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), matSteel);
      cap.position.set(t.x, t.h + 0.4, t.z); g.add(cap);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(t.r + 0.04, t.r + 0.04, 0.35, 20), matHazard);
      band.position.set(t.x, 1.5, t.z); g.add(band);
      addSign(g, t.label, 'CRYO', t.x, t.h * 0.55, t.z + t.r + 0.05, 0, 1.5, 0.55);
    }
    const horiz = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 7.2, 18), matWhiteTank);
    horiz.rotation.z = Math.PI / 2; horiz.position.set(0.2, 1.6, 4.2); g.add(horiz);
    for (const sx of [-3.2, 3.4]) {
      const end = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), matSteel);
      end.position.set(sx, 1.6, 4.2); g.add(end);
    }
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(1.8, 18, 14), matWhiteTank);
    sphere.position.set(-0.2, 2.3, -4.0); g.add(sphere);
    const pipeMat = matSteel;
    for (let i = 0; i < 3; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 8.2, 8), pipeMat);
      pipe.rotation.z = Math.PI / 2; pipe.position.set(0.1, 2.2 + i * 0.45, 2.1); g.add(pipe);
    }
    const manifold = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.8), matHullDark);
    manifold.position.set(5.4, 1.3, 2.0); g.add(manifold);
    // catwalk
    const walk = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.1, 1.1), matHullDark);
    walk.position.set(0.2, 3.6, 2.15); g.add(walk);
    for (const sx of [-4.2, 4.4]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), matSteel);
      leg.position.set(sx, 1.8, 2.15); g.add(leg);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.06, 0.06), matOrange);
    rail.position.set(0.2, 4.4, 2.65); g.add(rail);
    addSign(g, 'REACTOR', 'TANK FARM', 0.2, 4.8, 4.3, 0, 3.2, 0.8);
    placeOnGround(g, -46, -6, 0.05);
  }

  // elevated sky-tubes
  function skyTube(x0, z0, x1, z1, yLift = 3.4) {
    const g = new THREE.Group();
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(x1 - x0, z1 - z0);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    const base = (groundY(x0, z0) + groundY(x1, z1)) / 2;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, len, 14, 1, true), matGlass);
    tube.rotation.x = Math.PI / 2; tube.rotation.y = ang;
    // cylinder axis is Y; rotate to align with direction
    tube.rotation.set(Math.PI / 2, 0, -ang);
    tube.position.set(mx, base + yLift, mz);
    g.add(tube);
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.22, len, 10, 1, true), trackMat(new THREE.MeshStandardMaterial({ color: 0xdde3e6, roughness: 0.4, metalness: 0.6, wireframe: true, transparent: true, opacity: 0.7 })));
    shell.rotation.copy(tube.rotation); shell.position.copy(tube.position); g.add(shell);
    const nLegs = Math.max(2, Math.round(len / 5));
    for (let i = 0; i <= nLegs; i++) {
      const t = i / nLegs;
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      const gy = groundY(x, z);
      const legH = (base + yLift - 1.1) - gy;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, Math.max(0.6, legH), 6), matSteel);
      leg.position.set(x, gy + legH / 2, z); leg.userData.skyLeg = [x, z]; g.add(leg);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.7), matHullDark);
      foot.position.set(x, gy + 0.08, z); foot.userData.skyLeg = [x, z]; g.add(foot);
    }
    colony.add(g);
  }
  skyTube(-26, -8, 2, -18, 3.6);
  skyTube(2, -18, 24, -26, 3.6);
  skyTube(-20, -28, -8, -40, 3.3);
  skyTube(20, -4, 2, -18, 3.8);
  skyTube(24, -26, 10, -42, 3.3);

  // extra solar arrays with trusses
  function detailedSolar(x, z, rotY) {
    const g = new THREE.Group();
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) {
      const px = (c - 2) * 3.3, pz = (r - 1) * 3.1;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.07, 1.9), matSolar);
      panel.position.set(px, 1.85, pz); panel.rotation.x = -0.5; g.add(panel);
      for (let k = 0; k < 4; k++) {
        const cell = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 1.8), matCyan);
        cell.position.set(px - 1.1 + k * 0.7, 1.92, pz); cell.rotation.x = -0.5; g.add(cell);
      }
      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.08), matSteel);
      truss.position.set(px, 0.85, pz); g.add(truss);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.1, 0.1), matSteel);
    beam.position.set(0, 1.15, 0); g.add(beam);
    g.rotation.y = rotY;
    placeOnGround(g, x, z, 0.04);
  }
  detailedSolar(46, 28, -0.4);
  detailedSolar(-48, 26, 0.35);

  // landing pad upgrade
  {
    const g = new THREE.Group();
    // blast deflectors
    for (const side of [-1, 1]) {
      const def = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.3, 6.5), matSteel);
      def.position.set(side * 7.4, 0.9, -2.2); def.rotation.z = side * -0.35; g.add(def);
      const haz = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 0.35), matHazard);
      haz.position.set(side * 7.15, 1.15, -2.2); haz.rotation.y = side * Math.PI / 2; g.add(haz);
    }
    // floodlight towers
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2;
      const x = Math.cos(a) * (PAD.r + 3.2), z = Math.sin(a) * (PAD.r + 3.2);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.2, 8), matSteel);
      pole.position.set(x, 3.6, z); g.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.45, 0.5), matPadLight);
      head.position.set(x, 7.2, z); head.lookAt(0, 1, 0); g.add(head);
      const pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialSprite('rgba(255,214,150,0.55)', 'rgba(255,170,80,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      pool.scale.set(10, 6, 1); pool.position.set(x * 0.45, 0.6, z * 0.45); g.add(pool);
    }
    // service gantry / crane
    const crane = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.45, 9, 0.45), matOrange);
    mast.position.y = 4.5; crane.add(mast);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.32, 0.32), matOrange);
    boom.position.set(3.4, 8.6, 0); crane.add(boom);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.2, 5), matCable);
    cable.position.set(6.6, 6.9, 0); crane.add(cable);
    const hook = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.35), matHullDark);
    hook.position.set(6.6, 5.2, 0); crane.add(hook);
    crane.position.set(PAD.r + 5.5, 0, -6); g.add(crane);
    // painted markings
    const mark = new THREE.Mesh(new THREE.RingGeometry(6.4, 6.7, 48), trackMat(new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 })));
    mark.rotation.x = -Math.PI / 2; mark.position.y = 0.53; g.add(mark);
    addSign(g, 'PAD 01', 'JEZERO BASE', 9.2, 1.4, PAD.r + 0.4, 0.4, 3.0, 0.8);
    const beaconRing = new THREE.Mesh(new THREE.TorusGeometry(PAD.r - 0.4, 0.08, 6, 48), matAmber);
    beaconRing.rotation.x = Math.PI / 2; beaconRing.position.y = 0.62; g.add(beaconRing);
    blinkers.push({ obj: beaconRing, phase: 1.2, kind: 'blink' });
    placeOnGround(g, PAD.x, PAD.z, 0.1);
  }

  // parked detailed rovers
  function detailedRover(x, z, rotY) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 3.6), matHull);
    body.position.y = 1.25; g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.9, 1.6), matGlass);
    cabin.position.set(0, 2.15, 0.7); g.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 1.7), matHullDark);
    roof.position.set(0, 2.62, 0.7); g.add(roof);
    for (const sx of [-0.7, 0.7]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), matPadLight);
      lamp.position.set(sx, 1.35, 1.85); g.add(lamp);
    }
    const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.42, 14);
    const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x242424, roughness: 0.92 }));
    for (const sx of [-1.45, 1.45]) for (const sz of [-1.2, 0, 1.2]) {
      const wh = new THREE.Mesh(wheelGeo, wheelMat);
      wh.rotation.z = Math.PI / 2; wh.position.set(sx, 0.55, sz); g.add(wh);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.46, 8), matSteel);
      hub.rotation.z = Math.PI / 2; hub.position.set(sx, 0.55, sz); g.add(hub);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 6), matSteel);
    mast.position.set(0, 3.2, -0.8); g.add(mast);
    const cam = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.28), matHullDark);
    cam.position.set(0, 3.95, -0.8); g.add(cam);
    g.rotation.y = rotY;
    placeOnGround(g, x, z, 0.0);
  }
  detailedRover(-16, 22, 0.6);
  detailedRover(15, 24, -0.8);
  detailedRover(18, 8, 1.2);

  // cargo pallets, crates, cables
  {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 1.3), matHullDark);
      pallet.position.set((i % 3) * 1.9, 0.08, Math.floor(i / 3) * 1.6); g.add(pallet);
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 1.05), i % 2 ? matOrange : matHull);
      crate.position.set((i % 3) * 1.9, 0.6, Math.floor(i / 3) * 1.6); g.add(crate);
    }
    const cable = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 6, 16), matCable);
    cable.rotation.x = Math.PI / 2; cable.position.set(5.2, 0.12, 0.6); g.add(cable);
    placeOnGround(g, -14, 28, 0.02);
  }

  // jagged rocks near colony, dust tracks, light pools
  {
    const rockMat2 = trackMat(new THREE.MeshStandardMaterial({ color: 0x8a4a32, roughness: 0.95, metalness: 0.02 }));
    for (let i = 0; i < 28; i++) {
      const ang = hash2(i, 2.2) * Math.PI * 2;
      const rr = 18 + hash2(i, 4.4) * 36;
      const x = Math.cos(ang) * rr, z = Math.sin(ang) * rr - 4;
      if (Math.hypot(x - PAD.x, z - PAD.z) < 14) continue;
      const geo = new THREE.IcosahedronGeometry(0.6 + hash2(i, 8) * 1.3, 0);
      const pos = geo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const j = 0.75 + hash2(i * 13 + v, 1.7) * 0.5;
        pos.setXYZ(v, pos.getX(v) * j, pos.getY(v) * (0.6 + hash2(v, i) * 0.5), pos.getZ(v) * j);
      }
      geo.computeVertexNormals();
      const rock = new THREE.Mesh(geo, rockMat2);
      rock.position.set(x, groundY(x, z) + 0.15, z);
      rock.rotation.set(hash2(i, 1) , hash2(i, 3) * 6, hash2(i, 5));
      colony.add(rock);
    }
    for (let i = 0; i < 8; i++) {
      const track = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 10 + i), matTrack);
      track.rotation.x = -Math.PI / 2;
      const x = -10 + i * 2.6, z = 30;
      track.position.set(x, groundY(x, z) + 0.04, z);
      track.rotation.z = 0.15;
      colony.add(track);
    }
    const pools = [[-26, -8], [-20, -28], [24, -26], [2, -18], [20, -4], [-46, -6], [10, -42]];
    for (const [x, z] of pools) {
      const pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialSprite('rgba(255,186,110,0.42)', 'rgba(255,140,70,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      pool.scale.set(16, 8, 1);
      pool.position.set(x, groundY(x, z) + 0.4, z);
      colony.add(pool);
    }
  }


  // ---------------------------------------------------------------- cryogenic bleed-off vapour
  const cryoTex = makeRadialSprite('rgba(236,248,255,0.95)', 'rgba(170,214,240,0)');
  const cryoPlumes = [];
  function addCryoVent(x, y, z, count, rise, drift, scale) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 8), matSteel);
    stack.position.set(x, y - 0.7, z);
    colony.add(stack);
    const valve = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), matSteel);
    valve.position.set(x, y + 0.15, z);
    colony.add(valve);
    for (let i = 0; i < count; i++) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({
        map: cryoTex, transparent: true, depthWrite: false, opacity: 0.0,
        blending: THREE.NormalBlending, color: 0xeaf7ff,
      }));
      spr.renderOrder = 4;
      colony.add(spr);
      cryoPlumes.push({ spr, ox: x, oy: y + 0.25, oz: z, phase: i / count, rise, drift, scale, followShip: false });
    }
  }
  // tank farm vents (farm origin -46, -6)
  addCryoVent(-49.2, groundY(-49.2, -6) + 8.4, -6.0, 16, 3.4, 1.6, 2.4);
  addCryoVent(-45.6, groundY(-45.6, -5.8) + 7.6, -5.8, 14, 3.0, 1.4, 2.1);
  addCryoVent(-42.4, groundY(-42.4, -6.2) + 8.8, -6.2, 16, 3.6, 1.8, 2.5);
  addCryoVent(-45.8, groundY(-45.8, -1.8) + 3.6, -1.8, 12, 2.6, 1.5, 2.0);
  // pad fuel umbilical, behind the pad so it reads in the assassin clip background
  addCryoVent(6.4, groundY(6.4, 6.5) + 1.5, 6.5, 18, 3.2, 2.2, 2.6);
  addCryoVent(-5.8, groundY(-5.8, 7.2) + 1.4, 7.2, 14, 2.8, 1.8, 2.2);
  addCryoVent(1.2, groundY(1.2, 4.2) + 1.8, 4.2, 18, 3.4, 1.3, 3.0);
  addCryoVent(-2.4, groundY(-2.4, 3.6) + 1.6, 3.6, 14, 3.0, 1.1, 2.6);
  // lander side vents, tracked to the parked ship
  for (let i = 0; i < 16; i++) {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cryoTex, transparent: true, depthWrite: false, opacity: 0,
      blending: THREE.NormalBlending, color: 0xf2fbff,
    }));
    spr.renderOrder = 4;
    scene.add(spr);
    cryoPlumes.push({ spr, ox: 0, oy: 0, oz: 0, phase: i / 16, rise: 2.8, drift: 1.7, scale: 2.3, followShip: true, side: i % 2 ? 1 : -1 });
  }
  function updateCryo() {
    const t = state.time;
    for (const p of cryoPlumes) {
      let ox = p.ox, oy = p.oy, oz = p.oz;
      if (p.followShip) {
        ox = descentShip.position.x + p.side * 1.7;
        oy = descentShip.position.y + 2.4;
        oz = descentShip.position.z + 0.4;
        p.spr.visible = descentShip.visible;
      }
      const u = (p.phase + t * 0.22) % 1;
      const wobble = Math.sin(t * 1.7 + p.phase * 12.0) * 0.35;
      p.spr.position.set(
        ox + p.drift * u * 1.8 + wobble,
        oy + p.rise * u,
        oz + Math.sin(t * 0.9 + p.phase * 8.0) * 0.45 + u * 0.6
      );
      const fade = Math.sin(u * Math.PI);
      p.spr.material.opacity = 0.38 + 0.58 * fade;
      const sc = p.scale * (0.85 + u * 2.3);
      p.spr.scale.set(sc * 1.15, sc * 0.85, 1);
    }
  }

  const colonySprites = [];
  colony.traverse((o) => { if (o.isSprite) colonySprites.push(o); });
  function setColonyOpacity(a) {
    for (const { m, base } of colonyFadeMats) m.opacity = base * a;
    for (const s of colonySprites) s.material.opacity = a;
    colony.visible = a > 0.01;
  }

  // ---------------------------------------------------------------- dust
  const dustTex = makeRadialSprite('rgba(214,140,96,0.85)', 'rgba(190,110,70,0)');
  const dust = [];
  function spawnDust(x, y, z, count, spread = 1.0, up = 1.0, size = 1.0) {
    for (let i = 0; i < count; i++) {
      let d = dust.find((p) => !p.alive);
      if (!d) {
        if (dust.length > 420) return;
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false, opacity: 0 }));
        scene.add(s);
        d = { sprite: s, alive: false, vel: new THREE.Vector3(), life: 0, maxLife: 1, size: 1 };
        dust.push(d);
      }
      d.alive = true; d.life = 0; d.maxLife = 1.2 + Math.random() * 1.4; d.size = size * (0.6 + Math.random() * 0.8);
      d.sprite.position.set(x + (Math.random() - 0.5) * spread, y + 0.1, z + (Math.random() - 0.5) * spread);
      const a = Math.random() * Math.PI * 2, sp = (0.6 + Math.random() * 1.8) * spread;
      d.vel.set(Math.cos(a) * sp, (0.6 + Math.random() * 1.2) * up, Math.sin(a) * sp);
      d.sprite.visible = true;
    }
  }
  function updateDust(dt) {
    for (const d of dust) {
      if (!d.alive) continue;
      d.life += dt;
      if (d.life >= d.maxLife) { d.alive = false; d.sprite.visible = false; continue; }
      d.vel.y -= MARS_GRAVITY * 0.12 * dt;
      d.vel.multiplyScalar(1 - 0.8 * dt);
      d.sprite.position.addScaledVector(d.vel, dt);
      const t = d.life / d.maxLife;
      d.sprite.material.opacity = 0.55 * (1 - t);
      const s = d.size * (0.6 + t * 2.2);
      d.sprite.scale.set(s, s, 1);
    }
  }

  // ---------------------------------------------------------------- player
  const player = {
    pos: new THREE.Vector3(0, 0, 24), vel: new THREE.Vector3(), onGround: true,
    stepTimer: 0, dodgeTimer: 0, dodgeCooldown: 0, fireCooldown: 0, invuln: 0,
    group: new THREE.Group(), legs: [],
  };
  {
    const suit = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.6 });
    const accent = new THREE.MeshStandardMaterial({ color: 0xd0662a, roughness: 0.5 });
    const visor = new THREE.MeshStandardMaterial({ color: 0x1b2530, roughness: 0.1, metalness: 0.9, emissive: 0x224466, emissiveIntensity: 0.4 });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.5, 4, 12), suit); torso.position.y = 1.2; player.group.add(torso);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.12), accent); chest.position.set(0, 1.3, 0.28); player.group.add(chest);
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.25), accent); pack.position.set(0, 1.3, -0.34); player.group.add(pack);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), suit); helmet.position.y = 1.78; player.group.add(helmet);
    const vis = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI), visor); vis.position.set(0, 1.78, 0.06); vis.rotation.y = -Math.PI / 2; vis.scale.set(1, 0.8, 1); player.group.add(vis);
    for (const sx of [-0.15, 0.15]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.62, 3, 8), suit); leg.position.set(sx, 0.45, 0); player.group.add(leg); player.legs.push(leg);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.45, 3, 8), suit); arm.position.set(sx * 2.7, 1.2, 0.05); arm.rotation.x = -0.9; player.group.add(arm);
    }
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.7), new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 0.8, roughness: 0.3 }));
    gun.position.set(0.22, 1.25, 0.45); player.group.add(gun);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x44ddff, emissiveIntensity: 2 }));
    muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0.22, 1.25, 0.82); player.group.add(muzzle);
  }
  player.fallbackMeshes = [...player.group.children];
  for (const c of player.fallbackMeshes) c.visible = false; // capsule astronaut is fallback only (shown if the android GLB fails)
  player.avatar = 'loading';
  player.android = null;
  scene.add(player.group);


  // ---------------------------------------------------------------- big heavy plasma rifle for the titanium android
  const rifle = { group: new THREE.Group(), muzzle: new THREE.Object3D(), flash: null, flashLight: null, laser: null, laserDot: null, flashTimer: 0, attached: false, shotsFromMuzzle: 0, lastShot: null };
  rifle.group.name = 'mars-plasma-rifle';
  {
    const g = rifle.group;
    const gunMetal = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.32, metalness: 0.92 });
    const titanium = new THREE.MeshStandardMaterial({ color: 0xb9c0c6, roughness: 0.28, metalness: 0.95 });
    const darkPoly = new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.75, metalness: 0.25 });
    const cyanGlow = new THREE.MeshStandardMaterial({ color: 0x06222c, emissive: 0x3fe0ff, emissiveIntensity: 3.2, roughness: 0.25 });
    const amberGlow = new THREE.MeshStandardMaterial({ color: 0x221400, emissive: 0xffa52a, emissiveIntensity: 2.4 });
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
    // rifle is modelled along +Z (barrel forward), grip near origin
    add(new THREE.BoxGeometry(0.20, 0.26, 0.95), gunMetal, 0, 0.06, 0.18);                 // receiver
    add(new THREE.BoxGeometry(0.22, 0.08, 0.9), titanium, 0, 0.21, 0.2);                   // top spine
    add(new THREE.BoxGeometry(0.215, 0.05, 0.7), darkPoly, 0, -0.09, 0.2);                 // lower receiver
    add(new THREE.BoxGeometry(0.012, 0.07, 0.62), cyanGlow, 0.105, 0.07, 0.2);             // side energy channel
    add(new THREE.BoxGeometry(0.012, 0.07, 0.62), cyanGlow, -0.105, 0.07, 0.2);
    // stock
    add(new THREE.BoxGeometry(0.14, 0.22, 0.42), darkPoly, 0, 0.04, -0.48);
    add(new THREE.BoxGeometry(0.16, 0.28, 0.07), gunMetal, 0, 0.02, -0.71);                // butt pad
    add(new THREE.BoxGeometry(0.06, 0.05, 0.36), titanium, 0, 0.17, -0.46);                // cheek rest
    // pistol grip + trigger guard
    add(new THREE.BoxGeometry(0.09, 0.26, 0.12), darkPoly, 0, -0.2, -0.12, 0.32);
    add(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI), gunMetal, 0, -0.13, 0.02, Math.PI / 2, 0, Math.PI);
    // fore grip
    add(new THREE.BoxGeometry(0.08, 0.22, 0.1), darkPoly, 0, -0.2, 0.62, -0.15);
    // long barrel shroud
    add(new THREE.CylinderGeometry(0.085, 0.095, 0.95, 12), gunMetal, 0, 0.08, 1.1, Math.PI / 2);
    for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(0.2, 0.025, 0.05), darkPoly, 0, 0.08, 0.78 + i * 0.14);  // shroud vents
    // glowing cyan energy coils around the barrel
    for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.115, 0.026, 8, 18), cyanGlow, 0, 0.08, 0.8 + i * 0.15);
    add(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), titanium, 0, 0.08, 1.12, Math.PI / 2);  // inner barrel
    // muzzle brake
    add(new THREE.CylinderGeometry(0.11, 0.1, 0.2, 12), titanium, 0, 0.08, 1.64, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), cyanGlow, 0, 0.08, 1.745, Math.PI / 2);
    // optic rail + scope
    add(new THREE.BoxGeometry(0.07, 0.04, 0.62), darkPoly, 0, 0.27, 0.18);
    add(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 12), gunMetal, 0, 0.36, 0.16, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), cyanGlow, 0, 0.36, 0.35, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.075, 0.065, 0.06, 12), titanium, 0, 0.36, -0.03, Math.PI / 2);
    // power cell
    add(new THREE.BoxGeometry(0.14, 0.2, 0.22), titanium, 0, -0.2, 0.3);
    add(new THREE.BoxGeometry(0.145, 0.04, 0.16), amberGlow, 0, -0.2, 0.3);
    rifle.muzzle.position.set(0, 0.08, 1.78);
    g.add(rifle.muzzle);
    rifle.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialSprite('rgba(220,252,255,1)', 'rgba(40,190,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    rifle.flash.scale.set(1.6, 1.6, 1); rifle.flash.position.copy(rifle.muzzle.position); g.add(rifle.flash);
    const star = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.22), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    star.position.copy(rifle.muzzle.position); rifle.flash.add(star); rifle.flashStar = star;
    rifle.flashLight = new THREE.PointLight(0x66e8ff, 0, 9, 1.6); rifle.flashLight.position.copy(rifle.muzzle.position); g.add(rifle.flashLight);
    g.scale.setScalar(1.0);
    g.visible = false;
    scene.add(g);
    // faint cyan targeting laser from the muzzle along the aim line
    const laserGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]);
    rifle.laser = new THREE.Line(laserGeo, new THREE.LineBasicMaterial({ color: 0x5ff0ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    rifle.laser.frustumCulled = false; rifle.laser.visible = false; scene.add(rifle.laser);
    rifle.laserDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeRadialSprite('rgba(190,250,255,0.95)', 'rgba(40,190,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    rifle.laserDot.scale.set(0.35, 0.35, 1); rifle.laserDot.visible = false; scene.add(rifle.laserDot);
  }
  const rifleTmp = { hand: new THREE.Vector3(), dir: new THREE.Vector3(), muzzle: new THREE.Vector3(), right: new THREE.Vector3() };
  function aimDirection(out) {
    // horizontal aim follows the camera yaw; vertical follows camera pitch (clamped) so the rifle points at the crosshair
    const cp = Math.cos(camCtl.pitch * 0.8);
    return out.set(-Math.sin(camCtl.yaw) * cp, -Math.sin(camCtl.pitch * 0.8), -Math.cos(camCtl.yaw) * cp).normalize();
  }
  function poseRifleArms() {
    if (!player.android) return;
    const a = player.android;
    const armR = a.getObjectByName('Arm_R'), foreR = a.getObjectByName('Forearm_R');
    const armL = a.getObjectByName('Arm_L'), foreL = a.getObjectByName('Forearm_L');
    // combat-ready aiming stance: right arm forward, elbow bent, holding the rifle toward the aim direction
    if (armR && armR.userData.rest) { armR.rotation.x = armR.userData.rest.x - 1.18; armR.rotation.z = armR.userData.rest.z - 0.12; }
    if (foreR && foreR.userData.rest) { foreR.rotation.x = foreR.userData.rest.x - 0.42; }
    if (armL && armL.userData.rest) { armL.rotation.x = armL.userData.rest.x - 0.95; armL.rotation.z = armL.userData.rest.z + 0.38; }
    if (foreL && foreL.userData.rest) { foreL.rotation.x = foreL.userData.rest.x - 0.85; }
  }
  function updateRifle(dt) {
    rifle.flashTimer = Math.max(0, rifle.flashTimer - dt);
    const combat = state.phase === 'combat' || state.phase === 'end';
    if (!player.android || !combat || !player.group.visible) { rifle.group.visible = false; rifle.laser.visible = false; rifle.laserDot.visible = false; return; }
    poseRifleArms();
    player.group.updateMatrixWorld(true);
    const fore = player.android.getObjectByName('Forearm_R') || player.android.getObjectByName('Arm_R');
    const hand = rifleTmp.hand;
    if (fore) {
      fore.getWorldPosition(hand);
      // forearm origin is the elbow; the hand is ~0.42 m further along the forearm toward the wrist
      const wristDir = new THREE.Vector3(0, -1, 0).transformDirection(fore.matrixWorld);
      hand.addScaledVector(wristDir, 0.40);
    } else hand.copy(player.pos).add(new THREE.Vector3(0.3, 1.2, 0));
    const dir = aimDirection(rifleTmp.dir);
    // place the rifle so its grip sits in the right hand, barrel along the aim direction
    const g = rifle.group;
    g.visible = true;
    rifle.attached = true;
    g.position.copy(hand).addScaledVector(dir, -0.05);
    g.up.set(0, 1, 0);
    g.lookAt(hand.clone().add(dir));
    // Object3D.lookAt turns the object's +Z toward the target, so the +Z barrel points along the aim
    g.updateMatrixWorld(true);
    // muzzle flash
    const f = rifle.flashTimer / 0.09;
    rifle.flash.material.opacity = f > 0 ? Math.min(1, f * 1.2) : 0;
    rifle.flashStar.material.opacity = rifle.flash.material.opacity;
    rifle.flashStar.rotation.z = state.time * 9;
    const fs = 1.2 + (1 - Math.max(0, f)) * 0.9;
    rifle.flash.scale.set(fs * 1.5, fs * 1.5, 1);
    rifle.flashLight.intensity = f > 0 ? 30 * f : 0;
    // targeting laser: from muzzle along aim until it meets terrain/target distance
    const mz = rifle.muzzle.getWorldPosition(rifleTmp.muzzle);
    let len = 60;
    for (let t = 1; t < 60; t += 0.5) {
      const x = mz.x + dir.x * t, y = mz.y + dir.y * t, z = mz.z + dir.z * t;
      if (y <= marsWalkHeight(x, z)) { len = t; break; }
    }
    let hitAlien = null;
    for (const al of aliens) {
      if (al.dead) continue;
      const vx = al.pos.x - mz.x, vz = al.pos.z - mz.z;
      const t = vx * dir.x + vz * dir.z;
      if (t > 0 && t < len && Math.hypot(vx - dir.x * t, vz - dir.z * t) < 0.8 && Math.abs((mz.y + dir.y * t) - (al.pos.y + 1.1)) < 1.3) { len = t; hitAlien = al; }
    }
    const end = mz.clone().addScaledVector(dir, len);
    const pos = rifle.laser.geometry.attributes.position;
    pos.setXYZ(0, mz.x, mz.y, mz.z); pos.setXYZ(1, end.x, end.y, end.z); pos.needsUpdate = true;
    rifle.laser.material.color.setHex(hitAlien ? 0xff5a3c : 0x5ff0ff);
    rifle.laser.visible = state.phase === 'combat';
    rifle.laserDot.position.copy(end); rifle.laserDot.visible = state.phase === 'combat';
    rifle.laserDot.material.color.setHex(hitAlien ? 0xff6a4a : 0xffffff);
  }

  // ---------------------------------------------------------------- plasma bolts
  const bolts = [];
  const boltGeo = new THREE.CapsuleGeometry(0.07, 0.7, 3, 6); boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshBasicMaterial({ color: 0x7ff4ff });
  const boltGlowTex = makeRadialSprite('rgba(140,245,255,0.9)', 'rgba(40,160,255,0)');
  const sparks = [];
  function spawnSparks(p, color = 0x7ff4ff) {
    for (let i = 0; i < 8; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 4, 4), new THREE.MeshBasicMaterial({ color }));
      s.position.copy(p); scene.add(s);
      sparks.push({ mesh: s, vel: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6), life: 0.5 });
    }
  }
  function fireBolt() {
    if (player.fireCooldown > 0 || state.phase !== 'combat' || state.ended) return;
    player.fireCooldown = 0.22; state.shots++;
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    let origin;
    if (rifle.attached && rifle.group.visible) {
      // fire from the tip of the rifle barrel
      rifle.group.updateMatrixWorld(true);
      origin = rifle.muzzle.getWorldPosition(new THREE.Vector3());
      rifle.flashTimer = 0.09;
      rifle.shotsFromMuzzle++;
    } else origin = new THREE.Vector3().copy(player.pos).add(new THREE.Vector3(0, 1.3, 0)).addScaledVector(dir, 0.8);
    const target = new THREE.Vector3().copy(camera.position).addScaledVector(dir, 120);
    const d = target.sub(origin).normalize();
    rifle.lastShot = { origin: origin.toArray().map((v) => +v.toFixed(3)), dir: d.toArray().map((v) => +v.toFixed(3)), fromMuzzle: rifle.attached && rifle.group.visible };
    const m = new THREE.Mesh(boltGeo, boltMat);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: boltGlowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(1.1, 1.1, 1); m.add(glow);
    m.position.copy(origin); m.lookAt(origin.clone().add(d));
    scene.add(m);
    bolts.push({ mesh: m, vel: d.multiplyScalar(70), life: 2.2 });
  }

  // ---------------------------------------------------------------- assassins
  const loadGLB = (url) => new Promise((res, rej) => gltfLoader.load(url, res, undefined, rej));

  // Locked-in 3.30 MB titanium landing android (same model as the Europa EVA) replaces the capsule placeholder.
  const ROBOT_LIMBS = ['Root', 'Pelvis', 'Torso', 'Head', 'Arm_L', 'Forearm_L', 'Arm_R', 'Forearm_R', 'Thigh_L', 'Shin_L', 'Foot_L', 'Thigh_R', 'Shin_R', 'Foot_R'];
  const robotGltfPromise = loadGLB(assetBase + 'models/vanguard_robot_pass4.glb').catch((e) => { errors.push('android load failed: ' + e); return null; });
  const [maleGltf, femaleGltf] = await Promise.all([
    loadGLB(assetBase + 'models/stanley_alien_male_hero_v4.glb'),
    loadGLB(assetBase + 'models/stanley_alien_female_hero_v4.glb'),
  ]);

  // Cinematic HDR rim environment for the assassin skins (PMREM).
  const cinemaEnv = (() => {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x1a0c08);
    const add = (color, intensity, pos, scale) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color }));
      m.material.color.multiplyScalar(intensity);
      m.position.set(...pos);
      m.scale.setScalar(scale);
      envScene.add(m);
    };
    add(0xffd2b0, 6.0, [4, 6, 3], 2.2);
    add(0x7fd4ff, 8.0, [-6, 3, -4], 1.6);
    add(0xff7a45, 5.0, [5, 1, -6], 1.8);
    add(0xffe6c8, 2.2, [0, -4, 2], 3.0);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const tex = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
    return tex;
  })();
  const rimCool = new THREE.DirectionalLight(0x9ad8ff, 2.4);
  rimCool.position.set(-18, 14, -28);
  scene.add(rimCool);
  const rimWarm = new THREE.DirectionalLight(0xff8a55, 1.6);
  rimWarm.position.set(22, 8, -18);
  scene.add(rimWarm);

  if (MARS_MOBILE) {
    // Character maps: 2048 -> 512 (16x less VRAM per map incl. mipmaps), 1024 -> 512. Desktop keeps full-resolution crisp textures.
    vrDownscaleTree(maleGltf.scene, 512);
    vrDownscaleTree(femaleGltf.scene, 512);
  }
  const templates = { male: maleGltf, female: femaleGltf };
  for (const tpl of [maleGltf, femaleGltf]) {
    tpl.scene.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of mats) {
        if (!mat || !mat.name || !mat.name.startsWith('Alien_Skin')) continue;
        mat.envMap = cinemaEnv;
        mat.envMapIntensity = 1.35;
        mat.roughness = Math.min(mat.roughness ?? 1, 0.72);
        if (mat.emissiveIntensity !== undefined) mat.emissiveIntensity = Math.max(mat.emissiveIntensity, 2.2);
        mat.needsUpdate = true;
      }
    });
  }
  {
    const robotGltf = await robotGltfPromise;
    if (robotGltf && robotGltf.scene && MARS_MOBILE) vrDownscaleTree(robotGltf.scene, 512);
    if (robotGltf && robotGltf.scene) {
      const android = cloneSkeleton(robotGltf.scene);
      android.name = 'mars-player-android';
      android.traverse((o) => {
        if (ROBOT_LIMBS.includes(o.name)) { o.userData.rest = o.rotation.clone(); o.userData.restPos = o.position.clone(); }
        if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
      });
      // The android's soles sit at its local Y = 0 (Root origin); keep it exactly on the group origin.
      android.position.set(0, 0, 0);
      for (const c of player.fallbackMeshes) player.group.remove(c);
      player.group.add(android);
      player.android = android;
      player.avatar = 'vanguard_robot_pass4.glb';
    } else {
      for (const c of player.fallbackMeshes) c.visible = true;
      player.avatar = 'fallback-capsule';
    }
  }

  const aliens = [];
  const footTmp = new THREE.Vector3();
  const FOOT_BONES = ['Foot_L', 'Foot_R', 'Toe_L', 'Toe_R'];

  function lowestFootBoneY(a) {
    let lowest = Infinity;
    for (const n of FOOT_BONES) { const b = a.bones[n]; if (b) { b.getWorldPosition(footTmp); lowest = Math.min(lowest, footTmp.y); } }
    return lowest;
  }

  function playAnim(a, name, fade = 0.25, timeScale = 1) {
    const next = a.actions[name];
    if (!next) return;
    if (a.current === next) { next.timeScale = timeScale; return; }
    next.reset(); next.enabled = true; next.timeScale = timeScale;
    next.setEffectiveWeight(1);
    if (name === 'Spear_Strike') { next.setLoop(THREE.LoopOnce, 1); next.clampWhenFinished = true; }
    else next.setLoop(THREE.LoopRepeat, Infinity);
    next.play();
    if (a.current) next.crossFadeFrom(a.current, fade, false);
    a.current = next;
    a.currentName = name;
  }

  function spawnAlien(kind, x, z) {
    const tpl = templates[kind];
    const model = cloneSkeleton(tpl.scene);
    const root = new THREE.Group();
    root.add(model);
    scene.add(root);
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    for (const clip of tpl.animations) actions[clip.name] = mixer.clipAction(clip);
    const bones = {};
    model.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isMesh || o.isSkinnedMesh) o.frustumCulled = false; });
    const a = {
      kind, root, model, mixer, actions, bones,
      pos: new THREE.Vector3(x, marsWalkHeight(x, z), z), yaw: 0, state: 'idle', stateTime: 0,
      health: kind === 'male' ? 60 : 45,
      vy: 0, airborne: false, leapVel: new THREE.Vector3(), leapCooldown: 2 + Math.random() * 3, attackCooldown: 1.0,
      current: null, currentName: '', dead: false, deathTime: 0, stridePhase: Math.random() * 6, struck: false,
      visualHop: 0, footBoneToSole: 0.03,
    };
    aliens.push(a);
    // calibrate sole offset in bind/idle pose
    playAnim(a, 'Idle_Breathing', 0);
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0);
    mixer.update(0.0);
    root.updateMatrixWorld(true);
    const lowest = lowestFootBoneY(a);
    const box = new THREE.Box3().setFromObject(model, true);
    const off = lowest - box.min.y;
    a.footBoneToSole = (off > -0.05 && off < 0.3) ? off : 0.03;
    groundAlien(a);
    return a;
  }

  function groundAlien(a) {
    a.root.rotation.set(0, a.yaw, 0);
    a.root.position.set(a.pos.x, a.pos.y, a.pos.z);
    a.root.updateMatrixWorld(true);
    if (a.airborne) return;
    const lowest = lowestFootBoneY(a);
    if (!isFinite(lowest)) return;
    const soleY = lowest - a.footBoneToSole;
    a.root.position.y += a.pos.y - soleY;
    a.root.updateMatrixWorld(true);
  }

  // waves
  const WAVES = [
    [{ kind: 'male', x: -30, z: -30 }, { kind: 'female', x: 34, z: -34 }],
    [{ kind: 'female', x: -44, z: 10 }, { kind: 'male', x: 46, z: 4 }, { kind: 'female', x: 4, z: -52 }],
    [{ kind: 'male', x: -40, z: 40 }, { kind: 'female', x: 40, z: 42 }, { kind: 'male', x: -52, z: -10 }, { kind: 'female', x: 52, z: -20 }],
  ];
  let waveDelay = 0;
  function startWave(i) {
    state.wave = i + 1;
    for (const s of WAVES[i]) spawnAlien(s.kind, s.x, s.z);
    banner('WAVE ' + state.wave + ' / ' + WAVES.length + ' — ASSASSINS INBOUND', 2.6);
  }

  // ---------------------------------------------------------------- input
  const keys = new Set();
  const input = { fire: false, jump: false, touchMove: new THREE.Vector2() };
  const camCtl = { yaw: 0, pitch: -0.08, dist: 6.2 };
  function dodge() {
    if (player.dodgeCooldown > 0 || state.phase !== 'combat') return;
    player.dodgeTimer = 0.38; player.dodgeCooldown = 1.0; player.invuln = 0.45;
    const side = (keys.has('KeyA') || keys.has('ArrowLeft')) ? -1 : 1;
    const right = new THREE.Vector3(Math.cos(camCtl.yaw), 0, -Math.sin(camCtl.yaw));
    player.vel.addScaledVector(right, side * 7.5);
    player.vel.y = Math.max(player.vel.y, 2.2);
    player.onGround = false;
  }
  function onKeyDown(e) {
    keys.add(e.code);
    if (e.code === 'Space') { e.preventDefault(); input.jump = true; }
    if (e.code === 'ShiftLeft' || e.code === 'KeyQ') dodge();
    if (e.code === 'Enter' && state.phase === 'descent') skipDescent();
    if (e.code === 'KeyR' && state.ended) restart();
  }
  function onKeyUp(e) { keys.delete(e.code); }
  let dragging = false;
  function onMouseMove(e) {
    if (document.pointerLockElement === canvas || dragging) {
      camCtl.yaw -= e.movementX * 0.0026; camCtl.pitch -= e.movementY * 0.0022;
      camCtl.pitch = Math.max(-0.9, Math.min(0.6, camCtl.pitch));
    }
  }
  function onMouseDown(e) {
    if (state.phase === 'menu') return;
    if (state.phase === 'descent') { skipDescent(); return; }
    if (e.button === 2) { dragging = true; return; }
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {} }
    input.fire = true;
  }
  function onMouseUp(e) { if (e.button === 2) dragging = false; else input.fire = false; }
  function onContext(e) { e.preventDefault(); }
  let touchId = null, touchStart = null, lookTouchId = null, lookLast = null;
  function onTouchStart(e) {
    for (const t of e.changedTouches) {
      if (t.clientX < width() * 0.45 && touchId === null) { touchId = t.identifier; touchStart = { x: t.clientX, y: t.clientY }; }
      else if (lookTouchId === null) { lookTouchId = t.identifier; lookLast = { x: t.clientX, y: t.clientY }; }
    }
    if (state.phase === 'descent') skipDescent();
  }
  function onTouchMove(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === touchId && touchStart) { input.touchMove.set((t.clientX - touchStart.x) / 60, (t.clientY - touchStart.y) / 60); input.touchMove.clampLength(0, 1); }
      if (t.identifier === lookTouchId && lookLast) {
        camCtl.yaw -= (t.clientX - lookLast.x) * 0.005; camCtl.pitch -= (t.clientY - lookLast.y) * 0.004;
        camCtl.pitch = Math.max(-0.9, Math.min(0.6, camCtl.pitch));
        lookLast = { x: t.clientX, y: t.clientY };
      }
    }
    e.preventDefault();
  }
  function onTouchEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === touchId) { touchId = null; input.touchMove.set(0, 0); }
      if (t.identifier === lookTouchId) { lookTouchId = null; }
    }
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContext);
  canvas.addEventListener('touchstart', onTouchStart, { passive: true });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd);
  function onResize() { camera.aspect = width() / height(); camera.updateProjectionMatrix(); renderer.setSize(width(), height()); }
  window.addEventListener('resize', onResize);

  function gamepadState() {
    const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
    if (!gp) return null;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    return { lx: gp.axes[0] || 0, ly: gp.axes[1] || 0, rx: gp.axes[2] || 0, ry: gp.axes[3] || 0, fire: b(7) || b(0), jump: b(1), dodge: b(5) || b(2) };
  }

  // ---------------------------------------------------------------- HUD
  const hud = document.createElement('div');
  hud.className = 'mars-ambush-hud';
  hud.style.cssText = 'position:absolute;inset:0;pointer-events:none;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#ffe9d6;text-shadow:0 1px 3px #000;overflow:hidden;';
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.appendChild(hud);
  hud.innerHTML = `
    <div style="position:absolute;top:14px;left:18px;font-size:15px;letter-spacing:1px">
      <div style="font-size:20px;font-weight:700;color:#ffb27a">ASSASSIN AMBUSH — MARS <span style="font-size:12px;background:#2e8b57;color:#fff;padding:2px 6px;border-radius:4px;vertical-align:middle">FREE</span></div>
      <div data-el="phase" style="opacity:.9"></div>
      <div style="opacity:.8;font-size:13px">Gravity 0.38 g · 3.72 m/s²</div>
    </div>
    <div style="position:absolute;top:14px;right:18px;text-align:right;font-size:16px">
      <div data-el="score">Score 0</div>
      <div data-el="wave"></div>
      <div style="margin-top:6px;width:190px;height:12px;background:rgba(0,0,0,.45);border:1px solid #ffb27a;border-radius:6px;overflow:hidden;margin-left:auto"><div data-el="hp" style="height:100%;width:100%;background:linear-gradient(90deg,#ff5a3c,#ffc46b)"></div></div>
      <div style="font-size:12px;opacity:.8">EVA suit integrity</div>
    </div>
    <div data-el="banner" style="position:absolute;top:26%;left:0;right:0;text-align:center;font-size:30px;font-weight:700;letter-spacing:2px;opacity:0;transition:opacity .4s"></div>
    <div data-el="caption" style="position:absolute;bottom:64px;left:0;right:0;text-align:center;font-size:18px;opacity:.95"></div>
    <div data-el="cross" style="position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid rgba(140,245,255,.9);border-radius:50%;display:none"></div>
    <div style="position:absolute;bottom:12px;left:0;right:0;text-align:center;font-size:13px;opacity:.8">WASD / left stick move · mouse / right stick aim · click / RT fire · Space jump (low-g) · Shift dodge · touch supported</div>
    <button data-el="exitEarly" type="button" style="position:absolute;bottom:12px;right:14px;pointer-events:auto;font-size:13px;padding:8px 14px;border-radius:8px;border:1px solid #ffb27a;background:rgba(30,14,8,.7);color:#ffe9d6;cursor:pointer">&#8962; Exit to Vanguard Rift</button>
    <div data-el="touchfire" style="position:absolute;right:26px;bottom:70px;width:84px;height:84px;border-radius:50%;border:2px solid rgba(140,245,255,.8);background:rgba(20,60,80,.35);display:none;align-items:center;justify-content:center;pointer-events:auto;font-weight:700">FIRE</div>
    <div data-el="end" style="position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(20,8,4,.55);pointer-events:auto">
      <div style="background:rgba(30,14,8,.92);border:1px solid #ffb27a;border-radius:14px;padding:28px 40px;text-align:center;min-width:340px">
        <div data-el="endTitle" style="font-size:32px;font-weight:800;color:#ffb27a;margin-bottom:8px"></div>
        <div data-el="endScore" style="font-size:20px;margin-bottom:18px"></div>
        <button data-el="replay" style="pointer-events:auto;font-size:16px;padding:10px 20px;margin:4px;border-radius:8px;border:0;background:#d0662a;color:#fff;cursor:pointer">Replay mission</button>
        <button data-el="exit" style="pointer-events:auto;font-size:16px;padding:10px 20px;margin:4px;border-radius:8px;border:1px solid #ffb27a;background:transparent;color:#ffe9d6;cursor:pointer">Return to mission select</button>
      </div>
    </div>`;
  const el = (n) => hud.querySelector('[data-el="' + n + '"]');
  let bannerTimer = 0;
  function banner(text, secs = 2.5) { el('banner').textContent = text; el('banner').style.opacity = '1'; bannerTimer = secs; }
  if ('ontouchstart' in window) el('touchfire').style.display = 'flex';
  el('touchfire').addEventListener('touchstart', (e) => { e.preventDefault(); input.fire = true; }, { passive: false });
  el('touchfire').addEventListener('touchend', () => { input.fire = false; });
  el('replay').addEventListener('click', () => restart());
  el('exit').addEventListener('click', () => { if (onExit) onExit({ score: state.score, victory: state.victory }); else showMenu(); });
  el('exitEarly').addEventListener('click', () => { if (onExit) onExit({ score: state.score, victory: state.victory, early: true }); else showMenu(); });

  const menu = document.createElement('div');
  menu.className = 'mars-ambush-menu';
  menu.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:radial-gradient(ellipse at center, rgba(60,25,12,.35), rgba(5,2,2,.75));pointer-events:auto;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#ffe9d6;';
  container.appendChild(menu);
  menu.innerHTML = `<div style="text-align:center">
      <div style="font-size:34px;font-weight:800;letter-spacing:3px;margin-bottom:18px;color:#ffb27a">VANGUARD RIFT · MISSION SELECT</div>
      <button data-el="startMission" style="display:block;margin:0 auto;min-width:380px;text-align:left;padding:18px 22px;border-radius:12px;border:1px solid #ffb27a;background:rgba(40,18,10,.9);color:#ffe9d6;cursor:pointer">
        <div style="font-size:22px;font-weight:700">Assassin Ambush — Mars <span style="font-size:12px;background:#2e8b57;color:#fff;padding:2px 6px;border-radius:4px;vertical-align:middle">FREE</span></div>
        <div style="font-size:14px;opacity:.85;margin-top:6px">Orbital descent · Earth-built Jezero colony · Stanley's assassin aliens · 0.38 g</div>
      </button></div>`;
  menu.querySelector('[data-el="startMission"]').addEventListener('click', () => start());

  // ---------------------------------------------------------------- phase control
  function setPhase(p) { state.phase = p; state.phaseTime = 0; }
  function showMenu() {
    setPhase('menu'); menu.style.display = 'flex'; el('end').style.display = 'none';
  }
  function resetWorld() {
    api.cameraOverride = null;
    for (const a of aliens) scene.remove(a.root);
    aliens.length = 0;
    for (const b of bolts) scene.remove(b.mesh);
    bolts.length = 0;
    state.score = 0; state.kills = 0; state.wave = 0; state.playerHealth = 100; state.ended = false; state.victory = false; state.shots = 0; state.hits = 0;
    player.pos.set(0, marsWalkHeight(0, 24), 24); player.vel.set(0, 0, 0); player.onGround = true;
    camCtl.yaw = 0; camCtl.pitch = -0.08;
    waveDelay = 0;
    el('end').style.display = 'none';
    el('caption').textContent = '';
  }
  function start() {
    menu.style.display = 'none';
    resetWorld();
    setPhase('descent');
    banner('MARS ORBIT — DESCENT INITIATED', 3);
  }
  function skipDescent() { if (state.phase === 'descent') state.phaseTime = Math.max(state.phaseTime, state.descentDuration * 0.985); }
  function restart() { start(); }
  function endMission(victory) {
    state.ended = true; state.victory = victory;
    setPhase('end');
    el('endTitle').textContent = victory ? 'COLONY SECURED' : 'SUIT BREACH — MISSION FAILED';
    el('endScore').textContent = 'Score ' + state.score + ' · Assassins stopped ' + state.kills + ' · Waves cleared ' + (victory ? WAVES.length : Math.max(0, state.wave - 1));
    el('end').style.display = 'flex';
    if (document.exitPointerLock && document.pointerLockElement) { try { document.exitPointerLock(); } catch (_) {} }
  }

  // ---------------------------------------------------------------- lander ship
  const descentShip = new THREE.Group();
  {
    const hull = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.65, roughness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x3c424a, metalness: 0.6, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.9, 3.2, 24), hull); body.position.y = 2.6; descentShip.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.4, 24), hull); nose.position.y = 5.4; descentShip.add(nose);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.78, 0.35, 24), new THREE.MeshStandardMaterial({ color: 0xd0662a, roughness: 0.5 })); stripe.position.y = 2.2; descentShip.add(stripe);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.PI / 4;
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), new THREE.MeshStandardMaterial({ color: 0x111820, emissive: 0x66d9ff, emissiveIntensity: 1.4 }));
      win.position.set(Math.sin(a) * 1.62, 3.4, Math.cos(a) * 1.62); win.rotation.y = a; win.lookAt(Math.sin(a) * 5, 3.4, Math.cos(a) * 5);
      descentShip.add(win);
    }
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.3, 0.9, 24), dark); skirt.position.y = 0.75; descentShip.add(skirt);
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 6), hull);
      leg.position.set(Math.cos(a) * 2.3, 1.0, Math.sin(a) * 2.3);
      leg.rotation.z = -Math.cos(a) * 0.55; leg.rotation.x = Math.sin(a) * 0.55;
      descentShip.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.1, 10), dark);
      foot.position.set(Math.cos(a) * 2.85, 0.05, Math.sin(a) * 2.85); descentShip.add(foot);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.6, 16), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    flame.rotation.x = Math.PI; flame.position.y = -1.4; flame.name = 'flame'; descentShip.add(flame);
  }
  scene.add(descentShip);
  const SHIP_LANDED_OFFSET = 0.5; // pad top; lander feet at local y = 0

  // ---------------------------------------------------------------- descent choreography
  const camFwd = new THREE.Vector3();
  function placeAhead(obj, dist, dx, dy) {
    camera.getWorldDirection(camFwd);
    const right = new THREE.Vector3().crossVectors(camFwd, camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, camFwd).normalize();
    obj.position.copy(camera.position).addScaledVector(camFwd, dist).addScaledVector(right, dx).addScaledVector(up, dy);
    obj.quaternion.copy(camera.quaternion);
  }

  function updateDescent() {
    const T = state.descentDuration;
    const t = Math.min(1, state.phaseTime / T);
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const alt = THREE.MathUtils.lerp(420, 8, Math.pow(ease, 1.2));
    camera.position.set(Math.sin(t * 2.2) * 18 * (1 - t), alt, PAD.z + THREE.MathUtils.lerp(260, 34, ease));
    const look = new THREE.Vector3(
      PAD.x,
      THREE.MathUtils.lerp(-40, 3, smoothstep(0.0, 0.7, t)),
      THREE.MathUtils.lerp(PAD.z - 1400, PAD.z, smoothstep(0.05, 0.8, t)),
    );
    camera.lookAt(look);
    camera.updateMatrixWorld(true);

    // globe (PIA22905) ahead, growing as we approach, dropping out of view as we tip down
    const globeVis = 1 - smoothstep(0.26, 0.42, t);
    globeMat.uniforms.uOpacity.value = globeVis;
    globe.visible = globeVis > 0.01;
    const gSize = THREE.MathUtils.lerp(1250, 2500, smoothstep(0, 0.4, t));
    globe.scale.set(gSize, gSize, 1);
    placeAhead(globe, 3000, 0, -gSize * THREE.MathUtils.lerp(0.02, 0.42, Math.min(1, t / 0.42)));

    // Viking Valles Marineris hemisphere sphere filling the view mid-descent
    const hemiIn = smoothstep(0.2, 0.34, t) * (1 - smoothstep(0.5, 0.64, t));
    hemiMat.uniforms.uOpacity.value = hemiIn; hemiSphere.visible = hemiIn > 0.01;
    const hs = 1600;
    hemiSphere.scale.setScalar(hs);
    hemiSphere.position.set(camera.position.x, camera.position.y - hs - THREE.MathUtils.lerp(900, 100, smoothstep(0.2, 0.64, t)), camera.position.z - 600);
    hemiSphere.rotation.y = 2.4 + t * 0.4;
    hemiSphere.rotation.x = 0.35;

    // HiRISE Jezero ground rushing up in the lower descent, fading into the real terrain
    const jz = smoothstep(0.46, 0.58, t) * (1 - smoothstep(0.86, 0.96, t));
    jezeroMat.opacity = jz; jezeroPlane.visible = jz > 0.01;
    const js = THREE.MathUtils.lerp(3000, 1100, smoothstep(0.5, 0.92, t));
    jezeroPlane.scale.set(js, js, 1);
    jezeroPlane.position.set(camera.position.x, THREE.MathUtils.lerp(-30, -1.5, smoothstep(0.5, 0.92, t)), camera.position.z - js * 0.25);

    skyUniforms.uSpace.value = 1 - smoothstep(0.28, 0.6, t);
    skyUniforms.uBandOpacity.value = smoothstep(0.68, 0.9, t);
    const terrA = smoothstep(0.84, 0.96, t);
    terrainMat.opacity = terrA; terrain.visible = terrA > 0.01;
    rockMat.opacity = terrA; rocks.visible = terrA > 0.01;
    setColonyOpacity(smoothstep(0.60, 0.76, t));

    const shipT = smoothstep(0.55, 0.97, t);
    descentShip.visible = t > 0.5;
    descentShip.position.set(PAD.x, THREE.MathUtils.lerp(190, groundY(PAD.x, PAD.z) + SHIP_LANDED_OFFSET, shipT), PAD.z);
    const flame = descentShip.getObjectByName('flame');
    flame.visible = shipT < 0.99;
    flame.scale.setScalar(0.8 + 0.3 * Math.sin(state.time * 30));
    if (shipT > 0.85 && Math.random() < 0.6) spawnDust(PAD.x + (Math.random() - 0.5) * 8, groundY(PAD.x, PAD.z) + 0.5, PAD.z + (Math.random() - 0.5) * 8, 3, 5, 0.8, 2.2);

    if (t < 0.3) el('caption').textContent = 'Mars orbit — approaching the red planet · Enter / tap to skip';
    else if (t < 0.62) el('caption').textContent = 'Descending through the dusty salmon Martian atmosphere';
    else if (t < 0.9) el('caption').textContent = 'Jezero Crater approach — colony landing beacons ahead';
    else el('caption').textContent = 'Touchdown at the Earth-built Mars colony';

    if (t >= 1) {
      spawnDust(PAD.x, groundY(PAD.x, PAD.z) + 0.5, PAD.z, 40, 7, 1.0, 2.5);
      setPhase('landing');
      banner('TOUCHDOWN — JEZERO COLONY', 2.5);
    }
  }

  function updateLanding() {
    const t = state.phaseTime;
    terrain.visible = true; rocks.visible = true;
    terrainMat.opacity = 1; rockMat.opacity = 1; setColonyOpacity(1);
    skyUniforms.uSpace.value = 0; skyUniforms.uBandOpacity.value = 1;
    globe.visible = false; hemiSphere.visible = false; jezeroPlane.visible = false;
    descentShip.visible = true;
    descentShip.position.set(PAD.x, groundY(PAD.x, PAD.z) + SHIP_LANDED_OFFSET, PAD.z);
    descentShip.getObjectByName('flame').visible = false;
    const a = -0.6 + t * 0.12;
    const r = 62 - Math.min(t, 6) * 2.5;
    camera.position.set(Math.sin(a) * r, 16 - Math.min(t, 6) * 1.0, PAD.z + Math.cos(a) * r);
    camera.lookAt(0, 3, -6);
    el('caption').textContent = 'Earth-transported Mars colony — habitat domes, command modules, solar arrays, comms tower';
    if (t > state.landingDuration) beginCombat();
  }

  function beginCombat() {
    setPhase('combat');
    terrain.visible = true; rocks.visible = true;
    terrainMat.opacity = 1; rockMat.opacity = 1; setColonyOpacity(1);
    skyUniforms.uSpace.value = 0; skyUniforms.uBandOpacity.value = 1;
    globe.visible = false; hemiSphere.visible = false; jezeroPlane.visible = false;
    descentShip.visible = true;
    descentShip.getObjectByName('flame').visible = false;
    descentShip.position.set(PAD.x, groundY(PAD.x, PAD.z) + SHIP_LANDED_OFFSET, PAD.z);
    player.pos.set(3, marsWalkHeight(3, 27), 27);
    camCtl.yaw = 0.0; camCtl.pitch = -0.06;
    camera.position.set(3, player.pos.y + 3.5, 33);
    startWave(0);
    el('caption').textContent = '';
  }

  // Lowest boot-sole vertex of the titanium android, in world Y.
  const soleVec = new THREE.Vector3();
  function androidSoleWorldY() {
    if (!player.android) return Infinity;
    player.group.updateMatrixWorld(true);
    let sole = Infinity;
    for (const fn of ['Foot_L', 'Foot_R']) {
      const f = player.android.getObjectByName(fn); if (!f) continue;
      f.traverse((m) => {
        if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
        const pos = m.geometry.attributes.position;
        for (let j = 0; j < pos.count; j++) { soleVec.fromBufferAttribute(pos, j).applyMatrix4(m.matrixWorld); if (soleVec.y < sole) sole = soleVec.y; }
      });
    }
    return sole;
  }
  // Keep the planted sole exactly on the terrain: the walk cycle's knee/ankle flex can dip a boot a few cm.
  function plantAndroidSoles() {
    if (!player.android || !player.onGround) return;
    const sole = androidSoleWorldY();
    if (!isFinite(sole)) return;
    const terr = marsWalkHeight(player.pos.x, player.pos.z);
    player.group.position.y += terr - sole;
  }


  // ---------------------------------------------------------------- solid colony collision + walkable doorways
  // Colliders are 2D footprints (XZ): wall segments (capsules), circles and oriented boxes.
  // Enterable buildings are built from wall segments with real doorway gaps, so the only way in or out is the airlock.
  const wallSegs = [];   // { ax, az, bx, bz, t }  t = half thickness
  const circleCols = []; // { x, z, r }
  const boxCols = [];    // { x, z, rot, hx, hz }
  const doorways = [];   // { name, kind, x, z, nx, nz, inside: [x, z] }
  const ARENA_RADIUS = 95;
  function l2w(x, z, rot, lx, lz) { const c = Math.cos(rot), sn = Math.sin(rot); return [x + lx * c + lz * sn, z - lx * sn + lz * c]; }
  function addSegL(x, z, rot, x0, z0, x1, z1, t = 0.1) {
    const a = l2w(x, z, rot, x0, z0), b = l2w(x, z, rot, x1, z1);
    wallSegs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], t });
  }
  function addBoxL(x, z, rot, lx, lz, hx, hz, lrot = 0) { const c = l2w(x, z, rot, lx, lz); boxCols.push({ x: c[0], z: c[1], rot: rot + lrot, hx, hz }); }
  const DOOR_GAP = 2.6;
  // habitat modules
  const MODULES = [
    [20, -4, 14, Math.PI / 2, 2, 'HAB-01'], [31, 8, 10, Math.PI / 2, 1, 'HAB-02'], [-8, -40, 16, 0.15, 1, 'HAB-03'],
    [10, -42, 12, -0.2, 2, 'HAB-04'], [-38, 8, 11, Math.PI / 2 + 0.3, 1, 'HAB-05'], [36, -14, 9, 0.4, 1, 'HAB-06'],
  ];
  for (const [x, z, len, rot, floors, name] of MODULES) {
    const hw = 2.6, hl = len / 2, dg = DOOR_GAP / 2;
    addSegL(x, z, rot, -hl, -hw, hl, -hw);          // back
    addSegL(x, z, rot, -hl, -hw, -hl, hw);          // left
    addSegL(x, z, rot, hl, -hw, hl, hw);            // right
    addSegL(x, z, rot, -hl, hw, -dg, hw);           // front left of door
    addSegL(x, z, rot, dg, hw, hl, hw);             // front right of door
    const d = l2w(x, z, rot, 0, hw), n = l2w(0, 0, rot, 0, 1), ins = l2w(x, z, rot, 0, 0);
    doorways.push({ name, kind: 'module', x: d[0], z: d[1], nx: n[0], nz: n[1], inside: ins });
    // interior furniture
    for (let i = 0; i < Math.floor(len / 4); i++) {
      const cx = -hl + 2.0 + i * 4.0;
      if (Math.abs(cx) < 1.6) continue;
      addBoxL(x, z, rot, cx, -hw + 0.18 + 0.5, 0.95, 0.45);
    }
    addBoxL(x, z, rot, hl - 0.18 - 0.4, 0.6, 0.3, 0.7);
  }
  // geodesic bio-domes: ring wall with a gap into the +Z airlock vestibule
  const DOMES = [[-26, -8, 9, 'BIO-DOME-1'], [-20, -28, 7, 'BIO-DOME-2'], [24, -26, 6, 'BIO-DOME-3']];
  for (const [x, z, R, name] of DOMES) {
    const rc = R + 0.7;
    const gapHalf = Math.asin(Math.min(0.9, 1.45 / R));
    const steps = Math.max(16, Math.round(rc * 3));
    const a0 = gapHalf, a1 = Math.PI * 2 - gapHalf;
    let prev = null;
    for (let i = 0; i <= steps; i++) {
      const th = a0 + (a1 - a0) * (i / steps);
      const p = [Math.sin(th) * rc, Math.cos(th) * rc];
      if (prev) addSegL(x, z, 0, prev[0], prev[1], p[0], p[1], 0.22);
      prev = p;
    }
    // vestibule: VW 3.0, VD 3.0 centred at z = R + 1.0; front door at z = R + 2.5
    const VW = 3.0, vz0 = R - 0.5, vz1 = R + 2.5, dg = 2.3 / 2;
    addSegL(x, z, 0, -VW / 2, vz0, -VW / 2, vz1);
    addSegL(x, z, 0, VW / 2, vz0, VW / 2, vz1);
    for (const fz of [vz1]) {
      addSegL(x, z, 0, -VW / 2, fz, -dg, fz);
      addSegL(x, z, 0, dg, fz, VW / 2, fz);
    }
    // hydroponic racks inside the dome
    for (let row = 0; row < 3; row++) addBoxL(x, z, 0, 0, (row - 1) * R * 0.28, R * 0.475, 0.28);
    const d = l2w(x, z, 0, 0, vz1);
    doorways.push({ name, kind: 'dome', x: d[0], z: d[1], nx: 0, nz: 1, inside: [x, z] });
  }
  // command centre
  {
    const x = 2, z = -18, S = 3.1, dg = 1.3;
    addSegL(x, z, 0, -S, -S, S, -S); addSegL(x, z, 0, -S, -S, -S, S); addSegL(x, z, 0, S, -S, S, S);
    addSegL(x, z, 0, -S, S, -dg, S); addSegL(x, z, 0, dg, S, S, S);
    for (const sx of [-1.8, 1.8]) addBoxL(x, z, 0, sx, -S + 0.2 + 0.45, 0.75, 0.35);
    doorways.push({ name: 'COMMAND', kind: 'command', x, z: z + S, nx: 0, nz: 1, inside: [x, z] });
  }
  // cryo tank farm (-46, -6)
  {
    const x = -46, z = -6;
    for (const [lx, lz, r] of [[-3.2, 0, 1.7], [0.4, 0.2, 1.5], [3.6, -0.2, 1.6], [-0.2, -4.0, 1.8]]) { const c = l2w(x, z, 0, lx, lz); circleCols.push({ x: c[0], z: c[1], r }); }
    addBoxL(x, z, 0, 0.2, 4.2, 4.6, 1.15);
    addBoxL(x, z, 0, 5.4, 2.0, 0.6, 0.4);
    for (const sx of [-4.2, 4.4]) addBoxL(x, z, 0, sx, 2.15, 0.1, 0.1);
  }
  // comms tower (42, 16)
  circleCols.push({ x: 42, z: 16, r: 1.55 });
  // rovers
  for (const [x, z, rot] of [[14, 30, 0.6], [-12, 30, -2.2]]) boxCols.push({ x, z, rot, hx: 1.55, hz: 1.7 });
  for (const [x, z, rot] of [[-16, 22, 0.6], [15, 24, -0.8], [18, 8, 1.2]]) boxCols.push({ x, z, rot, hx: 1.7, hz: 1.9 });
  // crate stacks and cargo pallets
  for (const [x, z, n] of [[8, 32, 5], [-4, -20, 4], [30, 20, 4], [-30, -18, 3]]) {
    const maxI = n - 1;
    const x0 = -1.5 - 0.8, x1 = (Math.min(maxI, 2) % 3) * 1.5 - 1.5 + 0.8;
    const z1 = (Math.floor(maxI / 3) % 2) * 1.4 + 0.75;
    boxCols.push({ x: x + (x0 + x1) / 2, z: z + (-0.75 + z1) / 2, rot: 0, hx: (x1 - x0) / 2, hz: (z1 + 0.75) / 2 });
  }
  boxCols.push({ x: -14 + 1.9, z: 28 + 0.8, rot: 0, hx: 2.9, hz: 1.6 });
  // connecting tube between HAB-01 / HAB-02 (low horizontal tube)
  boxCols.push({ x: 25.5, z: 2, rot: 0, hx: 1.2, hz: 6.0 });
  // landing pad blast deflectors and crane mast
  for (const side of [-1, 1]) boxCols.push({ x: PAD.x + side * 7.4, z: PAD.z - 2.2, rot: 0, hx: 0.35, hz: 3.25 });
  boxCols.push({ x: PAD.x + PAD.r + 5.5, z: PAD.z - 6, rot: 0, hx: 0.3, hz: 0.3 });
  // Remove solid props (sky-tube legs etc.) that ended up inside an enterable building footprint.
  function insideEnterable(px, pz) {
    for (const [x, z, len, rot] of MODULES) { const dx = px - x, dz = pz - z, c = Math.cos(rot), sn = Math.sin(rot); const lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.abs(lx) < len / 2 + 0.3 && Math.abs(lz) < 2.9) return true; }
    for (const [x, z, R] of DOMES) if (Math.hypot(px - x, pz - z) < R + 0.9 || (Math.abs(px - x) < 1.8 && pz - z > 0 && pz - z < R + 2.8)) return true;
    if (Math.abs(px - 2) < 3.4 && Math.abs(pz + 18) < 3.4) return true;
    return false;
  }
  // sky-tube support legs
  for (const [x0, z0, x1, z1] of [[-26, -8, 2, -18], [2, -18, 24, -26], [-20, -28, -8, -40], [20, -4, 2, -18], [24, -26, 10, -42]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), nLegs = Math.max(2, Math.round(len / 5));
    for (let i = 0; i <= nLegs; i++) { const t = i / nLegs; circleCols.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, r: 0.38 }); }
  }

  for (let i = circleCols.length - 1; i >= 0; i--) if (insideEnterable(circleCols[i].x, circleCols[i].z)) circleCols.splice(i, 1);
  for (let i = boxCols.length - 1; i >= 0; i--) if (insideEnterable(boxCols[i].x, boxCols[i].z) && boxCols[i].hx < 0.5 && boxCols[i].hz < 0.5) boxCols.splice(i, 1);
  colony.traverse((o) => { if (o.userData.skyLeg && insideEnterable(o.userData.skyLeg[0], o.userData.skyLeg[1])) o.visible = false; });
  function pushOutCircle(p, cx, cz, r) {
    const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) return false;
    if (d < 1e-6) { p.x = cx + r; return true; }
    p.x = cx + dx / d * r; p.z = cz + dz / d * r;
    return true;
  }
  function resolveSegment(p, s, radius) {
    const abx = s.bx - s.ax, abz = s.bz - s.az, l2 = abx * abx + abz * abz;
    let t = l2 > 0 ? ((p.x - s.ax) * abx + (p.z - s.az) * abz) / l2 : 0;
    t = Math.max(0, Math.min(1, t));
    return pushOutCircle(p, s.ax + abx * t, s.az + abz * t, radius + s.t);
  }
  function resolveBox(p, b, radius) {
    const c = Math.cos(b.rot), sn = Math.sin(b.rot);
    const dx = p.x - b.x, dz = p.z - b.z;
    // inverse rotation (world -> local)
    const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
    const ex = b.hx + radius, ez = b.hz + radius;
    if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return false;
    // inside expanded box: push out along the axis of least penetration; rounded corners
    const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
    const cx = Math.max(-b.hx, Math.min(b.hx, lx)), cz = Math.max(-b.hz, Math.min(b.hz, lz));
    const inCoreX = Math.abs(lx) <= b.hx, inCoreZ = Math.abs(lz) <= b.hz;
    let nlx = lx, nlz = lz;
    if (!inCoreX && !inCoreZ) {
      const ddx = lx - cx, ddz = lz - cz, d = Math.hypot(ddx, ddz);
      if (d >= radius) return false;
      if (d < 1e-6) { nlx = cx + radius; nlz = cz; } else { nlx = cx + ddx / d * radius; nlz = cz + ddz / d * radius; }
    } else if (px < pz) nlx = (lx >= 0 ? 1 : -1) * ex;
    else nlz = (lz >= 0 ? 1 : -1) * ez;
    p.x = b.x + nlx * c + nlz * sn; p.z = b.z - nlx * sn + nlz * c;
    return true;
  }
  const collisionStats = { playerHits: 0, alienHits: 0 };
  function resolveColonyCollisions(p, radius, who = 'player') {
    let hit = false;
    for (let iter = 0; iter < 4; iter++) {
      let any = false;
      for (const s of wallSegs) if (resolveSegment(p, s, radius)) any = true;
      for (const c of circleCols) if (pushOutCircle(p, c.x, c.z, c.r + radius)) any = true;
      for (const b of boxCols) if (resolveBox(p, b, radius)) any = true;
      if (!any) break;
      hit = true;
    }
    const rr = Math.hypot(p.x, p.z), lim = ARENA_RADIUS - radius;
    if (rr > lim) { p.x *= lim / rr; p.z *= lim / rr; hit = true; }
    if (hit) { if (who === 'player') collisionStats.playerHits++; else collisionStats.alienHits++; }
    return hit;
  }
  const PLAYER_RADIUS = 0.42, ALIEN_RADIUS = 0.5;

  // ---------------------------------------------------------------- player update
  function updatePlayer(dt) {
    const gp = gamepadState();
    let fwd = 0, strafe = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) strafe += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) strafe -= 1;
    fwd += -input.touchMove.y; strafe += input.touchMove.x;
    if (gp) {
      if (Math.abs(gp.ly) > 0.15) fwd -= gp.ly;
      if (Math.abs(gp.lx) > 0.15) strafe += gp.lx;
      if (Math.abs(gp.rx) > 0.15) camCtl.yaw -= gp.rx * 2.2 * dt;
      if (Math.abs(gp.ry) > 0.15) camCtl.pitch = Math.max(-0.9, Math.min(0.6, camCtl.pitch - gp.ry * 1.8 * dt));
      if (gp.fire) input.fire = true;
      if (gp.jump) input.jump = true;
      if (gp.dodge && player.dodgeCooldown <= 0) dodge();
    }
    const f = new THREE.Vector3(-Math.sin(camCtl.yaw), 0, -Math.cos(camCtl.yaw));
    const r = new THREE.Vector3(Math.cos(camCtl.yaw), 0, -Math.sin(camCtl.yaw));
    const wish = new THREE.Vector3().addScaledVector(f, fwd).addScaledVector(r, strafe);
    if (wish.lengthSq() > 1) wish.normalize();
    const speed = 6.2;
    const accel = player.onGround ? 28 : 8;
    player.vel.x += (wish.x * speed - player.vel.x) * Math.min(1, accel * dt);
    player.vel.z += (wish.z * speed - player.vel.z) * Math.min(1, accel * dt);

    if (input.jump && player.onGround) {
      player.vel.y = 4.6; // apex ≈ 2.8 m at 3.72 m/s² (≈1.1 m on Earth)
      player.onGround = false;
      spawnDust(player.pos.x, player.pos.y, player.pos.z, 4, 0.8, 0.6, 0.8);
    }
    input.jump = false;

    if (!player.onGround) player.vel.y -= MARS_GRAVITY * dt;
    player.pos.addScaledVector(player.vel, dt);
    {
      const bx = player.pos.x, bz = player.pos.z;
      if (resolveColonyCollisions(player.pos, PLAYER_RADIUS, 'player')) {
        // wall sliding: cancel only the velocity component that pushed into the wall
        const px = player.pos.x - bx, pz = player.pos.z - bz, pl = Math.hypot(px, pz);
        if (pl > 1e-6) { const nx = px / pl, nz = pz / pl, vn = player.vel.x * nx + player.vel.z * nz; if (vn < 0) { player.vel.x -= vn * nx; player.vel.z -= vn * nz; } }
      }
    }
    const gy = marsWalkHeight(player.pos.x, player.pos.z);
    if (player.pos.y <= gy) {
      if (!player.onGround && player.vel.y < -2.5) spawnDust(player.pos.x, gy, player.pos.z, 6, 1.0, 0.7, 0.9);
      player.pos.y = gy; player.vel.y = 0; player.onGround = true;
    } else if (player.onGround && player.pos.y > gy + 0.05) {
      player.onGround = false;
    }
    if (player.onGround) player.pos.y = gy;
    player.dodgeCooldown = Math.max(0, player.dodgeCooldown - dt);
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    if (input.fire) fireBolt();

    const hs = Math.hypot(player.vel.x, player.vel.z);
    player.stepTimer += dt * hs * 1.25;
    // Titanium android: no whole-body bob (its own gait bobs the pelvis) so the soles stay planted on the terrain.
    const bob = (player.onGround && !player.android) ? Math.abs(Math.sin(player.stepTimer)) * 0.10 * Math.min(1, hs / 3) : 0;
    player.group.position.set(player.pos.x, player.pos.y + bob, player.pos.z);
    if (state.phase === 'combat' && player.android) player.group.rotation.y = camCtl.yaw + Math.PI;
    else if (hs > 0.4) player.group.rotation.y = Math.atan2(player.vel.x, player.vel.z);
    else player.group.rotation.y = camCtl.yaw + Math.PI;
    if (player.android) {
      updatePass2Robot(player.android, state.time, { moving: hs > 0.35 && player.onGround, jumping: !player.onGround, floaty: false });
      plantAndroidSoles();
    } else if (player.legs.length === 2) {
      player.legs[0].rotation.x = Math.sin(player.stepTimer) * 0.6 * Math.min(1, hs / 3);
      player.legs[1].rotation.x = -Math.sin(player.stepTimer) * 0.6 * Math.min(1, hs / 3);
    }
    if (player.onGround && hs > 1.5) {
      const s = Math.floor(player.stepTimer / Math.PI);
      if (s !== player._lastStep) { spawnDust(player.pos.x, player.pos.y, player.pos.z, 2, 0.5, 0.5, 0.6); player._lastStep = s; }
    }
    player.group.visible = !(player.invuln > 0 && Math.floor(state.time * 20) % 2 === 0);
  }

  function updateCameraFollow(dt) {
    const target = new THREE.Vector3(player.pos.x, player.pos.y + 1.7, player.pos.z);
    const off = new THREE.Vector3(Math.sin(camCtl.yaw) * Math.cos(camCtl.pitch), -Math.sin(camCtl.pitch), Math.cos(camCtl.yaw) * Math.cos(camCtl.pitch)).multiplyScalar(camCtl.dist);
    const desired = target.clone().add(off);
    const gy = marsTerrainHeight(desired.x, desired.z) + 0.6;
    if (desired.y < gy) desired.y = gy;
    camera.position.lerp(desired, Math.min(1, dt * 9));
    const fwd = new THREE.Vector3(-Math.sin(camCtl.yaw), 0, -Math.cos(camCtl.yaw));
    camera.lookAt(target.clone().addScaledVector(fwd, 3).add(new THREE.Vector3(0, 0.2, 0)));
  }

  // ---------------------------------------------------------------- alien AI
  function spearHit(a) {
    if (player.invuln > 0 || state.ended) return;
    state.playerHealth = Math.max(0, state.playerHealth - (a.kind === 'male' ? 14 : 10));
    player.invuln = 0.8;
    spawnSparks(new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z), 0xff5533);
    const d = new THREE.Vector3(player.pos.x - a.pos.x, 0, player.pos.z - a.pos.z).normalize();
    player.vel.addScaledVector(d, 4);
    if (state.playerHealth <= 0) endMission(false);
  }

  const ALIEN_MOTION_SCALE = 0.48; // ~48% of previous gait/travel speed (Eric: slow the motion down)

  function updateAlien(a, dt) {
    a.stateTime += dt;
    if (a.dead) {
      a.deathTime += dt;
      a.mixer.update(dt * Math.max(0, 1 - a.deathTime * 2));
      const k = Math.min(1, a.deathTime * 1.6);
      a.root.rotation.set(-Math.PI / 2 * k, a.yaw, 0);
      a.root.position.set(a.pos.x, a.pos.y + 0.3 * k, a.pos.z);
      if (a.deathTime > 4.0) a.root.visible = false;
      return;
    }
    const toP = new THREE.Vector3(player.pos.x - a.pos.x, 0, player.pos.z - a.pos.z);
    const dist = toP.length();
    const dir = dist > 0.001 ? toP.clone().divideScalar(dist) : new THREE.Vector3(0, 0, 1);
    a.leapCooldown -= dt; a.attackCooldown -= dt;
    a.visualHop = 0;

    if (a.airborne) {
      a.vy -= MARS_GRAVITY * dt;
      a.pos.y += a.vy * dt;
      a.pos.x += a.leapVel.x * ALIEN_MOTION_SCALE * dt; a.pos.z += a.leapVel.z * ALIEN_MOTION_SCALE * dt;
      resolveColonyCollisions(a.pos, ALIEN_RADIUS, 'alien');
      const gy = marsWalkHeight(a.pos.x, a.pos.z);
      playAnim(a, 'Combat_Run', 0.15, 0.7 * ALIEN_MOTION_SCALE);
      if (a.pos.y <= gy && a.vy < 0) {
        a.pos.y = gy; a.airborne = false; a.vy = 0;
        spawnDust(a.pos.x, gy, a.pos.z, 10, 1.4, 0.9, 1.1);
        a.state = 'landed'; a.stateTime = 0;
        if (dist < 3.0) spearHit(a);
      }
    } else {
      if (a.state === 'strike') {
        playAnim(a, 'Spear_Strike', 0.12, ALIEN_MOTION_SCALE);
        if (a.stateTime > 0.55 / ALIEN_MOTION_SCALE && !a.struck) { a.struck = true; if (dist < 3.2) spearHit(a); }
        if (a.stateTime > 1.4 / ALIEN_MOTION_SCALE) { a.state = 'stalk'; a.struck = false; }
      } else if (dist < 2.6 && a.attackCooldown <= 0) {
        a.state = 'strike'; a.stateTime = 0; a.struck = false; a.attackCooldown = 2.2;
      } else if (dist > 3.0) {
        const run = dist > 14;
        const moveSpeed = (run ? (a.kind === 'female' ? 6.4 : 5.8) : 2.4) * ALIEN_MOTION_SCALE;
        a.stridePhase += dt * (run ? 5.0 : 3.0) * ALIEN_MOTION_SCALE;
        const bound = 1 + 0.18 * Math.sin(a.stridePhase);
        a.pos.x += dir.x * moveSpeed * bound * dt; a.pos.z += dir.z * moveSpeed * bound * dt;
        if (resolveColonyCollisions(a.pos, ALIEN_RADIUS, 'alien')) {
          // blocked by a solid wall: slide along it toward the side that gets closer to the player
          a.wallSlide = (a.wallSlide || 0) + dt;
        }
        playAnim(a, run ? 'Combat_Run' : 'Stride_Walk', 0.25, ALIEN_MOTION_SCALE);
        a.state = run ? 'run' : 'stalk';
        const s = Math.floor(a.stridePhase / Math.PI);
        if (s !== a._lastStep) { a._lastStep = s; spawnDust(a.pos.x, a.pos.y, a.pos.z, 1, 0.5, 0.45, 0.55); }
        if (a.leapCooldown <= 0 && dist > 6 && dist < 22) {
          a.leapCooldown = 4 + Math.random() * 4;
          const apex = 2.6 + Math.random() * 1.8;
          a.vy = Math.sqrt(2 * MARS_GRAVITY * apex);
          const tFlight = 2 * a.vy / MARS_GRAVITY;
          const leapDist = Math.min(dist - 1.8, 12);
          a.leapVel.set(dir.x * leapDist / tFlight, 0, dir.z * leapDist / tFlight);
          a.airborne = true;
          spawnDust(a.pos.x, a.pos.y, a.pos.z, 6, 1.0, 0.8, 0.9);
        }
      } else {
        playAnim(a, 'Idle_Breathing', 0.3, 1.0);
        a.state = 'idle';
      }
      a.pos.y = marsWalkHeight(a.pos.x, a.pos.z);
      if (a.state === 'run') a.visualHop = Math.max(0, Math.sin(a.stridePhase)) * 0.28;
    }

    const targetYaw = Math.atan2(dir.x, dir.z);
    let dyaw = targetYaw - a.yaw; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    a.yaw += dyaw * Math.min(1, dt * 6);

    for (const o of aliens) {
      if (o === a || o.dead) continue;
      const dx = a.pos.x - o.pos.x, dz = a.pos.z - o.pos.z; const d = Math.hypot(dx, dz);
      if (d < 1.6 && d > 0.001) { a.pos.x += (dx / d) * (1.6 - d) * 0.5; a.pos.z += (dz / d) * (1.6 - d) * 0.5; }
    }
    if (!a.airborne) resolveColonyCollisions(a.pos, ALIEN_RADIUS, 'alien');

    a.mixer.update(dt);
    if (a.airborne) {
      a.root.position.set(a.pos.x, a.pos.y, a.pos.z);
      a.root.rotation.set(0, a.yaw, 0);
    } else {
      groundAlien(a);
      if (a.visualHop) a.root.position.y += a.visualHop;
    }
  }

  function updateBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      let remove = b.life <= 0;
      const p = b.mesh.position;
      if (!remove && p.y <= marsTerrainHeight(p.x, p.z)) { spawnDust(p.x, p.y, p.z, 3, 0.5, 0.6, 0.6); remove = true; }
      if (!remove) {
        for (const a of aliens) {
          if (a.dead) continue;
          const base = a.root.position.y;
          if (Math.hypot(p.x - a.pos.x, p.z - a.pos.z) < 0.75 && p.y > base + 0.1 && p.y < base + 2.2) {
            a.health -= 20; state.hits++;
            spawnSparks(p.clone(), 0x7ff4ff);
            remove = true;
            if (a.health <= 0) {
              a.dead = true; a.deathTime = 0; state.kills++; state.score += a.kind === 'male' ? 150 : 120;
              spawnDust(a.pos.x, a.pos.y, a.pos.z, 8, 1.2, 0.8, 1.0);
            } else state.score += 10;
            break;
          }
        }
      }
      if (remove) { scene.remove(b.mesh); bolts.splice(i, 1); }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life -= dt;
      s.vel.y -= MARS_GRAVITY * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.life <= 0) { scene.remove(s.mesh); s.mesh.geometry.dispose(); s.mesh.material.dispose(); sparks.splice(i, 1); }
    }
  }

  function updateWaves() {
    const alive = aliens.filter((a) => !a.dead).length;
    if (alive === 0 && state.wave > 0 && !state.ended) {
      waveDelay += lastDt;
      if (waveDelay > 3.0) {
        waveDelay = 0;
        if (state.wave < WAVES.length) { state.score += 250; startWave(state.wave); }
        else { state.score += 500; endMission(true); }
      }
    }
  }

  function updateBlinkers() {
    for (const b of blinkers) {
      if (b.kind === 'blink') b.obj.visible = Math.sin(state.time * 3 + b.phase) > 0.2;
      else if (b.kind === 'chase') b.glow.material.opacity = (((state.time * 2.5 + b.phase) % 3) < 1.5) ? 1 : 0.35;
    }
    for (const sp of colonySpinners) sp.rotation.y = state.time * 0.6;
  }

  function updateMenu() {
    skyUniforms.uSpace.value = 1; skyUniforms.uBandOpacity.value = 0;
    globe.visible = true; globeMat.uniforms.uOpacity.value = 1;
    globe.scale.set(900, 900, 1);
    camera.position.set(0, 0, 200);
    camera.lookAt(0, -60, -1000);
    camera.updateMatrixWorld(true);
    placeAhead(globe, 2400, 520, -520);
    hemiSphere.visible = false; jezeroPlane.visible = false; terrain.visible = false; rocks.visible = false; colony.visible = false; descentShip.visible = false;
    player.group.visible = false;
  }

  // ---------------------------------------------------------------- main loop
  let running = true;
  let disposed = false;
  let raf = 0;
  let lastDt = 1 / 60;
  function update(dt) {
    lastDt = dt;
    state.time += dt; state.phaseTime += dt;
    if (bannerTimer > 0) { bannerTimer -= dt; if (bannerTimer <= 0) el('banner').style.opacity = '0'; }
    updateBlinkers();
    updateDust(dt);
    updateCryo();

    if (state.phase === 'menu') updateMenu();
    else if (state.phase === 'descent') { player.group.visible = false; updateDescent(); }
    else if (state.phase === 'landing') { player.group.visible = false; updateLanding(); if (api.cameraOverride) { camera.position.set(...api.cameraOverride.pos); camera.lookAt(...api.cameraOverride.look); } }
    else if (state.phase === 'combat' || state.phase === 'end') {
      player.group.visible = true;
      if (state.phase === 'combat') updatePlayer(dt);
      else if (player.android) { updatePass2Robot(player.android, state.time, { moving: false, jumping: false, floaty: false }); plantAndroidSoles(); }
      for (const a of aliens) updateAlien(a, dt);
      updateBolts(dt);
      updateAirlocks(dt);
      updateRifle(dt);
      if (state.phase === 'combat') updateWaves();
      if (api.cameraOverride) { camera.position.set(...api.cameraOverride.pos); camera.lookAt(...api.cameraOverride.look); }
      else updateCameraFollow(dt);
    }
    sky.position.copy(camera.position);
    el('score').textContent = 'Score ' + state.score;
    el('wave').textContent = state.wave ? ('Wave ' + state.wave + ' / ' + WAVES.length + ' · Assassins left ' + aliens.filter((a) => !a.dead).length) : '';
    el('hp').style.width = state.playerHealth + '%';
    el('phase').textContent = { menu: 'Mission select', descent: 'Phase 1 · Orbital descent & landing approach', landing: 'Phase 2 · Colony touchdown', combat: 'Phase 3 · Ambush combat', end: state.victory ? 'Mission complete' : 'Mission failed' }[state.phase] || '';
    el('cross').style.display = state.phase === 'combat' ? 'block' : 'none';
  }

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    try { update(dt); } catch (e) { errors.push(String((e && e.stack) || e)); console.error(e); }
    renderer.render(scene, camera);
  }

  // ---------------------------------------------------------------- public API
  const api = {
    mission: MARS_AMBUSH_MISSION,
    state, scene, camera, renderer, player, aliens, errors,
    alienModels: ['stanley_alien_male_hero_v4.glb', 'stanley_alien_female_hero_v4.glb'],
    MARS_GRAVITY,
    terrainHeight: marsTerrainHeight,
    showMenu, start, restart, skipDescent, beginCombat,
    setPhaseDirect(p) {
      resetWorld(); menu.style.display = 'none';
      if (p === 'descent') setPhase('descent');
      if (p === 'landing') { setPhase('landing'); state.phaseTime = 1.5; updateLanding(); }
      if (p === 'combat') beginCombat();
    },
    setDescentProgress(f) { state.phaseTime = f * state.descentDuration; },
    spawnAlien,
    stageAmbushShot() {
      api.setPhaseDirect('combat');
      for (const a of aliens) scene.remove(a.root);
      aliens.length = 0;
      const m = spawnAlien('male', -3.2, 19.4);
      const f = spawnAlien('female', 2.4, 18.2);
      const f2 = spawnAlien('female', -6.4, 16.4);
      const m2 = spawnAlien('male', 6.2, 15.6);
      // lander parked at the edge of the pad so the ambush is clearly visible
      descentShip.position.set(PAD.x - 6.5, groundY(PAD.x, PAD.z) + SHIP_LANDED_OFFSET, PAD.z - 5.5);
      player.pos.set(0.0, marsWalkHeight(0.0, 24.5), 24.5);
      player.group.position.copy(player.pos);
      player.group.rotation.y = Math.PI;
      camCtl.yaw = 0.0; camCtl.pitch = -0.02;
      // female assassin mid-leap in a low-g arc toward the player
      f.airborne = true;
      f.vy = Math.sqrt(2 * MARS_GRAVITY * 3.4) * 0.35;
      const d = new THREE.Vector3(player.pos.x - f.pos.x, 0, player.pos.z - f.pos.z).normalize();
      f.leapVel.set(d.x * 2.2, 0, d.z * 2.2);
      f.pos.y = marsWalkHeight(f.pos.x, f.pos.z) + 2.1;
      f.root.position.set(f.pos.x, f.pos.y, f.pos.z);
      m.yaw = Math.atan2(player.pos.x - m.pos.x, player.pos.z - m.pos.z);
      bannerTimer = 0; el('banner').style.opacity = '0';
      api._shotCam = { pos: [4.4, player.pos.y + 2.7, 29.2], look: [-0.4, 1.5, 17.0] };
      api.cameraOverride = api._shotCam;
      return { male: m, female: f, female2: f2, male2: m2 };
    },
    applyShotCamera() {
      if (!api._shotCam) return;
      api.cameraOverride = api._shotCam;
      camera.position.set(...api._shotCam.pos);
      camera.lookAt(...api._shotCam.look);
      renderer.render(scene, camera);
    },
    clearShotCamera() { api.cameraOverride = null; },
    groundingReport() {
      const out = [];
      for (const a of aliens) {
        a.root.updateMatrixWorld(true);
        const soleY = lowestFootBoneY(a) - a.footBoneToSole;
        const terr = marsWalkHeight(a.pos.x, a.pos.z);
        out.push({ kind: a.kind, airborne: a.airborne, dead: a.dead, anim: a.currentName, soleY: +soleY.toFixed(3), terrainY: +terr.toFixed(3), gap: +(soleY - terr).toFixed(3), footBoneToSole: +a.footBoneToSole.toFixed(3), pos: [+a.pos.x.toFixed(2), +a.pos.z.toFixed(2)] });
      }
      const pg = marsWalkHeight(player.pos.x, player.pos.z);
      const pr = { kind: 'player', avatar: player.avatar, y: +player.pos.y.toFixed(3), terrainY: +pg.toFixed(3), gap: +(player.pos.y - pg).toFixed(3) };
      if (player.android) {
        const sole = androidSoleWorldY();
        pr.soleY = +sole.toFixed(3);
        pr.soleClearance = +(sole - pg).toFixed(3);
        const tl = player.android.getObjectByName('Thigh_L');
        pr.thighLRotX = tl ? +tl.rotation.x.toFixed(3) : null;
      }
      out.push(pr);
      return out;
    },
    structureGroundingReport() {
      const out = [];
      for (const c of colony.children) {
        const box = new THREE.Box3().setFromObject(c);
        const x = c.position.x, z = c.position.z;
        out.push({ x: +x.toFixed(1), z: +z.toFixed(1), groupY: +c.position.y.toFixed(3), terrainY: +marsTerrainHeight(x, z).toFixed(3), bboxMinY: +box.min.y.toFixed(3) });
      }
      return out;
    },
    simulate(seconds, step = 1 / 60) { const n = Math.round(seconds / step); for (let i = 0; i < n; i++) update(step); renderer.render(scene, camera); },
    renderOnce() { renderer.render(scene, camera); },
    fire: fireBolt,
    doorways, wallSegs, circleCols, boxCols, airlocks, collisionStats,
    resolveColonyCollisions,
    rifleInfo() {
      rifle.group.updateMatrixWorld(true);
      const mz = rifle.muzzle.getWorldPosition(new THREE.Vector3());
      const barrel = new THREE.Vector3(0, 0, 1).transformDirection(rifle.group.matrixWorld);
      const aim = aimDirection(new THREE.Vector3());
      const box = new THREE.Box3().setFromObject(rifle.group);
      const size = box.getSize(new THREE.Vector3());
      return { attached: rifle.attached, visible: rifle.group.visible, inScene: !!rifle.group.parent, muzzle: mz.toArray().map((v) => +v.toFixed(3)), barrelDir: barrel.toArray().map((v) => +v.toFixed(3)), aimDir: aim.toArray().map((v) => +v.toFixed(3)), barrelAimDot: +barrel.dot(aim).toFixed(4), size: size.toArray().map((v) => +v.toFixed(2)), shotsFromMuzzle: rifle.shotsFromMuzzle, lastShot: rifle.lastShot, flashOpacity: +rifle.flash.material.opacity.toFixed(3), laserVisible: rifle.laser.visible, meshes: rifle.group.children.length };
    },
    setPlayer(x, z, yaw) { player.pos.set(x, marsWalkHeight(x, z), z); player.vel.set(0, 0, 0); player.group.position.copy(player.pos); if (yaw != null) camCtl.yaw = yaw; },
    setKeys(codes) { keys.clear(); for (const c of codes) keys.add(c); },
    mobileGpu: MARS_MOBILE,
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false; cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove); window.removeEventListener('mouseup', onMouseUp); window.removeEventListener('resize', onResize);
      // Release every GPU resource owned by this mission: geometries, materials, textures (all map slots + shader uniforms), skeletons, render targets.
      const geos = new Set(), mats = new Set(), texs = new Set();
      const collectMat = (mat) => {
        if (!mat || mats.has(mat)) return;
        mats.add(mat);
        for (const k in mat) { const v = mat[k]; if (v && v.isTexture) texs.add(v); }
        if (mat.uniforms) for (const k in mat.uniforms) { const u = mat.uniforms[k]; const v = u && u.value; if (v && v.isTexture) texs.add(v); else if (Array.isArray(v)) for (const x of v) if (x && x.isTexture) texs.add(x); }
      };
      const collectRoot = (root) => {
        if (!root || !root.traverse) return;
        root.traverse((o) => {
          if (o.geometry) geos.add(o.geometry);
          if (o.skeleton) { if (o.skeleton.boneTexture) texs.add(o.skeleton.boneTexture); try { o.skeleton.dispose(); } catch (_) {} }
          if (Array.isArray(o.material)) o.material.forEach(collectMat); else collectMat(o.material);
          if (o.isInstancedMesh && o.dispose) { try { o.dispose(); } catch (_) {} }
        });
      };
      collectRoot(scene);
      collectRoot(maleGltf && maleGltf.scene);
      collectRoot(femaleGltf && femaleGltf.scene);
      if (cinemaEnv) texs.add(cinemaEnv);
      if (scene.environment) texs.add(scene.environment);
      if (scene.background && scene.background.isTexture) texs.add(scene.background);
      for (const t of [texHemi, texGlobe, texJezero, texHorizon, texRegolith]) if (t) texs.add(t);
      for (const g of geos) { try { g.dispose(); } catch (_) {} }
      for (const m of mats) { try { m.dispose(); } catch (_) {} }
      for (const t of texs) {
        try { t.dispose(); } catch (_) {}
        const im = t.image;
        if (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap && im.close) { try { im.close(); } catch (_) {} }
      }
      try { scene.clear(); } catch (_) {}
      hud.remove(); menu.remove();
      if (ownsRenderer) {
        try { renderer.renderLists && renderer.renderLists.dispose(); } catch (_) {}
        try { renderer.dispose(); } catch (_) {}
        try { renderer.forceContextLoss(); } catch (_) {}
        canvas.remove();
      }
      if (window.__marsAmbush === api) window.__marsAmbush = null;
    },
  };

  setColonyOpacity(0);
  if (opts.showMenu === false) start(); else showMenu();
  frame();
  return api;
}

export default createMarsAmbushMission;
