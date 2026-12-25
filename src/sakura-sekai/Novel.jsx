// FIRST VERSION. The visual novel: STORY.novel, one box at a time.
import { useEffect, useState } from "react";
import { STORY } from "./engine/story.js";

export default function Novel({ game, onDone }) {
  const [i, setI] = useState(0);
  const line = STORY.novel[i], last = i === STORY.novel.length - 1, words = STORY.novelButtons;
  useEffect(() => { game.ctx.stage.set(line.scene); }, [game, line]);
  return (
    <div className="sakura-novel">
      <button className="sakura-skip" onClick={onDone}>{words.skip}</button>
      <button className="sakura-box" autoFocus onClick={() => (last ? onDone() : setI(i + 1))}>
        {line.who && <b>{STORY.cast[line.who].name}</b>}
        <span>{line.text}</span>
        <em>{last ? words.last : words.next}</em>
      </button>
    </div>
  );
}
