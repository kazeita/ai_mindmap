import { useEffect, useRef, useState } from "react";
import { createGame } from "./engine/index.js";
import { STORY } from "./engine/story.js";
import Novel from "./Novel.jsx";
import Hud from "./Hud.jsx";
import "./sakura.css";

// The page around the 3D world: title, visual novel, play, and the end card.
export default function SakuraWolves({ active = true }) {
  const canvas = useRef(null);
  const [game, setGame] = useState(null);
  const [phase, setPhase] = useState("title");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const g = createGame(canvas.current, { debug: q.has("debug"), quality: q.get("quality") });
    const off = g.ctx.events.on("phase", setPhase);
    setGame(g);
    let here = true;
    g.ready.then(() => here && setReady(true), () => here && setReady(true));
    return () => { here = false; off(); g.dispose(); setGame(null); };
  }, []);

  // ?debug=manual leaves the clock to the test harness.
  useEffect(() => {
    if (!game) return undefined;
    const manual = new URLSearchParams(window.location.search).get("debug") === "manual";
    const sync = () => (active && !document.hidden && !manual ? game.play() : game.pause());
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [game, active]);

  return (
    <div className="sakura">
      <canvas ref={canvas} className="sakura-canvas" />
      {game && phase === "title" && (
        <div className="sakura-title">
          <h1>{STORY.title}</h1>
          <p>{STORY.goal}</p>
          {ready ? <button onClick={() => game.story()}>{STORY.start}</button> : <p>{STORY.loading}…</p>}
          <small>{STORY.warning}</small>
        </div>
      )}
      {game && phase === "story" && <Novel game={game} onDone={() => game.begin()} />}
      {game && (phase === "play" || phase === "stolen") && <Hud game={game} phase={phase} />}
    </div>
  );
}
