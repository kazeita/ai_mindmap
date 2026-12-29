// Pointer and keyboard to game calls.

import { LANES } from "./engine/line.js";
import { SPEED_STEP } from "./engine/levels.js";

export const PX_PER_SPEED = 80; // CSS pixels of drag for 1 m/s

// layout needs laneAt(y): CSS pixels from the top of the canvas to lane 0-11, or null outside the lanes.
// It is read at each press, so a layout that updates itself on resize keeps working.
// onLane(lane) runs when the keyboard picks a lane.
// Returns a function that ends any hold and takes everything off again.
export function attachInput(canvas, game, layout, { onLane } = {}) {
  let pointer = null; // { id, x }
  let space = false;

  const before = { touchAction: canvas.style.touchAction, tabIndex: canvas.getAttribute("tabindex") };
  canvas.style.touchAction = "none"; // drags on the pool are ours, the rest of the page still scrolls
  if (before.tabIndex === null) canvas.tabIndex = 0;

  function onDown(e) {
    if (pointer || space || (e.pointerType === "mouse" && e.button !== 0)) return;
    pointer = { id: e.pointerId, x: e.clientX };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    game.press(layout.laneAt(e.clientY - canvas.getBoundingClientRect().top));
  }

  function onMove(e) {
    if (e.pointerId !== pointer?.id) return;
    game.dragBy((e.clientX - pointer.x) / PX_PER_SPEED);
  }

  function onUp(e) {
    if (e.pointerId !== pointer?.id) return;
    pointer = null;
    game.release();
  }

  function endSpace() {
    if (!space) return;
    space = false;
    game.release();
  }

  function pick(lane) {
    game.select(lane);
    onLane?.(lane);
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { selected } = game.view();
    if (e.key === "ArrowDown") pick(selected === null ? 0 : Math.min(LANES - 1, selected + 1));
    else if (e.key === "ArrowUp") pick(selected === null ? LANES - 1 : Math.max(0, selected - 1));
    else if (e.key === "ArrowRight") game.nudge(SPEED_STEP);
    else if (e.key === "ArrowLeft") game.nudge(-SPEED_STEP);
    else if (e.key === " ") {
      if (!space && !pointer) {
        space = true;
        game.press(null);
      }
    } else return;
    e.preventDefault(); // arrows and space would scroll the page
  }

  function onKeyUp(e) {
    if (e.key === " ") endSpace();
  }

  const listeners = {
    pointerdown: onDown,
    pointermove: onMove,
    pointerup: onUp,
    pointercancel: onUp,
    lostpointercapture: onUp,
    keydown: onKeyDown,
    keyup: onKeyUp,
    blur: endSpace,
  };
  for (const [name, fn] of Object.entries(listeners)) canvas.addEventListener(name, fn);

  return function detach() {
    for (const [name, fn] of Object.entries(listeners)) canvas.removeEventListener(name, fn);
    if (pointer || space) game.release();
    pointer = null;
    space = false;
    canvas.style.touchAction = before.touchAction;
    if (before.tabIndex === null) canvas.removeAttribute("tabindex");
  };
}
