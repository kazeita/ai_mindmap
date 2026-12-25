// Ten-chan: the client's own model, used exactly as drawn. FIRST VERSION of her
// movement: bones are set from state.girl, hair, skirt, wings and tail swing by themselves.
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import modelUrl from "../models/Ten-chan.vrm?url";
import { createNecklace } from "./necklace.js";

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
  // For the opening: on her heels, up on her knees with joy, and standing her ground.
  kneel:  [-1.16, 2.64, 0.70,  -1.16, 2.64, 0.70,  -1.05, 0.00, 0.05, 0.50, 0.20,   0.03,  0.03,  0.02,  0.02,  0.5],
  cheer:  [-0.12, 1.62, 0.90,  -0.05, 1.56, 0.90,   0.78, 0.05, 0.62, 0.25, 0.30,  -0.02, -0.06, -0.08, -0.06,  0.7],
  gaze:   [ 0.00, 0.04, 0.00,   0.02, 0.08, 0.00,  -1.12, 0.05, 0.05, 0.40, 0.25,   0.00, -0.02, -0.03, -0.04,  0.7],
  brave:  [-0.10, 0.10, 0.00,   0.12, 0.05, 0.00,  -0.98, 0.10, 0.05, 0.40, 0.25,   0.00, -0.03, -0.05, -0.05,  0.1],
};
const DOWN = { kneel: 0.668, cheer: 0.455 }; // how far those poses bring her down

export function createGirl(ctx) {
  const { THREE, scene, state, events } = ctx;
  const group = new THREE.Group(), body = new THREE.Group();
  body.rotation.y = Math.PI; // the model faces +z, the game -z
  group.add(body); scene.add(group);
  let vrm = null, gone = false;

  const necklace = createNecklace(ctx);
  let worn = null, actor = null, fresh = true;
  const eyes = new THREE.Object3D(); // what she looks at
  scene.add(eyes);

  // Moonlight along her edges. It is only added as light: her textures, colours and brush strokes stay as drawn.
  function moonlit(mat) {
    if (!mat.isMToonMaterial || mat.isOutline || !/SKIN|HAIR|CLOTH/.test(mat.name)) return;
    const { uKeyDir, uMoon, uMoonPower } = ctx.look.uniforms, compile = mat.onBeforeCompile, key = mat.customProgramCacheKey;
    mat.onBeforeCompile = (s, r) => {
      compile.call(mat, s, r);
      Object.assign(s.uniforms, { uKeyDir, uMoon, uMoonPower });
      s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform vec3 uKeyDir, uMoon; uniform float uMoonPower;\nvoid main() {").replace("col += rimMix * rim;", `col += rimMix * rim;
        vec3 moonDir = normalize((viewMatrix * vec4(uKeyDir, 0.0)).xyz);
        float turned = 1.0 - saturate(dot(viewDir, normal)), upward = saturate((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz.y * normal.y + 0.35);
        float reached = max(dot(normal, moonDir), 0.0) + 0.45 * max(-dot(viewDir, moonDir), 0.0) * upward;
        col += mix(uMoon, vec3(0.62, 0.80, 1.0), 0.6) * uMoonPower * smoothstep(0.32, 0.88, turned) * reached * (0.24 + 1.5 * diffuseColor.rgb);`);
    };
    mat.customProgramCacheKey = () => `${key.call(mat)},moonlit`;
  }

  const loader = new GLTFLoader();
  loader.register((p) => new VRMLoaderPlugin(p));
  const ready = loader.loadAsync(modelUrl).then((gltf) => {
    if (gone) return;
    vrm = gltf.userData.vrm;
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    vrm.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; for (const m of [].concat(o.material)) moonlit(m); } });
    vrm.scene.updateMatrixWorld(true);
    worn = necklace.wear(vrm.humanoid.getRawBoneNode("upperChest"));
    if (vrm.lookAt) vrm.lookAt.target = eyes;
    body.add(vrm.scene);
    rig();
  });

  // ---------- movement ----------
  const joint = (name) => { const node = vrm.humanoid.getNormalizedBoneNode(name); return { node, r: node.rotation, x: 0, y: 0, z: 0 }; };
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

  // ---------- acting ----------
  // Puts a hand at a place given in her own space (metres, she faces +z, x to her left),
  // with the elbow pointing down and out.
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion();
  const from = new THREE.Vector3(), goal = new THREE.Vector3(), line = new THREE.Vector3(), pole = new THREE.Vector3(), axis = new THREE.Vector3(), root = new THREE.Vector3(), rootQ = new THREE.Quaternion(), tip = new THREE.Vector3(), headAt = new THREE.Vector3();
  const UPPER = 0.22, FORE = 0.215;
  function reach(s, [x, y, z, out = 0.5, turn = 0], e) {
    const arm = s.arm.node, elbow = s.elbow.node, hand = s.hand.node;
    arm.parent.updateWorldMatrix(true, false); arm.parent.getWorldQuaternion(q0); arm.getWorldPosition(from);
    vrm.scene.getWorldPosition(root); vrm.scene.getWorldQuaternion(rootQ);
    goal.set(x, y, z).applyQuaternion(rootQ).add(root);
    line.subVectors(goal, from); const d = Math.min(line.length(), UPPER + FORE - 0.004); line.normalize();
    pole.set(s.m * out, -1, -0.25).applyQuaternion(rootQ); pole.addScaledVector(line, -pole.dot(line)).normalize();
    const c = (UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), h = Math.sqrt(Math.max(0, 1 - c * c));
    tip.copy(line).multiplyScalar(c).addScaledVector(pole, h);                              // along the upper arm
    axis.set(s.m, 0, 0).applyQuaternion(q0); q1.setFromUnitVectors(axis, tip).multiply(q0);   // the upper arm in the world
    line.multiplyScalar(d).addScaledVector(tip, -UPPER).normalize();                         // along the forearm
    q2.setFromUnitVectors(tip, line).multiply(q1);
    arm.quaternion.slerp(q0.invert().multiply(q1), e);
    elbow.quaternion.slerp(q3.copy(q1).invert().multiply(q2), e);
    hand.quaternion.slerp(q3.setFromAxisAngle(axis.set(1, 0, 0), turn), e);
  }

  const mixed = new Float32Array(16), unit = (v) => Math.max(0, Math.min(1, v)), smooth = (v) => { v = unit(v); return v * v * (3 - 2 * v); };
  const add = (pose, w) => { if (w > 0) for (let i = 0; i < 16; i++) mixed[i] += pose[i] * w; };
  let stride = 0, landed = 9, weight = 0, smile = 0, lead = 1, tilt = 0, low = 0, mouth = false;
  const last = new THREE.Vector3(1e9, 0, 0), grip = new THREE.Vector3();
  const offs = [
    events.on("jump", () => { lead = -lead; }),
    events.on("land", ({ hit = 0.4 }) => { landed = 0; weight = 0.55 + hit * 0.45; }),
    events.on("moon", () => { smile = 3; }),
  ];

  function animate(dt, t) {
    const g = state.girl, air = !actor && g.mode === "air", sit = (!actor || actor.pose === "sit") && g.mode === "top", vy = g.vy || 0, u = g.air || 0;
    const act = actor && POSE[actor.pose] ? actor : null;
    k = fresh ? 1 : 1 - Math.exp(-dt * (act ? 5 : air ? 16 : 14));
    landed += dt; smile = Math.max(0, smile - dt); stride += dt * (5 + g.speed * 1.9);

    // How much of each pose there is right now.
    mixed.fill(0);
    let run = 0, spin = 0;
    if (act) add(POSE[act.pose], 1);
    else if (air) {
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
    tilt += ((act?.tilt ?? (air ? 0.2 : sit ? 0.1 : 0.03) * lead) - tilt) * (fresh ? 1 : k * 0.6);

    const [thigh1, knee1, foot1, thigh2, knee2, foot2, up, back, elbowUp, elbowIn, wrist, hips, spine, chest, nod, close] = mixed;
    const kick = sit ? Math.sin(t * 2.6) * 0.28 : 0; // she swings her feet up there
    let tallest = -1;
    for (const s of J.sides) {
      const { m } = s, front = m === lead, phase = stride + (m > 0 ? 0 : Math.PI);
      const thigh = (front ? thigh1 : thigh2) - Math.sin(phase) * 0.8 * run, knee = (front ? knee1 : knee2) + Math.max(0, Math.cos(phase)) * 1.35 * run + kick * m;
      bend(s.thigh, thigh, -m * 0.28 * close, -m * 0.09 * close);
      bend(s.knee, knee);
      bend(s.foot, front ? foot1 : foot2);
      const place = act && (m > 0 ? act.left : act.right);
      if (place) reach(s, place, k);
      else bend(s.arm, Math.sin(phase) * 0.75 * run - (sit ? 0.3 : 0), m * back, m * (up + (air ? 0 : Math.sin(t * 1.8) * 0.02)));
      if (!place) { bend(s.elbow, 0, -m * elbowIn, m * elbowUp); bend(s.hand, 0, 0, m * wrist); }
      tallest = Math.max(tallest, THIGH * Math.cos(s.thigh.x) + SHIN * Math.cos(s.thigh.x + s.knee.x));
    }
    bend(J.hips, hips, Math.sin(stride) * 0.12 * run, 0);
    bend(J.spine, spine + Math.sin(t * 1.8) * 0.012, 0, 0);
    bend(J.chest, chest, -Math.sin(stride) * 0.2 * run, 0);
    // Her eyes go first, and her head follows part of the way.
    let turned = 0, raised = 0;
    if (act?.look) {
      J.head.node.getWorldPosition(headAt); eyes.position.copy(act.look);
      line.copy(act.look).sub(headAt).applyQuaternion(rootQ.copy(vrm.scene.getWorldQuaternion(rootQ)).invert());
      turned = Math.max(-0.95, Math.min(0.95, Math.atan2(line.x, line.z) * 0.72)); raised = Math.max(-0.5, Math.min(0.5, Math.atan2(line.y, Math.hypot(line.x, line.z)) * 0.6));
    } else if (sit) eyes.position.copy(group.position).addScaledVector(ctx.shared.uMoonDir.value, 60);
    else eyes.position.set(0, 1.4, 20).applyQuaternion(body.getWorldQuaternion(rootQ)).add(group.position);
    bend(J.head, nod - raised, turned, tilt);
    // On the wood the longer leg carries her; up in the air her feet are free.
    low += ((air ? 0 : sit ? 0.62 : (act && DOWN[act.pose]) ?? THIGH + SHIN - tallest) - low) * (air ? k * 0.5 : k);
    vrm.scene.position.y = -low;

    const e = vrm.expressionManager, scared = !act && !sit && state.wolves.some((w) => w.mode === "dive" || w.mode === "aim"), blink = Math.max(0, 1 - Math.abs((t % 3.7) - 0.09) / 0.09);
    e.setValue("surprised", scared && !air ? 0.6 : 0);
    e.setValue("happy", Math.min(1, smile) * 0.9);
    e.setValue("relaxed", smile > 0 ? 0 : air || sit ? 0.7 : 0.25);
    e.setValue("blink", smile > 0.4 ? 0 : blink);
    if (act) {
      const f = act.face || {}, say = act.talk > 0 ? Math.max(0, Math.sin(t * 13) * 0.5 + Math.sin(t * 7.7 + 1) * 0.4) * Math.min(1, act.talk * 2) : 0;
      for (const name of ["happy", "relaxed", "surprised", "angry", "sad"]) e.setValue(name, f[name] || 0);
      e.setValue("aa", Math.max(f.aa || 0, say * 0.7)); e.setValue("blink", (f.happy || 0) > 0.7 ? 0 : blink); mouth = true;
    } else if (mouth) { mouth = false; e.setValue("aa", 0); e.setValue("angry", 0); e.setValue("sad", 0); }
  }

  return {
    group, necklace, ready,
    // The stage moves her like an actor; null gives her back to the player. Read every frame:
    //   pose, left / right: a place for that hand [x, y, z, elbow out, wrist] in her own space,
    //   look: a point in the world, face: { happy, relaxed, surprised, angry, sad, aa }, talk: seconds left,
    //   tilt: of the head, bare: without the necklace, hold: she holds the stone up in her right hand
    act(a) { actor = a; },
    update(dt, t) {
      const g = state.girl;
      group.position.set(g.x, g.y, g.z);
      group.rotation.y = g.yaw;
      necklace.glow.value = 0.22 + 0.9 * (actor?.glow ?? g.glow ?? 0);
      if (!vrm) return;
      fresh = last.distanceToSquared(group.position) > 9 && g.mode !== "air"; last.copy(group.position); // a cut: no easing, and her hair must not whip
      if (fresh) group.updateMatrixWorld(true);
      animate(dt, t);
      if (fresh) { vrm.humanoid.update(); group.updateMatrixWorld(true); vrm.springBoneManager?.reset(); }
      if (dt > 0) vrm.update(Math.min(dt, 0.04));
      worn.group.visible = g.necklace && !actor?.bare;
      if (actor?.hold) { const hand = J.sides[1].hand.node; hand.updateWorldMatrix(true, false); hand.localToWorld(grip.set(-0.075, 0.0, 0.012)); }
      worn.update(dt, actor?.hold ? grip : null);
    },
    dispose() { gone = true; necklace.dispose(); offs.forEach((f) => f?.()); if (vrm) VRMUtils.deepDispose(vrm.scene); },
  };
}
