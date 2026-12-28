// Grandma's house from outside: walls, a thatched roof and what stands around it.
// The room behind the veranda is home.js, in the same measure (floor y 0, garden -z).
export function buildHouse({ THREE, add, fine, place, kinds, rnd, ground }) {
  const { MOSSY, UPRIGHT, ACROSS, CLEAN, GLOW, THATCH } = kinds, TAU = Math.PI * 2;
  const DARK = 0x5d4850, BOARD = 0x6e5757, PLASTER = 0xcdb8a6, STRAW = 0xc9a87c, LOG = 0x9a7a66;
  const range = (a, b) => a + rnd() * (b - a), local = new THREE.Matrix4(), turn = new THREE.Euler();
  const put = (geo, colour, kind, x, y, z, { ry = 0, rx = 0, rz = 0, hard = true, sway } = {}) => {
    geo.applyMatrix4(local.makeRotationFromEuler(turn.set(rx, ry, rz)).setPosition(x, y, z)).applyMatrix4(place);
    add(geo, colour, kind, { hard, sway });
  };
  const bar = (x0, y0, z0, x1, y1, z1, colour, kind) => put(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), colour, kind, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const X0 = -3.02, X1 = 3.22, Z0 = -1.5, Z1 = 2.64, TOP = 2.3;

  // Walls: pale plaster above, dark boards below, posts between.
  bar(X0 - 0.03, 0.72, Z0, X0 + 0.03, TOP, Z1, PLASTER, CLEAN); bar(X1 - 0.03, 0.72, Z0, X1 + 0.03, TOP, Z1, PLASTER, CLEAN); bar(X0, 0.72, Z1 - 0.03, X1, TOP, Z1 + 0.03, PLASTER, CLEAN);
  const boards = (n, at) => { for (let i = 0; i < n; i++) at(i / n, (i + 1) / n - 0.012 / n, rnd() * 0.012); };
  for (const x of [X0, X1]) boards(fine ? 18 : 6, (a, b, d) => { const s = Math.sign(x); bar(Math.min(x, x + s * (0.05 + d)), -0.45, Z0 + (Z1 - Z0) * a, Math.max(x, x + s * (0.05 + d)), 0.74, Z0 + (Z1 - Z0) * b, BOARD, UPRIGHT); });
  boards(fine ? 26 : 8, (a, b, d) => bar(X0 + (X1 - X0) * a, -0.7, Z1, X0 + (X1 - X0) * b, 0.74, Z1 + 0.05 + d, BOARD, UPRIGHT));
  for (const [x, z] of [[X0, Z0], [X0, 0.55], [X0, Z1], [0.1, Z1], [X1, Z1], [X1, 0.55], [X1, Z0]]) { bar(x - 0.075, -0.2, z - 0.075, x + 0.075, TOP, z + 0.075, DARK, UPRIGHT); put(new THREE.CylinderGeometry(0.17, 0.22, 0.9, 9), 0x8d8690, MOSSY, x, -0.62, z); }
  for (const x of [X0, X1]) for (const y of [0.74, 1.62]) bar(x - 0.05, y, Z0, x + 0.05, y + 0.08, Z1, DARK, ACROSS);
  for (const y of [0.74, 1.62]) bar(X0, y, Z1 - 0.05, X1, y + 0.08, Z1 + 0.05, DARK, ACROSS);
  bar(X0, -0.5, -1.62, X1, -0.09, -1.56, 0x2c2230, CLEAN); // the dark under the veranda
  for (const x of [-2.9, -0.95, 1.05, 3.05]) { bar(x - 0.05, -0.75, -2.62, x + 0.05, -0.2, -2.52, DARK, UPRIGHT); put(new THREE.CylinderGeometry(0.13, 0.18, 0.5, 8), 0x8d8690, MOSSY, x, -0.78, -2.57); }

  // Inside, seen through the open front: a smooth wall, a hanging scroll and a low chest.
  bar(X0 + 0.04, 0, Z1 - 0.08, X1 - 0.04, TOP, Z1 - 0.05, 0xd9c3a8, CLEAN); bar(X0 + 0.04, 0.5, Z1 - 0.1, X1 - 0.04, 0.55, Z1 - 0.07, DARK, CLEAN);
  bar(0.72, 0.78, Z1 - 0.1, 1.08, 1.82, Z1 - 0.085, 0xf4ecdd, CLEAN); for (const y of [0.76, 1.82]) bar(0.68, y, Z1 - 0.12, 1.12, y + 0.03, Z1 - 0.085, DARK, CLEAN); put(new THREE.CircleGeometry(0.11, 20), 0xe9b8c6, CLEAN, 0.9, 1.5, Z1 - 0.105, { ry: Math.PI, hard: false });
  bar(-2.5, 0, 2.12, -1.2, 0.62, 2.52, 0x7b4f3c, CLEAN); for (const y of [0.2, 0.41]) bar(-2.46, y, 2.105, -1.24, y + 0.012, 2.125, 0x3a2430, CLEAN);

  // A round window of paper, lit from inside.
  put(new THREE.CircleGeometry(0.46, fine ? 32 : 18), 0xffd9a0, GLOW, X1 + 0.045, 1.2, 1.55, { ry: Math.PI / 2, hard: false });
  put(new THREE.TorusGeometry(0.47, 0.035, 6, fine ? 30 : 16), DARK, CLEAN, X1 + 0.05, 1.2, 1.55, { ry: Math.PI / 2, hard: false });
  for (const d of [-0.23, 0, 0.23]) { const h = Math.sqrt(0.46 ** 2 - d * d); bar(X1 + 0.045, 1.2 - h, 1.55 + d - 0.009, X1 + 0.062, 1.2 + h, 1.55 + d + 0.009, DARK, CLEAN); bar(X1 + 0.045, 1.2 + d - 0.009, 1.55 - h, X1 + 0.062, 1.2 + d + 0.009, 1.55 + h, DARK, CLEAN); }

  // The roof: straw as thick as an arm is long, round at the corners, and cut straight at the eaves.
  {
    const AROUND = [28, 44, 60][fine], cx = 0.1, cz = -0.2, P = [], I = [], S = [];
    //              half length, half depth, height
    const rings = [[3.35, 2.75, 2.24], [3.72, 3.22, 2.27], [3.86, 3.36, 2.36], [3.84, 3.33, 2.62], [3.70, 3.12, 2.90], [3.38, 2.62, 3.42], [3.02, 2.02, 3.98], [2.68, 1.38, 4.48], [2.42, 0.80, 4.82], [2.30, 0.42, 4.98], [2.20, 0.10, 5.05]];
    let down = 0;
    rings.forEach(([a, b, y], i) => {
      if (i) down += Math.hypot(rings[i - 1][1] - b, y - rings[i - 1][2]);
      for (let j = 0; j <= AROUND; j++) {
        const t = (j / AROUND) * TAU, c = Math.cos(t), s = Math.sin(t), k = (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (-1 / 7), wave = i > 1 ? 0.025 * Math.sin(j * 1.7 + i) + 0.02 * Math.sin(j * 0.63 + i * 2.1) : 0;
        P.push(cx + c * k * a, y + wave - (i < 4 ? 0.09 * (Math.abs(c * s) * 2) ** 3 * -1 : 0), cz + s * k * b);
        S.push(Math.abs(s) * k > Math.abs(c) * k ? c * k * a : s * k * b); // along the eaves: the straw runs across this
        if (i && j) { const q = i * (AROUND + 1) + j, p = q - AROUND - 1; I.push(p - 1, q - 1, p, p, q - 1, q); }
      }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    put(g, STRAW, THATCH, 0, 0, 0, { hard: false, sway: (i) => S[i] });
    // The ridge: a roll of straw under crossed logs.
    put(new THREE.CylinderGeometry(0.24, 0.24, 4.9, 12).rotateZ(Math.PI / 2), STRAW, THATCH, cx, 5.06, cz, { hard: false, sway: (i) => i * 0.4 });
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) put(new THREE.CylinderGeometry(0.045, 0.06, 1.5, 7), LOG, UPRIGHT, cx - 2.05 + i * 0.82, 5.12, cz + s * 0.18, { rx: s * -0.72, hard: false });
    put(new THREE.CylinderGeometry(0.06, 0.06, 5.2, 7).rotateZ(Math.PI / 2), LOG, ACROSS, cx, 5.42, cz, { hard: false });
  }

  // In front: a flat stone to step up from, wooden clogs, a jar. At the side: firewood.
  { const g = new THREE.SphereGeometry(1, 14, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.62 + 0.05 * Math.sin(p.getZ(i) * 4)), Math.max(-1, Math.min(0.45, p.getY(i))) * 0.36, p.getZ(i) * 0.34); g.computeVertexNormals(); put(g, 0x9a92a0, MOSSY, 0.25, ground(0.25, -3.1) + 0.12, -3.1, { hard: false }); }
  for (const s of [-1, 1]) {
    const y = ground(0.25, -3.1) + 0.3, x = 0.27 + s * 0.075;
    bar(x - 0.045, y + 0.03, -3.21, x + 0.045, y + 0.05, -2.99, 0xc39a74, CLEAN); for (const z of [-3.16, -3.06]) bar(x - 0.043, y, z - 0.01, x + 0.043, y + 0.03, z + 0.01, 0xa98262, CLEAN);
    bar(x - 0.03, y + 0.05, -3.13, x + 0.03, y + 0.075, -3.115, 0x4a4f9a, CLEAN);
  }
  if (fine) for (let row = 0, n = 0; row < 5; row++) for (let i = 0; i < 9 - (row % 2); i++, n++) put(new THREE.CylinderGeometry(0.075, 0.075, range(0.42, 0.5), 7).rotateZ(Math.PI / 2), [LOG, 0x8a6d60, 0xa98a74][n % 3], ACROSS, X1 + 0.36, ground(X1 + 0.4, -0.6) + 0.12 + row * 0.128, -1.25 + i * 0.152 + (row % 2) * 0.076, { hard: false });
  { const jar = [[0, 0], [0.16, 0], [0.24, 0.18], [0.25, 0.32], [0.2, 0.46], [0.22, 0.5], [0.17, 0.49]].map(([a, b]) => new THREE.Vector2(a, b)); put(new THREE.LatheGeometry(jar, 14), 0x5f6a8c, CLEAN, -2.55, ground(-2.5, -3.2) - 0.02, -3.2, { hard: false }); }
}
