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
