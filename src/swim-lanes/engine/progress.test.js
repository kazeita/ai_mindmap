import test from "node:test";
import assert from "node:assert/strict";
import { loadProgress, saveStars } from "./progress.js";

const fake = (items = {}) => ({ items, getItem: (k) => items[k] ?? null, setItem: (k, v) => { items[k] = v; } });

test("the best stars are kept", () => {
  const s = fake();
  saveStars(1, 2, s);
  saveStars(3, 3, s);
  assert.deepEqual(saveStars(1, 1, s), { 1: 2, 3: 3 });
  assert.deepEqual(saveStars(1, 3, s), { 1: 3, 3: 3 });
  assert.deepEqual(loadProgress(s), { 1: 3, 3: 3 });
  assert.deepEqual(Object.keys(s.items), ["swimlanes.v1"]);
});

test("no storage, broken storage and broken data all just mean no stars yet", () => {
  const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("full"); } };
  assert.deepEqual(loadProgress(null), {});
  assert.deepEqual(loadProgress(broken), {});
  assert.deepEqual(saveStars(1, 2, broken), { 1: 2 });
  assert.deepEqual(loadProgress(fake({ "swimlanes.v1": "{oops" })), {});
  assert.deepEqual(loadProgress(fake({ "swimlanes.v1": '{"stars":{"1":3,"2":"x"}}' })), { 1: 3 });
});
