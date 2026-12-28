import { useState } from "react";
import { CATEGORIES } from "./lines.js";
import "./nomikai-serifu.css";

// A party game from nomikaiserifu.com: draw an embarrassing line and ask your
// partner to say it out loud. Japanese first, as the original was.

const UI = {
  ja: {
    title: "飲み会で彼氏・彼女に言わせたい恥ずかしい台詞",
    tap: "彼氏・彼女に言わせたいセリフを探すには、このボタンをタップして ↓",
    draw: "恥ずかしい台詞",
    orTopic: "トピックでも選べる ↓",
    tip: "飲み会、罰ゲーム、王様ゲームにおすすめ！",
    back: "戻る",
    share: "共有",
    nextRandom: "次のランダム",
    ask: (who) => <>{who}に言うように頼んで ❤️</>,
    bf: "彼氏",
    gf: "彼女",
    no: "いやだ!",
    shareText: "「飲み会で彼氏に言わせたい恥ずかしい台詞」ｗｗ 面白いね！一緒に遊んで！",
    quote: (s) => `「${s}」`,
  },
  en: {
    title: "Embarrassing lines you want your boyfriend or girlfriend to say",
    tap: "Tap here for a line you want your partner to say to you ↓",
    draw: "Embarrassing line",
    orTopic: "or choose a topic ↓",
    tip: "Made for drinking parties and forfeits: whoever loses says the line!",
    back: "Back",
    share: "Share",
    nextRandom: "Next random",
    ask: (who) => <>Ask your {who} to say this ❤️</>,
    bf: "boyfriend",
    gf: "girlfriend",
    no: "No!",
    shareText: "Embarrassing lines you want your boyfriend or girlfriend to say. So fun!",
    quote: (s) => s,
  },
};

const pick = (list, avoid) => {
  const pool = list.length > 1 ? list.filter((x) => x !== avoid) : list;
  return pool[Math.floor(Math.random() * pool.length)];
};

const fill = (text) => text.replace(/\{random\}/g, () => String(1 + Math.floor(Math.random() * 6)));

export default function NomikaiSerifu() {
  const [lang, setLang] = useState("ja");
  // null on the menu; otherwise the open category and the line on show
  const [card, setCard] = useState(null);
  const [askGf, setAskGf] = useState(false);
  const [hearts, setHearts] = useState(0);
  const t = UI[lang];

  const draw = (cat, previous) => {
    const line = pick(cat.lines, previous);
    setCard({ cat, line, text: { ja: fill(line.ja), en: fill(line.en) } });
    setAskGf((v) => !v);
    setHearts((n) => n + 1);
  };
  const drawRandom = () => draw(pick(CATEGORIES, card?.cat), card?.line);

  const share = () => {
    const url = "https://promes.vercel.app/nomikai-serifu";
    const text = card ? `${t.quote(card.text[lang])}\n${t.shareText}` : t.shareText;
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, "_blank", "noopener");
  };

  const langSwitch = (
    <div className="ns-lang" role="group" aria-label="Language">
      {["ja", "en"].map((l) => (
        <button key={l} type="button" className={l === lang ? "is-on" : ""} aria-pressed={l === lang} onClick={() => setLang(l)}>
          {l === "ja" ? "日本語" : "English"}
        </button>
      ))}
    </div>
  );

  if (!card) {
    return (
      <div className="ns ns-menu" lang={lang}>
        {langSwitch}
        <h1 className="ns-title">{t.title}</h1>
        <p className="ns-hint">{t.tap}</p>
        <button type="button" className="ns-draw" onClick={drawRandom}>{t.draw}</button>
        <p className="ns-hint">{t.orTopic}</p>
        <div className="ns-cats">
          {CATEGORIES.map((c) => (
            <button key={c.id} type="button" className="ns-chip" style={{ "--c": c.color }} onClick={() => draw(c)}>
              {c.label[lang]}
            </button>
          ))}
        </div>
        <p className="ns-tip">{t.tip}</p>
      </div>
    );
  }

  const { cat } = card;
  return (
    <div className="ns ns-card" lang={lang} style={{ "--c": cat.color }}>
      <div className="ns-top">
        <button type="button" className="ns-pill" onClick={() => setCard(null)}>{t.back}</button>
        <span className="ns-chip is-static">{cat.label[lang]}</span>
        <button type="button" className="ns-pill" onClick={share}>{t.share}</button>
      </div>
      <div className="ns-ask">
        <span>{t.ask(<b>{askGf ? t.gf : t.bf}</b>)}</span>
        <button type="button" className="ns-pill is-small" onClick={() => setAskGf((v) => !v)}>{t.no}</button>
      </div>
      <p className="ns-line" key={card.text.en} aria-live="polite">{t.quote(card.text[lang])}</p>
      <div className="ns-next">
        <span className="ns-hearts" key={hearts} aria-hidden="true">
          {hearts > 1 && [0, 1, 2, 3].map((i) => <i key={i} style={{ "--i": i }}>❤</i>)}
        </span>
        <button type="button" className="ns-big" onClick={drawRandom}>{t.nextRandom}</button>
        <button type="button" className="ns-big is-dark" onClick={() => draw(cat, card.line)}>{cat.next[lang]}</button>
      </div>
      {langSwitch}
    </div>
  );
}
