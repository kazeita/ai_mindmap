// Lofting: a skin is drawn over a row of cross-sections that stand along a curve and change their
// shape on the way. Every trunk, root, bough and beam in the grove is made like this (world.js,
// shrine.js): a star of buttresses becomes a rope of grown-together stems and ends as a round limb.
//
//   const loft = createLoft(THREE, { far: true })
//   loft.skin(line, sides, options)   line: [{ x, y, z, r, w, h }], r the size there, w and h stretch it sideways and upward
//     section(angle, p, run, i, cos, sin)   how far the skin is from the middle at an angle, in r (0: to the side, a quarter turn: up),
//                or two numbers, sideways and upward, for shapes with corners. p.lean: how far the end of a beam is cut at a slant
//     walk       wood she can stand on: broad and worn flat on top. Its top never moves, or her feet would sink in
//     upright    sections keep their upper side up, for roots and beams. Without it they turn as little as possible
//     tiles, swirl   how often the texture goes round, how many metres it is tall, and how far it turns with every metre
//     slight     a limb or twig that melts away when the camera comes too close to it
//     thin       a twig: slight, and not drawn from far away
//     far        every how many rings and sides the light version keeps; rings - 1 and sides must be multiples of it
//   loft.done()  { geo, far }: the geometry, and the triangles of its light version
//
// The geometry has position, normal, uv, aWalk (1 under a bough, up to 2 along the middle of its top, -1 for slight wood)
// and aFold: 1 on open skin, less in every valley, where light hardly gets in.
const TAU = Math.PI * 2;

// ---------- cross-sections ----------
const two = [0, 0], soft = (v, k) => Math.sign(v) * Math.abs(v) ** k;
// A squared beam: w and h are half its width and height, worn 0 (sharp) to 1 (round). ridge: how far the middle of its
// top stands up like a roof, wider: how much wider it is on top.
export const beam = (w, h, worn = 0.22, ridge = 0, wider = 0) => (a, p, run, i, c, s) => {
  two[0] = soft(c, worn) * w; two[1] = soft(s, worn) * h; two[0] *= 1 + wider * (two[1] / h);
  if (two[1] > 0 && ridge) two[1] += ridge * (1 - Math.abs(two[0]) / (w * (1 + wider))) * (two[1] / h);
  return two;
};
// n corners, with sides that are straight at bulge 0, hollow below it and round at 1. point: the corners reach out this much further.
export const corners = (n, bulge = 0, point = 0) => (a) => {
  const u = (((a / TAU) * n) % 1 + 1) % 1 - 0.5, flat = Math.cos(Math.PI / n) / Math.cos((u * TAU) / n); // u: 0 in the middle of a side
  return flat + (1 - flat) * bulge + point * (Math.abs(u) * 2) ** 3;
};
// Closes both ends of a line with a flat face.
export const capped = (line) => { const a = line[0], b = line[line.length - 1]; return [{ ...a, r: a.r * 0.001 }, { ...a, r: a.r * 0.96 }, ...line, { ...b, r: b.r * 0.96 }, { ...b, r: b.r * 0.001 }]; };

export function createLoft(THREE) {
  let P = [], U = [], W = [], I = [], J = [], seams = [];
  const same = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 1e-5;
  const v = new THREE.Vector3(), t0 = new THREE.Vector3(), n0 = new THREE.Vector3(), b0 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function skin(line, sides, { section, walk = false, upright = walk, thin = false, slight = thin, far = 2, tiles, swirl = 0 } = {}) {
    const start = P.length / 3, rings = line.length, [around, tall] = tiles ?? (walk ? [Math.max(2, Math.round(line[0].r * 8)), 1.15] : [Math.max(1, Math.round(line[0].r * 4.4)), 1.5]);
    let run = 0;
    for (let i = 0; i < rings; i++) {
      const p = line[i], prev = line[Math.max(0, i - 1)]; let a = i, b = i;
      while (a > 0 && same(line[a], p)) a--;
      while (b < rings - 1 && same(line[b], p)) b++; // a closed end has several rings in one place
      t0.set(line[b].x - line[a].x, line[b].y - line[a].y, line[b].z - line[a].z).normalize();
      if (upright) { n0.crossVectors(up, t0); if (n0.lengthSq() < 1e-6) n0.set(1, 0, 0); n0.normalize(); }
      else {
        if (!i) { b0.set(0, 1, 0); if (Math.abs(t0.y) > 0.8) b0.set(1, 0, 0); n0.crossVectors(b0, t0); }
        n0.addScaledVector(t0, -n0.dot(t0)).normalize();
      }
      b0.crossVectors(t0, n0);
      if (i) run += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
      const w = p.w ?? 1, h = p.h ?? 1;
      for (let k = 0; k <= sides; k++) {
        const an = ((k % sides) / sides) * TAU, c = Math.cos(an), s = Math.sin(an);
        const cut = section ? section(an, p, run, i, c, s) : 1;
        if (cut === two) v.set(0, 0, 0).addScaledVector(n0, two[0] * w * p.r).addScaledVector(b0, two[1] * h * p.r).addScaledVector(t0, two[1] * h * p.r * (p.lean ?? 0));
        else {
          const side = walk ? c * 1.65 : c * w, lift = walk && s > 0 ? 1 - (1 - s) ** 2.3 : s * h, r = p.r * cut;
          v.set(0, 0, 0).addScaledVector(n0, side * r).addScaledVector(b0, lift * (walk && s > 0 ? p.r : r));
        }
        P.push(p.x + v.x, p.y + v.y, p.z + v.z);
        U.push((k / sides) * around + swirl * run, run / tall); W.push(walk ? 1 + (s > 0 ? 1 - Math.abs(c) : 0) : slight ? -1 : 0);
        if (!i || !k) continue;
        const q = start + i * (sides + 1) + k, o = q - sides - 1;
        I.push(q - 1, o - 1, q, q, o - 1, o);
        if (!thin && i % far === 0 && k % far === 0) { const w1 = q - far * (sides + 1); J.push(q - far, w1 - far, q, q, w1 - far, w1); }
      }
    }
    seams.push([start, rings, sides]);
  }

  function done() {
    const geo = new THREE.BufferGeometry(), count = P.length / 3, fold = new Float32Array(count).fill(1);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    geo.setAttribute("aWalk", new THREE.Float32BufferAttribute(W, 1));
    geo.setIndex(I);
    geo.computeVertexNormals();
    const N = geo.attributes.normal, A = geo.attributes.position.array, M = N.array;
    for (const [start, rings, sides] of seams) {
      for (let i = 0; i < rings; i++) { // hide the line where a skin closes
        const p = start + i * (sides + 1), q = p + sides;
        v.set(N.getX(p) + N.getX(q), N.getY(p) + N.getY(q), N.getZ(p) + N.getZ(q)).normalize();
        N.setXYZ(p, v.x, v.y, v.z); N.setXYZ(q, v.x, v.y, v.z);
      }
      if (sides < 7) continue;
      // How deep a place lies: its neighbours all round stand out further than it does.
      for (const [reach, much] of [[1, 1.5], [Math.max(2, Math.round(sides / 13)), 1.25]]) for (let i = 0; i < rings; i++) for (let k = 0; k <= sides; k++) {
        const at = start + i * (sides + 1) + k; let deep = 0, span = 0;
        for (const [di, dk] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const o = (start + Math.max(0, Math.min(rings - 1, i + di * reach)) * (sides + 1) + ((k % sides) + dk * reach + sides) % sides) * 3, x = A[o] - A[at * 3], y = A[o + 1] - A[at * 3 + 1], z = A[o + 2] - A[at * 3 + 2];
          deep += (x * M[at * 3] + y * M[at * 3 + 1] + z * M[at * 3 + 2]) * (dk ? 1 : 0.5); span += Math.hypot(x, y, z) * (dk ? 1 : 0.5);
        }
        fold[at] *= Math.min(1.12, Math.max(0.22, 1 - (deep / (span || 1)) * much));
      }
    }
    geo.setAttribute("aFold", new THREE.BufferAttribute(fold, 1));
    const out = { geo, far: J };
    P = []; U = []; W = []; I = []; J = []; seams = [];
    return out;
  }
  return { skin, done, get triangles() { return I.length / 3; } };
}
