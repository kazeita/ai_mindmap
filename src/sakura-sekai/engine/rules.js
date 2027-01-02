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
  // The circle round the moon: size in moons, how visible, its burst when caught, and how well it fits.
  const ring = (state.ring = { on: false, size: TUNE.ring.from, show: 0, hit: 0, match: 0, tries: TUNE.ring.tries });
  let pause = 0, spent = -1;                    // spent: the treetop where every try is used up
  let calm = false;                             // she has come over the mirrors to a garden and not gone up a tree since
  let peak = false, gone = 0;                   // whether the leap is offered, and how long no treetop has been in reach
  state.best = load();
  state.pace = 1;

  const to = (phase) => { if (state.phase !== phase) { state.phase = phase; events.emit("phase", phase); } };
  function reset() {
    state.moons = 0; state.watch = 0; state.rest = 0; state.record = false; state.pace = 1; slow = 0;
    state.watched.clear(); diving.clear(); narrow.clear();
    ring.on = false; ring.show = ring.hit = ring.match = 0; spent = -1; calm = peak = false; gone = 0;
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

  events.on("land", ({ mode, garden }) => { if (garden) calm = true; else if (mode !== "ground") calm = false; });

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
    state.watch = 0; state.pace = 1; slow = 0; ring.on = false;
    state.record = state.moons > state.best;
    if (state.record) save((state.best = state.moons));
    to("stolen");
  });

  function miss(kind) {
    ring.on = false; ring.tries--; pause = TUNE.ring.again;
    if (ring.tries <= 0) spent = g.tree; // the wolves stop howling; other trees still have their tries
    events.emit("miss", { kind, tries: ring.tries });
  }
  function closeIn(dt) {
    const T = TUNE.ring, reach = byMoons(T.window, state.moons);
    if (!ring.on) {
      if ((pause -= dt) > 0) return;
      ring.on = true; ring.size = T.from;
    }
    ring.size -= ((T.from - 1) / byMoons(T.time, state.moons)) * dt;
    const off = ring.size - 1;
    ring.match = Math.max(0, 1 - Math.abs(off) / reach);
    if (off < -reach) miss("late");
    else if ((ctx.input.jump || ctx.input.tap) && ring.size < T.from - 0.2) { // a press as it appears was meant for something else
      if (off > reach) miss("early");
      else { ring.on = false; ring.hit = 1e-3; countMoon(ring.match >= 1 - T.perfect); }
    }
  }

  function countMoon(perfect) {
    state.watched.add(g.tree);
    // Every treetop watched: they all count again, except the one she sits on.
    if (state.watched.size >= grove.trees.length) { state.watched.clear(); state.watched.add(g.tree); }
    state.moons++;
    state.watch = 0;
    state.rest = byMoons(TUNE.rest, state.moons - 1) * (perfect ? 1.8 : 1);
    events.emit("moon", { count: state.moons, tree: g.tree, perfect });
  }

  return {
    update(dt) {
      ring.show += ((ring.on ? 1 : 0) - ring.show) * Math.min(1, dt * 9);
      if (!ring.on) ring.match = 0;
      if (ring.hit > 0) ring.hit = ring.hit + dt * 1.3 < 1 ? ring.hit + dt * 1.3 : 0;
      if (state.phase !== "play") return;
      if (slow > 0) {
        slow = Math.max(0, slow - dt / state.pace);
        state.pace = 1 - (1 - TUNE.dodge.pace) * Math.min(1, slow / 0.16);
      }
      state.rest = Math.max(0, state.rest - dt);
      // The screen offers the leap only while the key would do something. A short gap doesn't count, or it would flicker.
      gone = state.aim.tree >= 0 ? 0 : gone + dt;
      const can = g.glow > 0.99 && (peak ? gone < 0.3 : gone === 0);
      if (can !== peak) events.emit("peak", (peak = can));
      // One danger at a time. On the road that is the water, so no wolf starts a dive while the camera shows it, while she
      // is on it, or in the garden at its end: there she walks about, and goes up a tree when the player likes. The head
      // start that the moon gives her begins when she leaves.
      if (state.road?.on && (ctx.view.road || g.mirror >= 0 || (calm && g.mode === "ground"))) state.rest = Math.max(state.rest, byMoons(TUNE.rest, state.moons - 1));
      if (g.mode !== "top") { ring.on = false; ring.tries = TUNE.ring.tries; pause = TUNE.ring.wait; spent = -1; }
      state.watch = g.mode === "top" && !state.watched.has(g.tree) && spent !== g.tree ? 1 : 0; // the wolves howl as long as this lasts
      if (state.watch) closeIn(dt);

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
