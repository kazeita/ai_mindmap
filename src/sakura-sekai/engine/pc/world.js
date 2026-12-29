// Draws the trees that grove.js laid out: roots, trunks, branches, blossom and
// lanterns, and shows which branch comes next. The ground, and everything that
// stands on it or hangs in the trees, is in props.js.
import { AXIS, axisAt, mulberry, pointOn } from "../grove.js";
import { createBeams } from "./beams.js";
import { createBlossom, petalGrid } from "../blossom.js";
import { createLoft } from "./loft.js";
import { createProps } from "./props.js";

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

export function createWorld(ctx) {
  const { THREE, scene, grove, palette, look, art, quality, state, events, paint } = ctx;
  const { color } = palette, { uniforms } = look;
  const rnd = mulberry(404), range = (a, b) => a + rnd() * (b - a);
  const fine = { low: 0, mid: 1, high: 2 }[quality];
  const noise3 = (x, y, z) => Math.sin(x * 1.7 + Math.sin(y * 1.3 + z)) * 0.5 + Math.sin(y * 2.9 + Math.sin(z * 2.1 + x * 0.7)) * 0.3 + Math.sin(z * 4.7 + x * 3.1) * 0.2;

  // ---------- wood ----------
  const v = new THREE.Vector3(), loft = createLoft(THREE), { skin } = loft;
  // A bent line of n + 1 points from a to b that is drawn toward c.
  function bend(a, c, b, n, r0, r1, wob = 0) {
    const out = [], w1 = rnd() * 6, w2 = rnd() * 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = 1 - t, q = { r: lerp(r0, r1, t ** 0.8) }, k = wob * Math.sin(Math.PI * t);
      for (const d of ["x", "y", "z"]) q[d] = s * s * a[d] + 2 * s * t * c[d] + t * t * b[d];
      q.x += Math.sin(t * 7 + w1) * k; q.y += Math.sin(t * 6 + w2) * k * 0.6; q.z += Math.cos(t * 8 + w1) * k;
      out.push(q);
    }
    return out;
  }

  // The skin of a limb: a few flat ribs that wind along it, and a thicker place now and then.
  const limb = (an, p, run) => 1 + 0.13 * Math.abs(Math.cos(an * 1.5 + run * 1.4)) ** 0.7 - 0.07 + 0.09 * Math.exp(-((((run * 1.3) % 1) - 0.5) ** 2) * 60) + 0.05 * Math.sin(an * 2 + run * 5);

  // Where she walks and sits stays clear of flowers: a corridor above every
  // branch, a small clearing at every treetop, and the view past it to the moon.
  const cells = new Map(), key = (x, z) => Math.floor(x / 3) * 1000 + Math.floor(z / 3), spot = {};
  for (const b of grove.branches) for (let t = 0.02; t <= 1; t += 0.11) {
    const p = pointOn(b, t, {}), id = key(p.x, p.z);
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(p);
  }
  // From where she starts, nothing hangs in front of the piece the moon is missing.
  const firstLook = (x, y, z, pad) => { const off = -24.5 - z; return off > 0 && off < 45 && Math.hypot(x - AXIS - off * 0.05, y - 1.8 - off * 0.325) < 0.3 + off * 0.10 + pad; };
  function inWay(x, y, z, pad = 0) {
    if (firstLook(x, y, z, pad)) return true;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = cells.get(key(x + i * 3, z + j * 3));
      if (list) for (const p of list) { const dy = y - p.y; if (dy > -0.12 - pad * 0.3 && dy < 2.1 + pad && Math.hypot(x - p.x, z - p.z) < 1.02 + pad) return true; }
    }
    for (const { crown: c } of grove.trees) {
      const dx = x - c.x, dz = z - c.z, dy = y - c.y;
      if (Math.abs(dx) > 8 || Math.abs(dz) > 11) continue;
      if (Math.hypot(dx, dz) < 1.15 + pad && dy > -0.55) return true;
      if (dy > -0.25 + pad * 0.2 && Math.abs(dx) < 1.0 + pad + 0.16 * Math.abs(dz) && dz < 9) return true;
    }
    return false;
  }

  const clouds = [];  // where the blossom is, roughly: {x,y,z, r, h, tree}. For light, the camera and the wolves
  const puffs = [];   // and exactly: small clumps along the twigs {x,y,z, r, h, ox,oy,oz (away from the tree), tree}
  const hangs = [];   // sprays that hang: {x,y,z, len, tree}
  const puff = (tree, x, y, z, r, h = 0.75) => {
    const m = tree.middle, d = Math.hypot(x - m.x, (y - m.y) * 1.5, z - m.z) || 1;
    puffs.push({ x, y, z, r, h: r * h, ox: (x - m.x) / d, oy: ((y - m.y) * 1.5) / d, oz: (z - m.z) / d, tree: tree.id });
  };
  const small = () => 0.34 + 0.85 * rnd() ** 2.4; // many little clumps, a few big ones

  const woods = grove.trees.map((tree) => {
    const big = tree.id === 0, H = tree.height, c = tree.crown, turn = rnd() * 6, far = fine ? 3 : 2;
    const joints = tree.branches.map((id) => grove.branches[id]).map((b) => ({ y: b.a.y - tree.y - b.ra, x: (b.b.x - b.a.x) / b.length, z: (b.b.z - b.a.z) / b.length }));
    const at = axisAt(tree, H * 0.72); tree.middle = { x: at.x, y: tree.y + H * 0.66, z: at.z };
    const thick = (y) => tree.r * (1 - 0.72 * Math.max(0, y / H)); // the same as trunkAt in jump.js: she and the camera keep that far away

    // The trunk: stems that have grown together and wind round each other. At the foot each one spreads into a
    // buttress, where a branch leaves there is a knot, and old wounds have closed into burls and hollows.
    const stems = big ? 11 : 5 + Math.floor(rnd() * 3), size = Array.from({ length: stems }, () => range(0.55, 1.25)), spin = (rnd() < 0.5 ? -1 : 1) * (big ? 0.085 : range(0.15, 0.26));
    const scars = Array.from({ length: big ? 9 : 4 }, (_, i) => ({ an: rnd() * TAU, y: H * range(0.10, 0.62), wide: big ? range(0.35, 0.7) : range(0.20, 0.36), hollow: i % 3 === 0 }));
    const steps = big ? [28, 72, 96][fine] : [20, 54, 72][fine], sides = big ? [22, 66, 99][fine] : [stems * 3 + (stems % 2), stems * 6, stems * 9][fine], pts = [];
    for (let i = 0; i <= steps; i++) {
      const y = -0.9 + (H + 1.4) * (i / steps) ** 1.35, p = axisAt(tree, Math.max(0, y));
      pts.push({ x: p.x, y: tree.y + y, z: p.z, r: thick(y), up: y });
    }
    const stemAt = (an, y) => { const u = ((((an - turn - spin * y) / TAU + 0.10 * Math.sin(y * 0.9 + turn)) % 1) + 1) % 1 * stems, j = Math.floor(u) % stems; return [size[j], Math.sin((u - Math.floor(u)) * Math.PI)]; }; // how strong the stem at this angle is, and 0..1 from valley to crest
    skin(pts, sides, {
      far, tiles: [Math.max(2, Math.round(tree.r * 3.4)), 2.1], swirl: (spin / TAU) * Math.max(2, Math.round(tree.r * 3.4)),
      section: (a0, p, run, i, c0, s0) => { // on something that stands, the angle runs from z to x
        const an = Math.atan2(c0, s0), x = s0, z = c0, y = Math.max(0, p.up), foot = Math.exp(-y * 1.45), [much, crest] = stemAt(an, y), high = y / H;
        let more = 0; for (const b of joints) more += (big ? 0.3 : 1) * Math.exp(-(((y - b.y) / 0.5) ** 2)) * (0.10 + 0.36 * Math.max(0, x * b.x + z * b.z)); // it swells where a branch grows out of it
        for (const s of scars) {
          const da = (Math.abs(((an - s.an - spin * 0.4 * y) % TAU + TAU + Math.PI) % TAU - Math.PI) * p.r) / s.wide, dy = (y - s.y) / (s.wide * (s.hollow ? 1.9 : 1.1)), d = Math.hypot(da, dy); if (d > 2.4) continue;
          more += s.hollow ? 0.20 * Math.exp(-(((d - 1.05) / 0.30) ** 2)) - 0.46 * Math.exp(-((d / 0.78) ** 4)) : 0.30 * Math.exp(-d * d * 1.3) * (1 + 0.10 * Math.sin(d * 14));
        }
        return 0.80 + 0.31 * much * crest ** 0.62 * (1 - 0.45 * high) + foot * (0.04 + 0.95 * much * crest ** 1.5) + more + 0.055 * noise3(x * 2.4 + tree.id, p.y * 0.9, z * 2.4) + 0.012 * Math.sin(an * stems * 4 + y * 3.1);
      },
    });

    // Some stems never joined it. They come in over the ground as a root, climb round the trunk the other way
    // and leave it high up as a limb of the crown.
    const free = big ? [3, 6, 7][fine] : [1, 3, 4][fine], climb = [];
    for (let k = 0; k < free; k++) {
      const a0 = ((k + range(-0.2, 0.2)) / free) * TAU + turn * 1.7, way = -Math.sign(spin) * (big ? range(0.10, 0.18) : range(0.26, 0.46)), top = H * range(0.46, 0.72), r0 = tree.r * (big ? range(0.17, 0.26) : range(0.20, 0.30)), long = big ? range(3.4, 5.6) : range(1.7, 2.9), q = [];
      const n = [3, 9, 12], [n1, n2, n3] = [n.map((x) => x)[fine], [9, 27, 39][fine], [4, 9, 12][fine]];
      for (let j = 0; j < n1; j++) { // the root
        const f = 1 - j / n1, a = a0 + 0.55 * f * f * Math.sin(k * 3 + 1), d = tree.r * 1.15 + long * f, x = tree.x + Math.cos(a) * d, z = tree.z + Math.sin(a) * d, r = lerp(r0 * 1.15, 0.04, f ** 0.7);
        q.push({ x, y: grove.bedAt(x, z) + r * (0.55 - 1.3 * f * f) + tree.r * 0.50 * Math.exp(-f * 6), z, r });
      }
      for (let j = 0; j <= n2; j++) { // round the trunk; where she walks past, it sinks into the bark
        const u = j / n2, y = lerp(0.42, top, u ** 1.1), a = a0 + way * (y - 0.42) + 0.10 * Math.sin(y * 1.7 + k), o = axisAt(tree, y), r = r0 * (1.05 - 0.40 * u) * (1 + 0.10 * Math.sin(y * 2.3 + k * 2));
        let sink = 0; for (const b of joints) sink = Math.max(sink, Math.exp(-(((y - b.y - 0.7) / 0.95) ** 2)) * Math.max(0, Math.cos(a) * b.x + Math.sin(a) * b.z) ** 2);
        const d = thick(y) * (1.0 + 0.9 * Math.exp(-(y - 0.42) * 2.6)) + r * (0.30 - 1.5 * sink);
        q.push({ x: o.x + Math.cos(a) * d, y: tree.y + y, z: o.z + Math.sin(a) * d, r });
      }
      const e = q[q.length - 1], a = a0 + way * (top - 0.42) + 0.5 * Math.sign(way), l = big ? range(5, 8) : range(3.2, 5.2), b = { x: c.x + Math.cos(a) * l, y: c.y - 0.9 - l * l * (big ? 0.034 : 0.056), z: c.z + Math.sin(a) * l };
      for (const p of bend(e, { x: e.x + Math.cos(a) * 0.9, y: lerp(e.y, b.y, 0.62), z: e.z + Math.sin(a) * 0.9 }, b, n3, e.r, 0.035, 0.12).slice(1)) q.push(p);
      while ((q.length - 1) % far) q.splice(q.length - 2, 1);
      skin(q, [6, 9, 12][fine], { far, tiles: [1, 1.1], section: (an, p, run) => 1 + 0.10 * Math.sin(an * 3 + run * 2.2) + 0.06 * Math.sin(an * 5 - run * 3.1 + k) });
      climb.push(b);
    }
    for (const b of climb) { puff(tree, b.x, b.y + 0.2, b.z, range(0.7, 1.1)); puff(tree, b.x + range(-0.7, 0.7), b.y + 0.4, b.z + range(-0.7, 0.7), range(0.5, 0.8)); }

    // Great roots: tall and narrow where they leave the trunk, round and forked further out, and gone under soil or water.
    const roots = big ? 12 : 6 + Math.floor(rnd() * 3);
    for (let k = 0; k < roots; k++) {
      const a0 = ((k + 0.5) / stems) * TAU + turn, own = k < stems ? a0 : (k / roots) * TAU + turn + 0.3, len = big ? range(4.2, 8.5) : range(2.0, 4.4), r0 = tree.r * range(0.24, 0.38), curl = range(-0.55, 0.55), n = [6, 12, 18][fine];
      const creep = (from, a1, long, r1, bendy, fork) => {
        const q = [];
        for (let j = 0; j <= n; j++) {
          const f = j / n, d = long * f, a = a1 + bendy * f * f + 0.13 * Math.sin(f * 8 + k * 2 + fork * 3), x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d, r = lerp(r1, 0.035, f ** 0.66) * (1 + 0.10 * Math.sin(f * 21 + k));
          const near = fork ? 0 : Math.exp(-f * long * 1.15 / tree.r);
          q.push({ x, y: grove.bedAt(x, z) + r * (0.62 - 1.75 * f * f + 0.55 * Math.sin(f * 7 + k * 1.3) * f * (1 - f)) + tree.r * 0.52 * near, z, r, h: 1 + 1.15 * near, w: 1 - 0.16 * near });
        }
        skin(q, [4, 9, 12][fine], { far, upright: true, tiles: [1, 1.2], section: (an, p, run) => 1 + 0.09 * Math.sin(an * 4 + run * 1.7 + k) + 0.05 * Math.sin(an * 7 - run * 2.3) });
        return q;
      };
      const main = creep({ x: tree.x + Math.cos(own) * tree.r * 0.55, z: tree.z + Math.sin(own) * tree.r * 0.55 }, own, len, r0, curl, 0);
      for (const s of fine ? [1, -1] : []) { const i = Math.round(n * (s > 0 ? 0.36 : 0.54)), p = main[i], o = main[i - 1]; creep(p, Math.atan2(p.z - o.z, p.x - o.x) + s * range(0.45, 0.8), len * range(0.32, 0.5), p.r * 0.72, s * 0.5, s); }
    }

    // Branches she can stand on: broad, worn flat on top, ribbed and knotted below, and forked at the tip.
    for (const id of tree.branches) {
      const k = grove.branches[id], q = [], high = (k.a.y - tree.y) / H, n = [10, 24, 36][fine], ph = rnd() * 6;
      const e = pointOn(k, 1), dx = (k.b.x - k.a.x) / k.length, dz = (k.b.z - k.a.z) / k.length;
      // It starts round in the middle of the trunk and no wider than it, or its end would stick out on the other side.
      const inside = Math.min(k.ra * 1.5, (tree.r * (1 - 0.72 * high) * 1.2 * 0.9) / 1.65), first = (-0.7 * tree.r * (1 - 0.6 * high)) / k.length;
      for (let i = -2; i <= n; i++) {
        const t = i < 0 ? first - ([0.95, 0.65][i + 2] * inside) / k.length : lerp(first, 1, (i / n) ** 1.25), p = pointOn(k, t), out = Math.min(1, Math.max(0, t / 0.16));
        const r = lerp(inside, lerp(k.ra, k.rb, Math.max(0, t)), out * out * (3 - 2 * out));
        q.push({ x: p.x, y: p.y - r, z: p.z, r: r * ([0.08, 0.72][i + 2] ?? 1), out: Math.max(0, t) * k.length }); // the top is where her feet are, whatever the thickness
      }
      for (const [f, l, r] of [[0.45, 0.05, 0.78], [0.95, 0.2, 0.5], [1.4, 0.46, 0.2], [1.8, 0.8, 0.06]]) q.push({ x: e.x + dx * f, y: e.y - k.rb + l, z: e.z + dz * f, r: k.rb * r, out: k.length + f });
      const knots = Array.from({ length: 3 }, () => [range(0.8, k.length * 0.9), range(2.6, 6.8), range(0.12, 0.24)]);
      skin(q, [8, 18, 24][fine], {
        walk: true, far,
        section: (an, p, run, i, c0, s0) => {
          const below = s0 > 0 ? Math.max(0, 1 - s0 * 2.4) : 1; if (!below || p.out === undefined) return 1;
          let more = 0.24 * Math.abs(Math.cos(an * 1.5 + p.out * 0.55 + ph)) ** 0.6 - 0.13 + 0.07 * Math.sin(p.out * 11 + 2 * Math.sin(an * 2)) * Math.exp(-p.out / 0.9) + 0.06 * noise3(p.x * 1.6, p.y + an, p.z * 1.6);
          for (const [at0, a1, w] of knots) more += 0.42 * Math.exp(-(((p.out - at0) / w) ** 2) - ((an - a1) * p.r / w) ** 2);
          return 1 + below * more;
        },
      });
      // Near the end two limbs leave it, one to each side.
      for (const s of [-1, 1]) {
        const o = pointOn(k, s > 0 ? 0.84 : 0.96), a2 = Math.atan2(dz, dx) + s * range(0.45, 0.85), l = range(1.3, 2.3), r = k.rb * range(0.42, 0.6), lift = high > 0.6 ? range(0.35, 0.8) : range(0.1, 0.5), t = { x: o.x + Math.cos(a2) * l, y: o.y - k.rb * 0.8 + l * lift, z: o.z + Math.sin(a2) * l };
        if (firstLook(t.x, t.y, t.z, 0.8)) continue;
        const line = bend({ x: o.x, y: o.y - k.rb, z: o.z }, { x: o.x + Math.cos(a2) * l * 0.55, y: o.y - k.rb * 0.9 + l * lift * 0.2, z: o.z + Math.sin(a2) * l * 0.55 }, t, [4, 9, 12][fine], r, 0.022, 0.08); skin(line, [4, 9, 9][fine], { far, slight: true, section: limb });
        puff(tree, t.x, t.y + 0.1, t.z, range(0.42, 0.72)); puff(tree, lerp(o.x, t.x, 0.68), lerp(o.y, t.y, 0.68) + 0.12, lerp(o.z, t.z, 0.68), range(0.28, 0.46));
      }
      puff(tree, e.x + dx * 1.7, e.y + 0.75, e.z + dz * 1.7, range(0.6, 0.95));
      puff(tree, e.x + dx * 1.1, e.y + 0.2, e.z + dz * 1.1, range(0.35, 0.55));
      // Side twigs, left and right in turn. They carry the flowers, clear of the path.
      const count = Math.round(k.length * [0.8, 1.15, 1.5][fine] * (high > 0.6 ? 0.8 : 0.5)); // few flowers low down, where she needs to see
      for (let i = 0; i < count; i++) {
        const t = lerp(0.2, 1, (i + rnd() * 0.7) / count), o = pointOn(k, t), s = i % 2 ? 1 : -1, r = lerp(k.ra, k.rb, t), len = range(1.1, 2.3) * (1 - 0.25 * t), lift = high > 0.6 ? range(0.1, 0.8) : range(-0.35, 0.55);
        const sx = -dz * s * 0.86 + dx * 0.5, sz = dx * s * 0.86 + dz * 0.5, a = { x: o.x - dz * s * r, y: o.y - r, z: o.z + dx * s * r };
        const b = { x: a.x + sx * len, y: a.y + len * lift, z: a.z + sz * len }, mid = { x: a.x + sx * len * 0.5, y: a.y + len * (lift * 0.5 + 0.2), z: a.z + sz * len * 0.5 };
        const strong = i % 3 === 1, line = bend(a, mid, b, 4, strong ? 0.12 : 0.07, 0.018, 0.09), seen = !firstLook(b.x, b.y, b.z, 0.8);
        if (seen) skin(fine ? line : [line[0], line[2], line[4]], strong && fine ? 6 : [3, 4, 5][fine], { thin: true, section: strong ? limb : undefined });
        if (seen && fine) for (const j of [1, 2, 3]) { // and smaller ones leave it in turn
          const p = line[j], a2 = Math.atan2(sz, sx) + (j % 2 ? 1 : -1) * range(0.5, 1.1), l = range(0.35, 0.8), t = { x: p.x + Math.cos(a2) * l, y: p.y + range(-0.05, 0.4), z: p.z + Math.sin(a2) * l };
          skin(bend(p, { x: (p.x + t.x) / 2, y: p.y + 0.06, z: (p.z + t.z) / 2 }, t, 2, 0.026, 0.009, 0.03), 3, { thin: true }); if (rnd() < 0.7) puff(tree, t.x, t.y, t.z, small() * 0.55);
        }
        for (const [j, g] of [[4, 1], [3, 0.8], [2, 0.6]]) if (rnd() < g) puff(tree, line[j].x + range(-0.15, 0.15), line[j].y + range(-0.05, 0.25), line[j].z + range(-0.15, 0.15), small() * 0.8);
        if (rnd() < 0.45) hangs.push({ x: line[3].x, y: line[3].y + 0.05, z: line[3].z, len: range(0.7, 1.7), tree: tree.id });
        if (rnd() < 0.3) hangs.push({ x: b.x, y: b.y + 0.1, z: b.z, len: range(0.6, 1.3), tree: tree.id });
      }
      for (let i = 0; i < 2; i++) { const o = pointOn(k, range(0.3, 0.98)); hangs.push({ x: o.x + range(-0.3, 0.3), y: o.y - 0.3, z: o.z + range(-0.3, 0.3), len: range(0.6, 1.5), tree: tree.id }); }
      clouds.push({ x: e.x + dx * 0.9, y: e.y + 0.6, z: e.z + dz * 0.9, r: high > 0.6 ? 1.9 : 1.25, h: high > 0.6 ? 1.0 : 0.7, tree: tree.id });
    }

    // The roof: limbs that fork up and out into a dome of blossom, joined to its neighbours'.
    const reach = big ? 9 : range(5.8, 7), roof = (d) => c.y - 0.42 - d * d * (big ? 0.034 : 0.056), n = big ? 18 : 11;
    for (let i = 0; i < n; i++) {
      const an = ((i + range(-0.3, 0.3)) / n) * TAU, far = reach * (i % 3 ? range(0.82, 1.04) : range(0.42, 0.62)), from = H * range(0.5, 0.84), o = axisAt(tree, from);
      const a = { x: o.x, y: tree.y + from, z: o.z }, b = { x: c.x + Math.cos(an) * far, y: roof(far) - range(0.35, 1.0), z: c.z + Math.sin(an) * far };
      const mid = { x: lerp(a.x, b.x, 0.55), y: lerp(a.y, b.y, 0.3), z: lerp(a.z, b.z, 0.55) }, fork = [1, 2, 3][fine], line = bend(a, mid, b, 6 * fork, tree.r * (big ? 0.15 : 0.22), 0.035, 0.24);
      skin(line, [4, 9, 12][fine], { far, slight: true, section: limb });
      puff(tree, b.x, b.y + 0.25, b.z, range(0.8, 1.35));
      for (let j = 2; j <= 6; j++) {
        const p = line[j * fork], forks = j === 6 ? 1 : 2;
        if (rnd() < 0.7) puff(tree, p.x + range(-0.3, 0.3), p.y + range(0, 0.4), p.z + range(-0.3, 0.3), small());
        for (let f = 0; f < forks; f++) {
          const a2 = an + range(0.5, 1.5) * (f ? 1 : -1), l = range(0.9, 1.9), t = { x: p.x + Math.cos(a2) * l, z: p.z + Math.sin(a2) * l };
          t.y = Math.min(p.y + range(0.2, 1.1), roof(Math.hypot(t.x - c.x, t.z - c.z)) - 0.2);
          const twig = bend(p, { x: (p.x + t.x) / 2, y: p.y + 0.1, z: (p.z + t.z) / 2 }, t, 2, 0.05, 0.015, 0.05);
          if (!firstLook(t.x, t.y, t.z, 0.8)) skin(twig, [3, 4, 5][fine], { thin: true });
          puff(tree, t.x, t.y, t.z, small() * 1.1);
          if (rnd() < 0.5) hangs.push({ x: t.x, y: t.y, z: t.z, len: range(0.7, 1.9), tree: tree.id });
        }
      }
    }
    // Fill the roof so that it is a sea and not a ring, thin in places for the moonlight.
    const fill = big ? 64 : 34;
    for (let i = 0; i < fill; i++) {
      const an = i * 2.39996 + turn, d = reach * Math.sqrt((i + 0.5) / fill), x = c.x + Math.cos(an) * d, z = c.z + Math.sin(an) * d;
      if (d > 1.5 && noise3(x * 0.35, 0, z * 0.35) > -0.45) puff(tree, x, roof(d) - range(0.25, 1.15), z, range(0.6, 1.25), 0.65);
    }
    // Her seat: the trunk ends in a low fork, level with the crown, flowers on both sides of her.
    const peak = axisAt(tree, H);
    for (const s of [-1, 1]) {
      const b = { x: c.x + s * 2.6, y: c.y + 0.5, z: c.z + 0.5 };
      skin(bend({ x: peak.x - s * 0.3, y: c.y - 0.24, z: peak.z }, { x: c.x + s * 1.2, y: c.y - 0.3, z: c.z + 0.1 }, b, [6, 18, 27][fine], 0.24, 0.05, 0.04), [6, 12, 18][fine], { far, section: (an, p, run) => (Math.sin(an) > 0.5 ? 1 : limb(an, p, run)) });
      for (const [d, y, r] of [[1.75, -0.25, 0.45], [2.3, 0.25, 0.42], [2.9, 0.62, 0.36], [2.5, -0.35, 0.6], [3.6, -0.3, 0.7]]) puff(tree, c.x + s * d + range(-0.2, 0.2), c.y + y, c.z + range(-0.2, 0.9), r);
    }
    for (let i = 0; i < 9; i++) { const an = (i / 9) * TAU + turn, d = range(1.5, 2.2); puff(tree, c.x + Math.cos(an) * d, c.y - range(0.55, 0.85), c.z + Math.sin(an) * d, range(0.4, 0.62)); }
    clouds.push({ x: c.x, y: c.y - 1.7, z: c.z, r: reach * 0.8, h: 1.15, tree: tree.id, crown: true });
    for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU + turn, d = reach * 0.66; clouds.push({ x: c.x + Math.cos(an) * d, y: roof(d) - 0.7, z: c.z + Math.sin(an) * d, r: reach * 0.32, h: 0.9, tree: tree.id }); }

    return { ...loft.done(), tree };
  });

  // Two boughs that are only in the picture behind the title. They hang into its corners from
  // trees that aren't there. [from, bent toward, to, thickness]
  const guest = { id: grove.trees.length, middle: { x: AXIS - 6, y: 7, z: -29 } };
  for (const [a, m, b, r] of [
    [[-6.6, 6.2, -28.6], [-4.4, 6.1, -31.0], [-1.3, 3.9, -34.2], 0.15], [[-6.4, 4.4, -29.6], [-5.0, 4.9, -31.4], [-3.9, 3.7, -33.0], 0.08], [[7.4, 6.4, -32.4], [5.6, 6.6, -34.0], [2.9, 5.35, -35.2], 0.11],
  ].map((k) => k.map((p) => (p.length ? { x: AXIS + p[0], y: p[1], z: p[2] } : p)))) {
    const f = [1, 2, 3][fine], line = bend(a, m, b, 12 * f, r, 0.022, 0.12); skin(line, [8, 12, 18][fine], { section: limb });
    for (let i = 1; i <= 12; i++) for (const s of [-1, 1]) {
      const p = line[i * f], l = range(0.3, 0.85), an = rnd() * TAU, e = { x: p.x + Math.cos(an) * l, y: p.y + s * range(0.02, 0.42), z: p.z + Math.sin(an) * l * 0.7 };
      skin(bend(p, { x: (p.x + e.x) / 2, y: p.y + s * 0.05, z: (p.z + e.z) / 2 }, e, [2, 4, 6][fine], 0.026, 0.01, 0.03), [3, 5, 6][fine], { thin: true });
      puff(guest, e.x, e.y, e.z, small() * 0.62);
      if (rnd() < 0.5) puff(guest, p.x + range(-0.12, 0.12), p.y + range(-0.1, 0.2), p.z, small() * 0.5);
      if (rnd() < 0.34) hangs.push({ x: e.x, y: e.y, z: e.z, len: range(0.5, 1.25), tree: guest.id });
    }
  }
  const bough = loft.done().geo;

  // ---------- blossom ----------
  // Painted cards, turned most of the way to the camera. One mesh per tree: trees
  // out of view cost nothing, and far trees draw fewer, larger cards.
  const per = [0.5, 1, 1.75][fine], scale = [1.36, 1, 0.86][fine], lamp = {};
  const byTree = [...grove.trees, guest].map(() => []);
  const nearest = (x, y, z) => { let best = 0, d0 = 99; for (let i = 0; i < grove.lamps.length; i++) { const l = grove.lamps[i], d = Math.abs(l.x - x) + Math.abs(l.y - y) + Math.abs(l.z - z); if (d < d0) { d0 = d; best = i; } } return best; };
  const warm = (p) => p / (6 + p * 3); // near a lantern it levels off, so that no single card burns orange among violet ones
  for (const p of puffs) {
    const count = Math.max(2, Math.round((p.r * p.r * 9.5 + 1.6) * per)), open = 1, tint = rnd(), id = nearest(p.x, p.y, p.z), spin = rnd() * 6, c0 = Math.cos(spin * 1.7), s0 = Math.sin(spin * 1.7);
    for (let i = 0; i < count; i++) {
      // Even over the shell, with a few inside so it isn't hollow. Longer than wide, with bumps of two sizes: a clump must never look like a ball.
      const y = 1 - (2 * (i + 0.5)) / count, an = i * 2.39996 + spin, rr = Math.sqrt(1 - y * y), deep = rnd() < [0.08, 0.1, 0.16][fine] ? range(0.3, 0.7) : range(0.74, 1.12);
      const cx = Math.cos(an) * rr, cz = Math.sin(an) * rr, lump = 1 + 0.34 * noise3(cx * 1.6 + p.x, y * 1.6 + p.y, cz * 1.6 + p.z) + 0.24 * noise3(cx * 3.9 + p.z, y * 3.9 + p.x, cz * 3.9 + p.y);
      const long = 0.24 * (cx * c0 + cz * s0), across = -0.14 * (cz * c0 - cx * s0);
      const x = p.x + (cx + c0 * long + s0 * across) * p.r * deep * lump, yy = p.y + y * p.h * deep * lump, z = p.z + (cz + s0 * long - c0 * across) * p.r * deep * lump, size = range(0.36, 0.6) * scale * (p.r < 0.5 ? 0.8 : 1);
      if (inWay(x, yy, z, size * 0.35)) continue;
      v.set(cx * 0.55 + p.ox * 0.7, y * 0.55 + p.oy * 0.7 + 0.12, cz * 0.55 + p.oz * 0.7).normalize();
      const tile = p.r < 0.46 && rnd() < 0.4 ? 11 + Math.floor(rnd() * 2) : deep > 0.88 && rnd() < 0.68 ? 4 + Math.floor(rnd() * 2) : Math.floor(rnd() * 4); // 4 and 5 are the loose ones, for the rim
      byTree[p.tree].push([x, yy, z, tile > 10 ? size * 0.62 : tile > 3 ? size * 1.2 : size, v.x, v.y, v.z, rnd() * 2 - 1, warm(look.lampAt(x, yy, z, lamp).power), Math.min(1, 0.2 + 0.8 * deep) * (0.6 + 0.4 * (y * 0.5 + 0.5)), open, rnd(), tile, tint, id, (x - p.x) / p.r, (yy - p.y) / p.h, (z - p.z) / p.r, p.r]);
    }
  }
  for (const h of hangs) {
    if (rnd() > [0.55, 0.85, 1][fine] || inWay(h.x, h.y - h.len * 0.8, h.z, 0.1) || inWay(h.x, h.y - h.len * 0.3, h.z, 0.1)) continue;
    const open = 1, id = nearest(h.x, h.y - 0.6, h.z);
    byTree[h.tree].push([h.x, h.y, h.z, h.len / 2, 0, 0.1, 0, rnd() * 2 - 1, look.lampAt(h.x, h.y - h.len * 0.6, h.z, lamp).power / 4, 0.8, open, rnd(), 6 + Math.floor(rnd() * 4), rnd(), id]);
  }
  // Old cherries also flower straight out of the bark: small tufts on trunks and along the sides of branches,
  // never on top, where she walks.
  function tuft(tree, x, y, z, nx, ny, nz) {
    for (let i = 0, n = 2 + Math.floor(rnd() * 2); i < n; i++) {
      const size = i ? range(0.10, 0.15) : range(0.15, 0.21), off = i ? range(0.06, 0.17) : 0, an = rnd() * TAU, px = x + nx * size * 0.4 + Math.cos(an) * off, py = y + ny * size * 0.4 + Math.sin(an) * off, pz = z + nz * size * 0.4 - Math.cos(an) * off * 0.6;
      byTree[tree].push([px, py, pz, size, nx, ny + 0.1, nz, rnd() * 2 - 1, warm(look.lampAt(px, py, pz, lamp).power), 0.85, 1, rnd(), i ? 11 + Math.floor(rnd() * 2) : 4 + Math.floor(rnd() * 2), rnd(), nearest(px, py, pz)]);
    }
  }
  for (const tree of grove.trees) {
    const H = tree.height, sites = Math.round((tree.id ? 9 : 26) * [0.6, 1, 1.3][fine]);
    for (let i = 0; i < sites; i++) {
      const y = lerp(1.0, H * 0.78, (i + rnd()) / sites), an = i * 2.39996 + rnd() * 1.2, p = axisAt(tree, y), r = tree.r * (1 - (0.72 * y) / H) * 1.03;
      tuft(tree.id, p.x + Math.cos(an) * r, tree.y + y, p.z + Math.sin(an) * r, Math.cos(an), 0, Math.sin(an));
    }
    for (const id of tree.branches) {
      const k = grove.branches[id], dx = (k.b.x - k.a.x) / k.length, dz = (k.b.z - k.a.z) / k.length, many = Math.round(k.length * [0.4, 0.65, 0.8][fine]);
      for (let i = 0; i < many; i++) {
        const t = lerp(0.08, 0.94, (i + rnd()) / many), p = pointOn(k, t), r = lerp(k.ra, k.rb, t), s = i % 2 ? 1 : -1, an = range(-1.15, 0.05), out = Math.cos(an); // from below the branch up to its shoulder
        tuft(tree.id, p.x - dz * s * r * out, p.y - r + Math.sin(an) * r, p.z + dx * s * r * out, -dz * s * out, Math.sin(an), dx * s * out);
      }
    }
  }
  // 80 layers of blossom stand between the moon and everything below, see canopy.js. The title's boughs don't count.
  look.canopy.fill(byTree.slice(0, guest.id).flat());
  const beams = createBeams(ctx);
  scene.add(beams);

  // The next branch: its curve (as in pointOn), where on it she lands, and how strongly it shows. Wood and blossom both read it.
  const aim = { uAimA: { value: new THREE.Vector4() }, uAimB: { value: new THREE.Vector4() }, uAimC: { value: new THREE.Vector3() }, uDisc: { value: color.disc } };
  const onAim = /* glsl */ `
    uniform vec4 uAimA, uAimB; uniform vec3 uAimC;
    vec3 nextAt(float t) {
      vec3 d = uAimB.xyz - uAimA.xyz; float u = clamp(t, 0.0, 1.0);
      return uAimA.xyz + d * t + vec3(-d.z, 0.0, d.x) / max(length(d.xz), 0.01) * (uAimC.y * sin(3.1416 * u) + uAimC.z * sin(6.2832 * u)) + vec3(0.0, uAimC.x * 4.0 * u * (1.0 - u), 0.0);
    }
    float aimed(vec3 p, float reach) { vec3 d = uAimB.xyz - uAimA.xyz; float t = clamp(dot(p - uAimA.xyz, d) / max(dot(d, d), 0.01), 0.0, 1.2); return uAimA.w * smoothstep(reach, reach * 0.4, length(p - nextAt(t))); }`;

  const bark = barkMaps(paint, uniforms, [512, 1024, 2048][fine], art, THREE);
  const scatter = petalScatter(ctx, fine ? 1024 : 512);
  const woodMat = look.solid({
    map: bark.map, roughness: 0.82, ...(fine && { normalMap: bark.normal, normalScale: new THREE.Vector2(1.25, 1.25) }),
    extra: Object.assign((s) => {
      Object.assign(s.uniforms, aim, { uPetal: { value: color.petal }, uBlush: { value: color.bloomMid }, uMoss: { value: new THREE.Color(art.wood.moss) }, uScatter: { value: scatter } });
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float aWalk, aFold; varying vec3 vWalk; varying vec3 vMid; varying vec3 vUp; ${onAim}`)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n vec3 land = position - nextAt(uAimB.w); vMid = vec3(max(0.0, aWalk - 1.0), aFold, max(0.0, -aWalk)); vWalk = clamp(aWalk, 0.0, 1.0) * vec3(1.0, aimed(position, 1.2), uAimA.w * exp(-2.2 * dot(land, land))); vUp = normal;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", /* glsl */ `#include <common>
        uniform vec3 uPetal, uBlush, uMoss, uDisc; uniform sampler2D uScatter; varying vec3 vWalk; varying vec3 vMid; varying vec3 vUp; float lie, satin, fold, nick = 1.0;`)
        .replace("#include <normalmap_pars_fragment>", /* glsl */ `#include <normalmap_pars_fragment>
        #ifdef USE_NORMALMAP
          // Close by the bark has real depth: the line of sight is followed into its cracks until it meets wood.
          vec2 sunk(vec2 uv, vec3 P, vec3 N, float near) {
            vec3 px = dFdx(P), py = dFdy(P), q2 = cross(py, N), q1 = cross(N, px); vec2 ux = dFdx(uv), uy = dFdy(uv); float det = dot(px, q2);
            if (near < 0.01 || abs(det) < 1e-12) return uv;
            vec3 gu = (q2 * ux.x + q1 * uy.x) / det, gv = (q2 * ux.y + q1 * uy.y) / det, V = normalize(-P); float up = max(dot(V, N), 0.24); vec3 along = (V - N * dot(V, N)) / up;
            vec2 go = -vec2(dot(gu, along), dot(gv, along)) * 0.050 * near / float(LAYS); float at = 1.0, h = textureGrad(map, uv, ux, uy).a, was = h, was0 = 1.0;
            for (int i = 0; i < LAYS; i++) { if (h >= at) break; was = h; was0 = at; uv += go; at -= 1.0 / float(LAYS); h = textureGrad(map, uv, ux, uy).a; }
            float a = h - at, b = was0 - was; return uv - go * (a > 0.0 && b > 0.0 ? a / (a + b) : 0.0);
          }
        #endif`)
        .replace("#include <map_fragment>", /* glsl */ `
          float reach = length(vViewPosition);
          if (vMid.z > 0.5 && reach < 2.2 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(0.9, 2.2, reach)) discard; // a twig in front of the lens
          vec2 barkUv = vMapUv; fold = vMid.y;
          #ifdef USE_NORMALMAP
            barkUv = sunk(vMapUv, -vViewPosition, normalize(vNormal), smoothstep(13.0, 6.0, reach)); nick = texture2D(normalMap, barkUv).a * 2.0;
          #endif
          { vec4 b1 = texture2D(map, barkUv); vec3 n2 = texture2D(uNoise, barkUv * vec2(2.0, 1.7)).rgb;
            // Large patches, worked out in space: a flat noise picture laid over a round trunk would smear down its sides.
            vec3 n1 = 0.5 + 0.15 * sin(vWorld * vec3(1.9, 1.3, 2.1) + 2.0 * sin(vWorld.yzx * 1.1)) + 0.09 * sin(vWorld.zxy * 4.3 + 2.0 * sin(vWorld.yzx * 2.7)) + 0.35 * (n2 - 0.5);
            diffuseColor.rgb = b1.rgb * b1.rgb * (0.80 + 0.62 * n1.r) * mix(0.62, 1.10, fold); // the crests are worn pale, the valleys keep their dark
            // Lichen: pale grey-green rings, on the side the rain comes from.
            float patch0 = texture2D(uNoise, barkUv * vec2(1.7, 1.3) + 0.2).a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.56, 0.42) * (0.55 + 0.75 * n2.g), smoothstep(0.70, 0.78, patch0 + 0.24 * (n2.g - 0.5)) * smoothstep(0.40, 0.60, n1.b) * 0.5);
            float top = smoothstep(0.25, 0.85, vUp.y);
            float damp = smoothstep(0.52, 0.68, n1.r + 0.20 * vUp.y + 0.10 * (1.0 - smoothstep(0.0, 5.0, vWorld.y - uFog.y)) + 0.12 * (n2.g - 0.5) + 0.10 * (1.0 - fold)) * smoothstep(-0.6, 0.3, vUp.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.35 + 1.1 * n2.g) * (0.6 + 0.4 * b1.a), damp * 0.8);
            satin = smoothstep(0.42, 0.70, b1.a) * (0.45 + 0.55 * n1.g) * (1.0 - damp);
            // Petals lie on every branch she can stand on, and hardly anywhere else: that is how you know.
            // Thick along the middle, single ones toward the edge, and here and there bare wood.
            float cover = vWalk.x * smoothstep(0.02, 0.62, vMid.x) * (0.20 + 0.90 * n1.r) + 0.10 * top * (1.0 - vWalk.x);
            cover *= smoothstep(0.30, 0.70, vUp.y) * smoothstep(0.30, 0.62, abs(normalize(cross(dFdx(vWorld), dFdy(vWorld))).y)); // never on a side, where the pattern would run down like icing
            vec2 q1 = vWorld.xz * 0.66 + vWorld.y * 0.13, q2 = vWorld.zx * 0.83 + 0.31;
            vec4 f1 = texture2D(uScatter, q1), f2 = texture2D(uScatter, q2);
            float l1 = smoothstep(0.0, 0.05, cover - f1.b) * f1.a, l2 = smoothstep(0.0, 0.05, cover * 0.72 - f2.b) * f2.a;
            #ifdef USE_NORMALMAP
              vec4 f3 = texture2D(uScatter, q1 + vec2(0.0, -0.012)); // the shadow each one throws on the wood
              diffuseColor.rgb *= 1.0 - 0.55 * smoothstep(0.0, 0.05, cover - f3.b) * f3.a;
            #endif
            float blur = smoothstep(0.045, 0.16, length(fwidth(vWorld.xz))); // far away single petals melt into one soft blush
            lie = mix(max(l1, l2), min(1.0, cover * 1.15), blur);
            vec4 f = mix(f2, f1, l1); f.rg = mix(f.rg, vec2(0.62, 0.5), blur);
            vec3 laid = mix(uBlush * mix(vec3(0.82, 0.62, 0.74), vec3(1.0), f.r), uPetal * mix(uBlush, vec3(1.0), 0.45), smoothstep(0.25, 0.95, f.g) * 0.75);
            diffuseColor.rgb = mix(diffuseColor.rgb, laid * (0.55 + 0.70 * f.r), lie); satin *= 1.0 - lie; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(0.88, 0.40, satin);")
        .replace("#include <normal_fragment_maps>", /* glsl */ `
          #ifdef USE_NORMALMAP
            vec3 mapN = texture2D(normalMap, barkUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale * (1.0 - 0.8 * lie); normal = normalize(tbn * mapN);
          #endif`)
        .replace("#include <aomap_fragment>", /* glsl */ `
          { // Hardly any light finds its way into the valleys between the stems and into the cracks. And the blossom behind us
            // throws some of the moonlight back: without it the side we see would be flat.
            float shut = mix(fold * fold, 1.0, lie * 0.7) * mix(1.0, nick, 0.75 * (1.0 - lie));
            reflectedLight.indirectDiffuse *= shut; reflectedLight.directDiffuse *= mix(1.0, shut, 0.5);
            vec3 nw = inverseTransformDirection(normal, viewMatrix);
            reflectedLight.indirectDiffuse += diffuseColor.rgb * (uBounce * 0.55 + uSky * 0.45) * uSkyPower * (1.15 * max(dot(nw, vec3(-0.62, 0.20, 0.76)), 0.0) + 0.16) * shut * (0.45 + 0.55 * above) * own; }`)
        .replace("#include <opaque_fragment>", /* glsl */ `
          { // Moonlight along every upper edge.
            float edge = 1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), high = smoothstep(-0.1, 0.8, dot(normalize(vUp), uKeyDir));
            outgoingLight += (uMoon * uMoonPower * (pow(edge, 3.0) * 0.30 * high * (0.35 + 0.65 * broken) * (1.0 + 0.8 * satin)) * min(1.0, nick) + uBlush * uMoon * uMoonPower * lie * vWalk.x * 0.06) * own;
            // The next branch: the petals on it turn the colour of the moon.
            outgoingLight += uDisc * (vWalk.y * (lie * 1.05 + 0.14 * smoothstep(0.0, 0.5, vMid.x) + 0.05) + vWalk.z * (0.6 + lie * 1.2)) * (0.85 + 0.15 * sin(uTime * 3.0)); }
          #include <opaque_fragment>`);
    }, { key: "wood5" }),
  });
  if (fine) woodMat.defines.LAYS = [0, 12, 20][fine];
  // On phones, trees that stand together are one mesh.
  const groups = fine ? woods.map((w) => [w]) : [0, 1, 2, 3, 4, 5].map((k) => woods.filter((w) => Math.floor(((Math.atan2(w.tree.z, w.tree.x) + Math.PI) / TAU) * 5.999) === k)).filter((g) => g.length);
  const barks = groups.map((group) => {
    const geo = group.length > 1 ? merge(THREE, group.map((w) => w.geo)) : group[0].geo;
    look.bake(geo);
    geo.computeBoundingSphere();
    // Both versions share one index list, the full one first. Shadows always use the light one.
    const all = Array.from(geo.index.array), full = all.length;
    let base = 0;
    for (const w of group) { for (const k of w.far) all.push(k + base); base += w.geo.attributes.position.count; }
    geo.setIndex(all);
    const mesh = new THREE.Mesh(geo, woodMat), bark = { mesh, near: true, mid: geo.boundingSphere.center };
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.onBeforeRender = () => { if (bark.near && !ctx.shared.mirrored) geo.setDrawRange(0, full); else geo.setDrawRange(full, all.length - full); };
    mesh.onBeforeShadow = () => geo.setDrawRange(full, all.length - full);
    scene.add(mesh);
    return bark;
  });

  // ---------- blossom ----------
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
  const blossom = createBlossom(ctx, { aim, onAim, rnd }), { cardMesh, crowns } = blossom;
  grove.trees.forEach((tree, i) => {
    const e = cardMesh(byTree[i], { x: tree.x + tree.lean.x * 0.5, y: tree.y + tree.height * 0.62, z: tree.z + tree.lean.z * 0.5 });
    e.crown = { x: tree.crown.x, y: tree.crown.y - 1.4, z: tree.crown.z }; e.tree = i; e.leak = 1;
  });

  for (const k of byTree[guest.id]) { k[8] = Math.max(k[8], 0.10); k[10] = 1; } // nothing shades them
  const extra = [cardMesh(byTree[guest.id], { x: AXIS, y: 5, z: -32 }).mesh, new THREE.Mesh(look.bake(bough) ?? bough, woodMat)];
  extra.forEach((m) => { m.visible = false; }); scene.add(extra[1]);

  // ---------- lanterns ----------
  // Hung under branches; a few small ones sit in each crown and burn until the moon has been watched from there.
  const lanterns = [], leaks = new Float32Array(grove.trees.length).fill(1), leakMap = new THREE.DataTexture(leaks, leaks.length, 1, THREE.RedFormat, THREE.FloatType);
  leakMap.needsUpdate = true;
  grove.lamps.forEach((l, i) => lanterns.push([l.x, l.y, l.z, rnd(), l.stone ? 0.5 : 0.85 + l.power * 0.3, i, -1])); // the stone ones are built in shrine.js, round a small light
  for (const t of grove.trees) for (let i = 0; i < 4; i++) {
    const an = [-2.5, -0.62, 0.7, 2.45][i] + range(-0.25, 0.25), d = range(2.2, 3.3);
    lanterns.push([t.crown.x + Math.cos(an) * d, t.crown.y - 0.42 - d * d * 0.05 + range(0, 0.18), t.crown.z + Math.sin(an) * d, rnd(), range(0.62, 0.8), 0, t.id]);
  }
  const prof = [[0.0, 0.245], [0.078, 0.245], [0.08, 0.2], [0.14, 0.172], [0.182, 0.095], [0.194, 0], [0.182, -0.095], [0.14, -0.172], [0.08, -0.2], [0.078, -0.24], [0.012, -0.24], [0.0, -0.43]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  const lampGeo = new THREE.InstancedBufferGeometry().copy(new THREE.LatheGeometry(prof, [6, 8, 11][fine]));
  lampGeo.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(lanterns.flatMap((l) => l.slice(0, 4))), 4));
  lampGeo.setAttribute("aWho", new THREE.InstancedBufferAttribute(new Float32Array(lanterns.flatMap((l) => l.slice(4))), 3));
  lampGeo.instanceCount = lanterns.length;
  const flame = /* glsl */ `
    attribute vec4 aAt; attribute vec3 aWho; uniform float uTime; uniform vec4 uWind; uniform highp sampler2D uLampLife, uLeaks;
    float burning() { float s = aAt.w * 6.28; float on = aWho.z < -0.5 ? texelFetch(uLampLife, ivec2(int(aWho.y + 0.5), 0), 0).r : texelFetch(uLeaks, ivec2(int(aWho.z + 0.5), 0), 0).r; return (0.9 + 0.1 * sin(uTime * 5.0 + s * 3.0) * sin(uTime * 3.1 + s)) * on; }
    vec3 swing(vec3 p) { float s = aAt.w * 6.28; p.xz += uWind.xz * (p.y - 0.6) * -sin(uTime * 1.4 + s) * (0.04 + uWind.w * 0.12); return p; }`;
  const paper = new THREE.Mesh(lampGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...uniforms, uLeaks: { value: leakMap }, uPaper: { value: new THREE.Color(art.lamp.paper) }, uRim: { value: new THREE.Color(art.lamp.rim) }, uBright: { value: art.lamp.power } },
    vertexShader: /* glsl */ `
      ${flame} varying vec3 vWorld, vN; varying float vY, vF;
      void main() {
        vec3 p = swing(position * aWho.x); vY = position.y / 0.2; vN = normal; vF = burning();
        vWorld = aAt.xyz + p; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uPaper, uRim; uniform float uBright; varying vec3 vWorld, vN; varying float vY, vF;
      void main() {
        float facing = abs(dot(normalize(vN), normalize(cameraPosition - vWorld)));
        float rib = 0.80 + 0.20 * smoothstep(0.2, 0.5, abs(fract(vY * 4.5) - 0.5)), hot = exp(-3.0 * (vY + 0.25) * (vY + 0.25));
        vec3 c = mix(uPaper, vec3(1.0, 0.78, 0.46), hot * pow(facing, 3.0) * 0.8) * uBright * vF * rib * mix(0.30, 1.0, pow(facing, 1.3)) * (0.55 + 0.45 * hot) + uPaper * 0.10;
        c = mix(c, uRim * 0.5 + uPaper * 0.12 * vF, smoothstep(0.98, 1.02, abs(vY)));
        gl_FragColor = vec4(atmosphere(c, vWorld), 1.0);
      }`,
  }));
  paper.frustumCulled = false;
  // The light each one leaves in the damp air.
  const haloGeo = new THREE.InstancedBufferGeometry();
  haloGeo.setAttribute("position", quad); haloGeo.setIndex([0, 1, 2, 0, 2, 3]);
  haloGeo.setAttribute("aAt", lampGeo.attributes.aAt); haloGeo.setAttribute("aWho", lampGeo.attributes.aWho); haloGeo.instanceCount = lanterns.length;
  const halo = new THREE.Mesh(haloGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...uniforms, uLeaks: { value: leakMap }, uPaper: { value: new THREE.Color(art.lamp.paper) } },
    vertexShader: /* glsl */ `
      ${flame} varying vec2 vP; varying float vF;
      void main() {
        vP = position.xy; vec4 c = viewMatrix * vec4(aAt.xyz + swing(vec3(0.0)), 1.0); vF = burning() * smoothstep(0.6, 2.5, -c.z) / (1.0 - c.z * 0.035);
        c.xy += position.xy * aWho.x * 0.95; c.z += 0.3; gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: "uniform vec3 uPaper; varying vec2 vP; varying float vF; void main(){ float r = length(vP), g = max(0.0, 1.0 - r); gl_FragColor = vec4(uPaper * g * g * (0.18 + 0.5 * g * g) * vF, 1.0); }",
  }));
  halo.frustumCulled = false; halo.renderOrder = 4;
  scene.add(paper, halo);
  const cordPts = [];
  for (const l of grove.lamps) if (!l.stone) cordPts.push(l.x, l.y + 0.24, l.z, l.x, l.top + 0.12, l.z);
  const cords = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(cordPts, 3)), new THREE.LineBasicMaterial({ color: 0x2a1c2c, fog: false }));
  scene.add(cords);

  // ---------- where the next jump lands ----------
  // Petals of the branch leave it and rise, in the moon's colour. Most of them where she will land.
  const RISING = [90, 150, 220][fine], riseGeo = new THREE.InstancedBufferGeometry(), riseSeed = new Float32Array(RISING * 4);
  for (let i = 0; i < riseSeed.length; i++) riseSeed[i] = rnd();
  riseGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0.62, -0.1, 0.22, 0.42, 0.8, 0.1, 0, 0.56, -0.02, -0.42, 0.8, 0.1, -0.62, -0.1, 0.22], 3));
  riseGeo.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 5, 3, 4, 5]);
  riseGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(riseSeed, 4)); riseGeo.instanceCount = RISING;
  const high = { value: 2.4 }; // how far they rise
  const rise = new THREE.Mesh(riseGeo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...uniforms, ...aim, uHigh: high },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform vec4 uWind; uniform float uTime, uHigh; varying float vGlow; varying vec3 vWorld; ${onAim}
      void main() {
        vec4 s = aSeed; bool here = s.w < 0.55; float t = here ? uAimB.w + (s.x - 0.5) * 0.22 : 0.08 + s.x * 0.9;
        float speed = 0.75 + 0.5 * s.y, tall = uHigh * (here ? 1.0 : 0.45), u = fract(uTime * speed / tall + s.z * 7.0);
        vec3 d = uAimB.xyz - uAimA.xyz, side = normalize(vec3(-d.z, 0.0, d.x)), p = nextAt(clamp(t, 0.0, 1.0));
        float turn = s.y * 6.28 + uTime * 1.3 + u * 5.0, r = (here ? 0.42 : 0.30) * (0.5 + s.z) * (1.0 - 0.5 * u);
        p += side * (sin(turn) * r + (s.y - 0.5) * 0.7) + vec3(cos(turn) * r, u * tall + 0.03, 0.0) + uWind.xyz * uWind.w * u * u * 0.6;
        float far = length(p - cameraPosition), size = max(mix(0.045, 0.075, s.y), far * 0.0030) * smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.72, u) * uAimA.w;
        float c = cos(turn * 1.3), n = sin(turn * 1.3); vec3 q = position; q.xy = mat2(c, n, -n, c) * q.xy; q.yz = mat2(n, c, -c, n) * q.yz;
        vGlow = (here ? 1.0 : 0.6) * (0.8 + 0.2 * sin(turn * 2.0)); vWorld = p + q * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `${look.glsl.pars}\nuniform vec3 uDisc; varying float vGlow; varying vec3 vWorld; void main(){ vec3 c = uDisc * 1.9 * vGlow; gl_FragColor = vec4(mix(atmosphere(c, vWorld), c, 0.6), 1.0); }`,
  }));
  rise.frustumCulled = false; rise.layers.set(1);
  scene.add(rise);
  const roofAt = (x, z) => { let y = -99; for (const t of grove.trees) { const d = Math.hypot(t.crown.x - x, t.crown.z - z); if (d < 8.5) y = Math.max(y, t.crown.y - 0.3 - d * d * 0.05); } return y; };
  let shown = -1, fromAbove = false;
  function showNext(dt) {
    const { aim: next, girl } = state, A = aim.uAimA.value, B = aim.uAimB.value, on = state.phase === "play" && next.branch >= 0;
    if (on) {
      const above = girl.y > next.y + 1;
      if (next.branch !== shown || above !== fromAbove) {
        const b = grove.branches[next.branch];
        if (next.branch !== shown) A.w = Math.min(A.w, 0.25);
        const w = A.w;
        pointOn(b, 0, spot); A.set(spot.x, spot.y, spot.z, w);
        pointOn(b, 1, spot); B.set(spot.x, spot.y, spot.z, next.t);
        aim.uAimC.value.set(b.bow || 0, b.wind || 0, b.twist || 0);
        shown = next.branch; fromAbove = above;
        // Seen from above the blossom, they have to rise through it.
        high.value = Math.min(12, Math.max(2.4, above ? roofAt(next.x, next.z) + 1.5 - next.y : 0));
      }
      B.w += (next.t - B.w) * Math.min(1, dt * 10);
    } else if (A.w < 0.02) shown = -1;
    A.w += ((on ? 1 : 0) - A.w) * Math.min(1, dt * (on ? 9 : 6));
    rise.visible = A.w > 0.02;
  }

  const home = extra[0].position.clone();
  events.on("reset", () => { leaks.fill(1); leakMap.needsUpdate = true; });

  const world = {
    clouds, cardMesh, scatter, blossom, beams,
    // The boughs in the corners of the title, moved by this much; null hides them.
    frame(by) {
      extra.forEach((m, i) => { m.visible = !!by; if (by) m.position.copy(by); if (by && !i) m.position.add(home); });
    },
    // How deep inside blossom a point is, 0 to 1.
    canopyAt(x, y, z) {
      let best = 0;
      for (const c of clouds) {
        const dx = (x - c.x) / c.r, dz = (z - c.z) / c.r;
        if (dx * dx + dz * dz > 1) continue;
        best = Math.max(best, 1 - Math.hypot(dx, (y - c.y) / c.h, dz));
      }
      return best;
    },
    update(dt, t) {
      const eye = ctx.camera.position;
      blossom.update(dt, t);
      for (const c of crowns) {
        if (c.tree === undefined) continue;
        const want = state.watched.has(c.tree) ? 0 : 1;
        if (Math.abs(want - leaks[c.tree]) > 0.004) { leaks[c.tree] += (want - leaks[c.tree]) * Math.min(1, dt * 0.9); leakMap.needsUpdate = true; }
        c.leak = leaks[c.tree] * (0.85 + 0.15 * Math.sin(t * 0.8 + c.tree * 2.1));
      }
      for (const b of barks) b.near = Math.hypot(eye.x - b.mid.x, eye.y - b.mid.y, eye.z - b.mid.z) < [21, 23, 31][fine];
      showNext(dt);
      props.update(dt, t);
    },
    dispose() { leakMap.dispose(); props.dispose(); },
  };
  ctx.world = world; // props.js already needs it
  const props = createProps(ctx);
  world.maps = props.maps; // the shape of the islands, for lake.js
  // The trees and everything built throw their shadow once, for good.
  const still = [];
  scene.traverse((o) => { if (o.isMesh && o.castShadow) { still.push(o); o.castShadow = false; } });
  for (const b of barks) b.mesh.geometry.setDrawRange(0, Infinity);
  look.canopy.print(still, crowns.filter((c) => c.mesh !== extra[0]).map((c) => c.mesh), blossom.map);
  return world;
}

// Several geometries with the same attributes as one.
export function merge(THREE, list) {
  const out = new THREE.BufferGeometry(), index = [];
  for (const name of Object.keys(list[0].attributes)) {
    const size = list[0].attributes[name].itemSize, all = new Float32Array(list.reduce((n, g) => n + g.attributes[name].count * size, 0));
    let at = 0;
    for (const g of list) { all.set(g.attributes[name].array, at); at += g.attributes[name].count * size; }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  let base = 0;
  for (const g of list) { const k = g.index.array; for (let i = 0; i < k.length; i++) index.push(k[i] + base); base += g.attributes.position.count; }
  out.setIndex(index);
  return out;
}

// Old cherry bark. Long plates that split and run together, each with layers that have begun to peel, fine
// fibres, and the short pale scars every cherry has. Stored as square roots, so that the dark parts keep
// their detail; alpha is height. The second picture: which way it faces, and in alpha how much light gets in.
function barkMaps(paint, uniforms, size, art, THREE) {
  const map = paint.shader(size, /* glsl */ `
    uniform sampler2D uNoise; uniform vec3 uCrack, uBark, uRidge;
    float n(vec2 p) { return texture2D(uNoise, p).r; }
    float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // Plates: how far to the next crack, a number for each plate, and where we are on it from its middle.
    vec4 plates(vec2 p, vec2 n) {
      vec2 i = floor(p), f = fract(p), at = vec2(0.0); float a = 9.0, b = 9.0, id = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)), c = mod(i + o, n), q = o + 0.10 + 0.80 * vec2(h1(c + 1.7), h1(c + 7.3)) - f; float d = length(q);
        if (d < a) { b = a; a = d; id = h1(c + 3.1); at = q; } else b = min(b, d);
      }
      return vec4(b - a, id, at);
    }
    void main() {
      vec2 u = vUv, warp = vec2(n(u * vec2(1.0, 1.0)) - 0.5, n(u.yx * vec2(1.0, 1.0) + 0.4) - 0.5), warp2 = vec2(n(u * vec2(4.0, 3.0) + 0.2) - 0.5, n(u.yx * vec2(3.0, 4.0) + 0.7) - 0.5);
      float fine = texture2D(uNoise, u * vec2(7.0, 9.0)).g, fibre = texture2D(uNoise, u * vec2(19.0, 1.0) + warp * vec2(0.9, 0.1) + warp2 * vec2(0.20, 0.03)).g, hair = texture2D(uNoise, u * vec2(37.0, 3.0) + warp * vec2(1.6, 0.1)).g;
      // The plates stand on end and lean with the flow of the wood.
      vec2 flow = u + vec2(warp.x * 0.10 + warp2.x * 0.022, warp.y * 0.05);
      vec4 big = plates(flow * vec2(8.0, 3.0) + warp2 * vec2(0.26, 0.20) + (fine - 0.5) * vec2(0.20, 0.10), vec2(8.0, 3.0)), sm = plates(flow * vec2(17.0, 7.0) + warp2 * vec2(0.40, 0.30) + (fine - 0.5) * vec2(0.42, 0.16), vec2(17.0, 7.0));
      float old = smoothstep(0.38, 0.58, n(u + 0.13)); // where the bark is old
      float plate = smoothstep(0.0, 0.46, big.x), chip = smoothstep(0.0, 0.40, sm.x), crack = 1.0 - smoothstep(0.02, 0.15, big.x), chink = (1.0 - smoothstep(0.02, 0.16, sm.x)) * (0.35 + 0.65 * old);
      // Layers have come off in steps, each a little lower.
      float peel = floor((n(u * vec2(3.0, 2.0) + warp2 * 0.10 + 0.6) * 1.5 + 0.35 * big.y + 0.16 * fine) * 5.0) / 5.0, lip = fract((n(u * vec2(3.0, 2.0) + warp2 * 0.10 + 0.6) * 1.5 + 0.35 * big.y + 0.16 * fine) * 5.0);
      // Scars: lens shapes across the trunk, gathered in rows.
      float scar = 0.0;
      for (int i = 0; i < 3; i++) {
        vec2 g = vec2(7.0 + float(i) * 4.0, 31.0 + float(i) * 23.0), p = u * g + vec2(0.0, warp2.x * 1.2); p.x += h1(vec2(mod(floor(p.y), g.y), 2.0 + float(i)));
        vec2 id = mod(floor(p), g), f = fract(p) - 0.5; float wide = 0.20 + 0.27 * h1(id + 5.0), x = f.x / wide;
        scar = max(scar, step(0.55, h1(vec2(id.y, float(i)))) * step(0.50, h1(id + float(i) * 17.0)) * smoothstep(0.0, 0.10, (0.30 - 0.07 * float(i)) * (1.0 - x * x) * step(abs(x), 1.0) - abs(f.y + (fine - 0.5) * 0.2)));
      }
      scar *= (1.0 - crack) * (1.0 - chink) * smoothstep(0.2, 0.6, plate);
      float h = 0.13 + 0.46 * pow(plate, 0.72) * (0.78 + 0.34 * big.y) + 0.15 * chip * (0.6 + 0.6 * sm.y) + 0.05 * (peel - 0.5) + 0.24 * (fibre - 0.5) + 0.14 * (hair - 0.5) + 0.05 * (fine - 0.5) + 0.07 * scar - 0.13 * chink;
      vec3 c = mix(uCrack * 0.60, uCrack, smoothstep(0.04, 0.26, h)); c = mix(c, uBark, smoothstep(0.22, 0.56, h)); c = mix(c, uRidge, smoothstep(0.52, 0.90, h) * 0.72);
      c *= mix(vec3(1.10, 0.92, 0.86), vec3(0.97, 0.98, 1.03), smoothstep(0.30, 0.70, n(u * 2.0 + 0.3) * 0.5 + big.y * 0.5)); // some plates redder, some greyer
      c *= (0.72 + 0.62 * fibre) * (0.86 + 0.28 * hair) * (1.0 + 0.22 * smoothstep(0.25, 0.0, lip) - 0.20 * smoothstep(0.80, 1.0, lip)); c = mix(c, uRidge * vec3(1.0, 0.80, 0.72) * (0.75 + 0.35 * fine), scar * 0.62);
      gl_FragColor = vec4(sqrt(max(c, 0.0)), clamp(h, 0.0, 1.0));
    }`, { repeat: true, sharp: 8, uniforms: { uNoise: uniforms.uNoise, uCrack: { value: new THREE.Color(art.wood.crack) }, uBark: { value: new THREE.Color(art.wood.bark) }, uRidge: { value: new THREE.Color(art.wood.ridge) } } });
  const normal = paint.shader(size, /* glsl */ `
    uniform sampler2D tex; uniform float px;
    float h(vec2 o) { return texture2D(tex, vUv + o * px).a; }
    void main() {
      vec2 d = vec2(h(vec2(-1.0, 0.0)) - h(vec2(1.0, 0.0)), h(vec2(0.0, -1.0)) - h(vec2(0.0, 1.0))) * ${(5.5 * (size / 1024) ** 0.6).toFixed(2)};
      float here = h(vec2(0.0)), over = 0.0; for (int k = 0; k < 16; k++) { float a = float(k) * 2.39996, r = ${(size / 1024).toFixed(2)} * (2.0 + float(k) * 1.5); over += max(h(vec2(cos(a), sin(a)) * r) - here - 0.02, 0.0); }
      gl_FragColor = vec4(normalize(vec3(d, 1.0)) * 0.5 + 0.5, clamp(0.56 - over / 16.0 * 2.6, 0.06, 1.0));
    }`,
  { repeat: true, sharp: 8, uniforms: { tex: { value: map }, px: { value: 1 / size } } });
  return { map, normal };
}

// Fallen petals, as a tile. Red: light and dark. Green: pinker or paler. Blue: when
// each petal appears as they lie thicker. Alpha: petal or nothing.
function petalScatter(ctx, size) {
  const { THREE, paint } = ctx, rnd = mulberry(21), one = petalGrid(2, 3), geo = new THREE.BufferGeometry(), o = new THREE.Object3D(), list = [], set = new THREE.Scene();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(one.pos.map((p, i) => (i % 3 === 1 ? p - 0.5 : p)), 3)); geo.setAttribute("aInfo", new THREE.Float32BufferAttribute(one.info, 2)); geo.setIndex(one.idx);
  for (let i = 0; i < 2300; i++) {
    const x = rnd(), y = rnd(), a = rnd() * 6.28, r = 0.022 + rnd() * 0.014, tilt = (rnd() - 0.5) * 1.7, info = [0.5 + rnd() * 0.5, rnd(), rnd(), 0];
    for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) { // again over the edge, so the tile has no seams
      if (x + ox < -0.04 || x + ox > 1.04 || y + oy < -0.04 || y + oy > 1.04) continue;
      o.position.set(x + ox, y + oy, i / 2300); o.rotation.set(0, 0, a); o.rotateX(tilt); o.scale.setScalar(r); o.updateMatrix(); list.push([o.matrix.clone(), info]);
    }
  }
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthTest: false,
    vertexShader: "attribute vec2 aInfo; attribute vec4 aLook; varying vec2 vI; varying vec4 vK; void main(){ vI = aInfo; vK = aLook; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vI; varying vec4 vK; void main(){ gl_FragColor = vec4(vK.x * (0.55 + 0.45 * vI.x) + 0.05 * cos(vI.y * 14.0), vK.y, vK.z, 1.0); }",
  }), list.length);
  list.forEach(([m], i) => mesh.setMatrixAt(i, m));
  geo.setAttribute("aLook", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l[1])), 4));
  mesh.frustumCulled = false; set.add(mesh);
  return paint.scene(size, set, { empty: [0.55, 0.5, 0.5], repeat: true, sharp: 8 });
}
