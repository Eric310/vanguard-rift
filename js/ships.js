/** Shared squadron liveries and original Vanguard hull classes. */

export const SHIP_COLORS = [
  { id: "cyan", name: "Steel Blue", hull: "#8aa4c4", trim: "#3d5f86", glow: "#7eb6ff" },
  { id: "amber", name: "Amber", hull: "#c4a46a", trim: "#8a6230", glow: "#e0b15a" },
  { id: "lime", name: "Teal", hull: "#6eaea8", trim: "#2f6f6a", glow: "#7dcec6" },
  { id: "magenta", name: "Crimson", hull: "#b56a72", trim: "#7a3038", glow: "#d4848c" },
];

export const HULL_PATTERNS = [
  { id: "solid", name: "Solid" },
  { id: "stripes", name: "Racing Stripes" },
  { id: "chevron", name: "Chevrons / Hazard" },
  { id: "hex", name: "Hex Grid" },
  { id: "camo", name: "Digital Camo" },
  { id: "starlight", name: "Starlight / Gold Trim" },
];

export const TRAIL_COLORS = [
  { id: "ion", name: "Ion Blue", glow: "#4aa8ff" },
  { id: "plasma", name: "Plasma Cyan", glow: "#5cf0ff" },
  { id: "solar", name: "Solar Gold", glow: "#ffc14d" },
  { id: "emerald", name: "Emerald Green", glow: "#3dff8a" },
  { id: "crimson", name: "Crimson Red", glow: "#ff4a4a" },
  { id: "violet", name: "Neon Violet", glow: "#c46bff" },
  { id: "rainbow", name: "Prismatic", glow: "#ff7ad9" },
];

export const SHIP_CLASSES = [
  { id: "lancer", name: "Lancer", role: "Interceptor", blurb: "Fast V-dart with swept nacelles" },
  { id: "bulwark", name: "Bulwark", role: "Heavy", blurb: "Wide bevelled disc and bridge tower" },
  { id: "wayfarer", name: "Wayfarer", role: "Support", blurb: "Hammerhead sensor bar and four nacelles" },
];

const HEX = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value) {
  return typeof value === "string" && HEX.test(value);
}

export function sanitizeHullColor(color) {
  if (SHIP_COLORS.some((c) => c.id === color)) return color;
  if (isHexColor(color)) return color.toLowerCase();
  return "cyan";
}

export function sanitizePattern(pattern) {
  return HULL_PATTERNS.some((p) => p.id === pattern) ? pattern : "solid";
}

export function sanitizeTrail(trail) {
  if (TRAIL_COLORS.some((t) => t.id === trail)) return trail;
  if (isHexColor(trail)) return trail.toLowerCase();
  return "ion";
}

export function colorById(id) {
  const preset = SHIP_COLORS.find((c) => c.id === id);
  if (preset) return preset;
  if (isHexColor(id)) {
    const hull = id.toLowerCase();
    return { id: hull, name: "Custom", hull, trim: hull, glow: hull };
  }
  return SHIP_COLORS[0];
}

export function trailById(id) {
  const preset = TRAIL_COLORS.find((t) => t.id === id);
  if (preset) return preset;
  if (isHexColor(id)) return { id: id.toLowerCase(), name: "Custom", glow: id.toLowerCase() };
  return TRAIL_COLORS[0];
}

export function classById(id) {
  return SHIP_CLASSES.find((c) => c.id === id) || SHIP_CLASSES[0];
}

export function lookKey(color, pattern, trailColor, shipLogo = "", shipName = "") {
  return `${sanitizeHullColor(color)}:${sanitizePattern(pattern)}:${sanitizeTrail(trailColor)}:${shipLogo || ""}:${shipName || ""}`;
}
