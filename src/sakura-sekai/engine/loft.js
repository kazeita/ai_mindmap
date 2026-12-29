// Lofting: a skin is drawn over a row of cross-sections that stand along a curve and change their
// shape on the way. Every trunk, root, bough and beam in the grove is made like this (world.js,
// shrine.js): a star of buttresses becomes a rope of grown-together stems and ends as a round limb.
//
//   const loft = createLoft(THREE, { far: true })
//   loft.skin(line, sides, options)   line: [{ x, y, z, r, w, h }], r the size there, w and h stretch it sideways and upward
//     section(angle, p, run, i)       how far the skin is from the middle at an angle, in r (0: to the side, a quarter turn: up)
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
// A squared beam with worn edges: w and h are half its width and height, worn 0..1.
export const beam = (w, h, worn = 0.25) => { const p = 2 / Math.max(0.05, worn); return (a) => (Math.abs(Math.cos(a) / w) ** p + Math.abs(Math.sin(a) / h) ** p) ** (-1 / p); };
// One shape turns into the next. t: 0..1
export const morph = (a, b, t) => (an, ...rest) => a(an, ...rest) * (1 - t) + b(an, ...rest) * t;

export function createLoft(THREE) {
  let P = [], U = [], W = [], I = [], J = [], seams = [];
  const v = new THREE.Vector3(), t0 = new THREE.Vector3(), n0 = new THREE.Vector3(), b0 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

  function skin(line, sides, { section, walk = false, upright = walk, thin = false, slight = thin, far = 2, tiles, swirl = 0 } = {}) {
    const start = P.length / 3, rings = line.length, [around, tall] = tiles ?? (walk ? [Math.max(2, Math.round(line[0].r * 8)), 1.15] : [Math.max(1, Math.round(line[0].r * 4.4)), 1.5]);
    let run = 0;
    for (let i = 0; i < rings; i++) {
      const p = line[i], prev = line[Math.max(0, i - 1)], next = line[Math.min(rings - 1, i + 1)];
      t0.set(next.x - prev.x, next.y - prev.y, next.z - prev.z).normalize();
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
        const side = walk ? c * 1.65 : c * w, lift = walk && s > 0 ? 1 - (1 - s) ** 2.3 : s * h, r = p.r * (section ? section(an, p, run, i, c, s) : 1);
        v.set(0, 0, 0).addScaledVector(n0, side * r).addScaledVector(b0, lift * (walk && s > 0 ? p.r : r));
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
