// Everything far away: mountains all the way round, the valley with its bay, and
// the city. A few meshes and a lot of shader. sky.js passes its colours in `own`.
import { mulberry } from "./grove.js";

const FLOOR = -78;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// The two shores of the bay. On the left it opens to the sea, on the right it is a river.
const farShore = (x) => -560 + 34 * Math.sin(x * 0.0071 + 0.6) + 12 * Math.sin(x * 0.023) - 300 * smooth(-380, -950, x);
const nearShore = (x) => -330 + 28 * Math.sin(x * 0.0093 + 2.1) + 9 * Math.sin(x * 0.031) - 195 * smooth(120, 470, x);
const SHORES = /* glsl */ `
  float farShore(float x) { return -560.0 + 34.0 * sin(x * 0.0071 + 0.6) + 12.0 * sin(x * 0.023) - 300.0 * smoothstep(-380.0, -950.0, x); }
  float nearShore(float x) { return -330.0 + 28.0 * sin(x * 0.0093 + 2.1) + 9.0 * sin(x * 0.031) - 195.0 * smoothstep(120.0, 470.0, x); }`;

// The sky without clouds and stars. Far things fade into it, so nothing ends in an edge.
export const SKY = /* glsl */ `
  uniform vec3 uTop, uMid, uLow, uCity; uniform vec4 uNums; // stars, city, moon size, share of the city's light that has risen
  vec3 skyBase(vec3 d) {
    float h = d.y, m = max(dot(d, uMoonDir), 0.0);
    // Four steps: glow, rose, violet, night. Rose comes from the two colours beside it.
    vec3 c = mix(uLow, mix(uLow, uMid, 0.58) * vec3(1.10, 0.70, 0.98), smoothstep(-0.02, 0.11, h)); c = mix(c, uMid, smoothstep(0.08, 0.27, h)); c = mix(c, uTop, smoothstep(0.18, 0.66, h)) * 0.62;
    c += uMoon * (0.10 * pow(m, 5.0) + 0.30 * pow(m, 60.0));
    return c + uCity * uNums.y * (1.0 - 0.7 * uNums.w) * (0.36 * exp(-abs(h + 0.02) * 16.0) + 0.10 * exp(-abs(h) * 6.0)) * (0.25 + 0.75 * smoothstep(-0.35, 0.9, -d.z));
  }
  // What the air makes of something d metres away in direction v.
  vec3 distant(vec3 c, vec3 v, float d, float thick) { return mix(c, skyBase(normalize(vec3(v.x, max(v.y, -0.01), v.z))), 1.0 - exp(-d * thick)); }
  float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

export function createValley(ctx, own) {
  const { THREE, scene, look, quality } = ctx, { uniforms } = look, low = quality === "low";
  const rnd = mulberry(31), range = (a, b) => a + rnd() * (b - a);
  const plain = "varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }";
  const add = (geo, options) => {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...own, uBloomC: { value: ctx.palette.color.bloomMid } }, vertexShader: plain, ...options, fragmentShader: `${look.glsl.pars}\n${SKY}\n${options.fragmentShader}` }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };

  // ---------- mountains ----------
  // One wide ring. The shader decides how high each range is, so it has no ends and no corners.
  const ring = add(new THREE.CylinderGeometry(1450, 1450, 520, 72, 1, true).translate(0, 90, 0), {
    side: THREE.BackSide, alphaToCoverage: true,
    fragmentShader: /* glsl */ `
      varying vec3 vW;
      vec4 n4(float x, float y) { return texture2D(uNoise, vec2(x, y)); }
      float range1(float u) { return 0.028 + 0.092 * pow(n4(u * 3.0, 0.13).a, 1.7) + 0.016 * n4(u * 13.0, 0.37).a + 0.004 * n4(u * 61.0, 0.7).g; }
      float range2(float u) { return 0.004 + 0.062 * pow(n4(u * 4.0 + 0.4, 0.61).a, 1.5) + 0.010 * n4(u * 19.0, 0.83).a + 0.0025 * n4(u * 97.0, 0.2).g; }
      void main() {
        vec3 v = normalize(vW - cameraPosition);
        float a = atan(vW.x, -vW.z), u = a / 6.28318, e = (vW.y - cameraPosition.y * 0.4) / 1450.0, soft = fwidth(e), m = max(dot(v, uMoonDir), 0.0);
        vec3 air = skyBase(normalize(vec3(v.x, max(v.y, 0.004), v.z)));
        // The great mountain stands to the left of the moon.
        float x = abs(a + 0.50), peak = 0.252 * pow(max(1.0 - x / 0.66, 0.0), 2.35);
        peak = min(peak, 0.226 + 0.0025 * sin(a * 150.0)) + 0.002 * n4(u * 40.0, 0.5).g;
        float h1 = range1(u) * (1.0 - 0.62 * exp(-x * x * 9.0)), h2 = range2(u), top = max(peak, max(h1, h2));
        float alpha = clamp((top - e) / soft + 0.5, 0.0, 1.0);
        if (alpha < 0.02) discard;
        // Slopes: light on the side of the moon, dark gullies.
        float s0 = n4(u * 22.0, e * 5.0).a, s1 = n4(u * 22.0 + 0.012, e * 5.0 + 0.012).a, slope = clamp(0.5 + (s0 - s1) * 3.0, 0.0, 1.0);
        vec3 c;
        if (e < h2) { // wooded hills
          float up = clamp(e / h2, 0.0, 1.0), wood = n4(u * 140.0, e * 60.0).g;
          c = mix(air, mix(uTop, uMid, 0.35) * (0.26 + 0.26 * wood + 0.16 * slope), 0.46 + 0.32 * up);
          float house = step(0.985, hash2(floor(vec2(a * 900.0, e * 900.0)))) * smoothstep(0.012, -0.02, e) * smoothstep(-0.35, 0.5, -v.z); c += vec3(1.0, 0.70, 0.40) * house * 0.9 * uNums.y;
          c += uMoon * uMoonPower * smoothstep(0.006, 0.0, h2 - e) * (0.02 + 0.10 * pow(m, 6.0));
        } else if (e < h1) {
          float up = clamp(e / h1, 0.0, 1.0);
          c = mix(air, mix(uTop, uMid, 0.55) * (0.42 + 0.34 * slope), 0.10 + 0.48 * up);
          float white = smoothstep(0.085, 0.10, e + 0.02 * s0);
          c = mix(c, uSky * uSkyPower * (0.30 + 0.25 * slope), white * 0.7);
          c += uMoon * uMoonPower * smoothstep(0.005, 0.0, h1 - e) * (0.02 + 0.12 * pow(m, 6.0));
        } else {
          float up = clamp(e / 0.22, 0.0, 1.0), side = clamp((a + 0.50) / 0.13, -1.0, 1.0);
          float rib = n4((a + 0.50) / max(0.05, 0.30 - e) * 2.6, e * 0.5).a, lit = clamp(0.45 + 0.35 * side + (rib - 0.5) * 0.9, 0.0, 1.0);
          vec3 rock = mix(uTop, uMid, 0.6) * (0.42 + 0.30 * lit);
          // Snow runs down the gullies in long fingers.
          float slide = (a + 0.50) / max(0.05, 0.30 - e), gully = n4(slide * 1.9, 0.31 + e * 0.35).a, thread = n4(slide * 7.0, 0.6 + e * 0.6).g;
          float snow = smoothstep(-0.006, 0.012, e - 0.118 - 0.085 * (gully - 0.30) - 0.05 * (thread - 0.5));
          vec3 white = mix(uSky * uSkyPower * 0.50, uMoon * uMoonPower * 0.52 + uLow * 0.10, lit);
          c = mix(rock, white, snow);
          c = mix(air, c, 0.12 + 0.66 * smoothstep(0.0, 0.75, up));
        }
        gl_FragColor = vec4(c, alpha);
      }`,
  });
  ring.renderOrder = 41;

  // ---------- valley floor ----------
  const floor = add(new THREE.RingGeometry(60, 2600, 72, 3).rotateX(-Math.PI / 2).translate(0, FLOOR, 0), {
    fragmentShader: /* glsl */ `
      varying vec3 vW; uniform vec3 uBloomC; ${SHORES}
      // Street lamps: dots close by, a thin line far away, never a shimmer.
      float lamps(vec2 q, vec2 block, float gap, vec2 px) {
        vec2 f = (fract(q / block) - 0.5) * block, along = vec2(q.y, q.x);
        vec2 off = abs(vec2(f.x, f.y)), dotAt = abs(fract(along / gap) - 0.5) * gap;
        vec2 wide = vec2(0.9) + px * 0.7, near = smoothstep(wide * 1.6, vec2(0.0), off) * smoothstep(vec2(1.1) + px.yx * 0.7, vec2(0.0), dotAt) * smoothstep(gap * 0.7, gap * 0.25, px.yx);
        vec2 line = smoothstep(wide * 1.6, vec2(0.0), off) * 0.16 * smoothstep(gap * 0.2, gap * 0.7, px.yx);
        vec2 thin = 0.9 / wide; near = (near + line) * thin;
        return near.x + near.y;
      }
      void main() {
        vec3 v = vW - cameraPosition; float d = length(v); v /= d;
        vec2 p = vW.xz; float away = length(p);
        float shoreA = p.y - farShore(p.x), shoreB = nearShore(p.x) - p.y, wet = min(shoreA, shoreB), edge = fwidth(wet), water = smoothstep(-edge, edge, wet);
        vec3 c;
        // Land: dark roofs and gardens, blossom in the parks, streets full of light.
        vec2 q = mat2(0.985, -0.174, 0.174, 0.985) * p, px = fwidth(q);
        float town = smoothstep(260.0, 420.0, away) * (1.0 - smoothstep(-0.25, 0.45, v.z)), green = texture2D(uNoise, p * 0.0016).r;
        float patch0 = texture2D(uNoise, p * 0.02).g, roof = hash2(floor(q / vec2(9.0, 11.0)));
        vec3 land = mix(uTop, uMid, 0.4) * (0.16 + 0.16 * patch0);
        land = mix(land, uMid * (0.12 + 0.20 * roof), town * smoothstep(9.0, 3.0, px.x) * 0.7);
        vec4 crown = texture2D(uNoise, p / 96.0 + 0.3), small = texture2D(uNoise, p / 41.0); // each cell is the top of a tree
        float ball = mix(1.0 - crown.b, 1.0 - small.b, 0.35), kind = texture2D(uNoise, floor(p / 8.0) * 0.173).g;
        vec3 leaf = mix(mix(uTop, uMid, 0.5) * vec3(0.42, 0.62, 0.62), mix(uBloomC, uMid, 0.32) * 0.78, smoothstep(0.44, 0.56, kind * 0.35 + green * 0.7));
        vec3 pink = leaf * (0.16 + 0.95 * ball * ball) * mix(0.55, 1.0, smoothstep(9.0, 2.0, px.x)) + uMoon * 0.05 * smoothstep(0.75, 1.0, ball);
        float wooded = max(smoothstep(0.52, 0.60, green + (patch0 - 0.5) * 0.12), 1.0 - town);
        land = mix(land, pink, wooded * 0.92);
        float glow = lamps(q, vec2(74.0, 58.0), 13.0, px) * 1.6 + lamps(q + 21.0, vec2(37.0, 29.0), 19.0, px) * 0.45;
        glow *= town * (1.0 - 0.85 * wooded) * (1.0 - 0.75 * uNums.w);
        land += mix(vec3(1.0, 0.56, 0.24), vec3(1.0, 0.86, 0.68), step(0.6, hash2(floor(q / 74.0)))) * glow * 1.7 * uNums.y;
        land += uCity * uNums.y * 0.10 * town;
        // Headlights on the avenues.
        #ifndef LOW_LIGHT
          vec2 lane = vec2(q.x / 74.0, q.y); float way = sign(fract(lane.x) - 0.5), row = floor(lane.x);
          float on = smoothstep(2.6 + px.x, 1.2, abs(abs(fract(lane.x) - 0.5) * 74.0 - 1.8)), car = fract(lane.y / 34.0 + way * uTime * (0.32 + 0.12 * hash2(vec2(row, 3.0))));
          land += vec3(1.0, 0.92, 0.80) * on * smoothstep(0.10, 0.0, abs(car - 0.5)) * town * 1.1 * smoothstep(30.0, 6.0, px.y);
        #endif
        c = land;
        if (water > 0.0) {
          // Water: the sky upside down, the moon's road, and long shaking streaks of city light.
          vec2 swell = (texture2D(uNoise, p * 0.0031).rg - 0.5) * 0.55; // or the waves would lie in even rows
          vec2 w = swell + p * vec2(0.012, 0.045) + vec2(uTime * 0.006, uTime * 0.02), w2 = swell.yx * 1.7 + p * vec2(0.05, 0.16) - vec2(uTime * 0.012, uTime * 0.05);
          float wave = texture2D(uNoise, w).r - 0.5, fine = texture2D(uNoise, w2).g - 0.5;
          vec3 up = normalize(vec3(v.x + wave * 0.10, abs(v.y) + 0.05 + 0.25 * abs(wave), v.z));
          vec3 sea = skyBase(up) * (0.40 + 0.5 * wave) * vec3(0.46, 0.68, 1.12);
          float bearing = atan(v.x, -v.z), spread = 0.035 + 0.55 * abs(v.y);
          float road = exp(-pow(bearing / spread, 2.0)) * smoothstep(0.0, 0.16, fine + wave * 0.6);
          sea += uMoon * uMoonPower * road * 0.95;
          float column = texture2D(uNoise, vec2(bearing * 1.15 + wave * 0.014 + fine * 0.010, 0.21)).g, tint = texture2D(uNoise, vec2(bearing * 1.3 + 0.2, 0.77)).r; // wide enough to see each streak
          vec3 hue = mix(vec3(1.0, 0.62, 0.32), mix(vec3(1.0, 0.36, 0.62), vec3(0.35, 0.82, 1.0), step(0.52, tint)), step(0.47, tint));
          float towers = 0.35 + exp(-pow((bearing + 0.24) / 0.16, 2.0)) + 0.8 * exp(-pow((bearing - 0.45) / 0.15, 2.0));
          sea += hue * uNums.y * towers * smoothstep(0.46, 0.80, column) * 1.5 * exp(-shoreA / 120.0) * (0.25 + 1.7 * smoothstep(-0.12, 0.22, wave + fine));
          sea += vec3(1.0, 0.66, 0.36) * uNums.y * (exp(-abs(shoreA) / 5.0) + 0.7 * exp(-abs(shoreB) / 4.0)) * 0.5 * step(0.3, fract(p.x * 0.055));
          c = mix(c, sea, water);
        }
        gl_FragColor = vec4(distant(c, v, d, mix(0.00060, 0.00038, max(water, 0.0))), 1.0);
      }`, defines: low ? { LOW_LIGHT: "" } : {},
  });
  floor.renderOrder = 40;

  // ---------- city ----------
  const COUNT = { low: 460, mid: 900, high: 1500 }[quality], list = [];
  const put = (x, y, z, wide, tall, deep, turn, kind, id) => list.push([x, y, z, wide, tall, deep, turn, kind, id]);
  while (list.length < COUNT) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.7, d = 400 + 800 * Math.sqrt(rnd()), x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (z > farShore(x) - 16 && z < nearShore(x) + 14) continue; // not in the bay
    // Tall in two downtowns by the water, low everywhere else.
    const down = Math.max(Math.exp(-((x + 190) ** 2 / 26000 + (z + 700) ** 2 / 20000)), 0.8 * Math.exp(-((x - 350) ** 2 / 17000 + (z + 740) ** 2 / 20000)));
    const tall = 8 + 15 * rnd() + down * 145 * (0.3 + 0.7 * rnd()), wide = 10 + 15 * rnd() + down * 8, deep = 10 + 15 * rnd() + down * 6, turn = -0.174 + Math.floor(rnd() * 2) * 0.26, id = rnd();
    put(x, FLOOR, z, wide, tall, deep, turn, Math.floor(rnd() * 3), id);
    if (tall > 58) { // towers step back near the top, and carry a mast
      const more = tall * range(0.08, 0.2); put(x, FLOOR + tall, z, wide * 0.66, more, deep * 0.66, turn, 1, id);
      if (rnd() < 0.55) put(x, FLOOR + tall + more, z, 1.1, range(10, 26), 1.1, turn, 3, id);
    } else if (rnd() < 0.3) put(x + range(-3, 3), FLOOR + tall, z, 3.5, 3, 3.5, turn, 3, id);
  }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), kinds = new Float32Array(list.length * 2);
  list.forEach((b, i) => kinds.set([b[7], b[8]], i * 2));
  box.setIndex([...box.index.array].filter((_, i) => i < 18 || i >= 24)); // nobody sees a house from below
  box.setAttribute("aKind", new THREE.InstancedBufferAttribute(kinds, 2));
  const city = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    vertexShader: /* glsl */ `
      attribute vec2 aKind; varying vec3 vP, vNn, vW, vS; varying vec2 vKind;
      void main() {
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vP = position * vS; vNn = normal; vKind = aKind; vW = (instanceMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${SKY}
      varying vec3 vP, vNn, vW, vS; varying vec2 vKind;
      void main() {
        vec3 v = vW - cameraPosition; float d = length(v); v /= d;
        float id = vKind.y, flank = step(0.5, abs(vNn.x)), wallSide = 1.0 - abs(vNn.y), side = mix(vP.x, vP.z, flank), span = mix(vS.x, vS.z, flank);
        // The moon is behind the city: walls are dark, glass shows the sky, edges catch a little light.
        float bounce = clamp(vP.y / vS.y, 0.0, 1.0);
        vec3 wall = mix(uTop, uMid, 0.35 + 0.3 * id) * mix(0.15, 0.30, flank) * (0.7 + 0.5 * bounce);
        wall = mix(wall, uSky * uSkyPower * 0.22 + uMoon * 0.10, abs(vNn.y));
        vec2 cell = mix(vec2(4.0, 5.2), vec2(6.4, 5.6), fract(id * 7.0)), q = vec2(side + span * 0.5, vP.y) / cell, tile = floor(q), f = fract(q), px = fwidth(q);
        float plain = step(2.5, vKind.x), glass = step(0.5, vKind.x) * step(vKind.x, 1.5), rows = step(1.5, vKind.x) * step(vKind.x, 2.5);
        // Offices keep whole floors lit, homes a window here and there.
        float r = hash2(tile + id * 91.0 + flank * 17.0), storey = hash2(vec2(tile.y, id * 53.0 + flank)), busy = mix(0.26, 0.55, fract(id * 13.0));
        float on = mix(step(1.0 - busy, r), step(0.62, storey) * step(0.12, r) + step(0.86, r), max(glass, rows * 0.6)); on = min(on, 1.0);
        vec2 frame = mix(vec2(0.18, 0.24), vec2(0.05, 0.16), glass), pane2 = smoothstep(frame - px, frame + px, f) * smoothstep(frame - px, frame + px, 1.0 - f);
        float pane = pane2.x * pane2.y, blur = smoothstep(0.35, 0.95, max(px.x, px.y));
        float tone = hash2(tile * 1.7 + id * 13.0); // no two rooms have the same lamp
        vec3 warm = mix(vec3(1.0, 0.55, 0.24), vec3(1.0, 0.86, 0.64), tone), cool = mix(vec3(0.55, 0.78, 1.0), vec3(0.92, 0.96, 1.0), tone);
        vec3 room = mix(warm, cool, max(step(0.88, tone), glass * step(0.35, fract(id * 29.0)))) * (0.60 + 0.95 * tone * tone); // windows of one house are close in brightness, or a wall looks like noise
        float lit = mix(on * pane, busy * 0.30, blur) * wallSide * (1.0 - plain) * step(0.8, vP.y) * (1.0 - 0.45 * uNums.w);
        vec3 back = vec3(v.x, 0.10 + 0.5 * bounce, -v.z);
        vec3 c = wall + skyBase(normalize(back)) * glass * wallSide * 0.16 * (0.4 + 0.6 * pane);
        c = mix(c, c * 0.7, rows * wallSide * step(0.86, f.y) * (1.0 - blur)); // balconies
        c += room * lit * 1.5 * uNums.y;
        c += uCity * uNums.y * wallSide * (1.0 - plain) * 0.10 * exp(-vP.y / 26.0); // light from the streets climbs the walls
        c += uCity * uNums.y * exp(-vP.y / 7.0) * step(vW.y, ${FLOOR + 40}.0) * 0.45; // the street below
        // Neon: a strip down one edge, or a tall bright board.
        float sign1 = step(0.80, fract(id * 5.0)) * smoothstep(0.06, 0.03, abs(side / span + 0.38)) * step(vS.y * 0.2, vP.y) * step(vP.y, vS.y * 0.93);
        vec3 hue = mix(mix(vec3(1.0, 0.24, 0.62), vec3(0.28, 0.80, 1.0), step(0.45, fract(id * 17.0))), vec3(0.72, 0.42, 1.0), step(0.78, fract(id * 17.0)));
        c += hue * sign1 * wallSide * (1.0 - plain) * step(24.0, vS.y) * 2.2;
        vec2 board = vec2(side / span, (vP.y / vS.y - 0.72) * vS.y / 26.0);
        float on2 = step(0.90, fract(id * 31.0)) * step(46.0, vS.y) * step(abs(board.x), 0.34) * step(abs(board.y), 0.5) * wallSide * (1.0 - flank);
        float roll = texture2D(uNoise, board * 0.21 + vec2(id * 9.0, uTime * 0.012)).r;
        c = mix(c, mix(hue, vec3(1.0, 0.82, 0.92), smoothstep(0.42, 0.62, roll)) * (0.75 + 0.9 * smoothstep(0.35, 0.65, roll)), on2);
        // Slow red lamps on the masts and the tallest roofs.
        float blink = smoothstep(0.35, 0.6, sin(uTime * 1.4 + id * 40.0) * 0.5 + 0.5);
        c += vec3(1.0, 0.16, 0.12) * plain * step(8.0, vS.y) * smoothstep(vS.y - 2.2, vS.y - 0.8, vP.y) * blink * 2.4;
        gl_FragColor = vec4(distant(c, v, d + 260.0 * smoothstep(30.0, 0.0, vW.y - ${FLOOR}.0), 0.00050), 1.0);
      }`,
  }), list.length);
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  list.forEach((b, i) => city.setMatrixAt(i, m4.compose(pos.set(b[0], b[1], b[2]), q.setFromAxisAngle(Y, b[6]), s.set(b[3], b[4], b[5]))));
  city.frustumCulled = false; city.renderOrder = 39;
  scene.add(city);

  // ---------- landmarks: two flat pictures that face the grove ----------
  const sign = (x, z, w, h, fragment) => {
    const mesh = add(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), { alphaToCoverage: true, side: THREE.DoubleSide, vertexShader: "varying vec3 vW; varying vec2 vP; void main(){ vP = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }", fragmentShader: fragment });
    mesh.position.set(x, FLOOR, z); mesh.rotation.y = Math.atan2(-x, -z); mesh.renderOrder = 38;
  };
  // A lattice tower, lit gold from inside.
  sign(196, -596, 92, 226, /* glsl */ `
    varying vec3 vW; varying vec2 vP;
    void main() {
      float y = vP.y, x = abs(vP.x - 0.5) * 2.0, w = 0.92 * pow(1.0 - y, 2.6) + 0.030 * (1.0 - y) + 0.006, px = fwidth(vP.x) * 2.0, py = fwidth(y);
      float leg = smoothstep(px, 0.0, abs(x - w) - max(0.05 * w, 0.004)), inside = step(x, w);
      float step1 = pow(1.0 - y, 1.6) * 9.0, cell = fract(step1), across = x / w;
      float brace = smoothstep(0.10 + px / w, 0.04, min(abs(cell - across), abs(1.0 - cell - across))), bar = smoothstep(0.10 + py * 9.0, 0.02, min(cell, 1.0 - cell));
      float arch = step(y, 0.15) * step(x, 0.62 * sqrt(max(0.0, 1.0 - y / 0.15))); // open between the feet
      float deck = step(abs(y - 0.41), 0.016) * step(x, w + 0.045) + step(abs(y - 0.70), 0.009) * step(x, w + 0.026);
      float body = max(leg, inside * max(brace, bar) * 0.9) * (1.0 - arch), alpha = clamp(max(max(body, inside * 0.30 * (1.0 - arch)), deck), 0.0, 1.0);
      if (alpha < 0.04) discard;
      vec3 v = vW - cameraPosition; float d = length(v); v /= d;
      vec3 c = mix(vec3(1.0, 0.50, 0.16), vec3(1.0, 0.80, 0.48), y) * (0.55 + 1.5 * body) * (0.75 + 0.5 * smoothstep(0.0, 0.4, y));
      c = mix(c, vec3(1.0, 0.95, 0.86) * 2.2, deck);
      c += vec3(1.0, 0.2, 0.14) * step(0.985, y) * smoothstep(0.35, 0.6, sin(uTime * 1.4) * 0.5 + 0.5) * 3.0;
      gl_FragColor = vec4(distant(c * uNums.y, v, d, 0.00045), alpha);
    }`);
  // The big wheel on the quay. It turns once in four minutes.
  sign(24, -548, 104, 104, /* glsl */ `
    varying vec3 vW; varying vec2 vP;
    void main() {
      vec2 p = (vP - vec2(0.5, 0.54)) * 2.0; float r = length(p), px = fwidth(r), a = atan(p.y, p.x) + uTime * 0.026, k = a / 6.28318 * 24.0, near = abs(fract(k) - 0.5);
      float rim = smoothstep(px * 1.5 + 0.012, 0.004, abs(r - 0.86)) + 0.7 * smoothstep(px * 1.5 + 0.008, 0.002, abs(r - 0.79));
      float spoke = smoothstep(px * 1.4 + 0.010, 0.002, (0.5 - near) / 24.0 * 6.28318 * r) * step(r, 0.86), hub = smoothstep(0.075, 0.06, r);
      vec2 cab = vec2((fract(k) - 0.5) / 24.0 * 6.28318 * r, r - 0.93); float gondola = smoothstep(0.045, 0.034, length(cab));
      float legs = smoothstep(px * 1.5 + 0.014, 0.004, abs(abs(p.x) - (-p.y) * 0.42)) * step(p.y, 0.0) * step(-1.08, p.y);
      float alpha = clamp(max(max(rim, spoke * 0.8), max(max(gondola, hub), legs)), 0.0, 1.0);
      if (alpha < 0.04) discard;
      float turn = fract(r * 0.7 - uTime * 0.05); // the colours run outward, slowly
      vec3 hue = mix(vec3(1.0, 0.42, 0.72), vec3(0.45, 0.72, 1.0), smoothstep(0.15, 0.45, turn)); hue = mix(hue, vec3(1.0, 0.82, 0.5), smoothstep(0.55, 0.8, turn)); hue = mix(hue, vec3(1.0, 0.42, 0.72), smoothstep(0.88, 1.0, turn));
      vec3 v = vW - cameraPosition; float d = length(v); v /= d;
      vec3 c = hue * (spoke * 1.1 + rim * 1.8) + vec3(1.0, 0.86, 0.62) * (gondola * 1.5 + hub * 1.6) + uSky * legs * 0.25;
      gl_FragColor = vec4(distant(c * uNums.y, v, d, 0.00045), alpha);
    }`);

  // ---------- the city's light rises ----------
  // Every moon she catches lets more of these go. Each has its own moment; until then it is a lamp in a street.
  const LIGHTS = { low: 140, mid: 320, high: 560 }[quality], up = new THREE.InstancedBufferGeometry(), at = new Float32Array(LIGHTS * 4), more = new Float32Array(LIGHTS * 4);
  for (let i = 0; i < LIGHTS; i++) {
    let x = 0, z = 0;
    do { const a = -Math.PI / 2 + (rnd() - 0.5) * 2.2, d = 380 + 560 * rnd(); x = Math.cos(a) * d; z = Math.sin(a) * d; } while (z > farShore(x) - 4 && z < nearShore(x) + 4);
    at.set([x, FLOOR + 5 + 24 * rnd(), z, rnd()], i * 4); more.set([(i + rnd()) / LIGHTS, 70 + 330 * rnd() ** 1.4, rnd(), 1.5 + 1.8 * rnd()], i * 4);
  }
  up.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); up.setIndex([0, 1, 2, 0, 2, 3]);
  up.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4)); up.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4)); up.instanceCount = LIGHTS;
  const lights = add(up, {
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 aAt, aMore; uniform float uTime; uniform vec4 uNums; varying vec2 vP; varying vec3 vC;
      void main() {
        float gone = clamp((uNums.w - aMore.x * 0.92) / 0.08, 0.0, 1.0), rise = gone * gone * (3.0 - 2.0 * gone), s = aAt.w * 6.28;
        vec3 p = aAt.xyz; p.y += rise * (aMore.y + 14.0 * sin(uTime * 0.07 + s * 3.0)); p.xz *= 1.0 - 0.28 * rise * aMore.z; p.x += rise * 16.0 * sin(uTime * 0.05 + s);
        vec4 c = viewMatrix * vec4(p, 1.0); float size = max(aMore.w * (1.0 + 0.8 * rise), -c.z * 0.0022);
        c.xy += position.xy * size * 2.0; vP = position.xy;
        vC = mix(vec3(1.0, 0.60, 0.28), vec3(1.0, 0.82, 0.58), aMore.z) * uNums.y * (0.75 + 0.25 * sin(uTime * (0.6 + aAt.w) + s)) * (0.8 + 0.7 * rise);
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: "varying vec2 vP; varying vec3 vC; void main(){ float g = max(0.0, 1.0 - length(vP)); gl_FragColor = vec4(vC * (g * g * g * 0.42 + smoothstep(0.74, 0.90, g) * 1.25), 1.0); }",
  });
  lights.renderOrder = 3;
}
