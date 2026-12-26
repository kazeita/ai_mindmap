// The blossom. Every cluster on every tree is a picture of a real heap of flowers, built
// from 80 layers that lie one above the other. The picture remembers, for every point, how
// far it stands out, how many petals lie behind one another there, and how high its
// neighbours stand on each side. So the flowers throw shadows on each other from
// wherever the light comes, clusters grow into each other instead of lying flat on top of
// each other, and moonlight from behind gets dimmer with every petal it has to pass.
import { LAYERS, TILE } from "./canopy.js";
import { mulberry } from "./grove.js";

const TAU = Math.PI * 2;
const DEEP = 1.26;     // how deep a cluster is, compared with half its width
const STIRS = 4;       // how many rings from a landing or a jump can run through the blossom at once
const LOW_AT = -0.06, HIGH_AT = 0.15; // the lowest and the highest of the 80 layers, in the atlas

export function createBlossom(ctx, { aim, onAim, rnd }) {
  const { THREE, scene, palette, look, art, quality, shared } = ctx, { color } = palette, { uniforms } = look;
  const fine = { low: 0, mid: 1, high: 2 }[quality], crowns = [];
  const wideAtlas = [512, 1024, 2048][fine], spray = sprays(ctx, wideAtlas);
  const quad = new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3);

  // Turns a list of cards into a mesh; ground.js uses it for bushes. A card is
  // [x, y, z, size, normal x, y, z, turn -1..1, lantern light / 4, how open, (free), random, tile, tint, lantern], and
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
    const mesh = new THREE.Mesh(geo, far), entry = { geo, mesh, mid, wide, count: n, share: 1, leak: 0, crown: null, reach: 62, least: 0.3 };
    mesh.position.copy(mid);
    mesh.onBeforeRender = (r, s, c, g, mat) => {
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
    map: { value: spray.map }, uFace: { value: spray.face }, uRise: { value: spray.rise }, uWave: shared.uWave,
    uAtlas: { value: wideAtlas }, uShare: { value: 1 }, uPer: { value: 1 }, uLeak: { value: new THREE.Vector4() }, uLeaf: { value: new THREE.Color(art.ground.grass) },
    uStir: { value: Array.from({ length: STIRS }, () => new THREE.Vector4(0, 0, 0, -99)) }, uCalm: { value: ctx.reducedMotion ? 0 : 1 },
  };
  const vertexShader = /* glsl */ `
    attribute vec4 aPos, aDir, aMore, aKind, aHub; uniform float uShare, uPer, uCalm; uniform vec4 uLeak, uWave, uStir[${STIRS}]; ${look.glsl.pars} ${onAim} ${TILE}
    #ifdef LOW_LIGHT
      uniform highp sampler2D uLampLife;
    #endif
    varying vec3 vAt, vN, vWorld, vR, vT, vF, vH, vM; varying vec4 vL, vLamp, vFx;
    #define vUv vAt.xy // z: how much of the cluster is there
    void main() {
      vec3 p = aPos.xyz + modelMatrix[3].xyz; float s = aMore.w * 6.28, k = aKind.x, rank = float(gl_InstanceID) * uPer;
      // Gusts cross the forest as fronts that you can follow with your eyes.
      float front = smoothstep(0.44, 0.68, texture2D(uNoise, p.xz * 0.016 - uWind.xz * uTime * 0.085 + p.y * 0.004).r), gust = uWind.w * (0.35 + 1.1 * front);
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
      float keep = smoothstep(0.7, 2.2, away) * (1.0 - (1.0 - smoothstep(0.8, 1.9, off)) * smoothstep(len + 0.2, len - 0.8, along) * step(-1.0, along) * step(len, 26.0)) * clamp((uShare * 1.0625 - rank) * 16.0, 0.0, 1.0);
      float size = aPos.w * open * (keep > 0.01 ? 0.75 + 0.25 * keep : 0.0) * mix(1.55, 1.0, uShare); vAt.z = keep;
      vec3 top = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      vec2 q = position.xy; vec3 puff; vec4 tile = tileAt(k); vUv = tile.xy + (q * 0.5 + 0.5) * tile.zw;
      if (k > 5.5 && k < 9.5) { // hangs from its top end and swings
        vF = normalize(vec3(-eye.x, 0.0, -eye.z)); vR = normalize(cross(vec3(0.0, 1.0, 0.0), vF)); vT = vec3(0.0, 1.0, 0.0);
        float low = (1.0 - q.y) * 0.5;
        puff = vR * q.x * size * 0.375 + vT * (q.y - 1.0) * size + (uWind.xyz * gust * (0.35 + 0.25 * sin(uTime * 1.9 + s)) + vec3(sin(uTime * 1.1 + s), 0.0, cos(uTime * 0.9 + s)) * 0.07) * low * low * size * 2.0;
        vN = normalize(vF * 0.8 + vR * q.x * 0.6 + vec3(0.0, 0.25, 0.0)); vH = vN + vec3(0.0, q.y * 0.6, 0.0); vFx.w = size * 0.4;
      } else {
        vec3 out0 = normalize(aDir.xyz + 1e-4); vF = normalize(mix(out0, -eye / max(away, 0.01), 0.66));
        vR = normalize(cross(top, vF)); vT = cross(vF, vR);
        float an = aDir.w * 3.1416 + sin(uTime * 0.9 + s) * 0.05, c = cos(an), t = sin(an);
        vec3 r0 = vR * c + vT * t; vT = vT * c - vR * t; vR = r0;
        float slim = 1.0 + 0.36 * (fract(aMore.w * 7.3) - 0.5); puff = (vR * q.x * slim + vT * q.y / slim) * size; vN = out0 + puff * 0.35; vH = aHub.xyz / 56.0 + puff / max(aHub.w / 50.0, 0.3); vFx.w = size;
      }
      vWorld = p + puff;
      #ifdef LOW_LIGHT
        float life = texelFetch(uLampLife, ivec2(int(aKind.z + 0.5), 0), 0).r; vLamp = vec4(0.0, 0.0, 0.0, aMore.x * 4.0 * life);
      #else
        vLamp = lampsAt(vWorld); vLamp *= 4.0 / (6.0 + 3.0 * vLamp.w); // near a lantern it levels off, so that nothing burns orange among violet
      #endif
      vL = vec4(aMore.y, aKind.y / 255.0, aMore.w, front);
      vec3 leak = (p - uLeak.xyz) * vec3(0.30, 0.42, 0.30);
      vM = vec3(aimed(p, 2.5), uLeak.w * exp(-dot(leak, leak)) * (1.15 - aMore.y), k > 9.5 && k < 10.5 ? 1.0 : 0.0); // last: a bush
      vFx.xyz = vec3(shine, front * (0.4 + uWind.w), away);
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`;
  const fragmentShader = /* glsl */ `
    ${look.glsl.pars}
    uniform vec3 uLitC, uMidC, uShadeC, uThrough, uDisc, uLeaf; uniform sampler2D map, uFace, uRise; uniform float uAtlas; uniform mat4 projectionMatrix;
    varying vec3 vAt, vN, vWorld, vR, vT, vF, vH, vM; varying vec4 vL, vLamp, vFx;
    #define vUv vAt.xy // z: how much of the cluster is there
    // How much light from direction l (right, up, out of the picture) gets past the neighbours; rise: how high they stand on each side.
    float past(vec3 l, vec4 rise) {
      vec2 a = abs(l.xy) + 1e-3; float wall = ((l.x > 0.0 ? rise.x : rise.z) * a.x + (l.y > 0.0 ? rise.y : rise.w) * a.y) / (a.x + a.y);
      return smoothstep(wall - 0.30, wall + 0.16, l.z + 0.06);
    }
    void main() {
      vec4 t = texture2D(map, vUv, -0.6);
      vec2 dx = dFdx(vUv) * uAtlas, dy = dFdy(vUv) * uAtlas;
      float lod = max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
      float al = t.a * (1.0 + lod * 0.24);
      al = clamp((al - 0.42) / max(fwidth(al), 1e-4) + 0.5, 0.0, 1.0);
      if (al < 0.05) discard;
      vec3 V = normalize(vWorld - cameraPosition), P = vWorld;
      #ifdef FACES
        vec4 f = texture2D(uFace, vUv), rise = texture2D(uRise, vUv); float tall = f.b, petals = f.a * 8.0;
      #else
        vec4 rise = vec4(0.3); float tall = 0.6, petals = 2.0;
      #endif
      // A cluster that makes room goes layer by layer, the outermost flowers first. (Shrunk, it would look like a toy.)
      #ifdef FACES
        if (tall > vAt.z * 1.25) discard;
      #else
        if (vAt.z < 0.99 && texture2D(uNoise, vUv * 19.0).b > vAt.z * 1.1) discard;
      #endif
      // The picture is flat, the flowers in it aren't: every point goes back to where it belongs.
      P += V * (0.72 - tall) * vFx.w * ${DEEP.toFixed(2)};
      #ifdef RELIEF
        vec4 clip = projectionMatrix * viewMatrix * vec4(P, 1.0); gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
      #endif

      // Which way it faces: the clump as a whole, and every petal for itself.
      float r = length(vH); vec3 D = vH / max(r, 0.05), soft = sin(vWorld * 2.3 + 1.7 * sin(vWorld.yzx * 1.9)), N = normalize(D * 0.75 + normalize(vN) * 0.72 + soft * 0.20), M = N;
      #ifdef FACES
        vec2 m = f.xy * 2.0 - 1.0; vec3 petal = vR * m.x + vT * m.y + vF * sqrt(max(0.0, 1.0 - dot(m, m)));
        N = normalize(M + petal * mix(0.95, 0.35, clamp(lod * 0.30, 0.0, 1.0)));
      #endif

      // Four shadows, from large to small: the trees above, the next cluster, the clump itself, the neighbouring flower.
      vec3 L = vec3(dot(uKeyDir, vR), dot(uKeyDir, vT), dot(uKeyDir, vF));
      float layers = moonLeft(P + uKeyDir * 0.22), cluster = printedOnce(P + uKeyDir * 0.50), side = smoothstep(-0.30, 0.75, dot(N, uKeyDir)), flower = past(L, rise);
      float direct = layers * mix(0.42, 1.0, cluster) * side * mix(0.12, 1.0, flower);
      float nook = 1.0 - dot(rise * rise, vec4(0.25)), ao = nook * nook * (0.45 + 0.55 * vL.x), above = skyLeft(P + vec3(0.0, 0.35, 0.0)), sky = (0.18 + 0.82 * above) * ao * (0.68 + 0.32 * N.y);

      // Violet where only the evening sky reaches, rose at the edge of the moonlight, nearly white in it: light and
      // shade differ in colour as well as in brightness, so they can be told apart from any distance. Little of the clump lies behind its rim, so light gets round there.
      float leaf = max(smoothstep(0.2, 0.45, t.b), vM.z), thin = exp(-2.8 * clamp(dot(D, -V), 0.0, 1.0) * min(r, 1.1));
      float passed = pow(layers + 0.003, 0.30) * (0.40 + 1.20 * thin), lit = direct * 0.72 + (passed * 0.32 + sky * 0.26) * mix(0.50, 1.0, ao) + vFx.x * 0.26 + vFx.y * 0.26 * (0.3 + flower);
      vec3 c = mix(uShadeC * vec3(0.30, 0.22, 0.74), uShadeC * mix(vec3(1.0), uMidC, 0.80) * vec3(0.80, 0.86, 1.25), smoothstep(0.05, 0.24, lit));
      c = mix(c, uMidC, smoothstep(0.20, 0.46, lit)); c = mix(c, uLitC, smoothstep(0.40, 1.02, lit));
      c = mix(c, mix(uShadeC, uLitC, vL.y), abs(vL.y - 0.5) * 0.18); // no two clumps quite alike
      // In the shade and far away single flowers melt together, so the big shapes stay clear.
      float calm = smoothstep(0.42, 0.10, lit) * smoothstep(4.5, 15.0, vFx.z) * 0.85, shape = mix(t.r, 0.80, calm);
      c *= mix(vec3(1.0), vec3(0.98, 0.46, 0.66), min(t.g * (1.0 - calm), 0.8)) * (0.30 + 0.84 * shape); // the heart of a flower is a deeper pink
      c = mix(c, vec3(1.0, 0.76, 0.36) * 0.9, smoothstep(0.84, 0.95, t.g) * (1.0 - calm));
      // Twigs, young leaves of bronze, old ones of green.
      vec3 young = mix(vec3(0.42, 0.13, 0.17), vec3(0.72, 0.36, 0.34), t.r), old = mix(uLeaf * vec3(0.42, 0.62, 0.72), uLeaf * vec3(1.9, 1.85, 1.15), t.r * 1.15);
      c = vM.z > 0.5 ? old : mix(c, mix(vec3(0.24, 0.13, 0.14), young, smoothstep(0.58, 0.70, t.b)), leaf);
      vec3 o = c * (mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * (0.46 + 0.40 * sky) + uMoon * uMoonPower * (direct * 0.66 + passed * 0.16));
      // Moonlight from behind: every petal it passes takes its share.
      float m1 = max(dot(V, uMoonDir), 0.0), m2 = max(dot(V, uKeyDir), 0.0), veil = exp(-0.42 * petals);
      float glow = pow(layers + 0.002, 0.6) * mix(0.55, 1.0, cluster) * (pow(m1, 5.0) * 0.75 + pow(m2, 2.0) * 0.62) * (0.35 + thin) + vFx.x * 0.40;
      glow /= 1.0 + 0.55 * glow * veil; // right in front of the moon the petals would burn out
      o += uThrough * uMoon * uMoonPower * glow * (0.10 + 2.1 * veil) * (0.30 + 0.85 * shape * shape) * (1.0 - 0.8 * leaf) * 0.85;
      o += mix(vec3(1.0, 0.58, 0.56), uMoon, 0.3) * vFx.x * vFx.x * smoothstep(0.35, 0.95, t.g) * (1.0 - leaf) * 1.5; // the ring of a landing lights their hearts
      // Lanterns. Their gold turns to peach on the petals, or the trees would burn.
      float warm = vLamp.w;
      #ifdef FACES
        vec3 lampDir = vLamp.xyz / max(vLamp.w, 1e-3); warm *= mix(0.55, 1.35, past(vec3(dot(lampDir, vR), dot(lampDir, vT), dot(lampDir, vF)), rise)) * (0.62 + 0.38 * dot(N, lampDir));
      #endif
      o += mix(c, uLitC * shape, 0.30 * (1.0 - leaf)) * mix(uLamp, vec3(1.0, 0.60, 0.62), 0.5) * uLampPower * (warm * (0.55 + 0.6 * shape) + vM.y * 1.3 * (0.5 + 0.8 * veil)) * 0.50;
      #ifdef FACES
        // Dew: here and there a drop catches the moon, slowly, one after the other.
        vec2 cell = vUv * uAtlas / 26.0, id = floor(cell); vec3 h = fract(sin(vec3(dot(id, vec2(12.99, 78.23)), dot(id, vec2(39.35, 11.14)), dot(id, vec2(73.16, 52.24))) + vL.z * 7.0) * vec3(4375.85, 2241.17, 3389.52));
        float drop = smoothstep(0.17, 0.03, length(fract(cell) - 0.3 - 0.4 * h.xy)) * step(0.62, h.z) * smoothstep(2.6, 0.8, lod) * (1.0 - leaf);
        o += mix(uMoon, vec3(1.0), 0.4) * drop * pow(0.5 + 0.5 * sin(uTime * (0.5 + 0.7 * h.x) + h.y * 40.0 + dot(V, vec3(31.0, 23.0, 27.0))), 18.0) * (0.35 + 2.2 * direct + 1.2 * glow + warm) * 4.5;
      #endif
      // Where the next jump goes: white blossom, rose in its shade and at its heart, as if the moon were inside it.
      #ifdef FACES
        float body = 0.10 + 1.06 * t.r * t.r;
      #else
        float body = 0.34 + 0.76 * t.r; // here the shade between the flowers is in the picture already
      #endif
      vec3 white = mix(mix(uDisc, vec3(1.0, 0.44, 0.68), 0.70) * 0.92, mix(uDisc, vec3(1.0), 0.45) * 1.25, smoothstep(0.02, 0.95, lit)) * body * mix(vec3(1.0), vec3(1.0, 0.42, 0.62), min(t.g, 0.8)) + uDisc * thin * thin * 0.7;
      o = mix(o, mix(white, vec3(1.0, 0.72, 0.30) * 1.9, smoothstep(0.78, 0.94, t.g)), vM.x * 0.94 * (1.0 - leaf));
      gl_FragColor = vec4(atmosphere(o, P), al);
    }`;
  const make = (defines) => new THREE.ShaderMaterial({ uniforms: own, vertexShader, fragmentShader, alphaToCoverage: true, defines: { ...(!fine && { LOW_LIGHT: "" }), ...(fine && { FACES: "" }), ...defines } });
  const far = make({}), near = fine ? make({ RELIEF: "" }) : far;

  let detail = 1, nextStir = 0; // detail drops below 1 on a slow device
  const stir = ({ x, y, z }) => { own.uStir.value[nextStir].set(x, y + 0.4, z, uniforms.uTime.value); nextStir = (nextStir + 1) % STIRS; };
  ctx.events.on("detail", (d) => { detail = d; });
  ctx.events.on("land", stir); ctx.events.on("jump", (e) => e.leap && stir(e)); ctx.events.on("dodge", () => stir(ctx.state.girl));
  return {
    crowns, cardMesh, map: spray.map, spray, mats: [far, near],
    update() {
      const eye = ctx.camera.position;
      for (const c of crowns) {
        const d = Math.hypot(eye.x - c.mid.x, eye.y - c.mid.y, eye.z - c.mid.z);
        c.share = Math.min(1, Math.max(c.least, 1.25 - d / c.reach)) * detail;
        c.mesh.material = d < c.wide + 5 && c.reach < 1e4 ? near : far; // the true depth of every flower is dear, so only the tree she is in has it
      }
    },
  };
}

// One petal as a small cupped grid. Its tip has a notch.
export function petalGrid(across, along, broad = 0.43, notch = 0.2, round = 0.09) {
  const pos = [], idx = [], info = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) {
    const u = (i / across) * 2 - 1, t = j / along, w = 0.07 + broad * Math.sin(Math.PI * t ** 0.85 * 0.86);
    pos.push(u * w, t * (1 - t * (notch * Math.exp(-((u / 0.24) ** 2)) + round * u * u)), 0.3 * t * t + 0.16 * u * u * t); info.push(t, u);
    if (i && j) { const q = j * (across + 1) + i; idx.push(q - 1, q - across - 2, q, q, q - across - 2, q - across - 1); }
  }
  return { pos, idx, info };
}

// The shapes everything is made of: a flower of five petals with its stamens, a bud, a leaf, a twig and a loose petal.
// aInfo is, for a petal, how far along and how far across it a point is; -1 and -2 are stamens.
export function shapes(THREE, one) {
  const geo = (pos, info, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("aInfo", new THREE.Float32BufferAttribute(info, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const pos = [], info = [], idx = [];
  for (let p = 0; p < 5; p++) {
    // Each petal leans a little to one side, so that it lies over the next and under the one before.
    const a = (p / 5) * TAU, c = Math.cos(a), s = Math.sin(a), base = pos.length / 3;
    for (let i = 0; i < one.pos.length; i += 3) { const [x, y, z] = one.pos.slice(i, i + 3); pos.push(x * c - y * s, x * s + y * c, z + x * 0.30); }
    info.push(...one.info); idx.push(...one.idx.map((k) => k + base));
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + 0.3, l = 0.30 + 0.1 * (i % 3), base = pos.length / 3, c = Math.cos(a), s = Math.sin(a);
    pos.push(-s * 0.025, c * 0.025, 0.05, s * 0.025, -c * 0.025, 0.05, c * l - s * 0.05, s * l + c * 0.05, 0.42, c * l + s * 0.05, s * l - c * 0.05, 0.42);
    info.push(-1, 0, -1, 0, -2, 0, -2, 0); idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const bud = [[], [], []];
  for (let j = 0; j <= 5; j++) for (let i = 0; i <= 6; i++) {
    const t = j / 5, a = (i / 6) * TAU, r = 0.30 * Math.sin(Math.PI * Math.min(1, t ** 0.8 * 0.97 + 0.03));
    bud[0].push(Math.cos(a) * r, t, Math.sin(a) * r); bud[1].push(t, i / 3 - 1);
    if (i && j) { const q = j * 7 + i; bud[2].push(q - 1, q, q - 8, q, q - 7, q - 8); }
  }
  return {
    flower: geo(pos, info, idx), bud: geo(...bud),
    leaf: geo([0, 0, 0, 0.3, 0.42, 0.1, 0, 0.45, 0, -0.3, 0.42, 0.1, 0, 1, 0.06], [0.3, 0, 0.6, 0, 0.45, 0, 0.6, 0, 1, 0], [0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3]),
    twig: geo([-0.5, 0, 0, 0.5, 0, 0, 0.35, 1, 0, -0.35, 1, 0], [0.5, 0, 0.5, 0, 0.5, 0, 0.5, 0], [0, 1, 2, 0, 2, 3]),
    petal: geo(one.pos, one.info, one.idx),
  };
}

// The atlas of clusters, painted once from real flowers. `map`: red is light and dark, green the
// deep pink heart, blue twigs (half) and leaves (full). `face`: which way each point looks, how
// far it stands out, and how many petals lie behind each other. `rise`: how high the
// neighbours stand to the right, above, to the left and below.
function sprays(ctx, size) {
  const { THREE, paint } = ctx, rnd = mulberry(8), range = (a, b) => a + rnd() * (b - a);
  const shape = shapes(THREE, size > 512 ? petalGrid(6, 5, 0.38) : petalGrid(4, 3, 0.38)), lists = { flower: [], bud: [], leaf: [], twig: [], petal: [] };
  const o = new THREE.Object3D(), z = new THREE.Vector3(0, 0, 1), y1 = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  // Every flower belongs to one of 80 layers.
  const layer = (h) => LOW_AT + (Math.round(Math.max(0, Math.min(1, (h - LOW_AT) / (HIGH_AT - LOW_AT))) * (LAYERS - 1)) / (LAYERS - 1)) * (HIGH_AT - LOW_AT);
  // Every picture keeps to its own tile: what would reach over the border moves in, or it would be cut off in a straight line.
  let tile = null; const EDGE = 0.004, room = (x, y, w, h) => { tile = [x + EDGE, y + EDGE, x + w - EDGE, y + h - EDGE]; };
  const place = (x, y, h, reach) => o.position.set(Math.max(tile[0] + reach, Math.min(tile[2] - reach, x)), Math.max(tile[1] + reach, Math.min(tile[3] - reach, y)), layer(h));
  const flower = (x, y, h, r, dx, dy, dz, light = 1, cup = 1) => {
    const turn = rnd() * TAU, big = range(0.88, 1.12);
    place(x, y, h, r * big * 0.96); o.quaternion.setFromUnitVectors(z, d.set(dx, dy, dz).normalize()); o.rotateZ(turn); o.scale.set(r, r, r * cup).multiplyScalar(big); o.updateMatrix();
    lists.flower.push([o.matrix.clone(), light * range(0.92, 1.05)]);
  };
  const bud = (x, y, h, l, dx, dy, dz) => { place(x, y, h, l); o.quaternion.setFromUnitVectors(y1, d.set(dx, dy, dz).normalize()); o.scale.setScalar(l); o.updateMatrix(); lists.bud.push([o.matrix.clone(), range(0.9, 1.05)]); };
  const leaf = (x, y, h, l, a, tilt, light) => { place(x, y, h, l); o.rotation.set(0, 0, a - Math.PI / 2); o.rotateX(tilt); o.scale.set(l, l, l); o.updateMatrix(); lists.leaf.push([o.matrix.clone(), light]); };
  const twig = (x0, y0, x1, y1, w, h) => { o.position.set(x0, y0, layer(h)); o.rotation.set(0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2); o.scale.set(w, Math.hypot(x1 - x0, y1 - y0), 1); o.updateMatrix(); lists.twig.push([o.matrix.clone(), 1]); };
  const petal = (x, y, h, r) => { place(x, y, h, r); o.rotation.set(0, 0, rnd() * TAU); o.rotateX(range(-0.9, 0.9)); o.scale.setScalar(r); o.updateMatrix(); lists.petal.push([o.matrix.clone(), range(0.88, 1)]); };
  const F = 0.0232; // the size of one flower: big enough to count its petals from the next branch
  // Cherry flowers grow in small balls, a handful from one bud. facing: how they sit on the ball.
  const ball = (x, y, h, r, n, f, light = 1) => {
    const turn = rnd() * TAU;
    for (let i = 0; i < n; i++) {
      const u = 1 - ((i + 0.4) / n) * 1.08, a = i * 2.39996 + turn, s = Math.sqrt(Math.max(0, 1 - u * u)), c = Math.cos(a) * s, e = Math.sin(a) * s;
      flower(x + c * r, y + e * r, h + u * r * 0.85, f * range(0.76, 1.16), c * 0.95 + range(-0.22, 0.22), e * 0.95 + range(-0.22, 0.22), 0.35 + Math.max(0, u) * 0.8, light, rnd() < 0.2 ? 1.9 : 1);
    }
  };
  for (let k = 0; k < 6; k++) {
    const cx = ((k % 3) + 0.5) / 3, cy = (Math.floor(k / 3) + 1.5) / 3, R = 0.150, heart = 0.122, loose = k > 3, ph = rnd() * 6, main = rnd() * TAU, balls = loose ? 9 : 14;
    room(cx - 1 / 6, cy - 1 / 6, 1 / 3, 1 / 3);
    const dome = (q) => 0.080 * Math.sqrt(Math.max(0, 1 - q * q)), lump = (a) => 0.80 + 0.10 * Math.sin(a * 2 + ph) + 0.07 * Math.sin(a * 5 + ph * 2);
    for (let i = 0; i < balls; i++) {
      const t = range(-0.9, 0.9), a = loose ? main + (t < 0 ? Math.PI : 0) + range(-0.7, 0.7) * (1.2 - Math.abs(t)) : i * 2.39996 + ph, q = loose ? 0.12 + Math.abs(t) * 0.76 : Math.sqrt((i + 0.35) / balls) * lump(a);
      const x = cx + Math.cos(a) * q * heart, y = cy + Math.sin(a) * q * heart, h = dome(q) + (loose ? range(-0.01, 0.02) : (i * 0.618) % 1 * 0.058 - 0.028), r = range(0.036, 0.052) * (loose ? 0.64 : 1); // some in front, some behind
      ball(x, y, h, r, Math.round((r / 0.04) ** 2 * (loose ? 8 : 9)), F);
      twig(cx, cy, x, y, 0.0026, -0.04);
      for (let j = 0; j < (loose ? 3 : 2); j++) { // buds on their stalks, looking out between the flowers
        const b = a + range(-1.3, 1.3), l = r * range(1.0, 1.4), bx = x + Math.cos(b) * l, by = y + Math.sin(b) * l; if (Math.hypot(bx - cx, by - cy) > 0.142) continue;
        twig(x, y, bx, by, 0.0016, h + 0.01); bud(bx, by, h + 0.012, F * range(0.7, 0.95), Math.cos(b), Math.sin(b), 0.5);
      }
    }
    // What lies beneath and between them, in the shade.
    if (!loose) for (let i = 0; i < 46; i++) { const a = i * 2.39996 + ph, q = Math.sqrt((i + 0.5) / 46) * lump(a) * 0.98; flower(cx + Math.cos(a) * q * 0.135, cy + Math.sin(a) * q * 0.135, dome(q) - range(0.030, 0.058), F * 1.05, Math.cos(a) * q * 0.5 + range(-0.5, 0.5), Math.sin(a) * q * 0.5 + range(-0.5, 0.5), 0.9); }
    // The edge comes apart into single flowers and petals.
    for (let i = 0; i < (loose ? 10 : 18); i++) { const a = rnd() * TAU, q = Math.min(0.92, lump(a) * range(1.0, 1.24)); flower(cx + Math.cos(a) * q * R, cy + Math.sin(a) * q * R, range(-0.03, 0.03), F * range(0.7, 0.95), Math.cos(a) * 0.8 + range(-0.3, 0.3), Math.sin(a) * 0.8 + range(-0.3, 0.3), 0.7); }
    for (let i = 0; i < 12; i++) { const a = rnd() * TAU, q = range(0.80, 0.99); petal(cx + Math.cos(a) * q * R, cy + Math.sin(a) * q * R, range(-0.02, 0.04), F * range(0.55, 0.8)); }
    for (let i = 0; i < 2; i++) { const a = rnd() * TAU; leaf(cx + Math.cos(a) * 0.70 * R, cy + Math.sin(a) * 0.70 * R, range(0.0, 0.05), range(0.028, 0.036), a + range(-0.6, 0.6), 0.4, 0.8); }
  }
  for (let k = 0; k < 4; k++) { // hanging sprays, thinner toward the end
    const cx = (k + 0.5) / 8, top = 0.328, len = 0.305, ph = rnd() * 6, at = (t) => cx + Math.sin(t * 3 + ph) * 0.012 * t;
    room(k / 8, 0, 1 / 8, 1 / 3);
    for (let i = 0; i < 12; i++) twig(at(i / 12), top - len * (i / 12), at((i + 1) / 12), top - len * ((i + 1) / 12), 0.0024 * (1.2 - i / 16), -0.05);
    for (let i = 0; i < 9; i++) {
      const t = 0.03 + 0.90 * (i / 9) + range(-0.02, 0.02), wide = 0.030 * (1 - 0.70 * t), a = i * 2.4 + ph, r = 0.030 * (1 - 0.55 * t);
      ball(at(t) + Math.cos(a) * wide * 0.6, top - len * t - r * 0.4, 0.01, r, Math.round(9 - 6 * t), F * (1 - 0.30 * t));
    }
    for (let i = 0; i < 6; i++) { const t = 0.55 + 0.43 * (i / 6), a = i % 2 ? 0.7 : 2.4; bud(at(t) + Math.cos(a) * 0.012, top - len * t, 0.0, F * 0.7, Math.cos(a) * 0.6, -1, 0.3); }
  }
  room(0.5, 0, 1 / 3, 1 / 3);
  for (let i = 0; i < 150; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 150), h = 0.12 * (1 - q * q); leaf(0.66667 + Math.cos(a) * q * 0.118, 0.16667 + Math.sin(a) * q * 0.112, h, range(0.030, 0.050), a + range(-0.9, 0.9), range(-0.2, 0.9), 0.35 + 0.65 * (1 - q) * rnd() + 0.2 * q); }
  for (let k = 0; k < 2; k++) {
    const cx = 0.91667, cy = (k + 0.5) / 6, n = 9 - k * 5; room(cx - 1 / 12, cy - 1 / 12, 1 / 6, 1 / 6);
    for (let j = 0; j < n; j++) { const b = j * 2.39996 + k, s = j || k ? (k ? 0.044 : 0.045 * Math.sqrt(j / n) + 0.008) : 0; twig(cx, cy - 0.02, cx + Math.cos(b) * s, cy + Math.sin(b) * s, 0.002, -0.05); flower(cx + Math.cos(b) * s, cy + Math.sin(b) * s, 0.05 - s * 0.6, 0.0235, Math.cos(b) * s * 20, Math.sin(b) * s * 20, 0.9); }
    for (let j = 0; j < 3; j++) { const b = j * 2.1 + 1; twig(cx, cy, cx + Math.cos(b) * 0.056, cy + Math.sin(b) * 0.056, 0.0016, 0); bud(cx + Math.cos(b) * 0.056, cy + Math.sin(b) * 0.056, 0.0, 0.016, Math.cos(b), Math.sin(b), 0.4); }
    for (let j = 0; j < 5; j++) { const a = rnd() * TAU; petal(cx + Math.cos(a) * 0.066, cy + Math.sin(a) * 0.066, 0, 0.012); }
    leaf(cx, cy, -0.02, 0.05, rnd() * TAU, 0.3, 0.6);
  }

  const mode = { value: 0 }, set = new THREE.Scene(), mats = [];
  const mat = (kind) => mats[mats.push(new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uMode: mode }, defines: { KIND: kind },
    vertexShader: "attribute vec2 aInfo; attribute float aLight; varying vec2 vI; varying vec3 vN; varying float vL, vZ; void main(){ vI = aInfo; vL = aLight; vN = mat3(instanceMatrix) * normal; vec4 p = instanceMatrix * vec4(position, 1.0); vZ = p.z; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: /* glsl */ `
      uniform int uMode; varying vec2 vI; varying vec3 vN; varying float vL, vZ;
      void main() {
        vec3 n = normalize(vN); if (n.z < 0.0) n = -n;
        if (uMode == 1) { gl_FragColor = vec4(n.xy * 0.5 + 0.5, 0.0, 1.0); return; }
        if (uMode == 2) { gl_FragColor = vec4(clamp((vZ - ${LOW_AT.toFixed(3)}) / ${(HIGH_AT - LOW_AT).toFixed(3)}, 0.0, 1.0), 0.0, 0.0, 1.0); return; }
        if (uMode == 3) { gl_FragColor = vec4(vec3(KIND == 0 ? (vI.x < 0.0 ? 0.04 : 0.125) : 0.30), 1.0); return; }
        #if KIND == 0
          float t = max(vI.x, 0.0), edge = smoothstep(0.55, 1.0, abs(vI.y)) * smoothstep(0.1, 0.4, t), vein = pow(abs(cos(vI.y * 9.0)), 6.0) * t * (1.0 - t) * 4.0;
          // Pale toward the tip, with fine veins, and a bright line where the rim curls up.
          float light = vL * (0.66 + 0.34 * smoothstep(0.0, 0.85, t) - 0.07 * vein) * (0.84 + 0.16 * n.z) + 0.10 * smoothstep(0.80, 1.0, max(t, abs(vI.y) * smoothstep(0.2, 0.6, t))), heart = 0.80 * smoothstep(0.50, 0.05, t) + 0.10 * vein + 0.08 * edge;
          if (vI.x < -0.5) { light = vI.x < -1.5 ? 1.0 : 0.8; heart = vI.x < -1.5 ? 1.0 : 0.55; } // stamens: full green is pollen
          gl_FragColor = vec4(light, heart, 0.0, 1.0);
        #elif KIND == 1
          gl_FragColor = vec4(vL * (0.5 + 0.5 * vI.x) * (0.6 + 0.4 * n.z), 0.0, 1.0, 1.0);
        #elif KIND == 3
          gl_FragColor = vI.x < 0.26 ? vec4(0.45, 0.0, 0.62, 1.0) : vec4(vL * (0.62 + 0.38 * vI.x) * (0.7 + 0.3 * n.z), 0.66 - 0.36 * vI.x, 0.0, 1.0);
        #else
          gl_FragColor = vec4(0.5, 0.0, 0.5, 1.0);
        #endif
      }`,
  })) - 1];
  for (const [name, kind] of [["flower", 0], ["petal", 0], ["leaf", 1], ["twig", 2], ["bud", 3]]) {
    const list = lists[name], mesh = new THREE.InstancedMesh(shape[name], mat(kind), list.length);
    list.forEach(([m], i) => mesh.setMatrixAt(i, m));
    shape[name].setAttribute("aLight", new THREE.InstancedBufferAttribute(Float32Array.from(list, (l) => l[1]), 1));
    mesh.frustumCulled = false; set.add(mesh);
  }
  const ready = (m) => () => { mode.value = m; for (const x of mats) { x.blending = m === 3 ? THREE.AdditiveBlending : THREE.NoBlending; x.depthTest = x.depthWrite = m !== 3; } };
  const map = paint.scene(size, set, { empty: [0.78, 0.12, 0], ready: ready(0) });
  const tall = paint.scene(size, set, { empty: [0, 0, 0], ready: ready(2), half: true, small: false });
  // From every point 80 looks at what stands around it, 20 to each side.
  const rise = paint.shader(size, /* glsl */ `
    uniform sampler2D tall; float here;
    float look(vec2 d) {
      float t = 0.0011, top = 0.0;
      for (int i = 0; i < 10; i++) { top = max(top, (texture2D(tall, vUv + d * t).r - here) * ${(HIGH_AT - LOW_AT).toFixed(3)} / t * (1.0 - t / 0.075)); t *= 1.5; }
      return top / sqrt(1.0 + top * top);
    }
    float side(float a) { return 0.5 * (look(vec2(cos(a - 0.4), sin(a - 0.4))) + look(vec2(cos(a + 0.4), sin(a + 0.4)))); }
    void main() { here = texture2D(tall, vUv).r; gl_FragColor = vec4(side(0.0), side(1.5708), side(3.1416), side(4.7124)); }`, { uniforms: { tall: { value: tall } } });
  if (size <= 512) { // phones: the shade between the flowers goes straight into the picture
    const all = paint.shader(size, "uniform sampler2D map, rise; void main(){ vec4 c = texture2D(map, vUv), r = texture2D(rise, vUv); float n = 1.0 - dot(r * r, vec4(0.25)); c.r *= mix(0.42, 1.08, n * n); gl_FragColor = c; }", { uniforms: { map: { value: map }, rise: { value: rise } } });
    paint.free(map, tall, rise);
    return { map: all, face: null, rise: null };
  }
  const turned = paint.scene(size, set, { empty: [0.5, 0.5, 0], ready: ready(1), small: false }), count = paint.scene(size / 2, set, { ready: ready(3), small: false });
  const face = paint.shader(size, "uniform sampler2D map, turned, tall, count; void main(){ float a = texture2D(map, vUv).a; gl_FragColor = vec4(texture2D(turned, vUv).rg, a > 0.03 ? texture2D(tall, vUv).r / a : 0.3, texture2D(count, vUv).r); }", { uniforms: { map: { value: map }, turned: { value: turned }, tall: { value: tall }, count: { value: count } } });
  paint.free(tall, turned, count);
  return { map, face, rise };
}
