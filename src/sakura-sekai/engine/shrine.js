// What people built in the grove, and the stones: a gate, lanterns along the path,
// rope and paper round the old tree, stepping stones, rocks, and dumplings set out
// for the moon. All of it is one mesh with one material.
import { AXIS, axisAt, GATE, HOUSE, housePoint, mulberry } from "./grove.js";
import { buildHouse } from "./house.js";
import { walkPath } from "./ground.js";
import { merge } from "./world.js";

const TAU = Math.PI * 2;
// What a surface is made of, beside its colour: moss may grow on it, it stays clean, it glows, or it is paper in the wind.
const MOSSY = 0, TRODDEN = 0.05, UPRIGHT = 0.14, ACROSS = 0.18, CLEAN = 0.25, ROPE = 0.3, THATCH = 0.38, GLOW = 0.55, PAPER = -1; // UPRIGHT and ACROSS: wood, and which way its grain runs

export function createShrine(ctx, ground) {
  const { THREE, scene, look, art, quality, grove } = ctx, { heightAt } = grove, fine = { low: 0, mid: 1, high: 2 }[quality];
  const rnd = mulberry(77), range = (a, b) => a + rnd() * (b - a), parts = [], tone = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z);
  const STONE = art.ground.stone, WOOD = 0x75626c, STRAW = 0xd9bf8c, WHITE = 0xf6f1fb;

  // Adds one piece. Flat pieces keep hard edges. `move` puts it in the world.
  const o = new THREE.Object3D(), place = new THREE.Matrix4(); let size = 1; // place, size: moves and enlarges everything that is added
  function add(geo, colour, kind, { at = [0, 0, 0], turn = [0, 0, 0], hard = false, sway } = {}) {
    let g = geo;
    if (hard && g.index) { g = g.toNonIndexed(); g.computeVertexNormals(); }
    o.position.set(...at); o.rotation.set(...turn); o.updateMatrix(); g.applyMatrix4(o.matrix).applyMatrix4(place);
    const n = g.attributes.position.count, a = new Float32Array(n * 4); tone.set(colour);
    for (let i = 0; i < n; i++) a.set([tone.r, tone.g, tone.b, kind], i * 4);
    g.setAttribute("aTone", new THREE.BufferAttribute(a, 4));
    g.setAttribute("aSway", new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => (sway?.(i) ?? 0) * size), 1));
    g.deleteAttribute("uv");
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    parts.push(g);
    return g;
  }
  const box = (w, h, d, n = 1) => new THREE.BoxGeometry(w, h, d, n, 1, 1);
  const post = (top, bottom, h, sides = 6) => new THREE.CylinderGeometry(top, bottom, h, sides, 1);

  // ---------- the gates ----------
  // The same gate twice: one that she walks through, and one out in the lake, as tall
  // as a house of ten floors, that the moon rises behind.
  function gate(cx, cz, s, wood = WOOD, stone = STONE) {
    const { half } = GATE, x = 0, y = 0, z = 0;
    place.makeScale(s, s, s).setPosition(cx, 0, cz); size = s;
    for (const s of [-1, 1]) {
      const px = x + s * half;
      add(post(0.27, 0.34, 0.34, 16), stone, MOSSY, { at: [px, 0.13, z] });
      add(new THREE.CylinderGeometry(0.145, 0.19, 4.25, [10, 14, 18][fine], 6), wood, UPRIGHT, { at: [px - s * 0.09, y + 2.2, z], turn: [0, 0, s * 0.042] });
      add(box(0.5, 0.09, 0.34), wood, ACROSS, { at: [px - s * 0.17, y + 4.18, z], hard: true });
    }
    add(box(half * 2 + 1.15, 0.25, 0.16), wood, ACROSS, { at: [x, y + 3.36, z], hard: true });
    for (const s of [-1, 1]) add(box(0.10, 0.12, 0.26), wood, CLEAN, { at: [x + s * (half + 0.02), y + 3.5, z], hard: true }); // wedges
    // Two beams on top; they rise toward their ends.
    for (const [w, h, d, up, lift] of [[half * 2 + 1.5, 0.2, 0.32, 4.32, 0.13], [half * 2 + 2.15, 0.2, 0.5, 4.52, 0.2]]) {
      const g = box(w, h, d, 14), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const u = (p.getX(i) / w) * 2; p.setY(i, p.getY(i) + lift * u * u); if (Math.abs(u) > 0.99) p.setX(i, p.getX(i) + Math.sign(u) * p.getY(i) * 0.4); }
      add(g, wood, ACROSS, { at: [x, y + up, z], hard: true });
    }
    add(box(0.42, 0.72, 0.09), 0x4a3b48, CLEAN, { at: [x, y + 3.88, z + 0.1], turn: [0.1, 0, 0], hard: true });
    add(box(0.32, 0.6, 0.03), 0x8d7682, CLEAN, { at: [x, y + 3.88, z + 0.155], turn: [0.1, 0, 0], hard: true });
    add(new THREE.CircleGeometry(0.105, 24), 0xffe6b0, GLOW, { at: [x, y + 3.95, z + 0.18], turn: [0.1, 0, 0] }); // the moon it was built for
    const hang = []; for (let i = 0; i <= 26; i++) { const u = (i / 26) * 2 - 1; hang.push(V(x + u * (half - 0.16), y + 3.13 - 0.34 * (1 - u * u), z + 0.14)); }
    rope(hang, (t) => 0.035 + 0.055 * Math.sin(Math.PI * t) ** 0.7);
    for (const u of [-0.62, -0.21, 0.21, 0.62]) paper(V(x + u * (half - 0.16), y + 3.10 - 0.34 * (1 - u * u), z + 0.2), 0, 0.92);
    for (const u of [-0.42, 0, 0.42]) tassel(V(x + u * (half - 0.16), y + 3.10 - 0.34 * (1 - u * u), z + 0.14));
    place.identity(); size = 1;
  }
  gate(GATE.x, GATE.z, 1); gate(AXIS, -168, 7, 0x20142c, 0x241c34); // far out it has to stand dark before the moon

  // ---------- rope, paper, straw ----------
  function rope(points, thick, closed = false) {
    const n = points.length, sides = fine ? 9 : 6, pos = [], idx = [], strand = [], t = V(), up = V(0, 1, 0), a = V(), b = V(), steps = [2, 3, 4][fine], at = V();
    const line = new THREE.CatmullRomCurve3(points, closed), long = line.getLength(), rings = n * steps;
    for (let i = 0; i <= rings; i++) {
      line.getPointAt(i / rings, at); line.getTangentAt(i / rings, t); a.crossVectors(up, t).normalize(); b.crossVectors(t, a);
      for (let k = 0; k <= sides; k++) {
        const an = (k / sides) * TAU, r = thick(i / rings);
        strand.push(an * 3 + (i / rings) * long * 26); // the shader draws the strands
        pos.push(at.x + (a.x * Math.cos(an) + b.x * Math.sin(an)) * r, at.y + (a.y * Math.cos(an) + b.y * Math.sin(an)) * r, at.z + (a.z * Math.cos(an) + b.z * Math.sin(an)) * r);
        if (i && k) { const q = i * (sides + 1) + k, p = q - sides - 1; idx.push(p - 1, p, q - 1, p, q, q - 1); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, STRAW, ROPE, { sway: (i) => strand[i] });
  }
  // A strip of white paper folded into a lightning bolt. `face`: which way it looks.
  function paper(p, face, size = 1) {
    const pos = [], idx = [], fall = [], w = 0.11, h = 0.17;
    for (let i = 0; i < 4; i++) {
      const x = [0, 0.075, 0.015, 0.09][i] - 0.05, y = -i * h * 0.86, z = (i % 2 ? 0.018 : -0.012), n = pos.length / 3;
      pos.push(x - w / 2, y, z, x + w / 2, y - 0.045, z + 0.02, x + w / 2 + 0.02, y - h - 0.045, z + 0.02, x - w / 2 + 0.02, y - h, z); fall.push(-y, -y, h - y, h - y);
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
    const count = pos.length / 3; pos.push(...pos); fall.push(...fall); idx.push(...idx.map((k, i, all) => all[i - (i % 3) + 2 - (i % 3)] + count)); // the other side
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.scale(size, size, size);
    add(g, WHITE, PAPER, { at: [p.x, p.y, p.z], turn: [0, face, 0], sway: (i) => fall[i] * size * 0.3 });
  }
  function tassel(p) {
    const g = new THREE.CylinderGeometry(0.022, 0.06, 0.34, fine ? 8 : 5, 1), q = g.attributes.position;
    add(g, STRAW, PAPER, { at: [p.x, p.y - 0.2, p.z], sway: (i) => 0.2 * (p.y - q.getY(i)) });
  }

  // ---------- the old tree wears a rope ----------
  {
    const old = grove.trees[0], up = 2.35, c = axisAt(old, up, {}), y = old.y + up, r = old.r * (1 - 0.72 * (up / old.height)) * 1.13, ring = [];
    for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; ring.push(V(c.x + Math.cos(a) * r, y + 0.05 * Math.sin(a * 2), c.z + Math.sin(a) * r)); }
    rope(ring, () => 0.12, true);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.42; paper(V(c.x + Math.cos(a) * (r + 0.13), y - 0.03, c.z + Math.sin(a) * (r + 0.13)), Math.PI / 2 - a, 1.25); tassel(V(c.x + Math.cos(a + 0.45) * (r + 0.1), y - 0.04, c.z + Math.sin(a + 0.45) * (r + 0.1))); }
  }

  // ---------- stone lanterns ----------
  for (const l of grove.lamps) {
    if (!l.stone) continue;
    const { x, z } = l, y = l.y - 1.24, spin = range(0, TAU), put = (g, up, options) => add(g, STONE, MOSSY, { at: [x, y + up, z], turn: [0, spin, 0], hard: true, ...options });
    put(post(0.27, 0.33, 0.2), 0.06); put(post(0.17, 0.24, 0.1), 0.2); put(post(0.115, 0.15, 0.66, 10), 0.56, { hard: false }); put(post(0.155, 0.155, 0.06, 10), 0.58, { hard: false });
    put(post(0.31, 0.16, 0.17), 0.97); put(post(0.25, 0.25, 0.045), 1.07);
    for (let k = 0; k < 6; k++) { const a = spin + (k / 6) * TAU; add(box(0.055, 0.31, 0.055), STONE, MOSSY, { at: [x + Math.sin(a) * 0.19, y + 1.24, z + Math.cos(a) * 0.19], turn: [0, a, 0], hard: true }); } // open between six posts, with a small light inside
    put(post(0.16, 0.42, 0.17), 1.47); put(post(0.42, 0.40, 0.035), 1.375); put(post(0.05, 0.15, 0.07), 1.58); put(new THREE.SphereGeometry(0.075, 8, 6), 1.67, { hard: false });
  }

  // ---------- stones ----------
  // A ball with pieces struck off.
  function rock(x, z, r, tall = 0.8, sink = 0.3) {
    const more = r > 0.34 ? fine : 0, g = new THREE.SphereGeometry(1, [7, 10, 13][more], [5, 7, 9][more]), p = g.attributes.position, cuts = Array.from({ length: 9 }, () => [V(range(-1, 1), range(-0.4, 1), range(-1, 1)).normalize(), range(0.62, 0.86)]), v = V(), wide = range(0.85, 1.25), y = heightAt(x, z);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + 0.10 * Math.sin(v.x * 3.1 + x) * Math.cos(v.z * 2.7 + z) + 0.05 * Math.sin(v.y * 7 + v.x * 5 + x);
      v.multiplyScalar(k); for (const [n, d] of cuts) { const over = v.dot(n) - d; if (over > 0) v.addScaledVector(n, -over * 0.9); }
      p.setXYZ(i, v.x * r * wide, v.y * r * tall, (v.z * r) / wide);
    }
    g.computeVertexNormals();
    add(g, STONE, MOSSY, { at: [x, y + r * tall * (0.72 - sink), z], turn: [range(-0.15, 0.15), rnd() * TAU, range(-0.15, 0.15)] });
    if (r > 0.5) grove.blocks.push({ x, z, r: r * 0.85, top: y + r * tall * 1.2 });
  }
  for (const p of grove.islets) for (let i = 0; i < [5, 8, 11][fine]; i++) { const a = rnd() * TAU, d = p.r * range(0.45, 1.15), r = i < 2 ? range(0.6, 1.0) : range(0.14, 0.46); rock(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, r, i < 2 ? 1.05 : 0.7); }
  for (let i = 0, made = 0; made < [16, 26, 40][fine] && i < 400; i++) {
    const a = rnd() * TAU, d = 7 + 50 * Math.sqrt(rnd()), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!ground.clear(x, z, 1.2) || grove.trees.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 1.4)) continue;
    if (Math.abs(x - AXIS) < 3.6 && z < -12) continue; // her first way, straight at the moon
    made++; const r = range(0.3, 1.05); rock(x, z, r, range(0.6, 0.95));
    for (let k = 0; k < 2; k++) { const b = rnd() * TAU; rock(x + Math.cos(b) * r * 1.35, z + Math.sin(b) * r * 1.35, r * range(0.25, 0.45)); if (k) ground.bush?.(x + Math.cos(b + 2) * r * 1.2, z + Math.sin(b + 2) * r * 1.2, r * 0.6); }
  }
  // Stepping stones: flat, a pace apart, never in a straight line.
  const way = walkPath();
  for (let i = 6, k = 0; i < way.length - 4; i += 4, k++) {
    if (k > 12 && rnd() < 0.35) continue; // some have sunk away further on
    const [x, z] = way[i], [nx, nz] = way[Math.min(way.length - 1, i + 1)], l = Math.hypot(nx - x, nz - z) || 1, off = (k % 2 ? 0.17 : -0.17) + range(-0.05, 0.05), px = x - ((nz - z) / l) * off, pz = z + ((nx - x) / l) * off, r = range(0.25, 0.36), n = [9, 14, 20][fine], pos = [], idx = [], ph = rnd() * 6;
    const y0 = heightAt(px, pz);
    for (const [s, h] of [[0, 0.055], [0.62, 0.052], [0.93, 0.036], [1.02, -0.05]]) for (let j = 0; j < n; j++) { const a = (j / n) * TAU, w = r * s * (1 + 0.12 * Math.sin(a * 2 + ph) + 0.07 * Math.sin(a * 3 + ph * 2) + 0.03 * Math.sin(a * 7 + ph)), qx = px + Math.cos(a) * w * 1.15, qz = pz + Math.sin(a) * w; pos.push(qx, y0 + h + (heightAt(qx, qz) - y0) * 0.8, qz); }
    for (let q = 1; q < 4; q++) for (let j = 0; j < n; j++) { const a = q * n + j, b = q * n + ((j + 1) % n); idx.push(a - n, b, a, a - n, b - n, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, STONE, TRODDEN);
  }

  // ---------- for the moon ----------
  { // a stand with rice dumplings, and silver grass in a jar
    const x = 1.75, z = 3.55, y = heightAt(x, z);
    rock(x, z, 0.52, 0.42, 0.42); const top = y + 0.27;
    add(box(0.30, 0.17, 0.30), 0xd9b48c, CLEAN, { at: [x, top + 0.08, z], turn: [0, 0.5, 0], hard: true }); add(box(0.42, 0.03, 0.42), 0xe6c69e, CLEAN, { at: [x, top + 0.18, z], turn: [0, 0.5, 0], hard: true });
    for (const [n, h, gap] of [[3, 0.235, 0.088], [2, 0.305, 0.088], [1, 0.375, 0]]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = (i - (n - 1) / 2) * gap, b = (j - (n - 1) / 2) * gap; add(new THREE.SphereGeometry(0.046, fine ? 10 : 7, fine ? 8 : 5), 0xfff6ea, CLEAN, { at: [x + a * 0.88 + b * 0.48, top + h, z - a * 0.48 + b * 0.88] }); }
    const jar = [[0.0, 0], [0.07, 0], [0.095, 0.09], [0.075, 0.2], [0.045, 0.25], [0.055, 0.29], [0.04, 0.28]].map(([a, b]) => new THREE.Vector2(a, b)); add(new THREE.LatheGeometry(jar, 12), 0x6f78b8, CLEAN, { at: [x + 0.42, top - 0.05, z - 0.12] });
    plumes(x + 0.42, top + 0.2, z - 0.12, 7, 0.85);
  }
  // Silver grass: thin stalks with a feather at the end, bent by the wind.
  function plumes(x, y, z, n, size) {
    const pos = [], idx = [], fall = [], at = V(), side = V();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rnd(), l = size * range(0.75, 1.2), out = range(0.12, 0.42), s = rnd() * TAU;
      const line = (steps, wide, from) => {
        for (let k = 0; k <= steps; k++) {
          const t = k / steps, w = wide(t); from(t, at);
          pos.push(at.x - side.x * w, at.y, at.z - side.z * w, at.x + side.x * w, at.y, at.z + side.z * w); const f = ((at.y - y) / l) ** 2 * 0.4 * size; fall.push(f, f);
          if (k) { const q = pos.length / 3 - 4; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        }
      };
      const stalk = (t, p) => p.set(x + Math.cos(a) * out * l * t * t, y + l * (t - 0.16 * t * t * out), z + Math.sin(a) * out * l * t * t);
      side.set(Math.cos(s), 0, Math.sin(s)); line(4, (t) => 0.0045 - 0.002 * t, stalk);
      for (let h = 0, hairs = fine > 1 ? 9 : 6; h < hairs; h++) { // the feather: hairs that leave the stalk one after another and droop to one side
        const u = 0.66 + 0.34 * (h / hairs), long = 0.30 * size * (1.15 - 0.5 * (h / hairs)), b = a + range(-0.7, 0.7), start = stalk(u, V());
        side.set(Math.cos(s + h * 1.7), 0, Math.sin(s + h * 1.7)); line(3, (t) => 0.011 * size * Math.sin(Math.PI * (0.18 + 0.8 * t)), (t, p) => p.set(start.x + Math.cos(b) * long * t * 0.62, start.y + long * (0.75 * t - 0.62 * t * t), start.z + Math.sin(b) * long * t * 0.62));
      }
    }
    const count = pos.length / 3; pos.push(...pos); fall.push(...fall); idx.push(...idx.map((k, i, all) => all[i - (i % 3) + 2 - (i % 3)] + count));
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, 0xf0dcc8, PAPER, { sway: (i) => fall[i] });
  }
  for (const p of grove.islets) for (let i = 0; i < [3, 5, 8][fine]; i++) { const a = rnd() * TAU, d = p.r * range(0.05, 0.8), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (ground.clear(x, z, 0.2)) plumes(x, heightAt(x, z) - 0.03, z, 7, range(1.0, 1.5)); }

  // ---------- Grandma's house ----------
  {
    const floor = heightAt(HOUSE.x, HOUSE.z) + HOUSE.floor;
    buildHouse({
      THREE, add, fine, rnd, kinds: { MOSSY, UPRIGHT, ACROSS, CLEAN, ROPE, GLOW, THATCH },
      place: new THREE.Matrix4().makeRotationY(HOUSE.yaw).setPosition(HOUSE.x, floor, HOUSE.z),
      ground: (x, z) => { const p = housePoint(x, z); return heightAt(p.x, p.z) - floor; },
    });
  }

  // ---------- one material, a mesh for each part of the grove ----------
  // Most frames see two or three of the parts, and so does the shadow of the moon.
  const groups = new Map(), triangles = parts.reduce((n, g) => n + g.index.count / 3, 0);
  for (const g of parts) {
    g.computeBoundingBox(); const { min, max } = g.boundingBox, x = (min.x + max.x) / 2, z = (min.z + max.z) / 2, id = z < -90 ? "gate" : Math.hypot(x, z) < 13 ? "middle" : `${x < 0 ? "left" : "right"} ${z < 0 ? "far" : "near"}`;
    if (!groups.has(id)) groups.set(id, []); groups.get(id).push(g);
  }
  const stuff = look.solid({
    color: 0xffffff, roughness: 0.88,
    extra: Object.assign((s) => {
      Object.assign(s.uniforms, { uMoss: { value: new THREE.Color(art.wood.moss) }, uFallen: { value: ctx.palette.color.petal }, uScatter: { value: ctx.world.scatter } });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aTone; attribute float aSway; uniform vec4 uWind; uniform float uTime; varying vec4 vTone; varying vec3 vUp; varying float vStrand;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n vTone = aTone; vUp = normal; vStrand = aSway; { float s = position.x * 3.1 + position.z * 2.3; if (aTone.a < -0.5) transformed += (uWind.xyz * (0.25 + 1.2 * uWind.w) * (0.6 + 0.6 * sin(uTime * 1.6 + s)) + vec3(sin(uTime * 2.3 + s), 0.0, cos(uTime * 1.9 + s)) * 0.10) * aSway; }");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uMoss, uFallen; uniform sampler2D uScatter; varying vec4 vTone; varying vec3 vUp; varying float vStrand; float bumps = 0.0, soaked = 0.0;")
        .replace("#include <map_fragment>", /* glsl */ `
          { vec3 k = abs(vUp) + 0.01; k /= k.x + k.y + k.z; vec3 p = vWorld;
            vec4 n1 = texture2D(uNoise, p.zy * 0.35) * k.x + texture2D(uNoise, p.xz * 0.35) * k.y + texture2D(uNoise, p.xy * 0.35) * k.z;
            vec4 n2 = texture2D(uNoise, p.zy * 1.9) * k.x + texture2D(uNoise, p.xz * 1.9) * k.y + texture2D(uNoise, p.xy * 1.9) * k.z;
            float kind = vTone.a, rough = kind < 0.2 && kind > -0.5 ? 1.0 : 0.25;
            diffuseColor.rgb = vTone.rgb * mix(1.0, (0.45 + 0.75 * n2.g + 0.35 * n1.r) * (0.75 + 0.5 * n2.a), rough);
            bumps = (n2.g + 0.6 * n2.a) * rough;
            if (kind > 0.1 && kind < 0.2) { // old wood: long fibres, dark cracks between them
              float around = abs(vUp.x) > abs(vUp.z) ? p.z : p.x; vec2 g = kind < 0.16 ? vec2(around * 2.6, p.y * 0.16) : vec2((abs(vUp.y) > 0.6 ? p.z : p.y) * 2.6, p.x * 0.16);
              float grain = texture2D(uNoise, g).g, split = smoothstep(0.10, 0.0, abs(texture2D(uNoise, g * vec2(0.8, 0.7) + 0.4).r - 0.5));
              diffuseColor.rgb = vTone.rgb * (0.50 + 0.95 * grain) * (1.0 - 0.6 * split) * (0.8 + 0.4 * n1.r); bumps = grain * 1.2 - split * 1.5;
            }
            if (kind > 0.28 && kind < 0.35) { float twist = abs(sin(vStrand * 0.5)), straw = texture2D(uNoise, vec2(vStrand * 0.35, vStrand * 0.021 + p.y * 2.0)).g; diffuseColor.rgb *= (0.30 + 0.85 * smoothstep(0.0, 0.7, twist)) * (0.7 + 0.6 * straw); bumps = twist * 2.5 + straw; }
            bool thatch = kind > 0.36 && kind < 0.4;
            if (thatch) { // straw: stalks down the slope, laid in courses
              vec2 g = vec2(vStrand * 2.2, p.y * 0.21); float straw = texture2D(uNoise, g).g * 0.55 + texture2D(uNoise, g * vec2(3.3, 1.7)).g * 0.45, course = fract(p.y * 2.4 + 0.5 * n1.r + 0.3 * n2.r);
              diffuseColor.rgb = vTone.rgb * (0.30 + 1.05 * straw) * (0.70 + 0.30 * smoothstep(0.0, 0.3, course)) * (0.75 + 0.5 * n1.r); bumps = straw * 1.8;
            }
            if (thatch || (kind < 0.2 && kind > -0.5)) {
              // Pale rings of lichen, moss where rain stays, petals on top.
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.70, 0.64) * (0.6 + 0.5 * n2.g), smoothstep(0.66, 0.74, n1.a + 0.16 * (n2.r - 0.5)) * (thatch ? 0.08 : 0.55));
              float damp = smoothstep(0.42, 0.62, n1.r + 0.34 * vUp.y + 0.16 * (n2.g - 0.5) - 0.12) * (1.0 - step(0.04, kind) * 0.55);
              diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.35 + 1.0 * n2.g), damp * 0.85); bumps = mix(bumps, n2.g * 1.6, damp);
              vec4 f = texture2D(uScatter, p.xz * 0.55); float lie = smoothstep(0.02, 0.10, 0.36 * smoothstep(0.35, 0.8, n1.r + 0.15) - f.b) * f.a * smoothstep(0.55, 0.85, vUp.y);
              diffuseColor.rgb = mix(diffuseColor.rgb, uFallen * uFallen * (0.55 + 0.6 * f.r), lie); }
            // Stones that stand in the water are dark and shine up to where it splashes.
            if (kind < 0.06) soaked = smoothstep(0.17, 0.05, p.y + (n1.r - 0.5) * 0.14);
            diffuseColor.rgb *= 1.0 - 0.58 * soaked; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.24, soaked);")
        .replace("#include <normal_fragment_maps>", fine ? /* glsl */ `#include <normal_fragment_maps>
          { float near = 1.0 - smoothstep(6.0, 18.0, length(vViewPosition)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
            vec2 dh = vec2(dFdx(bumps), dFdy(bumps)) * 0.012 * near; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }` : "#include <normal_fragment_maps>")
        .replace("#include <opaque_fragment>", /* glsl */ `
          { float edge = 1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0), high = smoothstep(-0.1, 0.8, dot(normalize(vUp), uKeyDir)); vec3 V = normalize(vWorld - cameraPosition);
            outgoingLight += uMoon * uMoonPower * pow(edge, 3.0) * 0.22 * high * (0.35 + 0.65 * broken);
            if (vTone.a < -0.5) outgoingLight += vTone.rgb * uMoon * uMoonPower * (0.14 + 0.75 * pow(max(dot(V, uMoonDir), 0.0), 4.0)) * (0.4 + 0.6 * broken); // paper and plumes let light through
            if (vTone.a > 0.4) outgoingLight += vTone.rgb * uLamp * 0.8; }
          #include <opaque_fragment>`);
    }, { key: "stuff3" }),
  });
  for (const list of groups.values()) {
    const all = look.bake(merge(THREE, list)), mesh = new THREE.Mesh(all, stuff);
    all.computeBoundingSphere(); all.boundingSphere.radius += 0.5; // paper blows out of its place
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  parts.length = 0;
  return { triangles };
}
