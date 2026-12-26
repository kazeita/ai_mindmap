// Ten-chan in 80 layers.
//
// Every frame the moon looks at her once and cuts her into 80 slices, a centimetre and a half each.
// For every point of that picture one bit per slice says whether there is hair, skin or cloth:
// eight colour channels with ten bits each. Her materials then count how many layers lie
// between a point and the moon. So one lock of hair takes away a little light and ten of them
// a lot, and at the rim of her hair the moon shines through. A small blurred copy of the same
// layers says what is close to a point: from it comes the soft shade at the nape of her neck,
// under her chin and in the folds of her skirt.
//
// The bits are added up by blending. When two surfaces share a slice they carry over into the
// next one, which is off by that much and never more. Her textures, colours and shape stay as drawn;
// all of this is only light. Needs mid or high quality; on low she is lit as a whole.
import { LAYERS } from "./canopy.js";

const SLICE = 0.014, HALF = 1.12; // metres: how thick a slice is along the light, and half the width of the picture

export function createStrata(ctx) {
  const { THREE, renderer, look, quality, palette } = ctx, toward = look.uniforms.uKeyDir.value;
  const on = quality !== "low" && renderer.extensions.has("EXT_color_buffer_float"), size = quality === "high" ? 640 : 448;
  const target = on && new THREE.WebGLRenderTarget(size, size, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const CELL = 8, cells = size / CELL, STEP = 4, tiles = LAYERS / STEP / 4; // the blurred copy: 8 pixels to a cell, a mark every 4 slices, four marks to a tile
  const blurred = on && new THREE.WebGLRenderTarget(cells * tiles, cells, { type: THREE.HalfFloatType, depthBuffer: false });
  const right = new THREE.Vector3(0, 1, 0).cross(toward).normalize(), up = toward.clone().cross(right), at = new THREE.Matrix4(), mid = new THREE.Vector3();
  const uniforms = { uSlicesA: { value: on ? target.textures[0] : null }, uSlicesB: { value: on ? target.textures[1] : null }, uBlurred: { value: on ? blurred.texture : null }, uSlicesAt: { value: at } };

  // How many of the first k slices are filled, from the bits of one pixel.
  const COUNT = /* glsl */ `
    ivec4 ones(ivec4 v) { v -= (v >> 1) & 0x555; v = (v & 0x333) + ((v >> 2) & 0x333); return (v & 15) + ((v >> 4) & 15) + (v >> 8); }
    float count(ivec4 a, ivec4 b, int k) {
      ivec4 m = clamp(ivec4(k) - ivec4(0, 10, 20, 30), 0, 10), n = clamp(ivec4(k) - ivec4(40, 50, 60, 70), 0, 10);
      ivec4 s = ones(a & ((ivec4(1) << (m + m / 10)) - 1)) + ones(b & ((ivec4(1) << (n + n / 10)) - 1));
      return float(s.x + s.y + s.z + s.w);
    }`;
  const blur = new THREE.Scene();
  if (on) blur.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { uSlicesA: uniforms.uSlicesA, uSlicesB: uniforms.uSlicesB },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      uniform highp sampler2D uSlicesA, uSlicesB; out highp vec4 mark;
      ${COUNT}
      void main() {
        ivec2 cell = ivec2(gl_FragCoord.xy); int tile = cell.x / ${cells}; cell.x -= tile * ${cells}; vec4 sum = vec4(0.0);
        for (int n = 0; n < 16; n++) {
          ivec2 i = cell * ${CELL} + ivec2(n & 3, n >> 2) * 2 + (n >> 2 & 1); ivec4 a = ivec4(texelFetch(uSlicesA, i, 0)), b = ivec4(texelFetch(uSlicesB, i, 0));
          if (a == ivec4(0) && b == ivec4(0)) continue;
          for (int c = 0; c < 4; c++) sum[c] += count(a, b, (tile * 4 + c + 1) * ${STEP});
        }
        mark = sum / 16.0;
      }`,
  })), { frustumCulled: false }));

  // ---------- cutting her up ----------
  const set = new THREE.Scene(), cam = new THREE.Camera(), mats = new Map();
  set.matrixWorldAutoUpdate = false;
  // Hair fills one slice. Skin and cloth fill several, so that they stop the light, and always toward the inside:
  // where they reached out of her, the air beside her arm would throw a shadow on it. An arm is thinner toward
  // its edge, where it turns away from the moon, and so is what fills it.
  const steep = (SLICE / ((2 * HALF) / size)) ** 2, FILL = { hair: "", skin: `if (!gl_FrontFacing) discard; vec2 lean = vec2(dFdx(vDeep), dFdy(vDeep)); int more = int(3.7 * inversesqrt(1.0 + dot(lean, lean) * ${steep.toFixed(2)})); for (int i = 1; i <= more; i++) slice(k + i);`, cloth: "if (gl_FrontFacing) { slice(k + 1); slice(k + 2); } else slice(k - 1);" };
  function cutter(map, cut, kind) {
    const key = `${map?.uuid},${kind}`;
    if (!mats.has(key)) mats.set(key, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { uSlicesAt: uniforms.uSlicesAt, map: { value: map }, cut: { value: map ? cut : -1 } },
      vertexShader: /* glsl */ `
        #include <common>
        #include <skinning_pars_vertex>
        uniform mat4 uSlicesAt; out highp float vDeep; out vec2 vAt;
        void main() {
          #include <skinbase_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec3 q = (uSlicesAt * modelMatrix * vec4(transformed, 1.0)).xyz; vDeep = q.z; vAt = uv;
          gl_Position = vec4(q.xy / ${(size / 2).toFixed(1)} - 1.0, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        layout(location = 0) out highp vec4 a; layout(location = 1) out highp vec4 b;
        in highp float vDeep; in vec2 vAt; uniform sampler2D map; uniform float cut;
        void slice(int k) { k = clamp(k, 0, ${LAYERS - 1}); int c = k / 10; float v = float(1 << (k - c * 10)); a += vec4(equal(ivec4(c), ivec4(0, 1, 2, 3))) * v; b += vec4(equal(ivec4(c), ivec4(4, 5, 6, 7))) * v; }
        void main() {
          if (texture(map, vAt).a < cut) discard;
          int k = int(floor(vDeep)); a = b = vec4(0.0); slice(k);
          ${FILL[kind]}
        }`,
    }));
    return mats.get(key);
  }
  function add(mesh) {
    const mat = [].concat(mesh.material)[0];
    if (!on || !mesh.isSkinnedMesh || !/SKIN|HAIR|CLOTH/.test(mat.name)) return;
    // A twin that shares her bones and her place, so it moves without any work.
    const twin = new THREE.SkinnedMesh(mesh.geometry, cutter(mat.map, mat.alphaTest || 0.5, /_HAIR/.test(mat.name) && /_Hair_/.test(mat.name) ? "hair" : /_SKIN/.test(mat.name) ? "skin" : "cloth"));
    twin.skeleton = mesh.skeleton; twin.bindMatrix = mesh.bindMatrix; twin.bindMatrixInverse = mesh.bindMatrixInverse; twin.matrixWorld = mesh.matrixWorld;
    twin.matrixAutoUpdate = twin.matrixWorldAutoUpdate = twin.frustumCulled = false;
    set.add(twin);
  }
  const nothing = new THREE.Color(0, 0, 0), was = new THREE.Color();
  function draw({ x, y, z }) {
    if (!on || !set.children.length) return;
    // The picture moves in whole pixels and whole slices, or shadows would crawl over her.
    const px = (2 * HALF) / size, snap = (v, s) => Math.round(v / s) * s; mid.set(x, y + 0.78, z);
    const flat = toward.x ** 2 + toward.z ** 2, nx = -toward.x / flat / SLICE, nz = -toward.z / flat / SLICE; // the slices stand upright like she does, so all 80 fit into her width
    const a = snap(mid.dot(right), px), b = snap(mid.dot(up), px), c = Math.round(mid.x * nx + mid.z * nz);
    at.set(right.x / px, right.y / px, right.z / px, size / 2 - a / px, up.x / px, up.y / px, up.z / px, size / 2 - b / px, nx, 0, nz, LAYERS / 2 - c, 0, 0, 0, 1);
    const before = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(); renderer.getClearColor(was);
    renderer.autoClear = true; renderer.setClearColor(nothing, 0); renderer.setRenderTarget(target); renderer.render(set, cam); renderer.setRenderTarget(blurred); renderer.render(blur, cam);
    renderer.setRenderTarget(before); renderer.setClearColor(was, alpha); renderer.autoClear = auto;
  }

  // ---------- light on her ----------
  const reading = /* glsl */ `
    uniform highp sampler2D uSlicesA, uSlicesB; uniform sampler2D uBlurred; uniform mat4 uSlicesAt;
    bool outside(vec3 q) { return min(min(q.x, q.y), q.z) < 2.0 || max(q.x, q.y) > ${(size - 3).toFixed(1)} || q.z > ${LAYERS - 1}.0; }
    ${COUNT}
    // How many layers of her lie between the moon and depth z, at one pixel of the picture.
    float over(ivec2 i, float z) {
      int k = int(z), c = k / 10; ivec4 a = ivec4(texelFetch(uSlicesA, i, 0)), b = k < 40 ? ivec4(0) : ivec4(texelFetch(uSlicesB, i, 0));
      return count(a, b, k) + fract(z) * float(((c < 4 ? a[c] : b[c - 4]) >> (k - c * 10)) & 1);
    }
    // The share of the moonlight that gets through them, softly.
    float through(vec3 p, float thick) {
      vec3 q = (uSlicesAt * vec4(p, 1.0)).xyz; if (outside(q)) return 1.0;
      ivec2 i = ivec2(q.xy); vec2 f = fract(q.xy); float sum = 0.0;
      vec3 u = vec3(0.5 * (1.0 - f.x) * (1.0 - f.x), 0.5 + f.x * (1.0 - f.x), 0.5 * f.x * f.x), v = vec3(0.5 * (1.0 - f.y) * (1.0 - f.y), 0.5 + f.y * (1.0 - f.y), 0.5 * f.y * f.y);
      for (int x = 0; x < 3; x++) for (int y = 0; y < 3; y++) sum += u[x] * v[y] * exp(-thick * over(i + ivec2(x - 1, y - 1), q.z));
      return sum;
    }
    // From the blurred copy: how many layers lie before a place, all around it.
    float before(vec3 q) {
      float z = clamp(q.z / ${STEP}.0, 0.0, ${LAYERS / STEP - 1}.99); int k = int(z), c = k & 3; vec2 cell = clamp(q.xy / ${CELL}.0, 0.5, ${cells}.0 - 0.5), one = vec2(${(1 / (cells * tiles)).toFixed(8)}, ${(1 / cells).toFixed(8)});
      vec4 mark = texture2D(uBlurred, (cell + vec2(float(k / 4) * ${cells}.0, 0.0)) * one);
      float low = c > 0 ? mark[c - 1] : k > 0 ? texture2D(uBlurred, (cell + vec2(float(k / 4 - 1) * ${cells}.0, 0.0)) * one).a : 0.0;
      return mix(low, mark[c], fract(z));
    }
    // How deep inside her a point lies, seen from the moon.
    float deep(vec3 p, float thick) { vec3 q = (uSlicesAt * vec4(p, 1.0)).xyz; return outside(q) ? 1.0 : exp(-thick * before(q)); }
    // How much of her is around a point, 0 to 1.
    float crowd(vec3 p) { vec3 q = (uSlicesAt * vec4(p, 1.0)).xyz; return outside(q) ? 0.0 : (before(q + vec3(0.0, 0.0, 2.5)) - before(q - vec3(0.0, 0.0, 2.5))) / 5.0; }
    // How open a point is to the sky around it.
    float openTo(vec3 p, vec3 n) {
      vec3 s = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))) * 0.043, t = cross(n, s); p += n * 0.064;
      return 1.0 - min(1.0, (crowd(p + n * 0.02) * 1.6 + crowd(p + s) + crowd(p - s) + crowd(p + t) + crowd(p - t)) * 0.46);
    }`;
  // Moonlight, lantern light and shade for one of her own materials.
  function light(mat) {
    if (!mat.isMToonMaterial || mat.isOutline || !/SKIN|HAIR|CLOTH/.test(mat.name)) return;
    const hair = /HAIR/.test(mat.name), skin = /SKIN/.test(mat.name), face = /Face/.test(mat.name), compile = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = (s, r) => {
      compile.call(mat, s, r);
      Object.assign(s.uniforms, look.uniforms, uniforms);
      const swap = (from, to) => { if (!s.fragmentShader.includes(from)) console.warn("Ten-chan's light: missing", from); s.fragmentShader = s.fragmentShader.replace(from, () => to); };
      swap("#include <common>", `#include <common>\n${look.low ? "#define LOW_LIGHT\n" : ""}${look.glsl.pars}\n${on ? reading : ""}\nuniform vec3 uHers; uniform vec4 uFlower; float herMoon = 1.0;`);
      swap("getShading( dotNL, shadow, material.shadingShift )", "getShading( dotNL, shadow * herMoon, material.shadingShift )");
      swap("IncidentLight directLight;\n", /* glsl */ `IncidentLight directLight;
        vec3 herAt = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz, herN = normalize((vec4(normal, 0.0) * viewMatrix).xyz), herV = normalize(herAt - cameraPosition);
        float fallen = mix(1.0, moonThrough(herAt).r, ${face ? 0.5 : 0.85}), above = skyLeft(herAt), open = 1.0, core = 1.0; // fallen: what the blossom lets through
        herMoon = fallen;
        #ifndef LOW_LIGHT
          ${on ? `core = deep(herAt + uKeyDir * 0.022, 0.24); open = openTo(herAt, herN);
          ${hair ? "herMoon *= through(herAt + uKeyDir * 0.022 + herN * 0.008, 0.42);" : `// What faces away from the moon is in her own shade anyway; only where the moon can reach her do the layers matter.
          float turn = dot(herN, uKeyDir); herMoon *= mix(0.15, through(herAt + uKeyDir * 0.015 + herN * (0.008 + 0.018 * (1.0 - max(turn, 0.0))), 0.42), smoothstep(-0.25, 0.15, turn));`}` : ""}
        #endif
        herMoon = mix(1.0, herMoon, uHers.z); core = mix(1.0, core, uHers.z);
        // Where her own layers keep the sky away, shade is warm on skin and violet on hair and cloth. Behind her, away from the moon, the middle of her is darker than the rim.
        vec3 herSky = mix(${skin ? "vec3(0.62, 0.34, 0.42)" : "vec3(0.30, 0.20, 0.46)"}, vec3(1.0), open * open) * mix(0.78, 1.08, above) * mix(${skin ? "vec3(0.84, 0.74, 0.86)" : "vec3(0.56, 0.45, 0.74)"}, vec3(1.0), core);\n`);
      swap("#include <lights_fragment_maps>", `irradiance *= herSky * uHers.y; reflectedLight.directDiffuse *= uHers.x * mix(${skin ? "vec3(0.84, 0.64, 0.72)" : "vec3(0.62, 0.50, 0.78)"}, vec3(1.0), herMoon) * mix(vec3(1.0), herSky, 0.6);\n#include <lights_fragment_maps>`);
      swap("col += rimMix * rim;", /* glsl */ `col += rimMix * rim;
        vec3 moonDir = normalize((viewMatrix * vec4(uKeyDir, 0.0)).xyz);
        // Moonlight along her edges.
        float turned = 1.0 - saturate(dot(viewDir, normal)), upward = saturate((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz.y * normal.y + 0.35);
        float reached = max(dot(normal, moonDir), 0.0) + 0.45 * max(-dot(viewDir, moonDir), 0.0) * upward;
        col += mix(uMoon, vec3(0.62, 0.80, 1.0), 0.6) * uMoonPower * smoothstep(0.32, 0.88, turned) * reached * (0.24 + 1.5 * diffuseColor.rgb) * mix(0.45, 1.0, fallen) * 0.62;
        // Open flowers close to her, at her feet or over her hand.
        vec3 bud = uFlower.xyz - herAt; float budFar = length(bud); bud /= max(budFar, 0.001);
        col += diffuseColor.rgb * mix(vec3(1.0, 0.54, 0.58), uMoon, 0.35) * uFlower.w * smoothstep(-0.35, 0.90, dot(herN, bud)) / (0.30 + 5.0 * budFar * budFar);
        #ifndef LOW_LIGHT
          ${hair && on ? `
          // Through the thin parts of her hair, when the moon is behind it.
          float behind = pow(max(dot(herV, uKeyDir), 0.0), 2.0) * 0.8 + pow(max(dot(herV, uMoonDir), 0.0), 6.0) * 0.6;
          col += diffuseColor.rgb * mix(diffuseColor.rgb, vec3(1.0), 0.25) * uMoon * uMoonPower * core * behind * mix(0.4, 1.0, fallen) * 0.62;
          // A ring of gloss that wanders with the moon and the sky, broken up by the strands that are drawn on it.
          float strand = dot(diffuseColor.rgb, vec3(0.5, 1.0, 0.3)) * 1.6 - 0.35;
          vec3 along = normalize(vec3(0.0, 1.0, 0.0) - herN * herN.y + herN * strand * 0.45), h1 = normalize(uKeyDir - herV), h2 = normalize(vec3(0.0, 0.8, 0.0) - herV);
          float r1 = pow(max(1.0 - dot(along, h1) * dot(along, h1), 0.0), 60.0) * smoothstep(-0.1, 0.5, dot(herN, uKeyDir)) * herMoon, r2 = pow(max(1.0 - dot(along, h2) * dot(along, h2), 0.0), 44.0) * smoothstep(0.0, 0.5, herN.y) * open;
          col += mix(diffuseColor.rgb * 2.0, vec3(1.0), 0.35) * (uMoon * uMoonPower * r1 * 0.20 + uSky * uSkyPower * r2 * 0.30);` : ""}
          ${!hair && !skin ? "vec3 half1 = normalize(uKeyDir - herV); col += uMoon * uMoonPower * pow(max(dot(herN, half1), 0.0), 14.0) * herMoon * 0.055; // satin" : ""}
          // The nearest lanterns, with the shadow of whatever part of her is in the way.
          vec4 lamps = lampsAt(herAt); vec3 lampAt = lamps.xyz / max(lamps.w, 1e-3); float warm = lamps.w * 4.0 / (6.0 + 3.0 * lamps.w) * smoothstep(-0.30, 0.80, dot(herN, lampAt));
          ${on ? "warm *= 1.0 - 0.75 * min(1.0, 1.5 * (crowd(herAt + lampAt * 0.07 + herN * 0.03) + crowd(herAt + lampAt * 0.15 + herN * 0.02)));" : ""}
          col += diffuseColor.rgb * uLamp * uLampPower * warm * ${face ? 0.16 : 0.24};
        #endif`);
    };
    mat.customProgramCacheKey = () => `${key.call(mat)},moonlit2${hair ? "h" : face ? "f" : ""}`;
  }

  return { on, uniforms, add, draw, light, target, dispose() { if (on) { target.dispose(); blurred.dispose(); } mats.forEach((m) => m.dispose()); } };
}
