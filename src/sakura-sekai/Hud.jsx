// FIRST VERSION. What is on screen during a run, touch controls, and the end card.
import { useEffect, useState } from "react";
import { STORY } from "./engine/story.js";
import { TUNE } from "./engine/tune.js";

// What is said about a caught moon: every third one brings her something.
function moonLine(count) {
  const { first, wings, gold, lines } = STORY.moon, row = count / TUNE.wings.moons - 1;
  if (count === 1) return first;
  if (row === 0) return wings;
  return gold[row - 1]?.replace("{n}", count) ?? lines[count % lines.length];
}

export default function Hud({ game, phase, levels }) {
  const { state, events, input, coarse } = game.ctx;
  const [moons, setMoons] = useState(state.moons), [glow, setGlow] = useState(0), [say, setSay] = useState(null), [warn, setWarn] = useState(false), [big, setBig] = useState(null), [atTop, setAtTop] = useState(false);
  useEffect(() => {
    const timers = [], later = (f, ms) => timers.push(setTimeout(f, ms));
    const tell = (text) => { setSay(text); later(() => setSay((s) => (s === text ? null : s)), 5000); };
    tell(STORY.hints.jump);
    const shout = (text) => { setBig(text); later(() => setBig((s) => (s === text ? null : s)), 1100); };
    const { ring, hints } = STORY;
    let taught = false, hops = 0, here = 0; // hops in all, and on this treetop, without a wolf: whoever hops again and again may be looking for the way off
    const offs = [
      events.on("moon", ({ count, perfect }) => { setMoons(count); shout(perfect ? ring.perfect : ring.caught); tell(moonLine(count)); }),
      events.on("reset", () => { setMoons(0); setGlow(0); setWarn(false); setAtTop(false); tell(STORY.hints.jump); }),
      events.on("glow", ({ step, full }) => { setGlow(step); if (full && !taught) { taught = true; tell(STORY.hints.leap); } }),
      events.on("jump", ({ leap, hop }) => { setAtTop(!!(leap || hop)); if (!hop) here = 0; else if (!state.watch && !state.wolves.some((w) => w.mode === "aim" || w.mode === "dive")) { hops++; here++; if (hops <= 2 || here >= 2) tell(coarse ? hints.off.touch : hints.off.desktop); } if (leap) { setGlow(0); setSay(coarse ? hints.watch.touch : hints.watch.desktop); } }),
      events.on("miss", ({ kind, tries }) => { shout(ring[kind]); if (tries) setSay(tries === 1 ? ring.left.one : ring.left.many.replace("{n}", tries)); else tell(ring.gone); }),
      events.on("warn", () => { setWarn(true); later(() => setWarn(false), 900); }),
    ];
    return () => { offs.forEach((off) => off()); timers.forEach(clearTimeout); };
  }, [events, coarse]);
  // Thumb on the left walks; the rest of the screen looks around.
  const stick = {
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e) => {
      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const b = e.currentTarget.getBoundingClientRect(), cut = (v) => Math.max(-1, Math.min(1, v));
      input.move.x = cut((e.clientX - b.left - b.width / 2) / (b.width / 2.4)); input.move.y = cut(-(e.clientY - b.top - b.height / 2) / (b.height / 2.4));
    },
    onPointerUp: () => { input.move.x = input.move.y = 0; }, onPointerCancel: () => { input.move.x = input.move.y = 0; },
  };
  if (phase === "stolen") return (
    <div className="sakura-end">
      <h2>{STORY.end.title}</h2>
      <p>{moons ? STORY.end.lines[moons % STORY.end.lines.length] : STORY.end.none}</p>
      <p><b>{moons === 1 ? STORY.end.moons.one : STORY.end.moons.many.replace("{n}", moons)}</b> · {state.record ? STORY.end.newBest : STORY.end.best.replace("{n}", state.best)}</p>
      <button className="sakura-go" autoFocus onClick={() => game.begin()}>{STORY.end.again}</button>
      {levels}
    </div>
  );
  return (
    <>
      <p className="sakura-moons">{STORY.ui.moons} {moons}</p>
      {big ? <p className="sakura-warn is-low">{big}</p> : warn && !state.watch && <p className="sakura-warn">{STORY.wolf.warn}</p>}
      {say && <p className={coarse ? "sakura-say is-touch" : "sakura-say"}>{say}</p>}
      {!atTop && <p className="sakura-stone">{"●".repeat(glow)}{"○".repeat(3 - glow)} {!coarse && `${STORY.controls.leap.desktop}: ${STORY.controls.leap.does}`}</p>}
      {!coarse && !atTop && <p className="sakura-keys">{[STORY.controls.move, STORY.controls.look, STORY.controls.jump].map((c) => `${c.desktop}: ${c.does}`).join("  ·  ")}</p>}
      {coarse && <>
        <div className="sakura-stick" {...stick} />
        <button className="sakura-leap" disabled={glow < 3} onPointerDown={() => { input.leap = true; }}>{STORY.controls.leap.touch}</button>
        <button className="sakura-jump" onPointerDown={() => { input.jump = true; }}>{STORY.controls.jump.touch}</button>
      </>}
    </>
  );
}
