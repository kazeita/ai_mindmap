// Where every tree and branch stands. Plain data and no three.js, so the tests
// can prove that every treetop can be reached.
export function mulberry(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TREES = 20, RADIUS = 60;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// The grove stands in a lake so still that it is a mirror. Its surface is height 0,
// and she walks on it. Round every trunk a low island rises out of the water.
const BED = -0.36, ISLAND = 0.38;
// Small islands of rock and silver grass between the trees: {x, z, r}.
const ISLETS = [[7.6, 8.4, 2.7], [-9.2, 3.2, 2.2], [3.4, -17.5, 3.3], [-33, -9, 2.6], [30, -21, 2.8], [-26, 27, 2.4], [27, 30, 2.5]].map(([x, z, r]) => ({ x, z, r }));

// She starts between two trees with nothing but water between her and the moon. The great gate far
// out in the lake stands on the same line, and so does the picture behind the title.
export const AXIS = -10;
// The gate at the old tree, and the path that leads from it to Grandma's house.
export const GATE = { x: 0, z: 6.6, half: 2.35 };
export const PATH = [[1.0, 18], [0.9, 12], [0, 6.6], [-1.9, 2.9], [-3.1, -0.6], [-5.2, -4.4], [-9.6, -12.5], [-17.5, -19], [-29, -21.5], [-32.4, -30.5], [-33.5, -37.4]];
// Stone lanterns: two by the gate, the others along the path. Their light is this high above the ground.
const STONES = [[-3.45, 7.2], [3.45, 7.2], [-4.6, 0.6], [-6.3, -6.2], [-13.6, -12.2], [-18.2, -17.4], [-29.6, -22.4]], FLAME = 1.24;

// Grandma's house, at the edge on the city side. yaw: which way its open side looks; floor: how high above the soil.
export const HOUSE = { x: -37, z: -37, yaw: (-70 * Math.PI) / 180, r: 5.2, floor: 0.5 };
// From the house's own measure (home.js, house.js) to the world.
export const housePoint = (x, z) => ({ x: HOUSE.x + x * Math.cos(HOUSE.yaw) + z * Math.sin(HOUSE.yaw), z: HOUSE.z - x * Math.sin(HOUSE.yaw) + z * Math.cos(HOUSE.yaw) });
// Four rounds that together cover it.
export const HOUSE_ROUNDS = [[-1.5, -1.15], [1.7, -1.15], [-1.5, 1.2], [1.7, 1.2]].map(([x, z]) => ({ ...housePoint(x, z), r: 2.05 }));

// The trunk bends: this is where its middle is, y metres above its foot.
export function axisAt(tree, y, out = {}) {
  const u = Math.max(0, Math.min(1, y / tree.height)) ** 1.6;
  out.x = tree.x + tree.lean.x * u;
  out.z = tree.z + tree.lean.z * u;
  return out;
}

// Where her feet are, t along the branch from trunk (0) to tip (1). Branches
// arch and wind a little, so use this and don't draw a straight line from a to b.
export function pointOn(branch, t, out = {}) {
  const { a, b, bow = 0, wind = 0, twist = 0 } = branch, dx = b.x - a.x, dz = b.z - a.z, flat = Math.hypot(dx, dz) || 1;
  const u = Math.max(0, Math.min(1, t)), side = wind * Math.sin(Math.PI * u) + twist * Math.sin(2 * Math.PI * u);
  out.x = a.x + dx * t - (dz / flat) * side;
  out.z = a.z + dz * t + (dx / flat) * side;
  // Her feet are on top of the wood, not in the middle of it.
  out.y = a.y + (b.y - a.y) * t + bow * 4 * u * (1 - u) + branch.ra + (branch.rb - branch.ra) * t;
  return out;
}

export function makeGrove(seed = 176) {
  const rnd = mulberry(seed);
  const range = (lo, hi) => lo + rnd() * (hi - lo);
  const trees = [];
  const plant = (x, z, height, r) => {
    const a = range(0, Math.PI * 2), lean = height * range(0.05, 0.13);
    trees.push({
      id: trees.length, x, z, y: ISLAND, height, r,
      lean: { x: Math.cos(a) * lean, z: Math.sin(a) * lean }, branches: [],
    });
  };
  // The old tree in the middle, then each new one a jump away from another.
  plant(0, 0, 27, 1.5);
  for (let tries = 0; trees.length < TREES && tries < 9000; tries++) {
    const from = trees[Math.floor(rnd() * trees.length)];
    const a = range(0, Math.PI * 2), d = range(15.2, 18.5);
    const x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d;
    if (Math.hypot(x, z) > RADIUS - 9) continue;
    // Behind the old tree its crown would hide the moon: that is the glade where she starts.
    if (z > 5 && Math.abs(x) < 14.5) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 14.8)) continue; // room to fly and to see between them
    if (ISLETS.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 2.2)) continue;
    if (Math.hypot(HOUSE.x - x, HOUSE.z - z) < HOUSE.r + 5.5) continue;
    if (PATH.some(([px, pz], i) => { const [qx, qz] = PATH[Math.min(i + 1, PATH.length - 1)]; return [0, 0.25, 0.5, 0.75].some((u) => Math.hypot(px + (qx - px) * u - x, pz + (qz - pz) * u - z) < 2.6); })) continue;
    plant(x, z, 15.4 + z * 0.045 + range(-1.5, 1.5), range(0.58, 0.84));
  }

  // How high the ground is at a place, the bed of the lake included. No island is quite round.
  const land = [
    ...trees.map((t) => ({ x: t.x, z: t.z, flat: t.r + 0.8, end: t.r + (t.id ? 4.6 : 7), top: ISLAND })),
    ...ISLETS.map((p) => ({ x: p.x, z: p.z, flat: p.r * 0.2, end: p.r * 1.45, top: 0.22 })),
    { x: HOUSE.x, z: HOUSE.z, flat: HOUSE.r + 0.6, end: HOUSE.r + 5.2, top: ISLAND },
  ];
  const bedAt = (x, z) => {
    let h = BED;
    for (const i of land) {
      const dx = x - i.x, dz = z - i.z, far = i.end * 1.3;
      if (Math.abs(dx) > far || Math.abs(dz) > far) continue;
      const a = Math.atan2(dz, dx), d = Math.hypot(dx, dz) * (1 + 0.13 * Math.sin(a * 2 + i.x) + 0.07 * Math.sin(a * 5 + i.z));
      h = Math.max(h, BED + (i.top - BED) * (1 - smooth(i.flat, i.end, d)));
    }
    return h;
  };
  const heightAt = (x, z) => Math.max(0, bedAt(x, z)); // where feet are

  const branches = [];
  for (const tree of trees) {
    const near = trees
      .filter((o) => o !== tree)
      .map((o) => ({ a: Math.atan2(o.z - tree.z, o.x - tree.x), d: Math.hypot(o.x - tree.x, o.z - tree.z) }))
      .filter((o) => o.d < 23)
      .sort((p, q) => p.d - q.d);
    const grow = (y, angle, length) => {
      const c = axisAt(tree, y), r = tree.r * (1 - 0.6 * (y / tree.height)) * 0.7;
      const dx = Math.cos(angle), dz = Math.sin(angle), rise = length * range(0.05, 0.14);
      const branch = {
        id: branches.length, tree: tree.id, length,
        a: { x: c.x + dx * r, y: tree.y + y, z: c.z + dz * r },
        b: { x: c.x + dx * (r + length), y: tree.y + y + rise, z: c.z + dz * (r + length) },
        ra: 0.36, rb: 0.2,
        // How far it arches up, bends to one side, and bends back again.
        bow: range(-0.12, 0.3), wind: range(-0.5, 0.5), twist: range(-0.2, 0.2),
      };
      branches.push(branch);
      tree.branches.push(branch.id);
    };
    // One branch at a time, like a winding stair: every other one points at a
    // neighbour, the next one away from it, so there is always air above her head.
    let level = 0, last = 0;
    for (let y = 3; y < tree.height - 2.4; y += range(2.2, 2.6), level++) {
      const taper = 1 - 0.25 * (y / tree.height), toward = level % 2 ? null : near[(level / 2) % Math.max(1, near.length)];
      last = toward ? toward.a + range(-0.2, 0.2) : last + Math.PI * range(0.72, 1.28);
      grow(y, last, (toward ? Math.max(4.4, Math.min(7.4, toward.d / 2 - 1.2)) : range(4.2, 6)) * taper);
    }
    const top = axisAt(tree, tree.height);
    tree.crown = { x: top.x, y: tree.y + tree.height + 0.7, z: top.z };
  }

  // Paper lanterns, hung under the branches. They light the trees (look.js).
  const lamps = [], spot0 = {};
  for (const b of branches) {
    const t = range(0.45, 0.85), drop = range(0.55, 0.95), pick = rnd();
    pointOn(b, t, spot0);
    const up = spot0.y - heightAt(spot0.x, spot0.z);
    if (up > 14 || pick > 0.75) continue;
    const hang = spot0.y - 2 * (b.ra + (b.rb - b.ra) * t);
    lamps.push({ x: spot0.x, y: hang - drop, z: spot0.z, top: hang, branch: b.id, power: range(0.8, 1.15) });
  }

  for (const [x, z] of STONES) lamps.push({ x, y: heightAt(x, z) + FLAME, z, stone: true, power: 1.05 });
  { const { x, z } = housePoint(1.95, -3.05), floor = heightAt(HOUSE.x, HOUSE.z) + HOUSE.floor; lamps.push({ x, y: floor + 1.62, z, top: floor + 2.2, power: 1.25 }); } // by Grandma's veranda

  // Push something of radius r out of the trunks and back inside the grove.
  const spot = {}, blocks = HOUSE_ROUNDS.map((b) => ({ ...b, top: 99 })); // top: how high it reaches; she can jump over the rest
  for (const [x, z] of STONES) blocks.push({ x, z, r: 0.3, top: heightAt(x, z) + 1.7 });
  for (const s of [-1, 1]) blocks.push({ x: GATE.x + s * GATE.half, z: GATE.z, r: 0.24, top: heightAt(GATE.x, GATE.z) + 4 });
  const collide = (p, r) => {
    for (const t of trees) {
      const above = p.y - t.y;
      if (above > t.height) continue;
      axisAt(t, Math.max(0, above), spot);
      const dx = p.x - spot.x, dz = p.z - spot.z, min = t.r + r, d = Math.hypot(dx, dz);
      if (d < min && d > 1e-4) { p.x = spot.x + (dx / d) * min; p.z = spot.z + (dz / d) * min; }
    }
    for (const b of blocks) {
      if (p.y > b.top) continue;
      const dx = p.x - b.x, dz = p.z - b.z, min = b.r + r, d = Math.hypot(dx, dz);
      if (d < min && d > 1e-4) { p.x = b.x + (dx / d) * min; p.z = b.z + (dz / d) * min; }
    }
    const d = Math.hypot(p.x, p.z);
    if (d > RADIUS) { p.x *= RADIUS / d; p.z *= RADIUS / d; }
    return p;
  };

  // She starts on the ground, facing the old tree with the moon behind it. ground.js writes down in `bushes` where it plants them.
  return { seed, radius: RADIUS, trees, branches, lamps, islets: ISLETS, islands: land, house: HOUSE, blocks, bushes: [], heightAt, bedAt, collide, spawn: { x: AXIS, z: -29, yaw: 0 } };
}
