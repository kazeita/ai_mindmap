import { useEffect, useRef, useState } from "react";
import { loadEngine } from "./device.js";
import { grab, onProgress, progress } from "./download.js";
import { isMuted } from "./engine/sound.js";
import { STORY } from "./engine/story.js";
import Novel from "./Novel.jsx";
import Hud from "./Hud.jsx";
import Fps from "./Fps.jsx";
import "./sakura.css";

const QUALITY = ["low", "mid", "high"];
const CHOICE = "sakura.graphics"; // the graphics level the player has picked
const picked = () => { try { return localStorage.getItem(CHOICE); } catch { return null; /* storage is off */ } };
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

// How much of the game has arrived, in MB. Once all of it is here the bar stays full while the world is made.
function Loading() {
  const [{ got, all }, show] = useState(progress);
  useEffect(() => onProgress(() => show(progress())), []);
  const share = all ? got / all : 0, mb = (bytes) => (bytes / 1e6).toFixed(1), text = STORY.megabytes.replace("{got}", mb(got)).replace("{all}", mb(all));
  return (
    <div className="sakura-load">
      <p><span>{share < 1 ? STORY.downloading : `${STORY.loading}…`}</span> {all > 0 && <b>{text}</b>}</p>
      <div role="progressbar" aria-label={STORY.downloading} aria-valuenow={Math.round(share * 100)} aria-valuetext={text}><i style={{ transform: `scaleX(${share})` }} /></div>
    </div>
  );
}

// The page around the 3D world: title, visual novel, play, and the end card.
export default function SakuraWolves({ active = true }) {
  const root = useRef(null);
  const [game, setGame] = useState(null);
  const [phase, setPhase] = useState("title");
  const [ready, setReady] = useState(false);
  const [level, setLevel] = useState(() => new URLSearchParams(window.location.search).get("quality") ?? picked());

  useEffect(() => {
    let g = null, off = null, here = true;
    const debug = new URLSearchParams(window.location.search).has("debug");
    // The big files travel next to the engine's code, not after it. If one fails, the engine asks again.
    grab("model").catch(() => {}); if (!debug && !isMuted()) grab("song").catch(() => {});
    // Making the world keeps the browser busy for a while, so let it draw the title first.
    const timer = setTimeout(async () => {
      const { createGame } = await loadEngine(); // a phone and a PC get different ones
      if (!here) return;
      const canvas = document.createElement("canvas"); canvas.className = "sakura-canvas"; root.current.prepend(canvas);
      const made = await createGame(canvas, { debug, quality: level }); // the PC's version is made in small steps
      if (!here) { made.dispose(); canvas.remove(); return; }
      g = made;
      off = g.ctx.events.on("phase", setPhase);
      setGame(g);
      g.ready.then(() => here && setReady(true), () => here && setReady(true));
    }, 30);
    return () => { here = false; clearTimeout(timer); off?.(); if (g) { g.dispose(); g.ctx.canvas.remove(); } setGame(null); };
  }, [level]);

  // ?debug=manual leaves the clock to the test harness.
  useEffect(() => {
    if (!game) return undefined;
    const manual = new URLSearchParams(window.location.search).get("debug") === "manual";
    const sync = () => (active && !document.hidden && !manual ? game.play() : game.pause());
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [game, active]);

  // M: sound on or off. F: the frame counter, also there from the start with ?fps in the address.
  const [muted, setMuted] = useState(false), [fps, setFps] = useState(() => new URLSearchParams(window.location.search).has("fps"));
  useEffect(() => { if (game) setMuted(game.ctx.sound.muted); }, [game]);
  const hush = () => { const yes = !game.ctx.sound.muted; game.ctx.sound.mute(yes); setMuted(yes); };
  useEffect(() => {
    if (!game || !active) return undefined;
    const key = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key.toLowerCase() === "m") hush();
      if (e.key.toLowerCase() === "f") setFps((on) => !on);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [game, active]);

  const pick = (q) => { try { localStorage.setItem(CHOICE, q); } catch { /* storage is off */ } setReady(false); setPhase("title"); setLevel(q); };
  const levels = <Graphics level={game ? game.ctx.quality : level} onPick={pick} />;

  return (
    <div className="sakura" ref={root}>
      {phase === "title" && (
        <div className="sakura-title">
          <h1>{STORY.title}</h1>
          <p>{STORY.goal}</p>
          {ready ? <button className="sakura-go" onClick={() => game.story()}>{STORY.start}</button> : <Loading />}
          {ready && levels}
          <small>{STORY.warning}{built && <><br />{STORY.ui.updated.replace("{date}", built)}</>}</small>
        </div>
      )}
      {game && phase === "story" && <Novel game={game} onDone={() => game.begin()} />}
      {game && (phase === "play" || phase === "stolen") && <Hud game={game} phase={phase} levels={levels} />}
      {game && phase !== "title" && <button className="sakura-sound" aria-pressed={!muted} aria-label={STORY.controls.mute.does} title={`${STORY.controls.mute.does} (${STORY.controls.mute.desktop})`} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { if (phase === "play") e.currentTarget.blur(); hush(); }}>♪</button>}
      {game && fps && <Fps game={game} />}
    </div>
  );
}
