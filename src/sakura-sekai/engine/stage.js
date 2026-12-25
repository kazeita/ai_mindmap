// ROUGH VERSION. The camera behind the title and the visual novel.
export function createStage(ctx) {
  let scene = null;
  return {
    set(key) { scene = key; },
    // Called by camera.js while the phase is title or story. Return true if you placed the camera.
    shot(/* camera, dt, t */) { return false; },
    update() {},
  };
}
