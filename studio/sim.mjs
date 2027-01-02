#!/usr/bin/env node
// Plays whole runs without drawing them, to check that the rules hold and how hard they are.
//   node studio/sim.mjs [runs=200]
// Each bot catches the moon, takes the road of mirrors to the next garden, goes up the tree there and so on.
// With NOROAD=1 it heads for the nearest tree through the branches instead, as if there were no road.
// `react` is how long it takes to jump after a wolf lines up or a mirror comes up; `miss` is how often it doesn't
// notice, and how often it jumps at a mirror without looking; `watch` is how often it lets the camera show the whole road.
import { makeGrove, mulberry } from "../src/sakura-sekai/engine/grove.js";
import { createPlayer } from "../src/sakura-sekai/engine/player.js";
import { createRoad } from "../src/sakura-sekai/engine/road.js";
import { createRules } from "../src/sakura-sekai/engine/rules.js";
import { makePack, thinkPack } from "../src/sakura-sekai/engine/wolfBrain.js";

const BOTS = {
  "first time": { react: 0.75, spread: 0.35, miss: 0.22, idle: 0.9, watch: 0.9 },
  "getting it": { react: 0.55, spread: 0.25, miss: 0.1, idle: 0.5, watch: 0.5 },
  "good": { react: 0.4, spread: 0.15, miss: 0.03, idle: 0.2, watch: 0.1 },
};
const LIMIT = 900, grove = makeGrove(), crossing = !process.env.NOROAD;

function run(bot, seed) {
  const rnd = mulberry(seed), handlers = {};
  const events = { on: (n, f) => (handlers[n] ??= []).push(f), emit: (n, d) => handlers[n]?.forEach((f) => f(d)) };
  const ctx = {
    grove, events, view: { yaw: 0, pitch: 0 }, input: { move: { x: 0, y: 0 }, jump: false, leap: false },
    state: {
      phase: "title", time: 0, moons: 0, best: 0, watch: 0, rest: 0, watched: new Set(),
      girl: {}, aim: { branch: -1, t: 0, x: 0, y: 0, z: 0 }, wolves: [],
    },
  };
  const { state, input } = ctx, g = state.girl;
  const road = crossing && createRoad(ctx), player = createPlayer(ctx), rules = createRules(ctx);
  let pack = makePack(mulberry(seed + 1));
  events.on("reset", () => { pack = makePack(mulberry(seed + 1)); });
  events.emit("begin");
  let dodge = -1, wait = 0.5, dives = 0, idle = 0, falls = 0, roads = 0;
  let cross = false, blind = false, patient = false; // it is on its way over the mirrors; it jumps without looking; it watches the whole road first
  events.on("moon", () => { cross = state.road.on; patient = rnd() < bot.watch; });
  events.on("fall", () => { falls++; });
  events.on("land", ({ garden }) => { if (garden) { cross = false; roads++; } });
  const dt = 1 / 30;
  for (let t = 0; t < LIMIT && state.phase === "play"; t += dt) {
    // Head for the nearest tree not yet watched from.
    let goal = null, near = Infinity;
    for (const tree of grove.trees) {
      if (state.watched.has(tree.id)) continue;
      const d = Math.hypot(tree.x - g.x, tree.z - g.z);
      if (d < near) { near = d; goal = tree; }
    }
    if (!goal) break;
    input.jump = input.leap = false;
    if (state.ring.on && state.ring.match > 0.4 && rnd() > 0.5) input.jump = true; // catches the moon
    const next = cross ? state.road.mirrors[g.mirror + 1] ?? state.road.garden : null, to = next ?? goal;
    ctx.view.yaw = Math.atan2(-(to.x - g.x), -(to.z - g.z));
    ctx.view.pitch = g.mode === "top" ? -0.5 : 0.05;
    ctx.view.road = cross && g.mode === "top" && state.road.age < 2.7; // as camera.js does it
    input.move.y = g.mode === "ground" && !cross ? 1 : 0;
    if (dodge >= 0) { dodge -= dt; if (dodge < 0 && g.mode !== "air") input.jump = true; }
    else if (g.mode !== "air" && !(g.mode === "top" && state.watch > 0) && !(patient && ctx.view.road)) {
      // The next mirror isn't lit: it waits for it, and then needs a moment to notice. Its own shimmers: it hurries.
      if (g.mirror >= 0 && next?.ready === false && !blind) wait = bot.react * 0.6 + rnd() * bot.spread;
      if (g.mirror >= 0 && state.road.mirrors[g.mirror].warn > 0.5) wait = Math.min(wait, bot.react * 0.5);
      wait -= dt;
      if (wait <= 0) {
        if (!cross && g.glow > 0.99 && (g.tree === goal.id || near < 6)) input.leap = true; else input.jump = true;
        wait = 0.25 + rnd() * bot.idle; blind = rnd() < bot.miss;
      }
    }
    if (road) road.update(dt);
    player.update(dt); rules.update(dt);
    const thief = thinkPack(pack, {
      girl: g, moons: state.moons, time: t, moonDir: { x: 0, y: 0.29, z: -0.96 },
      hunting: true, resting: state.watch > 0 || state.rest > 0,
    }, dt);
    if (pack.warned) { pack.warned = null; dives++; if (rnd() > bot.miss) dodge = bot.react + (rnd() - 0.5) * 2 * bot.spread; }
    if (thief) events.emit("stolen", { wolf: thief });
    state.time = t;
    if (state.watch > 0) idle += dt;
  }
  return { time: state.time, moons: state.moons, dives, falls, roads, all: state.watched.size === grove.trees.length, quiet: idle / state.time };
}

const runs = Number(process.argv[2]) || 200;
const mid = (list, q = 0.5) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) * q)];
console.log("bot          seconds (10% / half / 90%)   moons (10% / half / 90%)   dives   roads   falls   all trees");
for (const [name, bot] of Object.entries(BOTS)) {
  const out = Array.from({ length: runs }, (_, i) => run(bot, i * 7 + 1));
  const s = out.map((o) => o.time), m = out.map((o) => o.moons);
  console.log(
    name.padEnd(12), [0.1, 0.5, 0.9].map((q) => mid(s, q).toFixed(0).padStart(4)).join(" /").padEnd(28),
    [0.1, 0.5, 0.9].map((q) => String(mid(m, q)).padStart(3)).join(" /").padEnd(26),
    ...["dives", "roads", "falls"].map((k) => String(mid(out.map((o) => o[k]))).padEnd(7)), out.filter((o) => o.all).length,
  );
}
