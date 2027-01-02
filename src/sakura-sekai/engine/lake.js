// The lake: one still sheet of water from under the trees to the city. The world is
// drawn a second time from below its surface, and that picture lies on the water, so
// whatever is near it or far away is mirrored exactly as it moves. Rings run over it
// where she steps and lands, and paper lanterns float on it toward the moon.
import { MAP_SIZE, SHORE } from "./ground.js";
import { AXIS, mulberry } from "./grove.js";
import { TUNE } from "./tune.js";
import { SKY } from "./valley.js";

export function createLake(ctx) {
  const { THREE, renderer, scene, camera, look, palette, quality, grove, world, sky, art, state, shared, events } = ctx;
  const level = { low: 0, mid: 1, high: 2 }[quality], { uniforms } = look, { color } = palette, g = state.girl;

  // ---------- the second picture ----------
  // Whatever should not be in it is on layer 1, which only the real camera sees.
  const wide = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  const picture = new THREE.WebGLRenderTarget(4, 4, { type: wide ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: [0, 2, 4][level], magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const under = new THREE.PerspectiveCamera(), at = { value: new THREE.Matrix4() }, clip = new THREE.Vector4(), corner = new THREE.Vector4(), plane = new THREE.Plane(), v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const toMap = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  camera.layers.enable(1);
  function aim() {
    camera.updateMatrixWorld();
    const e = camera.matrixWorld.elements, P = under.projectionMatrix.elements;
    under.position.set(camera.position.x, -camera.position.y, camera.position.z);
    under.up.set(e[4], -e[5], e[6]);
    under.lookAt(v.set(-e[8], e[9], -e[10]).add(under.position));
    under.updateMatrixWorld();
    under.projectionMatrix.copy(camera.projectionMatrix);
    if (slow) { P[0] *= 0.94; P[5] *= 0.94; } // a little more than the screen, because it is drawn every other frame
    at.value.multiplyMatrices(toMap, under.projectionMatrix).multiply(under.matrixWorldInverse);
    // Lay the near plane on the water, so that nothing below it gets in the way (Lengyel's oblique clipping).
    plane.set(UP, 0).applyMatrix4(under.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner.set((Math.sign(clip.x) + P[8]) / P[0], (Math.sign(clip.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]);
    clip.multiplyScalar(2 / clip.dot(corner));
    P[2] = clip.x; P[6] = clip.y; P[10] = clip.z + 1; P[14] = clip.w;
  }
  let frame = 0, late = false, slow = level < 2;
  events.on("detail", (v) => { slow ||= v < 1; });
  const eye = new THREE.Vector3(1e9, 0, 0), turn = new THREE.Quaternion();
  const lines = []; // her drawn outline: too fine to miss in the water
  function reflect() {
    if (!frame++) return; // the first frame makes the shadows
    // Every other frame is enough on weaker devices, unless the camera has moved far.
    late = !late;
    if (camera.position.y < 0.02 || (slow && late && eye.distanceToSquared(camera.position) < 0.2 && Math.abs(turn.dot(camera.quaternion)) > 0.9995)) return;
    aim(); eye.copy(camera.position); turn.copy(camera.quaternion);
    const her = ctx.girl.group, shown = her.visible;
    if (!lines.length) her.traverse((o) => { for (const m of [o.material ?? []].flat()) if (m.isOutline) lines.push(m); });
    for (const m of lines) m.visible = false;
    her.visible = shown && g.y < 6;
    const fog = uniforms.uFog.value, dense = fog.x;
    fog.x *= 0.5; shared.mirrored = true; renderer.shadowMap.autoUpdate = false; // the shadows of this frame come with the real picture
    renderer.setRenderTarget(picture);
    renderer.render(scene, under);
    renderer.setRenderTarget(null);
    fog.x = dense; shared.mirrored = false; renderer.shadowMap.autoUpdate = true;
    for (const m of lines) m.visible = true;
    her.visible = shown;
  }

  // ---------- rings ----------
  const RINGS = [8, 14, 22][level], rings = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0));
  let next = 0;
  function ring(x, z, power = 0.5) {
    if (grove.bedAt(x, z) > -0.04) return;
    rings[next].set(x, z, state.time, power); next = (next + 1) % RINGS;
  }

  // ---------- the water ----------
  const sheet = new THREE.Mesh(new THREE.CircleGeometry(2400, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    defines: { TAPS: [1, 3, 5][level], ...(!level && { LOW_LIGHT: "" }) },
    uniforms: {
      ...uniforms, ...world.maps, ...sky.own, uMirror: { value: picture.texture }, uMirrorAt: at, uRings: { value: rings }, uWave: shared.uWave,
      uDisc: { value: color.disc }, uFallen: { value: color.petal }, uRose: { value: color.petalBack }, uScatter: { value: world.scatter }, uBank: { value: new THREE.Color(art.ground.earth) },
    },
    vertexShader: "varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars} ${SKY} ${SHORE}
      uniform sampler2D uMirror, uLand, uShade, uScatter; uniform mat4 uMirrorAt; uniform vec4 uRings[${RINGS}], uWave; uniform vec3 uDisc, uFallen, uRose, uBank; varying vec3 vW;
      vec3 V; // from the eye to this place
      // What the water shows here if its surface leans by s.
      vec3 seen(vec2 s, float reach) {
        vec3 r = reflect(V, normalize(vec3(-s.x, 1.0, -s.y))); r.y = max(r.y, 0.003);
        vec4 p = uMirrorAt * vec4(vW + r * reach, 1.0);
        return min(texture2D(uMirror, clamp(p.xy / p.w, 0.002, 0.998)).rgb, vec3(16.0));
      }
      void main() {
        vec2 q = vW.xz, uv = q / ${MAP_SIZE}.0 + 0.5; vec3 to = vW - cameraPosition; float d = length(to), open = 1.0, deep = 0.4; V = to / d;
        bool grove = max(abs(q.x), abs(q.y)) < 65.0;
        if (grove) { deep = deepAt(q, texture2D(uLand, uv).r); if (deep <= 0.0) discard; open = texture2D(uShade, uv).r; }

        // Still, but alive: a slow breath over all of it, and here and there a touch of wind.
        vec2 drift = uWind.xz * uTime, w1 = texture2D(uNoise, q * 0.031 + drift * 0.0022).rg - 0.5, w2 = texture2D(uNoise, q.yx * 0.13 - drift.yx * 0.0075).rg - 0.5, w3 = texture2D(uNoise, q * 0.62 + drift * 0.030).rg - 0.5;
        float paw = smoothstep(0.50, 0.70, texture2D(uNoise, q * 0.0072 + uTime * 0.0011).r + 0.12 * w2.x);
        vec2 s = w1 * 0.016 + w2 * 0.020 + w3 * (0.008 + 0.030 * paw);

        // Rings from her feet, and the wave that goes out from a caught moon.
        float crest = 0.0;
        for (int i = 0; i < ${RINGS}; i++) {
          vec4 k = uRings[i]; float age = uTime - k.z; if (age > 5.0) continue;
          vec2 o = q - k.xy; float r = length(o), front = 0.15 + 2.9 * age - 0.16 * age * age, u = (r - front) / (0.10 + 0.15 * age); if (abs(u) > 3.0) continue;
          float e = exp(-u * u) * k.w * exp(-age * 0.95); s += o / max(r, 0.05) * sin(u * 3.4) * e * 0.17; crest += exp(-u * u * 7.0) * k.w * exp(-age * 1.15);
        }
        if (uWave.w > 0.0) { vec2 o = q - uWave.xz; float r = length(o), u = (r - uWave.w) / (0.6 + 0.05 * uWave.w); s += o / max(r, 0.05) * sin(u * 3.0) * exp(-u * u) * 0.10; }

        // Far away the ripples are too small to see one by one: they draw every light out into a long streak.
        float rough = 0.0007 + 0.0060 * paw * smoothstep(4.0, 50.0, d) + 0.0115 * smoothstep(50.0, 480.0, d), reach = clamp(d * 0.9, 1.5, 140.0);
        vec3 c = vec3(0.0); vec2 away = normalize(V.xz + 1e-5);
        #if TAPS > 1
          float shift = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          for (int i = 0; i < TAPS; i++) c += seen(s + away * ((float(i) + shift) / float(TAPS) * 2.0 - 1.0) * rough, reach);
          c /= float(TAPS);
        #else
          c = seen(s, reach);
        #endif

        // Seen from high up you look into it, seen flat it is all mirror.
        float mirror = mix(0.50, 1.0, pow(1.0 - max(-V.y, 0.0), 2.4)), shallow = smoothstep(0.24, 0.0, deep);
        vec3 light = uSky * uSkyPower * 0.42 + uMoon * uMoonPower * 0.40 * mix(0.30, 1.0, open), body = uTop * 0.20 + uMid * uSkyPower * 0.05;
        body = mix(body, uBank * light * (0.5 + 0.8 * texture2D(uNoise, q * 0.8).g), shallow * 0.75);
        c = mix(body, c * vec3(0.88, 0.94, 1.0), mirror * (1.0 - 0.35 * shallow));
        c += uDisc * min(crest, 1.5) * (0.16 + 0.5 * exp(-d * 0.05)) + uMoon * uMoonPower * 0.10 * smoothstep(0.035, 0.010, deep) * (0.6 + 0.4 * sin(uTime * 1.2 + q.x * 3.0));

        // Petals drift on it in long rafts.
        if (d < 80.0) {
          float raft = texture2D(uNoise, q * vec2(0.047, 0.029) + w1 * 0.05 + drift * 0.0008).r * 0.72 + texture2D(uNoise, q * 0.17 - drift * 0.0013).r * 0.28, heap = smoothstep(0.47, 0.63, raft + 0.13 * shallow);
          vec4 f = texture2D(uScatter, q * 0.42 + w1 * 0.05 + drift * 0.0022), f2 = texture2D(uScatter, vec2(q.y, -q.x) * 0.25 + 0.37 + w1 * 0.04 + drift * 0.0014);
          float a = smoothstep(0.02, 0.09, heap * 0.62 + 0.022 - f.b) * f.a, b = smoothstep(0.02, 0.09, heap * 0.50 + 0.012 - f2.b) * f2.a, lie = max(a, b) * smoothstep(80.0, 30.0, d);
          if (lie > 0.01) {
            #ifndef LOW_LIGHT
              if (grove) light += uLamp * uLampPower * lanterns(vW, vec3(0.0, 1.0, 0.0)) * 0.7;
            #endif
            c = mix(c, mix(uFallen, uRose, 0.55 * (a > b ? f.g : f2.g)) * (0.35 + 0.75 * (a > b ? f.r : f2.r)) * light, lie);
          }
        }

        // Air: banks of mist far out, and the glow of the horizon.
        float m = max(dot(V, uMoonDir), 0.0), bank = smoothstep(0.46, 0.66, texture2D(uNoise, q * vec2(0.0040, 0.0100) + uTime * 0.0007).r) * smoothstep(50.0, 170.0, d) * smoothstep(1000.0, 400.0, d);
        c = mix(c, uMist * 0.30 + uMoon * (0.08 + 0.34 * pow(m, 8.0)), bank * 0.26);
        gl_FragColor = vec4(mix(c, skyBase(normalize(vec3(V.x, 0.012, V.z))), 1.0 - exp(-d * 0.00040)), 1.0);
      }`,
  }));
  sheet.frustumCulled = false; sheet.renderOrder = 37; sheet.layers.set(1);
  scene.add(sheet);

  // ---------- floating lanterns ----------
  // A stream of them winds through the grove and out to the moon. With every moon she
  // catches more of them leave the water and rise. Mirrors and the goldfish push them aside.
  const push = Array.from({ length: TUNE.road.mirrors + 1 }, () => new THREE.Vector3()); // x, z and how far from there they stay; the last one is the goldfish
  const COUNT = [90, 200, 340][level], rnd = mulberry(913), lamp = new THREE.InstancedBufferGeometry(), where = new Float32Array(COUNT * 4), more = new Float32Array(COUNT * 4);
  {
    const box = new THREE.BoxGeometry(0.30, 0.38, 0.30).translate(0, 0.25, 0), board = new THREE.BoxGeometry(0.38, 0.05, 0.38).translate(0, 0.035, 0), P = [], N = [], U = [], I = [];
    for (const [k, b] of [box, board].entries()) { // the second one is wood
      const from = P.length / 3; P.push(...b.attributes.position.array); N.push(...b.attributes.normal.array);
      for (let i = 0; i < b.attributes.uv.count; i++) U.push(b.attributes.uv.getX(i), b.attributes.uv.getY(i), k);
      I.push(...[...b.index.array].filter((_, i) => i < 18 || i >= 24).map((i) => i + from)); // nobody sees the underside
    }
    lamp.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); lamp.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); lamp.setAttribute("aFace", new THREE.Float32BufferAttribute(U, 3)); lamp.setIndex(I);
    for (let i = 0; i < COUNT; i++) {
      let x, z, tries = 0;
      do { const far = rnd() ** 1.35; z = 34 - 420 * far; x = AXIS + (9 * Math.sin(z * 0.06 + 2.2) + (rnd() + rnd() + rnd() - 1.5) * 15) * Math.max(0.35, 1 - far * 0.55); } while (tries++ < 40 && (grove.bedAt(x, z) > -0.2 || Math.hypot(x - AXIS, z + 29) < 3 || Math.hypot(x - AXIS, z + 33) < 2.4 || (Math.abs(x - AXIS) < 1.3 && z > -34 && z < -6)));
      where.set([x, z, rnd(), 0.75 + 0.5 * rnd()], i * 4); more.set([(i + rnd()) / COUNT, rnd(), rnd(), rnd()], i * 4);
    }
    lamp.setAttribute("aWhere", new THREE.InstancedBufferAttribute(where, 4)); lamp.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4)); lamp.instanceCount = COUNT;
  }
  const boats = new THREE.Mesh(lamp, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uNums: sky.own.uNums, uPush: { value: push }, uPaper: { value: new THREE.Color(art.lamp.paper) }, uBright: { value: art.lamp.power } },
    vertexShader: /* glsl */ `
      attribute vec4 aWhere, aMore; attribute vec3 aFace; uniform float uTime; uniform vec4 uWind, uNums; uniform vec3 uPush[${push.length}]; varying vec3 vWorld, vN, vFace; varying float vBurn;
      void main() {
        float a = aWhere.z * 6.28, up = clamp((uNums.w - aMore.x * 0.76) / 0.24, 0.0, 1.0), rise = up * up * (3.0 - 2.0 * up), t = uTime * (0.5 + 0.3 * aMore.y) + a * 7.0;
        vec3 p = vec3(aWhere.x, 0.012 * sin(t * 1.3), aWhere.y);
        p.xz += vec2(sin(uTime * 0.05 + a), cos(uTime * 0.043 + a * 1.7)) * 0.7;
        for (int i = 0; i < ${push.length}; i++) { vec2 o = p.xz - uPush[i].xy; float l = length(o); p.xz += o / max(l, 0.01) * max(0.0, uPush[i].z - l); }
        p += vec3(6.0 * sin(uTime * 0.11 + a) * aMore.w, 5.0 + 46.0 * aMore.y * aMore.y + 2.5 * sin(uTime * 0.19 + a * 2.0), -9.0 * aMore.w) * rise;
        float far = length(p - cameraPosition), size = aWhere.w * max(1.0, far * 0.0085) * (1.0 + 0.5 * rise), turn = a + 0.25 * sin(t * 0.4), c = cos(turn), s = sin(turn), lean = 0.05 * sin(t);
        vec3 q = position * size; q.x += lean * q.y; q.xz = mat2(c, s, -s, c) * q.xz; vN = normal; vN.xz = mat2(c, s, -s, c) * vN.xz;
        vWorld = p + q; vFace = aFace; vBurn = 0.86 + 0.14 * sin(uTime * 5.1 + a * 3.0) * sin(uTime * 3.3 + a);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uPaper; uniform float uBright; varying vec3 vWorld, vN, vFace; varying float vBurn;
      void main() {
        vec2 f = abs(vFace.xy - 0.5) * 2.0; float frame = max(smoothstep(0.84, 0.90, f.x), smoothstep(0.90, 0.95, f.y)), hot = exp(-2.2 * dot(vFace.xy - vec2(0.5, 0.30), (vFace.xy - vec2(0.5, 0.30)) * vec2(2.4, 1.5)));
        vec3 paper = mix(uPaper, vec3(1.0, 0.80, 0.50), hot * 0.75) * uBright * vBurn * (0.28 + 0.72 * hot) * (vN.y > 0.5 ? 0.55 : 1.0);
        vec3 wood = vec3(0.10, 0.06, 0.07) + uPaper * 0.22 * vBurn;
        vec3 c = mix(paper, wood, max(frame, vFace.z));
        float d = length(vWorld - cameraPosition); c = mix(c, uPaper * uBright * 0.62 * vBurn, smoothstep(30.0, 90.0, d)); // too far to see its frame
        gl_FragColor = vec4(mix(atmosphere(c, vWorld), c, 0.6), 1.0);
      }`,
  }));
  boats.frustumCulled = false;
  scene.add(boats);

  // ---------- what touches it ----------
  events.on("land", ({ mode, x, z, hit }) => { if (mode === "ground") ring(x, z, 0.9 + 0.8 * hit); });
  events.on("jump", ({ x, y, z, leap }) => { if (y < 0.3) ring(x, z, leap ? 1.7 : 0.9); });
  let stride = 0, drop = 0, side = 1;
  const wakes = [];
  return {
    ring, reflect, push, mirror: { uMirror: { value: picture.texture }, uMirrorAt: at }, // for mirrors.js, which shows the same picture
    resize(w, h, ratio) { const k = ratio * [0.5, 0.5, 0.62][level]; picture.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k))); },
    update(dt) {
      if (g.mode === "ground" && g.speed > 0.6 && (stride += dt * (0.8 + g.speed * 0.45)) > 1) { // one ring for every step
        stride = 0; side = -side; ring(g.x + Math.cos(g.yaw) * 0.10 * side, g.z - Math.sin(g.yaw) * 0.10 * side, 0.55);
      }
      state.wolves.forEach((w, i) => { if (w.y < 2.4 && ((wakes[i] = (wakes[i] ?? 0) - dt) <= 0)) { wakes[i] = 0.22; ring(w.x, w.z, 0.5); } });
      // Now and then a falling petal is enough.
      if ((drop -= dt) < 0) { drop = 0.35 + 0.5 * ctx.rng(); const a = ctx.rng() * 6.283, d = 2 + 13 * ctx.rng(); ring(camera.position.x + Math.cos(a) * d, camera.position.z + Math.sin(a) * d, 0.16); }
    },
    dispose() { picture.dispose(); },
  };
}
