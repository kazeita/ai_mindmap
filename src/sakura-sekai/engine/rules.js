// The run: phases, moons, the light in the stone, narrow dodges and the end.
// The only module that changes the phase.
import { TUNE, byMoons } from "./tune.js";

const KEY = "sakura.best";
const load = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const save = (n) => { try { localStorage.setItem(KEY, String(n)); } catch { /* private mode: the best lasts for this visit */ } };

export function createRules(ctx) {
  const { state, events, grove } = ctx;
  const g = state.girl;
  const diving = new Set(), narrow = new Set(); // wolves in a dive, and those she dodged at the last moment
  let slow = 0;                                 // slow motion left, in seconds on the clock
  state.best = load();
  state.pace = 1;

  const to = (phase) => { if (state.phase !== phase) { state.phase = phase; events.emit("phase", phase); } };
  function reset() {
    state.moons = 0; state.watch = 0; state.rest = 0; state.record = false; state.pace = 1; slow = 0;
    state.watched.clear(); diving.clear(); narrow.clear();
    events.emit("reset");
  }
  events.on("story", () => { reset(); to("story"); });
  events.on("begin", () => { reset(); to("play"); });
  events.on("title", () => { reset(); to("title"); });

  // Every landing on a branch gives the stone light. Three fill it, a leap empties it.
  events.on("land", ({ mode }) => {
    if (state.phase !== "play" || mode !== "branch" || g.glow > 0.99) return;
    const step = Math.round(g.glow * TUNE.glow) + 1;
    g.glow = step / TUNE.glow;
    events.emit("glow", { step, of: TUNE.glow, full: step === TUNE.glow });
  });

  events.on("jump", ({ leap }) => {
    if (leap) g.glow = 0;
    if (state.phase !== "play") return;
    for (const w of state.wolves) {
      if (w.mode !== "dive" || Math.hypot(g.x - w.x, g.y + 1 - w.y, g.z - w.z) > TUNE.dodge.close * w.speed) continue;
      narrow.add(w.id);
      if (!ctx.reducedMotion) slow = TUNE.dodge.slow;
    }
  });

  events.on("stolen", () => {
    if (state.phase !== "play") return;
    g.necklace = false;
    state.watch = 0; state.pace = 1; slow = 0;
    state.record = state.moons > state.best;
    if (state.record) save((state.best = state.moons));
    to("stolen");
  });

  function countMoon() {
    state.watched.add(g.tree);
    // Every treetop watched: they all count again, except the one she sits on.
    if (state.watched.size >= grove.trees.length) { state.watched.clear(); state.watched.add(g.tree); }
    state.moons++;
    state.watch = 0;
    state.rest = byMoons(TUNE.rest, state.moons - 1);
    events.emit("moon", { count: state.moons, tree: g.tree });
  }

  return {
    update(dt) {
      if (state.phase !== "play") return;
      if (slow > 0) {
        slow = Math.max(0, slow - dt / state.pace);
        state.pace = 1 - (1 - TUNE.dodge.pace) * Math.min(1, slow / 0.16);
      }
      state.rest = Math.max(0, state.rest - dt);
      if (g.mode === "top" && !state.watched.has(g.tree)) {
        state.watch = Math.min(1, state.watch + dt / TUNE.moon.watch);
        if (state.watch >= 1) countMoon();
      } else state.watch = 0;

      // A wolf that goes from its dive into recover has missed her.
      for (const w of state.wolves) {
        if (w.mode === "dive") diving.add(w.id);
        else if (diving.delete(w.id) && w.mode === "recover") {
          const close = narrow.delete(w.id);
          if (close) state.rest = Math.max(state.rest, TUNE.dodge.rest);
          events.emit("dodge", { wolf: w, close });
        }
      }
    },
  };
}
