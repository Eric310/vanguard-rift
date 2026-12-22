import * as THREE from "three";

function interiorTexture(warm) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  g.fillStyle = warm ? "#3f7a45" : "#2f6d48";
  g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "#2a5a34";
  for (let i = 0; i < 40; i++) {
    g.beginPath();
    g.ellipse((i * 97) % 1024, 80 + (i * 53) % 360, 40, 18, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = "#3d7ea6";
  g.lineWidth = 16;
  g.beginPath();
  g.moveTo(0, 250);
  g.bezierCurveTo(220, 180, 420, 340, 640, 230);
  g.bezierCurveTo(820, 140, 920, 300, 1024, 240);
  g.stroke();
  for (let band = 0; band < 3; band++) {
    const y = 40 + band * 160;
    for (let x = 0; x < 1024; x += 18) {
      if ((x + band * 7) % 36 < 18) continue;
      g.fillStyle = band === 1 ? "#ffe2a8" : "#f4f0d8";
      g.fillRect(x, y, 8, 14 + ((x * 3) % 10));
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export const CITIES = {
  haven: { id: "haven", name: "Haven One", where: "Earth–Moon Lagrange", next: "mars", galaxy: "milkyway" },
  arcadia: { id: "arcadia", name: "Arcadia Cylinder", where: "Mars–Jupiter corridor", next: "jupiter", galaxy: "milkyway" },
  lumen: { id: "lumen", name: "Lumen Spindle", where: "Andromeda Rift", next: "veyra", galaxy: "andromeda" },
  tidehaven: { id: "tidehaven", name: "Tidehaven", where: "Whirlpool Expanse", next: "ravel", galaxy: "whirlpool" },
  halo: { id: "halo", name: "Halo Cylinder", where: "Sombrero Core", next: "cinder", galaxy: "sombrero" },
};

export function makeOneillCity(kind = "haven") {
  const warm = kind === "arcadia" || kind === "halo" || kind === "tidehaven";
  const root = new THREE.Group();
  const habitat = new THREE.Group();
  habitat.name = "habitat";
  root.add(habitat);

  const hull = new THREE.MeshPhysicalMaterial({
    color: warm ? 0xb7a48a : 0xc5ced6,
    metalness: 0.88,
    roughness: 0.32,
    clearcoat: 0.25,
  });
  const radius = 6.2;
  const length = 22;
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 48, 1, true), hull);
  shell.rotation.z = Math.PI / 2;
  habitat.add(shell);

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xd8f2ff,
    metalness: 0.05,
    roughness: 0.08,
    transmission: 0.55,
    transparent: true,
    opacity: 0.38,
    emissive: 0xfff1c8,
    emissiveIntensity: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const panel = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.04, radius + 0.04, length * 0.78, 20, 1, true, i * 2.1, 0.55), glass);
    panel.rotation.z = Math.PI / 2;
    habitat.add(panel);
  }

  const inner = new THREE.Mesh(
    new THREE.CylinderGeometry(radius - 0.35, radius - 0.35, length * 0.96, 48, 1, true),
    new THREE.MeshStandardMaterial({
      map: interiorTexture(warm),
      side: THREE.BackSide,
      roughness: 0.8,
      metalness: 0.05,
      emissive: 0x223018,
      emissiveIntensity: 0.25,
    })
  );
  inner.rotation.z = Math.PI / 2;
  habitat.add(inner);

  const treeMat = new THREE.MeshStandardMaterial({ color: 0x2f7a3a, roughness: 0.8 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.9 });
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const along = -8 + (i % 7) * 2.4;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.45, 6), trunkMat);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 7), treeMat);
    crown.position.y = 0.45;
    tree.add(trunk, crown);
    const r = radius - 0.55;
    tree.position.set(along, Math.cos(ang) * r, Math.sin(ang) * r);
    tree.lookAt(along, 0, 0);
    tree.rotateX(Math.PI / 2);
    habitat.add(tree);
  }

  const blockMat = new THREE.MeshStandardMaterial({
    color: 0xd8c7a4,
    emissive: 0xffd9a0,
    emissiveIntensity: 0.35,
    roughness: 0.55,
  });
  for (let i = 0; i < 16; i++) {
    const ang = 0.4 + (i / 16) * Math.PI * 2;
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45 + (i % 3) * 0.25, 0.45), blockMat);
    const r = radius - 0.7;
    block.position.set(-6 + (i % 8) * 1.6, Math.cos(ang) * r, Math.sin(ang) * r);
    block.lookAt(-6 + (i % 8) * 1.6, 0, 0);
    habitat.add(block);
  }

  for (const x of [-length / 2, length / 2]) {
    const cap = new THREE.Mesh(new THREE.RingGeometry(radius * 0.34, radius, 40), hull);
    cap.rotation.y = Math.PI / 2;
    cap.position.x = x;
    habitat.add(cap);
    const portal = new THREE.Group();
    portal.name = x < 0 ? "entry-portal" : "exit-portal";
    const mouth = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.34, 0.14, 10, 36),
      new THREE.MeshStandardMaterial({ color: 0xbfe9ff, emissive: 0x7ad8ff, emissiveIntensity: 1.35, metalness: 0.45, roughness: 0.22 })
    );
    mouth.rotation.y = Math.PI / 2;
    portal.add(mouth);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 6),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0x9af6ff : 0xffe08a })
      );
      lamp.position.set(0, Math.cos(ang) * radius * 0.34, Math.sin(ang) * radius * 0.34);
      lamp.name = "approach";
      portal.add(lamp);
    }
    portal.position.x = x;
    root.add(portal);
  }

  const ring = new THREE.Group();
  ring.name = "dock-ring";
  const ringMesh = new THREE.Mesh(
    new THREE.TorusGeometry(2.3, 0.16, 10, 36),
    new THREE.MeshStandardMaterial({ color: 0x8ea0b0, metalness: 0.8, roughness: 0.3 })
  );
  ringMesh.rotation.y = Math.PI / 2;
  ring.add(ringMesh);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 6),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0x9af6ff : 0xffe08a })
    );
    lamp.position.set(0, Math.cos(ang) * 2.3, Math.sin(ang) * 2.3);
    lamp.name = "approach";
    ring.add(lamp);
  }
  ring.position.x = length / 2 + 1.3;
  root.add(ring);

  const sun = new THREE.PointLight(0xfff1d0, 1.4, 40);
  sun.position.set(8, 10, 6);
  root.add(sun);
  root.userData.kind = kind;
  return root;
}

export function updateCity(city, time) {
  const habitat = city.getObjectByName("habitat");
  if (habitat) habitat.rotation.x = time * 0.12;
  city.traverse((o) => {
    if (o.name === "approach") o.visible = Math.sin(time * 5 + o.position.y) > -0.2;
  });
}
