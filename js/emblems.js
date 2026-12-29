/** Procedural ship emblems. Drawn on canvas so they stay sharp and never depend on an image file. */

export const EMBLEMS = [
  { id: "star", name: "Star" },
  { id: "saturn", name: "Saturn" },
  { id: "crescent", name: "Crescent Moon" },
  { id: "rocket", name: "Rocket" },
  { id: "sunburst", name: "Sunburst" },
  { id: "comet", name: "Comet" },
  { id: "lightning", name: "Lightning" },
  { id: "shield", name: "Shield" },
  { id: "crown", name: "Crown" },
  { id: "wings", name: "Wings" },
  { id: "spiral", name: "Galaxy Spiral" },
  { id: "atom", name: "Atom" },
  { id: "dragon", name: "Dragon" },
  { id: "paw", name: "Paw" },
  { id: "anchor", name: "Anchor" },
  { id: "compass", name: "Compass" },
];

const IDS = EMBLEMS.map((item) => item.id);

export function sanitizeLogo(id) {
  return IDS.includes(id) ? id : "star";
}

export function sanitizeShipName(name) {
  return String(name || "").replace(/[^\w \-'.]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
}

export function emblemById(id) {
  const logo = sanitizeLogo(id);
  return EMBLEMS.find((item) => item.id === logo) || EMBLEMS[0];
}

function ink(ctx, s) {
  ctx.strokeStyle = "#ffe08a";
  ctx.fillStyle = "#5cf0ff";
  ctx.lineWidth = Math.max(1.75, s * 0.055);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
}

const DRAW = {
  star(ctx, s) {
    ink(ctx, s);
    const cx = s / 2;
    const cy = s / 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? s * 0.44 : s * 0.18;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  saturn(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(s * 0.5, s * 0.5, s * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.5, s * 0.44, s * 0.14, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  },
  crescent(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(s * 0.46, s * 0.5, s * 0.34, 0, Math.PI * 2);
    ctx.arc(s * 0.62, s * 0.42, s * 0.28, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
  },
  rocket(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#e8eef4";
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.08);
    ctx.lineTo(s * 0.7, s * 0.46);
    ctx.lineTo(s * 0.62, s * 0.74);
    ctx.lineTo(s * 0.38, s * 0.74);
    ctx.lineTo(s * 0.3, s * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5cf0ff";
    ctx.beginPath();
    ctx.arc(s * 0.5, s * 0.46, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff6b1a";
    ctx.beginPath();
    ctx.moveTo(s * 0.4, s * 0.74);
    ctx.lineTo(s * 0.5, s * 0.94);
    ctx.lineTo(s * 0.6, s * 0.74);
    ctx.fill();
  },
  sunburst(ctx, s) {
    ink(ctx, s);
    const cx = s / 2;
    const cy = s / 2;
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const rad = i % 2 === 0 ? s * 0.46 : s * 0.28;
      const a = -Math.PI / 2 + i * Math.PI / 8;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ff6b1a";
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
  },
  comet(ctx, s) {
    ink(ctx, s);
    ctx.strokeStyle = "#9ad8ff";
    ctx.beginPath();
    ctx.moveTo(s * 0.18, s * 0.22);
    ctx.quadraticCurveTo(s * 0.4, s * 0.4, s * 0.62, s * 0.58);
    ctx.moveTo(s * 0.12, s * 0.4);
    ctx.quadraticCurveTo(s * 0.38, s * 0.5, s * 0.6, s * 0.66);
    ctx.stroke();
    ctx.fillStyle = "#e8eef4";
    ctx.beginPath();
    ctx.arc(s * 0.68, s * 0.66, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
  lightning(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.moveTo(s * 0.58, s * 0.06);
    ctx.lineTo(s * 0.28, s * 0.5);
    ctx.lineTo(s * 0.48, s * 0.5);
    ctx.lineTo(s * 0.36, s * 0.94);
    ctx.lineTo(s * 0.74, s * 0.4);
    ctx.lineTo(s * 0.52, s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  shield(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#12304e";
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.08);
    ctx.lineTo(s * 0.86, s * 0.24);
    ctx.lineTo(s * 0.78, s * 0.62);
    ctx.quadraticCurveTo(s * 0.5, s * 0.94, s * 0.22, s * 0.62);
    ctx.lineTo(s * 0.14, s * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.28);
    ctx.lineTo(s * 0.62, s * 0.52);
    ctx.lineTo(s * 0.5, s * 0.72);
    ctx.lineTo(s * 0.38, s * 0.52);
    ctx.closePath();
    ctx.stroke();
  },
  crown(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.moveTo(s * 0.12, s * 0.72);
    ctx.lineTo(s * 0.18, s * 0.32);
    ctx.lineTo(s * 0.34, s * 0.52);
    ctx.lineTo(s * 0.5, s * 0.18);
    ctx.lineTo(s * 0.66, s * 0.52);
    ctx.lineTo(s * 0.82, s * 0.32);
    ctx.lineTo(s * 0.88, s * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.16, s * 0.78);
    ctx.lineTo(s * 0.84, s * 0.78);
    ctx.lineTo(s * 0.8, s * 0.88);
    ctx.lineTo(s * 0.2, s * 0.88);
    ctx.closePath();
    ctx.fill();
  },
  wings(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#d7f6ff";
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.58);
    ctx.quadraticCurveTo(s * 0.28, s * 0.2, s * 0.08, s * 0.28);
    ctx.quadraticCurveTo(s * 0.22, s * 0.48, s * 0.18, s * 0.72);
    ctx.quadraticCurveTo(s * 0.36, s * 0.62, s * 0.5, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.58);
    ctx.quadraticCurveTo(s * 0.72, s * 0.2, s * 0.92, s * 0.28);
    ctx.quadraticCurveTo(s * 0.78, s * 0.48, s * 0.82, s * 0.72);
    ctx.quadraticCurveTo(s * 0.64, s * 0.62, s * 0.5, s * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  },
  spiral(ctx, s) {
    ink(ctx, s);
    ctx.beginPath();
    const cx = s / 2;
    const cy = s / 2;
    for (let i = 0; i <= 72; i++) {
      const t = i / 72;
      const a = t * Math.PI * 4.2;
      const rad = s * 0.05 + t * s * 0.38;
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.06, 0, Math.PI * 2);
    ctx.fill();
  },
  atom(ctx, s) {
    ink(ctx, s);
    const cx = s / 2;
    const cy = s / 2;
    for (const rot of [0, Math.PI / 3, -Math.PI / 3]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * 0.4, s * 0.14, rot, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  },
  dragon(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#7dffb3";
    ctx.beginPath();
    ctx.ellipse(s * 0.48, s * 0.58, s * 0.28, s * 0.16, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.62, s * 0.5);
    ctx.quadraticCurveTo(s * 0.78, s * 0.28, s * 0.86, s * 0.32);
    ctx.lineTo(s * 0.78, s * 0.4);
    ctx.lineTo(s * 0.9, s * 0.42);
    ctx.lineTo(s * 0.72, s * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.22, s * 0.62);
    ctx.quadraticCurveTo(s * 0.08, s * 0.7, s * 0.16, s * 0.82);
    ctx.stroke();
    for (const x of [0.34, 0.46, 0.56]) {
      ctx.beginPath();
      ctx.moveTo(s * x, s * 0.46);
      ctx.lineTo(s * (x + 0.04), s * 0.3);
      ctx.lineTo(s * (x + 0.1), s * 0.48);
      ctx.fill();
    }
  },
  paw(ctx, s) {
    ink(ctx, s);
    ctx.fillStyle = "#ffd0a8";
    for (const [x, y] of [[0.3, 0.32], [0.46, 0.22], [0.64, 0.28], [0.76, 0.42]]) {
      ctx.beginPath();
      ctx.arc(s * x, s * y, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(s * 0.5, s * 0.64, s * 0.22, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  },
  anchor(ctx, s) {
    ink(ctx, s);
    ctx.beginPath();
    ctx.arc(s * 0.5, s * 0.2, s * 0.1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s * 0.5, s * 0.3);
    ctx.lineTo(s * 0.5, s * 0.78);
    ctx.moveTo(s * 0.28, s * 0.48);
    ctx.lineTo(s * 0.72, s * 0.48);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s * 0.5, s * 0.62, s * 0.26, 0.15, Math.PI - 0.15);
    ctx.stroke();
  },
  compass(ctx, s) {
    ink(ctx, s);
    const cx = s / 2;
    const cy = s / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ff6b1a";
    ctx.beginPath();
    ctx.moveTo(cx, s * 0.12);
    ctx.lineTo(cx + s * 0.09, cy);
    ctx.lineTo(cx - s * 0.09, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d7f6ff";
    ctx.beginPath();
    ctx.moveTo(cx, s * 0.88);
    ctx.lineTo(cx + s * 0.09, cy);
    ctx.lineTo(cx - s * 0.09, cy);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#9ad8ff";
    ctx.beginPath();
    ctx.moveTo(s * 0.16, cy);
    ctx.lineTo(s * 0.84, cy);
    ctx.moveTo(cx, s * 0.16);
    ctx.lineTo(cx, s * 0.84);
    ctx.stroke();
  },
};

export function drawEmblem(ctx, id, x, y, size) {
  const logo = sanitizeLogo(id);
  ctx.save();
  ctx.translate(x, y);
  const fn = DRAW[logo] || DRAW.star;
  fn(ctx, size);
  ctx.restore();
}

const urls = new Map();

export function emblemUrl(id) {
  const logo = sanitizeLogo(id);
  if (urls.has(logo)) return urls.get(logo);
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, 64, 64);
  drawEmblem(ctx, logo, 2, 2, 60);
  const url = canvas.toDataURL("image/png");
  urls.set(logo, url);
  return url;
}
