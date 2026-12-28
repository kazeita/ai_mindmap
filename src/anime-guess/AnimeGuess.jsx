import { useEffect, useMemo, useRef, useState } from "react";
import "@fontsource-variable/fraunces/soft.css";
import { ANIME } from "./anime.js";
import "./anime-guess.css";

// From animeguess.com: pick your favourite anime of all time and get a
// personality reading for people whose favourite it is.

const byName = [...ANIME].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
const letterOf = (name) => {
  const c = name[0].toUpperCase();
  return /[0-9]/.test(c) ? "0–9" : c;
};

function groups(query) {
  const q = query.trim().toLowerCase();
  const hit = (a) => !q || a.name.toLowerCase().includes(q) || a.native.includes(query.trim());
  const list = byName.filter(hit);
  const out = [];
  const favs = list.filter((a) => a.fav);
  if (!q && favs.length) out.push(["Popular picks", favs]);
  const rest = q ? list : list.filter((a) => !a.fav);
  for (const a of rest) {
    const l = q ? "Matches" : letterOf(a.name);
    if (out.at(-1)?.[0] !== l) out.push([l, []]);
    out.at(-1)[1].push(a);
  }
  return out;
}

function Reading({ anime, onClose }) {
  const [lang, setLang] = useState("en");
  const panel = useRef(null);
  useEffect(() => {
    panel.current?.focus();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const text = lang === "ja" && anime.ja ? anime.ja : anime.en;

  return (
    <div className="ag-scrim" onClick={onClose}>
      <div
        className="ag-reading"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ag-reading-title"
        tabIndex={-1}
        ref={panel}
        onClick={(e) => e.stopPropagation()}
      >
        <p className="ag-eyebrow">If your favourite anime of all time is…</p>
        <h2 id="ag-reading-title">{anime.name}</h2>
        {anime.native && <p className="ag-native" lang="ja">{anime.native}</p>}
        <hr />
        <p className="ag-text" lang={lang === "ja" && anime.ja ? "ja" : "en"}>{text}</p>
        <div className="ag-actions">
          {anime.ja && (
            <div className="ag-lang" role="group" aria-label="Language">
              <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
              <button type="button" aria-pressed={lang === "ja"} onClick={() => setLang("ja")}>日本語</button>
            </div>
          )}
          <button type="button" className="ag-close" onClick={onClose}>Pick another</button>
        </div>
      </div>
    </div>
  );
}

export default function AnimeGuess() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(null);
  const shown = useMemo(() => groups(query), [query]);
  const search = useRef(null);
  const close = () => {
    setOpen(null);
    search.current?.focus();
  };

  return (
    <div className="ag">
      <header className="ag-head">
        <p className="ag-kicker">Anime Guess</p>
        <h1>
          Pick your <em>most favourite anime of all time</em>, and I’ll guess your personality.
        </h1>
        <p className="ag-note">『It’s only accurate if it really is your favourite <b>of all time</b>!』</p>
        <input
          ref={search}
          className="ag-search"
          type="search"
          placeholder={`Search ${ANIME.length} anime…`}
          aria-label="Search anime"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && shown.length) setOpen(shown[0][1][0]);
          }}
        />
        <button type="button" className="ag-random" onClick={() => setOpen(ANIME[Math.floor(Math.random() * ANIME.length)])}>
          Surprise me
        </button>
      </header>

      <div className="ag-list">
        {shown.length === 0 && (
          <p className="ag-empty">The author’s imagination hasn’t reached this one yet. Maybe check back later?</p>
        )}
        {shown.map(([label, items]) => (
          <section key={label} className="ag-group">
            <h3>{label}</h3>
            <ul>
              {items.map((a) => (
                <li key={a.name}>
                  <button type="button" className={a.fav ? "is-fav" : ""} onClick={() => setOpen(a)}>
                    {a.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {open && <Reading anime={open} onClose={close} />}
    </div>
  );
}
