import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

function vrAppleTouchHere() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
}
function vrDownscaleTexHere(tex, maxSide) {
  const img = tex && tex.image;
  if (!img || !vrAppleTouchHere()) return;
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

// ============================================================================
// Vanguard Rift — Cinema-Quality 3D Atmospheric Re-entry & Plasma Wake
// 100% original MIT-licensed procedural GLSL shaders + Blender 4.3.2 GLB
// ============================================================================

const NOISE_GLSL = `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float vnoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.08 + vec3(13.1, 7.7, 5.3);
      a *= 0.48;
    }
    return v;
  }
`;

// ----------------------------------------------------------------------------
// 1. Detached Bow-Shock Compression Shell Shader (Crisp, Saturated, Filmic)
// ----------------------------------------------------------------------------
const BOW_SHOCK_VERT = `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  ${NOISE_GLSL}

  void main() {
    vUv = uv;
    vLocalPos = position;
    float downstream = clamp(1.0 - uv.y, 0.0, 1.0);
    float ripple = fbm(vec3(position.x * 1.6, position.y * 1.6, position.z * 0.85 + uTime * 8.5)) - 0.5;
    vec3 displaced = position + normal * (ripple * (0.05 + downstream * 0.16));
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BOW_SHOCK_FRAG = `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uOuterMode;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;

  ${NOISE_GLSL}

  void main() {
    float noseFactor = smoothstep(0.05, 1.0, vUv.y);
    float flankDist = abs(vUv.x - 0.5) * 2.0;

    vec3 flowPos = vec3(vLocalPos.x * 2.4, vLocalPos.y * 2.0 - uTime * 3.8, vLocalPos.z * 0.72 + uTime * 11.0);
    float n1 = fbm(flowPos);
    float n2 = fbm(flowPos * 2.3 + vec3(0.0, -uTime * 2.4, uTime * 7.5));
    float turb = smoothstep(0.24, 0.84, mix(n1, n2, 0.45));

    // Soften outer nose tip & flank boundaries organically with noise
    float edgeFade = 1.0 - smoothstep(0.54, 0.98, flankDist + (n1 - 0.5) * 0.25);
    float noseTipSoft = 1.0 - smoothstep(0.88, 1.0, vUv.y);
    float aftFade = smoothstep(0.0, 0.22, vUv.y) * noseTipSoft;

    float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
    float fresnel = pow(1.0 - ndv, 1.45);

    float heat = clamp(noseFactor * 0.86 + (1.0 - flankDist) * 0.44 + (turb - 0.45) * 0.48 - uOuterMode * 0.42, 0.0, 1.18);

    vec3 colViolet  = vec3(0.42, 0.08, 1.35);
    vec3 colMagenta = vec3(1.55, 0.10, 0.92);
    vec3 colOrange  = vec3(2.05, 0.50, 0.05);
    vec3 colGold    = vec3(2.25, 1.30, 0.35);
    vec3 colWhite   = vec3(2.50, 2.15, 1.70);

    vec3 col = mix(colViolet, colMagenta, smoothstep(0.06, 0.34, heat));
    col = mix(col, colOrange, smoothstep(0.30, 0.62, heat));
    col = mix(col, colGold, smoothstep(0.58, 0.86, heat));
    col = mix(col, colWhite, smoothstep(0.84, 1.10, heat));

    col += vec3(0.95, 0.08, 1.05) * smoothstep(0.45, 0.96, flankDist) * (0.4 + 0.75 * turb);

    float alpha = (0.26 + 0.74 * fresnel) * (0.24 + 0.96 * turb) * edgeFade * aftFade * uIntensity;
    alpha *= smoothstep(0.02, 0.20, heat + uOuterMode * 0.18);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
  }
`;

// ----------------------------------------------------------------------------
// 2. Volumetric Streaming Plasma Wake & Flap Tendril Ribbons Shader
// ----------------------------------------------------------------------------
const WAKE_VERT = `
  uniform float uTime;
  uniform float uWaveAmp;
  uniform float uSeed;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;

  ${NOISE_GLSL}

  void main() {
    vUv = uv;
    float d = uv.y;
    float wave = sin(d * 9.0 - uTime * 11.0 + uSeed * 6.28) * 0.52
               + cos(d * 15.0 - uTime * 16.5 + position.x * 2.4 + uSeed * 3.1) * 0.48;
    float turb = fbm(vec3(position.x * 0.95, position.y * 0.95, d * 3.8 - uTime * 6.0 + uSeed)) - 0.5;
    vec3 p = position;
    float spread = pow(d, 1.25) * uWaveAmp;
    p.x += (wave * 0.42 + turb * 1.15) * spread;
    p.y += (cos(d * 7.5 - uTime * 9.5 + uSeed) * 0.35 + turb * 0.95) * spread;

    vec4 wp = modelMatrix * vec4(p, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WAKE_FRAG = `
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform float uMagentaBias;
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vViewDir;

  ${NOISE_GLSL}

  void main() {
    float d = vUv.y;
    float across = abs(vUv.x - 0.5) * 2.0;

    vec3 q1 = vec3(vUv.x * 6.5 + uSeed, d * 3.4 - uTime * 5.2, uTime * 0.75 + uSeed);
    vec3 q2 = vec3(vUv.x * 13.5 - uSeed * 1.9, d * 8.2 - uTime * 10.5, uTime * 1.35);
    float f1 = fbm(q1);
    float f2 = fbm(q2);
    float raw = f1 * 0.58 + f2 * 0.46;
    float filaments = smoothstep(0.38, 0.84, raw);
    float fineCore  = smoothstep(0.56, 0.90, raw);

    vec3 cGold    = vec3(2.15, 1.38, 0.42);
    vec3 cOrange  = vec3(1.90, 0.44, 0.05);
    vec3 cMagenta = vec3(1.58, 0.10, 1.05);
    vec3 cViolet  = vec3(0.48, 0.12, 1.55);
    vec3 cCyan    = vec3(0.18, 0.62, 1.45);

    float t = clamp(d * 1.12 + uMagentaBias * 0.42 - (f2 - 0.5) * 0.30, 0.0, 1.0);
    vec3 col = mix(cGold, cOrange, smoothstep(0.0, 0.22, t));
    col = mix(col, cMagenta, smoothstep(0.16, 0.52, t));
    col = mix(col, cViolet, smoothstep(0.50, 0.84, t));
    col = mix(col, cCyan, smoothstep(0.76, 1.0, t) * 0.50);

    col += mix(vec3(0.95, 0.55, 0.15), vec3(0.85, 0.15, 0.95), smoothstep(0.15, 0.65, t)) * fineCore * 0.65;

    float headFade = smoothstep(0.0, 0.09, d);
    float tailFade = pow(1.0 - smoothstep(0.14, 1.0, d), 1.55);
    // Turbulent noisy edge dissolution so no hard geometric ribbon border ever appears
    float noisyAcross = across + (f1 - 0.5) * 0.58;
    float sideFade = 1.0 - smoothstep(0.28, 0.94, noisyAcross);

    float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
    float softEdge = smoothstep(0.02, 0.38, ndv + 0.14);

    float alpha = filaments * headFade * tailFade * sideFade * softEdge * uOpacity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
  }
`;

// ----------------------------------------------------------------------------
// 3. Earth Thin Razor-Sharp Rayleigh-Blue Atmospheric Limb Shader
// ----------------------------------------------------------------------------
const ATMO_VERT = `
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const ATMO_FRAG = `
  uniform vec3 uSunDir;
  varying vec3 vNormalW;
  varying vec3 vViewDir;
  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDir);
    float ndv = max(0.0, dot(N, V));
    float rim = pow(1.0 - ndv, 5.2);
    float limb = pow(1.0 - ndv, 11.0);
    float sun = dot(N, normalize(uSunDir));
    float dayMask = smoothstep(-0.28, 0.45, sun);
    float terminator = exp(-pow((sun + 0.06) * 5.0, 2.0));

    vec3 rayleigh = vec3(0.10, 0.42, 1.25) * rim * (0.25 + 0.85 * dayMask);
    vec3 cyanEdge = vec3(0.32, 0.76, 1.55) * limb * (0.35 + 0.85 * dayMask);
    vec3 sunset   = vec3(1.15, 0.34, 0.08) * terminator * rim * 0.65;

    vec3 col = rayleigh + cyanEdge + sunset;
    float alpha = clamp((rim * 0.65 + limb * 0.75) * (0.22 + 0.78 * dayMask + terminator * 0.35), 0.0, 0.82);
    gl_FragColor = vec4(col, alpha);
  }
`;

// ----------------------------------------------------------------------------
// 4. Procedural PMREM Environment Map
// ----------------------------------------------------------------------------
function buildPlasmaEnvMap(renderer) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x03050c);

    const plasmaPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.75, 0.14), side: THREE.DoubleSide })
    );
    plasmaPlane.position.set(0, -8, 4);
    plasmaPlane.rotation.x = Math.PI * 0.5;
    envScene.add(plasmaPlane);

    const bowCard = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.2, 1.4), side: THREE.DoubleSide })
    );
    bowCard.position.set(0, -3, 14);
    bowCard.lookAt(0, 0, 0);
    envScene.add(bowCard);

    for (const side of [-1, 1]) {
      const magCard = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 12),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.18, 1.45), side: THREE.DoubleSide })
      );
      magCard.position.set(side * 14, 2.5, -3);
      magCard.lookAt(0, 0, 0);
      envScene.add(magCard);
    }

    const earthBounce = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 18),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0.20, 0.55, 1.35), side: THREE.DoubleSide })
    );
    earthBounce.position.set(-12, -10, -8);
    earthBounce.lookAt(0, 0, 0);
    envScene.add(earthBounce);

    const sunStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(22, 3.5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.5, 2.8), side: THREE.DoubleSide })
    );
    sunStrip.position.set(10, 13, 6);
    sunStrip.lookAt(0, 0, 0);
    envScene.add(sunStrip);

    const rt = pmrem.fromScene(envScene, 0.03);
    pmrem.dispose();
    return rt.texture;
  } catch (e) {
    console.warn("Reentry PMREM skipped:", e);
    return null;
  }
}

// ----------------------------------------------------------------------------
// 5. Curved Detached Bow-Shock Shell
// ----------------------------------------------------------------------------
function makeBowShockGeometry(pad = 0.18, arcRatio = 1.06) {
  const segsU = 36;
  const segsV = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  const R = 0.94 + pad;
  const zNose = 5.2 + pad * 1.15;
  const zOgive = 1.6;
  const zAft = -4.9;

  const hullRad = (z) => {
    if (z <= zOgive) return R;
    const t = Math.max(0, Math.min(1, (zNose - z) / (zNose - zOgive)));
    return R * Math.pow(Math.sin(t * Math.PI * 0.5), 0.72);
  };

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const z = zAft + (zNose - zAft) * (1.0 - Math.pow(1.0 - v, 1.15));
    const rad = Math.max(0.06, hullRad(z));
    const flare = (1.0 - v) * (0.34 + pad * 0.7);

    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const ang = (u - 0.5) * Math.PI * arcRatio;
      const x = Math.sin(ang) * (rad + flare * 0.75);
      const y = -Math.cos(ang) * (rad + flare * 0.28) + (1.0 - v) * 0.08;
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ----------------------------------------------------------------------------
// 6. Curved Streaming Plasma Ribbon / Flap Wake Sheet
// ----------------------------------------------------------------------------
function makeWakeRibbonGeometry(widthStart, widthEnd, length, curlY = 2.6, curlX = 0.0, segsU = 10, segsV = 30) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const w = widthStart + (widthEnd - widthStart) * Math.pow(v, 0.85);
    const cz = -v * length;
    const cy = Math.pow(v, 1.15) * curlY;
    const cx = Math.pow(v, 1.28) * curlX;
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const s = (u - 0.5) * 2.0;
      const arcY = (1.0 - s * s) * 0.20 * (0.3 + v);
      positions.push(cx + s * w * 0.5, cy + arcY, cz);
      uvs.push(u, v);
    }
  }
  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ----------------------------------------------------------------------------
// 7. Volumetric Plasma Wake Cone Shell
// ----------------------------------------------------------------------------
function makeWakeConeGeometry(rStart, rEnd, length, liftY = 3.0, segsU = 32, segsV = 28) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    const rx = rStart + (rEnd - rStart) * Math.pow(v, 0.9);
    const ry = rx * 0.68;
    const cz = -v * length;
    const cy = Math.pow(v, 1.15) * liftY;
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU;
      const ang = u * Math.PI * 2.0;
      positions.push(Math.cos(ang) * rx, cy + Math.sin(ang) * ry, cz);
      uvs.push(u, v);
    }
  }
  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ----------------------------------------------------------------------------
// 8. Procedural Night-Side City Lights Texture
// ----------------------------------------------------------------------------
function makeCityLightsTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, 512, 256);
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let cl = 0; cl < 34; cl++) {
    const cx = rand() * 512;
    const cy = 36 + rand() * 184;
    const count = 10 + Math.floor(rand() * 24);
    for (let i = 0; i < count; i++) {
      const x = (cx + (rand() - 0.5) * 34 + 512) % 512;
      const y = Math.max(8, Math.min(248, cy + (rand() - 0.5) * 18));
      const r = 0.6 + rand() * 1.6;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
      g.addColorStop(0, "rgba(255, 206, 120, 0.95)");
      g.addColorStop(0.5, "rgba(255, 145, 50, 0.35)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// Main Factory: createReentryScene(renderer)
// ============================================================================
export function createReentryScene(renderer) {
  const root = new THREE.Group();
  root.name = "reentry-root";
  root.visible = false;

  const envMap = buildPlasmaEnvMap(renderer);
  const shaderUniforms = [];

  // A. Crisp Deep-Space Starfield
  const starCount = 1600;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const rad = 160 + Math.random() * 130;
    starPos[i * 3]     = rad * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = rad * Math.cos(phi);
    starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    const temp = Math.random();
    const bright = 0.38 + Math.pow(Math.random(), 2.4) * 0.62;
    starCol[i * 3]     = bright * (temp > 0.7 ? 1.0 : 0.80);
    starCol[i * 3 + 1] = bright * (temp > 0.35 ? 0.94 : 0.86);
    starCol[i * 3 + 2] = bright * (temp < 0.5 ? 1.0 : 0.82);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      size: 1.5,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      fog: false,
      depthWrite: false,
    })
  );
  root.add(starPoints);

  // B. Moody Orbital Earth Limb
  const earthGroup = new THREE.Group();
  earthGroup.position.set(-2.0, -96.8, -14.0);
  root.add(earthGroup);

  const texLoader = new THREE.TextureLoader();
  const earthTex = texLoader.load("./textures/earth.jpg", (t) => vrDownscaleTexHere(t, 1024));
  earthTex.colorSpace = THREE.SRGBColorSpace;
  earthTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const cloudTex = texLoader.load("./textures/earth_clouds.jpg", (t) => vrDownscaleTexHere(t, 1024));
  cloudTex.colorSpace = THREE.SRGBColorSpace;
  const cityTex = makeCityLightsTexture();

  const EARTH_R = 88.0;
  const earthMesh = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R, 72, 48),
    new THREE.MeshStandardMaterial({
      map: earthTex,
      color: new THREE.Color(0x52749e),
      roughness: 0.86,
      metalness: 0.05,
      emissiveMap: cityTex,
      emissive: new THREE.Color(0xffb454),
      emissiveIntensity: 0.85,
    })
  );
  earthMesh.rotation.set(0.32, -1.75, 0.18);
  earthGroup.add(earthMesh);

  const cloudMesh = new THREE.Mesh(
    new THREE.SphereGeometry(EARTH_R + 0.35, 64, 42),
    new THREE.MeshStandardMaterial({
      map: cloudTex,
      alphaMap: cloudTex,
      color: new THREE.Color(0x88a8cc),
      transparent: true,
      opacity: 0.44,
      roughness: 0.95,
      metalness: 0.0,
      depthWrite: false,
    })
  );
  cloudMesh.rotation.copy(earthMesh.rotation);
  earthGroup.add(cloudMesh);

  const sunDir = new THREE.Vector3(0.82, 0.22, -0.45).normalize();
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: ATMO_VERT,
    fragmentShader: ATMO_FRAG,
    uniforms: { uSunDir: { value: sunDir } },
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    depthWrite: false,
    fog: false,
  });
  earthGroup.add(new THREE.Mesh(new THREE.SphereGeometry(EARTH_R + 1.85, 64, 42), atmoMat));

  // C. Hero Spacecraft Rig (Blender 4.3.2 reentry_ship.glb)
  const shipRig = new THREE.Group();
  root.add(shipRig);
  const shipBody = new THREE.Group();
  shipRig.add(shipBody);

  let hotEdgeMat = null;
  let engineInnerMat = null;
  let glbLoaded = false;

  new GLTFLoader().load(
    "./assets/models/reentry_ship.glb?v=1515",
    (gltf) => {
      const model = gltf.scene;
      model.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        obj.castShadow = false;
        obj.receiveShadow = false;
        const m = obj.material;
        if (envMap) {
          m.envMap = envMap;
          if (obj.name.includes("Steel") || obj.name.includes("FlapsSteel") || obj.name.includes("EngineBells")) {
            m.envMapIntensity = 2.1;
            m.metalness = Math.max(m.metalness ?? 0.94, 0.94);
            m.roughness = Math.min(m.roughness ?? 0.20, 0.20);
          } else if (obj.name.includes("Tiles") || obj.name.includes("Heatshield")) {
            m.envMapIntensity = 0.35;
            m.roughness = 0.86;
          } else {
            m.envMapIntensity = 1.15;
          }
          m.needsUpdate = true;
        }
        if (obj.name === "FlapsHotEdge") {
          hotEdgeMat = m;
          m.emissive = new THREE.Color(0xff4a10);
          m.emissiveIntensity = 3.0;
        }
        if (obj.name === "EngineThroats") {
          engineInnerMat = m;
          m.emissive = new THREE.Color(0xff6218);
          m.emissiveIntensity = 0.55;
        }
      });
      shipBody.add(model);
      glbLoaded = true;
    },
    undefined,
    (err) => console.warn("Reentry ship GLB load warning:", err)
  );

  // D. Multi-Zone Custom GLSL Re-entry Plasma Layers
  const plasmaGroup = new THREE.Group();
  shipBody.add(plasmaGroup);

  const bowUniformsInner = { uTime: { value: 0 }, uIntensity: { value: 0.72 }, uOuterMode: { value: 0.0 } };
  shaderUniforms.push(bowUniformsInner);
  plasmaGroup.add(new THREE.Mesh(
    makeBowShockGeometry(0.14, 1.04),
    new THREE.ShaderMaterial({
      vertexShader: BOW_SHOCK_VERT,
      fragmentShader: BOW_SHOCK_FRAG,
      uniforms: bowUniformsInner,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    })
  ));

  const bowUniformsOuter = { uTime: { value: 0 }, uIntensity: { value: 0.36 }, uOuterMode: { value: 1.0 } };
  shaderUniforms.push(bowUniformsOuter);
  plasmaGroup.add(new THREE.Mesh(
    makeBowShockGeometry(0.42, 1.18),
    new THREE.ShaderMaterial({
      vertexShader: BOW_SHOCK_VERT,
      fragmentShader: BOW_SHOCK_FRAG,
      uniforms: bowUniformsOuter,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    })
  ));

  const wakeCones = [
    { rStart: 1.15, rEnd: 4.4, len: 18.0, liftY: 4.4, amp: 1.05, op: 0.34, mag: 0.30, seed: 0.13, zOff: -3.4, yOff: -0.35 },
    { rStart: 1.50, rEnd: 6.2, len: 23.0, liftY: 6.0, amp: 1.55, op: 0.26, mag: 0.72, seed: 1.47, zOff: -2.8, yOff: -0.10 },
  ];
  for (const cfg of wakeCones) {
    const u = {
      uTime: { value: 0 },
      uWaveAmp: { value: cfg.amp },
      uSeed: { value: cfg.seed },
      uOpacity: { value: cfg.op },
      uMagentaBias: { value: cfg.mag },
    };
    shaderUniforms.push(u);
    const mesh = new THREE.Mesh(
      makeWakeConeGeometry(cfg.rStart, cfg.rEnd, cfg.len, cfg.liftY),
      new THREE.ShaderMaterial({
        vertexShader: WAKE_VERT,
        fragmentShader: WAKE_FRAG,
        uniforms: u,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      })
    );
    mesh.position.set(0, cfg.yOff, cfg.zOff);
    plasmaGroup.add(mesh);
  }

  const ribbonSpecs = [
    { x:  1.45, y: -0.16, z:  2.70, w0: 0.70, w1: 2.9, len: 16.5, cy: 4.6, cx:  1.4, rotZ:  0.40, op: 0.48, mag: 0.38, seed: 3.1 },
    { x: -1.45, y: -0.16, z:  2.70, w0: 0.70, w1: 2.9, len: 16.5, cy: 4.6, cx: -1.4, rotZ: -0.40, op: 0.48, mag: 0.38, seed: 4.7 },
    { x:  1.95, y: -0.18, z: -3.20, w0: 1.15, w1: 4.4, len: 18.5, cy: 5.2, cx:  1.8, rotZ:  0.32, op: 0.54, mag: 0.52, seed: 5.3 },
    { x: -1.95, y: -0.18, z: -3.20, w0: 1.15, w1: 4.4, len: 18.5, cy: 5.2, cx: -1.8, rotZ: -0.32, op: 0.54, mag: 0.52, seed: 6.9 },
    { x:  0.00, y: -0.92, z:  3.80, w0: 1.35, w1: 4.6, len: 17.5, cy: 5.2, cx:  0.0, rotZ:  0.00, op: 0.56, mag: 0.16, seed: 8.2 },
    { x:  0.00, y:  0.95, z: -1.20, w0: 1.50, w1: 5.2, len: 19.5, cy: 5.8, cx:  0.0, rotZ:  0.00, op: 0.34, mag: 0.88, seed: 9.4 },
  ];
  for (const r of ribbonSpecs) {
    const u = {
      uTime: { value: 0 },
      uWaveAmp: { value: 1.25 },
      uSeed: { value: r.seed },
      uOpacity: { value: r.op },
      uMagentaBias: { value: r.mag },
    };
    shaderUniforms.push(u);
    const mesh = new THREE.Mesh(
      makeWakeRibbonGeometry(r.w0, r.w1, r.len, r.cy, r.cx),
      new THREE.ShaderMaterial({
        vertexShader: WAKE_VERT,
        fragmentShader: WAKE_FRAG,
        uniforms: u,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      })
    );
    mesh.position.set(r.x, r.y, r.z);
    mesh.rotation.z = r.rotZ;
    plasmaGroup.add(mesh);
  }

  // E. Hypersonic Streaking Plasma Embers & Sparks (peeling directly off bow heat shield & underside hull)
  const EMBER_COUNT = 280;
  const emberPos = new Float32Array(EMBER_COUNT * 6);
  const emberCol = new Float32Array(EMBER_COUNT * 6);
  const emberMeta = [];
  function spawnEmberOnHull(target, initialSpread = false) {
    // Hull ogive runs from z = -4.6 (aft) to z = +3.6 (bow heat shield); never spawn ahead of nose!
    const zSpawn = 3.4 - Math.random() * 7.4;
    const tOgive = zSpawn <= 1.5 ? 1.0 : Math.max(0.18, Math.min(1.0, (4.2 - zSpawn) / 2.7));
    const hullR = 0.96 * Math.pow(Math.sin(tOgive * Math.PI * 0.5), 0.72);
    const ang = (Math.random() - 0.5) * Math.PI * 1.08;
    const sx = Math.sin(ang) * (hullR + Math.random() * 0.16);
    const sy = -Math.cos(ang) * (hullR * 0.92) + (Math.random() - 0.35) * 0.16;
    const driftY = 0.20 + Math.random() * 0.24;
    const driftX = (sx >= 0 ? 1 : -1) * (0.04 + Math.random() * 0.14) + (Math.random() - 0.5) * 0.08;
    const travel = initialSpread ? Math.random() * 19.0 : 0;
    target.x = sx + driftX * travel;
    target.y = sy + driftY * travel;
    target.z = zSpawn - travel;
    target.driftY = driftY;
    target.driftX = driftX;
  }
  for (let i = 0; i < EMBER_COUNT; i++) {
    const isMagenta = Math.random() > 0.50;
    const meta = {
      x: 0,
      y: 0,
      z: 0,
      speed: 22.0 + Math.random() * 28.0,
      len: 0.85 + Math.random() * 2.1,
      driftY: 0.22,
      driftX: 0,
      isMagenta,
    };
    spawnEmberOnHull(meta, true);
    emberMeta.push(meta);
    const c = isMagenta
      ? [1.0, 0.20, 0.88]
      : Math.random() > 0.35
        ? [1.0, 0.55, 0.14]
        : [1.0, 0.92, 0.72];
    for (let k = 0; k < 2; k++) {
      const fade = k === 0 ? 0.95 : 0.08;
      emberCol[i * 6 + k * 3]     = c[0] * fade;
      emberCol[i * 6 + k * 3 + 1] = c[1] * fade;
      emberCol[i * 6 + k * 3 + 2] = c[2] * fade;
    }
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute("color", new THREE.BufferAttribute(emberCol, 3));
  plasmaGroup.add(new THREE.LineSegments(
    emberGeo,
    new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  ));

  // F. Dynamic Physical Plasma Lighting
  const bowLight = new THREE.PointLight(0xffb866, 16.0, 20, 1.5);
  bowLight.position.set(1.2, -2.0, 5.4);
  shipBody.add(bowLight);

  const bellyLight = new THREE.PointLight(0xff5e18, 20.0, 22, 1.5);
  bellyLight.position.set(2.2, -2.2, 0.4);
  shipBody.add(bellyLight);

  const wakeMagentaLight = new THREE.PointLight(0xd926ff, 15.0, 24, 1.4);
  wakeMagentaLight.position.set(3.2, 2.4, -3.2);
  shipBody.add(wakeMagentaLight);

  const earthFillLight = new THREE.DirectionalLight(0x3a82ff, 0.55);
  earthFillLight.position.set(-14, -18, 8);
  root.add(earthFillLight);

  const orbitalSunLight = new THREE.DirectionalLight(0xfff0d8, 1.05);
  orbitalSunLight.position.set(26, 12, -8);
  root.add(orbitalSunLight);

  // G. Per-Frame Cinematic Update
  let lastT = 0;

  function update(time, camera) {
    root.visible = true;
    const dt = Math.min(0.05, Math.max(0.001, lastT ? time - lastT : 0.016));
    lastT = time;

    for (const u of shaderUniforms) {
      u.uTime.value = time;
    }

    const pulse = 1.0 + 0.10 * Math.sin(time * 1.45) + 0.05 * Math.sin(time * 6.3);
    const flicker = 1.0 + 0.08 * Math.sin(time * 19.3) + 0.05 * Math.cos(time * 31.7);
    bowUniformsInner.uIntensity.value = 0.72 * pulse;
    bowUniformsOuter.uIntensity.value = 0.36 * pulse;

    bowLight.intensity = 16.0 * pulse * flicker;
    bellyLight.intensity = 20.0 * pulse * (1.0 + 0.08 * Math.cos(time * 14.1));
    wakeMagentaLight.intensity = 15.5 * (1.0 + 0.14 * Math.sin(time * 2.7));

    if (hotEdgeMat) {
      hotEdgeMat.emissiveIntensity = 2.6 + 0.85 * pulse * flicker;
    }
    if (engineInnerMat) {
      const burnCycle = Math.pow(Math.max(0, Math.sin(time * 0.35)), 6.0);
      engineInnerMat.emissiveIntensity = 0.45 + burnCycle * 2.4;
    }

    const bank = Math.sin(time * 0.38) * 0.08 + Math.sin(time * 1.8) * 0.012;
    const pitchAoA = -0.36 + Math.sin(time * 0.52) * 0.035;
    const yaw = 1.12 + Math.cos(time * 0.28) * 0.06;
    shipBody.rotation.set(pitchAoA, yaw, -0.08 + bank, "YXZ");

    shipRig.position.set(
      Math.sin(time * 11.7) * 0.015,
      1.15 + Math.sin(time * 0.65) * 0.10 + Math.cos(time * 14.3) * 0.014,
      0
    );

    const posArr = emberGeo.attributes.position.array;
    for (let i = 0; i < EMBER_COUNT; i++) {
      const e = emberMeta[i];
      e.z -= e.speed * dt;
      e.y += e.speed * e.driftY * dt;
      e.x += e.speed * e.driftX * dt;
      if (e.z < -20.0 || e.y > 12.0) {
        spawnEmberOnHull(e, false);
      }
      const idx = i * 6;
      // Head at current hull/wake point; tail strictly trails aft along -Z (never ahead of the ship)
      posArr[idx]     = e.x;
      posArr[idx + 1] = e.y;
      posArr[idx + 2] = e.z;
      posArr[idx + 3] = e.x + e.driftX * e.len;
      posArr[idx + 4] = e.y + e.driftY * e.len;
      posArr[idx + 5] = e.z - e.len;
    }
    emberGeo.attributes.position.needsUpdate = true;

    earthMesh.rotation.y = -1.75 + time * 0.007;
    cloudMesh.rotation.y = -1.75 + time * 0.010;
    starPoints.rotation.y = time * 0.003;

    const aspect = camera.aspect || (16 / 9);
    const portrait = aspect < 0.85;
    const sweep = Math.sin(time * 0.20);
    const shakeX = Math.sin(time * 17.3) * 0.012 + Math.cos(time * 29.1) * 0.008;
    const shakeY = Math.cos(time * 19.7) * 0.012 + Math.sin(time * 23.4) * 0.008;

    camera.fov = portrait ? 52 : 44;
    camera.up.set(0, 1, 0);
    camera.updateProjectionMatrix();

    if (portrait) {
      camera.position.set(
        2.2 + sweep * 1.0 + shakeX,
        2.4 + Math.cos(time * 0.25) * 0.35 + shakeY,
        14.8 + Math.sin(time * 0.18) * 0.8
      );
      camera.lookAt(-0.4, 0.45, -0.5);
    } else {
      camera.position.set(
        3.1 + sweep * 1.2 + shakeX,
        2.05 + Math.cos(time * 0.24) * 0.35 + shakeY,
        12.0 + Math.sin(time * 0.16) * 0.75
      );
      camera.lookAt(-2.35, 0.75, -0.45);
    }
  }

  return {
    root,
    update,
    hide() {
      root.visible = false;
    },
    isReady() {
      return glbLoaded;
    },
  };
}
