// One attempt at a level: the pool, the holds and drags, the win and the rewind.
// No clock, no DOM and no unseeded randomness, so the same calls always give the same game.

import { LANES, closestMoment, narrowestStrip } from "./line.js";
import { makeFree, makeLevel, roundSpeed, timeToWall } from "./levels.js";

export const SLOW = 0.2;          // pool speed while the player holds
export const REWIND_TIME = 1.2;   // real seconds
export const STILL_TIME = 0.5;    // real seconds without a speed change before a hold can win

const EPS = 1e-9;

// Finding the right speed takes a few tries, so the stars leave room for them.
export function starsFor(drags, par) {
  if (drags <= par + 2) return 3;
  return drags <= par + 10 ? 2 : 1;
}

export function createGame({ level, free, seed } = {}) {
  const setup = free ? makeFree(free, seed) : makeLevel(level);
  const { starts, tolerance, maxSlant, off: par } = setup;
  const locked = new Set(setup.locked);

  let phase, phaseTime, time, xs, speeds, win;
  let closed;          // drags that are finished and counted
  let hold;            // { lane, from, still } while the player holds: lane null for open water,
                       // still = real seconds since the press or the last speed change
  let selected = null; // lane picked with the keyboard
  let nudged;          // { lane, from } while keyboard changes to one lane are still one drag
  let wall;            // { xs, time } where the rewind started

  function start() {
    phase = "swimming";
    phaseTime = 0;
    time = 0;
    xs = [...starts];
    speeds = [...setup.speeds];
    win = null;
    closed = 0;
    hold = null;
    nudged = null;
    wall = null;
  }
  start();

  const nudgeCounts = () => (nudged && speeds[nudged.lane] !== nudged.from ? 1 : 0);
  const drags = () => closed + nudgeCounts();

  function endNudge() {
    closed += nudgeCounts();
    nudged = null;
  }

  function endHold() {
    if (hold && hold.lane !== null && speeds[hold.lane] !== hold.from) closed += 1;
    hold = null;
  }

  function setSpeed(lane, speed) {
    if (speeds[lane] === speed) return;
    speeds[lane] = speed;
    if (hold) hold.still = 0;
  }

  function swim(dt) {
    xs = xs.map((x, i) => x + speeds[i] * dt);
    time += dt;
  }

  // Swims for up to dt seconds of pool time and returns what is left when the phase changes.
  function advance(dt, canWin) {
    const toWall = Math.max(0, timeToWall(xs, speeds));
    const span = Math.min(dt, toWall);
    // The gap can't close faster than the fastest boat gains on the slowest, so most frames need no search.
    const closing = (Math.max(...speeds) - Math.min(...speeds)) * span;
    if (canWin && narrowestStrip(xs, maxSlant).gap - closing <= tolerance + EPS) {
      const best = closestMoment(xs, speeds, span, maxSlant);
      const stillShrinking = best.t >= span - 1e-6 && span < toWall;
      // Still getting straighter: wait for a better moment, unless the wall ends it here.
      if (best.gap <= tolerance + EPS && !(stillShrinking && span > 0)) {
        swim(best.t);
        endHold();
        endNudge();
        win = { ...narrowestStrip(xs, maxSlant), stars: starsFor(drags(), par), xs: [...xs] };
        phase = "won";
        phaseTime = 0;
        return dt - best.t;
      }
    }
    swim(span);
    if (span >= toWall) {
      wall = { xs: [...xs], time };
      phase = "rewinding";
      phaseTime = 0;
      hold = null;
      nudged = null;
    }
    return dt - span;
  }

  return {
    // dt is in real seconds.
    update(dt) {
      let left = dt;
      while (left > EPS) {
        if (phase === "swimming") {
          // A player who holds still is watching, and what they watch counts. One who is still dragging is not done.
          const wait = hold ? STILL_TIME - hold.still : 0;
          const step = wait > EPS ? Math.min(left, wait) : left;
          const rate = hold ? SLOW : 1;
          const used = step - advance(step * rate, wait <= EPS) / rate;
          if (hold) hold.still += used;
          left -= used;
        } else if (phase === "won") {
          phaseTime += left;
          left = 0;
        } else {
          const step = Math.min(left, REWIND_TIME - phaseTime);
          phaseTime += step;
          left -= step;
          if (phaseTime >= REWIND_TIME - EPS) {
            start();
          } else {
            const p = phaseTime / REWIND_TIME, back = p * p * (3 - 2 * p);
            xs = wall.xs.map((x, i) => x + (starts[i] - x) * back);
            time = wall.time * (1 - back);
          }
        }
      }
    },

    press(lane) {
      if (phase !== "swimming" || hold) return;
      const inLane = Number.isInteger(lane) && lane >= 0 && lane < LANES;
      if (inLane) endNudge();
      hold = { lane: inLane ? lane : null, from: inLane ? speeds[lane] : null, still: 0 };
    },

    dragBy(dSpeed) {
      if (!hold || hold.lane === null || locked.has(hold.lane) || !Number.isFinite(dSpeed)) return;
      setSpeed(hold.lane, roundSpeed(hold.from + dSpeed));
    },

    // Does nothing after a win or a rewind, which have already ended the hold.
    release: endHold,

    // Keyboard: pick a lane, then change its speed. Changes to one lane count as one drag until another is picked.
    select(lane) {
      if (lane === selected) return;
      endNudge();
      selected = lane;
    },

    nudge(dSpeed) {
      if (phase !== "swimming" || selected === null || locked.has(selected)) return;
      if (hold && hold.lane !== null) return;
      if (!nudged) nudged = { lane: selected, from: speeds[selected] };
      setSpeed(selected, roundSpeed(speeds[selected] + dSpeed));
    },

    restart: start,

    view() {
      return {
        phase,
        phaseTime,
        time,
        slow: Boolean(hold),
        held: hold ? hold.lane : null,
        selected,
        boats: xs.map((x, lane) => ({ lane, x, speed: speeds[lane], locked: locked.has(lane) })),
        strip: narrowestStrip(xs, maxSlant),
        maxSlant,
        tolerance,
        drags: drags(),
        par,
        rings: setup.rings ? [...setup.meet] : null,
        win: win && { ...win, xs: [...win.xs] },
      };
    },
  };
}
