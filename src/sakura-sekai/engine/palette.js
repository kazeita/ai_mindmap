// The colours in use right now. As moons are watched the world moves from one
// ART.beats entry to the next; everything drawn holds these same Color objects,
// so one change here reaches every material.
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
    // Go to a beat, at once or over `art.beatBlend` seconds.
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
      if (u >= 1) return;
      u = Math.min(1, u + dt / (art.beatBlend || 4));
      apply();
    },
  };
  function apply() {
    const e = u * u * (3 - 2 * u);
    for (const k of keys) {
      if (color[k]) color[k].lerpColors(from[k], to[k], e);
      else num[k] = from[k] + (to[k] - from[k]) * e;
    }
  }
  palette.set(0, true);
  events.on("moon", ({ count }) => palette.set(count));
  events.on("reset", () => palette.set(0));
  return palette;
}
