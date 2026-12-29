/** Colossal Dyson Sphere megastructures for the outer galaxies. */

import * as THREE from "three";

export const DYSON = {
  vesper: { id: "vesper", name: "Vesper Sphere", galaxy: "andromeda", star: 0xffe4b0, lattice: 0xd7c6ff, vent: 0xffb15a, ring: 0xf4e8ff },
  nacre: { id: "nacre", name: "Nacre Sphere", galaxy: "whirlpool", star: 0xfff4d2, lattice: 0xc8fff2, vent: 0xffc6ea, ring: 0xeafff8 },
  ember: { id: "ember", name: "Ember Sphere", galaxy: "sombrero", star: 0xfff0c0, lattice: 0xffd2a4, vent: 0xff7a32, ring: 0xffe6bc },
};

export function isDyson(id) {
  return !!DYSON[id];
}

export function dysonLook(id) {
  return DYSON[id] || DYSON.vesper;
}

function hexGeometry(radius = 0.46, depth = 0.07) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const hole = new THREE.Path();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    const x = Math.cos(a) * radius * 0.62;
    const y = Math.sin(a) * radius * 0.62;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function placeOnSphere(radius, lat, lon) {
  const y = Math.sin(lat) * radius;
  const r = Math.cos(lat) * radius;
  return new THREE.Vector3(Math.cos(lon) * r, y, Math.sin(lon) * r);
}

function panelMaps(color) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#1a1424";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#d8c8ff";
  g.lineWidth = 2;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const cx = 16 + x * 32 + (y % 2) * 16;
      const cy = 16 + y * 28;
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + Math.cos(a) * 12;
        const py = cy + Math.sin(a) * 12;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeDysonSphere(id) {
  const look = dysonLook(id);
  const root = new THREE.Group();
  root.userData.dyson = id;

  const star = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 48, 32),
    new THREE.MeshBasicMaterial({ color: look.star })
  );
  root.add(star);

  const corona = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 32, 24),
    new THREE.MeshBasicMaterial({ color: look.vent, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  corona.name = "corona";
  root.add(corona);
  const coronaOuter = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 28, 20),
    new THREE.MeshBasicMaterial({ color: look.star, transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  coronaOuter.name = "corona-outer";
  root.add(coronaOuter);
  const flare = new THREE.Mesh(
    new THREE.TorusGeometry(0.5, 0.035, 8, 48),
    new THREE.MeshBasicMaterial({ color: look.vent, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  flare.rotation.x = 1.1;
  flare.name = "flare";
  root.add(flare);

  const glow = new THREE.PointLight(look.star, 3.2, 10);
  root.add(glow);

  const lattice = new THREE.Group();
  lattice.name = "lattice";
  root.add(lattice);

  const panelMat = new THREE.MeshStandardMaterial({
    color: 0x6d6780,
    map: panelMaps(look.lattice),
    metalness: 0.82,
    roughness: 0.34,
    emissive: look.lattice,
    emissiveIntensity: 0.05,
  });
  const hex = hexGeometry(0.078, 0.024);
  const panels = [];
  for (let band = 0; band < 24; band++) {
    const lat = -1.28 + band * 0.11;
    const count = Math.max(12, Math.round(Math.cos(lat) * 52));
    for (let i = 0; i < count; i++) {
      if ((band * 5 + i * 3) % 17 === 0) continue;
      if (Math.abs(lat) < 0.12 && i < 3) continue;
      panels.push({ lat, lon: (i / count) * Math.PI * 2 + band * 0.07 });
    }
  }
  const inst = new THREE.InstancedMesh(hex, panelMat, panels.length);
  const dummy = new THREE.Object3D();
  const faceUp = new THREE.Vector3(0, 1, 0);
  panels.forEach((panel, i) => {
    const pos = placeOnSphere(1, panel.lat, panel.lon);
    dummy.position.copy(pos);
    dummy.quaternion.setFromUnitVectors(faceUp, pos.clone().normalize());
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  lattice.add(inst);
  const wire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.985, 3),
    new THREE.MeshBasicMaterial({ color: look.lattice, wireframe: true, transparent: true, opacity: 0.22 })
  );
  lattice.add(wire);

  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xb7c0cc,
    metalness: 0.86,
    roughness: 0.28,
    emissive: look.ring,
    emissiveIntensity: 0.08,
  });
  const conduitMat = new THREE.MeshStandardMaterial({
    color: look.vent,
    emissive: look.vent,
    emissiveIntensity: 1.35,
    metalness: 0.35,
    roughness: 0.2,
  });
  const rings = new THREE.Group();
  rings.name = "rings";
  for (const [radius, tube, tilt, spin] of [
    [1.06, 0.022, 0.15, 1],
    [1.14, 0.016, 1.05, -1],
    [1.22, 0.018, -0.62, 1],
    [1.3, 0.014, 1.55, -1],
    [0.96, 0.024, 0.85, 1],
    [1.38, 0.012, -1.2, -1],
  ]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 10, 96), ringMat);
    ring.rotation.x = tilt;
    ring.userData.spin = spin;
    rings.add(ring);
    const conduit = new THREE.Mesh(new THREE.TorusGeometry(radius, tube * 0.45, 6, 96), conduitMat);
    conduit.rotation.x = tilt;
    conduit.userData.spin = spin;
    rings.add(conduit);
  }
  root.add(rings);

  const trusses = new THREE.Group();
  trusses.name = "trusses";
  const trussMat = new THREE.MeshStandardMaterial({ color: look.ring, metalness: 0.82, roughness: 0.3, emissive: look.lattice, emissiveIntensity: 0.08 });
  for (let i = 0; i < 12; i++) {
    const lon = (i / 12) * Math.PI * 2;
    const curve = new THREE.CatmullRomCurve3([
      placeOnSphere(1.02, -1.15, lon),
      placeOnSphere(1.04, -0.4, lon + 0.04),
      placeOnSphere(1.04, 0.4, lon - 0.04),
      placeOnSphere(1.02, 1.15, lon),
    ]);
    const strut = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.012, 6, false), trussMat);
    trusses.add(strut);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), conduitMat);
    const mid = placeOnSphere(1.08, 0, lon);
    beam.position.copy(mid);
    beam.lookAt(0, 0, 0);
    beam.rotateX(Math.PI / 2);
    trusses.add(beam);
  }
  lattice.add(trusses);

  const ventMat = new THREE.MeshBasicMaterial({
    color: look.vent,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const vents = new THREE.Group();
  vents.name = "vents";
  for (let i = 0; i < 12; i++) {
    const vent = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.62, 10), ventMat);
    const pos = placeOnSphere(1.02, -0.55 + (i % 4) * 0.32, i * 0.72);
    vent.position.copy(pos);
    vent.lookAt(pos.clone().multiplyScalar(2));
    vent.rotateX(Math.PI / 2);
    vents.add(vent);
  }
  lattice.add(vents);

  const aperture = new THREE.Group();
  aperture.name = "aperture";
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.03, 12, 32),
    new THREE.MeshStandardMaterial({ color: look.vent, emissive: look.vent, emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.22 })
  );
  aperture.add(mouth);
  const iris = new THREE.Mesh(
    new THREE.TorusGeometry(0.24, 0.016, 8, 28),
    conduitMat
  );
  aperture.add(iris);
  const funnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.32, 0.42, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: look.star, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  funnel.rotation.x = Math.PI / 2;
  funnel.position.z = -0.18;
  aperture.add(funnel);
  aperture.position.set(0, 0, -1.02);
  root.add(aperture);

  root.userData.lattice = lattice;
  root.userData.rings = rings;
  root.userData.vents = vents;
  return root;
}

export function updateDyson(group, time) {
  if (!group) return;
  const lattice = group.userData.lattice;
  const rings = group.userData.rings;
  if (lattice) lattice.rotation.y = time * 0.07;
  if (rings) {
    rings.children.forEach((ring) => {
      ring.rotation.z = time * 0.11 * (ring.userData.spin || 1);
    });
  }
  const corona = group.getObjectByName("corona");
  if (corona) corona.scale.setScalar(1 + Math.sin(time * 2.2) * 0.04);
  const outer = group.getObjectByName("corona-outer");
  if (outer) outer.scale.setScalar(1 + Math.sin(time * 1.4) * 0.06);
  const flare = group.getObjectByName("flare");
  if (flare) flare.rotation.z = time * 0.35;
  const vents = group.userData.vents;
  if (vents) {
    vents.children.forEach((vent, i) => {
      vent.scale.y = 0.85 + Math.sin(time * 5 + i) * 0.25;
    });
  }
}

export function makeDysonInterior(id) {
  const look = dysonLook(id);
  const root = new THREE.Group();
  root.userData.dysonInterior = id;

  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(16, 64, 40),
    new THREE.MeshStandardMaterial({
      color: look.lattice,
      map: panelMaps(look.lattice),
      metalness: 0.74,
      roughness: 0.34,
      emissive: look.lattice,
      emissiveIntensity: 0.1,
      side: THREE.BackSide,
    })
  );
  shell.name = "inner-shell";
  root.add(shell);

  const ribs = new THREE.Group();
  ribs.name = "inner-ribs";
  const ribMat = new THREE.MeshStandardMaterial({ color: look.ring, metalness: 0.82, roughness: 0.26, emissive: look.vent, emissiveIntensity: 0.28 });
  const conduitMat = new THREE.MeshStandardMaterial({ color: look.vent, emissive: look.vent, emissiveIntensity: 1.05, metalness: 0.35, roughness: 0.22 });
  for (let i = 0; i < 12; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(15.4, 0.09, 8, 64), ribMat);
    rib.rotation.y = (i / 12) * Math.PI;
    ribs.add(rib);
    const conduit = new THREE.Mesh(new THREE.TorusGeometry(15.15, 0.035, 6, 64), conduitMat);
    conduit.rotation.y = (i / 12) * Math.PI + 0.08;
    ribs.add(conduit);
  }
  for (let i = 0; i < 7; i++) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(15.2, 0.07, 8, 64), ribMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = -9 + i * 3;
    ribs.add(band);
  }
  root.add(ribs);

  const star = new THREE.Mesh(new THREE.SphereGeometry(2.4, 40, 28), new THREE.MeshBasicMaterial({ color: look.star }));
  star.name = "core-star";
  root.add(star);
  const corona = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 32, 22),
    new THREE.MeshBasicMaterial({ color: look.vent, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  corona.name = "corona";
  root.add(corona);
  const coronaOuter = new THREE.Mesh(
    new THREE.SphereGeometry(4.4, 24, 16),
    new THREE.MeshBasicMaterial({ color: look.star, transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  coronaOuter.name = "corona-outer";
  root.add(coronaOuter);
  const sun = new THREE.PointLight(look.star, 3.6, 52);
  root.add(sun);

  const collectors = new THREE.Group();
  collectors.name = "collectors";
  for (const [radius, tilt] of [[5.2, 0.4], [6.6, 1.2], [8.1, -0.7], [9.6, 0.9]]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.16, 10, 64),
      new THREE.MeshStandardMaterial({ color: look.vent, emissive: look.vent, emissiveIntensity: 1.05, metalness: 0.55, roughness: 0.22 })
    );
    ring.rotation.x = tilt;
    collectors.add(ring);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.05, 6, 64), conduitMat);
    inner.rotation.x = tilt;
    collectors.add(inner);
  }
  root.add(collectors);

  for (const [name, z] of [["entry-portal", -15.2], ["exit-portal", 15.2]]) {
    const portal = new THREE.Group();
    portal.name = name;
    const mouth = new THREE.Mesh(
      new THREE.TorusGeometry(3.6, 0.2, 12, 36),
      new THREE.MeshStandardMaterial({ color: look.star, emissive: look.vent, emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.22 })
    );
    portal.add(mouth);
    const field = new THREE.Mesh(
      new THREE.CircleGeometry(3.3, 32),
      new THREE.MeshBasicMaterial({ color: look.star, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    portal.add(field);
    portal.position.z = z;
    root.add(portal);
  }

  root.userData.collectors = collectors;
  root.userData.ribs = ribs;
  return root;
}

export function updateDysonInterior(group, time) {
  if (!group) return;
  if (group.userData.collectors) group.userData.collectors.rotation.z = time * 0.18;
  if (group.userData.ribs) group.userData.ribs.rotation.z = time * 0.03;
  const corona = group.getObjectByName("corona");
  if (corona) corona.scale.setScalar(1 + Math.sin(time * 2.4) * 0.05);
  const outer = group.getObjectByName("corona-outer");
  if (outer) outer.scale.setScalar(1 + Math.sin(time * 1.6) * 0.04);
}

export function makeCollectorRing(id) {
  const look = dysonLook(id);
  const ring = new THREE.Group();
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.14, 12, 40),
    new THREE.MeshStandardMaterial({ color: look.vent, emissive: look.vent, emissiveIntensity: 1.7, metalness: 0.35, roughness: 0.22 })
  );
  ring.add(mouth);
  const iris = new THREE.Mesh(
    new THREE.TorusGeometry(3.05, 0.05, 8, 36),
    new THREE.MeshStandardMaterial({ color: look.star, emissive: look.star, emissiveIntensity: 1.1, metalness: 0.3, roughness: 0.2 })
  );
  ring.add(iris);
  const field = new THREE.Mesh(
    new THREE.CircleGeometry(3.15, 32),
    new THREE.MeshBasicMaterial({ color: look.star, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  ring.add(field);
  ring.userData.collector = true;
  return ring;
}
