// The colours in use right now. Every caught moon turns the world into the next
// night of ART.beats at once (post.js lets the change run out from her as a wave of
// light). Everything drawn holds these same Color objects, so one change here
// reaches every material.
export function createPalette(ctx) {
  const { THREE, art, events } = ctx;
  const beats = art.beats, last = beats.length - 1;
  const isColor = (v) => Number.isInteger(v) && v > 0xffff; // the numbers in a beat are all small
  const keys = Object.keys(beats[0]).filter((k) => typeof beats[0][k] === "number");
  const color = {}, num = {}, from = {}, to = {};
  for (const k of keys) {
    if (isColor(beats[0][k])) { color[k] = new THREE.Color(); from[k] = new THREE.Color(); to[k] = new THREE.Color(); }
    else num[k] = from[k] = to[k] = beats[0][k];
  }
  let u = 1;
  const palette = {
    color, num,
    // Go to a beat, at once or over `art.beatBlend` seconds. The moon itself never jumps: it
    // grows and climbs slowly to its new place, or the camera that frames it would jump too.
    set(index, now = false) {
      const beat = beats[Math.max(0, Math.min(last, index))];
      for (const k of keys) {
        if (color[k]) { from[k].copy(color[k]); to[k].set(beat[k]); }
        else { from[k] = num[k]; to[k] = beat[k]; }
      }
      u = now ? 1 : 0;
      apply();
    },
    update(dt) {
      for (const k of ["moonSize", "moonUp"]) num[k] += Math.max(-dt * 0.4, Math.min(dt * 0.4, to[k] - num[k]));
      if (u >= 1) return;
      u = Math.min(1, u + dt / (art.beatBlend || 4));
      apply();
    },
  };
  function apply() {
    const e = u * u * (3 - 2 * u);
    for (const k of keys) {
      if (color[k]) color[k].lerpColors(from[k], to[k], e);
      else if (k !== "moonSize" && k !== "moonUp") num[k] = from[k] + (to[k] - from[k]) * e;
    }
  }
  palette.set(0, true);
  events.on("moon", ({ count }) => {
    const g = ctx.state.girl; ctx.post.freeze(g.x, g.y + 1, g.z);
    palette.set(count > last ? 1 + ((count - 1) % last) : count, true); // after the last night they come round again
    if (count > last) num.lift = 1; // but what has risen stays up
  });
  events.on("reset", () => palette.set(0));
  return palette;
}
