import { useEffect, useRef } from "react";

// The F key or ?fps in the address: how many pictures a second, now and on average over the last half minute, and how big
// they are drawn. The size belongs to it: a slow PC draws smaller pictures to keep up.
export default function Fps({ game }) {
  const box = useRef(null);
  useEffect(() => {
    let raf = 0, from = performance.now(), n = 0;
    const past = [];
    const tick = (now) => {
      raf = requestAnimationFrame(tick); n++;
      if (now - from < 1000) return;
      if (now - from < 3000) { past.push([n, now - from]); if (past.length > 30) past.shift(); } // longer: the tab was away
      const rate = (list) => Math.round((list.reduce((s, p) => s + p[0], 0) * 1000) / list.reduce((s, p) => s + p[1], 0)), { width, height } = game.ctx.canvas;
      if (past.length) box.current.textContent = `${rate(past.slice(-1))} fps · average ${rate(past)} · ${width}×${height} · ${game.ctx.quality}`;
      from = now; n = 0;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [game]);
  return <div className="sakura-fps" ref={box} />;
}
