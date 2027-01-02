// The road of mirrors as you see it; where they lie and when they dip is decided in road.js.
// Every mirror shows the lake's own second picture, so the sky and Ten-chan are in it exactly as
// they move. One that is under water is drawn where the eye finds it on the surface, faint, so the
// road never disappears. The next place is lit like a branch, in the moon's colour and with petals
// rising from it, as long as a jump there is safe. The last one holds the moon.
import { TUNE } from "./tune.js";

const T = TUNE.road, N = T.mirrors, R = T.r;

export function createMirrors(ctx) {
  const { THREE, scene, look, palette, quality, state, events, lake, sky, world, grove, rng } = ctx;
  const level = { low: 0, mid: 1, high: 2 }[quality], { uniforms } = look, { color } = palette, road = state.road;
  const vec4s = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  // uAt: where it is, and how far under. uHow: about to go under, lit, and its newest ripple: how old and how strong.
  // The place after the last mirror is the one in the garden.
  const own = {
    uBegin: { value: new THREE.Vector2(0, 12) }, // the light over the first one: how strong, how high
    uAt: { value: vec4s(N + 1) }, uHow: { value: vec4s(N + 1) }, uShow: { value: 0 }, uEnd: { value: new THREE.Vector2(0, -1) }, // uEnd: which way the road ends
    uDisc: { value: color.disc }, uRose: { value: color.petalBack }, uDeep: { value: color.skyTop },
  };
  const shaderOf = (options) => new THREE.ShaderMaterial({ transparent: true, ...options, defines: level ? {} : { LOW_LIGHT: "" }, uniforms: { ...uniforms, ...own, ...options.uniforms } });
  function add(geometry, count, material, order) {
    geometry.setAttribute("aI", new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i), 1));
    geometry.instanceCount = count;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = order; mesh.layers.set(1);
    scene.add(mesh);
    return mesh;
  }

  // ---------- the mirrors ----------
  // Round with eight soft lobes, like the old ones in shrines: the glass, a rim that stands up a little, and its side.
  const disc = new THREE.InstancedBufferGeometry();
  {
    //             radius, height, which way it leans
    const rings = [[0.45, 0, 0], [0.84, 0, 0], [0.875, 0.030, -1.3], [0.92, 0.044, 0], [0.965, 0.034, 1.0], [1, 0, 2.2], [1, -0.12, 9]];
    const around = [40, 56, 80][level], P = [0, 0, 0], K = [0, 0], I = [];
    rings.forEach(([r, y, lean], k) => {
      for (let i = 0; i < around; i++) {
        const a = (i / around) * Math.PI * 2, lobe = r * (0.962 + 0.038 * Math.abs(Math.cos(a * 4)) ** 0.7);
        P.push(Math.cos(a) * lobe, y, Math.sin(a) * lobe); K.push(r + (k === rings.length - 1 ? 0.05 : 0), lean);
        const here = 1 + k * around + i, next = 1 + k * around + ((i + 1) % around);
        if (!k) I.push(0, next, here); else I.push(here - around, next - around, here, next - around, next, here);
      }
    });
    disc.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); disc.setAttribute("aKind", new THREE.Float32BufferAttribute(K, 2)); disc.setIndex(I);
  }
  const glass = add(disc, N, shaderOf({
    side: THREE.DoubleSide,
    uniforms: { ...lake.mirror, uFace: { value: sky.face }, uBead: { value: sky.bead }, uGap: sky.gap, uScatter: { value: world.scatter } },
    vertexShader: /* glsl */ `
      attribute float aI; attribute vec2 aKind; uniform vec4 uAt[${N + 1}], uHow[${N + 1}]; uniform float uShow;
      varying vec3 vW; varying vec2 vP, vKind; varying vec4 vHow; varying float vI, vWet;
      void main() {
        vec4 at = uAt[int(aI)]; float grow = uShow * (1.0 + 0.5 * sin(uShow * 3.14159) * (1.0 - uShow));
        vP = position.xz; vKind = aKind; vHow = uHow[int(aI)]; vI = aI;
        float flat1 = 1.0 - smoothstep(0.0, -0.10, at.y); // under water only its face is seen, not its side
        vW = vec3(at.x + position.x * ${R.toFixed(2)} * grow, at.y + position.y * flat1 - 0.25 * (1.0 - uShow), at.z + position.z * ${R.toFixed(2)} * grow);
        // What is under water appears on its surface, a little higher than it really is.
        float deep = max(0.0, 0.008 - vW.y); vWet = smoothstep(0.0, 0.22, deep);
        if (deep > 0.0) { vec3 q = vec3(vW.x, 0.008 - deep * 0.75, vW.z), e = cameraPosition; vW = e + (q - e) * ((e.y - 0.008) / max(e.y - q.y, 0.02)); }
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform sampler2D uMirror, uFace, uBead, uScatter; uniform mat4 uMirrorAt; uniform vec3 uDisc, uRose, uDeep; uniform vec2 uEnd; uniform float uGap, uShow;
      varying vec3 vW; varying vec2 vP, vKind; varying vec4 vHow; varying float vI, vWet;
      void main() {
        vec3 to = vW - cameraPosition; float d = length(to), warn = vHow.x, lit = vHow.y, r = vKind.x; vec3 V = to / d;
        float beat = 0.5 + 0.5 * sin(uTime * 15.0), last = step(${(N - 1.5).toFixed(1)}, vI), rim = smoothstep(0.83, 0.86, r);

        // What it shows: still when it lies still, trembling before it goes, bent by the water above it.
        vec2 q = vP * ${R.toFixed(2)} + vI * 3.7, s = (texture2D(uNoise, q * 0.15 + uTime * vec2(0.021, 0.013)).rg - 0.5) * (0.006 + 0.10 * vWet) + (texture2D(uNoise, q * 0.55 + uTime * vec2(0.31, -0.22)).rg - 0.5) * 0.13 * warn;
        vec3 up = reflect(V, normalize(vec3(-s.x, 1.0, -s.y))); up.y = max(up.y, 0.003);
        // Close to her it has to fit to the centimetre, or her feet would not stand on their own reflection.
        vec2 her = uGirl.xz - vW.xz; float on = max(dot(her, up.xz) / max(dot(up.xz, up.xz), 1e-4), 0.0), off = length(her - up.xz * on), reach = mix(clamp(d * 0.9, 1.5, 140.0), min(on, 20.0), smoothstep(1.3, 0.5, off));
        vec4 p = uMirrorAt * vec4(vW + up * reach, 1.0);
        vec3 c = min(texture2D(uMirror, clamp(p.xy / p.w, 0.002, 0.998)).rgb, vec3(16.0));
        vec3 light = uSky * uSkyPower * 0.40 + uMoon * uMoonPower * 0.35, silver = mix(uSky, vec3(1.0), 0.45);
        c = c * mix(vec3(1.0), silver, 0.4) * 1.22 + silver * 0.055;
        // Two long glints that slide over the glass as you pass.
        float slide = dot(vP, vec2(0.80, 0.60)) + dot(V.xz, vec2(1.3, -1.0)) * 0.8 + vI * 0.23, glint = smoothstep(0.17, 0.10, abs(fract(slide * 0.5) * 2.0 - 1.0)) + 0.6 * smoothstep(0.06, 0.02, abs(fract(slide * 0.5) * 2.0 - 1.27));
        c += silver * glint * 0.13 * (1.0 - vWet);

        // The last one holds the moon.
        if (last > 0.5) {
          vec2 m = vec2(dot(vP, vec2(-uEnd.y, uEnd.x)), dot(vP, uEnd)) / 0.70 + s * 1.5; float k = length(m), in1 = smoothstep(1.02, 0.97, k);
          vec4 f = texture2D(uFace, m * 0.5 + 0.5); float hole = smoothstep(0.44, 0.56, texture2D(uBead, (m - vec2(0.20, 0.10)) / 0.72 + 0.5).r) * uGap;
          vec3 moon = uDisc * mix(1.30, 0.80, f.g) * (0.80 + 0.55 * f.r) * (0.62 + 0.76 * f.b);
          c = mix(c, mix(moon, uDeep * 0.5, hole), in1 * mix(0.55, 1.0, smoothstep(0.35, 0.75, off))); // she is still in it
          c += uDisc * (0.55 * exp(-max(k - 1.0, 0.0) * 5.0) * (1.0 - in1) + 0.10) * (0.9 + 0.1 * sin(uTime * 1.3));
        }

        #ifndef LOW_LIGHT
          // A few petals have settled on it.
          vec4 f2 = texture2D(uScatter, q * 0.42); float fallen = smoothstep(0.02, 0.09, 0.16 * smoothstep(0.25, 0.8, r) - f2.b) * f2.a * (1.0 - rim) * (1.0 - vWet) * smoothstep(0.6, 1.0, uShow);
          c = mix(c, mix(uDisc, uRose, 0.5 + 0.5 * f2.g) * (0.4 + 0.8 * f2.r) * light, fallen);
        #endif

        // The rim: pale metal that catches the moon.
        vec2 way = normalize(vP + 1e-4); vec3 n = normalize(vec3(way.x * vKind.y, 1.0, way.y * vKind.y)), h = normalize(uMoonDir - V);
        float bead = 0.86 + 0.14 * smoothstep(-0.3, 0.3, cos(atan(vP.y, vP.x) * 48.0)) * smoothstep(40.0, 12.0, d);
        vec3 metal = silver * (light * (0.55 + 0.75 * max(dot(n, uKeyDir), 0.0)) + uMoon * uMoonPower * pow(max(dot(n, h), 0.0), 22.0) * 1.1) * bead + uDisc * (0.16 + 0.30 * last);
        // A light runs round the rim before the mirror goes under, and the whole mirror blushes.
        float run = pow(0.5 + 0.5 * cos(atan(vP.y, vP.x) * 2.0 - uTime * 9.0), 3.0);
        metal += uDisc * 0.55 * smoothstep(12.0, 40.0, d); // far away the rim is all you see of it
        metal = mix(metal, uRose * (0.75 + 0.9 * run), warn * 0.9);
        metal = mix(metal, uDisc * (1.75 + 0.25 * sin(uTime * 2.6)), lit * 0.9);
        c = mix(c, c * 0.45 + uRose * (0.42 + 0.34 * beat), warn * 0.62 * (1.0 - 0.5 * r));
        c += uDisc * (0.16 * lit * smoothstep(0.35, 0.95, r) + 0.10 * smoothstep(14.0, 50.0, d));
        c = mix(c, metal, rim);

        // Under water it is dim and blue, but there.
        c = mix(c, c * 0.55 + uDeep * 0.35 + uSky * 0.05, vWet);
        float wave = (texture2D(uNoise, q * 0.35 + uTime * 0.05).r - 0.5) * 0.35 * vWet, edge = smoothstep(1.03, 0.99, min(r, 1.0) + wave * 0.5);
        gl_FragColor = vec4(mix(atmosphere(c, vW), c, 0.55), uShow * mix(1.0, 0.42, vWet) * edge * (r > 1.02 ? 1.0 - vWet : 1.0));
      }`,
  }), -1);

  // ---------- light on the water ----------
  // Ripples round every mirror, a halo round the last one with a thin beam over it, and light round the one she can jump to
  // next. Until she is on the road a light stands over the first one: from a treetop the blossom hides the mirror itself.
  const sheets = new THREE.InstancedBufferGeometry();
  sheets.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); sheets.setIndex([0, 2, 1, 0, 3, 2]);
  const glow = add(sheets, N + 2, shaderOf({
    depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aI; uniform vec4 uAt[${N + 1}], uHow[${N + 1}]; uniform vec2 uBegin; varying vec2 vQ; varying vec3 vW; varying vec4 vHow; varying float vI;
      void main() {
        bool beam = aI > ${(N - 0.5).toFixed(1)}, begin = aI > ${(N + 0.5).toFixed(1)}; int i = begin ? 0 : beam ? ${N - 1} : int(aI);
        vec4 at = uAt[i]; vHow = uHow[i]; vI = aI;
        if (beam) { vec2 side = normalize(vec2(cameraPosition.z - at.z, at.x - cameraPosition.x)); vQ = position.xz; vW = vec3(at.x + side.x * position.x * 1.25, 0.06 + (position.z + 1.0) * (begin ? uBegin.y * 0.5 : 4.5), at.z + side.y * position.x * 1.25); }
        else { vQ = position.xz * 6.0; vW = vec3(at.x + vQ.x, 0.006, at.z + vQ.y); }
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uDisc; uniform vec2 uBegin; uniform float uShow; varying vec2 vQ; varying vec3 vW; varying vec4 vHow; varying float vI;
      void main() {
        float d = length(vW - cameraPosition), lit = vHow.y, sum = 0.0;
        if (vI > ${(N - 0.5).toFixed(1)}) { // the beam: it gives way when you come close
          float u = vQ.y * 0.5 + 0.5; sum = exp(-vQ.x * vQ.x * 7.0) * (1.0 - u) * smoothstep(0.0, 0.05, u) * smoothstep(5.0, 16.0, d) * (vI > ${(N + 0.5).toFixed(1)} ? 0.80 * uBegin.x * smoothstep(-0.62, -0.45, (vW.y - cameraPosition.y) / d) : 0.34 * (1.0 - u));
        } else {
          float r = length(vQ), R = ${R.toFixed(2)}, age = vHow.z, out1 = max(r - R, 0.0);
          for (int i = 0; i < 3; i++) { // one after the other, wider and softer as they go
            float k = age - float(i) * 0.34; if (k <= 0.0) continue;
            float u = (r - R - 1.7 * k) / (0.07 + 0.11 * k); sum += exp(-u * u) * exp(-k * 1.25) * vHow.w * 0.42 * step(R * 0.98, r);
          }
          if (vI > ${(N - 1.5).toFixed(1)}) sum += exp(-out1 * 1.15) * 0.30 * (0.9 + 0.1 * sin(uTime * 1.3));
          sum += exp(-out1 * 3.2) * 0.75 * lit * (0.80 + 0.12 * sin(uTime * 2.6));
          sum *= smoothstep(6.0, 4.0, r);
        }
        gl_FragColor = vec4(uDisc * sum * uShow * exp(-d * 0.006), 1.0);
      }`,
  }), 1);

  // ---------- the place in the garden ----------
  // There is no mirror there: a ring of light lies on the grass, just as the ground goes, and a low curtain of light
  // stands on it, so that it can be seen over the grass from the last mirror.
  //                radius, height over the ground
  const bands = [[0, 0], [0.55, 0], [0.85, 0], [1.05, 0], [1.25, 0], [1.7, 0], [1.05, 0], [1.05, 0.3], [1.05, 1]], AROUND = 40;
  const ring = new THREE.BufferGeometry(), places = new Float32Array(bands.length * (AROUND + 1) * 3), kinds = [], faces = [];
  bands.forEach(([r, up], k) => {
    for (let i = 0; i <= AROUND; i++) {
      kinds.push(r, up, k > 5 ? 1 : 0);
      if (k && k !== 6 && i < AROUND) { const at = k * (AROUND + 1) + i, in1 = at - AROUND - 1; faces.push(in1, at, in1 + 1, in1 + 1, at, at + 1); }
    }
  });
  ring.setAttribute("position", new THREE.BufferAttribute(places, 3)); ring.setAttribute("aKind", new THREE.Float32BufferAttribute(kinds, 3)); ring.setIndex(faces);
  const halo = new THREE.Mesh(ring, shaderOf({
    depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec3 aKind; varying vec3 vKind, vW; void main() { vKind = aKind; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uDisc; uniform vec4 uHow[${N + 1}]; varying vec3 vKind, vW;
      void main() {
        float flat1 = exp(-abs(vKind.x - 1.05) * 8.0) * smoothstep(1.7, 1.4, vKind.x) + 0.18 * smoothstep(1.1, 0.0, vKind.x), wall = 0.55 * (1.0 - vKind.y) * (1.0 - vKind.y);
        gl_FragColor = vec4(uDisc * mix(flat1, wall, vKind.z) * uHow[${N}].y * (0.95 + 0.14 * sin(uTime * 2.6)) * exp(-length(vW - cameraPosition) * 0.006), 1.0);
      }`,
  }));
  halo.frustumCulled = false; halo.visible = false; halo.renderOrder = 1; halo.layers.set(1);
  scene.add(halo);
  function lay({ x, z }) {
    bands.forEach(([r, up], k) => {
      for (let i = 0; i <= AROUND; i++) {
        const a = (i / AROUND) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, at = (k * (AROUND + 1) + i) * 3;
        places[at] = px; places[at + 1] = Math.max(0, grove.heightAt(px, pz)) + 0.05 + up; places[at + 2] = pz;
      }
    });
    ring.attributes.position.needsUpdate = true;
  }

  // ---------- petals that rise from the next one ----------
  const RISING = [30, 50, 70][level], petal = new THREE.InstancedBufferGeometry(), seeds = Float32Array.from({ length: RISING * 4 }, rng);
  petal.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0.62, -0.1, 0.22, 0.42, 0.8, 0.1, 0, 0.56, -0.02, -0.42, 0.8, 0.1, -0.62, -0.1, 0.22], 3));
  petal.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 5, 3, 4, 5]); petal.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
  const from = { value: new THREE.Vector4() }, high = { value: 2.4 }; // from: the lit place, and how strongly it is lit
  const rise = add(petal, RISING, shaderOf({
    transparent: false, side: THREE.DoubleSide, uniforms: { uFrom: from, uHigh: high },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform vec4 uWind, uFrom; uniform float uTime, uHigh; varying float vGlow; varying vec3 vW;
      void main() {
        vec4 s = aSeed; float u = fract(uTime * (0.75 + 0.5 * s.y) / uHigh + s.z * 7.0), turn = s.x * 6.28 + uTime * 0.35 + u * 1.6, r = ${R.toFixed(2)} * (0.72 + 0.32 * s.w) * (1.0 - 0.35 * u);
        vec3 p = uFrom.xyz + vec3(cos(turn) * r, u * uHigh, sin(turn) * r) + uWind.xyz * uWind.w * u * u * 0.6;
        float size = max(mix(0.045, 0.075, s.y), length(p - cameraPosition) * 0.0030) * smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.72, u) * uFrom.w, a = turn * 3.0 + s.w * 6.28, c = cos(a), n = sin(a);
        vec3 q = position; q.xy = mat2(c, n, -n, c) * q.xy; q.yz = mat2(n, c, -c, n) * q.yz;
        vGlow = 0.8 + 0.2 * sin(a * 1.5); vW = p + q * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: `${look.glsl.pars}\nuniform vec3 uDisc; varying float vGlow; varying vec3 vW; void main(){ vec3 c = uDisc * 1.9 * vGlow; gl_FragColor = vec4(mix(atmosphere(c, vW), c, 0.6), 1.0); }`,
  }), 0);

  // ---------- every frame ----------
  const ripple = Array.from({ length: N + 1 }, () => ({ age: 99, power: 0, down: 0 })), touch = (i, power) => { ripple[i].age = 0; ripple[i].power = power; };
  events.on("road", ({ mirrors, garden }) => {
    mirrors.forEach((m, i) => { touch(i, 1.5); ripple[i].down = 0; own.uHow.value[i].set(0, 0, 0, 0); if (level || i % 2 === 0) lake.ring(m.x, m.z, 1.3); });
    const a = mirrors[N - 2], b = mirrors[N - 1], d = Math.hypot(b.x - a.x, b.z - a.z);
    own.uEnd.value.set((b.x - a.x) / d, (b.z - a.z) / d);
    own.uHow.value[N].set(0, 0, 0, 0); lay(garden);
  });
  events.on("land", ({ mode, mirror, x, z }) => { if (mode === "mirror") { touch(mirror, 1); lake.ring(x, z, 0.8); } });
  let shown = -1;
  return {
    update(dt) {
      const on = road.on && road.age >= 0;
      glass.visible = glow.visible = on;
      if (!on) { rise.visible = halo.visible = false; from.value.w = 0; for (let i = 0; i < N; i++) lake.push[i].z = Math.max(0, lake.push[i].z - dt * 2.2); return; }
      own.uShow.value = Math.min(1, road.age / 0.55) ** 0.7;
      const wave = (R + 1.1) * (1 - (1 - Math.min(1, road.age / 1.4)) ** 3); // the first ripple takes the lanterns with it
      const aimed = state.phase === "play" ? state.aim.mirror ?? -1 : -1, next = road.mirrors[aimed]?.ready === false ? -1 : aimed; // the one that is lit
      for (let i = 0; i <= N; i++) {
        const how = own.uHow.value[i], w = ripple[i], m = road.mirrors[i];
        how.y += ((i === next ? 1 : 0) - how.y) * Math.min(1, dt * (i === next ? 9 : 6));
        if (m) {
          if ((w.down === 0 && m.down > 0) || (w.down === 1 && m.down < 1)) touch(i, 0.6); // it goes, it comes back
          w.down = m.down > 0.999 ? 1 : m.down;
          own.uAt.value[i].set(m.x, m.y, m.z, m.down); how.x = m.warn;
          lake.push[i].set(m.x, m.z, wave);
        }
        w.age += dt; how.z = w.age; how.w = w.power;
      }
      halo.visible = own.uHow.value[N].y > 0.01;
      const begin = own.uBegin.value, g = state.girl;
      begin.x += ((g.mirror < 0 && !g.safe && state.phase === "play" ? 1 : 0) - begin.x) * Math.min(1, dt * 4); begin.y += (Math.max(9, g.y + 9) - begin.y) * Math.min(1, dt * 3);
      // The petals: out of the old place, then into the new one.
      const p = from.value, s = road.spots[next];
      if (next !== shown) { p.w *= 1 - Math.min(1, dt * 14); if (p.w < 0.05) { shown = next; if (s) { p.x = s.x; p.y = s.y; p.z = s.z; high.value = state.girl.y > s.y + 6 ? Math.min(14, state.girl.y - 1) : 2.4; } } } else if (s) p.w += (1 - p.w) * Math.min(1, dt * 9);
      rise.visible = p.w > 0.02;
    },
  };
}
