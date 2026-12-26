// The sky and the moon with its missing piece. What stands on the horizon is in valley.js.
import { beadPoints } from "./look.js";
import { SKY, createValley } from "./valley.js";

export function createSky(ctx) {
  const { THREE, scene, palette, look, art, events, quality, state } = ctx;
  ctx.paint = createPainter(ctx); // world.js and ground.js use it too
  const { color, num } = palette, { uniforms } = look;
  const own = {
    uTop: { value: color.skyTop }, uMid: { value: color.skyMid }, uLow: { value: color.skyLow }, uCity: { value: color.city },
    uNums: { value: new THREE.Vector4() }, // stars, city, moon size, share of the city's light that has risen
    uMore: { value: new THREE.Vector2() }, // northern lights, the galaxy
  };
  // Degrees across. On a phone held upright a moon this big would leave no room for anything else.
  const moonSize = () => num.moonSize * (ctx.camera.aspect < 1 ? 0.8 : 1);

  // ---------- dome ----------
  // Drawn after the trees, on the far plane: only the sky you can see costs anything.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, ...(quality === "low" ? [24, 16] : [40, 24])), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...uniforms, ...own, uHeap: { value: heaps(ctx.paint, uniforms, quality === "low" ? 2048 : 4096) } }, defines: quality === "low" ? { LOW_LIGHT: "", FOLDS: 3 } : { FOLDS: 4 },
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${SKY}
      varying vec3 vD; uniform sampler2D uHeap; uniform vec2 uMore;
      float h31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
      vec3 stars(vec3 d, float n, float few) {
        vec3 p = d * n, id = floor(p); float s = h31(id);
        if (s < few) return vec3(0.0);
        vec3 at = id + 0.5 + (vec3(h31(id + 3.1), h31(id + 7.7), h31(id + 1.3)) - 0.5) * 0.6;
        float r = length(p - at), k = fract(s * 57.0), twinkle = 0.7 + 0.3 * sin(uTime * (1.0 + s * 3.0) + s * 90.0);
        return mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.72), fract(s * 131.0)) * (smoothstep(0.11, 0.0, r) + 0.12 * smoothstep(0.34, 0.0, r) * step(0.8, k)) * twinkle * (0.3 + 2.4 * k * k);
      }
      vec4 n4(vec2 p) { return texture2D(uNoise, p); }
      // Northern lights: long curtains that hang round the sky. Each has a bright hem, and rays that stand up from it.
      vec3 curtains(vec3 d, float turn) {
        vec3 sum = vec3(0.0);
        for (int i = 0; i < FOLDS; i++) {
          float k = float(i), x = turn * (0.62 + 0.10 * k) + k * 1.9 + uTime * 0.005 * (k - 1.5);
          float hem = 0.09 + 0.135 * k + 0.34 * (n4(vec2(x * 0.17 + 0.13 * k, 0.13 + 0.21 * k + uTime * 0.0014)).r - 0.5) + 0.035 * sin(x * 4.1 + uTime * 0.06 + k * 2.0);
          float up = d.y - hem, rays = n4(vec2(x * 0.95, 0.37 + 0.19 * k + uTime * 0.0021)).r, fine = n4(vec2(x * 4.3 + uTime * 0.0032, 0.70 + 0.10 * k)).r, tall = 0.12 + 0.62 * rays * rays, v = max(up, 0.0) / tall;
          float light = smoothstep(-0.020, 0.028, up) * exp(-v * 2.1) * (0.20 + 2.2 * rays * rays) * (0.62 + 0.76 * fine) * smoothstep(0.30, 0.55, n4(vec2(x * 0.21 + 0.37 * k, 0.55 + uTime * 0.0011)).r + 0.05);
          sum += (mix(vec3(0.06, 1.0, 0.52), mix(vec3(0.10, 0.62, 1.0), vec3(0.74, 0.22, 1.0), smoothstep(0.45, 1.25, v)), smoothstep(0.12, 0.80, v)) + vec3(0.9, 0.16, 0.5) * exp(-abs(up) * 70.0) * 0.35) * light * (1.0 - 0.12 * k);
        }
        return sum * smoothstep(0.015, 0.09, d.y) * smoothstep(3.0, 2.3, abs(turn)); // the ends of the curtains meet behind her, out of sight
      }
      // The river of stars. It rises from the water left of the moon, passes over it and leaves on the right.
      vec3 river(vec3 d, float much, out float bed) {
        float across = dot(d, vec3(0.3695, -0.7875, -0.4932)), along = atan(dot(d, vec3(-0.741, 0.070, -0.667)), dot(d, vec3(0.5605, 0.6124, -0.5575)));
        vec2 p = vec2(along, across); float big = n4(p * vec2(0.16, 0.42) + 0.1).r, mid = n4(p * vec2(0.52, 1.15) + 0.4 + big * 0.12).r, fine = n4(p * vec2(1.7, 3.4) + mid * 0.2).r;
        float bend = across + (big - 0.5) * 0.30; bed = exp(-bend * bend * 22.0) * (0.35 + 1.0 * mid);
        float heart = exp(-bend * bend * 160.0), dust = smoothstep(0.44, 0.66, mid * 0.62 + fine * 0.38 + 0.10 * heart) * exp(-pow((bend + 0.02) * 7.5, 2.0));
        vec3 plain = mix(vec3(0.42, 0.36, 0.86), vec3(0.95, 0.70, 0.86), heart * fine) * bed * 0.36;
        vec3 rich = mix(vec3(0.12, 0.34, 1.0), vec3(1.0, 0.22, 0.78), smoothstep(0.40, 0.62, n4(p * vec2(0.30, 0.50) + 0.7).r)) * bed * (0.45 + 1.1 * fine) + mix(vec3(1.0, 0.52, 0.72), vec3(1.0, 0.90, 0.74), heart) * (heart * 1.25 + 0.22 * bed) * (0.35 + 1.1 * fine);
        rich += vec3(0.10, 0.75, 0.95) * pow(max(n4(p * vec2(0.8, 1.1) + 0.23).r - 0.52, 0.0) * 3.2, 1.6) * exp(-across * across * 7.0);
        return mix(plain, rich * 0.42, much) * (1.0 - mix(0.75, 0.90, much) * dust);
      }
      // A whole galaxy, tilted, left of the moon and as wide as it.
      vec3 spiral(vec3 d) {
        vec3 c0 = vec3(-0.5253, 0.5000, -0.6886), r0 = vec3(0.7951, 0.0, -0.6065), u0 = vec3(0.3033, 0.8660, 0.3975); float z = dot(d, c0); if (z < 0.6) return vec3(0.0);
        vec2 p = vec2(dot(d, r0), dot(d, u0)) / z; p = mat2(0.891, 0.454, -0.454, 0.891) * p; p.y *= 2.1;
        float r = length(p) / 0.52, a = atan(p.y, p.x), n = n4(p * 0.55 + 0.3).r, wind = a * 2.0 + log(r + 0.04) * 4.6 + (n - 0.5) * 2.0;
        vec2 q = vec2(cos(wind * 0.5), sin(wind * 0.5)) * 0.10 + p * 1.4; float f = n4(q * 1.5 + n * 0.10 + 0.6).r * 0.55 + n4(q * 5.0 + 0.2).r * 0.30 + n4(p * 11.0).r * 0.15; // clouds drawn out along the arms
        float arm = pow(0.5 + 0.5 * cos(wind), 2.4), lane = pow(0.5 + 0.5 * cos(wind + 1.25), 5.0) * smoothstep(0.10, 0.25, r), out1 = exp(-r * 2.3) * smoothstep(1.15, 0.6, r), core = exp(-r * r * 60.0);
        vec3 o = mix(vec3(0.30, 0.52, 1.0), vec3(1.0, 0.36, 0.80), smoothstep(0.40, 0.66, f + 0.12 * arm)) * (arm * (0.55 + 1.5 * f) + 0.16) * out1 * 1.9;
        o += vec3(1.0, 0.30, 0.55) * pow(max(f - 0.52, 0.0) * 5.5, 2.0) * arm * out1 * 2.2 + vec3(1.0, 0.84, 0.66) * (core * 1.7 + exp(-r * 8.0) * 0.75);
        return o * (1.0 - 0.75 * lane) * (0.55 + 0.9 * f) + (stars(d.zxy, 260.0, 0.80) * 6.0 + stars(d.yxz, 420.0, 0.70) * 5.0) * (arm + 0.2) * out1;
      }
      void main() {
        vec3 d = normalize(vD), c = skyBase(d); float h = d.y, to = dot(d, uMoonDir), m = max(to, 0.0), off = acos(clamp(to, -1.0, 1.0)) / (0.00872665 * uNums.z), turn = atan(d.x, -d.z), night = uNums.x;
        // Stars, and the river of them that crosses the sky.
        float high = mix(smoothstep(0.03, 0.34, h), smoothstep(0.0, 0.12, h), uMore.y) * mix(0.15, 1.0, smoothstep(1.0, mix(1.9, 1.35, uMore.y), off)), bed;
        vec3 far = stars(d, 95.0, 0.955) + stars(d.zxy, 170.0, 0.93) * 0.45;
        far += river(d, uMore.y, bed) + stars(d.xzy, 58.0, 0.955) * 2.2 * uMore.y;
        if (uMore.y > 0.01) far += spiral(d) * uMore.y;
        #ifndef LOW_LIGHT
          far += stars(d.yzx, 300.0, 0.90 - 0.08 * uMore.y) * bed * (0.9 + 1.4 * uMore.y);
        #endif
        c += far * high * night * mix(0.35 + 0.65 * smoothstep(-0.2, 0.5, h), 1.0, uMore.y);
        if (uMore.x > 0.01 && h > 0.01) c += curtains(d, turn) * uMore.x * 1.7 * mix(0.40, 1.0, smoothstep(0.9, 1.5, off));
        // Now and then one falls.
        float beat = floor(uTime / 11.0), go = (uTime / 11.0 - beat) * 11.0, r1 = h31(vec3(beat, 3.0, 7.0)), r2 = h31(vec3(beat, 9.0, 2.0));
        vec3 s0 = normalize(vec3(r1 * 2.4 - 1.2, 0.55 + 0.35 * r2, -0.7)), way = normalize(vec3(r2 - 0.5, -0.42, 0.18)), e = d - s0; float along = dot(e, way), side = length(e - way * along);
        c += uDisc0() * smoothstep(0.0022, 0.0, side) * smoothstep(go * 0.9 - 0.26, go * 0.9, along) * step(along, go * 0.9) * smoothstep(0.9, 0.3, go) * high * 1.6;

        // Thin high clouds, bright where the moon shines through their edges.
        vec2 q = d.xz / (abs(h) + 0.14) * 0.034 + vec2(uTime * 0.0004, 0.0), w = n4(q * 1.7 + 0.3).rg - 0.5;
        float n = n4(q + w * 0.10).r * 0.62 + n4(q * 2.9 + w * 0.16).r * 0.26 + n4(q * 9.0 + w * 0.2).a * 0.12, n2 = n4(q + w * 0.10 + normalize(uMoonDir.xz - d.xz) * 0.012).r * 0.62 + n4(q * 2.9 + w * 0.16).r * 0.26 + 0.06;
        float veil = smoothstep(0.46, 0.70, n) * smoothstep(0.03, 0.20, h) * (1.0 - 0.6 * smoothstep(0.5, 0.9, h)), silver = clamp(0.5 + (n - n2) * 7.0, 0.0, 1.0);
        vec3 thin = mix(uMid, uLow, 0.45) * (0.34 + 0.22 * silver) + uMoon * (0.06 + 0.85 * pow(m, 8.0)) * (0.35 + 0.9 * silver);
        c = mix(c, thin, veil * 0.66);

        // Long flat clouds in two layers above the glow. The city and the last light burn on their undersides, the moon silvers those near it.
        c += uCity * uNums.y * (1.0 - 0.7 * uNums.w) * exp(-max(h, 0.0) * 9.0) * 0.16 * (exp(-pow((turn + 0.26) / 0.26, 2.0)) + 0.7 * exp(-pow((turn - 0.45) / 0.22, 2.0))); // the haze over each downtown
        if (h > 0.0 && h < 0.52) for (int i = 0; i < 2; i++) {
          float k = float(i), u = turn / 6.28318 * (2.0 + k) + uTime * (0.00022 + 0.00016 * k) + k * 0.37, rise = h * (2.3 - 0.7 * k) + k * 0.21, warp = (n4(vec2(u * 2.0, rise * 1.3)).r - 0.5) * 0.10;
          float here = n4(vec2(u, rise + warp)).r * 0.68 + n4(vec2(u * 4.0, rise * 3.0 + warp * 2.0)).r * 0.32, under = n4(vec2(u, rise + warp - 0.045)).r * 0.68 + n4(vec2(u * 4.0, rise * 3.0 + warp * 2.0 - 0.09)).r * 0.32;
          float cover = smoothstep(0.50, 0.60, here) * smoothstep(0.02 + 0.07 * k, 0.12 + 0.08 * k, h) * smoothstep(0.50, 0.26, h), lit = smoothstep(0.00, 0.10, here - under), rim = smoothstep(0.62, 0.52, here);
          vec3 body = mix(mix(uTop, uMid, 0.62) * 0.46, mix(uMid, uLow, 0.35) * 0.42, exp(-h * 7.0)), glow = mix(mix(uLow, uMid, 0.25) * 0.74, uMoon * 0.95, 0.75 * pow(m, 5.0));
          c = mix(c, mix(body, glow, clamp(lit * 0.75 + rim * (0.25 + 0.6 * pow(m, 4.0)), 0.0, 1.0)), cover * (0.80 - 0.2 * k));
        }

        // Great clouds stand along the horizon, rose where the light reaches them and violet in their folds.
        if (h > -0.02 && h < 0.33) {
          vec2 at = vec2(turn / 6.28318 + 0.5, (h + 0.02) / 0.35); vec4 k = texture2D(uHeap, at);
          float edge = 0.5 + 0.10 * (n4(vec2(turn * 5.0, h * 5.0)).a - 0.4), soft = max(fwidth(k.b), 0.03), cover = smoothstep(edge - soft, edge + soft, k.b);
          vec2 bump = k.rg * 2.0 - 1.0; float round = sqrt(max(0.0, 1.0 - dot(bump, bump)));
          vec2 way2 = normalize(vec2(-turn, 0.28 + 0.25 * abs(turn))); // toward the moon, and always a little from above
          float lit = clamp(dot(bump, way2) * 0.62 + 0.30 * round + 0.10, 0.0, 1.0) * (0.55 + 0.45 * k.a);
          vec3 fold = mix(uTop, uMid, 0.78) * (0.42 + 0.34 * round * k.a), rose = mix(uLow, uMoon, 0.5) * (0.42 + 0.50 * pow(m, 3.0));
          vec3 o = mix(fold, mix(mix(uMid, uLow, 0.55) * 0.60, rose, smoothstep(0.42, 0.80, lit)), smoothstep(0.16, 0.46, lit));
          o += uCity * uNums.y * (1.0 - 0.7 * uNums.w) * 0.20 * exp(-h * 14.0) * smoothstep(-0.35, 0.9, -d.z) + uMoon * smoothstep(edge + 0.16, edge, k.b) * (0.04 + 0.55 * pow(m, 5.0));
          c = mix(c, mix(o, skyBase(vec3(d.x, 0.03, d.z)), 0.12 + 0.76 * exp(-max(h, 0.0) * 17.0)), cover * 0.95);
        }
        gl_FragColor = vec4(c, 1.0);
      }`.replace("uDisc0()", "vec3(1.0, 0.95, 0.88)"),
  }));
  dome.renderOrder = 50; dome.frustumCulled = false;
  scene.add(dome);

  // ---------- moon ----------
  const B = 512, bead = document.createElement("canvas");
  bead.width = bead.height = B;
  const g = bead.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, B, B);
  g.filter = `blur(${B / 128}px)`; g.fillStyle = "#fff"; g.beginPath();
  g.translate(B / 2, B / 2); g.rotate((art.bead.tilt * Math.PI) / 180);
  for (const [x, y] of beadPoints()) g.lineTo(x * B * 0.875, -y * B * 0.875);
  g.fill();
  const beadTex = new THREE.CanvasTexture(bead); beadTex.anisotropy = 4;
  const hole = { x: 0.20, y: 0.10, size: 0.72 * 0.875, tilt: art.bead.tilt }; // where the piece is missing, and how tall it is: in halves of the moon's width
  const face = moonFace(ctx.paint, uniforms, { low: 512, mid: 1024, high: 2048 }[quality]);
  const gap = { value: 1 }; // 1 while the piece is missing, 0 once the wolves have it back
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...uniforms, uDisc: { value: color.disc }, uFace: { value: face }, uBead: { value: beadTex }, uGap: gap, uNums: own.uNums, uHaze: { value: color.skyLow }, uNight: { value: color.skyTop }, uSea: { value: color.skyMid } },
    // Placed straight on the screen, so a wide view never stretches it into an egg.
    vertexShader: /* glsl */ `
      uniform vec3 uMoonDir; uniform vec4 uNums; varying vec2 vP;
      void main() {
        vP = position.xy * 1.6;
        vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * uMoonDir * 1800.0, 1.0);
        vec2 up = normalize(viewMatrix[1].xy + vec2(0.0, 1e-4));
        c.xy += vec2(up.y * vP.x + up.x * vP.y, -up.x * vP.x + up.y * vP.y) * tan(radians(uNums.z) * 0.5) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * c.w;
        gl_Position = c.xyww; // behind everything
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uDisc, uHaze, uNight, uSea; uniform sampler2D uFace, uBead; uniform float uGap, uTime; varying vec2 vP;
      void main() {
        float r = length(vP), aa = fwidth(r);
        float in1 = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r), round1 = sqrt(max(0.0, 1.0 - r * r));
        vec4 f = texture2D(uFace, vP * 0.5 + 0.5); // brightness, sea, light on the relief
        vec3 c = uDisc * mix(1.16, 0.62, f.g); c = mix(c, uSea * 0.60 + uDisc * 0.36, f.g * 0.46);
        c *= (0.74 + 0.60 * f.r) * (0.56 + 0.88 * f.b) * (0.84 + 0.16 * round1);
        c = mix(c, uHaze * 0.95, 0.42 * smoothstep(0.15, -1.05, vP.y)); // it rises out of the haze of the city
        c += uDisc * 0.16 * pow(1.0 - round1, 3.0);
        // The missing piece: night shows through, the cut is as deep as the stone, and its edge still burns.
        vec2 b = (vP - vec2(${hole.x.toFixed(2)}, ${hole.y.toFixed(2)})) / 0.72 + 0.5;
        float hole = texture2D(uBead, b).r * uGap, back = texture2D(uBead, b + vec2(-0.030, 0.036)).r * uGap;
        float edge = smoothstep(0.12, 0.5, hole) - smoothstep(0.5, 0.92, hole), open = smoothstep(0.44, 0.56, hole), wall = open * (1.0 - smoothstep(0.40, 0.60, back));
        c = mix(c, uNight * 0.45, open);
        c = mix(c, uDisc * vec3(1.0, 0.80, 0.58) * (0.95 + 0.5 * f.b), wall);
        c += uDisc * edge * (0.9 + 0.25 * sin(uTime * 1.3));
        float halo = exp(-max(r - 1.0, 0.0) * 5.0) * 0.38 * (1.0 - smoothstep(1.1, 1.6, r)); // opacity must stay under 1: this buffer doesn't clamp it
        gl_FragColor = vec4(mix(uDisc, c, in1), max(in1, halo));
      }`,
  }));
  moon.renderOrder = -9; moon.frustumCulled = false;
  scene.add(moon);

  // The catch: a circle that closes in on the moon. rules.js moves it (state.ring).
  const circle = { value: new THREE.Vector4(3, 0, 0, 0) }; // width in moons, opacity, 0..1 of the burst, 0..1 how well it fits
  const ring = new THREE.Mesh(moon.geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false,
    uniforms: { uMoonDir: uniforms.uMoonDir, uNums: own.uNums, uCircle: circle, uDisc: { value: color.disc } },
    vertexShader: moon.material.vertexShader.replace("* 1.6", "* 3.2"),
    fragmentShader: /* glsl */ `
      uniform vec4 uCircle; uniform vec3 uDisc; varying vec2 vP;
      float band(float r, float middle, float wide) { return 1.0 - smoothstep(wide, wide + fwidth(r) * 1.5, abs(r - middle)); }
      void main() {
        float r = length(vP), fit = uCircle.w;
        float closing = band(r, uCircle.x, 0.016 + 0.018 * fit), target = band(r, 1.02, 0.007 + 0.018 * fit) * 0.8;
        float burst = uCircle.z > 0.0 ? band(r, 1.0 + uCircle.z * 1.9, 0.06 * (1.0 - uCircle.z)) * (1.0 - uCircle.z) : 0.0;
        vec3 c = mix(vec3(1.0, 0.94, 0.98), uDisc * 2.4, max(fit, step(0.001, burst)));
        gl_FragColor = vec4(c, max(max(closing, target) * uCircle.y, burst));
      }`,
  }));
  ring.renderOrder = 999; ring.frustumCulled = false; ring.visible = false; ring.layers.set(1);
  scene.add(ring);

  createValley(ctx, own);

  // The wolf brings the piece home: the gap closes and the moon is whole.
  let whole = 0;
  events.on("stolen", () => { whole = 1e-4; });
  events.on("reset", () => { whole = 0; gap.value = 1; });

  // A night can change in a moment (palette.js), but light takes its time to rise from the city.
  let lift = 0;
  return {
    gap, hole, own, moonSize,
    update(dt) {
      lift = num.lift < lift ? num.lift : Math.min(num.lift, lift + dt * 0.045);
      own.uNums.value.set(num.stars, num.cityPower, moonSize(), lift);
      own.uMore.value.set(num.aurora, num.galaxy);
      const r = state.ring;
      if (r) { circle.value.set(r.size, r.show, r.hit, r.match); ring.visible = r.show > 0.01 || r.hit > 0; }
      if (whole > 0) { whole += dt; gap.value = 1 - Math.min(1, Math.max(0, (whole - 2.6) / 1.4)); }
    },
    dispose() { beadTex.dispose(); ctx.paint.dispose(); },
  };
}

// Heaped clouds all round the horizon, painted once: balls of four sizes piled
// under an outline. Red and green: which way the surface looks. Blue: 0.5 is the
// edge. Alpha: dark where two balls meet. x is the bearing, y 0.35 rad of height.
function heaps(paint, uniforms, size) {
  return paint.shader(size, /* glsl */ `
    uniform sampler2D uNoise;
    vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
    float bump(float x, float c, float w) { x = (x - c) / w; return exp(-x * x); }
    float outline(float x) { // low by the moon, towers to both sides and behind
      return 0.012 + 0.155 * bump(x, 0.98, 0.17) + 0.100 * bump(x, 1.36, 0.20) + 0.062 * bump(x, 0.66, 0.13) + 0.120 * bump(x, -1.34, 0.20) + 0.075 * bump(x, -1.02, 0.14) + 0.060 * bump(x, -1.72, 0.2)
        + 0.190 * bump(x, 2.28, 0.26) + 0.10 * bump(x, 1.86, 0.18) + 0.150 * bump(x, -2.42, 0.28) + 0.05 * bump(x, 0.0, 0.5) * 0.4;
    }
    void main() {
      vec2 p = vec2((vUv.x - 0.5) * 6.28318, vUv.y * 0.35 - 0.02);
      p += (texture2D(uNoise, p * vec2(1.3, 2.6)).rg - 0.5) * 0.010 + (texture2D(uNoise, p * 6.0).rg - 0.5) * 0.004;
      float best = -1.0, next = -1.0, inside = -0.03; vec3 sum = vec3(0.0, 0.001, 0.001); float s = 0.058;
      for (int k = 0; k < 4; k++) {
        vec2 home = floor(p / s);
        for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
          vec2 id = home + vec2(float(i), float(j)); vec3 r3 = h3(id + float(k) * 57.0 + 200.0);
          vec2 c = (id + r3.xy) * s; float r = s * (0.62 + 0.55 * r3.z), roof = outline(c.x) * (0.80 + 0.35 * r3.x) - r * 0.55;
          if (c.y > roof || (k > 0 && r3.y > 0.62)) continue;
          vec2 d = (p - c) / r; float dd = length(d);
          inside = max(inside, (1.0 - dd) * r);
          if (dd >= 1.0) continue;
          float front = sqrt(1.0 - dd * dd) * r + float(k) * 0.011 - c.y * 0.12 + r3.z * 0.012;
          if (front > best) { next = best; best = front; } else next = max(next, front);
          sum += vec3(d, 1.0) * exp(front * 130.0 - float(k) * 0.5); // balls melt into each other, or it looks like grapes
        }
        s *= 0.60;
      }
      gl_FragColor = vec4(sum.xy / sum.z * 0.5 + 0.5, clamp(0.5 + inside * 34.0, 0.0, 1.0), 0.45 + 0.55 * smoothstep(0.0, 0.012, best - next));
    }`, { height: size / 16, uniforms: { uNoise: uniforms.uNoise } });
}

// The moon's face, fine enough to fill the screen. Red: brightness. Green: the dark
// seas. Blue: light and shade on craters and hills, 0.5 is flat ground.
function moonFace(paint, uniforms, size) {
  return paint.shader(size, /* glsl */ `
    uniform sampler2D uNoise;
    vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
    float fbm(vec2 p) { return texture2D(uNoise, p).r * 0.50 + texture2D(uNoise, p * 2.03 + 0.31).r * 0.26 + texture2D(uNoise, p * 4.1 + 0.73).r * 0.14 + texture2D(uNoise, p * 8.3).g * 0.10; }
    // Craters of one size: a bowl, a raised rim, and pale rays round a few. x: height, y: how pale.
    vec2 craters(vec2 p, float wide, float share) {
      vec2 q = p / wide, id = floor(q), o = vec2(0.0);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 c = id + vec2(float(i), float(j)); vec3 r = h3(c + wide * 913.0 + 40.0); if (r.z > share) continue;
        float k = fract(r.z * 71.3), R = 0.13 + 0.20 * k * k; vec2 d = q - c - 0.25 - 0.5 * r.xy; float an = atan(d.y, d.x), l = length(d) / R * (1.0 + 0.05 * sin(an * 3.0 + r.x * 9.0) + 0.03 * sin(an * 7.0 + r.y * 9.0));
        o.x += (l < 1.0 ? mix(-0.60, 0.42, l * l * l) + 0.30 * smoothstep(0.24, 0.0, l) * step(0.5, k) : 0.42 * exp(-(l - 1.0) * 4.5)) * R;
        o.y += 0.22 * smoothstep(1.35, 0.95, l) + step(0.72, fract(r.z * 313.0)) * smoothstep(3.6, 1.0, l) * (0.16 + 0.26 * smoothstep(0.2, 1.0, sin(an * (8.0 + floor(r.x * 7.0)) + r.y * 20.0)));
      }
      return o * vec2(wide, 1.0);
    }
    float sea(vec2 p) {
      float s = 0.0; vec2 q = p + (vec2(fbm(p * 0.5 + 0.1), fbm(p * 0.5 + 0.6)) - 0.5) * 0.42;
      vec3 k[9]; k[0] = vec3(-0.34, 0.34, 0.31); k[1] = vec3(-0.08, 0.44, 0.22); k[2] = vec3(0.17, 0.30, 0.24); k[3] = vec3(-0.44, -0.02, 0.36); k[4] = vec3(-0.18, -0.16, 0.25); k[5] = vec3(0.33, 0.04, 0.19); k[6] = vec3(0.47, 0.22, 0.13); k[7] = vec3(-0.55, -0.32, 0.20); k[8] = vec3(0.10, -0.30, 0.15);
      for (int i = 0; i < 9; i++) s += exp(-dot(q - k[i].xy, q - k[i].xy) / (k[i].z * k[i].z) * 1.5);
      return smoothstep(0.50, 0.92, s + (fbm(p * 1.7) - 0.5) * 0.9);
    }
    vec2 relief(vec2 p, float dark) { // x: height, y: how pale
      vec2 o = craters(p + 0.4, 0.74, 0.34) + craters(p + 3.1, 0.34, 0.34) + craters(p + 7.7, 0.16, 0.45) + craters(p + 1.3, 0.075, 0.6) + craters(p + 5.9, 0.036, 0.7);
      o.x = o.x * mix(1.0, 0.45, dark) + (fbm(p * 1.1) - 0.5) * 0.10 * (1.0 - 0.8 * dark) + (texture2D(uNoise, p * 3.7).a - 0.5) * 0.012;
      return o;
    }
    void main() {
      // A ball, not a plate: everything crowds together toward the rim.
      vec2 p = vUv * 2.0 - 1.0; float r = min(length(p), 0.999); vec2 s = p * asin(r) / max(r, 1e-4) * 0.92;
      float dark = sea(s); vec2 a = relief(s, dark), e = normalize(vec2(-0.55, 0.8)) * 0.006; float tilt = (relief(s + e, dark).x - relief(s - e, dark).x) / 0.012;
      float bright = 0.62 + 0.55 * (fbm(s * 1.3 + 0.4) - 0.5) + a.y * 0.75 + (texture2D(uNoise, s * 6.1).g - 0.5) * 0.22;
      gl_FragColor = vec4(clamp(bright, 0.0, 1.0), dark * (0.78 + 0.5 * (fbm(s * 2.1 + 0.9) - 0.5)), clamp(0.5 - tilt * 0.27, 0.0, 1.0), 1.0);
    }`, { sharp: 8, uniforms: { uNoise: uniforms.uNoise } });
}

// Paints textures once, at the start, on the graphics card: much quicker than
// pixel by pixel in here, and fine enough to look at from close by.
//   paint.shader(size, "void main(){ … vUv … }", { uniforms })   a pattern
//   paint.scene(size, scene, { empty: [r, g, b], ready })         a picture of real shapes, seen from +z, x and y 0..1
//   paint.free(texture)                                          for a picture that was only needed to make others
// Both return a texture. `empty` is the colour under transparent pixels, so edges don't go dark. `ready` runs
// just before the scene is drawn. More options: half (numbers finer than a colour), repeat, sharp, small (false: no smaller copies).
function createPainter({ THREE, renderer }) {
  const made = [], cam = new THREE.OrthographicCamera(0, 1, 1, 0, -2, 2), flat = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false; quad.renderOrder = -1;
  const cover = (fragment, uniforms = {}) => new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `varying vec2 vUv;\n${fragment}`,
  });
  function draw(job) {
    const before = renderer.getRenderTarget(), { width, height, texture } = job.target;
    // Smooth edges need four times the memory, so shapes are drawn on a canvas that is thrown away afterwards.
    const rough = job.scene && new THREE.WebGLRenderTarget(width, height, { samples: 4, type: texture.type, format: texture.format });
    job.ready?.();
    renderer.setRenderTarget(rough || job.target);
    if (job.empty) { quad.material = cover("uniform vec3 e; void main(){ gl_FragColor = vec4(e, 0.0); }", { e: { value: new THREE.Vector3(...job.empty) } }); job.scene.add(quad); }
    else { quad.material = cover(job.fragment, job.uniforms); flat.add(quad); }
    renderer.render(job.scene ?? flat, cam);
    quad.material.dispose(); quad.removeFromParent();
    if (rough) {
      quad.material = cover("uniform sampler2D tex; void main(){ gl_FragColor = texture2D(tex, vUv); }", { tex: { value: rough.texture } }); flat.add(quad);
      renderer.setRenderTarget(job.target); renderer.render(flat, cam);
      quad.material.dispose(); quad.removeFromParent(); rough.dispose();
    }
    renderer.setRenderTarget(before);
  }
  function add(job, size, { height = size, repeat = false, sharp = 4, half = false, small = true } = {}) {
    const wrap = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    job.target = new THREE.WebGLRenderTarget(size, height, {
      depthBuffer: false, wrapS: wrap, wrapT: wrap, type: half && renderer.extensions.has("EXT_color_buffer_float") ? THREE.HalfFloatType : THREE.UnsignedByteType,
      generateMipmaps: small, minFilter: small ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, anisotropy: sharp,
    });
    made.push(job);
    draw(job);
    return job.target.texture;
  }
  const again = () => made.forEach(draw); // a phone may drop everything on the card while the tab is away
  renderer.domElement.addEventListener("webglcontextrestored", again);
  return {
    shader: (size, fragment, { uniforms, ...options } = {}) => add({ fragment, uniforms }, size, options),
    scene: (size, scene, { empty = [0, 0, 0], ready, ...options } = {}) => add({ scene, empty, ready }, size, options),
    free(...textures) { for (const j of made) if (textures.includes(j.target.texture)) j.target.dispose(); }, // it is painted again if it has to be
    dispose() { renderer.domElement.removeEventListener("webglcontextrestored", again); made.forEach((j) => j.target.dispose()); },
  };
}
