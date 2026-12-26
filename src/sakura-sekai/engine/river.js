// The river of petals.
//
// What the trees let go of doesn't stay: the moon draws it in. A stream of petals winds up around the
// old tree, passes over the grove, comes down to the lake, runs through the great gate and rises to the moon.
// It can be seen from nearly every branch, so there is always something that shows where the moon is.
//
// Its course is a line of points in a small texture, so all of it moves on the graphics card.
import { AXIS } from "./grove.js";
import { petalPaint, petalTints } from "./petals.js";

const N = 512, FLOW = 6.5; // points of the course; metres a second near the trees, faster far out

export function createRiver(ctx) {
  const { THREE, scene, grove, look, palette, quality, reducedMotion, state, events } = ctx, { paint, turn } = petalPaint(look), old = grove.trees[0], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const COUNT = { low: 3600, mid: 9000, high: 15000 }[quality];

  // ---------- its course ----------
  const line = [];
  for (let i = 0; i <= 20; i++) { const u = i / 20, a = 0.6 - u * 1.7 * Math.PI * 2, r = 5.4 - 0.9 * u; line.push(V(old.x + Math.cos(a) * r, 0.7 + 20.5 * u ** 1.15, old.z + Math.sin(a) * r)); }
  // High over the trees, down to the water in one long bend, and through the gate.
  line.push(V(-7.5, 24, -3.5), V(-16, 23.5, -14), V(-23, 21, -30), V(-28.5, 16.5, -52), V(-27, 9.5, -73), V(-16, 4.4, -90), V(1, 3.4, -103), V(13, 4.6, -121), V(11, 8.6, -146), V(AXIS, 12.5, -169), V(-32, 20, -188), V(-52, 38, -212), V(-60, 62, -238), V(-46, 84, -268));
  const curve = new THREE.CatmullRomCurve3(line, false, "centripetal"), STEPS = 2400, at = [], when = [0], p = V(0, 0, 0);
  // Far out it is wider and faster, so that it looks the same all the way.
  const wide = (q) => 1.4 + Math.max(0, Math.hypot(q.x - AXIS, q.z + 29) - 40) / 48;
  for (let i = 0; i <= STEPS; i++) { at.push(curve.getPoint(i / STEPS)); if (i) when.push(when[i - 1] + at[i].distanceTo(at[i - 1]) / wide(at[i])); }
  const total = when[STEPS], data = new Float32Array(N * 4); let gate = 0;
  for (let i = 0, k = 0; i < N; i++) {
    const want = (i / (N - 1)) * total; while (k < STEPS - 1 && when[k + 1] < want) k++;
    p.lerpVectors(at[k], at[k + 1], Math.min(1, (want - when[k]) / Math.max(1e-6, when[k + 1] - when[k])));
    data.set([p.x, p.y, p.z, wide(p)], i * 4); if (p.z > -175) gate = i / (N - 1);
  }
  const course = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat, THREE.FloatType); course.needsUpdate = true;
  const shared = { ...look.uniforms, ...petalTints(palette.color), uCourse: { value: course }, uFlow: { value: 0 }, uShow: { value: 1 } };
  const follow = /* glsl */ `
    uniform sampler2D uCourse; uniform float uFlow, uShow;
    vec4 along(float u) { float x = clamp(u, 0.0, 1.0) * ${(N - 1).toFixed(1)}; int i = int(x); vec4 k = mix(texelFetch(uCourse, ivec2(i, 0), 0), texelFetch(uCourse, ivec2(min(i + 1, ${N - 1}), 0), 0), fract(x));
      k.xz += (cameraPosition.xz - vec2(${AXIS.toFixed(1)}, -27.0)) * smoothstep(${gate.toFixed(4)}, 0.97, u); return k; } // behind the gate it goes with you, or it would miss the moon
    float shown(float u, float d) { return uShow * smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.93, u) * smoothstep(1.2, 4.5, d); }
    // Thin where it would hang between the camera and her.
    float aside(vec3 q) { vec3 eye = q - cameraPosition, to = uGirl + vec3(0.0, 0.8, 0.0) - cameraPosition; float len = length(to), on = dot(eye, to / len); return 1.0 - smoothstep(2.2, 0.8, length(eye - to / len * on)) * smoothstep(len + 0.5, len - 0.5, on); }`;

  // ---------- the petals ----------
  const geo = new THREE.InstancedBufferGeometry(), seed = new Float32Array(COUNT * 4);
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.75, -1, 0, 0.75, -1, 0, 0.75, 1, 0, -0.75, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < seed.length; i++) seed[i] = ctx.rng();
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)); geo.instanceCount = COUNT;
  const petals = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: shared,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime; uniform vec3 uGirl; varying vec3 vN, vWorld; varying float vFade, vGlow, vTint, vMoon; varying vec2 vP; ${turn} ${follow}
      void main() {
        vec4 s = aSeed; float u = fract(s.x + uFlow * (0.92 + 0.16 * s.w)); vec4 k = along(u); vec3 T = normalize(along(u + 0.003).xyz - along(u - 0.003).xyz + 1e-4), S = normalize(cross(T, vec3(0.02, 1.0, 0.03))), B = cross(S, T);
        // They wind around the middle of the stream, close together inside and loose at its edge.
        float a = s.y * 6.2832 + uFlow * 60.0 * (0.6 + 0.8 * s.z), r = k.w * (0.08 + 0.75 * s.z * s.z + 1.6 * pow(s.w, 9.0)); r *= 0.75 + 0.35 * sin(u * 90.0 - uFlow * 40.0);
        vec3 p = k.xyz + (S * cos(a) + B * sin(a)) * r; float d = length(p - cameraPosition), size = max(mix(0.040, 0.085, s.w * s.z), d * 0.0016);
        vec3 tumble = vec3(uTime * (1.2 + 1.8 * s.y), uTime * (1.7 - 1.1 * s.z) + s.y * 6.0, s.z * 6.0);
        vP = position.xy; vTint = fract(s.x * 13.7); vN = spin(vec3(-position.x * 0.8, 0.0, 1.0), tumble); vWorld = p + spin(position, tumble) * size;
        vFade = shown(u, d) * aside(p) * step(fract(s.y * 7.31), shown(u, d)); vGlow = 0.35; vMoon = 2.2;
        gl_Position = vFade < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: paint,
  }));

  // ---------- the light in it ----------
  // A soft band that turns to the camera: from far off the petals melt into it.
  const strip = new THREE.BufferGeometry(), P = [], I = [], LONG = 320;
  for (let i = 0; i <= LONG; i++) { P.push(i / LONG, -1, 0, i / LONG, 1, 0); if (i) { const q = i * 2; I.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
  strip.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); strip.setIndex(I);
  const glow = new THREE.Mesh(strip, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: shared,
    vertexShader: /* glsl */ `
      uniform vec3 uGirl; varying vec3 vBand; varying vec3 vWorld; ${follow}
      void main() {
        float u = position.x; vec4 k = along(u); vec3 T = normalize(along(u + 0.004).xyz - along(u - 0.004).xyz + 1e-4), eye = k.xyz - cameraPosition; float d = length(eye);
        vec3 side = cross(T, eye / d); float turned = length(side); side /= max(turned, 1e-3);
        vWorld = k.xyz + side * position.y * k.w * 1.15; vBand = vec3(u, position.y, shown(u, d * 0.5) * aside(k.xyz) * smoothstep(0.05, 0.4, turned));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} uniform vec3 uThrough, uFace; uniform float uFlow; varying vec3 vBand; varying vec3 vWorld;
      void main() {
        float y = vBand.y, soft = (1.0 - y * y) * (1.0 - y * y), threads = texture2D(uNoise, vec2(vBand.x * 9.0 - uFlow * 9.0, y * 0.10 + 0.4)).r, fine = texture2D(uNoise, vec2(vBand.x * 21.0 - uFlow * 21.0, y * 0.24)).g;
        float light = (soft + 0.8 * soft * soft * soft) * vBand.z * (0.25 + 1.5 * smoothstep(0.34, 0.70, threads * 0.65 + fine * 0.35));
        gl_FragColor = vec4(mix(uThrough, uFace, 0.45) * uMoon * uMoonPower * light * 0.17, 1.0);
      }`,
  }));
  for (const m of [petals, glow]) { m.frustumCulled = false; scene.add(m); } // the lake's mirror shows them too
  glow.renderOrder = 38;

  let rush = 0; // 1 when she has caught a moon: all of it pours toward the moon
  const offs = [events.on("detail", (v) => { geo.instanceCount = Math.ceil(COUNT * v); }), events.on("moon", () => { rush = 1; }), events.on("reset", () => { rush = 0; })];
  return {
    course: { at: (u, out) => out.fromArray(data, Math.round(Math.max(0, Math.min(1, u)) * (N - 1)) * 4), gate },
    update(dt) {
      rush = Math.max(0, rush - dt / 6);
      shared.uFlow.value += (dt * FLOW * (reducedMotion ? 0.35 : 1 + 3.5 * rush)) / total;
      // While she watches the moon it steps back: nothing may be mistaken for the circle.
      const want = rush > 0.2 ? 1.15 : state.watch > 0 || state.ring?.on ? 0.25 : 1; shared.uShow.value += (want - shared.uShow.value) * Math.min(1, dt * 1.6);
    },
    dispose() { offs.forEach((off) => off()); geo.dispose(); strip.dispose(); petals.material.dispose(); glow.material.dispose(); course.dispose(); },
  };
}
