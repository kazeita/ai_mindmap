// Petals with a memory. Every one has a place and a speed that are worked out anew each frame on the graphics
// card, so they react: she drags them along as she runs, a landing throws them outward, wolves leave a wake,
// they come to rest on the lake and the ground, and a caught moon pulls all of them up.
//
// Two textures hold them, one with places (and age), one with speeds (and whether a petal lies still).
// Without float textures there is no swarm; petals.js has a shower that needs none.
import { petalPaint, petalTints } from "./petals.js";

const REACH = 13, MAP = 144; // metres around her that they fill; how wide the map of the ground is

export function createSwarm(ctx) {
  const { THREE, scene, renderer, grove, look, palette, quality, reducedMotion, state, events, shared } = ctx;
  if (!renderer.extensions.has("EXT_color_buffer_float")) return { update() {} };
  const N = { low: 40, mid: 88, high: 128 }[quality], { uniforms } = look, { paint, turn, beside } = petalPaint(look);

  // ---------- how high the ground is ----------
  const cells = 192, ground = new Float32Array(cells * cells);
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) ground[j * cells + i] = grove.heightAt(((i + 0.5) / cells - 0.5) * MAP, ((j + 0.5) / cells - 0.5) * MAP);
  const bed = new THREE.DataTexture(ground, cells, cells, THREE.RedFormat, THREE.FloatType); bed.needsUpdate = true;

  // ---------- how they move ----------
  const make = () => new THREE.WebGLRenderTarget(N, N, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  let now = make(), next = make(), fresh = true;
  const wolves = Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 0)), blows = Array.from({ length: 3 }, () => new THREE.Vector4(0, -99, 0, 9)), force = [0, 0, 0];
  const own = {
    uPlace: { value: null }, uSpeed: { value: null }, uBed: { value: bed }, uStep: { value: 0 }, uFresh: { value: 1 }, uGirl: shared.uGirl, uTime: shared.uTime, uWind: shared.uWind, uMoonDir: shared.uMoonDir, uWave: shared.uWave,
    uHer: { value: new THREE.Vector3() }, uWolves: { value: wolves }, uBlows: { value: blows }, uForce: { value: new THREE.Vector3() }, uPull: { value: 0 }, uTwirl: { value: 0 },
  };
  const motion = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: own,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      precision highp float; precision highp sampler2D;
      layout(location = 0) out vec4 place; layout(location = 1) out vec4 speed;
      uniform sampler2D uPlace, uSpeed, uBed; uniform float uStep, uFresh, uTime, uPull, uTwirl; uniform vec3 uGirl, uHer, uMoonDir, uForce; uniform vec4 uWind, uWave, uWolves[4], uBlows[3];
      float hash(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
      float floorAt(vec2 p) { return abs(p.x) > ${MAP / 2 - 1}.0 || abs(p.y) > ${MAP / 2 - 1}.0 ? 0.0 : texelFetch(uBed, ivec2((p / ${MAP}.0 + 0.5) * ${cells}.0), 0).r; }
      // Air that turns but is never squeezed together, so they don't gather in lumps.
      vec3 eddies(vec3 p, float t) {
        return vec3(cos(p.y * 0.9 + t) - sin(p.z * 0.7 - t * 0.8), cos(p.z * 0.8 + t * 0.7) * 0.6 - sin(p.x * 0.6 + t) * 0.6, cos(p.x * 0.7 - t * 0.9) - sin(p.y * 0.8 + t * 0.6))
          + 0.45 * vec3(cos(p.y * 2.3 - t * 1.7), cos(p.z * 2.1 + t * 1.3), cos(p.x * 2.5 + t * 1.5));
      }
      void main() {
        ivec2 at = ivec2(gl_FragCoord.xy); vec4 P = texelFetch(uPlace, at, 0), V = texelFetch(uSpeed, at, 0); vec3 s = vec3(gl_FragCoord.xy / ${N}.0, 0.37);
        float still = V.w; P.w -= uStep;
        vec3 off = P.xyz - uGirl; bool lost = max(abs(off.x), abs(off.z)) > ${REACH}.0 || off.y < -14.0 || off.y > 12.0;
        if (uFresh > 0.5 || P.w <= 0.0 || (lost && uPull < 0.05)) { // a new one, somewhere around her
          vec3 r = vec3(hash(s + uTime * 0.013), hash(s.yxz + uTime * 0.017 + 3.1), hash(s.zxy + uTime * 0.011 + 7.7)) * 2.0 - 1.0;
          place = vec4(uGirl + vec3(r.x * ${REACH}.0, uFresh > 0.5 ? r.y * 6.0 + 2.0 : 4.5 + r.y * 4.5, r.z * ${REACH}.0), 5.0 + 9.0 * hash(s + 1.7)); place.y = max(place.y, floorAt(place.xz) + 0.3);
          speed = vec4(uWind.xyz * uWind.w + vec3(0.0, -0.5, 0.0), 0.0); return;
        }
        float low = floorAt(P.xz), heavy = 0.45 + 0.35 * hash(s + 5.3);
        vec3 want = uWind.xyz * uWind.w * 2.2 + eddies(P.xyz * 0.8, uTime * 0.8) * 0.55 - vec3(0.0, heavy, 0.0), push = vec3(0.0);
        // She drags them behind her, and they curl in where she has been.
        vec3 body = P.xyz - uGirl - vec3(0.0, clamp(P.y - uGirl.y, 0.0, 1.6), 0.0); float d = length(body), run = length(uHer), near = exp(-d * d * 0.9);
        push += (uHer * 1.5 + cross(uHer, body) * 1.8 + body / max(d, 0.2) * run * 0.7 + vec3(0.0, 0.5, 0.0) * run) * near * 2.4;
        push += vec3(-body.z, 0.55, body.x) / max(d, 0.4) * uTwirl * smoothstep(5.0, 1.0, d) * smoothstep(2.6, 1.4, P.y - uGirl.y); // the picture behind the title: they turn around her
        for (int i = 0; i < 4; i++) { vec3 w = P.xyz - uWolves[i].xyz; float e = dot(w, w); push += (normalize(w + 1e-3) + vec3(0.0, 0.4, 0.0)) * uWolves[i].w * exp(-e * 0.35) * 3.2; }
        for (int i = 0; i < 3; i++) { // a landing runs outward as a ring
          vec3 w = P.xyz - uBlows[i].xyz; float e = length(w), ring = e - uBlows[i].w * 9.0;
          push += (w / max(e, 0.15) + vec3(0.0, 0.75, 0.0)) * uForce[i] * exp(-ring * ring * 1.6) * exp(-e * 0.30) * 46.0;
        }
        if (uWave.w > 0.0) { vec3 w = P.xyz - uWave.xyz; float e = length(w), ring = (e - uWave.w) / 2.5; push += w / max(e, 0.2) * exp(-ring * ring) * 26.0; }
        // A caught moon draws them up in a winding stream.
        want = mix(want, uMoonDir * 15.0 + vec3(0.0, 5.0, 0.0) + cross(uMoonDir, off) * 1.3, uPull);
        if (still > 0.5) { if (dot(push, push) > 2.0 || uPull > 0.1) still = 0.0; else { want = vec3(uWind.x, 0.0, uWind.z) * (low < 0.01 ? 0.10 : 0.0); push = vec3(0.0); } }
        V.xyz += (want - V.xyz) * (1.0 - exp(-uStep * (still > 0.5 ? 6.0 : 2.4))) + push * uStep; float fast = length(V.xyz); V.xyz *= min(1.0, 17.0 / max(fast, 0.01));
        P.xyz += V.xyz * uStep;
        if (P.y < low + 0.015) { P.y = low + 0.015; if (still < 0.5 && uPull < 0.1 && V.y <= 0.2) { still = 1.0; P.w = min(P.w, 3.0 + 4.0 * hash(s + 9.1)); } V.y = max(V.y, 0.0); }
        place = P; speed = vec4(V.xyz, still);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), motion), flat = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); quad.frustumCulled = false; flat.add(quad);

  // ---------- how they look ----------
  const geo = new THREE.InstancedBufferGeometry(), all = N * N;
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.75, -1, 0, 0.75, -1, 0, 0.75, 1, 0, -0.75, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = all;
  const place = { value: null }, speed = { value: null }, show = { value: 1 };
  const petals = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...uniforms, ...petalTints(palette.color), uPlace: place, uSpeed: speed, uShow: show, uDry: ctx.petals.dry },
    vertexShader: /* glsl */ `
      precision highp sampler2D; uniform sampler2D uPlace, uSpeed; uniform float uTime, uShow; uniform vec3 uGirl; uniform vec4 uDry; varying vec3 vN, vWorld; varying float vFade, vGlow, vTint, vMoon; varying vec2 vP; ${look.canopy.glsl} ${turn} ${beside}
      void main() {
        ivec2 at = ivec2(gl_InstanceID % ${N}, gl_InstanceID / ${N}); vec4 P = texelFetch(uPlace, at, 0), V = texelFetch(uSpeed, at, 0); vec3 off = abs(P.xyz - uGirl);
        float a = fract(float(gl_InstanceID) * 0.61803), b = fract(float(gl_InstanceID) * 0.75487), d = length(P.xyz - cameraPosition), t = uTime * (1.4 + 2.2 * a);
        vec3 tumble = V.w > 0.5 ? vec3(1.5708, 0.12 * sin(uTime + a * 9.0), b * 6.28) : vec3(t + a * 40.0, t * 0.7 + b * 40.0, b * 6.28 + sin(t) * 0.8); // a petal at rest lies flat
        float size = max(mix(0.032, 0.070, b * b), d * 0.0013) * smoothstep(0.0, 0.7, P.w) * smoothstep(0.6, 2.2, d) * beside(P.xyz);
        vP = position.xy; vTint = a; vN = spin(vec3(-position.x * 0.8, 0.0, 1.0), tumble); vWorld = P.xyz + spin(position, tumble) * size;
        vFade = uShow * step(0.0, dot(vec4(vWorld, 1.0), uDry)); vGlow = 0.10 + 0.25 * a * smoothstep(16.0, 4.0, P.y); vMoon = 0.15 + 1.05 * moonLeft(P.xyz);
        gl_Position = vFade < 0.02 || size < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: paint,
  }));
  petals.frustumCulled = false; petals.layers.set(1); scene.add(petals);

  // ---------- what moves them ----------
  const last = new THREE.Vector3(NaN), went = new THREE.Vector3(), calm = reducedMotion ? 0.35 : 1; let blow = 0, pull = 0;
  const shove = (x, y, z, power) => { blows[blow].set(x, y, z, 0); force[blow] = power * calm; blow = (blow + 1) % 3; };
  const offs = [
    events.on("land", ({ mode, hit = 0, x, y, z }) => shove(x, y, z, mode === "ground" ? 0.4 + 0.5 * hit : 0.7 + 0.8 * hit)),
    events.on("jump", ({ leap, x, y, z }) => shove(x, y, z, leap ? 1.3 : 0.45)),
    events.on("moon", () => { pull = 1; }), events.on("reset", () => { pull = 0; fresh = true; }),
    events.on("detail", (v) => { geo.instanceCount = Math.ceil(all * v); }),
  ];
  const again = () => { fresh = true; bed.needsUpdate = true; };
  renderer.domElement.addEventListener("webglcontextrestored", again);

  return {
    size: N, get target() { return now; }, // for checks
    update(dt) {
      if (dt <= 0) return;
      const g = state.girl, step = Math.min(dt, 1 / 24);
      went.set(g.x, g.y, g.z); if (went.distanceTo(last) > 12) fresh = true; // she was put somewhere else
      own.uHer.value.subVectors(went, last).divideScalar(dt); if (!(own.uHer.value.length() < 40)) own.uHer.value.set(0, 0, 0); own.uHer.value.multiplyScalar(calm).clampLength(0, 14); last.copy(went);
      for (let i = 0; i < 4; i++) { const w = state.wolves[i]; if (w && !w.hidden) wolves[i].set(w.x, w.y, w.z, Math.min(14, w.speed || 0) * calm); else wolves[i].set(0, -99, 0, 0); }
      for (const b of blows) b.w = Math.min(9, b.w + dt); own.uForce.value.fromArray(force);
      pull = Math.max(0, pull - dt / 4); own.uPull.value = calm * pull * pull * (3 - 2 * pull); own.uTwirl.value = state.phase === "title" ? 5 * calm : 0;
      show.value = state.phase === "story" ? 0 : state.watch > 0 && pull <= 0 ? 0.4 : 1;
      own.uStep.value = step; own.uFresh.value = fresh ? 1 : 0; fresh = false;
      own.uPlace.value = now.textures[0]; own.uSpeed.value = now.textures[1];
      const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false;
      renderer.setRenderTarget(next); renderer.render(flat, eye); renderer.setRenderTarget(was); renderer.autoClear = auto;
      [now, next] = [next, now]; place.value = now.textures[0]; speed.value = now.textures[1];
    },
    dispose() { offs.forEach((off) => off()); renderer.domElement.removeEventListener("webglcontextrestored", again); now.dispose(); next.dispose(); bed.dispose(); geo.dispose(); petals.material.dispose(); motion.dispose(); quad.geometry.dispose(); },
  };
}
