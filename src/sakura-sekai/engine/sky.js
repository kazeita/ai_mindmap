// The sky, the moon with its missing piece, the mountains and the city below.
import { beadPoints } from "./look.js";
import { mulberry } from "./grove.js";

export function createSky(ctx) {
  const { THREE, scene, palette, look, art, events, quality, state } = ctx;
  ctx.paint = createPainter(ctx); // world.js, city.js and props.js use it too
  const { color, num } = palette, { uniforms } = look;
  const own = {
    uTop: { value: color.skyTop }, uMid: { value: color.skyMid }, uLow: { value: color.skyLow }, uCity: { value: color.city },
    uNums: { value: new THREE.Vector4() }, // stars, city, moon size, unused
  };

  // ---------- dome ----------
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { ...uniforms, ...own },
    vertexShader: "varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uTop, uMid, uLow, uCity; uniform vec4 uNums; varying vec3 vD;
      float h31(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
      float stars(vec3 d, float n) {
        vec3 p = d * n, id = floor(p); float s = h31(id);
        vec3 at = id + 0.5 + (vec3(h31(id + 3.1), h31(id + 7.7), h31(id + 1.3)) - 0.5) * 0.6;
        float r = length(p - at), twinkle = 0.7 + 0.3 * sin(uTime * (1.0 + s * 3.0) + s * 90.0);
        return step(0.955, s) * smoothstep(0.11, 0.0, r) * twinkle * (0.4 + 2.2 * fract(s * 57.0));
      }
      void main() {
        vec3 d = normalize(vD); float h = d.y;
        vec3 c = mix(uLow, uMid, smoothstep(-0.02, 0.24, h)); c = mix(c, uTop, smoothstep(0.16, 0.72, h));
        c *= 0.62;
        float m = max(dot(d, uMoonDir), 0.0);
        c += uMoon * (0.10 * pow(m, 5.0) + 0.30 * pow(m, 60.0));
        float veil = smoothstep(0.02, 0.35, h);
        float milky = texture2D(uNoise, d.xy * 0.9 + 0.2).r * smoothstep(0.42, 0.0, abs(dot(d, normalize(vec3(0.75, 0.42, 0.5)))));
        c += (vec3(0.50, 0.52, 0.90) * milky * milky * 0.5 + stars(d, 130.0) + stars(d, 70.0) * 1.4) * uNums.x * veil * (1.0 - 0.8 * pow(m, 12.0));
        // Long clouds, lit from behind by the moon.
        vec2 q = d.xz / (h + 0.16) * 0.11;
        float n = texture2D(uNoise, q + uTime * 0.0006).r * 0.62 + texture2D(uNoise, q * 2.7 - uTime * 0.0011).r * 0.28 + texture2D(uNoise, q * 7.3).g * 0.10;
        float cloud = smoothstep(0.50, 0.78, n) * smoothstep(0.01, 0.12, h) * (1.0 - smoothstep(0.45, 0.8, h));
        float rim = smoothstep(0.50, 0.60, n) - smoothstep(0.60, 0.78, n);
        vec3 lit = mix(uMid * 0.55, uLow * 0.75, 0.5) + uMoon * (0.10 + 0.9 * pow(m, 9.0)) * (0.35 + rim);
        c = mix(c, lit, cloud * 0.72);
        // The city's light on the haze.
        float toward = smoothstep(-0.35, 0.9, -d.z);
        c += uCity * uNums.y * (0.42 * exp(-abs(h + 0.02) * 16.0) + 0.16 * exp(-abs(h) * 5.0)) * (0.25 + 0.75 * toward);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  dome.renderOrder = -10; dome.frustumCulled = false;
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

  // ---------- mountains and city ----------
  const rnd = mulberry(31);
  const ridge = (z, base, height, tone, seed) => {
    const pts = [], w = 1500, r = mulberry(seed), ph = [r() * 6, r() * 6, r() * 6];
    const shape = new THREE.Shape();
    shape.moveTo(-w, base - 300);
    for (let x = -w; x <= w; x += 12) {
      const y = base + height * (0.5 + 0.28 * Math.sin(x * 0.0041 + ph[0]) + 0.16 * Math.sin(x * 0.0103 + ph[1]) + 0.07 * Math.sin(x * 0.031 + ph[2]) + 0.03 * Math.sin(x * 0.09 + ph[0] * 3));
      pts.push(y); shape.lineTo(x, y);
    }
    shape.lineTo(w, base - 300);
    const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.ShaderMaterial({
      uniforms: { ...uniforms, ...own, uTone: { value: tone } }, depthWrite: true,
      vertexShader: "varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position,1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW,1.0); }",
      fragmentShader: `uniform vec3 uMid, uLow, uCity; uniform vec4 uNums; uniform float uTone; varying vec3 vW;
        void main(){ float up = smoothstep(-60.0, 160.0, vW.y); vec3 c = mix(uLow * 0.62 + uCity * uNums.y * 0.25, uMid * 0.42, up * 0.75 + 0.1); gl_FragColor = vec4(mix(c, uMid * 0.18, uTone), 1.0); }`,
    }));
    mesh.position.z = z;
    scene.add(mesh);
    return mesh;
  };
  ridge(-1500, -40, 230, 0.12, 5);
  ridge(-1250, -60, 150, 0.4, 9);

  // Thousands of windows: boxes in the valley, lit in the shader.
  const COUNT = { low: 420, mid: 800, high: 1300 }[quality];
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const city = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...own },
    vertexShader: /* glsl */ `
      varying vec3 vP, vNn, vW, vS; varying float vId;
      void main() {
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vP = position * vS; vNn = normal; vId = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071);
        vW = (instanceMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uMid, uLow, uCity, uTop; uniform vec4 uNums; uniform float uTime;
      varying vec3 vP, vNn, vW, vS; varying float vId;
      float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        float far = smoothstep(420.0, 1250.0, length(vW.xz)), up = clamp((vW.y + 75.0) / 130.0, 0.0, 1.0);
        vec3 wall = mix(uTop * 0.5, uMid * 0.30, 0.5);
        float side = abs(vNn.x) > 0.5 ? vP.z : vP.x;
        vec2 cellSize = vec2(3.2, 4.0), q = vec2(side, vP.y) / cellSize, id = floor(q), f = fract(q);
        float px = max(fwidth(q.x), fwidth(q.y));
        float on = step(0.52, h(id + vId * 91.0));
        float pane = smoothstep(0.12, 0.2, f.x) * smoothstep(0.88, 0.8, f.x) * smoothstep(0.2, 0.3, f.y) * smoothstep(0.85, 0.75, f.y);
        float tone = h(id * 1.7 + vId * 13.0);
        vec3 warm = mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.86, 0.66), tone), cool = vec3(0.55, 0.8, 1.0);
        vec3 win = mix(warm, cool, step(0.86, tone)) * (0.6 + 1.6 * tone);
        float lit = mix(on * pane, 0.20, smoothstep(0.35, 1.1, px)) * (1.0 - abs(vNn.y));
        vec3 c = wall + win * lit * 1.5 * uNums.y;
        // Signs: a few buildings wear a strip of neon.
        float sign = step(0.80, vId) * step(abs(vNn.y), 0.5) * smoothstep(0.10, 0.06, abs(fract(side / vS.x) - 0.12)) * step(vS.y * 0.25, vP.y) * step(vP.y, vS.y * 0.92);
        c += mix(vec3(1.0, 0.22, 0.5), vec3(0.2, 0.85, 1.0), step(0.9, vId)) * sign * 2.6;
        // Red lamps on the tallest roofs.
        float roof = smoothstep(vS.y - 2.5, vS.y - 1.0, vP.y) * step(70.0, vS.y) * step(0.45, fract(uTime * 0.32 + vId * 5.0));
        c += vec3(1.0, 0.1, 0.08) * roof * 1.6;
        vec3 haze = mix(uLow * 0.6 + uCity * uNums.y * 0.34, uMid * 0.5, up);
        gl_FragColor = vec4(mix(c, haze, clamp(far * 0.62 + (1.0 - up) * 0.30, 0.0, 0.92)), 1.0);
      }`,
  }), COUNT);
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < COUNT; i++) {
    const a = -Math.PI / 2 + (rnd() - 0.5) * 2.5, d = 430 + 760 * Math.sqrt(rnd());
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    // Tall in two downtowns, low everywhere else.
    const down1 = Math.exp(-((x + 190) ** 2 + (z + 760) ** 2) / 32000), down2 = Math.exp(-((x - 330) ** 2 + (z + 690) ** 2) / 20000);
    const tall = 9 + 16 * rnd() + (down1 * 120 + down2 * 88) * (0.35 + 0.65 * rnd());
    city.setMatrixAt(i, m4.compose(pos.set(x, -78, z), q.setFromAxisAngle(Y, Math.floor(rnd() * 3) * 0.26), s.set(10 + 18 * rnd(), tall, 10 + 18 * rnd())));
  }
  city.frustumCulled = false;
  scene.add(city);

  // The wolf brings the piece home: the gap closes and the moon is whole.
  let whole = 0;
  events.on("stolen", () => { whole = 1e-4; });
  events.on("reset", () => { whole = 0; gap.value = 1; });

  return {
    gap,
    update(dt) {
      own.uNums.value.set(num.stars, num.cityPower, num.moonSize, 0);
      const r = state.ring;
      if (r) { circle.value.set(r.size, r.show, r.hit, r.match); ring.visible = r.show > 0.01 || r.hit > 0; }
      if (whole > 0) { whole += dt; gap.value = 1 - Math.min(1, Math.max(0, (whole - 2.6) / 1.4)); }
    },
    dispose() { face.dispose(); beadTex.dispose(); ctx.paint.dispose(); },
  };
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
