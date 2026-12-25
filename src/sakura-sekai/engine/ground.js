// The ground: soil you can look at from close by, the path, grass that leans with
// the wind, flowers, bushes, water in the pools and fireflies. What people built
// on it, and the stones, are in shrine.js.
import { heightAt, mulberry, PATH, HOUSE_ROUNDS } from "./grove.js";
import { SKY } from "./valley.js";

const SIZE = 132; // metres of ground that the maps cover
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// The path as a line of points, a hand's width apart.
export function walkPath() {
  const out = [];
  for (let i = 0; i < PATH.length - 1; i++) {
    const [a, b, c, d] = [PATH[Math.max(0, i - 1)], PATH[i], PATH[i + 1], PATH[Math.min(PATH.length - 1, i + 2)]], n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.2);
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map((j) => b[j] + 0.5 * t * (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j]))))); }
  }
  return out;
}

export function createGround(ctx) {
  const { THREE, scene, palette, look, art, quality, world, grove, paint, state, events } = ctx, { color } = palette, { uniforms } = look;
  const level = { low: 0, mid: 1, high: 2 }[quality], rnd = mulberry(55), range = (a, b) => a + rnd() * (b - a);

  // ---------- maps ----------
  // uLand: height, grass, path, damp. uShade: how much moonlight and lantern light gets down here.
  const soft = (() => { const n = 64, g = Array.from({ length: n * n }, rnd), at = (x, y) => g[(((y % n) + n) % n) * n + (((x % n) + n) % n)]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; }; })();
  const N = level ? 512 : 256, land = new Float32Array(N * N * 4), metre = N / SIZE, meters = (i) => (i + 0.5) / metre - SIZE / 2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = meters(i), z = meters(j), wild = soft(x * 0.13, z * 0.13) * 0.65 + soft(x * 0.41 + 9, z * 0.41) * 0.35, glade = smooth(3, 8, z) * smooth(17, 11, Math.abs(x)) * smooth(26, 19, z);
    land[(j * N + i) * 4] = heightAt(x, z);
    land[(j * N + i) * 4 + 1] = Math.max(smooth(0.36, 0.66, wild), glade * smooth(0.12, 0.5, wild));
  }
  // Changes the map round one place. `fn(k, d)`: k is where the texel starts, d how far away it is.
  const stamp = (x, z, r, fn) => {
    const i0 = Math.floor((x - r + SIZE / 2) * metre), i1 = Math.ceil((x + r + SIZE / 2) * metre), j0 = Math.floor((z - r + SIZE / 2) * metre), j1 = Math.ceil((z + r + SIZE / 2) * metre);
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) { const d = Math.hypot(meters(i) - x, meters(j) - z); if (d < r) fn((j * N + i) * 4, d); }
  };
  for (const t of grove.trees) stamp(t.x, t.z, t.r + 2.6, (k, d) => { land[k + 1] *= smooth(t.r + 0.15, t.r + 2.4, d); });
  for (const p of grove.pools) stamp(p.x, p.z, p.r * 1.9, (k, d) => {
    const u = d / p.r, bank = smooth(1.9, 1.35, u);
    land[k + 1] = Math.max(land[k + 1], bank * 0.95) * smooth(0.98, 1.1, u); land[k + 3] = Math.max(land[k + 3], smooth(1.55, 1.02, u));
  });
  for (const [x, z] of walkPath()) stamp(x, z, 1.5, (k, d) => { land[k + 2] = Math.max(land[k + 2], smooth(1.35, 0.45, d)); });
  for (const b of HOUSE_ROUNDS) stamp(b.x, b.z, 3.4, (k, d) => { land[k + 1] *= smooth(2.1, 3.2, d); });
  for (let k = 0; k < land.length; k += 4) land[k + 1] *= 1 - smooth(0.25, 0.7, land[k + 2]);
  const half = (data, n) => {
    const t = new THREE.DataTexture(Uint16Array.from(data, (v) => THREE.DataUtils.toHalfFloat(v)), n, n, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return t;
  };
  const M = 128, shade = new Float32Array(M * M * 4), lit = {};
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = ((i + 0.5) / M - 0.5) * SIZE, z = ((j + 0.5) / M - 0.5) * SIZE, y = heightAt(x, z) + 0.15, k = (j * M + i) * 4;
    if (Math.hypot(x, z) < 66) { shade[k] = look.openAt(x, y, z); if (!level) shade[k + 1] = look.lampAt(x, y, z, lit, 0, 1, 0).power; } else shade[k] = 1;
  }
  const maps = { uLand: { value: half(land, N) }, uShade: { value: half(shade, M) } };
  const onLand = `texture2D(uLand, q / ${SIZE}.0 + 0.5)`;

  // ---------- soil ----------
  const cut = [80, 130, 190][level], ground = new THREE.PlaneGeometry(190, 190, cut, cut).rotateX(-Math.PI / 2), gp = ground.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), d = Math.hypot(x, z);
    gp.setY(i, heightAt(x, z) - Math.max(0, d - 64) ** 1.35 * 0.28);
  }
  ground.computeVertexNormals();
  look.bake(ground);
  const turf = turfTile(ctx, level ? 1024 : 512), pebbles = pebbleTile(paint, level ? 1024 : 512);
  const soil = look.solid({
    color: 0xffffff, roughness: 0.95,
    extra: Object.assign((s) => {
      Object.assign(s.uniforms, maps, {
        uEarth: { value: new THREE.Color(art.ground.earth) }, uGrass: { value: new THREE.Color(art.ground.grass) }, uMoss: { value: new THREE.Color(art.wood.moss) }, uStone: { value: new THREE.Color(art.ground.stone) },
        uFallen: { value: color.petalBack }, uScatter: { value: world.scatter }, uTurf: { value: turf }, uPebbles: { value: pebbles },
      });
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uEarth, uGrass, uMoss, uStone, uFallen; uniform sampler2D uScatter, uLand, uTurf, uPebbles; float tall = 0.0, damp = 0.0;")
        .replace("#include <map_fragment>", /* glsl */ `
          { vec2 q = vWorld.xz; vec4 L = ${onLand}, a1 = texture2D(uNoise, q * 0.037), b1 = texture2D(uNoise, q * 0.21), c1 = texture2D(uNoise, q * 0.83);
            vec4 T = texture2D(uTurf, q * 0.62), S = texture2D(uPebbles, q * 0.36);
            float way = smoothstep(0.30, 0.66, L.b + (b1.r - 0.5) * 0.55 + (c1.g - 0.5) * 0.2);
            // Trodden earth, crumbs and pebbles; more of them where feet have pushed them aside.
            vec3 e = uEarth * (0.42 + 0.95 * c1.g) * mix(vec3(0.86, 0.90, 1.06), vec3(1.16, 0.98, 0.84), b1.r);
            float loose = smoothstep(0.0, 0.08, 0.16 + 0.42 * way * (1.0 - way) * 4.0 + 0.30 * smoothstep(0.55, 0.75, b1.a) - S.g) * S.a;
            e = mix(e, uStone * (0.20 + 0.95 * S.r) * mix(vec3(1.10, 0.96, 0.90), vec3(0.86, 0.94, 1.08), fract(S.g * 7.0)), loose);
            tall = S.b * loose * 0.6 + c1.g * 0.35;
            // Moss, then grass lying in every direction, thicker where it grows.
            float green = clamp(L.g * 1.1 + (b1.r - 0.5) * 0.55 + 0.05, 0.0, 1.0) * (1.0 - way);
            float moss = smoothstep(0.18, 0.55, max(green, 0.62 * smoothstep(0.40, 0.66, b1.b + 0.5 * (a1.g - 0.5)) * (1.0 - way)) + (c1.r - 0.5) * 0.7 + 0.35 * L.a) * (1.0 - 0.75 * loose);
            e = mix(e, uMoss * (0.34 + 1.05 * c1.g) * mix(vec3(0.86, 1.0, 1.0), vec3(1.15, 1.08, 0.80), c1.r), moss * 0.9);
            float blade = smoothstep(0.0, 0.10, green * 1.15 + T.b - 1.0) * T.a;
            e = mix(e, uGrass * mix(0.46, 1.36, T.r) * mix(vec3(0.80, 1.0, 1.02), vec3(1.22, 1.08, 0.70), T.g), blade);
            tall = mix(tall, 0.3 + 0.5 * T.b, blade);
            damp = L.a * (1.0 - blade); e *= 1.0 - 0.5 * damp;
            // Petals on top of everything, in drifts.
            float drift = smoothstep(0.38, 0.68, a1.g * 0.35 + a1.r * 0.65 + (b1.r - 0.5) * 0.45) * (1.0 - 0.45 * way);
            vec4 f1 = texture2D(uScatter, q * 0.42), f2 = texture2D(uScatter, vec2(q.y, -q.x) * 0.23 + 0.37);
            float lie1 = smoothstep(0.02, 0.10, drift * 0.95 + 0.10 - f1.b) * f1.a, lie2 = smoothstep(0.02, 0.10, drift * 0.75 + 0.04 - f2.b) * f2.a;
            e = mix(e * (1.0 - 0.25 * drift), uFallen * (0.45 + 0.7 * f2.r), lie2); e = mix(e, uFallen * (0.5 + 0.75 * f1.r), lie1);
            tall = max(tall, max(lie1 * f1.r, lie2 * f2.r) * 0.9); damp *= 1.0 - max(lie1, lie2);
            diffuseColor.rgb = e; }`)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.42, damp);")
        // The same layers as bumps, for as far as you could see them.
        .replace("#include <normal_fragment_maps>", level ? /* glsl */ `#include <normal_fragment_maps>
          { float near = 1.0 - smoothstep(7.0, 22.0, length(vViewPosition)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
            vec2 dh = vec2(dFdx(tall), dFdy(tall)) * 0.013 * near; normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }` : "#include <normal_fragment_maps>");
    }, { key: "soil2" }),
  });
  const floor = new THREE.Mesh(ground, soil);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---------- grass and flowers ----------
  // One carpet of tufts that moves with the camera. A tuft that leaves on one side
  // comes back on the other, and its place decides its shape, so nobody can tell.
  const across = [44, 60, 86][level], gap = [0.42, 0.38, 0.30][level], blades = [4, 5, 5][level], middle = { value: new THREE.Vector2() }, tall = { value: 1 };
  const tuft = new THREE.InstancedBufferGeometry(), pos = [], root = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = b * 2.4 + 0.5, d = b ? 0.10 + 0.05 * (b % 3) : 0, at = pos.length / 3, put = (x, y) => { pos.push(x, y, 0); root.push(Math.cos(a) * d, Math.sin(a) * d, a + 0.8 * Math.sin(b * 5), 0.72 + 0.28 * Math.cos(b * 3.1)); };
    put(-1, 0); put(1, 0); put(-0.8, 0.5); put(0.8, 0.5); put(0, 1);
    idx.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4);
  }
  const bud = pos.length / 3; // the last four corners are a flower
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(x, y, 1); root.push(0, 0, 0.5, 1.12); }
  idx.push(bud, bud + 1, bud + 2, bud, bud + 2, bud + 3);
  tuft.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); tuft.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  tuft.setAttribute("aRoot", new THREE.Float32BufferAttribute(root, 4)); tuft.setIndex(idx);
  const order = Array.from({ length: across * across }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } // so that drawing fewer thins it evenly
  tuft.setAttribute("aCell", new THREE.InstancedBufferAttribute(new Float32Array(order.flatMap((i) => [i % across, Math.floor(i / across)])), 2));
  tuft.instanceCount = order.length;
  const green = look.solid({
    baked: false, side: THREE.DoubleSide, color: 0xffffff, roughness: 0.75,
    extra: Object.assign((s) => {
      Object.assign(s.uniforms, maps, { uMiddle: middle, uTall: tall, uGrass: { value: new THREE.Color(art.ground.grass) } });
      s.vertexShader = s.vertexShader.replace("#include <common>", /* glsl */ `#include <common>
          attribute vec4 aRoot; attribute vec2 aCell; uniform sampler2D uLand, uShade, uNoise; uniform vec2 uMiddle; uniform float uTall, uTime; uniform vec4 uWind; uniform vec3 uGirl;
          varying vec4 vBlade; varying vec2 vPetal; vec2 lightHere;
          vec4 h4(vec2 p) { vec4 q = fract(vec4(p.xyxy) * vec4(0.1031, 0.1030, 0.0973, 0.1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }`)
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 1.0, 0.0);")
        .replace("#include <begin_vertex>", /* glsl */ `
          vec3 transformed;
          { const float N = ${across}.0, G = ${gap.toFixed(2)};
            vec2 low = floor(uMiddle / G) - N * 0.5, cell = low + mod(aCell - low, N); vec4 r = h4(cell), r2 = h4(cell + 71.0);
            vec2 q = (cell + r.xy) * G; vec4 L = ${onLand}, patch0 = texture2D(uNoise, q * 0.045);
            vec2 off = abs(q - uMiddle) / (N * G); float rim = 1.0 - smoothstep(0.34, 0.49, max(off.x, off.y));
            float grow = smoothstep(-0.05, 0.30, L.g * 1.15 - r.z) * rim, high = mix(0.13, 0.36, r.w) * (0.62 + 0.75 * patch0.r + 0.35 * L.a) * grow * uTall;
            float t = position.y, turn = aRoot.z + r2.x * 6.28; bool bloom = position.z > 0.5;
            // Gusts cross the grass in waves you can follow with your eyes.
            float gust = texture2D(uNoise, q * 0.022 - uWind.xz * uTime * 0.035).r; gust = smoothstep(0.35, 0.75, gust);
            if (bloom) t = 1.0;
            float rise = high * aRoot.w, bend = rise * t * t;
            vec2 lean = vec2(cos(turn), sin(turn)) * (0.34 + 0.3 * r2.y) + uWind.xz * (0.25 + 1.1 * uWind.w) * (0.25 + gust) + 0.06 * vec2(sin(uTime * 2.1 + r.x * 40.0), cos(uTime * 1.7 + r.y * 40.0));
            vec3 p = vec3(q.x, L.r - 0.02, q.y); p.xz += aRoot.xy * (0.6 + r2.z) + lean * bend; p.y += rise * t - 0.35 * dot(lean, lean) * bend;
            // It bends away from her feet.
            vec3 d = p - uGirl; float step1 = smoothstep(0.62, 0.12, length(d.xz)) * smoothstep(0.7, 0.2, abs(d.y - 0.1)); p.xz += normalize(d.xz + 1e-3) * step1 * 0.22 * t; p.y -= step1 * rise * t * 0.6;
            vec3 eye = cameraPosition - p; float far = length(eye); eye /= far;
            if (bloom) { // about one tuft in eight, in groups
              float has = step(0.60 + 0.30 * smoothstep(0.62, 0.40, patch0.a), r2.w) * step(0.25, grow) * step(0.12, high), kind = fract(patch0.g * 5.0 + r2.z * 0.35), size = (0.020 + 0.012 * r.x) * has * (1.0 + far * 0.03);
              vec3 f = normalize(mix(vec3(lean.x * 0.4, 1.0, lean.y * 0.4), eye, 0.45)), a = normalize(cross(f, vec3(0.13, 0.2, 1.0))), b = cross(f, a);
              p += (a * position.x + b * position.y) * size; vPetal = position.xy; vBlade = vec4(1.0, kind, r2.y, 2.0);
            } else {
              vec3 side = normalize(mix(vec3(-sin(turn), 0.0, cos(turn)), cross(vec3(0.0, 1.0, 0.0), eye), 0.55));
              p += side * position.x * (0.0085 + 0.0045 * r2.z) * (1.0 + far * 0.075) * step(0.02, high); vPetal = vec2(position.x, t);
              vBlade = vec4(t, r.z * 0.4 + patch0.r * 0.6, gust * uWind.w, 1.0);
            }
            if (grow < 0.02) p = vec3(0.0, -400.0, 0.0);
            lightHere = texture2D(uShade, q / ${SIZE}.0 + 0.5).gr; transformed = p; }`)
        .replace("vBake = vec2(0.0, 1.0);", "vBake = lightHere;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uGrass; varying vec4 vBlade; varying vec2 vPetal;")
        .replace("#include <map_fragment>", /* glsl */ `
          float t = vBlade.x;
          if (vBlade.w > 1.5) {
            float r = length(vPetal), a = atan(vPetal.y, vPetal.x) + vBlade.z * 6.28, five = 0.62 + 0.36 * abs(cos(a * 2.5)); if (r > five) discard;
            vec3 hue = vBlade.y < 0.42 ? vec3(0.95, 0.93, 1.0) : vBlade.y < 0.72 ? vec3(0.40, 0.42, 1.0) : vec3(1.0, 0.86, 0.46);
            diffuseColor.rgb = mix(hue * (0.62 + 0.5 * r), vec3(1.0, 0.72, 0.24), smoothstep(0.26, 0.18, r)); t = 0.7;
          } else diffuseColor.rgb = uGrass * mix(vec3(0.24, 0.34, 0.38), mix(vec3(1.02, 1.28, 0.92), vec3(1.55, 1.42, 0.78), vBlade.y), t * t * 0.55 + t * 0.45) * (0.86 + 0.14 * abs(vPetal.x));`)
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal + vec3(vPetal.x * 0.45, 0.0, 0.0)), nonPerturbedNormal = normal; float faceDirection = 1.0;")
        .replace("#include <opaque_fragment>", /* glsl */ `
          { vec3 V = normalize(vWorld - cameraPosition); float through = pow(max(dot(V, uMoonDir), 0.0), 3.0);
            // Moonlight comes through the blades, and runs over them with the wind.
            outgoingLight += diffuseColor.rgb * uMoon * uMoonPower * t * broken * (0.55 * through + 0.45 * vBlade.z * step(vBlade.w, 1.5) + 0.08); }
          #include <opaque_fragment>`);
    }, { key: "grass" }),
  });
  const grass = new THREE.Mesh(tuft, green);
  grass.receiveShadow = true; grass.frustumCulled = false;
  scene.add(grass);

  // ---------- bushes ----------
  // Low leaves round the trunks, the pools and the edge of the glade.
  const cards = [], lamp = {}, near = (x, z) => { let best = 0, d0 = 1e9; grove.lamps.forEach((l, i) => { const d = Math.hypot(l.x - x, l.z - z); if (d < d0) { d0 = d; best = i; } }); return best; };
  const clear = (x, z, r) => { const i = Math.floor((x + SIZE / 2) * metre), j = Math.floor((z + SIZE / 2) * metre); return i > 0 && j > 0 && i < N && j < N && land[(j * N + i) * 4 + 2] < 0.05 && grove.pools.every((p) => Math.hypot(p.x - x, p.z - z) > p.r * 1.12 + r * 0.6) && HOUSE_ROUNDS.every((b) => Math.hypot(b.x - x, b.z - z) > b.r + r * 0.7) && !(Math.abs(x) < 4.4 && z > 2 && z < 19); };
  const bush = (x, z, r) => {
    if (!clear(x, z, r)) return;
    const y = heightAt(x, z), n = Math.round((r * r * 13 + 5) * [0.6, 0.85, 1.2][level]), open = look.openAt(x, y + r, z), id = near(x, z), tint = rnd();
    for (let i = 0; i < n; i++) {
      const up = Math.sqrt((i + 0.5) / n), an = i * 2.39996, w = Math.sqrt(1 - (1 - up) ** 2) * r, h = (1 - up) * r * 1.25 + 0.06, nx = Math.cos(an) * w / r, nz = Math.sin(an) * w / r, px = x + Math.cos(an) * w, pz = z + Math.sin(an) * w;
      cards.push([px, y + h, pz, range(0.20, 0.34) * (0.7 + 0.5 * r), nx * 0.8, 0.75, nz * 0.8, rnd() * 2 - 1, look.lampAt(px, y + h, pz, lamp, nx, 0.6, nz).power / 4, 0.35 + 0.6 * (1 - up), open, rnd(), 10, tint, id]);
    }
  };
  for (const t of grove.trees) for (let i = 0, n = t.id ? 3 + Math.floor(rnd() * 3) : 5; i < n; i++) { const a = rnd() * 6.28, d = t.r + range(0.7, 2.2) + (t.id ? 0 : 1.6); bush(t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, range(0.32, 0.72)); }
  for (const p of grove.pools) for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, d = p.r * range(1.3, 1.75); bush(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, range(0.28, 0.6)); }
  for (let i = 0; i < [40, 70, 110][level]; i++) { const a = rnd() * 6.28, d = 22 + 40 * Math.sqrt(rnd()); bush(Math.cos(a) * d, Math.sin(a) * d, range(0.35, 1.0)); }
  world.cardMesh(cards, { x: 0, y: 1, z: 0 }).reach = 1e5;

  // ---------- water ----------
  // The sky upside down, blossom at its edges, lanterns that shake, petals that drift.
  const rings = 5, around = 40, wp = [], wi = [];
  for (const p of grove.pools) {
    const at = wp.length / 3; wp.push(p.x, p.y, p.z);
    for (let k = 1; k <= rings; k++) for (let i = 0; i < around; i++) { const a = (i / around) * Math.PI * 2, d = (k / rings) * p.r * 1.2; wp.push(p.x + Math.cos(a) * d, p.y, p.z + Math.sin(a) * d); const c = at + 1 + (k - 1) * around + i, n = at + 1 + (k - 1) * around + ((i + 1) % around); if (k === 1) wi.push(at, n, c); else wi.push(c - around, n, c, c - around, n - around, n); }
  }
  const pond = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(wp, 3)).setIndex(wi);
  const water = new THREE.Mesh(pond, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, defines: level ? {} : { LOW_LIGHT: "" },
    uniforms: { ...uniforms, ...maps, ...ctx.sky.own, uDisc: { value: color.disc }, uBloomC: { value: color.bloomMid }, uFallen: { value: color.petal }, uScatter: { value: world.scatter } },
    vertexShader: "varying vec3 vWorld; void main(){ vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${SKY}
      uniform sampler2D uLand, uShade, uScatter; uniform vec3 uDisc, uBloomC, uFallen; varying vec3 vWorld;
      void main() {
        vec2 q = vWorld.xz; vec4 L = ${onLand}; float open = texture2D(uShade, q / ${SIZE}.0 + 0.5).r;
        float deep = vWorld.y - L.r + (texture2D(uNoise, q * 0.17).r - 0.5) * 0.10 + (texture2D(uNoise, q * 0.9).r - 0.5) * 0.03, shore = smoothstep(0.0, 0.02, deep);
        if (shore < 0.01) discard;
        vec3 v = normalize(vWorld - cameraPosition);
        // Ripples: two breaths of wind, and rings round her feet.
        vec2 w1 = texture2D(uNoise, q * 0.22 + uWind.xz * uTime * 0.012).rg - 0.5, w2 = texture2D(uNoise, q * 0.71 - uWind.zx * uTime * 0.021).rg - 0.5;
        vec2 slope = (w1 * 0.6 + w2 * 0.4) * (0.045 + 0.08 * uWind.w);
        vec2 toGirl = q - uGirl.xz; float ring = length(toGirl), wet = smoothstep(0.5, 0.1, abs(uGirl.y - vWorld.y)) * smoothstep(2.0, 0.2, ring);
        slope += toGirl / max(ring, 0.05) * sin(ring * 22.0 - uTime * 7.0) * 0.07 * wet;
        vec3 n = normalize(vec3(slope.x, 1.0, slope.y)), r = reflect(v, n); r.y = abs(r.y) + 0.02; r = normalize(r);
        vec3 c = skyBase(r) * 1.25;
        // The grove upside down: trunks low, heaps of blossom above them, gaps full of sky.
        // Everything is pulled long, as it is in water.
        float turn = atan(r.x, -r.z), up = r.y; vec2 at = vec2(turn * 1.5 + q.x * 0.02, up * 0.42 + q.y * 0.004);
        float crown = texture2D(uNoise, at).r * 0.62 + texture2D(uNoise, at * vec2(3.1, 1.7) + 0.3).r * 0.38, puffs = texture2D(uNoise, at * vec2(6.0, 2.2) + 0.7).r;
        float hides = smoothstep(0.43, 0.52, crown + 0.20 * smoothstep(0.05, 0.22, up) - 0.10 - 0.16 * open * smoothstep(0.55, 0.9, up)), trunk = smoothstep(0.60, 0.66, texture2D(uNoise, vec2(turn * 1.9 + q.x * 0.02, 0.37)).g) * smoothstep(0.42, 0.2, up);
        c = mix(c, uTop * 0.25 + uMid * 0.06, trunk * 0.8);
        c = mix(c, uBloomC * (uSky * uSkyPower * 0.24 + uMoon * uMoonPower * 0.24 * smoothstep(0.42, 0.66, puffs) + uLamp * 0.12 * smoothstep(0.5, 0.1, up)) * (0.55 + 0.7 * puffs), hides * 0.88);
        float moon = dot(r, uMoonDir), wide = cos(uNums.z * 0.5 * 0.01745); // as big as the one in the sky
        c = mix(c, uDisc * 1.25, smoothstep(wide - 0.004, wide + 0.004, moon) * (1.0 - 0.75 * hides)); c += uMoon * 0.5 * pow(max(moon, 0.0), 24.0) * (1.0 - 0.7 * hides);
        #ifndef LOW_LIGHT
          ivec3 g = ivec3(clamp(floor((vWorld - vec3(-72.0, -3.0, -72.0)) / vec3(6.0, 5.0, 6.0)), vec3(0.0), vec3(23.0, 3.0, 23.0)));
          for (int i = 0; i < 5; i++) { vec4 l = texelFetch(uLampMap, ivec2(g.x * 5 + i, g.z + g.y * 24), 0); if (l.w <= 0.0) break; vec3 to = normalize(l.xyz - vWorld); float aside = atan(to.x * r.z - to.z * r.x, dot(to.xz, r.xz)), over = to.y - r.y;
            c += uLamp * uLampPower * (0.75 * exp(-aside * aside * 900.0 - over * over * 26.0) + 0.07 * exp(-aside * aside * 40.0 - over * over * 5.0)) * texelFetch(uLampLife, ivec2(int(l.w), 0), 0).r; } // each lantern is a long shaking streak
        #endif
        float fresnel = 0.34 + 0.66 * pow(1.0 - max(dot(-v, n), 0.0), 3.0);
        vec3 bed = mix(uMid, uTop, 0.6) * 0.10; c = mix(bed, c, min(fresnel * 1.2, 1.0));
        float spark = texture2D(uNoise, q * 1.7 + uTime * vec2(0.019, -0.013)).g * texture2D(uNoise, q * 2.1 - uTime * vec2(0.015, 0.022)).g;
        c += uMoon * uMoonPower * smoothstep(0.40, 0.50, spark) * (0.15 + 0.55 * open); // moonlight on the ripples
        c += uMoon * uMoonPower * 0.10 * smoothstep(0.030, 0.012, deep) * (0.5 + 0.5 * sin(uTime * 1.2 + q.x * 3.0)); // a thin bright line where it meets the bank
        // Petals float on it in slow rafts.
        vec4 f = texture2D(uScatter, q * 0.40 + uWind.xz * uTime * 0.004 + w1 * 0.02); float raft = texture2D(uNoise, q * 0.13 + uTime * 0.002).r;
        float lie = smoothstep(0.02, 0.08, smoothstep(0.36, 0.72, raft) * 0.75 + 0.05 - f.b) * f.a;
        c = mix(c, uFallen * (0.35 + 0.65 * f.r) * (uSky * uSkyPower * 0.42 + uMoon * uMoonPower * 0.40 * mix(0.35, 1.0, open) + uLamp * 0.10), lie);
        gl_FragColor = vec4(atmosphere(c, vWorld), shore * mix(0.94, 1.0, lie));
      }`,
  }));
  water.renderOrder = 1; water.frustumCulled = false;
  scene.add(water);

  // ---------- fireflies ----------
  const FLIES = [18, 40, 64][level], fly = new THREE.InstancedBufferGeometry(), home = [];
  for (let i = 0; i < FLIES; i++) { // most of them near water
    const p = grove.pools[i % grove.pools.length], a = rnd() * 6.28, d = i % 3 ? p.r + range(-1.5, 3.5) : range(4, 40), x = (i % 3 ? p.x : 0) + Math.cos(a) * d, z = (i % 3 ? p.z : 0) + Math.sin(a) * d;
    home.push(x, heightAt(x, z) + range(0.3, 1.7), z, rnd());
  }
  fly.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); fly.setIndex([0, 1, 2, 0, 2, 3]);
  fly.setAttribute("aHome", new THREE.InstancedBufferAttribute(new Float32Array(home), 4)); fly.instanceCount = FLIES;
  const flies = new THREE.Mesh(fly, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aHome; uniform float uTime; varying vec2 vP; varying float vOn;
      void main() {
        float s = aHome.w * 6.28, t = uTime * (0.22 + 0.2 * aHome.w) + s * 5.0;
        vec3 p = aHome.xyz + vec3(sin(t) + 0.4 * sin(t * 2.7), 0.35 * sin(t * 1.7 + s) + 0.12 * sin(t * 5.0), cos(t * 0.9) + 0.4 * cos(t * 2.3 + s)) * vec3(1.1, 1.0, 1.1);
        vOn = smoothstep(-0.1, 0.8, sin(uTime * (0.7 + 0.5 * aHome.w) + s * 9.0)); vec4 c = viewMatrix * vec4(p, 1.0); vP = position.xy;
        c.xy += position.xy * max(0.075, -c.z * 0.0055); gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: "varying vec2 vP; varying float vOn; void main(){ float g = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(vec3(0.82, 1.0, 0.36) * (g * g * 0.35 + smoothstep(0.74, 0.92, g) * 2.2) * vOn, 1.0); }",
  }));
  flies.frustumCulled = false; flies.renderOrder = 4;
  scene.add(flies);

  let detail = 1;
  events.on("detail", (d) => { detail = d; });
  const ahead = new THREE.Vector3();
  return {
    land, clear, bush,
    update() {
      const eye = ctx.camera.position, above = eye.y - heightAt(eye.x, eye.z);
      // From up in the trees grass is too small to see.
      tall.value = 1 - smooth(9, 15, above); grass.visible = tall.value > 0.01;
      tuft.instanceCount = Math.round(order.length * detail);
      ctx.camera.getWorldDirection(ahead); const flat = Math.hypot(ahead.x, ahead.z) || 1, d = across * gap * 0.36;
      middle.value.set(eye.x + (ahead.x / flat) * d, eye.z + (ahead.z / flat) * d);
      flies.visible = state.phase !== "title" || above < 30;
    },
    dispose() { maps.uLand.value.dispose(); maps.uShade.value.dispose(); },
  };
}

// Grass seen from above, as a tile: blades lying over each other in all directions.
// Red: light and dark. Green: colder or warmer. Blue: which blades show first. Alpha: blade or nothing.
function turfTile({ THREE, paint }, size) {
  const rnd = mulberry(83), geo = new THREE.BufferGeometry(), set = new THREE.Scene(), o = new THREE.Object3D(), list = [], n = 2400;
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.42, 0.5, 0, 0.42, 0.5, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  for (let i = 0; i < n; i++) {
    const x = rnd(), y = rnd(), a = rnd() * 6.28, l = 0.05 + rnd() * 0.09, w = 0.0045 + rnd() * 0.005, info = [0.35 + 0.65 * (i / n) * (0.6 + 0.4 * rnd()), rnd(), 0.05 + 0.95 * (i / n), 0];
    for (const ox of [-1, 0, 1]) for (const oy of [-1, 0, 1]) { // again over the edge, so the tile has no seams
      if (x + ox < -0.16 || x + ox > 1.16 || y + oy < -0.16 || y + oy > 1.16) continue;
      o.position.set(x + ox, y + oy, i / n); o.rotation.set(0, 0, a); o.scale.set(w, l, 1); o.updateMatrix(); list.push([o.matrix.clone(), info]);
    }
  }
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, depthTest: false,
    vertexShader: "attribute vec4 aLook; varying vec4 vK; varying vec2 vP; void main(){ vK = aLook; vP = position.xy; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec4 vK; varying vec2 vP; void main(){ gl_FragColor = vec4(vK.x * (0.35 + 0.65 * vP.y) * (0.82 + 0.36 * step(0.0, vP.x)), vK.y, vK.z, 1.0); }",
  }), list.length);
  list.forEach(([m], i) => mesh.setMatrixAt(i, m));
  geo.setAttribute("aLook", new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l[1])), 4));
  mesh.frustumCulled = false; set.add(mesh);
  return paint.scene(size, set, { empty: [0.3, 0.5, 0], repeat: true, sharp: 8 });
}

// Pebbles, as a tile. Red: light. Green: which ones show first, and their colour. Blue: height. Alpha: pebble or nothing.
function pebbleTile(paint, size) {
  return paint.shader(size, /* glsl */ `
    vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
    void layer(vec2 uv, float n, inout vec4 o) {
      vec2 p = uv * n, id = floor(p); float best = 1.0; vec3 who = vec3(0.0); vec2 at = vec2(0.0);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 c = id + vec2(float(i), float(j)); vec3 r = h3(mod(c, n) + n * 3.0), r2 = h3(mod(c, n) + n * 7.0 + 11.0);
        vec2 d = p - c - 0.5 - (r.xy - 0.5) * 0.7; float a = r.z * 6.28, k = cos(a), s = sin(a); vec2 e = mat2(k, s, -s, k) * d; e.x *= 1.35; float an = atan(e.y, e.x);
        float l = length(e) / (0.20 + 0.26 * r2.x) * (1.0 + 0.09 * sin(an * 3.0 + r2.y * 6.0) + 0.05 * sin(an * 5.0 + r2.z * 6.0));
        if (l < best) { best = l; who = r2; at = d; }
      }
      if (best < 1.0) { float h = sqrt(1.0 - best * best); o = vec4(0.35 + 0.45 * h * (0.7 + 0.5 * who.z) + 0.25 * dot(normalize(at + 1e-4), vec2(0.4, -0.6)) * best, who.y, h, smoothstep(1.0, 0.90, best)); }
    }
    void main() { vec4 o = vec4(0.4, 0.5, 0.0, 0.0); layer(vUv, 34.0, o); layer(vUv + 0.013, 17.0, o); gl_FragColor = o; }`, { repeat: true, sharp: 8 });
}
