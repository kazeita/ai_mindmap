import test from "node:test";
import assert from "node:assert/strict";
import { makeGrove } from "./grove.js";
import { createPlayer } from "./player.js";
import { createRules } from "./rules.js";

// Someone who only looks at the nearest new tree and jumps must get to every
// treetop. Some plantings have a spot where that goes round in circles.
test("heading for the nearest new tree never ends in a circle", () => {
  const handlers = {}, grove = makeGrove(), input = { move: { x: 0, y: 0 }, jump: false, leap: false };
  const events = { on: (n, f) => (handlers[n] ??= []).push(f), emit: (n, d) => handlers[n]?.forEach((f) => f(d)) };
  const state = {
    phase: "title", time: 0, moons: 0, best: 0, watch: 0, rest: 0, watched: new Set(),
    girl: {}, aim: { branch: -1, t: 0, x: 0, y: 0, z: 0 }, wolves: [],
  };
  const ctx = { grove, events, view: { yaw: 0, pitch: 0 }, input, state }, g = state.girl;
  const player = createPlayer(ctx), rules = createRules(ctx), seen = new Set(), dt = 1 / 30;
  events.emit("begin");
  for (let t = 0, wait = 0.5; t < 600 && seen.size < grove.trees.length; t += dt) {
    let goal = grove.trees[0], near = Infinity;
    for (const tree of grove.trees) {
      const d = Math.hypot(tree.x - g.x, tree.z - g.z);
      if (!seen.has(tree.id) && d < near) { near = d; goal = tree; }
    }
    input.jump = state.ring.on && state.ring.match > 0.4;
    input.leap = false;
    ctx.view.yaw = Math.atan2(-(goal.x - g.x), -(goal.z - g.z));
    ctx.view.pitch = g.mode === "top" ? -0.5 : 0.05;
    input.move.y = g.mode === "ground" ? 1 : 0;
    if (g.mode !== "air" && !(g.mode === "top" && state.watch > 0) && (wait -= dt) <= 0) {
      if (g.glow > 0.99 && (g.tree === goal.id || near < 6)) input.leap = true; else input.jump = true;
      wait = 0.35;
    }
    player.update(dt); rules.update(dt);
    for (const id of state.watched) seen.add(id);
  }
  assert.equal(seen.size, grove.trees.length, `stopped after ${seen.size} treetops`);
});

// Her, the rules and someone at the controls, on a branch of the first tree she climbs.
function start() {
  const handlers = {}, log = [], grove = makeGrove(), input = { move: { x: 0, y: 0 }, jump: false, leap: false }, dt = 1 / 60;
  const events = { on: (n, f) => (handlers[n] ??= []).push(f), emit: (n, d) => { log.push([n, d]); handlers[n]?.forEach((f) => f(d)); } };
  const state = { phase: "title", time: 0, moons: 0, best: 0, watch: 0, rest: 0, watched: new Set(), girl: {}, aim: { branch: -1, tree: -1, t: 0, x: 0, y: 0, z: 0 }, wolves: [] };
  const ctx = { grove, events, view: { yaw: 0, pitch: 0.05 }, input, state }, modules = [createPlayer(ctx), createRules(ctx)], g = state.girl;
  const step = (seconds = dt) => { for (let s = 0; s < seconds - 1e-9; s += dt) { modules.forEach((m) => m.update(dt)); input.jump = input.leap = false; } };
  const jump = () => { input.jump = true; step(); while (g.mode === "air") step(); step(0.5); };
  events.emit("begin"); step();
  return { state, g, log, step, jump, input, grove };
}

test("after twenty branches without a treetop the next jump goes up by itself, once", () => {
  const { state, g, log, jump, grove } = start(), leaps = () => log.filter(([n, d]) => n === "jump" && d.leap);
  for (let i = 0; i < 20; i++) { jump(); assert.equal(g.mode, "branch", `jump ${i + 1}`); }
  assert.equal(leaps().length, 0);
  assert.deepEqual(log.filter(([n]) => n === "rises").map(([, up]) => up), [true]); assert.equal(state.aim.branch, -1);
  for (const mode of ["aim", "dive"]) { // a wolf is coming: she needs a quick jump
    state.wolves[0] = { id: 1, mode, x: 99, y: 99, z: 99, speed: 1 }; jump();
    assert.equal(g.mode, "branch", mode);
  }
  state.wolves.length = 0; jump();
  assert.equal(g.mode, "top"); assert.ok(!state.watched.has(g.tree)); assert.equal(leaps()[0][1].auto, true);
  assert.equal(g.branches, 0);
  // With every treetop watched there is nothing to go up for.
  const other = start(); grove.trees.forEach((t) => other.state.watched.add(t.id));
  for (let i = 0; i < 25; i++) other.jump();
  assert.equal(other.g.mode, "branch");
});

test("the leap is offered while the key works, and a press is soon forgotten where it can't", () => {
  const { state, g, log, step, jump, input } = start(), offers = () => log.filter(([n]) => n === "peak").map(([, can]) => can);
  for (let i = 0; i < 2; i++) jump();
  assert.deepEqual(offers(), []);
  jump(); assert.deepEqual(offers(), [true]);
  input.leap = true; step(0.1);
  assert.ok(g.leap && log.findLast(([n]) => n === "jump")[1].auto === false); assert.deepEqual(offers(), [true, false]);
  // Far from every tree: pressed there, she doesn't leap by surprise when she comes near one later.
  Object.assign(g, { mode: "ground", branch: -1, tree: -1, leap: false, x: 400, z: 400, y: 0, glow: 1 });
  const { trees } = makeGrove(); Object.assign(g, { x: trees[0].x + 400, z: trees[0].z }); state.aim.tree = -1;
  input.leap = true; for (let s = 0; s < 1.5; s += 1 / 60) { g.x = trees[0].x + 400; step(); }
  g.x = trees[0].x + 8; g.z = trees[0].z; const before = g.jumps; step(0.5);
  assert.equal(g.jumps, before);
});
