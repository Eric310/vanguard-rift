/** Layered fly-through space: parallax stars, volumetric nebula, dust lanes, ring grit, HD Blender asteroids. */

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ORBIT_LAYOUTS } from "./orbit-layouts.js";

function spriteTexture(inner, outer) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const g = canvas.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function layerStars(count, spread, depth, size, color) {
  const pos = new Float32Array(count * 3);
  const baseZ = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spread;
    pos[i * 3 + 1] = (Math.random() - 0.5) * spread * 0.62;
    const bz = Math.random() * depth;
    pos[i * 3 + 2] = bz;
    baseZ[i] = bz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color,
      size: Math.min(3.2, Math.max(1.2, size * 2.0)),
      map: spriteTexture("rgba(255,255,255,1)", "rgba(255,255,255,0)"),
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    })
  );
  points.userData.depth = depth;
  points.userData.spread = spread;
  points.userData.baseZ = baseZ;
  points.frustumCulled = false;
  return points;
}

function cloudField(count, color) {
  const group = new THREE.Group();
  const tex = spriteTexture(color, "rgba(0,0,0,0)");
  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    const scale = 18 + (i % 5) * 8;
    sprite.scale.set(scale, scale * 0.62, 1);
    const bz = Math.random() * 180;
    sprite.position.set((Math.random() - 0.5) * 90, (Math.random() - 0.5) * 36, bz);
    sprite.userData.baseX = sprite.position.x;
    sprite.userData.baseY = sprite.position.y;
    sprite.userData.baseZ = bz;
    sprite.userData.spin = 0.02 + (i % 4) * 0.01;
    group.add(sprite);
  }
  return group;
}

export function createBackdrop(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const nearStars = layerStars(420, 70, 90, 1.15, 0xf4f7ff);
  const midStars = layerStars(700, 140, 180, 0.85, 0xd5e4ff);
  const farStars = layerStars(900, 240, 320, 0.55, 0xa8bdd8);
  root.add(nearStars, midStars, farStars);

  const nebula = cloudField(16, "rgba(120,170,255,0.95)");
  nebula.name = "nebula-volumes";
  root.add(nebula);
  const nebulaTeal = cloudField(12, "rgba(18,128,138,0.95)");
  nebulaTeal.name = "nebula-teal";
  const nebulaMagenta = cloudField(12, "rgba(168,42,132,0.92)");
  nebulaMagenta.name = "nebula-magenta";
  root.add(nebulaTeal, nebulaMagenta);

  const dust = new THREE.Group();
  dust.name = "dust-lanes";
  const dustTex = spriteTexture("rgba(255,220,180,0.8)", "rgba(0,0,0,0)");
  for (let i = 0; i < 28; i++) {
    const lane = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: dustTex, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    lane.scale.set(26 + (i % 4) * 6, 4.5, 1);
    const bz = i * 7;
    lane.position.set(-40 + (i % 8) * 12, -8 + (i % 5) * 3, bz);
    lane.userData.baseZ = bz;
    dust.add(lane);
  }
  root.add(dust);

  const ringDust = new THREE.Points(
    (() => {
      const count = 700;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 16 + Math.random() * 22;
        pos[i * 3] = Math.cos(ang) * rad;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 1.4;
        pos[i * 3 + 2] = Math.sin(ang) * rad;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      return geo;
    })(),
    new THREE.PointsMaterial({ color: 0xf0e0b8, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.55, depthWrite: false })
  );
  ringDust.visible = false;
  ringDust.name = "ring-dust";
  root.add(ringDust);

  const stations = new THREE.Group();
  stations.name = "distant-stations";
  const stationMat = new THREE.MeshStandardMaterial({ color: 0x9aabbc, metalness: 0.7, roughness: 0.35, emissive: 0x3a6080, emissiveIntensity: 0.25 });
  for (let i = 0; i < 4; i++) {
    const station = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.2, 8), stationMat);
    hub.rotation.z = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.08, 6, 20), stationMat);
    station.add(hub, ring);
    const side = i % 2 === 0 ? -1 : 1;
    station.position.set(side * (46 + (i % 2) * 10), 16 + (i % 3) * 4, 120 + i * 36);
    station.userData.baseX = station.position.x;
    station.userData.baseY = station.position.y;
    station.userData.baseZ = station.position.z;
    stations.add(station);
  }
  root.add(stations);

  const flanks = new THREE.Group();
  flanks.name = "flank-clusters";
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b93a6, roughness: 0.78, metalness: 0.12, flatShading: true });
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xd5e8f6, roughness: 0.28, metalness: 0.18, emissive: 0x6aa0c8, emissiveIntensity: 0.12, flatShading: true });
  for (let i = 0; i < 2; i++) {
    const cluster = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), i === 0 ? iceMat : rockMat);
    rock.position.set(0, 0, 0);
    cluster.add(rock);
    const side = i === 0 ? -1 : 1;
    cluster.position.set(side * 62, 9 - i * 4, 180 + i * 70);
    cluster.userData.baseX = cluster.position.x;
    cluster.userData.baseY = cluster.position.y;
    cluster.userData.hold = 180 + i * 70;
    flanks.add(cluster);
  }
  root.add(flanks);

  // High-definition sculpted Blender asteroids flanking the flight corridor & streaming backward (-Z)
  const hdAsteroids = new THREE.Group();
  hdAsteroids.name = "hd-asteroids";
  const asteroidSpecs = [
    { x: -9.5,  y:  2.4, baseZ: 34, scale: 1.55, speed: 13.5, rx: 0.22, ry: 0.34, rz: 0.11 },
    { x:  10.8, y: -1.6, baseZ: 48, scale: 1.85, speed: 11.8, rx: -0.18, ry: 0.26, rz: 0.15 },
    { x: -13.2, y: -2.8, baseZ: 68, scale: 1.35, speed: 15.0, rx: 0.31, ry: -0.20, rz: 0.09 },
    { x:  8.4,  y:  3.6, baseZ: 24, scale: 1.15, speed: 14.2, rx: -0.25, ry: -0.30, rz: 0.18 },
    { x: -7.8,  y: -1.9, baseZ: 82, scale: 1.25, speed: 12.6, rx: 0.16, ry: 0.40, rz: -0.14 },
    { x:  13.8, y:  2.2, baseZ: 96, scale: 1.95, speed: 10.5, rx: -0.14, ry: 0.22, rz: -0.12 },
  ];
  const AST_SPAN = 110;
  new GLTFLoader().load(
    "./assets/models/vanguard_asteroid_hd.glb",
    (gltf) => {
      const proto = gltf.scene;
      proto.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = true;
        o.receiveShadow = true;
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
            if (typeof m.envMapIntensity === "number") m.envMapIntensity = 1.2;
            m.needsUpdate = true;
          }
        }
      });
      for (const spec of asteroidSpecs) {
        const inst = proto.clone(true);
        inst.scale.setScalar(spec.scale);
        inst.position.set(spec.x, spec.y, spec.baseZ);
        inst.userData = { ...spec };
        hdAsteroids.add(inst);
      }
    },
    undefined,
    () => {}
  );
  root.add(hdAsteroids);

  const streakDust = new THREE.Group();
  streakDust.name = "flight-streaks";
  const streakGeo = new THREE.ConeGeometry(0.045, 1, 5, 1, true);
  streakGeo.rotateX(-Math.PI / 2);
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xe8f7ff,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 90; i++) {
    const line = new THREE.Mesh(streakGeo, streakMat);
    line.userData.seed = Math.random();
    line.frustumCulled = false;
    streakDust.add(line);
  }
  root.add(streakDust);
  let streakSpeed = 28;
  let streakLen = 1.6;

  function recycle(points, z, parallax) {
    const depth = points.userData.depth;
    const baseZ = points.userData.baseZ;
    const arr = points.geometry.attributes.position.array;
    const shift = z * parallax;
    for (let k = 0; k < baseZ.length; k++) {
      const local = (((baseZ[k] - shift) % depth) + depth) % depth;
      arr[k * 3 + 2] = z - 8 + local;
    }
    points.geometry.attributes.position.needsUpdate = true;
  }

  return {
    root,
    update(state, time, camera) {
      const z = state && state.z ? state.z : 0;
      const boost = state && state.cruise ? 1.55 : 1;
      const warp = state && state.phase === "warp" ? 1.8 : boost;
      recycle(nearStars, z, 1.35 * warp);
      recycle(midStars, z, 0.72 * warp);
      recycle(farStars, z, 0.28);
      const camX = camera ? camera.position.x : 0;
      const camY = camera ? camera.position.y : 0;
      nearStars.position.x = camX * 0.22;
      nearStars.position.y = camY * 0.16;
      midStars.position.x = camX * 0.1;
      midStars.position.y = camY * 0.07;
      farStars.position.x = camX * 0.03;

      const palette = (state && state.palette) || "earth";
      const tint = palette === "mars" ? 0xff8a62 : palette === "saturn" || palette === "jupiter" ? 0xffd2a0 : palette === "andromeda" ? 0xd8a0ff : palette === "whirlpool" ? 0x7dffe0 : palette === "sombrero" ? 0xffb060 : 0x8eb6ff;
      const driftClouds = (field, speed, opacity) => {
        field.children.forEach((sprite, i) => {
          const span = 180;
          const local = ((((sprite.userData.baseZ || 0) - z * speed) % span) + span) % span;
          sprite.position.z = z + local - 20;
          sprite.position.x = (sprite.userData.baseX || 0) + Math.sin(time * sprite.userData.spin + i) * 1.4 - camX * 0.18;
          sprite.position.y = (sprite.userData.baseY || 0) - camY * 0.12;
          sprite.material.opacity = opacity + (i % 3) * 0.05;
        });
      };
      nebula.children.forEach((sprite) => sprite.material.color.set(tint));
      driftClouds(nebula, 0.85, 0.2);
      driftClouds(nebulaTeal, 0.7, 0.26);
      driftClouds(nebulaMagenta, 0.62, 0.24);
      dust.children.forEach((lane, i) => {
        const span = 200;
        const local = ((((lane.userData.baseZ || 0) - z * 0.7) % span) + span) % span;
        lane.position.z = z + local - 16;
        lane.material.color.set(tint);
        lane.material.rotation = Math.sin(time * 0.05 + i) * 0.2;
      });
      ringDust.visible = !!(state && (state.sector === "saturn" || state.warpTarget === "saturn"));
      ringDust.position.set(-18, -2, z + 70);
      ringDust.rotation.z = time * 0.03;
      ringDust.rotation.x = 0.45;
      stations.children.forEach((station, i) => {
        station.position.set(station.userData.baseX, station.userData.baseY, z + 140 + i * 40);
        station.rotation.y = time * 0.08 + i;
      });
      flanks.children.forEach((cluster) => {
        cluster.position.set(cluster.userData.baseX, cluster.userData.baseY, z + cluster.userData.hold);
        cluster.rotation.y = time * 0.05;
      });

      const flying = state && (state.phase === "stage" || state.phase === "briefing" || state.phase === "clear" || state.phase === "boss" || state.phase === "warp" || state.phase === "flyover");
      hdAsteroids.visible = !!flying;
      let minShipClear = 999;
      let minCamClear = 999;
      if (flying && hdAsteroids.children.length) {
        const speedMult = state && state.phase === "warp" ? 2.4 : state && state.cruise ? 1.65 : 1.0;
        const lp = state && state.players && state.players[0];
        const shipX = lp ? lp.x : 0;
        const shipY = lp ? lp.y : 0;
        const shipZ = lp && lp.z != null ? lp.z : z;
        const cX = camera ? camera.position.x : shipX;
        const cY = camera ? camera.position.y : shipY + 2;
        const cZ = camera ? camera.position.z : shipZ - 6;
        const secBodies = (state && state.sector && ORBIT_LAYOUTS[state.sector]) || [];

        for (let idx = 0; idx < hdAsteroids.children.length; idx++) {
          const ast = hdAsteroids.children[idx];
          const u = ast.userData;
          const local = (((u.baseZ - time * u.speed * 0.6 * speedMult - z * 0.55) % AST_SPAN) + AST_SPAN) % AST_SPAN;
          let ax = u.x;
          let ay = u.y;
          let az = z - 10 + local;
          const astR = (u.scale || 1.5) * 1.25;

          // Smoothly decay any previous shield-deflection offset
          u.defX = (u.defX || 0) * 0.94;
          u.defY = (u.defY || 0) * 0.94;
          ax += u.defX;
          ay += u.defY;

          // 1) Solid ship shield-deflection sphere (never clip inside ship hull)
          const shipClear = astR + 5.6;
          const sdx = ax - shipX, sdy = ay - shipY, sdz = az - shipZ;
          const dShip = Math.hypot(sdx, sdy, sdz);
          if (dShip < shipClear) {
            const xyLen = Math.hypot(sdx, sdy);
            const dirX = xyLen > 0.05 ? sdx / xyLen : (idx % 2 === 0 ? -1 : 1);
            const dirY = xyLen > 0.05 ? sdy / xyLen : (idx % 3 === 0 ? 0.5 : -0.5);
            const needXY = Math.sqrt(Math.max(0.25, shipClear * shipClear - sdz * sdz)) + 0.6;
            const pushX = (shipX + dirX * needXY) - ax;
            const pushY = (shipY + dirY * needXY) - ay;
            ax += pushX;
            ay += pushY;
            u.defX += pushX;
            u.defY += pushY;
          }

          // 2) Chase-camera near-plane & sightline clearance (never clip camera lens or pass between camera and ship)
          const camClear = astR + 6.8;
          const cdx = ax - cX, cdy = ay - cY, cdz = az - cZ;
          const dCam = Math.hypot(cdx, cdy, cdz);
          if (dCam < camClear) {
            const xyLen = Math.hypot(cdx, cdy);
            const dirX = xyLen > 0.05 ? cdx / xyLen : (idx % 2 === 0 ? -1 : 1);
            const dirY = xyLen > 0.05 ? cdy / xyLen : 0.35;
            const needXY = Math.sqrt(Math.max(0.25, camClear * camClear - cdz * cdz)) + 0.8;
            ax = cX + dirX * needXY;
            ay = cY + dirY * needXY;
          }

          // 3) Planet & moon exclusion (never clip inside a planet or moon)
          for (const body of secBodies) {
            const bdx = ax - body.pos[0], bdy = ay - body.pos[1], bdz = az - body.pos[2];
            const bd = Math.hypot(bdx, bdy, bdz);
            const bClear = body.scale * 1.15 + astR;
            if (bd < bClear && bd > 0.001) {
              const s = bClear / bd;
              ax = body.pos[0] + bdx * s;
              ay = body.pos[1] + bdy * s;
              az = body.pos[2] + bdz * s;
            }
          }

          const finalShipD = Math.hypot(ax - shipX, ay - shipY, az - shipZ) - astR;
          const finalCamD = Math.hypot(ax - cX, ay - cY, az - cZ) - astR;
          if (finalShipD < minShipClear) minShipClear = finalShipD;
          if (finalCamD < minCamClear) minCamClear = finalCamD;

          ast.position.set(ax, ay, az);
          ast.rotation.set(time * u.rx * 0.6, time * u.ry * 0.6, time * u.rz * 0.6);
        }
      }

      const leadPlayer = state && state.players && state.players[0];
      const shipSpd = leadPlayer && leadPlayer.speed != null ? Math.abs(leadPlayer.speed) : (flying ? 14 : 0);
      const isWarp = !!(state && state.phase === "warp");
      const spdNorm = isWarp ? 2.2 : Math.max(0, (shipSpd - 6) / 36);
      streakDust.visible = !!(flying && (isWarp || shipSpd >= 6));
      const wantSpeed = isWarp ? 110 : 12 + spdNorm * 72;
      const wantLen = isWarp ? 9 : 0.6 + spdNorm * 4.8;
      streakSpeed += (wantSpeed - streakSpeed) * 0.14;
      streakLen += (wantLen - streakLen) * 0.14;
      streakMat.opacity = isWarp ? 0.58 : Math.min(0.45, spdNorm * 0.38);
      streakDust.children.forEach((line, i) => {
        const seed = line.userData.seed;
        const ang = seed * Math.PI * 2 + i * 0.2;
        const rad = 5 + seed * 22;
        line.position.set(
          Math.cos(ang) * rad + camX * 0.15,
          Math.sin(ang) * rad * 0.55 + camY * 0.1,
          z - 4 + (70 - ((time * streakSpeed + seed * 40) % 70))
        );
        line.scale.set(1, 1, streakLen);
      });

      if (typeof window !== "undefined") {
        window.__v15BackdropProbe = {
          z,
          time,
          streakRelZ: streakDust.children.slice(0, 6).map((l) => Number((l.position.z - z).toFixed(3))),
          asteroidRelZ: hdAsteroids.children.map((a) => Number((a.position.z - z).toFixed(3))),
          minShipClear: Number(minShipClear.toFixed(2)),
          minCamClear: Number(minCamClear.toFixed(2)),
          starRelZ: Array.from(nearStars.geometry.attributes.position.array.slice(0, 18)).filter((_, idx) => idx % 3 === 2).map((wz) => Number((wz - z).toFixed(3))),
        };
      }

      const hide = state && (state.phase === "dock" || state.phase === "cityfly" || state.phase === "dyson" || state.phase === "recon" || state.phase === "eva");
      root.visible = !hide;
    },
  };
}
