import test from "node:test";
import assert from "node:assert/strict";
import { createPace, isLate } from "./pace.js";

const run = (pace, frames, late) => { for (let i = 0; i < frames; i++) pace.frame(late(i)); };

test("a 30 fps camera on a healthy screen is not late, also on a 30 Hz one", () => {
  assert.equal(isLate({ missed: 0, gap: 1 / 60, rate: 30 }), false);
  assert.equal(isLate({ missed: 0, gap: 1 / 30, rate: 30 }), false);
});

test("skipped pictures and a stalled screen are late", () => {
  assert.equal(isLate({ missed: 1, gap: 1 / 60, rate: 30 }), true);
  assert.equal(isLate({ missed: 0, gap: 1 / 20, rate: 30 }), true);
});

test("sharpness starts capped and stays put on a fast device", () => {
  const pace = createPace(3);
  run(pace, 2000, (i) => i % 10 === 0);
  assert.deepEqual([pace.ratio, pace.detail, pace.steps], [1.5, 1, 0]);
});

test("a slow device loses sharpness first, then detail, and then stops", () => {
  const pace = createPace(3), seen = [];
  for (let i = 0; i < 2000; i++) if (pace.frame(true)) seen.push([+pace.ratio.toFixed(2), pace.detail]);
  assert.deepEqual(seen, [[1.23, 1], [1.01, 1], [0.83, 1], [0.8, 1], [0.8, 0.5]]);
});

test("slow first frames and frames after a pause are forgiven", () => {
  const pace = createPace(2);
  run(pace, 89, () => true);
  pace.settle();
  run(pace, 89, () => true);
  assert.equal(pace.steps, 0);
});
