// Where Ten-chan goes, flowers open.
//
// Real flowers of five petals spring up around her feet, on bark, grass and even on the
// water. Each one unfolds, shines from its heart for a moment, stays for a few seconds and then
// lets go. A landing sends a whole ring of them outward. They are kept in one list that is
// used round and round, so the oldest ones make room for the newest.
import { pointOn } from "./grove.js";
import { petalGrid, shapes } from "./blossom.js";

const STAY = 6.5; // seconds a flower stays open

export function createTrail(ctx) {
  const { THREE, scene, grove, state, events, look, palette, quality, rng, reducedMotion } = ctx, { color } = palette;
  const MOST = { low: 90, mid: 240, high: 380 }[quality], RING = { low: 14, mid: 34, high: 52 }[quality];
  const flower = shapes(THREE, petalGrid(...{ low: [2, 2], mid: [4, 3], high: [6, 4] }[quality], 0.41)).flower, geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(flower.index); for (const k of ["position", "normal", "aInfo"]) geo.setAttribute(k, flower.attributes[k]);
  const at = new Float32Array(MOST * 4).fill(-99), up = new Float32Array(MOST * 4);
  const atA = new THREE.InstancedBufferAttribute(at, 4).setUsage(THREE.DynamicDrawUsage), upA = new THREE.InstancedBufferAttribute(up, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aAt", atA); geo.setAttribute("aUp", upA); // place and birthday; which way it faces and its size
  geo.instanceCount = MOST;

  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { ...(look.low && { LOW_LIGHT: "" }), ...(reducedMotion && { CALM: "" }) },
    uniforms: { ...look.uniforms, uLitC: { value: color.bloomLit }, uMidC: { value: color.bloomMid }, uThrough: { value: color.glowThrough } },
    vertexShader: /* glsl */ `
      attribute vec2 aInfo; attribute vec4 aAt, aUp; uniform float uTime; uniform vec4 uWind; varying vec2 vI; varying vec3 vN, vWorld; varying float vShine;
      void main() {
        float s = fract(float(gl_InstanceID) * 0.618034), t = uTime - aAt.w, life = ${STAY.toFixed(1)} + 2.5 * s, gone = smoothstep(life - 0.9, life, t);
        if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        #ifdef CALM
          float grown = smoothstep(0.0, 0.5, t);
        #else
          float grown = 1.0 - exp(-t * 6.5) * cos(t * 12.0); // it springs open, a little too far, and settles
        #endif
        // Closed, the petals stand up around the heart; open, they lie almost flat.
        vec3 p = position; float r = length(p.xy), fold = 1.30 * (1.0 - smoothstep(0.0, 0.42, t)) + 0.55 * gone + 0.05 * sin(uTime * 1.7 + s * 40.0), c = cos(fold), n = sin(fold); vec3 m = normal;
        if (aInfo.x >= 0.0) { vec2 d = p.xy / max(r, 1e-4); p = vec3(d * (r * c - p.z * n * 0.3), p.z * c + r * n); m = normalize(vec3(m.xy * c - d * n * m.z, m.z * c + dot(m.xy, d) * n)); }
        vec3 N = normalize(aUp.xyz + 0.80 * normalize(cameraPosition - aAt.xyz)), T = normalize(cross(N, vec3(0.31, 0.17, 0.93))), B = cross(N, T); // it looks up at you a little, or you would only see it from the side
         float a = s * 6.2832 + 0.4 * (1.0 - grown), ca = cos(a), sa = sin(a);
        vec3 R = T * ca + B * sa, U = B * ca - T * sa; float size = aUp.w * grown * (1.0 - gone);
        vWorld = aAt.xyz + (R * p.x + U * p.y + N * (p.z + 0.10)) * size + (uWind.xyz * uWind.w * 1.6 + vec3(0.0, 0.35, 0.0)) * gone * gone;
        vN = R * m.x + U * m.y + N * m.z; vI = aInfo; vShine = exp(-t * 0.85) * smoothstep(0.0, 0.12, t) + 0.10;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uLitC, uMidC, uThrough; varying vec2 vI; varying vec3 vN, vWorld; varying float vShine;
      void main() {
        vec3 V = normalize(vWorld - cameraPosition), N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
        float t = max(vI.x, 0.0), vein = pow(abs(cos(vI.y * 9.0)), 6.0) * t * (1.0 - t) * 4.0, rim = smoothstep(0.80, 1.0, max(t, abs(vI.y) * smoothstep(0.2, 0.6, t)));
        float reached = moonThrough(vWorld + N * 0.03).r, sun = smoothstep(-0.25, 0.75, dot(N, uKeyDir));
        // Deep pink at the heart, nearly white toward the tip, with fine veins; stamens of gold.
        vec3 c = mix(uMidC * vec3(0.98, 0.46, 0.66), mix(uMidC, uLitC, smoothstep(0.25, 0.85, t)), smoothstep(0.02, 0.45, t)) * (1.0 - 0.16 * vein + 0.12 * rim);
        if (vI.x < -0.5) c = vI.x < -1.5 ? vec3(1.0, 0.78, 0.36) : vec3(1.0, 0.66, 0.62);
        vec3 o = c * (mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * 0.80 + uMoon * uMoonPower * reached * sun * 0.50);
        o += uThrough * uMoon * uMoonPower * reached * pow(max(dot(V, uKeyDir), 0.0), 2.0) * 0.45 * t;
        o += mix(vec3(1.0, 0.50, 0.52), uMoon, 0.30) * vShine * (0.30 + 2.6 * exp(-t * 4.0)); // light from its heart
        gl_FragColor = vec4(atmosphere(o, vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false; mesh.layers.set(1); // not in the lake's mirror
  scene.add(mesh);

  let next = 0, walked = 0, detail = 1, side = 1; const p = {}, q = {}, was = new THREE.Vector3(1e9, 0, 0);
  function open(x, y, z, nx, ny, nz, size, wait) {
    const l = Math.hypot(nx, ny, nz) || 1;
    at.set([x, y, z, state.time + wait], next * 4); up.set([nx / l, ny / l, nz / l, size], next * 4); next = (next + 1) % MOST;
    atA.needsUpdate = upA.needsUpdate = true;
  }
  const spread = () => (rng() + rng() + rng()) / 1.5 - 1; // -1..1, mostly near 0
  // On the bark of branch b at t; across: -1..1 from one side of its flat top to the other.
  function onBranch(b, t, across, size, wait) {
    pointOn(b, Math.max(0, t - 0.03), q); const x0 = q.x, z0 = q.z; pointOn(b, Math.min(1, t + 0.03), q);
    const dx = q.x - x0, dz = q.z - z0, d = Math.hypot(dx, dz) || 1; pointOn(b, t, p);
    // The same outline as the wood in world.js: broad, and worn flat on top.
    const r = (b.ra + (b.rb - b.ra) * Math.max(0, t)) * (1 + 0.55 * Math.exp(-Math.max(0, t + 0.08) * b.length * 1.6)), an = Math.PI / 2 - across * 1.2, c = Math.cos(an), s = Math.sin(an);
    const sx = -dz / d, sz = dx / d, out = 2.3 * (1 - s) ** 1.3 * c, lift = 1.65 * s;
    open(p.x + sx * c * 1.65 * r, p.y - r + (1 - (1 - s) ** 2.3) * r, p.z + sz * c * 1.65 * r, sx * out + spread() * 0.35, lift, sz * out + spread() * 0.35, size, wait);
  }
  const onGround = (x, z, size, wait) => open(x, grove.heightAt(x, z) + 0.012, z, spread() * 0.4, 1, spread() * 0.4, size, wait);

  const offs = [
    events.on("detail", (v) => { detail = v; }),
    events.on("land", ({ mode, x, z, hit = 0.4 }) => {
      if (mode === "top") return;
      const g = state.girl, b = grove.branches[g.branch], n = Math.round(RING * detail * (0.6 + 0.4 * hit));
      for (let i = 0; i < n; i++) {
        const far = 0.22 + 2.6 * ((i + rng()) / n) ** 1.4, size = (0.065 + 0.055 * rng()) * (1.15 - far * 0.16), wait = far / 7 + rng() * 0.08; // small ones far out, and they open last
        if (mode === "branch") { const t = g.t + ((i % 2 ? far : -far) / b.length); if (t > 0.02 && t < 1) onBranch(b, t, spread(), size, wait); }
        else { const a = i * 2.39996 + rng() * 0.5; onGround(x + Math.cos(a) * far, z + Math.sin(a) * far, size, wait); }
      }
      walked = 0;
    }),
    events.on("reset", () => { at.fill(-99); atA.needsUpdate = true; }),
  ];

  return {
    mesh,
    update() {
      const g = state.girl, step = Math.hypot(g.x - was.x, g.z - was.z); was.set(g.x, g.y, g.z);
      if (g.mode === "air" || g.mode === "top" || step > 2) return;
      // A few at every step, to the left and right of her in turn, so she never treads on them.
      walked += step;
      while (walked > 0.17 / detail) {
        walked -= 0.17 / detail; side = -side;
        const size = 0.055 + 0.05 * rng(), off = 0.13 + 0.30 * rng() ** 1.5;
        if (g.mode === "branch") onBranch(grove.branches[g.branch], g.t, side * Math.min(0.95, off * 2.1), size, 0.05);
        else onGround(g.x + Math.cos(g.yaw) * off * side, g.z - Math.sin(g.yaw) * off * side, size, 0.05);
      }
    },
    dispose() { offs.forEach((f) => f?.()); flower.dispose(); geo.dispose(); mesh.material.dispose(); },
  };
}
