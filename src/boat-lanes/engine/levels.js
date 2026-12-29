// The level table, and the generator that turns a row of it into 12 boats.
// Same row and seed, same level, always.

import { LANES, MAX_SLANT, closestMoment, mostInStrip } from "./line.js";

export const POOL = 50;           // metres
export const MIN_SPEED = 0.5;     // m/s
export const MAX_SPEED = 2.5;
export const SPEED_STEP = 0.05;

const MEET_TIME = 20;             // seconds until the hidden line forms
const LEAD = 42;                  // metres, where the leading end of the hidden line sits
const FIX_BY = 8;                 // every boat can still be fixed this many seconds in
const LOCK_DRIFT = 0.3;           // m/s, how clearly three locked boats cross their line
const MAX_TRIES = 20000;

export const roundSpeed = (v) =>
  Math.min(MAX_SPEED, Math.max(MIN_SPEED, Math.round(Math.round(v / SPEED_STEP) * SPEED_STEP * 100) / 100));

// off: boats knocked off course, also the par. slant: metres from lane 1 to lane 12.
// maxSlant: how far a winning line may lean, in metres per lane. 0 means straight across only.
// rings: show where the 12 are meant to meet.
// Straight across is a stricter rule than any slant, so those levels get a wider tolerance.
// The seeds of levels 1, 3 and 7 are hand picked: clear mistakes, and locks spread across the pool.
export const LEVELS = [
  { level: 1, off: 1, locks: 0, tolerance: 3.5, slant: 0, maxSlant: 0, rings: true, seed: 580 },
  { level: 2, off: 2, locks: 0, tolerance: 3.5, slant: 0, maxSlant: 0, rings: true, seed: 2 },
  { level: 3, off: 2, locks: 3, tolerance: 3.5, slant: 0, maxSlant: 0, rings: false, seed: 269 },
  { level: 4, off: 3, locks: 3, tolerance: 3.5, slant: 0, maxSlant: 0, rings: false, seed: 4 },
  { level: 5, off: 3, locks: 3, tolerance: 3, slant: 0, maxSlant: 0, rings: false, seed: 5 },
  { level: 6, off: 4, locks: 3, tolerance: 3, slant: 0, maxSlant: 0, rings: false, seed: 6 },
  { level: 7, off: 4, locks: 4, tolerance: 2.5, slant: 12, maxSlant: MAX_SLANT, rings: true, seed: 1017 },
  { level: 8, off: 5, locks: 4, tolerance: 2.5, slant: -15, maxSlant: MAX_SLANT, rings: false, seed: 8 },
  { level: 9, off: 5, locks: 4, tolerance: 2, slant: 18, maxSlant: MAX_SLANT, rings: false, seed: 9 },
  { level: 10, off: 6, locks: 4, tolerance: 2, slant: -20, maxSlant: MAX_SLANT, rings: false, seed: 10 },
];

// What free play accepts. Tolerances are for lines straight across or for diagonals.
export const FREE = { minOff: 1, maxOff: 12, minTolerance: 2, maxTolerance: 5 };
export const freeTolerance = (diagonal) => (diagonal ? 3 : 3.5);
export const minFreeTolerance = (off, diagonal) => (off < FREE.maxOff ? FREE.minTolerance : diagonal ? 3 : 4);

export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPEEDS = Array.from({ length: 41 }, (_, i) => roundSpeed(MIN_SPEED + i * SPEED_STEP));

export const timeToWall = (xs, speeds) => Math.min(...xs.map((x, i) => (POOL - x) / speeds[i]));

// How fast the middle one of three boats leaves the straight line through the other two, in m/s.
export function lockDrift([i, j, k], speeds) {
  return Math.abs((k - i) * (speeds[j] - speeds[i]) - (j - i) * (speeds[k] - speeds[i])) / (k - i);
}

function build(row, random) {
  const { off, locks, tolerance, slant, maxSlant } = row;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const shuffled = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const lanes = Array.from({ length: LANES }, (_, i) => i);
  const b = slant / (LANES - 1);
  const centre = LEAD - Math.abs(slant) / 2;
  const meet = lanes.map((lane) => centre + b * (lane - (LANES - 1) / 2));
  const hidden = meet.map((x) => pick(SPEEDS.filter((v) => v >= 0.6 && v <= Math.min(2, x / MEET_TIME) + 1e-9)));
  const starts = meet.map((x, i) => Math.max(0, x - hidden[i] * MEET_TIME));

  const mixed = shuffled(lanes);
  const offLanes = mixed.slice(0, off).sort((p, q) => p - q);
  const onLanes = mixed.slice(off);
  const speeds = [...hidden];
  for (const i of offLanes) {
    speeds[i] = pick(SPEEDS.filter((v) => {
      const knock = Math.abs(v - hidden[i]);
      return knock >= 0.3 - 1e-9 && knock <= 0.8 + 1e-9;
    }));
  }

  // Late fixes stay possible.
  for (const i of offLanes) {
    const needed = (meet[i] - starts[i] - speeds[i] * FIX_BY) / (MEET_TIME - FIX_BY);
    if (needed < MIN_SPEED || needed > MAX_SPEED) return null;
  }

  // Three of the locked boats have to line up only once, and clearly.
  let locked = [];
  if (locks > 0) {
    for (let i = 0; i < 40 && !locked.length; i++) {
      const order = shuffled(onLanes);
      const three = order.slice(0, 3).sort((p, q) => p - q);
      if (lockDrift(three, speeds) >= LOCK_DRIFT) locked = order.slice(0, locks).sort((p, q) => p - q);
    }
    if (!locked.length) return null;
  }

  // Left alone, the opening speeds must not make a line.
  const end = timeToWall(starts, speeds);
  if (closestMoment(starts, speeds, end, maxSlant).gap <= tolerance + 0.01) return null;
  if (off < 7) {
    // And no knocked-off boat may fit in with the others by chance.
    // Between two samples no pair closes by more than 0.1 m, so the wider strip leaves no blind spot.
    const step = 0.1;
    for (let t = 0; t < end + step; t += step) {
      const at = Math.min(t, end);
      if (mostInStrip(starts.map((x, i) => x + speeds[i] * at), tolerance + 0.1, maxSlant) > LANES - off) return null;
    }
  }

  return { ...row, starts, speeds, hidden, meet, locked, offLanes };
}

export function generate(row, seed = row.seed ?? 1) {
  const random = seededRandom(seed);
  for (let i = 0; i < MAX_TRIES; i++) {
    const out = build(row, random);
    if (out) return out;
  }
  throw new Error(`No level found for ${JSON.stringify(row)} with seed ${seed}`);
}

export function makeLevel(level) {
  const row = LEVELS.find((l) => l.level === level);
  if (!row) throw new Error(`There is no level ${level}`);
  return generate(row);
}

const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

// Straight across unless diagonal is on. A diagonal leans at least 6 m, so that the slant shows.
export function makeFree({ off = 3, tolerance, diagonal = false } = {}, seed = 1) {
  const count = clamp(Math.round(off), FREE.minOff, FREE.maxOff);
  const width = clamp(tolerance ?? freeTolerance(diagonal), minFreeTolerance(count, diagonal), FREE.maxTolerance);
  const random = seededRandom(seed ^ 0x5eed);
  const size = 6 + Math.round(random() * 14), way = random() < 0.5 ? -1 : 1;
  const line = diagonal ? { slant: way * size, maxSlant: MAX_SLANT } : { slant: 0, maxSlant: 0 };
  return generate({ level: null, off: count, locks: 0, tolerance: width, ...line, rings: false }, seed);
}
