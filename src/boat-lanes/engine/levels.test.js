import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS, MAX_SPEED, MIN_SPEED, POOL, generate, lockDrift, makeFree, makeLevel, roundSpeed, timeToWall } from "./levels.js";
import { MAX_SLANT, closestMoment, narrowestStrip } from "./line.js";

// The ten levels as shipped, and every row again with other seeds.
const shipped = LEVELS.map((l) => makeLevel(l.level));
const many = [...shipped, ...LEVELS.flatMap((l) => Array.from({ length: 12 }, (_, i) => generate(l, 100 + i)))];
const free = [1, 3, 6, 7, 9, 12].flatMap((off) =>
  [2, 3, 5].flatMap((tolerance) => [1, 2, 3, 4].map((seed) => makeFree({ off, tolerance, diagonal: seed > 2 }, seed))));

test("the same level comes out the same every time", () => {
  assert.deepEqual(makeLevel(3), makeLevel(3));
  assert.deepEqual(makeFree({ off: 12, tolerance: 3 }, 42), makeFree({ off: 12, tolerance: 3 }, 42));
  assert.notDeepEqual(makeFree({ off: 12, tolerance: 3 }, 42), makeFree({ off: 12, tolerance: 3 }, 43));
});

test("every boat starts in the pool with a legal speed", () => {
  for (const l of [...many, ...free]) {
    assert.equal(l.starts.length, 12);
    for (const x of l.starts) assert.ok(x >= 0 && x < POOL);
    for (const v of [...l.speeds, ...l.hidden]) assert.ok(v >= MIN_SPEED && v <= MAX_SPEED && v === roundSpeed(v));
  }
});

test("exactly the par number is off course, by 0.3 to 0.8 m/s", () => {
  for (const l of [...many, ...free]) {
    const off = l.speeds.flatMap((v, i) => (v === l.hidden[i] ? [] : [i]));
    assert.deepEqual(off, l.offLanes);
    assert.equal(off.length, l.off);
    for (const i of off) {
      const knock = Math.abs(l.speeds[i] - l.hidden[i]);
      assert.ok(knock > 0.299 && knock < 0.801);
    }
  }
});

test("the hidden speeds meet on the slant from the table, inside the pool", () => {
  for (const l of many) {
    const at = l.starts.map((x, i) => x + l.hidden[i] * 20);
    const s = narrowestStrip(at, l.maxSlant);
    assert.ok(s.gap < 1e-6);
    assert.ok(Math.abs(s.b * 11 - l.slant) < 1e-6);
    assert.ok(Math.max(...at) < 42.001 && Math.min(...at) > 0);
  }
});

test("opening speeds never make a line by themselves", () => {
  for (const l of [...many, ...free]) {
    assert.ok(closestMoment(l.starts, l.speeds, timeToWall(l.starts, l.speeds), l.maxSlant).gap > l.tolerance);
  }
});

test("locked boats are on course, and three of them line up only once", () => {
  for (const l of many.filter((l) => l.locks)) {
    assert.equal(l.locked.length, l.locks);
    for (const i of l.locked) assert.ok(!l.offLanes.includes(i));
    const threes = l.locked.flatMap((a, x) => l.locked.slice(x + 1).flatMap((b, y) => l.locked.slice(x + y + 2).map((c) => [a, b, c])));
    const clear = threes.filter((t) => lockDrift(t, l.speeds) >= 0.3);
    assert.ok(clear.length > 0);
    const [i, j, k] = clear[0];
    // How far the middle one is from the line through the other two.
    const bend = (t) => {
      const at = (n) => l.starts[n] + l.speeds[n] * t;
      return at(j) - at(i) - ((j - i) / (k - i)) * (at(k) - at(i));
    };
    assert.ok(Math.abs(bend(20)) < 1e-6);
    for (let t = 0; t <= 40; t += 0.5) if (t !== 20) assert.ok(Math.abs(bend(t)) >= 0.3 * Math.abs(t - 20) - 1e-6);
  }
});

test("free play keeps odd requests within what it can build", () => {
  const straight = makeFree({ off: 40, tolerance: 0 }, 1);
  assert.equal(straight.off, 12);
  assert.equal(straight.tolerance, 4);
  assert.equal(makeFree({ off: 12, tolerance: 0, diagonal: true }, 1).tolerance, 3);
  assert.equal(makeFree({ off: 3, tolerance: 0 }, 1).tolerance, 2);
  assert.equal(makeFree({ off: 3, tolerance: 99 }, 1).tolerance, 5);
});

test("free play picks a tolerance to match the kind of line when none is given", () => {
  assert.equal(makeFree({ off: 3 }, 1).tolerance, 3.5);
  assert.equal(makeFree({ off: 3, diagonal: true }, 1).tolerance, 3);
});

test("levels 1 to 6 go straight across, 7 to 10 may lean", () => {
  for (const l of LEVELS) {
    assert.equal(l.maxSlant, l.level <= 6 ? 0 : MAX_SLANT);
    assert.equal(l.slant === 0, l.level <= 6);
  }
});

test("free play goes straight across unless diagonals are switched on", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const straight = makeFree({ off: 3, tolerance: 3 }, seed);
    assert.equal(straight.slant, 0);
    assert.equal(straight.maxSlant, 0);
    const lean = makeFree({ off: 3, tolerance: 3, diagonal: true }, seed);
    assert.ok(Math.abs(lean.slant) >= 6 && Math.abs(lean.slant) <= 20);
    assert.equal(lean.maxSlant, MAX_SLANT);
  }
});
