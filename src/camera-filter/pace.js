// Slow device: lose sharpness first, then the widest glow. Same steps as `adapt` in
// sakura-sekai/engine/index.js, with one difference: a game counts a frame as slow when it takes
// over 1/40 s, but most cameras only give 30 pictures a second, so that would call every phone slow.
// Here a frame is late when a camera picture was skipped or the screen itself fell behind the camera.
const SHARPEST = 1.5, FLOOR = 0.8;

export const isLate = ({ missed, gap, rate }) => missed > 0 || gap > 1.3 / rate;

export function createPace(screenRatio) {
  let seen = 0, slow = 0;
  const pace = {
    ratio: Math.min(screenRatio, SHARPEST),
    detail: 1,
    steps: 0, // how many times it had to go down
    // Call once per drawn picture. True when ratio or detail changed.
    frame(late) {
      if (++seen < 90) return false; // the first frames are always slow
      slow = late ? slow + 1 : Math.max(0, slow - 1);
      if (slow < 45) return false;
      slow = 0; seen = 45;
      if (pace.ratio > FLOOR) pace.ratio = Math.max(FLOOR, pace.ratio * 0.82);
      else if (pace.detail > 0.5) pace.detail = 0.5;
      else return false;
      pace.steps++;
      return true;
    },
    // After a pause or a camera change, don't judge the first frames.
    settle() { seen = slow = 0; },
  };
  return pace;
}
