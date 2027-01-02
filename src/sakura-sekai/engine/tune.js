// Every number that decides how the game plays. Metres, seconds, metres per second.
// Owned by the game designer. Nothing about looks (art.js) or words (story.js).
// Lists go by moons watched: the last entry counts for every moon after it.
export const TUNE = {
  // What one ordinary jump can cover. grove.test.js proves that every treetop
  // can be reached within these limits, so run the tests after changing them.
  jump: {
    flat: 10, up: 4.6, down: 13,
    gravity: 23, clear: 0.6,          // every arc is a real throw that rises this far above its higher end
    speed: 11.5,                      // fastest she crosses the ground in one
  },
  flip: { flat: 14, up: 7, down: 22 }, // the second jump, in mid-air
  ground: { flat: 14.5, up: 6.5, stray: 12 }, // from the ground she can always reach some low branch; stray: how far from a tree she may run
  top: { flat: 16, down: 24 },        // jumping off a treetop carries further
  leap: { auto: 20, reach: 24, over: 4.4, time: 1.5, perMetre: 0.018 }, // to a treetop: after this many branches without one the next jump goes there by itself; how far away, how high above it she floats
  run: { ground: 5.2, branch: 5.4, start: 46, stop: 34 }, // speeds, and how fast she gets there
  chain: { step: 0.25, wait: 0.32, fade: 1.6, faster: 0.24, run: 0.3 }, // jumping on within `wait` of landing builds speed
  buffer: 0.45,                       // a press this long before landing still counts
  late: 0.15,                         // pressed closer to landing than this, it is the next jump, not a flip
  glow: 3,                            // landings that fill the stone. Never more: it must not become a chore
  moon: { settle: 0.45 },             // at first, and again after the catch, jump presses are ignored, or mashing throws her off
  // Catching the moon: a circle closes in on it, and she presses when it fits.
  ring: {
    wait: 0.9, again: 0.7,            // seconds before the first circle, and after a miss
    from: 1.75,                       // how wide it starts, in moons
    time: [3, 2.8, 2.6, 2.4, 2.2, 2, 1.85, 1.7, 1.6, 1.5, 1.4], // seconds until it fits
    window: [0.107, 0.1, 0.096, 0.091, 0.086, 0.08, 0.075, 0.07, 0.064], // how far off still counts, in moons
    perfect: 0.35,                    // share of the window that is perfect: the wolves rest longer
    tries: 3,
  },
  rest: [2.6, 2.4, 2.2, 2, 1.8, 1.6, 1.5, 1.4, 1.3, 1.2], // head start after a moon
  // The road of mirrors a caught moon brings up on the lake (road.js). Every gap is an ordinary jump.
  road: {
    mirrors: 12, gap: [4.8, 7.2],     // how many, and metres from one to the next: every road its own, the same all along it
    reach: { flat: 17, up: 4.6, down: 30 }, // onto the first one she can jump from this far, so that it is in reach from all over her tree
    r: 1.4, top: 0.05, deep: 0.36,    // their size, how far they lie above the water, and how far they sink
    last: 2.4,                        // how much further out than it has to the last one lies, or the other tree's crown would hide it
    wait: 1.25,                       // seconds from the catch until all of them come up at once; sooner if she jumps off
    // Every mirror but the first and the last goes round like this, `next` seconds behind the one before it. So the
    // dips run along the road toward its end, and someone who keeps to the beat always has the next one up in time.
    // Who is slower than the beat is overtaken by the dips sooner or later: that makes the later roads harder.
    cycle: 4.4, under: 1.4,           // one round, and how long of it she would fall in
    next: [1.3, 1.25, 1.2, 1.15, 1.1, 1.05, 1],
    // The first dip comes when someone who has watched the whole road lands on its first mirror. There she can wait, so
    // the second is lit only while it stays up for `start` seconds more: nobody runs into a dip with the first step.
    first: 4, start: 1.75,
    warn: 0.8, sink: 0.3,             // how long a mirror shimmers before it dips, how fast it goes down and up
    kind: 0.1,                        // it still holds her this long after it starts to sink, and this long before it is quite up
    // Fallen in: under water, then on the goldfish (from the nearest mirror, from the farthest), then a hop off its back.
    fall: 0.36, ride: [0.95, 1.5], beside: 2.5, seat: 0.35, // it swims this far beside the mirrors, its back this far above the water
  },
  wings: { moons: 3, wait: 0.55 },    // after this many moons she gets wings; wait: seconds until the new night has come
  dodge: { close: 0.26, rest: 2.2, pace: 0.32, slow: 0.42 }, // a jump at the last moment: the pack needs longer, time slows for a blink
  wolves: {
    sky: 9,                           // wolves in the sky from the first second
    hunters: [2, 3, 3, 4, 4, 5, 6],   // how many hunt
    speed: [9, 9.5, 10, 10.5, 11, 11.5, 12],
    pause: [5, 4.4, 3.9, 3.5, 3.1, 2.8, 2.5, 2.3, 2.1, 1.9, 1.75, 1.6], // from one dive to the next, for the whole pack
    warnTime: [1.15, 1.1, 1.05, 1, 0.95, 0.9, 0.85],  // it always lines up this long before it dives
    diveTime: [0.62, 0.6, 0.58, 0.56, 0.54, 0.52, 0.5], // from the start of the dive until it reaches her, from any distance
    // It follows her until this long before it reaches her. Any jump after that
    // makes it miss, any jump before that doesn't. This is the difficulty.
    commit: [1.05, 1, 0.95, 0.88, 0.82, 0.76, 0.7, 0.65, 0.6, 0.56, 0.52, 0.48, 0.45],
    pair: [0, 0, 0, 0, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5], // chance of a second wolf right behind
    pairGap: 0.95,                    // two dives never land together
    near: 9, far: 14,                 // how far away it lines up
    firstDive: 40,                    // no dive before the first moon, or this many seconds
    front: 3,                         // the first ones of a run come from in front of the camera
    // Used by the first version of wolfBrain.js only.
    warn: 0.95, lock: 0.45, diveSpeed: 21, grab: 1.05,
  },
};
export const byMoons = (list, moons) => list[Math.min(moons, list.length - 1)];
