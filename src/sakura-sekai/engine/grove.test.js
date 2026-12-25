import test from "node:test";
import assert from "node:assert/strict";
import { makeGrove, pointOn } from "./grove.js";
import { canReach } from "./jump.js";

const grove = makeGrove();
const STOPS = [0.28, 0.55, 0.82];
const joins = (a, b) =>
  STOPS.some((s) => STOPS.some((t) => {
    const p = pointOn(a, s), q = pointOn(b, t);
    return canReach(Math.hypot(q.x - p.x, q.z - p.z), q.y - p.y);
  }));

test("the grove is the same every time", () => {
  assert.deepEqual(JSON.stringify(makeGrove().branches), JSON.stringify(grove.branches));
});

test("every branch can be reached from the ground by jumping", () => {
  const reached = new Set(grove.branches.filter((b) => {
    const p = pointOn(b, 0.55);
    return p.y - grove.heightAt(p.x, p.z) <= 4.6;
  }).map((b) => b.id));
  const queue = [...reached];
  while (queue.length) {
    const from = grove.branches[queue.pop()];
    for (const b of grove.branches) if (!reached.has(b.id) && joins(from, b)) { reached.add(b.id); queue.push(b.id); }
  }
  assert.equal(reached.size, grove.branches.length);
});

test("she can cross to another tree from every tree without touching the ground", () => {
  for (const tree of grove.trees) {
    const own = tree.branches.map((id) => grove.branches[id]);
    const ways = new Set(grove.branches.filter((b) => b.tree !== tree.id && own.some((o) => joins(o, b))).map((b) => b.tree));
    assert.ok(ways.size >= 1, `tree ${tree.id} is cut off`);
  }
});

test("no branch grows through another tree's trunk", () => {
  for (const b of grove.branches) for (const t of grove.trees) {
    if (t.id === b.tree) continue;
    for (let s = 0; s <= 1; s += 0.1) {
      const p = pointOn(b, s);
      assert.ok(Math.hypot(p.x - t.x, p.z - t.z) > t.r + 0.3, `branch ${b.id} meets tree ${t.id}`);
    }
  }
});

test("there is room above most branches, and between the trees", () => {
  let low = 0;
  for (const b of grove.branches) {
    const tight = grove.branches.some((o) => o !== b && [0.2, 0.4, 0.6, 0.8].some((s) => STOPS.some((t) => {
      const p = pointOn(b, s), q = pointOn(o, t), up = q.y - p.y;
      return up > 0.3 && up < 2.2 && Math.hypot(q.x - p.x, q.z - p.z) < 1.5;
    })));
    if (tight) low++;
  }
  assert.ok(low < grove.branches.length * 0.08, `${low} branches have another one at head height`);
  for (const a of grove.trees) for (const b of grove.trees) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 14);
});
