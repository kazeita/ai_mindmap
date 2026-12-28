// What a wolf leaves in the air: dark smoke off the mane, tail and heels, scraps
// and petals carried along, and the light of its eyes with a soft line behind it.
// All of it for the whole pack is one draw call of flat squares.
import { BONE } from "./wolfShape.js";
import { mulberry } from "./grove.js";

// smoke, scraps: how many can be in the air. rate: puffs a second from one wolf. reach: farther wolves leave none. line: joints in a trail of light.
const LEVEL = {
  high: { smoke: 170, scraps: 70, rate: 17, reach: 40, line: 9 },
  mid: { smoke: 84, scraps: 32, rate: 9, reach: 28, line: 7 },
  low: { smoke: 30, scraps: 12, rate: 4.5, reach: 20, line: 5 },
};
const SMOKE = 0, SCRAP = 1, HALO = 2, LINE = 3;
const FROM = [8, 7, 3, 4, 8, 9, 10, 5]; // places in TRACE (wolfMotion.js), the tail most often
const EVERY = 0.045; // seconds between two joints of a trail

export function createMist(ctx, count, stride) {
  const { THREE, scene, look, palette, quality, reducedMotion } = ctx, level = LEVEL[quality], rnd = mulberry(77);
  const rate = level.rate * (reducedMotion ? 0.5 : 1), K = level.line;
  const lines = level.smoke + level.scraps, halos = lines + count * 2 * K, total = halos + count * 2;
  const A = new Float32Array(total * 4), B = new Float32Array(total * 4), C = new Float32Array(total * 4);
  for (let i = 0; i < total; i++) { A[i * 4 + 3] = i < lines ? -99 : 0; B[i * 4 + 3] = i < lines ? 1 : 0; C[i * 4] = i < level.smoke ? SMOKE : i < lines ? SCRAP : i < halos ? LINE : HALO; }

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const [aA, aB, aC] = [["aA", A], ["aB", B], ["aC", C]].map(([name, data]) => { const a = new THREE.InstancedBufferAttribute(data, 4).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; });
  geo.instanceCount = total;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    // Colour already times opacity: smoke covers, light only adds, in one call.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...look.uniforms, uEyeC: { value: palette.color.eye }, uDisc: { value: palette.color.disc }, uPetal: { value: palette.color.petalBack } },
    vertexShader: /* glsl */ `
      // smoke, scraps: A place and birth, B speed and life. trail: A and B its two ends and how strong it is there. halo: A place, B.w strength.
      attribute vec4 aA, aB, aC; // aC: kind, a random number, size, how close to a dive
      uniform float uTime; uniform vec4 uWind;
      varying vec2 vAt; varying vec3 vWorld; flat varying vec4 vC; varying float vAge;
      void main() {
        vAt = position.xy; vC = aC; vec3 p = aA.xyz;
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        if (aC.x < 1.5) {
          float age = (uTime - aA.w) / aB.w; vAge = age;
          if (age < 0.0 || age >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float s = age * aB.w; p += aB.xyz * (1.0 - exp(-s * 1.6)) / 1.6 + uWind.xyz * uWind.w * s * 0.5;
          float turn = aC.y * 6.28 + s * (aC.y - 0.5) * (aC.x > 0.5 ? 9.0 : 1.6), cs = cos(turn), sn = sin(turn);
          vec2 q = position.xy * aC.z;
          if (aC.x > 0.5) { p += 0.12 * vec3(sin(s * 4.0 + aC.y * 40.0), cos(s * 3.1 + aC.y * 20.0), sin(s * 3.7 + aC.y * 9.0)) * s; q.x *= 0.25 + 0.75 * abs(cos(s * 5.0 + aC.y * 30.0)); }
          else q *= vec2(0.7, 0.45) * (0.7 + 1.7 * age);
          p += right * (q.x * cs - q.y * sn) + up * (q.x * sn + q.y * cs);
        } else if (aC.x > 2.5) {
          vec3 l = aB.xyz - p; float end = position.y * 0.5 + 0.5; vec3 at = p + l * end, side = cross(l, cameraPosition - at);
          vAge = mix(aA.w, aB.w, end); float n = length(side);
          if (n < 1e-5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          p = at + normalize(cameraPosition - at) * 0.2 + side / n * position.x * max(aC.z * sqrt(vAge), length(cameraPosition - at) * 0.0016);
        } else {
          vec3 v = cameraPosition - p; float d = length(v); vAge = aB.w;
          p += v / d * min(0.22, d * 0.2) + (right * position.x * 1.25 + up * position.y) * max(aC.z, d * 0.022);
        }
        vWorld = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uEyeC, uDisc, uPetal;
      varying vec2 vAt; varying vec3 vWorld; flat varying vec4 vC; varying float vAge;
      void main() {
        float r = length(vAt);
        if (vC.x > 1.5) {
          vec3 eye = mix(uEyeC * vec3(0.42, 0.68, 1.15), uDisc * vec3(1.05, 0.85, 0.5), vC.w);
          float b = vC.x > 2.5 ? vAge * vAge * (1.0 - vAt.x * vAt.x) * 0.9 : vAge * (exp(-r * r * 34.0) * 0.55 + 0.24 * exp(-r * r * 6.0)) * (1.0 - 0.45 * vC.w) * smoothstep(1.0, 0.6, r);
          gl_FragColor = vec4(eye * b, 0.0);
          return;
        }
        float a; vec3 c;
        if (vC.x < 0.5) {
          // A torn wisp: noise eats it from the outside as it ages.
          vec2 q = vAt * vec2(0.10, 0.24) + vC.y * vec2(7.1, 3.7);
          float n = texture2D(uNoise, q).r * 0.6 + texture2D(uNoise, q * 2.7 + 0.3).a * 0.4;
          float body = n * 2.1 - 0.35 - r * 0.7 - vAge * 0.55;
          a = smoothstep(0.0, 0.62, body) * smoothstep(1.0, 0.45, r) * smoothstep(0.0, 0.16, vAge) * (1.0 - vAge) * 1.05;
          float edge = smoothstep(0.40, 0.06, body);
          c = vec3(0.010, 0.009, 0.030) + mix(uMoon, vec3(0.42, 0.45, 1.0), 0.75) * uMoonPower * edge * (0.022 + 0.05 * n);
        } else {
          // Half of them petals it tore loose, half burnt scraps of itself.
          a = smoothstep(1.0, 0.8, length(vec2(vAt.x * (1.45 + 0.5 * vAt.y), vAt.y))) * smoothstep(1.0, 0.7, vAge);
          c = fract(vC.y * 7.0) < 0.5 ? uPetal * (uSky * uSkyPower * 0.3 + uMoon * uMoonPower * 0.28) : vec3(0.012, 0.010, 0.035) + vec3(0.20, 0.17, 0.62) * smoothstep(0.5, 0.95, r) * 0.7;
        }
        if (a < 0.01) discard;
        gl_FragColor = vec4(atmosphere(c, vWorld) * a, a);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 3;
  scene.add(mesh);

  const past = new Float32Array(count * 2 * K * 3), due = new Float32Array(count), dueScrap = new Float32Array(count), tick = new Float32Array(count), p = { x: 0, y: 0, z: 0 };
  let nextSmoke = 0, nextScrap = 0;
  const set = (data, i, x, y, z, w) => { i *= 4; data[i] = x; data[i + 1] = y; data[i + 2] = z; data[i + 3] = w; };
  const spread = (k) => (rnd() - 0.5) * k;

  function leave(i, m, w, rig, at, t, late, scrap) {
    m.trace(FROM[Math.floor(rnd() * FROM.length)], rig, at, p);
    const n = scrap ? level.smoke + nextScrap : nextSmoke, s = w.scale, j = (scrap ? 0.25 : 0.16) * s, slow = scrap ? 0.5 : 0.26;
    if (scrap) nextScrap = (nextScrap + 1) % level.scraps; else nextSmoke = (nextSmoke + 1) % level.smoke;
    set(A, n, p.x + spread(j) - w.vx * late, p.y + spread(j) - w.vy * late, p.z + spread(j) - w.vz * late, t - late);
    set(B, n, w.vx * slow + spread(0.7), w.vy * slow + spread(0.5) + (scrap ? -0.1 : 0.25), w.vz * slow + spread(0.7), scrap ? 1.3 + rnd() * 0.9 : 0.7 + rnd() * 0.7);
    set(C, n, scrap ? SCRAP : SMOKE, rnd(), (scrap ? 0.026 + rnd() * 0.028 : 0.30 + rnd() * 0.30) * s, 0);
  }

  // `away`: how far each wolf is, Infinity when it is not there. `torn`: 1, or 0 once the moon is whole.
  function update(wolves, motions, rig, away, torn, dt, t) {
    const eye = ctx.camera.position;
    for (let i = 0; i < count; i++) {
      const w = wolves[i], m = motions[i], at = stride * i * 4, there = away[i] !== Infinity, fast = Math.min(1, w.speed / 12);
      if (there && dt > 0 && away[i] < level.reach && !w.cut) {
        due[i] += dt * rate * (0.55 + 0.75 * fast) * torn; dueScrap[i] += dt * rate * 0.22 * (0.4 + fast) * torn;
        while (due[i] >= 1) { due[i]--; leave(i, m, w, rig, at, t, rnd() * dt, false); }
        while (dueScrap[i] >= 1) { dueScrap[i]--; leave(i, m, w, rig, at, t, rnd() * dt, true); }
      }
      tick[i] += dt;
      const shift = tick[i] >= EVERY; if (shift) tick[i] = 0;
      const h = at + BONE.head * 12;
      for (let e = 0; e < 2; e++) {
        m.trace(e, rig, at, p);
        const own = (i * 2 + e) * K * 3, first = lines + (i * 2 + e) * K;
        if (w.cut || !there) for (let k = 0; k < K; k++) { past[own + k * 3] = p.x; past[own + k * 3 + 1] = p.y; past[own + k * 3 + 2] = p.z; }
        else if (shift) { past.copyWithin(own + 3, own, own + (K - 1) * 3); past[own] = p.x; past[own + 1] = p.y; past[own + 2] = p.z; }
        // How much the eye faces the camera: turned away, its light must not shine through the skull.
        const sx = e ? -0.8 : 0.8, dx = eye.x - p.x, dy = eye.y - p.y, dz = eye.z - p.z, d = Math.hypot(dx, dy, dz) || 1, s = w.scale;
        const face = ((rig[h] * sx - rig[h + 2] * 0.6) * dx + (rig[h + 4] * sx - rig[h + 6] * 0.6) * dy + (rig[h + 8] * sx - rig[h + 10] * 0.6) * dz) / d / s;
        const seen = there ? Math.max(0, Math.min(1, (face + 0.1) / 0.4)) * m.lid : 0;
        // Strong only in fast flight, so that a hovering wolf doesn't scribble.
        const strong = (0.25 + 0.75 * fast) * (0.7 + 0.5 * w.charge) * seen;
        for (let k = 0; k < K; k++) past[own + k * 3 + 1] += dt * 1.3; // it rises, or it would lie across the wolf's own side
        let x = p.x, y = p.y, z = p.z;
        for (let k = 0; k < K; k++) {
          const o = own + k * 3, n = first + k;
          set(A, n, x, y, z, strong * Math.max(0, 1 - (1.8 * k) / K)); x = past[o]; y = past[o + 1]; z = past[o + 2];
          set(B, n, x, y, z, strong * Math.max(0, 1 - (1.8 * (k + 1)) / K)); set(C, n, LINE, 0, 0.026 * w.scale, w.charge);
        }
        set(A, halos + i * 2 + e, p.x, p.y, p.z, 0); set(B, halos + i * 2 + e, 0, 0, 0, seen * (0.75 + 0.6 * w.charge)); set(C, halos + i * 2 + e, HALO, 0, (0.15 + 0.06 * w.charge) * s, w.charge);
      }
    }
    aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true;
  }
  return { update, geo, dispose() { geo.dispose(); mat.dispose(); } };
}
