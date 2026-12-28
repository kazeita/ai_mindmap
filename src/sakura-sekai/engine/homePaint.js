// The painted surfaces of Grandma's room: wood, straw mats, her stitching, the
// shadow of a branch on the paper screens, and the lines of her hands. Each
// function returns a canvas.
import { mulberry } from "./grove.js";

const sheet = (w, h = w) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
const TAU = Math.PI * 2;

// Grain runs along x. Tiles both ways.
export function woodGrain(S) {
  const [c, g] = sheet(S), rnd = mulberry(3), k = S / 512;
  g.fillStyle = "#d9cdc3"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const y = rnd() * S, dark = rnd() < 0.62, wave = (rnd() - 0.5) * 16 * k, a = 0.05 + rnd() ** 3 * 0.3;
    g.strokeStyle = dark ? `rgba(74,44,38,${a})` : `rgba(255,240,226,${a * 0.8})`;
    g.lineWidth = (0.6 + rnd() * rnd() * 5) * k;
    for (const o of [-S, 0, S]) { g.beginPath(); g.moveTo(0, y + o); g.bezierCurveTo(S * 0.3, y + wave + o, S * 0.6, y - wave * 0.7 + o, S, y + o); g.stroke(); }
  }
  // Arches, where the board was cut near the heart of the tree.
  for (let i = 0; i < 3; i++) {
    const x = S * (0.2 + 0.3 * i), y = S * (0.2 + 0.6 * rnd());
    for (let j = 0; j < 9; j++) { g.strokeStyle = `rgba(84,50,42,${0.20 - j * 0.017})`; g.lineWidth = 1.6 * k; g.beginPath(); g.ellipse(x, y, (22 + j * 17) * k, (3 + j * 3.6) * k, 0, 0, TAU); g.stroke(); }
  }
  for (let i = 0; i < S * 9; i++) { g.fillStyle = `rgba(50,28,26,${rnd() * 0.16})`; g.fillRect(rnd() * S, rnd() * S, (2 + rnd() * 16) * k, k); }
  return c;
}

// Rush matting: ribs along y, thousands of thin straws across them.
export function straw(S) {
  const [c, g] = sheet(S), rnd = mulberry(4), ribs = 32, w = S / ribs;
  g.fillStyle = "#b9ab78"; g.fillRect(0, 0, S, S);
  for (let r = 0; r < ribs; r++) for (let y = 0; y < S; y += 2) {
    const v = 0.78 + rnd() * 0.42, x = r * w;
    g.fillStyle = `rgb(${188 * v},${172 * v},${118 * v})`; g.fillRect(x, y + (r % 2), w, 1.6);
  }
  for (let r = 0; r < ribs; r++) { const k = g.createLinearGradient(r * w, 0, (r + 1) * w, 0); k.addColorStop(0, "rgba(58,44,30,.62)"); k.addColorStop(0.3, "rgba(58,44,30,0)"); k.addColorStop(0.72, "rgba(255,246,208,.18)"); k.addColorStop(1, "rgba(58,44,30,.5)"); g.fillStyle = k; g.fillRect(r * w, 0, w, S); }
  return c;
}

// Plum cloth with a hemp-leaf pattern in white running stitches, the way the
// moon on Mio's jacket is sewn. Tiles as 3 by 2 cells of an even triangle grid.
export const STITCH = { w: 0.3, h: 0.3464 };
export function stitching(S) {
  const [c, g] = sheet(S), rnd = mulberry(6);
  g.fillStyle = "#4c3264"; g.fillRect(0, 0, S, S);
  for (let i = 0; i < S; i += 2) { g.fillStyle = `rgba(${rnd() < 0.5 ? "20,8,40" : "150,120,190"},${0.05 + rnd() * 0.12})`; g.fillRect(i, 0, 1, S); g.fillRect(0, i, S, 1); }
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(190,160,220,${rnd() * 0.14})`; g.fillRect(rnd() * S, rnd() * S, 2, 1); }
  const a = S / 3, h = S / 4; // one cell; rows are half a pattern high
  const line = (x0, y0, x1, y1) => {
    const n = Math.max(3, Math.round(Math.hypot(x1 - x0, (y1 - y0) * 1.1547) / (S * 0.031)));
    for (let i = 0; i < n; i++) {
      const t0 = (i + 0.2) / n, t1 = (i + 0.8) / n, px = x0 + (x1 - x0) * t0, py = y0 + (y1 - y0) * t0, qx = x0 + (x1 - x0) * t1, qy = y0 + (y1 - y0) * t1;
      g.strokeStyle = "rgba(18,8,34,.55)"; g.lineWidth = S * 0.0098; g.beginPath(); g.moveTo(px, py + S * 0.004); g.lineTo(qx, qy + S * 0.004); g.stroke();
      g.strokeStyle = `rgb(${236 + rnd() * 16},${226 + rnd() * 16},${238 + rnd() * 14})`; g.lineWidth = S * 0.0074; g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke();
    }
  };
  g.lineCap = "round";
  for (let r = -1; r <= 4; r++) for (let q = -2; q <= 4; q++) {
    const x = q * a + (r & 1 ? a / 2 : 0), y = r * h, l = [x, y], m = [x + a, y], up = [x + a / 2, y + h], next = [x + a * 1.5, y + h];
    for (const [p, s, t] of [[l, m, up], [m, next, up]]) {
      const cx = (p[0] + s[0] + t[0]) / 3, cy = (p[1] + s[1] + t[1]) / 3;
      line(...p, cx, cy); line(...s, cx, cy); line(...t, cx, cy);
    }
    line(...l, ...m); line(...l, ...up); line(...m, ...up);
  }
  return c;
}

// A blossoming branch as the evening throws it on paper: white is light.
export function branchShadow(S) {
  const [c, g] = sheet(S), rnd = mulberry(9);
  g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
  g.lineCap = "round";
  const puff = (x, y, r) => { for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = r * Math.sqrt(rnd()); g.fillStyle = `rgba(0,0,0,${0.16 + rnd() * 0.2})`; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.34, r * 0.24, rnd() * 3, 0, TAU); g.fill(); } };
  const grow = (x, y, a, l, w) => {
    const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
    g.strokeStyle = "rgba(0,0,0,.72)"; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x1) / 2 + (rnd() - 0.5) * l * 0.3, (y + y1) / 2 + (rnd() - 0.5) * l * 0.3, x1, y1); g.stroke();
    if (l < S * 0.055) { puff(x1, y1, S * 0.05); return; }
    if (rnd() < 0.5) puff((x + x1) / 2, (y + y1) / 2 - w, S * 0.034);
    grow(x1, y1, a + 0.2 + rnd() * 0.4, l * 0.72, w * 0.66); grow(x1, y1, a - 0.25 - rnd() * 0.4, l * 0.68, w * 0.6);
  };
  grow(-S * 0.03, S * 0.2, 0.35, S * 0.27, S * 0.03);
  grow(S * 1.03, S * 0.62, Math.PI + 0.3, S * 0.2, S * 0.02);
  return c;
}

// One strip per pose, seen straight down on the hand: the lines of a palm, creases
// over the joints, warm fingertips. AREA is that strip in the hand's centimetres;
// the bottom right corner of each strip is the colour of a nail.
export const AREA = { x: -7, w: 16.5, z: -20, h: 26 };
export function handPaint(poses, S) {
  const n = poses.length, W = S, H = Math.round((S * AREA.h) / AREA.w), [c, g] = sheet(W * n, H), k = W / AREA.w;
  g.fillStyle = "#fff"; g.fillRect(0, 0, W * n, H);
  poses.forEach(({ joints, palm }, i) => {
    g.save(); g.beginPath(); g.rect(i * W, 0, W, H); g.clip(); g.translate(i * W, 0); g.scale(k, k); g.translate(-AREA.x, -AREA.z);
    const glow = (x, z, r, a, tint = "232,112,112") => { const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, `rgba(${tint},${a})`); q.addColorStop(1, `rgba(${tint},0)`); g.fillStyle = q; g.fillRect(x - r, z - r, r * 2, r * 2); };
    const curve = (w, a, x0, z0, x1, z1, x2, z2, x3, z3) => { g.strokeStyle = `rgba(150,66,74,${a})`; g.lineWidth = w; g.beginPath(); g.moveTo(x0, z0); g.bezierCurveTo(x1, z1, x2, z2, x3, z3); g.stroke(); };
    g.lineCap = "round";
    if (palm) { glow(2.6, -4.2, 3.0, 0.2); glow(-2.4, -4.4, 2.6, 0.18); glow(1, -8.4, 2.6, 0.16); }
    for (const { p, r } of Object.values(joints)) {
      glow(p[3][0], p[3][2], 1.5, 0.36);
      for (let j = palm ? 0 : 1; j < 3; j++) { // creases across each joint
        const [x, , z] = p[j], [nx, , nz] = p[j + 1], l = Math.hypot(nx - x, nz - z) || 1, ux = (nx - x) / l, uz = (nz - z) / l, w = r[j] * 0.92;
        if (!palm) glow(x, z, 1.1, 0.2);
        for (const o of palm ? [0, 0.24] : [-0.26, -0.02, 0.22]) { const cx = x + ux * o, cz = z + uz * o, b = palm ? 0.1 : o * 0.9; curve(0.075, palm ? 0.5 : 0.34, cx - uz * w, cz + ux * w, cx - uz * w * 0.4 + ux * b, cz + ux * w * 0.4 + uz * b, cx + uz * w * 0.4 + ux * b, cz - ux * w * 0.4 + uz * b, cx + uz * w, cz - ux * w); }
      }
    }
    if (palm) {
      curve(0.14, 0.62, 3.5, -7.3, 1.2, -7.1, 0.7, -3.6, 1.0, -0.6); // round the thumb
      curve(0.13, 0.55, 3.6, -7.0, 1.6, -6.2, -0.6, -5.6, -2.9, -3.9); // across the middle
      curve(0.13, 0.55, 2.0, -8.9, 1.2, -7.3, -1.2, -7.1, -3.4, -6.7); // under the fingers
      for (const [a, b, d, e] of [[0.2, -5, 0.5, -1.6], [-1.6, -6.4, -1.2, -4.8], [1.9, -5.2, 2.7, -4.2], [-2.2, -3.2, -1.2, -2.6], [2.6, -3.0, 1.8, -2.0]]) curve(0.06, 0.4, a, b, a, b, d, e, d, e);
    } else for (const x of [2.1, 0.7, -0.8, -2.1]) curve(0.22, 0.11, x * 1.3, -8.2, x * 1.1, -6.4, x * 0.8, -4, x * 0.6, -2.2); // tendons
    for (const z of [0.4, 0.8]) curve(0.07, 0.4, -2.4, z, -1, z + 0.25, 1, z + 0.25, 2.4, z);
    g.restore();
    g.fillStyle = "#ffe9ea"; g.fillRect((i + 1) * W - S * 0.06, H - S * 0.06, S * 0.06, S * 0.06);
  });
  return c;
}
