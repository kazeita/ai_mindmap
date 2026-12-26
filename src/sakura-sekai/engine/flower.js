// One real cherry flower: five petals that fold open, stamens, and the light on them.
// trail.js opens them around Ten-chan's feet, garland.js along the branches she has been on.
import { petalGrid, shapes } from "./blossom.js";
import { pointOn } from "./grove.js";

// The shape, about one unit from its heart to a petal's tip, looking along z.
const petal = (across, along) => petalGrid(across, along, 0.43, 0.17, 0.27);
export const flowerShape = ({ THREE, quality }) => shapes(THREE, petal(...{ low: [4, 2], mid: [4, 4], high: [6, 5] }[quality])).flower;

export const FOLD = /* glsl */ `
  // 0 is wide open, 1.3 is a bud. p and m are a point of the flower and which way it faces there.
  void folded(float fold, inout vec3 p, inout vec3 m) {
    float r = length(p.xy), c = cos(fold), n = sin(fold); vec2 d = p.xy / max(r, 1e-4);
    p = vec3(d * (r * c - p.z * n * 0.3), p.z * c + r * n); m = normalize(vec3(m.xy * c - d * n * m.z, m.z * c + dot(m.xy, d) * n));
  }`;

// i: where on the petal, see shapes() in blossom.js. shine: light from its heart. pale: 0 pink, 1 white.
export const PETAL = /* glsl */ `
  uniform vec3 uLitC, uMidC, uThrough;
  vec3 petalLight(vec2 i, vec3 N, vec3 P, float shine, float pale) {
    vec3 V = normalize(P - cameraPosition);
    float t = max(i.x, 0.0), vein = pow(abs(cos(i.y * 9.0)), 6.0) * t * (1.0 - t) * 4.0, rim = smoothstep(0.80, 1.0, max(t, abs(i.y) * smoothstep(0.2, 0.6, t)));
    float reached = moonThrough(P + N * 0.03).r, sun = smoothstep(-0.25, 0.75, dot(N, uKeyDir));
    // Deep pink at the heart, nearly white toward the tip, with fine veins; stamens of gold.
    vec3 c = mix(uMidC * vec3(0.98, 0.46, 0.66), mix(uMidC, uLitC, smoothstep(0.25 - 0.3 * pale, 0.85 - 0.3 * pale, t)), smoothstep(0.02, 0.45 - 0.15 * pale, t)) * (1.0 - 0.16 * vein + 0.12 * rim);
    if (i.x < -0.5) c = i.x < -1.5 ? vec3(1.0, 0.78, 0.36) : vec3(1.0, 0.66, 0.62);
    vec3 o = c * (mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * 0.80 + uMoon * uMoonPower * reached * sun * 0.50);
    o += uThrough * uMoon * uMoonPower * reached * pow(max(dot(V, uKeyDir), 0.0), 2.0) * 0.45 * t;
    return o + mix(vec3(1.0, 0.50, 0.52), uMoon, 0.30) * shine * (0.30 + 2.6 * exp(-t * 4.0));
  }`;
export const petalUniforms = ({ look, palette: { color } }) => ({ ...look.uniforms, uLitC: { value: color.bloomLit }, uMidC: { value: color.bloomMid }, uThrough: { value: color.glowThrough } });

// A point on the bark of branch b at t, and which way the bark faces there. an: from straight up (0) round
// its side (1.57) to below. The same outline as the wood in world.js: broad, and worn flat on top.
const p = {}, q = {};
export function onBark(b, t, side, an, out = {}) {
  pointOn(b, Math.max(0, t - 0.03), q); const x0 = q.x, z0 = q.z; pointOn(b, Math.min(1, t + 0.03), q);
  const dx = q.x - x0, dz = q.z - z0, d = Math.hypot(dx, dz) || 1; pointOn(b, t, p);
  const r = (b.ra + (b.rb - b.ra) * Math.max(0, t)) * (1 + 0.55 * Math.exp(-Math.max(0, t + 0.08) * b.length * 1.6)), c = Math.sin(an) * side, s = Math.cos(an), lift = s > 0 ? 1 - (1 - s) ** 2.3 : s;
  const sx = -dz / d, sz = dx / d, flat = s > 0 ? 2.3 * (1 - s) ** 1.3 * c : c, up = 1.65 * s, l = Math.hypot(flat, up) || 1;
  out.x = p.x + sx * c * 1.65 * r; out.y = p.y - r + lift * r; out.z = p.z + sz * c * 1.65 * r;
  out.nx = (sx * flat) / l; out.ny = up / l; out.nz = (sz * flat) / l;
  return out;
}

// One large flower, open or half closed, for Ten-chan's hand behind the title.
export function heldFlower(ctx) {
  const { THREE, look } = ctx, shape = shapes(THREE, petal(8, 6)).flower;
  const own = { ...petalUniforms(ctx), uFold: { value: 0.2 }, uShine: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: own, defines: look.low ? { LOW_LIGHT: "" } : {},
    vertexShader: `attribute vec2 aInfo; uniform float uFold; varying vec2 vI; varying vec3 vN, vWorld; ${FOLD}
      void main() { vec3 p = position, m = normal; if (aInfo.x >= 0.0) folded(uFold, p, m); vec4 w = modelMatrix * vec4(p, 1.0); vI = aInfo; vWorld = w.xyz; vN = mat3(modelMatrix) * m; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${look.glsl.pars} ${PETAL} uniform float uShine; varying vec2 vI; varying vec3 vN, vWorld;
      void main() { gl_FragColor = vec4(atmosphere(petalLight(vI, normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), vWorld, uShine, 0.6), vWorld), 1.0); }`,
  });
  const mesh = new THREE.Mesh(shape, mat); mesh.layers.set(1); mesh.frustumCulled = mesh.visible = false; ctx.scene.add(mesh);
  return { mesh, fold: own.uFold, shine: own.uShine, dispose() { shape.dispose(); mat.dispose(); } };
}
