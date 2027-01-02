// Every colour, light level and visual number the look depends on. Owned by the
// art director: see studio/README.md before changing a value, and studio/ART.md
// for the reasons.
//
// Colours are materials and lights, not final screen colours: post.js adds
// bloom, a filmic curve and the grade on top. Sizes are metres, angles degrees.

// The nights. beats[0] is the start of a run; every caught moon turns the world into
// the next one, and after the last they come round again from beats[1]. They should be
// as different from each other as nights can be. Read these through ctx.palette.
// Every entry has the same keys.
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
//   aurora, galaxy   northern lights and the bright river of stars, 0 to 1
//
// The blossom is paler than it looks on screen: lamplight on a full pink turns
// crimson, and red belongs to the necklace's cord alone.
const beats = [
  { // The last light of the day. Warm sky, golden moon.
    name: "dusk",
    skyTop: 0x1d1a58, skyMid: 0x7048a4, skyLow: 0xff9c74, city: 0xffb27a, air: 0xa880c4, mist: 0xeea6d2,
    moon: 0xffdcc0, disc: 0xffe8ca, skyLight: 0xc0b0f2, bounce: 0xdcacc8, lamp: 0xffbc78,
    bloomLit: 0xffe6ea, bloomMid: 0xf8acc0, bloomShade: 0xdeaacc, glowThrough: 0xff9cb8, petal: 0xffecf0, petalBack: 0xf8b4c6,
    eye: 0xe6f2ff, shadowTint: 0x38286c,
    moonPower: 2.6, skyPower: 0.5, lampPower: 3.8, cityPower: 0.85, exposure: 1.0, contrast: 1.12, saturation: 1.08,
    bloom: 1.05, shafts: 1.4, fog: 0.012, haze: 0.0017, stars: 0.25, petals: 0.8, moonSize: 34, moonUp: 15.5, lift: 0, aurora: 0, galaxy: 0,
  },
  { // Everything turns to deep clear blue under an ice-white moon.
    name: "sapphire",
    skyTop: 0x040a3a, skyMid: 0x0f38b4, skyLow: 0x52a2ff, city: 0xffb078, air: 0x4470d2, mist: 0x84b0f4,
    moon: 0xcadeff, disc: 0xc2deff, skyLight: 0x94b2ff, bounce: 0x8c9cec, lamp: 0xffb468,
    bloomLit: 0xf4f0ff, bloomMid: 0xdcaeea, bloomShade: 0x8496ee, glowThrough: 0xff9ae0, petal: 0xf4f2ff, petalBack: 0xccb4f2,
    eye: 0xe6f2ff, shadowTint: 0x0c1c6c,
    moonPower: 3.0, skyPower: 0.5, lampPower: 3.7, cityPower: 1.05, exposure: 1.02, contrast: 1.13, saturation: 1.12,
    bloom: 1.08, shafts: 1.6, fog: 0.012, haze: 0.0016, stars: 1, petals: 0.88, moonSize: 35, moonUp: 16, lift: 0.25, aurora: 0, galaxy: 0,
  },
  { // Northern lights over the city, and again in the lake.
    name: "aurora",
    skyTop: 0x020c1e, skyMid: 0x05304a, skyLow: 0x2a9c8c, city: 0xffb894, air: 0x2a8c90, mist: 0x74d4c2,
    moon: 0xccffec, disc: 0xccffe6, skyLight: 0x7cdcd6, bounce: 0x86b4c8, lamp: 0xffbe78,
    bloomLit: 0xfff2f6, bloomMid: 0xf4a8c8, bloomShade: 0x78b0cc, glowThrough: 0xff98c8, petal: 0xfff4f8, petalBack: 0xeeaeca,
    eye: 0xe6f2ff, shadowTint: 0x04303c,
    moonPower: 2.8, skyPower: 0.5, lampPower: 3.4, cityPower: 0.95, exposure: 1.02, contrast: 1.13, saturation: 1.12,
    bloom: 1.08, shafts: 1.5, fog: 0.012, haze: 0.0016, stars: 1, petals: 0.9, moonSize: 35, moonUp: 16, lift: 0.5, aurora: 1, galaxy: 0,
  },
  { // A harvest moon: the whole lake is gold.
    name: "gold",
    skyTop: 0x160c44, skyMid: 0x74346e, skyLow: 0xffa844, city: 0xffcc80, air: 0xb47886, mist: 0xf4b884,
    moon: 0xffd8a0, disc: 0xffc868, skyLight: 0xd8b0d0, bounce: 0xe8b498, lamp: 0xffac50,
    bloomLit: 0xfff2dc, bloomMid: 0xffc6b6, bloomShade: 0xc894b4, glowThrough: 0xffb88c, petal: 0xfff2d4, petalBack: 0xf8bc88,
    eye: 0xe6f2ff, shadowTint: 0x3c1c4c,
    moonPower: 2.9, skyPower: 0.52, lampPower: 3.4, cityPower: 1.0, exposure: 1.02, contrast: 1.13, saturation: 1.1,
    bloom: 1.08, shafts: 1.7, fog: 0.012, haze: 0.0019, stars: 0.5, petals: 0.94, moonSize: 37, moonUp: 16.5, lift: 0.7, aurora: 0, galaxy: 0,
  },
  { // The river of stars comes down to the horizon.
    name: "galaxy",
    skyTop: 0x06021a, skyMid: 0x240a54, skyLow: 0xb03cae, city: 0xffa6cc, air: 0x8248c4, mist: 0xd486ea,
    moon: 0xeed4ff, disc: 0xf6d6ff, skyLight: 0xb89cff, bounce: 0xc47edc, lamp: 0xffbe80,
    bloomLit: 0xffeafc, bloomMid: 0xf48cdc, bloomShade: 0x9c7cea, glowThrough: 0xff7cdc, petal: 0xfff0fc, petalBack: 0xee9ee0,
    eye: 0xe6f2ff, shadowTint: 0x2a0c60,
    moonPower: 2.9, skyPower: 0.52, lampPower: 3.0, cityPower: 0.95, exposure: 1.02, contrast: 1.13, saturation: 1.12,
    bloom: 1.1, shafts: 1.5, fog: 0.012, haze: 0.0016, stars: 1, petals: 0.97, moonSize: 38, moonUp: 17, lift: 0.9, aurora: 0, galaxy: 1,
  },
  { // First light: white blossom, pale sky, and a moon that won't leave.
    name: "dawn",
    skyTop: 0x3560c4, skyMid: 0x86acf2, skyLow: 0xffcfd0, city: 0xffdcc4, air: 0xb4c4f0, mist: 0xf4d6ea,
    moon: 0xfff0ea, disc: 0xfff0da, skyLight: 0xdce4ff, bounce: 0xf4d2e4, lamp: 0xffca98,
    bloomLit: 0xfffafc, bloomMid: 0xffccde, bloomShade: 0xc6b4f0, glowThrough: 0xffb4d4, petal: 0xfffafc, petalBack: 0xfcccde,
    eye: 0xe6f2ff, shadowTint: 0x4a4c94,
    moonPower: 3.0, skyPower: 0.66, lampPower: 2.2, cityPower: 0.35, exposure: 1.04, contrast: 1.09, saturation: 1.08,
    bloom: 0.95, shafts: 1.5, fog: 0.012, haze: 0.0016, stars: 0.1, petals: 1, moonSize: 39, moonUp: 17, lift: 1, aurora: 0, galaxy: 0,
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
  goldfish: { gold: 0xff9a2c, cream: 0xffecc8 },
  stone: { color: 0xfff3dc, power: 3.2 },
  mio: {
    jacket: 0x4f6aca, jacketShade: 0x545fb4, trim: 0xf0f2fa, lining: 0xd4bcf4, liningShade: 0xb49ce0,
    top: 0xfff2e0, topShade: 0xd8c4d8, trousers: 0xf0e2d2, trousersShade: 0xcdb8cc,
    hair: 0x342c50, hairShade: 0x2c2448, hairInner: 0x8a5cd8, hairGloss: 0xb49ae0, skin: 0xffdcc8, skinShade: 0xffbcb8,
    shoe: 0xf8f8fc, shoeShade: 0xc8c0e4, outline: 0x241428,
  },
  finish: { vignette: 0.32, grain: 0.022, threshold: 1.2, knee: 0.4 },
};
