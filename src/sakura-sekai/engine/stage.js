// The director: the picture behind the title and behind every box of the opening.
// It moves Ten-chan and the wolves like actors, and places the camera (camera.js
// asks for it with `shot`). Everything goes back to normal on "reset".
import { AXIS, HOUSE } from "./grove.js";
import { createHome, EYE, SEAT } from "./home.js";
import { STORY } from "./story.js";
import { heldFlower } from "./flower.js";

export function createStage(ctx) {
  const { THREE, state, grove, shared, events, camera, reducedMotion } = ctx, DEG = Math.PI / 180, PACK = 5;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const home = createHome(ctx), sakura = heldFlower(ctx), top = grove.trees[0].crown, moon = shared.uMoonDir.value, g = state.girl, calm = reducedMotion ? 0 : 1;

  // ---------- camera ----------
  const cam = { pos: V(), yaw: 0, pitch: 0, fov: 50, focus: 10, blur: 0 }, now = { pos: V(), yaw: 0, pitch: 0, fov: 50, focus: 10, blur: 0 };
  const turn = new THREE.Euler(0, 0, 0, "YXZ"), a1 = V(), a2 = V(), a3 = V();
  const wide = () => ease(0.8, 1.3, camera.aspect);                       // 0 on a phone held upright, 1 on a screen
  // A tall screen needs a wider lens, so that at least `across` degrees fit from side to side.
  const lens = (fov, across = 36) => { cam.fov = clamp((2 * Math.atan(Math.tan((across * DEG) / 2) / camera.aspect)) / DEG, fov, 80); };
  const half = () => Math.tan((cam.fov * DEG) / 2);
  // Turns the camera so that a direction lands at (sx, sy) on the screen, from -1 to 1.
  function aim(d, sx, sy) {
    const a = sx * half() * camera.aspect, b = sy * half(), up = d.y / d.length();
    cam.pitch = Math.asin(clamp((up * Math.sqrt(1 + a * a + b * b)) / Math.sqrt(1 + b * b), -1, 1)) - Math.atan(b);
    cam.yaw = Math.atan2(-d.x, -d.z) + Math.atan2(a, Math.cos(cam.pitch) - b * Math.sin(cam.pitch));
  }
  // Moves it so that a point lands at (sx, sy), `far` metres in front.
  function stand(p, sx, sy, far) {
    a1.set(sx * half() * camera.aspect * far, sy * half() * far, -far).applyEuler(turn.set(cam.pitch, cam.yaw, 0));
    cam.pos.copy(p).sub(a1);
  }
  const moonYaw = () => Math.atan2(-moon.x, -moon.z);
  // A point round a centre: degrees to the right of the moon, metres away and up.
  const around = (c, right, far, up, out) => { const y = moonYaw() - right * DEG; return out.set(c.x - Math.sin(y) * far, c.y + up, c.z - Math.cos(y) * far); };

  // ---------- actors ----------
  const ten = { pose: "gaze", left: null, right: null, look: V(), face: {}, talk: 0, tilt: 0, bare: false, lift: null, glow: 0.3 };
  const play = (o) => Object.assign(ten, { pose: "gaze", left: null, right: null, face: {}, talk: 0, tilt: 0, bare: false, lift: null, glow: 0.3 }, o);
  const put = (x, y, z, yaw, mode) => { g.x = x; g.y = y; g.z = z; g.yaw = yaw; g.mode = mode; g.speed = 0; g.air = 0; g.leap = false; g.tree = mode === "top" ? 0 : -1; g.branch = -1; g.necklace = true; };
  // Where a point of her own space (metres, she faces +z) is in the world while she stands at g.
  const hers = (x, y, z, out) => { const c = Math.cos(g.yaw), s = Math.sin(g.yaw); return out.set(g.x - x * c - z * s, g.y + y, g.z + x * s - z * c); };
  const pack = Array.from({ length: PACK }, () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, mode: "roam", mood: null, look: null, size: 1.15, speed: 0, hidden: true }));
  const facing = (w, p) => Math.atan2(-(p.x - w.x), -(p.z - w.z));
  const stoneAt = V(), headAt = V();

  // ---------- the opening ----------
  const palms = new THREE.Group(); // the necklace while Grandma has it
  function inHands() {
    if (palms.children.length) return palms;
    const n = ctx.girl.necklace, bead = n.stone(0.078);
    bead.rotation.set(-0.95, 0, 0.25); bead.position.set(0, 0.012, 0);
    // A loop that lies on both palms: they rise toward the outside and toward the fingers.
    const lay = (x, z, up = 0) => [x, -0.008 + 0.316 * (Math.abs(x) - 0.052) - 0.16 * z + up, z, 0];
    palms.add(bead, n.cord([[0.012, 0.022, -0.014, 0], lay(0.036, -0.004, 0.006), lay(0.062, 0.01), lay(0.07, 0.036, 0.004), lay(0.05, 0.058), lay(0.016, 0.064, 0.004), lay(-0.024, 0.062, 0.004), lay(-0.056, 0.05), lay(-0.068, 0.022, 0.002), lay(-0.048, -0.002), lay(-0.02, -0.012, 0.012)], { closed: true, sections: 130, thick: 0.0025 }));
    return palms;
  }
  const lampLight = ctx.palette.color.lamp.clone().lerp(new THREE.Color(1, 1, 1), 0.5), fromLamp = V(0.85, 0.42, 1.48).applyAxisAngle(V(0, 1, 0), HOUSE.yaw).normalize();
  const LAP = { left: [0.1, 0.9, 0.15, 0.5, 0], right: [-0.1, 0.9, 0.15, 0.5, 0] };
  const eye = V(), face = V();
  // Everything in the room is seen from where Grandma sits; she breathes and nods a little.
  function throughHerEyes(t, lean = 0) {
    home.world(EYE[0] + calm * 0.006 * Math.sin(t * 0.7), EYE[1] + calm * 0.007 * Math.sin(t * 1.1) + lean * 0.03, EYE[2] + lean * 0.12, eye);
    cam.pos.copy(eye);
    // Lamplight on Ten-chan, from behind Grandma. look.js puts the moonlight back by itself.
    const { key, soft } = ctx.look.lights; key.intensity = 1.9; soft.intensity *= 1.15; ctx.look.uniforms.uHers.value.set(1, 2, 0);
    key.position.copy(key.target.position).addScaledVector(fromLamp, 60);
    key.shadow.intensity = 0; // or the roof would darken her face
  }
  const room = {
    begin() {
      home.show(true); camera.near = 0.05; ctx.look.lights.key.color = lampLight;
      const p = home.world(SEAT[0], 0.05, SEAT[2], a2); put(p.x, p.y, p.z, HOUSE.yaw + Math.PI, "ground");
      const n = a3.set(0, 0, -1).applyAxisAngle(a1.set(0, 1, 0), HOUSE.yaw), q = home.world(0, 0, -1.7, a2); ctx.petals.dry.value.set(n.x, n.y, n.z, -n.dot(q));
    },
  };
  const treetop = { begin() { put(top.x, top.y + 0.02, top.z, moonYaw(), "top"); } };

  const fits = (u) => (calm ? ease(0.9, 3.4, u) : 1); // how far the stone is on its way to the hole in the moon

  const SHOTS = {
    home: [
      { // "My knees are too old for trees now."
        enter() { play({ pose: "kneel", ...LAP, bare: true, tilt: 0.05, face: { relaxed: 0.55 } }); home.offer(null); home.hands("rest"); },
        frame(u, t) {
          throughHerEyes(t); lens(46, 32); ten.look.copy(eye); ten.tilt = 0.06 + 0.05 * Math.sin(t * 0.6);
          home.world(SEAT[0], 0.86, SEAT[2], face); aim(a3.subVectors(face, eye), mix(0, -0.16, wide()), 0.2);
          cam.focus = 1.32; cam.blur = 0.42;
        },
      },
      { // "Wear my necklace, and you can jump to the very top of any tree."
        enter() { play({ pose: "kneel", ...LAP, bare: true, tilt: -0.08, face: { surprised: 0.3, relaxed: 0.35 } }); },
        frame(u, t) {
          const lift = ease(0.1, 1.5, u), tap = u > 3.4 && u < 5.4 ? Math.max(0, Math.sin((u - 3.4) * Math.PI * 1.5)) ** 2 : 0;
          throughHerEyes(t); lens(60, 40);
          home.hands(u > 3 && u < 5.8 ? "tap" : "offer", lift, tap, 0.02); home.offer(inHands());
          home.world(home.hold.x, home.hold.y, home.hold.z, stoneAt); ten.look.copy(u > 5.8 ? eye : stoneAt); ten.glow = 0.5 + 0.4 * lift;
          ten.right = u > 1.2 && u < 5.8 ? [-0.06, 1.08, 0.3, 0.35, 0] : LAP.right;
          aim(a3.subVectors(stoneAt, eye), mix(0, 0.03, wide()), mix(0.02, -0.05, wide()) - 0.22 * (1 - lift));
          cam.focus = mix(1.2, 0.68, lift); cam.blur = 0.34;
        },
      },
      { // "Then I'll catch a hundred moons for you!"
        enter() { play({ pose: "cheer", tilt: 0.1, talk: 2.4, glow: 0.9, face: { happy: 1, aa: 0.35 } }); home.offer(null); home.hands("rest"); },
        frame(u, t) {
          throughHerEyes(t, ease(0, 0.8, u)); lens(52, 38); ten.look.copy(eye); ten.tilt = 0.1 * Math.sin(t * 2.2);
          if (u > 3.2) { ten.pose = "kneel"; ten.left = LAP.left; ten.right = LAP.right; ten.face.aa = 0; ten.face.happy = 0.85; }
          home.world(SEAT[0], u > 3.2 ? 0.9 : 1.02, SEAT[2], face); aim(a3.subVectors(face, eye), mix(0, -0.12, wide()), 0.16);
          cam.focus = 1.45; cam.blur = 0.42;
        },
      },
    ],
    treetop: [
      { // "Wait. The moon has a piece missing." The stone floats up by itself, and it fits.
        enter() {
          put(top.x, top.y + 0.02, top.z, moonYaw() - 0.98, "top");
          play({ pose: "gaze", lift: stoneAt, tilt: 0.1, talk: 2.2, face: { surprised: 0.4 } });
          pack.forEach((w) => { w.hidden = true; });
        },
        frame(u) {
          const rise = calm ? ease(0.2, 2.0, u) : 1;
          hers(0, mix(1.16, 1.46, rise), mix(0.16, 0.56, rise), stoneAt); ten.look.copy(stoneAt).addScaledVector(moon, 0.35);
          ten.glow = 0.4 + 0.5 * rise - 0.7 * fits(u); // the moon stays the brighter one
        },
        // The camera comes closer until the stone is right in front of the hole, and a little smaller.
        place(u) {
          const { at, face, SIZE } = ctx.girl.necklace, { hole } = ctx.sky, w = wide(), fit = fits(u), moonHalf = Math.tan((ctx.sky.moonSize() * DEG) / 2);
          lens(44, 34);
          const x = mix(mix(0.3, 0.5, w), mix(-0.08, -0.05, w), fit), y = mix(mix(0.42, 0.34, w), 0.2, fit), near = mix(1.3, SIZE / (hole.size * 0.78 * moonHalf), fit);
          aim(moon, x, y); face.setFromEuler(turn.set(cam.pitch, cam.yaw, -hole.tilt * DEG * fit));
          // The lit wall on the upper left makes the dark part of the hole look a little lower and to the right.
          stand(at, mix(0.02, x + ((hole.x + 0.022) * moonHalf) / (half() * camera.aspect), fit), mix(-0.2, y + ((hole.y - 0.014) * moonHalf) / half(), fit), near);
          cam.focus = mix(near, 6, 0.55); cam.blur = 0.16 * (1 - fit);
        },
      },
    ],
    wolves: [
      { // They come up out of the blossom, howl, and look at her.
        enter() { play({ pose: "gaze", face: { surprised: 0 } }); shot5.fill(false); },
        frame(u, t) {
          lens(50, 40); ten.face.surprised = 0.8 * ease(0.8, 1.4, u);
          const w = wide(); hers(0, 1.0, 0, headAt); aim(moon, mix(0.12, 0.16, w), mix(0.36, 0.24, w)); stand(headAt, mix(-0.42, -0.5, w), mix(-0.18, -0.2, w), 4.7 - 0.5 * calm * ease(0, 8, u));
          //            degrees right, metres, up, which side it shows
          const PLACES = [[1.5, 12.5, 4.3, 1], [-19, 16, 3.0, -1], [21, 14.5, 2.7, 1], [-35, 25, 8.4, 1], [38, 27, 9.4, -1]];
          pack.forEach((o, i) => {
            const [right, far, up, side] = PLACES[i], v = u - 0.25 - i * 0.22, rise = 1 - (1 - clamp(v / 1.9, 0, 1)) ** 3, look = ease(6.0 + i * 0.12, 6.8 + i * 0.12, u);
            around(top, right, far, up - 14 * (1 - rise) + 0.14 * Math.sin(t * 1.1 + i * 2), a2);
            if (!shot5[i] && v > 0.12) { shot5[i] = true; ctx.petals.burst(a2.x, top.y - 7, a2.z, 1, 0, 7, 0); }
            o.hidden = v < 0; o.x = a2.x; o.y = a2.y; o.z = a2.z; o.size = [1.35, 1.2, 1.2, 1.3, 1.3][i];
            const howling = v > 1.7 && look < 0.05, side1 = moonYaw() + side * 1.25, off = Math.atan2(Math.sin(facing(o, g) - side1), Math.cos(facing(o, g) - side1));
            o.yaw = side1 + off * look; o.pitch = 0.55 * (1 - rise); o.mode = howling ? "howl" : "roam"; o.speed = 9 * (1 - rise) + 1.5;
            o.mood = look > 0.4 ? "cold" : null; o.look = look > 0.05 ? stoneAt : null;
          });
          hers(0, 1.12, 0.14, stoneAt); ten.look.set(pack[0].x, pack[0].y, pack[0].z);
          cam.focus = 12; cam.blur = 0.12;
        },
      },
      { // "That stone is a piece of the moon."
        enter() { play({ pose: "gaze", right: [-0.02, 1.09, 0.17, 0.8, 0], face: { surprised: 0.4 }, glow: 0.8 }); },
        frame(u, t) {
          lens(40, 30); hers(0, 1.1, 0.15, stoneAt);
          const near = 2.1 - 0.35 * ease(0, 5, u), breath = 0.04 * Math.sin(t * 1.3);
          around(top, 4, near + 1.17, 1.55 + breath, a2); Object.assign(pack[0], { x: a2.x, y: a2.y, z: a2.z, pitch: -0.06, roll: 0, mode: "roam", mood: "cold", look: stoneAt, speed: 1, size: 1.12, hidden: false }); pack[0].yaw = facing(pack[0], g);
          flank(t); const eyes = around(top, 4, near, 2.28 + breath, a3); ten.look.copy(eyes);
          const w = wide(); around(top, 180 - 24, 1.25, 1.62, cam.pos); aim(a1.subVectors(eyes, cam.pos), mix(0.06, 0.14, w), mix(0.24, 0.2, w));
          cam.focus = near + 1.1; cam.blur = 0.4;
        },
      },
      { // "One more moon first. I promised her."
        enter() { play({ pose: "brave", right: [-0.035, 1.07, 0.165, 0.8, 0], glow: 1, talk: 2.6, face: { angry: 0.35 } }); },
        frame(u, t) {
          lens(36, 26); const f = ten.face, w = wide(); f.angry = 0.4 * (1 - ease(2.4, 3.2, u)); f.happy = 0.35 * ease(2.6, 3.4, u);
          around(top, 4, 3.4, 2.3, ten.look); hers(0, 1.40, 0.02, headAt); flank(t, true);
          around(top, 17, 1.75 - 0.22 * calm * ease(0, 6, u), 1.12, cam.pos); aim(a1.subVectors(headAt, cam.pos), mix(0, -0.2, w), mix(0.3, 0.26, w));
          cam.focus = 1.7; cam.blur = 0.5;
        },
      },
      { // How to play: the circle closes in on the moon, over and over.
        enter() { play({ pose: "sit", glow: 0.6, face: { relaxed: 0.5 } }); g.y = top.y; },
        frame(u, t) {
          lens(52, 44); const w = wide(), beat = (u + 0.2) % 3.9, ring = state.ring;
          hers(0, 0.75, 0, headAt); aim(moon, mix(0, 0.12, w), mix(0.4, 0.3, w)); stand(headAt, mix(-0.4, -0.52, w), mix(-0.16, -0.28, w), 5.4);
          ring.size = 1.8 - 0.8 * clamp(beat / 2.7, 0, 1); ring.match = Math.max(0, 1 - Math.abs(ring.size - 1) / 0.07); ring.show = ease(0, 0.4, beat) * (beat < 2.75 ? 1 : 0); ring.hit = beat > 2.7 && beat < 3.6 ? (beat - 2.7) / 0.9 : 0;
          pack.forEach((o, i) => {
            const a = t * 0.16 + (i / PACK) * Math.PI * 2, x = Math.cos(a) * 20, z = Math.sin(a) * 9;
            around(top, 0, 24 + z, 3.5 + Math.sin(a * 2 + i) * 2.4, a2); const y = moonYaw(); o.x = a2.x + Math.cos(y) * x; o.y = a2.y; o.z = a2.z - Math.sin(y) * x;
            o.yaw = y + (Math.cos(a) * 0.4 + Math.PI / 2) * Math.sign(Math.sin(a)); o.pitch = 0.1 * Math.cos(a * 2 + i); o.roll = 0; o.mode = "roam"; o.mood = null; o.look = null; o.speed = 6; o.size = 1.2; o.hidden = false;
          });
          cam.focus = 12; cam.blur = 0;
        },
      },
    ],
  };
  const shot5 = new Array(PACK).fill(false);
  // The others wait in the air: beside the moon, or behind her.
  function flank(t, behind = false) {
    const P = behind ? [[172, 11, 4.2], [-150, 14, 5.6], [-172, 21, 7.5], [128, 17, 3.0]] : [[-24, 7.5, 1.9], [25, 8.5, 2.5], [-38, 15, 5.4], [40, 17, 6]];
    P.forEach(([right, far, up], i) => { const o = pack[i + 1]; around(top, right, far, up + 0.16 * Math.sin(t * 1.2 + i * 1.9), a2); Object.assign(o, { x: a2.x, y: a2.y, z: a2.z, pitch: 0, roll: 0, mode: "roam", mood: "cold", look: stoneAt, speed: 1, size: 1.15, hidden: false }); o.yaw = facing(o, g); });
    if (behind) pack[0].hidden = true;
  }

  // ---------- the title ----------
  // She stands on the lake in front of the moon and turns to you. A flower has opened over her hand, petals
  // wind up around her, and with every wave that runs out from her feet the lake comes into bloom.
  // The picture opens low over the water, and flies in. Now and then something runs across the moon.
  let drop = 0;
  const title = {
    enter() {
      put(AXIS, 0, -33, moonYaw() + Math.PI - 0.30, "ground"); play({ pose: "gaze", tilt: 0.1, face: { relaxed: 0.6 }, glow: 0.3 }); drop = 0;
      for (const old of [7, 4.4, 1.8]) ctx.trail?.wave(g.x, g.z, 6.5, 80, old); // some are open already
    },
    frame(u, t, dt) {
      const w = wide(), slow = calm * Math.sin(t * 0.07), come = calm * (1 - clamp(u / 4.5, 0, 1)) ** 3;
      lens(44, 27);
      ten.right = [-0.19, 1.13 + 0.012 * calm * Math.sin(t * 1.3), 0.30, 0.45, -1.5]; hers(-0.20, 1.27 + 0.02 * calm * Math.sin(t * 1.3), 0.40, stoneAt);
      hers(0, 0.92, 0, headAt); aim(moon, mix(0.04, 0.50, w), mix(0.50, 0.34, w)); stand(headAt, mix(0.0, 0.34, w), mix(0.30, -0.10, w), mix(3.5, 3.0, w) + 0.12 * slow + 9 * come);
      const you = ease(-0.75, -0.35, Math.sin(t * 0.42 + 1.1)); ten.look.copy(stoneAt).lerp(cam.pos, you); // she looks at the flower, then at you
      ctx.look.uniforms.uHers.value.set(0.8, 1.6, 0); ctx.look.uniforms.uFlower.value.set(stoneAt.x, stoneAt.y, stoneAt.z, 0.40 + 0.06 * calm * Math.sin(t * 1.9));
      const { mesh, fold, shine } = sakura; mesh.visible = true; mesh.position.copy(stoneAt); mesh.scale.setScalar(0.10); a1.subVectors(cam.pos, stoneAt).normalize(); a1.y += 0.45; mesh.lookAt(a2.copy(stoneAt).add(a1)); mesh.rotateZ(0.3 + t * 0.2 * calm);
      ctx.post.edge = 0.3; // seen this close, the bright line around her would cut her out of the picture
      fold.value = 0.16 + 0.10 * calm * Math.sin(t * 0.9); shine.value = 0.55 + 0.12 * calm * Math.sin(t * 1.9);
      if (calm) ctx.petals.spiral(g.x, 0.05, g.z, t, dt);
      if (t > drop) { drop = t + 2.6; ctx.lake.ring(g.x, g.z, 1.4); ctx.trail.wave(g.x, g.z, 6.5, 80); }
      ctx.world.frame(a2.set(mix(0.75, 0, w), mix(-0.15, 0, w), -2.4));
      const run = (t % 17) / 7;
      pack.forEach((o, i) => {
        const s = run - i * 0.07; o.hidden = i > 2 || s < 0 || s > 1; if (o.hidden) return;
        around(g, mix(52, -48, s), 38 + i * 3, 15.5 + 4 * Math.sin(s * 3.1) - i * 1.1, a2); o.yaw = moonYaw() + 1.35; o.x = a2.x; o.y = a2.y; o.z = a2.z; o.pitch = 0.12 * Math.cos(s * 2.6); o.roll = 0; o.mode = "chase"; o.mood = null; o.look = null; o.speed = 11; o.size = 1.5;
      });
      cam.focus = 40; cam.blur = 0;
    },
  };

  // ---------- running it ----------
  let next = -1, box = -1, shot = null, place = null, since = 0, dark = 1, cut = true, leaving = false;
  const PLACES = { home: room, treetop, wolves: treetop };
  function clean() {
    ctx.girl?.act(null); for (let i = 0; i < PACK; i++) ctx.wolves?.act(i, null);
    home.show(false); sakura.mesh.visible = false; if (ctx.post) ctx.post.edge = 1; ctx.world?.frame(null); ctx.petals?.dry.value.set(0, 0, 0, 1); ctx.post?.focus(0, 0); ctx.girl?.necklace.face.identity();
    ctx.look.lights.key.color = ctx.palette.color.moon; camera.near = 0.2; state.ring.show = state.ring.hit = 0; shot = place = null;
  }
  function open(wanted, where) {
    if (where !== place) { clean(); where?.begin(); place = where; }
    shot = wanted; since = 0; cut = true; shot.enter();
    ctx.girl.act(ten); for (let i = 0; i < PACK; i++) ctx.wolves.act(i, where === room ? null : pack[i]);
  }
  events.on("reset", () => { const was = shot; clean(); next = box = -1; dark = was ? 1 : dark; leaving = false; });
  events.on("story", () => { leaving = true; });

  return {
    // Box i of the story is on screen.
    set(i) { next = i; },
    update(dt, t) {
      home.update(dt, t);
      const telling = state.phase === "story", still = state.phase === "title";
      if (still && shot !== title) { open(title, null); place = null; dark = 1; }
      if (telling && next !== box) {
        const line = STORY.novel[next], list = SHOTS[line.scene], where = PLACES[line.scene], moved = !shot || STORY.novel[box]?.scene !== line.scene;
        if (moved && dark < 1) dark = Math.min(1, dark + dt / (leaving ? 0.45 : 0.3)); // the old picture goes dark first
        else {
          let n = 0; while (next - n > 0 && STORY.novel[next - n - 1].scene === line.scene) n++;
          const glide = !moved && where === room; box = next; open(list[Math.min(n, list.length - 1)], where); cut = !glide; leaving = false;
        }
      } else if (dark > 0) dark = Math.max(0, dark - dt / 0.6);
      if (ctx.post) ctx.post.fade = dark * dark * (3 - 2 * dark);
      if (!shot || (!telling && !still)) return;
      since += dt; ten.talk = Math.max(0, ten.talk - dt);
      shot.frame(since, t, dt);
    },
    // Called by camera.js while the phase is title or story. True if the camera has been placed.
    shot(target, dt) {
      if (!shot) return false;
      shot.place?.(since); // her hand is where it will be in this picture
      const k = cut ? 1 : 1 - Math.exp(-dt * 3.4); cut = false;
      const off = Math.atan2(Math.sin(cam.yaw - now.yaw), Math.cos(cam.yaw - now.yaw));
      now.yaw += off * k; now.pos.lerp(cam.pos, k); for (const key of ["pitch", "fov", "focus", "blur"]) now[key] += (cam[key] - now[key]) * k;
      if (k === 1 || place !== room) { now.yaw = cam.yaw; now.pos.copy(cam.pos); now.pitch = cam.pitch; now.fov = cam.fov; now.focus = cam.focus; now.blur = cam.blur; }
      target.position.copy(now.pos); target.rotation.set(now.pitch, now.yaw, 0, "YXZ"); target.fov = now.fov; target.updateProjectionMatrix(); target.updateMatrixWorld();
      ctx.post.focus(now.focus, now.blur);
      return true;
    },
    dispose() { home.dispose(); sakura.dispose(); },
  };
}
