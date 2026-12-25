// Every word the player reads, and the order things happen in.
// Owned by the storyteller: see studio/README.md before changing a line.
// The reasons behind it are in studio/STORY.md.
//
// `whisper` events carry a dotted key into STORY, for example "beats.1.start"
// or "wolf.stray"; whisper(key) turns it into text. Show each key once per
// walk, except caught.*, which may repeat.

// The six stretches of the walk. beats[i] is the walk TO lantern i; `gate` is
// the walk from the last lantern to the gate. Speeds in m/s, distances in
// metres, times in seconds. The player walks at 3 and runs at 6. beats[i] is
// drawn with ART.beats[i], and `gate` with ART.beats[5].
//
//   start       caption a few seconds into the stretch
//   lit         caption when its lantern is lit (the next `start` waits for it)
//   seconds     how long the stretch should take; use it to tune distances
//   wolves      how many wolves are near enough to matter
//   boldness    0..1, how much they show themselves: 0 far shapes, 1 at your side
//   nearest     closest they come if you do nothing wrong
//   bluffEvery  time between rushes that break off at `nearest`; 0 = none
//   canCatch    whether running, straying or being buried has a consequence
//   chaseSpeed  how fast they come when you run or stray
//   strayAfter  how far you may back away from the next lantern (measured from
//               your closest approach to it) before they come for you
//   howlEvery   time between howls; every howl comes from the next lantern
//   wind        steady wind strength 0..1, always blowing toward the next lantern
const beats = [
  {
    name: "The hole",
    start: "The path is under the petals. Go where they blow.",
    lit: "One lantern. There are four more, uphill.",
    seconds: 45, wolves: 1, boldness: 0.1, nearest: 30, bluffEvery: 0,
    canCatch: false, chaseSpeed: 0, strayAfter: 40, howlEvery: 30, wind: 0.25,
  },
  {
    name: "The hiding",
    start: "Stand still under a tree. Let the petals cover you.",
    lit: "They lost you. They are still looking.",
    seconds: 75, wolves: 3, boldness: 0.35, nearest: 14, bluffEvery: 0,
    canCatch: true, chaseSpeed: 6.6, strayAfter: 40, howlEvery: 28, wind: 0.35,
  },
  {
    name: "The running",
    start: "They run when you run.",
    lit: "They are on both sides of the path now.",
    seconds: 75, wolves: 4, boldness: 0.6, nearest: 7, bluffEvery: 22,
    canCatch: true, chaseSpeed: 7.2, strayAfter: 35, howlEvery: 24, wind: 0.5,
  },
  {
    name: "The deep petals",
    start: "People have hidden here before. Do not stay long.",
    lit: "It is quiet. They are still here.",
    seconds: 90, wolves: 6, boldness: 1, nearest: 3, bluffEvery: 14,
    canCatch: true, chaseSpeed: 7.8, strayAfter: 30, howlEvery: 20, wind: 0.75,
  },
  {
    name: "The company",
    start: "One walks ahead. It stops when you stop.",
    lit: "All night, they were close enough.",
    seconds: 75, wolves: 7, boldness: 0.7, nearest: 4, bluffEvery: 0,
    canCatch: true, chaseSpeed: 7.8, strayAfter: 35, howlEvery: 30, wind: 0.45,
  },
];

export const STORY = {
  title: "Where No Petal Lands",
  subtitle: "Night. Falling blossom. Wolves on the path.",
  goal: "Light five lanterns. Reach the gate.",
  start: "Start walking",
  loading: "The petals are falling",
  warning: "Wolves, darkness and sudden sounds. No blood.",
  headphones: "Best with sound",

  // Shown on the title and pause screens as [control, what it does].
  controls: {
    desktop: [
      ["W A S D or arrows", "Walk"],
      ["Mouse", "Look"],
      ["Shift", "Run"],
      ["E or click", "Light a lantern"],
      ["Esc", "Pause"],
      ["M", "Sound on or off"],
    ],
    touch: [
      ["Left thumb", "Walk. Push far to run"],
      ["Right thumb", "Look"],
      ["Button", "Light a lantern"],
    ],
  },

  prompts: {
    light: "Light the lantern",
    leave: "Leave your lantern", // only at the gate: the one choice
  },

  beats,

  gate: {
    name: "The gate",
    start: "They have stopped. Walk between them. Do not run.",
    choice: "This is the way out. You still carry the light.",
    seconds: 40, wolves: 7, boldness: 0.4, nearest: 2.5, bluffEvery: 0,
    canCatch: false, chaseSpeed: 0, strayAfter: 40, howlEvery: 0, wind: 0.2,
  },

  wolf: {
    first: "Look for the shape where no petals fall.", // first wolf in view
    eyes: "It has seen you.", // first time one turns its eyes on the player
    stray: "Petals in your face. This is the wrong way.", // walking upwind
  },

  cloak: {
    covered: "It is looking for you. Be still.", // cloak full, wolf near
    tooLong: "Something cold pushed you awake.", // a wolf digs you out
  },

  // One line each time, in order; the last repeats.
  caught: [
    "It had you. Then it let go.",
    "Teeth on your sleeve. Then the path again.",
    "You did not walk back here.",
  ],

  // Lines appear one at a time. `leave`: the lantern was left at the gate.
  // `keep`: the player walked through with it.
  endings: {
    leave: ["You put the light down.", "Petals are landing on them."],
    keep: ["You take the light with you.", "Behind you, one howl. Nothing follows."],
  },
  afterword: {
    term: "送り狼 okuri-ōkami",
    text: "In old Japanese stories, a wolf follows travellers down the mountain at night. If you reach home safely, you thank it.",
  },
  replay: "Walk again",

  ui: {
    pause: "Pause", paused: "Paused", resume: "Keep walking",
    restart: "Start again", soundOn: "Sound on", soundOff: "Sound off",
    controls: "Controls",
    clickToLook: "Click to look around",
    noWebgl: "This walk needs 3D graphics, and your browser could not start them. Try another browser.",
  },

  // Read by screen readers. {n} is filled in by the code.
  a11y: {
    canvas: "First-person view of a mountain path at night, with falling cherry blossom and wolves",
    captions: "Captions",
    lanterns: "{n} of 5 lanterns lit",
    moveStick: "Walk",
    lookArea: "Look around",
    howl: "A wolf howls", // announced with each howl, plus one direction below
    direction: { ahead: "ahead", left: "to the left", right: "to the right", behind: "behind you" },
    near: "A wolf is near",
    dawn: "It is getting light", // `keep` ending only
  },

  // Seconds, unless the name says otherwise.
  pacing: {
    firstHowlAt: 15, // after `start`; very far away
    hush: 1.5, // before each howl the wind drops and petals hang
    turn: 3, // time the wind takes to swing toward the howl
    howlAfterLit: 6, // the next lantern's howl follows a lit one
    howlerLeavesAt: 25, // metres: the howler is gone before you arrive
    coverIn: 5, // standing still under full blossom, cloak 0 to 1
    buriedAfter: 16, // at full cloak: from halfway the blossom rises until it covers the view, then a wolf digs you out
    loseInterest: 5, // covered this long, a hunting wolf gives up
    stopEndsChase: 1.5, // stand still this long in the open and a chase becomes circling
    caughtDark: 2.5, // full dark, with breath and dragging cloth; closing and opening are extra
    calmAfterCaught: 12, // no wolf comes nearer than 15 m
    leadDistance: 12, // metres: the wolf ahead in the last beat
    petalsLand: 9, // `leave` ending: bare shape to covered wolf
    keepHowl: 5, // `keep` ending, from crossing the gate line: the one howl, with the second line
    dawn: 9, // `keep` ending, from crossing the gate line: day starts to come, after the howl. `leave` stays night
    endingLine: 5, // time between ending lines
    caption: 5, // time a caption stays
    captionGap: 4, // shortest silence between captions
  },
};

export const whisper = (key) => key.split(".").reduce((node, part) => node?.[part], STORY);
