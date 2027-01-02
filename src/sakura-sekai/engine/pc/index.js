// The game on a PC: the same as ../index.js, but with the files in this folder in place of their namesakes there.
// Phones never load this folder, see ../../device.js.
//
// Builds the world and runs it. Each module below owns one part and talks to
// the others only through ctx; the contract is in studio/CONTRACT.md.
import * as THREE from "three";
import { ART } from "../art.js";
import { STORY } from "../story.js";
import { makeGrove, mulberry, pointOn } from "../grove.js";
import { createInput } from "../input.js";
import { createPalette } from "../palette.js";
import { createLook } from "../look.js";
import { createSky } from "./sky.js";
import { createWorld } from "./world.js";
import { createRoad } from "../road.js";
import { createPlayer } from "../player.js";
import { createRules } from "../rules.js";
import { createWolves } from "../wolves.js";
import { createGirl } from "../girl.js";
import { createStage } from "../stage.js";
import { createCamera } from "../camera.js";
import { createPetals } from "../petals.js";
import { createTrail } from "../trail.js";
import { createGarland } from "../garland.js";
import { createRiver } from "../river.js";
import { createLake } from "../lake.js";
import { createMirrors } from "../mirrors.js";
import { createGoldfish } from "../goldfish.js";
import { createSound } from "../sound.js";
import { createPost } from "../post.js";

export const QUALITY = ["low", "mid", "high"];
const MAX_RATIO = { low: 1.5, mid: 1.25, high: 1.75 };
const MEMORY = "sakura.auto"; // the level a slow device goes down to by itself. What the player picks is kept in SakuraWolves.jsx

// A first guess for this device. After that the frame rate decides: see `adapt`.
function guessQuality(gl, coarse) {
  try { const saved = localStorage.getItem(MEMORY); if (QUALITY.includes(saved)) return saved; } catch { /* storage is off */ }
  if (coarse) return "low";
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /RTX|GTX|Radeon (RX|Pro)|Apple M\d|\bArc\b/i.test(card) ? "high" : "mid";
}

function createBus() {
  const map = new Map();
  return {
    on(name, fn) {
      if (!map.has(name)) map.set(name, new Set());
      map.get(name).add(fn);
      return () => map.get(name).delete(fn);
    },
    emit(name, data) { map.get(name)?.forEach((fn) => fn(data)); },
  };
}

export async function createGame(canvas, { debug = false, quality } = {}) {
  const coarse = matchMedia("(pointer: coarse)").matches;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.2, 2600);

  const ctx = {
    THREE, renderer, scene, camera, canvas, debug, coarse, reducedMotion,
    art: ART, story: STORY, events: createBus(), rng: mulberry(20260401), grove: makeGrove(),
    quality: QUALITY.includes(quality) ? quality : guessQuality(renderer.getContext(), coarse),
    view: { yaw: 0, pitch: 0.05 },
    // Making the world takes a second or two. In between, the page gets a moment for itself: the bar on the title has to keep moving.
    breathe: () => document.hidden || new Promise((done) => setTimeout(done)),
    // Uniform objects that every shader can use as they are.
    shared: {
      uTime: { value: 0 },
      uGirl: { value: new THREE.Vector3() },
      uMoonDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
      uWind: { value: new THREE.Vector4(0.8, 0, 0.6, 0.3) }, // direction, strength
      uWave: { value: new THREE.Vector4(0, 0, 0, -1) },       // the wave of light from a caught moon: its middle, how far it has come (-1: none)
      mirrored: false,                                       // true while the lake's mirror is being drawn
    },
    state: {
      phase: "title", time: 0,
      pace: 1,                           // below 1 is slow motion; rules.js sets it
      moons: 0, best: 0, record: false,  // moons watched this run, and ever
      watch: 0,                          // 0..1 while watching the moon
      rest: 0,                           // seconds the wolves still hold back afterwards
      watched: new Set(),                // trees already counted
      girl: { x: 0, y: 0, z: 0, yaw: 0, mode: "ground", branch: -1, tree: -1, t: 0, speed: 0, air: 0, leap: false, necklace: true },
      aim: { branch: -1, t: 0, x: 0, y: 0, z: 0 },
      wolves: [],
    },
  };

  ctx.input = createInput(ctx);
  const modules = [];
  const add = async (key, make) => { modules.push((ctx[key] = await make(ctx))); await ctx.breathe(); };
  await add("palette", createPalette);
  await add("look", createLook);
  await add("sky", createSky);
  await add("world", createWorld);
  await add("road", createRoad); // before her: she has to know which mirrors are up
  await add("player", createPlayer);
  await add("rules", createRules);
  await add("stage", createStage); // before the wolves and the girl, whom it directs
  await add("wolves", createWolves);
  await add("girl", createGirl);
  await add("follow", createCamera); // ctx.camera is the three.js camera itself
  await add("petals", createPetals);
  await add("trail", createTrail);
  await add("garland", createGarland);
  await add("river", createRiver);
  await add("lake", createLake);
  await add("mirrors", createMirrors);
  await add("goldfish", createGoldfish);
  await add("sound", createSound);
  await add("post", createPost);

  // All shaders at once and in the background. The first picture would make them one after the other, and the page would
  // stand still for as long.
  let warm = false; ctx.post.warm().finally(() => { warm = true; });

  let raf = 0, last = 0;
  const render = () => { ctx.girl.cut(); ctx.lake.reflect(); ctx.post.render(); };
  let ratio = Math.min(devicePixelRatio || 1, MAX_RATIO[ctx.quality]);
  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const m of modules) m.resize?.(w, h, ratio);
    if (!raf && ctx.state.time) render(); // resizing wipes the canvas, and a paused game won't draw again by itself
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // A caught moon: the new night runs out over a still picture of the old one (post.js). Once the camera turns away
  // from that picture the wave hurries to its end, or the old night would hang in the wrong part of the sky.
  const caught = new THREE.Quaternion();
  ctx.events.on("moon", () => caught.copy(camera.quaternion));
  function hurry(dt) {
    const turned = camera.quaternion.angleTo(caught);
    if (turned > 0.03) ctx.post.update(dt * Math.min(12, turned * 120));
  }

  function update(dt) {
    ctx.state.time += dt;
    ctx.shared.uTime.value = ctx.state.time;
    ctx.shared.uGirl.value.copy(ctx.state.girl);
    for (const m of modules) m.update(dt, ctx.state.time);
    hurry(dt);
    ctx.input.endFrame();
  }

  // Slow device: lose sharpness first, then some blossom and petals, and next
  // time start one level lower. A level the player has picked stays what it is: it only gets a little less sharp.
  let detail = 1, slow = 0, seen = 0;
  function adapt(real) {
    if (++seen < 90) return; // the first frames are always slow
    slow = real > 1 / 40 ? slow + 1 : Math.max(0, slow - 1);
    if (slow < 45) return;
    slow = 0; seen = 45;
    if (ratio > (quality ? 1 : 0.8)) { ratio = Math.max(quality ? 1 : 0.8, ratio * 0.82); resize(); }
    else if (quality) return;
    else if (detail > 0.5) { detail -= 0.25; ctx.events.emit("detail", detail); }
    else if (ctx.quality !== "low") try { localStorage.setItem(MEMORY, QUALITY[QUALITY.indexOf(ctx.quality) - 1]); } catch { /* storage is off */ }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!warm) return;
    const real = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    update(Math.min(real, 0.05) * ctx.state.pace);
    render();
    adapt(real);
  }
  const game = {
    ctx,
    ready: Promise.resolve(ctx.girl.ready).then(() => ctx.post.warm()),                  // resolves when every shader is compiled
    story() { ctx.events.emit("story"); },   // the visual novel
    begin() { ctx.events.emit("begin"); },   // a new run
    title() { ctx.events.emit("title"); },
    play() { if (!raf) { last = seen = 0; raf = requestAnimationFrame(frame); ctx.sound.resume?.(); } },
    pause() { cancelAnimationFrame(raf); raf = 0; ctx.sound.suspend?.(); },
    dispose() {
      game.pause();
      observer.disconnect();
      for (const m of modules) m.dispose?.();
      ctx.input.dispose();
      renderer.dispose(); renderer.forceContextLoss(); // frees the graphics card at once: the next game brings its own canvas
    },
  };
  if (debug) {
    // Tests drive time by hand: software rendering is far too slow for real time.
    game.step = (seconds, dt = 1 / 30) => { for (let s = 0; s < seconds; s += dt) update(dt); };
    game.render = render;
    // Put her on a branch, or on top of a tree when branch is -1.
    game.perch = (branch, t = 0.55, tree = 0) => {
      const g = ctx.state.girl;
      if (branch < 0) Object.assign(g, ctx.grove.trees[tree].crown, { mode: "top", tree, branch: -1, mirror: -1, air: 0, leap: false });
      else { Object.assign(g, { mode: "branch", branch, t, tree: ctx.grove.branches[branch].tree, mirror: -1, air: 0, leap: false }); pointOn(ctx.grove.branches[branch], t, g); }
    };
    window.__sakura = game;
  }
  return game;
}
