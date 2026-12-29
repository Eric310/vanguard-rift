/** Swirling 3D relativistic Wormhole Portal for intergalactic transit. */
import * as THREE from "three";

function makeVortexMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uInner: { value: new THREE.Color(0x5cf0ff) },
      uMid: { value: new THREE.Color(0x7c4dff) },
      uOuter: { value: new THREE.Color(0xffb86c) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uInner;
      uniform vec3 uMid;
      uniform vec3 uOuter;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0 || r < 0.16) discard;
        float ang = atan(p.y, p.x);
        float twist = ang + 6.5 / (r + 0.18) - uTime * 2.4;
        float arms = 0.5 + 0.5 * sin(twist * 4.0 + sin(r * 14.0 - uTime * 3.0) * 1.1);
        float fine = 0.5 + 0.5 * sin(twist * 9.0 - r * 18.0 + uTime * 4.2);
        float band = smoothstep(0.16, 0.34, r) * (1.0 - smoothstep(0.76, 1.0, r));
        float photonRing = exp(-pow((r - 0.34) / 0.055, 2.0)) * 1.5;
        vec3 col = mix(uInner, uMid, smoothstep(0.24, 0.68, r));
        col = mix(col, uOuter, smoothstep(0.66, 0.96, r) * 0.65);
        float glow = (0.35 + 0.65 * arms) * (0.7 + 0.3 * fine) * band + photonRing;
        float alpha = clamp(glow * 0.92, 0.0, 0.98);
        gl_FragColor = vec4(col * (1.0 + photonRing * 0.6), alpha);
      }
    `,
  });
}

function makeEventHorizonMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uEdge: { value: new THREE.Color(0x74f2ff) },
      uViolet: { value: new THREE.Color(0x9a5cff) },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNorm = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uEdge;
      uniform vec3 uViolet;
      uniform float uTime;
      varying vec3 vNorm;
      varying vec3 vView;
      void main() {
        float ndv = clamp(dot(vNorm, vView), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 3.2);
        float pulse = 0.85 + 0.15 * sin(uTime * 3.2);
        vec3 core = vec3(0.015, 0.01, 0.055);
        vec3 rim = mix(uViolet, uEdge, fresnel) * fresnel * 1.9 * pulse;
        gl_FragColor = vec4(core + rim, 0.98);
      }
    `,
  });
}

export function createWormholePortal() {
  const root = new THREE.Group();
  root.visible = false;

  // 1. Dark gravitational-lensing core
  const horizonMat = makeEventHorizonMaterial();
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 48, 32), horizonMat);
  root.add(core);

  // 2. Swirling main vortex disc
  const vortexMat = makeVortexMaterial();
  const vortexDisc = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), vortexMat);
  root.add(vortexDisc);

  // 3. Outer glowing accretion / lensing rings (counter-rotating)
  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.035, 16, 96),
    new THREE.MeshBasicMaterial({ color: 0x62efff, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  const midRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.72, 0.028, 16, 84),
    new THREE.MeshBasicMaterial({ color: 0xaa6eff, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  midRing.rotation.x = 0.42;
  midRing.rotation.y = 0.28;

  const goldRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.08, 0.018, 12, 96),
    new THREE.MeshBasicMaterial({ color: 0xffc478, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  goldRing.rotation.x = -0.35;
  root.add(outerRing, midRing, goldRing);

  // 4. Approach beacon ring (facing incoming ships)
  const beaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.28, 0.014, 10, 72),
    new THREE.MeshBasicMaterial({ color: 0x5cf0ff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  beaconRing.position.z = -0.32;
  root.add(beaconRing);

  // 5. Spiraling energy motes
  const moteCount = 96;
  const positions = new Float32Array(moteCount * 3);
  const colors = new Float32Array(moteCount * 3);
  const seeds = [];
  const c1 = new THREE.Color(0x6cf4ff);
  const c2 = new THREE.Color(0xb270ff);
  const c3 = new THREE.Color(0xffcf88);
  for (let i = 0; i < moteCount; i++) {
    const a = (i / moteCount) * Math.PI * 2;
    const rad = 0.36 + (i % 12) / 12 * 0.82;
    const zOff = ((i * 37) % 100 / 100 - 0.5) * 0.42;
    seeds.push({ a, rad, zOff, speed: 0.55 + (i % 7) * 0.14 });
    positions[i * 3] = Math.cos(a) * rad;
    positions[i * 3 + 1] = Math.sin(a) * rad;
    positions[i * 3 + 2] = zOff;
    const col = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  moteGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ size: 0.9, vertexColors: true, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  root.add(motes);

  // Subtle local point light so passing spacecraft catch cyan-violet wormhole reflections
  const portalLight = new THREE.PointLight(0x7c8cff, 2.6, 65, 1.5);
  root.add(portalLight);

  root.userData = {
    horizonMat,
    vortexMat,
    vortexDisc,
    outerRing,
    midRing,
    goldRing,
    beaconRing,
    motes,
    moteGeo,
    seeds,
  };
  return root;
}

export function updateWormholePortal(portal, cfg, time, cameraPos) {
  if (!portal) return;
  if (!cfg) {
    portal.visible = false;
    return;
  }
  portal.visible = true;
  portal.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
  portal.scale.setScalar(cfg.radius || 15);
  if (cameraPos) portal.lookAt(cameraPos);

  const u = portal.userData;
  u.vortexMat.uniforms.uTime.value = time;
  u.horizonMat.uniforms.uTime.value = time;
  u.outerRing.rotation.z = time * 0.65;
  u.midRing.rotation.z = -time * 0.95;
  u.midRing.rotation.x = 0.42 + Math.sin(time * 0.5) * 0.14;
  u.goldRing.rotation.z = time * 0.42;
  u.goldRing.rotation.y = Math.cos(time * 0.45) * 0.22;
  const pulse = 1.0 + Math.sin(time * 2.8) * 0.05;
  u.beaconRing.scale.setScalar(pulse);
  u.beaconRing.rotation.z = -time * 0.35;

  const pos = u.moteGeo.attributes.position;
  for (let i = 0; i < u.seeds.length; i++) {
    const s = u.seeds[i];
    const phase = (time * s.speed + i * 0.07) % 1.0;
    const rad = 1.24 - phase * 0.88;
    const ang = s.a + time * (1.2 + (1.2 - rad) * 1.4);
    pos.setXYZ(i, Math.cos(ang) * rad, Math.sin(ang) * rad, s.zOff * (1.0 - phase * 0.7));
  }
  pos.needsUpdate = true;
}
