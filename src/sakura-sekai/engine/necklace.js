// The necklace: Grandma's piece of the moon on a red braided cord. Built once and
// used twice: round Ten-chan's neck, and in Grandma's hands in the opening.
export function createNecklace(ctx) {
  const { THREE, look, palette } = ctx, v = new THREE.Vector3(), w = new THREE.Vector3();
  const glow = { value: 0.3 }, owned = [];

  // The stone: a ball that thins out along a curl, with the outline of the piece the
  // moon has lost (see beadPoints in look.js). One unit tall, its middle at 0.
  function stoneGeometry() {
    const AROUND = 28, CAP = 9, ALONG = 26, path = [[0.04, 0.24], [0.15, -0.11], [-0.01, -0.39], [-0.3, -0.5]];
    const at = (t, k) => { const s = 1 - t; return s * s * s * path[0][k] + 3 * s * s * t * path[1][k] + 3 * s * t * t * path[2][k] + t * t * t * path[3][k]; };
    const P = [], I = [], rings = [];
    for (let i = 0; i <= CAP; i++) { const a = (Math.PI / 2) * (1 - i / CAP); rings.push([0, Math.sin(a) * 0.25, Math.cos(a) * 0.25]); } // the round head
    for (let i = 1; i <= ALONG; i++) { const t = i / ALONG; rings.push([t, 0, 0.25 * (1 - t) ** 1.05 + 0.012 * (1 - t ** 8)]); }
    rings.forEach(([t, before, r]) => {
      const tx = at(t + 0.01, 0) - at(t, 0), ty = at(t + 0.01, 1) - at(t, 1), l = Math.hypot(tx, ty), dx = tx / l, dy = ty / l;
      for (let j = 0; j <= AROUND; j++) { const a = (j / AROUND) * Math.PI * 2; P.push(at(t, 0) - dx * before - dy * Math.cos(a) * r, at(t, 1) - dy * before + dx * Math.cos(a) * r, Math.sin(a) * r * 0.62); }
    });
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < AROUND; j++) { const a = i * (AROUND + 1) + j, b = a + AROUND + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  const HOLE = [0.045, 0.29, 0.07]; // where the cord goes through, and how wide
  const stoneMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...look.uniforms, uGlow: glow, uDisc: { value: palette.color.disc } },
    vertexShader: "varying vec3 vN, vWorld, vAt; void main() { vAt = position; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.0); vWorld = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform float uGlow; uniform vec3 uDisc; varying vec3 vN, vWorld, vAt;
      void main() {
        float hole = length(vAt.xy - vec2(${HOLE[0]}, ${HOLE[1]}));
        if (hole < ${HOLE[2]}) discard;
        vec3 V = normalize(cameraPosition - vWorld), N = normalize(vN); if (!gl_FrontFacing) N = -N;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4), light = dot(N, uKeyDir) * 0.5 + 0.5, breath = 0.92 + 0.08 * sin(uTime * 1.6);
        // Clouds deep inside, and one thin vein: like the face of the moon itself.
        vec2 q = vAt.xy * 0.34 - V.xy * 0.03; float deep = texture2D(uNoise, q + 0.2).r * 0.7 + texture2D(uNoise, q * 2.7).r * 0.3, vein = smoothstep(0.62, 0.8, texture2D(uNoise, vAt.xy * 0.55 + 0.61).a);
        vec3 milk = mix(uDisc * vec3(0.52, 0.60, 0.78), uDisc * vec3(1.0, 0.97, 0.9), smoothstep(0.36, 0.62, deep));
        vec3 c = milk * (0.34 + 0.30 * light + uGlow * breath * (0.35 + 1.05 * deep)) * (1.0 - 0.3 * vein);
        c += uDisc * rim * (0.28 + 0.9 * uGlow) + uDisc * pow(max(dot(reflect(-V, N), uKeyDir), 0.0), 60.0) * 0.9;
        c *= 0.55 + 0.45 * smoothstep(${HOLE[2]}, ${(HOLE[2] + 0.035).toFixed(3)}, hole); // the worn edge of the hole
        if (!gl_FrontFacing) c = uDisc * (0.25 + 0.7 * uGlow);
        gl_FragColor = vec4(atmosphere(c, vWorld), 1.0);
      }`,
  });
  const stoneGeo = stoneGeometry();
  owned.push(stoneGeo, stoneMat);

  // A small halo round the stone she wears. It adds light and hides nothing.
  const haloGeo = new THREE.PlaneGeometry(2, 2), haloMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uGlow: glow, uFull: { value: 1 }, uDisc: { value: palette.color.disc }, uTime: look.uniforms.uTime },
    vertexShader: "varying vec2 vAt; void main() { vAt = position.xy; vec4 p = viewMatrix * modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xyz += normalize(-p.xyz) * 0.05; p.xy += position.xy * 0.17; gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform float uGlow, uFull, uTime; uniform vec3 uDisc; varying vec2 vAt; void main() { float r = dot(vAt, vAt); gl_FragColor = vec4(uDisc * (exp(-r * 9.0) - 0.0002) * smoothstep(1.0, 0.5, r) * uFull * (0.10 + 0.34 * uGlow) * (0.92 + 0.08 * sin(uTime * 1.6)), 1.0); }",
  });
  owned.push(haloGeo, haloMat);

  // The cord: three strands plaited. `loose` says how much of the swing each point takes.
  const cordShader = (swing) => new THREE.ShaderMaterial({
    uniforms: { ...look.uniforms, uRed: { value: new THREE.Color(0xc81e2c) }, uSwing: swing },
    vertexShader: `
      attribute float loose; uniform vec3 uSwing; varying vec3 vN, vWorld; varying vec2 vUv2;
      void main() { vUv2 = uv; vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position + uSwing * loose, 1.0); vWorld = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uRed; varying vec3 vN, vWorld; varying vec2 vUv2;
      void main() {
        float a = fract(vUv2.x + vUv2.y * 2.0), b = fract(vUv2.x - vUv2.y * 2.0), plait = max(abs(a - 0.5), abs(b - 0.5)) * 2.0;
        vec3 N = normalize(vN); float light = smoothstep(0.1, 0.75, dot(N, uKeyDir) * 0.5 + 0.5);
        vec3 c = uRed * mix(1.15, 0.35, smoothstep(0.62, 1.0, plait)) * ((uSky * 0.75 + uBounce * 0.25) * uSkyPower * 0.8 + uMoon * uMoonPower * (0.25 + 0.75 * light));
        gl_FragColor = vec4(atmosphere(c, vWorld), 1.0);
      }`,
  });
  // points: [x, y, z, loose]. thick is a radius in metres.
  function cord(points, { thick = 0.0036, closed = false, sections = 72, swing = { value: new THREE.Vector3() } } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), closed, "centripetal");
    const geo = new THREE.TubeGeometry(curve, sections, thick, 7, closed), n = geo.attributes.position.count, loose = new Float32Array(n), uv = geo.attributes.uv, long = curve.getLength(), last = closed ? points.length : points.length - 1;
    const give = (k) => points[closed ? (k + points.length) % points.length : Math.max(0, Math.min(last, k))][3] ?? 0;
    for (let i = 0; i < n; i++) {
      // Which control point this vertex lies at. In between it is as smooth as the curve itself, or a pulled cord has corners.
      const u = uv.getX(i), t = curve.getUtoTmapping(u, null) * last, a = Math.min(last - 1, Math.floor(t)), f = t - a, l0 = give(a - 1), l1 = give(a), l2 = give(a + 1), l3 = give(a + 2);
      loose[i] = l1 + 0.5 * f * (l2 - l0 + f * (2 * l0 - 5 * l1 + 4 * l2 - l3 + f * (3 * (l1 - l2) + l3 - l0))); uv.setX(i, (u * long) / (thick * 9));
    }
    geo.setAttribute("loose", new THREE.BufferAttribute(loose, 1));
    const mat = cordShader(swing), mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; owned.push(geo, mat);
    return mesh;
  }
  const stone = (size) => { const m = new THREE.Mesh(stoneGeo, stoneMat); m.scale.setScalar(size); return m; };

  // Round her neck. `chest` is her raw bone, still in the pose the model was drawn in;
  // the points lie on her collar and clothes, in metres, seen from the front.
  const SIZE = 0.074, HANG = [0, 1.148, 0.14];
  const HALF = [[0, 1.338, -0.082, 0], [0.05, 1.334, -0.066, 0], [0.079, 1.318, -0.022, 0], [0.083, 1.298, 0.034, 0.02], [0.074, 1.272, 0.083, 0.08], [0.056, 1.238, 0.107, 0.22], [0.036, 1.204, 0.13, 0.5], [0.014, 1.166, 0.139, 0.9]];
  function wear(chest) {
    const group = new THREE.Group(), swing = { value: new THREE.Vector3() };
    const local = ([x, y, z, l]) => { chest.worldToLocal(v.set(x, y, z)); return [v.x, v.y, v.z, l]; };
    const loop = [...HALF, [0, 1.15, 0.141, 1], ...HALF.slice(1).reverse().map(([x, y, z, l]) => [-x, y, z, l])].map(local);
    const knot = new THREE.Vector3(...local([...HANG, 1]));
    group.add(cord(loop, { closed: true, sections: 110, swing }));
    const piece = new THREE.Group(), bead = stone(SIZE), ring = cord([[0, 0.012, 0], [0.007, 0.002, 0.012], [0, -0.0165, 0.0135], [0, -0.019, 0], [0, -0.0165, -0.0135], [-0.007, 0.002, -0.012]].map((p) => [...p, 0]), { closed: true, sections: 26, thick: 0.0028 });
    bead.position.set(-HOLE[0] * SIZE, -HOLE[1] * SIZE - 0.013, 0);
    const halo = new THREE.Mesh(haloGeo, haloMat); halo.position.copy(bead.position); halo.frustumCulled = false; halo.renderOrder = 2;
    piece.add(bead, ring, halo); group.add(piece);
    chest.add(group);

    // It hangs on a spring: it lags behind her as she jumps, and never sinks into her.
    const was = new THREE.Vector3(), speed = new THREE.Vector3(), before = new THREE.Vector3(), off = new THREE.Vector3(), push = new THREE.Vector3(), turn = new THREE.Quaternion(), upright = new THREE.Quaternion();
    let fresh = true, lifted = 0;
    return {
      group, piece,
      // lift: where the stone floats up to, in the world, or null.
      update(dt, lift) {
        chest.localToWorld(w.copy(knot));
        if (dt > 0) {
          if (fresh || w.distanceToSquared(was) > 4) { before.set(0, 0, 0); off.set(0, 0, 0); speed.set(0, 0, 0); was.copy(w); }
          v.subVectors(w, was).divideScalar(dt); push.subVectors(v, before).clampLength(0, 40 * dt); before.copy(v); was.copy(w); fresh = false;
          const step = Math.min(dt, 1 / 30);
          speed.addScaledVector(push, -0.55).addScaledVector(off, -120 * step).multiplyScalar(Math.exp(-step * 5)); off.addScaledVector(speed, step).clampLength(0, 0.075);
        }
        chest.getWorldQuaternion(turn).invert();
        v.copy(off).applyQuaternion(turn); v.z = Math.max(v.z, -0.004); v.y = Math.max(v.y, -0.006);
        v.z += Math.max(0, v.y) * 0.55; // it swings out on its cord as it lifts
        lifted += ((lift ? 1 : 0) - lifted) * (1 - Math.exp(-dt * 6));
        if (lift) { chest.worldToLocal(push.copy(lift)).sub(knot); v.lerp(push, lifted); }
        swing.value.copy(v); piece.position.copy(knot).add(v);
        // Upright in the world, and flat against her when it rests.
        piece.quaternion.slerpQuaternions(piece.quaternion.identity(), upright.copy(turn).multiply(face), lifted);
        haloMat.uniforms.uFull.value = 1 - lifted; // up there it would hide the shape of the stone
        bead.getWorldPosition(at);
      },
    };
  }
  const face = new THREE.Quaternion(); // which way a floating stone looks: set by the stage
  const at = new THREE.Vector3();      // where the stone she wears is in the world

  return { glow, face, at, SIZE, stone, cord, wear, HOLE, dispose() { owned.forEach((o) => o.dispose()); } };
}
