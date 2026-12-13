import { useEffect, useMemo, useRef, useState } from "react";
import "@fontsource-variable/fraunces/soft.css";
import "./today.css";

const KEY = "today:intention";
const todayStamp = () => new Date().toLocaleDateString("en-CA");

function loadIntention() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved?.date === todayStamp() ? saved.text : "";
  } catch {
    return "";
  }
}

// With reduced motion the poster frame stands in for the video.
const REDUCED_MOTION = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Specks of light drifting up through the morning air. Fixed seeds so the
// scene looks the same on every visit.
const MOTES = Array.from({ length: 18 }, (_, i) => {
  const r = (n) => ((Math.sin(i * 97.13 + n * 13.7) + 1) / 2);
  return {
    left: `${6 + r(1) * 88}%`,
    top: `${45 + r(2) * 45}%`,
    size: 2 + r(3) * 3,
    delay: `${3 + r(4) * 8}s`,
    duration: `${10 + r(5) * 10}s`,
  };
});

function Intention() {
  const [text, setText] = useState(loadIntention);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const input = useRef(null);

  useEffect(() => {
    if (editing) input.current?.focus();
  }, [editing]);

  const save = (e) => {
    e.preventDefault();
    const value = draft.trim();
    if (!value) return;
    localStorage.setItem(KEY, JSON.stringify({ date: todayStamp(), text: value }));
    setText(value);
    setEditing(false);
  };

  if (text && !editing) {
    return (
      <div className="td-intent td-intent-set">
        <span className="td-intent-label">Today I begin</span>
        <p className="td-intent-text">{text}</p>
        <button type="button" className="td-link" onClick={() => { setDraft(text); setEditing(true); }}>
          change
        </button>
      </div>
    );
  }

  return (
    <form className="td-intent" onSubmit={save}>
      <label htmlFor="td-input" className="td-intent-label">One small thing to begin today</label>
      <div className="td-field">
        <input
          id="td-input"
          ref={input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Write it here…"
          maxLength={120}
          autoComplete="off"
        />
        <button type="submit" disabled={!draft.trim()}>Begin</button>
      </div>
    </form>
  );
}

function Morning({ onReplay }) {
  const date = useMemo(
    () => new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" }),
    [],
  );
  return (
    <section className="td">
      <video
        className="td-video"
        src="/today/morning-road.mp4"
        poster="/today/morning-road.jpg"
        autoPlay={!REDUCED_MOTION}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
      <div className="td-scrim" />
      <div className="td-veil" />
      <div className="td-motes" aria-hidden="true">
        {MOTES.map((m, i) => (
          <span
            key={i}
            style={{ left: m.left, top: m.top, width: m.size, height: m.size, animationDelay: m.delay, animationDuration: m.duration }}
          />
        ))}
      </div>

      <div className="td-words">
        <p className="td-date">{date}</p>
        <h1>
          <span className="td-line td-line-1">The beginning of everything…</span>
          <span className="td-line td-line-2">Starts today.</span>
        </h1>
      </div>

      <div className="td-bottom">
        <Intention />
        <button type="button" className="td-link td-replay" onClick={onReplay}>
          ↺ watch the morning again
        </button>
      </div>
    </section>
  );
}

export default function Today() {
  const [run, setRun] = useState(0);
  return <Morning key={run} onReplay={() => setRun((n) => n + 1)} />;
}
