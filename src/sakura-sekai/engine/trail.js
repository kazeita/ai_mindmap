// Where Ten-chan goes, flowers open.
//
// Real flowers of five petals spring up around her feet, on bark, grass and even on the
// water. Each one unfolds, shines from its heart for a moment, stays for a few seconds and then
// lets go. A landing sends a whole ring of them outward; on a mirror they open on the water round
// it, and the glass stays clear. They are kept in one list that is used round and round, so the
// oldest ones make room for the newest.
import { flowerShape, FOLD, onBark, PETAL, petalUniforms } from "./flower.js";
import { TUNE } from "./tune.js";

const STAY = 6.5; // seconds a flower stays open

export function createTrail(ctx) {
  const { THREE, scene, grove, state, events, look, quality, rng, reducedMotion } = ctx;
  const MOST = { low: 150, mid: 300, high: 460 }[quality], RING = { low: 14, mid: 34, high: 52 }[quality];
  const flower = flowerShape(ctx), geo = new THREE.InstancedBufferGeometry();
  geo.setIndex(flower.index); for (const k of ["position", "normal", "aInfo"]) geo.setAttribute(k, flower.attributes[k]);
  const at = new Float32Array(MOST * 4).fill(-99), up = new Float32Array(MOST * 4);
  const atA = new THREE.InstancedBufferAttribute(at, 4).setUsage(THREE.DynamicDrawUsage), upA = new THREE.InstancedBufferAttribute(up, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aAt", atA); geo.setAttribute("aUp", upA); // place and birthday; which way it faces and its size
  geo.instanceCount = MOST;

  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, defines: { ...(look.low && { LOW_LIGHT: "" }), ...(reducedMotion && { CALM: "" }) },
    uniforms: petalUniforms(ctx),
    vertexShader: /* glsl */ `
      attribute vec2 aInfo; attribute vec4 aAt, aUp; uniform float uTime; uniform vec4 uWind; varying vec2 vI; varying vec3 vN, vWorld; varying float vShine; ${FOLD}
      void main() {
        float s = fract(float(gl_InstanceID) * 0.618034), t = uTime - aAt.w, life = ${STAY.toFixed(1)} + 2.5 * s, gone = smoothstep(life - 0.9, life, t);
        if (t < 0.0 || t > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        #ifdef CALM
          float grown = smoothstep(0.0, 0.5, t);
        #else
          float grown = 1.0 - exp(-t * 6.5) * cos(t * 12.0); // it springs open, a little too far, and settles
        #endif
        // Closed, the petals stand up around the heart; open, they lie almost flat.
        vec3 p = position, m = normal; if (aInfo.x >= 0.0) folded(1.30 * (1.0 - smoothstep(0.0, 0.42, t)) + 0.55 * gone + 0.05 * sin(uTime * 1.7 + s * 40.0), p, m);
        vec3 N = normalize(aUp.xyz + 0.80 * normalize(cameraPosition - aAt.xyz)), T = normalize(cross(N, vec3(0.31, 0.17, 0.93))), B = cross(N, T); // it looks up at you a little, or you would only see it from the side
         float a = s * 6.2832 + 0.4 * (1.0 - grown), ca = cos(a), sa = sin(a);
        vec3 R = T * ca + B * sa, U = B * ca - T * sa; float size = aUp.w * grown * (1.0 - gone);
        vWorld = aAt.xyz + (R * p.x + U * p.y + N * (p.z + 0.10)) * size + (uWind.xyz * uWind.w * 1.6 + vec3(0.0, 0.35, 0.0)) * gone * gone;
        vN = R * m.x + U * m.y + N * m.z; vI = aInfo; vShine = exp(-t * 0.85) * smoothstep(0.0, 0.12, t) + 0.10;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${PETAL}
      varying vec2 vI; varying vec3 vN, vWorld; varying float vShine;
      void main() {
        gl_FragColor = vec4(atmosphere(petalLight(vI, normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), vWorld, vShine, 0.0), vWorld), 1.0);
      }`,
  }));
  mesh.frustumCulled = false; mesh.layers.set(1); // not in the lake's mirror
  scene.add(mesh);

  let next = 0, walked = 0, detail = 1, side = 1; const p = {}, was = new THREE.Vector3(1e9, 0, 0);
  function open(x, y, z, nx, ny, nz, size, wait) {
    const l = Math.hypot(nx, ny, nz) || 1;
    at.set([x, y, z, state.time + wait], next * 4); up.set([nx / l, ny / l, nz / l, size], next * 4); next = (next + 1) % MOST;
    atA.needsUpdate = upA.needsUpdate = true;
  }
  let wait = 0; // seconds until the lake comes into bloom around her, at the start of a run
  let lit = 0; // how much light the flowers under her feet throw on her
  const spread = () => (rng() + rng() + rng()) / 1.5 - 1; // -1..1, mostly near 0
  // On the bark of branch b at t; across: -1..1 from one side of its flat top to the other.
  function onBranch(b, t, across, size, wait) {
    onBark(b, t, Math.sign(across) || 1, Math.abs(across) * 1.2, p);
    open(p.x, p.y, p.z, p.nx * 1.4 + spread() * 0.2, p.ny * 1.4, p.nz * 1.4 + spread() * 0.2, size, wait);
  }
  const onGround = (x, z, size, wait) => open(x, grove.heightAt(x, z) + 0.012, z, spread() * 0.4, 1, spread() * 0.4, size, wait);

  const offs = [
    events.on("detail", (v) => { detail = v; }),
    events.on("land", ({ mode, x, z, garden, hit = 0.4 }) => {
      if (mode === "top") return;
      if (garden) self.wave(x, z, 6, MOST * 0.4); // the end of the road: everything round her opens
      lit = 0.6 + 0.6 * hit;
      const g = state.girl, b = grove.branches[g.branch], n = Math.round(RING * detail * (0.6 + 0.4 * hit));
      for (let i = 0; i < n; i++) {
        const far = mode === "mirror" ? TUNE.road.r + 0.2 + 1.5 * ((i + rng()) / n) : 0.22 + 2.6 * ((i + rng()) / n) ** 1.4, size = (0.065 + 0.055 * rng()) * (1.15 - far * 0.16), wait = far / 7 + rng() * 0.08; // small ones far out, and they open last
        if (mode === "branch") { const t = g.t + ((i % 2 ? far : -far) / b.length); if (t > 0.02 && t < 1) onBranch(b, t, spread(), size, wait); }
        else { const a = i * 2.39996 + rng() * 0.5; onGround(x + Math.cos(a) * far, z + Math.sin(a) * far, size, wait); }
      }
      walked = 0;
    }),
    events.on("reset", () => { at.fill(-99); atA.needsUpdate = true; wait = 0; }),
    events.on("begin", () => { wait = reducedMotion ? 0.4 : 1.5; }), // the camera has nearly reached her
  ];

  const self = {
    mesh,
    // A wave of n flowers that opens on the water, from a point outward, `reach` metres far. old: seconds since it began.
    wave(x, z, reach, n, old = 0) {
      for (let i = 0; i < n * detail; i++) {
        const u = (i + rng()) / (n * detail), a = i * 2.39996 + rng() * 0.6, far = 0.30 + reach * u ** 0.62;
        onGround(x + Math.cos(a) * far, z + Math.sin(a) * far, 0.060 + 0.070 * rng() ** 1.6, far / 3 - old + rng() * 0.3);
      }
    },
    update(dt) {
      const g = state.girl, step = Math.hypot(g.x - was.x, g.z - was.z); was.set(g.x, g.y, g.z);
      lit *= Math.exp(-dt * 1.5); if (state.phase === "play") look.uniforms.uFlower.value.set(g.x, g.y + 0.10, g.z, lit);
      if (wait > 0 && (wait -= dt) <= 0) { self.wave(g.x, g.z, 8, MOST * 0.55); ctx.lake.ring(g.x, g.z, 1.7); }
      if ((g.mode !== "branch" && g.mode !== "ground") || step > 2) return;
      // A few at every step, to the left and right of her in turn, so she never treads on them.
      const every = (g.mode === "branch" ? 0.17 : 0.10) / detail, reach = g.mode === "branch" ? 0.30 : 0.60; walked += step;
      while (walked > every) {
        walked -= every; side = -side;
        const size = 0.055 + 0.05 * rng(), off = 0.13 + reach * rng() ** 1.5;
        if (g.mode === "branch") onBranch(grove.branches[g.branch], g.t, side * Math.min(0.95, off * 2.1), size, 0.05);
        else onGround(g.x + Math.cos(g.yaw) * off * side, g.z - Math.sin(g.yaw) * off * side, size, 0.05);
      }
    },
    dispose() { offs.forEach((f) => f?.()); flower.dispose(); geo.dispose(); mesh.material.dispose(); },
  };
  return self;
}
