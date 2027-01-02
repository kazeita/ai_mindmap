import test from "node:test";
import assert from "node:assert/strict";
import { makeGrove, mulberry } from "./grove.js";
import { createPlayer } from "./player.js";
import { createRules } from "./rules.js";
import { makePack, thinkPack } from "./wolfBrain.js";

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
    input.move.y = g.mode === "ground" || g.mode === "top" ? 1 : 0; // at a treetop a jump without a direction is a hop on the spot
    if (g.mode !== "air" && !(g.mode === "top" && state.watch > 0) && (wait -= dt) <= 0) {
      if (g.glow > 0.99 && (g.tree === goal.id || near < 6)) input.leap = true; else input.jump = true;
      wait = 0.35;
    }
    player.update(dt); rules.update(dt);
    for (const id of state.watched) seen.add(id);
  }
  assert.equal(seen.size, grove.trees.length, `stopped after ${seen.size} treetops`);
});

// A run that stands on a treetop, with the modules that decide what a press does there.
function atTop() {
  const handlers = {}, grove = makeGrove(), input = { move: { x: 0, y: 0 }, jump: false, leap: false }, seen = [];
  const events = { on: (n, f) => (handlers[n] ??= []).push(f), emit: (n, d) => { seen.push(n); handlers[n]?.forEach((f) => f(d)); } };
  const state = { phase: "title", time: 0, moons: 0, best: 0, watch: 0, rest: 0, watched: new Set(), girl: {}, aim: { branch: -1, t: 0, x: 0, y: 0, z: 0 }, wolves: [] };
  const ctx = { grove, events, view: { yaw: 0, pitch: -0.3 }, input, state }, g = state.girl, player = createPlayer(ctx), rules = createRules(ctx), dt = 1 / 60;
  events.emit("begin");
  Object.assign(g, grove.trees[2].crown, { mode: "top", tree: 2, branch: -1 });
  const step = (seconds, each = () => {}) => { for (let t = 0; t < seconds; t += dt) { player.update(dt); rules.update(dt); input.jump = false; each(t); } };
  const press = () => { input.jump = true; step(dt); };
  return { g, state, grove, input, step, press, seen, crown: grove.trees[2].crown };
}

test("at a treetop a jump is a hop on the spot that a wolf passes below", () => {
  const { g, state, step, press, crown } = atTop();
  state.watched.add(2); step(0.6);
  press(); assert.equal(g.hop, true); assert.equal(g.tree, 2);
  let high = 0, clear = 0;
  step(1.2, () => { high = Math.max(high, g.y - crown.y); if (g.y - crown.y > 1.05) clear += 1 / 60; assert.equal(g.x, crown.x); assert.equal(g.z, crown.z); });
  assert.ok(high > 2 && clear > 0.5, `${high} m high, ${clear} s out of reach`);
  assert.deepEqual([g.mode, g.tree, g.hop], ["top", 2, false]);
  assert.ok(Math.abs(g.y - crown.y) < 1e-6);
});

test("with a direction held she jumps off the treetop, also out of a hop", () => {
  for (const first of [false, true]) {
    const { g, state, input, step, press } = atTop();
    state.watched.add(2); step(0.6);
    if (first) { press(); step(0.2); }
    input.move.y = 1; step(1 / 60); press(); step(3);
    assert.equal(g.mode, "branch"); assert.notEqual(g.tree, 2);
  }
});

test("hopping neither spoils the circle nor gives new tries", () => {
  const { g, state, step, press, seen } = atTop();
  step(0.5); press(); assert.equal(g.hop, true); // before the circle
  step(0.9); assert.equal(state.ring.on, true);
  const tries = state.ring.tries;
  while (!state.ring.open) step(1 / 60);
  step(0.1); press(); // too early: one try less, and she hops
  assert.equal(seen.filter((n) => n === "miss").length, 1); assert.equal(state.ring.tries, tries - 1); assert.equal(g.hop, true);
  press(); step(0.1); assert.equal(state.ring.tries, tries - 1);
  for (let i = 0; i < 400 && state.ring.match < 0.5; i++) step(1 / 60);
  press(); assert.equal(state.moons, 1); assert.equal(state.watched.has(2), true); assert.equal(g.hop, false);
});

test("a hop at the warning, or a second after it, saves her from a dive", () => {
  for (const react of [null, 0.2, 0.5, 0.8]) {
    let dives = 0, safe = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const { g, grove, state, step, input } = atTop(), pack = makePack(mulberry(seed), grove);
      state.watched.add(2); state.moons = 4; state.wolves = pack.wolves;
      let time = 0, warned = -1, caught = false;
      while (time < 30 && !caught && (warned < 0 || time < warned + 2)) {
        input.jump = warned >= 0 && react !== null && time >= warned + react && time < warned + react + 1 / 60;
        step(1 / 60); time += 1 / 60;
        caught = !!thinkPack(pack, { girl: g, moons: 4, time, moonDir: { x: 0, y: 0.29, z: -0.96 }, hunting: true, resting: false, foresee: null }, 1 / 60);
        if (pack.warned) { pack.warned = null; if (warned < 0) warned = time; }
      }
      if (warned >= 0) { dives++; if (!caught) safe++; }
    }
    assert.ok(dives >= 6, `${dives} dives`);
    assert.equal(safe, react === null ? 0 : dives, `pressed after ${react}: ${safe} of ${dives}`);
  }
});
