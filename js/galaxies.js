/** Galaxy catalog, spiral skyboxes, and procedural arena worlds. */

export const GALAXIES = [
  {
    id: "milkyway",
    name: "Milky Way — Solar System",
    short: "Milky Way",
    sky: ["#081428", "#1a3a6a", "#d8e6ff"],
    worlds: [
      { id: "mercury", name: "Mercury", stage: 1 },
      { id: "venus", name: "Venus", stage: 1 },
      { id: "earth", name: "Earth / Moon", stage: 1 },
      { id: "mars", name: "Mars / Phobos", stage: 2 },
      { id: "jupiter", name: "Jupiter / Moons", stage: 3 },
      { id: "saturn", name: "Saturn / Rings", stage: 4 },
      { id: "uranus", name: "Uranus", stage: 4 },
      { id: "neptune", name: "Neptune", stage: 4 },
      { id: "pluto", name: "Pluto", stage: 4 },
    ],
    cities: [
      { id: "haven", name: "Haven One" },
      { id: "arcadia", name: "Arcadia Cylinder" },
    ],
  },
  {
    id: "andromeda",
    name: "Andromeda Rift",
    short: "Andromeda",
    sky: ["#140818", "#6a2a88", "#ffd6a0"],
    worlds: [
      { id: "veyra", name: "Veyra", stage: 5 },
      { id: "nyx", name: "Nyx", stage: 5 },
    ],
    cities: [{ id: "lumen", name: "Lumen Spindle" }],
    spheres: [{ id: "vesper", name: "Vesper Sphere", stage: 5 }],
  },
  {
    id: "whirlpool",
    name: "Whirlpool Expanse",
    short: "Whirlpool",
    sky: ["#041820", "#1a8a9a", "#ffd0ea"],
    worlds: [
      { id: "ravel", name: "Ravel", stage: 6 },
      { id: "eddy", name: "Eddy", stage: 6 },
    ],
    cities: [{ id: "tidehaven", name: "Tidehaven" }],
    spheres: [{ id: "nacre", name: "Nacre Sphere", stage: 6 }],
  },
  {
    id: "sombrero",
    name: "Sombrero Core",
    short: "Sombrero",
    sky: ["#180c04", "#c46a22", "#ffe6b0"],
    worlds: [
      { id: "cinder", name: "Cinder", stage: 7 },
      { id: "brim", name: "Brim", stage: 7 },
    ],
    cities: [{ id: "halo", name: "Halo Cylinder" }],
    spheres: [{ id: "ember", name: "Ember Sphere", stage: 7 }],
  },
];

export const WORLD_LOOK = {
  veyra: { land: "#c9a15a", sea: "#5a2d8a", air: 0xd8a0ff },
  nyx: { land: "#9aa4b4", sea: "#3a4458", air: 0x9ad8ff },
  ravel: { land: "#3d8f78", sea: "#145868", air: 0x7dffe0 },
  eddy: { land: "#d8d0c4", sea: "#6a7c88", air: 0xffe6f4 },
  cinder: { land: "#c45a28", sea: "#4a180c", air: 0xffb060 },
  brim: { land: "#e0b060", sea: "#6a3a18", air: 0xffe0a0 },
};

export function galaxyById(id) {
  return GALAXIES.find((g) => g.id === id) || GALAXIES[0];
}

export function galaxyForWorld(worldId) {
  return GALAXIES.find((g) => g.worlds.some((w) => w.id === worldId) || (g.spheres || []).some((s) => s.id === worldId)) || GALAXIES[0];
}

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function makeGalaxySky(galaxyId) {
  const galaxy = galaxyById(galaxyId);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext("2d");
  g.fillStyle = "#02030a";
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + hash(i) * 0.7})`;
    g.fillRect(hash(i * 3.1) * 1024, hash(i * 7.7) * 512, 1.4, 1.4);
  }
  const cx = 512;
  const cy = 250;
  const core = g.createRadialGradient(cx, cy, 4, cx, cy, 150);
  core.addColorStop(0, galaxy.sky[2]);
  core.addColorStop(0.35, galaxy.sky[1]);
  core.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = core;
  g.fillRect(0, 0, 1024, 512);
  g.save();
  g.translate(cx, cy);
  g.rotate(galaxyId === "sombrero" ? 0.12 : -0.32);
  g.scale(1, galaxyId === "sombrero" ? 0.24 : 0.46);
  // Soft volumetric nebula puffs + star knots along spiral arms (no hard hoops)
  for (let arm = 0; arm < 2; arm++) {
    for (let t = 0; t < 64; t++) {
      const frac = t / 64;
      const a = t * 0.11 + arm * Math.PI;
      const r = 16 + t * 4.2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const puffR = 26 + frac * 34;
      const fade = (1 - frac) * 0.18;
      const pg = g.createRadialGradient(x, y, 1, x, y, puffR);
      pg.addColorStop(0, galaxy.sky[1]);
      pg.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = fade;
      g.fillStyle = pg;
      g.beginPath();
      g.arc(x, y, puffR, 0, Math.PI * 2);
      g.fill();
      // Star cluster specks along arm
      for (let s = 0; s < 3; s++) {
        const idx = arm * 400 + t * 7 + s * 13;
        const sx = x + (hash(idx) - 0.5) * puffR * 1.1;
        const sy = y + (hash(idx + 5) - 0.5) * puffR * 1.1;
        g.globalAlpha = (1 - frac * 0.7) * (0.25 + hash(idx + 9) * 0.55);
        g.fillStyle = s === 0 ? galaxy.sky[2] : "#ffffff";
        g.fillRect(sx, sy, 1.3, 1.3);
      }
    }
  }
  g.restore();
  g.globalAlpha = 1;
  return canvas;
}

export function makeWorldCanvas(worldId) {
  const look = WORLD_LOOK[worldId] || WORLD_LOOK.veyra;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  g.fillStyle = look.sea;
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 28; i++) {
    g.fillStyle = look.land;
    g.beginPath();
    g.ellipse(hash(i * 2.2) * 512, 40 + hash(i * 5.5) * 180, 28 + hash(i) * 50, 12 + hash(i * 3) * 22, hash(i) * 2, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.18)";
  for (let i = 0; i < 18; i++) {
    g.fillRect(hash(i * 9) * 512, hash(i * 4) * 256, 40, 3);
  }
  return canvas;
}
