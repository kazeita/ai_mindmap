// Moonbeams under the trees.
//
// The 80 layers of canopy.js know where the crowns have gaps. Wherever one column of
// moonlight comes through and the ones around it don't, a beam hangs in the damp air,
// from the flowers down to the ground. The moon never changes its direction, so the
// gaps are looked for once, and each beam is one flat strip that turns to the camera.
// From the middle level up, post.js follows the moonlight through the air itself, and the strips only add threads to it.
import { mulberry } from "../grove.js";

export function createBeams(ctx) {
  const { THREE, grove, look, quality, palette } = ctx, { openAt } = look.canopy, toward = look.uniforms.uKeyDir.value;
  const lean = { x: toward.x / toward.y, z: toward.z / toward.y }, rnd = mulberry(80);
  // The moonlight that passes ground point (x, z), at height y; and the mean of the light around it.
  const at = (x, z, y) => openAt(x + lean.x * y, y, z + lean.z * y);
  const around = (x, z, y, r) => { let sum = 0; for (let i = 0; i < 8; i++) sum += at(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r, y); return sum / 8; };
  const most = { low: 5, mid: 7, high: 8 }[quality], found = [];
  for (const { crown } of grove.trees) {
    const cx = crown.x - lean.x * (crown.y - 1), cz = crown.z - lean.z * (crown.y - 1), list = [];
    for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
      const x = cx + (i + rnd() - 0.5) * 0.75, z = cz + (j + rnd() - 0.5) * 0.75;
      const here = at(x, z, 1), shade = around(x, z, 1, 1.5);
      if (here > 0.3 && shade < 0.62) list.push({ x, z, shade, gap: here - shade });
    }
    list.sort((a, b) => b.gap - a.gap);
    let n = 0;
    for (const b of list) {
      if (n === most || b.gap < 0.1) break;
      if (found.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 1.5)) continue;
      let y = 1.5; while (y < 28 && around(b.x, b.z, y, 1.3) < 0.55 + 0.45 * b.shade) y += 0.5; // up to where the crown begins
      const low = Math.max(0, grove.heightAt(b.x, b.z)) - 0.3; // she never sees where it ends, it is gone before
      if (y - low < 3.5) continue;
      found.push({ ...b, y, low, wide: 0.26 + 0.44 * rnd() ** 1.6 }); n++;
    }
  }
  const geo = new THREE.InstancedBufferGeometry(), top = new Float32Array(found.length * 4), more = new Float32Array(found.length * 4);
  found.forEach((b, i) => {
    top.set([b.x + lean.x * b.y, b.y, b.z + lean.z * b.y, (b.y - b.low) / toward.y], i * 4);
    more.set([b.wide, rnd(), 0.55 + 0.9 * b.gap, 0], i * 4);
  });
  geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute("aTop", new THREE.InstancedBufferAttribute(top, 4)); geo.setAttribute("aMore", new THREE.InstancedBufferAttribute(more, 4)); geo.instanceCount = found.length;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...look.uniforms, uDisc: { value: palette.color.disc } },
    vertexShader: /* glsl */ `
      attribute vec4 aTop, aMore; uniform vec3 uKeyDir; uniform float uTime; varying vec4 vBeam; varying vec3 vWorld;
      void main() {
        float down = position.y; vec3 mid = aTop.xyz - uKeyDir * aTop.w * down, eye = mid - cameraPosition; float far = length(eye);
        vec3 side = cross(uKeyDir, eye / far); float turned = length(side); side /= max(turned, 1e-3);
        vWorld = mid + side * position.x * aMore.x * (0.75 + 0.6 * down); // it widens a little on its way
        // Not where one would look along it, nor right in front of the lens, and fainter from above the trees. Clouds and wind let it come and go.
        float s = aMore.y * 6.28, breath = 0.72 + 0.28 * sin(uTime * 0.31 + s) * sin(uTime * 0.17 + s * 3.0);
        vBeam = vec4(position.x, down, aMore.y, aMore.z * breath * smoothstep(0.10, 0.45, turned) * smoothstep(3.0, 9.0, far) * mix(1.0, 0.6, smoothstep(-2.0, 4.0, cameraPosition.y - aTop.y)));
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${look.glsl.pars}
      uniform vec3 uDisc; varying vec4 vBeam; varying vec3 vWorld;
      void main() {
        float x = vBeam.x, soft = (1.0 - x * x) * (1.0 - x * x), ends = smoothstep(0.0, 0.16, vBeam.y) * smoothstep(1.0, 0.45, vBeam.y);
        // Finer threads of light inside it, and dust that drifts through.
        float threads = texture2D(uNoise, vec2(x * 0.09 + vBeam.z * 7.0, vBeam.y * 0.015 + uTime * 0.0012)).r, dust = texture2D(uNoise, vec2(x * 0.22 + vBeam.z, vBeam.y * 1.7 - uTime * 0.006)).g;
        float light = soft * ends * vBeam.w * (0.35 + 1.3 * smoothstep(0.30, 0.72, threads)) * (0.8 + 0.5 * dust);
        // Faint where it would hang between the camera and her.
        vec3 eye = vWorld - cameraPosition, to = uGirl + vec3(0.0, 0.8, 0.0) - cameraPosition; float len = length(to), along = dot(eye, to / len);
        light *= 1.0 - 0.75 * smoothstep(1.5, 0.5, length(eye - to / len * along)) * smoothstep(len + 0.5, len - 0.5, along);
        gl_FragColor = vec4(uDisc * uMoonPower * light * STRONG * exp(-length(eye) * 0.012), 1.0);
      }`,
    defines: { STRONG: quality === "low" ? "0.17" : "0.07" },
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.layers.set(1); // not in the lake
  return mesh;
}
