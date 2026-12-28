// Moonlight on its way down through the trees.
//
// The whole forest is cut into 80 flat layers, one above the other. Every blossom
// goes into the layers it touches, and then the light is sent down through all of them:
// each layer takes some of it away and leaves the rest a little pinker. What is left
// at any point is kept as a block of numbers on the graphics card, so blossom, bark,
// ground, grass and falling petals can all ask for it at no cost.
//
// On top of that comes one sharp print of the trees' shadow. The moon's light never
// changes its direction, so both are made once, at the start, and never again.
//
//   fill(cards)            sorts the blossom into the layers; cards as in world.js
//   print(meshes, cards)   the sharp shadow of these meshes and blossom meshes
//   openAt(x, y, z)        0..1, how much of the moon is left at a point
//   glsl                   moonLeft(p), skyLeft(p) and printed(p) for shaders
export const LAYERS = 80;

const THICK = 0.62;  // how much light a full card of blossom takes away
const SPARSE = 0.66; // cards throw a smaller shadow than they show, so that moonlight finds its way through a crown
const HANGING = (tile) => tile > 5 && tile < 10;

// Where picture k lies in the atlas that blossom.js paints: its corner and its size. 0 to 3 are full
// clusters, 4 and 5 loose ones, 6 to 9 hang down, 10 is leaves, 11 and 12 are a few single flowers.
export const TILE = /* glsl */ `
  vec4 tileAt(float k) {
    if (k < 5.5) return vec4(mod(k, 3.0), floor(k / 3.0) + 1.0, 1.0, 1.0) / 3.0;
    if (k < 9.5) return vec4((k - 6.0) * 0.125, 0.0, 0.125, 0.33333);
    if (k < 10.5) return vec4(0.5, 0.0, 0.33333, 0.33333);
    return vec4(0.83333, (k - 11.0) / 6.0, 0.16667, 0.16667);
  }`;

export function createCanopy({ THREE, renderer, quality }, toward) {
  const level = { low: 0, mid: 1, high: 2 }[quality];
  const lean = { x: toward.x / toward.y, z: toward.z / toward.y }; // how far the light moves sideways for every metre it falls
  const N = [176, 288, 400][level], WIDE = [64, 80, 96][level], FLOORS = LAYERS / 2;

  const volume = (data, w, h, d) => {
    const t = new THREE.Data3DTexture(data, w, h, d);
    t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    return t;
  };
  const clear = () => volume(new Uint8Array([255]), 1, 1, 1);
  const noShadow = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
  noShadow.compareFunction = THREE.LessEqualCompare; noShadow.minFilter = noShadow.magFilter = THREE.LinearFilter;
  const uniforms = {
    uMoonLeft: { value: clear() }, uSkyLeft: { value: clear() },
    uLayers: { value: new THREE.Vector4(0, 0, 0, 0) },  // the corner of the block, 1 / its width, 1 / its height
    uFloors: { value: new THREE.Vector4(0, 0, 0, 0) },
    uPrint: { value: noShadow }, uPrintAt: { value: new THREE.Matrix4().makeTranslation(9, 9, 0) }, uPrintPx: { value: new THREE.Vector2(1, 1) },
  };

  // ---------- 80 layers ----------
  let left = null, x0 = 0, z0 = 0, width = 1, top = 1;
  function fill(cards) {
    let x1 = -1e9, z1 = -1e9, wx = 1e9, wz = 1e9, far = -1e9; x0 = z0 = 1e9; top = 0;
    for (const c of cards) {
      const x = c[0] - lean.x * c[1], z = c[2] - lean.z * c[1];
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); top = Math.max(top, c[1] + c[3]);
      wx = Math.min(wx, c[0]); wz = Math.min(wz, c[2]); far = Math.max(far, c[0], c[2]);
    }
    x0 -= 2; z0 -= 2; top += 0.6; width = Math.max(x1 - x0, z1 - z0) + 2; wx -= 6; wz -= 6;
    const cell = width / N, tall = top / LAYERS, wide = (Math.max(far - wx, far - wz) + 6) / WIDE, rise = top / FLOORS;
    const thick = new Float32Array(N * N * LAYERS), rough = new Float32Array(WIDE * WIDE * FLOORS), w = new Float32Array(4096);
    for (const c of cards) {
      const hang = HANGING(c[12]), r = c[3] * (hang ? 0.6 : 0.82), y = c[1] - (hang ? c[3] : 0);
      const area = Math.PI * r * r * (hang ? 0.45 : c[12] > 3 && c[12] < 6 ? 0.42 : 0.85) * THICK, R = r + cell * 0.4;
      const k0 = Math.max(0, Math.floor((y - R) / tall)), k1 = Math.min(LAYERS - 1, Math.floor((y + R) / tall));
      // Spread it over the places it touches, so that all shares together make one card.
      for (let pass = 0, sum = 0; pass < 2; pass++) {
        let n = 0;
        for (let k = k0; k <= k1; k++) {
          const h = (k + 0.5) * tall, cx = (c[0] - lean.x * h - x0) / cell - 0.5, cz = (c[2] - lean.z * h - z0) / cell - 0.5, e = R / cell, dy = (h - y) / R;
          for (let j = Math.max(0, Math.ceil(cz - e)); j <= Math.min(N - 1, cz + e); j++) for (let i = Math.max(0, Math.ceil(cx - e)); i <= Math.min(N - 1, cx + e); i++) {
            if (pass) { thick[(k * N + j) * N + i] += (w[n++] / sum) * area / (cell * cell * tall); continue; }
            const v = Math.max(0, 1.05 - dy * dy - ((i - cx) ** 2 + (j - cz) ** 2) / (e * e)); w[n++] = v; sum += v;
          }
        }
        if (!sum) break;
      }
      const i = Math.floor((c[0] - wx) / wide), j = Math.floor((c[2] - wz) / wide), k = Math.max(0, Math.min(FLOORS - 1, Math.floor(y / rise)));
      rough[(k * WIDE + j) * WIDE + i] += area / (wide * wide * rise);
    }
    // Down through the layers.
    const path = tall / toward.y, fade = Float32Array.from({ length: 1025 }, (_, i) => 255 * Math.exp(-i / 128)), above = new Float32Array(N * N);
    left = new Uint8Array(N * N * LAYERS);
    for (let k = LAYERS - 1; k >= 0; k--) for (let i = 0, o = k * N * N; i < N * N; i++, o++) {
      const t = thick[o] * path, here = above[i] + t * 0.5;
      left[o] = here ? fade[Math.min(1024, (here * 128) | 0)] : 255; above[i] = here + t * 0.5;
    }
    // Light from the whole sky: the same, but it spreads as it falls.
    const sky = new Uint8Array(WIDE * WIDE * FLOORS); let over = new Float32Array(WIDE * WIDE), next = new Float32Array(WIDE * WIDE);
    const at = (i, j) => over[Math.max(0, Math.min(WIDE - 1, j)) * WIDE + Math.max(0, Math.min(WIDE - 1, i))];
    for (let k = FLOORS - 1; k >= 0; k--) {
      for (let j = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++) next[j * WIDE + i] = at(i, j) * 0.36 + (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) * 0.11 + (at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) * 0.05;
      [over, next] = [next, over];
      for (let i = 0, o = k * WIDE * WIDE; i < WIDE * WIDE; i++, o++) { const t = rough[o] * rise; sky[o] = 255 * Math.exp(-(over[i] + t * 0.5) * 0.7); over[i] += t; }
    }
    uniforms.uMoonLeft.value.dispose(); uniforms.uSkyLeft.value.dispose();
    uniforms.uMoonLeft.value = volume(left, N, N, LAYERS); uniforms.uSkyLeft.value = volume(sky, WIDE, WIDE, FLOORS);
    uniforms.uLayers.value.set(x0, z0, 1 / width, 1 / top); uniforms.uFloors.value.set(wx, wz, 1 / (wide * WIDE), 1 / top);
  }
  function openAt(x, y, z) {
    if (!left || y >= top) return 1;
    const u = ((x - lean.x * y - x0) / width) * N - 0.5, v = ((z - lean.z * y - z0) / width) * N - 0.5, h = Math.max(0, (y / top) * LAYERS - 0.5);
    if (u < 0 || v < 0 || u > N - 1.01 || v > N - 1.01) return 1;
    const i = Math.floor(u), j = Math.floor(v), k = Math.min(LAYERS - 2, Math.floor(h)), a = u - i, b = v - j, c = Math.min(1, h - k), o = (k * N + j) * N + i;
    const flat = (q) => (left[q] * (1 - a) + left[q + 1] * a) * (1 - b) + (left[q + N] * (1 - a) + left[q + N + 1] * a) * b;
    return (flat(o) * (1 - c) + flat(o + N * N) * c) / 255;
  }

  // ---------- the sharp print ----------
  let target = null, again = null;
  function print(meshes, cards, map) {
    const cam = new THREE.OrthographicCamera(), set = new THREE.Scene(), box = new THREE.Box3(), v = new THREE.Vector3(), all = new THREE.Box3(), aim = new THREE.Matrix4();
    cam.position.copy(toward).multiplyScalar(150); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
    const petals = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { map: { value: map } },
      vertexShader: /* glsl */ `
        attribute vec4 aPos, aDir, aKind; varying vec2 vUv; ${TILE}
        void main() {
          vec3 p = aPos.xyz + modelMatrix[3].xyz, right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          vec2 q = position.xy; float k = aKind.x; vec4 tile = tileAt(k);
          if (k > 5.5 && k < 9.5) p += right * q.x * aPos.w * 0.375 + vec3(0.0, 1.0, 0.0) * (q.y - 1.0) * aPos.w;
          else { float a = aDir.w * 3.1416, c = cos(a), s = sin(a); p += (right * (q.x * c - q.y * s) + up * (q.x * s + q.y * c)) * aPos.w * ${SPARSE}; }
          vUv = tile.xy + (q * 0.5 + 0.5) * tile.zw; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: "uniform sampler2D map; varying vec2 vUv; void main(){ if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(1.0); }",
    });
    for (const [list, mat] of [[meshes, solid], [cards, petals]]) for (const m of list) {
      const copy = new THREE.Mesh(m.geometry, mat); m.updateWorldMatrix(true, false);
      copy.matrixAutoUpdate = false; copy.matrix.copy(m.matrixWorld); copy.frustumCulled = false; set.add(copy);
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const s = m.geometry.boundingSphere; v.copy(s.center).applyMatrix4(m.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
      all.union(box.setFromCenterAndSize(v, new THREE.Vector3(2, 2, 2).multiplyScalar(s.radius)));
    }
    cam.left = all.min.x; cam.right = all.max.x; cam.bottom = all.min.y; cam.top = all.max.y; cam.near = -all.max.z - 1; cam.far = -all.min.z + 1; cam.updateProjectionMatrix();
    const most = renderer.capabilities.maxTextureSize, W = Math.min(most, [1536, 2560, 4096][level]), H = Math.min(most, Math.round((W * (cam.top - cam.bottom)) / (cam.right - cam.left) / 64) * 64);
    target = new THREE.WebGLRenderTarget(W, H, { magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    target.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    target.depthTexture.compareFunction = THREE.LessEqualCompare; target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.LinearFilter;
    again = () => { const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target); renderer.render(set, cam); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto; };
    again(); renderer.domElement.addEventListener("webglcontextrestored", again);
    aim.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    uniforms.uPrint.value = target.depthTexture; uniforms.uPrintAt.value.copy(aim); uniforms.uPrintPx.value.set(1 / W, 1 / H);
  }

  const taps = [
    "return texture(uPrint, s);",
    "return (texture(uPrint, s + vec3(-e.x, -e.y, 0.0)) + texture(uPrint, s + vec3(e.x, -e.y, 0.0)) + texture(uPrint, s + vec3(-e.x, e.y, 0.0)) + texture(uPrint, s + vec3(e.x, e.y, 0.0))) * 0.25;",
    "float a = 0.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) a += texture(uPrint, s + vec3(vec2(float(i), float(j)) * e * 1.7, 0.0)) * (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0); return a / 16.0;",
  ][level];
  const glsl = /* glsl */ `
    uniform highp sampler3D uMoonLeft, uSkyLeft; uniform highp sampler2DShadow uPrint; uniform vec4 uLayers, uFloors; uniform mat4 uPrintAt; uniform vec2 uPrintPx;
    // How much of the moon, and of the whole sky, is left here below all the layers of blossom.
    float moonLeft(vec3 p) { return texture(uMoonLeft, vec3((p.xz - vec2(${lean.x.toFixed(5)}, ${lean.z.toFixed(5)}) * p.y - uLayers.xy) * uLayers.z, p.y * uLayers.w)).r; }
    float skyLeft(vec3 p) { return texture(uSkyLeft, vec3((p.xz - uFloors.xy) * uFloors.z, p.y * uFloors.w)).r; }
    // The same as printed() below with a single look, where nobody sees the edge.
    float printedOnce(vec3 p) { vec3 s = (uPrintAt * vec4(p, 1.0)).xyz; return abs(s.x - 0.5) > 0.499 || abs(s.y - 0.5) > 0.499 || s.z > 1.0 ? 1.0 : texture(uPrint, s); }
    // 1 where nothing at all stands between a point and the moon.
    float printed(vec3 p) {
      vec3 s = (uPrintAt * vec4(p, 1.0)).xyz; vec2 e = uPrintPx * 0.75;
      if (abs(s.x - 0.5) > 0.499 || abs(s.y - 0.5) > 0.499 || s.z > 1.0) return 1.0;
      ${taps}
    }`;

  return {
    uniforms, glsl, fill, print, openAt,
    dispose() { renderer.domElement.removeEventListener("webglcontextrestored", again); uniforms.uMoonLeft.value.dispose(); uniforms.uSkyLeft.value.dispose(); target?.dispose(); noShadow.dispose(); },
  };
}
