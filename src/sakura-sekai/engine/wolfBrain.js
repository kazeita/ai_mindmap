// ROUGH VERSION. How the wolves decide. No three.js, so it can be tested.
//   roam    wandering the sky, not hunting
//   chase   circling her, waiting for its turn
//   aim     lining up: the warning before a dive, always TUNE.wolves.warn long
//   dive    a straight rush at the spot it locked on to, so a jump during the warning makes it miss
//   recover swinging away after a miss
//   howl    stopped, howling at the moon while she watches it
//   carry   has the necklace, flying to the moon
import { TUNE, byMoons } from "./tune.js";

const T = TUNE.wolves;
const steer = (w, x, y, z, speed, grip, dt) => {
  const dx = x - w.x, dy = y - w.y, dz = z - w.z, d = Math.hypot(dx, dy, dz) || 1, k = 1 - Math.exp(-grip * dt);
  w.vx += ((dx / d) * speed - w.vx) * k; w.vy += ((dy / d) * speed - w.vy) * k; w.vz += ((dz / d) * speed - w.vz) * k;
};

export function makePack(rnd) {
  return {
    pause: 5, clock: 0,
    wolves: Array.from({ length: T.sky }, (_, i) => {
      const a = (i / T.sky) * Math.PI * 2;
      return {
        id: i, x: Math.cos(a) * 45, y: 20 + rnd() * 12, z: Math.sin(a) * 45, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, roll: 0,
        speed: 0, mode: "roam", time: 0, charge: 0, size: 0.9 + rnd() * 0.35, phase: rnd() * 6.28, spin: rnd() < 0.5 ? -1 : 1, necklace: false,
      };
    }),
  };
}

// `girl` is state.girl. Returns the wolf that got her, or null.
export function thinkPack(pack, { girl, moons, resting, hunting, moonDir, time }, dt) {
  const hunters = hunting ? byMoons(T.hunters, moons) : 0, speed = byMoons(T.speed, moons);
  const busy = pack.wolves.some((w) => w.mode === "aim" || w.mode === "dive");
  pack.pause = resting || !hunting ? Math.max(pack.pause, 1.2) : pack.pause - dt;
  pack.clock += dt;
  const patient = moons === 0 && pack.clock < T.firstDive; // time to learn how to jump and catch a moon
  let thief = null, nearest = null, best = Infinity;
  for (const w of pack.wolves) {
    w.time += dt;
    const to = (mode) => { w.mode = mode; w.time = 0; };
    const d = Math.hypot(girl.x - w.x, girl.y + 1 - w.y, girl.z - w.z);
    const hunts = w.id < hunters;
    if (w.mode === "carry") {
      steer(w, w.x + moonDir.x * 50, w.y + 14, w.z + moonDir.z * 50, 15, 1.5, dt);
    } else if (w.mode === "dive") {
      if (d < T.grab && hunting && !thief) { thief = w; w.necklace = true; to("carry"); }
      else if (w.time > 0.95) to("recover");
    } else if (w.mode === "aim") {
      w.charge = Math.min(1, w.time / T.warn);
      w.vx *= 1 - Math.min(1, 5 * dt); w.vy *= 1 - Math.min(1, 5 * dt); w.vz *= 1 - Math.min(1, 5 * dt);
      if (w.time < T.warn - T.lock) { w.tx = girl.x; w.ty = girl.y + 1; w.tz = girl.z; }
      if (!hunting || resting) to("chase");
      else if (w.time >= T.warn) {
        const dx = w.tx - w.x, dy = w.ty - w.y, dz = w.tz - w.z, k = T.diveSpeed / (Math.hypot(dx, dy, dz) || 1);
        w.vx = dx * k; w.vy = dy * k; w.vz = dz * k;
        to("dive");
      }
    } else if (resting && hunting) {
      if (w.mode !== "howl") to("howl");
      // In a ring around her, but never in front of the piece the moon is missing.
      const moon = Math.atan2(moonDir.z, moonDir.x), off = Math.atan2(Math.sin(w.phase - moon), Math.cos(w.phase - moon)), a = off > -0.1 && off < 0.3 ? moon + (off < 0.08 ? -0.17 : 0.36) : w.phase;
      steer(w, girl.x + Math.cos(a) * 26, girl.y + 3 + Math.sin(w.phase * 3) * 3, girl.z + Math.sin(a) * 26, Math.min(6, d * 0.2), 1.2, dt);
    } else if (hunts) {
      if (w.mode === "recover" && w.time < 1.1) steer(w, w.x + w.vx, girl.y + 8, w.z + w.vz, speed, 1.5, dt);
      else {
        if (w.mode !== "chase") to("chase");
        const a = w.phase + time * 0.5 * w.spin, r = 11;
        steer(w, girl.x + Math.cos(a) * r, girl.y + 3.5 + Math.sin(a * 2.3) * 2, girl.z + Math.sin(a) * r, speed, 2.4, dt);
        if (d < 17 && d < best) { best = d; nearest = w; }
      }
    } else {
      if (w.mode !== "roam") to("roam");
      const a = w.phase + time * 0.12 * w.spin, r = 30 + 12 * Math.sin(w.phase * 5);
      steer(w, Math.cos(a) * r, 19 + 6 * Math.sin(a * 3 + w.phase), Math.sin(a) * r, 7, 1.2, dt);
    }
    if (w.mode !== "aim") w.charge = Math.max(0, w.charge - dt * 4);
    w.x += w.vx * dt; w.y += w.vy * dt; w.z += w.vz * dt;
    w.speed = Math.hypot(w.vx, w.vy, w.vz);
    const fx = w.mode === "aim" ? girl.x - w.x : w.vx, fy = w.mode === "aim" ? girl.y + 1 - w.y : w.vy, fz = w.mode === "aim" ? girl.z - w.z : w.vz;
    const yaw = Math.atan2(-fx, -fz), k = 1 - Math.exp(-dt * 6), dy = Math.atan2(Math.sin(yaw - w.yaw), Math.cos(yaw - w.yaw));
    w.yaw += dy * k;
    w.roll += (Math.max(-0.8, Math.min(0.8, dy * 1.5)) - w.roll) * k;
    w.pitch += (Math.atan2(fy, Math.hypot(fx, fz)) - w.pitch) * k;
  }
  if (nearest && !busy && pack.pause <= 0 && !resting && !patient) {
    nearest.mode = "aim"; nearest.time = 0;
    pack.pause = byMoons(T.pause, moons);
    pack.warned = nearest;
  }
  return thief;
}
