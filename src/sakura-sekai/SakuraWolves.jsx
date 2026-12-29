import { useEffect, useRef, useState } from "react";
import { createGame } from "./engine/index.js";
import { QUALITY, firstLevel, lower, opened, opening, pickLevel, tooMuch } from "./engine/level.js";
import { STORY } from "./engine/story.js";
import Novel from "./Novel.jsx";
import Hud from "./Hud.jsx";
import "./sakura.css";

const built = typeof __BUILT__ === "string" ? new Date(__BUILT__).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

// Low, Medium, High. Another level means other textures, shaders and trees, so the whole world is made again.
function Graphics({ level, onPick }) {
  return (
    <div className="sakura-levels" role="group" aria-label={STORY.ui.graphics}>
      <span>{STORY.ui.graphics}</span>
      {QUALITY.map((q) => <button key={q} aria-pressed={q === level} onClick={() => q !== level && onPick(q)}>{STORY.ui.levels[q]}</button>)}
    </div>
  );
}

// The page around the 3D world: title, visual novel, play, and the end card.
export default function SakuraWolves({ active = true }) {
  const root = useRef(null);
  const [game, setGame] = useState(null);
  const [phase, setPhase] = useState("title");
  const [ready, setReady] = useState(false);
  const [level, setLevel] = useState(() => new URLSearchParams(window.location.search).get("quality") ?? firstLevel());
  const [again, setAgain] = useState(0); // goes up when the world has to be made once more
  const [none, setNone] = useState(false); // no 3D graphics in this browser

  useEffect(() => {
    let g = null, off = null, here = true, back = null;
    const remake = () => { setReady(false); setPhase("title"); setAgain((n) => n + 1); };
    // The browser took the graphics card away. In the background: make the world again when the player is back.
    // In plain sight: this level is too much for the device.
    const lost = () => {
      if (!here || again > 3) return;
      if (document.hidden) document.addEventListener("visibilitychange", back = () => { document.removeEventListener("visibilitychange", back); remake(); });
      else { tooMuch(level); setLevel(lower(level)); remake(); }
    };
    const leave = () => { if (document.hidden) opened(); }; // closed while it was loading: the level isn't to blame
    document.addEventListener("visibilitychange", leave); window.addEventListener("pagehide", opened);
    // Making the world keeps the browser busy for a while, so let it draw the title first.
    const timer = setTimeout(() => {
      const canvas = document.createElement("canvas"); canvas.className = "sakura-canvas"; root.current.prepend(canvas);
      canvas.addEventListener("webglcontextlost", lost);
      opening(level);
      try { g = createGame(canvas, { debug: new URLSearchParams(window.location.search).has("debug"), quality: level }); }
      catch (error) { console.error(error); opened(); canvas.remove(); setNone(true); return; }
      off = g.ctx.events.on("phase", setPhase);
      setGame(g);
      g.ready.then(() => here && setReady(true), () => here && setReady(true));
    }, 30);
    return () => {
      here = false; clearTimeout(timer); off?.(); opened();
      document.removeEventListener("visibilitychange", leave); document.removeEventListener("visibilitychange", back); window.removeEventListener("pagehide", opened);
      if (g) { g.dispose(); g.ctx.canvas.remove(); } setGame(null);
    };
  }, [level, again]);

  // ?debug=manual leaves the clock to the test harness.
  useEffect(() => {
    if (!game) return undefined;
    const manual = new URLSearchParams(window.location.search).get("debug") === "manual";
    const sync = () => (active && !document.hidden && !manual ? game.play() : game.pause());
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [game, active]);

  const pick = (q) => { pickLevel(q); setReady(false); setPhase("title"); setLevel(q); };
  const levels = <Graphics level={game ? game.ctx.quality : level} onPick={pick} />;

  return (
    <div className="sakura" ref={root}>
      {phase === "title" && (
        <div className="sakura-title">
          <h1>{STORY.title}</h1>
          <p>{STORY.goal}</p>
          {ready ? <button className="sakura-go" onClick={() => game.story()}>{STORY.start}</button> : <p className="sakura-wait">{none ? STORY.ui.noWebgl : `${STORY.loading}…`}</p>}
          {ready && levels}
          <small>{STORY.warning}{built && <><br />{STORY.ui.updated.replace("{date}", built)}</>}</small>
        </div>
      )}
      {game && phase === "story" && <Novel game={game} onDone={() => game.begin()} />}
      {game && (phase === "play" || phase === "stolen") && <Hud game={game} phase={phase} levels={levels} />}
    </div>
  );
}
