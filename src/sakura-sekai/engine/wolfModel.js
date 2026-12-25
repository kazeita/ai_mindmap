// Draws the pack. Every wolf shares one skeleton, one skin for near and one for
// far, and one texture with a row of joints per wolf, so nine cost no more calls than one.
import { buildWolf } from "./wolfShape.js";
import { JOINTS, createMotion } from "./wolfMotion.js";
import { EXTRA, createPaint } from "./wolfPaint.js";
import { createMist } from "./wolfMist.js";

// How fine the skin is and how thick the coat (wolfShape.js), and how many wolves may be close at once.
// shade: a wolf farther than this throws no shadow.
const LEVEL = {
  high: { near: { cut: 0.95, fur: 0.9 }, far: { cut: 0.42, fur: 0.18, small: false }, close: 3, shade: 45 },
  mid: { near: { cut: 0.6, fur: 0.42 }, far: { cut: 0.3, fur: 0.07, small: false }, close: 3, shade: 32 },
  low: { near: { cut: 0.5, fur: 0.3, small: false }, far: { cut: 0.25, fur: 0.04, small: false }, close: 2, shade: 0 },
};

export function createWolfModel(ctx, count) {
  const { THREE, scene, look, shared, quality, camera } = ctx, level = LEVEL[quality];
  const WIDE = JOINTS * 3 + EXTRA.count, rig = new Float32Array(WIDE * count * 4);
  const rigMap = new THREE.DataTexture(rig, WIDE, count, THREE.RGBAFormat, THREE.FloatType), uRig = { value: rigMap };
  const paint = createPaint(ctx, uRig, JOINTS), mist = createMist(ctx, count, WIDE);

  function mesh(shape) {
    const g = buildWolf(shape), geo = new THREE.InstancedBufferGeometry(), add = (name, data, size, norm) => geo.setAttribute(name, new THREE.BufferAttribute(data, size, norm));
    add("position", g.position, 3); add("normal", g.normal, 3); add("aBone", g.bone, 4); add("aWeight", g.weight, 4, true); add("aFur", g.fur, 4); add("aLook", g.look, 4); add("aRoot", g.root, 3);
    geo.setIndex(new THREE.BufferAttribute(g.index, 1));
    const rows = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("aRow", rows);
    const m = new THREE.Mesh(geo, paint.body);
    m.frustumCulled = false; m.customDepthMaterial = paint.shadow;
    scene.add(m);
    return { m, geo, rows };
  }
  const near = mesh(level.near), far = mesh(level.far);
  // Shadows of the whole pack come from the light model: its rows hold everyone, the far ones first.
  if (quality !== "low") {
    far.m.castShadow = true;
    let all = 0, some = 0;
    far.m.onBeforeShadow = () => { some = far.geo.instanceCount; all = far.all; far.geo.instanceCount = all; };
    far.m.onAfterShadow = () => { far.geo.instanceCount = some; };
  }

  const motions = Array.from({ length: count }, (_, i) => createMotion((i * 0.381966) % 1));
  const spots = Array.from({ length: count }, () => look.here());
  const wind = Array.from({ length: count }, () => new THREE.Vector3());
  const order = Array.from({ length: count }, (_, i) => i), away = new Float32Array(count), isNear = new Uint8Array(count);
  const seen = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere();
  const flow = new THREE.Vector3();
  let whole = 1;

  function update(wolves, dt, t) {
    whole = ctx.sky?.gap?.value ?? 1;
    const moved = 1 - Math.exp(-dt * 6);
    camera.updateMatrixWorld();
    seen.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < count; i++) {
      const w = wolves[i], at = WIDE * i * 4, m = motions[i], e = at + JOINTS * 12;
      w.scale = w.show ?? w.size;
      if (w.cut) { m.reset(); wind[i].set(0, 0, 0); }
      m.update(w, dt, t, w.eyes, rig, at);
      const s = spots[i], h = s.lamp.value;
      s.update(w.x, w.y, w.z, w.cut ? 1 : 0.15);
      // The coat streams against the way it flies, and with the night wind.
      const air = shared.uWind.value;
      flow.set(-w.vx * 0.085 + air.x * air.w * 0.5, -w.vy * 0.085 + 0.05, -w.vz * 0.085 + air.z * air.w * 0.5).clampLength(0, 1.15);
      wind[i].lerp(flow, moved);
      rig.set([h.x, h.y, h.z, h.w], e);
      const glow = 3.4 + 2.2 * w.charge;
      rig[e + 4] = s.open.value; rig[e + 5] = whole * (1 - 0.75 * w.charge); rig[e + 6] = w.charge; rig[e + 7] = glow;
      rig[e + 8] = wind[i].x; rig[e + 9] = wind[i].y; rig[e + 10] = wind[i].z; rig[e + 11] = 0;
      rig[e + 12] = w.x; rig[e + 13] = w.y; rig[e + 14] = w.z; rig[e + 15] = w.scale;
      rig[e + 16] = m.lid; rig[e + 17] = m.hackles; rig[e + 18] = i * 0.37; rig[e + 19] = 0;
      // The camera as the wolf sees it, for the stars inside.
      const dx = camera.position.x - w.x, dy = camera.position.y - w.y, dz = camera.position.z - w.z, R = m.root, k = 1 / (w.scale * w.scale);
      rig[e + 20] = (R[0] * dx + R[4] * dy + R[8] * dz) * k; rig[e + 21] = (R[1] * dx + R[5] * dy + R[9] * dz) * k; rig[e + 22] = (R[2] * dx + R[6] * dy + R[10] * dz) * k; rig[e + 23] = i * 0.37;
      away[i] = w.hidden ? Infinity : Math.hypot(dx, dy, dz) / w.scale;
    }
    rigMap.needsUpdate = true;
    mist.update(wolves, motions, rig, away, whole, dt, t);

    // The closest few get the fine model, if they are close enough to show it.
    order.sort((a, b) => away[a] - away[b]);
    let n = 0, f = 0, rest = 0;
    for (const i of order) {
      if (away[i] === Infinity) continue;
      ball.center.set(wolves[i].x, wolves[i].y, wolves[i].z); ball.radius = 2.9 * wolves[i].scale;
      const inView = seen.intersectsSphere(ball), limit = isNear[i] ? 17 : 14;
      isNear[i] = n < level.close && away[i] < limit ? 1 : 0;
      if (!inView) continue;
      if (isNear[i]) near.rows.array[n++] = i; else far.rows.array[f++] = i;
    }
    rest = f;
    for (const i of order) if (away[i] !== Infinity && away[i] < level.shade && !far.rows.array.subarray(0, f).includes(i)) far.rows.array[rest++] = i;
    near.geo.instanceCount = n; far.geo.instanceCount = f; far.all = rest;
    near.m.visible = n > 0; far.m.visible = rest > 0;
    near.rows.needsUpdate = far.rows.needsUpdate = true;
  }
  return { update, motions, paint, near, far, mist, dispose() { paint.dispose(); mist.dispose(); rigMap.dispose(); near.geo.dispose(); far.geo.dispose(); } };
}
