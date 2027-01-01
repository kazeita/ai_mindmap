import { test } from "node:test";
import assert from "node:assert/strict";
import { grab, progress, receive, release } from "./download.js";

const answer = (...parts) => async () => new Response(new ReadableStream({ start(c) { for (const p of parts) c.enqueue(new Uint8Array(p)); c.close(); } }));

test("a download counts its bytes and hands them over in order", async () => {
  const file = { got: 0, all: 5 }, seen = [];
  const data = await receive("x", file, () => seen.push([file.got, file.all]), answer([1, 2], [3, 4, 5]));
  assert.deepEqual([...new Uint8Array(data)], [1, 2, 3, 4, 5]);
  assert.deepEqual(seen, [[2, 5], [5, 5], [5, 5]]);
});

test("a wrong or unknown size never shows more than everything, and ends full", async () => {
  const file = { got: 0, all: 0 };
  await receive("x", file, () => assert.ok(file.got <= file.all), answer([1, 2], [3]));
  assert.equal(file.got, file.all);
});

test("a file that isn't there is an error", async () => {
  await assert.rejects(receive("x", { got: 0, all: 1 }, () => {}, async () => new Response("", { status: 404 })));
});

test("what was here once stays counted when it is asked for again", async (t) => {
  t.mock.method(globalThis, "fetch", answer([1, 2], [3]));
  await grab("model"); release("model");
  const again = grab("model");
  assert.deepEqual(progress(), { got: 3, all: 3 });
  await again;
  assert.deepEqual(progress(), { got: 3, all: 3 });
});
