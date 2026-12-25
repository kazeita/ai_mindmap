// Ten-chan: the client's own model, used exactly as drawn. FIRST VERSION of her
// movement: bones are set from state.girl, hair, skirt, wings and tail swing by themselves.
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import modelUrl from "../models/Ten-chan.vrm?url";
import { beadPoints } from "./look.js";

const SIDES = [["left", 1], ["right", -1]], THIGH = 0.353, SHIN = 0.414; // metres
// Poses in radians. Leg: thigh (minus is forward), knee, foot (plus points the toes).
// Arm: up (0 is straight out to the side), back, elbow up, elbow in front, wrist up.
// Back: hips, spine, chest, head (plus bends forward). Last: knees and toes together.
//           front leg           other leg           arms                            back                        together
const POSE = {
  stand:  [ 0.00, 0.05, 0.00,   0.00, 0.05, 0.00,  -1.12, 0.05, 0.05, 0.40, 0.25,   0.00,  0.00,  0.00,  0.00,  0.7],
  run:    [ 0.00, 0.25, 0.15,   0.00, 0.25, 0.15,  -0.95, 0.05, 0.05, 1.15, 0.20,   0.10,  0.04,  0.02, -0.10,  0.4],
  rise:   [-1.35, 1.75, 0.60,   0.28, 0.50, 0.85,   0.12, 0.10, 1.10, 0.20, 0.40,   0.00, -0.06, -0.08, -0.14,  0.6], // one knee up, hands thrown up
  hang:   [ 0.05, 1.95, 0.75,  -0.12, 1.65, 0.75,  -0.08, 0.35, 1.15, 0.10, 0.55,  -0.04, -0.12, -0.10, -0.10,  1.0], // heels kicked up behind her
  fall:   [-0.60, 0.95, 0.30,  -0.20, 0.70, 0.45,   0.50, 0.05, 0.75, 0.10, 0.45,   0.06,  0.00,  0.00,  0.12,  1.0], // arms up like a parachute
  crouch: [-1.15, 1.80,-0.55,  -1.05, 1.70,-0.55,  -0.35, 0.40, 0.90, 0.10, 0.60,   0.28,  0.10,  0.05, -0.28,  1.0], // knees together, hands out for balance
  twirl:  [-1.00, 1.85, 0.80,   0.02, 0.10, 0.95,   0.12, 0.00, 0.30, 0.40, 0.30,   0.00, -0.04, -0.04, -0.06,  0.5],
  leap:   [-0.30, 1.05, 0.90,   0.10, 0.60, 0.90,   1.10, 0.00, 0.30, 0.00, 0.10,  -0.02, -0.08, -0.08, -0.22,  0.9], // reaching for the moon
  sit:    [-1.50, 1.45, 0.20,  -1.50, 1.30, 0.20,  -1.02, 0.00, 0.10, 0.45, 0.10,   0.00, -0.06, -0.04, -0.20,  0.7],
};

export function createGirl(ctx) {
  const { THREE, scene, state, events } = ctx;
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.y = Math.PI; // the model faces +z, the game -z
  group.add(body); scene.add(group);
  let vrm = null, gone = false;

  const bead = new THREE.Group();
  const shape = new THREE.Shape(beadPoints().map(([x, y]) => new THREE.Vector2(x, y)));
  const stone = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.25, bevelEnabled: false }), new THREE.MeshBasicMaterial());
  stone.scale.setScalar(0.085);
  const cordMat = new THREE.MeshBasicMaterial({ color: 0xd3202c });
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.005, 6, 32), cordMat);
  cord.scale.set(0.8, 1.15, 1); cord.position.set(0, 0.11, -0.045); cord.rotation.x = -0.5;
  bead.add(stone, cord);

  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const ready = loader.loadAsync(modelUrl).then((gltf) => {
    if (gone) return;
    vrm = gltf.userData.vrm;
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    vrm.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } });
    vrm.humanoid.getRawBoneNode("upperChest").add(bead);
    bead.position.set(0, -0.02, 0.15);
    body.add(vrm.scene);
    rig();
  });

  // ---------- movement ----------
  const joint = (name) => ({ r: vrm.humanoid.getNormalizedBoneNode(name).rotation, x: 0, y: 0, z: 0 });
  let J = null, k = 1;
  function rig() {
    J = { hips: joint("hips"), spine: joint("spine"), chest: joint("chest"), head: joint("head"), sides: SIDES.map(([s, m]) => ({ m, thigh: joint(`${s}UpperLeg`), knee: joint(`${s}LowerLeg`), foot: joint(`${s}Foot`), arm: joint(`${s}UpperArm`), elbow: joint(`${s}LowerArm`), hand: joint(`${s}Hand`) })) };
    // Soft, slightly curled fingers.
    for (const [s, m] of SIDES) for (const f of ["Index", "Middle", "Ring", "Little"]) for (const [part, a] of [["Proximal", 0.22], ["Intermediate", 0.35], ["Distal", 0.2]]) {
      const node = vrm.humanoid.getNormalizedBoneNode(`${s}${f}${part}`);
      if (node) node.rotation.z = -m * a;
    }
  }
  // Every joint eases toward its target, so one movement always flows into the next.
  const bend = (j, x, y = 0, z = 0) => { j.x += (x - j.x) * k; j.y += (y - j.y) * k; j.z += (z - j.z) * k; j.r.set(j.x, j.y, j.z); };

  const mixed = new Float32Array(16), unit = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { v = unit(v); return v * v * (3 - 2 * v); };
  const add = (pose, w) => { if (w > 0) for (let i = 0; i < 16; i++) mixed[i] += pose[i] * w; };
  let stride = 0, landed = 9, weight = 0, smile = 0, lead = 1, tilt = 0, low = 0;
  const offs = [
    events.on("jump", () => { lead = -lead; }),
    events.on("land", ({ hit = 0.4 }) => { landed = 0; weight = 0.55 + hit * 0.45; }),
    events.on("moon", () => { smile = 3; }),
  ];

  function animate(dt, t) {
    const g = state.girl, air = g.mode === "air", sit = g.mode === "top", vy = g.vy || 0, u = g.air || 0;
    k = 1 - Math.exp(-dt * (air ? 16 : 14));
    landed += dt; smile = Math.max(0, smile - dt); stride += dt * (5 + g.speed * 1.9);

    // How much of each pose there is right now.
    mixed.fill(0);
    let run = 0, spin = 0;
    if (air) {
      const leap = g.leap ? smooth(u / 0.12) * (1 - smooth((u - 0.55) / 0.2)) : 0, twirl = g.flip ? smooth(u / 0.15) * (1 - smooth((u - 0.7) / 0.25)) : 0, rest = 1 - leap - twirl;
      const up = unit((vy - 1) / 3.5) * (1 - smooth((u - 0.3) / 0.25)), down = unit((-vy - 3) / 5);
      add(POSE.leap, leap); add(POSE.twirl, twirl); add(POSE.rise, rest * up); add(POSE.fall, rest * down); add(POSE.hang, rest * (1 - up - down));
      if (g.flip) spin = smooth(u / 0.85) * Math.PI * 2; else if (g.leap) spin = smooth((u - 0.12) / 0.5) * Math.PI * 2;
    } else if (sit) add(POSE.sit, 1);
    else {
      const crouch = landed < 0.36 ? Math.sin((landed / 0.36) * Math.PI) * weight : 0;
      run = Math.min(1, g.speed / 4.5) * (1 - crouch);
      add(POSE.crouch, crouch); add(POSE.run, run); add(POSE.stand, 1 - crouch - run);
    }
    body.rotation.y = Math.PI + spin * lead;
    tilt += ((air ? 0.2 : sit ? 0.1 : 0.03) * lead - tilt) * k * 0.6;

    const [thigh1, knee1, foot1, thigh2, knee2, foot2, up, back, elbowUp, elbowIn, wrist, hips, spine, chest, nod, close] = mixed;
    const kick = sit ? Math.sin(t * 2.6) * 0.28 : 0; // she swings her feet up there
    let tallest = -1;
    for (const s of J.sides) {
      const { m } = s, front = m === lead, phase = stride + (m > 0 ? 0 : Math.PI);
      const thigh = (front ? thigh1 : thigh2) - Math.sin(phase) * 0.8 * run, knee = (front ? knee1 : knee2) + Math.max(0, Math.cos(phase)) * 1.35 * run + kick * m;
      bend(s.thigh, thigh, -m * 0.28 * close, -m * 0.09 * close);
      bend(s.knee, knee);
      bend(s.foot, front ? foot1 : foot2);
      bend(s.arm, Math.sin(phase) * 0.75 * run - (sit ? 0.3 : 0), m * back, m * (up + (air ? 0 : Math.sin(t * 1.8) * 0.02)));
      bend(s.elbow, 0, -m * elbowIn, m * elbowUp);
      bend(s.hand, 0, 0, m * wrist);
      tallest = Math.max(tallest, THIGH * Math.cos(s.thigh.x) + SHIN * Math.cos(s.thigh.x + s.knee.x));
    }
    bend(J.hips, hips, Math.sin(stride) * 0.12 * run, 0);
    bend(J.spine, spine + Math.sin(t * 1.8) * 0.012, 0, 0);
    bend(J.chest, chest, -Math.sin(stride) * 0.2 * run, 0);
    bend(J.head, nod, 0, tilt);
    // On the wood the longer leg carries her; up in the air her feet are free.
    low += ((air ? 0 : sit ? 0.62 : THIGH + SHIN - tallest) - low) * (air ? k * 0.5 : k);
    vrm.scene.position.y = -low;

    const e = vrm.expressionManager, scared = !sit && state.wolves.some((w) => w.mode === "dive" || w.mode === "aim"), blink = Math.max(0, 1 - Math.abs((t % 3.7) - 0.09) / 0.09);
    e.setValue("surprised", scared && !air ? 0.6 : 0);
    e.setValue("happy", Math.min(1, smile) * 0.9);
    e.setValue("relaxed", smile > 0 ? 0 : air || sit ? 0.7 : 0.25);
    e.setValue("blink", smile > 0.4 ? 0 : blink);
  }

  return {
    group, bead, ready,
    update(dt, t) {
      const g = state.girl;
      group.position.set(g.x, g.y, g.z);
      group.rotation.y = g.yaw;
      bead.visible = g.necklace;
      stone.material.color.copy(ctx.palette.color.moon).multiplyScalar(0.9 + 2.4 * (g.glow ?? 0));
      if (!vrm) return;
      animate(dt, t);
      if (dt > 0) vrm.update(Math.min(dt, 0.04));
    },
    dispose() { gone = true; offs.forEach((f) => f?.()); if (vrm) VRMUtils.deepDispose(vrm.scene); },
  };
}
