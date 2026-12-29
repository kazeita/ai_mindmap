import { useEffect, useMemo, useRef, useState } from "react";
import { createGame } from "./engine/game.js";
import { FREE, LEVELS } from "./engine/levels.js";
import { loadProgress, saveStars } from "./engine/progress.js";
import { attachInput } from "./input.js";
import { createLayout, LANES } from "./render/layout.js";
import { createPool, PHOTO_AT } from "./render/pool.js";
import "./swim-lanes.css";

// Levels people can open. The rest are in the table but not balanced yet.
const OPEN = [1, 3];
const PHOTO_AT_REDUCED = 0.8;

const newSeed = () => Math.floor(Math.random() * 1e9);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

function Stars({ count }) {
  return (
    <span className="swim-stars" role="img" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => <span key={n} className={n <= count ? "is-on" : ""}>★</span>)}
    </span>
  );
}

function hint(play, hud) {
  if (hud.phase === "rewinding") return "Someone touched the wall. Back to the start!";
  if (hud.lane !== null && hud.locked) return `Lane ${hud.lane + 1} is locked, and already on course`;
  if (hud.held) return "Slow while you hold";
  if (play.level === 1) return "Drag lanes so all 12 caps meet their rings";
  if (play.level === 3) return "Locked swimmers are on course. Who isn't?";
  return "Get all 12 caps on one straight line, at any angle";
}

function lean(win) {
  const metres = Math.abs(win.b * 11);
  return metres < 1 ? "Straight across the pool" : `Leaning ${metres.toFixed(0)} m, lane 1 to 12`;
}

export default function SwimLanes({ active = true }) {
  const stage = useRef(null);
  const canvas = useRef(null);
  const [play, setPlay] = useState({ level: OPEN[0] });
  const [options, setOptions] = useState({ off: 4, tolerance: 3 });
  const [stars, setStars] = useState(loadProgress);
  const [hud, setHud] = useState({ phase: "swimming", drags: 0, par: 0, held: false, lane: null, locked: false, speed: 0 });
  const [photo, setPhoto] = useState(null); // { src, win, drags, par }

  const game = useMemo(
    () => createGame(play.free ? { free: play.free, seed: play.seed } : { level: play.level }),
    [play],
  );

  useEffect(() => {
    setPhoto(null);
    const layout = createLayout();
    const pool = createPool(canvas.current, layout);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let before = 0;
    let detach = null;
    let shown = "";
    let taken = false;

    const draw = (dt) => {
      const view = game.view();
      pool.draw(view, dt, motion.matches);
      const lane = view.held ?? view.selected ?? null;
      const next = {
        phase: view.phase,
        drags: view.drags,
        par: view.par,
        held: view.slow,
        lane,
        locked: lane !== null && view.swimmers[lane].locked,
        speed: lane === null ? 0 : view.swimmers[lane].speed,
      };
      const key = JSON.stringify(next);
      if (key !== shown) {
        shown = key;
        setHud(next);
      }
      if (view.phase !== "won") {
        if (taken) setPhoto(null);
        taken = false;
      } else if (!taken && view.phaseTime >= (motion.matches ? PHOTO_AT_REDUCED : PHOTO_AT)) {
        taken = true;
        // Take the picture before the flash is drawn over it.
        pool.draw({ ...view, phaseTime: Math.min(view.phaseTime, PHOTO_AT) }, 0, motion.matches);
        setPhoto({ src: canvas.current.toDataURL("image/jpeg", 0.85), win: view.win, drags: view.drags, par: view.par });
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
    setPhoto(null);
    toPool(e);
  };
  const open = (e, next) => {
    setPlay(next);
    toPool(e);
  };
  const free = (change = {}) => {
    const next = { ...options, ...change };
    // With the whole pool off course there is less time per swimmer, so allow a looser line.
    if (next.off === LANES) next.tolerance = Math.max(3, next.tolerance);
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
    <div className="swim">
      <header className="swim-top">
        <h1>{won ? "One line!" : play.free ? "Free play" : `Level ${play.level}`}</h1>
        <p className="swim-hint">{won ? "" : hint(play, hud)}</p>
        <p className="swim-drags">{won ? `${plural(hud.drags, "drag")}, par ${hud.par}` : `Drags ${hud.drags}, par ${hud.par}`}</p>
      </header>

      <div className="swim-stage" ref={stage}>
        <canvas
          ref={canvas}
          className="swim-pool"
          tabIndex={0}
          role="application"
          aria-label="Pool with 12 lanes. Up and down pick a lane, left and right change its speed, space slows the pool."
        />
        {photo && (
          <div className="swim-card" role="dialog" aria-label="One line!" onKeyDown={ignoreRepeats}>
            <img src={photo.src} alt="All twelve swimmers on one gold line" />
            <div className="swim-card-text">
              <Stars count={photo.win.stars} />
              <p><b>{lean(photo.win)}</b></p>
              <p>{plural(photo.drags, "drag")}, par {photo.par}. All 12 caps within {photo.win.gap.toFixed(2)} m of straight.</p>
              <div className="swim-row">
                <button onClick={again}>Play again</button>
                {play.free
                  ? <button className="is-main" autoFocus onClick={() => free()}>New pool</button>
                  : nextLevel
                    ? <button className="is-main" autoFocus onClick={(e) => open(e, { level: nextLevel })}>Level {nextLevel}</button>
                    : <button className="is-main" autoFocus onClick={() => free()}>Free play</button>}
              </div>
            </div>
          </div>
        )}
      </div>

      <footer className="swim-bottom">
        <nav className="swim-levels" aria-label="Levels">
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
        <div className="swim-row">
          <button aria-current={!!play.free || undefined} onClick={() => free()}>Free play</button>
          <button onClick={again}>Restart</button>
        </div>
        {play.free && (
          <div className="swim-free">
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
                type="range" min={FREE.minTolerance} max={FREE.maxTolerance} step={0.5} value={options.tolerance}
                onChange={(e) => free({ tolerance: Number(e.target.value) })}
              />
            </label>
          </div>
        )}
      </footer>
      <p className="swim-quiet" aria-live="polite">
        {hud.lane !== null && `Lane ${hud.lane + 1}, ${hud.locked ? "locked, " : ""}${hud.speed.toFixed(2)} metres a second`}
      </p>
    </div>
  );
}
