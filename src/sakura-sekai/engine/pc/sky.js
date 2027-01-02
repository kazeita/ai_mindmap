// The sky and the moon with its missing piece. What stands on the horizon is in valley.js.
import { beadPoints } from "../look.js";
import { createClouds } from "./clouds.js";
import { SKY, createValley } from "../valley.js";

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

  const clouds = createClouds(ctx);

  // ---------- dome ----------
  // Drawn after the trees, on the far plane: only the sky you can see costs anything.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, ...(quality === "low" ? [24, 16] : [40, 24])), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...uniforms, ...own, ...clouds.uniforms }, defines: quality === "low" ? { LOW_LIGHT: "", FOLDS: 3 } : { FOLDS: 4 },
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${SKY} ${clouds.glsl}
      varying vec3 vD; uniform vec2 uMore;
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

        // Great clouds stand along the horizon.
        vec4 heap = heaped(d, m); c = c * (1.0 - heap.a) + heap.rgb;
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
  const face = moonFace(ctx.paint, uniforms, quality === "low" ? 1024 : 2048);
  const gap = { value: 1 }; // 1 while the piece is missing, 0 once the wolves have it back
  const lean = { value: new THREE.Vector2() }; // how far to the side one looks into the cut: it changes as she climbs
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, defines: { CUTS: quality === "low" ? 10 : 24, ...(quality === "low" && { LOW_LIGHT: "" }) },
    uniforms: { ...uniforms, ...own, ...clouds.uniforms, uDisc: { value: color.disc }, uFace: { value: face }, uBead: { value: beadTex }, uGap: gap, uLean: lean },
    // Placed straight on the screen, so a wide view never stretches it into an egg.
    vertexShader: /* glsl */ `
      uniform vec3 uMoonDir; uniform vec4 uNums; varying vec2 vP; varying vec3 vD;
      void main() {
        vP = position.xy * 1.6;
        vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * uMoonDir * 1800.0, 1.0);
        vec2 up = normalize(viewMatrix[1].xy + vec2(0.0, 1e-4));
        c.xy += vec2(up.y * vP.x + up.x * vP.y, -up.x * vP.x + up.y * vP.y) * tan(radians(uNums.z) * 0.5) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * c.w;
        vD = vec3(c.x / projectionMatrix[0][0], c.y / projectionMatrix[1][1], -c.w) * mat3(viewMatrix);
        gl_Position = c.xyww; // behind everything
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${SKY} ${clouds.glsl}
      uniform vec3 uDisc; uniform sampler2D uFace, uBead; uniform float uGap; uniform vec2 uLean; varying vec2 vP; varying vec3 vD;
      float inCut(vec2 p) { return texture2D(uBead, (p - vec2(0.20, 0.10)) / 0.72 + 0.5).r; }
      // The face of the moon. deep: how far below it, for the piece that comes back.
      vec3 stone(vec2 p) {
        vec4 f = texture2D(uFace, p * 0.5 + 0.5); // brightness, sea, light on the relief with every shadow in it, how open the ground is
        vec3 c = uDisc * mix(1.62, 1.02, f.g); c = mix(c, uMid * 0.60 + uDisc * 0.55, f.g * 0.40);
        c *= (0.66 + 0.70 * f.r) * (0.62 + 0.76 * f.b) * (0.78 + 0.26 * f.a);
        return mix(c * vec3(0.90, 0.88, 1.02), c, smoothstep(0.2, 0.7, f.b)); // its shadows lean to violet
      }
      void main() {
        float r = length(vP), aa = fwidth(r), in1 = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r), round1 = sqrt(max(0.0, 1.0 - r * r));
        vec3 c = stone(vP) * (0.80 + 0.20 * round1);
        c = mix(c, uLow * 0.95, 0.36 * smoothstep(0.05, -1.05, vP.y)); // it rises out of the haze of the city
        c += uDisc * 0.20 * pow(1.0 - round1, 3.0);
        // The missing piece. A ray goes in where one looks and is followed until it meets the wall of the cut or comes out into the night behind.
        float mouth = inCut(vP), open = smoothstep(0.44, 0.56, mouth);
        if (mouth > 0.02 && uGap > 0.001) {
          vec2 slope = (vP - vec2(0.20, 0.10)) * 0.22 + uLean; float was = mouth, at = 2.0, deep = 0.62 * uGap;
          for (int i = 1; i <= CUTS; i++) {
            float now = inCut(vP + slope * deep * float(i) / float(CUTS));
            if (now < 0.5) { at = (float(i) - 1.0 + clamp((was - 0.5) / max(was - now, 1e-3), 0.0, 1.0)) / float(CUTS); break; }
            was = now;
          }
          vec2 hit = vP + slope * deep * min(at, 1.0), e = vec2(0.012, 0.0), n = normalize(vec2(inCut(hit + e.xy) - inCut(hit - e.xy), inCut(hit + e.yx) - inCut(hit - e.yx)) + 1e-5);
          // The wall: layer on layer of pale stone, lit from its mouth, and it shines a little itself.
          float layer = texture2D(uNoise, vec2(at * deep * 2.6 + 0.02 * n.x, dot(hit, vec2(-n.y, n.x)) * 0.16)).r, line = smoothstep(0.35, 0.65, fract(at * deep * 9.0 + layer * 2.2)), grit = texture2D(uNoise, vec2(dot(hit, vec2(-n.y, n.x)) * 2.4, at * deep * 3.0)).g;
          vec3 wall = mix(uDisc * vec3(1.95, 1.72, 1.40), mix(uDisc * vec3(0.92, 0.42, 0.36), uMid, 0.35) * 0.62, smoothstep(0.0, 1.0, at)) * (0.74 + 0.16 * line + 0.34 * grit) * (0.80 + 0.35 * dot(n, vec2(0.5, 0.86)));
          vec2 q = vP * 34.0, id = floor(q); float star = step(0.90, hash2(id)) * smoothstep(0.24, 0.0, length(q - id - 0.5 + 0.5 * (vec2(hash2(id + 3.0), hash2(id + 7.0)) - 0.5))) * (0.6 + 0.4 * sin(uTime * 1.7 + hash2(id) * 60.0));
          vec3 night = uTop * 0.30 + uMid * 0.10 * exp(-6.0 * (mouth - 0.5)) + vec3(1.0, 0.95, 0.9) * star * 1.3;
          vec3 inside = at < 1.5 ? wall : uGap > 0.999 ? night : mix(stone(hit) * 0.9, night, smoothstep(0.4, 1.0, uGap)); // the piece comes up from below
          c = mix(c, inside, open * smoothstep(0.0, 0.06, uGap));
          c += uDisc * (smoothstep(0.10, 0.5, mouth) - smoothstep(0.5, 0.95, mouth)) * (0.85 + 0.2 * sin(uTime * 1.3)) * smoothstep(0.0, 0.2, uGap); // its edge still burns
        }
        vec4 heap = heaped(normalize(vD), 1.0); // a few low clouds pass in front of it
        c = c * (1.0 - heap.a) + heap.rgb;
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
    gap, own, moonSize, face, bead: beadTex,
    update(dt) {
      const eye = ctx.camera.position; lean.value.set(-0.10 - Math.max(-0.12, Math.min(0.12, (eye.x + 10) * 0.004)), 0.13 - Math.min(0.18, Math.max(0, eye.y) * 0.007));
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

// The moon's face, fine enough to fill the screen. Red: brightness. Green: the dark seas. Blue: light and
// shade on craters and hills, 0.5 is flat ground. Alpha: how much of the sky the ground sees. First a map of
// heights is made, then from every point a ray is sent toward the light, and rays all round, over that map.
function moonFace(paint, uniforms, size) {
  const land = paint.shader(size, /* glsl */ `
    uniform sampler2D uNoise;
    vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
    float fbm(vec2 p) { return texture2D(uNoise, p).r * 0.50 + texture2D(uNoise, p * 2.03 + 0.31).r * 0.26 + texture2D(uNoise, p * 4.1 + 0.73).r * 0.14 + texture2D(uNoise, p * 8.3).g * 0.10; }
    float ridged(vec2 p) { return texture2D(uNoise, p).a * 0.5 + texture2D(uNoise, p * 2.1 + 0.4).a * 0.28 + texture2D(uNoise, p * 4.3 + 0.8).a * 0.14 + texture2D(uNoise, p * 9.1).g * 0.08; }
    // Craters of one size: a flat floor, terraces, a raised rim, and pale rays round a few. x: height, y: how pale.
    vec2 craters(vec2 p, float wide, float share) {
      vec2 q = p / wide, id = floor(q), o = vec2(0.0);
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
        vec2 c = id + vec2(float(i), float(j)); vec3 r = h3(c + wide * 913.0 + 40.0); if (r.z > share) continue;
        float k = fract(r.z * 71.3), R = 0.10 + 0.24 * k * k; vec2 d = q - c - 0.25 - 0.5 * r.xy; float an = atan(d.y, d.x), l = length(d) / R * (1.0 + 0.07 * sin(an * 3.0 + r.x * 9.0) + 0.045 * sin(an * 7.0 + r.y * 9.0) + 0.10 * (texture2D(uNoise, d * 1.7 + r.xy).r - 0.5)), old = 0.35 + 0.65 * fract(r.z * 197.0);
        float bowl = l < 1.0 ? mix(-0.62, 0.40, smoothstep(0.45, 1.0, l)) - 0.05 * smoothstep(0.10, 0.0, abs(l - 0.78)) + 0.34 * smoothstep(0.20, 0.0, l) * step(0.55, k) : 0.40 * exp(-(l - 1.0) * 4.0) * (1.0 + 0.25 * sin(an * 23.0 + r.y * 30.0));
        o.x += bowl * R * old;
        o.y += (0.16 * smoothstep(1.5, 0.95, l) + step(0.80, fract(r.z * 313.0)) * smoothstep(5.5, 1.0, l) * (0.10 + 0.42 * smoothstep(0.35, 1.0, sin(an * (9.0 + floor(r.x * 8.0)) + r.y * 20.0 + 2.0 * texture2D(uNoise, d * 0.6).r)))) * old;
      }
      return o * vec2(wide, 1.0);
    }
    // The seas lie where they lie on the real moon: whoever looks for the rabbit with its mortar finds it.
    float sea(vec2 p) {
      const vec4 K[15] = vec4[15](vec4(-0.24, 0.50, 0.31, 1.0), vec4(0.28, 0.45, 0.185, 1.0), vec4(0.47, 0.15, 0.22, 1.05), vec4(0.80, 0.29, 0.115, 1.1), vec4(0.74, -0.10, 0.165, 0.85), vec4(0.53, -0.28, 0.11, 0.9), vec4(0.07, 0.21, 0.10, 0.7), vec4(-0.27, -0.37, 0.20, 0.8),
        vec4(-0.60, -0.40, 0.12, 0.95), vec4(-0.70, 0.26, 0.30, 0.95), vec4(-0.62, -0.06, 0.27, 0.95), vec4(-0.40, -0.17, 0.15, 0.85), vec4(-0.05, 0.80, 0.09, 0.7), vec4(0.20, 0.78, 0.085, 0.6), vec4(-0.32, 0.77, 0.09, 0.7));
      vec2 q = p + (vec2(fbm(p * 0.9 + 0.1), fbm(p * 0.9 + 0.6)) - 0.5) * 0.22 + (vec2(fbm(p * 3.1 + 0.3), fbm(p * 3.1 + 0.8)) - 0.5) * 0.07; float s = 0.0;
      for (int i = 0; i < 15; i++) s = max(s, K[i].w * smoothstep(1.28, 0.74, length(q - K[i].xy) / K[i].z)) + 0.0;
      return s * (0.72 + 0.9 * (fbm(p * 1.6 + 0.2) - 0.32));
    }
    // Dust thrown over half the moon by the youngest craters, in long straight streaks.
    float streaks(vec2 p, vec2 from, float far, float n) {
      vec2 d = p - from; float l = length(d), an = atan(d.y, d.x), k = texture2D(uNoise, vec2(an * n / 6.28318, 0.17 + from.x)).r * 0.6 + texture2D(uNoise, vec2(an * n * 3.0 / 6.28318, 0.57 + from.y)).r * 0.4;
      return smoothstep(0.50, 0.68, k) * exp(-l / far) * (0.55 + 0.9 * fbm(p * 2.3)) + 0.9 * exp(-l * l / (far * far * 0.006));
    }
    void main() {
      // A ball, not a plate: everything crowds together toward the rim.
      vec2 p = vUv * 2.0 - 1.0; float r = min(length(p), 0.999); vec2 s = p * asin(r) / max(r, 1e-4) * 0.92;
      float dark = clamp(sea(s), 0.0, 1.0); vec2 a = craters(s + 0.4, 0.74, 0.20) + craters(s + 3.1, 0.38, 0.26) + craters(s + 7.7, 0.18, 0.46) + craters(s + 1.3, 0.085, 0.62) + craters(s + 5.9, 0.040, 0.75) + craters(s + 2.2, 0.019, 0.8) * 0.8;
      // Highlands are broken and rough; the seas are frozen lava with long low wrinkles.
      float hills = (ridged(s * 0.9) - 0.5) * 0.060 + (fbm(s * 3.1) - 0.5) * 0.030, wrinkle = smoothstep(0.80, 0.98, texture2D(uNoise, s * 0.7 + 0.2).a) * 0.012;
      float h = a.x * mix(1.0, 0.40, dark) + mix(hills, wrinkle - 0.030, dark);
      float dust = streaks(s, vec2(-0.11, -0.66), 0.62, 3.0) + 0.55 * streaks(s, vec2(-0.33, 0.17), 0.18, 4.0) + 0.45 * streaks(s, vec2(-0.60, 0.13), 0.13, 4.0) + 0.6 * streaks(s, vec2(-0.66, 0.39), 0.09, 4.0) + 0.4 * streaks(s, vec2(0.60, 0.52), 0.12, 4.0);
      float bright = 0.56 + 0.80 * (fbm(s * 1.3 + 0.4) - 0.5) + a.y * 0.55 + dust * 0.42 + (texture2D(uNoise, s * 6.1).g - 0.5) * 0.18;
      gl_FragColor = vec4(h, bright, dark * (1.0 - 0.55 * min(dust, 1.0)), 1.0);
    }`, { half: true, small: false, uniforms: { uNoise: uniforms.uNoise } });
  const face = paint.shader(size, /* glsl */ `
    uniform highp sampler2D land; float h(vec2 p) { return texture2D(land, p).r; }
    void main() {
      vec4 a = texture2D(land, vUv); float px = ${(1 / size).toFixed(8)};
      vec2 g = vec2(h(vUv + vec2(px, 0.0)) - h(vUv - vec2(px, 0.0)), h(vUv + vec2(0.0, px)) - h(vUv - vec2(0.0, px))) / (4.0 * px);
      vec3 N = normalize(vec3(-g, 1.0)), L = normalize(vec3(-0.55, 0.80, 0.52)); vec2 way = normalize(L.xy); float rise = L.z / length(L.xy);
      // The shadow: does anything stand higher than the ray that leaves here toward the light?
      float lit = 1.0; for (int i = 1; i <= 40; i++) { float d = float(i) * 0.0014 * (1.0 + float(i) * 0.06); lit = min(lit, 1.0 + (a.r + d * 2.0 * rise - h(vUv + way * d)) / (0.012 + 0.10 * d)); }
      float shut = 0.0; for (int k = 0; k < 10; k++) { float an = float(k) * 0.62832, top = 0.0; vec2 w = vec2(cos(an), sin(an)); for (int i = 1; i <= 7; i++) { float d = float(i * i) * 0.0011; top = max(top, (h(vUv + w * d) - a.r) / (d * 2.0)); } shut += top / sqrt(1.0 + top * top); }
      float sun = max(dot(N, L), 0.0) / L.z; // 1 on flat ground
      gl_FragColor = vec4(clamp(a.g, 0.0, 1.0), clamp(a.b, 0.0, 1.0), clamp(0.5 * mix(0.35, 1.0, clamp(lit, 0.0, 1.0)) * mix(1.0, sun, 0.85), 0.0, 1.0), clamp(1.0 - shut / 10.0 * 1.4, 0.0, 1.0));
    }`, { sharp: 8, uniforms: { land: { value: land } } });
  paint.free(land);
  return face;
}

// Paints textures once, at the start, on the graphics card: much quicker than
// pixel by pixel in here, and fine enough to look at from close by.
//   paint.shader(size, "void main(){ … vUv … }", { uniforms })   a pattern
//   paint.scene(size, scene, { empty: [r, g, b], ready })         a picture of real shapes, seen from +z, x and y 0..1
//   paint.volume(size, "void main(){ … vec3(vUv, uSlice) … }")   a block of numbers, drawn one slice after the other
//   paint.free(texture)                                          for a picture that was only needed to make others
// Both return a texture. `empty` is the colour under transparent pixels, so edges don't go dark. `ready` runs
// just before the scene is drawn. More options: half (numbers finer than a colour), repeat, sharp, small (false: no smaller copies),
// strips (draws it in this many pieces, so that a slow picture never holds a weak card for long).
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
    if (job.slices) {
      quad.material = cover(`uniform float uSlice;\n${job.fragment}`, { uSlice: { value: 0 }, ...job.uniforms }); flat.add(quad);
      for (let z = 0; z < job.slices; z++) { quad.material.uniforms.uSlice.value = (z + 0.5) / job.slices; renderer.setRenderTarget(job.target, z); renderer.render(flat, cam); }
      quad.material.dispose(); quad.removeFromParent(); renderer.setRenderTarget(before);
      return;
    }
    renderer.setRenderTarget(rough || job.target);
    if (job.empty) { quad.material = cover("uniform vec3 e; void main(){ gl_FragColor = vec4(e, 0.0); }", { e: { value: new THREE.Vector3(...job.empty) } }); job.scene.add(quad); }
    else { quad.material = cover(job.fragment, job.uniforms); flat.add(quad); }
    if (job.strips) {
      const { scissor } = job.target; job.target.scissorTest = true;
      for (let i = 0; i < job.strips; i++) { scissor.set(0, (i * height) / job.strips, width, height / job.strips); renderer.setRenderTarget(job.target); renderer.render(flat, cam); renderer.getContext().flush(); }
    } else renderer.render(job.scene ?? flat, cam);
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
  function volume(size, fragment, uniforms) {
    const job = { fragment, uniforms, slices: size, target: new THREE.WebGL3DRenderTarget(size, size, size, { depthBuffer: false }) }, t = job.target.texture;
    t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter;
    made.push(job); draw(job);
    return t;
  }
  const drop = () => { for (const j of made) if (j.freed) j.target.dispose(); }, again = () => { made.forEach(draw); drop(); }; // a phone may drop everything on the card while the tab is away
  renderer.domElement.addEventListener("webglcontextrestored", again);
  return {
    shader: (size, fragment, { uniforms, strips, ...options } = {}) => add({ fragment, uniforms, strips }, size, options),
    scene: (size, scene, { empty = [0, 0, 0], ready, ...options } = {}) => add({ scene, empty, ready }, size, options),
    volume: (size, fragment, { uniforms } = {}) => volume(size, fragment, uniforms),
    free(...textures) { for (const j of made) if (textures.includes(j.target.texture)) j.freed = true; drop(); }, // it is painted again if it has to be
    dispose() { renderer.domElement.removeEventListener("webglcontextrestored", again); made.forEach((j) => j.target.dispose()); },
  };
}
