// Moves Mio: running along branches and on the ground, jumping, a second jump
// in mid-air, and the leap to a treetop. Draws nothing. Writes state.girl and
// state.aim. The rules in one place:
//   a jump goes to the lit branch (state.aim) and always lands
//   in the air, jump again: once per flight, straight on to the lit branch
//   the leap needs a full stone (girl.glow, filled in rules.js)
//   at a treetop a jump is a hop on the spot; with the stick held it goes to the lit branch
import { pointOn } from "./grove.js";
import { alongJump, canReach, pickPeak, pickTarget, planJump, planLeap, walkOf } from "./jump.js";
import { TUNE } from "./tune.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const turn = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export function createPlayer(ctx) {
  const { state, grove, input, events } = ctx;
  const g = state.girl, aim = state.aim, was = {}, p = {}, q = {};
  let plan = null;           // the jump she is in
  let run = 0;               // speed along the branch, + toward the tip
  let vx = 0, vz = 0;        // speed on the ground
  let since = 9;             // seconds since she landed
  let last = -1;             // the branch she came from
  let wantJump = 0, wantLeap = 0;

  function place({ x, z, yaw }) {
    plan = null; run = vx = vz = wantJump = wantLeap = 0; since = 9; last = -1;
    Object.assign(g, {
      x, z, y: grove.heightAt(x, z), yaw, mode: "ground", branch: -1, tree: -1, t: 0, speed: 0, vy: 0, air: 0, landing: 0,
      leap: false, flip: false, hop: false, chain: 0, glow: 0, jumps: 0, necklace: true,
    });
    aim.branch = aim.tree = -1;
  }
  events.on("reset", () => place(grove.spawn));
  place(grove.spawn);

  // Which way a branch runs where she stands. Branches bend, so ask at two points.
  function along(b, t, out) {
    pointOn(b, Math.max(0, t - 0.04), p); pointOn(b, Math.min(1, t + 0.04), q);
    const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1;
    out.x = dx / d; out.z = dz / d;
    return out;
  }

  function takeOff(next, to, kind) {
    const jumpedOn = since <= TUNE.chain.wait && g.mode !== "air";
    if (jumpedOn && kind === "jump") g.chain = Math.min(1, g.chain + TUNE.chain.step);
    if (g.mode === "branch") last = g.branch;
    plan = Object.assign(kind === "leap" ? planLeap(g, to) : planJump(grove, g, to, g.chain), next);
    plan.yaw = plan.flat > 0.4 ? Math.atan2(-(plan.to.x - g.x), -(plan.to.z - g.z)) : g.yaw;
    g.mode = "air"; g.air = 0; g.landing = plan.time; g.leap = kind === "leap"; g.flip = kind === "flip";
    g.hop = false; g.branch = -1; g.tree = -1; g.jumps++; wantJump = wantLeap = 0; run = vx = vz = 0;
    events.emit("jump", { leap: g.leap, flip: g.flip, chain: g.chain, x: g.x, y: g.y, z: g.z });
  }

  // Straight up and down again, and she floats until a wolf that is after her has passed below. She still counts as being at the treetop.
  function hop() {
    const { up, float } = TUNE.hop, least = Math.sqrt((8 * up) / TUNE.jump.gravity), from = { x: g.x, y: g.y, z: g.z }, W = TUNE.wolves;
    let time = least;
    for (const w of state.wolves) if (w.mode === "aim" || w.mode === "dive") time = Math.max(time, ((w.mode === "aim" ? W.warn - w.time : 0) + Math.hypot(w.x - g.x, w.y - g.y - 1, w.z - g.z) / W.diveSpeed + 0.1) / 0.86);
    time = Math.min(time, float); g.floor = g.y;
    plan = { from, to: { ...from }, time, up, flat: 0, rise: 4 * up, fall: 4 * up, hang: 2 + (2.4 * (time - least)) / (float - least), mode: "top", tree: g.tree, t: 0, yaw: g.yaw };
    g.mode = "air"; g.air = 0; g.landing = plan.time; g.hop = true; g.leap = g.flip = false; g.jumps++; wantJump = 0;
    events.emit("jump", { leap: false, flip: false, hop: true, chain: g.chain, x: g.x, y: g.y, z: g.z });
  }
  // A press that came too early for the moon is still a jump.
  events.on("miss", ({ kind }) => { if (kind === "early" && g.mode === "top") hop(); });

  function touchDown() {
    const { mode, branch = -1, tree = -1, t = 0 } = plan, down = plan.leap ? 6 : (2 * plan.fall - plan.rise) / plan.time;
    if (mode === "branch") { // she keeps some of her speed and lands running
      along(grove.branches[branch], t, p);
      const flat = (plan.flat / plan.time) * 0.5, d = plan.flat || 1;
      run = clamp((((plan.to.x - plan.from.x) * p.x + (plan.to.z - plan.from.z) * p.z) / d) * flat, -TUNE.run.branch, TUNE.run.branch);
    }
    const hopped = g.hop;
    Object.assign(g, { mode, branch, tree, t, air: 0, landing: 0, leap: false, flip: false, hop: false });
    if (mode === "top") { g.chain = 0; last = -1; if (!hopped) wantJump = 0; }
    plan = null; since = hopped ? 9 : 0;
    events.emit("land", { mode, hop: hopped, x: g.x, y: g.y, z: g.z, hit: clamp((down - 5) / 17, 0, 1) });
  }

  // On the ground she stays near the trees, so that some branch is always in reach.
  function stayNear(at) {
    let near = null, best = Infinity;
    for (const t of grove.trees) { const d = Math.hypot(t.x - at.x, t.z - at.z); if (d < best) { best = d; near = t; } }
    const over = best - TUNE.ground.stray;
    if (over > 0) { at.x += ((near.x - at.x) / best) * over; at.z += ((near.z - at.z) / best) * over; }
  }

  const jumpTo = (kind) => {
    if (kind === "flip") {
      // The lit branch is chosen from where she would have landed. If that is too far from here, take one that isn't.
      const flat = Math.hypot(aim.x - g.x, aim.z - g.z);
      if (aim.branch < 0 || !canReach(flat, aim.y - g.y, "air")) look("air", g, plan.branch ?? -1, last);
      if (aim.branch < 0) Object.assign(aim, plan.to, { branch: plan.branch ?? -1, t: plan.t ?? 0 });
    }
    if (aim.branch >= 0) takeOff({ mode: "branch", branch: aim.branch, tree: grove.branches[aim.branch].tree, t: aim.t }, aim, kind);
    else if (kind === "jump") takeOff({ mode: g.mode, branch: g.branch, tree: g.tree, t: g.t }, { x: g.x, y: g.y, z: g.z }, kind); // a hop on the spot
  };

  // Light the branch she would jump to from `at`.
  let dirX = 0, dirZ = -1;
  function look(from, at, skip, before) {
    pickTarget(grove, at, { from, dirX, dirZ, pitch: ctx.view.pitch, skip, last: before, leave: from === "top" || g.hop ? g.tree : -1, done: state.watched }, aim);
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
      if ((!play && state.phase !== "stolen") || dt <= 0) { aim.branch = aim.tree = -1; return; }
      if (g.mode !== "air") { plan = null; g.hop = false; } // the test tools may have moved her
      was.x = g.x; was.y = g.y; was.z = g.z;
      since += dt;

      // The stick, turned the way the camera looks.
      const s = Math.sin(ctx.view.yaw), k = Math.cos(ctx.view.yaw), ix = play ? input.move.x : 0, iy = play ? input.move.y : 0;
      const mx = ix * k - iy * s, mz = -ix * s - iy * k, push = Math.min(1, Math.hypot(mx, mz));
      // A jump goes where the stick points, or else where the camera looks.
      if (push > 0.3) { dirX = mx / push; dirZ = mz / push; } else { dirX = -s; dirZ = -k; }

      const up = g.mode === "top" || g.hop, forMoon = up && state.watch > 0 && state.ring?.open, away = push > 0.3 && !state.watch;
      const pressed = play && input.jump && !forMoon, left = plan ? (1 - g.air) * plan.time : 0;
      wantJump = pressed ? TUNE.buffer : wantJump - dt;
      if (play && input.leap && !up && !g.leap) {
        const soon = g.mode === "air" && g.glow + 1 / TUNE.glow > 0.99; // full as soon as she lands: wait for it
        if (g.glow > 0.99 || soon) wantLeap = 9; else events.emit("notyet");
      } else wantLeap -= dt;

      if (g.mode === "air") {
        if (pressed && !g.flip && !g.leap && (!g.hop || away) && left > TUNE.late) jumpTo("flip");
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
      } else if (state.watch > 0 || push < 0.2) g.yaw = turn(g.yaw, 0, 1 - Math.exp(-dt * 4)); // at a treetop: the moon
      else g.yaw = turn(g.yaw, Math.atan2(-mx, -mz), 1 - Math.exp(-dt * 10));

      g.speed = Math.hypot(g.x - was.x, g.z - was.z) / dt;
      if (g.mode !== "air") {
        g.vy = 0;
        if (since > TUNE.chain.wait) g.chain = Math.max(0, g.chain - TUNE.chain.fade * dt);
      }
      if (!play) { aim.branch = aim.tree = -1; return; }

      // The next branch lights up early: in the air it is chosen from where she will land.
      if (g.leap) aim.branch = -1;
      else if (plan) look(g.hop ? "top" : "branch", plan.to, plan.branch, last);
      else look(g.mode, g, g.branch, last);
      aim.tree = g.leap || g.hop || g.mode === "top" ? -1 : pickPeak(grove, g, plan ? plan.tree : g.tree, dirX, dirZ, state.watched);

      if (wantLeap > 0 && g.glow > 0.99 && aim.tree >= 0) takeOff({ mode: "top", tree: aim.tree }, grove.trees[aim.tree], "leap");
      else if (g.mode === "top" && since < TUNE.moon.settle) wantJump = 0;
      else if (wantJump > 0 && g.mode === "top" && !away) hop();
      else if (wantJump > 0 && g.mode !== "air") jumpTo("jump");
    },
  };
}
