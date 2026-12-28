// Grandma's room, the set of the first scene: seen through her eyes, open to the
// garden. Built once, shown only while `home` is on screen.
//
// In the room's own measure the floor is y 0 and the garden is toward -z.
// Grandma's eyes are at EYE; Ten-chan kneels at SEAT, facing her.
import { handGeometry } from "./hands.js";
import { AREA, STITCH, branchShadow, handPaint, stitching, straw, woodGrain } from "./homePaint.js";
import { HOUSE, mulberry } from "./grove.js";

export const EYE = [0, 1.04, 0.62], SEAT = [-0.05, 0, -0.68];
const DOOR = -1.5; // it looks along the grove (HOUSE.yaw), so the moon is never in view
const LAMP = [0.92, 0.5, -1.16], KEY = [0.8, 1.05, 0.8]; // the paper lamp you see, and one behind Grandma
const DARK = 0x6b4536, WARM = 0xa8744e, PALE = 0xc9a07a, BLACK = 0x3c2626;

export function createHome(ctx) {
  const { THREE, scene, look, palette, grove, quality, art } = ctx;
  const { color } = palette, rnd = mulberry(61), range = (a, b) => a + rnd() * (b - a), low = quality === "low";
  const group = new THREE.Group();
  group.position.set(HOUSE.x, grove.heightAt(HOUSE.x, HOUSE.z) + HOUSE.floor, HOUSE.z);
  group.rotation.y = HOUSE.yaw;
  group.updateMatrixWorld(true);
  group.visible = false;
  scene.add(group);
  const world = (x, y, z, out = new THREE.Vector3()) => out.set(x, y, z).applyMatrix4(group.matrixWorld);
  const mesh = (geo, mat, parent = group) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; parent.add(m); return m; };

  // ---------- light: two paper lamps, and dusk through the open side ----------
  const light = {
    uBulbA: { value: new THREE.Vector4(...world(...LAMP).toArray(), 0) }, uBulbB: { value: new THREE.Vector4(...world(...KEY).toArray(), 0) },
    uDoor: { value: world(0.3, 0.9, DOOR) }, uIn: { value: new THREE.Vector3(0, 0, 1).applyQuaternion(group.quaternion) },
    uLow: { value: color.skyLow }, uMid: { value: color.skyMid },
  };
  const lit = /* glsl */ `
    uniform vec4 uBulbA, uBulbB; uniform vec3 uDoor, uIn, uLow, uMid;
    float bulb(vec4 l, vec3 p, vec3 n) { vec3 v = l.xyz - p; float d2 = dot(v, v); return l.w * max(0.0, dot(v / sqrt(d2 + 1e-4), n) * 0.7 + 0.3) / (0.22 + d2 * 0.9); }
    vec3 dusk(vec3 p, vec3 n) { // strong on the veranda, soft inside
      vec3 v = uDoor - p; float d = length(v), outside = smoothstep(0.1, -0.5, dot(p - uDoor, uIn));
      float open = max(dot(v / max(d, 0.01), n) * 0.55 + 0.45, 0.0) / (1.0 + d * d * 0.5);
      return (uSky * 0.75 + uLow * 0.5) * mix(open, 0.55 + 0.45 * n.y, outside);
    }`;
  // polish: how much of the evening sky a surface mirrors at a flat angle.
  const solid = (key, opts, polish = 0, code = "", own = {}) => look.solid({ moon: 1,
    baked: false, vertexColors: true, roughness: 0.8, ...opts,
    extra: Object.assign((s) => {
      Object.assign(s.uniforms, light, own);
      s.fragmentShader = s.fragmentShader.replace("void main() {", `${lit}\nuniform float uResting;\nvoid main() {`)
        .replace("#include <aomap_fragment>", `
          vec3 n1 = inverseTransformDirection(normal, viewMatrix), v1 = normalize(cameraPosition - vWorld);
          ${code}
          reflectedLight.directDiffuse *= 0.1; reflectedLight.directSpecular *= 0.0; reflectedLight.indirectDiffuse *= 0.6;
          reflectedLight.indirectDiffuse += diffuseColor.rgb * (uLamp * uLampPower * (bulb(uBulbA, vWorld, n1) + bulb(uBulbB, vWorld, n1)) + dusk(vWorld, n1) * uSkyPower * 2.0);
          vec3 r1 = reflect(-v1, n1);
          totalEmissiveRadiance += mix(uLow * 0.6, uMid * 0.6, smoothstep(0.0, 0.5, r1.y)) * smoothstep(0.1, 0.7, -dot(r1, uIn)) * pow(1.0 - max(dot(n1, v1), 0.0), 3.0) * ${polish.toFixed(2)} * (0.4 + diffuseColor.r);`);
    }, { key: `home-${key}` }),
  });

  // ---------- many parts, one mesh per material ----------
  const v = new THREE.Vector3(), w3 = new THREE.Vector3(), n3 = new THREE.Matrix3(), tone = new THREE.Color();
  function pile() {
    const P = [], N = [], U = [], C = [], I = [];
    return {
      add(geo, m, tint = 0xffffff, uvOf) {
        const from = P.length / 3, p = geo.attributes.position, n = geo.attributes.normal, u = geo.attributes.uv;
        n3.getNormalMatrix(m); tone.set(tint);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); C.push(tone.r, tone.g, tone.b);
          if (uvOf) U.push(...uvOf(v)); else U.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
          v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); N.push(v.x, v.y, v.z);
        }
        if (geo.index) for (const i of geo.index.array) I.push(from + i); else for (let i = 0; i < p.count; i++) I.push(from + i);
      },
      done() {
        const g = new THREE.BufferGeometry(), set = (name, a, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
        set("position", P, 3); set("normal", N, 3); set("uv", U, 2); set("color", C, 3); g.setIndex(I);
        return g;
      },
    };
  }
  const put = (x, y, z, ry = 0, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
  const wood = pile(), mats = pile(), paper = pile(), small = pile();
  // A piece of timber from one corner to the other: grain along its longest side,
  // and edges softened by turning their normals, so that they catch the light.
  function timber(x0, y0, z0, x1, y1, z1, tint, soft = 0.006, to = wood) {
    const size = [x1 - x0, y1 - y0, z1 - z0], long = size.indexOf(Math.max(...size)), a = rnd() * 7, b = rnd() * 7;
    const grain = (p) => { const q = [p.x, p.y, p.z], l = q[long]; return [l * 0.9 + a, (p.x + p.y + p.z - l) * 1.6 + b]; };
    const e = Math.min(soft, ...size.map((s) => s * 0.32)), g = e > 0.001 ? new THREE.BoxGeometry(...size, 3, 3, 3) : new THREE.BoxGeometry(...size);
    if (e > 0.001) {
      const p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const q = [p.getX(i), p.getY(i), p.getZ(i)], face = [n.getX(i), n.getY(i), n.getZ(i)], rim = q.map((c, k) => (Math.abs(c) > size[k] / 2 - 1e-5 ? Math.sign(c) : 0));
        p.setXYZ(i, ...q.map((c, k) => (rim[k] ? c - (Math.abs(face[k]) < 0.5 ? rim[k] * e * 0.35 : 0) : Math.sign(c) * (size[k] / 2 - e))));
        v.set(...rim).normalize().lerp(w3.set(...face), 0.4).normalize(); n.setXYZ(i, v.x, v.y, v.z);
      }
    }
    to.add(g, put((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), tint, grain);
  }

  // Floor: straw mats with cloth borders, a rail, and a polished veranda.
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (const [x, z, along] of [[-1.37, -0.59, 1], [0.45, -0.59, 1], [2.27, -0.59, 1], [-1.37, 0.32, 1], [0.45, 0.32, 1], [2.27, 0.32, 1], [-0.9, 1.7, 0], [0.01, 1.7, 0], [0.92, 1.7, 0], [1.83, 1.7, 0]]) {
    const w = along ? 1.81 : 0.9, d = along ? 0.9 : 1.81;
    mats.add(flat, new THREE.Matrix4().makeScale(w, 1, d).setPosition(x, 0, z), 0xffffff, (p) => (along ? [p.x * 2.1, p.z * 2.1] : [p.z * 2.1, p.x * 2.1]));
    for (const s of [-1, 1]) small.add(new THREE.BoxGeometry(along ? w : 0.032, 0.006, along ? 0.032 : d), put(x + (along ? 0 : s * (w / 2 - 0.016)), 0.002, z + (along ? s * (d / 2 - 0.016) : 0)), 0x3f2f5a);
  }
  timber(-3, -0.06, DOOR - 0.07, 3.2, 0.012, DOOR + 0.05, DARK);
  for (let i = 0; i < 4; i++) timber(-3, -0.05, DOOR + 0.052 + i * 0.103, 3.2, -0.004, DOOR + 0.151 + i * 0.103, [0x8a5a40, 0x946348, 0x7d5039, 0x8f5f44][i], 0.004); // boards between the sill and the mats
  for (let i = 0; i < 9; i++) timber(-3, -0.08, DOOR - 0.08 - (i + 1) * 0.115, 3.2, -0.028, DOOR - 0.084 - i * 0.115, [0x8a5a40, 0x7d5039, 0x946348][i % 3], 0.004);
  timber(-3, -0.22, -2.66, 3.2, -0.03, -2.62, DARK);
  // Posts, the beam over the opening, the eaves.
  for (const [x, z, r] of [[-1.86, DOOR, 0.06], [2.3, DOOR, 0.06], [1.62, -2.56, 0.055], [-2.2, -2.56, 0.055]]) timber(x - r, -0.5, z - r, x + r, 2.5, z + r, DARK, 0.012);
  timber(-3, 1.86, DOOR - 0.06, 3.2, 2.02, DOOR + 0.06, DARK, 0.01);
  timber(-3, 2.02, -2.62, 3.2, 2.16, -2.5, DARK, 0.01);
  for (let i = 0; i < 9; i++) timber(-2.9 + i * 0.75, 2.17, -3.3, -2.85 + i * 0.75, 2.24, -1.4, DARK, 0.004);
  timber(-3, 2.24, -3.35, 3.2, 2.27, -1.4, 0x4a3030, 0);
  // Sliding paper screens: pushed open on the left, and one far on the right.
  for (const [x0, x1, z] of [[-1.8, -0.86, DOOR], [-2.7, -1.72, DOOR + 0.04], [2.36, 3.2, DOOR]]) {
    const w = x1 - x0, foot = 0.3, top = 1.84;
    for (const x of [x0, x1 - 0.034]) timber(x, 0.012, z - 0.015, x + 0.034, top, z + 0.015, WARM, 0.004);
    for (const y of [0.012, top - 0.04, foot]) timber(x0, y, z - 0.013, x1, y + 0.034, z + 0.013, WARM, 0.004);
    timber(x0 + 0.03, 0.04, z - 0.006, x1 - 0.03, foot, z + 0.006, PALE, 0);
    for (let i = 1; i < 4; i++) timber(x0 + (w * i) / 4 - 0.004, foot, z - 0.002, x0 + (w * i) / 4 + 0.004, top - 0.03, z + 0.012, WARM, 0);
    for (let i = 1; i < 6; i++) { const y = foot + ((top - foot) * i) / 6; timber(x0 + 0.03, y - 0.004, z - 0.003, x1 - 0.03, y + 0.004, z + 0.011, WARM, 0); }
    paper.add(new THREE.PlaneGeometry(w - 0.05, top - foot - 0.05), put((x0 + x1) / 2, (foot + top) / 2, z - 0.005), 0xffffff, (p) => [p.x * 0.8, p.y * 0.8]);
  }
  // A rolled blind under the eaves.
  for (let i = 0; i < 16; i++) timber(-1.5, 2.0 - i * 0.021, -2.6, 1.5, 2.012 - i * 0.021, -2.592, i % 2 ? 0xb99467 : 0xa57f55, 0);
  small.add(new THREE.CylinderGeometry(0.035, 0.035, 3.0, 12).rotateZ(Math.PI / 2), put(0, 1.66, -2.6), 0xa57f55);

  // The paper lamp.
  {
    const [x, , z] = LAMP, w = 0.13, y0 = 0.16, y1 = 0.78;
    for (const a of [-1, 1]) for (const b of [-1, 1]) timber(x + a * w - 0.009, 0, z + b * w - 0.009, x + a * w + 0.009, y1 + 0.03, z + b * w + 0.009, BLACK, 0.003);
    for (const y of [y0, 0.37, 0.575, y1]) for (const b of [-1, 1]) {
      const t = y === y0 || y === y1 ? 0.008 : 0.004;
      timber(x - w, y - t, z + b * w - t, x + w, y + t, z + b * w + t, BLACK, 0); timber(x + b * w - t, y - t, z - w, x + b * w + t, y + t, z + w, BLACK, 0);
    }
    timber(x - w - 0.02, 0, z - w - 0.02, x + w + 0.02, 0.03, z + w + 0.02, BLACK, 0.006);
    for (const [turn, dx, dz] of [[0, 0, w], [Math.PI, 0, -w], [Math.PI / 2, w, 0], [-Math.PI / 2, -w, 0]])
      paper.add(new THREE.PlaneGeometry(w * 2, y1 - y0), put(x + dx, (y0 + y1) / 2, z + dz, turn), 0x000000, (p) => [0.5 + (dx ? p.z - z : p.x - x) / (w * 2), (p.y - y0) / (y1 - y0)]);
  }

  // Beside her knees: a tray with tea and three-coloured dumplings. In front: a cushion for Ten-chan.
  const TRAY = [0.45, -0.03], CUP = [TRAY[0] + 0.07, TRAY[1] - 0.06];
  {
    const [x, z] = TRAY, lathe = (pts) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 28);
    small.add(new THREE.CylinderGeometry(0.19, 0.18, 0.014, 40), put(x, 0.018, z), 0x3b1f2a);
    small.add(new THREE.TorusGeometry(0.188, 0.007, 8, 48).rotateX(Math.PI / 2), put(x, 0.027, z), 0x55303a);
    small.add(lathe([[0, 0], [0.022, 0], [0.024, 0.006], [0.034, 0.02], [0.039, 0.045], [0.04, 0.07], [0.037, 0.07], [0.036, 0.046], [0.03, 0.03]]), put(CUP[0], 0.026, CUP[1]), 0xb9c8c4);
    small.add(new THREE.CircleGeometry(0.036, 28).rotateX(-Math.PI / 2), put(CUP[0], 0.084, CUP[1]), 0x9fae5a);
    small.add(lathe([[0, 0], [0.05, 0], [0.085, 0.014], [0.088, 0.018], [0.082, 0.017], [0.048, 0.005], [0, 0.005]]), put(x - 0.05, 0.026, z + 0.05), 0xe9e4ee);
    for (let k = 0; k < 2; k++) {
      const m = put(x - 0.055 + k * 0.034, 0.05 + k * 0.004, z + 0.05, 0.75 - k * 0.12);
      small.add(new THREE.CylinderGeometry(0.0016, 0.0016, 0.17, 6).rotateX(Math.PI / 2).translate(0, 0, 0.018), m, 0xd8b98a);
      [0xf29fb8, 0xf6efe6, 0xa9bf78].forEach((c, i) => small.add(new THREE.SphereGeometry(0.0155, 18, 14).translate(0, 0, -0.045 + i * 0.03), m, c));
    }
    const pad = new THREE.SphereGeometry(1, 32, 16), q = pad.attributes.position, pow = (a) => Math.sign(a) * Math.abs(a) ** 0.36;
    for (let i = 0; i < q.count; i++) q.setXYZ(i, pow(q.getX(i)) * 0.31, q.getY(i) * 0.045, pow(q.getZ(i)) * 0.31);
    pad.computeVertexNormals();
    small.add(pad, put(SEAT[0], 0.03, SEAT[2]), 0x3f7f86);
  }

  // ---------- the blanket over her knees ----------
  const cells = low ? 40 : 72, sheet = new THREE.PlaneGeometry(1, 1, cells, cells), bp = sheet.attributes.position, bu = sheet.attributes.uv;
  const bump = (d, w) => Math.exp(-((d / w) ** 2)), ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const knees = (x, z) => {
    const top = 0.235 + 0.075 * bump(Math.abs(x) - 0.105, 0.085) - 0.02 * bump(x, 0.04) + 0.02 * ease(0.5, -0.1, z);
    const side = 1 - ease(0.23, 0.42, Math.abs(x) + 0.012 * Math.sin(z * 17 + x * 4)), front = 1 - ease(-0.1, -0.3, z - 0.02 * Math.sin(x * 14));
    const fold = 0.008 * Math.sin(x * 38 + Math.sin(z * 9) * 1.6) * bump(z + 0.02, 0.22) + 0.006 * Math.sin((z - x * 0.6) * 31) * bump(Math.abs(x) - 0.2, 0.12);
    return Math.max(0.01 + 0.012 * (0.5 + 0.5 * Math.sin(x * 23 + z * 17)), (top + fold) * side * front);
  };
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i) * 1.24, z = 0.2 - bp.getY(i) * 1.15;
    bp.setXYZ(i, x, knees(x, z), z); bu.setXY(i, x / STITCH.w, z / STITCH.h);
  }
  sheet.setAttribute("color", new THREE.BufferAttribute(new Float32Array(bp.count * 3).fill(1), 3));
  sheet.computeVertexNormals();
  // Petals that blew in.
  const petal = new THREE.BufferGeometry();
  petal.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.002, 0.012, 0.0075, 0.004, 0, 0.005, 0.003, -0.0095, 0, 0.0005, -0.007, -0.005, 0.003, -0.0095, -0.0075, 0.004, 0], 3));
  petal.setIndex([0, 1, 3, 1, 2, 3, 0, 3, 5, 3, 4, 5]); petal.computeVertexNormals();
  for (let i = 0; i < 90; i++) {
    const out = i < 46, x = out ? range(-1.4, 1.9) : range(-1, 1), z = out ? range(-2.6, -1.62) : range(-1.45, 0.4) * range(0.4, 1);
    if (!out && Math.hypot(x - TRAY[0], z - TRAY[1]) < 0.2) continue;
    const y = out ? -0.026 : Math.abs(x) < 0.6 && z > -0.35 ? knees(x, z) + 0.002 : 0.002;
    small.add(petal, put(x, y, z, rnd() * 6.28, range(-0.2, 0.2), range(-0.2, 0.2)), [0xffd9e3, 0xf7b9cc, 0xffeef2][i % 3]);
  }

  // ---------- materials ----------
  const textures = [], S = low ? 256 : 512, resting = { value: 1 };
  const tex = (canvas, srgb = true) => { const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; textures.push(t); return t; };
  mesh(wood.done(), solid("wood", { map: tex(woodGrain(S)) }, 0.9));
  mesh(mats.done(), solid("straw", { map: tex(straw(S)) }, 0.1));
  mesh(small.done(), solid("small", { side: THREE.DoubleSide }, 0.35));
  mesh(sheet, solid("blanket", { map: tex(stitching(S * 2)), side: THREE.DoubleSide }, 0, `{
    vec2 q = (vMapUv * vec2(${STITCH.w.toFixed(4)}, ${STITCH.h.toFixed(4)}) - vec2(0.0, 0.13)) / vec2(0.15, 0.13); // a soft shadow under resting hands
    diffuseColor.rgb *= (1.0 - 0.6 * smoothstep(1.2, 0.4, length(q)) * uResting) * (1.0 + 0.9 * pow(1.0 - max(dot(n1, v1), 0.0), 2.0)); }`, { uResting: resting }));
  const sway = { value: 0 }, flicker = { value: 1 };
  mesh(paper.done(), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexColors: true,
    uniforms: { ...look.uniforms, ...light, uShadow: { value: tex(branchShadow(256), false) }, uSway: sway, uFlicker: flicker },
    vertexShader: "varying vec3 vWorld, vAt, vN; varying vec2 vUv2; varying float vScreen; void main(){ vAt = position; vUv2 = uv; vScreen = color.r; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}${lit}
      uniform sampler2D uShadow; uniform float uSway, uFlicker; varying vec3 vWorld, vAt, vN; varying vec2 vUv2; varying float vScreen;
      void main() {
        float fibre = 0.74 + 0.22 * texture2D(uNoise, vUv2 * vec2(1.7, 0.6)).r + 0.16 * texture2D(uNoise, vUv2 * 2.3).g;
        vec3 c;
        if (vScreen > 0.5) { // evening light and the shadow of a branch from outside, a little lamplight from inside
          vec2 q = vec2(vAt.x * 0.62 + 0.1 + uSway * (0.4 + vAt.y * 0.3), vAt.y * 0.62 - 0.2 + uSway * 0.3);
          float s = 0.5 * texture2D(uShadow, q, 1.5).r + 0.5 * texture2D(uShadow, q + 0.012, 3.0).r;
          c = mix(uLow * 0.85, uMid * 1.15 + uLow * 0.12, smoothstep(0.2, 1.7, vAt.y)) * (0.30 + 0.62 * s) * fibre;
          c += vec3(1.0, 0.93, 0.86) * uLamp * uLampPower * (bulb(uBulbA, vWorld, vN) + bulb(uBulbB, vWorld, vN)) * 0.22 * fibre;
        } else { // the lamp: hottest low in the middle, darker toward the frame
          vec2 q = (vUv2 - vec2(0.5, 0.36)) * vec2(0.9, 1.25);
          c = mix(uLamp, vec3(1.0, 0.82, 0.62), 0.45) * (0.42 + 2.3 * exp(-dot(q, q) * 7.0)) * fibre * uFlicker;
        }
        gl_FragColor = vec4(atmosphere(c, vWorld), 1.0);
      }`,
  }));
  // Steam over the tea.
  const steam = mesh(new THREE.PlaneGeometry(0.09, 0.26, 1, 8).translate(0, 0.13, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...look.uniforms, uLow: light.uLow },
    vertexShader: "uniform float uTime; varying vec2 vUv2; void main(){ vUv2 = uv; vec4 m = modelViewMatrix * vec4(0.0, position.y, 0.0, 1.0); m.x += position.x * (0.6 + uv.y) + sin(uTime * 0.9 + uv.y * 3.0) * 0.012 * uv.y; gl_Position = projectionMatrix * m; }",
    fragmentShader: "uniform sampler2D uNoise; uniform float uTime; uniform vec3 uLow; varying vec2 vUv2; void main(){ float n = texture2D(uNoise, vec2(vUv2.x * 0.16 + 0.3, vUv2.y * 0.3 - uTime * 0.07)).r; float a = smoothstep(0.42, 0.75, n) * smoothstep(0.5, 0.1, abs(vUv2.x - 0.5)) * smoothstep(0.0, 0.15, vUv2.y) * smoothstep(1.0, 0.35, vUv2.y); gl_FragColor = vec4(mix(vec3(1.0), uLow, 0.4) * 0.8, a * 0.34); }",
  }));
  steam.position.set(CUP[0], 0.1, CUP[1]);
  // The shade under Ten-chan, darkest where her knees press into the cushion.
  const under = mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: "varying vec2 vUv2; void main(){ vUv2 = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 vUv2; void main(){ float d = length(vUv2 * vec2(1.25, 1.0)); gl_FragColor = vec4(0.09, 0.03, 0.10, 0.72 * smoothstep(0.95, 0.1, d)); }",
  }));
  under.position.set(SEAT[0], 0.078, SEAT[2] + 0.02); under.visible = false;

  // A glass wind bell under the eaves.
  const bell = new THREE.Group();
  bell.position.set(-0.52, 1.62, -2.42); group.add(bell);
  mesh(new THREE.SphereGeometry(0.052, 28, 16, 0, Math.PI * 2, 0, 2.2).translate(0, -0.04, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...look.uniforms, ...light },
    vertexShader: "varying vec3 vN, vWorld, vAt; void main(){ vAt = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `${look.glsl.pars}${lit} varying vec3 vN, vWorld, vAt; void main(){ vec3 V = normalize(cameraPosition - vWorld), N = normalize(vN); float f = pow(1.0 - abs(dot(N, V)), 2.0), wave = smoothstep(0.05, 0.0, abs(vAt.y + 0.055 + 0.008 * sin(atan(vAt.x, vAt.z) * 5.0)) * 9.0); vec3 c = mix(uMid * 0.8, uLow * 1.3, f) + pow(max(dot(reflect(-V, N), normalize(vec3(-0.4, 0.8, 0.3))), 0.0), 30.0) * 1.5; gl_FragColor = vec4(mix(c, vec3(0.45, 0.78, 0.95), wave * 0.7), clamp(0.16 + 0.6 * f + 0.55 * wave, 0.0, 0.95)); }`,
  }), bell);
  const slip = pile();
  slip.add(new THREE.CylinderGeometry(0.0012, 0.0012, 0.3, 5), put(0, 0.05, 0), 0xd8cfe0);
  slip.add(new THREE.BoxGeometry(0.042, 0.15, 0.0015), put(0, -0.225, 0), 0xf1e8f4); slip.add(new THREE.CylinderGeometry(0.0012, 0.0012, 0.12, 5), put(0, -0.12, 0), 0xd8cfe0);
  const strip = mesh(slip.done(), solid("strip", {}, 0), bell);

  // ---------- her hands ----------
  const spot = { lamp: { value: new THREE.Vector4(0, 1, 0, 0) }, open: { value: 0 } };
  const names = ["offer", "rest", "tap"], built = names.map((n) => handGeometry(THREE, n, low ? 0.36 : 0.26));
  const lines = tex(handPaint(built.map((b, i) => ({ joints: b.joints, palm: i === 0 })), low ? 256 : 512));
  const skinMat = look.anime({ color: 0xf6cfb6, shade: 0xc58a92, map: lines, here: spot, rim: 0.5, side: THREE.DoubleSide }), line = look.outline(0.0011);
  const knit = look.anime({ color: 0x9db8a2, shade: 0x5e7488, here: spot, rim: 0.7, side: THREE.DoubleSide, soft: 0.12 });
  built.forEach(({ geometry: g, joints }, i) => {
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let k = 0; k < p.count; k++) { uv[k * 2] = (i + Math.min(0.99, Math.max(0.01, (p.getX(k) - AREA.x) / AREA.w))) / 3; uv[k * 2 + 1] = 1 - (p.getZ(k) - AREA.z) / AREA.h; }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    built[i].nails = nails(joints, i);
  });
  // Small shells on the back of each fingertip.
  function nails(joints, i) {
    const all = pile(), shell = new THREE.SphereGeometry(1, 14, 10), m = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
    for (const [name, { p, r }] of Object.entries(joints)) {
      const a = p[2], b = p[3];
      Z.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (name === "thumb") Y.set(0.62, -0.7, 0.2); else Y.set(0, -1, 0);
      Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z);
      const at = 0.7, R = r[2] + (r[3] - r[2]) * at;
      m.makeBasis(X.clone().multiplyScalar(R * 0.72), Y.clone().multiplyScalar(0.16), Z.clone().multiplyScalar(R * 1.02));
      m.setPosition(a[0] + (b[0] - a[0]) * at + Y.x * (R - 0.05), a[1] + (b[1] - a[1]) * at + Y.y * (R - 0.05), a[2] + (b[2] - a[2]) * at + Y.z * (R - 0.05));
      all.add(shell, m, 0xffffff, () => [(i + 0.98) / 3, 0.02]);
    }
    return all.done();
  }
  // The cuff of her cardigan: a ribbed ring, then the sleeve.
  const cuff = (() => {
    const prof = [[2.9, 6], [2.85, 3.6], [3.1, 3.0], [3.45, 3.1], [3.6, 3.7], [3.6, 6.4], [3.75, 7.0], [4.5, 7.8], [4.9, 9.4], [5.1, 12], [5.3, 17], [5.6, 26]], sides = low ? 60 : 96, P = [], I = [];
    prof.forEach(([r, z], j) => { for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2, rib = j > 1 && j < 7 ? 0.1 * Math.cos(a * 30) : 0, fold = j > 7 ? 0.22 * Math.sin(a * 3 + z * 0.9) + 0.1 * Math.sin(a * 7 - z * 1.3) : 0, R = r + rib + fold;
      P.push(Math.cos(a) * R * 1.08, Math.sin(a) * R * 0.86 - 0.3 - (j > 7 ? (z - 8) * 0.03 : 0), z);
      if (i && j) { const q = j * (sides + 1) + i; I.push(q - 1, q, q - sides - 2, q, q - sides - 1, q - sides - 2); }
    } });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    g.setIndex(I); g.computeVertexNormals();
    return g;
  })();
  const makeHand = (mirror) => {
    const root = new THREE.Group(), kinds = {};
    root.scale.set(mirror ? -0.01 : 0.01, 0.01, 0.01);
    names.forEach((n, i) => {
      if (n === "tap" && mirror) return; // only the right one taps
      const k = (kinds[n] = new THREE.Group());
      mesh(built[i].geometry, skinMat, k); mesh(built[i].geometry, line, k); mesh(built[i].nails, skinMat, k);
      root.add(k);
    });
    mesh(cuff, knit, root); mesh(cuff, line, root);
    group.add(root);
    return { root, kinds };
  };
  const right = makeHand(false), left = makeHand(true);
  // Where a wrist is, which way the fingers point, and which way the palm looks.
  const bx = new THREE.Vector3(), by = new THREE.Vector3(), bz = new THREE.Vector3(), basis = new THREE.Matrix4();
  function place(hand, kind, at, to, palm) {
    for (const [n, k] of Object.entries(hand.kinds)) k.visible = n === kind;
    bz.set(...to).normalize().negate(); by.set(...palm); by.addScaledVector(bz, -by.dot(bz)).normalize(); bx.crossVectors(by, bz);
    hand.root.quaternion.setFromRotationMatrix(basis.makeBasis(bx, by, bz));
    hand.root.position.set(...at);
  }
  let staged = false, held = null; const FAR = low ? 24 : 42;
  const home = {
    group, world, light,
    hold: { x: 0, y: 0.74, z: 0.06 }, // where the stone lies in her hands
    // rest: folded on the blanket. offer: both palms up, `lift` 0..1 raises them.
    // tap: the left still holds it, the right taps it; `tap` 0..1 is the finger coming down.
    hands(kind, lift = 1, tap = 0, near = 0) {
      resting.value = kind === "rest" ? 1 : 1 - lift;
      if (kind === "rest") {
        place(right, "rest", [0.128, 0.368, 0.285], [-0.7, -0.1, -0.7], [0.05, -1, 0.02]);
        place(left, "rest", [-0.145, 0.345, 0.27], [0.74, -0.06, -0.66], [0, -1, 0]);
        return;
      }
      const y = 0.36 + 0.34 * lift, z = 0.17 - 0.03 * lift - near;
      home.hold.y = y + 0.045; home.hold.z = z - 0.085;
      place(left, "offer", [-0.052, y, z], [0.1, 0.16, -0.98], [0.3, 0.95, 0.1]);
      if (kind === "tap") place(right, "tap", [0.13, y + 0.115 - 0.02 * tap, z + 0.075], [-0.62, -0.42 - 0.13 * tap, -0.66], [0.1, -1, 0.3]);
      else place(right, "offer", [0.052, y, z], [-0.1, 0.16, -0.98], [-0.3, 0.95, 0.1]);
    },
    // On stage: Ten-chan sits here and we see it through Grandma's eyes. In the game it is empty, with the lamp left on.
    show(on) { staged = on; under.visible = on; right.root.visible = left.root.visible = on; group.visible = on; if (!on) home.offer(null); },
    update(dt, t) {
      if (!staged) group.visible = ctx.state.phase !== "story" && ctx.camera.position.distanceToSquared(group.position) < FAR * FAR;
      if (!group.visible) return;
      const wind = ctx.shared.uWind.value.w, calm = ctx.reducedMotion ? 0.2 : 1;
      flicker.value = 1 + calm * (0.035 * Math.sin(t * 7.3) * Math.sin(t * 2.9 + 1) + 0.02 * Math.sin(t * 13.1));
      light.uBulbA.value.w = 0.42 * flicker.value; light.uBulbB.value.w = 0.6;
      sway.value = calm * 0.02 * Math.sin(t * 0.8) * (0.6 + wind);
      strip.rotation.z = calm * (0.12 * Math.sin(t * 1.7) + 0.25 * wind * Math.sin(t * 2.6)); strip.rotation.y = 0.6 * Math.sin(t * 0.7) * calm;
      bell.rotation.z = calm * 0.05 * Math.sin(t * 1.3);
      v.set(...KEY).sub(w3.set(0, 0.6, 0.05)).transformDirection(group.matrixWorld);
      spot.lamp.value.set(v.x, v.y, v.z, 0.15);
    },
    // The necklace in her palms: `piece` is a group whose middle is the stone, or null.
    offer(piece) { if (held && held !== piece) group.remove(held); held = piece; if (piece) { group.add(piece); piece.position.set(home.hold.x, home.hold.y, home.hold.z); } },
    dispose() { textures.forEach((t) => t.dispose()); group.traverse((o) => o.geometry?.dispose()); },
  };
  home.hands("rest");
  home.show(false);
  return home;
}
