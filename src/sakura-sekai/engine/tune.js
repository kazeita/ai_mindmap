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
  // At a treetop: how high she jumps on the spot (a wolf needs more than a metre to miss her), and how long at most
  // she floats up there when one is about to dive, or whoever jumps right at the warning would come down into its jaws.
  hop: { up: 2.3, float: 1.9 },
  leap: { reach: 24, over: 4.4, time: 1.5, perMetre: 0.018 }, // to a treetop: how far away, how high above it she floats
  run: { ground: 5.2, branch: 5.4, start: 46, stop: 34 }, // speeds, and how fast she gets there
  chain: { step: 0.25, wait: 0.32, fade: 1.6, faster: 0.24, run: 0.3 }, // jumping on within `wait` of landing builds speed
  buffer: 0.45,                       // a press this long before landing still counts
  late: 0.15,                         // pressed closer to landing than this, it is the next jump, not a flip
  glow: 3,                            // landings that fill the stone. Never more: it must not become a chore
  moon: { settle: 0.45 },             // at first jump presses are ignored, or mashing throws her off again
  // Catching the moon: a circle closes in on it, and she presses when it fits.
  ring: {
    wait: 0.9, again: 0.7,            // seconds before the first circle, and after a miss
    from: 1.75,                       // how wide it starts, in moons
    time: [3, 2.8, 2.6, 2.4, 2.2, 2, 1.85, 1.7, 1.6, 1.5, 1.4], // seconds until it fits
    window: [0.107, 0.1, 0.096, 0.091, 0.086, 0.08, 0.075, 0.07, 0.064], // how far off still counts, in moons
    soon: 0.2,                        // a press while it is still this close to its first size was meant for something else
    perfect: 0.35,                    // share of the window that is perfect: the wolves rest longer
    tries: 3,
  },
  rest: [2.6, 2.4, 2.2, 2, 1.8, 1.6, 1.5, 1.4, 1.3, 1.2], // head start after a moon
  wings: { moons: 3, rows: 4, wait: 0.55 }, // after this many moons she gets wings, and after as many again a golden row, until every row is; wait: seconds until the new night has come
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
