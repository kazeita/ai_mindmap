// Mio's bones, and a small builder that turns formulas into one skinned mesh.
// Metres, standing on the origin, facing -z, so her left is -x. In the bind pose
// her arms hang 40 degrees below level and no bone is turned.

export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// A smooth line through [key, value] pairs that never overshoots. Values are numbers or arrays.
export function track(pairs) {
  const k = pairs.map((p) => p[0]), many = Array.isArray(pairs[0][1]), v = pairs.map((p) => (many ? p[1] : [p[1]])), n = k.length;
  const slope = v[0].map((_, c) => {
    const d = k.slice(1).map((x, i) => (v[i + 1][c] - v[i][c]) / (x - k[i]));
    return k.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  });
  return (x) => {
    let i = 0;
    while (i < n - 2 && x > k[i + 1]) i++;
    const h = k[i + 1] - k[i], t = clamp((x - k[i]) / h), a = t * t * t - 2 * t * t + t, b = t * t * t - t * t, e = 3 * t * t - 2 * t * t * t;
    const out = v[0].map((_, c) => v[i][c] * (1 - e) + v[i + 1][c] * e + h * (a * slope[c][i] + b * slope[c][i + 1]));
    return many ? out : out[0];
  };
}

const DOWN = (40 * Math.PI) / 180;
export const ARM = { x: Math.cos(DOWN), y: -Math.sin(DOWN), upper: 0.208, fore: 0.192, hand: 0.072, at: [0.118, 1.124, 0.004] };
export const LEG = { hip: [0.07, 0.785, 0], knee: [0.078, 0.43, -0.004], ankle: [0.082, 0.088, 0.012], toe: [0.084, 0.03, -0.095] };
export const HEAD = { y: 1.356, pivot: [0, 1.24, 0.006] }; // the middle of the skull, and where it turns

const along = (l) => [ARM.at[0] + ARM.x * l, ARM.at[1] + ARM.y * l, ARM.at[2]];
// Every bone: name, parent, place. Names ending in L or R come in pairs.
const pair = (name, parent, [x, y, z]) => ["L", "R"].map((s) => [name + s, /^(chest|hips|head)$/.test(parent) ? parent : parent + s, [s === "L" ? -x : x, y, z]]);
export const HAIR = 9, HEM = 8; // soft bones round the head and round the jacket's hem
const ring = (name, parent, n, place) => Array.from({ length: n }, (_, i) => [name + i, parent, place((i / n) * Math.PI * 2)]);
export const BONES = [
  ["hips", null, [0, 0.8, 0]], ["spine", "hips", [0, 0.9, 0.004]], ["chest", "spine", [0, 1.01, 0.008]], ["neck", "chest", [0, 1.165, 0.012]], ["head", "neck", HEAD.pivot],
  ...pair("clav", "chest", [0.03, 1.135, 0.004]), ...pair("arm", "clav", ARM.at), ...pair("fore", "arm", along(ARM.upper)), ...pair("hand", "fore", along(ARM.upper + ARM.fore)),
  ...pair("fist", "hand", along(ARM.upper + ARM.fore + ARM.hand)), ...pair("tips", "fist", along(ARM.upper + ARM.fore + ARM.hand + 0.034)),
  ...pair("thumb", "hand", [along(ARM.upper + ARM.fore + 0.024)[0], along(ARM.upper + ARM.fore + 0.024)[1], -0.018]),
  ...pair("sleeve", "fore", along(ARM.upper + 0.02)),
  ...pair("thigh", "hips", LEG.hip), ...pair("shin", "thigh", LEG.knee), ...pair("foot", "shin", LEG.ankle), ...pair("toe", "foot", LEG.toe),
  // Angle 0 is the back of her head and grows toward her right.
  ...ring("hair", "head", HAIR, (a) => [Math.sin(a) * 0.092, 1.372, 0.012 + Math.cos(a) * 0.094]), ["tuft", "head", [0.006, 1.47, 0.022]],
  ...ring("hem", "hips", HEM, (a) => [Math.sin(a) * 0.12, 0.87, 0.004 + Math.cos(a) * 0.085]),
];
export const BONE = Object.fromEntries(BONES.map(([name], i) => [name, i]));

export function makeSkeleton(THREE) {
  const bones = BONES.map(([name, parent, at]) => {
    const b = new THREE.Bone(), from = parent ? BONES[BONE[parent]][2] : [0, 0, 0];
    b.name = name;
    b.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    return b;
  });
  BONES.forEach(([, parent], i) => parent && bones[BONE[parent]].add(bones[i]));
  // The bind pose is only moved, never turned, so its inverse is one step back.
  const skeleton = new THREE.Skeleton(bones, BONES.map(([, , [x, y, z]]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)));
  return { bones, skeleton };
}

// Collects patches of points into one geometry.
//   patch(rows, cols, put, options)
// `put(u, v, p)` places one point: u runs 0..1 over the rows, v 0..1 over the columns.
// It sets p.x, p.y, p.z and may set p.ao (0 dark to 1 open), p.line (outline
// width), p.s, p.t (texture place) and p.seed. Options:
//   part   which entry of the paint table       bind(p, u, v)   [bone, weight, …]
//   wrap   columns close into a ring            inside          faces point inward
//   shape(p, n)  may bend the normal n          line: 0         leaves it out of the outline
//   first  for cloth that folds back on itself: the share of rows that shows which side is out
export function makeBuilder(THREE) {
  const at = [], nor = [], uv = [], ink = [], joint = [], weight = [], full = [], hull = [];
  const o = { x: 0, y: 0, z: 0, ao: 1, line: 1, s: 0, t: 0, seed: 0 }, n = new THREE.Vector3();
  function patch(rows, cols, put, { part = 0, bind, wrap = false, inside = false, shape = null, line = 1, first = 1 }) {
    const start = at.length / 3, wide = wrap ? cols : cols + 1, count = (rows + 1) * wide, P = new Float32Array(count * 3), N = new Float32Array(count * 3), tri = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j < wide; j++) {
      const k = i * wide + j, u = i / rows, v = j / cols;
      o.ao = 1; o.line = line; o.s = o.t = o.seed = 0;
      put(u, v, o);
      P[k * 3] = o.x; P[k * 3 + 1] = o.y; P[k * 3 + 2] = o.z;
      at.push(o.x, o.y, o.z); uv.push(o.s, o.t); ink.push(part, o.ao, o.line, o.seed);
      const list = bind(o, u, v), best = [];
      for (let q = 0; q < list.length; q += 2) if (list[q + 1] > 0.004) best.push([list[q], list[q + 1]]);
      best.sort((a, b) => b[1] - a[1]); best.length = Math.min(4, best.length);
      const sum = best.reduce((a, b) => a + b[1], 0);
      for (let q = 0; q < 4; q++) { joint.push(best[q]?.[0] ?? 0); weight.push(best[q] ? best[q][1] / sum : 0); }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = i * wide + j, b = i * wide + ((j + 1) % wide), c = a + wide, d = b + wide;
      tri.push(a, c, b, b, c, d);
    }
    const e = (a, b, c) => {
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      n.set(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    };
    // Which way is out? Away from the middle of its own row.
    let out = 0;
    for (let i = 0; i < Math.max(1, rows * first); i++) {
      let mx = 0, my = 0, mz = 0;
      for (let j = 0; j < wide; j++) { const k = (i * wide + j) * 3; mx += P[k]; my += P[k + 1]; mz += P[k + 2]; }
      for (let j = 0; j < cols; j++) { const q = (i * cols + j) * 6; e(tri[q] * 3, tri[q + 1] * 3, tri[q + 2] * 3); const k = tri[q] * 3; out += n.x * (P[k] - mx / wide) + n.y * (P[k + 1] - my / wide) + n.z * (P[k + 2] - mz / wide); }
    }
    const flip = (out < 0) !== inside;
    for (let q = 0; q < tri.length; q += 3) {
      if (flip) { const s = tri[q + 1]; tri[q + 1] = tri[q + 2]; tri[q + 2] = s; }
      e(tri[q] * 3, tri[q + 1] * 3, tri[q + 2] * 3);
      if (n.lengthSq() < 1e-16) { tri[q] = -1; continue; } // a row drawn together to a point
      for (let c = 0; c < 3; c++) { const k = tri[q + c] * 3; N[k] += n.x; N[k + 1] += n.y; N[k + 2] += n.z; }
    }
    // Points in the same place share a normal: the tip of a toe, the crown of the head.
    for (const i of [0, rows]) {
      const a = i * wide * 3, b = a + 3 * (wide >> 1);
      if (Math.abs(P[a] - P[b]) + Math.abs(P[a + 1] - P[b + 1]) + Math.abs(P[a + 2] - P[b + 2]) > 1e-5) continue;
      let x = 0, y = 0, z = 0;
      for (let j = 0; j < wide; j++) { x += N[a + j * 3]; y += N[a + j * 3 + 1]; z += N[a + j * 3 + 2]; }
      for (let j = 0; j < wide; j++) { N[a + j * 3] = x; N[a + j * 3 + 1] = y; N[a + j * 3 + 2] = z; }
    }
    for (let k = 0; k < count; k++) {
      n.set(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]).normalize();
      if (shape) { o.x = P[k * 3]; o.y = P[k * 3 + 1]; o.z = P[k * 3 + 2]; shape(o, n); n.normalize(); }
      nor.push(n.x, n.y, n.z);
    }
    for (let q = 0; q < tri.length; q += 3) if (tri[q] >= 0) for (let c = 0; c < 3; c++) { full.push(start + tri[q + c]); if (line) hull.push(start + tri[q + c]); }
  }
  function finish() {
    const geo = new THREE.BufferGeometry(), f = (a, size) => new THREE.Float32BufferAttribute(a, size);
    geo.setAttribute("position", f(at, 3)); geo.setAttribute("normal", f(nor, 3)); geo.setAttribute("uv", f(uv, 2)); geo.setAttribute("aInk", f(ink, 4));
    geo.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(joint, 4)); geo.setAttribute("skinWeight", f(weight, 4));
    geo.setIndex(full);
    const shell = new THREE.BufferGeometry();
    for (const name of Object.keys(geo.attributes)) shell.setAttribute(name, geo.attributes[name]);
    shell.setIndex(hull);
    return { geo, shell };
  }
  return { patch, finish };
}
