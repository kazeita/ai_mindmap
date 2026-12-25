// The ground and everything on it, and the things caught in the trees.
import { heightAt } from "./grove.js";

export function createProps(ctx) {
  const { THREE, scene, palette, look, art, quality, world } = ctx, { color } = palette;
  const fine = { low: 0, mid: 1, high: 2 }[quality];
  const cut = [70, 110, 160][fine], ground = new THREE.PlaneGeometry(190, 190, cut, cut).rotateX(-Math.PI / 2), gp = ground.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), d = Math.hypot(x, z);
    gp.setY(i, heightAt(x, z) - Math.max(0, d - 64) ** 1.35 * 0.28);
  }
  ground.computeVertexNormals();
  look.bake(ground);
  const soil = look.solid({
    color: 0xffffff, roughness: 0.95,
    extra: Object.assign((s) => {
      Object.assign(s.uniforms, { uEarth: { value: new THREE.Color(art.ground.earth) }, uGrass: { value: new THREE.Color(art.ground.grass) }, uFallen: { value: color.petalBack }, uScatter: { value: world.scatter } });
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uEarth, uGrass, uFallen; uniform sampler2D uScatter;")
        .replace("#include <map_fragment>", `
          { vec2 q = vWorld.xz; vec4 a1 = texture2D(uNoise, q * 0.037), b1 = texture2D(uNoise, q * 0.21), c1 = texture2D(uNoise, q * 0.83);
            vec3 e = mix(uEarth, uGrass, smoothstep(0.35, 0.62, a1.r + 0.25 * (b1.r - 0.5))) * (0.45 + 0.9 * c1.g);
            float drift = smoothstep(0.38, 0.68, a1.g * 0.35 + a1.r * 0.65 + (b1.r - 0.5) * 0.45);
            vec4 f1 = texture2D(uScatter, q * 0.42), f2 = texture2D(uScatter, vec2(q.y, -q.x) * 0.23 + 0.37);
            float lie1 = smoothstep(0.02, 0.10, drift * 0.95 + 0.14 - f1.b) * f1.a, lie2 = smoothstep(0.02, 0.10, drift * 0.8 + 0.06 - f2.b) * f2.a;
            diffuseColor.rgb = mix(e * (1.0 - 0.35 * drift), uFallen * (0.45 + 0.7 * f2.r), lie2);
            diffuseColor.rgb = mix(diffuseColor.rgb, uFallen * (0.5 + 0.75 * f1.r), lie1); }`);
    }, { key: "soil" }),
  });
  const land = new THREE.Mesh(ground, soil);
  land.receiveShadow = true;
  scene.add(land);
  const house = new THREE.Group(), odds = new THREE.Group();
  scene.add(house, odds);
  return { house, odds, update() {}, dispose() {} };
}
