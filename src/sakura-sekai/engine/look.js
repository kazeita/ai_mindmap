// The light every surface shares: moon, sky, bounce, lanterns and air. Build
// materials here, not with bare three.js ones, so everything sits in the same
// evening. Examples of each are in world.js and girl.js.
//
//   look.solid({ color, map, normalMap, roughness })  wood, stone, ground: detailed and lit
//   look.anime({ color, shade, map, gloss, rim })     characters: soft two-step shading and a moonlit rim
//   look.outline(width)                               thin dark outline for the same mesh
//   look.uniforms, look.glsl                          for your own ShaderMaterial (see below)
//   look.bake(geometry)                               for things that never move: stores canopy shade (and, on
//                                                     phones, lantern light) on the vertices of world-space geometry
//   look.here()                                       for things that move: call .update(x, y, z) once a frame and
//                                                     pass it to look.anime({ here })
//   look.lampAt(x, y, z, out)                         lantern light at a point
//   look.openAt(x, y, z)                              0..1, how much moonlight gets through the blossom to a point
//   look.canopy                                       the 80 layers of blossom and the trees' sharp shadow, see canopy.js
//
// In your own shader: put `${look.glsl.pars}` at the top of the fragment shader,
// spread look.uniforms into the material's uniforms, and finish with
// `gl_FragColor.rgb = atmosphere(gl_FragColor.rgb, worldPosition);`
// Output linear light: post.js does tone mapping and conversion to screen colours.
import { createCanopy } from "./canopy.js";
import { mulberry } from "./grove.js";

const LAMP_REACH = 9;
// Lanterns sorted into boxes, so a pixel only looks at the few that can reach it.
const GRID = { half: 72, cell: 6, n: 24, floor: -3, rise: 5, levels: 4, each: 5 };

export function createLook(ctx) {
  const { THREE, scene, palette, shared, grove, quality, events, art } = ctx;
  const { color, num } = palette;
  const low = quality === "low";

  // ---------- lights ----------
  // The moon hangs over the city; its light falls from a little higher, or every shadow would be endless.
  const toward = new THREE.Vector3(0.32, Math.sin(0.62), -Math.cos(0.62)).normalize(), canopy = createCanopy(ctx, toward);
  // The trees' shadows are printed once in canopy.js. This light only draws what moves, so it looks at the girl and
  // at nothing else: 6 mm to a pixel, or her legs would be lost on a branch. A wolf that comes close is in it too.
  const key = new THREE.DirectionalLight(0xffffff, 1);
  key.color = color.moon;
  key.castShadow = !low;
  if (key.castShadow) {
    key.shadow.mapSize.setScalar(quality === "high" ? 2048 : 1024);
    const s = key.shadow.camera, half = 3.2;
    s.left = s.bottom = -half; s.right = s.top = half; s.near = 1; s.far = 130;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012; key.shadow.radius = quality === "high" ? 3 : 2;
  }
  const soft = new THREE.HemisphereLight(0xffffff, 0xffffff, 1);
  soft.color = color.skyLight; soft.groundColor = color.bounce;
  scene.add(key, key.target, soft);

  // ---------- shared noise: r soft clouds, g fine grain, b cells, a ridges ----------
  const noise = makeNoise(THREE, 256);

  const uniforms = {
    uTime: shared.uTime, uGirl: shared.uGirl, uWind: shared.uWind,
    uMoonDir: shared.uMoonDir,                       // toward the moon in the sky
    uKeyDir: { value: toward.clone() },              // where moonlight falls from, a little higher
    uMoon: { value: color.moon }, uMoonPower: { value: 1 },
    uSky: { value: color.skyLight }, uBounce: { value: color.bounce }, uSkyPower: { value: 1 },
    uFlower: { value: new THREE.Vector4() },         // light on Ten-chan from open flowers close to her: where it comes from, and how strong
    uHers: { value: new THREE.Vector3() },           // how much of the moon's light and of the sky's Ten-chan takes; 1: that light comes from the moon, 0: from a lamp
    uLamp: { value: color.lamp }, uLampPower: { value: 1 },
    uAir: { value: color.air }, uMist: { value: color.mist },
    uFog: { value: new THREE.Vector4() },            // mist density, ground height, falloff, far haze
    uNoise: { value: noise },
    ...canopy.uniforms,
  };

  const pars = /* glsl */ `
    uniform vec3 uMoonDir, uKeyDir, uMoon, uSky, uBounce, uLamp, uAir, uMist, uGirl;
    uniform float uMoonPower, uSkyPower, uLampPower, uTime;
    uniform vec4 uFog, uWind;
    uniform sampler2D uNoise;
    ${canopy.glsl}
    // Moonlight that reaches a point under the trees: white where it falls through a gap between
    // the flowers, a dim pink where it had to come through their petals. The gaps sway with the wind.
    vec3 moonThrough(vec3 p) {
      vec3 sway = vec3(sin(p.z * 0.8 + uTime * 0.83), 0.0, cos(p.x * 0.7 + uTime * 0.69)) * (0.018 + 0.05 * uWind.w);
      return mix(vec3(0.78, 0.36, 0.52) * moonLeft(p), vec3(1.0), printed(p + uKeyDir * 0.08 + sway));
    }
    #ifndef LOW_LIGHT
      uniform highp sampler2D uLampMap, uLampLife;
      // Light of the nearest lanterns on a surface.
      float lanterns(vec3 p, vec3 n) {
        ivec3 c = ivec3(clamp(floor((p - vec3(-${GRID.half}.0, ${GRID.floor}.0, -${GRID.half}.0)) / vec3(${GRID.cell}.0, ${GRID.rise}.0, ${GRID.cell}.0)), vec3(0.0), vec3(${GRID.n - 1}.0, ${GRID.levels - 1}.0, ${GRID.n - 1}.0)));
        float sum = 0.0;
        for (int i = 0; i < ${GRID.each}; i++) {
          vec4 l = texelFetch(uLampMap, ivec2(c.x * ${GRID.each} + i, c.z + c.y * ${GRID.n}), 0);
          vec3 v = l.xyz - p; float d = length(v), f = max(0.0, 1.0 - d / ${LAMP_REACH}.0);
          // w is the lantern's number, and its power behind the point.
          float power = fract(l.w) * 2.0 * texelFetch(uLampLife, ivec2(int(l.w), 0), 0).r;
          sum += power * f * f * max(0.0, dot(v / max(d, 0.01), n) * 0.7 + 0.3) / (0.35 + d * d * 0.22);
        }
        return sum;
      }
      // The same for something soft, like a cloud of blossom: where their light comes from, times its strength, and its strength.
      vec4 lampsAt(vec3 p) {
        ivec3 c = ivec3(clamp(floor((p - vec3(-${GRID.half}.0, ${GRID.floor}.0, -${GRID.half}.0)) / vec3(${GRID.cell}.0, ${GRID.rise}.0, ${GRID.cell}.0)), vec3(0.0), vec3(${GRID.n - 1}.0, ${GRID.levels - 1}.0, ${GRID.n - 1}.0)));
        vec4 sum = vec4(0.0);
        for (int i = 0; i < ${GRID.each}; i++) {
          vec4 l = texelFetch(uLampMap, ivec2(c.x * ${GRID.each} + i, c.z + c.y * ${GRID.n}), 0);
          vec3 v = l.xyz - p; float d = length(v), f = max(0.0, 1.0 - d / ${LAMP_REACH}.0), e = fract(l.w) * 2.0 * texelFetch(uLampLife, ivec2(int(l.w), 0), 0).r * f * f / (0.35 + d * d * 0.22);
          sum += vec4(v / max(d, 0.05), 1.0) * e;
        }
        return sum;
      }
    #endif
    // Thick near the ground, thin above the blossom, bright toward the moon.
    vec3 atmosphere(vec3 c, vec3 p) {
      vec3 v = p - cameraPosition;
      float d = length(v); v /= max(d, 1e-4);
      float k = uFog.z, ky = k * v.y, h = clamp(cameraPosition.y - uFog.y, -4.0, 80.0);
      float run = abs(ky) < 1e-3 ? d : (1.0 - exp(-min(d * ky, 40.0))) / ky;
      float a = 1.0 - exp(-(uFog.x * exp(-h * k) * run + uFog.w * d));
      float up = smoothstep(0.0, 16.0, p.y - uFog.y);
      float m = max(dot(v, uMoonDir), 0.0);
      // Three depths: near is clear, the middle sinks into shade but stays pink, far away glows.
      float middle = smoothstep(9.0, 34.0, d), far = smoothstep(38.0, 150.0, d);
      a *= mix(0.4, 1.0, smoothstep(3.0, 30.0, d));
      c *= mix(vec3(1.0), vec3(0.86, 0.84, 0.98), middle * (1.0 - 0.5 * far));
      vec3 air = mix(uMist, uAir, up) * (0.42 + 0.25 * up) * mix(vec3(0.76, 0.66, 0.92), vec3(1.0), far) + uMoon * (0.10 * pow(m, 6.0) + 0.35 * pow(m, 40.0));
      return mix(c, air, a);
    }`;

  // ---------- lanterns ----------
  const cells = new Map(), cell = (v) => Math.floor(v / LAMP_REACH);
  for (const l of grove.lamps) {
    const id = `${cell(l.x)},${cell(l.z)}`;
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push(l);
  }
  // Brightness at a point, and the direction most of it comes from. With a
  // normal, only light that reaches that side counts.
  function lampAt(x, y, z, out, nx = 0, ny = 0, nz = 0) {
    let sum = 0, dx = 0, dy = 0, dz = 0;
    const cx = cell(x), cz = cell(z), facing = nx || ny || nz;
    for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) {
      const list = cells.get(`${i},${j}`);
      if (!list) continue;
      for (const l of list) {
        const ax = l.x - x, ay = l.y - y, az = l.z - z, d = Math.hypot(ax, ay, az);
        if (d > LAMP_REACH) continue;
        const fade = 1 - d / LAMP_REACH, wrap = facing ? Math.max(0, ((ax * nx + ay * ny + az * nz) / (d || 1)) * 0.65 + 0.35) : 1;
        const e = (l.power * fade * fade * wrap) / (0.35 + d * d * 0.22);
        sum += e; dx += (ax / (d || 1)) * e; dy += (ay / (d || 1)) * e; dz += (az / (d || 1)) * e;
      }
    }
    const len = Math.hypot(dx, dy, dz) || 1;
    out.power = sum; out.x = dx / len; out.y = dy / len; out.z = dz / len;
    return out;
  }
  // The same lanterns as a texture for the shaders: five per box.
  const lampData = new Float32Array(GRID.n * GRID.each * GRID.n * GRID.levels * 4);
  for (let y = 0; y < GRID.levels; y++) for (let z = 0; z < GRID.n; z++) for (let x = 0; x < GRID.n; x++) {
    const lo = [x * GRID.cell - GRID.half, y * GRID.rise + GRID.floor, z * GRID.cell - GRID.half], size = [GRID.cell, GRID.rise, GRID.cell];
    const gap = (l) => Math.hypot(...[l.x, l.y, l.z].map((v, i) => Math.max(0, lo[i] - v, v - lo[i] - size[i])));
    const middle = (l) => Math.hypot(l.x - lo[0] - size[0] / 2, l.y - lo[1] - size[1] / 2, l.z - lo[2] - size[2] / 2);
    grove.lamps.map((l, id) => ({ ...l, id })).filter((l) => gap(l) < LAMP_REACH).sort((a, b) => middle(a) - middle(b)).slice(0, GRID.each)
      .forEach((l, i) => lampData.set([l.x, l.y, l.z, l.id + Math.min(0.99, l.power / 2)], ((z + y * GRID.n) * GRID.n * GRID.each + x * GRID.each + i) * 4));
  }
  const lampMap = new THREE.DataTexture(lampData, GRID.n * GRID.each, GRID.n * GRID.levels, THREE.RGBAFormat, THREE.FloatType);
  lampMap.needsUpdate = true;
  uniforms.uLampMap = { value: lampMap };

  // How brightly each lantern burns: 1, or less while a wolf is near.
  const life = new Float32Array(Math.max(1, grove.lamps.length)).fill(1);
  const lifeMap = new THREE.DataTexture(life, life.length, 1, THREE.RedFormat, THREE.FloatType);
  lifeMap.needsUpdate = true;
  uniforms.uLampLife = { value: lifeMap };
  function dim(x, y, z, reach = 5) {
    for (let i = 0; i < grove.lamps.length; i++) {
      const l = grove.lamps[i], d = Math.hypot(l.x - x, l.y - y, l.z - z);
      if (d < reach) life[i] = Math.min(life[i], 0.12 + 0.88 * (d / reach) ** 2);
    }
  }

  // ---------- shade under the blossom ----------
  const { openAt } = canopy;
  const sampled = {};
  // Geometry must already be in world space and have normals.
  function bake(geo) {
    const p = geo.attributes.position, n = geo.attributes.normal, a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (low) a[i * 2] = lampAt(x, y, z, sampled, nx, ny, nz).power;
      a[i * 2 + 1] = 1;
    }
    geo.setAttribute("aBake", new THREE.BufferAttribute(a, 2));
    return geo;
  }
  // Light where something that moves is right now, eased so it never pops.
  function here() {
    const lamp = new THREE.Vector4(0, 1, 0, 0), open = { value: 1 }, l = {};
    return {
      lamp: { value: lamp }, open,
      update(x, y, z, k = 0.2) {
        lampAt(x, y, z, l);
        lamp.x += (l.x - lamp.x) * k; lamp.y += (l.y - lamp.y) * k; lamp.z += (l.z - lamp.z) * k; lamp.w += (Math.min(1.6, l.power) - lamp.w) * k;
        open.value += (openAt(x, y, z) - open.value) * k;
      },
    };
  }

  // ---------- materials ----------
  // Adds lantern light, dapples and the shared air to a built-in lit material.
  // baked: the geometry went through bake(). extra(shader): your own additions. moon: how much brighter
  // moonlight is than the shade beside it; high out of doors, so that shadows have clear shapes.
  function patch(mat, { baked = true, extra, moon = 2.5 } = {}) {
    mat.fog = false;
    if (low) mat.defines = { ...mat.defines, LOW_LIGHT: "" };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${baked ? "attribute vec2 aBake;" : ""} varying vec2 vBake; varying vec3 vWorld;`)
        .replace("#include <fog_vertex>", `
          vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          vWorld = (modelMatrix * wp).xyz; vBake = ${baked ? "aBake" : "vec2(0.0, 1.0)"};`);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\n${pars}\nvarying vec2 vBake; varying vec3 vWorld;`)
        .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
          vec3 facing = inverseTransformDirection(normalize(vNormal), viewMatrix), reached = moonThrough(vWorld + facing * 0.06); float broken = reached.r, above = skyLeft(vWorld + facing * 0.4);
          reflectedLight.directDiffuse *= reached * ${moon.toFixed(2)}; reflectedLight.directSpecular *= reached;
          reflectedLight.indirectDiffuse *= mix(vec3(0.42, 0.36, 0.50), vec3(1.08), above)${moon > 1 ? " * mix(vec3(0.60, 0.53, 0.82), vec3(1.0), broken)" : ""}; // less sky under the blossom, and what is left has been between the petals
          #ifdef LOW_LIGHT
            float lantern = vBake.x;
          #else
            float lantern = lanterns(vWorld, inverseTransformDirection(normal, viewMatrix));
          #endif
          reflectedLight.indirectDiffuse += diffuseColor.rgb * uLamp * lantern * uLampPower;
          // Where the girl stands: a soft shade under her feet, wider and paler as she rises, and a little light from her stone.
          vec3 feet = vWorld - uGirl; float drop = max(-feet.y, 0.0), wide = 0.30 + 0.10 * drop;
          float under = 0.82 * exp(-drop * 0.7) * smoothstep(0.16, 0.0, feet.y) * exp(-dot(feet.xz, feet.xz) / (wide * wide));
          // Her shadow, and a wolf's. It takes some of the sky's light away as well, or it would drown in all the petals.
          float own = 1.0;
          #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
            if (receiveShadow) own = mix(1.0, getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity, directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]), broken);
          #endif
          reflectedLight.indirectDiffuse *= mix(vec3(0.46, 0.40, 0.66), vec3(1.0), own); own *= 1.0 - under;
          reflectedLight.directDiffuse *= 1.0 - under; reflectedLight.indirectDiffuse *= 1.0 - under; reflectedLight.directSpecular *= 1.0 - under;
          vec3 toStone = feet - vec3(0.0, 1.1, 0.0);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.88, 0.66) * 0.10 / (0.5 + dot(toStone, toStone) * 1.4) * (1.0 - under);`)
        .replace("#include <fog_fragment>", "gl_FragColor.rgb = atmosphere(gl_FragColor.rgb, vWorld);");
      extra?.(s);
    };
    mat.customProgramCacheKey = () => `look${baked ? 1 : 0}${moon}${extra ? extra.key || extra.toString().length : ""}`;
    return mat;
  }
  function solid({ baked = true, extra, moon, roughness = 0.9, ...rest } = {}) {
    const mat = low ? new THREE.MeshLambertMaterial(rest) : new THREE.MeshStandardMaterial({ roughness, metalness: 0, ...rest });
    return patch(mat, { baked, extra, moon });
  }

  // Characters: two tones with a soft edge, lit by the moon, the nearest lantern and the sky.
  function anime({ color: base = 0xffffff, shade = 0x8888aa, map = null, gloss = 0, glossColor = 0xffffff, rim = 1, step = 0.5, soft: blur = 0.06, side, transparent, alphaTest = 0, here: spot = null } = {}) {
    const mat = new THREE.ShaderMaterial({
      lights: true, side: side ?? THREE.FrontSide, transparent: !!transparent,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...uniforms,
        uBase: { value: new THREE.Color(base) }, uShade: { value: new THREE.Color(shade) }, map: { value: map },
        uGloss: { value: new THREE.Vector4(...new THREE.Color(glossColor).toArray(), gloss) },
        uStep: { value: new THREE.Vector3(step, blur, rim) }, uLampHere: spot?.lamp ?? { value: new THREE.Vector4(0, 1, 0, 0) }, uOpen: spot?.open ?? { value: 1 }, alphaTest: { value: alphaTest },
      },
      defines: { ...(map && { USE_MAP_HERE: "" }), ...(low && { LOW_LIGHT: "" }) },
      vertexShader: /* glsl */ `
        #include <common>
        #include <skinning_pars_vertex>
        #include <morphtarget_pars_vertex>
        #include <shadowmap_pars_vertex>
        varying vec3 vWorld, vN; varying vec2 vUv2;
        void main() {
          #include <beginnormal_vertex>
          #include <morphnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <defaultnormal_vertex>
          #include <begin_vertex>
          #include <morphtarget_vertex>
          #include <skinning_vertex>
          #include <project_vertex>
          #include <worldpos_vertex>
          #include <shadowmap_vertex>
          vUv2 = uv;
          vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wp = instanceMatrix * wp;
          #endif
          vWorld = (modelMatrix * wp).xyz;
          vN = inverseTransformDirection(transformedNormal, viewMatrix);
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <packing>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        ${pars}
        uniform vec3 uBase, uShade, uStep; uniform vec4 uGloss, uLampHere; uniform sampler2D map; uniform float alphaTest, uOpen;
        varying vec3 vWorld, vN; varying vec2 vUv2;
        void main() {
          vec4 t = vec4(1.0);
          #ifdef USE_MAP_HERE
            t = texture2D(map, vUv2);
            if (t.a < alphaTest) discard;
          #endif
          vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), V = normalize(cameraPosition - vWorld);
          float sun = dot(N, uKeyDir) * 0.5 + 0.5;
          float lit = smoothstep(uStep.x - uStep.y, uStep.x + uStep.y, sun) * mix(1.0, getShadowMask() * moonThrough(vWorld).r, 0.85);
          vec3 light = uBase * t.rgb, dark = uShade * t.rgb;
          vec3 c = mix(dark, light, lit) * mix(uSky * uSkyPower * 0.62, uMoon * uMoonPower * 0.52, lit);
          // A warm, saturated line where light turns to shade: the thing that makes skin look alive.
          c += light * vec3(0.55, 0.12, 0.16) * (lit * (1.0 - lit) * 4.0) * 0.35;
          c += dark * uBounce * max(-N.y, 0.0) * 0.5;
          float w = dot(N, uLampHere.xyz) * 0.5 + 0.5;
          c += light * uLamp * uLampPower * uLampHere.w * (smoothstep(0.42, 0.58, w) * 0.8 + 0.2 * w);
          float edge = 1.0 - max(dot(N, V), 0.0);
          float back = max(dot(-V, uKeyDir), 0.0) * 0.6 + max(dot(N, uKeyDir), 0.0);
          c += uMoon * uMoonPower * uStep.z * smoothstep(0.58, 0.78, edge) * back * 0.55;
          if (uGloss.w > 0.0) {
            vec3 H = normalize(V + uKeyDir);
            float band = pow(max(0.0, 1.0 - abs(dot(N, vec3(0.0, 1.0, 0.0)) - 0.55) * 3.2), 3.0) * max(dot(N, V), 0.0);
            c += uGloss.rgb * uGloss.w * (band * 0.5 + pow(max(dot(N, H), 0.0), 40.0) * 0.7);
          }
          gl_FragColor = vec4(atmosphere(c, vWorld), t.a);
        }`,
    });
    return mat;
  }

  function outline(width = 0.006, tint = art.mio.outline) {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { ...uniforms, uWidth: { value: width }, uTint: { value: new THREE.Color(tint) } },
      vertexShader: /* glsl */ `
        #include <common>
        #include <skinning_pars_vertex>
        uniform float uWidth; varying vec3 vWorld;
        void main() {
          #include <beginnormal_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <begin_vertex>
          #include <skinning_vertex>
          vec4 w = modelMatrix * vec4(transformed, 1.0);
          float d = length(w.xyz - cameraPosition);
          // Same thickness on screen at any distance, up to a point.
          w.xyz += normalize(mat3(modelMatrix) * objectNormal) * uWidth * clamp(d * 0.22, 0.4, 2.4);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `${pars}\nuniform vec3 uTint; varying vec3 vWorld; void main(){ gl_FragColor = vec4(atmosphere(uTint * 0.35, vWorld), 1.0); }`,
    });
  }

  const flat = new THREE.Vector3();
  function update(dt = 0) {
    let changed = false;
    for (let i = 0; i < life.length; i++) if (life[i] < 1) { life[i] = Math.min(1, life[i] + dt * 0.8); changed = true; }
    if (changed) lifeMap.needsUpdate = true;
    uniforms.uMoonPower.value = num.moonPower;
    uniforms.uSkyPower.value = num.skyPower;
    uniforms.uFlower.value.w = 0; uniforms.uHers.value.set(0.68, 1.5, 1);             // the trees may glow and sink into shade, she keeps the colours she was drawn with
    uniforms.uLampPower.value = num.lampPower;
    uniforms.uFog.value.set(num.fog, -1.5, 0.17, num.haze);
    const up = (num.moonUp * Math.PI) / 180;
    shared.uMoonDir.value.set(0, Math.sin(up), -Math.cos(up));
    key.intensity = num.moonPower * 1.25;
    soft.intensity = num.skyPower * 1.5;
    if (key.castShadow) {
      const g = ctx.state.girl; key.shadow.intensity = 1;
      flat.set(g.x, g.y + 0.8, g.z);
      // Move in whole steps, or the edges of shadows crawl.
      const step = (key.shadow.camera.right * 2) / key.shadow.mapSize.x * 4;
      flat.set(Math.round(flat.x / step) * step, Math.round(flat.y / step) * step, Math.round(flat.z / step) * step);
      key.target.position.copy(flat);
      key.position.copy(flat).addScaledVector(uniforms.uKeyDir.value, 60);
    }
  }
  update();

  return { lights: { key, soft }, uniforms, glsl: { pars }, noise, solid, patch, anime, outline, bake, here, lampAt, openAt, canopy, dim, lamp: (i) => life[i], update, dispose() { noise.dispose(); lampMap.dispose(); lifeMap.dispose(); canopy.dispose(); }, low };
}

// The magatama: a comma of light. Points of its outline, unit height, y up, counter-clockwise.
export function beadPoints(steps = 48) {
  // A round head at the top, and a tail that curls down to the left and tapers to a point.
  const out = [];
  const head = { x: 0.04, y: 0.24, r: 0.25 };
  for (let i = 0; i <= steps / 2; i++) { // around the head, from its inner side over the top to its outer side
    const a = Math.PI * (1.12 - (1.42 * i) / (steps / 2));
    out.push([head.x + Math.cos(a) * head.r, head.y + Math.sin(a) * head.r]);
  }
  const outer = out[out.length - 1], tip = [-0.3, -0.5], inner = out[0];
  const curve = (a, c, d, b, n) => { for (let i = 1; i <= n; i++) { const t = i / n, s = 1 - t; out.push([0, 1].map((k) => s * s * s * a[k] + 3 * s * s * t * c[k] + 3 * s * t * t * d[k] + t * t * t * b[k])); } };
  curve(outer, [0.3, -0.12], [0.08, -0.42], tip, steps / 4);
  curve(tip, [-0.1, -0.36], [0.0, -0.1], inner, steps / 4);
  return out.reverse();
}

function makeNoise(THREE, size) {
  const rnd = mulberry(99), data = new Uint8Array(size * size * 4);
  const lattice = (n) => { const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd(); return g; };
  const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const sampler = (n) => {
    const g = lattice(n);
    return (u, v) => {
      const x = u * n, y = v * n, x0 = Math.floor(x), y0 = Math.floor(y), fx = smooth(x - x0), fy = smooth(y - y0);
      const at = (a, b) => g[(((b % n) + n) % n) * n + (((a % n) + n) % n)];
      return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
    };
  };
  const a = [4, 8, 16, 32, 64].map(sampler), b = [32, 64, 128].map(sampler);
  const CELLS = 12, pts = Array.from({ length: CELLS * CELLS }, () => [rnd(), rnd()]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    let f = 0, amp = 0.5, ridge = 0;
    for (const s of a) { const n = s(u, v); f += n * amp; ridge += (1 - Math.abs(n * 2 - 1)) * amp; amp *= 0.5; }
    const fine = b[0](u, v) * 0.5 + b[1](u, v) * 0.3 + b[2](u, v) * 0.2;
    let near = 9;
    const cx = Math.floor(u * CELLS), cy = Math.floor(v * CELLS);
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const [px, py] = pts[((cy + j + CELLS) % CELLS) * CELLS + ((cx + k + CELLS) % CELLS)];
      near = Math.min(near, Math.hypot(cx + k + px - u * CELLS, cy + j + py - v * CELLS));
    }
    data[i] = Math.min(255, f * 262); data[i + 1] = fine * 255; data[i + 2] = Math.min(255, near * 230); data[i + 3] = Math.min(255, ridge * 262);
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
