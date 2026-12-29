import test from "node:test";
import assert from "node:assert/strict";
import { MAX_SLANT, closestMoment, mostInStrip, narrowestStrip } from "./line.js";
import { seededRandom } from "./levels.js";

const line = (a, b) => Array.from({ length: 12 }, (_, i) => a + b * i);
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test("a straight line has no gap, at any slant up to the limit", () => {
  for (const b of [-2, -1.3, -0.5, 0, 0.7, 1.6, 2]) {
    const s = narrowestStrip(line(25, b), MAX_SLANT);
    near(s.gap, 0);
    near(s.a, 25);
    near(s.b, b);
  }
});

test("steeper than 2 m per lane is not a line", () => {
  near(narrowestStrip(line(10, 2.5), MAX_SLANT).gap, 0.5 * 11);
});

test("the gap is the width of the strip along the lanes", () => {
  const xs = line(12, 1.2).map((x, i) => x + (i % 2 ? 1.5 : -1.5));
  const s = narrowestStrip(xs, MAX_SLANT);
  near(s.gap, 3);
  xs.forEach((x, i) => assert.ok(Math.abs(x - s.a - s.b * i) <= s.gap / 2 + 1e-9));
});

test("no slant on a fine grid beats the strip it finds", () => {
  const random = seededRandom(7);
  for (let n = 0; n < 100; n++) {
    const xs = Array.from({ length: 12 }, () => random() * 40);
    const { gap } = narrowestStrip(xs, MAX_SLANT);
    for (let b = -2; b <= 2; b += 0.01) {
      const ys = xs.map((x, i) => x - b * i);
      assert.ok(gap <= Math.max(...ys) - Math.min(...ys) + 1e-9);
    }
  }
});

test("mostInStrip counts the ones on the line and leaves out the others", () => {
  const xs = line(20, -1);
  assert.equal(mostInStrip(xs, 1, MAX_SLANT), 12);
  xs[4] += 6;
  xs[9] -= 6;
  assert.equal(mostInStrip(xs, 1, MAX_SLANT), 10);
});

test("closestMoment finds the time a line forms, also in one big step", () => {
  const speeds = [1, 1.4, 0.7, 1.9, 1.1, 0.6, 1.3, 1.5, 0.9, 1.8, 1.2, 0.8];
  const starts = line(24, 1).map((x, i) => x - speeds[i] * 9);
  const best = closestMoment(starts, speeds, 20, MAX_SLANT);
  near(best.t, 9, 1e-4);
  near(best.gap, 0, 1e-4);
});

test("with a limit of 0 only straight across counts", () => {
  const flat = narrowestStrip(line(25, 0), 0);
  near(flat.gap, 0);
  const lean = narrowestStrip(line(25, 1), 0);
  assert.ok(Object.is(lean.b, 0));
  near(lean.gap, 11); // first bow to last bow
  near(lean.a, 30.5);
  assert.equal(mostInStrip(line(25, 1), 3, 0), 4);
  const speeds = line(1, 0.1);
  const best = closestMoment(line(25, 0).map((x, i) => x - speeds[i] * 9), speeds, 20, 0);
  near(best.t, 9, 1e-4);
});
