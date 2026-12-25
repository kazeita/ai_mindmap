// What a wolf is made of: a torn piece of the night. Nearly black, a violet edge
// where the moon catches it, stars a long way inside, and ends that come apart
// like burnt paper. The whole pack is drawn with these two materials.
import { KIND } from "./wolfShape.js";
import { mulberry } from "./grove.js";

// The rig texture holds one row per wolf: three texels for each joint, then these.
export const EXTRA = { lamp: 0, state: 1, wind: 2, place: 3, mood: 4, eye: 5, count: 6 };

export function rigGlsl(joints) {
  return /* glsl */ `
    uniform highp sampler2D uRig;
    vec4 rig(int x, float row) { return texelFetch(uRig, ivec2(x, int(row + 0.5)), 0); }
    vec4 extra(int x, float row) { return rig(${joints * 3} + x, row); } // lamp: direction, power. state: open sky, torn, charge, glow. wind. place: xyz, size. mood: lids, hackles, seed. eye: the camera in the wolf's own space`;
}

export function createPaint(ctx, uRig, joints) {
  const { THREE, art, palette, look, quality } = ctx, low = quality === "low";
  const shards = makeShards(THREE, low ? 96 : 160);
  const skinning = /* glsl */ `
    ${rigGlsl(joints)}
    attribute float aRow; attribute vec4 aBone, aWeight, aFur, aLook; attribute vec3 aRoot;
    uniform float uTime;
    void place(inout vec3 p, inout vec3 n) {
      // Rounded weights don't quite add up to 1, and joints are in world space: a hair too much throws a point far off.
      vec4 a = vec4(0.0), b = a, c = a, share = aWeight / dot(aWeight, vec4(1.0));
      for (int i = 0; i < 4; i++) {
        if (share[i] <= 0.0) break;
        int k = int(aBone[i] + 0.5) * 3;
        a += rig(k, aRow) * share[i]; b += rig(k + 1, aRow) * share[i]; c += rig(k + 2, aRow) * share[i];
      }
      vec4 q = vec4(p, 1.0);
      p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = normalize(vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n)));
    }
    // Everything a point does on its own: raise the hackles, stream in the wind, close up when the moon is whole.
    void dress(inout vec3 p, inout vec3 n, out vec3 blown) {
      vec4 state = extra(${EXTRA.state}, aRow), wind = extra(${EXTRA.wind}, aRow), mood = extra(${EXTRA.mood}, aRow), at = extra(${EXTRA.place}, aRow);
      float kind = aLook.x, tip = aFur.x; blown = vec3(0.0);
      if (kind == ${KIND.eye}.0) {
        // Never smaller than a few pixels, however far away the wolf is.
        float far = length(cameraPosition - at.xyz) / at.w;
        vec3 o = (p - aRoot) * clamp(far * 0.07, 1.0, 3.4); o.y *= mood.x; p = aRoot + o * (1.0 + 0.25 * state.z);
      } else if (kind == ${KIND.tuft}.0 || kind == ${KIND.streamer}.0) {
        bool strip = kind == ${KIND.streamer}.0;
        float held = strip ? mix(0.5, 1.0, state.y) * (1.0 - 0.35 * state.z) : 1.0;
        p = aRoot + (p - aRoot) * held + n * aFur.z * tip * mood.y * aLook.y * 0.4;
        float give = aFur.z * held * tip * aLook.z * at.w, s = aFur.w * 6.28, force = length(wind.xyz);
        vec3 wave = vec3(sin(uTime * 7.1 - tip * 4.2 + s), sin(uTime * 5.3 - tip * 3.4 + s * 1.7) * 0.8, cos(uTime * 6.2 - tip * 3.8 + s * 2.3));
        blown = (wind.xyz * (strip ? 0.85 : 0.5) + wave * (strip ? 0.09 + 0.16 * force : 0.03 + 0.07 * force)) * give;
      }
    }`;

  const uniforms = {
    ...look.uniforms, uRig, uShards: { value: shards },
    uBody: { value: new THREE.Color(art.wolf.body) }, uFur: { value: new THREE.Color(art.wolf.fur) }, uRim: { value: new THREE.Color(art.wolf.rim) },
    uEyeC: { value: palette.color.eye }, uDisc: { value: palette.color.disc },
  };

  const body = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */ `
      ${skinning}
      varying vec3 vWorld, vN, vIn; varying vec4 vFur; varying vec2 vTorn;
      flat varying vec4 vLamp, vState; flat varying vec4 vEyeIn; flat varying float vKind;
      void main() {
        vec3 p = position, n = normal, blown;
        dress(p, n, blown);
        vIn = p; place(p, n); p += blown;
        vWorld = p; vN = n; vFur = aFur; vTorn = aLook.yw; vKind = aLook.x;
        vLamp = extra(${EXTRA.lamp}, aRow); vState = extra(${EXTRA.state}, aRow); vEyeIn = extra(${EXTRA.eye}, aRow);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform sampler2D uShards; uniform vec3 uBody, uFur, uRim, uEyeC, uDisc;
      varying vec3 vWorld, vN, vIn; varying vec4 vFur; varying vec2 vTorn;
      flat varying vec4 vLamp, vState; flat varying vec4 vEyeIn; flat varying float vKind;
      float h31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
      // Stars behind the skin, as if the wolf were a hole in the sky. Never smaller than a pixel, or they would flicker.
      float stars(vec3 d, float n) {
        vec3 p = d * n, id = floor(p); float s = h31(id);
        if (s < 0.9) return 0.0;
        vec3 at = id + 0.5 + (vec3(h31(id + 3.1), h31(id + 7.7), h31(id + 1.3)) - 0.5) * 0.55;
        float px = length(fwidth(p)) * 0.8, size = max(0.10, px), r = length(p - at);
        return smoothstep(size, size * 0.25, r) * (0.10 / size) * (0.10 / size) * (0.3 + 1.7 * fract(s * 57.0)) * (0.65 + 0.35 * sin(uTime * (0.8 + s * 2.0) + s * 90.0));
      }
      void main() {
        vec3 V = normalize(cameraPosition - vWorld), N = normalize(vN);
        vec3 eye = mix(uEyeC, uDisc * vec3(1.05, 0.92, 0.72), vState.z); // the moon's colour just before a dive
        if (vKind == ${KIND.eye}.0) {
          float bright = mix(1.0, 0.72, vTorn.y);
          gl_FragColor = vec4(mix(atmosphere(vec3(0.0), vWorld), vec3(0.0), 0.5) + eye * vState.w * bright, 1.0);
          return;
        }
        bool strip = vKind == ${KIND.streamer}.0, tuft = vKind == ${KIND.tuft}.0 || strip;
        // Each half of a tuft faces its own way: one catches the moon, the other stays dark.
        vec3 G = normalize(cross(dFdx(vWorld), dFdy(vWorld))); if (dot(G, V) < 0.0) G = -G;
        if (!gl_FrontFacing && !tuft) N = -N;
        float alpha = 1.0, crack = 0.0, tip = vFur.x;
        if (tuft && vTorn.x * vState.y > 0.02) {
          // The end comes apart in pieces. Each piece has its own moment to go, and shrinks before it does.
          float len = vFur.z / max(tip, 0.04), tear = vTorn.x * vState.y;
          vec2 q = vec2(vFur.y * 3.1 + vFur.w * 7.3, vFur.z * 1.7 + vFur.w * 3.9 - uTime * 0.05 * tear);
          vec4 piece = texture2D(uShards, q);
          float middle = clamp(tip + (piece.g - 0.5) * 0.18 / max(len, 0.05), 0.0, 1.0);
          float gone = clamp((middle - mix(1.05, strip ? 0.16 : 0.42, tear)) / (strip ? 0.86 : 0.6), 0.0, 1.0);
          float left = min((piece.r - gone * 1.06) * 3.0, piece.b - gone * 0.42 - 0.012 * step(0.01, gone));
          alpha = clamp(left / max(fwidth(left), 1e-4) + 0.5, 0.0, 1.0);
          if (alpha < 0.05) discard;
          crack = smoothstep(0.16, 0.0, left) * smoothstep(0.0, 0.12, gone);
        }
        float strand = texture2D(uNoise, vec2(vFur.y * 11.0 + vFur.w * 5.0, vFur.z * 1.3 + vFur.w * 3.0)).g;
        strand = smoothstep(0.32, 0.72, strand);
        vec3 M = normalize(mix(N, G, tuft ? 0.6 : 0.0));
        float open = mix(0.35, 1.0, vState.x), sun = dot(M, uKeyDir), edge = 1.0 - abs(dot(N, V)), root = tuft ? smoothstep(0.0, 0.7, tip) : 0.25;
        // Dark below, a little night-blue fur where the moon and the sky reach it.
        vec3 c = uBody * (uSky * uSkyPower * (0.6 + 0.5 * N.y) + uMoon * uMoonPower * max(sun, 0.0) * 0.35);
        float lit = smoothstep(0.1, 0.62, sun) * open;
        c += uFur * uMoon * uMoonPower * lit * (0.10 + 0.55 * root) * (0.45 + 0.75 * strand) * 0.42;
        c += uFur * uSky * uSkyPower * (0.25 + 0.3 * M.y) * (0.25 + 0.75 * root) * (0.5 + 0.6 * strand) * 0.5;
        c += uFur * uLamp * uLampPower * vLamp.w * max(dot(M, vLamp.xyz) * 0.75 + 0.25, 0.0) * (0.4 + 0.6 * strand) * 1.4;
        // The violet edge, strongest on the side of the moon and thin everywhere.
        float behind = max(dot(-V, uKeyDir), 0.0), side = max(dot(N, uKeyDir), 0.0);
        float rim = smoothstep(0.55, 0.95, edge) * (0.10 + 0.75 * side + 0.45 * behind * (0.3 + 0.7 * max(N.y, 0.0))) * open;
        rim *= tuft ? (0.25 + 0.75 * smoothstep(0.2, 0.9, sun * 0.5 + 0.5)) * mix(0.35, 1.0, smoothstep(0.25, 1.0, tip)) * (0.55 + 0.6 * strand) : 0.75;
        c += uRim * mix(uMoon, vec3(1.0), 0.4) * uMoonPower * (rim * 0.55 + crack * (0.10 + 0.30 * side + 0.2 * behind));
        // Night inside.
        vec3 into = normalize(vIn - vEyeIn.xyz), d = normalize(into + vIn * 0.55); float deep = smoothstep(0.75, 0.15, edge);
        float cloud = texture2D(uNoise, d.xy * 0.7 + d.z * 0.31 + vEyeIn.w).r;
        c += (vec3(0.55, 0.62, 1.0) * (stars(d, 26.0) * 0.55 + stars(d.zxy, 47.0) * 0.3) + vec3(0.10, 0.07, 0.26) * cloud * cloud * 0.10) * deep * (tuft ? 1.0 - 0.5 * tip : 1.0);
        // Cold light from the eyes on the brow and the cheek.
        vec3 toEye = vec3(abs(vIn.x), vIn.yz) - vec3(0.092, 0.683, -1.18);
        c += eye * vState.w * exp(-dot(toEye, toEye) * 900.0) * 0.035;
        if (vKind == ${KIND.tooth}.0) c = mix(vec3(0.16, 0.14, 0.24), vec3(0.72, 0.74, 0.92), tip) * (uSky * uSkyPower * 0.35 + uMoon * uMoonPower * (0.12 + 0.3 * max(dot(N, uKeyDir), 0.0)) * open);
        if (vKind == ${KIND.nose}.0) c = uBody * 0.8 + mix(uMoon, uRim, 0.3) * uMoonPower * pow(max(dot(N, normalize(V + uKeyDir)), 0.0), 28.0) * 0.22 + uRim * pow(edge, 5.0) * 0.12;
        if (vKind == ${KIND.mouth}.0) c = c * 0.5 + vec3(0.030, 0.012, 0.042) + uRim * pow(max(dot(N, normalize(V + uKeyDir)), 0.0), 20.0) * 0.08;
        gl_FragColor = vec4(atmosphere(c, vWorld), alpha);
      }`,
  });

  // Only the shape, for the shadow the moon throws.
  const shadow = new THREE.ShaderMaterial({
    uniforms: { uRig, uTime: look.uniforms.uTime }, side: THREE.DoubleSide,
    vertexShader: `${skinning}\nvoid main() { vec3 p = position, n = normal, blown; dress(p, n, blown); place(p, n); gl_Position = projectionMatrix * viewMatrix * vec4(p + blown, 1.0); }`,
    fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
  });
  return { body, shadow, shards, dispose() { body.dispose(); shadow.dispose(); shards.dispose(); } };
}

// Torn paper as a tile: r a random number for each piece, g how far up its middle
// is, b the distance to its edge, a another random number.
function makeShards(THREE, size) {
  const rnd = mulberry(61), n = 13, sites = Array.from({ length: n * n }, () => [rnd(), rnd(), rnd(), rnd()]), data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * n, v = (y / size) * n, cx = Math.floor(u), cy = Math.floor(v);
    let a = 9, b = 9, best = sites[0], up = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const s = sites[((cy + j + n) % n) * n + ((cx + i + n) % n)], dx = cx + i + s[0] - u, dy = cy + j + s[1] - v, d = Math.abs(dx) * 0.6 + Math.hypot(dx, dy) * 0.55; // not quite round, so the pieces are angular
      if (d < a) { b = a; a = d; best = s; up = dy; } else if (d < b) b = d;
    }
    data.set([best[2] * 255, Math.max(0, Math.min(255, (up / 3 + 0.5) * 255)), Math.min(255, (b - a) * 200), best[3] * 255], (y * size + x) * 4);
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
