import { useEffect, useMemo, useRef, useState } from "react";
import { createGame } from "./engine/game.js";
import { FREE, LEVELS, freeTolerance, minFreeTolerance } from "./engine/levels.js";
import { loadProgress, saveStars } from "./engine/progress.js";
import { attachInput } from "./input.js";
import { createLayout } from "./render/layout.js";
import { createPool, CARD_AT } from "./render/pool.js";
import "./boat-lanes.css";

// Levels people can open. The rest are in the table but not balanced yet.
const OPEN = [1, 3, 7];
const CARD_AT_REDUCED = 0.8;

const newSeed = () => Math.floor(Math.random() * 1e9);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Stars({ count }) {
  return (
    <span className="boats-stars" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => <span key={n} className={n <= count ? "is-on" : ""}>★</span>)}
    </span>
  );
}

// Keep these under about 45 characters: the header gives them one line on a phone.
function hint(play, hud) {
  if (hud.phase === "rewinding") return "Shore reached. Drifting back for another go";
  if (hud.lane !== null && hud.locked) return `Lane ${hud.lane + 1} is locked, and already on course`;
  if (hud.held) return "Slow while you hold";
  if (play.level === 1) return "Drag lanes to line up all 12, straight across";
  if (play.level === 3) return "Locked boats will line up straight across";
  if (play.level === 7) return "New: from here on, the line can lean";
  return hud.leans ? "Line up all 12 boats, at any angle" : "Line up all 12 boats, straight across";
}

export default function BoatLanes({ active = true }) {
  const stage = useRef(null);
  const canvas = useRef(null);
  const [play, setPlay] = useState({ level: OPEN[0] });
  const [options, setOptions] = useState({ off: 4, tolerance: freeTolerance(false), diagonal: false });
  const [stars, setStars] = useState(loadProgress);
  const [hud, setHud] = useState({ phase: "swimming", drags: 0, par: 0, leans: false, held: false, lane: null, locked: false, speed: 0 });
  const [result, setResult] = useState(null); // { stars, drags, par, side }

  const game = useMemo(
    () => createGame(play.free ? { free: play.free, seed: play.seed } : { level: play.level }),
    [play],
  );

  useEffect(() => {
    setResult(null);
    const layout = createLayout();
    const pool = createPool(canvas.current, layout);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let before = 0;
    let detach = null;
    let shown = "";
    let shownCard = false;

    const draw = (dt) => {
      const view = game.view();
      pool.draw(view, dt, motion.matches);
      const lane = view.held ?? view.selected ?? null;
      const next = {
        phase: view.phase,
        drags: view.drags,
        par: view.par,
        leans: view.maxSlant > 0,
        held: view.slow,
        lane,
        locked: lane !== null && view.boats[lane].locked,
        speed: lane === null ? 0 : view.boats[lane].speed,
      };
      const key = JSON.stringify(next);
      if (key !== shown) {
        shown = key;
        setHud(next);
      }
      if (view.phase !== "won") {
        if (shownCard) setResult(null);
        shownCard = false;
      } else if (!shownCard && view.phaseTime >= (motion.matches ? CARD_AT_REDUCED : CARD_AT)) {
        shownCard = true;
        const { win, drags, par } = view;
        // On a wide screen the card sits beside the gold line instead of on top of it.
        setResult({ stars: win.stars, drags, par, side: win.a + win.b * 5.5 > 25 ? "left" : "right" });
        if (play.level) setStars(saveStars(play.level, view.win.stars));
      }
    };
    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.1, Math.max(0, (now - before) / 1000));
      before = now;
      game.update(dt);
      draw(dt);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      detach?.();
      detach = null;
    };
    const sync = () => {
      if (!active || document.hidden) return pause();
      if (frame) return;
      before = performance.now();
      detach = attachInput(canvas.current, game, layout);
      frame = requestAnimationFrame(tick);
    };

    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return; // the tab is hidden
      pool.resize(width, height);
      draw(0);
    });
    watch.observe(stage.current);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      pause();
      watch.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [game, active, play.level]);

  // Buttons pressed from the keyboard hand it to the pool. After a tap that would only draw a focus frame.
  const toPool = (e) => {
    if (e.detail === 0) canvas.current.focus({ preventScroll: true });
  };
  const again = (e) => {
    game.restart();
    setResult(null);
    toPool(e);
  };
  const open = (e, next) => {
    setPlay(next);
    toPool(e);
  };
  const free = (change = {}) => {
    const next = { ...options, ...change };
    // Straight-across and diagonal lines each have their own usual width.
    if ("diagonal" in change) next.tolerance = freeTolerance(next.diagonal);
    next.tolerance = Math.max(next.tolerance, minFreeTolerance(next.off, next.diagonal));
    setOptions(next);
    setPlay({ free: next, seed: newSeed() });
  };
  // A win can come while space is still down. Its repeats must not press the button that just took focus.
  const ignoreRepeats = (e) => {
    if (e.repeat && (e.key === " " || e.key === "Enter")) e.preventDefault();
  };
  const nextLevel = play.level ? OPEN[OPEN.indexOf(play.level) + 1] : undefined;
  const won = hud.phase === "won";

  return (
    <div className="boats">
      <header className="boats-top">
        <h1>{won ? "One line!" : play.free ? "Free play" : `Level ${play.level}`}</h1>
        <p className="boats-hint">{won ? "" : hint(play, hud)}</p>
        <p className="boats-drags">{won ? `${plural(hud.drags, "drag")}, par ${hud.par}` : `Drags ${hud.drags}, par ${hud.par}`}</p>
      </header>

      <div className="boats-stage" ref={stage}>
        <canvas
          ref={canvas}
          className="boats-pool"
          tabIndex={0}
          role="application"
          aria-label="Water with 12 boats, one in each lane. Up and down pick a lane, left and right change its speed, space slows everything down."
        />
        {result && (
          <div className={`boats-card is-${result.side}`} role="dialog" aria-label="Congrats!" onKeyDown={ignoreRepeats}>
            <h2>Congrats!</h2>
            <Stars count={result.stars} />
            <p>All 12 in one line with {plural(result.drags, "drag")}.</p>
            <div className="boats-row">
              <button onClick={again}>Play again</button>
              {play.free
                ? <button className="is-main" autoFocus onClick={() => free()}>New boats</button>
                : nextLevel
                  ? <button className="is-main" autoFocus onClick={(e) => open(e, { level: nextLevel })}>Level {nextLevel}</button>
                  : <button className="is-main" autoFocus onClick={() => free()}>Free play</button>}
            </div>
          </div>
        )}
      </div>

      <footer className="boats-bottom">
        <nav className="boats-levels" aria-label="Levels">
          {LEVELS.map(({ level }) => {
            const ready = OPEN.includes(level);
            const best = stars[level] ?? 0;
            return (
              <button
                key={level}
                disabled={!ready}
                aria-current={play.level === level || undefined}
                aria-label={ready ? `Level ${level}, ${plural(best, "star")}` : `Level ${level}, not open yet`}
                title={ready ? undefined : "Not open yet"}
                onClick={(e) => open(e, { level })}
              >
                {level}
                {ready && <small aria-hidden="true">{"★".repeat(best)}<i>{"★".repeat(3 - best)}</i></small>}
              </button>
            );
          })}
        </nav>
        <div className="boats-row">
          <button aria-current={!!play.free || undefined} onClick={() => free()}>Free play</button>
          <button onClick={again}>Restart</button>
        </div>
        {play.free && (
          <div className="boats-free">
            <label>
              Off course <b>{options.off}</b>
              <input
                type="range" min={FREE.minOff} max={FREE.maxOff} step={1} value={options.off}
                onChange={(e) => free({ off: Number(e.target.value) })}
              />
            </label>
            <label>
              Line within <b>{options.tolerance} m</b>
              <input
                type="range" min={minFreeTolerance(options.off, options.diagonal)} max={FREE.maxTolerance} step={0.5} value={options.tolerance}
                onChange={(e) => free({ tolerance: Number(e.target.value) })}
              />
            </label>
            <label className="is-switch">
              <input type="checkbox" role="switch" checked={options.diagonal} onChange={(e) => free({ diagonal: e.target.checked })} />
              Diagonal lines
            </label>
          </div>
        )}
      </footer>
      <p className="boats-quiet" aria-live="polite">
        {hud.lane !== null && `Lane ${hud.lane + 1}, ${hud.locked ? "locked, " : ""}${hud.speed.toFixed(2)} metres a second`}
      </p>
    </div>
  );
}
