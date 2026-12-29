export const petalTints = (color) => ({ uFace: { value: color.petal }, uBack: { value: color.petalBack }, uThrough: { value: color.glowThrough } });

// The outline of a petal, the light on it, and how it tumbles.
export function petalPaint(look) {
  // How far inside the outline a point is: narrow at the foot, round above, a notch at the tip.
  const outline = `
    float inside(vec2 q) {
      float t = q.y * 0.5 + 0.5, w = 0.10 + 0.60 * sin(3.1416 * min(1.0, pow(t, 0.85) * 0.90)), tip = 0.98 - 0.24 * exp(-q.x * q.x * 45.0) - 0.22 * q.x * q.x;
      return min(w - abs(q.x), (tip - t) * 1.6);
    }`;
  const paint = `
    ${look.glsl.pars} ${outline}
    uniform vec3 uFace, uBack, uThrough; varying vec3 vN, vWorld; varying float vFade, vGlow, vTint, vMoon; varying vec2 vP;
    void main() {
      float d = inside(vP), a = clamp(d / max(fwidth(d), 1e-4) + 0.5, 0.0, 1.0);
      if (vFade < 0.02 || a < 0.1) discard;
      vec3 N = normalize(vN), V = normalize(vWorld - cameraPosition);
      if (dot(N, V) > 0.0) N = -N;
      float sun = dot(N, uKeyDir) * 0.5 + 0.5, through = pow(max(dot(V, uKeyDir), 0.0), 2.0);
      vec3 base = mix(uFace, uBack, gl_FrontFacing ? vTint * 0.7 : 1.0); base = mix(base * uBack, base, smoothstep(-1.0, 0.2, vP.y)); // pinker at the foot
      // vMoon: the moonlight the 80 layers above have left for it. Falling through a beam it lights up.
      vec3 c = base * (mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * 0.55 + uMoon * uMoonPower * (0.06 + 0.62 * smoothstep(0.45, 0.8, sun)) * vMoon) + uThrough * uMoon * uMoonPower * (0.12 + through) * 0.42 * vMoon;
      c += uMoon * uMoonPower * pow(max(dot(reflect(V, N), uKeyDir), 0.0), 14.0) * 0.9 * vMoon; // a glint as it turns to the moon
      c += base * uLamp * uLampPower * vGlow;
      c *= min(1.0, 2.4 / max(c.r, 0.001)); // a petal seen on edge must not flare up like a tube of light
      gl_FragColor = vec4(atmosphere(c, vWorld), a);
    }`;
  const turn = `
    vec3 spin(vec3 p, vec3 a) { float c = cos(a.x), s = sin(a.x); p.yz = mat2(c, s, -s, c) * p.yz; c = cos(a.y); s = sin(a.y); p.xz = mat2(c, s, -s, c) * p.xz; c = cos(a.z); s = sin(a.z); p.xy = mat2(c, s, -s, c) * p.xy; return p; }`;
  const beside = `
    // 0 for a petal that would lie on Ten-chan in the picture.
    float beside(vec3 p) {
      vec3 to = p - cameraPosition; vec2 her = uGirl.xz - cameraPosition.xz; float far = max(length(her), 0.01), on = max(dot(to.xz, her) / far, 0.05);
      float side = abs(to.x * her.y - to.z * her.x) / on, high = cameraPosition.y + to.y * far / on - uGirl.y; // where it is seen, measured at her distance
      return 1.0 - step(on, far) * smoothstep(0.46, 0.30, side) * smoothstep(-0.15, 0.0, high) * smoothstep(1.80, 1.62, high);
    }`;
  return { outline, paint, turn, beside };
}

// Falling petals in a box that travels with the camera, moved on the graphics
// card; the ones that react to her are in swarm.js. `burst` throws extra ones: a landing, a wolf breaking out of the blossom.
export function createPetals(ctx) {
  const { THREE, scene, palette, shared, quality, look } = ctx;
  const { color, num } = palette, { uniforms } = look;
  const COUNT = { low: 2400, mid: 4500, high: 7000 }[quality], BOX = 26, SPARKS = 1500, CLOSE = { low: 300, mid: 600, high: 900 }[quality], NEAR = { low: 6, mid: 10, high: 14 }[quality];
  const shape = (n) => {
    const g = new THREE.InstancedBufferGeometry();
    // Two triangles; the outline with its notch is cut out by the shader.
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.75, -1, 0, 0.75, -1, 0, 0.75, 1, 0, -0.75, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const s = new Float32Array(n * 4);
    for (let i = 0; i < s.length; i++) s[i] = ctx.rng();
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(s, 4));
    g.instanceCount = n;
    return g;
  };
  const { outline, paint, turn, beside } = petalPaint(look);
  const tints = petalTints(color);
  const drift = { value: new THREE.Vector3() }, share = { value: 1 }, dry = { value: new THREE.Vector4(0, 0, 0, 1) }; // dry: no petal falls behind this plane, which is Grandma's room
  // box: they fill a cube that reaches this far from the camera; small, large: from half a petal's length to this.
  const rain = (count, box, small, large) => new THREE.Mesh(shape(count), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...uniforms, ...tints, uDrift: drift, uShare: share, uDry: dry },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime, uShare; uniform vec3 uDrift, uGirl; uniform vec4 uDry; varying vec3 vN, vWorld; varying float vFade, vGlow, vTint, vMoon; varying vec2 vP; ${look.canopy.glsl} ${turn} ${beside}
      void main() {
        const float B = ${box.toFixed(1)}; vec4 s = aSeed; float t = uTime * (0.7 + 0.6 * s.w) + s.x * 40.0;
        vec3 p = s.xyz * 2.0 * B; p.y -= uTime * (0.55 + 0.5 * s.w); p += uDrift * (0.7 + 0.6 * s.w);
        p += vec3(sin(t * 1.1) + 0.4 * sin(t * 2.7), 0.25 * sin(t * 1.9), cos(t * 0.9) + 0.4 * cos(t * 2.3)) * 0.55;
        p.xz += 0.9 * sin(p.zx * 0.42 + vec2(uTime * 0.37, uTime * 0.29) + p.y * 0.3); // currents in the air gather them into streams
        p = mod(p - cameraPosition + B, 2.0 * B) - B; float d = length(p);
        vec3 a = vec3(t * (0.8 + 1.8 * s.y), t * (1.6 - 1.2 * s.z) + s.y * 6.0, s.z * 6.0 + sin(t) * 0.8); // some tumble, some only sway round
        vP = position.xy; vTint = fract(s.x * 13.7); float size = mix(${small.toFixed(3)}, ${large.toFixed(3)}, s.w * s.w); size = max(size, d * 0.0013) * smoothstep(0.5, 2.0, d) * beside(cameraPosition + p);
        vN = spin(vec3(-position.x * 0.8, 0.0, 1.0), a); vWorld = cameraPosition + p + spin(position, a) * size;
        vFade = step(fract(s.w * 7.31) * 0.999, uShare) * smoothstep(B, B * 0.8, d) * smoothstep(0.35, 0.8, d) * step(0.0, dot(vec4(vWorld, 1.0), uDry)); vGlow = 0.10 + 0.25 * s.y * smoothstep(16.0, 4.0, vWorld.y); vMoon = 0.12 + 1.05 * moonLeft(cameraPosition + p);
        gl_Position = vFade < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: paint,
  }));
  // One shower that fills the whole view, and a thick one close by, where a petal is large enough to see it turn.
  const fall = rain(COUNT, BOX, 0.030, 0.066), shower = rain(CLOSE, 8.5, 0.034, 0.074);
  for (const m of [fall, shower]) { m.frustumCulled = false; m.layers.set(1); scene.add(m); } // not in the lake's mirror

  // A few that pass close to the camera, large and out of focus. They cover little and never lie on the girl.
  const close = new THREE.Mesh(shape(NEAR), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { ...uniforms, ...tints, uDrift: drift, uDry: dry },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime; uniform vec3 uDrift; uniform vec4 uDry; varying vec2 vP; varying float vShow, vSoft; ${turn}
      void main() {
        const float B = 3.2; vec4 s = aSeed; float t = uTime * (0.35 + 0.3 * s.w) + s.x * 40.0;
        vec3 p = s.xyz * 2.0 * B; p.y -= uTime * (0.35 + 0.25 * s.w); p += uDrift * 0.8 + vec3(sin(t), 0.2 * sin(t * 1.7), cos(t * 0.8)) * 0.4;
        p = mod(p - cameraPosition + B, 2.0 * B) - B; float d = length(p), wide = 0.026 + 0.02 * s.w;
        vP = position.xy * 1.35; vSoft = mix(0.42, 0.16, smoothstep(0.8, 2.6, d));
        vec3 a = vec3(0.7 * sin(t * 1.3), 0.9 * sin(t * 0.9 + s.y * 6.0), s.z * 6.0 + t * 0.5), w = cameraPosition + p; mat3 eye = mat3(viewMatrix);
        w += (spin(position * 1.35, a) * wide) * eye; vec4 clip = projectionMatrix * viewMatrix * vec4(w, 1.0);
        float mid = smoothstep(0.22, 0.60, length(clip.xy / max(clip.w, 0.01))); // the middle of the picture is hers
        vShow = smoothstep(0.7, 1.2, d) * smoothstep(B, B * 0.7, d) * mid * step(0.0, dot(vec4(w, 1.0), uDry)); gl_Position = vShow < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : clip;
      }`,
    fragmentShader: /* glsl */ `
      ${outline} uniform vec3 uFace, uBack, uSky, uMoon, uThrough; varying vec2 vP; varying float vShow, vSoft;
      void main() { float a = smoothstep(-vSoft, vSoft, inside(vP)); if (a < 0.01) discard; gl_FragColor = vec4(mix(uBack, uFace, smoothstep(-1.0, 1.0, vP.y)) * mix(uSky, uMoon, 0.5) * 0.62 + uThrough * 0.10, a * vShow * 0.62); }`,
  }));
  close.frustumCulled = false; close.layers.set(1); close.renderOrder = 5; close.visible = !ctx.reducedMotion;
  scene.add(close);

  // Bursts: a ring of petals that are thrown, slow down and then drift.
  const geo = shape(SPARKS), from = new Float32Array(SPARKS * 4).fill(-99), vel = new Float32Array(SPARKS * 4);
  geo.setAttribute("aFrom", new THREE.InstancedBufferAttribute(from, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("aVel", new THREE.InstancedBufferAttribute(vel, 4).setUsage(THREE.DynamicDrawUsage));
  const thrown = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, alphaToCoverage: true, uniforms: { ...uniforms, ...tints },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed, aFrom, aVel; uniform float uTime; uniform vec3 uGirl; uniform vec4 uWind; varying vec3 vN, vWorld; varying float vFade, vGlow, vTint, vMoon; varying vec2 vP; ${look.canopy.glsl} ${turn} ${beside}
      void main() {
        vP = position.xy; vTint = aSeed.z; float t = uTime - aFrom.w, life = 2.6 + aSeed.w; vFade = step(0.0, t) * step(t, life) * smoothstep(life, life - 0.8, t);
        float slow = (1.0 - exp(-t * 2.6)) / 2.6; vec3 p = aFrom.xyz + aVel.xyz * slow + uWind.xyz * uWind.w * t * 0.9; p.y += (aVel.w - 0.55 * min(t, 1.0)) * t; // aVel.w: some are carried upward
        p += vec3(sin(t * 3.0 + aSeed.x * 9.0), 0.0, cos(t * 2.6 + aSeed.y * 9.0)) * 0.16 * min(t, 1.5);
        // Small close to the camera, or they would hide her.
        vec3 a = aSeed.xyz * 6.28 + vec3(5.0, 3.6, 2.0) * t; vN = spin(vec3(-position.x * 0.8, 0.0, 1.0), a);
        vWorld = p + spin(position, a) * mix(0.045, 0.085, aSeed.w) * smoothstep(0.0, 0.08, t) * smoothstep(0.7, 2.8, length(p - cameraPosition)) * beside(p); vGlow = 0.25; vMoon = 0.25 + 0.9 * moonLeft(p);
        gl_Position = vFade < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: paint,
  }));
  thrown.frustumCulled = false; thrown.layers.set(1);
  scene.add(thrown);
  let next = 0, detail = 1, swept = 0, owed = 0; // detail drops below 1 on a slow device
  ctx.events.on("detail", (v) => { detail = v; });
  const wind = shared.uWind.value;
  ctx.events.on("land", ({ mode, x, y, z }) => petals.burst(x, y + 0.1, z, mode === "top" ? 1 : 0.35));
  ctx.events.on("jump", ({ leap, x, y, z }) => petals.burst(x, y + 0.1, z, leap ? 1 : 0.25, 0, leap ? 5 : 0, 0));
  const throwOne = (x, y, z, vx, vy, vz, lift = 0) => { from[next * 4] = x; from[next * 4 + 1] = y; from[next * 4 + 2] = z; from[next * 4 + 3] = ctx.state.time; vel[next * 4] = vx; vel[next * 4 + 1] = vy; vel[next * 4 + 2] = vz; vel[next * 4 + 3] = lift; next = (next + 1) % SPARKS; };
  const petals = {
    dry,
    // Two ribbons of petals that wind upward around (x, z), for the picture behind the title.
    // They end at her head, or the wind would carry them across the piece the moon is missing.
    spiral(x, y, z, t, dt) {
      const r = ctx.rng;
      for (owed += dt * 90 * detail; owed > 1; owed--) {
        const s = ((t * 0.30 + (owed % 2 < 1 ? 0 : 0.5)) % 1), a = t * 2.4 + (owed % 2 < 1 ? 0 : 3.1416) + r() * 0.5, w = 0.55 + 1.0 * s + 0.14 * r();
        throwOne(x + Math.cos(a) * w, y + 1.7 * s + 0.2 * r(), z + Math.sin(a) * w, -Math.sin(a) * 1.1, 0.3, Math.cos(a) * 1.1, 0.62 - 0.5 * s + 0.15 * r());
      }
      geo.attributes.aFrom.needsUpdate = geo.attributes.aVel.needsUpdate = true;
    },
    // strength 1 is about a hundred petals; dx, dy, dz push them one way.
    // wide: how far apart they start.
    burst(x, y, z, strength = 0.5, dx = 0, dy = 0, dz = 0, wide = 0.3) {
      const n = Math.min(160, Math.ceil(strength * 100)), now = ctx.state.time;
      for (let i = 0; i < n; i++, next = (next + 1) % SPARKS) {
        const a = ctx.rng() * 6.283, u = ctx.rng() * 1.4 - 0.5, r = Math.sqrt(Math.max(0, 1 - u * u)), s = (2 + 5 * ctx.rng()) * (0.6 + strength * 0.6);
        from.set([x + Math.cos(a) * wide, y + u * wide * 0.7, z + Math.sin(a) * wide, now], next * 4);
        vel.set([Math.cos(a) * r * s + dx, u * s + dy, Math.sin(a) * r * s + dz, 0], next * 4);
      }
      geo.attributes.aFrom.needsUpdate = geo.attributes.aVel.needsUpdate = true;
    },
    update(dt, t) {
      wind.set(0.8, 0.02, 0.6, 0.3 + 0.14 * Math.sin(t * 0.31) + 0.1 * Math.sin(t * 0.83 + 2));
      drift.value.addScaledVector(wind, dt * wind.w * 3.2);
      share.value = num.petals * detail;
      // A ribbon of petals follows her through the air.
      const g = ctx.state.girl;
      if (g.mode === "air" && ctx.state.phase === "play") {
        const r = ctx.rng; owed += dt * (g.leap ? 190 : 120) * detail;
        for (; owed > 1; owed--) { const a = r() * 6.283, w = 0.10 + 0.22 * r(); throwOne(g.x + Math.cos(a) * w, g.y + 0.25 + 0.9 * r(), g.z + Math.sin(a) * w, Math.cos(a) * 0.9, (g.vy || 0) * 0.16 + r() - 0.3, Math.sin(a) * 0.9); }
        geo.attributes.aFrom.needsUpdate = geo.attributes.aVel.needsUpdate = true;
      }
      // The wave of a caught moon throws petals out of every tree it passes.
      const w = shared.uWave.value;
      for (const { crown: c } of ctx.grove.trees) { const d = Math.hypot(c.x - w.x, c.y - w.y, c.z - w.z); if (d > swept && d <= w.w) petals.burst(c.x, c.y + 0.5, c.z, 0.5 * detail, 0, 7, 0, 4.5); }
      swept = Math.max(0, w.w);
      fall.geometry.instanceCount = Math.ceil(COUNT * detail); shower.geometry.instanceCount = Math.ceil(CLOSE * detail);
    },
  };
  return petals;
}
