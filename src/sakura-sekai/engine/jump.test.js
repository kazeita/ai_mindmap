import test from "node:test";
import assert from "node:assert/strict";
import { makeGrove, pointOn } from "./grove.js";
import { alongJump, canReach, pickPeak, pickTarget, planJump, planLeap, roomOn, spotsOf, walkOf } from "./jump.js";
import { TUNE } from "./tune.js";

const grove = makeGrove();
const spots = spotsOf(grove);
const around = Array.from({ length: 16 }, (_, i) => [Math.sin((i / 16) * Math.PI * 2), Math.cos((i / 16) * Math.PI * 2)]);
const dirTo = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { dirX: (b.x - a.x) / d, dirZ: (b.z - a.z) / d }; };

test("from every place on a branch some jump is possible, whichever way she faces", () => {
  for (const s of spots) for (const [dirX, dirZ] of around) for (const pitch of [-0.6, 0, 0.6]) {
    const out = pickTarget(grove, s, { dirX, dirZ, pitch, skip: s.branch }, { branch: -1 });
    assert.ok(out, `branch ${s.branch} is a dead end`);
    assert.notEqual(out.branch, s.branch);
    assert.ok(canReach(Math.hypot(out.x - s.x, out.z - s.z), out.y - s.y));
  }
});

test("from every treetop she can jump to another tree", () => {
  for (const tree of grove.trees) for (const [dirX, dirZ] of around) {
    const out = pickTarget(grove, tree.crown, { from: "top", dirX, dirZ, pitch: -0.2, leave: tree.id }, { branch: -1 });
    assert.ok(out && grove.branches[out.branch].tree !== tree.id, `treetop ${tree.id}`);
  }
});

test("from the ground a branch is always in reach", () => {
  for (let x = -60; x <= 60; x += 2) for (let z = -60; z <= 60; z += 2) {
    if (Math.hypot(x, z) > grove.radius) continue;
    const at = grove.collide({ x, z, y: grove.heightAt(x, z) }, 0.35);
    if (!grove.trees.some((t) => Math.hypot(t.x - at.x, t.z - at.z) < TUNE.ground.stray)) continue; // player.js keeps her this near the trees
    at.y = grove.heightAt(at.x, at.z);
    assert.ok(pickTarget(grove, at, { from: "ground", dirX: 0, dirZ: -1 }, { branch: -1 }), `ground at ${x}, ${z}`);
  }
});

test("a jump starts and ends exactly where it should and never goes through a trunk", () => {
  let worst = Infinity;
  for (const s of spots) for (const [dirX, dirZ] of around) for (const pitch of [-0.5, 0.05, 0.5]) {
    const to = pickTarget(grove, s, { dirX, dirZ, pitch, skip: s.branch }, { branch: -1 });
    const plan = planJump(grove, s, to), a = alongJump(plan, 0, {}), b = alongJump(plan, 1, {});
    assert.ok(Math.hypot(a.x - s.x, a.y - s.y, a.z - s.z) < 1e-6 && Math.hypot(b.x - to.x, b.y - to.y, b.z - to.z) < 1e-6);
    assert.ok(plan.time > 0.3 && plan.time < 2.2, `a jump of ${plan.time} s`);
    worst = Math.min(worst, roomOn(plan, grove.trees));
  }
  assert.ok(worst > 0.12, `only ${worst.toFixed(2)} m between her and a trunk`);
});

test("the leap ends on the treetop, floats above it and never goes down on the way up", () => {
  for (const s of spots) {
    const tree = grove.trees[grove.branches[s.branch].tree], plan = planLeap(s, tree), p = {};
    let top = -Infinity, y = s.y;
    for (let u = 0; u <= 0.5; u += 0.02) { alongJump(plan, u, p); assert.ok(p.y >= y - 1e-6); y = p.y; }
    for (let u = 0; u <= 1; u += 0.02) top = Math.max(top, alongJump(plan, u, p).y);
    alongJump(plan, 1, p);
    assert.ok(Math.hypot(p.x - tree.crown.x, p.y - tree.crown.y, p.z - tree.crown.z) < 1e-6);
    assert.ok(top > tree.crown.y + 3.5);
  }
});

test("looking up goes up, looking down goes down, and ahead means ahead", () => {
  let up = 0, down = 0, ahead = 0, n = 0, m = 0;
  for (const s of spots) for (const [dirX, dirZ] of around) {
    const face = { dirX, dirZ, skip: s.branch };
    const reach = spots.filter((o) => o.branch !== s.branch && canReach(Math.hypot(o.x - s.x, o.z - s.z), o.y - s.y));
    const front = reach.filter((o) => { const d = dirTo(s, o); return d.dirX * dirX + d.dirZ * dirZ > 0.75; });
    if (front.some((o) => o.y > s.y + 1.5) && front.some((o) => o.y < s.y - 2)) {
      n++;
      if (pickTarget(grove, s, { ...face, pitch: 0.6 }, { branch: -1 }).y > s.y + 1) up++;
      if (pickTarget(grove, s, { ...face, pitch: -0.6 }, { branch: -1 }).y < s.y - 1) down++;
    }
    if (front.length) { m++; const o = pickTarget(grove, s, face, { branch: -1 }), d = dirTo(s, o); if (d.dirX * dirX + d.dirZ * dirZ > 0.6) ahead++; }
  }
  assert.ok(up / n > 0.95, `up ${(up / n).toFixed(2)}`);
  assert.ok(down / n > 0.95, `down ${(down / n).toFixed(2)}`);
  assert.ok(ahead / m > 0.97, `ahead ${(ahead / m).toFixed(2)}`);
});

test("she can walk on every branch without leaning into the trunk", () => {
  for (const b of grove.branches) {
    const { lo, hi } = walkOf(grove, b);
    assert.ok(lo < 0.3 && hi > 0.9);
    for (let t = lo; t <= hi; t += 0.05) assert.ok(Number.isFinite(pointOn(b, t).y));
  }
});

test("the leap picks this tree while it counts, and a neighbour once it is done", () => {
  for (const s of spots) {
    const tree = grove.branches[s.branch].tree;
    assert.equal(pickPeak(grove, s, tree, 0, -1, new Set()), tree);
    const next = pickPeak(grove, s, tree, 0, -1, new Set([tree]));
    assert.ok(next >= 0 && next !== tree, `from branch ${s.branch}`);
  }
});
