// Runs the pack: the brain decides where each wolf goes, or the stage does for
// an actor in the opening, and the model draws it.
//   act(index, { x, y, z, yaw, pitch, roll, mode, mood, look, size, speed, charge, hidden } | null)
//     x, y, z is the middle of the chest: paws one metre below, eyes 0.68 m above and 1.17 m
//     in front, all times size. The object is read every frame and never kept or changed.
import { makePack, thinkPack } from "./wolfBrain.js";
import { createWolfModel } from "./wolfModel.js";
import { mulberry } from "./grove.js";

export function createWolves(ctx) {
  const { state, events, shared, grove } = ctx;
  let pack = makePack(mulberry(5), grove);
  state.wolves = pack.wolves;
  const count = pack.wolves.length, actors = pack.wolves.map(() => null), stone = { x: 0, y: 0, z: 0 };
  const model = createWolfModel(ctx, count);
  events.on("reset", () => { pack = makePack(mulberry(5), grove); state.wolves = pack.wolves; for (const w of pack.wolves) w.cut = true; });

  function play(w, a, dt) {
    const dx = a.x - w.x, dy = a.y - w.y, dz = a.z - w.z, far = Math.hypot(dx, dy, dz);
    if (far > 4 || !w.acted) { w.cut = true; w.vx = w.vy = w.vz = 0; w.speed = 0; }
    else if (dt) { const k = Math.min(1, dt * 10); w.vx += (dx / dt - w.vx) * k; w.vy += (dy / dt - w.vy) * k; w.vz += (dz / dt - w.vz) * k; }
    w.speed = a.speed ?? Math.hypot(w.vx, w.vy, w.vz); w.acted = true;
    w.x = a.x; w.y = a.y; w.z = a.z; w.yaw = a.yaw || 0; w.pitch = a.pitch || 0; w.roll = a.roll || 0;
    const mode = a.mode || "roam";
    w.told = w.telling === mode ? w.told + dt : 0; w.telling = mode; w.time = w.told; w.mode = mode;
    w.mood = a.mood || null; w.charge = a.charge || 0; w.hidden = !!a.hidden; w.eyes = a.look || null; w.show = a.size || w.size;
  }

  return {
    model,
    act(index, actor) { actors[index] = actor || null; },
    update(dt, t) {
      const acting = state.phase === "story" || state.phase === "title", thief = acting ? null : thinkPack(pack, {
        girl: state.girl, view: ctx.view, moons: state.moons, time: t, moonDir: shared.uMoonDir.value, eye: ctx.camera.position, half: Math.tan((ctx.sky.moonSize() * Math.PI) / 360),
        hunting: state.phase === "play", watching: state.watch > 0, resting: state.watch > 0 || state.rest > 0, foresee: ctx.player?.foresee,
      }, dt);
      if (pack.warned) { events.emit("warn", { wolf: pack.warned }); pack.warned = null; }
      if (thief) events.emit("stolen", { wolf: thief });
      const g = state.girl;
      stone.x = g.x; stone.y = g.y + 1.05; stone.z = g.z;
      for (let i = 0; i < count; i++) {
        const w = pack.wolves[i];
        if (actors[i]) play(w, actors[i], dt);
        else { if (w.acted) { w.acted = false; w.cut = true; } w.mood = null; w.show = w.size; w.hidden = state.phase === "story" || state.phase === "title"; w.eyes = w.mode === "carry" || w.mode === "roam" ? null : stone; }
      }
      for (const w of pack.wolves) if (w.mode === "howl") { // the head goes up, then long calls, each wolf a little after the last
        const u = w.time - 0.35 * w.id, call = (u - 0.9) % 3.6;
        w.rise = Math.max(0, Math.min(1, u / 0.9)); w.rise *= w.rise * (3 - 2 * w.rise);
        w.voice = u < 0.9 ? 0 : Math.min(1, call / 0.35) * Math.max(0, Math.min(1, (2.5 - call) / 0.7));
      }
      model.update(pack.wolves, dt, t);
      for (const w of pack.wolves) w.cut = false;
    },
    dispose() { model.dispose(); },
  };
}
