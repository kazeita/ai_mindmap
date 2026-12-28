// How Mio moves. Every pose is one short list of numbers: where hips, hands and
// feet are, and how the back bends. Poses are mixed by weight, and only then are
// arms and legs solved to reach their marks, so feet stay on the wood and
// nothing jumps when one movement turns into another.
import { ARM, BONE, BONES, HEM, LEG, clamp, ease, mix } from "./girlRig.js";

const { sin, cos, abs, PI, exp } = Math, TAU = PI * 2;

// ---------- poses as numbers ----------
// Hands are given in the space of the chest, feet from the point she stands on.
// For both sides x is measured outward. `pole` is where the elbow points.
const FIELD = {
  hipX: 0, hipY: 0, hipZ: 0, hipPitch: 0, hipRoll: 0, hipYaw: 0, bend: 0, sway: 0, twist: 0, nod: 0, tilt: 0, look: 0,
  skirt: 0,  // how far the back of the jacket is pushed out
  loose: 0,  // 1: feet turn with the hips, as they do in the air
};
const NAMES = Object.keys(FIELD);
const ARMS = ["x", "y", "z", "px", "py", "pz", "turn", "wrist", "side", "curl", "shrug", "fore"], LEGS = ["x", "y", "z", "toe", "yaw", "knee", "flex"];
const SIZE = NAMES.length + 2 * (ARMS.length + LEGS.length);
const at = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const armAt = (s) => NAMES.length + s * ARMS.length, legAt = (s) => NAMES.length + 2 * ARMS.length + s * LEGS.length; // s: 0 left, 1 right
const REST_ARM = { x: 0.2, y: 0.775, z: -0.03, px: 0.3, py: -0.1, pz: 1, turn: 0, wrist: 0.06, side: 0, curl: 0.25, shrug: 0, fore: 0 };
const REST_LEG = { x: LEG.ankle[0], y: LEG.ankle[1], z: LEG.ankle[2], toe: 0, yaw: 0.06, knee: 0.1, flex: 0 };
function key({ arm = {}, armL = arm, armR = arm, leg = {}, legL = leg, legR = leg, ...body } = {}) {
  const p = new Float32Array(SIZE);
  NAMES.forEach((n, i) => { p[i] = body[n] ?? 0; });
  [{ ...arm, ...armL }, { ...arm, ...armR }].forEach((a, s) => ARMS.forEach((n, i) => { p[armAt(s) + i] = a[n] ?? REST_ARM[n]; }));
  [{ ...leg, ...legL }, { ...leg, ...legR }].forEach((a, s) => LEGS.forEach((n, i) => { p[legAt(s) + i] = a[n] ?? REST_LEG[n]; }));
  return p;
}

const POSE = {
  stand: key({ arm: {}, legL: { x: 0.092, z: -0.012, yaw: 0.16 }, legR: { x: 0.08, z: 0.03, yaw: 0.05 }, hipX: 0.008, hipRoll: 0.02, sway: -0.02 }),
  beam: key({ arm: { x: 0.335, y: 0.93, z: -0.02, px: 0.1, py: -0.6, pz: 0.8, wrist: -0.35, curl: 0.12, shrug: 0.06 }, hipY: -0.02, legL: { x: 0.035, z: -0.07 }, legR: { x: 0.035, z: 0.1, yaw: 0.25 } }),
  push: key({ hipPitch: -0.16, bend: -0.1, loose: 0.6, armR: { x: 0.2, y: 1.3, z: -0.24, px: 0.7, py: -0.4, pz: 0.4, shrug: 0.25, wrist: -0.1, curl: 0.2 }, armL: { x: 0.27, y: 0.88, z: 0.13, px: 0.4, py: 0, pz: 1 }, legR: { x: 0.075, y: 0.03, z: 0.16, toe: 0.95 }, legL: { x: 0.08, y: 0.34, z: -0.14, toe: 0.35 } }),
  tuck: key({ hipPitch: -0.24, bend: 0.22, loose: 0.8, armR: { x: 0.31, y: 1.07, z: -0.17, px: 0.5, py: -0.5, pz: 0.7, shrug: 0.1, wrist: -0.2, curl: 0.15 }, armL: { x: 0.34, y: 1.02, z: 0.03, px: 0.3, py: -0.6, pz: 0.7, shrug: 0.12, wrist: -0.3, curl: 0.15 }, legR: { x: 0.075, y: 0.44, z: -0.1, toe: 0.55 }, legL: { x: 0.08, y: 0.33, z: 0.17, toe: 0.9 } }),
  drop: key({ hipPitch: -0.06, bend: 0.1, loose: 0.6, arm: { x: 0.33, y: 1.27, z: -0.02, px: 0.4, py: -0.8, pz: 0.5, shrug: 0.28, wrist: -0.25, curl: 0.1 }, armL: { x: 0.35, y: 1.2, z: 0.05 }, legR: { x: 0.095, y: 0.17, z: -0.16, toe: 0.2 }, legL: { x: 0.095, y: 0.13, z: 0.04, toe: 0.5 } }),
  dart: key({ hipPitch: -0.55, bend: -0.05, loose: 0.9, arm: { x: 0.24, y: 0.93, z: 0.25, px: 0.5, py: 0.2, pz: 1, wrist: 0.1, curl: 0.2, shrug: 0.05 }, legR: { x: 0.075, y: 0.38, z: -0.2, toe: 0.4 }, legL: { x: 0.08, y: 0.12, z: 0.3, toe: 1.1 } }),
  land: key({ hipY: -0.32, hipZ: 0.07, hipPitch: -0.34, bend: 0.38, arm: { x: 0.31, y: 0.93, z: -0.2, px: 0.6, py: -0.2, pz: 0.8, wrist: -0.3, curl: 0.1, shrug: 0.1 }, legL: { x: 0.105, z: -0.05, yaw: 0.2, knee: 0.35 }, legR: { x: 0.105, z: 0.05, yaw: 0.2, knee: 0.35 } }),
  ball: key({ hipPitch: -0.5, bend: 0.75, loose: 1, arm: { x: 0.15, y: 0.86, z: -0.27, px: 1, py: -0.1, pz: 0.1, curl: 0.5 }, legR: { x: 0.07, y: 0.52, z: -0.12, toe: 0.7 }, legL: { x: 0.07, y: 0.5, z: -0.08, toe: 0.7 } }),
  rise: key({ hipPitch: 0.14, bend: -0.16, loose: 1, armR: { x: 0.035, y: 1.53, z: -0.05, px: 1, py: 0, pz: 0.2, shrug: 0.5, curl: 0.95, wrist: 0 }, armL: { x: 0.25, y: 0.84, z: 0.12, px: 0.4, py: 0, pz: 1, curl: 0.15, wrist: -0.1 }, legR: { x: 0.06, y: 0.03, z: 0.05, toe: 1.05 }, legL: { x: 0.065, y: 0.24, z: 0.09, toe: 0.95 } }),
  float: key({ hipPitch: 0.04, bend: -0.12, loose: 1, armR: { x: 0.25, y: 1.4, z: -0.13, px: 1, py: -0.5, pz: 0.2, shrug: 0.35, curl: 0.6, wrist: -0.1 }, armL: { x: 0.39, y: 1.1, z: 0.02, px: 0.3, py: -0.7, pz: 0.5, shrug: 0.1, wrist: -0.35, curl: 0.08 }, legR: { x: 0.075, y: 0.14, z: 0.09, toe: 0.9 }, legL: { x: 0.08, y: 0.36, z: -0.07, toe: 0.75 } }),
  sit: key({ hipY: -0.7, hipZ: 0.05, hipPitch: 0.1, bend: 0.02, skirt: 0.75, loose: 0, arm: { x: 0.245, y: 0.815, z: 0.13, px: 0.6, py: 0, pz: 1, wrist: -1.15, curl: 0.12, turn: -0.25, shrug: 0.12 }, leg: { x: 0.085, y: -0.23, z: -0.375, toe: 0.35, knee: 0.12 } }),
  kneel: key({ hipY: -0.558, hipZ: 0.09, hipPitch: 0.02, bend: 0.03, skirt: 0.3, arm: { x: 0.118, y: 0.915, z: -0.16, px: 1, py: -0.35, pz: 0.6, turn: 0.75, wrist: -0.3, curl: 0.2 }, leg: { x: 0.062, y: 0.072, z: 0.125, toe: 1.42, yaw: -0.12, knee: 0.16 } }),
  turn: key({ hipYaw: 0.34, twist: 0.5, hipX: 0.012, hipRoll: 0.03, sway: -0.03, armR: { x: 0.2, y: 0.78, z: 0 }, armL: { x: 0.19, y: 0.775, z: -0.06 }, legL: { x: 0.1, z: -0.03, yaw: 0.3 }, legR: { x: 0.075, z: 0.05, yaw: -0.2 } }),
};
const CLIPS = ["stand", "beam", "run", "push", "tuck", "drop", "dart", "land", "ball", "rise", "float", "sit", "kneel", "turn"];

// One stride of a run, as seen from her hip: z and height of a foot after it leaves
// the ground, then the tilt of its sole. The rest of the time it stands still on
// the ground while she passes over it.
const SWING = [[0, 0.3, 0.1, 0.95], [0.16, 0.41, 0.3, 1.3], [0.36, 0.27, 0.42, 1.15], [0.58, -0.05, 0.33, 0.65], [0.78, -0.36, 0.24, 0.1], [0.93, -0.42, 0.13, -0.22], [1, -0.34, 0.088, -0.12]];
const swing = (u, c) => {
  let i = 0;
  while (i < SWING.length - 2 && u > SWING[i + 1][0]) i++;
  const p0 = SWING[Math.max(0, i - 1)], p1 = SWING[i], p2 = SWING[i + 1], p3 = SWING[Math.min(SWING.length - 1, i + 2)], h = p2[0] - p1[0], t = (u - p1[0]) / h;
  const m1 = ((p2[c] - p0[c]) / (p2[0] - p0[0] || 1)) * h, m2 = ((p3[c] - p1[c]) / (p3[0] - p1[0] || 1)) * h, a = t * t, b = a * t;
  return p1[c] * (2 * b - 3 * a + 1) + m1 * (b - 2 * a + t) + p2[c] * (3 * a - 2 * b) + m2 * (b - a);
};

export function createMoves(ctx, bones) {
  const { THREE, state, grove, events, shared } = ctx, g = state.girl;
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const pose = new Float32Array(SIZE), run = new Float32Array(SIZE), weight = Object.fromEntries(CLIPS.map((n) => [n, n === "stand" ? 1 : 0])), want = { ...weight };
  // Things laid over the pose: a hand on the stone, a fist, a flinch …
  const over = { hold: 0, fist: 0, flinch: 0, neck: 0, gaze: 0, recoil: 0, cheer: 0, no: 0 };
  const listen = [], on = (name, fn) => listen.push(events.on(name, fn));
  let named = null, mood = null, stride = 0, crouch = 0, fall = 0, sinceLand = 9, sinceWarn = 9, sinceStolen = -1, sinceNo = 9, sinceMoon = 9, sinceTop = 0, flip = -1, spin = 0, yaw = g.yaw, seen = null, wolf = null, lastMode = "ground", runs = 0;
  const target = V(), hasTarget = { on: false }, gaze = { yaw: 0, pitch: 0, eyeYaw: 0, eyePitch: 0 };

  on("land", (e) => { crouch = Math.max(crouch, 0.35 + 0.65 * (e.hit ?? 0.5)); sinceLand = 0; });
  on("warn", (e) => { sinceWarn = 0; wolf = e.wolf; });
  on("stolen", (e) => { sinceStolen = 0; wolf = e.wolf; });
  on("notyet", () => { sinceNo = 0; });
  on("moon", () => { sinceMoon = 0; });
  on("reset", () => { sinceStolen = -1; sinceWarn = sinceNo = sinceLand = sinceMoon = 9; crouch = 0; flip = -1; yaw = g.yaw; });

  // ---------- running ----------
  function stepRun(dt, narrow, chain) {
    const v = Math.max(g.speed, 0.6), rate = mix(1.55, 2.15, clamp(v / 5.5)) * mix(1, 1.12, narrow), grip = mix(0.3, 0.27, clamp(v / 5)); // strides a second; share of a stride on the ground
    stride = (stride + dt * rate) % 1;
    const reach = clamp((v / rate) * grip, 0, 0.72), small = clamp(v / 4.4, 0.35, 1.1);
    run.set(POSE.stand);
    const lean = mix(0.05, 0.2, clamp(v / 5)) + 0.16 * chain;
    run[at.hipPitch] = -lean * 0.75; run[at.bend] = lean * 0.35; run[at.nod] = lean * 0.4;
    run[at.hipY] = -0.05 - 0.035 * chain + 0.03 * small * cos((stride - grip / 2 - 0.27) * 2 * TAU);
    run[at.hipYaw] = 0.16 * small * cos((stride - 0.06) * TAU); run[at.twist] = -0.34 * small * cos((stride - 0.06) * TAU);
    run[at.hipRoll] = 0.05 * small * cos((stride - 0.1) * TAU); run[at.sway] = -0.05 * small * cos((stride - 0.1) * TAU) + narrow * 0.07 * sin(stride * TAU * 0.5);
    for (let s = 0; s < 2; s++) {
      const u = (stride + s * 0.5) % 1, q = legAt(s), a = armAt(s);
      let z, y, toe;
      if (u < grip) { const k = u / grip; z = mix(-0.5, 0.5, k) * reach - 0.03; const up = ease(0.62, 1, k); y = LEG.ankle[1] + 0.05 * up; toe = 0.75 * up - 0.1 * ease(0.2, 0, k); run[q + 6] = up * 0.7; }
      else { const k = (u - grip) / (1 - grip), edge = reach / 0.66; z = swing(k, 1) * mix(edge, small, 0.4) - 0.02; y = LEG.ankle[1] + (swing(k, 2) - 0.088) * small; toe = swing(k, 3) * mix(0.6, 1, small); run[q + 6] = 0.7 * ease(0.12, 0, k);
        if (k < 0.2) { const m = ease(0.2, 0, k); z = mix(z, 0.5 * reach - 0.03 + k * 0.4, m); y = mix(y, LEG.ankle[1] + 0.05 + k * 0.7, m); toe = mix(toe, 0.75 + k * 2, m); }
        if (k > 0.8) { const m = ease(0.8, 1, k); z = mix(z, -0.5 * reach - 0.03, m * m); } }
      run[q] = mix(0.07, 0.028, narrow); run[q + 1] = y; run[q + 2] = z; run[q + 3] = toe; run[q + 4] = 0.03; run[q + 5] = 0.02;
      // Arms swing against the legs; along a branch they spread like wings, and at full tilt they trail behind.
      const w = cos((u - 0.06 + 0.5) * TAU), fly = clamp(chain * 1.3), out = narrow * (1 - fly);
      const ax = mix(mix(0.185, 0.36, out), 0.27, fly), ay = mix(mix(0.93 + 0.05 * abs(w), 1.055 + 0.05 * sin(stride * TAU + s * PI), out), 0.93, fly), az = mix(mix(-0.05 - 0.17 * w * small, -0.02 - 0.05 * w, out), 0.24 - 0.03 * w, fly);
      run[a] = ax - 0.05 * Math.max(0, w) * (1 - out) * (1 - fly); run[a + 1] = ay; run[a + 2] = az;
      run[a + 3] = mix(0.45, 0.2, out); run[a + 4] = mix(-0.5, -0.6, out); run[a + 5] = mix(1, 0.7, out);
      run[a + 6] = mix(0, 0.1, out); run[a + 7] = mix(0.05, -0.3, out); run[a + 8] = 0; run[a + 9] = mix(0.75, 0.08, Math.max(out, fly * 0.7)); run[a + 10] = mix(0.03, 0.1, out); run[a + 11] = 0;
    }
  }

  // ---------- reaching a mark with two bones ----------
  const xAxis = V(), yAxis = V(), zAxis = V(), pole = V(), hinge = V(), dir1 = V(), dir2 = V(), mark = V(), gap = V(), tmp = V(), tmp2 = V(), m4 = new THREE.Matrix4(), q0 = Q(), q1 = Q(), q2 = Q(), euler = new THREE.Euler();
  const basis = (u, h, out) => { zAxis.crossVectors(u, h).normalize(); yAxis.crossVectors(zAxis, u).normalize(); return out.makeBasis(xAxis.copy(u), yAxis, zAxis); };
  const bindBasis = (u, p) => { const h = V().crossVectors(p, u).normalize(); return basis(u, h, new THREE.Matrix4()).clone().transpose(); };
  const line = (a, b, s) => V().set(s * (b[0] - a[0]), b[1] - a[1], b[2] - a[2]);
  const limbs = [];
  for (const s of [0, 1]) {
    const m = s ? 1 : -1, d = V().set(m * ARM.x, ARM.y, 0), t = line(LEG.hip, LEG.knee, m), k = line(LEG.knee, LEG.ankle, m), back = V().set(0, 0, 1), front = V().set(0, 0, -1), n = s ? "R" : "L";
    limbs.push({
      arm: { a: BONE[`arm${n}`], b: BONE[`fore${n}`], l1: ARM.upper, l2: ARM.fore, u1: bindBasis(d, back), u2: bindBasis(d, back) },
      leg: { a: BONE[`thigh${n}`], b: BONE[`shin${n}`], l1: t.length(), l2: k.length(), u1: bindBasis(t.clone().normalize(), front), u2: bindBasis(k.clone().normalize(), front) },
    });
  }
  const world = BONES.map(() => Q()), place = BONES.map(() => V()), parent = BONES.map(([, p]) => (p ? BONE[p] : -1));
  const step = BONES.map(([, p, x]) => { const f = p ? BONES[BONE[p]][2] : [0, 0, 0]; return new THREE.Vector3(x[0] - f[0], x[1] - f[1], x[2] - f[2]); });
  // Turn a bone inside its parent, or set its turn in her own space.
  function local(i, q) { const p = parent[i]; bones[i].quaternion.copy(q); if (p < 0) { world[i].copy(q); return; } world[i].copy(world[p]).multiply(q); place[i].copy(step[i]).applyQuaternion(world[p]).add(place[p]); }
  function absolute(i, q) { const p = parent[i]; world[i].copy(q); bones[i].quaternion.copy(world[p]).invert().multiply(q); place[i].copy(step[i]).applyQuaternion(world[p]).add(place[p]); }
  const turn = (i, pitch, yawing, roll) => local(i, q0.setFromEuler(euler.set(pitch, yawing, roll, "YXZ")));
  function reachFor(limb, root, to, bendTo) {
    const { l1, l2 } = limb;
    gap.subVectors(to, root);
    let d = gap.length(); const most = (l1 + l2) * 0.992;
    if (d > most) { gap.multiplyScalar(most / d); d = most; }
    d = Math.max(d, abs(l1 - l2) + 0.03);
    gap.normalize();
    pole.copy(bendTo).addScaledVector(gap, -bendTo.dot(gap)).normalize();
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c);
    dir1.copy(gap).multiplyScalar(c).addScaledVector(pole, s);
    dir2.copy(gap).multiplyScalar(d).addScaledVector(dir1, -l1).normalize();
    hinge.crossVectors(pole, gap).normalize();
    absolute(limb.a, q1.setFromRotationMatrix(m4.multiplyMatrices(basis(dir1, hinge, m4), limb.u1)));
    absolute(limb.b, q1.setFromRotationMatrix(m4.multiplyMatrices(basis(dir2, hinge, m4), limb.u2)));
  }

  // ---------- where the ground is under a foot ----------
  const wood = { x: 0, z: 0, y: 0 };
  function under(x, z, out) { // x, z in her own space; moves the foot onto the branch when it would miss it
    out.x = x; out.z = z; out.y = 0;
    if (g.mode === "ground") { const c = cos(yaw), s = sin(yaw); out.y = grove.heightAt(g.x + x * c + z * s, g.z - x * s + z * c) - g.y; return out; }
    if (g.mode !== "branch" || g.branch < 0) return out;
    const b = grove.branches[g.branch], dx = (b.b.x - b.a.x) / b.length, dz = (b.b.z - b.a.z) / b.length, c = cos(yaw), s = sin(yaw);
    const wx = x * c + z * s, wz = -x * s + z * c, r = b.ra + (b.rb - b.ra) * g.t, along = wx * dx + wz * dz, most = r * 0.36;
    let off = wx * dz - wz * dx; off = most * Math.tanh(off / most);
    const nx = along * dx + off * dz, nz = along * dz - off * dx;
    out.x = nx * c - nz * s; out.z = nx * s + nz * c;
    out.y = (along / b.length) * (b.b.y - b.a.y + b.rb - b.ra) - (r - Math.sqrt(r * r - off * off));
    return out;
  }

  // ---------- one frame ----------
  function choose(dt) {
    for (const n of CLIPS) want[n] = 0;
    let quick = 14;
    if (named) { want[named] = 1; quick = 7; }
    else if (g.mode === "air") {
      const vy = g.vy ?? fall, up = clamp(0.5 + vy * 0.16), first = ease(0.2, 0.02, g.air), last = ease(0.72, 0.98, g.air), chain = g.chain ?? 0;
      quick = 18;
      if (g.leap) {
        want.land = ease(0.09, 0.03, g.air) * 0.8; const top = ease(0.42, 0.66, g.air);
        want.rise = (1 - want.land) * (1 - top); want.float = top * (1 - ease(0.88, 1, g.air)); want.drop = ease(0.88, 1, g.air) * 0.7;
      } else if (flip >= 0 && flip < 1) { want.ball = 1; quick = 26; }
      else {
        want.push = first; want.drop = (1 - first) * (last * 0.85 + (1 - last) * clamp((1 - up) * 1.4 - 0.45));
        const rest = Math.max(0, 1 - want.push - want.drop);
        want.dart = rest * clamp(chain * 1.25 - 0.15); want.tuck = rest - want.dart;
      }
    } else if (g.mode === "top") { const down = state.phase === "play" || state.phase === "stolen" ? ease(0.18, 0.75, sinceTop) : 1; want.sit = down; want.stand = 1 - down; quick = 7; }
    else {
      const go = ease(0.25, 1.6, g.speed); want.run = go;
      if (g.mode === "branch") want.beam = 1 - go; else want.stand = 1 - go;
    }
    const k = 1 - exp(-dt * quick);
    let sum = 0;
    for (const n of CLIPS) { weight[n] += (want[n] - weight[n]) * k; if (weight[n] < 1e-3) weight[n] = 0; sum += weight[n]; }
    return sum || 1;
  }

  function update(dt, t) {
    const air = g.mode === "air", play = state.phase === "play" || state.phase === "stolen", chain = g.chain ?? 0;
    sinceLand += dt; sinceWarn += dt; sinceNo += dt; sinceMoon += dt; if (sinceStolen >= 0) sinceStolen += dt;
    sinceTop = g.mode === "top" ? sinceTop + dt : 0;
    if (g.flip && flip < 0) flip = 0;
    if (flip >= 0) { flip = Math.min(1, flip + dt / (air ? 0.46 : 0.16)); if (flip >= 1 && !g.flip) flip = -1; }
    crouch *= exp(-dt * (g.speed > 1 || air ? 13 : 7.5));
    const total = choose(dt);
    if (weight.run > 0) stepRun(dt, runs = mix(runs, g.mode === "branch" ? 1 : 0, 1 - exp(-dt * 8)), chain);
    pose.fill(0);
    for (const n of CLIPS) { const w = weight[n] / total; if (!w) continue; const p = n === "run" ? run : POSE[n]; for (let i = 0; i < SIZE; i++) pose[i] += p[i] * w; }
    const calm = (weight.stand + weight.beam + weight.sit + weight.kneel + weight.turn) / total, ground = !air && g.mode !== "top";

    // Landing: the knees give and spring back.
    if (crouch > 0.005) { const w = clamp(crouch) * (1 - weight.sit / total) * (g.speed > 1 ? 0.6 : 1); for (let i = 0; i < SIZE; i++) if (i < legAt(0)) pose[i] += (POSE.land[i] - POSE.stand[i]) * w * (i === at.hipY || i === at.hipZ || i === at.hipPitch ? 1 : 0.7); }

    // Breathing and small shifts of weight.
    const breath = sin(t * 1.9), slow = sin(t * 0.47 + 1.2);
    pose[at.bend] += (-0.012 * breath + 0.01 * slow) * calm; pose[at.hipY] += 0.0022 * breath * calm; pose[at.hipX] += 0.009 * slow * (weight.stand / total); pose[at.hipRoll] += 0.018 * slow * (weight.stand / total);
    for (let s = 0; s < 2; s++) { const a = armAt(s); pose[a + 10] += 0.02 * breath * calm; pose[a + 2] += 0.006 * sin(t * 0.9 + s) * calm; pose[a + 1] += 0.012 * sin(t * 1.7 + s * PI) * (weight.beam / total); }
    pose[at.sway] += 0.05 * sin(t * 1.7) * (weight.beam / total); pose[at.hipRoll] -= 0.03 * sin(t * 1.7) * (weight.beam / total);
    // Legs swing over the edge of the treetop.
    const sit = weight.sit / total;
    if (sit > 0) for (let s = 0; s < 2; s++) { const q = legAt(s), a = sin(t * 2.1 + s * 2.6) * (0.7 + 0.3 * sin(t * 0.31)); pose[q + 2] -= 0.075 * a * sit; pose[q + 1] += 0.025 * a * a * sit; pose[q + 3] -= 0.28 * a * sit; }

    // The big leap: one turn on the way up. A somersault: once round, forward.
    spin = air && g.leap ? ease(0.2, 0.62, g.air) * TAU : 0;
    if (flip >= 0 && flip < 1) pose[at.hipPitch] -= ease(0, 1, flip) * TAU;

    layers(dt, t, total);

    // Facing: at a treetop she turns to the moon by herself.
    const face = g.mode === "top" && !named ? Math.atan2(-shared.uMoonDir.value.x, -shared.uMoonDir.value.z) : g.yaw;
    const off = Math.atan2(sin(face - yaw), cos(face - yaw));
    yaw = named || !play ? face : yaw + off * (1 - exp(-dt * (g.mode === "top" ? 5 : 16)));

    solve(dt, t);
  }

  // Hands and back for one moment or one mood, over whatever else she is doing.
  const settle = (name, to, dt, k = 9) => { over[name] += (to - over[name]) * (1 - exp(-dt * k)); };
  const arm = (s, w, x, y, z, px, py, pz, turning, wrist, curl) => { if (w < 0.003) return; const a = armAt(s), v = [x, y, z, px, py, pz, turning, wrist, 0, curl]; for (let i = 0; i < 10; i++) pose[a + i] = mix(pose[a + i], v[i], w); };
  function layers(dt, t, total) {
    const stolen = sinceStolen;
    settle("hold", mood === "puzzled" ? 1 : 0, dt); settle("fist", mood === "brave" ? 1 : 0, dt); settle("recoil", mood === "shocked" ? 1 : 0, dt, 12);
    settle("flinch", sinceWarn < 0.55 && g.mode !== "air" ? 1 : 0, dt, sinceWarn < 0.55 ? 20 : 6);
    settle("neck", stolen >= 0.05 && stolen < 1.5 ? 1 : 0, dt, stolen < 1 ? 16 : 5);
    settle("cheer", sinceMoon < 1.1 && g.mode === "top" ? 1 : 0, dt, 8);
    settle("no", sinceNo < 0.7 ? 1 : 0, dt, 12);
    arm(1, over.hold, 0.028, 0.985, -0.145, 1, -0.55, 0.1, 0.9, 0.35, 0.72);
    pose[at.tilt] += 0.17 * over.hold; pose[at.nod] -= 0.03 * over.hold;
    arm(1, over.fist, 0.03, 0.99, -0.142, 1, -0.6, 0.1, 1.05, 0.2, 1);
    { const a = armAt(0), w = over.fist; pose[a] = mix(pose[a], 0.215, w); pose[a + 9] = mix(pose[a + 9], 1, w); }
    pose[at.bend] -= 0.1 * over.fist; pose[at.nod] += 0.1 * over.fist;
    pose[at.hipPitch] += 0.14 * over.recoil; pose[at.bend] -= 0.16 * over.recoil; pose[at.hipZ] += 0.02 * over.recoil;
    for (const s of [0, 1]) { arm(s, over.recoil, 0.19 + 0.02 * s, 1.03 + 0.03 * s, -0.165, 0.9, -0.7, 0.3, 0.2, -0.55, 0.12); pose[armAt(s) + 10] += 0.2 * over.recoil + 0.24 * over.flinch; }
    pose[at.hipY] -= 0.05 * over.flinch; pose[at.bend] += 0.1 * over.flinch;
    for (const s of [0, 1]) arm(s, over.flinch * 0.55, 0.2, 1.06, -0.16, 0.8, -0.6, 0.4, 0.1, -0.2, 0.4);
    arm(1, over.neck, 0.035, 1.075, -0.118, 1, -0.5, 0, 1.0, 0.45, 0.45);
    arm(1, over.cheer, 0.17, 1.4, -0.1, 0.8, -0.6, 0.2, 0, 0, 0.95); pose[armAt(1) + 10] += 0.3 * over.cheer;
    pose[at.look] += 0.2 * sin(sinceNo * 17) * over.no;
  }

  // ---------- eyes and head ----------
  const chestInv = Q(), away = V();
  function watch(dt, t, headAt) {
    // What she looks at, most important first.
    let x = 0, y = 0, z = 0, pull = 0;
    const moon = shared.uMoonDir.value;
    if (hasTarget.on) { away.copy(target); pull = 1; }
    else if (sinceStolen >= 0.75 && wolf) { away.set(wolf.x, wolf.y, wolf.z); pull = 1; }
    else if (sinceWarn < 1.1 && wolf) { away.set(wolf.x, wolf.y, wolf.z); pull = 0.95; }
    else if (g.mode === "top" || (g.leap && g.air > 0.45)) { away.copy(headAt).addScaledVector(moon, 60); pull = 1; }
    else if (state.aim.branch >= 0) { away.set(state.aim.x, state.aim.y + 0.8, state.aim.z); pull = 0.75; }
    else { // small glances about
      const n = Math.floor(t / 2.7), h = sin(n * 12.9898) * 43758.5453, r = h - Math.floor(h), f = r * 7.13 - Math.floor(r * 7.13);
      gazeTo(dt, (r - 0.5) * 1.1, (f - 0.4) * 0.4, 0.8); return;
    }
    // Into her own space, then into the space of her chest.
    away.sub(headAt); const c = cos(yaw + spin), s = sin(yaw + spin);
    x = away.x * c - away.z * s; z = away.x * s + away.z * c; y = away.y;
    tmp.set(x, y, z).applyQuaternion(chestInv.copy(world[BONE.chest]).invert());
    const a = Math.atan2(-tmp.x, -tmp.z), e = Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z));
    gazeTo(dt, abs(a) > 2.5 ? Math.sign(gaze.yaw || 1) * 0.9 * pull : a * pull, e * pull, pull);
  }
  function gazeTo(dt, a, e) {
    a = clamp(a, -1.45, 1.45); e = clamp(e, -0.75, 0.85);
    // Eyes jump there first, the head follows.
    const q = 1 - exp(-dt * 6.5), f = 1 - exp(-dt * 26);
    gaze.yaw += (clamp(a, -1.15, 1.15) * 0.86 - gaze.yaw) * q; gaze.pitch += (clamp(e, -0.6, 0.7) * 0.8 - gaze.pitch) * q;
    gaze.eyeYaw += (clamp(a - gaze.yaw, -0.5, 0.5) - gaze.eyeYaw) * f; gaze.eyePitch += (clamp(e - gaze.pitch, -0.35, 0.35) - gaze.eyePitch) * f;
  }

  const headAt = V(), elbow = V(), wristQ = Q(), axis = V();
  function solve(dt, t) {
    const p = pose, hips = BONE.hips;
    // Lower her a little where the ground falls away under one foot.
    let sink = 0;
    const planted = 1 - p[at.loose];
    if (planted > 0.3 && g.mode !== "air" && g.mode !== "top") for (let s = 0; s < 2; s++) { const q = legAt(s); under((s ? 1 : -1) * p[q], p[q + 2], wood); sink = Math.min(sink, wood.y); }
    place[hips].set(step[hips].x + p[at.hipX], step[hips].y + p[at.hipY] + sink * 0.8, step[hips].z + p[at.hipZ]);
    bones[hips].position.copy(place[hips]);
    turn(hips, p[at.hipPitch], p[at.hipYaw] + spin, p[at.hipRoll]);
    turn(BONE.spine, -p[at.bend] * 0.45, p[at.twist] * 0.45, p[at.sway] * 0.5);
    turn(BONE.chest, -p[at.bend] * 0.55, p[at.twist] * 0.55, p[at.sway] * 0.5);
    headAt.set(0, 0.32, 0).applyQuaternion(world[BONE.chest]).add(place[BONE.chest]);
    { const c = cos(yaw), s = sin(yaw), x = headAt.x, z = headAt.z; headAt.set(g.x + x * c + z * s, g.y + headAt.y, g.z - x * s + z * c); }
    watch(dt, t, headAt);
    const loose = weight.ball, hy = (gaze.yaw + p[at.look]) * (1 - loose), hp = (gaze.pitch + p[at.nod] - 0.35 * loose) * (1 - 0.3 * loose);
    turn(BONE.neck, hp * 0.3, hy * 0.35, p[at.tilt] * 0.4 - hy * 0.05);
    turn(BONE.head, hp * 0.7, hy * 0.65, p[at.tilt] * 0.6 - hy * 0.06);

    for (let s = 0; s < 2; s++) {
      const m = s ? 1 : -1, n = s ? "R" : "L", a = armAt(s), q = legAt(s), limb = limbs[s];
      turn(BONE[`clav${n}`], 0, -m * -p[a + 11], m * p[a + 10]);
      const shoulder = tmp2.copy(step[limb.arm.a]).applyQuaternion(world[BONE[`clav${n}`]]).add(place[BONE[`clav${n}`]]);
      mark.set(m * p[a], p[a + 1] - 1.01, p[a + 2] - 0.008).applyQuaternion(world[BONE.chest]).add(place[BONE.chest]);
      elbow.set(m * p[a + 3], p[a + 4], p[a + 5]).applyQuaternion(world[BONE.chest]);
      reachFor(limb.arm, shoulder, mark, elbow);
      // The hand: turned about the forearm, then bent at the wrist.
      axis.set(m * ARM.x, ARM.y, 0); wristQ.setFromAxisAngle(axis, m * p[a + 6]);
      wristQ.multiply(q2.setFromAxisAngle(axis.set(0, 0, 1), -m * p[a + 7])).multiply(q2.setFromAxisAngle(axis.set(-m * ARM.y, ARM.x, 0), m * p[a + 8]));
      local(BONE[`hand${n}`], wristQ);
      const curl = p[a + 9];
      local(BONE[`fist${n}`], q2.setFromAxisAngle(axis.set(0, 0, 1), -m * (curl * 1.5 - 0.12))); local(BONE[`tips${n}`], q2.setFromAxisAngle(axis.set(0, 0, 1), -m * curl * 1.75));
      local(BONE[`thumb${n}`], q2.setFromAxisAngle(axis.set(m * ARM.x, ARM.y, 0.2).normalize(), -m * curl * 0.75));

      // Feet. On the ground they stand where they are; in the air they belong to the hips.
      const loose1 = p[at.loose];
      let fx = m * p[q], fy = p[q + 1], fz = p[q + 2];
      if (g.mode !== "air" && g.mode !== "top") { under(fx, fz, wood); const low = 1 - loose1; fx = mix(fx, wood.x, low); fz = mix(fz, wood.z, low); fy += wood.y * low; }
      mark.set(fx, fy, fz);
      if (loose1 > 0) { tmp.set(m * p[q] , p[q + 1] - step[hips].y, p[q + 2]).applyQuaternion(world[hips]).add(place[hips]); mark.lerp(tmp, loose1); }
      const hip = tmp2.copy(step[limb.leg.a]).applyQuaternion(world[hips]).add(place[hips]);
      elbow.set(m * p[q + 5], 0.02, -1).applyQuaternion(world[hips]);
      reachFor(limb.leg, hip, mark, elbow);
      q1.setFromEuler(euler.set(-p[q + 3], -m * p[q + 4], 0, "YXZ"));
      if (loose1 > 0) { q2.copy(world[hips]).multiply(q1); q1.slerp(q2, loose1); }
      absolute(BONE[`foot${n}`], q1);
      local(BONE[`toe${n}`], q2.setFromAxisAngle(axis.set(1, 0, 0), p[q + 6]));
    }
  }

  return {
    update, over, weight, gaze, world, place, pose, at,
    get yaw() { return yaw; }, get stolen() { return sinceStolen; }, get spin() { return spin; }, get warned() { return sinceWarn; }, get moon() { return sinceMoon; },
    thigh: (s) => world[limbs[s].leg.a],
    skirt: () => pose[at.skirt],
    name(v) { named = v && POSE[v] ? v : null; if (named) yaw = g.yaw; },
    mood(v) { mood = v; },
    lookAt(x, y, z) { hasTarget.on = x !== null && x !== undefined; if (hasTarget.on) target.set(x, y, z); },
    dispose() { listen.forEach((off) => off()); },
  };
}
