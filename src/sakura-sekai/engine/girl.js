// Ten-chan: the client's own model, used exactly as drawn. FIRST VERSION of her
// movement: bones are set from state.girl, hair, skirt, wings and tail swing by themselves.
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils } from "@pixiv/three-vrm";
import modelUrl from "../models/Ten-chan.vrm?url";
import { beadPoints } from "./look.js";

const SIDES = [["left", 1], ["right", -1]];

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
  });

  const bone = (name) => vrm.humanoid.getNormalizedBoneNode(name).rotation;
  const pose = {}; // eased values, so that nothing jumps
  const to = (key, value, k) => (pose[key] = (pose[key] ?? value) + (value - (pose[key] ?? value)) * k);
  let stride = 0, squash = 0, smile = 0;
  const offs = [events.on("land", ({ hit = 0.5 }) => { squash = 0.4 + hit * 0.6; }), events.on("moon", () => { smile = 3; })];

  function animate(dt, t) {
    const g = state.girl, k = 1 - Math.exp(-dt * 14);
    const air = g.mode === "air", top = g.mode === "top", run = air || top ? 0 : Math.min(1, g.speed / 5);
    stride += dt * (4 + g.speed * 2.1);
    squash = Math.max(0, squash - dt * 4); smile = Math.max(0, smile - dt);
    const s = Math.sin(stride), rise = Math.max(-1, Math.min(1, (g.vy ?? 0) / 8)), crouch = Math.sin(squash * Math.PI) * 0.5;
    to("run", run, k); to("air", air ? 1 : 0, k); to("sit", top ? 1 : 0, k * 0.5);
    const { run: r, air: a, sit } = pose;
    vrm.scene.position.y = -crouch * 0.18 - sit * 0.62 + Math.abs(Math.cos(stride)) * 0.04 * r;
    bone("hips").x = 0.16 * r + a * (0.25 - rise * 0.2) + crouch * 0.5;
    bone("spine").x = 0.06 * r + crouch * 0.2 + Math.sin(t * 1.7) * 0.012 - sit * 0.1;
    bone("head").x = -0.12 * r - a * 0.15 - crouch * 0.4 - sit * 0.2;
    for (const [side, m] of SIDES) {
      const swing = s * m, up = Math.max(0, -swing);
      bone(`${side}UpperLeg`).x = -swing * 0.85 * r - a * (m > 0 ? 1.15 : -0.35) - crouch * 1.1 - sit * 1.5;
      bone(`${side}LowerLeg`).x = (0.25 + up * 1.35) * r + a * (m > 0 ? 1.3 : 0.7) + crouch * 1.7 + sit * 1.45;
      bone(`${side}Foot`).x = a * 0.5 - crouch * 0.6;
      const arm = bone(`${side}UpperArm`);
      arm.z = m * -(1.22 - 0.12 * r - a * (0.95 + rise * 0.35) - sit * 0.15);
      arm.x = swing * 0.8 * r - sit * 0.35;
      bone(`${side}LowerArm`).y = m * -(0.15 + 1.1 * r + a * 0.35 + sit * 0.3);
    }
    if (g.flip) group.rotation.x = -(g.air ?? 0) * Math.PI * 2; else group.rotation.x *= 1 - k;
    const e = vrm.expressionManager, blink = Math.max(0, 1 - Math.abs((t % 3.7) - 0.09) / 0.09);
    e.setValue("happy", Math.min(1, smile) * 0.8);
    e.setValue("blink", smile > 0.5 ? 0 : blink);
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
