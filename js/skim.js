/** Low-altitude lunar skim: curved crater ribbon, horizon sun, and Earth. */

import * as THREE from "three";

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

function craterHeight(x, z) {
  const broad = Math.sin(x * 0.22) * Math.cos(z * 0.16) * 0.9;
  const ridge = Math.sin(x * 0.07 + 1.2) * 0.38;
  let h = broad + ridge;
  const bowls = [[-6, 10, 3.6], [8, 20, 2.8], [15, 32, 4.4], [-15, 40, 3.2], [1, 52, 3.9], [11, 6, 2.3]];
  for (const [cx, cz, rad] of bowls) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < rad) h -= (1 - d / rad) * rad * 0.32;
  }
  return h + Math.sin(x * 1.35 + z * 0.52) * 0.09;
}

export function createSkimRig() {
  const root = new THREE.Group();
  root.name = "lunar-skim";
  root.visible = false;

  const geo = new THREE.PlaneGeometry(96, 220, 96, 140);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const baseZ = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) baseZ[i] = pos.getZ(i);
  const moonTex = new THREE.TextureLoader().load("./textures/moon.jpg", (t) => vrDownscaleTexHere(t, 1024));
  moonTex.colorSpace = THREE.SRGBColorSpace;
  moonTex.wrapS = THREE.RepeatWrapping;
  moonTex.wrapT = THREE.RepeatWrapping;
  moonTex.repeat.set(2.4, 5);
  const ground = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      map: moonTex,
      color: 0xf3efe6,
      roughness: 0.9,
      metalness: 0,
      emissive: new THREE.Color(0x6e665c),
      emissiveIntensity: 0.55,
      emissiveMap: moonTex,
    })
  );
  ground.receiveShadow = true;
  ground.name = "skim-ground";
  root.add(ground);

  const earthTex = new THREE.TextureLoader().load("./textures/earth.jpg", (t) => vrDownscaleTexHere(t, 1024));
  earthTex.colorSpace = THREE.SRGBColorSpace;
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(16, 64, 48),
    new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.72, metalness: 0.04 })
  );
  planet.name = "skim-planet";
  root.add(planet);

  const flareTex = (() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const g = canvas.getContext("2d");
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, "rgba(255,252,240,1)");
    grd.addColorStop(0.25, "rgba(255,214,140,0.85)");
    grd.addColorStop(1, "rgba(255,160,60,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const flare = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: flareTex, color: 0xfff6df, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  flare.scale.set(2.4, 2.4, 1);
  const streak = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: flareTex, color: 0xffc48a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  streak.scale.set(7.5, 1.15, 1);
  root.add(flare, streak);

  const rocks = new THREE.Group();
  rocks.name = "skim-rocks";
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xb7b2a6, roughness: 0.9, flatShading: true });
  for (let i = 0; i < 16; i++) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35 + (i % 4) * 0.18, 0), rockMat);
    rock.userData.baseX = (i % 2 === 0 ? -1 : 1) * (12 + (i % 4) * 3.4);
    rock.userData.baseZ = i * 14;
    rock.castShadow = true;
    rock.receiveShadow = true;
    rocks.add(rock);
  }
  root.add(rocks);

  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(400 * 3);
  for (let i = 0; i < 400; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 160;
    starPos[i * 3 + 1] = 8 + Math.random() * 50;
    starPos[i * 3 + 2] = Math.random() * 140;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xf4f7ff, size: 0.28, sizeAttenuation: true }));
  stars.name = "skim-stars";
  root.add(stars);

  return {
    root,
    update(z, time) {
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const localZ = baseZ[i];
        pos.setY(i, craterHeight(x, localZ + z));
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      ground.position.set(0, -1.05, z + 16);
      moonTex.offset.y = -(z * 0.012);
      planet.position.set(26, 7.5, z + 128);
      planet.rotation.y = time * 0.015;
      flare.position.set(-22, 2.2, z + 132);
      streak.position.set(-22, 1.8, z + 132);
      stars.position.z = z;
      rocks.children.forEach((rock) => {
        const span = 160;
        let local = rock.userData.baseZ - z * 1.35;
        local = ((local % span) + span) % span;
        rock.position.set(rock.userData.baseX, craterHeight(rock.userData.baseX, z + local - 20) - 0.85, z + local - 10);
        rock.rotation.y = time * 0.05;
      });
    },
  };
}
