// How close the boats are to one straight line, at any slant up to a limit.
// A limit of 0 means straight across: the gap is then simply the first bow to the last.
// Lanes are 0 to 11, distances in metres.

export const LANES = 12;
export const MAX_SLANT = 2; // metres per lane, either way: the limit where lines may lean

const EPS = 1e-9;

// Every slant at which the narrowest strip can sit: along two of the points, or at the limit.
function slants(points, maxSlant) {
  if (maxSlant === 0) return [0];
  const out = [0, -maxSlant, maxSlant];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const b = (points[j].x - points[i].x) / (points[j].lane - points[i].lane);
      if (Math.abs(b) < maxSlant) out.push(b);
    }
  }
  return out;
}

// The narrowest straight strip that holds every point, measured along the lanes.
// Its centre line is x = a + b * lane. xs[i] is the position in lane i.
export function narrowestStrip(xs, maxSlant) {
  const points = xs.map((x, lane) => ({ x, lane }));
  let best = null;
  for (const b of slants(points, maxSlant)) {
    let low = Infinity, high = -Infinity;
    for (const p of points) {
      const y = p.x - b * p.lane;
      if (y < low) low = y;
      if (y > high) high = y;
    }
    const gap = high - low;
    if (!best || gap < best.gap - EPS) best = { a: (low + high) / 2, b, gap };
  }
  return best;
}

// The most points that fit together in a strip of this width, at any slant.
export function mostInStrip(xs, width, maxSlant) {
  const points = xs.map((x, lane) => ({ x, lane }));
  let most = 0;
  for (const b of slants(points, maxSlant)) {
    const ys = points.map((p) => p.x - b * p.lane).sort((p, q) => p - q);
    for (let i = 0, j = 0; j < ys.length; j++) {
      while (ys[j] - ys[i] > width + EPS) i++;
      most = Math.max(most, j - i + 1);
    }
  }
  return most;
}

// When the gap is smallest between now and `span` seconds ahead, at constant speeds.
// The gap is then a convex function of time (one dip, no second one), so closing in from both ends finds it.
export function closestMoment(xs, speeds, span, maxSlant) {
  const gapAt = (t) => narrowestStrip(xs.map((x, i) => x + speeds[i] * t), maxSlant).gap;
  let from = 0, to = span;
  for (let i = 0; i < 60 && to - from > 1e-7; i++) {
    const p = from + (to - from) / 3, q = to - (to - from) / 3;
    if (gapAt(p) <= gapAt(q)) to = q; else from = p;
  }
  // The ends count too, and the earliest moment wins a tie.
  let best = { t: 0, gap: gapAt(0) };
  for (const t of [(from + to) / 2, span]) {
    const gap = gapAt(t);
    if (gap < best.gap - EPS) best = { t, gap };
  }
  return best;
}
