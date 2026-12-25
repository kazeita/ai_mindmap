// Every colour, light level and visual number the look depends on. Owned by the
// art director: see studio/README.md before changing a value, and studio/ART.md
// for the reasons.
//
// Colours are materials and lights, not final screen colours: post.js adds
// bloom, a filmic curve and the grade on top. Sizes are metres, angles degrees.

// The world as moons are watched: beats[0] is before the first moon, beats[5]
// is five moons and every one after. Read these through ctx.palette, which
// blends from one to the next. Every entry has the same keys.
//   skyTop, skyMid, skyLow   the sky from overhead to the horizon
//   city        glow of the city lights on the horizon
//   air, mist   fog far away and high up; fog near the ground, lit by lanterns
//   moon        moonlight falling on things        disc     the face of the moon
//   skyLight, bounce   soft light from above and from below
//   lamp        light of the paper lanterns
//   bloomLit, bloomMid, bloomShade   blossom facing the light, side on, in shadow
//   glowThrough   blossom with the moon behind it
//   petal, petalBack   a falling petal
//   eye         the wolves' eyes
//   shadowTint  colour pushed into the darkest parts by the grade
//   ...Power    strength of each light; numbers below them drive the finish
//   cityPower   all the city's light together, still in its windows or already risen
//   lift        share of the city's light that has risen (slip 002). Give every light
//               its own number from 0 to 1 and let it leave when lift passes it:
//               lanterns below 0.2, street lamps to 0.4, neon and first windows to 0.65
//
// The blossom is paler than it looks on screen: lamplight on a full pink turns
// crimson, and red belongs to the necklace's cord alone.
const beats = [
  {
    name: "last light",
    skyTop: 0x1d1a58, skyMid: 0x7048a4, skyLow: 0xff9c74, city: 0xffb27a, air: 0xa880c4, mist: 0xeea6d2,
    moon: 0xffdcc0, disc: 0xffe8ca, skyLight: 0xc0b0f2, bounce: 0xdcacc8, lamp: 0xffbc78,
    bloomLit: 0xffe6ea, bloomMid: 0xf8acc0, bloomShade: 0xdeaacc, glowThrough: 0xff9cb8, petal: 0xffecf0, petalBack: 0xf8b4c6,
    eye: 0xe6f2ff, shadowTint: 0x38286c,
    moonPower: 1.6, skyPower: 1.0, lampPower: 3.8, cityPower: 0.85, exposure: 1.0, contrast: 1.04, saturation: 1.08,
    bloom: 0.68, shafts: 0.5, fog: 0.04, haze: 0.0022, stars: 0.25, petals: 0.8, moonSize: 16, moonUp: 15, glow: 0.7, lift: 0,
  },
  {
    name: "violet hour",
    skyTop: 0x18164e, skyMid: 0x583e9e, skyLow: 0xe08ca4, city: 0xffa878, air: 0x967cc6, mist: 0xdca0de,
    moon: 0xf8dede, disc: 0xffecd2, skyLight: 0xb8aef4, bounce: 0xcca4d0, lamp: 0xffbc7a,
    bloomLit: 0xffe4ec, bloomMid: 0xf4a6c4, bloomShade: 0xd4a4d2, glowThrough: 0xff98be, petal: 0xffecf2, petalBack: 0xf4acc6,
    eye: 0xe6f2ff, shadowTint: 0x302668,
    moonPower: 1.65, skyPower: 0.98, lampPower: 3.6, cityPower: 0.95, exposure: 1.0, contrast: 1.05, saturation: 1.08,
    bloom: 0.7, shafts: 0.55, fog: 0.041, haze: 0.0022, stars: 0.45, petals: 0.84, moonSize: 18, moonUp: 16, glow: 0.75, lift: 0.06,
  },
  {
    name: "purple night",
    skyTop: 0x100f46, skyMid: 0x42349c, skyLow: 0xb070c4, city: 0xff9c90, air: 0x7c70c8, mist: 0xc496e6,
    moon: 0xecdef4, disc: 0xfff0dc, skyLight: 0xb0acf6, bounce: 0xbc9cd8, lamp: 0xffbc7c,
    bloomLit: 0xffe2ee, bloomMid: 0xf09ec6, bloomShade: 0xcaa0d8, glowThrough: 0xff90c4, petal: 0xffecf5, petalBack: 0xeea6c8,
    eye: 0xe6f2ff, shadowTint: 0x282264,
    moonPower: 1.7, skyPower: 0.96, lampPower: 3.4, cityPower: 1.05, exposure: 1.0, contrast: 1.06, saturation: 1.1,
    bloom: 0.72, shafts: 0.62, fog: 0.042, haze: 0.0023, stars: 0.65, petals: 0.88, moonSize: 20, moonUp: 17, glow: 0.8, lift: 0.2,
  },
  {
    name: "deep blue",
    skyTop: 0x08104a, skyMid: 0x1e42a4, skyLow: 0x6e8ce0, city: 0xffa498, air: 0x5a78cc, mist: 0x9aa6ec,
    moon: 0xdee6ff, disc: 0xfff5e6, skyLight: 0xa4b2fa, bounce: 0xa89cde, lamp: 0xffbc7e,
    bloomLit: 0xffdeec, bloomMid: 0xee9ac6, bloomShade: 0xbc9cdc, glowThrough: 0xff90cc, petal: 0xffeaf6, petalBack: 0xe8a2ca,
    eye: 0xe6f2ff, shadowTint: 0x182060,
    moonPower: 1.75, skyPower: 0.95, lampPower: 3.1, cityPower: 1.1, exposure: 1.0, contrast: 1.07, saturation: 1.1,
    bloom: 0.74, shafts: 0.7, fog: 0.042, haze: 0.0024, stars: 0.85, petals: 0.92, moonSize: 22, moonUp: 18, glow: 0.87, lift: 0.4,
  },
  {
    name: "drowned",
    skyTop: 0x031c34, skyMid: 0x06588e, skyLow: 0x389cc8, city: 0xffb094, air: 0x3a7eae, mist: 0x6eb2d4,
    moon: 0xdcf2f2, disc: 0xf8fcf4, skyLight: 0x94c4ec, bounce: 0x98a4d8, lamp: 0xffbc80,
    bloomLit: 0xffdce8, bloomMid: 0xee9cc0, bloomShade: 0xb0a0da, glowThrough: 0xff96cc, petal: 0xfff0f6, petalBack: 0xe4a4c8,
    eye: 0xe6f2ff, shadowTint: 0x0a2850,
    moonPower: 1.8, skyPower: 0.95, lampPower: 2.9, cityPower: 1.05, exposure: 1.0, contrast: 1.07, saturation: 1.1,
    bloom: 0.74, shafts: 0.8, fog: 0.044, haze: 0.0026, stars: 1, petals: 0.96, moonSize: 24, moonUp: 19, glow: 0.94, lift: 0.65,
  },
  {
    name: "silver",
    skyTop: 0x0e1c52, skyMid: 0x3658a4, skyLow: 0xbcd4f8, city: 0xffc8b0, air: 0x90acdc, mist: 0xb8ccf0,
    moon: 0xf0f4ff, disc: 0xffffff, skyLight: 0xc0d2ff, bounce: 0xc0b4e4, lamp: 0xffbe84,
    bloomLit: 0xfff0f6, bloomMid: 0xf6bed8, bloomShade: 0xbab0ea, glowThrough: 0xffa8d6, petal: 0xfff6fa, petalBack: 0xf0b8d4,
    eye: 0xe6f2ff, shadowTint: 0x1c2c5e,
    moonPower: 1.85, skyPower: 0.95, lampPower: 2.7, cityPower: 0.95, exposure: 1.0, contrast: 1.07, saturation: 1.08,
    bloom: 0.74, shafts: 0.9, fog: 0.04, haze: 0.0024, stars: 1, petals: 1, moonSize: 26, moonUp: 21, glow: 1, lift: 1,
  },
];

export const ART = {
  beats,
  beatBlend: 5, // seconds for the world to change after a moon

  // The curved bead. One outline for the stone, the gap in the moon and every
  // icon: never draw a second version. Unit height, y up, see beadPoints() in look.js.
  bead: { tilt: 24, holeAt: [0.04, 0.24], holeSize: 0.075 },

  wood: { crack: 0x3a303c, bark: 0x7e7078, ridge: 0xccbec2, moss: 0x5c7440 },
  ground: { earth: 0x665a62, grass: 0x64876a, petals: 0xe9a9bd, stone: 0x8a86a0 },
  lamp: { paper: 0xff9048, rim: 0x3a2026, power: 4 }, // power: brightness of the paper itself, for bloom
  wolf: { body: 0x07080f, fur: 0x1a1e38, rim: 0xa48cff },
  cord: { color: 0xe23a2e, shade: 0x8c1c2c },
  stone: { color: 0xfff3dc, power: 3.2 },
  mio: {
    jacket: 0x4f6aca, jacketShade: 0x545fb4, trim: 0xf0f2fa, lining: 0xd4bcf4, liningShade: 0xb49ce0,
    top: 0xfff2e0, topShade: 0xd8c4d8, trousers: 0xf0e2d2, trousersShade: 0xcdb8cc,
    hair: 0x342c50, hairShade: 0x2c2448, hairInner: 0x8a5cd8, hairGloss: 0xb49ae0, skin: 0xffdcc8, skinShade: 0xffbcb8,
    shoe: 0xf8f8fc, shoeShade: 0xc8c0e4, outline: 0x241428,
  },
  finish: { vignette: 0.32, grain: 0.022, threshold: 1.2, knee: 0.4 },
};
