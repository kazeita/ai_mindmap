// The blossom of the PC version: light, and never there for long. Sprigs reach outward with flowers all along them, and
// sky in between. Every spray has a pale pink top and a lilac underside; in one even pink a crown would look like haze.
// A gust takes petals along (drift.js shows where they go) and for a while the crown is thinner there. Phones draw the
// dense clusters of ../blossom.js.
import { TILE } from "../canopy.js";
import { mulberry } from "../grove.js";
import { petalGrid, shapes } from "../blossom.js";
export { petalGrid };

const TAU = Math.PI * 2;
const STIRS = 4;       // how many rings from a landing or a jump can run through the blossom at once
// A card is cut to the outline of a fan of sprigs, from -1 to 1 across its tile, because empty corners cost as much to
// draw as flowers. Bushes are round.
const FAN = [[-1, -0.80], [1, -0.80], [1, 0.22], [0.5, 0.78], [-0.5, 0.78], [-1, 0.22]], ROUND = [[-0.53, -0.92], [0.53, -0.92], [1.06, 0], [0.53, 0.92], [-0.53, 0.92], [-1.06, 0]];

// A gust crosses the forest as a front that you can follow with your eyes: 1 where it is at that moment.
export const FRONT = /* glsl */ `
  float frontAt(vec3 p, float when) { return smoothstep(0.44, 0.68, texture2D(uNoise, p.xz * 0.016 - uWind.xz * when * 0.085 + p.y * 0.004).r); }`;

export function createBlossom(ctx, { aim, onAim, rnd }) {
  const { THREE, scene, palette, look, art, quality, shared } = ctx, { color } = palette, { uniforms } = look;
  const fine = { low: 0, mid: 1, high: 2 }[quality], crowns = [];
  const wideAtlas = [512, 1024, 2048][fine], map = sprays(ctx, wideAtlas);
  const fan = new THREE.Float32BufferAttribute(FAN.flatMap(([x, y]) => [x, y, 0]), 3), round = new THREE.Float32BufferAttribute(ROUND.flat(), 2);

  // Turns a list of cards into a mesh; ground.js uses it for bushes. A card is
  // [x, y, z, size, normal x, y, z, turn -1..1, lantern light / 4, how open, (free), random, tile, tint, lantern], and
  // for a card in a clump: its place in the clump, x, y, z (1 is the skin), and the clump's radius.
  function cardMesh(cards, mid) {
    for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; } // drawing only the first part then thins the tree evenly
    const geo = new THREE.InstancedBufferGeometry(), n = cards.length, at = new Float32Array(n * 4), dir = new Int8Array(n * 4), more = new Uint8Array(n * 4), kind = new Uint8Array(n * 4), byte = (x) => Math.max(0, Math.min(255, Math.round(x * 255)));
    let wide = 0;
    cards.forEach((k, i) => {
      at.set([k[0] - mid.x, k[1] - mid.y, k[2] - mid.z, k[3]], i * 4);
      dir.set([k[4] * 127, k[5] * 127, k[6] * 127, k[7] * 127], i * 4);
      more.set([byte(k[8]), byte(k[9]), byte(k[10]), byte(k[11])], i * 4);
      kind.set([k[12], byte(k[13]), k[14], byte(k.length > 15 ? Math.hypot(k[15], k[16], k[17]) * 0.6 : 0.6)], i * 4); // last: how far out in its clump, 0.6 is the skin
      wide = Math.max(wide, Math.hypot(k[0] - mid.x, k[1] - mid.y, k[2] - mid.z));
    });
    geo.setAttribute("position", fan); geo.setAttribute("aRound", round); geo.setIndex([0, 1, 2, 0, 2, 5, 5, 2, 3, 5, 3, 4]);
    geo.setAttribute("aPos", new THREE.InstancedBufferAttribute(at, 4)); geo.setAttribute("aDir", new THREE.InstancedBufferAttribute(dir, 4, true));
    geo.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4, true)); geo.setAttribute("aKind", new THREE.InstancedBufferAttribute(kind, 4, false));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), wide + 1.5);
    const mesh = new THREE.Mesh(geo, mat), entry = { geo, mesh, mid, wide, count: n, share: 1, leak: 0, crown: null, reach: 62, least: fine ? 0.5 : 0.36 };
    mesh.position.copy(mid);
    mesh.onBeforeRender = () => {
      const l = own.uLeak.value, share = shared.mirrored ? entry.share * 0.5 : entry.share; // in the lake half of them are enough
      geo.instanceCount = Math.ceil(n * share); own.uShare.value = share; own.uPer.value = 1 / n; l.w = entry.leak;
      if (entry.crown) { l.x = entry.crown.x; l.y = entry.crown.y; l.z = entry.crown.z; }
      mat.uniformsNeedUpdate = true;
    };
    scene.add(mesh);
    crowns.push(entry);
    return entry;
  }

  const own = {
    ...uniforms, ...aim, uLitC: { value: color.bloomLit }, uMidC: { value: color.bloomMid }, uShadeC: { value: color.bloomShade }, uThrough: { value: color.glowThrough },
    map: { value: map }, uAtlas: { value: wideAtlas }, uWave: shared.uWave, uShare: { value: 1 }, uPer: { value: 1 }, uLeak: { value: new THREE.Vector4() }, uLeaf: { value: new THREE.Color(art.ground.grass) },
    uStir: { value: Array.from({ length: STIRS }, () => new THREE.Vector4(0, 0, 0, -99)) }, uCalm: { value: ctx.reducedMotion ? 0 : 1 },
  };
  const vertexShader = /* glsl */ `
    attribute vec4 aPos, aDir, aMore, aKind; attribute vec2 aRound; uniform float uShare, uPer, uCalm; uniform vec4 uLeak, uWave, uStir[${STIRS}]; ${look.glsl.pars} ${onAim} ${TILE} ${FRONT}
    #ifdef LOW_LIGHT
      uniform highp sampler2D uLampLife;
    #endif
    varying vec2 vUv; varying vec3 vShade, vClear, vAir, vM; varying vec4 vFx;
    void main() {
      vec3 p = aPos.xyz + modelMatrix[3].xyz; float s = aMore.w * 6.28, k = aKind.x, rank = float(gl_InstanceID) * uPer, out1 = aKind.w / 153.0; bool bush = k > 9.5 && k < 10.5;
      float front = frontAt(p, uTime), gust = uWind.w * (0.35 + 1.1 * front);
      p += uWind.xyz * gust * (0.12 + 0.10 * sin(uTime * 2.3 + s)) + vec3(sin(uTime * 1.3 + s), sin(uTime * 1.7 + s * 2.0) * 0.6, cos(uTime * 1.1 + s)) * (0.018 + 0.03 * gust);
      // The flowers make room for her and light up where she is, and where she lands or jumps a ring of light runs outward.
      vec3 aside = p - uGirl - vec3(0.0, 0.8, 0.0); float shine = exp(-dot(aside, aside) * 0.45), open = 1.0;
      p += normalize(aside + 1e-3) * shine * 0.24;
      for (int i = 0; i < ${STIRS}; i++) {
        vec3 o = p - uStir[i].xyz; float since = uTime - uStir[i].w, d = length(o), ring = (d - since * 7.5) / (0.6 + since * 0.8);
        if (since < 0.0 || since > 3.0) continue;
        ring = exp(-ring * ring) * exp(-since * 0.95); shine += ring * 1.5; p += o / max(d, 0.2) * ring * 0.16;
      }
      // Behind the wave of a caught moon they all spring open anew.
      if (uWave.w > 0.0) { float since = log(uWave.w / max(length(p - uWave.xyz), 1.5)) / 3.6; if (since > 0.0) { shine += 1.3 * exp(-since * 3.2); open = 1.0 - 0.55 * exp(-since * 5.0) * cos(since * 11.0); } }
      shine = min(shine, 1.6) * (0.4 + 0.6 * uCalm);
      // Never stand between the camera and the girl: clusters in the way shed their flowers.
      vec3 eye = p - cameraPosition, to = uGirl + vec3(0.0, 1.0, 0.0) - cameraPosition; float len = max(length(to), 0.01), away = length(eye); to /= len;
      float along = dot(eye, to), off = length(eye - to * along);
      float keep = smoothstep(1.5, 3.2, away) * (1.0 - (1.0 - smoothstep(0.8, 1.9, off)) * smoothstep(len + 0.2, len - 0.8, along) * step(-1.0, along) * step(len, 26.0)) * clamp((uShare * 1.0625 - rank) * 16.0, 0.0, 1.0);
      float size = aPos.w * open * (keep > 0.01 ? 0.75 + 0.25 * keep : 0.0) * mix(1.55, 1.0, uShare);

      // The sprigs of a card reach away from the tree and a little upward, as they grow. The wind bends their tips.
      vec3 vR, vT, vF, top = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), out0 = normalize(aDir.xyz + 1e-4);
      vec2 q = bush ? aRound : position.xy; vec4 tile = tileAt(k); vUv = tile.xy + (q * 0.5 + 0.5) * tile.zw;
      vF = normalize(mix(out0, -eye / max(away, 0.01), 0.66)); vR = normalize(cross(top, vF)); vT = cross(vF, vR);
      vec2 grow = vec2(dot(out0, vR), dot(out0, vT) + 0.22); float aims = length(grow), an = atan(-grow.x, grow.y) * smoothstep(0.02, 0.30, aims) + aDir.w * mix(2.2, 0.62, smoothstep(0.05, 0.45, aims)) + sin(uTime * 0.9 + s) * 0.05, c = cos(an), n = sin(an), tip = q.y * 0.5 + 0.5;
      vec3 puff = ((vR * c + vT * n) * q.x + (vT * c - vR * n) * q.y) * size;
      puff += (uWind.xyz * gust * (0.34 + 0.16 * sin(uTime * 2.1 + s + q.x)) + vec3(0.0, 0.04 * sin(uTime * 1.5 + s * 3.0), 0.0)) * tip * tip * size * uCalm;
      vec3 P = p + puff, N = normalize(out0 + puff * 0.35), V = eye / max(away, 0.01);
      #ifdef LOW_LIGHT
        float lamp = aMore.x * 4.0 * texelFetch(uLampLife, ivec2(int(aKind.z + 0.5), 0), 0).r;
      #else
        float lamp = lampsAt(P).w; lamp *= 4.0 / (6.0 + 3.0 * lamp); // near a lantern it levels off, so that nothing burns orange among violet
      #endif
      vec3 leak = (p - uLeak.xyz) * vec3(0.30, 0.42, 0.30);
      vM = vec3(aimed(p, 2.5), uLeak.w * exp(-dot(leak, leak)) * (1.15 - aMore.y), bush ? 1.0 : 0.0);
      // What is left on the sprig: a gust takes the outermost along, and they grow again until the next one.
      vFx = vec4(shine, bush ? keep : keep * (1.0 - (0.20 * smoothstep(-0.2, 0.9, dot(out0, uWind.xyz)) + 0.45 * front * uCalm) * smoothstep(0.55, 1.15, out1)), away, lamp);
      // One light for the whole crown: the moon from above, the sky, and what shines through from behind. It changes so
      // slowly that the corners of a card are enough.
      vec3 half0 = p + puff * 0.5; float layers = moonLeft(half0 + uKeyDir * 0.30), above = skyLeft(half0 + vec3(0.0, 0.35, 0.0)), side = dot(N, uKeyDir) * 0.5 + 0.5;
      float m1 = max(dot(V, uMoonDir), 0.0), m2 = max(dot(V, uKeyDir), 0.0), through = sqrt(layers) * (0.55 * m1 * m1 * m1 * m1 + 0.45 * m2 * m2) * (0.5 + 0.5 * min(out1, 1.4));
      if (bush) vShade = mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * (0.46 + 0.40 * above) + uMoon * uMoonPower * layers * side * 0.6;
      else {
        float here = 0.18 + above * 0.12 + 0.68 * pow(layers + 0.002, 0.7) * (0.10 + 0.62 * side) + (N.y > 0.0 ? 0.27 : 0.17) * N.y + through * 0.16;
        // Every spray has a light top and its own shade below, also where no moon gets to, and no two clumps are alike.
        here -= 0.20 * (aimed(p, 8.0) - vM.x); // round the next branch the others step back a little
        vShade = vec3(here * mix(0.62, 1.0, smoothstep(0.35, 1.05, out1)) + 0.40 * puff.y / max(size, 0.01) + 0.62 * (tip - 0.58) + 0.22 * (aKind.y / 255.0 - 0.5), through, 0.0);
      }
      vAir = atmosphere(vec3(0.0), P); vClear = atmosphere(vec3(1.0), P) - vAir;
      gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
    }`;
  const fragmentShader = /* glsl */ `
    uniform vec3 uLitC, uMidC, uShadeC, uThrough, uDisc, uLeaf, uMoon, uLamp; uniform float uAtlas, uLampPower; uniform sampler2D map;
    varying vec2 vUv; varying vec3 vShade, vClear, vAir, vM; varying vec4 vFx;
    // vShade: how light it is here and how much shines through; for a bush, the light on it. vClear, vAir: what the air leaves and adds.
    // vFx: shine, how many flowers are left, how far from the camera, lanterns. vM: the next jump, a shrine's glow, a bush.
    void main() {
      vec4 t = texture2D(map, vUv, mix(-0.5, 0.2, smoothstep(5.0, 18.0, vFx.z))); vec2 dx = dFdx(vUv) * uAtlas, dy = dFdy(vUv) * uAtlas;
      float bush = vM.z, lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))), one = mix(min(t.b / 0.34, 1.0), 0.5, min(lod * 0.3, 1.0)), wood = smoothstep(0.40, 0.49, t.b) * (1.0 - bush); // one: no two flowers alike
      float al = t.a * (1.0 + lod * 0.22); al = clamp((al - 0.42) / max(fwidth(al), 1e-4) + 0.5, 0.0, 1.0);
      if (al < 0.05 || mix(one, 0.75, wood) > vFx.y * 1.1) discard; // flowers go one at a time
      // Plum, lilac, pink, pale pink: petals hand the light on to each other, so the shade has colour too.
      float low = 0.10 * smoothstep(14.0, 4.0, vFx.z), lit = vShade.x + (t.r - 0.80) * 0.50 + (one - 0.5) * 0.40 + vFx.x * 0.24 - low, through = vShade.y; // right in front of the camera never quite dark,
      lit = min(low + 0.5 * (lit + sqrt(lit * lit + 0.02)), 1.0); // and no hard end either: a crown in full shade would be one flat colour
      vec3 c = mix(mix(uShadeC, uLitC, 0.25) * vec3(0.38, 0.24, 0.44), mix(uShadeC, uLitC, 0.35) * vec3(0.80, 0.54, 0.82), smoothstep(0.0, 0.20, lit));
      c = mix(c, uMidC * vec3(1.02, 0.92, 0.97), smoothstep(0.14, 0.50, lit)); c = mix(c, uLitC, smoothstep(0.34, 0.96, lit)); // the steps overlap: where the scale goes flat, a whole crown gets one even pink
      // From afar single flowers melt together, so the big shapes stay clear.
      float calm = smoothstep(5.0, 18.0, vFx.z) * 0.6;
      c *= mix(vec3(1.0), vec3(0.98, 0.50, 0.68), min(t.g, 0.8) * (1.0 - calm) * (0.45 + 0.45 * lit)) * mix(0.02 + 1.10 * t.r, 0.96, calm); // the heart of a flower is a deeper pink
      c = mix(c, vec3(1.0, 0.76, 0.36) * (0.45 + 0.5 * lit), smoothstep(0.84, 0.95, t.g) * (1.0 - calm));
      c = mix(c, vec3(0.40, 0.15, 0.20) * (0.35 + 0.9 * lit), wood);
      vec3 o = c + uThrough * uMoon * through * (0.10 + 0.40 * t.r * t.r) * (1.0 - 0.9 * wood);
      if (bush > 0.5) o = mix(uLeaf * vec3(0.42, 0.62, 0.72), uLeaf * vec3(1.9, 1.85, 1.15), t.r * 1.15) * vShade;
      o += mix(vec3(1.0, 0.58, 0.64), uMoon, 0.3) * vFx.x * (0.08 + 0.30 * vFx.x) * (1.0 - wood); // the ring of a landing
      // Lanterns: gold turns to peach on the petals, or the trees would burn.
      o += mix(c, uLitC * t.r, 0.30 * (1.0 - wood)) * mix(uLamp, vec3(1.0, 0.60, 0.62), 0.5) * uLampPower * (vFx.w * (0.45 + 0.5 * t.r) + vM.y) * 0.45;
      // Where the next jump goes the moon is inside the blossom: its colour, deeper between the petals. One even glow burns out to plain white.
      vec3 glow = mix(uDisc, vec3(1.0), 0.28 - 0.28 * min(uDisc.r, uDisc.b)); // a golden moon needs some white, or the glow melts into its clouds
      glow = mix(glow * glow * glow * 0.90, glow * 1.55, smoothstep(0.25, 1.05, t.r * t.r + 0.50 * (lit - 0.40)));
      o = mix(o, glow, vM.x * 0.95 * (1.0 - wood) * (1.0 - bush));
      gl_FragColor = vec4(o * vClear + vAir, al);
    }`;
  const mat = new THREE.ShaderMaterial({ uniforms: own, vertexShader, fragmentShader, alphaToCoverage: true, defines: fine ? {} : { LOW_LIGHT: "" } });

  let detail = 1, nextStir = 0; // detail drops below 1 on a slow device
  const stir = ({ x, y, z }) => { own.uStir.value[nextStir].set(x, y + 0.4, z, uniforms.uTime.value); nextStir = (nextStir + 1) % STIRS; };
  ctx.events.on("detail", (d) => { detail = d; });
  ctx.events.on("land", stir); ctx.events.on("jump", (e) => e.leap && stir(e)); ctx.events.on("dodge", () => stir(ctx.state.girl));
  return {
    crowns, cardMesh, map, mats: [mat],
    update() {
      const eye = ctx.camera.position;
      for (const c of crowns) {
        const d = Math.hypot(eye.x - c.mid.x, eye.y - c.mid.y, eye.z - c.mid.z);
        c.share = Math.min(1, Math.max(c.least, 1.25 - d / c.reach)) * detail;
      }
    },
  };
}

// The atlas, painted once from real flowers. Red is light and dark, green the deep pink heart, blue is different for
// every flower (up to a third), then wood (half) and the leaves of a bush (full).
function sprays(ctx, size) {
  const { THREE, paint } = ctx, rnd = mulberry(8), range = (a, b) => a + rnd() * (b - a);
  const shape = shapes(THREE, size > 512 ? petalGrid(6, 5, 0.42) : petalGrid(4, 3, 0.42)), lists = { flower: [], bud: [], leaf: [], twig: [] };
  const o = new THREE.Object3D(), z = new THREE.Vector3(0, 0, 1), y1 = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  // Every picture stays inside the outline of its card, or it would end in a straight line.
  let tile = null; const room = (x, y, w) => { tile = [x, y, w]; }, edge = (FAN[2][0] - FAN[3][0]) / (FAN[3][1] - FAN[2][1]);
  const inside = (x, y, r) => { const u = Math.abs(((x - tile[0]) / tile[2]) * 2 - 1), v = ((y - tile[1]) / tile[2]) * 2 - 1, m = ((r + 0.003) * 2) / tile[2]; return u < 1 - m && v > FAN[0][1] + m && v < FAN[3][1] - m && u < 1 - (v - FAN[2][1]) * edge - m * 1.34; };
  const add = (list, light) => { o.updateMatrix(); lists[list].push([o.matrix.clone(), light, rnd()]); };
  const flower = (x, y, h, r, dx, dy, light) => { if (!inside(x, y, r)) return; o.position.set(x, y, h); o.quaternion.setFromUnitVectors(z, d.set(dx, dy, range(0.45, 1.1)).normalize()); o.rotateZ(rnd() * TAU); o.scale.setScalar(r); add("flower", light); };
  const bud = (x, y, h, l, a) => { o.position.set(x, y, h); o.quaternion.setFromUnitVectors(y1, d.set(Math.cos(a), Math.sin(a), 0.2).normalize()); o.scale.setScalar(l); add("bud", range(0.9, 1)); };
  const leaf = (x, y, h, l, a, tilt, light) => { o.position.set(x, y, h); o.rotation.set(0, 0, a - Math.PI / 2); o.rotateX(tilt); o.scale.setScalar(l); add("leaf", light); };
  const twig = (x0, y0, x1, y1, w) => { o.position.set(x0, y0, -0.05); o.rotation.set(0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); o.scale.set(w, Math.hypot(x1 - x0, y1 - y0), 1); add("twig", 1); };
  // A sprig: a thin stem that bends a little, flowers to its left and right, smaller and further apart toward the tip, and a bud at the end.
  const sprig = (x, y, a, l, w, r, every, from = 0, bare = 0) => {
    const n = 6, bend = range(-0.9, 0.9), at = (t) => { const b = a + bend * (t - 0.3); return [x + Math.cos(b) * l * t, y + Math.sin(b) * l * t, b]; };
    while (l > 0.02 && [0.5, 0.8, 1.06].some((t) => { const [px, py] = at(t); return !inside(px, py, r); })) l *= 0.88;
    const many = Math.max(2, Math.round(l / every));
    for (let i = bare; i < n; i++) { const [x0, y0] = at(i / n), [x1, y1] = at((i + 1) / n); twig(x0, y0, x1, y1, w * (1 - 0.1 * i)); }
    for (let i = 0; i < many; i++) {
      const t = 0.10 + 0.90 * ((i + 0.2 + 0.6 * rnd()) / many) ** 0.9, [px, py, b] = at(t), s = i % 2 ? 1 : -1, off = s * r * range(0.3, 1.5) * (1.3 - 0.7 * t), h = range(-0.04, 0.05), nx = -Math.sin(b) * s, ny = Math.cos(b) * s;
      flower(px - Math.sin(b) * off, py + Math.cos(b) * off, h, r * range(0.8, 1.15) * (1.06 - 0.24 * t), nx * 0.7 + Math.cos(b) * 0.3 + range(-0.4, 0.4), ny * 0.7 + Math.sin(b) * 0.3 + range(-0.4, 0.4), 0.74 + 0.20 * (from + (1 - from) * t) + 1.2 * h);
    }
    const [ex, ey, eb] = at(1.03); bud(ex, ey, 0, r * 0.8, eb);
  };
  for (let k = 0; k < 6; k++) { // 0 to 3 full, 4 and 5 loose: a fan that opens upward from one foot, every sprig forks
    const left = (k % 3) / 3, cx = left + 1 / 6, low = (Math.floor(k / 3) + 1) / 3, foot = low + 0.050, loose = k > 3, arms = loose ? 6 : 9, r = 0.0112;
    room(left, low, 1 / 3);
    for (let i = 0; i < arms; i++) {
      const u = ((i + range(0.2, 0.8)) / arms) * 2 - 1, a = Math.PI / 2 - u * (loose ? 1.15 : 1.5), l = range(0.155, 0.240) * (1 - 0.30 * u * u), x = cx + u * 0.035, y = foot + range(0, 0.03);
      sprig(x, y, a, l, 0.0016, r, loose ? 0.0165 : 0.0135, 0, 2);
      for (const s of [-1, 1]) for (const t of loose ? [0.45] : [0.3, 0.6]) sprig(x + Math.cos(a) * l * t, y + Math.sin(a) * l * t, a + s * range(0.35, 0.8), l * range(0.28, 0.46), 0.0011, r * 0.94, loose ? 0.016 : 0.0145, t);
    }
  }
  for (let i = 0; i < 150; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 150), h = 0.12 * (1 - q * q); leaf(0.66667 + Math.cos(a) * q * 0.112, 0.16667 + Math.sin(a) * q * 0.110, h, range(0.030, 0.050), a + range(-0.9, 0.9), range(-0.2, 0.9), 0.35 + 0.65 * (1 - q) * rnd() + 0.2 * q); }
  for (let k = 0; k < 2; k++) {
    const cx = 0.91667, cy = (k + 0.5) / 6; room(cx - 1 / 12, cy - 1 / 12, 1 / 6);
    for (let j = 0; j < 5 - k * 2; j++) sprig(cx, cy - 0.055, Math.PI / 2 + (j - 2 + k) * 0.42, range(0.07, 0.11), 0.0018, 0.0150, 0.016);
  }

  const set = new THREE.Scene();
  for (const [name, kind] of [["flower", 0], ["bud", 3], ["leaf", 1], ["twig", 2]]) {
    const list = lists[name], mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, defines: { KIND: kind },
      vertexShader: "attribute vec2 aInfo, aOwn; varying vec2 vI, vO; varying vec3 vN; void main(){ vI = aInfo; vO = aOwn; vN = mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        varying vec2 vI, vO; varying vec3 vN;
        void main() {
          float up = abs(normalize(vN).z), own = vO.y * 0.34;
          #if KIND == 0
            float t = max(vI.x, 0.0), edge = smoothstep(0.55, 1.0, abs(vI.y)) * smoothstep(0.1, 0.4, t), vein = pow(abs(cos(vI.y * 9.0)), 6.0) * t * (1.0 - t) * 4.0;
            float light = vO.x * (0.74 + 0.26 * smoothstep(0.0, 0.85, t) - 0.05 * vein) * (0.84 + 0.16 * up) + 0.06 * smoothstep(0.80, 1.0, max(t, abs(vI.y) * smoothstep(0.2, 0.6, t))), heart = 0.72 * smoothstep(0.55, 0.05, t) + 0.10 * vein + 0.08 * edge;
            if (vI.x < -0.5) { light = vI.x < -1.5 ? 1.0 : 0.8; heart = vI.x < -1.5 ? 1.0 : 0.55; } // stamens: full green is pollen
            gl_FragColor = vec4(light, heart, own, 1.0);
          #elif KIND == 1
            gl_FragColor = vec4(vO.x * (0.5 + 0.5 * vI.x) * (0.6 + 0.4 * up), 0.0, 1.0, 1.0);
          #elif KIND == 3
            gl_FragColor = vI.x < 0.26 ? vec4(0.5, 0.0, 0.5, 1.0) : vec4(vO.x * (0.62 + 0.38 * vI.x) * (0.7 + 0.3 * up), 0.66 - 0.36 * vI.x, own, 1.0);
          #else
            gl_FragColor = vec4(0.7, 0.0, 0.5, 1.0);
          #endif
        }`,
    });
    const mesh = new THREE.InstancedMesh(shape[name], mat, list.length);
    list.forEach(([m], i) => mesh.setMatrixAt(i, m));
    shape[name].setAttribute("aOwn", new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap((l) => [l[1], l[2]])), 2));
    mesh.frustumCulled = false; set.add(mesh);
  }
  return paint.scene(size, set, { empty: [0.9, 0.12, 0.34] }); // blue between the flowers: where one goes, its rim goes first
}
