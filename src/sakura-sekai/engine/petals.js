// Falling petals in a box that travels with the camera, moved on the graphics
// card. `burst` throws extra ones: a landing, a wolf breaking out of the blossom.
export function createPetals(ctx) {
  const { THREE, scene, palette, shared, quality, look } = ctx;
  const { color, num } = palette, { uniforms } = look;
  const COUNT = { low: 3000, mid: 7000, high: 11000 }[quality], BOX = 26, SPARKS = 600;
  const shape = (n) => {
    const g = new THREE.InstancedBufferGeometry();
    // A cupped petal with a notch.
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 0.62, -0.1, 0.22, 0.42, 0.8, 0.1, 0, 0.56, -0.02, -0.42, 0.8, 0.1, -0.62, -0.1, 0.22], 3));
    g.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 5, 3, 4, 5]);
    const s = new Float32Array(n * 4);
    for (let i = 0; i < s.length; i++) s[i] = ctx.rng();
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(s, 4));
    g.instanceCount = n;
    return g;
  };
  const paint = `
    ${look.glsl.pars}
    uniform vec3 uFace, uBack, uThrough; varying vec3 vN, vWorld; varying float vFade, vGlow;
    void main() {
      if (vFade < 0.02) discard;
      vec3 N = normalize(vN), V = normalize(vWorld - cameraPosition);
      if (dot(N, V) > 0.0) N = -N;
      float sun = dot(N, uKeyDir) * 0.5 + 0.5, through = pow(max(dot(V, uKeyDir), 0.0), 2.0);
      vec3 base = gl_FrontFacing ? uFace : uBack;
      vec3 c = base * (mix(uBounce, uSky, N.y * 0.5 + 0.5) * uSkyPower * 0.55 + uMoon * uMoonPower * (0.12 + 0.5 * smoothstep(0.45, 0.8, sun))) + uThrough * uMoon * uMoonPower * through * 0.4;
      c += base * uLamp * uLampPower * vGlow;
      gl_FragColor = vec4(atmosphere(c, vWorld), 1.0);
    }`;
  const turn = `
    vec3 spin(vec3 p, vec3 a) { float c = cos(a.x), s = sin(a.x); p.yz = mat2(c, s, -s, c) * p.yz; c = cos(a.y); s = sin(a.y); p.xz = mat2(c, s, -s, c) * p.xz; c = cos(a.z); s = sin(a.z); p.xy = mat2(c, s, -s, c) * p.xy; return p; }`;
  const tints = { uFace: { value: color.petal }, uBack: { value: color.petalBack }, uThrough: { value: color.glowThrough } };
  const drift = { value: new THREE.Vector3() }, share = { value: 1 }, dry = { value: new THREE.Vector4(0, 0, 0, 1) }; // dry: no petal falls behind this plane, which is Grandma's room
  const fall = new THREE.Mesh(shape(COUNT), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...uniforms, ...tints, uDrift: drift, uShare: share, uDry: dry },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime, uShare; uniform vec3 uDrift; uniform vec4 uDry; varying vec3 vN, vWorld; varying float vFade, vGlow; ${turn}
      void main() {
        const float B = ${BOX.toFixed(1)}; vec4 s = aSeed; float t = uTime * (0.7 + 0.6 * s.w) + s.x * 40.0;
        vec3 p = s.xyz * 2.0 * B; p.y -= uTime * (0.55 + 0.5 * s.w); p += uDrift * (0.7 + 0.6 * s.w);
        p += vec3(sin(t * 1.1) + 0.4 * sin(t * 2.7), 0.25 * sin(t * 1.9), cos(t * 0.9) + 0.4 * cos(t * 2.3)) * 0.55;
        p = mod(p - cameraPosition + B, 2.0 * B) - B; float d = length(p);
        vec3 a = vec3(t * 1.7, t * 1.1 + s.y * 6.0, s.z * 6.0 + sin(t) * 0.8);
        float size = mix(0.036, 0.062, s.w); size = max(size, d * 0.0013);
        vN = spin(vec3(0.0, 0.0, 1.0), a); vWorld = cameraPosition + p + spin(position, a) * size;
        vFade = step(fract(s.w * 7.31) * 0.999, uShare) * smoothstep(B, B * 0.8, d) * smoothstep(0.35, 0.8, d) * step(0.0, dot(vec4(vWorld, 1.0), uDry)); vGlow = 0.10 + 0.25 * s.y * smoothstep(16.0, 4.0, vWorld.y);
        gl_Position = vFade < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: paint,
  }));
  fall.frustumCulled = false;
  scene.add(fall);

  // Bursts: a ring of petals that are thrown, slow down and then drift.
  const geo = shape(SPARKS), from = new Float32Array(SPARKS * 4).fill(-99), vel = new Float32Array(SPARKS * 4);
  geo.setAttribute("aFrom", new THREE.InstancedBufferAttribute(from, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute("aVel", new THREE.InstancedBufferAttribute(vel, 4).setUsage(THREE.DynamicDrawUsage));
  const thrown = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...uniforms, ...tints },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed, aFrom, aVel; uniform float uTime; uniform vec4 uWind; varying vec3 vN, vWorld; varying float vFade, vGlow; ${turn}
      void main() {
        float t = uTime - aFrom.w, life = 2.6 + aSeed.w; vFade = step(0.0, t) * step(t, life) * smoothstep(life, life - 0.8, t);
        float slow = (1.0 - exp(-t * 2.6)) / 2.6; vec3 p = aFrom.xyz + aVel.xyz * slow + uWind.xyz * uWind.w * t * 0.9; p.y -= 0.55 * t * min(t, 1.0);
        p += vec3(sin(t * 3.0 + aSeed.x * 9.0), 0.0, cos(t * 2.6 + aSeed.y * 9.0)) * 0.16 * min(t, 1.5);
        vec3 a = aSeed.xyz * 6.28 + vec3(5.0, 3.6, 2.0) * t; vN = spin(vec3(0.0, 0.0, 1.0), a);
        vWorld = p + spin(position, a) * mix(0.045, 0.085, aSeed.w) * smoothstep(0.0, 0.08, t); vGlow = 0.25;
        gl_Position = vFade < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: paint,
  }));
  thrown.frustumCulled = false;
  scene.add(thrown);
  let next = 0, detail = 1; // detail drops below 1 on a slow device
  ctx.events.on("detail", (v) => { detail = v; });
  const wind = shared.uWind.value;
  ctx.events.on("land", ({ mode, x, y, z }) => petals.burst(x, y + 0.1, z, mode === "top" ? 1 : 0.35));
  ctx.events.on("jump", ({ leap, x, y, z }) => petals.burst(x, y + 0.1, z, leap ? 1 : 0.25, 0, leap ? 5 : 0, 0));
  const petals = {
    dry,
    // strength 1 is about a hundred petals; dx, dy, dz push them one way.
    burst(x, y, z, strength = 0.5, dx = 0, dy = 0, dz = 0) {
      const n = Math.min(160, Math.ceil(strength * 100)), now = ctx.state.time;
      for (let i = 0; i < n; i++, next = (next + 1) % SPARKS) {
        const a = ctx.rng() * 6.283, u = ctx.rng() * 1.4 - 0.5, r = Math.sqrt(Math.max(0, 1 - u * u)), s = (2 + 5 * ctx.rng()) * (0.6 + strength * 0.6);
        from.set([x + Math.cos(a) * 0.3, y + u * 0.2, z + Math.sin(a) * 0.3, now], next * 4);
        vel.set([Math.cos(a) * r * s + dx, u * s + dy, Math.sin(a) * r * s + dz, 0], next * 4);
      }
      geo.attributes.aFrom.needsUpdate = geo.attributes.aVel.needsUpdate = true;
    },
    update(dt, t) {
      wind.set(0.8, 0.02, 0.6, 0.3 + 0.14 * Math.sin(t * 0.31) + 0.1 * Math.sin(t * 0.83 + 2));
      drift.value.addScaledVector(wind, dt * wind.w * 3.2);
      share.value = num.petals * detail;
      fall.geometry.instanceCount = Math.ceil(COUNT * detail);
    },
  };
  return petals;
}
