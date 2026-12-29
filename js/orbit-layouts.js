// Zero-dependency 3D world-space orbital positions shared by sim.js (Node + browser), planets.js, render.js, and main.js
export const ORBIT_LAYOUTS = {
  mercury: [{ id: "mercury", pos: [-16, -2, 68], scale: 20, face: 0.4 }],
  venus: [{ id: "venus", pos: [-20, -3, 76], scale: 24, face: 0.7 }],
  earth: [
    { id: "moon", pos: [24, 3, 62], scale: 16, face: 0.35 },
    { id: "earth", pos: [-46, -6, 108], scale: 34, face: 2.15 },
  ],
  mars: [
    { id: "phobos", pos: [22, 7, 54], scale: 7.5, face: 0.4 },
    { id: "deimos", pos: [36, -6, 78], scale: 5.5, face: 1.1 },
    { id: "mars", pos: [-40, -6, 98], scale: 30, face: 1.55 },
  ],
  jupiter: [
    { id: "io", pos: [20, 7, 54], scale: 7.5, face: 0.3 },
    { id: "europa", pos: [36, 11, 76], scale: 9.5, face: 0.6 },
    { id: "ganymede", pos: [10, 18, 98], scale: 9.0, face: 0.2 },
    { id: "callisto", pos: [-12, 22, 128], scale: 8.0, face: 0.5 },
    { id: "jupiter", pos: [-56, -10, 120], scale: 40, face: 3.35 },
  ],
  saturn: [
    { id: "enceladus", pos: [22, -8, 52], scale: 6.8, face: 0.8 },
    { id: "titan", pos: [36, 11, 68], scale: 10.5, face: 0.4 },
    { id: "saturn", pos: [-34, -4, 96], scale: 26, face: 0.35 },
  ],
  uranus: [
    { id: "miranda", pos: [22, -6, 54], scale: 6.5, face: 0.6 },
    { id: "titania", pos: [34, 10, 74], scale: 9.0, face: 0.2 },
    { id: "uranus", pos: [-30, -4, 92], scale: 24, face: 0.3 },
  ],
  neptune: [
    { id: "triton", pos: [26, 8, 58], scale: 8.8, face: 0.5 },
    { id: "neptune", pos: [-30, -4, 92], scale: 25, face: 0.55 },
  ],
  pluto: [
    { id: "charon", pos: [22, 6, 56], scale: 8.2, face: 0.65 },
    { id: "pluto", pos: [-24, -4, 78], scale: 16, face: 0.2 },
  ],
  wormhole: [],
  veyra: [
    { id: "nyx", pos: [24, 8, 56], scale: 10, face: 0.8 },
    { id: "veyra", pos: [-36, -6, 86], scale: 28, face: 0.4 },
  ],
  nyx: [
    { id: "nyx", pos: [20, 6, 54], scale: 14, face: 1.1 },
    { id: "veyra", pos: [-40, -4, 94], scale: 22, face: 0.2 },
  ],
  ravel: [
    { id: "eddy", pos: [24, 8, 56], scale: 10, face: 0.8 },
    { id: "ravel", pos: [-36, -6, 86], scale: 28, face: 0.4 },
  ],
  eddy: [
    { id: "eddy", pos: [20, 6, 54], scale: 14, face: 1.1 },
    { id: "ravel", pos: [-40, -4, 94], scale: 22, face: 0.2 },
  ],
  cinder: [
    { id: "brim", pos: [24, 8, 56], scale: 10, face: 0.8 },
    { id: "cinder", pos: [-36, -6, 86], scale: 28, face: 0.4 },
  ],
  brim: [
    { id: "brim", pos: [20, 6, 54], scale: 14, face: 1.1 },
    { id: "cinder", pos: [-40, -4, 94], scale: 22, face: 0.2 },
  ],
  hangar: [
    { id: "earth", pos: [-16, -9, -18], scale: 22, face: 0.9 },
    { id: "moon", pos: [20, 12, -32], scale: 5.5, face: 0.35 },
  ],
};

// Fly-through Wormhole Portals connecting the outer Solar System to Andromeda and back
export const WORMHOLE_PORTALS = {
  pluto: {
    id: "wormhole",
    label: "Wormhole -> Andromeda",
    pos: [38, 6, 94],
    radius: 14.5,
    triggerRadius: 13.5,
    targetGalaxy: "andromeda",
    targetSector: "veyra",
    targetName: "ANDROMEDA GALAXY  ·  VEYRA",
  },
  wormhole: {
    id: "wormhole",
    label: "Wormhole -> Andromeda",
    pos: [0, 2, 74],
    radius: 16.5,
    triggerRadius: 14.5,
    targetGalaxy: "andromeda",
    targetSector: "veyra",
    targetName: "ANDROMEDA GALAXY  ·  VEYRA",
  },
  veyra: {
    id: "wormhole_return",
    label: "Wormhole -> Solar System",
    pos: [42, 8, 92],
    radius: 14.5,
    triggerRadius: 13.5,
    targetGalaxy: "milkyway",
    targetSector: "pluto",
    targetName: "SOLAR SYSTEM  ·  KUIPER EDGE",
  },
};
