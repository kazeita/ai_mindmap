// How a wolf moves: from what the brain says (mode, speed, turning) to the place
// of every joint. No three.js. Six poses are always mixed, so nothing can pop:
// a run and a stand that follow the speed, and aim, dive, recover and howl.
import { BONE, BONES, EYE, MOUTH } from "./wolfShape.js";

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- pose ----------
// Angles in radians, distances in metres. Up, nose up, left and open are positive.
const LIFT = 0, SURGE = 1, NOD = 2, BANK = 3, ARCH = 4, SIDE = 5, NECK = 6, NAPE = 7, SKULL = 8, JAW = 9, SNARL = 10, EARS = 11, LID = 12, TAIL = 13, CURL = 14, WAG = 15, HACKLES = 16, LOOK = 17, TILT = 18, LEGS = 20, SIZE = 40;
// For each leg from LEGS on: how far the foot is out, up and back, the angle of the foot bone (0 hangs straight down, positive points back) and of the toes.
const FR = LEGS, FL = LEGS + 5, HR = LEGS + 10, HL = LEGS + 15;
const RUN = 0, STAND = 1, AIM = 2, DIVE = 3, RECOVER = 4, HOWL = 5, POSES = 6;
const SPEED = [7, 5, 5.5, 16, 11, 3.2]; // how fast each pose takes over, per second

// One stride of a gallop for a front and a hind foot: phase, back, up, foot angle, toes.
const FORE = [
  [0, -0.98, -0.72, -0.62, 0.35], [0.1, -0.64, -0.9, -0.28, 0.1], [0.2, -0.26, -0.94, 0.2, -0.25], [0.3, 0.08, -0.78, 0.95, -0.5], [0.42, 0.06, -0.46, 1.95, 0.5],
  [0.55, -0.3, -0.33, 1.85, 0.7], [0.7, -0.8, -0.3, 0.75, 0.6], [0.83, -1.16, -0.36, -0.35, 0.4], [0.92, -1.17, -0.52, -0.68, 0.45],
];
const HIND = [
  [0, 0.06, -0.8, -0.42, 0.2], [0.1, 0.42, -0.93, -0.08, 0.05], [0.2, 0.88, -0.88, 0.55, -0.3], [0.3, 1.32, -0.62, 1.1, -0.55], [0.41, 1.46, -0.3, 1.5, -0.1],
  [0.54, 1.1, -0.26, 1.4, 0.5], [0.69, 0.5, -0.42, 0.55, 0.6], [0.83, 0.0, -0.52, -0.3, 0.45], [0.92, -0.08, -0.66, -0.52, 0.4],
];
// A closed smooth curve through those rows; `k` is the column.
function cycle(rows, phase, k) {
  const n = rows.length, p = phase - Math.floor(phase);
  let i = n - 1;
  while (rows[i][0] > p) i--;
  const row = (j) => rows[(j + n) % n], at = (j) => row(j)[0] + Math.floor(j / n), t0 = at(i), t1 = at(i + 1), h = t1 - t0, t = (p - t0) / h;
  const b = row(i)[k], c = row(i + 1)[k], m0 = ((c - row(i - 1)[k]) / (t1 - at(i - 1))) * h, m1 = ((row(i + 2)[k] - b) / (at(i + 2) - t0)) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c + (t3 - t2) * m1;
}

// ---------- skeleton ----------
const N = BONES.length, REST = new Float32Array(N * 3); // each joint, seen from its parent
BONES.forEach((b, i) => { const p = BONES[b.parent] ?? { x: 0, y: 0, z: 0 }; REST.set([b.x - p.x, b.y - p.y, b.z - p.z], i * 3); });
const lean = (a, b) => Math.atan2(BONES[b].z - BONES[a].z, BONES[a].y - BONES[b].y), span = (a, b) => Math.hypot(BONES[b].z - BONES[a].z, BONES[b].y - BONES[a].y);
const LEG = ["R", "L"].flatMap((s) => [["blade", "arm", "fore", "hand", "paw"], [null, "thigh", "shin", "hock", "toes"]].map((names) => {
  const [blade, a, b, c, d] = names.map((n) => (n ? BONE[n + s] : -1));
  return { front: blade >= 0, base: BONES[blade >= 0 ? blade : a].parent, blade, a, b, c, d, side: s === "R" ? 1 : -1, l1: span(a, b), l2: span(b, c), l3: span(c, d), a1: lean(a, b), a2: lean(b, c), a3: lean(c, d), x: Math.abs(BONES[d].x) };
}));
const MID = BONE.tail5; // bones up to here don't depend on the legs

export const JOINTS = N;
// Points that leave something behind: see wolfTrail.js.
export const TRACE = ["eyeR", "eyeL", "crown", "crest", "withers", "back", "rump", "tail", "tip", "heelR", "heelL", "wristR", "wristL", "mouth"];
const SPOTS = [
  ["head", EYE.x + 0.012, EYE.y, EYE.z - 0.012], ["head", -EYE.x - 0.012, EYE.y, EYE.z - 0.012], ["head", 0, 0.8, -0.98], ["nape", 0, 0.68, -0.74], ["chest", 0, 0.5, -0.4], ["body", 0, 0.42, 0.05], ["hips", 0, 0.36, 0.7], ["tail2", 0, 0.12, 1.1], ["tail5", 0, -0.2, 1.6],
  ["hockR", 0.13, -0.6, 0.82], ["hockL", -0.13, -0.6, 0.82], ["handR", 0.136, -0.7, -0.33], ["handL", -0.136, -0.7, -0.33], ["jaw", 0, MOUTH.y, MOUTH.z - 0.04],
].map(([bone, x, y, z]) => [BONE[bone], x, y, z]);

export function createMotion(seed) {
  const turn = new Float32Array(N * 3), G = new Float32Array(N * 12), root = new Float32Array(12); // local angles, joints in the wolf's own space, the wolf in the world
  const poses = Array.from({ length: POSES }, () => new Float32Array(SIZE)), P = new Float32Array(SIZE), weight = new Float32Array(POSES), share = new Float32Array(POSES);
  const tailYaw = new Float32Array(6), tailNod = new Float32Array(6);
  let stride = seed, tread = seed * 7, hurry = 0, low = 1, proud = 0, lookYaw = 0, lookNod = 0, lastYaw = 0, lastPitch = 0, spin = 0, earLag = 0, angry = 0, cold = 0, blink = 3 + seed * 4, first = true;
  weight[STAND] = 1;

  function foot(p, leg, x, y, z, angle, toes = 0) { p[leg] = x; p[leg + 1] = y; p[leg + 2] = z; p[leg + 3] = angle; p[leg + 4] = toes; }
  function gallop(p, leg, rows, phase, reach, height, x) {
    const middle = rows === FORE ? -0.5 : 0.62;
    foot(p, leg, x, -0.9 + (cycle(rows, phase, 2) + 0.9) * height, middle + (cycle(rows, phase, 1) - middle) * reach, cycle(rows, phase, 3) * mix(0.75, 1, reach), cycle(rows, phase, 4));
  }

  function fill(w, t, dt) {
    const a = stride * TAU, wave = (k, shift) => Math.cos(k * a - shift * TAU);
    let p = poses[RUN];
    // Long and high when it lopes, as if through deep snow; flat and hard when it hunts.
    const reach = mix(0.82, 1.06, hurry), bound = mix(1, 0.62, hurry), together = mix(0.05, 0.12, hurry);
    gallop(p, HL, HIND, stride, reach, 1, 0); gallop(p, HR, HIND, stride - together, reach, 1, 0);
    gallop(p, FL, FORE, stride - 0.47, reach, 1, 0); gallop(p, FR, FORE, stride - 0.47 - together * 1.1, reach, 1, 0);
    p[LIFT] = 0.17 * bound * wave(1, 0.36) + 0.05 * wave(2, 0.42); p[SURGE] = 0.05 * wave(1, 0.2);
    p[NOD] = 0.15 * mix(1, 0.75, hurry) * wave(1, 0.2) + 0.12 * proud; p[BANK] = 0.03 * wave(1, 0.1);
    p[ARCH] = mix(0.55, 1, hurry) * wave(1, 0.93) - 0.08; p[SIDE] = 0.05 * wave(1, 0.55);
    p[NECK] = mix(-0.05, -0.3, low) - 0.12 * hurry - 0.12 * wave(1, 0.26) + 0.3 * proud; p[NAPE] = mix(-0.02, -0.18, low) - 0.06 * wave(1, 0.3) + 0.12 * proud; p[SKULL] = mix(0.05, 0.3, low) + 0.1 * hurry - 0.12 * proud;
    p[JAW] = (0.1 + 0.08 * wave(1, 0.6)) * mix(0.25, 1.2, hurry) * (1 - proud); p[SNARL] = 0.35 * hurry * (1 - proud); p[EARS] = mix(0.12, 0.55, hurry) + 0.12 * wave(1, 0.7) * bound; p[LID] = 0.92;
    p[TAIL] = mix(0.18, 0.5, hurry) + 0.14 * wave(1, 0.5) + 0.35 * proud; p[CURL] = 0.05 + 0.06 * wave(1, 0.7); p[WAG] = 0.06 * wave(1, 0.3); p[HACKLES] = 0.35 * hurry; p[LOOK] = mix(0.3, 0.95, hurry) * (1 - proud); p[TILT] = 0;

    // Standing on nothing: the paws keep feeling for it, like treading water.
    p = poses[STAND];
    const calm = 1 - 0.75 * cold;
    for (let i = 0; i < 4; i++) {
      const s = Math.sin(tread * 1.7 + i * 2.4) * calm, l = LEGS + i * 5;
      if (i < 2) foot(p, l, 0.01, -0.885 + 0.05 * Math.max(0, s), -0.43 - 0.05 * s, -0.1 + 0.35 * Math.max(0, s), 0.1 * s); else foot(p, l, 0.01, -0.87 + 0.05 * Math.max(0, s), 0.69 - 0.05 * s, -0.12 + 0.2 * Math.max(0, s), 0.1 * s);
    }
    const breath = Math.sin(tread * 1.5);
    p[LIFT] = 0.02 * Math.sin(tread * 0.9) * calm; p[SURGE] = 0; p[NOD] = 0.012 * breath; p[BANK] = 0.015 * Math.sin(tread * 0.6) * calm; p[ARCH] = 0.12 + 0.05 * breath; p[SIDE] = 0.05 * Math.sin(tread * 0.35) * calm;
    p[NECK] = -0.12 + 0.02 * breath; p[NAPE] = -0.1; p[SKULL] = 0.12; p[JAW] = 0.02; p[SNARL] = 0; p[EARS] = 0.02; p[LID] = 0.9; p[TAIL] = -0.32 + 0.03 * breath; p[CURL] = 0.12; p[WAG] = 0.12 * Math.sin(tread * 0.8) * calm; p[HACKLES] = 0.25; p[LOOK] = 0.9; p[TILT] = 0;

    // Lining up: it hangs back and coils, head below the shoulders, and goes still.
    p = poses[AIM];
    const c = ease(0, 0.7, w.charge), spring = ease(0.72, 1, w.charge), still = 1 - ease(0.1, 0.5, w.charge);
    for (let i = 0; i < 4; i++) {
      const s = Math.sin(tread * 2.4 + i * 1.7) * still, l = LEGS + i * 5, r = i % 2 ? -1 : 1;
      if (i < 2) foot(p, l, 0.05, mix(-0.8, -0.63, c) + 0.05 * s, -0.62 - 0.1 * r * c + 0.14 * spring, -0.35, 0.1); else foot(p, l, 0.045, mix(-0.78, -0.6, c) + 0.05 * s, mix(0.55, 0.34, c) - 0.08 * r * c + 0.05 * spring, -0.3 - 0.2 * c, 0.15);
    }
    p[LIFT] = -0.12 * c - 0.03 * spring; p[SURGE] = 0.1 * c + 0.2 * spring; p[NOD] = -0.1 * c - 0.06 * spring; p[BANK] = 0; p[ARCH] = 0.35 + 0.45 * c + 0.15 * spring; p[SIDE] = 0;
    p[NECK] = -0.42 - 0.22 * c; p[NAPE] = -0.2 - 0.05 * c; p[SKULL] = 0.42 + 0.2 * c; p[JAW] = 0.08 + 0.12 * spring; p[SNARL] = 0.5 + 0.5 * c; p[EARS] = 0.5 + 0.45 * c; p[LID] = 0.8 - 0.1 * c; p[TAIL] = 0.05 + 0.2 * c; p[CURL] = 0; p[WAG] = 0.05 * Math.sin(tread * 3) * still; p[HACKLES] = 0.6 + 0.4 * c; p[LOOK] = 1; p[TILT] = 0;

    // The dive: one long black arrow behind an open jaw.
    p = poses[DIVE];
    const far = ease(0, 0.16, w.time);
    foot(p, FR, 0.05, -0.34, mix(-0.95, -1.36, far), -1.05, 0.35); foot(p, FL, 0.06, -0.42, mix(-0.9, -1.24, far), -0.9, 0.35);
    foot(p, HR, 0.0, -0.14, mix(1.2, 1.74, far), 1.4, -0.45); foot(p, HL, 0.0, -0.08, mix(1.15, 1.66, far), 1.5, -0.45);
    p[LIFT] = 0; p[SURGE] = -0.08; p[NOD] = 0.05; p[BANK] = 0; p[ARCH] = -0.62; p[SIDE] = 0; p[NECK] = -0.36; p[NAPE] = -0.2; p[SKULL] = 0.5; p[JAW] = 0.85 * ease(0, 0.2, w.time); p[SNARL] = 1; p[EARS] = 1; p[LID] = 1.12; p[TAIL] = 0.42; p[CURL] = 0.03; p[WAG] = 0; p[HACKLES] = 0.2; p[LOOK] = 0.75; p[TILT] = 0;

    // It missed: all four feet scrabble for grip on the air while the body skids round.
    p = poses[RECOVER];
    const wild = 1 - ease(0.5, 1.1, w.time), k = tread * 11;
    for (let i = 0; i < 4; i++) {
      const s = Math.sin(k + i * 1.9) * wild, q = Math.cos(k + i * 1.9) * wild, l = LEGS + i * 5;
      if (i < 2) foot(p, l, 0.07, -0.74 + 0.15 * s, -0.84 + 0.2 * q, -0.6 + 0.4 * s, 0.4); else foot(p, l, 0.07, -0.72 + 0.14 * s, 0.3 + 0.22 * q, -0.35 + 0.35 * s, 0.35);
    }
    p[LIFT] = 0.02 * Math.sin(k * 0.5) * wild; p[SURGE] = 0.12 * wild; p[NOD] = 0.26 * wild; p[BANK] = 0.12 * Math.sin(tread * 5) * wild; p[ARCH] = 0.35; p[SIDE] = 0.3 * Math.sin(tread * 4.3) * wild;
    p[NECK] = 0.05; p[NAPE] = 0; p[SKULL] = 0; p[JAW] = Math.max(0.12, 0.55 * Math.abs(Math.sin(w.time * 9)) * (1 - ease(0.1, 0.5, w.time))); p[SNARL] = 1; p[EARS] = 0.9; p[LID] = 0.75; p[TAIL] = 0.25 + 0.3 * Math.sin(tread * 4); p[CURL] = 0.1; p[WAG] = 0.35 * Math.sin(tread * 5.1) * wild; p[HACKLES] = 1; p[LOOK] = 1; p[TILT] = 0.22 * Math.sin(w.time * 21) * (1 - ease(0.35, 0.8, w.time));

    // The howl: feet braced on nothing, throat to the moon.
    p = poses[HOWL];
    const up = w.rise ?? 1, v = w.voice || 0, sway = Math.sin(tread * 0.8);
    foot(p, FR, 0.03, -0.9, -0.55 + 0.02 * sway, -0.3, 0.1); foot(p, FL, 0.03, -0.9, -0.49 - 0.02 * sway, -0.22, 0.1);
    foot(p, HR, 0.03, mix(-0.86, -0.72, up), mix(0.62, 0.5, up), -0.32, 0.12); foot(p, HL, 0.03, mix(-0.86, -0.74, up), mix(0.66, 0.58, up), -0.28, 0.12);
    p[LIFT] = 0.025 * sway; p[SURGE] = 0.05 * up; p[NOD] = 0.24 * up; p[BANK] = 0.02 * sway; p[ARCH] = 0.2 - 0.25 * up; p[SIDE] = 0.03 * sway;
    p[NECK] = mix(-0.1, 0.42, up) + 0.03 * v; p[NAPE] = mix(-0.08, 0.3, up); p[SKULL] = mix(0.1, 0.42, up) + 0.06 * v; p[JAW] = 0.02 + 0.42 * v; p[SNARL] = 0; p[EARS] = 0.75 * up; p[LID] = mix(0.9, 0.55, up); p[TAIL] = -0.45 + 0.05 * sway; p[CURL] = 0.12; p[WAG] = 0.1 * sway; p[HACKLES] = 0.4; p[LOOK] = 0.85 * (1 - up); p[TILT] = 0;
  }

  // ---------- joints ----------
  const R = new Float32Array(9);
  function rotation(x, y, z) {
    const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
    R[0] = cy * cz + sy * sx * sz; R[1] = sy * sx * cz - cy * sz; R[2] = sy * cx;
    R[3] = cx * sz; R[4] = cx * cz; R[5] = -sx;
    R[6] = cy * sx * sz - sy * cz; R[7] = sy * sz + cy * sx * cz; R[8] = cy * cx;
  }
  function chain(from, to) {
    for (let i = from; i <= to; i++) {
      rotation(turn[i * 3], turn[i * 3 + 1], turn[i * 3 + 2]);
      const o = i * 12, q = BONES[i].parent * 12, x = REST[i * 3], y = REST[i * 3 + 1], z = REST[i * 3 + 2];
      for (let r = 0; r < 3; r++) {
        const a = q < 0 ? (r === 0 ? 1 : 0) : G[q + r * 4], b = q < 0 ? (r === 1 ? 1 : 0) : G[q + r * 4 + 1], c = q < 0 ? (r === 2 ? 1 : 0) : G[q + r * 4 + 2], d = q < 0 ? 0 : G[q + r * 4 + 3];
        G[o + r * 4] = a * R[0] + b * R[3] + c * R[6]; G[o + r * 4 + 1] = a * R[1] + b * R[4] + c * R[7]; G[o + r * 4 + 2] = a * R[2] + b * R[5] + c * R[8];
        G[o + r * 4 + 3] = a * x + b * y + c * z + d;
      }
    }
  }
  // Two bones to a point: puts the foot where the pose wants it and bends the leg the way a wolf's bends.
  function reach(leg, p, at) {
    const { a, b, c, d, side, l1, l2, l3, a1, a2, a3, front, blade } = leg, o = leg.base * 12, S = blade >= 0 ? blade : a;
    const foot = p[at + 3], y = p[at + 1] + Math.cos(foot) * l3, z = p[at + 2] - Math.sin(foot) * l3, x = side * (leg.x + p[at]);
    // Shoulder blades slide with the stride; that is half of a wolf's reach.
    let tilt = 0;
    if (front) { tilt = clamp((p[at + 2] + 0.45) * -0.42, -0.3, 0.34); turn[blade * 3] = tilt; }
    const jx = BONES[a].x - BONES[S].x, jy = BONES[a].y - BONES[S].y, jz = BONES[a].z - BONES[S].z, ct = Math.cos(tilt), st = Math.sin(tilt);
    const ox = BONES[S].x - BONES[leg.base].x + (front ? jx : 0), oy = BONES[S].y - BONES[leg.base].y + (front ? jy * ct - jz * st : 0), oz = BONES[S].z - BONES[leg.base].z + (front ? jy * st + jz * ct : 0);
    // The ankle as the shoulder or hip sees it.
    const wx = x - G[o + 3], wy = y - G[o + 7], wz = z - G[o + 11];
    const lx = G[o] * wx + G[o + 4] * wy + G[o + 8] * wz - ox, ly = G[o + 1] * wx + G[o + 5] * wy + G[o + 9] * wz - oy, lz = G[o + 2] * wx + G[o + 6] * wy + G[o + 10] * wz - oz;
    const drop = Math.hypot(lx, ly), dist = clamp(Math.hypot(drop, lz), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.992);
    const line = Math.atan2(lz, ly < 0.15 ? drop : -drop), k1 = Math.acos(clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1)), k2 = Math.acos(clamp((l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2), -1, 1));
    const w1 = line + (front ? k1 : -k1), w2 = w1 + (front ? -(Math.PI - k2) : Math.PI - k2); // elbows point back, knees forward
    const nod = Math.atan2(G[o + 9], G[o + 5]); // how far the trunk itself leans here
    turn[a * 3] = a1 - w1 - tilt; turn[a * 3 + 2] = clamp(Math.atan2(lx - (BONES[c].x - BONES[a].x), Math.max(0.2, drop)), -0.5, 0.5);
    turn[b * 3] = a2 - w2 - (a1 - w1);
    turn[c * 3] = a3 - foot - (a2 - w2) - nod;
    turn[d * 3] = p[at + 4];
  }

  // Moves the wolf on by dt and writes its joints into `out` (3 rows of 4 for each), ready for the shader.
  function update(w, dt, t, stone, out, at) {
    if (first) { lastYaw = w.yaw; lastPitch = w.pitch; tailYaw.fill(w.yaw); tailNod.fill(w.pitch); first = false; }
    const soft = (rate) => 1 - Math.exp(-dt * rate), mode = w.mode;
    const running = ease(1.2, 4.5, w.speed), hunts = mode === "chase" ? 1 : mode === "carry" ? 0.55 : ease(9, 13, w.speed);
    hurry += (hunts - hurry) * soft(2.5); low += ((mode === "roam" ? 1 : 0.15) - low) * soft(2); proud += ((mode === "carry" ? 1 : 0) - proud) * soft(2.5);
    cold += ((w.mood === "cold" ? 1 : 0) - cold) * soft(5); angry += ((w.mood === "angry" ? 1 : 0) - angry) * soft(9);
    // Big animals take slow strides: about one a second loping, two at full tilt.
    stride += dt * mix(1.05, 1.95, hurry) * clamp(0.55 + w.speed * 0.045, 0.6, 1.25); if (stride > 1e4) stride -= 1e4;
    tread += dt;
    share.fill(0);
    if (mode === "aim") share[AIM] = 1; else if (mode === "dive") share[DIVE] = 1; else if (mode === "recover") share[RECOVER] = 1; else if (mode === "howl") share[HOWL] = 1;
    else { share[RUN] = running; share[STAND] = 1 - running; }
    if (mode === "howl" || mode === "aim") { const k = 0.6 * ease(4, 9, w.speed); share[RUN] = k; share[mode === "howl" ? HOWL : AIM] = 1 - k; }
    let main = 0, sum = 0;
    for (let i = 1; i < POSES; i++) if (share[i] > share[main]) main = i;
    for (let i = 0; i < POSES; i++) { weight[i] += (share[i] - weight[i]) * soft(SPEED[main]); sum += weight[i]; }
    fill(w, t, dt);
    P.fill(0);
    for (let i = 0; i < POSES; i++) { const k = weight[i] / sum, p = poses[i]; if (k > 1e-4) for (let j = 0; j < SIZE; j++) P[j] += p[j] * k; }
    if (angry > 0.01) { P[EARS] = mix(P[EARS], 1, angry); P[SNARL] = mix(P[SNARL], 1, angry); P[JAW] = Math.max(P[JAW], 0.2 * angry); P[LID] *= 1 - 0.2 * angry; P[HACKLES] = mix(P[HACKLES], 1, angry); P[NECK] -= 0.2 * angry; P[SKULL] += 0.14 * angry; }
    if (cold > 0.01) { P[JAW] *= 1 - cold; P[SNARL] *= 1 - cold; P[EARS] *= 1 - cold; }

    // ---------- the trunk ----------
    turn.fill(0);
    const set = (bone, x, y = 0, z = 0) => { turn[bone * 3] = x; turn[bone * 3 + 1] = y; turn[bone * 3 + 2] = z; };
    const yawRate = dt ? wrap(w.yaw - lastYaw) / dt : spin; lastYaw = w.yaw; spin += (clamp(yawRate, -6, 6) - spin) * soft(8);
    const curve = clamp(spin * 0.16, -0.5, 0.5) + P[SIDE]; // the whole body curves into a turn
    set(BONE.chest, -0.2 * P[ARCH], curve * 0.45, 0); set(BONE.loin, 0.16 * P[ARCH], -curve * 0.3, 0); set(BONE.hips, 0.26 * P[ARCH], -curve * 0.35, 0);
    chain(0, BONE.chest);

    // Head and eyes follow the stone; the neck shares the work.
    let toYaw = 0, toNod = 0;
    if (stone && P[LOOK] > 0.02) {
      const s = w.scale, dx = stone.x - w.x, dy = stone.y - w.y, dz = stone.z - w.z;
      // Into the wolf's own space, then from the base of the skull.
      const lx = (root[0] * dx + root[4] * dy + root[8] * dz) / s / s, ly = (root[1] * dx + root[5] * dy + root[9] * dz) / s / s - 0.6, lz = (root[2] * dx + root[6] * dy + root[10] * dz) / s / s + 0.95;
      const ahead = Math.hypot(lx, lz);
      if (ahead > 0.3 || Math.abs(ly) > 0.3) { toYaw = Math.atan2(-lx, -lz); toNod = Math.atan2(ly, ahead); }
      if (Math.abs(toYaw) > 2.3) toYaw = toNod = 0; // behind its back: it doesn't break its neck for it
      toYaw = clamp(toYaw, -1.25, 1.25) * P[LOOK]; toNod = clamp(toNod, -0.75, 0.9) * P[LOOK];
    }
    if (mode === "roam" && !stone) { toYaw = 0.55 * Math.sin(t * 0.6 + seed * 9) * ease(0.2, 0.7, Math.sin(t * 0.23 + seed * 5)); } // looks around now and then
    lookYaw += (toYaw - lookYaw) * soft(mode === "dive" ? 14 : 6); lookNod += (toNod - lookNod) * soft(mode === "dive" ? 14 : 6);
    // The skull keeps level while the shoulders pump beneath it.
    const level = -0.7 * P[NOD] * (1 - (weight[HOWL] / sum));
    set(BONE.neck, P[NECK] + lookNod * 0.3 + level * 0.4, lookYaw * 0.34 + curve * 0.2, 0); set(BONE.nape, P[NAPE] + lookNod * 0.3 + level * 0.3, lookYaw * 0.3 + curve * 0.15, 0);
    set(BONE.head, P[SKULL] + lookNod * 0.4 + level * 0.3, lookYaw * 0.36, P[TILT] - lookYaw * 0.12); set(BONE.jaw, -P[JAW], 0, 0.05 * P[TILT]);
    const nodRate = dt ? (w.pitch - lastPitch) / dt : 0; lastPitch = w.pitch;
    earLag += (clamp(P[NOD] * 1.4 + nodRate * 0.05, -0.35, 0.35) - earLag) * soft(10);
    for (const s of [1, -1]) set(BONE[s > 0 ? "earR" : "earL"], -P[EARS] * 1.05 + earLag + (P[EARS] < 0.4 ? 0.18 * Math.max(0, Math.sin(t * 1.3 + seed * 11 + s) - 0.93) * 14 : 0), s * (0.35 - P[EARS] * 0.55) - lookYaw * 0.15, -s * (0.02 + P[EARS] * 0.28));
    // The tail is always a little late, joint by joint.
    for (let i = 0; i < 6; i++) {
      const lead = i ? tailYaw[i - 1] : w.yaw, leadNod = i ? tailNod[i - 1] : w.pitch;
      tailYaw[i] += wrap(lead - tailYaw[i]) * soft(13 - i); tailNod[i] += (leadNod - tailNod[i]) * soft(13 - i);
      const whip = 0.09 * Math.sin(tread * mix(2.2, 6.5, running) - i * 0.9 + seed * 6) * (0.4 + i * 0.22);
      set(BONE.tail0 + i, clamp(-tailNod[i] + leadNod, -0.4, 0.4) * -1 + (i === 0 ? P[TAIL] * 0.62 - 0.26 * P[ARCH] : P[TAIL] * 0.1 + P[CURL] * (i - 1) * 0.4) + whip * 0.7, clamp(wrap(tailYaw[i] - lead), -0.45, 0.45) + P[WAG] * (0.5 + i * 0.12) - (i ? 0 : curve * 0.4) + whip * 0.6, 0);
    }
    chain(BONE.chest + 1, MID);
    G[BONE.lip * 12 + 7] += 0.02 * P[SNARL]; G[BONE.lip * 12 + 11] += 0.006 * P[SNARL];

    // ---------- legs ----------
    for (const leg of LEG) reach(leg, P, leg.front ? (leg.side > 0 ? FR : FL) : leg.side > 0 ? HR : HL);
    chain(MID + 1, N - 1);

    // ---------- into the world ----------
    const s = w.scale;
    rotation(w.pitch + P[NOD], w.yaw, w.roll + P[BANK]);
    for (let r = 0; r < 3; r++) { for (let c = 0; c < 3; c++) root[r * 4 + c] = R[r * 3 + c] * s; }
    root[3] = w.x + root[2] * P[SURGE]; root[7] = w.y + P[LIFT] * s + root[6] * P[SURGE]; root[11] = w.z + root[10] * P[SURGE];
    for (let i = 0; i < N; i++) {
      const o = i * 12, b = BONES[i], q = at + o;
      for (let r = 0; r < 3; r++) {
        const a0 = root[r * 4], a1 = root[r * 4 + 1], a2 = root[r * 4 + 2];
        const m0 = a0 * G[o] + a1 * G[o + 4] + a2 * G[o + 8], m1 = a0 * G[o + 1] + a1 * G[o + 5] + a2 * G[o + 9], m2 = a0 * G[o + 2] + a1 * G[o + 6] + a2 * G[o + 10];
        out[q + r * 4] = m0; out[q + r * 4 + 1] = m1; out[q + r * 4 + 2] = m2;
        out[q + r * 4 + 3] = a0 * G[o + 3] + a1 * G[o + 7] + a2 * G[o + 11] + root[r * 4 + 3] - (m0 * b.x + m1 * b.y + m2 * b.z);
      }
    }
    // Eyes: narrow with anger, and now and then a blink.
    blink -= dt; if (blink < -0.14) blink = 2.5 + ((seed * 7919 + t) % 1) * 4;
    self.lid = P[LID] * (blink < 0 && weight[AIM] < 0.2 && weight[DIVE] < 0.2 ? Math.max(0.08, Math.abs(blink + 0.07) / 0.07) : 1);
    self.hackles = P[HACKLES]; self.jaw = P[JAW]; self.snarl = P[SNARL]; self.stride = stride;
  }
  // Where a traced point is now, from the joints written at `at`.
  function trace(k, out, at, p) {
    const [bone, x, y, z] = SPOTS[k], q = at + bone * 12;
    p.x = out[q] * x + out[q + 1] * y + out[q + 2] * z + out[q + 3]; p.y = out[q + 4] * x + out[q + 5] * y + out[q + 6] * z + out[q + 7]; p.z = out[q + 8] * x + out[q + 9] * y + out[q + 10] * z + out[q + 11];
    return p;
  }
  const self = { update, trace, root, lid: 1, hackles: 0, jaw: 0, snarl: 0, stride: 0, reset() { first = true; } };
  return self;
}
