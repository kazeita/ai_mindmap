// ROUGH VERSION. Keyboard and drag to look. Everything the player can do ends
// up in this one small object, whatever device it came from.
export function createInput(ctx) {
  const { canvas } = ctx;
  const input = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, jump: false, leap: false };
  const held = new Set(), off = [];
  const on = (el, type, fn) => { el.addEventListener(type, fn); off.push(() => el.removeEventListener(type, fn)); };
  const axis = (neg, pos) => (pos.some((k) => held.has(k)) ? 1 : 0) - (neg.some((k) => held.has(k)) ? 1 : 0);
  const sync = () => {
    input.move.x = axis(["KeyA", "ArrowLeft"], ["KeyD", "ArrowRight"]);
    input.move.y = axis(["KeyS", "ArrowDown"], ["KeyW", "ArrowUp"]);
  };
  on(window, "keydown", (e) => {
    if (ctx.state.phase !== "play" || e.repeat) return;
    held.add(e.code); sync();
    if (e.code === "Space") { input.jump = true; e.preventDefault(); }
    if (e.code === "KeyE") input.leap = true;
  });
  on(window, "keyup", (e) => { held.delete(e.code); sync(); });
  on(window, "blur", () => { held.clear(); sync(); });
  on(canvas, "pointermove", (e) => { if (e.buttons) { input.look.x += e.movementX * 0.004; input.look.y += e.movementY * 0.004; } });
  return Object.assign(input, {
    endFrame() { input.look.x = input.look.y = 0; input.jump = input.leap = false; },
    dispose() { off.forEach((f) => f()); },
  });
}
