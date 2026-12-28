#!/usr/bin/env node
// Takes pictures of the game with time driven by hand (npm run dev first).
//   node studio/shot.mjs <out.png> [options]
//   --phase title|story|play   where to start (default play: a new run)
//   --js "…"       code run in the page before the picture; g = game, s = state, c = ctx
//   --phone        390x844 with touch     --size WxH   another size
//   --quality low|mid|high (default mid)  --scale 2    sharper picture
//   --film 8,0.1   a sheet of 8 pictures, 0.1 seconds apart, to judge movement
//   --each "…"     code run before every picture of the film (move the camera here)
//   --url http://localhost:3000
// Prints the phase, draw calls, triangles, whatever --js returned, and any page error.
import { createRequire } from "node:module";
let playwright;
try { playwright = await import("playwright"); } catch { playwright = createRequire("/opt/node22/lib/node_modules/")("playwright"); }
const { chromium, devices } = playwright.default ?? playwright;
const a = process.argv.slice(2);
const opt = (k, d) => (a.includes(`--${k}`) ? a[a.indexOf(`--${k}`) + 1] : d);
const [width, height] = opt("size", "1280x720").split("x").map(Number);
const deviceScaleFactor = Number(opt("scale", 1));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const { defaultBrowserType, ...phone } = devices["iPhone 13"];
const page = await browser.newPage(a.includes("--phone") ? { ...phone, viewport: { width: 390, height: 844 }, deviceScaleFactor } : { viewport: { width, height }, deviceScaleFactor });
page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|_vercel|ERR_TUNNEL|Failed to load resource/.test(m.text()) && console.log(m.type(), m.text().slice(0, 900)));
await page.goto(`${opt("url", "http://localhost:3000")}/sakura-sekai?debug=manual&quality=${opt("quality", "mid")}`);
await page.waitForFunction(() => window.__sakura, null, { timeout: 60000 });
await page.evaluate(() => window.__sakura.ready);
const info = await page.evaluate(({ js, phase }) => {
  const g = window.__sakura, s = g.ctx.state, c = g.ctx;
  if (phase === "play") g.begin();
  if (phase === "story") g.story();
  g.step(0.3);
  const out = js ? new Function("g", "s", "c", js)(g, s, c) : undefined;
  c.renderer.info.autoReset = false; c.renderer.info.reset();
  g.render();
  const { calls, triangles } = c.renderer.info.render;
  return { phase: s.phase, moons: s.moons, calls, triangles, out };
}, { js: opt("js"), phase: opt("phase", "play") });
console.log(JSON.stringify(info));
// The drawing buffer is cleared once shown, so draw again right before the picture.
const snap = async (options) => {
  await page.evaluate(() => { window.__sakura.render(); requestAnimationFrame(() => window.__sakura.render()); });
  return page.screenshot({ timeout: 120000, ...options });
};
if (!opt("film")) await snap({ path: a[0] });
else {
  const [count, gap] = opt("film").split(",").map(Number), frames = [];
  for (let i = 0; i < count; i++) {
    await page.evaluate(({ gap, each }) => {
      const g = window.__sakura;
      if (gap) g.step(gap, Math.min(1 / 30, gap));
      if (each) new Function("g", "s", "c", each)(g, g.ctx.state, g.ctx);
    }, { gap: i ? gap : 0, each: opt("each") });
    frames.push((await snap({ type: "jpeg", quality: 90 })).toString("base64"));
  }
  const cols = Math.ceil(Math.sqrt(count * (width > height ? 1 : 2.4))), w = Math.min(640, Math.floor(1920 / cols));
  const sheet = await browser.newPage({ viewport: { width: cols * w, height: 400 } });
  await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${w}px)">${frames.map((f) => `<img width=${w} src="data:image/jpeg;base64,${f}">`).join("")}`);
  await sheet.waitForFunction(() => [...document.images].every((i) => i.complete));
  await sheet.screenshot({ path: a[0], fullPage: true });
}
await browser.close();
