// Where the camera can stand to see a whole road of mirrors at once: behind her treetop and above
// it, as far away as the screen needs. road.js asks here which roads can be seen completely, and
// camera.js goes there when a moon has been caught. Plain functions, no three.js.
import { axisAt, pointOn } from "./grove.js";
import { trunkAt } from "./jump.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Metres back and up from the treetop, and how far round. An upright phone is so narrow that it has to go far back.
export const PLACES = [2, 7, 16, 30].flatMap((back) => [6, 10, 16, 26].flatMap((up) => (back < 10 ? [0, 0.8, -0.8] : [0, 0.4, -0.4, 0.8, -0.8, 1.25, -1.25, 1.75, -1.75]).map((turn) => ({ back, up, turn }))));
export function placeAt({ back, up, turn }, top, middle, out) {
  const to = Math.atan2(top.x - middle.x, top.z - middle.z) + turn;
  out.x = top.x + Math.sin(to) * back; out.y = top.y + up; out.z = top.z + Math.cos(to) * back;
  return out;
}

// Turns a camera at `eye` until every mirror fits into the picture: yaw, pitch, the tangent of half the
// lens it needs, and how much that is more than a lens may have before a flat screen bends.
export function fitAll(eye, mirrors, aspect, out, rounds = 4) {
  const n = mirrors.length, m = mirrors[n >> 1], most = aspect < 1 ? 0.86 : 0.66;
  let yaw = Math.atan2(eye.x - m.x, eye.z - m.z), pitch = -0.5, wide = 0, high = 0;
  for (let k = 0; k < rounds; k++) {
    const s = Math.sin(yaw), c = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    let l = 1e9, r = -1e9, t = -1e9, b = 1e9;
    for (let i = 0; i < n; i++) {
      const dx = mirrors[i].x - eye.x, dz = mirrors[i].z - eye.z, go = s * dx + c * dz, on = Math.max(0.5, -go * cp - eye.y * sp), x = (c * dx - s * dz) / on, y = (go * sp - eye.y * cp) / on;
      l = Math.min(l, x); r = Math.max(r, x); t = Math.max(t, y); b = Math.min(b, y);
    }
    wide = (r - l) / 2; high = (t - b) / 2;
    yaw -= Math.atan((l + r) / 2); pitch = clamp(pitch + Math.atan((t + b) / 2 + high * 0.08), -1.25, 0);
  }
  const need = Math.max(wide / aspect / 0.84, high / 0.74, 0.42);
  out.yaw = yaw; out.pitch = pitch; out.tan = Math.min(need, most); out.over = Math.max(0, need / most - 1);
  return out;
}

// Trunks and branches as rows of balls {x, y, z, r}, so that they can stand in the way like clumps of blossom.
export function woodOf(grove) {
  const balls = [], p = {};
  for (const t of grove.trees) for (let y = 0.3; y < t.height; y += 0.6) { axisAt(t, y, p); balls.push({ x: p.x, y: t.y + y, z: p.z, r: trunkAt(t, y) }); }
  for (const b of grove.branches) for (let u = 0; u <= 1; u += 0.5 / b.length) { const r = b.ra + (b.rb - b.ra) * u; pointOn(b, u, p); balls.push({ x: p.x, y: p.y - r, z: p.z, r }); }
  return balls;
}

// How much of every mirror is hidden from `eye`, 0 to 1, into `out`: sight lines to five dots on each, and
// every clump of blossom or wood that is in the way. Blossom right in front of the lens folds away.
const DOTS = [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]], rays = []; // x, y, z and length for every dot
export function hiddenFrom(eye, clumps, mirrors, out) {
  const n = mirrors.length, each = DOTS.length * 4;
  for (let i = 0, o = 0; i < n; i++) {
    out[i] = 0;
    for (const [x, z] of DOTS) {
      const dx = mirrors[i].x + x - eye.x, dz = mirrors[i].z + z - eye.z, l = Math.sqrt(dx * dx + eye.y * eye.y + dz * dz);
      rays[o++] = dx / l; rays[o++] = -eye.y / l; rays[o++] = dz / l; rays[o++] = l;
    }
  }
  for (const c of clumps) {
    const x = c.x - eye.x, y = c.y - eye.y, z = c.z - eye.z, far = x * x + y * y + z * z, r = c.r + 0.15;
    for (let i = 0; i < n; i++) {
      const o = i * each, near = x * rays[o] + y * rays[o + 1] + z * rays[o + 2];
      if (near < 1.6 || near > rays[o + 3] || far - near * near > (r + 1) ** 2) continue;
      for (let d = 0, q = o; q < o + each; d++, q += 4) if (far - (x * rays[q] + y * rays[q + 1] + z * rays[q + 2]) ** 2 < r * r) out[i] |= 1 << d; // a bit for every dot
    }
  }
  for (let i = 0; i < n; i++) { let c = 0; for (let bits = out[i]; bits; bits >>= 1) c += bits & 1; out[i] = c / DOTS.length; }
  return out;
}
