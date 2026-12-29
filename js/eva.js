/** Landing bodies, surface facts, astronaut suit, and EVA scenery. */

import * as THREE from "three";
import { colorById } from "./ships.js";

const LANDINGS = {
  earth: { id: "moon", label: "MOON", sky: "EARTH OVERHEAD", parent: "earth", gravity: 1.6, jump: 4.4 },
  moon: { id: "moon", label: "MOON", sky: "EARTH OVERHEAD", parent: "earth", gravity: 1.6, jump: 4.4 },
  mars: { id: "mars", label: "MARS", sky: "PHOBOS OVERHEAD", parent: "phobos", gravity: 3.4, jump: 5.2 },
  phobos: { id: "phobos", label: "PHOBOS", sky: "MARS OVERHEAD", parent: "mars", gravity: 1.1, jump: 3.6 },
  mercury: { id: "mercury", label: "MERCURY", sky: "SUNLIT HORIZON", parent: "", gravity: 3.2, jump: 5.0 },
  venus: { id: "venus", label: "VENUS", sky: "THICK AMBER SKY", parent: "", gravity: 6.2, jump: 5.6 },
  jupiter: { id: "europa", label: "EUROPA", sky: "JUPITER OVERHEAD", parent: "jupiter", gravity: 1.31, jump: 2.85 },
  io: { id: "io", label: "IO", sky: "JUPITER OVERHEAD", parent: "jupiter", gravity: 2.2, jump: 4.8 },
  europa: { id: "europa", label: "EUROPA", sky: "JUPITER OVERHEAD", parent: "jupiter", gravity: 1.31, jump: 2.85 },
  ganymede: { id: "ganymede", label: "GANYMEDE", sky: "JUPITER OVERHEAD", parent: "jupiter", gravity: 1.9, jump: 4.6 },
  callisto: { id: "callisto", label: "CALLISTO", sky: "JUPITER OVERHEAD", parent: "jupiter", gravity: 1.7, jump: 4.4 },
  saturn: { id: "titan", label: "TITAN", sky: "SATURN AND RINGS OVERHEAD", parent: "saturn", gravity: 1.9, jump: 4.8 },
  titan: { id: "titan", label: "TITAN", sky: "SATURN AND RINGS OVERHEAD", parent: "saturn", gravity: 1.9, jump: 4.8 },
  uranus: { id: "miranda", label: "MIRANDA", sky: "URANUS OVERHEAD", parent: "uranus", gravity: 1.3, jump: 4.0 },
  miranda: { id: "miranda", label: "MIRANDA", sky: "URANUS OVERHEAD", parent: "uranus", gravity: 1.3, jump: 4.0 },
  neptune: { id: "triton", label: "TRITON", sky: "NEPTUNE OVERHEAD", parent: "neptune", gravity: 1.5, jump: 4.2 },
  triton: { id: "triton", label: "TRITON", sky: "NEPTUNE OVERHEAD", parent: "neptune", gravity: 1.5, jump: 4.2 },
  pluto: { id: "pluto", label: "PLUTO", sky: "CHARON OVERHEAD", parent: "", gravity: 1.2, jump: 3.8 },
  enceladus: { id: "enceladus", label: "ENCELADUS", sky: "SATURN OVERHEAD", parent: "saturn", gravity: 1.15, jump: 3.7 },
  veyra: { id: "veyra", label: "VEYRA", sky: "ANDROMEDA SKY", parent: "", gravity: 4.2, jump: 5.4 },
  nyx: { id: "nyx", label: "NYX", sky: "ANDROMEDA SKY", parent: "", gravity: 3.8, jump: 5.2 },
  ravel: { id: "ravel", label: "RAVEL", sky: "WHIRLPOOL SKY", parent: "", gravity: 4.0, jump: 5.3 },
  eddy: { id: "eddy", label: "EDDY", sky: "WHIRLPOOL SKY", parent: "", gravity: 3.6, jump: 5.1 },
  cinder: { id: "cinder", label: "CINDER", sky: "SOMBRERO SKY", parent: "", gravity: 4.4, jump: 5.4 },
  brim: { id: "brim", label: "BRIM", sky: "SOMBRERO SKY", parent: "", gravity: 4.1, jump: 5.3 },
};

const FACTS = {
  moon: "Lunar regolith is crushed rock. Footprints here can last for millions of years.",
  mars: "Mars dust is iron-rich basalt. A day here lasts 24 hours and 39 minutes.",
  phobos: "Phobos is a captured rubble pile. Its gravity is so weak a jump can loft you for many seconds.",
  mercury: "Mercury has almost no air. Sunlit rock can exceed 400 C, and night plunges far below freezing.",
  venus: "Venus hides under a crushing carbon-dioxide sky. The surface is a volcanic plain.",
  io: "Io is the most volcanic world known. Sulfur plains and lava lakes cover its surface.",
  europa: "Europa's ice shell covers a salty ocean. Long cracks called lineae cross the frozen crust.",
  ganymede: "Ganymede is the largest moon in the solar system, with its own magnetic field and grooved ice.",
  callisto: "Callisto is an ancient cratered moon. Its ice-rock crust has barely changed in billions of years.",
  titan: "Titan is the only moon with a thick atmosphere. Methane rain feeds lakes near the poles.",
  miranda: "Miranda is a patchwork moon of Uranus, with cliffs taller than any on Earth.",
  triton: "Triton orbits Neptune backwards. Nitrogen geysers stain its bright ice.",
  pluto: "Pluto's heart-shaped plain is nitrogen ice, slowly turning over like a lava lamp.",
  enceladus: "Enceladus vents ocean spray from tiger-stripe fractures at its south pole.",
  veyra: "Veyra's gold ridges are mineral glass, fused by an ancient impact.",
  nyx: "Nyx is a dark ice world. Its pale highlands reflect a distant blue star.",
  ravel: "Ravel's teal crust is rich in copper salts left by vanished seas.",
  eddy: "Eddy is a storm-scoured rock with pale dust dunes.",
  cinder: "Cinder is still warm. Basalt ridges glow where the crust is thin.",
  brim: "Brim's sulfur flats shine gold beside old lava channels.",
};

const KIND_FACT = {
  sample: "Mineral sample sealed. Spectrometer reads silicates and trace metals.",
  recon: "Recon beacon logged. The site matches the orbital survey.",
  blueprint: "Blueprint fragment recovered from a wrecked survey cache.",
  ice: "Ice core taken. Layering records seasons of freeze and venting.",
  alien: "Alien monolith scanned. The pattern repeats a navigational glyph.",
};

const SECTOR_OF_BODY = {
  moon: "earth",
  phobos: "mars",
  io: "jupiter",
  europa: "jupiter",
  ganymede: "jupiter",
  callisto: "jupiter",
  titan: "saturn",
  enceladus: "saturn",
  miranda: "uranus",
  triton: "neptune",
};

export function landingFor(sector) {
  return LANDINGS[sector] || LANDINGS.moon;
}

export function canLandOn(id) {
  return !!LANDINGS[id];
}

export function sectorForBody(id) {
  return SECTOR_OF_BODY[id] || id;
}

export function surfaceFact(worldId, kind) {
  const world = FACTS[worldId] || FACTS.moon;
  const detail = KIND_FACT[kind] || KIND_FACT.sample;
  return `${detail} ${world}`;
}

function suitMat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.62,
    metalness: 0.12,
    ...extra,
  });
}

export function makeAstronaut(colorId) {
  const accent = new THREE.Color(colorById(colorId).glow || "#7eb6ff");
  const g = new THREE.Group();
  const suit = suitMat(0xe8eef4);
  const trim = suitMat(accent, { emissive: accent, emissiveIntensity: 0.35 });
  const dark = suitMat(0x1a2230, { roughness: 0.4, metalness: 0.4 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.42, 6, 12), suit);
  torso.position.y = 1.05;
  g.add(torso);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.32), trim);
  stripe.position.y = 1.12;
  g.add(stripe);

  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.28), suit);
  hips.position.y = 0.72;
  g.add(hips);

  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.38, 4, 8), suit);
    leg.position.set(side * 0.12, 0.38, 0);
    leg.name = side < 0 ? "leg-l" : "leg-r";
    g.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), dark);
    boot.position.set(side * 0.12, 0.06, 0.04);
    g.add(boot);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.32, 4, 8), suit);
    arm.position.set(side * 0.38, 1.08, 0);
    arm.rotation.z = side * 0.18;
    arm.name = side < 0 ? "arm-l" : "arm-r";
    g.add(arm);
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), dark);
    glove.position.set(side * 0.42, 0.84, 0.02);
    g.add(glove);
  }

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.2), dark);
  pack.position.set(0, 1.12, -0.28);
  g.add(pack);
  for (const side of [-1, 1]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.16, 10), trim);
    nozzle.position.set(side * 0.1, 0.86, -0.3);
    g.add(nozzle);
  }

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), suit);
  helmet.position.y = 1.58;
  g.add(helmet);
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x142033, metalness: 0.85, roughness: 0.12, emissive: accent, emissiveIntensity: 0.18 })
  );
  visor.rotation.x = Math.PI;
  visor.position.set(0, 1.6, 0.08);
  g.add(visor);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff4cc }));
  lamp.position.set(0.16, 1.66, 0.16);
  lamp.name = "headlamp";
  g.add(lamp);

  g.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
  g.userData.accent = accent;
  return g;
}

export function updateAstronaut(mesh, time, moving, jumping) {
  const swing = moving && !jumping ? Math.sin(time * 9) * 0.45 : 0;
  const legL = mesh.getObjectByName("leg-l");
  const legR = mesh.getObjectByName("leg-r");
  const armL = mesh.getObjectByName("arm-l");
  const armR = mesh.getObjectByName("arm-r");
  if (legL) legL.rotation.x = swing;
  if (legR) legR.rotation.x = -swing;
  if (armL) armL.rotation.x = -swing * 0.7;
  if (armR) armR.rotation.x = swing * 0.7;
  mesh.position.y += moving && !jumping ? Math.abs(Math.sin(time * 9)) * 0.03 : 0;
}

function rock(color, scale) {
  const mesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(scale, 0),
    new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.04, flatShading: true })
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function makeSurfaceProps(worldId) {
  const group = new THREE.Group();
  const icy = worldId === "europa" || worldId === "enceladus" || worldId === "triton" || worldId === "miranda" || worldId === "pluto";
  const alien = ["veyra", "nyx", "ravel", "eddy", "cinder", "brim"].includes(worldId);
  const rockColor = icy ? 0xd5e6f2 : worldId === "mars" ? 0x8a3e28 : 0x6d675f;

  for (let i = 0; i < 18; i++) {
    const boulder = rock(rockColor, 0.45 + (i % 5) * 0.18);
    const ang = i * 2.15;
    const rad = 8 + (i % 6) * 3.4;
    boulder.position.set(Math.cos(ang) * rad, 0.25, Math.sin(ang) * rad + 6);
    boulder.rotation.set(i * 0.4, i * 0.7, i * 0.2);
    group.add(boulder);
  }

  for (let i = 0; i < 5; i++) {
    const crater = new THREE.Mesh(
      new THREE.RingGeometry(1.4 + i * 0.35, 2.1 + i * 0.4, 24),
      new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 1, side: THREE.DoubleSide })
    );
    crater.rotation.x = -Math.PI / 2;
    crater.position.set(-16 + i * 7, 0.03, -8 - (i % 3) * 5);
    group.add(crater);
  }

  const ridge = new THREE.Mesh(
    new THREE.BoxGeometry(22, 1.6, 3.2),
    new THREE.MeshStandardMaterial({ color: rockColor, roughness: 0.95, flatShading: true })
  );
  ridge.position.set(14, 0.5, 18);
  ridge.rotation.y = 0.4;
  ridge.castShadow = true;
  group.add(ridge);

  if (icy) {
    for (let i = 0; i < 6; i++) {
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(0.35, 2.4 + (i % 3) * 0.6, 6),
        new THREE.MeshStandardMaterial({ color: 0xe7f6ff, roughness: 0.25, metalness: 0.05, emissive: 0x8ec8e8, emissiveIntensity: 0.15 })
      );
      spire.position.set(-10 + i * 3.2, 1.2, 14 + (i % 2) * 3);
      spire.castShadow = true;
      group.add(spire);
    }
    for (let i = 0; i < 3; i++) {
      const plume = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 4.5, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
      );
      plume.position.set(6 + i * 2.4, 2.2, -12);
      plume.name = "geyser";
      group.add(plume);
    }
  }

  if (alien || worldId === "moon" || worldId === "mars") {
    const mono = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 3.4, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x1a1424, emissive: alien ? 0xc9a0ff : 0x5cf0ff, emissiveIntensity: 0.55, roughness: 0.35 })
    );
    mono.position.set(-7, 1.7, 11);
    mono.castShadow = true;
    group.add(mono);
  }

  for (let i = 0; i < 5; i++) {
    const ore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.38, 0),
      new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb347, emissiveIntensity: 0.7, roughness: 0.3 })
    );
    ore.position.set(4 + i * 1.6, 0.35, 9 + (i % 2));
    ore.name = "mineral";
    group.add(ore);
  }
  return group;
}

export function makeEvaSky(landing) {
  const sky = new THREE.Group();
  sky.name = "eva-sky";
  if (landing.parent) {
    const colors = { earth: 0x3d7ec4, mars: 0xc46a3a, jupiter: 0xd8b07a, saturn: 0xe6d3a2, uranus: 0x9ad4d0, neptune: 0x4d78d0, phobos: 0x8a7060 };
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(landing.parent === "jupiter" || landing.parent === "saturn" ? 16 : 11, 28, 20),
      new THREE.MeshStandardMaterial({ color: colors[landing.parent] || 0x88aacc, roughness: 0.85 })
    );
    planet.position.set(-18, 22, 36);
    sky.add(planet);
    if (landing.parent === "saturn") {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(18, 26, 48),
        new THREE.MeshBasicMaterial({ color: 0xe8d7b0, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
      );
      ring.position.copy(planet.position);
      ring.rotation.x = 1.15;
      sky.add(ring);
    }
  }
  return sky;
}

export function makeSampleNode(kind) {
  const g = new THREE.Group();
  const color = kind === "blueprint" ? 0xffe08a : kind === "alien" ? 0xc9a0ff : kind === "ice" ? 0xb8f0ff : kind === "recon" ? 0x7dffc4 : 0xffb347;
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.28 })
  );
  crystal.position.y = 0.7;
  crystal.name = "sample-crystal";
  g.add(crystal);
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 1.1, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0x1c2834, emissive: color, emissiveIntensity: 0.25 })
  );
  pad.position.y = 0.03;
  g.add(pad);
  return g;
}
