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

function Scene() {
  return (
    <svg className="td-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <radialGradient id="td-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="55%" stopColor="#ffe7b8" />
          <stop offset="100%" stopColor="#ffd59a" />
        </radialGradient>
        <radialGradient id="td-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff2d6" stopOpacity="0.9" />
          <stop offset="35%" stopColor="#ffd9b0" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ffc8a8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="td-ray" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff6e0" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#fff6e0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="td-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="50%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id="td-blur-ray" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <filter id="td-soft" x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>

      {/* the sun climbs from behind the far hills, its rays turning slowly */}
      <g className="td-rise">
        <circle cx="800" cy="520" r="420" fill="url(#td-glow)" />
        <g className="td-rays" filter="url(#td-blur-ray)">
          {Array.from({ length: 12 }, (_, i) => (
            <polygon key={i} points="800,520 770,-240 830,-240" fill="url(#td-ray)" transform={`rotate(${i * 30} 800 520)`} />
          ))}
        </g>
        <circle cx="800" cy="520" r="74" fill="url(#td-sun)" />
      </g>

      <g className="td-clouds" filter="url(#td-soft)">
        <ellipse className="td-cloud td-cloud-a" cx="300" cy="230" rx="190" ry="26" />
        <ellipse className="td-cloud td-cloud-b" cx="1250" cy="170" rx="230" ry="22" />
        <ellipse className="td-cloud td-cloud-c" cx="1050" cy="330" rx="150" ry="18" />
      </g>

      <g className="td-birds">
        <g className="td-bird td-bird-1"><path d="M0 0 q 7 -7 14 0 q 7 -7 14 0" /></g>
        <g className="td-bird td-bird-2"><path d="M0 0 q 5 -5 10 0 q 5 -5 10 0" /></g>
        <g className="td-bird td-bird-3"><path d="M0 0 q 6 -6 12 0 q 6 -6 12 0" /></g>
      </g>

      <path className="td-hill td-hill-1" d="M0 610 C 200 560 360 545 520 575 S 860 540 1040 565 S 1380 545 1600 575 L1600 900 L0 900Z" />
      <rect className="td-mist td-mist-a" x="-400" y="560" width="2400" height="90" fill="url(#td-mist)" />
      <path className="td-hill td-hill-2" d="M0 690 C 180 640 380 630 560 668 S 940 690 1120 650 S 1440 630 1600 660 L1600 900 L0 900Z" />
      <rect className="td-mist td-mist-b" x="-400" y="650" width="2400" height="80" fill="url(#td-mist)" />
      <path className="td-hill td-hill-3" d="M0 775 C 240 725 480 735 700 765 S 1100 795 1300 755 S 1520 735 1600 745 L1600 900 L0 900Z" />
      <path className="td-hill td-hill-4" d="M0 860 C 300 820 600 830 900 850 S 1400 838 1600 828 L1600 900 L0 900Z" />
    </svg>
  );
}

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
      <div className="td-sky td-sky-day" />
      <div className="td-sky td-sky-dawn" />
      <Scene />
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
          ↺ watch the sunrise again
        </button>
      </div>
    </section>
  );
}

export default function Today() {
  const [run, setRun] = useState(0);
  return <Morning key={run} onReplay={() => setRun((n) => n + 1)} />;
}
