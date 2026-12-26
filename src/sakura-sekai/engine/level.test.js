import test from "node:test";
import assert from "node:assert/strict";
import { firstLevel, lower, opened, opening, pickLevel, tooMuch } from "./level.js";

const fresh = () => { const kept = new Map(); globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) }; return kept; };

test("everyone starts on high, and a picked level is kept", () => {
  fresh(); assert.equal(firstLevel(), "high");
  pickLevel("mid"); opening("mid"); opened(); assert.equal(firstLevel(), "mid");
  pickLevel("high"); assert.equal(firstLevel(), "high");
});

test("a level that breaks down while opening is not tried again and again", () => {
  fresh(); opening("high"); assert.equal(firstLevel(), "mid"); assert.equal(firstLevel(), "mid");
  opening("mid"); assert.equal(firstLevel(), "low");
  opening("low"); assert.equal(firstLevel(), "low");
  fresh(); pickLevel("high"); opening("high"); assert.equal(firstLevel(), "mid", "not even when the player picked it");
});

test("a level that hardly moves starts lower next time, unless the player picks it", () => {
  fresh(); tooMuch("high"); assert.equal(firstLevel(), "mid");
  pickLevel("high"); assert.equal(firstLevel(), "high");
  assert.equal(lower("low"), "low");
});

test("it works without storage and with nonsense in it", () => {
  globalThis.localStorage = { getItem() { throw new Error("off"); }, setItem() { throw new Error("off"); }, removeItem() { throw new Error("off"); } };
  opening("high"); opened(); assert.equal(firstLevel(), "high");
  fresh().set("sakura.graphics", "ultra"); assert.equal(firstLevel(), "high");
});
