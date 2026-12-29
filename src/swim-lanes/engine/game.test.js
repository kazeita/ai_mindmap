import test from "node:test";
import assert from "node:assert/strict";
import { REWIND_TIME, STILL_TIME, createGame, starsFor } from "./game.js";
import { LEVELS, generate, makeFree, makeLevel } from "./levels.js";

const FRAME = 1 / 60;

function run(game, seconds, until = () => false) {
  for (let t = 0; t < seconds; t += FRAME) {
    game.update(FRAME);
    if (until(game.view())) return true;
  }
  return false;
}
const isOver = (v) => v.phase !== "swimming";

function drag(game, lane, to) {
  const { speed } = game.view().swimmers[lane];
  game.press(lane);
  game.dragBy(to - speed);
  game.release();
}
const solve = (game, l) => l.offLanes.forEach((i) => drag(game, i, l.hidden[i]));

test("restoring the hidden speeds always wins, with three stars", () => {
  const cases = [
    ...LEVELS.map(({ level }) => [createGame({ level }), makeLevel(level)]),
    ...[1, 5, 7, 12].flatMap((off) => [1, 2, 3].map((seed) => [createGame({ free: { off, tolerance: 3 }, seed }), makeFree({ off, tolerance: 3 }, seed)])),
  ];
  for (const [game, l] of cases) {
    solve(game, l);
    run(game, 30, isOver);
    const v = game.view();
    assert.equal(v.phase, "won");
    assert.equal(v.drags, l.off);
    assert.equal(v.win.stars, 3);
    assert.ok(v.win.gap < 0.01, `the picture is straight, gap ${v.win.gap}`);
    assert.ok(Math.abs(v.time - 20) < 0.01);
  }
});

test("a diagonal wins, leaning either way, and so does straight across", () => {
  for (const [level, slant] of [[1, 10], [2, -12], [4, 0]]) {
    const game = createGame({ level });
    solve(game, makeLevel(level));
    run(game, 30, isOver);
    assert.equal(game.view().phase, "won");
    assert.ok(Math.abs(game.view().win.b * 11 - slant) < 0.01);
  }
});

test("a line other than the hidden one wins too", () => {
  // Everyone at one speed keeps the starts' shape, so aim all 12 at a new diagonal instead.
  const game = createGame({ free: { off: 12, tolerance: 3 }, seed: 5 });
  const { starts, slant } = makeFree({ off: 12, tolerance: 3 }, 5);
  let found = null;
  for (let time = 12; time <= 30 && !found; time += 0.5) {
    for (let b = -1.8; b <= 1.8 && !found; b += 0.1) {
      if (Math.abs(b - slant / 11) < 0.4) continue;
      for (let a = 10; a <= 45 && !found; a += 1) {
        const need = starts.map((x, i) => (a + b * i - x) / time);
        if (need.every((v, i) => v >= 0.5 && v <= 2.5 && a + b * i < 48)) found = need;
      }
    }
  }
  assert.ok(found, "the level has room for a second line");
  found.forEach((v, i) => drag(game, i, v));
  run(game, 40, isOver);
  assert.equal(game.view().phase, "won");
  assert.ok(Math.abs(game.view().win.b - slant / 11) > 0.2);
});

test("12 swimmers just outside the tolerance do not win", () => {
  // Level 1 with its one lane left a little off: the dip in the gap is then just that lane's miss.
  const l = makeLevel(1);
  const [lane] = l.offLanes;
  const results = new Set();
  for (let step = -8; step <= 8; step++) {
    const game = createGame({ level: 1 });
    drag(game, lane, l.hidden[lane] + step * 0.05);
    let least = Infinity;
    run(game, 40, (v) => { if (v.phase !== "rewinding") least = Math.min(least, v.strip.gap); return isOver(v); });
    const { phase, tolerance } = game.view();
    assert.equal(phase === "won", least <= tolerance + 1e-6, `smallest gap ${least}`);
    results.add(phase);
  }
  assert.deepEqual([...results].sort(), ["rewinding", "won"]);
});

test("the tolerance is the exact edge: 1 cm inside wins, 1 cm outside does not", () => {
  // The same puzzle and the same near miss, judged with two tolerances around its smallest gap.
  const l = makeFree({ off: 1, tolerance: 3 }, 8);
  const [lane] = l.offLanes;
  const near = l.hidden[lane] + (l.hidden[lane] < 1.2 ? 0.15 : -0.15);
  const play = (tolerance) => {
    assert.deepEqual(makeFree({ off: 1, tolerance }, 8).starts, l.starts);
    const game = createGame({ free: { off: 1, tolerance }, seed: 8 });
    drag(game, lane, near);
    let least = Infinity;
    run(game, 40, (v) => { if (v.phase !== "rewinding") least = Math.min(least, v.strip.gap); return isOver(v); });
    return { phase: game.view().phase, least };
  };
  const { least } = play(2);
  assert.ok(least > 2 && least < 5);
  assert.equal(play(least + 0.01).phase, "won");
  assert.equal(play(least - 0.01).phase, "rewinding");
});

test("left alone, a level ends at the wall, rewinds and starts over", () => {
  for (const { level } of LEVELS) {
    const game = createGame({ level });
    const first = game.view();
    assert.ok(run(game, 60, isOver));
    assert.equal(game.view().phase, "rewinding");
    assert.ok(Math.max(...game.view().swimmers.map((s) => s.x)) <= 50.001);
    game.update(REWIND_TIME / 2);
    assert.equal(game.view().phase, "rewinding");
    game.update(REWIND_TIME - game.view().phaseTime);
    assert.deepEqual(game.view(), first);
  }
});

test("a rewind puts back the speeds and the drag count", () => {
  const game = createGame({ level: 3 });
  const first = game.view();
  drag(game, 0, 2.5);
  assert.equal(game.view().drags, 1);
  run(game, 60, isOver);
  game.update(REWIND_TIME - game.view().phaseTime);
  assert.deepEqual(game.view(), first);
});

test("holding slows the pool to a fifth", () => {
  const game = createGame({ level: 1 });
  game.press(null);
  assert.equal(game.view().slow, true);
  game.update(1);
  assert.ok(Math.abs(game.view().time - 0.2) < 1e-9);
  game.release();
  game.update(1);
  assert.ok(Math.abs(game.view().time - 1.2) < 1e-9);
  assert.equal(game.view().drags, 0);
});

test("a line that forms while the player holds still wins, and the late release is harmless", () => {
  for (const lane of [null, 0]) {
    const game = createGame({ level: 1 });
    solve(game, makeLevel(1));
    run(game, 19);
    game.press(lane);
    assert.ok(run(game, 10, isOver));
    const v = game.view();
    assert.equal(v.phase, "won");
    assert.ok(Math.abs(v.time - 20) < 0.01, "at the straightest moment");
    assert.equal(v.slow, false);
    assert.equal(v.held, null);
    assert.equal(v.drags, 1);
    assert.equal(v.win.stars, 3);
    game.dragBy(1);
    game.release();
    assert.deepEqual(game.view(), v);
  }
});

test("a win waits until 0.5 s after the press or the last speed change, at any frame rate", () => {
  for (const dt of [1 / 144, FRAME, 0.07]) {
    const game = createGame({ level: 1 });
    const l = makeLevel(1);
    const [lane] = l.offLanes;
    game.press(lane);
    game.dragBy(l.hidden[lane] - l.speeds[lane]);
    game.release();
    run(game, 19.99);
    assert.equal(game.view().phase, "swimming");
    game.press(null); // the line is there now, but the hold has only just begun
    let real = 0;
    while (!isOver(game.view())) { game.update(dt); real += dt; }
    assert.equal(game.view().phase, "won");
    assert.ok(real >= STILL_TIME - 1e-6 && real < STILL_TIME + dt + 1e-6, `won after ${real} s`);
    assert.ok(game.view().win.gap <= game.view().tolerance);
  }
});

test("an active drag never wins, even with a line in place", () => {
  const l = makeLevel(1);
  const game = createGame({ level: 1 });
  solve(game, l);
  run(game, 19.5);
  const other = l.offLanes[0] === 0 ? 1 : 0;
  let inTolerance = 0;
  game.press(other);
  for (let i = 0; i < 300; i++) { // 1 s of pool time around the best moment
    if (i % 20 === 0) game.dragBy(i % 40 ? 0.05 : -0.05); // a change every third of a second
    game.update(FRAME);
    const v = game.view();
    assert.equal(v.phase, "swimming");
    if (v.strip.gap <= v.tolerance) inTolerance++;
  }
  assert.equal(inTolerance, 300);
  game.release();
  game.update(FRAME);
  assert.equal(game.view().phase, "won");
});

test("a changed speed in the winning hold counts as one drag", () => {
  const l = makeLevel(1);
  const [lane] = l.offLanes;
  const game = createGame({ level: 1 });
  game.press(lane);
  game.dragBy(l.hidden[lane] - l.speeds[lane]);
  assert.ok(run(game, 120, isOver));
  assert.equal(game.view().phase, "won");
  assert.equal(game.view().drags, 1);
  assert.equal(game.view().win.stars, 3);
  game.release();
  assert.equal(game.view().drags, 1);
});

test("keyboard changes while space is held also wait, and count once", () => {
  const l = makeLevel(1);
  const [lane] = l.offLanes;
  const game = createGame({ level: 1 });
  run(game, 1);
  game.press(null);
  game.select(lane);
  const steps = Math.round((l.hidden[lane] - l.speeds[lane]) / 0.05);
  for (let n = 0; n < Math.abs(steps); n++) game.nudge(Math.sign(steps) * 0.05);
  assert.ok(run(game, 120, isOver));
  assert.equal(game.view().phase, "won");
  assert.equal(game.view().drags, 1);
});

test("a hold that reaches the wall without a line rewinds and ends", () => {
  const game = createGame({ level: 1 });
  game.press(null);
  run(game, 300, isOver);
  assert.equal(game.view().phase, "rewinding");
  assert.equal(game.view().slow, false);
  game.release();
  game.update(REWIND_TIME);
  assert.equal(game.view().phase, "swimming");
  assert.equal(game.view().drags, 0);
});

test("one drag is press to release with a changed speed", () => {
  const game = createGame({ level: 1 });
  const { speed } = game.view().swimmers[0];
  const up = speed < 2 ? 1 : -1;
  game.press(0);
  game.dragBy(up * 0.3);
  game.dragBy(up * 0.1);
  assert.ok(Math.abs(game.view().swimmers[0].speed - speed - up * 0.1) < 1e-9, "measured from the press");
  assert.equal(game.view().drags, 0);
  game.release();
  assert.equal(game.view().drags, 1);

  game.press(0); // there and back is no drag
  game.dragBy(0.4);
  game.dragBy(0);
  game.release();
  game.press(0); // too small to change a step
  game.dragBy(0.02);
  game.release();
  game.press(null); // open water
  game.dragBy(1);
  game.release();
  assert.equal(game.view().drags, 1);
});

test("speeds snap to 0.05 and stay between 0.5 and 2.5", () => {
  const game = createGame({ level: 1 });
  game.press(4);
  game.dragBy(9);
  assert.equal(game.view().swimmers[4].speed, 2.5);
  game.dragBy(-9);
  assert.equal(game.view().swimmers[4].speed, 0.5);
  game.dragBy(0.333);
  const v = game.view().swimmers[4].speed;
  assert.ok(Math.abs(v * 20 - Math.round(v * 20)) < 1e-9);
});

test("a locked lane can be held, but its speed stays and it costs no drag", () => {
  const game = createGame({ level: 3 });
  const lane = makeLevel(3).locked[0];
  const { speed, locked } = game.view().swimmers[lane];
  assert.equal(locked, true);
  game.press(lane);
  game.dragBy(0.5);
  assert.equal(game.view().held, lane);
  assert.equal(game.view().slow, true);
  game.release();
  game.select(lane);
  game.nudge(0.05);
  assert.equal(game.view().swimmers[lane].speed, speed);
  assert.equal(game.view().drags, 0);
});

test("stars: par, par + 2, then any line", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 9].map((d) => starsFor(d, 2)), [3, 3, 2, 2, 1, 1]);
  const l = makeLevel(1);
  for (const [extra, stars] of [[0, 3], [2, 2], [4, 1]]) {
    const game = createGame({ level: 1 });
    const other = l.offLanes[0] === 0 ? 1 : 0;
    const { speed } = game.view().swimmers[other];
    for (let i = 0; i < extra; i++) drag(game, other, i % 2 ? speed : speed + 0.2);
    solve(game, l);
    run(game, 30, isOver);
    assert.equal(game.view().drags, 1 + extra);
    assert.equal(game.view().win.stars, stars);
  }
});

test("keyboard changes to one lane count as one drag until another lane is picked", () => {
  const game = createGame({ level: 1 });
  game.nudge(0.05); // no lane picked yet
  assert.equal(game.view().drags, 0);
  game.select(2);
  assert.equal(game.view().selected, 2);
  const { speed } = game.view().swimmers[2];
  const step = speed < 2 ? 0.05 : -0.05;
  for (let i = 0; i < 4; i++) game.nudge(step);
  assert.ok(Math.abs(game.view().swimmers[2].speed - speed - 4 * step) < 1e-9);
  assert.equal(game.view().drags, 1);
  for (let i = 0; i < 4; i++) game.nudge(-step);
  assert.equal(game.view().drags, 0, "back where it was");
  game.nudge(step);
  game.select(3);
  game.nudge(0.05);
  game.nudge(0.05);
  assert.equal(game.view().drags, 2);
  assert.equal(game.view().slow, false);
});

test("a level can be won with the keyboard alone", () => {
  const l = makeLevel(3);
  const game = createGame({ level: 3 });
  for (const i of l.offLanes) {
    game.select(i);
    const steps = Math.round((l.hidden[i] - l.speeds[i]) / 0.05);
    for (let n = 0; n < Math.abs(steps); n++) game.nudge(Math.sign(steps) * 0.05);
  }
  run(game, 30, isOver);
  assert.equal(game.view().win.stars, 3);
});

test("a won game stands still and ignores the player until restart", () => {
  const game = createGame({ level: 1 });
  const first = game.view();
  solve(game, makeLevel(1));
  run(game, 30, isOver);
  const { win } = game.view();
  game.press(1);
  game.dragBy(1);
  game.update(3);
  const v = game.view();
  assert.deepEqual(v.swimmers.map((s) => s.x), win.xs);
  assert.equal(v.slow, false);
  assert.ok(v.phaseTime >= 3);
  game.restart();
  assert.deepEqual(game.view(), first);
});

test("frame rate does not change the result", () => {
  const l = generate(LEVELS[2]);
  const ends = [1 / 144, 1 / 60, 1 / 7, 25].map((dt) => {
    const game = createGame({ level: 3 });
    solve(game, l);
    for (let t = 0; t < 30 && !isOver(game.view()); t += dt) game.update(dt);
    return game.view();
  });
  for (const v of ends) {
    assert.equal(v.phase, "won");
    assert.ok(Math.abs(v.time - ends[0].time) < 1e-3);
  }
});

test("changing a snapshot does not change the game", () => {
  const game = createGame({ level: 1 });
  const before = game.view();
  const v = game.view();
  v.swimmers[0].x = 99;
  v.rings[0] = 99;
  assert.deepEqual(game.view(), before);
});
