import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { PAGES, SITE } from "./pages.js";

const android = new URL("../../android/", import.meta.url);
const { site, apps } = JSON.parse(readFileSync(new URL("apps.json", android), "utf8"));

test("every tab has an Android app, and every app a tab", () => {
  assert.equal(site, SITE.url);
  assert.deepEqual(apps.map((a) => a.path).sort(), PAGES.map((p) => p.path).sort());
});

test("every Android app has a valid key, its own icon and a download link", () => {
  const readme = readFileSync(new URL("README.md", android), "utf8");
  assert.equal(new Set(apps.map((a) => a.key)).size, apps.length);
  for (const { key } of apps) {
    assert.match(key, /^[a-z][a-z0-9]*$/);
    assert.ok(existsSync(new URL(`app/src/${key}/res/drawable/ic_app.xml`, android)), key);
    assert.ok(readme.includes(`/android/${key}.apk`), key);
  }
});
