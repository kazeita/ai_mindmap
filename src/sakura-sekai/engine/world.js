// Draws the trees that grove.js laid out: roots, trunks, branches, blossom and
// lanterns, and shows which branch comes next. The ground, and everything that
// stands on it or hangs in the trees, is in props.js.
import { AXIS, axisAt, mulberry, pointOn } from "./grove.js";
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
  let P, U, W, I, J, seams; // the tree being built; J: a quarter of the triangles, for far away
  const v = new THREE.Vector3(), t0 = new THREE.Vector3(), n0 = new THREE.Vector3(), b0 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  // A tube through `points` ({x,y,z,r}). walk: wood she can stand on, broad and worn
  // flat on top. thin: a twig, not drawn from far away. Keep rings odd and sides even: see J.
  function tube(points, sides, { walk = false, bump, thin = false } = {}) {
    const start = P.length / 3, rings = points.length, around = walk ? Math.max(2, Math.round(points[0].r * 8)) : Math.max(1, Math.round(points[0].r * 4.4)), tall = walk ? 1.15 : 1.5;
    let run = 0;
    for (let i = 0; i < rings; i++) {
      const p = points[i], prev = points[Math.max(0, i - 1)], next = points[Math.min(rings - 1, i + 1)];
      t0.set(next.x - prev.x, next.y - prev.y, next.z - prev.z).normalize();
      if (walk) n0.crossVectors(up, t0).normalize();
      else {
        if (!i) { b0.set(0, 1, 0); if (Math.abs(t0.y) > 0.8) b0.set(1, 0, 0); n0.crossVectors(b0, t0); }
        n0.addScaledVector(t0, -n0.dot(t0)).normalize();
      }
      b0.crossVectors(t0, n0);
      if (i) run += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
      for (let k = 0; k <= sides; k++) {
        const an = ((k % sides) / sides) * TAU, c = Math.cos(an), s = Math.sin(an);
        const side = walk ? c * 1.65 : c, lift = walk && s > 0 ? 1 - (1 - s) ** 2.3 : s;
        v.set(0, 0, 0).addScaledVector(n0, side).addScaledVector(b0, lift);
        const r = p.r * (1 + (bump ? bump(p, v, an, run) : 0));
        P.push(p.x + v.x * r, p.y + v.y * r, p.z + v.z * r);
        U.push((k / sides) * around, run / tall); W.push(walk ? 1 + (s > 0 ? 1 - Math.abs(c) : 0) : 0); // 1 under the branch, up to 2 along the middle of its top
        if (!i || !k) continue;
        const q = start + i * (sides + 1) + k, o = q - sides - 1;
        I.push(q - 1, o - 1, q, q, o - 1, o);
        if (!thin && i % 2 === 0 && k % 2 === 0) { const w = o - sides - 1; J.push(q - 2, w - 2, q, q, w - 2, w); }
      }
    }
    seams.push([start, rings, sides]);
  }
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

  // Where she walks and sits stays clear of flowers: a corridor above every
  // branch, a small clearing at every treetop, and the view past it to the moon.
  const cells = new Map(), key = (x, z) => Math.floor(x / 3) * 1000 + Math.floor(z / 3), spot = {};
  for (const b of grove.branches) for (let t = 0.02; t <= 1; t += 0.11) {
    const p = pointOn(b, t, {}), id = key(p.x, p.z);
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(p);
  }
  function inWay(x, y, z, pad = 0) {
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
    P = []; U = []; W = []; I = []; J = []; seams = [];
    const big = tree.id === 0, H = tree.height, c = tree.crown, turn = rnd() * 6, lobes = big ? 7 : 4 + Math.floor(rnd() * 3);
    const at = axisAt(tree, H * 0.72); tree.middle = { x: at.x, y: tree.y + H * 0.66, z: at.z };

    // Trunk: twisted ribs, a flare at the foot.
    const pts = [], steps = big ? 32 : [14, 18, 24][fine];
    for (let i = 0; i <= steps; i++) {
      const y = -0.9 + (H + 1.4) * (i / steps) ** 1.3, p = axisAt(tree, Math.max(0, y));
      pts.push({ x: p.x, y: tree.y + y, z: p.z, r: tree.r * (1 - 0.72 * Math.max(0, y / H)), up: y });
    }
    tube(pts, big ? [16, 26, 36][fine] : [8, 14, 18][fine], {
      bump: (p, d, an) => {
        const foot = Math.exp(-Math.max(0, p.up) * 1.5), y = Math.max(0, p.up), twist = an * lobes + turn + y * (big ? 0.16 : 0.32);
        return foot * (0.16 + 0.55 * Math.max(0, Math.cos(an * lobes + turn)) ** 2) + (big ? 0.10 : 0.075) * Math.cos(twist) * (1 - 0.5 * y / H)
          + 0.07 * noise3(d.x * 2.2 + tree.id, p.y * 0.8, d.z * 2.2) + (big ? 0.03 * Math.cos(an * 17 + y * 0.5) : 0) - 0.06;
      },
    });
    // Great roots that creep away over the ground.
    const roots = big ? 12 : 5 + Math.floor(rnd() * 3);
    for (let k = 0; k < roots; k++) {
      const a0 = (k / roots) * TAU + turn + range(-0.25, 0.25), len = big ? range(3.4, 7) : range(1.5, 3.4), r0 = tree.r * range(0.26, 0.4), curl = range(-0.5, 0.5), q = [], n = [6, 8, 10][fine];
      for (let j = 0; j <= n; j++) {
        const f = j / n, d = tree.r * 0.62 + len * f, a = a0 + curl * f * f + 0.10 * Math.sin(f * 9 + k * 2), x = tree.x + Math.cos(a) * d, z = tree.z + Math.sin(a) * d, r = lerp(r0, 0.045, f ** 0.62);
        q.push({ x, y: grove.heightAt(x, z) + r * (0.75 - 1.9 * Math.min(0.62, f)) + tree.r * 0.5 * Math.exp(-f * 7), z, r });
      }
      tube(q, fine > 1 ? 6 : 4);
    }

    // Branches she can stand on: broad, worn flat, and forked at the tip.
    for (const id of tree.branches) {
      const k = grove.branches[id], q = [], high = (k.a.y - tree.y) / H, n = [8, 12, 14][fine];
      const e = pointOn(k, 1), dx = (k.b.x - k.a.x) / k.length, dz = (k.b.z - k.a.z) / k.length;
      for (let i = 0; i <= n; i++) {
        const t = lerp(-0.1, 1, i / n), p = pointOn(k, t), r = lerp(k.ra, k.rb, Math.max(0, t)) * (1 + 0.55 * Math.exp(-Math.max(0, t + 0.08) * k.length * 1.6));
        q.push({ x: p.x, y: p.y - r, z: p.z, r }); // the top is where her feet are, whatever the thickness
      }
      for (const [f, l, r] of [[0.45, 0.05, 0.78], [0.95, 0.2, 0.5], [1.4, 0.46, 0.2], [1.8, 0.8, 0.06]]) q.push({ x: e.x + dx * f, y: e.y - k.rb + l, z: e.z + dz * f, r: k.rb * r });
      tube(q, fine > 1 ? 10 : 8, { walk: true, bump: (p, d, an) => (d.y > 0.4 ? 0 : 0.09 * Math.sin(an * 3 + p.x * 1.7 + p.z * 1.3)) });
      puff(tree, e.x + dx * 1.7, e.y + 0.75, e.z + dz * 1.7, range(0.6, 0.95));
      puff(tree, e.x + dx * 1.1, e.y + 0.2, e.z + dz * 1.1, range(0.35, 0.55));
      // Side twigs, left and right in turn. They carry the flowers, clear of the path.
      const count = Math.round(k.length * [0.8, 1.15, 1.5][fine] * (high > 0.6 ? 0.8 : 0.5)); // few flowers low down, where she needs to see
      for (let i = 0; i < count; i++) {
        const t = lerp(0.2, 1, (i + rnd() * 0.7) / count), o = pointOn(k, t), s = i % 2 ? 1 : -1, r = lerp(k.ra, k.rb, t), len = range(1.1, 2.3) * (1 - 0.25 * t), lift = high > 0.6 ? range(0.1, 0.8) : range(-0.35, 0.55);
        const sx = -dz * s * 0.86 + dx * 0.5, sz = dx * s * 0.86 + dz * 0.5, a = { x: o.x - dz * s * r, y: o.y - r, z: o.z + dx * s * r };
        const b = { x: a.x + sx * len, y: a.y + len * lift, z: a.z + sz * len }, mid = { x: a.x + sx * len * 0.5, y: a.y + len * (lift * 0.5 + 0.2), z: a.z + sz * len * 0.5 };
        const line = bend(a, mid, b, 4, 0.075, 0.018, 0.05);
        tube(fine ? line : [line[0], line[2], line[4]], 3, { thin: true });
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
      const mid = { x: lerp(a.x, b.x, 0.55), y: lerp(a.y, b.y, 0.3), z: lerp(a.z, b.z, 0.55) }, line = bend(a, mid, b, 6, tree.r * (big ? 0.15 : 0.2), 0.035, 0.16);
      tube(line, fine > 1 ? 6 : 4);
      puff(tree, b.x, b.y + 0.25, b.z, range(0.8, 1.35));
      for (let j = 2; j <= 6; j++) {
        const p = line[j], forks = j === 6 ? 1 : 2;
        if (rnd() < 0.7) puff(tree, p.x + range(-0.3, 0.3), p.y + range(0, 0.4), p.z + range(-0.3, 0.3), small());
        for (let f = 0; f < forks; f++) {
          const a2 = an + range(0.5, 1.5) * (f ? 1 : -1), l = range(0.9, 1.9), t = { x: p.x + Math.cos(a2) * l, z: p.z + Math.sin(a2) * l };
          t.y = Math.min(p.y + range(0.2, 1.1), roof(Math.hypot(t.x - c.x, t.z - c.z)) - 0.2);
          tube(bend(p, { x: (p.x + t.x) / 2, y: p.y + 0.1, z: (p.z + t.z) / 2 }, t, 2, 0.05, 0.015, 0.05), 3, { thin: true });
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
      tube(bend({ x: peak.x - s * 0.3, y: c.y - 0.24, z: peak.z }, { x: c.x + s * 1.2, y: c.y - 0.3, z: c.z + 0.1 }, b, 6, 0.24, 0.05, 0.04), fine ? 8 : 6);
      for (const [d, y, r] of [[1.75, -0.25, 0.45], [2.3, 0.25, 0.42], [2.9, 0.62, 0.36], [2.5, -0.35, 0.6], [3.6, -0.3, 0.7]]) puff(tree, c.x + s * d + range(-0.2, 0.2), c.y + y, c.z + range(-0.2, 0.9), r);
    }
    for (let i = 0; i < 9; i++) { const an = (i / 9) * TAU + turn, d = range(1.5, 2.2); puff(tree, c.x + Math.cos(an) * d, c.y - range(0.55, 0.85), c.z + Math.sin(an) * d, range(0.4, 0.62)); }
    clouds.push({ x: c.x, y: c.y - 1.7, z: c.z, r: reach * 0.8, h: 1.15, tree: tree.id, crown: true });
    for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU + turn, d = reach * 0.66; clouds.push({ x: c.x + Math.cos(an) * d, y: roof(d) - 0.7, z: c.z + Math.sin(an) * d, r: reach * 0.32, h: 0.9, tree: tree.id }); }

    return { geo: wood(), far: J, tree };
  });
  look.setCanopy(clouds); // before anything is baked

  // Everything that `tube` has made, as one geometry.
  function wood() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2));
    geo.setAttribute("aWalk", new THREE.Float32BufferAttribute(W, 1));
    geo.setIndex(I);
    geo.computeVertexNormals();
    const N = geo.attributes.normal;
    for (const [start, rings, sides] of seams) for (let i = 0; i < rings; i++) { // hide the line where a tube closes
      const p = start + i * (sides + 1), q = p + sides;
      v.set(N.getX(p) + N.getX(q), N.getY(p) + N.getY(q), N.getZ(p) + N.getZ(q)).normalize();
      N.setXYZ(p, v.x, v.y, v.z); N.setXYZ(q, v.x, v.y, v.z);
    }
    return geo;
  }

  // Two boughs that are only in the picture behind the title. They hang into its corners from
  // trees that aren't there. [from, bent toward, to, thickness]
  P = []; U = []; W = []; I = []; J = []; seams = [];
  const guest = { id: grove.trees.length, middle: { x: AXIS - 6, y: 7, z: -29 } };
  for (const [a, m, b, r] of [
    [[-6.6, 6.2, -28.6], [-4.4, 6.1, -31.0], [-1.3, 3.9, -34.2], 0.15], [[-6.4, 4.4, -29.6], [-5.0, 4.9, -31.4], [-3.9, 3.7, -33.0], 0.08], [[7.4, 6.4, -32.4], [5.6, 6.6, -34.0], [2.9, 5.35, -35.2], 0.11],
  ].map((k) => k.map((p) => (p.length ? { x: AXIS + p[0], y: p[1], z: p[2] } : p)))) {
    const line = bend(a, m, b, 12, r, 0.022, 0.12); tube(line, 8);
    for (let i = 1; i <= 12; i++) for (const s of [-1, 1]) {
      const p = line[i], l = range(0.3, 0.85), an = rnd() * TAU, e = { x: p.x + Math.cos(an) * l, y: p.y + s * range(0.02, 0.42), z: p.z + Math.sin(an) * l * 0.7 };
      tube(bend(p, { x: (p.x + e.x) / 2, y: p.y + s * 0.05, z: (p.z + e.z) / 2 }, e, 2, 0.026, 0.01, 0.03), 3, { thin: true });
      puff(guest, e.x, e.y, e.z, small() * 0.62);
      if (rnd() < 0.5) puff(guest, p.x + range(-0.12, 0.12), p.y + range(-0.1, 0.2), p.z, small() * 0.5);
      if (rnd() < 0.34) hangs.push({ x: e.x, y: e.y, z: e.z, len: range(0.5, 1.25), tree: guest.id });
    }
  }
  const bough = wood();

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
    map: bark.map, roughness: 0.82, ...(fine && { normalMap: bark.normal, normalScale: new THREE.Vector2(1.1, 1.1) }),
    extra: Object.assign((s) => {
      Object.assign(s.uniforms, aim, { uPetal: { value: color.petal }, uBlush: { value: color.bloomMid }, uMoss: { value: new THREE.Color(art.wood.moss) }, uScatter: { value: scatter } });
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute float aWalk; varying vec3 vWalk; varying float vMid; varying vec3 vUp; ${onAim}`)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n vec3 land = position - nextAt(uAimB.w); vMid = max(0.0, aWalk - 1.0); vWalk = min(aWalk, 1.0) * vec3(1.0, aimed(position, 1.2), uAimA.w * exp(-2.2 * dot(land, land))); vUp = normal;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uPetal, uBlush, uMoss, uDisc; uniform sampler2D uScatter; varying vec3 vWalk; varying float vMid; varying vec3 vUp; float lie, satin;")
        .replace("#include <map_fragment>", /* glsl */ `
          { vec4 b1 = texture2D(map, vMapUv); vec3 n2 = texture2D(uNoise, vMapUv * vec2(2.0, 1.7)).rgb;
            // Large patches, worked out in space: a flat noise picture laid over a round trunk would smear down its sides.
            vec3 n1 = 0.5 + 0.15 * sin(vWorld * vec3(1.9, 1.3, 2.1) + 2.0 * sin(vWorld.yzx * 1.1)) + 0.09 * sin(vWorld.zxy * 4.3 + 2.0 * sin(vWorld.yzx * 2.7)) + 0.35 * (n2 - 0.5);
            diffuseColor.rgb = b1.rgb * b1.rgb * (0.72 + 0.56 * n1.r);
            // Lichen: pale grey-green rings, on the side the rain comes from.
            float patch0 = texture2D(uNoise, vMapUv * vec2(1.7, 1.3) + 0.2).a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.56, 0.42) * (0.55 + 0.75 * n2.g), smoothstep(0.70, 0.78, patch0 + 0.24 * (n2.g - 0.5)) * smoothstep(0.40, 0.60, n1.b) * 0.5);
            float top = smoothstep(0.25, 0.85, vUp.y);
            float damp = smoothstep(0.50, 0.66, n1.r + 0.20 * vUp.y + 0.10 * (1.0 - smoothstep(0.0, 5.0, vWorld.y - uFog.y)) + 0.12 * (n2.g - 0.5)) * smoothstep(-0.6, 0.3, vUp.y);
            diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.35 + 1.1 * n2.g) * (0.6 + 0.4 * b1.a), damp * 0.8);
            satin = smoothstep(0.42, 0.70, b1.a) * (0.45 + 0.55 * n1.g) * (1.0 - damp);
            // Petals lie on every branch she can stand on, and hardly anywhere else: that is how you know.
            // Thick along the middle, single ones toward the edge, and here and there bare wood.
            float cover = vWalk.x * smoothstep(0.02, 0.62, vMid) * (0.20 + 0.90 * n1.r) + 0.10 * top * (1.0 - vWalk.x);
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
        .replace("#include <opaque_fragment>", /* glsl */ `
          { // Moonlight along every upper edge.
            float edge = 1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), high = smoothstep(-0.1, 0.8, dot(normalize(vUp), uKeyDir));
            outgoingLight += uMoon * uMoonPower * (pow(edge, 3.0) * 0.30 * high * (0.35 + 0.65 * broken) * (1.0 + 0.8 * satin)) + uBlush * uMoon * uMoonPower * lie * vWalk.x * 0.10;
            // The next branch: the petals on it turn the colour of the moon.
            outgoingLight += uDisc * (vWalk.y * (lie * 1.05 + 0.14 * smoothstep(0.0, 0.5, vMid) + 0.05) + vWalk.z * (0.6 + lie * 1.2)) * (0.85 + 0.15 * sin(uTime * 3.0)); }
          #include <opaque_fragment>`);
    }, { key: "wood3" }),
  });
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
  // Painted cards, turned most of the way to the camera. One mesh per tree: trees
  // out of view cost nothing, and far trees draw fewer, larger cards.
  const per = [0.5, 1, 1.75][fine], scale = [1.36, 1, 0.86][fine], lamp = {}, crowns = [];
  const byTree = [...grove.trees, guest].map(() => []);
  const nearest = (x, y, z) => { let best = 0, d0 = 99; for (let i = 0; i < grove.lamps.length; i++) { const l = grove.lamps[i], d = Math.abs(l.x - x) + Math.abs(l.y - y) + Math.abs(l.z - z); if (d < d0) { d0 = d; best = i; } } return best; };
  const warm = (p) => p / (6 + p * 3); // near a lantern it levels off, so that no single card burns orange among violet ones
  for (const p of puffs) {
    const count = Math.max(2, Math.round((p.r * p.r * 9.5 + 1.6) * per)), open = look.openAt(p.x, p.y + p.h * 0.5, p.z), tint = rnd(), id = nearest(p.x, p.y, p.z), spin = rnd() * 6;
    for (let i = 0; i < count; i++) {
      // Even over the shell, with a few inside so it isn't hollow, and never quite round.
      const y = 1 - (2 * (i + 0.5)) / count, an = i * 2.39996 + spin, rr = Math.sqrt(1 - y * y), deep = rnd() < [0.08, 0.1, 0.16][fine] ? range(0.3, 0.7) : range(0.74, 1.12);
      const cx = Math.cos(an) * rr, cz = Math.sin(an) * rr, lump = 1 + 0.34 * noise3(cx * 1.6 + p.x, y * 1.6 + p.y, cz * 1.6 + p.z);
      const x = p.x + cx * p.r * deep * lump, yy = p.y + y * p.h * deep * lump, z = p.z + cz * p.r * deep * lump, size = range(0.36, 0.6) * scale * (p.r < 0.5 ? 0.8 : 1);
      if (inWay(x, yy, z, size * 0.35)) continue;
      v.set(cx * 0.55 + p.ox * 0.7, y * 0.55 + p.oy * 0.7 + 0.12, cz * 0.55 + p.oz * 0.7).normalize();
      const tile = p.r < 0.46 && rnd() < 0.4 ? 11 + Math.floor(rnd() * 2) : deep > 0.92 && rnd() < 0.55 ? 4 + Math.floor(rnd() * 2) : Math.floor(rnd() * 4); // 4 and 5 are the loose ones, for the rim
      byTree[p.tree].push([x, yy, z, tile > 10 ? size * 0.62 : tile > 3 ? size * 1.2 : size, v.x, v.y, v.z, rnd() * 2 - 1, warm(look.lampAt(x, yy, z, lamp).power), Math.min(1, 0.2 + 0.8 * deep) * (0.6 + 0.4 * (y * 0.5 + 0.5)), open, rnd(), tile, tint, id, (x - p.x) / p.r, (yy - p.y) / p.h, (z - p.z) / p.r, p.r]);
    }
  }
  for (const h of hangs) {
    if (rnd() > [0.55, 0.85, 1][fine] || inWay(h.x, h.y - h.len * 0.8, h.z, 0.1) || inWay(h.x, h.y - h.len * 0.3, h.z, 0.1)) continue;
    const open = look.openAt(h.x, h.y - 0.4, h.z), id = nearest(h.x, h.y - 0.6, h.z);
    byTree[h.tree].push([h.x, h.y, h.z, h.len / 2, 0, 0.1, 0, rnd() * 2 - 1, look.lampAt(h.x, h.y - h.len * 0.6, h.z, lamp).power / 4, 0.8, open, rnd(), 6 + Math.floor(rnd() * 4), rnd(), id]);
  }
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);
  // Turns a list of cards into a mesh; props.js uses it for bushes and far trees. A card is
  // [x, y, z, size, normal x, y, z, turn -1..1, lantern light / 4, how open, moonlight, random, tile, tint, lantern], and
  // for a card in a clump: its place in the clump, x, y, z (1 is the skin), and the clump's radius.
  function cardMesh(cards, mid) {
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; } // drawing only the first part then thins the tree evenly
    const geo = new THREE.InstancedBufferGeometry(), n = cards.length, at = new Float32Array(n * 4), dir = new Int8Array(n * 4), more = new Uint8Array(n * 4), kind = new Uint8Array(n * 4), hub = new Int8Array(n * 4), byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
    let wide = 0;
    cards.forEach((k, i) => {
      at.set([k[0] - mid.x, k[1] - mid.y, k[2] - mid.z, k[3]], i * 4);
      dir.set([k[4] * 127, k[5] * 127, k[6] * 127, k[7] * 127], i * 4);
      more.set([byte(k[8]), byte(k[9]), byte(k[10]), byte(k[11])], i * 4);
      kind.set([k[12], byte(k[13]), k[14], 0], i * 4);
      const own = k.length > 15, at1 = (x) => Math.max(-127, Math.min(127, x * 56));
      hub.set([at1(own ? k[15] : k[4] * 0.8), at1(own ? k[16] : k[5] * 0.8), at1(own ? k[17] : k[6] * 0.8), Math.min(127, (own ? k[18] : k[3] * 1.3) * 50)], i * 4);
      wide = Math.max(wide, Math.hypot(k[0] - mid.x, k[1] - mid.y, k[2] - mid.z));
    });
    geo.setAttribute("position", quad); geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(at, 4)); geo.setAttribute("aDir", new THREE.InstancedBufferAttribute(dir, 4, true));
    geo.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4, true)); geo.setAttribute("aKind", new THREE.InstancedBufferAttribute(kind, 4, false)); geo.setAttribute("aHub", new THREE.InstancedBufferAttribute(hub, 4, false));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), wide + 1.5);
    const mesh = new THREE.Mesh(geo, bloomMat), entry = { geo, mesh, mid, count: n, share: 1, leak: 0, crown: null, reach: 62, least: 0.3 };
    mesh.position.copy(mid);
    mesh.onBeforeRender = () => {
      const u = bloomMat.uniforms, l = u.uLeak.value;
      const share = ctx.shared.mirrored ? entry.share * 0.5 : entry.share; // in the lake half of them are enough
      geo.instanceCount = Math.ceil(n * share); u.uShare.value = share; u.uPer.value = 1 / n; l.w = entry.leak;
      if (entry.crown) { l.x = entry.crown.x; l.y = entry.crown.y; l.z = entry.crown.z; }
      bloomMat.uniformsNeedUpdate = true;
    };
    scene.add(mesh);
    crowns.push(entry);
    return entry;
  }
  const wideAtlas = [512, 1024, 2048][fine], spray = sprays(ctx, wideAtlas);
  const bloomMat = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms, ...aim, uLitC: { value: color.bloomLit }, uMidC: { value: color.bloomMid }, uShadeC: { value: color.bloomShade }, uThrough: { value: color.glowThrough }, map: { value: spray.map }, uFace: { value: spray.face },
      uAtlas: { value: wideAtlas }, uShare: { value: 1 }, uPer: { value: 1 }, uLeak: { value: new THREE.Vector4() }, uLeaf: { value: new THREE.Color(art.ground.grass) },
    },
    defines: fine ? { FACES: "" } : {}, alphaToCoverage: true,
    vertexShader: /* glsl */ `
      attribute vec4 aPos, aDir, aMore, aKind, aHub; uniform float uTime, uShare, uPer; uniform vec4 uWind, uLeak; uniform vec3 uGirl; uniform highp sampler2D uLampLife; ${onAim}
      varying vec2 vUv; varying vec3 vN, vWorld, vR, vT, vF; varying vec4 vL; varying vec3 vM, vH;
      void main() {
        vec3 p = aPos.xyz + modelMatrix[3].xyz; float s = aMore.w * 6.28, k = aKind.x, rank = float(gl_InstanceID) * uPer;
        float gust = uWind.w * (0.5 + 0.5 * sin(uTime * 0.7 - dot(p.xz, uWind.xz) * 0.12));
        p += uWind.xyz * gust * (0.12 + 0.10 * sin(uTime * 2.3 + s)) + vec3(sin(uTime * 1.3 + s), sin(uTime * 1.7 + s * 2.0) * 0.6, cos(uTime * 1.1 + s)) * 0.022;
        // Never stand between the camera and the girl: sprays in the way fold up.
        vec3 eye = p - cameraPosition, to = uGirl + vec3(0.0, 1.0, 0.0) - cameraPosition; float len = max(length(to), 0.01), far = length(eye); to /= len;
        float along = dot(eye, to), off = length(eye - to * along);
        float keep = smoothstep(0.7, 2.2, far) * (1.0 - (1.0 - smoothstep(0.8, 1.9, off)) * smoothstep(len + 0.2, len - 0.8, along) * step(-1.0, along) * step(len, 26.0));
        float size = aPos.w * keep * clamp((uShare - rank) * 16.0, 0.0, 1.0) * mix(1.55, 1.0, uShare);
        vec3 top = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec2 q = position.xy, uv0, uv1; vec3 puff;
        if (k > 5.5 && k < 9.5) { // hangs from its top end and swings
          vF = normalize(vec3(-eye.x, 0.0, -eye.z)); vR = normalize(cross(vec3(0.0, 1.0, 0.0), vF)); vT = vec3(0.0, 1.0, 0.0);
          float low = (1.0 - q.y) * 0.5;
          puff = vR * q.x * size * 0.375 + vT * (q.y - 1.0) * size + (uWind.xyz * gust * (0.35 + 0.25 * sin(uTime * 1.9 + s)) + vec3(sin(uTime * 1.1 + s), 0.0, cos(uTime * 0.9 + s)) * 0.07) * low * low * size * 2.0;
          vN = normalize(vF * 0.8 + vR * q.x * 0.6 + vec3(0.0, 0.25, 0.0)); vH = vN + vec3(0.0, q.y * 0.6, 0.0); uv0 = vec2((k - 6.0) * 0.125, 0.0); uv1 = vec2(0.125, 0.33333);
        } else {
          vec3 away = normalize(aDir.xyz + 1e-4); vF = normalize(mix(away, -eye / max(far, 0.01), 0.66));
          vR = normalize(cross(top, vF)); vT = cross(vF, vR);
          float an = aDir.w * 3.1416 + sin(uTime * 0.9 + s) * 0.05, c = cos(an), t = sin(an);
          vec3 r0 = vR * c + vT * t; vT = vT * c - vR * t; vR = r0;
          puff = (vR * q.x + vT * q.y) * size; vN = away + puff * 0.35; vH = aHub.xyz / 56.0 + puff / max(aHub.w / 50.0, 0.3);
          if (k < 5.5) { uv0 = vec2(mod(k, 3.0), floor(k / 3.0) + 1.0) / 3.0; uv1 = vec2(0.33333); }
          else if (k < 10.5) { uv0 = vec2(0.5, 0.0); uv1 = vec2(0.33333); }
          else { uv0 = vec2(0.83333, (k - 11.0) / 6.0); uv1 = vec2(0.16667); }
        }
        vWorld = p + puff; vUv = uv0 + (q * 0.5 + 0.5) * uv1;
        float life = texelFetch(uLampLife, ivec2(int(aKind.z + 0.5), 0), 0).r;
        vL = vec4(aMore.x * 4.0 * life, aMore.y, aMore.z, aKind.y / 255.0);
        vec3 leak = (p - uLeak.xyz) * vec3(0.30, 0.42, 0.30);
        vM = vec3(aimed(p, 2.5), uLeak.w * exp(-dot(leak, leak)) * (1.15 - aMore.y), k > 9.5 && k < 10.5 ? 1.0 : 0.0); // last: a bush
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uLitC, uMidC, uShadeC, uThrough, uDisc, uLeaf; uniform sampler2D map, uFace; uniform float uAtlas;
      varying vec2 vUv; varying vec3 vN, vWorld, vR, vT, vF; varying vec4 vL; varying vec3 vM, vH;
      void main() {
        vec4 t = texture2D(map, vUv);
        vec2 dx = dFdx(vUv) * uAtlas, dy = dFdy(vUv) * uAtlas;
        float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
        float al = t.a * (1.0 + lod * 0.24);
        al = clamp((al - 0.42) / max(fwidth(al), 1e-4) + 0.5, 0.0, 1.0);
        if (al < 0.05) discard;
        vec3 V = normalize(vWorld - cameraPosition);
        // Lit as one round clump, not card by card: that is what gives a cloud of blossom its volume.
        float r = length(vH); vec3 D = vH / max(r, 0.05), soft = sin(vWorld * 2.3 + 1.7 * sin(vWorld.yzx * 1.9)), N0 = normalize(D * 0.75 + normalize(vN) * 0.72 + soft * 0.20), N = N0;
        #ifdef FACES
          vec2 m = texture2D(uFace, vUv).xy * 2.0 - 1.0;
          N = normalize(N0 + (vR * m.x + vT * m.y + vF * 0.25) * mix(0.62, 0.22, clamp(lod * 0.33, 0.0, 1.0)));
        #endif
        float sun = dot(N, uKeyDir) * 0.5 + 0.5, open = vL.z, front = smoothstep(-0.55, 0.30, -dot(N0, V)); // front: 0 where we see it from behind
        float tone = sun * 0.42 + (N.y * 0.5 + 0.5) * 0.58, hollow = clamp((1.0 - smoothstep(0.35, 0.95, r)) * 0.8 + smoothstep(0.42, 0.05, tone), 0.0, 1.0), ao = vL.y * (1.0 - 0.45 * hollow);
        float leaf = smoothstep(0.2, 0.45, t.b);
        // Violet in the hollows, rose at the sides, nearly white on top.
        vec3 deep = uShadeC * uShadeC * vec3(0.58, 0.86, 1.30);
        vec3 c = mix(deep, uShadeC * mix(vec3(1.0), uMidC, 0.35), smoothstep(0.12, 0.34, tone)); c = mix(c, uMidC, smoothstep(0.30, 0.54, tone)); c = mix(c, uLitC, smoothstep(0.52, 0.82, tone) * (0.45 + 0.55 * open));
        c = mix(c, deep, hollow * 0.45);
        c = mix(c, mix(uShadeC, uLitC, vL.w), abs(vL.w - 0.5) * 0.22); // no two clumps quite alike
        c *= mix(vec3(1.0), vec3(0.98, 0.50, 0.70), min(t.g, 0.8)) * (0.32 + 0.86 * t.r); // the heart of a flower is a deeper pink
        c = mix(c, vec3(1.0, 0.76, 0.36) * 0.9, smoothstep(0.84, 0.95, t.g));
        // Twigs, young leaves of bronze, old ones of green.
        vec3 young = mix(vec3(0.42, 0.13, 0.17), vec3(0.72, 0.36, 0.34), t.r), old = mix(uLeaf * vec3(0.42, 0.62, 0.72), uLeaf * vec3(1.9, 1.85, 1.15), t.r * 1.15);
        c = vM.z > 0.5 ? old : mix(c, mix(vec3(0.24, 0.13, 0.14), young, smoothstep(0.58, 0.70, t.b)), leaf);
        leaf = max(leaf, vM.z);
        vec3 light = mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * (0.20 + 0.52 * ao) + uMoon * uMoonPower * smoothstep(0.34, 0.95, sun) * (0.10 + 0.62 * open) * (0.35 + 0.65 * ao) * mix(0.35, 1.0, front);
        vec3 o = c * light;
        // Moonlight through the petals: thin clumps glow, thick ones don't.
        float m1 = max(dot(V, uMoonDir), 0.0), m2 = max(dot(V, uKeyDir), 0.0);
        o += uThrough * uMoon * uMoonPower * (pow(m1, 7.0) * 0.6 + pow(m2, 3.0) * 0.5) * (0.12 + 0.75 * t.r * t.r) * (0.25 + 0.75 * open) * (0.35 + 0.4 * ao) * (1.0 - 0.8 * leaf) * 0.62;
        float rim = 1.0 - abs(dot(D, V)); // the skin of a clump is thin where it turns away from us
        o += uThrough * mix(uMoon, uLitC, 0.4) * uMoonPower * rim * rim * smoothstep(0.7, 1.1, r) * pow(m1, 5.0) * (0.2 + 0.8 * open) * t.r * (1.0 - 0.8 * leaf) * 0.55;
        o += mix(c, uLitC * t.r, 0.22 * (1.0 - leaf)) * uLamp * uLampPower * (vL.x * (0.55 + 0.6 * t.r) + vM.y * 1.3) * 0.62;
        o = mix(o, uDisc * (0.25 + 1.25 * t.r * t.r), vM.x * 0.82 * (1.0 - leaf));
        gl_FragColor = vec4(atmosphere(o, vWorld), al);
      }`,
  });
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
  let detail = 1; // drops below 1 on a slow device
  events.on("detail", (d) => { detail = d; });
  events.on("reset", () => { leaks.fill(1); leakMap.needsUpdate = true; });

  const world = {
    clouds, cardMesh, scatter,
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
      for (const c of crowns) {
        const far = Math.hypot(eye.x - c.mid.x, eye.y - c.mid.y, eye.z - c.mid.z);
        c.share = Math.min(1, Math.max(c.least, 1.25 - far / c.reach)) * detail;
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

// Cherry bark: satin skin in level bands, short pale scars across it, and where it
// is old, plates with deep cracks between them and layers that have begun to peel.
// Stored as square roots, so that the dark parts keep their detail; alpha is height.
function barkMaps(paint, uniforms, size, art, THREE) {
  const map = paint.shader(size, /* glsl */ `
    uniform sampler2D uNoise; uniform vec3 uCrack, uBark, uRidge;
    float n(vec2 p) { return texture2D(uNoise, p).r; }
    float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // Plates: how far to the next crack, and a number for each plate. n: how many fit, so the tile repeats.
    vec2 plates(vec2 p, vec2 n) {
      vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0, id = 0.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y)), c = mod(i + o, n), q = o + 0.12 + 0.76 * vec2(h1(c + 1.7), h1(c + 7.3)) - f; float d = length(q);
        if (d < a) { b = a; a = d; id = h1(c + 3.1); } else b = min(b, d);
      }
      return vec2(b - a, id);
    }
    void main() {
      vec2 u = vUv, warp = vec2(n(u * vec2(2.0, 3.0)) - 0.5, n(u.yx * vec2(3.0, 2.0) + 0.4) - 0.5);
      float fine = texture2D(uNoise, u * vec2(7.0, 11.0)).g, grain = texture2D(uNoise, u * vec2(5.0, 23.0) + warp * 0.1).g;
      vec2 big = plates(u * vec2(4.0, 5.0) + warp * 1.5 + (fine - 0.5) * 0.16, vec2(4.0, 5.0)), sm = plates(u * vec2(7.0, 13.0) + warp * 2.0 + (fine - 0.5) * 0.3, vec2(7.0, 13.0));
      float old = smoothstep(0.40, 0.60, n(u + 0.13)); // where the bark is old
      float crack = max((1.0 - smoothstep(0.02, 0.17, big.x)) * (0.35 + 0.65 * old), (1.0 - smoothstep(0.02, 0.16, sm.x)) * 0.62 * old);
      // Level bands, and thin layers peeling along them.
      float band = n(vec2(u.x, u.y * 9.0) + warp * 0.12) * 0.65 + texture2D(uNoise, vec2(u.x * 2.0, u.y * 27.0) + warp * 0.2).r * 0.35;
      float peel = smoothstep(0.485, 0.515, n(vec2(u.x * 2.0, u.y * 7.0) + warp * 0.25 + 0.6)), peel2 = smoothstep(0.49, 0.51, texture2D(uNoise, vec2(u.x * 3.0, u.y * 16.0) + warp * 0.2).b);
      // Scars: lens shapes across the trunk, gathered in rows.
      float scar = 0.0;
      for (int i = 0; i < 3; i++) {
        vec2 g = vec2(5.0 + float(i) * 4.0, 25.0 + float(i) * 21.0), p = u * g + vec2(0.0, warp.x * 1.2); p.x += h1(vec2(mod(floor(p.y), g.y), 2.0 + float(i)));
        vec2 id = mod(floor(p), g), f = fract(p) - 0.5; float wide = 0.20 + 0.27 * h1(id + 5.0), x = f.x / wide;
        scar = max(scar, step(0.40, h1(vec2(id.y, float(i)))) * step(0.42, h1(id + float(i) * 17.0)) * smoothstep(0.0, 0.10, (0.30 - 0.07 * float(i)) * (1.0 - x * x) * step(abs(x), 1.0) - abs(f.y + (fine - 0.5) * 0.2)));
      }
      scar *= 1.0 - crack;
      float h = 0.50 + 0.16 * (big.y - 0.5) + 0.12 * old * (sm.y - 0.5) + 0.16 * (band - 0.5) + 0.09 * (peel - 0.5) + 0.05 * (peel2 - 0.5) + 0.10 * (grain - 0.5) + 0.08 * (fine - 0.5) + 0.17 * scar - 0.48 * crack;
      vec3 c = mix(uCrack * 0.55, uCrack, smoothstep(0.02, 0.26, h)); c = mix(c, uBark, smoothstep(0.24, 0.62, h)); c = mix(c, uRidge, smoothstep(0.58, 0.92, h) * 0.55);
      c *= mix(vec3(1.10, 0.84, 0.84), vec3(0.94, 0.96, 1.06), smoothstep(0.35, 0.65, n(u * 2.0 + 0.3) * 0.6 + big.y * 0.4)); // some plates redder, some greyer
      c *= 1.12 + 0.56 * band; c = mix(c, uRidge * vec3(1.0, 0.80, 0.72) * (0.75 + 0.35 * fine), scar * 0.62);
      gl_FragColor = vec4(sqrt(c), clamp(h, 0.0, 1.0));
    }`, { repeat: true, sharp: 8, uniforms: { uNoise: uniforms.uNoise, uCrack: { value: new THREE.Color(art.wood.crack) }, uBark: { value: new THREE.Color(art.wood.bark) }, uRidge: { value: new THREE.Color(art.wood.ridge) } } });
  const normal = paint.shader(size, /* glsl */ `
    uniform sampler2D tex; uniform float px;
    float h(vec2 o) { return texture2D(tex, vUv + o * px).a; }
    void main() { vec2 d = vec2(h(vec2(-1.0, 0.0)) - h(vec2(1.0, 0.0)), h(vec2(0.0, -1.0)) - h(vec2(0.0, 1.0))) * ${(5 * (size / 1024) ** 0.6).toFixed(2)}; gl_FragColor = vec4(normalize(vec3(d, 1.0)) * 0.5 + 0.5, 1.0); }`,
  { repeat: true, sharp: 8, uniforms: { tex: { value: map }, px: { value: 1 / size } } });
  return { map, normal };
}

// One petal as a small cupped grid. Its tip has a notch.
function petalGrid(across, along, broad = 0.43) {
  const pos = [], idx = [], info = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const u = (i / across) * 2 - 1, t = j / along, w = 0.07 + broad * Math.sin(Math.PI * t ** 0.85 * 0.86);
    pos.push(u * w, t * (1 - t * (0.2 * Math.exp(-((u / 0.24) ** 2)) + 0.09 * u * u)), 0.3 * t * t + 0.16 * u * u * t); info.push(t, u);
    if (i && j) { const q = j * (across + 1) + i; idx.push(q - 1, q - across - 2, q, q, q - across - 2, q - across - 1); }
  }
  return { pos, idx, info };
}

// The blossom cards, painted once from real flowers of five petals. `map`: red is
// light and dark, green the deep pink heart, blue twigs (half) and leaves (full).
// `face`: which way each petal looks, so that a flat card is lit like flowers.
// Three by two tiles of sprays on top; below, four hanging sprays, leaves and two single clusters.
function sprays(ctx, size) {
  const { THREE, paint } = ctx, rnd = mulberry(8), range = (a, b) => a + rnd() * (b - a);
  const geo = new THREE.BufferGeometry(), pos = [], info = [], idx = [], one = size > 512 ? petalGrid(6, 5, 0.38) : petalGrid(4, 3, 0.38);
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * TAU, c = Math.cos(a), s = Math.sin(a), base = pos.length / 3;
    for (let i = 0; i < one.pos.length; i += 3) { const [x, y, z] = one.pos.slice(i, i + 3); pos.push(x * c - y * s, x * s + y * c, z); }
    info.push(...one.info); idx.push(...one.idx.map((k) => k + base));
  }
  for (let i = 0; i < 9; i++) { // stamens
    const a = (i / 9) * TAU + 0.3, l = 0.34 + 0.1 * (i % 3), base = pos.length / 3, c = Math.cos(a), s = Math.sin(a);
    pos.push(-s * 0.03, c * 0.03, 0.05, s * 0.03, -c * 0.03, 0.05, c * l - s * 0.05, s * l + c * 0.05, 0.42, c * l + s * 0.05, s * l - c * 0.05, 0.42);
    info.push(-1, 0, -1, 0, -2, 0, -2, 0); idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 0.3, 0.42, 0.1, 0, 0.45, 0, -0.3, 0.42, 0.1, 0, 1, 0.06], 3)); leafGeo.setAttribute("aInfo", new THREE.Float32BufferAttribute([0.3, 0, 0.6, 0, 0.45, 0, 0.6, 0, 1, 0], 2)); leafGeo.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3]); leafGeo.computeVertexNormals();
  const twigGeo = new THREE.BufferGeometry();
  twigGeo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.35, 1, 0, -0.35, 1, 0], 3)); twigGeo.setAttribute("aInfo", new THREE.Float32BufferAttribute([0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0], 2)); twigGeo.setIndex([0, 1, 2, 0, 2, 3]); twigGeo.computeVertexNormals();

  const flowers = [], leaves = [], twigs = [], o = new THREE.Object3D(), z = new THREE.Vector3(0, 0, 1), d = new THREE.Vector3();
  const flower = (x, y, h, r, dx, dy, dz, light) => {
    o.position.set(x, y, h); o.quaternion.setFromUnitVectors(z, d.set(dx, dy, dz).normalize()); o.rotateZ(rnd() * 6.28); o.scale.setScalar(r * range(0.86, 1.12)); o.updateMatrix();
    flowers.push([o.matrix.clone(), light * range(0.9, 1.06)]);
  };
  const leaf = (x, y, h, l, a, tilt, light) => { o.position.set(x, y, h); o.rotation.set(0, 0, a - Math.PI / 2); o.rotateX(tilt); o.scale.set(l, l, l); o.updateMatrix(); leaves.push([o.matrix.clone(), light]); };
  const twig = (x0, y0, x1, y1, w, h) => { o.position.set(x0, y0, h); o.rotation.set(0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); o.scale.set(w, Math.hypot(x1 - x0, y1 - y0), 1); o.updateMatrix(); twigs.push([o.matrix.clone(), 1]); };
  const petals = [], petal = (x, y, r) => { o.position.set(x, y, 0.02); o.rotation.set(0, 0, rnd() * 6.28); o.rotateX(range(-0.9, 0.9)); o.scale.setScalar(r); o.updateMatrix(); petals.push([o.matrix.clone(), range(0.85, 1)]); };
  const F = 0.0185; // the size of one flower: big enough to count its petals from the next branch
  for (let k = 0; k < 6; k++) {
    const cx = ((k % 3) + 0.5) / 3, cy = (Math.floor(k / 3) + 1.5) / 3, R = 0.158, loose = k > 3, ph = rnd() * 6, main = rnd() * 6.28;
    // A lumpy heap of flowers: dark ones underneath, bright ones on top, and an edge that
    // comes apart into single flowers and petals. The two loose tiles are only edge.
    const lump = (a) => 0.70 + 0.10 * Math.sin(a * 2 + ph) + 0.09 * Math.sin(a * 5 + ph * 2) + 0.06 * Math.sin(a * 9 + ph);
    const put = (a, q, low, r) => {
      const h = 0.12 * Math.sqrt(Math.max(0, 1 - q * q)) - low, w = 0.55 * q;
      flower(cx + Math.cos(a) * q * R, cy + Math.sin(a) * q * R, h + rnd() * 0.012, r, Math.cos(a) * w + range(-0.42, 0.42), Math.sin(a) * w + range(-0.42, 0.42), 0.95, low ? range(0.34, 0.52) : range(0.74, 1));
    };
    for (let i = 0; i < 9; i++) { const a = main + (i % 2 ? Math.PI : 0) + range(-0.8, 0.8), q = range(0.6, 0.95); twig(cx, cy, cx + Math.cos(a) * q * R, cy + Math.sin(a) * q * R, 0.0026, -0.08); }
    if (loose) for (let i = 0; i < 46; i++) { const t = range(-0.94, 0.94), q = Math.abs(t); put(main + (t < 0 ? Math.PI : 0) + range(-0.62, 0.62) * (1.25 - q), Math.min(0.9, q), i % 3 ? 0 : 0.05, F * range(0.8, 1.1)); }
    else {
      for (let i = 0; i < 70; i++) { const a = i * 2.39996 + ph; put(a, Math.sqrt((i + 0.5) / 70) * lump(a), 0.05, F * 1.05); }
      for (let i = 0; i < 84; i++) { const a = i * 2.39996 + ph + 1; put(a, Math.sqrt((i + 0.5) / 84) * lump(a) * 1.05, 0, F * range(0.85, 1.12)); }
      for (let i = 0; i < 20; i++) { const a = rnd() * 6.28; put(a, Math.min(0.9, lump(a) * range(1.02, 1.28)), 0, F * range(0.6, 0.9)); }
    }
    for (let i = 0; i < 12; i++) { const a = rnd() * 6.28, q = range(0.78, 0.97); petal(cx + Math.cos(a) * q * R, cy + Math.sin(a) * q * R, F * range(0.55, 0.8)); }
    for (let i = 0; i < 2; i++) { const a = rnd() * 6.28; leaf(cx + Math.cos(a) * 0.66 * R, cy + Math.sin(a) * 0.66 * R, -0.01, range(0.030, 0.038), a + range(-0.6, 0.6), 0.4, 0.8); }
  }
  for (let k = 0; k < 4; k++) { // hanging sprays, thinner toward the end
    const cx = (k + 0.5) / 8, top = 0.330, len = 0.31, ph = rnd() * 6, at = (t) => cx + Math.sin(t * 3 + ph) * 0.012 * t;
    for (let i = 0; i < 12; i++) twig(at(i / 12), top - len * (i / 12), at((i + 1) / 12), top - len * ((i + 1) / 12), 0.0024 * (1.2 - i / 16), -0.05);
    for (let i = 0; i < 17; i++) {
      const t = 0.03 + 0.93 * (i / 17) + range(-0.02, 0.02), wide = 0.040 * (1 - 0.72 * t), n = Math.round(5 - 3 * t);
      for (let j = 0; j < n; j++) { const a = rnd() * 6.28, s = wide * Math.sqrt(rnd()); flower(at(t) + Math.cos(a) * s, top - len * t + Math.sin(a) * s * 0.7, rnd() * 0.03, F * 0.95 * (1 - 0.35 * t), Math.cos(a) * 0.8, -0.35 + Math.sin(a) * 0.4, 0.8, range(0.5, 1)); }
    }
  }
  for (let i = 0; i < 150; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 150), h = 0.12 * (1 - q * q); leaf(0.66667 + Math.cos(a) * q * 0.118, 0.16667 + Math.sin(a) * q * 0.112, h, range(0.030, 0.050), a + range(-0.9, 0.9), range(-0.2, 0.9), 0.35 + 0.65 * (1 - q) * rnd() + 0.2 * q); }
  for (let k = 0; k < 2; k++) {
    const cx = 0.91667, cy = (k + 0.5) / 6, n = 9 - k * 5;
    for (let j = 0; j < n; j++) { const b = j * 2.39996 + k, s = j || k ? (k ? 0.044 : 0.045 * Math.sqrt(j / n) + 0.008) : 0; twig(cx, cy - 0.02, cx + Math.cos(b) * s, cy + Math.sin(b) * s, 0.002, -0.05); flower(cx + Math.cos(b) * s, cy + Math.sin(b) * s, 0.02 - s * 0.3, 0.0235, Math.cos(b) * s * 20, Math.sin(b) * s * 20, 0.9, range(0.8, 1)); }
    for (let j = 0; j < 5; j++) { const a = rnd() * 6.28; petal(cx + Math.cos(a) * 0.066, cy + Math.sin(a) * 0.066, 0.012); }
    leaf(cx, cy, -0.02, 0.05, rnd() * 6.28, 0.3, 0.6);
  }

  const loosePetal = new THREE.BufferGeometry();
  loosePetal.setAttribute("position", new THREE.Float32BufferAttribute(one.pos, 3)); loosePetal.setAttribute("aInfo", new THREE.Float32BufferAttribute(one.info, 2)); loosePetal.setIndex(one.idx); loosePetal.computeVertexNormals();

  const face = { value: 0 }, set = new THREE.Scene();
  const mat = (kind) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uFacing: face }, defines: { KIND: kind },
    vertexShader: "attribute vec2 aInfo; attribute float aLight; varying vec2 vI; varying vec3 vN; varying float vL; void main(){ vI = aInfo; vL = aLight; vN = mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform float uFacing; varying vec2 vI; varying vec3 vN; varying float vL;
      void main() {
        vec3 n = normalize(vN); if (n.z < 0.0) n = -n;
        if (uFacing > 0.5) { gl_FragColor = vec4(n.xy * 0.5 + 0.5, n.z, 1.0); return; }
        #if KIND == 0
          float t = max(vI.x, 0.0), vein = 0.05 * cos(vI.y * 19.0) * t, light = vL * (0.60 + 0.40 * smoothstep(0.0, 0.85, t) - vein) * (0.70 + 0.30 * n.z) * (1.0 - 0.20 * smoothstep(0.62, 1.0, abs(vI.y)) * smoothstep(0.1, 0.4, t)), heart = 0.78 * smoothstep(0.46, 0.04, t) + 0.10 * vein;
          if (vI.x < -0.5) { light = vI.x < -1.5 ? 1.0 : 0.8; heart = vI.x < -1.5 ? 1.0 : 0.55; } // stamens: full green is pollen
          gl_FragColor = vec4(light, heart, 0.0, 1.0);
        #elif KIND == 1
          gl_FragColor = vec4(vL * (0.5 + 0.5 * vI.x) * (0.6 + 0.4 * n.z), 0.0, 1.0, 1.0);
        #else
          gl_FragColor = vec4(0.5, 0.0, 0.5, 1.0);
        #endif
      }`,
  });
  [[geo, flowers, 0], [loosePetal, petals, 0], [leafGeo, leaves, 1], [twigGeo, twigs, 2]].forEach(([g, list, kind]) => {
    const mesh = new THREE.InstancedMesh(g, mat(kind), list.length);
    list.forEach(([m], i) => mesh.setMatrixAt(i, m));
    g.setAttribute("aLight", new THREE.InstancedBufferAttribute(Float32Array.from(list, (l) => l[1]), 1));
    mesh.frustumCulled = false; set.add(mesh);
  });
  const map = paint.scene(size, set, { empty: [0.75, 0.12, 0] });
  face.value = 1;
  return { map, face: size > 512 ? paint.scene(size, set, { empty: [0.5, 0.5, 1] }) : null };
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
