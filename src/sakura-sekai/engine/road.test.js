import test from "node:test";
import assert from "node:assert/strict";
import { makeGrove } from "./grove.js";
import { canReach, pickTarget, planJump, roomOn, spotsOf } from "./jump.js";
import { createPlayer } from "./player.js";
import { alongRide, createRoad, mirrorAt, pickRoad, planRide, roadsFrom } from "./road.js";
import { createRules } from "./rules.js";
import { TUNE } from "./tune.js";

const T = TUNE.road, grove = makeGrove(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), DT = 1 / 60;

// The game without pictures: the road, her and the rules, with someone at the controls.
function play() {
  const handlers = {}, input = { move: { x: 0, y: 0 }, jump: false, leap: false }, log = [];
  const events = { on: (n, f) => (handlers[n] ??= []).push(f), emit: (n, d) => { log.push(n); handlers[n]?.forEach((f) => f(d)); } };
  const state = {
    phase: "title", time: 0, moons: 0, best: 0, watch: 0, rest: 0, watched: new Set(),
    girl: {}, aim: { branch: -1, t: 0, x: 0, y: 0, z: 0 }, wolves: [],
  };
  const ctx = { grove, events, view: { yaw: 0, pitch: 0 }, input, state }, modules = [createRoad(ctx), createPlayer(ctx), createRules(ctx)];
  const g = state.girl, game = { ctx, state, g, input, log, road: state.road };
  game.step = (seconds = DT) => { for (let s = 0; s < seconds - 1e-9; s += DT) { state.time += DT; for (const m of modules) m.update(DT); input.jump = input.leap = false; } };
  game.face = (p) => { ctx.view.yaw = Math.atan2(-(p.x - g.x), -(p.z - g.z)); ctx.view.pitch = g.mode === "top" ? -0.5 : -0.2; };
  // Sits her on a treetop and catches the moon from there.
  game.moon = (tree) => {
    if (state.phase !== "play") events.emit("begin");
    Object.assign(g, grove.trees[tree].crown, { mode: "top", tree, branch: -1, mirror: -1, air: 0, leap: false });
    events.emit("land", { mode: "top" });
    for (let t = 0; t < 9 && !state.road.on; t += DT) { input.jump = state.ring.on && state.ring.match > 0.5; game.step(); }
    assert.ok(state.road.on, `no road at tree ${tree}`);
  };
  // Down from the tree and onto the first mirror.
  game.board = () => {
    for (let t = 0; t < 30 && g.mirror !== 0; t += DT) {
      game.face(state.road.mirrors[0]);
      input.jump = g.mode !== "air" && (state.aim.mirror === 0 || g.mode === "top");
      game.step();
    }
    while (g.mode === "air") game.step();
    assert.equal(g.mode, "mirror");
    assert.equal(g.mirror, 0);
  };
  // Jumps on as soon as the next mirror is lit, as far as mirror `to`.
  game.cross = (to = 99) => {
    for (let t = 0; t < 40 && g.mode !== "ground" && g.mirror < to; t += DT) {
      if (g.mode === "mirror") {
        const next = state.road.mirrors[g.mirror + 1];
        game.face(next ?? state.road.garden);
        input.jump = (!next || next.ready) && state.road.age > 0;
      }
      game.step();
    }
    while (g.mode === "air") game.step();
  };
  return game;
}

test("from every treetop a road of twelve mirrors leads over open water to a garden", () => {
  for (const tree of grove.trees) for (const road of roadsFrom(grove, tree.id)) {
    const { mirrors, garden } = road, name = `road from ${tree.id} to ${road.to}`, gap = flat(mirrors[0], mirrors[1]);
    assert.equal(mirrors.length, 12, name);
    for (let i = 1; i < mirrors.length; i++) assert.ok(Math.abs(flat(mirrors[i - 1], mirrors[i]) - gap) < 0.01, `${name}: uneven`);
    assert.ok(gap > 2 * T.r + 1.5 && gap < TUNE.jump.flat, `${name}: ${gap} m from one mirror to the next`);
    for (const m of mirrors) for (let a = 0; a < 6.28; a += 0.2) assert.ok(grove.bedAt(m.x + Math.cos(a) * T.r, m.z + Math.sin(a) * T.r) < -0.1, `${name}: a mirror lies on land`);
    assert.ok(canReach(flat(mirrors[0], tree.crown), -tree.crown.y, "first"), `${name}: she can't get onto it from the treetop`);
    assert.ok(flat(mirrors.at(-1), garden) < TUNE.jump.flat && garden.y > 0.1, `${name}: no grass to land on`);
    assert.deepEqual(grove.collide({ ...garden }, 0.35), garden, `${name}: something stands where she lands`);
    assert.ok(spotsOf(grove).some((s) => canReach(flat(garden, s), s.y - garden.y, "ground")), `${name}: no branch from the garden`);
  }
  for (const tree of grove.trees) {
    assert.ok(roadsFrom(grove, tree.id).length > 1, `tree ${tree.id} has no choice of roads`);
    assert.ok(pickRoad(grove, tree.id, new Set(grove.trees.map((t) => t.id))), `tree ${tree.id} has none when all are watched`);
  }
});

test("from anywhere on her tree the first mirror is at most three jumps away, and no trunk is in the way", () => {
  for (const tree of grove.trees) {
    const { x, z } = pickRoad(grove, tree.id, new Set()).mirrors[0], mirror = { mirror: 0, x, y: T.top, z, t: 0, like: 0.3 };
    for (const spot of spotsOf(grove).filter((s) => s.tree === tree.id)) {
      const aim = { branch: -1, mirror: -1, t: 0 };
      let at = spot, branch = spot.branch, last = -1, jumps = 0;
      while (aim.mirror !== 0 && jumps++ < 3) { // she looks at it and jumps
        const d = flat(mirror, at);
        if (jumps > 1) { last = branch; branch = aim.branch; }
        pickTarget(grove, at, { dirX: (x - at.x) / d, dirZ: (z - at.z) / d, pitch: -0.4, skip: branch, last, mirrors: [mirror] }, aim);
        if (aim.mirror === 0) assert.ok(roomOn(planJump(grove, at, mirror), grove.trees) > 0.3, `tree ${tree.id}, branch ${branch}: a trunk is in the way`);
        at = { x: aim.x, y: aim.y, z: aim.z };
      }
      assert.equal(aim.mirror, 0, `tree ${tree.id}, branch ${spot.branch}: she doesn't get onto the road`);
    }
  }
});

test("whoever follows the roads keeps coming to trees that still count", () => {
  for (const tree of grove.trees) {
    const watched = new Set();
    for (let at = tree.id; !watched.has(at); at = pickRoad(grove, at, watched).to) watched.add(at);
    assert.ok(watched.size >= (tree.id === 15 ? 12 : 6), `from tree ${tree.id} a road leads back after ${watched.size} moons`); // 15 is the one she starts beside
  }
});

test("the mirrors come up together, dip one after the other, and the two ends never move", () => {
  const n = T.mirrors, still = { down: 0, warn: 0, holds: true, ready: true };
  for (const beat of T.next) for (let i = 0; i < n; i++) {
    const at = (i, t) => mirrorAt(i, n, t, beat);
    assert.deepEqual(at(i, 0), still);
    if (i === 0 || i === n - 1) { for (let t = 0; t < 30; t += 0.05) assert.deepEqual(at(i, t), still); continue; }
    let shimmer = 0, wet = 0;
    for (let t = T.first + T.cycle; t < T.first + 2 * T.cycle; t += 0.01) {
      const m = at(i, t), next = at(i + 1, t + beat);
      if (m.warn > 0.5 && m.holds) shimmer += 0.01;
      if (!m.holds) wet += 0.01;
      if (i < n - 2) assert.ok(Math.abs(m.down - next.down) < 1e-6, "the rhythm is not even");
      if (m.holds && !at(i, t + 0.02).holds) assert.ok(m.warn > 0.9 || at(i, t - T.kind - 0.03).warn > 0.9, "it goes under without a warning");
    }
    assert.ok(shimmer > 0.4, `mirror ${i} shimmers ${shimmer} s`);
    assert.ok(wet > 1 && wet < 1.5, `mirror ${i} is gone for ${wet} s`);
  }
});

test("a jump to a mirror that is lit always lands, and whoever lands on one that is has most of a second to jump on", () => {
  const n = T.mirrors;
  for (const beat of T.next) for (let i = 1; i < n - 1; i++) for (let t = 0; t < T.cycle * 3; t += 0.05) {
    if (!mirrorAt(i, n, t, beat).ready) continue;
    for (const flight of [0.4, 0.48, 0.64]) {
      assert.ok(mirrorAt(i, n, t + flight, beat).holds, `mirror ${i} at ${t.toFixed(2)} s: lit, but gone when she gets there`);
      let window = 0;
      for (let p = t; mirrorAt(i, n, p, beat).holds && p < t + T.cycle; p += 0.02) if (mirrorAt(i + 1, n, p + flight, beat).holds) window += 0.02;
      assert.ok(window > (i === 1 ? 1 : 0.65), `beat ${beat}, mirror ${i} at ${t.toFixed(2)} s: only ${window.toFixed(2)} s`);
    }
  }
});

test("whenever she steps onto the road, whoever keeps to the beat gets across dry", () => {
  const n = T.mirrors, flight = 0.55;
  for (const beat of T.next) for (let start = 1.4; start < T.first + 2 * T.cycle; start += 0.05) {
    for (let t = start, i = 0; i < n - 1; t += flight, i++) {
      if (!mirrorAt(i, n, t, beat).holds) assert.fail(`beat ${beat}, on the road after ${start.toFixed(2)} s: mirror ${i + 1} is gone when she gets there`);
      for (let stay = 0; stay < beat - flight || !mirrorAt(i + 1, n, t, beat).ready; stay += 0.01, t += 0.01)
        if (!mirrorAt(i, n, t, beat).holds) assert.fail(`beat ${beat}, on the road after ${start.toFixed(2)} s: mirror ${i + 1} dips ${stay.toFixed(2)} s after she landed`);
    }
  }
});

test("there is no road before the moon is caught, and then all of it at once", () => {
  const game = play(), { road, state } = game;
  state.phase = "title"; game.ctx.events.emit("begin");
  game.step(2);
  assert.ok(!road.on && !road.spots.length);
  game.moon(15);
  assert.ok(road.age < 0 && !game.log.includes("road"), "they come up with the catch already");
  while (road.age < 0) game.step();
  assert.equal(game.log.filter((e) => e === "road").length, 1);
  assert.equal(road.mirrors.length, 12);
  for (const m of road.mirrors) assert.ok(m.holds && m.down === 0);
  game.ctx.events.emit("title");
  assert.ok(!road.on && !road.mirrors.length, "the road is still there after the run");
});

test("whoever jumps soon after the catch has the road there at once and lands on its first mirror", () => {
  for (const tree of grove.trees) for (const wait of [TUNE.moon.settle + DT, 2.5]) {
    const game = play(), { g, road } = game;
    game.moon(tree.id);
    game.ctx.view.road = true; game.ctx.view.yaw = 2; // the camera shows her the road, so it doesn't look where she would
    for (let t = 0; t < 0.3; t += DT) { game.input.jump = true; game.step(); } // a tap too many
    assert.equal(g.mode, "top", `tree ${tree.id}: a double tap throws her off`);
    game.step(wait - 0.3);
    assert.equal(road.age < 0, wait < T.wait, `tree ${tree.id}`);
    game.input.jump = true; game.step();
    assert.ok(g.mode === "air" && road.age >= 0, `tree ${tree.id}: she jumps toward a road that isn't there`);
    while (g.mode === "air") game.step();
    assert.deepEqual([g.mode, g.mirror], ["mirror", 0], `tree ${tree.id}`);
  }
});

test("every road can be crossed from the treetop to the garden, and from there she goes where she likes", () => {
  for (const tree of grove.trees) {
    const game = play(), { g, road, state, input } = game;
    game.moon(tree.id);
    while (road.age < 0) game.step();
    game.board();
    const start = state.time;
    game.cross();
    assert.ok(!game.log.includes("fall"), `fell in on the road from ${tree.id}`);
    assert.equal(g.mode, "ground", `road from ${tree.id}`);
    assert.ok(grove.heightAt(g.x, g.z) > 0.1, "she is not on the grass");
    assert.ok(state.time - start < 16, `it took ${state.time - start} s`);
    // She keeps her feet on the ground until she wants to go: nothing throws her into the tree.
    game.step(1);
    assert.equal(g.mode, "ground");
    const x = g.x, z = g.z;
    input.move.y = 1; game.ctx.view.yaw += 1.6; game.step(0.5); input.move.y = 0;
    assert.ok(Math.hypot(g.x - x, g.z - z) > 1, "she can't walk about");
    game.face(grove.trees[road.to]); game.step();
    input.jump = true; game.step(); while (g.mode === "air") game.step();
    assert.equal(g.mode, "branch");
  }
});

test("the rim holds her: on foot she only gets back from the first mirror, and from the last one into the garden", () => {
  let back = 0;
  for (const tree of grove.trees) for (const turn of [-0.7, 0, 0.7]) {
    const game = play(), { g, road, state, input, ctx } = game, name = `road from ${tree.id}`;
    const push = (angle, seconds = 0.6) => { const m = road.mirrors[g.mirror], next = road.spots[g.mirror + 1]; ctx.view.yaw = Math.atan2(m.x - next.x, m.z - next.z) + angle; input.move.y = 1; game.step(seconds); input.move.y = 0; };
    game.moon(tree.id); while (road.age < 0) game.step();
    game.board();
    for (const angle of [0, 0.8, 1.6, -0.8, -1.6]) { push(angle); game.step(0.3); assert.deepEqual([g.mode, g.mirror], ["mirror", 0], `${name}: she slides off the first one`); }
    game.cross(11);
    for (const angle of [1.9, 3, -1.9]) { push(angle); game.step(0.3); assert.deepEqual([g.mode, g.mirror], ["mirror", 11], `${name}: she slides off the last one`); }
    push(turn); while (g.mode === "air") game.step();
    assert.equal(g.mode, "ground", `${name}: the stick alone doesn't take her into the garden`);
    assert.ok(flat(g, road.garden) < 0.5 && !game.log.includes("fall"), name);
    game.step(5); assert.ok(state.rest > 1, `${name}: no peace in the garden`);
    // and from the first one back, if the lake is shallow there
    const other = play(); other.moon(tree.id); while (other.road.age < 0) other.step();
    other.board();
    const [one, two] = other.road.mirrors; other.ctx.view.yaw = Math.atan2(two.x - one.x, two.z - one.z); other.input.move.y = 1; other.step(0.6);
    if (other.g.mode === "ground") back++; else assert.deepEqual([other.g.mode, other.g.mirror], ["mirror", 0], name);
  }
  assert.ok(back > 20, `back on foot from ${back} of 60`);
});

test("mashing jump still lands her in the garden first", () => {
  const game = play(), { g, road, input } = game;
  game.moon(12); while (road.age < 0) game.step();
  game.board(); game.cross(road.mirrors.length - 1);
  assert.equal(g.mirror, road.mirrors.length - 1);
  game.face(road.garden); game.step();
  const seen = game.log.length;
  for (let t = 0; t < 1.5 && g.mode !== "ground"; t += DT) { input.jump = true; game.step(); }
  assert.equal(g.mode, "ground");
  assert.equal(game.log.slice(seen).filter((e) => e === "jump").length, 1);
});

test("a fall on any mirror brings the goldfish, and she stands on the first one again", () => {
  for (const tree of [15, 8, 0]) for (let at = 1; at < T.mirrors - 1; at++) {
    const game = play(), { g, road, input, state } = game, name = `mirror ${at + 1} of the road from ${tree}`;
    game.moon(tree); while (road.age < 0) game.step();
    game.board(); game.cross(at);
    assert.equal(g.mirror, at, name);
    while (g.mode === "mirror") game.step(); // she stays too long
    assert.equal(g.mode, "sink", name);
    const start = state.time, moons = state.moons;
    while (g.safe) { input.jump = input.leap = true; input.move.x = 1; game.step(); assert.ok(state.time - start < 3, `${name}: the way back takes too long`); }
    input.move.x = 0;
    assert.ok(state.time - start > 1.4 && state.time - start < 2.6, `${name}: ${state.time - start} s`);
    assert.deepEqual([g.mode, g.mirror], ["mirror", 0], name);
    assert.ok(flat(g, road.mirrors[0]) < 0.01 && g.y > 0, name);
    assert.ok(state.moons === moons && road.on && state.rest > 0, `${name}: the moon, the road or the quiet is gone`);
    game.step(0.5);
    assert.equal(g.mirror, 0, `${name}: what she pressed on the way counts afterwards`);
    input.move.x = 1; game.step(0.1); input.move.x = 0;
    assert.ok(flat(g, road.mirrors[0]) > 0.1, `${name}: the stick is dead`);
    game.cross();
    assert.equal(g.mode, "ground", `${name}: she can't try again`);
  }
});

test("jumping onto a mirror that is under is a fall too", () => {
  const game = play(), { g, road, input } = game;
  game.moon(15); while (road.age < 0) game.step();
  game.board();
  for (let i = 0; i < 600 && !(road.mirrors[1].down === 1 && !mirrorAt(1, 12, road.age + 0.7, road.beat).holds); i++) game.step();
  game.face(road.mirrors[1]); game.step();
  input.jump = true; game.step();
  while (g.mode === "air") game.step();
  assert.equal(g.mode, "sink");
});

test("falling in again and again is the same every time", () => {
  const game = play(), { g, road, state } = game, times = [];
  game.moon(15); while (road.age < 0) game.step();
  game.board();
  for (let n = 0; n < 12; n++) {
    game.cross(3);
    while (g.mode === "mirror") game.step();
    const start = state.time;
    while (g.safe) game.step();
    times.push(state.time - start);
    assert.deepEqual([g.mode, g.mirror, g.glow, state.moons, road.on], ["mirror", 0, 0, 1, true]);
  }
  for (const t of times) assert.ok(Math.abs(t - times[0]) < 0.05, `${times}`);
  game.cross();
  assert.equal(g.mode, "ground");
});

test("the goldfish has water under it and starts where she fell", () => {
  for (const tree of grove.trees) for (const road of roadsFrom(grove, tree.id).slice(0, 4)) for (let i = 1; i < T.mirrors - 1; i++) {
    const m = road.mirrors[i], from = { x: m.x + 0.8, z: m.z - 0.7 }, ride = planRide(road, from), p = {};
    assert.ok(flat(alongRide(ride, 0, p), from) < 1e-6);
    for (let u = 0; u <= 1; u += 0.02) { alongRide(ride, u, p); assert.ok(grove.bedAt(p.x, p.z) < 0, `road from ${tree.id} to ${road.to}: over land`); }
    assert.ok(Math.abs(flat(alongRide(ride, 1, p), road.mirrors[0]) - T.beside) < 0.01);
  }
});

test("whoever taps twice by habit gets across too: in the air a press counts only while the mirror after that is lit", () => {
  for (const tree of grove.trees) for (const again of [0.1, 0.2, 0.3, 0.4, 0.5]) {
    const game = play(), { g, road, input } = game, name = `road from ${tree.id}, second tap after ${again} s`;
    game.moon(tree.id); while (road.age < 0) game.step();
    if (tree.id % 2) road.beat = T.next.at(-1); // a late road
    game.board();
    for (let t = 0, tap = -1; t < 40 && g.mode !== "ground"; t += DT, tap -= DT) {
      const next = road.mirrors[g.mirror + 1];
      if (g.mode === "mirror") { game.face(next ?? road.garden); if (next?.ready !== false) { input.jump = true; tap = again; } }
      if (g.mode === "air" && tap > 0 && tap <= DT) input.jump = true;
      game.step();
    }
    assert.ok(!game.log.includes("fall"), `${name}: fell in`);
    assert.equal(g.mode, "ground", name);
  }
});

test("no wolf comes while the road is shown, on the road and in its garden, however long she takes", () => {
  const game = play(), { g, road, state, ctx, input } = game, head = (moons) => TUNE.rest[moons - 1], calm = (where) => assert.ok(state.rest > head(1) - 0.1, `${where}: ${state.rest}`);
  game.moon(15);
  ctx.view.road = true; game.step(5); calm("the camera shows the road");
  ctx.view.road = false; game.step(head(1) + 0.1);
  assert.equal(state.rest, 0, "a treetop is no place to hide");
  game.board(); game.step(5); calm("on the first mirror");
  game.cross(2); calm("on the third one");
  while (g.mode === "mirror") game.step();
  while (g.safe) { game.step(); calm("in the water and on the goldfish"); }
  game.step(5); calm("back on the first one");
  game.cross(); assert.equal(g.mode, "ground");
  game.step(8); calm("in the garden");
  input.move.y = 1; ctx.view.yaw += 1.6; game.step(0.5); input.move.y = 0; game.step(3); calm("walking about in it");
  game.face(grove.trees[road.to]); game.step(); input.jump = true; game.step(); while (g.mode === "air") game.step();
  assert.equal(g.mode, "branch");
  game.step(head(1)); assert.equal(state.rest, 0, "a branch is no place to hide either");
  // A new run starts like every other one, even if the last one ended while the road was shown.
  ctx.view.road = true; ctx.events.emit("begin"); game.step();
  assert.equal(state.rest, 0);
});
