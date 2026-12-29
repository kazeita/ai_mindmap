// The gates and the stone lanterns, lofted (loft.js) from curved beams, grown pillars and cut stone.
// One gate stands before the old tree. Its great sister stands far out in the lake with the moon
// behind it: built like the famous ones that stand in the sea, on two whole tree trunks with four
// smaller pillars to hold them up, and big lanterns that light it from inside.
//   createGates(ctx, { put, kinds, rope, paper, tassel })   put(geometry, colour, kind, options): shrine.js adds it to the world
import { beam, capped, corners, createLoft } from "./loft.js";

const TAU = Math.PI * 2, GOLD = 0xe2a94e;
export const HUNG = [-0.98, 0.98].map((x) => ({ x, y: 2.36, z: 0 })); // where the great gate's lanterns hang, in the gate's own measure

export function createGates({ THREE, quality }, { put, kinds: { UPRIGHT, ACROSS, CLEAN, GLOW, GILT, MOSSY, THATCH }, rope, paper, tassel }) {
  const fine = { low: 0, mid: 1, high: 2 }[quality], loft = createLoft(THREE), V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, t) => a + (b - a) * t;
  // One piece: lines are given in the gate's own measure.
  const piece = (line, sides, options, colour, kind, place) => { loft.skin(line, sides, { upright: true, far: 1, ...options }); const { geo } = loft.done(), p = geo.attributes.position; put(geo, colour, kind, { ...place, ...(kind === THATCH && { sway: (i) => p.getX(i) }) }); }; // straw lies side by side along x

  // half: from the middle to a pillar. great: the one in the lake.
  function gate({ half, wood, dark, stone, great = false }) {
    const rings = [8, 20, 34][fine], round = [10, 20, 30][fine], square = [8, 16, 24][fine];
    for (const s of [-1, 1]) {
      const px = s * half, tall = 4.28, line = [], ph = s * 2.1;
      // Pillars taper and lean toward each other. The great ones are trunks that kept the shape they grew in.
      for (let i = 0; i <= rings; i++) {
        const t = i / rings, y = lerp(great ? -0.35 : 0.02, tall, t), belly = great ? 0.36 - 0.17 * t ** 0.55 + 0.13 * Math.exp(-(y + 0.3) * 2.2) : 0.200 - 0.050 * t + 0.012 * Math.sin(Math.PI * t);
        line.push({ x: px - s * (0.09 + 0.14 * (t - 0.5)) + (great ? 0.035 * Math.sin(y * 1.5 + ph) : 0), y, z: great ? 0.03 * Math.cos(y * 1.2 + ph) : 0, r: belly });
      }
      piece(line, round, { upright: false, section: great ? (a, p) => 1 + 0.07 * Math.abs(Math.cos(a * 2.5 + p.y * 0.35 + ph)) ** 0.7 + 0.03 * Math.sin(a * 3 + p.y * 1.7) : (a, p) => 1 + 0.012 * Math.sin(a * 9 + p.y) + 0.010 * Math.sin(a * 4 - p.y * 0.8) }, wood, UPRIGHT);
      const at = (y) => { const t = (y - line[0].y) / (tall - line[0].y), i = Math.min(rings - 1, Math.floor(t * rings)), f = t * rings - i; return { x: lerp(line[i].x, line[i + 1].x, f), z: lerp(line[i].z, line[i + 1].z, f), r: lerp(line[i].r, line[i + 1].r, f) }; };
      const band = (y, h, more, colour, kind) => { const p = at(y); piece(capped([0, 0.12, 0.5, 0.88, 1].map((t) => ({ x: p.x, y: y + (t - 0.5) * h, z: p.z, r: p.r * more * (0.985 + 0.03 * Math.sin(Math.PI * t)) }))), round, { upright: false }, colour, kind); };
      if (!great) piece(capped([[0, 1.0], [0.06, 1.05], [0.2, 1.0], [0.3, 0.86]].map(([y, k]) => ({ x: px - s * 0.02, y: y - 0.05, z: 0, r: 0.36 * k }))), round, { upright: false }, stone, MOSSY); // a round stone under it
      band(great ? 0.62 : 0.52, great ? 0.62 : 0.34, great ? 1.10 : 1.09, dark, UPRIGHT); band(great ? 0.98 : 0.72, 0.055, great ? 1.13 : 1.13, GOLD, GILT); // its dark sleeve with a gilded rim
      band(4.02, 0.05, 1.10, GOLD, GILT);
      { const p = at(4.18); piece(capped([0, 0.3, 0.7, 1].map((t) => ({ x: p.x, y: 4.13 + t * 0.12, z: p.z, r: 1 + t * 0.14 }))), square, { upright: false, section: beam(0.23, 0.25, 0.3) }, wood, ACROSS); } // the block that carries the beams
      if (great) for (const z of [-1, 1]) { // small pillars before and behind, tied to the big one
        const q = [], top = 2.72; for (let i = 0; i <= 10; i++) { const t = i / 10, y = lerp(-0.35, top, t); q.push({ x: px - s * 0.02, y, z: z * (1.02 - 0.07 * t), r: 0.155 - 0.035 * t }); }
        piece(q, [8, 14, 20][fine], { upright: false, section: (a, p) => 1 + 0.03 * Math.sin(a * 3 + p.y) }, wood, UPRIGHT);
        for (const [y, w] of [[0.95, 0.075], [2.28, 0.085]]) piece(capped([0, 0.5, 1, 1.18].map((t) => ({ x: px - s * 0.06, y, z: z * t * 1.0, r: 1 }))), [8, 12, 16][fine], { section: beam(w * 0.62, w, 0.25) }, wood, ACROSS);
        // a little roof on each
        for (const [y, r, h, c, k] of [[top, 0.235, 0.10, dark, THATCH], [top + 0.09, 0.20, 0.14, dark, THATCH]]) piece(capped([0, 0.4, 1].map((t) => ({ x: px - s * 0.02, y: y + t * h, z: z * 0.95, r: r * (1 - 0.72 * t * t) }))), square, { upright: false, section: beam(1, 1, 0.35) }, c, k);
        piece(capped([0, 1].map((t) => ({ x: px - s * 0.02, y: 0.10 + t * 0.5, z: z * 1.02, r: 0.168 }))), [8, 14, 20][fine], { upright: false }, dark, UPRIGHT);
      }
    }
    // The tie runs through both pillars and ends in a carved nose.
    const tie = [], long = half + (great ? 0.62 : 0.56);
    for (let i = 0; i <= rings; i++) { const u = (i / rings) * 2 - 1, nose = Math.max(0, Math.abs(u) - 0.90) / 0.10; tie.push({ x: u * long, y: 3.36 + 0.035 * nose * nose, z: 0, r: 1, h: 1 - 0.34 * nose ** 1.6, w: 1 - 0.18 * nose }); }
    piece(capped(tie), square, { section: beam(great ? 0.10 : 0.082, great ? 0.155 : 0.128, 0.2) }, wood, ACROSS);
    for (const s of [-1, 1]) for (const z of [-1, 1]) piece(capped([0, 1].map((t) => ({ x: s * (half - 0.26 + t * 0.10), y: 3.52 + 0.02 * t, z: z * 0.09, r: 1 }))), 8, { section: beam(0.04, 0.07, 0.3) }, dark, CLEAN); // wedges
    // Two beams on top. They sweep up toward their ends, where they are cut at a slant, and the upper one is a roof.
    const sweep = (u, lift) => lift * (0.30 * u * u + 0.70 * Math.abs(u) ** 3.4);
    for (const [k, w, h, y, lift, colour, kind, ridge, wider] of [[half + 0.80, 0.150, 0.105, 4.33, 0.20, wood, ACROSS, 0, 0.05], [half + 1.10, 0.205, 0.090, 4.53, 0.31, wood, ACROSS, 0, 0.10], [half + 1.22, 0.300, 0.050, 4.665, 0.345, dark, THATCH, 0.13, 0.05]]) {
      const line = [], n = rings + 6;
      for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, e = Math.max(0, Math.abs(u) - 0.8) / 0.2; line.push({ x: u * k, y: y + sweep(u, lift), z: 0, r: 1, h: 1 + 0.42 * e * e, w: 1 + 0.10 * e, lean: Math.sign(u) * 0.36 * Math.min(1, Math.abs(u) * 4) }); }
      piece(capped(line), square, { section: beam(w, h, 0.2, ridge, wider) }, colour, kind);
      if (!ridge) for (const s of [-1, 1]) { // gilded ends
        const e = [0.972, 0.985, 1.0, 1.006].map((t) => ({ x: s * t * k, y: y + sweep(t, lift), z: 0, r: 1.045, h: 1.42, w: 1.10, lean: s * 0.36 })); if (s < 0) e.reverse();
        piece(capped(e), square, { section: beam(w, h, 0.2, 0, wider) }, GOLD, GILT);
      }
    }
    // The board in the middle with the moon it was built for.
    piece(capped([0, 0.5, 1].map((t) => ({ x: 0, y: 3.47 + t * 0.78, z: 0.02 + 0.03 * t, r: 1 }))), square, { upright: false, section: beam(0.055, 0.19, 0.25) }, wood, UPRIGHT);
    for (const [w, h, z, d, colour, kind] of [[0.245, 0.375, 0.085, 0.030, dark, CLEAN], [0.215, 0.345, 0.115, 0.020, GOLD, GILT], [0.190, 0.320, 0.135, 0.020, wood, CLEAN]]) piece(capped([-1, 1].map((t) => ({ x: 0, y: 3.88 + 0.1 * (z + t * d), z: z + t * d, r: 1 }))), square, { upright: false, section: beam(h, w, 0.14) }, colour, kind);
    put(new THREE.CircleGeometry(0.105, 32), 0xffe6b0, GLOW, { at: [0, 3.93, 0.172] });
    // A rope as thick as an arm, and paper that shows the way is clean.
    const span = half - (great ? 0.22 : 0.16), hang = []; for (let i = 0; i <= 26; i++) { const u = (i / 26) * 2 - 1; hang.push(V(u * span, 3.13 - (great ? 0.42 : 0.34) * (1 - u * u), 0.14)); }
    rope(hang, (t) => (great ? 0.045 : 0.035) + (great ? 0.095 : 0.062) * Math.sin(Math.PI * t) ** 0.7);
    for (const u of great ? [-0.80, -0.20, 0.20, 0.80] : [-0.62, -0.21, 0.21, 0.62]) paper(V(u * span, 3.10 - 0.34 * (1 - u * u), 0.2), 0, great ? 1.25 : 0.92);
    for (const u of great ? [-0.64, 0, 0.64] : [-0.42, 0, 0.42]) tassel(V(u * span, 3.10 - 0.34 * (1 - u * u), 0.14));
    if (great) for (const l of HUNG) { // lanterns as big as a room, ribbed, with a dark cap above and below
      const p = [[0.12, -0.46], [0.24, -0.41], [0.325, -0.26], [0.35, 0], [0.325, 0.26], [0.24, 0.41], [0.12, 0.46]], n = [12, 28, 40][fine], ribs = [];
      for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * (p.length - 1), k = Math.min(p.length - 2, Math.floor(t)), f = t - k; ribs.push({ x: l.x, y: l.y + lerp(p[k][1], p[k + 1][1], f), z: l.z, r: lerp(p[k][0], p[k + 1][0], f) * (i % 4 ? 1 : 0.965) }); }
      piece(ribs, [12, 20, 28][fine], { upright: false }, 0xffa04c, GLOW);
      for (const y of [-0.47, 0.47]) piece(capped([-1, 1].map((t) => ({ x: l.x, y: l.y + y + t * 0.035, z: l.z, r: 0.150 }))), 16, { upright: false }, dark, CLEAN);
      piece([0, 1].map((t) => ({ x: l.x, y: l.y + 0.48 + t * 0.40, z: l.z, r: 0.014 })), 5, { upright: false }, dark, CLEAN);
    }
  }

  // A stone lantern: every part flows out of the one below it, six-sided where a mason worked and round where he polished.
  function lantern(x, y, z, spin, stone) {
    const n = [12, 24, 36][fine], six = corners(6, 0.12), put1 = (rows, section, turn = spin) => {
      const line = capped(rows.map(([h, r]) => ({ x: 0, y: h, z: 0, r }))); loft.skin(line, n, { far: 1, section }); put(loft.done().geo, stone, MOSSY, { at: [x, y, z], turn: [0, turn, 0] });
    };
    put1([[-0.06, 0.35], [0.05, 0.345], [0.09, 0.33], [0.13, 0.30], [0.17, 0.27]], six);
    put1([[0.15, 0.25], [0.20, 0.235], [0.25, 0.185], [0.30, 0.145], [0.42, 0.128], [0.52, 0.128], [0.55, 0.158], [0.59, 0.166], [0.63, 0.158], [0.66, 0.126], [0.78, 0.126], [0.86, 0.150]], (a, p) => (p.y < 0.26 ? 1 + 0.07 * Math.abs(Math.sin(a * 6)) : 1)); // the foot is a lotus, the shaft has one ring
    put1([[0.84, 0.15], [0.90, 0.215], [0.96, 0.285], [1.005, 0.315], [1.06, 0.315], [1.075, 0.262], [1.095, 0.262]], (a, p) => (p.y < 1.0 ? 1 + 0.055 * Math.abs(Math.sin(a * 6)) : six(a)));
    for (let k = 0; k < 6; k++) { const a = spin + (k / 6) * TAU + TAU / 12; loft.skin(capped([[1.08, 1.25], [1.12, 1], [1.36, 1], [1.40, 1.25]].map(([h, r]) => ({ x: 0, y: h, z: 0, r }))), 8, { far: 1, section: beam(0.030, 0.030, 0.35) }); put(loft.done().geo, stone, MOSSY, { at: [x + Math.sin(a) * 0.185, y, z + Math.cos(a) * 0.185], turn: [0, a, 0] }); } // open between six posts, with a small light inside
    // The roof: its six corners curl up.
    const roof = (a, p) => six(a) + (p.curl ?? 0) * (Math.abs((((a / TAU) * 6) % 1) - 0.5) * 2) ** 4;
    const line = [[1.36, 0.20, 0], [1.375, 0.40, 0.05], [1.395, 0.455, 0.09], [1.425, 0.452, 0.09], [1.455, 0.35, 0.05], [1.49, 0.25, 0.02], [1.54, 0.165, 0], [1.585, 0.105, 0], [1.60, 0.115, 0], [1.625, 0.118, 0], [1.64, 0.085, 0], [1.665, 0.084, 0], [1.70, 0.092, 0], [1.735, 0.072, 0], [1.78, 0.012, 0]].map(([h, r, curl]) => ({ x: 0, y: h, z: 0, r, curl }));
    loft.skin(line, n, { far: 1, section: (a, p) => (p.y > 1.59 ? 1 : roof(a, p)) }); const g = loft.done().geo, q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const r = Math.hypot(q.getX(i), q.getZ(i)), h = q.getY(i); if (h < 1.5 && r > 0.38) q.setY(i, h + 0.9 * Math.max(0, r - 0.40)); }
    g.computeVertexNormals(); put(g, stone, MOSSY, { at: [x, y, z], turn: [0, spin, 0] });
  }
  return { gate, lantern };
}
