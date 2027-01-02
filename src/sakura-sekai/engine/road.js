// The road of mirrors. A caught moon brings up a line of mirrors on the lake that leads from
// her tree to the garden round another one: from the last mirror she lands on the grass there,
// walks about and takes the tree when she likes. This file says where the mirrors lie, when each
// of them goes under and how the goldfish swims back. It draws nothing: that is mirrors.js and goldfish.js.
// Most of it is plain functions, so the tests can prove that every road can be crossed.
//   state.road.on         there is a road
//   state.road.age        seconds since the mirrors came up, all at once. Below 0 they are still hidden
//   state.road.mirrors    [{ x, z, y, down, warn, holds, ready, end }] from her tree to the other one
//   state.road.garden     { x, y, z } on the grass, where the jump from the last one goes
//   state.road.spots      all of these as places to jump to (jump.js), from the catch on. The last is the garden
import { pointOn } from "./grove.js";
import { fitAll, PLACES, placeAt } from "./overlook.js";
import { TUNE, byMoons } from "./tune.js";

const T = TUNE.road, TAU = Math.PI * 2;
const far = (x, z) => Math.sqrt(x * x + z * z); // much quicker than Math.hypot, and the search asks a lot
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- where a road can lie ----------
const BENDS = [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4, 0.5, -0.5]; // how far its middle lies to the side, as a share of the straight line
const WIDE = (tree) => (tree.id ? 6.6 : 9);                    // how far a crown reaches; the old tree is the biggest
const START = (tree) => WIDE(tree) + (tree.id ? 6.2 : 5);       // the first one lies clear of her crown, or she couldn't see it from up there

// How long such a bend is for every metre of the straight line, and the place u (0..1) along it from p to q.
const LONG = BENDS.map((v) => { const b = Math.abs(v); return b ? ((0.25 + b * b) / (2 * b)) * 4 * Math.atan(2 * b) : 1; });
function bendAt(p, q, bend, u) {
  const dx = q.x - p.x, dz = q.z - p.z;
  if (!bend) return { x: p.x + dx * u, z: p.z + dz * u };
  const c = far(dx, dz), r = (c * (0.25 + bend * bend)) / (2 * bend), h = bend * c - r, mx = p.x + dx / 2 - (dz / c) * h, mz = p.z + dz / 2 + (dx / c) * h;
  const a = Math.atan2(p.z - mz, p.x - mx) - 4 * Math.atan(2 * bend) * u;
  return { x: mx + Math.abs(r) * Math.cos(a), z: mz + Math.abs(r) * Math.sin(a) };
}

// Everything a mirror has to stay clear of, as circles. No island is quite round, so `wet` has the last word.
const shores = new WeakMap();
function shoreOf(grove) {
  if (!shores.has(grove)) shores.set(grove, [...grove.islands.map((i) => ({ x: i.x, z: i.z, r: i.end * 0.8 + T.r })), ...grove.blocks.map((b) => ({ x: b.x, z: b.z, r: b.r + T.r + 0.5 }))]);
  return shores.get(grove);
}

function wet(grove, p) {
  for (let i = 0; i < 8; i++) if (grove.bedAt(p.x + Math.cos((i / 8) * TAU) * T.r, p.z + Math.sin((i / 8) * TAU) * T.r) > -0.2) return false;
  return true;
}

// Where a road can end at a tree, looking out from its trunk: a place on the grass to land on, clear of rocks and
// bushes, and the last mirror as far out as the others lie from each other. Closer in, the crown would hide it from above.
function endAt(grove, tree, a, open) {
  const dx = Math.sin(a), dz = -Math.cos(a), at = (d) => ({ x: tree.x + dx * d, z: tree.z + dz * d });
  let d = tree.r + 1, out = 0;
  while (d < 8 && grove.bedAt(tree.x + dx * d, tree.z + dz * d) > 0.15) d += 0.1;
  const garden = at(d - 0.1);
  garden.y = grove.heightAt(garden.x, garden.z);
  for (out = d + 1.4; out < 13; out += 0.2) if (wet(grove, at(out))) {
    const last = at((out += T.last));
    const clear = (list, room) => list.every((b) => far(b.x - garden.x, b.z - garden.z) > b.r + room);
    return open(last) && d > tree.r + 1.2 && clear(grove.blocks, 0.9) && clear(grove.bushes, 0.5) ? { ...last, garden, out } : null;
  }
  return null;
}

// What hides a mirror from someone high up: the crowns and the blossom at the end of every branch, each as two
// flat discs, one above the other.
const leaves = new WeakMap();
function leavesOf(grove) {
  if (!leaves.has(grove)) leaves.set(grove, [
    ...grove.trees.flatMap((t) => [0.4, 3.2].map((down) => ({ x: t.crown.x, y: t.crown.y - down, z: t.crown.z, r: WIDE(t) - 0.6 }))),
    ...grove.branches.flatMap((b) => { const e = pointOn(b, 1), k = 0.9 / b.length; return [1.6, -0.6].map((up) => ({ x: e.x + (b.b.x - b.a.x) * k, y: e.y + up, z: e.z + (b.b.z - b.a.z) * k, r: 1.9 })); }),
  ]);
  return leaves.get(grove);
}
// How many mirrors that hides when the camera rises from her treetop to see the whole road (overlook.js), on a
// wide screen and on an upright phone. The discs are only roughly right, so one good place to look from could
// be luck: it is the mean of the best three. A share of the places is enough to find out.
const SOME = PLACES.filter(({ back, up, turn }) => back !== 7 && up !== 10 && Math.abs(turn) !== 0.4), SCREENS = [1.8, 0.46], BEST = 3, eye = {}, view = {};
function hidden(grove, top, list) {
  const n = list.length, m = list[n >> 1], least = SCREENS.map(() => new Array(BEST).fill(20)), reach = Math.max(...list.map((p) => far(p.x - m.x, p.z - m.z)));
  for (const place of SOME) {
    placeAt(place, top, m, eye);
    let gone = 0, count = 0; // a bit for every mirror that is hidden
    for (const o of leavesOf(grove)) {
      const k = eye.y / (eye.y - o.y); // seen from the eye it covers a round patch of the lake
      if (!(k > 0)) continue;
      const x = eye.x + (o.x - eye.x) * k, z = eye.z + (o.z - eye.z) * k, r = (o.r * k) ** 2;
      if ((x - m.x) ** 2 + (z - m.z) ** 2 > (reach + o.r * k) ** 2) continue;
      for (let i = 0; i < n; i++) if (!(gone & (1 << i)) && (list[i].x - x) ** 2 + (list[i].z - z) ** 2 < r) { gone |= 1 << i; count += i === n - 1 ? 3 : 1; }
    }
    SCREENS.forEach((aspect, s) => {
      const worst = least[s].indexOf(Math.max(...least[s]));
      if (count < least[s][worst]) least[s][worst] = Math.min(least[s][worst], count + fitAll(eye, list, aspect, view, 2).over * 10);
    });
  }
  return least.flat().reduce((a, b) => a + b, 0) / BEST / SCREENS.length;
}

// The best road from tree `id` to every other tree that has one, the finest first.
const known = new WeakMap();
const searchOf = (grove, id) => {
  if (!known.has(grove)) known.set(grove, []);
  const found = [];
  return (known.get(grove)[id] ??= { found, work: search(grove, id, found) });
};
export function roadsFrom(grove, id) {
  const { found, work } = searchOf(grove, id);
  while (!work.next().done);
  return found;
}
// It rests (yield) after every little piece: all at once would be a hitch on a phone.
function* search(grove, id, found) {
  const home = grove.trees[id], top = home.crown, shore = shoreOf(grove), n = T.mirrors, [least, most] = T.gap;
  const open = (p) => shore.every((s) => (p.x - s.x) ** 2 + (p.z - s.z) ** 2 > s.r * s.r);
  const starts = Array.from({ length: 16 }, (_, i) => ({ x: top.x + Math.sin((i / 16) * TAU) * START(home), z: top.z - Math.cos((i / 16) * TAU) * START(home) })).filter(open);
  const middle = Array.from({ length: n - 2 }, (_, i) => i + 1).sort((i, j) => Math.abs(i - n / 2) - Math.abs(j - n / 2)); // the middle is in the way most often
  for (const goal of grove.trees) {
    if (goal === home) continue;
    const ends = Array.from({ length: 16 }, (_, i) => endAt(grove, goal, (i / 16) * TAU, open)).filter(Boolean), list = [];
    yield;
    for (const p of starts) for (const q of ends) {
      const c = far(q.x - p.x, q.z - p.z);
      for (let k = 0; k < BENDS.length; k++) {
        const bend = BENDS[k], gap = (c * LONG[k]) / (n - 1), m = [];
        if (gap < least || gap > most || !middle.every((i) => open((m[i] = bendAt(p, q, bend, i / (n - 1)))))) continue;
        m[0] = p; m[n - 1] = q;
        const a = m[1], b = m[n - 2];
        // It leads away from her tree, and straight enough toward the garden.
        if ((a.x - p.x) * (p.x - top.x) + (a.z - p.z) * (p.z - top.z) < 0.25 * START(home) * gap || (q.x - b.x) * (goal.x - q.x) + (q.z - b.z) * (goal.z - q.z) < 0.5 * q.out * gap) continue;
        let room = 5, x = 0, z = 0; // room between it and the crowns it passes, and its middle
        m.forEach((s, i) => {
          x += s.x / n; z += s.z / n;
          for (const t of grove.trees) if (!(t === home && i < 2) && !(t === goal && i > n - 3)) room = Math.min(room, far(t.crown.x - s.x, t.crown.z - s.z) - WIDE(t));
        });
        if (room < -2) continue;
        // Ahead of her is where the moon is: toward -z. And an end on her side of the other tree isn't behind its crown.
        const ahead = (top.z - z) / far(x - top.x, z - top.z), end = (top.z - q.z) / far(q.x - top.x, q.z - top.z);
        const toHer = ((q.x - goal.x) * (top.x - goal.x) + (q.z - goal.z) * (top.z - goal.z)) / (far(q.x - goal.x, q.z - goal.z) * far(top.x - goal.x, top.z - goal.z));
        list.push({ from: id, to: goal.id, mirrors: m, garden: q.garden, side: 0, score: 3 * ahead + end + 2 * toHer + 0.45 * room - 10 * bend * bend + (goal.id ? 0 : 1.5) }); // the old tree has the biggest garden
      }
    }
    yield;
    // Seeing all of it counts most, but takes longest to find out, so only the finest six are looked at.
    let best = null, looked = 0;
    for (const r of list.sort((p, q) => q.score - p.score)) {
      if (looked === 6) break;
      if (!r.mirrors.every((m) => wet(grove, m)) || !(r.side = lane(grove, r.mirrors))) continue;
      looked++;
      r.hidden = hidden(grove, top, r.mirrors); r.score -= 3.5 * r.hidden;
      if (!best || r.score > best.score) best = r;
      yield;
    }
    if (best) found.push(best);
  }
  found.sort((p, q) => q.score - p.score);
}

// The road for a moon caught at tree `id`: to a tree that still counts, or as near to one as it can, so that
// she never stands in a garden with nothing left to do. Only a road that can hardly be seen from above is worse.
export function pickRoad(grove, id, watched) {
  const fresh = grove.trees.filter((t) => !watched.has(t.id));
  let best = null, most = -Infinity;
  for (const r of roadsFrom(grove, id)) {
    const { x, z } = grove.trees[r.to], s = r.score - 0.6 * Math.min(99, ...fresh.map((t) => far(t.x - x, t.z - z)));
    if (s > most) { most = s; best = r; }
  }
  return best;
}

// ---------- the rhythm ----------
// Mirror i of n, t seconds after they came up: how far down it is (0 up, 1 under), how near it is to going
// under (0..1), whether it holds her, and whether it still will when a jump that starts now gets there (ready).
// The second one, which she can wait for, is ready only while it also stays up long enough to go on from there.
// They come up together and stay a moment; then the dips run along the road like waves, `beat` seconds from one
// mirror to the next. The first and the last never move.
export function mirrorAt(i, n, t, beat, out = {}) {
  out.down = out.warn = 0; out.holds = out.ready = true;
  if (i <= 0 || i >= n - 1) return out;
  const since = t - T.first - (((i - 1) * beat) % T.cycle), u = since < 0 ? since + T.cycle : since % T.cycle; // u: seconds since it began to sink
  if (since >= 0 && u < T.under) {
    out.down = smooth(0, T.sink, u) * (1 - smooth(T.under - T.sink, T.under, u));
    out.holds = u < T.kind || u > T.under - T.kind;
    out.warn = 1 - smooth(T.sink * 0.5, T.sink, u);
  } else out.warn = smooth(T.cycle - T.warn, T.cycle - T.warn * 0.6, u);
  out.ready = out.holds && out.warn < 0.5 && (i > 1 || u < T.cycle - T.start);
  return out;
}

// ---------- the way back ----------
// A point of the line through the mirrors; v counts them: 2.5 is halfway from the third to the fourth.
export function alongRoad(mirrors, v, out) {
  const n = mirrors.length, i = Math.max(0, Math.min(n - 2, Math.floor(v))), u = v - i, b = mirrors[i], c = mirrors[i + 1];
  const ax = i ? mirrors[i - 1].x : 2 * b.x - c.x, az = i ? mirrors[i - 1].z : 2 * b.z - c.z, d = mirrors[i + 2], dx = d ? d.x : 2 * c.x - b.x, dz = d ? d.z : 2 * c.z - b.z;
  const on = (p, q, r, s) => q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p)));
  out.x = on(ax, b.x, c.x, dx); out.z = on(az, b.z, c.z, dz);
  return out;
}
const near = {}, next = {};
function beside(mirrors, v, off) {
  alongRoad(mirrors, v, near); alongRoad(mirrors, Math.min(mirrors.length - 1, v + 0.05), next);
  const dx = next.x - near.x, dz = next.z - near.z, d = Math.hypot(dx, dz) || 1;
  near.x -= (dz / d) * off; near.z += (dx / d) * off;
  return near;
}
// The side of the road where the goldfish has water and no rock, all the way and on its way there from a mirror:
// 1, -1, or 0 if there is none.
function lane(grove, mirrors) {
  const free = (v, off) => { const p = beside(mirrors, v, off); return grove.bedAt(p.x, p.z) < -0.2 && grove.blocks.every((b) => far(b.x - p.x, b.z - p.z) > b.r + 0.8); };
  for (const side of [1, -1]) {
    let v = 0;
    while (v < mirrors.length - 1.5 && free(v, side * T.beside) && free(v, side * T.beside * 0.5)) v += 0.5;
    if (v >= mirrors.length - 1.5) return side;
  }
  return 0;
}
// It swims beside the mirrors and stops next to the first one.
export function planRide({ mirrors, side }, from) {
  let at = 0, best = Infinity;
  mirrors.forEach((m, i) => { const d = Math.hypot(m.x - from.x, m.z - from.z); if (d < best) { best = d; at = i; } });
  return { mirrors, side, at, dx: from.x - mirrors[at].x, dz: from.z - mirrors[at].z, time: T.ride[0] + (T.ride[1] - T.ride[0]) * Math.min(1, at / (T.mirrors - 2)) };
}
// Where she is, u being 0..1 of the way.
export function alongRide(plan, u, out) {
  const gone = (smooth(0, 1, u) * 0.6 + u * 0.4) * plan.at, k = smooth(0, 0.7, gone), stay = 1 - smooth(0, 0.5, gone);
  beside(plan.mirrors, plan.at - gone, plan.side * T.beside * k);
  out.x = near.x + plan.dx * stay; out.z = near.z + plan.dz * stay;
  return out;
}

// ---------- the road of this run ----------
export function createRoad(ctx) {
  const { state, events, grove } = ctx;
  const road = Object.assign((state.road ??= {}), { on: false, age: -1, beat: 1, from: -1, to: -1, side: 1, garden: null, mirrors: [], spots: [] });
  let looking = null; // the search that is still running
  const clear = () => { road.on = false; road.age = -1; road.mirrors = []; road.spots = []; };
  function rise() {
    road.age = 0;
    place(0);
    events.emit("road", road);
  }
  function place(dt) {
    const n = road.mirrors.length;
    for (let i = 0; i < n; i++) {
      const m = road.mirrors[i];
      // Once the necklace is gone they all come up and stay there: nobody falls in during the last picture.
      if (state.phase === "stolen") { m.down = Math.max(0, m.down - dt / T.sink); m.warn = 0; m.holds = m.ready = true; } else mirrorAt(i, n, road.age, road.beat, m);
      m.since += dt;
      m.y = T.top - m.down * T.deep;
      if (!ctx.reducedMotion) m.y += 0.012 * Math.sin(road.age * 1.4 - i * 0.9) - 0.1 * Math.exp(-4.5 * m.since) * Math.sin(Math.min(m.since, 3) * 11); // it floats, and gives a little when she lands on it
    }
  }
  events.on("reset", clear);
  events.on("moon", ({ tree }) => {
    const found = pickRoad(grove, tree, state.watched);
    clear(); looking = null;
    if (!found) return;
    Object.assign(road, { on: true, age: -T.wait, beat: byMoons(T.next, state.moons - 1), from: found.from, to: found.to, side: found.side, garden: found.garden });
    road.mirrors = found.mirrors.map((m, i, all) => ({ x: m.x, z: m.z, y: T.top, down: 0, warn: 0, holds: true, ready: true, since: 9, end: i === 0 || i === all.length - 1 }));
    road.spots = [...road.mirrors, road.garden].map((m, mirror) => ({ mirror, x: m.x, y: m === road.garden ? m.y : T.top, z: m.z, t: 0, like: 0 }));
  });
  // The new night has to reach the far end first. Who doesn't wait for that has the road under her before she lands.
  events.on("jump", () => { if (road.on && road.age < 0) rise(); });
  events.on("land", ({ mode, mirror }) => {
    if (mode === "top") looking = searchOf(grove, state.girl.tree); // there is time for it while she waits for the circle
    if (mode === "mirror" && road.mirrors[mirror]) road.mirrors[mirror].since = 0;
  });
  return {
    update(dt) {
      for (let n = Math.ceil(dt * 90); looking && n > 0; n--) if (looking.work.next().done) looking = null; // done in under two seconds
      if (!road.on) return;
      if (road.age < 0) { if ((road.age += dt) >= 0) rise(); return; }
      road.age += dt; place(dt);
    },
  };
}
