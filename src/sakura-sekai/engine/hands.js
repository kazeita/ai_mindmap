// Grandma's hands. A hand is described by its bones, turned into a distance
// function and then into one smooth skin, so fingers grow out of the palm
// without seams. Lengths are in centimetres until the very end.
//
// A right hand, palm up: the wrist is at 0, fingers point to -z, the thumb to +x
// and the palm faces +y. Mirror it for the left hand.
const FINGERS = {
  index: { at: [2.9, 0.35, -9.0], bones: [4.1, 2.5, 2.0], r: [0.86, 0.8, 0.72, 0.6] },
  middle: { at: [0.95, 0, -9.5], bones: [4.6, 2.9, 2.1], r: [0.88, 0.82, 0.74, 0.62] },
  ring: { at: [-1.05, 0.05, -9.0], bones: [4.2, 2.7, 2.1], r: [0.84, 0.78, 0.7, 0.59] },
  little: { at: [-2.85, 0.45, -8.0], bones: [3.3, 2.0, 1.8], r: [0.74, 0.68, 0.61, 0.52] },
};
// Each finger: how far it spreads, then how much each joint bends toward the palm.
// The thumb: the direction of each of its three bones.
const POSES = {
  offer: { index: [0.1, 0.34, 0.34, 0.24], middle: [0.02, 0.46, 0.38, 0.28], ring: [-0.05, 0.56, 0.42, 0.3], little: [-0.12, 0.66, 0.44, 0.32], thumb: [[0.8, 0.28, -0.56], [0.5, 0.3, -0.82], [0.28, 0.26, -0.93]], hollow: 1 },
  rest: { index: [0.09, 0.12, 0.3, 0.2], middle: [0.02, 0.16, 0.34, 0.22], ring: [-0.05, 0.2, 0.38, 0.24], little: [-0.13, 0.26, 0.4, 0.26], thumb: [[0.68, 0.22, -0.7], [0.34, 0.2, -0.92], [0.12, 0.16, -0.98]], hollow: 0 },
  tap: { index: [0.03, 0.2, 0.28, 0.16], middle: [0.0, 0.95, 1.05, 0.6], ring: [-0.04, 1.1, 1.1, 0.65], little: [-0.08, 1.15, 1.1, 0.65], thumb: [[0.6, 0.4, -0.7], [0.1, 0.62, -0.78], [-0.3, 0.5, -0.8]], hollow: 0 },
};

const smin = (a, b, k) => { const d = a - b, h = k - (d < 0 ? -d : d), m = d < 0 ? a : b; return h > 0 ? m - (h * h * 0.25) / k : m; };
// Distance to a bone that gets thinner from a to b.
const bone = (a, b, ra, rb) => {
  const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz || 1;
  return (x, y, z) => {
    let px = x - ax, py = y - ay, pz = z - az, t = (px * bx + py * by + pz * bz) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    px -= bx * t; py -= by * t; pz -= bz * t;
    return Math.sqrt(px * px + py * py + pz * pz) - ra + (ra - rb) * t;
  };
};

// Where every joint of a pose is.
function joints(pose) {
  const out = {};
  for (const [name, f] of Object.entries(FINGERS)) {
    const [spread, ...bend] = pose[name], p = [f.at.slice()];
    let turn = 0;
    f.bones.forEach((l, i) => {
      turn += bend[i];
      const q = p[i];
      p.push([q[0] + Math.sin(spread) * Math.cos(turn) * l, q[1] + Math.sin(turn) * l, q[2] - Math.cos(spread) * Math.cos(turn) * l]);
    });
    out[name] = { p, r: f.r };
  }
  const p = [[2.1, 0.35, -2.0]];
  [4.4, 3.2, 2.6].forEach((l, i) => { const d = pose.thumb[i], n = Math.hypot(...d), q = p[i]; p.push(q.map((v, k) => v + (d[k] / n) * l)); });
  out.thumb = { p, r: [1.35, 1.05, 0.92, 0.72] };
  return out;
}

function skin(pose, j) {
  const palm = [], fingers = [];
  for (const [name, f] of Object.entries(FINGERS)) {
    palm.push(bone([f.at[0] * 0.5, -0.1, -0.4], [f.at[0], f.at[1] - 0.12, f.at[2] + 0.3], 1.32, 0.98));
    const { p, r } = j[name];
    fingers.push([0, 1, 2].map((i) => bone(p[i], p[i + 1], r[i], r[i + 1])));
  }
  const t = j.thumb, thumb = [0, 1, 2].map((i) => bone(t.p[i], t.p[i + 1], t.r[i], t.r[i + 1]));
  const pads = [bone([1.9, 0.75, -2.2], [3.3, 0.7, -5.4], 1.35, 1.05), bone([-1.9, 0.5, -1.8], [-2.6, 0.5, -6], 1.2, 0.95)];
  const armA = bone([1.0, -0.2, -0.5], [1.25, -0.4, 9], 1.75, 2.1), armB = bone([-1.0, -0.2, -0.5], [-1.25, -0.4, 9], 1.7, 2.1);
  const [p0, p1, p2, p3] = palm, [q0, q1] = pads, [t0, t1, t2] = thumb;
  return (x, y, z) => {
    let tips = 1e3, d = smin(smin(p0(x, y, z), p1(x, y, z), 1.3), smin(p2(x, y, z), p3(x, y, z), 1.3), 1.3);
    d = smin(smin(d, q0(x, y, z), 1.0), q1(x, y, z), 1.0);
    d = smin(d, smin(armA(x, y, z), armB(x, y, z), 2), 1.6);
    if (pose.hollow) { // a palm that holds something
      const s = 3.6 - Math.sqrt((x - 0.1) ** 2 + (y - 4.3) ** 2 + (z + 5.6) ** 2), h = Math.max(1.2 - Math.abs(d - s), 0) / 1.2;
      d = Math.max(d, s) + h * h * 0.3;
    }
    for (let i = 0; i < 4; i++) {
      const f = fingers[i];
      tips = smin(tips, smin(smin(f[0](x, y, z), f[1](x, y, z), 0.22), f[2](x, y, z), 0.2), 0.1); // fingers touch, they don't melt together
    }
    return smin(smin(d, tips, 0.75), smin(smin(t0(x, y, z), t1(x, y, z), 0.3), t2(x, y, z), 0.25), 0.9);
  };
}

// Surface nets: a mesh along the zero of f inside the box lo..hi, in steps of h.
export function meshOf(THREE, f, lo, hi, h) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), B = 4, far = B * h * 0.95;
  const X = (i) => lo[0] + i * h, Y = (j) => lo[1] + j * h, Z = (k) => lo[2] + k * h;
  // Most of the box is far from the skin: ask once per block and move on.
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(X(i + 1.5), Y(j + 1.5), Z(k + 1.5)), skip = Math.abs(c) > far;
    for (let kk = k; kk < Math.min(nz, k + B); kk++) for (let jj = j; jj < Math.min(ny, j + B); jj++) for (let ii = i; ii < Math.min(nx, i + B); ii++)
      v[at(ii, jj, kk)] = skip ? c : f(X(ii), Y(jj), Z(kk));
  }
  const P = [], I = [], id = new Int32Array(v.length).fill(-1), row = nx, slab = nx * ny;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = at(i, j, k), inside = v[o] < 0;
    if (v[o + 1] < 0 === inside && v[o + row] < 0 === inside && v[o + row + 1] < 0 === inside && v[o + slab] < 0 === inside
      && v[o + slab + 1] < 0 === inside && v[o + slab + row] < 0 === inside && v[o + slab + row + 1] < 0 === inside) continue;
    let sx = 0, sy = 0, sz = 0, cuts = 0;
    const edge = (a, b, c, d, e, g) => {
      const p = v[at(i + a, j + b, k + c)], q = v[at(i + d, j + e, k + g)];
      if (p < 0 === q < 0) return;
      const t = p / (p - q);
      sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c + (g - c) * t; cuts++;
    };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    id[o] = P.length / 3;
    P.push(X(i + sx / cuts), Y(j + sy / cuts), Z(k + sz / cuts));
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j, k)], id[at(i, j - 1, k)], id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i, j, k)], id[at(i, j, k - 1)], id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i, j, k)], id[at(i - 1, j, k)], id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], s);
  }
  // Settle every point on the skin and read its normal there.
  const N = new Float32Array(P.length), e = h * 0.4;
  for (let q = 0; q < P.length; q += 3) {
    const x = P[q], y = P[q + 1], z = P[q + 2], d = f(x, y, z);
    let gx = f(x + e, y, z) - d, gy = f(x, y + e, z) - d, gz = f(x, y, z + e) - d;
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l;
    P[q] -= gx * d; P[q + 1] -= gy * d; P[q + 2] -= gz * d;
    N[q] = gx; N[q + 1] = gy; N[q + 2] = gz;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  geo.setIndex(I);
  return geo;
}

export function handGeometry(THREE, name, step = 0.26) {
  const pose = POSES[name], j = joints(pose);
  return { geometry: meshOf(THREE, skin(pose, j), [-6, -4, -20], [9, 9, 6], step), joints: j };
}
