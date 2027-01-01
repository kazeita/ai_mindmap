// What the trees let go of, in the PC version.
//
// Every petal here has hung on a crown close to the camera. When a gust comes by, it gets loose, is lifted a little,
// goes along with the wind and shrinks until nothing of it is left; it never reaches the ground. So a crown has no edge
// on its far side: it comes apart into the air. Only the place where each one starts is chosen here, the rest happens
// on the graphics card. They look like all the other petals, see petals.js.
import { mulberry } from "../grove.js";
import { petalPaint, petalTints } from "../petals.js";
import { FRONT } from "./blossom.js";

const LIFE = 9, REACH = 26; // the oldest petal, in seconds; how far away a tree may stand

// trees: [{ x, y, z, cards, by, on }]. cards are those of world.js, only place and size count. by moves the tree, on is
// false while it can't be seen.
export function createDrift(ctx, trees) {
  const { THREE, scene, camera, look, palette, quality, events, state, reducedMotion } = ctx, rng = mulberry(31), { turn, paint } = petalPaint(look);
  const COUNT = Math.round({ low: 2600, mid: 6000, high: 11000 }[quality] * (reducedMotion ? 0.1 : 1)), even = { value: 0.35 };
  const geo = new THREE.InstancedBufferGeometry(), home = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage), seed = Float32Array.from({ length: COUNT * 4 }, rng);
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-0.75, -1, 0, 0.75, -1, 0, 0.75, 1, 0, -0.75, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute("aHome", home); geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4)); geo.instanceCount = COUNT;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...look.uniforms, ...petalTints(palette.color), uEven: even },
    vertexShader: /* glsl */ `
      attribute vec4 aHome, aSeed; uniform float uEven; varying vec3 vN, vWorld; varying float vFade, vGlow, vTint, vMoon; varying vec2 vP; ${look.glsl.pars} ${turn} ${FRONT}
      void main() {
        vec4 s = aSeed; float t = uTime - aHome.w, life = ${LIFE.toFixed(1)} * (0.55 + 0.45 * s.x); gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        if (t < 0.0 || t > life || s.z > mix(uEven, 1.0, frontAt(aHome.xyz, aHome.w))) return; // most wait for the gust, a few go by themselves
        vec3 p = aHome.xyz + uWind.xyz * (0.50 + 0.5 * s.w) * (0.7 * t + 0.13 * t * t); p.y += 0.55 * t * exp(-0.8 * t) - 0.50 * t * (1.0 - exp(-0.5 * t)) * (0.7 + 0.6 * s.y);
        float loose = 1.0 - exp(-0.35 * t); vec3 w = vec3(s.w * 40.0, s.z * 40.0, s.x * 40.0);
        p += vec3(sin(t * 1.5 + w.x), 0.55 * sin(t * 2.1 + w.y), cos(t * 1.3 + w.z)) * 0.55 * loose;
        p.xz += 1.1 * loose * sin(p.zx * 0.42 + vec2(uTime * 0.37, uTime * 0.29) + p.y * 0.3); // currents in the air gather them into streams
        vec3 eye = p - cameraPosition, to = uGirl + vec3(0.0, 0.9, 0.0) - cameraPosition; float d = length(eye), len = max(length(to), 0.01), on = dot(eye, to / len);
        float aside = 1.0 - smoothstep(0.75, 0.45, length(eye - to / len * on)) * step(on, len); // never on Ten-chan
        float here = smoothstep(0.0, 0.25, t) * smoothstep(life, life * 0.45, t) * smoothstep(1.2, 3.5, d) * aside; if (here < 0.03) return;
        vec3 a = vec3(t * (0.9 + 1.9 * s.y), t * (1.7 - 1.2 * s.z) + s.y * 6.0, s.z * 6.0 + sin(t) * 0.8);
        vP = position.xy; vTint = fract(s.x * 13.7); vFade = here; vGlow = 0.15; vMoon = 0.20 + 1.0 * moonLeft(p); vN = spin(vec3(-position.x * 0.8, 0.0, 1.0), a);
        vWorld = p + spin(position, a) * max(mix(0.032, 0.060, s.w * s.w), d * 0.0018) * (0.35 + 0.65 * here);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: paint,
  }));
  mesh.frustumCulled = false; mesh.layers.set(1); scene.add(mesh); // not in the lake's mirror

  const last = new THREE.Vector3(1e4, 0, 0); let next = 0, owed = 0, many = COUNT; // many: fewer on a slow device
  const off = events.on("detail", (v) => { geo.instanceCount = many = Math.ceil(COUNT * v); next %= many; });
  return {
    mesh, even,
    update(dt) {
      const eye = camera.position, now = state.time, anew = eye.distanceToSquared(last) > 200; let sum = 0;
      last.copy(eye);
      for (const k of trees) { k.near = k.on === false ? 0 : Math.max(0, 1 - Math.hypot(k.x + (k.by?.x ?? 0) - eye.x, (k.y + (k.by?.y ?? 0) - eye.y) * 0.7, k.z + (k.by?.z ?? 0) - eye.z) / REACH) ** 1.5 * Math.sqrt(k.cards.length); sum += k.near; }
      // Somewhere else all of a sudden: there they have been falling for a while.
      owed = anew ? many : Math.min(many, owed + (many / LIFE) * dt);
      if (!sum || owed < 1) return;
      for (; owed >= 1; owed--) {
        let pick = rng() * sum, k = trees[0]; for (k of trees) if ((pick -= k.near) < 0) break;
        const c = k.cards[Math.floor(rng() * k.cards.length)], r = c[3] * 0.8, at = (i, b) => c[i] + (b ?? 0) + (rng() * 2 - 1) * r;
        home.setXYZW(next, at(0, k.by?.x), at(1, k.by?.y), at(2, k.by?.z), now - rng() * (anew ? LIFE : dt)); next = (next + 1) % many;
      }
      home.needsUpdate = true;
    },
    dispose() { off?.(); geo.dispose(); mesh.material.dispose(); },
  };
}
