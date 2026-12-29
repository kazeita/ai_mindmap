// The finish on the picture: the world is drawn in linear light to a large-range
// buffer, then bloom, light shafts from the moon, depth of field, a filmic curve
// and the colour grade turn it into what you see.
//   post.focus(distance, amount)   depth of field for story scenes; amount 0 turns it off
//   post.flash / post.fade         0..1, white over everything / black over everything
const WAVE = 3.6; // how fast the wave from a caught moon grows: 9 m after half a second, 55 m after one, the city after 1.7

export function createPost(ctx) {
  const { THREE, renderer, scene, camera, palette, shared, art, quality } = ctx;
  const { color, num } = palette, low = quality === "low";
  const half = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  const type = half ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const target = (opts = {}) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, ...opts });

  const main = target({ depthBuffer: true, samples: low ? 2 : 4 });
  main.depthTexture = new THREE.DepthTexture(4, 4);
  main.depthTexture.type = THREE.UnsignedIntType;
  const LEVELS = low ? 4 : 6;
  const down = Array.from({ length: LEVELS }, () => target()), up = Array.from({ length: LEVELS - 1 }, () => target());
  const shaft = target(), blur = low ? null : target(), nook = low ? null : target(), calm = low ? null : target(), mist = low || !half ? null : target({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), haze = low || !half ? null : target({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  // The last picture of the night before, see `freeze`.
  const before = target({ type: THREE.UnsignedByteType }), beforeAt = new THREE.Matrix4(), toWorld = new THREE.Matrix4(), front = new THREE.Vector4(0, 0, 0, -1);

  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null), flatScene = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  quad.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  quad.frustumCulled = false;
  flatScene.add(quad);
  const pass = (uniforms, fragment, defines = {}) => new THREE.ShaderMaterial({
    uniforms, defines, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `varying vec2 vUv;\n${fragment}`,
  });
  const T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() });

  const shrink = pass({ tex: T(), px: V2(), cut: { value: new THREE.Vector3() } }, /* glsl */ `
    uniform sampler2D tex; uniform vec2 px; uniform vec3 cut;
    vec3 s(vec2 o) { return min(texture2D(tex, vUv + o * px).rgb, vec3(24.0)); }
    void main() {
      vec3 c = s(vec2(0.0)) * 0.25 + (s(vec2(-1.0)) + s(vec2(1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0))) * 0.125
        + (s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0)) + s(vec2(0.0, 2.0)) + s(vec2(0.0, -2.0))) * 0.0625;
      if (cut.z > 0.0) { // first step only: keep what is brighter than paper
        float b = max(c.r, max(c.g, c.b)), k = clamp(b - cut.x + cut.y, 0.0, 2.0 * cut.y);
        c *= max(k * k / (4.0 * cut.y + 1e-4), b - cut.x) / max(b, 1e-4);
      }
      gl_FragColor = vec4(c, 1.0);
    }`);
  const grow = pass({ tex: T(), base: T(), px: V2(), mixUp: { value: 0.68 } }, /* glsl */ `
    uniform sampler2D tex, base; uniform vec2 px; uniform float mixUp;
    void main() {
      vec3 c = texture2D(tex, vUv).rgb * 4.0;
      c += (texture2D(tex, vUv + vec2(px.x, 0.0)).rgb + texture2D(tex, vUv - vec2(px.x, 0.0)).rgb + texture2D(tex, vUv + vec2(0.0, px.y)).rgb + texture2D(tex, vUv - vec2(0.0, px.y)).rgb) * 2.0;
      c += texture2D(tex, vUv + px).rgb + texture2D(tex, vUv - px).rgb + texture2D(tex, vUv + vec2(px.x, -px.y)).rgb + texture2D(tex, vUv + vec2(-px.x, px.y)).rgb;
      gl_FragColor = vec4(texture2D(base, vUv).rgb + c / 16.0 * mixUp, 1.0);
    }`);
  const rays = pass({ tex: T(), depth: T(), at: { value: new THREE.Vector4() }, wide: { value: 1 } }, /* glsl */ `
    uniform sampler2D tex, depth; uniform vec4 at; uniform float wide; // where the moon is, strength, its radius
    float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
    void main() {
      vec2 d = (at.xy - vUv) / float(STEPS) * 0.92, p = vUv + d * hash(gl_FragCoord.xy);
      vec3 c = vec3(0.0); float w = 1.0;
      for (int i = 0; i < STEPS; i++) { c += min(texture2D(tex, p).rgb, vec3(3.0)) * w * step(0.99999, texture2D(depth, p).r); w *= DECAY; p += d; } // only open sky shines, not lanterns
      float off = length((vUv - at.xy) * vec2(wide, 1.0)) / at.w; // never burn out the moon's own face
      gl_FragColor = vec4(c / float(STEPS) * at.z * smoothstep(0.7, 2.6, off), 1.0);
    }`, { STEPS: low ? 14 : 28, DECAY: low ? "0.9" : "0.95" });
  // Soft shade where things meet, at half the sharpness of the picture.
  const back = new THREE.Matrix4();
  const meet = nook && pass({ depth: T(), back: { value: back }, eye: { value: camera.position }, shape: { value: new THREE.Vector4() } }, /* glsl */ `
    uniform highp sampler2D depth; uniform mat4 back; uniform vec3 eye; uniform vec4 shape; // size of a pixel, how large a metre is one metre away, width / height
    vec3 at(vec2 uv) { vec4 w = back * vec4(vec3(uv, texture2D(depth, uv).r) * 2.0 - 1.0, 1.0); return w.xyz / w.w; }
    void main() {
      vec3 P = at(vUv); float far = length(P - eye), shade = 0.0;
      if (far < 70.0) {
        // Sixteen starting points in a fixed pattern: settle averages just as many, so no noise is left.
        ivec2 c = ivec2(gl_FragCoord.xy) & 3; float n = (float((((c.x ^ c.y) & 1) << 3) | ((c.y & 1) << 2) | (((c.x ^ c.y) & 2)) | ((c.y & 2) >> 1)) + 0.5) / 16.0;
        vec2 e = shape.xy; vec3 l = P - at(vUv - vec2(e.x, 0.0)), r = at(vUv + vec2(e.x, 0.0)) - P, b = P - at(vUv - vec2(0.0, e.y)), t = at(vUv + vec2(0.0, e.y)) - P;
        vec3 N = normalize(cross(dot(l, l) < dot(r, r) ? l : r, dot(b, b) < dot(t, t) ? b : t));
        float R = min(shape.z * 0.62 / far, 0.16);
        for (int i = 0; i < SHADE; i++) {
          float a = (n + float(i)) * 2.39996 * 1.7, q = (float(i) + 0.4 + 0.5 * n) / float(SHADE); vec3 v = at(vUv + vec2(cos(a) / shape.w, sin(a)) * R * q) - P; float d = dot(v, v);
          shade += max(dot(v, N) / sqrt(d + 1e-4) - 0.12, 0.0) * smoothstep(0.62, 0.0, d);
        }
      }
      gl_FragColor = vec4(shade / float(SHADE), 0.0, 0.0, 1.0);
    }`, { SHADE: quality === "high" ? 10 : 6 });
  const settle = nook && pass({ tex: { value: nook.texture }, px: V2() }, "uniform sampler2D tex; uniform vec2 px; void main(){ vec2 m = vUv - px * 0.5; gl_FragColor = (texture2D(tex, m - px) + texture2D(tex, m + px) + texture2D(tex, m + vec2(px.x, -px.y)) + texture2D(tex, m + vec2(-px.x, px.y))) * 0.25; }");
  // Moonlight in the air. A line is followed from the eye into the picture; at every step the printed shadow of the trees
  // says whether the moon gets there, and drifting mist says how much there is to light up. alpha: how far it could go.
  const air = mist && pass({ ...ctx.look.uniforms, depth: T(), back: { value: back }, eye: { value: camera.position }, ahead: { value: new THREE.Vector3() } }, /* glsl */ `
    uniform highp sampler2D depth; uniform mat4 back; uniform vec3 eye, ahead; uniform highp sampler3D uBillow; ${ctx.look.glsl.pars}
    void main() {
      vec4 w = back * vec4(vec3(vUv, texture2D(depth, vUv).r) * 2.0 - 1.0, 1.0); vec3 V = w.xyz / w.w - eye; float far = length(V); V /= far;
      ivec2 c = ivec2(gl_FragCoord.xy) & 3; float n = (float((((c.x ^ c.y) & 1) << 3) | ((c.y & 1) << 2) | (((c.x ^ c.y) & 2)) | ((c.y & 2) >> 1)) + 0.5) / 16.0;
      float m = max(dot(V, uMoonDir), 0.0), end = min(far, 58.0), was = 0.6, lit = 0.0, veil = 0.0;
      for (int i = 0; i < MARCH; i++) { // short steps close by, long ones far off
        float t = (float(i) + n) / float(MARCH), at = 0.6 + (end - 0.6) * t * (0.35 + 0.65 * t), len = max(at - was, 0.0); was = at; vec3 p = eye + V * at;
        float grove = smoothstep(46.0, 30.0, length(p.xz)), puff = texture(uBillow, p * vec3(0.055, 0.09, 0.055) + vec3(uTime * 0.006, 0.0, uTime * 0.004)).b;
        float gap = printedOnce(p), shade = moonLeft(p);
        // Only what falls through a gap under the crowns shows as a shaft. In the open there is nothing dark to show it.
        lit += len * grove * gap * smoothstep(0.92, 0.45, shade) * (0.35 + 1.3 * smoothstep(0.30, 0.65, puff)) * smoothstep(1.0, 5.0, at);
        veil += len * exp(-max(p.y, 0.0) * 2.1) * smoothstep(0.42, 0.72, puff) * smoothstep(5.0, 16.0, at) * (0.35 + 0.65 * gap); // mist that lies on the water
      }
      vec3 c1 = uMoon * uMoonPower * lit * (0.0040 + 0.017 * pow(m, 3.0)) + mix(uMist, uMoon, 0.4) * veil * (0.0022 + 0.006 * pow(m, 4.0));
      gl_FragColor = vec4(min(c1, vec3(0.45)), dot(V, ahead) * far);
    }`, { MARCH: quality === "high" ? 22 : 14, LOW_LIGHT: "" });
  // Sixteen neighbours make one smooth value, but only those that lie as deep, or light would leak over every edge.
  const still = mist && pass({ tex: { value: mist.texture } }, /* glsl */ `
    uniform sampler2D tex; void main() { ivec2 at = ivec2(gl_FragCoord.xy), most = textureSize(tex, 0) - 1; float z = texelFetch(tex, at, 0).a, sum = 0.0; vec3 c = vec3(0.0);
      for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec4 v = texelFetch(tex, clamp(at + ivec2(i, j), ivec2(0), most), 0); float w = 1e-3 + exp(-abs(v.a - z) / (0.06 * z + 0.05)); c += v.rgb * w; sum += w; }
      gl_FragColor = vec4(c / sum, z); }`);
  const lens = blur && pass({ tex: T(), depth: T(), px: V2(), focus: { value: new THREE.Vector4() } }, /* glsl */ `
    uniform sampler2D tex, depth; uniform vec2 px; uniform vec4 focus; // distance, amount, near, far
    float away(vec2 uv) { float z = texture2D(depth, uv).r * 2.0 - 1.0; return 2.0 * focus.z * focus.w / (focus.w + focus.z - z * (focus.w - focus.z)); }
    float size(vec2 uv) { float d = away(uv); return clamp(abs(d - focus.x) / max(d, 0.1) * focus.y, 0.0, 1.0) * 9.0; }
    void main() {
      float here = size(vUv); vec3 c = texture2D(tex, vUv).rgb; float sum = 1.0;
      for (int i = 1; i < 34; i++) {
        float r = sqrt(float(i) / 33.0) * here, a = float(i) * 2.39996;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * r * px; float w = clamp(size(uv) - r + 1.5, 0.0, 1.0);
        c += min(texture2D(tex, uv).rgb, vec3(12.0)) * w; sum += w;
      }
      gl_FragColor = vec4(c / sum, 1.0);
    }`);
  const finish = pass({
    tex: T(), bloomTex: T(), shaftTex: T(), depth: T(), range: V2(), size: V2(), time: shared.uTime,
    grade: { value: new THREE.Vector4() },  // exposure, contrast, saturation, bloom
    tint: { value: color.shadowTint }, moon: { value: color.moon }, trim: { value: new THREE.Vector4() }, // vignette, grain, flash, fade
    meetTex: T(), airTex: T(), meetPx: V2(), before: { value: before.texture }, beforeAt: { value: beforeAt }, toWorld: { value: toWorld }, front: { value: front }, eye: { value: camera.position }, moonDir: shared.uMoonDir, disc: { value: color.disc },
    her: shared.uGirl, herBox: { value: new THREE.Vector4() }, edge: { value: new THREE.Vector4() },
  }, /* glsl */ `
    #ifdef MEET
      uniform sampler2D meetTex, airTex; uniform vec2 meetPx;
    #endif
    uniform sampler2D before; uniform mat4 beforeAt, toWorld; uniform vec4 front; uniform vec3 eye, moonDir, disc, her; uniform vec4 herBox, edge; // where she is on the screen; the way to the moon on the screen, how wide her bright edge is one metre away, its strength
    uniform sampler2D tex, bloomTex, shaftTex, depth; uniform vec2 size, range; uniform float time; uniform vec4 grade, trim; uniform vec3 tint, moon;
    float grain(vec2 p) { uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u); return float((q.x ^ q.y) * 1597334673u) / 4294967295.0; }
    // Uchimura's curve: keeps pinks pink where the usual film curve turns them grey.
    vec3 film(vec3 x) {
      const float P = 1.0, m = 0.24, l = 0.42, c = 1.28;
      const float S0 = m + (P - m) * l;
      vec3 toe = m * pow(max(x, vec3(0.0)) / m, vec3(c)), top = P - (P - S0) * exp(-(x - S0) / (P - S0));
      vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(S0, x);
      return toe * w0 + x * (1.0 - w0 - w2) + top * w2;
    }
    float away(vec2 uv) { float z = texture2D(depth, uv).r * 2.0 - 1.0; return 2.0 * range.x * range.y / (range.y + range.x - z * (range.y - range.x)); }
    #ifdef MEET
      // The light in the air is worked out for fewer points than the picture has: take the ones that lie as deep as this one.
      vec3 inAir(float z) {
        ivec2 most = textureSize(airTex, 0) - 1; vec2 at = vUv * vec2(most + 1) - 0.5, f = fract(at); ivec2 o = ivec2(floor(at)); vec3 c = vec3(0.0); float sum = 0.0;
        for (int i = 0; i < 4; i++) { ivec2 k = ivec2(i & 1, i >> 1); vec4 v = texelFetch(airTex, clamp(o + k, ivec2(0), most), 0); float w = (k.x == 1 ? f.x : 1.0 - f.x) * (k.y == 1 ? f.y : 1.0 - f.y) * exp(-abs(v.a - z) / (0.08 * z + 0.05)) + 1e-4; c += v.rgb * w; sum += w; }
        return c / sum;
      }
    #endif
    void main() {
      vec3 c = texture2D(tex, vUv).rgb;
      // A caught moon: how long ago the wave of light passed this place (below 0: not yet), and what was here before.
      float since = 9.0, old = 0.0; vec2 was = vUv;
      if (front.w >= 0.0) {
        float z = texture2D(depth, vUv).r; vec4 w = toWorld * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); vec3 p = w.xyz / w.w, D = normalize(p - eye);
        #ifdef CALM
          old = 1.0 - smoothstep(0.0, 1.4, front.w);
        #else
          // Over land and water it runs out from her, in the sky from the moon.
          float turn = atan(D.x, -D.z);
          since = z > 0.99999 ? front.w - 0.22 - acos(clamp(dot(D, moonDir), -1.0, 1.0)) * 1.15 + 0.006 * sin(turn * 9.0 + D.y * 13.0) : front.w - log(max(length(p - front.xyz), 1.5) / 1.5) / ${WAVE};
          old = smoothstep(0.012, -0.012, since);
        #endif
        vec4 o = beforeAt * vec4(p, 1.0); was = o.xy / o.w * 0.5 + 0.5; vec2 e = min(was, 1.0 - was); old *= smoothstep(-0.07, -0.03, min(e.x, e.y)); // the camera moves a little: past its edge the old picture goes on for a few pixels
        c *= 1.0 + 1.1 * exp(-max(since, 0.0) * 5.0); // still wet with light
      }
      #if TAPS > 0
        // A soft cool shade behind everything that stands in front of something else: it lifts the near off the far.
        float here = away(vUv), behind = 0.0;
        if (here < 500.0) { // never on the sky or the moon
          for (int i = 0; i < TAPS; i++) {
            float a = float(i) * 2.39996 + 0.6, r = (0.35 + 0.65 * float(i) / float(TAPS)) * 0.017;
            behind += smoothstep(0.10, 0.55, (here - away(vUv + vec2(cos(a) * size.y / size.x, sin(a)) * r)) / here);
          }
          c *= mix(vec3(1.0), vec3(0.50, 0.56, 0.74), behind / float(TAPS) * 0.8);
        }
      #endif
      #ifdef MEET
        c *= mix(vec3(1.0), vec3(0.34, 0.26, 0.46), min(texture2D(meetTex, vUv + meetPx * 0.5).r * 1.5, 0.85));
        c += inAir(away(vUv));
      #endif
      // Moonlight along her outline: wherever the world right behind her edge is far away. It is as wide close up as from
      // the next tree, so she stands out from any distance.
      if (all(greaterThan(vUv, herBox.xy)) && all(lessThan(vUv, herBox.zw))) {
        float z = texture2D(depth, vUv).r, d = away(vUv); vec4 w = toWorld * vec4(vec3(vUv, z) * 2.0 - 1.0, 1.0); vec3 p = w.xyz / w.w - her;
        if (p.y > 0.03 && p.y < 1.8 && dot(p.xz, p.xz) < 0.36) {
          vec2 e = vec2(size.y / size.x, 1.0) * clamp(edge.z / d, 1.2 / size.y, 4.0 / size.y); float line = 0.0;
          for (int i = 0; i < 8; i++) { // from each side, strongest from where the moonlight comes; the second look, half as far, makes it fade inward
            float a = float(i) * 0.785398; vec2 q = vec2(cos(a), sin(a));
            line = max(line, (0.4 * smoothstep(0.30, 0.55, away(vUv + q * e) - d) + 0.6 * smoothstep(0.30, 0.55, away(vUv + q * e * 0.45) - d)) * (0.16 + 0.84 * max(dot(q, edge.xy), 0.0)));
          }
          c += (moon * 0.45 + c * 2.0) * line * edge.w;
        }
      }
      c += texture2D(bloomTex, vUv).rgb * grade.w * 0.25 + texture2D(shaftTex, vUv).rgb * moon;
      c = film(c * grade.x);
      float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(mix(vec3(y), c, grade.z), 0.0);
      c = pow(c / 0.4, vec3(grade.y)) * 0.4;
      c += tint * 0.09 * pow(1.0 - clamp(y, 0.0, 1.0), 6.0);
      // Cool and warm pulled apart: hazy violet turns to blue, lamplight and city stay gold, shadows sink.
      // Strong pure colours (her hair, the cord) are left alone.
      float top = max(c.r, max(c.g, c.b)), pure = 1.0 - min(c.r, min(c.g, c.b)) / max(top, 1e-4), cool = smoothstep(-0.12, 0.10, (c.b - c.r) / max(top, 0.05)) * (1.0 - smoothstep(0.62, 0.86, pure));
      c.r *= 1.0 - 0.06 * cool; // more than this turns the blossom blue
      c.b *= 1.0 + 0.04 * cool;
      c *= mix(vec3(0.90, 0.97, 1.08), vec3(1.03, 1.005, 0.96), smoothstep(0.03, 0.55, y));
      vec2 q = vUv - 0.5; q.x *= min(size.x / size.y, 1.4);
      c *= 1.0 - trim.x * smoothstep(0.25, 0.95, length(q) * 1.25);
      c = mix(mix(c, vec3(1.0, 0.97, 0.93), trim.z), vec3(0.01, 0.01, 0.03), trim.w);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c = mix(c, smoothstep(0.0, 1.0, c), 0.30); // deeper shadows, clean lights
      if (front.w >= 0.0) {
        c = mix(c, texture2D(before, was).rgb, old);
        float crest = since > 0.0 ? exp(-since * 11.0) : exp(since * 26.0), glow = since > 0.0 ? exp(-since * 4.0) * 0.20 : exp(since * 6.0) * 0.26;
        c = 1.0 - (1.0 - c) * (1.0 - clamp(sqrt(disc) * (crest * 0.80 + glow) * smoothstep(3.4, 2.2, front.w), 0.0, 1.0));
      }
      float g = grain(gl_FragCoord.xy + floor(fract(time * 0.37) * 640.0) * vec2(7.0, 13.0)) - 0.5;
      gl_FragColor = vec4(c + g * trim.y, 1.0);
    }`, { ...(nook && { MEET: "" }), TAPS: quality === "high" ? 9 : low ? 0 : 5, ...(ctx.reducedMotion && { CALM: "" }) });

  const draw = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };
  const moonAt = new THREE.Vector3(), moonTo = new THREE.Vector3(), look = new THREE.Vector3();
  let focus = 0, focusAt = 10;
  const post = {
    flash: 0, fade: 0,
    edge: 1, // how strong the bright line around her is, on the side of the moon
    focus(distance, amount = 1) { focusAt = distance; focus = amount; },
    resize(w, h, ratio) {
      const W = Math.max(2, Math.round(w * ratio)), H = Math.max(2, Math.round(h * ratio));
      main.setSize(W, H);
      finish.uniforms.size.value.set(W, H);
      down.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
      up.forEach((t, i) => t.setSize(down[i].width, down[i].height));
      shaft.setSize(Math.max(2, W >> 2), Math.max(2, H >> 2));
      blur?.setSize(W, H); for (const t of [nook, calm]) t?.setSize(Math.max(2, W >> 1), Math.max(2, H >> 1)); for (const t of [mist, haze]) t?.setSize(Math.max(2, Math.round(W / 3)), Math.max(2, Math.round(H / 3))); before.setSize(W, H); front.w = -1;
    },
    // Keeps the picture that is on screen now; from here on the new night spreads over it.
    freeze(x, y, z) {
      const f = finish.uniforms; f.before.value = null; draw(finish, before); f.before.value = before.texture; renderer.setRenderTarget(null);
      beforeAt.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      front.set(x, y, z, 0);
    },
    update(dt) {
      if (front.w >= 0 && (front.w += dt) > 3.4) front.w = -1;
      const far = front.w < 0 || ctx.reducedMotion ? -1 : 1.5 * Math.exp(WAVE * front.w);
      shared.uWave.value.set(front.x, front.y, front.z, far < 900 ? far : -1);
    },
    // Compiles every shader ahead of time, for the buffer they will draw to.
    async warm() {
      renderer.setRenderTarget(main);
      const done = renderer.compileAsync(scene, camera);
      renderer.setRenderTarget(null);
      await done;
    },
    render() {
      const auto = renderer.autoClear;
      renderer.setRenderTarget(main);
      renderer.autoClear = true;
      renderer.render(scene, camera);
      renderer.autoClear = false;
      let picture = main.texture;
      if (lens && focus > 0.01) {
        const u = lens.uniforms;
        u.tex.value = main.texture; u.depth.value = main.depthTexture; u.px.value.set(1 / main.height * (main.height / main.width), 1 / main.height).multiplyScalar(main.height / 900);
        u.focus.value.set(focusAt, focus, camera.near, camera.far);
        draw(lens, blur);
        picture = blur.texture;
      }
      const { threshold, knee } = art.finish;
      for (let i = 0; i < LEVELS; i++) {
        const src = i ? down[i - 1] : { texture: picture, width: main.width, height: main.height };
        shrink.uniforms.tex.value = src.texture; shrink.uniforms.px.value.set(1 / src.width, 1 / src.height);
        shrink.uniforms.cut.value.set(threshold, knee, i ? 0 : 1);
        draw(shrink, down[i]);
      }
      for (let i = LEVELS - 2; i >= 0; i--) {
        const src = i === LEVELS - 2 ? down[LEVELS - 1] : up[i + 1];
        grow.uniforms.tex.value = src.texture; grow.uniforms.base.value = down[i].texture; grow.uniforms.px.value.set(1 / src.width, 1 / src.height);
        draw(grow, up[i]);
      }
      // Shafts only when the moon is in front of us.
      moonAt.copy(camera.position).addScaledVector(shared.uMoonDir.value, 100).project(camera);
      camera.getWorldDirection(look);
      const facing = Math.max(0, look.dot(shared.uMoonDir.value));
      const near = Math.max(0, 1 - Math.max(Math.abs(moonAt.x), Math.abs(moonAt.y)) * 0.45);
      rays.uniforms.tex.value = down[1].texture; rays.uniforms.depth.value = main.depthTexture;
      rays.uniforms.at.value.set(moonAt.x * 0.5 + 0.5, moonAt.y * 0.5 + 0.5, num.shafts * facing ** 2 * near, Math.tan((ctx.sky.moonSize() * Math.PI) / 360) * camera.projectionMatrix.elements[5] * 0.5);
      rays.uniforms.wide.value = camera.aspect;
      draw(rays, shaft);

      const f = finish.uniforms;
      toWorld.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (nook) {
        const u = meet.uniforms; back.copy(toWorld).invert(); u.depth.value = main.depthTexture;
        u.shape.value.set(1 / nook.width, 1 / nook.height, camera.projectionMatrix.elements[5] * 0.5, camera.aspect);
        draw(meet, nook); settle.uniforms.px.value.set(1 / nook.width, 1 / nook.height); draw(settle, calm); f.meetTex.value = calm.texture; f.meetPx.value.set(1 / nook.width, 1 / nook.height);
      }
      if (air) {
        camera.getWorldDirection(air.uniforms.ahead.value); air.uniforms.depth.value = main.depthTexture;
        draw(air, mist); draw(still, haze); f.airTex.value = haze.texture;
      }
      toWorld.invert();
      f.tex.value = picture; f.bloomTex.value = up[0].texture; f.shaftTex.value = shaft.texture; f.depth.value = main.depthTexture; f.range.value.set(camera.near, camera.far);
      f.grade.value.set(num.exposure, num.contrast, num.saturation, num.bloom);
      // Her place on the screen, and which way the moonlight comes from there.
      const g = shared.uGirl.value, box = f.herBox.value.set(9, 9, -9, -9);
      for (let i = 0; i < 8; i++) {
        moonAt.set(g.x + (i & 1 ? 0.62 : -0.62), g.y + (i & 2 ? 1.8 : 0), g.z + (i & 4 ? 0.62 : -0.62)).applyMatrix4(camera.matrixWorldInverse); if (moonAt.z > -camera.near) { box.set(0, 0, 1, 1); break; }
        moonAt.applyMatrix4(camera.projectionMatrix); box.x = Math.min(box.x, moonAt.x * 0.5 + 0.5); box.y = Math.min(box.y, moonAt.y * 0.5 + 0.5); box.z = Math.max(box.z, moonAt.x * 0.5 + 0.5); box.w = Math.max(box.w, moonAt.y * 0.5 + 0.5);
      }
      moonAt.copy(ctx.look.uniforms.uKeyDir.value).transformDirection(camera.matrixWorldInverse); // x right, y up, z toward us
      const flat = Math.hypot(moonAt.x, moonAt.y) || 1, close = Math.min(1, Math.max(0, (camera.position.distanceTo(moonTo.set(g.x, g.y + 1, g.z)) - 1.0) / 2.0)); // face to face it would look like a cut-out
      f.edge.value.set(moonAt.x / flat, moonAt.y / flat, 0.010 * camera.projectionMatrix.elements[5] * 0.5, post.edge * num.moonPower * (0.05 + 0.60 * Math.max(0, -moonAt.z)) * close * close * (3 - 2 * close));
      f.trim.value.set(art.finish.vignette, art.finish.grain, ctx.reducedMotion ? 0 : post.flash, post.fade);
      draw(finish, null);
      renderer.autoClear = auto;
    },
    dispose() {
      [main, before, shaft, blur, nook, calm, mist, haze, ...down, ...up].forEach((t) => t?.dispose());
      main.depthTexture.dispose();
      [shrink, grow, rays, meet, settle, air, still, lens, finish].forEach((m) => m?.dispose());
      quad.geometry.dispose();
    },
  };
  return post;
}
