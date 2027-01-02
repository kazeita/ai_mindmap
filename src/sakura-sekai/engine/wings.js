// The wings Ten-chan gets when she has caught enough moons (TUNE.wings) in one run.
//
// Each wing is an arm of three bones with rows of feathers on it: long ones that fan out, and
// shorter ones that cover their roots. Every frame each feather gets its place from how far the
// wing is open and how high it is raised. They rest half folded so that they don't hide the way,
// beat when she jumps and stay open until she lands. Feathers grow from her back to the tips.
// With every third moon after that another row turns to gold, from the shoulders down to the long ones.
import { mulberry } from "./grove.js";
import { TUNE } from "./tune.js";

const ARM = [0.19, 0.25, 0.17];                       // metres: to the elbow, the wrist, the tip
const OPEN = [0.95, 0.38, 0.02], SHUT = [1.25, 0.10, -1.05]; // which way each bone points: 0 is out, plus is up
const ROOT = [0.035, 1.235, -0.075];                  // where they start on her back, as she was drawn
// Rows: how many, from where to where on the arm (0..3 bones), length there, angle there when open and when folded, how far they lie behind.
const ROWS = [
  { n: 9, at: [1.95, 3], long: [0.40, 0.52], open: [-1.02, 0.34], shut: [-1.62, -1.38], wide: 0.082, back: 0 },
  { n: 9, at: [0.25, 1.9], long: [0.26, 0.38], open: [-1.72, -1.10], shut: [-1.70, -1.60], wide: 0.088, back: 0.006 },
  { n: 13, at: [0.15, 2.95], long: [0.17, 0.25], open: [-1.60, 0.16], shut: [-1.66, -1.36], wide: 0.068, back: 0.018 },
  { n: 15, at: [0.0, 2.9], long: [0.10, 0.12], open: [-1.40, 0.30], shut: [-1.60, -1.20], wide: 0.056, back: 0.030 },
];
const mix = (a, b, t) => a + (b - a) * t, unit = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { v = unit(v); return v * v * (3 - 2 * v); };

// One feather, one metre long and wide, lying along y and curving away from her.
function featherShape(THREE) {
  const LONG = 7, P = [], U = [], I = [];
  for (let i = 0; i <= LONG; i++) {
    const t = i / LONG, half = 0.5 * Math.sqrt(unit(t * 5 + 0.05)) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 5)));
    for (const s of [-1, 0, 1]) { P.push(s * half * (s > 0 ? 1 : 0.8), t - Math.abs(s) * 0.03 * t, -0.13 * t * t + 0.05 * (1 - Math.abs(s))); U.push(s, t); }
    if (i < LONG) for (const k of [0, 1]) { const a = i * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  return g;
}

// chest: her raw bone, still in the pose the model was drawn in.
export function createWings(ctx, chest) {
  const { THREE, look, palette, events, state, reducedMotion } = ctx, rnd = mulberry(77);
  const feathers = [];
  for (const m of [1, -1]) for (const [r, row] of ROWS.entries()) for (let i = 0; i < row.n; i++) {
    const t = i / (row.n - 1);
    feathers.push({ m, t, row, r, along: mix(...row.at, t), long: mix(...row.long, r ? Math.sin(t * Math.PI) * 0.6 + t * 0.4 : Math.sin((0.2 + 0.62 * t) * Math.PI)), own: rnd() - 0.5, lift: row.back + i * 0.0012 });
  }
  const geo = featherShape(THREE), shine = { value: 0 }, gold = { value: new THREE.Vector4() }; // gold: how far each row is, the long ones first
  geo.setAttribute("aKind", new THREE.InstancedBufferAttribute(new Float32Array(feathers.flatMap((f) => [f.t, f.r / 3, f.own])), 3));
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { ...look.uniforms, uShine: shine, uGold: gold, uDisc: { value: palette.color.disc } }, defines: look.low ? { LOW_LIGHT: "" } : {},
    vertexShader: `
      attribute vec3 aKind; uniform vec4 uGold; varying vec3 vN, vWorld, vKind; varying vec2 vAt; varying float vGold;
      void main() {
        mat4 m = modelMatrix * instanceMatrix; vec4 p = m * vec4(position, 1.0);
        vN = mat3(m) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
        vWorld = p.xyz; vKind = aKind; vAt = uv; vGold = uGold[int(aKind.y * 3.0 + 0.5)]; gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform float uShine; uniform vec3 uDisc; varying vec3 vN, vWorld, vKind; varying vec2 vAt; varying float vGold;
      void main() {
        vec3 V = normalize(cameraPosition - vWorld), N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
        float side = abs(vAt.x), light = smoothstep(-0.35, 0.75, dot(N, uKeyDir)) * (0.45 + 0.55 * moonLeft(vWorld));
        float behind = pow(max(dot(-V, uMoonDir), 0.0), 3.0);                     // the moon shines through them
        float barbs = 0.5 + 0.5 * sin((vAt.y * 1.0 - side * 0.16) * 130.0);
        // White only where the moon is on them. Lilac at the roots and along the edges, or a wing would be one white patch.
        float lit = 0.30 + 0.34 * light + 0.30 * vAt.y + 0.16 * behind + 0.10 * vKind.z - 0.16 * smoothstep(0.55, 1.0, side) + 0.06 * barbs - 0.10 * vKind.y;
        vec3 c = mix(vec3(0.20, 0.13, 0.36), vec3(0.56, 0.46, 0.78), smoothstep(0.10, 0.48, lit));
        c = mix(c, mix(vec3(0.96, 0.93, 1.0), uDisc, 0.25 + 0.45 * vAt.y) * 0.98, smoothstep(0.40, 0.86, lit));
        c *= 1.0 - 0.45 * smoothstep(0.80, 1.0, side) * smoothstep(1.0, 0.8, vAt.y); // a fine line between feathers
        c += uDisc * smoothstep(0.10, 0.0, side) * 0.07;                          // the quill
        c += uDisc * 0.16 * behind * smoothstep(0.25, 1.0, vAt.y);
        // Gold: deep in the shade, bright where light meets it, with a glint that runs along as she moves.
        float glint = pow(max(dot(reflect(-V, N), uKeyDir), 0.0), 14.0);
        vec3 metal = mix(vec3(0.34, 0.11, 0.05), vec3(0.98, 0.56, 0.13), smoothstep(0.12, 0.62, lit)); metal = mix(metal, vec3(1.15, 0.90, 0.46), smoothstep(0.55, 1.0, lit)) * (1.0 - 0.5 * smoothstep(0.75, 1.0, side)) + vec3(1.0, 0.78, 0.40) * glint * 0.7;
        c = mix(c, metal, smoothstep(0.0, 0.25, vGold * 1.25 - vAt.y));
        // When they come they are made of moonlight, in its full colour: white ones would be lost among the white blossom.
        c = mix(c, uDisc * mix(vec3(1.0), uDisc, 0.15 + 0.6 * (1.0 - lit)) * (0.50 + 0.95 * lit) * (1.0 - 0.6 * smoothstep(0.70, 1.0, side)), uShine);
        gl_FragColor = vec4(atmosphere(c, vWorld), 1.0);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, feathers.length), group = new THREE.Group();
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.castShadow = !look.low; mesh.visible = false;
  group.add(mesh); chest.updateWorldMatrix(true, false);
  group.matrixAutoUpdate = false; group.matrix.copy(chest.matrixWorld).invert(); chest.add(group); // from here on places are those of the drawn pose

  let age = -1, open = 0, openTo = 0, raise = 0, speed = 0, beat = 9, news = 9, rows = 0; // age: seconds since they came, below 0 without wings; news: since they came or got a row
  const offs = [
    events.on("moon", ({ count }) => {
      const { moons, rows: all } = TUNE.wings, now = Math.min(all, Math.floor(count / moons) - 1);
      if (now < 0) return;
      if (age < 0) { age = news = 0; open = raise = speed = 0; }
      if (now > rows) { rows = now; news = 0; }
    }),
    events.on("reset", () => { age = -1; news = 9; rows = 0; gold.value.set(0, 0, 0, 0); }),
    events.on("jump", () => { beat = 0; }),
  ];

  const arm = [0, 1, 2, 3].map(() => [0, 0]), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), out = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3();
  function place(t) {
    // The arm, then every feather on it. Both wings are the same, mirrored.
    for (let i = 0; i < 3; i++) { const a = mix(SHUT[i], OPEN[i], open) + raise * (0.6 + 0.2 * i); arm[i + 1][0] = arm[i][0] + Math.cos(a) * ARM[i]; arm[i + 1][1] = arm[i][1] + Math.sin(a) * ARM[i]; }
    const swept = mix(0.75, 0.28, open) + 0.22 * Math.max(0, raise), lag = reducedMotion ? 0 : -speed * 0.05;
    feathers.forEach((f, i) => {
      const { row, m } = f, k = Math.min(2, Math.floor(f.along)), u = f.along - k, far = f.along / 3;
      const grown = smooth((age - TUNE.wings.wait - far * 0.55 - f.r * 0.10) / 0.5), pop = grown * (1 + 0.14 * Math.sin(grown * Math.PI));
      const a = mix(mix(...row.shut, f.t), mix(...row.open, f.t), open) + raise * (0.6 + 0.4 * far) + lag * (0.4 + far) + f.own * 0.06 + Math.sin(t * 1.7 + f.along * 1.4) * 0.018;
      out.set(m * Math.cos(swept), 0, -Math.sin(swept)); Z.set(-m * Math.sin(swept), 0, -Math.cos(swept));
      Y.copy(out).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)); X.copy(out).multiplyScalar(-Math.sin(a) * m).addScaledVector(up, Math.cos(a) * m);
      at.set(ROOT[0] * m, ROOT[1], ROOT[2]).addScaledVector(out, mix(arm[k][0], arm[k + 1][0], u)).addScaledVector(up, mix(arm[k][1], arm[k + 1][1], u)).addScaledVector(Z, f.lift);
      const long = f.long * Math.max(pop, 1e-4), wide = row.wide * (1 + f.own * 0.12) * Math.max(pop, 1e-4);
      M.makeBasis(X.multiplyScalar(wide), Y.multiplyScalar(long), Z.multiplyScalar(-0.45 * long)).setPosition(at);
      mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  return {
    mesh,
    update(dt, t) {
      mesh.visible = age >= 0; if (age < 0) return;
      const g = state.girl, air = g.mode === "air", before = news; age += dt; news += dt; beat += dt;
      const fresh = news - TUNE.wings.wait, show = smooth(fresh / 0.5) * (1 - smooth((fresh - 2.6) / 0.9)); // she shows what is new
      for (let r = 0; r < 4; r++) if (fresh > 0 && r > 3 - rows) gold.value.setComponent(r, Math.min(1, gold.value.getComponent(r) + dt / 1.2));
      if (before < TUNE.wings.wait && news >= TUNE.wings.wait) ctx.petals?.burst(g.x, g.y + 1.1, g.z, 1, 0, 1, 0);
      openTo = Math.max(show, air ? 1 : g.mode === "top" ? 0.45 : 0.10);
      open += (openTo - open) * (1 - Math.exp(-dt * (openTo > open ? 11 : 4.5)));
      // A jump is one strong beat: up, then down. Falling, the air holds them up.
      const strong = beat < 0.62 && !reducedMotion ? Math.sin(Math.min(1, beat / 0.14) * 1.57) * 0.55 * (1 - smooth((beat - 0.14) / 0.16)) - 0.50 * smooth((beat - 0.14) / 0.16) * (1 - smooth((beat - 0.34) / 0.28)) : 0;
      const want = strong + (air && beat > 0.4 ? 0.30 * unit(-(g.vy || 0) / 5) : 0) + (reducedMotion ? 0 : Math.sin(t * 2.1) * 0.03 + show * (0.30 + 0.20 * Math.sin(fresh * 7))), was = raise;
      raise += (want - raise) * (1 - Math.exp(-dt * 22)); if (dt > 0) speed += ((raise - was) / dt - speed) * 0.5;
      shine.value = fresh > 0 ? smooth(fresh / (rows ? 0.5 : 0.01)) * (1 - smooth((fresh - 1.4) / 2.2)) * (rows ? 0.6 : 1) : 0;
      place(t);
    },
    dispose() { offs.forEach((f) => f?.()); geo.dispose(); mat.dispose(); mesh.dispose(); },
  };
}
