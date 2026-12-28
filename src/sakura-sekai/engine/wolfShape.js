// The shape of a wolf: joints, skin stretched over them, and tufts of fur. Only
// numbers, no three.js; wolfModel.js draws them. Metres, standing on all fours,
// facing -z, with the middle of the chest at the origin and the paws one metre below.
import { mulberry } from "./grove.js";

// ---------- skeleton ----------
// Name, parent, place. While the wolf stands every bone's axes are the model's
// own, so turning any joint about x is a nod and about y a look to the side.
const MIDDLE = [
  ["body", null, 0, 0.1, 0.06], ["chest", "body", 0, 0.15, -0.08], ["neck", "chest", 0, 0.25, -0.54], ["nape", "neck", 0, 0.46, -0.78],
  ["head", "nape", 0, 0.64, -0.96], ["jaw", "head", 0, 0.566, -1.05], ["lip", "head", 0, 0.57, -1.3],
  ["loin", "body", 0, 0.17, 0.26], ["hips", "loin", 0, 0.18, 0.54],
  ["tail0", "hips", 0, 0.25, 0.78], ["tail1", "tail0", 0, 0.185, 0.93], ["tail2", "tail1", 0, 0.105, 1.07], ["tail3", "tail2", 0, 0.02, 1.2], ["tail4", "tail3", 0, -0.065, 1.33], ["tail5", "tail4", 0, -0.145, 1.46],
];
const SIDES = [ // right side; the left one is its mirror image
  ["ear", "head", 0.066, 0.768, -0.995],
  ["blade", "chest", 0.075, 0.3, -0.37], ["arm", "blade", 0.142, -0.02, -0.53], ["fore", "arm", 0.147, -0.25, -0.335], ["hand", "fore", 0.136, -0.665, -0.36], ["paw", "hand", 0.136, -0.9, -0.405],
  ["thigh", "hips", 0.11, 0.17, 0.61], ["shin", "thigh", 0.143, -0.21, 0.43], ["hock", "shin", 0.132, -0.56, 0.79], ["toes", "hock", 0.131, -0.9, 0.725],
];
export const BONES = [...MIDDLE, ...[1, -1].flatMap((s) => SIDES.map(([name, parent, x, y, z]) => [name + (s > 0 ? "R" : "L"), SIDES.some((o) => o[0] === parent) ? parent + (s > 0 ? "R" : "L") : parent, x * s, y, z]))]
  .map(([name, parent, x, y, z], id, all) => ({ id, name, parent: all.findIndex((b) => b[0] === parent), x, y, z }));
export const BONE = Object.fromEntries(BONES.map((b) => [b.name, b.id]));

// ---------- outlines ----------
// Cuts across the body from rump to skull, read off a side view:
// back z y, belly z y, half width, height of the widest point, how sharp the back and the keel are.
const TRUNK = [
  [0.865, 0.225, 0.85, 0.13, 0.035, 0.5, 1, 1, { hips: 1 }],
  [0.81, 0.295, 0.815, 0.02, 0.082, 0.55, 1, 1, { hips: 1 }],
  [0.69, 0.352, 0.71, -0.06, 0.122, 0.6, 1.05, 1, { hips: 1 }],
  [0.5, 0.376, 0.52, 0.02, 0.124, 0.58, 1.1, 1, { hips: 0.6, loin: 0.4 }],
  [0.29, 0.368, 0.31, 0.062, 0.11, 0.52, 1.15, 1, { loin: 0.9, body: 0.1 }],
  [0.1, 0.358, 0.12, -0.035, 0.132, 0.5, 1.15, 1.05, { loin: 0.3, body: 0.7 }],
  [-0.08, 0.36, -0.07, -0.16, 0.152, 0.48, 1.2, 1.2, { body: 0.45, chest: 0.55 }],
  [-0.25, 0.39, -0.25, -0.235, 0.156, 0.47, 1.35, 1.3, { chest: 1 }],
  [-0.41, 0.43, -0.42, -0.24, 0.146, 0.46, 1.5, 1.35, { chest: 1 }],
  [-0.53, 0.462, -0.585, -0.145, 0.136, 0.48, 1.4, 1.2, { chest: 0.85, neck: 0.15 }],
  [-0.625, 0.51, -0.71, 0.02, 0.124, 0.5, 1.25, 1.05, { chest: 0.35, neck: 0.65 }],
  [-0.715, 0.585, -0.81, 0.19, 0.11, 0.5, 1.1, 1, { neck: 0.8, nape: 0.2 }],
  [-0.795, 0.668, -0.89, 0.34, 0.1, 0.5, 1.05, 1, { neck: 0.25, nape: 0.75 }],
  [-0.87, 0.73, -0.955, 0.45, 0.092, 0.5, 1, 1, { nape: 0.6, head: 0.4 }],
  [-0.93, 0.74, -0.99, 0.53, 0.068, 0.5, 1, 1, { nape: 0.15, head: 0.85 }],
];
// The skull and muzzle down to the upper lip. The last number hollows out the roof of the mouth.
const HEAD = [
  [-0.905, 0.725, -0.95, 0.57, 0.06, 0.5, 1, 1, 0, { nape: 0.3, head: 0.7 }],
  [-0.955, 0.775, -1.0, 0.525, 0.1, 0.46, 1, 1, 0, { head: 1 }],
  [-1.015, 0.79, -1.05, 0.52, 0.116, 0.44, 1, 1, 0, { head: 1 }],
  [-1.075, 0.777, -1.095, 0.538, 0.112, 0.42, 0.95, 0.9, 0.1, { head: 1 }],
  [-1.13, 0.745, -1.14, 0.547, 0.096, 0.42, 0.9, 0.8, 0.3, { head: 1 }],
  [-1.18, 0.706, -1.185, 0.55, 0.076, 0.42, 0.86, 0.7, 0.42, { head: 1 }],
  [-1.23, 0.676, -1.232, 0.549, 0.06, 0.44, 0.85, 0.62, 0.48, { head: 1 }],
  [-1.29, 0.655, -1.288, 0.546, 0.0515, 0.46, 0.85, 0.6, 0.5, { head: 1 }],
  [-1.35, 0.637, -1.346, 0.544, 0.046, 0.46, 0.85, 0.6, 0.5, { head: 1 }],
  [-1.405, 0.621, -1.4, 0.547, 0.0405, 0.46, 0.85, 0.62, 0.45, { head: 1 }],
  [-1.447, 0.606, -1.44, 0.556, 0.031, 0.48, 0.9, 0.75, 0.2, { head: 1 }],
  [-1.466, 0.592, -1.46, 0.568, 0.016, 0.5, 1, 1, 0, { head: 1 }],
];
const JAW = [
  [-0.985, 0.565, -0.955, 0.5, 0.055, 0.5, 1, 1, 0, { jaw: 0.6, head: 0.4 }],
  [-1.055, 0.556, -1.035, 0.468, 0.082, 0.55, 1, 1, 0, { jaw: 0.9, head: 0.1 }],
  [-1.13, 0.549, -1.12, 0.467, 0.074, 0.6, 0.8, 0.95, -0.3, { jaw: 1 }],
  [-1.2, 0.546, -1.195, 0.477, 0.057, 0.62, 0.7, 0.95, -0.4, { jaw: 1 }],
  [-1.27, 0.544, -1.265, 0.486, 0.0455, 0.62, 0.65, 0.95, -0.4, { jaw: 1 }],
  [-1.335, 0.545, -1.33, 0.492, 0.0385, 0.62, 0.65, 0.95, -0.4, { jaw: 1 }],
  [-1.385, 0.547, -1.38, 0.499, 0.0315, 0.6, 0.7, 0.95, -0.3, { jaw: 1 }],
  [-1.418, 0.545, -1.415, 0.513, 0.019, 0.55, 0.9, 1, 0, { jaw: 1 }],
];
// Legs and tail: the bone's middle, then how far the flesh reaches to the front, back, outside and inside.
const FORELEG = [
  [0.058, 0.365, -0.335, 0.03, 0.05, 0.012, 0.02, { chest: 0.7, blade: 0.3 }],
  [0.086, 0.265, -0.39, 0.075, 0.1, 0.03, 0.03, { blade: 0.8, chest: 0.2 }],
  [0.112, 0.12, -0.455, 0.105, 0.14, 0.046, 0.04, { blade: 1 }],
  [0.13, -0.02, -0.49, 0.1, 0.145, 0.052, 0.04, { blade: 0.55, arm: 0.45 }],
  [0.14, -0.145, -0.43, 0.085, 0.118, 0.05, 0.04, { arm: 1 }],
  [0.146, -0.25, -0.352, 0.063, 0.078, 0.044, 0.04, { arm: 0.5, fore: 0.5 }],
  [0.145, -0.35, -0.345, 0.05, 0.05, 0.038, 0.035, { fore: 1 }],
  [0.141, -0.47, -0.35, 0.041, 0.038, 0.032, 0.03, { fore: 1 }],
  [0.137, -0.585, -0.356, 0.034, 0.032, 0.028, 0.026, { fore: 0.95, hand: 0.05 }],
  [0.136, -0.665, -0.36, 0.039, 0.037, 0.033, 0.03, { fore: 0.5, hand: 0.5 }],
  [0.136, -0.745, -0.37, 0.031, 0.033, 0.029, 0.028, { hand: 1 }],
  [0.136, -0.84, -0.392, 0.034, 0.036, 0.036, 0.034, { hand: 0.9, paw: 0.1 }],
  [0.136, -0.905, -0.425, 0.047, 0.045, 0.053, 0.05, { hand: 0.4, paw: 0.6 }],
  [0.137, -0.942, -0.485, 0.042, 0.046, 0.066, 0.06, { paw: 1 }],
  [0.137, -0.957, -0.545, 0.032, 0.032, 0.056, 0.05, { paw: 1 }],
  [0.137, -0.962, -0.58, 0.012, 0.014, 0.03, 0.026, { paw: 1 }],
];
const HINDLEG = [
  [0.045, 0.335, 0.56, 0.05, 0.06, 0.012, 0.02, { hips: 1 }],
  [0.074, 0.262, 0.585, 0.125, 0.125, 0.036, 0.03, { hips: 0.7, thigh: 0.3 }],
  [0.1, 0.12, 0.59, 0.18, 0.17, 0.056, 0.045, { hips: 0.2, thigh: 0.8 }],
  [0.118, -0.035, 0.545, 0.17, 0.17, 0.06, 0.045, { thigh: 1 }],
  [0.133, -0.165, 0.49, 0.118, 0.148, 0.054, 0.045, { thigh: 0.85, shin: 0.15 }],
  [0.141, -0.275, 0.505, 0.082, 0.1, 0.046, 0.04, { thigh: 0.3, shin: 0.7 }],
  [0.14, -0.375, 0.595, 0.058, 0.064, 0.038, 0.034, { shin: 1 }],
  [0.136, -0.475, 0.7, 0.04, 0.042, 0.029, 0.026, { shin: 0.95, hock: 0.05 }],
  [0.132, -0.56, 0.778, 0.037, 0.052, 0.029, 0.026, { shin: 0.45, hock: 0.55 }],
  [0.131, -0.645, 0.778, 0.033, 0.044, 0.029, 0.026, { hock: 1 }],
  [0.131, -0.745, 0.76, 0.031, 0.034, 0.028, 0.026, { hock: 1 }],
  [0.131, -0.845, 0.74, 0.034, 0.036, 0.034, 0.032, { hock: 0.85, toes: 0.15 }],
  [0.131, -0.908, 0.705, 0.045, 0.043, 0.048, 0.046, { hock: 0.35, toes: 0.65 }],
  [0.132, -0.944, 0.65, 0.039, 0.043, 0.06, 0.055, { toes: 1 }],
  [0.132, -0.957, 0.595, 0.03, 0.031, 0.051, 0.046, { toes: 1 }],
  [0.132, -0.962, 0.562, 0.012, 0.014, 0.028, 0.024, { toes: 1 }],
];
const TAIL = [
  [0, 0.262, 0.75, 0.036, 0.036, 0.036, 0.036, { hips: 0.5, tail0: 0.5 }],
  [0, 0.222, 0.86, 0.036, 0.036, 0.036, 0.036, { tail0: 1 }],
  [0, 0.15, 0.995, 0.04, 0.04, 0.04, 0.04, { tail1: 0.8, tail2: 0.2 }],
  [0, 0.065, 1.13, 0.042, 0.042, 0.042, 0.042, { tail2: 0.8, tail3: 0.2 }],
  [0, -0.022, 1.265, 0.038, 0.038, 0.038, 0.038, { tail3: 0.8, tail4: 0.2 }],
  [0, -0.105, 1.395, 0.028, 0.028, 0.028, 0.028, { tail4: 0.8, tail5: 0.2 }],
  [0, -0.18, 1.52, 0.012, 0.012, 0.012, 0.012, { tail5: 1 }],
];
// An ear is a leaf rolled into a cup: its inside (front) bends the same way as its back.
const EAR = [
  [0.074, 0.735, -0.985, -0.012, 0.03, 0.036, 0.04, { head: 0.7, ear: 0.3 }],
  [0.08, 0.785, -0.985, -0.004, 0.034, 0.043, 0.047, { ear: 1 }],
  [0.087, 0.84, -0.988, 0.002, 0.029, 0.041, 0.042, { ear: 1 }],
  [0.095, 0.893, -0.992, 0.004, 0.02, 0.031, 0.032, { ear: 1 }],
  [0.103, 0.938, -0.995, 0.004, 0.011, 0.018, 0.018, { ear: 1 }],
  [0.109, 0.968, -0.997, 0.002, 0.003, 0.003, 0.003, { ear: 1 }],
];
// Dents and bumps on the skull: place, size, height. Mirrored to the other side.
const SKULL = [
  [0.083, 0.68, -1.168, 0.03, -0.019], [0.07, 0.728, -1.15, 0.03, 0.012], [0.052, 0.712, -1.195, 0.02, 0.006], // eye socket, brow
  [0.108, 0.618, -1.115, 0.045, 0.014], [0.092, 0.728, -1.055, 0.035, -0.009], [0, 0.77, -1.13, 0.022, -0.009], // cheekbone, temple, forehead
  [0.043, 0.575, -1.4, 0.026, 0.006], [0.056, 0.615, -1.27, 0.035, -0.008], [0.03, 0.665, -1.27, 0.02, 0.004], // whisker pad, side and bridge of the muzzle
];
export const EYE = { x: 0.081, y: 0.681, z: -1.168 }, MOUTH = { x: 0, y: 0.545, z: -1.3 };

// How the coat lies along the trunk: length on the back, flank and belly, how far it stands up, how torn the back and belly are.
const COAT = [
  [0.17, 0.14, 0.15, 0.3, 0.5, 0.5], [0.16, 0.12, 0.17, 0.26, 0.4, 0.4], [0.13, 0.095, 0.12, 0.2, 0.3, 0.2], [0.12, 0.085, 0.1, 0.17, 0.3, 0.1],
  [0.13, 0.085, 0.11, 0.17, 0.35, 0.2], [0.15, 0.09, 0.13, 0.18, 0.45, 0.2], [0.18, 0.1, 0.15, 0.2, 0.6, 0.25], [0.23, 0.12, 0.18, 0.25, 0.8, 0.35],
  [0.3, 0.15, 0.22, 0.32, 1, 0.45], [0.33, 0.18, 0.27, 0.36, 1, 0.55], [0.31, 0.21, 0.31, 0.38, 1, 0.65], [0.28, 0.21, 0.31, 0.4, 0.9, 0.65],
  [0.23, 0.19, 0.26, 0.42, 0.7, 0.5], [0.17, 0.16, 0.18, 0.42, 0.4, 0.35], [0.12, 0.13, 0.12, 0.4, 0.2, 0.2],
];

// ---------- small maths ----------
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const plus = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a) => times(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// A smooth line through rows of numbers. The last entry of a row is its bones: those are blended.
function along(rows, s) {
  const n = rows.length - 1, x = clamp(s) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, last = rows[0].length - 1;
  const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(n, i + 2)], out = [];
  for (let k = 0; k < last || (k === last && typeof b[k] === "number"); k++) out.push(b[k] + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k]))));
  return out;
}
function bonesAt(rows, s, side) {
  const n = rows.length - 1, x = clamp(s) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, last = rows[0].length - 1, sum = {};
  for (const [row, k] of [[rows[i], 1 - t], [rows[i + 1], t]]) for (const name in row[last]) { const id = BONE[name] ?? BONE[name + side]; sum[id] = (sum[id] || 0) + row[last][name] * k; }
  return Object.entries(sum).filter((e) => e[1] > 0.02).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([id, w]) => [Number(id), w]);
}
// One cut: its middle and how far it reaches up, down, out and in.
const spineCut = (rows) => (s) => {
  const [zt, yt, zb, yb, w, f, top, low, hollow = 0] = along(rows, s), c = [0, mix(yb, yt, f), mix(zb, zt, f)];
  return { c, up: [0, yt - c[1], zt - c[2]], down: [0, yb - c[1], zb - c[2]], out: [w, 0, 0], in: [-w, 0, 0], top, low, hollow };
};
const limbCut = (rows) => (s) => {
  const r = along(rows, s), t = norm(plus(along(rows, s + 0.015), along(rows, s - 0.015), -1)), side = norm(plus([1, 0, 0], t, -t[0])), fore = cross(side, t);
  return { c: r, up: times(fore, r[3]), down: times(fore, -r[4]), out: times(side, r[5]), in: times(side, -r[6]), top: 0.9, low: 0.9, hollow: 0 };
};
function onCut(cut, a, dents) {
  const c = Math.cos(a), n = Math.sin(a), x = Math.abs(c) ** (n > 0 ? cut.top : cut.low);
  const y = Math.abs(n) * (cut.hollow * n < 0 ? 1 - Math.abs(cut.hollow) * ease(0.8, 0.35, Math.abs(c)) : 1);
  let p = plus(plus(cut.c, c > 0 ? cut.out : cut.in, x), n > 0 ? cut.up : cut.down, y);
  if (dents) for (const [dx, dy, dz, r, h] of dents) {
    const d2 = (Math.abs(p[0]) - dx) ** 2 + (p[1] - dy) ** 2 + (p[2] - dz) ** 2;
    if (d2 < r * r * 6) p = plus(p, norm(plus(p, cut.c, -1)), h * Math.exp(-d2 / (r * r)));
  }
  return p;
}

// What a vertex belongs to: see the fragment shader in wolfPaint.js.
export const KIND = { skin: 0, tuft: 1, eye: 2, tooth: 3, nose: 4, mouth: 5, streamer: 6 };

// ---------- build ----------
// `cut` is how fine the skin is, `fur` how thick the coat, both 1 for the best;
// `small` adds what only shows close up: toes, claws, tongue, back teeth.
export function buildWolf({ cut = 1, fur = 1, small = true }) {
  const P = [], N = [], B = [], W = [], F = [], K = [], O = [], I = [], rnd = mulberry(7), range = (a, b) => a + rnd() * (b - a);
  let flip = 1, count = 0; // flip is -1 while the left side is made
  // fur: how far along the tuft (0 root, 1 tip), across and along it in metres, a random number
  // look: kind, how torn, how loose in the wind, 0 on the ridge of a tuft and 1 at its edges
  // root: where the tuft grows from, or the middle of an eye, so the shader can stretch and shrink it
  function vertex(p, n, bones, fur4, look, root = p) {
    P.push(p[0] * flip, p[1], p[2]); N.push(n[0] * flip, n[1], n[2]); O.push(root[0] * flip, root[1], root[2]);
    let sum = 0;
    for (const b of bones) sum += b[1];
    for (let i = 0; i < 4; i++) { B.push(bones[i]?.[0] ?? 0); W.push(Math.round(((bones[i]?.[1] ?? 0) / sum) * 255)); }
    F.push(...fur4); K.push(...look);
    return count++;
  }
  const face = (a, b, c) => (flip > 0 ? I.push(a, b, c) : I.push(a, c, b));
  const side = () => (flip > 0 ? "R" : "L");
  const bothSides = (make) => { for (flip of [1, -1]) make(); flip = 1; };

  // Skin stretched over cuts. `bones(p, base)` may change who moves a point, `kind(p, a)` what it is.
  function skin(rows, cutAt, rings, sides, { dents, bones, kind, loose = 0, cap } = {}) {
    rings = Math.max(4, Math.round(rings * cut)); sides = Math.max(5, Math.round(sides * cut));
    const grid = [], ids = [];
    for (let i = 0; i <= rings; i++) { const c = cutAt(i / rings); grid.push(Array.from({ length: sides }, (_, j) => onCut(c, (j / sides) * TAU - Math.PI / 2, dents))); }
    let run = 0;
    for (let i = 0; i <= rings; i++) {
      const base = bonesAt(rows, i / rings, side()), row = grid[i], a = grid[Math.max(0, i - 1)], b = grid[Math.min(rings, i + 1)];
      if (i) run += Math.hypot(...plus(row[0], grid[i - 1][0], -1));
      let round = 0;
      ids.push([]);
      for (let j = 0; j <= sides; j++) {
        const p = row[j % sides], n = norm(cross(plus(b[j % sides], a[j % sides], -1), plus(row[(j + 1) % sides], row[(j - 1 + sides) % sides], -1)));
        if (j) round += Math.hypot(...plus(p, row[j - 1], -1));
        const what = kind?.(p, (j / sides) * TAU - Math.PI / 2) ?? KIND.skin;
        ids[i].push(vertex(p, n, bones?.(p, base) ?? base, [0, round, run, 0], [what, 0, loose, 0]));
        if (i && j) { const q = ids[i][j], l = ids[i][j - 1], u = ids[i - 1][j], ul = ids[i - 1][j - 1]; face(ul, u, l); face(u, q, l); }
      }
    }
    if (cap) { const c = cutAt(1).c, m = vertex(c, norm(plus(c, cutAt(0.9).c, -1)), bonesAt(rows, 1, side()), [0, 0, run, 0], [kind?.(c, 0) ?? 0, 0, loose, 0]); for (let j = 0; j < sides; j++) face(ids[rings][j], ids[rings][j + 1], m); }
  }

  // One tuft: a curved leaf with a ridge, so that one half can catch the moon while the other stays dark.
  function tuft(p, n, dir, bones, { len, wide, lift = 0.25, droop = 0.15, tear = 0, loose = 0.4, rows = 3, kind = KIND.tuft, curl = 0 }) {
    const seed = rnd(), up = norm(plus(n, dir, -dot(n, dir))), start = norm(plus(times(dir, Math.cos(lift)), up, Math.sin(lift)));
    const lines = [], flat = fur < 0.3 && kind === KIND.tuft;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows, bend = t * t * 0.5;
      const c = plus(plus(plus(plus(p, n, -0.012), start, len * (t - bend * 0.5)), dir, len * bend * 0.5), [0, -1, 0], len * droop * bend * 2);
      const go = norm(plus(plus(times(start, 1 - t), dir, t), [0, -1, 0], droop * t * 2)), b = norm(cross(go, up)), swing = curl * len * t * t;
      const w = wide * (t < 0.3 ? mix(0.62, 1, t / 0.3) : Math.pow(1 - (t - 0.3) / 0.7, 0.8)) * 0.5, mid = plus(c, b, swing), nn = norm(plus(n, go, 0.35 * t));
      const v = (o, e, q, m) => vertex(q, m, bones, [t, o, t * len, seed], [kind, tear, loose, e], p);
      if (i === rows) { lines.push([v(0, 0, mid, nn)]); continue; }
      const high = plus(mid, up, w * 0.55 * (1 - t * 0.5));
      if (flat) lines.push([v(-w, 1, plus(mid, b, -w), norm(plus(nn, b, -0.5))), v(w, 1, plus(mid, b, w), norm(plus(nn, b, 0.5)))]);
      else lines.push([v(-w, 1, plus(mid, b, -w), norm(plus(nn, b, -0.6))), v(0, 0, high, nn), v(w, 1, plus(mid, b, w), norm(plus(nn, b, 0.6)))]);
    }
    for (let i = 1; i < lines.length; i++) for (let j = 1; j < lines[i - 1].length; j++) {
      const [a, b] = [lines[i - 1][j - 1], lines[i - 1][j]];
      if (lines[i].length === 1) face(a, b, lines[i][0]); else { face(a, b, lines[i][j - 1]); face(b, lines[i][j], lines[i][j - 1]); }
    }
  }
  // A place on a surface: point, normal, and the way the cuts run there.
  function spot(cutAt, s, a, dents) {
    const p = onCut(cutAt(s), a, dents), ds = plus(onCut(cutAt(Math.min(1, s + 0.01)), a, dents), onCut(cutAt(Math.max(0, s - 0.01)), a, dents), -1), da = plus(onCut(cutAt(s), a + 0.05, dents), onCut(cutAt(s), a - 0.05, dents), -1);
    return { p, n: norm(cross(ds, da)), run: norm(ds) };
  }
  // Covers a surface with tufts in staggered rows, like slates on a roof. `coat(s, a, p)`
  // gives the tuft there, or null for bare skin. `way` is 1 if hair runs with the cuts.
  function cover(rows, cutAt, way, coat, { from = 0, to = 1, dents, bones } = {}) {
    let long = 0;
    for (let i = 1; i <= 20; i++) long += Math.hypot(...plus(cutAt(mix(from, to, i / 20)).c, cutAt(mix(from, to, (i - 1) / 20)).c, -1).slice(0, 3));
    const thin = 1 / Math.sqrt(fur);
    for (let d = 0, r = 0; d < long; r++) {
      const s = mix(from, to, d / long), c = cutAt(s), round = Math.PI * (Math.hypot(...c.out) + 0.5 * (Math.hypot(...c.up) + Math.hypot(...c.down))) * 0.95;
      const probe = coat(s, 0, onCut(c, 0)) ?? coat(s, Math.PI / 2, onCut(c, Math.PI / 2)), size = probe?.len ?? 0.1;
      const n = Math.max(3, Math.round(round / ((0.03 + size * 0.17) * thin * 0.86)));
      for (let k = 0; k < n; k++) {
        const a = ((k + (r % 2) * 0.5 + range(-0.3, 0.3)) / n) * TAU - Math.PI / 2, at = clamp(s + (range(-0.35, 0.35) * size * 0.4) / long, from, to), here = spot(cutAt, at, a, dents), t = coat(at, a, here.p);
        if (!t) continue;
        const base = bonesAt(rows, at, side());
        const go = norm(plus(plus(times(here.run, way), [0, -1, 0], t.fall ?? 0.15), [Math.sign(here.p[0] * flip) * flip, 0, 0], t.out ?? 0));
        const flatDir = norm(plus(go, here.n, -dot(go, here.n)));
        tuft(here.p, here.n, flatDir, bones?.(here.p, base) ?? base, { rows: t.len > 0.13 ? 3 : 2, ...t, len: t.len * range(0.75, 1.2) * mix(1, thin, 0.35), wide: (0.03 + t.len * 0.17) * range(0.8, 1.25) * thin });
      }
      d += Math.max(0.03, size * 0.42) * thin;
    }
  }

  // Trunk and neck.
  const trunk = spineCut(TRUNK), coatRows = COAT.map((r) => [...r, null]);
  skin(TRUNK, trunk, 30, 20);
  const trunkCoat = (s, a) => {
    const [top, flank, belly, lift, tearTop, tearLow] = along(coatRows, s), n = Math.sin(a), up = Math.max(0, n) ** 2.5, low = Math.max(0, -n) ** 1.6;
    return { len: mix(mix(flank, top, up), belly, low), lift: lift * (0.55 + 0.75 * up + 0.2 * low), tear: mix(tearTop * up, tearLow, low), loose: 0.3 + 0.5 * up + 0.35 * low, droop: 0.12 + 0.35 * low, fall: 0.12 + 0.3 * (1 - up) };
  };
  cover(TRUNK, trunk, -1, trunkCoat, { from: 0.02, to: 0.97 });

  // Head: the upper lip can curl, and fur starts behind the eyes.
  const head = spineCut(HEAD);
  const lips = (p, base) => { const k = ease(0.6, 0.555, p[1]) * ease(-1.16, -1.25, p[2]) * ease(-1.47, -1.43, p[2]); return k > 0.02 ? [[BONE.lip, k], [BONE.head, 1 - k + 0.001]] : base; };
  skin(HEAD, head, 28, 26, { dents: SKULL, bones: lips, cap: true, kind: (p, a) => (Math.sin(a) < 0 && Math.abs(Math.cos(a)) < 0.62 && p[2] < -1.08 ? KIND.mouth : KIND.skin) });
  cover(HEAD, head, -1, (s, a, p) => {
    const front = ease(-1.1, -1.24, p[2]);
    if (front > 0.8 || (p[1] < 0.56 && p[2] < -1.04)) return null;
    if (Math.hypot(Math.abs(p[0]) - EYE.x, p[1] - EYE.y, p[2] - EYE.z) < 0.042) return null;
    const cheek = ease(0.72, 0.62, p[1]) * ease(-1.13, -1.02, p[2]);
    return { len: mix(mix(0.075, 0.035, front), 0.15, cheek), lift: mix(0.18, 0.5, cheek), loose: 0.12 + 0.2 * cheek, fall: 0.05 + 0.35 * cheek, out: 0.35 * cheek, droop: 0.1 };
  }, { from: 0.12, to: 0.68, dents: SKULL });
  skin(JAW, spineCut(JAW), 14, 14, { cap: true, kind: (p, a) => (Math.sin(a) > 0 && Math.abs(Math.cos(a)) < 0.66 && p[2] < -1.08 ? KIND.mouth : KIND.skin) });
  cover(JAW, spineCut(JAW), -1, (s, a) => (Math.sin(a) > -0.1 ? null : { len: mix(0.12, 0.045, ease(0.1, 0.6, s)), lift: 0.2, droop: 0.4, fall: 0.3, loose: 0.2 }), { from: 0.08, to: 0.72 });

  // Eyes: narrow and slanted, set in the sockets.
  const eyeAt = (() => { let best = null, near = 9; for (let s = 0.35; s < 0.6; s += 0.01) for (let a = -0.2; a < 1.4; a += 0.03) { const q = onCut(head(s), a, SKULL), d = Math.hypot(q[0] - EYE.x, q[1] - EYE.y, q[2] - EYE.z); if (d < near) { near = d; best = [s, a]; } } return spot(head, best[0], best[1], SKULL); })();
  bothSides(() => {
    const n = norm([0.74, 0.14, -0.66]), long = norm(plus([0.34, 0.4, 0.85], n, -dot([0.34, 0.4, 0.85], n))), tall = norm(cross(long, n)), up = tall[1] < 0 ? times(tall, -1) : tall;
    const m = plus(eyeAt.p, n, 0.013), cols = small ? 10 : 6, L = 0.031, rows = [];
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols) * 2 - 1, thick = Math.max(0, 1 - Math.abs(u + 0.12) ** 2.2 / (u > -0.12 ? 1.35 : 0.8)), top = 0.0125 * thick ** 0.8, low = 0.0085 * thick;
      rows.push([-low, 0, top].map((h, j) => { const o = plus(times(long, u * L), up, h + u * 0.002); return vertex(plus(plus(m, o), n, 0.004 * thick * (j === 1 ? 1 : 0.2)), n, [[BONE.head, 1]], [0, h, u * L, 0], [KIND.eye, 0, 0, j === 1 ? 0 : 1], m); }));
      if (i) for (let j = 0; j < 2; j++) { face(rows[i - 1][j], rows[i][j], rows[i - 1][j + 1]); face(rows[i][j], rows[i][j + 1], rows[i - 1][j + 1]); }
    }
    // Brows: short tufts that shade the eye and make it look angry.
    for (let i = 0; i < (small ? 5 : 2); i++) { const u = i / 4, q = [0.05 + 0.045 * u, 0.722 + 0.012 * u, -1.192 + 0.075 * u]; tuft(q, norm([0.5, 0.8, -0.35]), norm([0.32, 0.5, 0.8]), [[BONE.head, 1]], { len: 0.07 + 0.03 * u, wide: 0.03, lift: 0.1, rows: 2, loose: 0.05 }); }
  });

  // Nose and teeth.
  const dome = [[0, 1, 0, 0.0], [0.7, 0.72, 0, 0], [1, 0, 0, 0], [0.75, -0.66, 0, 0], [0, -1, 0, 0]], noseIds = [];
  dome.forEach(([r, y]) => { const row = []; for (let j = 0; j <= 8; j++) { const a = (j / 8) * TAU, n = norm([Math.cos(a) * r, y, Math.sin(a) * r]); row.push(vertex([n[0] * 0.024, 0.6 + n[1] * 0.0165 + (n[2] < 0 ? 0 : 0.004), -1.457 + n[2] * 0.02], n, [[BONE.head, 1]], [0, 0, 0, 0], [KIND.nose, 0, 0, 0])); } noseIds.push(row); });
  for (let i = 1; i < dome.length; i++) for (let j = 1; j <= 8; j++) { const [a, b, c, d] = [noseIds[i - 1][j - 1], noseIds[i - 1][j], noseIds[i][j - 1], noseIds[i][j]]; face(a, b, c); face(b, d, c); }
  const spike = (x, y, z, dx, dy, dz, len, r, bone, kind = KIND.tooth) => {
    const d = norm([dx, dy, dz]), u = norm(cross(d, [0.3, 0.1, 1])), v = cross(d, u), sides = small ? 5 : 3, base = [], half = [];
    for (let j = 0; j < sides; j++) { const a = (j / sides) * TAU, n = plus(times(u, Math.cos(a)), v, Math.sin(a)); base.push(vertex(plus([x, y, z], n, r), n, [[bone, 1]], [0, 0, 0, 0], [kind, 0, 0, 0])); half.push(vertex(plus(plus([x, y, z], d, len * 0.55), n, r * 0.62), n, [[bone, 1]], [0.55, 0, 0, 0], [kind, 0, 0, 0])); }
    const tip = vertex(plus(plus([x, y, z], d, len), [0, 0, 1], len * 0.14), d, [[bone, 1]], [1, 0, 0, 0], [kind, 0, 0, 0]);
    for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; face(base[j], base[k], half[j]); face(base[k], half[k], half[j]); face(half[j], half[k], tip); }
  };
  bothSides(() => {
    spike(0.0285, 0.566, -1.402, 0.12, -1, -0.12, 0.062, 0.0085, BONE.head); // fangs
    spike(0.0225, 0.534, -1.392, 0.16, 1, -0.1, 0.05, 0.0075, BONE.jaw);
    if (!small) return;
    for (let i = 0; i < 2; i++) { spike(0.007 + i * 0.011, 0.564, -1.43 + i * 0.006, 0, -1, -0.2, 0.017, 0.0045, BONE.head); spike(0.005 + i * 0.009, 0.54, -1.408 + i * 0.005, 0, 1, -0.2, 0.014, 0.004, BONE.jaw); }
    for (let i = 0; i < 5; i++) { const u = i / 4, x = mix(0.037, 0.055, u), z = mix(-1.355, -1.19, u), h = [0.014, 0.018, 0.021, 0.029, 0.02][i]; spike(x, 0.566, z, 0.05, -1, 0, h, 0.0085, BONE.head); spike(x - 0.006, 0.537, z + 0.018, 0.05, 1, 0, h * 0.95, 0.008, BONE.jaw); }
  });
  if (small) { // a tongue, dusky like the rest of the mouth
    const TONGUE = [[-1.1, 0.53, -1.1, 0.5, 0.034, 0.5, 1, 1, 0, { jaw: 1 }], [-1.2, 0.541, -1.2, 0.51, 0.033, 0.5, 1, 1, 0, { jaw: 1 }], [-1.3, 0.547, -1.3, 0.522, 0.028, 0.5, 1, 1, 0, { jaw: 1 }], [-1.365, 0.548, -1.365, 0.536, 0.016, 0.5, 1, 1, 0, { jaw: 1 }]];
    skin(TONGUE, spineCut(TONGUE), 6, 8, { kind: () => KIND.mouth, cap: true });
  }

  // Ears, legs, paws: made for the right side, mirrored for the left.
  const legCoat = (elbow) => (s, a, p) => {
    if (p[1] < -0.86) return null;
    const back = Math.max(0, -Math.sin(a)), high = ease(-0.45, -0.05, p[1]), heel = Math.exp(-(((p[1] - elbow) / 0.09) ** 2)) * back;
    return { len: mix(mix(0.045, 0.1, high) * (1 + 0.5 * back), 0.17, heel), lift: 0.16 + 0.25 * heel, tear: heel, loose: 0.12 + 0.45 * heel, droop: 0.1, fall: 0.1 };
  };
  bothSides(() => {
    skin(EAR, limbCut(EAR), 8, 12, { cap: true, bones: (p, base) => base });
    for (let i = 0; i < (small ? 7 : 2); i++) { const u = i / 6; tuft([0.052 + 0.055 * u, 0.79 + 0.02 * Math.sin(u * 3), -0.998], [0, 0.2, -1], norm([0.3 + (u - 0.5) * 0.5, 1, -0.1]), [[BONE["ear" + side()], 1]], { len: 0.075, wide: 0.02, lift: 0.25, rows: 2, loose: 0.15, droop: 0 }); }
    skin(FORELEG, limbCut(FORELEG), 24, 11, { cap: true });
    skin(HINDLEG, limbCut(HINDLEG), 24, 11, { cap: true });
    cover(FORELEG, limbCut(FORELEG), 1, legCoat(-0.3), { from: 0.08, to: 0.8 });
    cover(HINDLEG, limbCut(HINDLEG), 1, legCoat(-0.6), { from: 0.08, to: 0.8 });
    for (const [bone, x, z, k] of [["paw", 0.137, -0.52, 1], ["toes", 0.132, 0.622, 0.92]]) for (let i = 0; i < 4; i++) {
      const u = i - 1.5, b = BONE[bone + side()], tx = x + u * 0.031 * k, tz = z + Math.abs(u) * 0.016, r = 0.0225 * k;
      if (small) {
        const TOE = [[tx - u * 0.006, -0.925, tz + 0.05, r * 0.8, r * 0.8, r * 0.7, r * 0.7, { [bone]: 1 }], [tx, -0.928, tz, r, r * 1.1, r * 0.95, r * 0.95, { [bone]: 1 }], [tx + u * 0.004, -0.952, tz - 0.045, r * 0.9, r, r * 0.9, r * 0.9, { [bone]: 1 }], [tx + u * 0.005, -0.966, tz - 0.07, r * 0.4, r * 0.4, r * 0.4, r * 0.4, { [bone]: 1 }]];
        skin(TOE, limbCut(TOE), 5, 6, { cap: true });
      }
      spike(tx + u * 0.005, -0.957, tz - 0.066 * k, u * 0.06, -0.55, -1, 0.034, 0.0068, b);
    }
  });
  skin(TAIL, limbCut(TAIL), 12, 8, { loose: 0 });
  cover(TAIL, limbCut(TAIL), 1, (s) => ({ len: mix(0.13, 0.27, ease(0.05, 0.55, s)), lift: mix(0.2, 0.42, ease(0, 0.4, s)), tear: ease(0.2, 0.8, s), loose: 0.35 + 0.4 * s, droop: 0.1, fall: 0.05 }), { from: 0.04, to: 0.97 });

  // Long torn strips where the night comes apart: along the crest, off the tail and at the heels.
  const strips = (n) => Math.max(2, Math.round(n * mix(0.45, 1, fur))), long = Math.max(4, Math.round(mix(4, 7, fur)));
  const strip = (cutAt, rows, s, a, way, len, wide, lift, fall = 0) => { const h = spot(cutAt, s, a), d = norm(plus(times(h.run, way), [0, -1, 0], fall)); tuft(h.p, h.n, norm(plus(d, h.n, -dot(d, h.n))), bonesAt(rows, s, side()), { len, wide, lift, tear: 1, loose: 1, rows: long, kind: KIND.streamer, droop: 0.02, curl: range(-0.12, 0.12) }); };
  for (let i = 0, n = strips(18); i < n; i++) strip(trunk, TRUNK, mix(0.44, 0.9, (i + rnd() * 0.6) / n), Math.PI / 2 + range(-0.5, 0.5), -1, range(0.38, 0.62), range(0.07, 0.11), range(0.3, 0.65));
  for (let i = 0, n = strips(10); i < n; i++) strip(trunk, TRUNK, mix(0.6, 0.86, rnd()), -Math.PI / 2 + range(-0.7, 0.7), -1, range(0.3, 0.45), range(0.06, 0.09), range(0.25, 0.45), 0.4);
  for (let i = 0, n = strips(14); i < n; i++) strip(limbCut(TAIL), TAIL, mix(0.45, 0.98, (i + rnd()) / n), rnd() * TAU, 1, range(0.35, 0.6), range(0.06, 0.1), range(0.1, 0.4));
  bothSides(() => {
    for (let i = 0, n = strips(4); i < n; i++) strip(limbCut(HINDLEG), HINDLEG, mix(0.46, 0.66, (i + rnd()) / n), -Math.PI / 2 + range(-0.5, 0.5), 1, range(0.2, 0.34), range(0.045, 0.07), range(0.4, 0.8));
    for (let i = 0, n = strips(3); i < n; i++) strip(limbCut(FORELEG), FORELEG, mix(0.3, 0.62, (i + rnd()) / n), -Math.PI / 2 + range(-0.5, 0.5), 1, range(0.18, 0.3), range(0.04, 0.065), range(0.35, 0.7));
  });

  // The muzzle as built is long and thin, and from afar it read as a beak: shorter, broader, deeper.
  for (const list of [P, O]) for (let i = 0; i < list.length; i += 3) {
    const z = list[i + 2]; if (z > -1.16 || list[i + 1] < 0.4) continue;
    const k = ease(-1.16, -1.3, z);
    list[i] *= 1 + 0.42 * k; list[i + 1] = 0.56 + (list[i + 1] - 0.56) * (1 + 0.4 * k); list[i + 2] = -1.16 + (z + 1.16) * 0.7;
  }
  return { position: new Float32Array(P), normal: new Float32Array(N), bone: new Uint8Array(B), weight: new Uint8Array(W), fur: new Float32Array(F), look: new Float32Array(K), root: new Float32Array(O), index: count > 65535 ? new Uint32Array(I) : new Uint16Array(I), triangles: I.length / 3, vertices: count };
}
