// The camera. Five shots: `follow` behind Mio, `leap` round her and up through
// the blossom, `moon` for the picture at a treetop, `over` for the whole road of
// mirrors that a caught moon brings up, `theft` after the wolf. When the shot
// changes, what is left of the old one fades out, so it never cuts.
// Writes ctx.view, which player.js uses to know what "forward" means.
//
// Angles: yaw 0 looks toward -z, plus is left; pitch plus is up. Places on the
// screen are -1..1 from the middle, x to the right and y up.
import { axisAt, pointOn } from "./grove.js";
import { trunkAt } from "./jump.js";
import { fitAll, hiddenFrom, PLACES, placeAt, woodOf } from "./overlook.js";
import { alongRoad } from "./road.js";

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Quick, smooth, never overshoots. `s` is {x, v}.
const spring = (s, to, w, dt) => { const e = Math.exp(-w * dt), d = s.x - to, k = (s.v + w * d) * dt; s.x = to + (d + k) * e; s.v = (s.v - w * k) * e; return s.x; };
const at0 = (x = 0) => ({ x, v: 0 });

const SWINGS = [0, 9, -9, 18, -18, 27, -27, 37, -37, 48, -48, 61, -61, 76, -76, 92, -92].map((a) => a * DEG);

export function createCamera(ctx) {
  const { THREE, state, camera, input, shared, events, grove, reducedMotion } = ctx;
  const g = state.girl, view = ctx.view, moonDir = shared.uMoonDir.value;
  const V = () => new THREE.Vector3(), euler = new THREE.Euler(0, 0, 0, "YXZ"), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), none = new THREE.Quaternion();
  const now = { pos: V(), q: new THREE.Quaternion(), fov: 58 };              // where the camera is
  const want = { pos: V(), yaw: 0, pitch: 0, fov: 58 };                      // where the shot wants it
  const rest = { pos: V(), q: new THREE.Quaternion(), fov: 0, t: 1, time: 1 }; // what is left of the shot before
  const c = {}, p = {}, soon = {}, v1 = V(), v2 = V();
  let shot = "", idle = 9, aspect = 1;

  // ---------- the lens ----------
  const tanV = (fov) => Math.tan((fov * DEG) / 2);
  // Wide enough to see the next branch on an upright phone, not so wide that a flat screen bends.
  const lens = () => (2 / DEG) * Math.atan(clamp(Math.max(0.554, 0.4 / aspect), 0.46, 0.8) * Math.min(1, 1.15 / (0.554 * aspect)));
  const ahead = (yaw, pitch, out) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  // Put the camera where a point appears at (sx, sy) on the screen, d metres away.
  function placeFor(x, y, z, yaw, pitch, fov, sx, sy, d, out) {
    const tv = tanV(fov), r = sx * tv * aspect * d, u = sy * tv * d, s = Math.sin(yaw), k = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    return out.set(x + s * cp * d - k * r - s * sp * u, y - sp * d - cp * u, z + k * cp * d + s * r - k * sp * u);
  }
  // Turn the camera so that the moon appears at (sx, sy).
  function turnFor(sx, sy, fov, out) {
    const a = sx * tanV(fov) * aspect, b = sy * tanV(fov), n = Math.sqrt(1 + a * a + b * b);
    out.pitch = Math.asin(clamp((n * moonDir.y) / Math.sqrt(1 + b * b), -1, 1)) - Math.atan(b);
    out.yaw = Math.atan2(-moonDir.x, -moonDir.z) + Math.atan2(a, Math.cos(out.pitch) - b * Math.sin(out.pitch));
    return out;
  }
  const moonSize = () => ctx.sky.moonSize() * DEG;
  // The lens that makes the moon fill `part` of the shorter side.
  const lensFor = (part) => clamp((2 / DEG) * Math.atan(Math.tan(moonSize() / 2) / (part * Math.min(1, aspect))), 14, 84);

  // ---------- what is in the way ----------
  const bones = grove.branches.map((b) => [0, 0.5, 1].map((t) => pointOn(b, t))); // branches as two straight pieces
  bones.forEach((k, i) => k.forEach((q) => { q.y -= grove.branches[i].ra; }));
  let trees = [], wood = [];
  function gather(x, y, z) { // only what is near her
    trees = grove.trees.filter((t) => Math.hypot(t.x - x, t.z - z) < 16);
    wood = grove.branches.filter((b) => { const m = bones[b.id][1]; return Math.hypot(m.x - x, m.z - z) < 10 && Math.abs(m.y - y) < 7; });
  }
  // Shortest distance between two pieces of line; also leaves in `cut` how far along the first it is.
  let cut = 0;
  function gapBetween(ax, ay, az, bx, by, bz, m, n) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, wx = n.x - m.x, wy = n.y - m.y, wz = n.z - m.z, rx = ax - m.x, ry = ay - m.y, rz = az - m.z;
    const a = ux * ux + uy * uy + uz * uz, e = wx * wx + wy * wy + wz * wz, f = wx * rx + wy * ry + wz * rz, k = ux * rx + uy * ry + uz * rz, b = ux * wx + uy * wy + uz * wz, den = a * e - b * b;
    let s = den > 1e-6 ? clamp((b * f - k * e) / den, 0, 1) : 0, t = (b * s + f) / e;
    if (t < 0) { t = 0; s = clamp(-k / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - k) / a, 0, 1); }
    cut = s;
    return Math.hypot(rx + ux * s - wx * t, ry + uy * s - wy * t, rz + uz * s - wz * t);
  }
  // Trunks between the camera and her: 0 clear, 1 right in the way. Trunks close to the lens need more room.
  function trunks(cx, cy, cz, x, y, z) {
    let worst = 0;
    for (const t of trees) for (let i = 0; i <= 10; i++) {
      const s = i / 10, h = cy + (y - cy) * s - t.y;
      if (h > t.height + 0.3) continue;
      axisAt(t, Math.max(0, h), c);
      const room = Math.hypot(cx + (x - cx) * s - c.x, cz + (z - cz) * s - c.z) - trunkAt(t, h) - (0.55 - 0.4 * s);
      if (room < 0.3) worst = Math.max(worst, smooth(0.3, -0.12, room));
    }
    return worst;
  }
  function branches(cx, cy, cz, x, y, z) {
    let sum = 0;
    for (const b of wood) {
      const k = bones[b.id];
      for (let i = 0; i < 2; i++) {
        const d = gapBetween(cx, cy, cz, x, y, z, k[i], k[i + 1]);
        if (d < 0.75 && cut < 0.86) sum += smooth(0.75, 0.3, d);
      }
    }
    return Math.min(1.6, sum);
  }
  // The camera itself never goes into a trunk or under the ground.
  function keepOut(pos) {
    for (const t of grove.trees) {
      const h = pos.y - t.y;
      if (h > t.height + 0.5 || Math.abs(t.x - pos.x) > 6 || Math.abs(t.z - pos.z) > 6) continue;
      axisAt(t, Math.max(0, h), c);
      const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz) || 1e-3, min = trunkAt(t, h) * (h < 1.5 ? 1.6 : 1) + 0.45;
      if (d < min) { pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min; }
    }
    pos.y = Math.max(pos.y, grove.heightAt(pos.x, pos.z) + 0.45);
  }

  // ---------- follow ----------
  const foot = { x: at0(), y: at0(), z: at0() }, dist = at0(5.5), swing = at0(), fast = at0(), lining = at0(), close = at0(1), dip = at0();
  let goal = 0, wait = 0, shake = 0;
  function beginFollow() {
    foot.x = at0(g.x); foot.y = at0(g.y); foot.z = at0(g.z); swing.x = goal = 0; swing.v = 0; close.x = 1; close.v = 0; wait = 0;
  }
  const lag = (s, to, w, dt, max) => { spring(s, to, w, dt); s.x = clamp(s.x, to - max, to + max); };
  // How far away she likes the camera: the wheel or two fingers. Left alone for a while it comes closer by itself.
  let nearer = 1, still = 0;
  const cosy = at0(1);
  const SWAY = 0.55; // share of the swing that also turns the picture; the rest moves her to the side
  function behind(x, y, z, turn, d, fov, out) {
    const up = smooth(0.05, 0.75, view.pitch);
    // Looking up, she slides down in the picture, so the camera needn't dive under her branch.
    return placeFor(x, y + 1.15, z, view.yaw + turn, view.pitch, fov, 0, mix(-0.2, -0.62, up), d * (1 - 0.26 * up), out);
  }
  function follow(dt) {
    const top = g.mode === "top", riding = g.mode === "ride"; // the goldfish swims toward the camera, and very fast
    lag(foot.x, g.x, 13, dt, riding ? 0.4 : 1.7); lag(foot.z, g.z, 13, dt, riding ? 0.4 : 1.7); lag(foot.y, g.y, g.mode === "air" ? 8 : 11, dt, g.vy < -9 ? 2.6 : 1.5);
    spring(fast, clamp(g.chain * 0.7 + (g.speed + Math.max(0, -g.vy) * 0.6) / 30, 0, 1), 3.2, dt);
    const hunted = state.wolves.some((w) => w.mode === "aim" || w.mode === "dive");
    spring(lining, hunted ? 1 : 0, 4, dt);
    still = hunted || idle < 1 || g.mode === "air" || g.speed > 0.2 ? 0 : still + dt;
    spring(cosy, still > 3 ? 0.80 : 1, still > 3 ? 0.9 : 4, dt);
    const base = lens(), fov = base + (reducedMotion ? 0 : fast.x * 9 + lining.x * 6);
    // Close behind her while she walks or stands; back again when she is fast or hunted and must see where to go.
    spring(dist, (top ? 6.4 : aspect < 1 ? 4.7 : 3.9) * nearer * cosy.x + fast.x * 2.8 + lining.x * 1.7 + (riding ? 1.2 : 0), 4, dt);

    // Trunks and branches in the way: move to whichever side is clear, now and where she will be in a moment.
    if ((wait -= dt) <= 0) {
      wait = 0.05;
      ctx.player.foresee(0.45, soon);
      gather(g.x, g.y, g.z);
      let best = Infinity;
      for (const a of SWINGS) {
        let cost = Math.abs(a) * 0.75 + Math.abs(a - goal) * 0.5;
        for (const q of [g, soon]) {
          behind(q.x, q.y, q.z, a, dist.x, fov, v1);
          cost += trunks(v1.x, v1.y, v1.z, q.x, q.y + 1.1, q.z) * 4 + branches(v1.x, v1.y, v1.z, q.x, q.y + 1.1, q.z) * 0.7;
          if (cost > best) break;
        }
        if (cost < best) { best = cost; goal = a; }
      }
    }
    spring(swing, goal, 6.5, dt);

    // Still a trunk between us (she is right beside it): come in front of it.
    const turned = aspect < 1 ? 0.8 : SWAY;
    behind(foot.x.x, foot.y.x, foot.z.x, swing.x, dist.x, fov, want.pos);
    let clear = 1;
    v2.set(g.x, g.y + 1.1, g.z);
    for (let i = 3; i <= 12; i++) {
      v1.copy(v2).lerp(want.pos, i / 12);
      const h = trees.some((t) => { const y = v1.y - t.y; if (y > t.height) return false; axisAt(t, Math.max(0, y), c); return Math.hypot(v1.x - c.x, v1.z - c.z) < trunkAt(t, y) + 0.22; });
      if (h) { clear = Math.max(0.27, (i - 1) / 12); break; }
    }
    spring(close, clear, clear < close.x ? 18 : 3.5, dt);
    v1.copy(want.pos);
    want.pos.copy(v2).lerp(v1, close.x);
    // `behind` turned the camera by the whole swing. Turn part of it back, so forward stays forward.
    want.yaw = view.yaw + swing.x * turned; want.pitch = view.pitch; want.fov = fov;
  }

  // ---------- the picture at a treetop ----------
  // Mio low and to one side, the city below, the whole moon clear of everything.
  // Which side and how far back is chosen for each treetop.
  const pick = { side: -1, far: 1, low: 0, x: NaN, z: NaN };
  function frameMoon(top, closing, out, o = pick) {
    const wide = smooth(0.75, 1.25, aspect), part = mix(0.54, 0.40, closing), fov = lensFor(part);
    const ry = part * Math.min(1, aspect), rx = ry / aspect; // the moon's radius on the screen
    turnFor(-o.side * mix(0.04, 0.16, wide), mix(mix(0.3, 0.16, wide), 0.40, closing), fov, out); // further back it has its twin in the lake under it
    const size = mix(0.15, 0.25, wide), d = clamp((1 / (2 * tanV(fov) * size)) * o.far, 3.4, 9) * (1 + 0.35 * closing);
    out.fov = fov;
    placeFor(top.x, top.y + 0.55, top.z, out.yaw, out.pitch, fov, o.side * mix(0.44, Math.max(0.46, rx - 0.28 + 0.34), wide), mix(-0.46, -0.56, wide) + o.low, d, out.pos);
    return out;
  }
  // How much blossom and wood hides the moon (and Mio) from a place.
  function hidden(pos, top) {
    let sum = 0;
    const rho = Math.tan(moonSize() / 2), clouds = ctx.world.clouds ?? [];
    for (let i = 0; i < 9; i++) {
      const a = i * 0.785, r = i ? rho * (i % 2 ? 0.95 : 0.6) : rho * 0.2;
      v1.copy(moonDir); v1.x += Math.cos(a) * r; v1.y += Math.sin(a) * r;
      let thick = 0;
      for (const k of clouds) {
        const s = k.r / k.h, dy = v1.y * s, l = Math.hypot(v1.x, dy, v1.z), px = k.x - pos.x, py = (k.y - pos.y) * s, pz = k.z - pos.z;
        const along = (px * v1.x + py * dy + pz * v1.z) / l, inside = (k.r + 0.5) ** 2 - (px * px + py * py + pz * pz - along * along);
        if (inside <= 0) continue;
        const half = Math.sqrt(inside);
        thick += Math.max(0, along + half - 1.6) - Math.max(0, along - half - 1.6); // the nearest sprays fold away
      }
      sum += Math.min(1, thick) * (i ? 1 : 3);
    }
    gather(top.x, top.y, top.z);
    return sum + trunks(pos.x, pos.y, pos.z, top.x, top.y + 0.8, top.z) * 6;
  }
  const trial = { pos: V(), yaw: 0, pitch: 0, fov: 0 };
  function chooseSide(top) {
    if (pick.x === top.x && pick.z === top.z) return;
    let best = Infinity;
    const o = { side: 0, far: 1, low: 0 }, from = wrap(view.yaw);
    for (const side of [-1, 1]) for (const far of [1, 0.8, 1.2, 0.62]) for (const low of [0, -0.1, -0.2]) {
      Object.assign(o, { side, far, low });
      let cost = Math.abs(1 - far) * 1.2 - low * 3 + (side * from > 0 ? 0 : 0.25);
      for (const closing of [0, 1]) cost += hidden(frameMoon(top, closing, trial, o).pos, top);
      if (cost < best) { best = cost; Object.assign(pick, o); }
    }
    pick.x = top.x; pick.z = top.z;
  }
  let linger = 0, zoom = 0;
  function moon(dt) {
    zoom = state.watch > 0 ? 0 : Math.min(1, zoom + dt / 4.4); // still while the circle closes and the new night spreads, then slowly back
    frameMoon(g, smooth(0.36, 1, zoom), want);
    view.yaw = want.yaw; view.pitch = want.pitch;
  }

  // ---------- the whole road ----------
  // She has caught the moon and the mirrors come up: seen once from above her treetop, all of them
  // in one picture, the last one clear of everything. The place is looked for while the moon's own
  // picture still stands, a few at a time, so that no frame takes long.
  const road = state.road, chosen = { pos: V(), yaw: 0, pitch: 0, fov: 0, cost: Infinity }, eye = V(), top = V();
  let tried = 0, seen = true, caught = 9; // places tried, whether the road has been shown, seconds since the catch
  const test = {}, lost = [];
  let things = null, veil = null; // all that can hide a mirror; and the river of petals, which only dims it
  function tryOne(place) {
    things ??= [...ctx.world.puffs, ...woodOf(grove)];
    veil ??= Array.from({ length: 360 }, (_, i) => Object.assign(ctx.river.course.at((i / 359) * ctx.river.course.gate, V()), { r: 1.6 }));
    const n = road.mirrors.length;
    fitAll(placeAt(place, top, road.mirrors[n >> 1], eye), road.mirrors, aspect, test);
    const fov = (2 / DEG) * Math.atan(test.tan), moonOff = Math.abs(wrap(test.yaw + Math.atan2(moonDir.x, -moonDir.z)));
    let cost = test.over * 14 + (fov - 50) * 0.02 + Math.max(0, -0.85 - test.pitch) * 2 + Math.abs(place.turn) * 0.25 + (place.up + place.back) * 0.02 + moonOff * 0.3;
    for (const [what, much] of [[things, 1], [veil, 0.4]]) if (cost < chosen.cost) hiddenFrom(eye, what, road.mirrors, lost).forEach((h, i) => { cost += h * much * (i === n - 1 ? 4 : i ? 1 : 0.5); }); // the last one counts most
    if (cost < chosen.cost) { chosen.cost = cost; chosen.pos.copy(eye); chosen.yaw = test.yaw; chosen.pitch = test.pitch; chosen.fov = fov; }
  }
  function beginSearch() { caught = 0; tried = 0; chosen.cost = Infinity; seen = !road.on; top.set(g.x, g.y, g.z); }
  function over() {
    const creep = reducedMotion ? 0 : Math.max(0, road.age) * 0.35; // never quite still
    want.pos.copy(chosen.pos).addScaledVector(ahead(chosen.yaw, chosen.pitch, v1), creep); want.yaw = chosen.yaw; want.pitch = chosen.pitch; want.fov = chosen.fov;
    view.yaw = want.yaw; view.pitch = want.pitch;
  }
  // Which way the road goes on from a mirror.
  const onward = (i) => { const a = road.mirrors[i], b = road.mirrors[i + 1] ?? road.garden; return Math.atan2(a.x - b.x, a.z - b.z); };

  // ---------- the leap ----------
  const ride = { yaw: 0, by: 0, bump: 0, d: 6, h: 0, top: {} }, end = { pos: V(), yaw: 0, pitch: 0, fov: 0 };
  function beginLeap() {
    ctx.player.foresee(99, ride.top);
    pick.x = NaN;
    chooseSide(ride.top);
    frameMoon(ride.top, 0, end);
    v1.copy(now.pos).sub(v2.set(g.x, g.y + 1, g.z));
    ride.yaw = Math.atan2(v1.x, v1.z); ride.d = clamp(Math.hypot(v1.x, v1.z), 3, 9); ride.h = v1.y;
    ride.by = wrap(end.yaw - ride.yaw);
    // Already behind her? Then swing out to the side and back, or nothing would turn.
    ride.bump = reducedMotion ? 0 : (ride.by >= 0 ? -1 : 1) * 62 * DEG * smooth(100 * DEG, 20 * DEG, Math.abs(ride.by));
    foot.x = at0(g.x); foot.y = at0(g.y); foot.z = at0(g.z);
  }
  function leap(dt) {
    const u = g.air;
    lag(foot.x, g.x, 14, dt, 2); lag(foot.z, g.z, 14, dt, 2); lag(foot.y, g.y, 9, dt, 3.2);
    frameMoon(ride.top, 0, end);
    const round = smooth(0, 0.56, u), yaw = ride.yaw + ride.by * round + ride.bump * Math.sin(Math.PI * Math.min(1, u / 0.56));
    // Pull back and sink below her, so that she rises into the picture with the sky behind her.
    const d = mix(ride.d, 8.2, smooth(0, 0.4, u)), h = mix(ride.h, -2.3, smooth(0.05, 0.42, u));
    want.pos.set(foot.x.x + Math.sin(yaw) * d, foot.y.x + 1 + h, foot.z.x + Math.cos(yaw) * d);
    v1.set(g.x, g.y + 0.8, g.z).sub(want.pos);
    const settle = smooth(0.52, 1, u);
    const lookYaw = Math.atan2(-v1.x, -v1.z), lookPitch = Math.atan2(v1.y, Math.hypot(v1.x, v1.z));
    want.yaw = lookYaw + wrap(end.yaw - lookYaw) * settle; want.pitch = mix(lookPitch, end.pitch, settle);
    want.pos.lerp(end.pos, settle);
    want.fov = mix(lens() + (reducedMotion ? 0 : 13 * Math.sin(Math.PI * Math.min(1, u / 0.62))), end.fov, smooth(0.5, 1, u));
    view.yaw = want.yaw; view.pitch = want.pitch;
  }

  // ---------- the theft ----------
  // Up through the blossom after the wolf, then the moon while its gap closes.
  // The moon ends up where the end card leaves room for it.
  const high = V(), low = V();
  let since = 0;
  function beginTheft() {
    since = 0;
    low.copy(now.pos);
    let roof = -Infinity;
    for (const t of grove.trees) if (Math.hypot(t.crown.x - g.x, t.crown.z - g.z) < 15) roof = Math.max(roof, t.crown.y);
    const fov = lensFor(aspect < 1 ? 0.6 : 0.5);
    let best = Infinity;
    for (const up of [1.6, 3, 5, 7.5]) for (const x of [0, 4, -4, 8, -8]) {
      v2.set(g.x + x, roof + up, g.z + 6);
      const cost = hidden(v2, g) + up * 0.12 + Math.abs(x) * 0.05;
      if (cost < best) { best = cost; high.copy(v2); }
    }
    turnFor(0, 0, fov, end);
  }
  function theft(dt) {
    since += dt;
    const thief = state.wolves.find((w) => w.necklace), wide = smooth(0.85, 1.3, aspect), rise = smooth(0.15, 2.7, since);
    const fov = mix(lens(), lensFor(mix(0.62, 0.5, wide)), smooth(0.6, 3.2, since));
    want.pos.copy(low).lerp(high, rise);
    turnFor(mix(0, 0.42, wide), mix(0.45, 0.12, wide), fov, end);
    if (thief) v1.set(thief.x, thief.y, thief.z).sub(want.pos); else ahead(end.yaw, end.pitch, v1);
    const yaw = Math.atan2(-v1.x, -v1.z), pitch = Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), k = smooth(0.9, 2.6, since);
    want.yaw = yaw + wrap(end.yaw - yaw) * k; want.pitch = mix(pitch, end.pitch, k); want.fov = fov;
    view.yaw = want.yaw; view.pitch = want.pitch;
  }

  // ---------- running the shots ----------
  const SHOTS = { follow, leap, moon, over, theft };
  const FADE = { follow: 0.75, leap: 0.4, moon: 0.7, over: 0.8, theft: 1 };
  function choose() {
    if (state.phase === "stolen") return "theft";
    if (g.leap) return "leap";
    const busy = idle < 2.2 || input.move.x || input.move.y; // she has other plans: hand the camera over at once
    // The road is shown once after every catch. Whoever wants to go on can, as soon as it is there to see.
    if (g.mode === "top" && !state.watch && !seen && road.on && caught > 0.75) {
      if (road.age < 0.7 || (road.age < 2.7 && !(idle < road.age || input.move.x || input.move.y))) return "over";
      seen = true; linger = 0;
    }
    if (g.mode === "top" && (state.watch > 0 || (linger > 0 && !busy))) return "moon";
    return "follow";
  }
  const quat = (yaw, pitch, out) => out.setFromEuler(euler.set(pitch, yaw, 0));
  let stood = 0, on = -1; // seconds on this mirror, and which one it is
  // The way the road goes where she is now, looking toward its end.
  const p1 = {}, p2 = {};
  function along(at) {
    let near = 0, least = Infinity;
    for (let v = 0; v <= road.mirrors.length - 1; v += 0.25) { alongRoad(road.mirrors, v, p1); const d = (p1.x - at.x) ** 2 + (p1.z - at.z) ** 2; if (d < least) { least = d; near = v; } }
    alongRoad(road.mirrors, Math.max(0, near - 0.5), p1); alongRoad(road.mirrors, Math.min(road.mirrors.length - 1, near + 0.5), p2);
    return Math.atan2(p1.x - p2.x, p1.z - p2.z);
  }

  events.on("reset", () => { view.yaw = grove.spawn.yaw; view.pitch = 0.06; shot = ""; shake = 0; linger = 0; idle = 9; seen = true; });
  events.on("moon", () => { linger = 4.6; beginSearch(); });
  events.on("land", ({ hit }) => { if (!reducedMotion) dip.v -= 0.5 + 2.4 * hit; });
  events.on("fall", () => { if (!reducedMotion) dip.v -= 2; });
  events.on("dodge", ({ close: narrow }) => { shake = Math.max(shake, narrow ? 0.8 : 0.45); });
  events.on("stolen", () => { shake = 1; });

  return {
    update(dt, t) {
      aspect = camera.aspect;
      if (state.phase === "title" || state.phase === "story") {
        shot = "";
        if (ctx.stage.shot(camera, dt)) return;
        if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
        camera.position.set(Math.sin(t * 0.04) * 30, 13, Math.cos(t * 0.04) * 30);
        camera.lookAt(0, 13, 0);
        return;
      }
      idle = input.look.x || input.look.y ? 0 : idle + dt;
      linger -= dt;
      caught += dt;
      if (!seen && road.on && shot !== "over") for (let n = Math.ceil(((PLACES.length - tried) * dt) / Math.max(dt, 0.7 - caught)); n > 0 && tried < PLACES.length; n--) tryOne(PLACES[tried++]);
      if (state.phase === "play") {
        if (input.zoom) nearer = clamp(nearer * Math.exp(-input.zoom), 0.55, 1.9);
        if (!g.safe) { view.yaw = wrap(view.yaw - input.look.x); view.pitch = clamp(view.pitch - input.look.y, -1.15, 0.95); }
        // On the road it turns to where the road goes on, and on the goldfish it keeps looking down the road,
        // so that she is set down facing the next mirror. Steering it stops that until the next landing.
        stood = g.mode === "mirror" && g.mirror === on ? stood + dt : 0; on = g.mirror;
        const onRoad = g.mode === "sink" || g.mode === "ride" || (g.mirror >= 0 && (g.mode === "mirror" || g.mode === "air"));
        if (onRoad && (g.safe || idle > Math.max(0.6, stood))) {
          let to = g.mirror >= 0 && g.mirror < road.mirrors.length ? onward(g.safe && g.mode === "air" ? 0 : g.mirror) : view.yaw;
          if (g.mode === "ride") to = along(g);
          view.yaw = wrap(view.yaw + wrap(to - view.yaw) * (1 - Math.exp(-dt * (g.safe ? 5 : 3))));
          view.pitch += ((aspect < 1 ? -0.30 : -0.22) - view.pitch) * (1 - Math.exp(-dt * 2.5));
        } else if (idle > 1.1 && g.mode === "air" && !g.leap) { // nobody is steering the view: let it drift round behind her as she jumps on
          const off = wrap(g.yaw - view.yaw);
          if (Math.abs(off) < 2.3) view.yaw = wrap(view.yaw + off * (1 - Math.exp(-dt * 1.5)));
          view.pitch += (0.02 - view.pitch) * (1 - Math.exp(-dt * 0.8));
        }
      }

      const next = choose(), first = !shot;
      view.road = g.mode === "top" && !state.watch && !seen; // from the catch until the road has been shown
      if (next !== shot) {
        if (first) { beginFollow(); gather(g.x, g.y, g.z); }
        if (next === "leap") beginLeap();
        if (next === "theft") beginTheft();
        if (next === "moon") { chooseSide(g); zoom = 0; }
        if (next === "follow" && !first) {
          beginFollow();
          if (g.mode === "top" && shot === "over") { const m = road.mirrors[0]; view.yaw = Math.atan2(g.x - m.x, g.z - m.z); view.pitch = -0.42; } // down to where the road begins
          else if (g.mode === "top" && idle > 2.2) view.pitch = -0.1;
        }
      }
      SHOTS[next](dt);
      quat(want.yaw, want.pitch, qa);
      if (next !== shot) {
        if (first) { // a run opens low over the water, and flies in to her
          now.pos.copy(want.pos).add(v1.set(Math.sin(view.yaw) * 13, 0, Math.cos(view.yaw) * 13)); now.pos.y = 0.3;
          now.q.copy(quat(want.yaw, want.pitch + 0.1, qb)); now.fov = want.fov + 8;
        }
        rest.pos.copy(now.pos).sub(want.pos);
        rest.q.copy(now.q).multiply(qb.copy(qa).invert());
        if (rest.q.w < 0) rest.q.set(-rest.q.x, -rest.q.y, -rest.q.z, -rest.q.w);
        rest.fov = now.fov - want.fov;
        rest.t = 0; rest.time = first ? (reducedMotion ? 0.01 : 3.2) : FADE[next];
        if (!first && (next === "over" || shot === "over")) rest.time += Math.min(0.6, rest.pos.length() * 0.012); // a long way takes longer
        shot = next;
      }

      rest.t = Math.min(1, rest.t + dt / rest.time);
      const left = 1 - smooth(0, 1, rest.t);
      now.pos.copy(want.pos).addScaledVector(rest.pos, left);
      now.q.copy(none).slerp(rest.q, left).multiply(qa);
      now.fov = want.fov + rest.fov * left;
      keepOut(now.pos);

      camera.position.copy(now.pos);
      camera.quaternion.copy(now.q);
      if (!reducedMotion) {
        spring(dip, 0, 11, dt);
        shake = Math.max(0, shake - dt * 2.6);
        const k = shake * shake * 0.09;
        camera.position.y += clamp(dip.x, -0.3, 0.3) + Math.sin(t * 47) * k;
        camera.position.x += Math.sin(t * 39 + 1) * k;
        if (shot !== "theft") camera.rotateZ(Math.sin(t * 43 + 2) * k * 0.12);
      }
      if (Math.abs(camera.fov - now.fov) > 0.01) { camera.fov = now.fov; camera.updateProjectionMatrix(); }
    },
  };
}
