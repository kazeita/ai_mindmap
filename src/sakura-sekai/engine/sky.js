// The sky and the moon with its missing piece. What stands on the horizon is in valley.js.
import { beadPoints } from "./look.js";
import { mulberry } from "./grove.js";
import { SKY, createValley } from "./valley.js";

export function createSky(ctx) {
  const { THREE, scene, palette, look, art, events, quality, state } = ctx;
  ctx.paint = createPainter(ctx); // world.js and ground.js use it too
  const { color, num } = palette, { uniforms } = look;
  const own = {
    uTop: { value: color.skyTop }, uMid: { value: color.skyMid }, uLow: { value: color.skyLow }, uCity: { value: color.city },
    uNums: { value: new THREE.Vector4() }, // stars, city, moon size, share of the city's light that has risen
  };

  // ---------- dome ----------
  // Drawn after the trees, on the far plane: only the sky you can see costs anything.
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, ...(quality === "low" ? [24, 16] : [40, 24])), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...uniforms, ...own, uHeap: { value: heaps(ctx.paint, uniforms, quality === "low" ? 2048 : 4096) } }, defines: quality === "low" ? { LOW_LIGHT: "" } : {},
    vertexShader: "varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${SKY}
      varying vec3 vD; uniform sampler2D uHeap;
      float h31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
      vec3 stars(vec3 d, float n, float few) {
        vec3 p = d * n, id = floor(p); float s = h31(id);
        if (s < few) return vec3(0.0);
        vec3 at = id + 0.5 + (vec3(h31(id + 3.1), h31(id + 7.7), h31(id + 1.3)) - 0.5) * 0.6;
        float r = length(p - at), k = fract(s * 57.0), twinkle = 0.7 + 0.3 * sin(uTime * (1.0 + s * 3.0) + s * 90.0);
        return mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.86, 0.72), fract(s * 131.0)) * (smoothstep(0.11, 0.0, r) + 0.12 * smoothstep(0.34, 0.0, r) * step(0.8, k)) * twinkle * (0.3 + 2.4 * k * k);
      }
      vec4 n4(vec2 p) { return texture2D(uNoise, p); }
      void main() {
        vec3 d = normalize(vD), c = skyBase(d); float h = d.y, m = max(dot(d, uMoonDir), 0.0), turn = atan(d.x, -d.z), night = uNums.x;
        // Stars, and the river of them that crosses the sky.
        float high = smoothstep(0.03, 0.34, h) * (1.0 - 0.85 * smoothstep(0.90, 0.99, m));
        vec3 far = stars(d, 95.0, 0.955) + stars(d.zxy, 170.0, 0.93) * 0.45;
        float across = dot(d, vec3(0.50, 0.56, 0.66)), dust = n4(d.xz * 0.75 + d.y * 0.4).r, knots = n4(d.zx * 2.3 + 0.4).a;
        float river = exp(-across * across * 26.0) * (0.35 + 0.95 * dust) * (1.0 - 0.75 * exp(-pow((across + 0.03 + (dust - 0.5) * 0.16) * 15.0, 2.0)) * knots);
        far += mix(vec3(0.42, 0.36, 0.86), vec3(0.95, 0.70, 0.86), exp(-across * across * 120.0) * knots) * river * 0.36;
        #ifndef LOW_LIGHT
          far += stars(d.yzx, 300.0, 0.90) * river * 0.9;
        #endif
        c += far * high * night * (0.35 + 0.65 * smoothstep(-0.2, 0.5, h));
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
  const N = 512, bead = document.createElement("canvas");
  bead.width = bead.height = 128;
  const g = bead.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 128, 128);
  g.filter = "blur(1px)"; g.fillStyle = "#fff"; g.beginPath();
  g.translate(64, 64); g.rotate((art.bead.tilt * Math.PI) / 180);
  for (const [x, y] of beadPoints()) g.lineTo(x * 112, -y * 112);
  g.fill();
  const beadTex = new THREE.CanvasTexture(bead);
  const face = moonFace(THREE, quality === "low" ? 256 : N);
  const gap = { value: 1 }; // 1 while the piece is missing, 0 once the wolves have it back
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...uniforms, uDisc: { value: color.disc }, uFace: { value: face }, uBead: { value: beadTex }, uGap: gap, uNums: own.uNums, uHaze: { value: color.skyLow }, uNight: { value: color.skyTop } },
    // Placed straight on the screen, so a wide view never stretches it into an egg.
    vertexShader: /* glsl */ `
      uniform vec3 uMoonDir; uniform vec4 uNums; varying vec2 vP;
      void main() {
        vP = position.xy * 1.6;
        vec4 c = projectionMatrix * vec4(mat3(viewMatrix) * uMoonDir * 1800.0, 1.0);
        vec2 up = normalize(viewMatrix[1].xy + vec2(0.0, 1e-4));
        c.xy += vec2(up.y * vP.x + up.x * vP.y, -up.x * vP.x + up.y * vP.y) * tan(radians(uNums.z) * 0.5) * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * c.w;
        gl_Position = c;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uDisc, uHaze, uNight; uniform sampler2D uFace, uBead; uniform float uGap, uTime; varying vec2 vP;
      void main() {
        float r = length(vP), aa = fwidth(r);
        float in1 = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
        vec3 z = vec3(vP, sqrt(max(0.0, 1.0 - r * r)));
        float f = texture2D(uFace, vP * 0.5 + 0.5).r;
        vec3 c = uDisc * mix(0.30, 1.22, f) * (0.80 + 0.20 * z.z);
        c = mix(c, uHaze * 1.1, 0.26 * smoothstep(0.2, -1.0, vP.y));
        // The missing piece: night shows through, and its edge still burns.
        vec2 b = (vP - vec2(0.20, 0.10)) / 0.72 + 0.5;
        float hole = texture2D(uBead, b).r * uGap;
        float edge = smoothstep(0.12, 0.5, hole) - smoothstep(0.5, 0.92, hole);
        c = mix(c, uNight * 0.45, smoothstep(0.42, 0.58, hole));
        c += uDisc * edge * (1.5 + 0.4 * sin(uTime * 1.3));
        float halo = exp(-max(r - 1.0, 0.0) * 5.0) * 0.42 * (1.0 - smoothstep(1.1, 1.6, r)); // opacity must stay under 1: this buffer doesn't clamp it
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
        float closing = band(r, uCircle.x, 0.030 + 0.030 * fit), target = band(r, 1.03, 0.012 + 0.03 * fit) * 0.8;
        float burst = uCircle.z > 0.0 ? band(r, 1.0 + uCircle.z * 1.9, 0.10 * (1.0 - uCircle.z)) * (1.0 - uCircle.z) : 0.0;
        vec3 c = mix(vec3(1.0, 0.94, 0.98), uDisc * 2.4, max(fit, step(0.001, burst)));
        gl_FragColor = vec4(c, max(max(closing, target) * uCircle.y, burst));
      }`,
  }));
  ring.renderOrder = 999; ring.frustumCulled = false; ring.visible = false;
  scene.add(ring);

  createValley(ctx, own);

  // The wolf brings the piece home: the gap closes and the moon is whole.
  let whole = 0;
  events.on("stolen", () => { whole = 1e-4; });
  events.on("reset", () => { whole = 0; gap.value = 1; });

  return {
    gap, own,
    update(dt) {
      own.uNums.value.set(num.stars, num.cityPower, num.moonSize, num.lift);
      const r = state.ring;
      if (r) { circle.value.set(r.size, r.show, r.hit, r.match); ring.visible = r.show > 0.01 || r.hit > 0; }
      if (whole > 0) { whole += dt; gap.value = 1 - Math.min(1, Math.max(0, (whole - 2.6) / 1.4)); }
    },
    dispose() { face.dispose(); beadTex.dispose(); ctx.paint.dispose(); },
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

// Brightness of the moon's face: pale highlands, dark seas, craters with rays.
function moonFace(THREE, size) {
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d"), rnd = mulberry(77), S = size / 512;
  g.fillStyle = "#c9c9c9"; g.fillRect(0, 0, size, size);
  const blob = (x, y, r, a, dark) => {
    const k = g.createRadialGradient(x * S, y * S, 0, x * S, y * S, r * S);
    const v = dark ? 40 : 255;
    k.addColorStop(0, `rgba(${v},${v},${v},${a})`); k.addColorStop(0.6, `rgba(${v},${v},${v},${a * 0.75})`); k.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = k; g.beginPath(); g.arc(x * S, y * S, r * S, 0, 7); g.fill();
  };
  for (const [x, y, r] of [[170, 170, 80], [235, 150, 58], [300, 190, 62], [150, 260, 88], [215, 290, 60], [330, 250, 46], [372, 205, 34], [120, 330, 50], [290, 330, 40]])
    for (let i = 0; i < 9; i++) blob(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, r * (0.35 + rnd() * 0.5), 0.16, true);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 1.5 + 9 * rnd() ** 4;
    blob(x, y, r * 1.8, 0.2, false); blob(x + r * 0.25, y - r * 0.2, r, 0.24, true);
  }
  for (const [x, y, r] of [[250, 430, 11], [140, 215, 7], [345, 140, 6]]) {
    g.strokeStyle = "rgba(255,255,255,0.12)";
    for (let i = 0; i < 34; i++) { const a = rnd() * 6.28, l = r * (4 + rnd() * 12); g.lineWidth = (1 + rnd() * 2.5) * S; g.beginPath(); g.moveTo(x * S, y * S); g.lineTo((x + Math.cos(a) * l) * S, (y + Math.sin(a) * l) * S); g.stroke(); }
    blob(x, y, r * 2.2, 0.55, false); blob(x, y, r * 0.8, 0.35, true);
  }
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

// Paints textures once, at the start, on the graphics card: much quicker than
// pixel by pixel in here, and fine enough to look at from close by.
//   paint.shader(size, "void main(){ … vUv … }", { uniforms })   a pattern
//   paint.scene(size, scene, { empty: [r, g, b] })               a picture of real shapes, seen from +z, x and y 0..1
// Both return a texture. `empty` is the colour under transparent pixels, so edges don't go dark.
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
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(job.target);
    if (job.empty) { quad.material = cover("uniform vec3 e; void main(){ gl_FragColor = vec4(e, 0.0); }", { e: { value: new THREE.Vector3(...job.empty) } }); job.scene.add(quad); }
    else { quad.material = cover(job.fragment, job.uniforms); flat.add(quad); }
    renderer.render(job.scene ?? flat, cam);
    quad.material.dispose(); quad.removeFromParent();
    renderer.setRenderTarget(before);
  }
  function add(job, size, { height = size, repeat = false, sharp = 4 } = {}) {
    const wrap = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    job.target = new THREE.WebGLRenderTarget(size, height, {
      depthBuffer: !!job.scene, samples: job.scene ? 4 : 0, wrapS: wrap, wrapT: wrap,
      generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: sharp,
    });
    made.push(job);
    draw(job);
    return job.target.texture;
  }
  const again = () => made.forEach(draw); // a phone may drop everything on the card while the tab is away
  renderer.domElement.addEventListener("webglcontextrestored", again);
  return {
    shader: (size, fragment, { uniforms, ...options } = {}) => add({ fragment, uniforms }, size, options),
    scene: (size, scene, { empty = [0, 0, 0], ...options } = {}) => add({ scene, empty }, size, options),
    dispose() { renderer.domElement.removeEventListener("webglcontextrestored", again); made.forEach((j) => j.target.dispose()); },
  };
}
