// Moves Mio: running along branches and on the ground, jumping, a second jump
// in mid-air, and the leap to a treetop. Draws nothing. Writes state.girl and
// state.aim. The rules in one place:
//   a jump goes to the lit branch (state.aim) and always lands
//   in the air, jump again: once per flight, straight on to the lit branch
//   the leap needs a full stone (girl.glow, filled in rules.js)
//   a mirror on the lake (road.js) is a place to jump to like a branch, but it only holds
//   her while it is up. If it doesn't, she falls in and a goldfish takes her back to the first
//   one. Until she stands there nothing she presses counts, and no wolf gets her (girl.safe)
//   from the last mirror she lands in the garden, on foot, and only then goes on to a tree
import { pointOn } from "./grove.js";
import { alongJump, canReach, pickPeak, pickTarget, planJump, planLeap, walkOf } from "./jump.js";
import { alongRide, planRide } from "./road.js";
import { TUNE } from "./tune.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
const ease = (a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };

export function createPlayer(ctx) {
  const { state, grove, input, events } = ctx;
  const g = state.girl, aim = state.aim, was = {}, p = {}, q = {};
  const road = (state.road ??= { on: false, age: -1, mirrors: [], spots: [] });
  let plan = null;           // the jump she is in
  let ride = null, wet = 0, edge = 0; // the way back on the goldfish, seconds since she fell in, and how high she was then
  let run = 0;               // speed along the branch, + toward the tip
  let vx = 0, vz = 0;        // speed on the ground
  let since = 9;             // seconds since she landed
  let last = -1;             // the branch she came from
  let wantJump = 0, wantLeap = 0;
  let rises = false;         // the next jump goes to a treetop by itself

  function place({ x, z, yaw }) {
    plan = null; run = vx = vz = wantJump = wantLeap = 0; since = 9; last = -1;
    Object.assign(g, {
      x, z, y: grove.heightAt(x, z), yaw, mode: "ground", branch: -1, tree: -1, t: 0, speed: 0, vy: 0, air: 0, landing: 0,
      leap: false, flip: false, chain: 0, glow: 0, jumps: 0, branches: 0, necklace: true, mirror: -1, safe: false,
    });
    aim.branch = aim.tree = aim.mirror = -1;
  }
  events.on("reset", () => place(grove.spawn));
  events.on("moon", () => { since = 0; });
  place(grove.spawn);

  // Which way a branch runs where she stands. Branches bend, so ask at two points.
  function along(b, t, out) {
    pointOn(b, Math.max(0, t - 0.04), p); pointOn(b, Math.min(1, t + 0.04), q);
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1;
    out.x = dx / d; out.z = dz / d;
    return out;
  }

  function takeOff(next, to, kind, auto = false) {
    const jumpedOn = since <= TUNE.chain.wait && g.mode !== "air";
    if (jumpedOn && kind === "jump") g.chain = Math.min(1, g.chain + TUNE.chain.step);
    if (g.mode === "branch") last = g.branch;
    plan = Object.assign(kind === "leap" ? planLeap(g, to) : planJump(grove, g, to, g.chain), next);
    plan.yaw = plan.flat > 0.4 ? Math.atan2(-(plan.to.x - g.x), -(plan.to.z - g.z)) : g.yaw;
    g.mode = "air"; g.air = 0; g.landing = plan.time; g.leap = kind === "leap"; g.flip = kind === "flip";
    g.branch = -1; g.tree = -1; g.mirror = next.mirror ?? -1; g.jumps++; wantJump = wantLeap = 0; run = vx = vz = 0; // mirror: the one she stands on or jumps to
    events.emit("jump", { leap: g.leap, auto, flip: g.flip, chain: g.chain, x: g.x, y: g.y, z: g.z });
  }

  function touchDown() {
    const { mode, branch = -1, tree = -1, t = 0, mirror = -1, garden = false } = plan, down = plan.leap ? 6 : (2 * plan.fall - plan.rise) / plan.time;
    if (mode === "mirror" && !road.mirrors[mirror]?.holds) return fallIn(down);
    if (mode === "branch") { // she keeps some of her speed and lands running
      along(grove.branches[branch], t, p);
      const flat = (plan.flat / plan.time) * 0.5, d = plan.flat || 1;
      run = clamp((((plan.to.x - plan.from.x) * p.x + (plan.to.z - plan.from.z) * p.z) / d) * flat, -TUNE.run.branch, TUNE.run.branch);
    }
    Object.assign(g, { mode, branch, tree, t, mirror, air: 0, landing: 0, leap: false, flip: false, safe: false });
    if (mode === "branch" && branch !== last) g.branches++; // since the last treetop; a hop on the spot is none
    if (mode === "top") { g.branches = 0; g.chain = 0; wantJump = 0; last = -1; }
    plan = null; since = 0;
    events.emit("land", { mode, mirror, garden, x: g.x, y: g.y, z: g.z, hit: clamp((down - 5) / 17, 0, 1) });
  }

  // ---------- into the water and back ----------
  function fallIn(down) {
    Object.assign(g, { mode: "sink", branch: -1, tree: -1, air: 0, landing: 0, leap: false, flip: false, chain: 0, safe: true });
    plan = ride = null; run = vx = vz = wantJump = wantLeap = wet = 0; edge = g.y;
    events.emit("fall", { mirror: g.mirror, x: g.x, z: g.z, hit: clamp(down / 20, 0.25, 1) });
  }
  function comeBack(dt) {
    const T = TUNE.road;
    wet += dt;
    if (!ride && wet >= T.fall) { ride = planRide(road, g); g.mode = "ride"; events.emit("ride", ride); }
    if (!ride) { g.y = edge - 1.5 * (1 - (1 - wet / T.fall) ** 2); return; }
    const u = Math.min(1, (wet - T.fall) / ride.time), x = g.x, z = g.z;
    alongRide(ride, u, g);
    g.y = -1.5 + (1.5 + T.seat) * ease(0, 0.22, wet - T.fall); // it comes up under her
    if (Math.hypot(g.x - x, g.z - z) > 0.01) g.yaw = turn(g.yaw, Math.atan2(x - g.x, z - g.z), 1 - Math.exp(-dt * 9));
    if (u < 1) return;
    const [one, two] = road.mirrors;
    takeOff({ mode: "mirror", mirror: 0 }, { x: one.x, y: one.y, z: one.z }, "hop");
    plan.yaw = Math.atan2(one.x - two.x, one.z - two.z); // she lands looking down the road
  }

  // Where she can go on the road: from a mirror to the ones beside it, from the last one to the garden,
  // and from anywhere else to the first one.
  const offer = [];
  function onRoad(on) {
    offer.length = 0;
    const add = (i, like) => { const s = road.spots[i]; if (s) { s.like = like; offer.push(s); } };
    if (on < 0) add(0, 0.3); else { add(on + 1, 0.6); add(on - 1, -0.3); }
    return offer;
  }

  // On the ground she stays near the trees, so that some branch is always in reach.
  function stayNear(at) {
    let near = null, best = Infinity;
    for (const t of grove.trees) { const d = Math.hypot(t.x - at.x, t.z - at.z); if (d < best) { best = d; near = t; } }
    const over = best - TUNE.ground.stray;
    if (over > 0) { at.x += ((near.x - at.x) / best) * over; at.z += ((near.z - at.z) / best) * over; }
  }

  // On foot she steps onto either end of the road; the other mirrors she walks across like shallow water.
  function stepOn() {
    for (let i = 0; i < road.mirrors.length; i++) {
      const m = road.mirrors[i], off = Math.hypot(g.x - m.x, g.z - m.z);
      if (off > TUNE.road.r) continue;
      if (m.end && off < TUNE.road.r - 0.5) { g.mode = "mirror"; g.mirror = i; }
      g.y = Math.max(g.y, m.y);
    }
  }
  const ashore = () => { p.x = g.x; p.z = g.z; stayNear(p); return Math.hypot(p.x - g.x, p.z - g.z) < 0.01; };

  const jumpTo = (kind) => {
    if (kind === "flip") {
      // The lit branch is chosen from where she would have landed. If that is too far from here, take one that isn't.
      const flat = Math.hypot(aim.x - g.x, aim.z - g.z), dark = () => aim.branch < 0 && aim.mirror < 0;
      if (dark() || !canReach(flat, aim.y - g.y, "air")) look("air", g, plan.branch ?? -1, last);
      if (dark()) Object.assign(aim, plan.to, { branch: plan.branch ?? -1, mirror: plan.mirror ?? -1, t: plan.t ?? 0 });
    }
    if (aim.mirror >= 0 && aim.mirror >= road.mirrors.length) takeOff({ mode: "ground", garden: true }, aim, kind);
    else if (aim.mirror >= 0) takeOff({ mode: "mirror", mirror: aim.mirror }, aim, kind);
    else if (aim.branch >= 0) takeOff({ mode: "branch", branch: aim.branch, tree: grove.branches[aim.branch].tree, t: aim.t }, aim, kind);
    else if (kind === "jump") takeOff({ mode: g.mode, branch: g.branch, tree: g.tree, t: g.t, mirror: g.mirror }, { x: g.x, y: g.y, z: g.z }, kind); // a hop on the spot
  };

  // Light the branch or the mirror she would jump to from `at`. While the camera shows her the road (view.road),
  // that is its first mirror, unless the stick points elsewhere.
  let dirX = 0, dirZ = -1, steers = false;
  function look(from, at, skip, before) {
    pickTarget(grove, at, { from, dirX, dirZ, pitch: ctx.view.pitch, skip, last: before, leave: from === "top" ? g.tree : -1, done: state.watched, mirrors: onRoad(g.mirror), only: g.mirror > 0 || (ctx.view.road && !steers) }, aim);
  }

  return {
    // Where her feet will be in `seconds` if she presses nothing new. Wolves aim with this.
    foresee(seconds, out) {
      if (plan) return seconds < g.landing ? alongJump(plan, Math.min(1, g.air + seconds / plan.time), out) : Object.assign(out, plan.to);
      if (g.mode === "branch" && Math.abs(run) > 0.5) {
        const b = grove.branches[g.branch], { lo, hi } = walkOf(grove, b);
        return pointOn(b, clamp(g.t + (run * seconds) / b.length, lo, hi), out);
      }
      out.x = g.x + vx * seconds; out.y = g.y; out.z = g.z + vz * seconds;
      return out;
    },

    update(dt) {
      const play = state.phase === "play";
      if ((!play && state.phase !== "stolen") || dt <= 0) { aim.branch = aim.tree = aim.mirror = -1; return; }
      if (g.mode !== "air") plan = null; // the test tools may have moved her
      if (g.mode !== "air" && g.mode !== "sink" && g.mode !== "ride") g.safe = false;
      was.x = g.x; was.y = g.y; was.z = g.z;
      since += dt;

      // The stick, turned the way the camera looks.
      const s = Math.sin(ctx.view.yaw), k = Math.cos(ctx.view.yaw), ix = play ? input.move.x : 0, iy = play ? input.move.y : 0;
      const mx = ix * k - iy * s, mz = -ix * s - iy * k, push = Math.min(1, Math.hypot(mx, mz));
      // A jump goes where the stick points, or else where the camera looks.
      steers = push > 0.3;
      if (steers) { dirX = mx / push; dirZ = mz / push; } else { dirX = -s; dirZ = -k; }

      // On the road a press in the air counts only while the mirror after that is lit: a quick double tap must not drown her.
      const dark = plan !== null && road.mirrors[aim.mirror]?.ready === false;
      const pressed = play && input.jump && !g.safe && !plan?.garden && !dark && !(g.mode === "top" && state.watch > 0), left = plan ? (1 - g.air) * plan.time : 0;
      wantJump = pressed ? TUNE.buffer : dark ? 0 : wantJump - dt;
      if (play && input.leap && g.mode !== "top" && !g.leap && !g.safe) {
        const soon = g.mode === "air" && g.glow + 1 / TUNE.glow > 0.99; // full as soon as she lands: wait for it
        if (g.glow > 0.99 || soon) wantLeap = left + 1; else events.emit("notyet");
      } else wantLeap -= dt;

      if (g.mode === "air") {
        if (pressed && !g.flip && !g.leap && left > TUNE.late) jumpTo("flip");
        g.air = Math.min(1, g.air + dt / plan.time);
        alongJump(plan, g.air, g);
        // In a leap she turns to the moon while she floats; the moon hangs toward -z.
        g.yaw = turn(g.yaw, g.leap && g.air > 0.4 ? 0 : plan.yaw, 1 - Math.exp(-dt * (g.leap ? 5 : 16)));
        g.landing = (1 - g.air) * plan.time;
        g.vy = (g.y - was.y) / dt;
        if (g.air >= 1) touchDown();
      } else if (g.mode === "branch") {
        const b = grove.branches[g.branch], { lo, hi } = walkOf(grove, b), dir = along(b, g.t, was.dir ??= {});
        // Across the branch the stick only turns her, so she can aim without walking off.
        const pull = mx * dir.x + mz * dir.z, want = Math.sign(pull) * Math.max(0, Math.abs(pull) - 0.3) / 0.7;
        const fast = TUNE.run.branch * (1 + TUNE.chain.run * g.chain);
        run = toward(run, want * fast, (want ? TUNE.run.start : TUNE.run.stop) * dt);
        const t = g.t + (run * dt) / b.length;
        g.t = clamp(t, lo, hi);
        if (g.t !== t) run = 0;
        pointOn(b, g.t, g);
        if (push > 0.2) g.yaw = turn(g.yaw, Math.atan2(-mx, -mz), 1 - Math.exp(-dt * 14));
      } else if (g.mode === "ground") {
        const step = (push > 0.1 ? TUNE.run.start : TUNE.run.stop) * dt;
        vx = toward(vx, mx * TUNE.run.ground, step); vz = toward(vz, mz * TUNE.run.ground, step);
        g.x += vx * dt; g.z += vz * dt;
        grove.collide(g, 0.35);
        stayNear(g);
        g.y = grove.heightAt(g.x, g.z);
        if (push > 0.1) g.yaw = turn(g.yaw, Math.atan2(-mx, -mz), 1 - Math.exp(-dt * 14));
        if (road.spots.length) stepOn();
      } else if (g.mode === "mirror") {
        const m = road.mirrors[g.mirror], step = (push > 0.1 ? TUNE.run.start : TUNE.run.stop) * dt, rim = TUNE.road.r - 0.3;
        vx = toward(vx, mx * TUNE.run.ground, step); vz = toward(vz, mz * TUNE.run.ground, step);
        g.x += vx * dt; g.z += vz * dt;
        const off = Math.hypot(g.x - m.x, g.z - m.z);
        if (off > rim) {
          // The rim holds her, so nobody leaves a mirror by accident. She only can at the two ends: from the first one on
          // foot, back toward her tree where the lake is shallow, and from the last one she hops into the garden.
          const next = road.spots[g.mirror + 1], dx = next.x - m.x, dz = next.z - m.z, way = (mx * dx + mz * dz) / Math.hypot(dx, dz); // the push along the road, 1: on, -1: back
          if (g.mirror === 0 && way < -0.5 && ashore()) { g.mode = "ground"; g.mirror = -1; }
          else { g.x = m.x + ((g.x - m.x) / off) * rim; g.z = m.z + ((g.z - m.z) / off) * rim; }
          if (g.mirror === road.mirrors.length - 1 && way > 0.5) wantJump = TUNE.buffer;
        }
        g.y = m.y;
        if (push > 0.1) g.yaw = turn(g.yaw, Math.atan2(-mx, -mz), 1 - Math.exp(-dt * 14));
        if (g.mode === "mirror" && !m.holds) fallIn(4);
      } else if (g.mode === "sink" || g.mode === "ride") comeBack(dt);
      else if (state.watch > 0 || push < 0.2) g.yaw = turn(g.yaw, 0, 1 - Math.exp(-dt * 4)); // at a treetop: the moon
      else g.yaw = turn(g.yaw, Math.atan2(-mx, -mz), 1 - Math.exp(-dt * 10));

      g.speed = Math.hypot(g.x - was.x, g.z - was.z) / dt;
      if (g.mode !== "air") {
        g.vy = 0;
        if (since > TUNE.chain.wait) g.chain = Math.max(0, g.chain - TUNE.chain.fade * dt);
      }
      if (!play || g.safe) { aim.branch = aim.tree = aim.mirror = -1; return; }

      // The next place lights up early: in the air it is chosen from where she will land.
      if (g.leap) aim.branch = aim.mirror = -1;
      else if (plan) look(g.mirror < 0 ? "branch" : "mirror", plan.to, plan.branch, last);
      else look(g.mode, g, g.branch, last);
      aim.tree = g.leap || g.mode === "top" ? -1 : pickPeak(grove, g, plan ? plan.tree : g.tree, dirX, dirZ, state.watched);

      // Whoever jumps from branch to branch for long and never goes up is taken there by the next jump.
      // No branch is lit then, because she doesn't go there. With a wolf on its way a jump stays a jump: it has to be quick.
      const up = g.mode === "branch" && g.branches >= TUNE.leap.auto && g.glow > 0.99 && aim.mirror < 0 && aim.tree >= 0
        && !state.watched.has(aim.tree) && !state.wolves.some((w) => w.mode === "aim" || w.mode === "dive");
      if (up !== rises) events.emit("rises", (rises = up));
      if (up) aim.branch = -1;
      const auto = up && wantLeap <= 0 && wantJump > 0;
      if ((wantLeap > 0 || auto) && g.glow > 0.99 && aim.tree >= 0) takeOff({ mode: "top", tree: aim.tree }, grove.trees[aim.tree], "leap", auto);
      else if (g.mode === "top" && since < TUNE.moon.settle) wantJump = 0;
      else if (wantJump > 0 && g.mode !== "air") jumpTo("jump");
    },
  };
}
