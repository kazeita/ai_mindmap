// Clouds to look up at: heaps of vapour that stand round the horizon, as tall as the moon is high.
// Each one grows like a real one: balls on balls on balls, melted into one shape with finer billows
// on it. Light is traced through them once, at the start: one ray for every pixel of the horizon, and
// from every step inside a cloud another ray toward the moon. What is kept is light and not colour, so
// each night can shine on them in its own way.
//
//   glsl        heaped(d, m): the clouds in direction d. rgb: what they shine, a: how much sky they hide.
//               m: how close d is to the moon, 0..1. Needs SKY from valley.js and uniforms from here.
//   uniforms    uHeaps
//   billow      a block of soft shapes that repeats. r, g: round heads, coarse and fine; b, a: smooth noise
import { mulberry } from "../grove.js";

// The picture is widest in front, where the moon is: more of its pixels lie there than behind her back.
const TALL = 0.68, MAP = /* glsl */ `
  float heapAcross(float turn) { float u = turn / 3.14159265; return 0.5 + 0.5 * u * (1.6 - 0.6 * abs(u)); }
  vec2 heapAt(vec3 d) { return vec2(heapAcross(atan(d.x, -d.z)), (d.y + 0.02) / ${TALL}); }`;
const across = (turn) => { const u = turn / Math.PI; return 0.5 + 0.5 * u * (1.6 - 0.6 * Math.abs(u)); };
const back = (x) => { const s = x * 2 - 1; return (Math.sign(s) * Math.PI * (1.6 - Math.sqrt(Math.max(0, 2.56 - 2.4 * Math.abs(s))))) / 1.2; };

// Where they stand: degrees to the right of the moon, how far away, how wide, how tall (the moon's top is at about 0.62).
const HEAPS = [
  [-43, 1.45, 0.26, 0.62], [-62, 1.12, 0.22, 0.44], [-25, 1.62, 0.15, 0.26], [43, 1.45, 0.26, 0.68], [64, 1.15, 0.22, 0.42], [26, 1.62, 0.15, 0.25],
  [-90, 1.40, 0.30, 0.62], [92, 1.35, 0.30, 0.60], [-124, 1.20, 0.26, 0.44], [128, 1.40, 0.34, 0.72], [-158, 1.40, 0.32, 0.66], [168, 1.20, 0.26, 0.42],
];
// The block that holds their shape: round the horizon, up, and away from her. FAR, HIGH: what it covers.
const FAR = [0.8, 2.0], HIGH = 0.96, REACH = 0.10; // REACH: how far from its skin a cloud can still be felt

function shape(THREE, low) {
  const [NX, NY, NZ] = low ? [384, 48, 24] : [640, 80, 40], data = new Uint8Array(NX * NY * NZ), rnd = mulberry(515), range = (a, b) => a + rnd() * (b - a);
  const turns = Float32Array.from({ length: NX }, (_, i) => back((i + 0.5) / NX)), wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
  function ball(turn, y, far, r, young = 0) {
    const R = r + REACH, j0 = Math.max(0, Math.floor(((y - R) / HIGH) * NY)), j1 = Math.min(NY - 1, Math.ceil(((y + R) / HIGH) * NY)), k0 = Math.max(0, Math.floor(((far - R - FAR[0]) / (FAR[1] - FAR[0])) * NZ)), k1 = Math.min(NZ - 1, Math.ceil(((far + R - FAR[0]) / (FAR[1] - FAR[0])) * NZ));
    for (let i = 0; i < NX; i++) {
      const dx = wrap(turns[i] - turn) * far; if (Math.abs(dx) > R) continue;
      for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) {
        const dy = ((j + 0.5) / NY) * HIGH - y, dz = FAR[0] + ((k + 0.5) / NZ) * (FAR[1] - FAR[0]) - far, deep = r - Math.hypot(dx, dy, dz), at = (k * NY + j) * NX + i;
        if (deep > -REACH) data[at] = Math.max(data[at], Math.min(255, 127.5 + (deep / REACH) * 127.5));
      }
    }
    // Younger ones bud from its upper side.
    if (young) for (let i = 0, n = young > 1 ? 9 : 5; i < n; i++) {
      const a = i * 2.39996 + rnd() * 1.4, up = range(-0.15, 0.98), flat = Math.sqrt(1 - up * up);
      ball(turn + (Math.cos(a) * flat * r * 0.92) / far, Math.max(0.01, y + up * r * 0.92), far + Math.sin(a) * flat * r * 0.92, r * range(0.34, 0.58), young - 1);
    }
  }
  for (const [deg, far, wide, tall] of HEAPS) {
    const turn = (deg * Math.PI) / 180, floors = Math.max(2, Math.round(tall / 0.13));
    for (let i = 0; i < floors; i++) { // a wide foot, narrow shoulders, and a head that leans a little
      const f = i / (floors - 1), r = wide * (0.52 - 0.20 * f) * range(0.85, 1.15), n = f < 0.35 ? 3 : f < 0.75 ? 2 : 1;
      for (let k = 0; k < n; k++) ball(turn + ((n > 1 ? (k / (n - 1) - 0.5) * 1.5 : 0) + range(-0.2, 0.2) + 0.25 * f) * wide * (1 - 0.45 * f) / far, f * (tall - r * 1.25) + r * 0.2, far + range(-0.1, 0.1), r, 2);
    }
  }
  // A low sea of them all round. In front of the moon it stays under the missing piece.
  for (let i = 0; i < 60; i++) { const turn = ((i + range(-0.4, 0.4)) / 60 - 0.5) * Math.PI * 2, r = range(0.05, 0.085); ball(turn, Math.abs(turn) < 0.4 ? range(0.05, 0.085) : range(-0.01, 0.03), range(1.2, 1.8), Math.abs(turn) < 0.4 ? r * 0.8 : r * 1.3, 1); }
  const t = new THREE.Data3DTexture(data, NX, NY, NZ);
  t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

export function createClouds({ THREE, paint, quality }) {
  const low = quality === "low";
  const billow = paint.volume(low ? 48 : 64, /* glsl */ `
    vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
    float puff(vec3 p, float n) { // round heads side by side; it repeats after n of them
      p *= n; vec3 i = floor(p), f = p - i; float d = 1.0;
      for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 o = vec3(float(x), float(y), float(z)), q = o + h3(mod(i + o, n) + n * 7.0) - f; d = min(d, dot(q, q)); }
      return 1.0 - sqrt(d);
    }
    float soft(vec3 p, float n) {
      p *= n; vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); float s = 0.0;
      for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2)), w = mix(1.0 - f, f, o); s += h3(mod(i + o, n) + n * 13.0).x * w.x * w.y * w.z; }
      return s;
    }
    void main() {
      vec3 p = vec3(vUv, uSlice);
      float a = puff(p, 4.0), b = puff(p, 8.0), c = puff(p, 16.0);
      gl_FragColor = vec4(a * 0.60 + b * 0.27 + c * 0.13, b * 0.60 + c * 0.40, soft(p, 4.0) * 0.55 + soft(p, 8.0) * 0.30 + soft(p, 16.0) * 0.15, soft(p + 0.37, 5.0) * 0.6 + soft(p + 0.37, 10.0) * 0.4);
    }`);
  const body = shape(THREE, low), wide = low ? 2048 : 4096;
  const heaps = paint.shader(wide, /* glsl */ `
    uniform highp sampler3D uBillow, uBody; ${MAP}
    const vec3 L = vec3(0.0, 0.2924, -0.9563);
    // Above 0 inside a cloud: how deep.
    float deep(vec3 p) {
      float far = length(p.xz), d = (texture(uBody, vec3(heapAcross(atan(p.x, -p.z)), p.y / ${HIGH.toFixed(2)}, (far - ${FAR[0].toFixed(2)}) / ${(FAR[1] - FAR[0]).toFixed(2)})).r - 0.5) * ${(REACH * 2).toFixed(2)};
      if (d > -0.075) d += (texture(uBillow, p * 2.3 + 0.21).r - 0.545) * 0.105;
      if (d > -0.030) d += (texture(uBillow, p * 7.0).r - 0.56) * 0.040 + (texture(uBillow, p * 21.0).g - 0.5) * 0.010;
      return min(d, (p.y + 0.02) * 3.0);
    }
    float thick(float d) { return smoothstep(0.0, 0.016, d) * 120.0; }
    void main() {
      float s = vUv.x * 2.0 - 1.0, turn = sign(s) * (1.6 - sqrt(max(0.0, 2.56 - 2.4 * abs(s)))) / 1.2 * 3.14159265, h = vUv.y * ${TALL} - 0.02;
      vec3 way = vec3(sin(turn), h / sqrt(1.0 - h * h), -cos(turn));
      float t = 0.82 + 0.005 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), left = 1.0; vec3 sum = vec3(0.0);
      for (int i = 0; i < ${low ? 90 : 170}; i++) {
        if (t > 1.98 || left < 0.012) break;
        vec3 p = way * t; float d = deep(p);
        if (d <= 0.0) { t += clamp(-d * 0.62, 0.0050, 0.06); continue; }
        // From here to the moon: how much cloud is in between, and whether this side looks that way.
        float between = 0.0, q = 0.010, first = 0.0; vec3 to = p;
        for (int j = 0; j < ${low ? 5 : 7}; j++) { to += L * q; float e = deep(to); if (j == 0) first = e; between += thick(e) * q; q *= 1.62; }
        float faces = clamp(0.42 + 58.0 * (d - first), 0.0, 1.0), open = clamp(0.55 + 26.0 * (d - deep(p + vec3(0.0, 0.022, 0.0))), 0.0, 1.0);
        float step1 = ${low ? "0.0085" : "0.0055"}, cut = exp(-thick(d) * step1), here = left * (1.0 - cut);
        // Light that was turned aside many times still arrives, only softer: three shares, each let through more easily than the last.
        float light = (0.52 * exp(-between * 0.50) + 0.32 * exp(-between * 0.13) + 0.16 * exp(-between * 0.030)) * (0.28 + 0.72 * faces);
        sum += here * vec3(light, open * (0.30 + 0.70 * smoothstep(-0.02, 0.45, p.y)), exp(-between * 1.1));
        left *= cut; t += step1;
      }
      gl_FragColor = vec4(sqrt(sum), 1.0 - left);
    }`, { height: wide / 8, small: false, uniforms: { uBillow: { value: billow }, uBody: { value: body } } });

  const glsl = /* glsl */ `
    uniform sampler2D uHeaps; ${MAP}
    vec4 heaped(vec3 d, float m) {
      if (d.y < -0.02 || d.y > ${(TALL - 0.03).toFixed(2)}) return vec4(0.0);
      float turn = atan(d.x, -d.z) + 0.03 * sin(uTime * 0.0045); // they drift, and their edges boil very slowly
      vec2 curl = texture2D(uNoise, vec2(turn * 2.2, d.y * 2.6 - uTime * 0.0012)).rg - 0.5;
      vec4 k = texture2D(uHeaps, vec2(heapAcross(turn), (d.y + 0.02) / ${TALL}) + curl * vec2(0.0012, 0.0060)); k.rgb *= k.rgb;
      float h = max(d.y, 0.0), near = pow(m, 6.0), rim = pow(m, 12.0);
      vec3 o = mix(uTop, uMid, 0.80) * (0.16 * k.a + 0.60 * k.g);                                        // the evening above them
      o += mix(uLow, uMoon, 0.50) * k.r * (1.05 + 0.90 * near);                                           // moonlight on the sides that look at the moon
      o += uMoon * k.b * (0.10 + 1.7 * rim);                                                              // and the bright thin edges in front of it
      o += (uLow * 0.22 + uCity * uNums.y * (1.0 - 0.7 * uNums.w) * 0.16) * k.a * exp(-h * 12.0);         // the city lights them from below
      return vec4(mix(o, skyBase(normalize(vec3(d.x, 0.03, d.z))) * k.a, 0.06 + 0.76 * exp(-h * 13.0)), k.a);
    }`;
  return { uniforms: { uHeaps: { value: heaps } }, glsl, billow };
}
