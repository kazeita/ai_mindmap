// Ten-chan falls in, and a goldfish brings her back: the splash, the fish and how she sits on it.
// Where she is at any moment is player.js's business (the modes "sink" and "ride" of state.girl);
// the fish swims where she is, and once she has hopped off it leaps for joy and dives away.
// Golden like the paper lanterns and glowing like them, never red: that is only for the necklace's cord.
import { TUNE } from "./tune.js";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), G = 11; // G: how fast drops fall
// Its body from nose (0) to tail (1): half as high and half as wide as this, in metres.
const BODY = [[0, 0.03, 0.03], [0.05, 0.16, 0.14], [0.16, 0.33, 0.28], [0.34, 0.47, 0.37], [0.52, 0.46, 0.34], [0.72, 0.29, 0.20], [0.88, 0.15, 0.09], [1, 0.11, 0.05]];
const zAt = (u) => -1.05 + 1.8 * u, SEAT = 0.36; // where along it she kneels
function wide(u) {
  let i = 0;
  while (i < BODY.length - 2 && u > BODY[i + 1][0]) i++;
  const [a, h, w] = BODY[i], [b, h2, w2] = BODY[i + 1], k = clamp((u - a) / (b - a), 0, 1), e = k * k * (3 - 2 * k), s = k * 0.5 + e * 0.5;
  return [h + (h2 - h) * s, w + (w2 - w) * s];
}

export function createGoldfish(ctx) {
  const { THREE, scene, look, palette, art, quality, state, events, lake, girl, rng } = ctx;
  const level = { low: 0, mid: 1, high: 2 }[quality], { uniforms } = look, { color } = palette, g = state.girl;
  const own = { uSwim: { value: new THREE.Vector2(0, 1) }, uGold: { value: new THREE.Color(art.goldfish.gold) }, uCream: { value: new THREE.Color(art.goldfish.cream) }, uRose: { value: color.petalBack } };
  const shaderOf = (options) => new THREE.ShaderMaterial({ ...options, defines: level ? {} : { LOW_LIGHT: "" }, uniforms: { ...uniforms, ...own, ...options.uniforms } });

  // ---------- its shape ----------
  // `aPart`: fin or not, along (0 at the nose or a fin's root), across.
  function build(make) {
    const P = [], K = [], I = [];
    make((nu, nv, fin, f) => {
      const from = P.length / 3;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(...f(i / nu, j / nv)); K.push(fin, i / nu, j / nv); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = from + i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("aPart", new THREE.Float32BufferAttribute(K, 3)); geo.setIndex(I); geo.computeVertexNormals();
    return geo;
  }
  const body = build((sheet) => sheet([16, 22, 30][level], [14, 18, 26][level], 0, (u, v) => { const [h, w] = wide(u), a = v * Math.PI * 2; return [-Math.sin(a) * w, -Math.cos(a) * h + 0.03 * Math.sin(u * 3.1), zAt(u)]; }));
  const fins = build((sheet) => {
    for (const s of [1, -1]) {
      // The tail is a double veil, long at its ends and short in the middle.
      sheet(8, [10, 12, 16][level], 1, (u, v) => { const c = v * 2 - 1, a = 0.12 + c * 1.0, long = 1.15 * (0.52 + 0.48 * Math.abs(c) ** 1.4); return [s * (0.02 + 0.42 * u * u * (1 - 0.5 * Math.abs(c))), 0.03 + Math.sin(a) * u * long * 0.85, zAt(0.97) + Math.cos(a) * u * long]; });
      sheet(4, 5, 2, (u, v) => { const a = 0.25 + v * 0.8, [, w] = wide(0.3); return [s * (w * 0.92 + Math.cos(a) * u * 0.62), -0.02 - 0.10 * u, zAt(0.27) + v * 0.14 + Math.sin(a) * u * 0.62]; });
    }
    sheet(4, 9, 1, (u, v) => { const along = 0.50 + 0.38 * v, [h] = wide(along); return [0, h * 0.94 + u * 0.44 * Math.sin(0.9 + 1.9 * v) ** 0.8, zAt(along) + u * 0.30]; });
  });

  const swim = /* glsl */ `
    uniform vec2 uSwim; attribute vec3 aPart; varying vec3 vL, vN, vW, vPart;
    void main() {
      vPart = aPart; vL = position; vec3 p = position;
      float far = smoothstep(-0.9, 1.9, p.z), a = (0.012 + 0.34 * far * far) * uSwim.y, w = uSwim.x - p.z * 2.3;
      if (aPart.x > 1.5) p.y += 0.20 * aPart.y * sin(uSwim.x * 0.5 - aPart.z); // it paddles
      else if (aPart.x > 0.5) p.x += 0.07 * aPart.y * sin(uSwim.x * 1.3 - p.z * 6.0 + p.y * 4.0);
      p.x += a * sin(w);
      vec3 n = normal; n.z += n.x * a * 2.3 * cos(w); // it bends
      vW = (modelMatrix * vec4(p, 1.0)).xyz; vN = mat3(modelMatrix) * n;
      gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
    }`;
  const light = /* glsl */ `
    uniform vec3 uGold, uCream, uRose; varying vec3 vL, vN, vW, vPart;
    vec3 lit(vec3 N, float through) {
      float sun = dot(N, uKeyDir);
      return mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * 0.55 + uMoon * uMoonPower * (0.10 + 0.95 * max(sun, 0.0) + through * max(-sun, 0.0)) * moonLeft(vW);
    }`;
  const fish = new THREE.Group(); fish.rotation.order = "YXZ"; fish.visible = false;
  const skin = new THREE.Mesh(body, shaderOf({
    vertexShader: swim,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${light}
      void main() {
        vec3 N = normalize(vN), V = normalize(vW - cameraPosition); float u = vPart.y, high = vL.y;
        // Gold above, cream below, with a few pale patches.
        float pale = smoothstep(0.50, 0.62, texture2D(uNoise, vL.zy * 0.33 + 0.31).r), top = smoothstep(-0.26, 0.24, high);
        vec3 c0 = mix(uCream, uGold, clamp(top - 0.55 * pale * smoothstep(0.25, 0.4, u), 0.0, 1.0));
        // Scales, each a little darker at its root.
        vec2 q = vec2(u * 17.0, vPart.z * 26.0); q.x += 0.5 * mod(floor(q.y), 2.0); vec2 f = fract(q) - vec2(0.42, 0.5); float l = length(f * vec2(1.0, 0.9)), here = smoothstep(0.24, 0.32, u) * smoothstep(0.98, 0.86, u), d = length(vW - cameraPosition);
        here *= smoothstep(26.0, 8.0, d); c0 *= 1.0 - 0.30 * here * smoothstep(0.34, 0.54, l);
        N = normalize(N + 0.22 * here * vec3(0.0, f.y, f.x));
        vec3 c = c0 * lit(N, 0.0);
        // It glows from within like a paper lantern, most where its body is thin.
        float thin = pow(1.0 - abs(dot(N, V)), 2.0);
        c += c0 * uGold * (0.62 + 0.9 * thin + 0.5 * smoothstep(0.55, 1.0, u)) * (0.92 + 0.08 * sin(uTime * 2.1));
        c += uMoon * uMoonPower * pow(max(dot(reflect(V, N), uMoonDir), 0.0), 26.0) * 1.3; // wet
        // Its face: a round eye, a blush, the edge of its gills and a small mouth.
        vec2 e = vec2(vL.z + 0.800, high - 0.085); float r = length(e);
        c = mix(c, uRose * 0.95, 0.5 * smoothstep(0.13, 0.03, length(e - vec2(0.07, -0.16))));
        c *= 1.0 - 0.35 * smoothstep(0.016, 0.0, abs(length(vec2(vL.z + 0.86, (high + 0.02) * 0.75)) - 0.36)) * smoothstep(0.05, 0.0, abs(high + 0.03) - 0.24) * step(-0.8, vL.z);
        c = mix(c, uCream * 1.15, smoothstep(0.118, 0.106, r)); c = mix(c, vec3(0.055, 0.032, 0.060), smoothstep(0.084, 0.072, r));
        c += vec3(1.9) * smoothstep(0.030, 0.018, length(e - vec2(-0.022, 0.032))) + vec3(0.7) * smoothstep(0.016, 0.008, length(e - vec2(0.028, -0.030)));
        c *= 1.0 - 0.6 * smoothstep(0.014, 0.004, abs(high + 0.055 - 1.3 * (vL.x * vL.x))) * smoothstep(-0.955, -0.985, vL.z);
        c = mix(c, uSky * uSkyPower * 0.9 + uCream * 0.25, 0.6 * smoothstep(0.07, 0.0, vW.y)); // foam where it leaves the water
        gl_FragColor = vec4(mix(atmosphere(c, vW), c, 0.5), 1.0);
      }`,
  }));
  const veil = new THREE.Mesh(fins, shaderOf({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: swim,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${light}
      void main() {
        vec3 N = normalize(vN), V = normalize(vW - cameraPosition); if (dot(N, V) > 0.0) N = -N;
        float u = vPart.y, v = vPart.z, tail = step(vPart.x, 1.5), ray = 0.5 + 0.5 * cos(v * mix(34.0, 88.0, tail)), edge = smoothstep(0.86, 1.0, u);
        vec3 c0 = mix(uGold, uCream, smoothstep(0.15, 1.0, u) * 0.85); vec3 c = c0 * lit(N, 0.9);
        c += c0 * mix(uGold, uCream, 0.4 * u) * (0.50 + 0.42 * ray * (1.0 - 0.5 * u) + 0.5 * edge);
        gl_FragColor = vec4(mix(atmosphere(c, vW), c, 0.5), (0.90 - 0.42 * u + 0.12 * ray) * smoothstep(1.0, 0.95, u));
      }`,
  }));
  veil.renderOrder = 38; // after the water
  for (const m of [skin, veil]) { m.frustumCulled = false; fish.add(m); }
  scene.add(fish);

  // ---------- the water it throws up ----------
  // A crown of water stands up where something goes in or comes out, and drops fly from it.
  const CROWNS = 3, crowns = Array.from({ length: CROWNS }, () => new THREE.Vector4(0, 0, -99, 0)), DROPS = [72, 132, 210][level];
  const wall = new THREE.InstancedBufferGeometry();
  {
    const around = [48, 72, 96][level], P = [], I = [];
    for (let i = 0; i <= around; i++) for (let j = 0; j <= 3; j++) P.push((i / around) * Math.PI * 2, j / 3, 0);
    for (let i = 0; i < around; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; I.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
    wall.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); wall.setIndex(I);
    wall.setAttribute("aI", new THREE.InstancedBufferAttribute(Float32Array.from({ length: CROWNS }, (_, i) => i), 1)); wall.instanceCount = CROWNS;
  }
  const water = /* glsl */ `vec3 wet(float bright) { return uSky * uSkyPower * 0.55 + uMoon * uMoonPower * (0.12 + 0.80 * bright); }`;
  const crown = new THREE.Mesh(wall, shaderOf({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uCrowns: { value: crowns } },
    vertexShader: /* glsl */ `
      attribute float aI; uniform vec4 uCrowns[${CROWNS}]; uniform float uTime; varying vec3 vW; varying vec3 vP;
      void main() {
        vec4 c = uCrowns[int(aI)]; float t = (uTime - c.z) / 0.62, a = position.x, v = position.y, big = 0.55 + 0.45 * c.w;
        if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float finger = 0.5 + 0.5 * sin(a * 11.0 + c.x + 1.2 * sin(a * 3.0 + c.y)), high = big * 1.35 * sin(3.1416 * pow(t, 0.7)) * mix(1.0, 0.42 + 0.58 * finger * finger * (0.75 + 0.25 * sin(a * 2.0 + c.y)), v * smoothstep(0.0, 0.3, t));
        float r = big * (0.45 + 0.85 * sqrt(t) + v * (0.18 + 0.45 * t)); vP = vec3(a, v, t);
        vW = vec3(c.x + cos(a) * r, v * high, c.y + sin(a) * r);
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${water} varying vec3 vW, vP;
      void main() {
        float v = vP.y, t = vP.z, n = texture2D(uNoise, vec2(vP.x * 0.9, v * 0.30 - t * 0.35)).r * 0.6 + texture2D(uNoise, vec2(vP.x * 2.7, v * 0.8 - t * 0.5)).r * 0.4;
        // A thin sheet of water with a bright lip, which tears as it falls.
        float whole = smoothstep(0.0, 0.14, n - 0.20 - 0.75 * max(t - 0.30, 0.0) * (0.5 + 0.5 * v)), lip = smoothstep(0.72, 1.0, v), streak = smoothstep(0.50, 0.66, n);
        gl_FragColor = vec4(atmosphere(wet(0.15 + 0.75 * lip + 0.35 * streak), vW), whole * (0.16 + 0.52 * lip + 0.22 * streak) * smoothstep(1.0, 0.7, t));
      }`,
  }));
  const drop = new THREE.InstancedBufferGeometry(), from = new Float32Array(DROPS * 4).fill(-99), fly = new Float32Array(DROPS * 4);
  drop.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); drop.setIndex([0, 1, 2, 0, 2, 3]);
  const fromA = new THREE.InstancedBufferAttribute(from, 4).setUsage(THREE.DynamicDrawUsage), flyA = new THREE.InstancedBufferAttribute(fly, 4).setUsage(THREE.DynamicDrawUsage);
  drop.setAttribute("aFrom", fromA); drop.setAttribute("aFly", flyA); drop.instanceCount = DROPS; // place and birthday; speed and size
  const spray = new THREE.Mesh(drop, shaderOf({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aFrom, aFly; uniform float uTime; varying vec2 vP; varying vec3 vW;
      void main() {
        float t = uTime - aFrom.w; vec3 p = aFrom.xyz + aFly.xyz * t; p.y -= ${(G / 2).toFixed(1)} * t * t;
        if (t < 0.0 || t > 2.0 || p.y < -0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 v = aFly.xyz - vec3(0.0, ${G.toFixed(1)} * t, 0.0), to = p - cameraPosition; float d = length(to), fast = length(v);
        vec3 side = normalize(cross(v, to) + 1e-4), on = cross(to / d, side); float size = max(aFly.w, d * 0.0012);
        vP = position.xy; vW = p + side * position.x * size + on * position.y * size * (1.0 + fast * 0.10); // a fast drop is long
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${water} varying vec2 vP; varying vec3 vW;
      void main() { float r = length(vP); if (r > 1.0) discard; gl_FragColor = vec4(atmosphere(wet(smoothstep(0.55, 0.0, length(vP - vec2(-0.25, 0.30))) + 0.5 * smoothstep(0.6, 1.0, r)), vW), smoothstep(1.0, 0.7, r) * 0.9); }`,
  }));
  // Its light on the water, and through the water before it comes up.
  const halo = { value: new THREE.Vector4() }, shine = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shaderOf({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uHalo: halo },
    vertexShader: "uniform vec4 uHalo; varying vec2 vP; varying vec3 vW; void main(){ vP = position.xz; vW = vec3(uHalo.x + vP.x * uHalo.z, 0.007, uHalo.y + vP.y * uHalo.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }",
    fragmentShader: `${look.glsl.pars}\nuniform vec3 uGold, uCream; uniform vec4 uHalo; varying vec2 vP; varying vec3 vW; void main(){ float r = length(vP), n = 0.75 + 0.5 * texture2D(uNoise, vW.xz * 0.11 + uTime * 0.06).r; gl_FragColor = vec4(mix(uGold, uCream, 0.45) * exp(-r * r * 5.0 * n) * smoothstep(1.0, 0.7, r) * uHalo.w, 1.0); }`,
  }));
  crown.renderOrder = 39; spray.renderOrder = 40; shine.renderOrder = 38;
  for (const m of [crown, spray, shine]) { m.frustumCulled = false; m.visible = false; m.layers.set(1); scene.add(m); }

  let nextCrown = 0, nextDrop = 0, busy = 0; // busy: seconds until the last drop is down
  function throwUp(x, z, n, power, push = 1, dx = 0, dz = 0) {
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.2832, out = (0.35 + 1.5 * rng()) * push, r = 0.35 * power + 0.3 * rng();
      from.set([x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r, state.time + 0.04 * rng()], nextDrop * 4);
      fly.set([Math.cos(a) * out + dx, (1.6 + 4.6 * rng() ** 1.5) * (0.5 + 0.5 * power), Math.sin(a) * out + dz, 0.018 + 0.040 * rng() ** 2], nextDrop * 4);
      nextDrop = (nextDrop + 1) % DROPS;
    }
    fromA.needsUpdate = flyA.needsUpdate = true; busy = 1.6;
  }
  function splash(x, z, power, n) {
    crowns[nextCrown].set(x, z, state.time, power); nextCrown = (nextCrown + 1) % CROWNS;
    throwUp(x, z, n, power); lake.ring(x, z, 1.1 + 0.8 * power); lake.ring(x, z, 0.6);
  }

  // ---------- what happens ----------
  const IN = { pose: "fall", face: { surprised: 0.9, aa: 0.4 } }, ON = { pose: "kneel", left: [0.15, 0.50, 0.34, 0.6, 0.4], right: [-0.15, 0.50, 0.34, 0.6, 0.4], face: { happy: 0.95, aa: 0.25 }, tilt: 0.06 };
  const seat = new THREE.Vector3(0, wide(SEAT)[0] * 0.95, zAt(SEAT)), v = new THREE.Vector3(), off = { x: 0, z: 0, y: 0, yaw: 0, t: 9, in: true };
  let acting = false, lastYaw = 0, lean = 0, pitch = 0, height = 0, wake = 0, sinking = 0;
  const act = (how) => { girl.act(how); acting = !!how; };
  events.on("fall", ({ x, z, hit }) => { act(IN); sinking = 0; splash(x, z, 0.6 + 0.4 * hit, DROPS * 0.42 | 0); });
  events.on("ride", () => { act(ON); lastYaw = g.yaw; height = g.y; pitch = lean = wake = 0; off.t = 9; splash(g.x, g.z, 0.7, DROPS * 0.30 | 0); });
  events.on("reset", () => { if (acting) act(null); fish.visible = false; off.t = 9; halo.value.w = 0; });

  function put(yaw, dt) {
    fish.rotation.set(pitch, yaw, lean); fish.visible = true;
    own.uSwim.value.x += dt * (11 + Math.min(12, g.mode === "ride" ? g.speed * 0.3 : 4));
  }
  return {
    update(dt) {
      if (dt <= 0) return;
      const ride = g.mode === "ride", sink = g.mode === "sink", glow = halo.value;
      if (acting && !ride && !sink) {
        act(null);
        if (fish.visible) Object.assign(off, { x: fish.position.x, y: fish.position.y, z: fish.position.z, yaw: lastYaw, t: 0, in: false });
      }
      if (ride) {
        const turned = Math.atan2(Math.sin(g.yaw - lastYaw), Math.cos(g.yaw - lastYaw)) / dt, k = 1 - Math.exp(-dt * 12);
        pitch += (clamp(Math.atan2((g.y - height) / dt, 6), -0.2, 0.75) + 0.13 - pitch) * k; lean += (clamp(turned * 0.10, -0.45, 0.45) - lean) * k;
        lastYaw = g.yaw; height = g.y;
        put(g.yaw, dt);
        fish.position.set(g.x, g.y, g.z).sub(v.copy(seat).applyEuler(fish.rotation));
        if ((wake -= dt) <= 0) { // spray from both sides
          wake = 0.07; lake.ring(g.x, g.z, 0.8);
          throwUp(g.x, g.z, [2, 3, 5][level], 0.5, 1.6, Math.sin(g.yaw) * g.speed * 0.06, Math.cos(g.yaw) * g.speed * 0.06);
        }
      } else if (off.t < 1) { // she is off: one leap for joy, and down
        off.t += dt; const t = off.t, up = t < 0.55 ? 0.75 * Math.sin((Math.PI * t) / 0.55) : -3.4 * (t - 0.55), y = off.y + up, far = 5.5 * t;
        pitch += (clamp(Math.atan2((y - fish.position.y) / dt, 5.5), -1, 0.8) - pitch) * (1 - Math.exp(-dt * 16)); lean *= Math.exp(-dt * 4);
        put(off.yaw, dt);
        fish.position.set(off.x - Math.sin(off.yaw) * far, y, off.z - Math.cos(off.yaw) * far);
        if (!off.in && t > 0.5) { off.in = true; splash(fish.position.x, fish.position.z, 0.45, DROPS * 0.16 | 0); }
        if (t >= 1) fish.visible = false;
      } else fish.visible = false;

      // Its light: a glimmer that grows under her, then a glow that swims along.
      sinking = sink ? sinking + dt : 0;
      const want = ride ? 0.55 : sink ? 1.5 * Math.min(1, sinking / TUNE.road.fall) : off.t < 1 ? 0.4 * (1 - off.t) : 0;
      glow.w += (want - glow.w) * (1 - Math.exp(-dt * 14));
      if (ride || sink) glow.set(g.x, g.z, ride ? 3.4 : 1.2 + 4 * sinking, glow.w); else if (fish.visible) glow.set(fish.position.x, fish.position.z, 3, glow.w);
      shine.visible = glow.w > 0.01;
      const aside = lake.push[TUNE.road.mirrors]; if (ride || sink) { aside.x = g.x; aside.y = g.z; } // lanterns make way
      aside.z += ((ride || sink ? 1.7 : 0) - aside.z) * (1 - Math.exp(-dt * 5));
      busy -= dt; spray.visible = crown.visible = busy > 0;
    },
    dispose() { if (acting) girl.act(null); },
  };
}
