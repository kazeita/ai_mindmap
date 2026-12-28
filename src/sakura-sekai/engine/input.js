// ROUGH VERSION. Keyboard and drag to look. Everything the player can do ends
// up in this one small object, whatever device it came from.
export function createInput(ctx) {
  const { canvas } = ctx;
  const input = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, zoom: 0, jump: false, leap: false, tap: false }; // zoom: plus is closer
  const held = new Set(), off = [];
  const on = (el, type, fn, how) => { el.addEventListener(type, fn, how); off.push(() => el.removeEventListener(type, fn, how)); };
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
  // Measured from the last place, because Safari on phones reports no movementX for a finger.
  const last = new Map(), gap = () => { const [a, b] = last.values(); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  on(canvas, "pointerdown", (e) => { input.tap = true; last.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); });
  on(canvas, "pointermove", (e) => {
    const p = last.get(e.pointerId);
    if (!p) return;
    if (last.size === 2) { // two fingers: closer or further away
      const before = gap(); p[0] = e.clientX; p[1] = e.clientY;
      input.zoom += Math.log(Math.max(20, gap()) / Math.max(20, before)); return;
    }
    const speed = e.pointerType === "touch" ? 0.007 : 0.004;
    input.look.x += (e.clientX - p[0]) * speed; input.look.y += (e.clientY - p[1]) * speed;
    p[0] = e.clientX; p[1] = e.clientY;
  });
  for (const type of ["pointerup", "pointercancel"]) on(canvas, type, (e) => last.delete(e.pointerId));
  on(canvas, "wheel", (e) => { e.preventDefault(); input.zoom -= Math.sign(e.deltaY) * Math.min(1, Math.abs(e.deltaY) / 100) * 0.13; }, { passive: false });
  return Object.assign(input, {
    endFrame() { input.look.x = input.look.y = input.zoom = 0; input.jump = input.leap = input.tap = false; },
    dispose() { off.forEach((f) => f()); },
  });
}
