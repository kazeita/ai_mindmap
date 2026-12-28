import test from "node:test";
import assert from "node:assert/strict";
import { makePack, thinkPack } from "./wolfBrain.js";

// While the circle closes she must see the piece the moon is missing, wherever the camera stands.
test("howling wolves stay clear of the missing piece", () => {
  const girl = { x: 0, y: 13, z: 0 }, moonDir = { x: 0, y: 0.27, z: -0.963 }, half = 0.31, dt = 1 / 30;
  let hidden = 0, frames = 0;
  for (const eye of [{ x: 0, y: 14, z: 5 }, { x: 4, y: 14, z: 4 }, { x: -4, y: 13, z: 6 }]) {
    for (let seed = 1; seed <= 20; seed++) {
      let n = seed * 7919, t = 0; const pack = makePack(() => (n = (n * 16807) % 2147483647) / 2147483647);
      const step = (resting) => {
        thinkPack(pack, { girl, moons: 1, hunting: true, resting, moonDir, eye, half, time: t }, dt); t += dt;
        for (const w of pack.wolves) if (w.mode === "carry") w.mode = "chase"; // nobody wins in this test
      };
      while (t < 8 + seed) step(false);
      for (const from = t; t < from + 12;) {
        step(true);
        if (t < from + 3) continue; // time to get out of the way
        frames++;
        if (pack.wolves.some((w) => { const on = eye.z - w.z, at = (w.x - eye.x) / (on * half); return on > 0 && at > -0.35 && at < 0.75; })) hidden++;
      }
    }
  }
  assert.ok(hidden / frames < 0.02, `hidden ${((100 * hidden) / frames).toFixed(1)}% of the time`);
});
