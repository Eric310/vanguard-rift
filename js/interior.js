/** Explorable starship interior decks, hybrid crew, and the astrometrics holomap. */

import * as THREE from "three";

export const DECKS = [
  { id: "bridge", name: "Bridge / Cockpit", x: 0 },
  { id: "engineering", name: "Engineering Bay", x: 14 },
  { id: "mess", name: "Canteen / Mess Hall", x: 28 },
  { id: "quarters", name: "Crew Quarters", x: 42 },
  { id: "medical", name: "Medical Bay", x: 56 },
  { id: "science", name: "Science & Astrometrics Lab", x: 70 },
  { id: "airlock", name: "Shuttle / EVA Airlock", x: 84 },
  { id: "hydro", name: "Hydroponics & Oxygen Garden", x: 98 },
  { id: "armory", name: "Armory & Tactical Locker", x: 112 },
  { id: "lounge", name: "Observation Lounge & Gym", x: 126 },
  { id: "cargo", name: "Cargo Hold / Fabrication", x: 140 },
];

function mat(color, emissive = 0x000000, intensity = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: emissive || color,
    emissiveIntensity: intensity || 0.08,
    roughness: 0.52,
    metalness: 0.28,
  });
}

function person(color, robot = false) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(robot ? 0.28 : 0.24, robot ? 0.7 : 0.85, 6, 12),
    mat(color, robot ? 0x5cf0ff : 0x000000, robot ? 0.25 : 0)
  );
  body.position.y = 0.9;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(robot ? 0.2 : 0.18, 14, 10),
    mat(robot ? 0xc5d0dc : 0xe6c2a0)
  );
  head.position.y = 1.55;
  g.add(body, head);
  g.userData.robot = robot;
  return g;
}

const loader = new THREE.TextureLoader();
function tiled(path, repeatX, repeatY, srgb = true) {
  const tex = loader.load(path);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

const deckTex = tiled("./assets/textures/metal_plate/metal_plate_diff_1k.jpg", 4, 2);
const deckNor = tiled("./assets/textures/metal_plate/metal_plate_nor_gl_1k.jpg", 4, 2, false);
const wallTex = tiled("./assets/textures/metal_plate/metal_plate_diff_1k.jpg", 3, 1.4);
const wallNor = tiled("./assets/textures/metal_plate/metal_plate_nor_gl_1k.jpg", 3, 1.4, false);
const wallRough = tiled("./assets/textures/metal_plate/metal_plate_rough_1k.jpg", 3, 1.4, false);

function gratingTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = "#2c353e";
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#1a2128";
  g.lineWidth = 3;
  for (let i = 0; i <= 256; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  g.strokeStyle = "rgba(168, 182, 196, 0.28)";
  g.lineWidth = 1;
  for (let i = 2; i <= 256; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function holoMaterial(label, accent) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const g = canvas.getContext("2d");
  g.fillStyle = "#031018";
  g.fillRect(0, 0, 256, 160);
  g.strokeStyle = accent;
  g.lineWidth = 4;
  g.strokeRect(8, 8, 240, 144);
  g.fillStyle = accent;
  g.font = "700 28px sans-serif";
  g.fillText(label, 20, 42);
  g.globalAlpha = 0.75;
  for (let i = 0; i < 6; i++) g.fillRect(20, 60 + i * 14, 60 + ((i * 37) % 150), 5);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: tex });
}

const grateTex = gratingTexture();

function roomShell(width, tint) {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.12, 8),
    new THREE.MeshStandardMaterial({ map: grateTex, color: 0xc5d0da, roughness: 0.7, metalness: 0.22, emissive: 0x1a242e, emissiveIntensity: 0.18 })
  );
  floor.position.y = 0;
  floor.receiveShadow = true;
  const under = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.04, 8),
    new THREE.MeshStandardMaterial({ map: deckTex, normalMap: deckNor, color: 0x6d7c8c, roughness: 0.55, metalness: 0.5 })
  );
  under.position.y = -0.08;
  const ceil = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.1, 8),
    new THREE.MeshStandardMaterial({ map: wallTex, normalMap: wallNor, roughnessMap: wallRough, color: 0xe4edf4, roughness: 0.55, metalness: 0.22, emissive: 0x243140, emissiveIntensity: 0.22 })
  );
  ceil.position.y = 3.1;
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(width, 3.1, 0.12),
    new THREE.MeshStandardMaterial({ map: wallTex, normalMap: wallNor, roughnessMap: wallRough, color: tint, roughness: 0.52, metalness: 0.2, emissive: tint, emissiveIntensity: 0.12 })
  );
  back.position.set(0, 1.55, -4);
  const left = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 3.1, 8),
    new THREE.MeshStandardMaterial({ map: wallTex, normalMap: wallNor, color: 0xd5e0ea, roughness: 0.5, metalness: 0.22, emissive: 0x2a3848, emissiveIntensity: 0.16 })
  );
  left.position.set(-width / 2, 1.55, 0);
  const right = left.clone();
  right.position.x = width / 2;
  g.add(floor, under, ceil, back, left, right);

  for (const z of [-2.4, 0, 2.4]) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.82, 0.04, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xf4fbff, emissive: 0xd7f3ff, emissiveIntensity: 1.15, roughness: 0.28 })
    );
    strip.position.set(0, 2.98, z);
    strip.name = "strip";
    g.add(strip);
  }
  for (const x of [-width * 0.28, width * 0.28]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.0, 0.08), mat(0xc5d2de));
    rib.position.set(x, 1.55, -3.9);
    g.add(rib);
  }
  for (const z of [-2.6, 0.2, 2.6]) {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.5, 1.6),
      new THREE.MeshStandardMaterial({ map: wallTex, normalMap: wallNor, color: 0xd5dee8, roughness: 0.38, metalness: 0.55 })
    );
    panel.position.set(-width / 2 + 0.1, 1.7, z);
    g.add(panel);
    const panelR = panel.clone();
    panelR.position.x = width / 2 - 0.1;
    g.add(panelR);
  }
  return g;
}

function consoleBank(x, z, label, accent) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 0.62), mat(0x3a4a5c));
  base.position.y = 0.5;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.68), holoMaterial(label, accent));
  screen.position.set(0, 1.12, 0.16);
  screen.rotation.x = -0.28;
  screen.name = "holo";
  const glow = new THREE.PointLight(accent, 0.7, 3.6);
  glow.position.set(0, 1.1, 0.3);
  g.add(base, screen, glow);
  g.position.set(x, 0, z);
  return g;
}

function holomap() {
  const g = new THREE.Group();
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
  g.add(sun);
  const radii = [0.7, 1.0, 1.35, 1.7, 2.2, 2.7, 3.15, 3.55];
  const colors = [0xb0b0b0, 0xe0c080, 0x4aa0ff, 0xd07040, 0xe0b070, 0xf0d8a0, 0x8ad0e0, 0x4060d0];
  radii.forEach((r, i) => {
    const orbit = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.012, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0x6aa0c8, transparent: true, opacity: 0.55 })
    );
    orbit.rotation.x = Math.PI / 2;
    const planet = new THREE.Mesh(new THREE.SphereGeometry(0.08 + (i % 3) * 0.03, 14, 10), new THREE.MeshBasicMaterial({ color: colors[i] }));
    planet.position.set(r, 0, 0);
    const holder = new THREE.Group();
    holder.add(planet);
    holder.userData.spin = 0.4 + i * 0.08;
    g.add(orbit, holder);
  });
  g.userData.holders = g.children.filter((c) => c.userData.spin);
  return g;
}

export function makeShipInterior() {
  const root = new THREE.Group();
  root.visible = false;
  const tints = [0xc5d4e4, 0xd8c0a4, 0xc5d8b8, 0xc8c0dc, 0xc0d4e0, 0xb8d0dc, 0xc8ced6, 0xb8d4c0, 0xd8b8b8, 0xc0d0dc, 0xc8ced6];
  DECKS.forEach((deck, i) => {
    const room = roomShell(12.5, tints[i]);
    room.position.x = deck.x;
    room.name = deck.id;
    root.add(room);
    const lamp = new THREE.PointLight(0xf2f7ff, 2.4, 18);
    lamp.position.set(deck.x, 2.5, 0.6);
    root.add(lamp);
    const fill = new THREE.PointLight(0xc5e4ff, 1.15, 12);
    fill.position.set(deck.x, 1.7, 2.4);
    root.add(fill);
    root.add(consoleBank(deck.x - 3.4, -2.6, deck.name.split(" ")[0].toUpperCase(), i % 2 ? "#ffd27a" : "#7af6ff"));
    root.add(consoleBank(deck.x + 3.4, -2.6, "SYS", "#9ad8ff"));
  });

  const seats = [[-1.2, 1.2], [1.2, 1.2], [0, -0.4]];
  seats.forEach(([x, z]) => {
    const seat = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), mat(0x1a2838, 0x5cf0ff, 0.12));
    base.position.y = 0.28;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.12), mat(0x243448, 0x5cf0ff, 0.18));
    back.position.set(0, 0.7, -0.28);
    seat.add(base, back);
    seat.position.set(x, 0, z);
    root.add(seat);
  });
  root.add(consoleBank(0, -2.2, "BRIDGE", "#7af6ff"));
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0x88c8ff, transparent: true, opacity: 0.16, metalness: 0.1, roughness: 0.06, transmission: 0.35, side: THREE.DoubleSide })
  );
  canopy.position.set(0, 1.2, 2.4);
  root.add(canopy);
  const canopyFrame = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.05, 8, 28, Math.PI), mat(0x9aabbc));
  canopyFrame.rotation.x = Math.PI / 2;
  canopyFrame.position.set(0, 1.35, 2.15);
  root.add(canopyFrame);

  const reactor = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 2.2, 24), mat(0x4a6074, 0x5cf0ff, 0.7));
  reactor.position.set(14, 1.2, -1.5);
  root.add(reactor);
  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 24), mat(0x9ad8ff, 0x5cf0ff, 0.9));
  reactorRing.rotation.x = Math.PI / 2;
  reactorRing.position.set(14, 1.3, -1.5);
  root.add(reactorRing);

  for (let i = 0; i < 3; i++) {
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.8), mat(0x6a5340));
    table.position.set(26.5 + i * 1.8, 0.74, 0.4);
    root.add(table);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 8), mat(0x3a3028));
    leg.position.set(26.5 + i * 1.8, 0.35, 0.4);
    root.add(leg);
  }

  const bunk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.1), mat(0x3a4a62));
  bunk.position.set(42, 0.42, -1.6);
  root.add(bunk);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.7), mat(0xd5deea));
  pillow.position.set(41.2, 0.58, -1.6);
  root.add(pillow);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 1.2), mat(0xd8e4ee, 0x7dff9a, 0.12));
  bed.position.set(56, 0.5, 0);
  root.add(bed);

  const holo = holomap();
  holo.position.set(70, 1.22, -1.7);
  holo.scale.setScalar(0.34);
  holo.name = "holomap";
  root.add(holo);

  const drone = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), mat(0xc0c8d4, 0xffc14d, 0.4));
  drone.position.set(84, 1.4, 1.2);
  drone.name = "eva-drone";
  root.add(drone);
  const lock = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 10, 28), mat(0x9ad8ff, 0x5cf0ff, 0.6));
  lock.position.set(84, 1.5, -3.2);
  root.add(lock);

  for (let i = 0; i < 6; i++) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.28, 10), mat(0x3a4650));
    pot.position.set(95.5 + (i % 3) * 1.4, 0.2, -1.5 + Math.floor(i / 3) * 2);
    const plant = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 8), mat(0x3d8a45, 0x1a4a20, 0.1));
    plant.position.set(pot.position.x, 0.7, pot.position.z);
    root.add(pot, plant);
  }

  const locker = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.1, 0.5), mat(0x4a3a3a, 0xff6a4a, 0.15));
  locker.position.set(112, 1.15, -3.2);
  root.add(locker);

  const windowPane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 1.8),
    new THREE.MeshPhysicalMaterial({ color: 0x102038, emissive: 0x1a4068, emissiveIntensity: 0.4, transparent: true, opacity: 0.85, roughness: 0.08 })
  );
  windowPane.position.set(126, 1.7, -3.9);
  root.add(windowPane);
  const windowFrame = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 8, 24), mat(0x9aabbc));
  windowFrame.scale.set(2.1, 1, 1);
  windowFrame.position.set(126, 1.7, -3.86);
  root.add(windowFrame);

  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), mat(0x6a5a40));
  crate.position.set(138, 0.7, 1.2);
  root.add(crate);
  const fab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.1), mat(0x445066, 0xffc14d, 0.25));
  fab.position.set(142, 0.8, -1.6);
  root.add(fab);

  // Far fewer people in the game: the cast belongs to the YouTube films.
  // Keep one silent crew figure and one robot as background cameos only.
  const crew = [
    person(0x3d6ea8),
    person(0x8aa0b8, true),
  ];
  const posts = [14.5, 84.2];
  crew.forEach((figure, i) => {
    figure.position.set(posts[i], 0, 1.6);
    figure.name = figure.userData.robot ? "robot" : "crew";
    root.add(figure);
  });

  root.userData.holo = holo;
  root.userData.crew = crew;
  root.userData.drone = drone;
  return root;
}

export function updateShipInterior(root, time, deckId, walkX) {
  const deck = DECKS.find((d) => d.id === deckId) || DECKS[0];
  const holo = root.userData.holo;
  if (holo) {
    holo.rotation.y = time * 0.15;
    holo.userData.holders.forEach((holder) => {
      holder.rotation.y = time * holder.userData.spin;
    });
  }
  if (root.userData.drone) root.userData.drone.rotation.y = time * 1.4;
  root.userData.crew.forEach((figure, i) => {
    figure.position.y = Math.sin(time * 1.4 + i) * 0.03;
  });
  return { deck, x: deck.x + (walkX || 0) };
}
