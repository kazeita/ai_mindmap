// The branches Ten-chan has been on stay in blossom.
//
// Bunches of buds sit along both sides of every branch she can stand on. Where she lands they
// spring open, first at her feet, then outward along the wood in both directions. They shine from their hearts
// for a moment and stay open for the rest of the run, so the way she has come can be seen
// from far off. The middle of the branch stays free: that is where she walks.
import { mulberry } from "./grove.js";
import { flowerShape, FOLD, onBark, PETAL, petalUniforms } from "./flower.js";

const RUN = 7;      // metres a second that the opening runs along the wood
const REACH = 30;   // metres from which open ones are still drawn
const BUDS = 13;    // and closed ones

export function createGarland(ctx) {
  const { THREE, scene, grove, state, events, look, quality, reducedMotion } = ctx, rnd = mulberry(58), range = (a, b) => a + rnd() * (b - a);
  const flower = flowerShape(ctx), each = { low: 3, mid: 4, high: 5 }[quality], gap = { low: 0.52, mid: 0.36, high: 0.28 }[quality];
  const own = { ...petalUniforms(ctx), uOpen: { value: new THREE.Vector4() } }; // when and where on the branch she landed first, and last
  const vertex = /* glsl */ `
    attribute vec2 aInfo; attribute vec4 aAt, aUp; uniform float uTime; uniform vec4 uWind, uOpen; uniform vec3 uGirl; varying vec2 vI; varying vec3 vN, vWorld; varying float vShine, vPale; ${FOLD}
    void place() {
      float s = fract(float(gl_InstanceID) * 0.618034), since = uOpen.x < 0.0 ? -1.0 : uTime - uOpen.x - abs(aAt.w - uOpen.y) / ${RUN.toFixed(1)} - 0.22 * s, t = max(since, 0.0);
      #ifdef CALM
        float grown = smoothstep(0.0, 0.8, t);
      #else
        float grown = since > 0.0 ? 1.0 - exp(-t * 5.0) * cos(t * 9.5) : 0.0;
      #endif
      float again = uTime - uOpen.z - abs(aAt.w - uOpen.w) / ${RUN.toFixed(1)}, wave = uOpen.x < 0.0 || again < 0.0 ? 0.0 : exp(-again * 1.7) * smoothstep(0.0, 0.08, again);
      vec3 p = position, m = normal, N = aUp.xyz, at = aAt.xyz; if (aInfo.x >= 0.0) folded(mix(1.32, 0.16 + 0.20 * s, grown) + 0.05 * sin(uTime * 1.6 + s * 40.0), p, m); else p *= clamp(grown, 0.0, 1.0);
      // They lean toward the light and nod in the wind, and make room for her.
      vec3 aside = at - uGirl - vec3(0.0, 0.3, 0.0); at += normalize(aside + 1e-3) * exp(-dot(aside, aside) * 3.0) * 0.12;
      float gust = uWind.w * (0.6 + 0.4 * sin(uTime * 2.1 + at.x * 1.3 + at.z)); N = normalize(N + uWind.xyz * gust * 0.5 + 0.10 * vec3(sin(uTime * 1.9 + s * 30.0), 0.0, cos(uTime * 1.6 + s * 50.0)));
      vec3 T = normalize(cross(N, vec3(0.31, 0.17, 0.93))), B = cross(N, T); float a = s * 6.2832, ca = cos(a), sa = sin(a), size = aUp.w * mix(0.40, 1.0, grown) * (1.0 + 0.16 * wave) * (1.0 + 0.035 * distance(cameraPosition, at));
      vec3 R = T * ca + B * sa, U = B * ca - T * sa;
      vWorld = at + (R * p.x + U * p.y + N * p.z) * size; vN = R * m.x + U * m.y + N * m.z; vI = aInfo; vPale = fract(s * 7.3) * clamp(grown, 0.0, 1.0);
      vShine = grown * 0.15 + wave * 1.1;
    }`;
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: own, defines: { ...(look.low && { LOW_LIGHT: "" }), ...(reducedMotion && { CALM: "" }) },
    vertexShader: `${vertex}\nvoid main() { place(); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${PETAL}
      varying vec2 vI; varying vec3 vN, vWorld; varying float vShine, vPale;
      void main() { gl_FragColor = vec4(atmosphere(petalLight(vI, normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), vWorld, vShine, vPale), vWorld), 1.0); }`,
  });
  // For the shadow each of them throws on the bark, on the petals and on her.
  const dark = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: own, defines: mat.defines, vertexShader: `${vertex}\nvoid main() { place(); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`, fragmentShader: "void main() { gl_FragColor = vec4(1.0); }" });

  const spot = {}, list = grove.branches.map((b) => {
    const at = [], up = [], end = b.length + 0.2;
    for (const side of [-1, 1]) for (let along = 0.9 + rnd() * gap; along < end; along += gap * range(0.7, 1.3)) {
      onBark(b, along / b.length, side, range(0.85, 1.65), spot);
      for (let i = 0; i < each; i++) { // a bunch from one bud: they look away from each other
        const nx = spot.nx + range(-0.75, 0.75), ny = spot.ny + range(-0.35, 0.95), nz = spot.nz + range(-0.75, 0.75), l = Math.hypot(nx, ny, nz) || 1, out = range(0.05, 0.13);
        at.push(spot.x + (nx / l) * out, spot.y + (ny / l) * out, spot.z + (nz / l) * out, along); up.push(nx / l, ny / l, nz / l, range(0.056, 0.098));
      }
    }
    const geo = new THREE.InstancedBufferGeometry(), n = at.length / 4, order = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } // so that drawing fewer thins them evenly
    const sorted = (from) => new THREE.InstancedBufferAttribute(new Float32Array(order.flatMap((i) => from.slice(i * 4, i * 4 + 4))), 4);
    geo.setIndex(flower.index); for (const k of ["position", "normal", "aInfo"]) geo.setAttribute(k, flower.attributes[k]);
    geo.setAttribute("aAt", sorted(at)); geo.setAttribute("aUp", sorted(up)); geo.instanceCount = n;
    const mid = new THREE.Vector3((b.a.x + b.b.x) / 2, (b.a.y + b.b.y) / 2 + 0.3, (b.a.z + b.b.z) / 2);
    geo.boundingSphere = new THREE.Sphere(mid, b.length / 2 + 1.2);
    const mesh = new THREE.Mesh(geo, mat), one = { mesh, geo, n, mid, open: new THREE.Vector4(-1, 0, -99, 0), share: 1 };
    mesh.layers.set(1); mesh.visible = false; mesh.castShadow = !look.low; mesh.customDepthMaterial = dark;
    mesh.onBeforeRender = () => { own.uOpen.value.copy(one.open); mat.uniformsNeedUpdate = true; };
    mesh.onBeforeShadow = () => { own.uOpen.value.copy(one.open); dark.uniformsNeedUpdate = true; };
    scene.add(mesh);
    return one;
  });

  let detail = 1;
  const offs = [
    events.on("detail", (v) => { detail = v; }),
    events.on("reset", () => { for (const one of list) one.open.set(-1, 0, -99, 0); }),
    events.on("land", ({ mode }) => {
      const g = state.girl, one = mode === "branch" && list[g.branch]; if (!one) return;
      const along = g.t * grove.branches[g.branch].length;
      if (one.open.x < 0) { one.open.x = state.time; one.open.y = along; }
      one.open.z = state.time; one.open.w = along;
    }),
  ];
  return {
    list,
    update() {
      const eye = ctx.camera.position;
      for (const one of list) {
        const far = eye.distanceTo(one.mid) - 3, reach = one.open.x < 0 ? BUDS : REACH;
        one.mesh.visible = far < reach; if (far >= reach) continue;
        one.geo.instanceCount = Math.max(1, Math.round(one.n * detail * Math.min(1, Math.max(0.25, 1.35 - far / reach)) * (one.open.x < 0 ? 0.6 : 1)));
      }
    },
    dispose() { offs.forEach((f) => f?.()); flower.dispose(); mat.dispose(); dark.dispose(); list.forEach((one) => one.geo.dispose()); },
  };
}
