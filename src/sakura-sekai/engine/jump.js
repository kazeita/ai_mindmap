// Which branch a jump goes to, and the path through the air. Plain functions,
// so the tests can prove that there is always a next jump and that it is clear.
import { axisAt, pointOn } from "./grove.js";
import { TUNE } from "./tune.js";

const STOPS = [0.3, 0.55, 0.8]; // places along a branch she can land on
const BODY = 0.36;              // room she needs beside a trunk

export const trunkAt = (tree, y) => tree.r * (1 - 0.72 * Math.max(0, Math.min(1, y / tree.height)));

const LIMITS = {
  branch: TUNE.jump,
  ground: { flat: TUNE.ground.flat, up: TUNE.ground.up, down: TUNE.jump.down },
  top: { flat: TUNE.top.flat, up: TUNE.jump.up, down: TUNE.top.down },
  air: TUNE.flip,
};
LIMITS.mirror = LIMITS.ground; // both lie at the height of the water
LIMITS.first = TUNE.road.reach; // to the first mirror of a road, wherever she jumps from
export const canReach = (flat, dy, from = "branch") => {
  const l = LIMITS[from];
  return flat <= l.flat && dy <= l.up && dy >= -l.down;
};

// Every landing place in the grove, worked out once.
const spots = new WeakMap();
export function spotsOf(grove) {
  if (!spots.has(grove)) spots.set(grove, grove.branches.flatMap((b) => STOPS.map((t) => pointOn(b, t, { branch: b.id, tree: b.tree, t }))));
  return spots.get(grove);
}

// How near the trunk and how far out she can walk on a branch.
const walks = new WeakMap();
export function walkOf(grove, branch) {
  if (!walks.has(branch)) {
    const tree = grove.trees[branch.tree], a = {}, b = {};
    let lo = 0.08;
    for (; lo < 0.3; lo += 0.02) {
      pointOn(branch, lo, a); axisAt(tree, a.y - tree.y, b);
      if (Math.hypot(a.x - b.x, a.z - b.z) > trunkAt(tree, a.y - tree.y) + BODY) break;
    }
    walks.set(branch, { lo, hi: 0.94 });
  }
  return walks.get(branch);
}

const DEG = Math.PI / 180;
// The best landing place for someone at `at` who faces (dirX, dirZ).
//   from   "branch", "ground", "top" or "air": how far she can jump
//   pitch  how far the view looks up or down, in radians
//   skip   the branch she is on; `last`: the one she came from, only if nothing else is as good
//   leave  a tree to get away from: the one whose top she stands on
//   done   trees that no longer count: a small nudge away from them
//   mirrors  places of the road on the lake she can go to as well (road.js); `like` is a nudge toward or away from one
//   only   nothing but those
// The angle only costs points and never rules a place out: as long as anything
// is in reach, something is lit, so she can always jump away from a wolf.
// Writes into `out` and returns it, or sets out.branch and out.mirror to -1 and returns null.
const NONE = [];
export function pickTarget(grove, at, { from = "branch", dirX, dirZ, pitch = 0, skip = -1, last = -1, leave = -1, done = null, mirrors = NONE, only = false }, out) {
  const top = from === "top", want = top ? -34 * DEG + pitch * 0.8 : 9 * DEG + pitch * 1.25, wood = only ? NONE : spotsOf(grove);
  let best = -Infinity, pick = null;
  for (let i = 0; i < wood.length + mirrors.length; i++) {
    const glass = i >= wood.length, s = glass ? mirrors[i - wood.length] : wood[i], limit = LIMITS[s.mirror === 0 ? "first" : from], dx = s.x - at.x, dz = s.z - at.z;
    if (dx > limit.flat || dx < -limit.flat || dz > limit.flat || dz < -limit.flat || (!glass && (s.branch === skip || s.tree === leave))) continue;
    const dy = s.y - at.y, flat = Math.hypot(dx, dz);
    if (flat > limit.flat || dy > limit.up || dy < -limit.down) continue;
    const side = Math.acos(Math.max(-1, Math.min(1, (dx * dirX + dz * dirZ) / (flat || 1)))) / (29 * DEG);
    const tilt = (Math.atan2(dy, Math.max(flat, 1.5)) - want) / (38 * DEG);
    let score = -side * side - tilt * tilt - Math.max(0, 2.6 - flat) * 0.9 - Math.max(0, flat - 7) * 0.08;
    // The last line of each: don't flicker between two good answers.
    if (glass) {
      score += s.like;
      if (s.mirror === out.mirror) score += 0.4;
    } else {
      if (s.branch === last) score -= 0.9;
      if (done?.has(s.tree)) score -= 0.25;
      if (s.branch === out.branch) score += s.t === out.t ? 0.4 : 0.15;
    }
    if (score > best) { best = score; pick = s; }
  }
  out.mirror = pick?.mirror ?? -1; out.branch = pick?.branch ?? -1;
  if (!pick) return null;
  out.t = pick.t; out.x = pick.x; out.y = pick.y; out.z = pick.z;
  return out;
}

// The throw from one place to another. `quick` 0..1 is the speed she has built up.
export function planJump(grove, from, to, quick = 0) {
  const flat = Math.hypot(to.x - from.x, to.z - from.z), dy = to.y - from.y, { gravity, clear, speed } = TUNE.jump;
  const up = Math.max(dy, 0) + clear + flat * 0.03;
  const time = Math.max(Math.sqrt((2 * up) / gravity) + Math.sqrt((2 * (up - dy)) / gravity), flat / speed);
  const fall = (gravity * time * time) / 2;
  const plan = {
    from: { x: from.x, y: from.y, z: from.z }, to: { x: to.x, y: to.y, z: to.z },
    time: time * (1 - TUNE.chain.faster * quick), rise: dy + fall, fall, side: 0, flat,
  };
  roundTrunks(grove, plan);
  return plan;
}

const p = {}, c = {};
// Room left between the path and the nearest trunk. Below 0 it goes through wood.
export function roomOn(plan, trees) {
  let room = Infinity;
  for (let u = 0.04; u < 0.98; u += 0.047) {
    alongJump(plan, u, p);
    for (const tree of trees) {
      const y = p.y - tree.y;
      if (y > tree.height + 0.4 || y < -1) continue;
      axisAt(tree, Math.max(0, y), c);
      room = Math.min(room, Math.hypot(p.x - c.x, p.z - c.z) - trunkAt(tree, y));
    }
  }
  return room;
}

// Bend the path to one side, just enough to clear the trunks.
function roundTrunks(grove, plan) {
  const mx = (plan.from.x + plan.to.x) / 2, mz = (plan.from.z + plan.to.z) / 2, reach = plan.flat / 2 + 7;
  const near = grove.trees.filter((t) => Math.hypot(t.x - mx, t.z - mz) < reach);
  let best = 0, most = -Infinity;
  for (let i = 0; i <= 24; i++) {
    plan.side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35;
    const room = roomOn(plan, near);
    if (room >= BODY) return;
    if (room > most) { most = room; best = plan.side; }
  }
  plan.side = best;
}

// Where she is, u being 0..1 of the way through.
export function alongJump(plan, u, out) {
  if (plan.leap) return alongLeap(plan, u, out);
  const { from, to } = plan, dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz) || 1, bend = 4 * u * (1 - u) * plan.side;
  out.x = from.x + dx * u - (dz / d) * bend;
  out.z = from.z + dz * u + (dx / d) * bend;
  out.y = from.y + plan.rise * u - plan.fall * u * u;
  return out;
}

// The leap: out from the trunk, straight up through the blossom, a slow float
// above it in front of the moon, and down onto the treetop.
const PEAK = 0.54;
export function planLeap(from, tree) {
  const to = tree.crown, { over, time, perMetre } = TUNE.leap, height = to.y + over - from.y;
  axisAt(tree, Math.max(0, from.y - tree.y), c);
  const ox = from.x - c.x, oz = from.z - c.z, d = Math.hypot(ox, oz) || 1;
  const out = d > 7 ? 0 : 2.2; // from a neighbouring tree the way up is clear already
  return {
    leap: true, from: { x: from.x, y: from.y, z: from.z }, to: { x: to.x, y: to.y, z: to.z },
    time: time + height * perMetre, height, over, ox: (ox / d) * out, oz: (oz / d) * out, flat: Math.hypot(to.x - from.x, to.z - from.z),
  };
}
function alongLeap(plan, u, out) {
  const { from, to, height, over } = plan, k = u * u * (3 - 2 * u), swing = Math.sin(Math.PI * Math.min(1, u * 1.25)) ** 2;
  out.x = from.x + (to.x - from.x) * k + plan.ox * swing;
  out.z = from.z + (to.z - from.z) * k + plan.oz * swing;
  if (u < PEAK) out.y = from.y + height * (1 - (1 - u / PEAK) ** 2.4);
  else { const s = (u - PEAK) / (1 - PEAK); out.y = to.y + over * (1 - s * s); }
  return out;
}

// The treetop a leap from here goes to: this tree if it still counts,
// otherwise the best one near that does.
export function pickPeak(grove, at, tree, dirX, dirZ, done) {
  let best = -Infinity, id = -1;
  for (const t of grove.trees) {
    const dx = t.crown.x - at.x, dz = t.crown.z - at.z, flat = Math.hypot(dx, dz);
    if (flat > TUNE.leap.reach && t.id !== tree) continue;
    const score = (done.has(t.id) ? 0 : 4) + (t.id === tree ? 1.6 : 0) + ((dx * dirX + dz * dirZ) / (flat || 1)) * 0.8 - flat / TUNE.leap.reach;
    if (score > best) { best = score; id = t.id; }
  }
  return id;
}
