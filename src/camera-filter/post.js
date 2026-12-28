// Filters a video, full screen: camera picture -> linear light -> bloom -> grade -> screen.
// The bloom steps, the filmic curve and the grade come from sakura-sekai/engine/post.js. What that
// file does with depth (light shafts, soft shade, focus, outlines) is left out: a camera gives no depth.
import * as THREE from "three";

const LEVELS = 5;

export function createPost(canvas, video) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: "high-performance" });
  renderer.autoClear = false;
  const half = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  const target = () => new THREE.WebGLRenderTarget(4, 4, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const main = target(), down = Array.from({ length: LEVELS }, target), up = Array.from({ length: LEVELS - 1 }, target);
  const feed = new THREE.VideoTexture(video); // stays as the camera made it; `intake` turns it into linear light
  feed.generateMipmaps = false;

  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null);
  quad.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  quad.frustumCulled = false;
  scene.add(quad);
  const pass = (uniforms, fragment) => new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `varying vec2 vUv;\n${fragment}`,
  });
  const T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() }), V3 = () => ({ value: new THREE.Vector3() }), V4 = () => ({ value: new THREE.Vector4() });

  // Fills the screen like `object-fit: cover`; a negative x mirrors the picture.
  const intake = pass({ tex: { value: feed }, cover: V2() }, /* glsl */ `
    uniform sampler2D tex; uniform vec2 cover;
    void main() {
      vec3 c = texture2D(tex, (vUv - 0.5) * cover + 0.5).rgb;
      gl_FragColor = vec4(mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)), 1.0);
    }`);
  const shrink = pass({ tex: T(), px: V2(), cut: V3() }, /* glsl */ `
    uniform sampler2D tex; uniform vec2 px; uniform vec3 cut;
    vec3 s(vec2 o) { return texture2D(tex, vUv + o * px).rgb; }
    void main() {
      vec3 c = s(vec2(0.0)) * 0.25 + (s(vec2(-1.0)) + s(vec2(1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0))) * 0.125
        + (s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0)) + s(vec2(0.0, 2.0)) + s(vec2(0.0, -2.0))) * 0.0625;
      if (cut.z > 0.0) { // first step only: keep what is bright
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
  const finish = pass({
    tex: { value: main.texture }, bloomTex: { value: up[0].texture }, size: V2(), time: { value: 0 },
    grade: V4(), // exposure, contrast, saturation, bloom
    trim: V4(),  // vignette, grain, film, deep
    shade: V3(), low: V3(), high: V3(),
  }, /* glsl */ `
    uniform sampler2D tex, bloomTex; uniform vec2 size; uniform float time; uniform vec4 grade, trim; uniform vec3 shade, low, high;
    float grain(vec2 p) { uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u); return float((q.x ^ q.y) * 1597334673u) / 4294967295.0; }
    // Uchimura's curve
    vec3 film(vec3 x) {
      const float P = 1.0, m = 0.24, l = 0.42, c = 1.28;
      const float S0 = m + (P - m) * l;
      vec3 toe = m * pow(max(x, vec3(0.0)) / m, vec3(c)), top = P - (P - S0) * exp(-(x - S0) / (P - S0));
      vec3 w0 = 1.0 - smoothstep(0.0, m, x), w2 = step(S0, x);
      return toe * w0 + x * (1.0 - w0 - w2) + top * w2;
    }
    void main() {
      vec3 c = texture2D(tex, vUv).rgb;
      if (grade.w > 0.0) c += texture2D(bloomTex, vUv).rgb * grade.w * 0.25;
      c *= grade.x;
      c = mix(c, film(c), trim.z);
      float y = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = max(mix(vec3(y), c, grade.z), 0.0);
      c = pow(c / 0.4, vec3(grade.y)) * 0.4;
      c += shade * pow(1.0 - clamp(y, 0.0, 1.0), 6.0);
      c *= mix(low, high, smoothstep(0.03, 0.55, y));
      vec2 q = vUv - 0.5; q.x *= min(size.x / size.y, 1.4);
      c *= 1.0 - trim.x * smoothstep(0.25, 0.95, length(q) * 1.25);
      c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      c = mix(c, smoothstep(0.0, 1.0, c), trim.w);
      gl_FragColor = vec4(c + (grain(gl_FragCoord.xy + floor(fract(time * 0.37) * 640.0) * vec2(7.0, 13.0)) - 0.5) * trim.y, 1.0);
    }`);

  const draw = (mat, to) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(scene, camera); };
  let look = null;
  return {
    mirror: false,
    detail: 1, // 0.5: a narrower, cheaper glow
    get width() { return main.width; },
    get height() { return main.height; },
    set(filter) {
      look = filter;
      const f = finish.uniforms;
      f.grade.value.set(filter.exposure, filter.contrast, filter.saturation, filter.bloom);
      f.trim.value.set(filter.vignette, filter.grain, filter.film, filter.deep);
      f.shade.value.fromArray(filter.shade); f.low.value.fromArray(filter.low); f.high.value.fromArray(filter.high);
    },
    resize(w, h, ratio) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      const W = canvas.width, H = canvas.height;
      main.setSize(W, H);
      finish.uniforms.size.value.set(W, H);
      down.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1))));
      up.forEach((t, i) => t.setSize(down[i].width, down[i].height));
    },
    // `fresh` is false when only the filter or the size changed and the camera picture is the same.
    render(time, fresh = true) {
      if (!video.videoWidth || !look) return;
      if (fresh) feed.needsUpdate = true;
      const wide = (main.width / main.height) / (video.videoWidth / video.videoHeight); // a turned phone changes the video's shape
      intake.uniforms.cover.value.set(Math.min(1, wide) * (this.mirror ? -1 : 1), Math.min(1, 1 / wide));
      draw(intake, main);
      if (look.bloom > 0) {
        const levels = this.detail < 1 ? 3 : LEVELS;
        for (let i = 0; i < levels; i++) {
          const src = i ? down[i - 1] : main;
          shrink.uniforms.tex.value = src.texture; shrink.uniforms.px.value.set(1 / src.width, 1 / src.height);
          shrink.uniforms.cut.value.set(look.threshold, look.knee, i ? 0 : 1);
          draw(shrink, down[i]);
        }
        for (let i = levels - 2; i >= 0; i--) {
          const src = i === levels - 2 ? down[i + 1] : up[i + 1];
          grow.uniforms.tex.value = src.texture; grow.uniforms.base.value = down[i].texture; grow.uniforms.px.value.set(1 / src.width, 1 / src.height);
          draw(grow, up[i]);
        }
      }
      finish.uniforms.time.value = time;
      draw(finish, null);
    },
  };
}
