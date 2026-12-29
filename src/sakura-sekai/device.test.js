import assert from "node:assert/strict";
import test from "node:test";
import { isPhone } from "./device.js";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
const WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36";
const LINUX = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36";

test("phones and tablets get the light version", () => {
  assert.equal(isPhone({ userAgent: IPHONE, maxTouchPoints: 5 }, true), true);
  assert.equal(isPhone({ userAgent: ANDROID, maxTouchPoints: 5 }, true), true);
  assert.equal(isPhone({ userAgent: ANDROID, maxTouchPoints: 5 }, false), true); // with a mouse plugged in
  assert.equal(isPhone({ userAgent: MAC, maxTouchPoints: 5 }, false), true); // an iPad with a trackpad
  assert.equal(isPhone({ userAgent: LINUX, maxTouchPoints: 5 }, true), true); // a phone that asks for the desktop page
});

test("a PC gets the full version, also with a touch screen", () => {
  assert.equal(isPhone({ userAgent: WINDOWS, maxTouchPoints: 0 }, false), false);
  assert.equal(isPhone({ userAgent: WINDOWS, maxTouchPoints: 10 }, false), false);
  assert.equal(isPhone({ userAgent: MAC, maxTouchPoints: 0 }, false), false);
});

test("the address can pick one", () => {
  assert.equal(isPhone({ userAgent: WINDOWS }, false, "phone"), true);
  assert.equal(isPhone({ userAgent: IPHONE }, true, "pc"), false);
});
