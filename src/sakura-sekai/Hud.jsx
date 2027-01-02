// FIRST VERSION. What is on screen during a run, touch controls, and the end card.
import { useEffect, useState } from "react";
import { STORY } from "./engine/story.js";
import { TUNE } from "./engine/tune.js";

export default function Hud({ game, phase, levels }) {
  const { state, events, input, coarse } = game.ctx;
  const [moons, setMoons] = useState(state.moons), [glow, setGlow] = useState(0), [say, setSay] = useState(null), [warn, setWarn] = useState(false), [big, setBig] = useState(null), [atTop, setAtTop] = useState(false), [road, setRoad] = useState(false), [top, setTop] = useState(""); // top: how the key for the treetop is shown, "", "ready" or "short"
  useEffect(() => {
    const timers = [], later = (f, ms) => timers.push(setTimeout(f, ms));
    const tell = (text) => { setSay(text); later(() => setSay((s) => (s === text ? null : s)), 5000); };
    tell(STORY.hints.jump);
    const shout = (text) => { setBig(text); later(() => setBig((s) => (s === text ? null : s)), 1100); };
    const { ring, hints } = STORY;
    let taught = false, crossed = false, fell = false, arrived = false, used = 0, shown = 0; // used: how often the player went up with the key
    const offs = [
      events.on("moon", ({ count, perfect }) => { setMoons(count); setRoad(true); shout(perfect ? ring.perfect : ring.caught); tell(count === 1 ? STORY.moon.first : count === TUNE.wings.moons ? STORY.moon.wings : STORY.moon.lines[count % STORY.moon.lines.length]); }),
      events.on("reset", () => { setMoons(0); setGlow(0); setWarn(false); setAtTop(false); setRoad(false); shown++; setTop(""); tell(STORY.hints.jump); }),
      events.on("glow", ({ step, full }) => { setGlow(step); if (full && !taught) { taught = true; if (coarse) tell(STORY.hints.leap); } }),
      events.on("jump", ({ leap, auto }) => { setAtTop(!!leap); if (leap && !auto) used++; if (leap) { setGlow(0); setSay(coarse ? hints.watch.touch : hints.watch.desktop); } }),
      events.on("rises", (up) => setSay((s) => (up ? hints.rises : s === hints.rises ? null : s))),
      events.on("peak", (can) => {
        const turn = ++shown; setTop(can ? "ready" : "");
        if (can && used >= 3) later(() => { if (turn === shown) setTop("short"); }, 2000);
      }),
      events.on("miss", ({ kind, tries }) => { shout(ring[kind]); if (tries) setSay(tries === 1 ? ring.left.one : ring.left.many.replace("{n}", tries)); else tell(ring.gone); }),
      events.on("land", ({ mode, mirror, garden }) => {
        setRoad(mode === "mirror" || garden);
        if (mode === "mirror" && mirror === 0 && !crossed) { crossed = true; tell(hints.mirrors); }
        if (garden) { shout(STORY.road.across); if (!arrived) { arrived = true; tell(hints.garden); } }
      }),
      events.on("fall", () => { if (!fell) { fell = true; tell(hints.fish); } }),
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
  const [before, after] = STORY.controls.leap[top || "ready"].split("{key}");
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
      {say && <p className={`sakura-say${coarse ? " is-touch" : road ? " is-high" : ""}`}>{say}</p>}
      {!coarse && top && !atTop && <p className={`sakura-top${warn ? " is-dim" : ""}`}>{before}<kbd>{STORY.controls.leap.desktop}</kbd>{after}</p>}
      {!atTop && <p className={`sakura-stone${!coarse && glow === 3 ? " is-full" : ""}`}>{"●".repeat(glow)}{"○".repeat(3 - glow)} {!coarse && `${STORY.controls.leap.desktop}: ${STORY.controls.leap.does}`}</p>}
      {!coarse && !atTop && <p className="sakura-keys">{[STORY.controls.move, STORY.controls.look, STORY.controls.jump].map((c) => `${c.desktop}: ${c.does}`).join("  ·  ")}</p>}
      {coarse && <>
        <div className="sakura-stick" {...stick} />
        <button className="sakura-leap" disabled={glow < 3} onPointerDown={() => { input.leap = true; }}>{STORY.controls.leap.touch}</button>
        <button className="sakura-jump" onPointerDown={() => { input.jump = true; }}>{STORY.controls.jump.touch}</button>
      </>}
    </>
  );
}
