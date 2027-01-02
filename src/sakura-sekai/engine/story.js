// Every word the player reads. Owned by the storyteller: see studio/README.md
// before changing a line, and studio/STORY.md for the reasons behind it.
// Numbers that change how the game plays live in tune.js, not here.
//
// {n} is filled in by the code. The wolf never shortens words ("do not"); the
// others do ("don't").

export const STORY = {
  title: "Sakura Sekai",
  subtitle: "A girl, a necklace and wolves that fly",
  goal: "Catch the moon from as many treetops as you can. Don't let the wolves take your necklace.",
  start: "Start",
  loading: "Waiting for the moon", // everything is here, the world is being made
  downloading: "Downloading", megabytes: "{got} of {all} MB",
  warning: "Scary wolves and loud howls. No blood.",

  // The opening. One entry is one text box; the picture changes when `scene`
  // does. `who` is a key of `cast`, or null for the narrator. `mood` is one of
  // that character's moods.
  novel: [
    { scene: "home", who: "grandma", mood: "gentle", text: "My knees are too old for trees now. Will you catch the moon for me tonight, Ten-chan?" },
    { scene: "home", who: "grandma", mood: "sly", text: "Wear my necklace, and you can jump to the very top of any tree. And if you meet any wolves, don't stop to talk." },
    { scene: "home", who: "ten", mood: "happy", text: "Any tree? Then I'll catch a hundred moons for you!" },
    { scene: "treetop", who: "ten", mood: "puzzled", text: "Wait. The moon has a piece missing. It's the same shape as the stone in my necklace." },
    { scene: "wolves", who: null, mood: null, text: "Wolves came up out of the blossom, flying. They howled at the moon. Then they looked at Ten-chan." },
    { scene: "wolves", who: "wolf", mood: "cold", text: "That stone is a piece of the moon. Your grandmother stole it. Give it back." },
    { scene: "wolves", who: "ten", mood: "brave", text: "Grandma did what? Well, one more moon first. I promised her." },
    { scene: "wolves", who: null, mood: null, text: "Jump to a treetop and catch the moon when the circle fits it. Don't let them take the necklace!" },
  ],
  novelButtons: { next: "Next", skip: "Skip story", last: "Climb!" }, // `last` replaces `next` on the final box

  // For the artist: how each one looks (the art director has the last word), and
  // what each mood shows.
  cast: {
    ten: {
      name: "Ten-chan",
      look: "About twelve. Short black hair with petals in it. Grandma's old indigo jacket, too big for her: Grandma stitched the moon on its back, gap and all. Cream top, pale baggy trousers tied at the ankle, white trainers. Her necklace has a long red cord that streams out behind her.",
      moods: {
        happy: "wide open smile",
        amazed: "mouth open, moonlight on her face",
        puzzled: "head tilted, one hand on the stone",
        shocked: "eyes round, leaning back",
        brave: "chin up, fist closed around the stone",
      },
    },
    grandma: {
      name: "Grandma",
      look: "We never see her face: in `home` we look through her eyes. Two old hands, and a blanket over her knees.",
      moods: { gentle: "open hands, eyes on Mio", sly: "looks away to the garden, one finger tapping the stone" },
    },
    wolf: {
      name: "Wolf",
      look: "Huge, lean and black, running on the air without wings. Its edges tear into black flakes that blow away, and a few faint stars show deep inside. Its pale eyes trail two threads of light and look at the stone, never at Mio.",
      moods: { cold: "very still, mouth closed", angry: "ears flat, teeth showing" },
    },
  },

  // What each picture shows, read aloud by screen readers.
  scenes: {
    home: "Evening in an old wooden house, seen through Grandma's eyes. Ten-chan is close. Huge cherry trees stand outside the open door, with city lights beyond.",
    branches: "Inside a giant cherry tree. The branches are as wide as roads, and petals are falling.",
    treetop: "Above the blossom, with a city shining far below. Petals rise toward a huge moon with one small piece missing.",
    wolves: "Wolves in the air all around the treetop, black against the moon.",
  },

  // Show `does` next to the key or button for the player's device. The keys must
  // stay the same as in input.js.
  controls: {
    move: { does: "Walk", desktop: "W A S D or arrows", touch: "Left thumb" },
    look: { does: "Look around", desktop: "Drag the mouse", touch: "Right thumb" },
    jump: { does: "Jump to the branch you face", desktop: "Space", touch: "Jump" },
    leap: { does: "Jump to the very top", desktop: "E", touch: "Top", ready: "Press {key} to jump to the top", short: "{key} · Top" }, // ready: on a PC while the stone is full, short: once the player knows it
    pause: { does: "Pause", desktop: "Esc", touch: "Pause" },
    mute: { does: "Sound on or off", desktop: "M", touch: "Sound" },
  },

  // Each one once, the first time it is needed, beside its key or button. Show
  // `dodge` while the first wolf is still circling: a dive comes too fast to read.
  hints: {
    jump: "Face a branch and jump. You can't miss.",
    leap: "Now jump to the very top.", // on touch screens; a PC shows controls.leap.ready
    rises: "Next jump: to the very top!", // after many branches, when the next jump goes up by itself
    watch: { desktop: "Click when the circle fits the moon.", touch: "Tap when the circle fits the moon." },
    dodge: "When a wolf dives, jump!",
    mirrors: "Jump when the next one glows.", // on the first mirror
    fish: "The goldfish brings you back. Try as often as you like.", // when she falls in for the first time
    garden: "No wolf comes here. Climb when you like.", // in the first garden she crosses to
  },

  // The circle that closes in on the moon.
  ring: {
    caught: "Caught it!", perfect: "Perfect!", early: "Too early!", late: "Too late!",
    left: { one: "One more try", many: "{n} tries left" },
    gone: "It slipped away. Try another tree.",
  },

  // When a moon has been caught. `first` is for the first one of a run, `wings` for the
  // one that gives her wings.
  moon: {
    first: "One moon! Follow the mirrors to the next garden.",
    wings: "Three moons! The moon gave you wings.",
    lines: [
      "Grandma will love this one.",
      "It looks closer from here.",
      "I'll remember this one.",
      "Even the wolves stopped to look.",
      "Just one more.",
    ],
    seen: "This one is done. Find another tree.", // back at a treetop that has counted
  },

  // The road of mirrors: she lands in the garden at its end.
  road: { across: "Made it across!" },

  wolf: {
    warn: "Jump!", // a wolf is lining up to dive; one word, because there is only a second
  },

  // The end card. `none` replaces `lines` when no moon was watched.
  end: {
    title: "They stole it back!",
    lines: [
      "The moon is whole again. Grandma says she only borrowed it.",
      "Grandma stole it once. She can do it again.",
      "The wolves are very happy. Grandma is not.",
      "No necklace. But Grandma wants to hear everything.",
    ],
    none: "No moons tonight. Grandma says to try again.",
    moons: { one: "1 moon", many: "{n} moons" },
    best: "Your best: {n}",
    newBest: "Your best yet!",
    again: "Play again",
    story: "Read the story again",
  },

  ui: {
    moons: "Moons",
    graphics: "Graphics", levels: { low: "Low", mid: "Medium", high: "High" },
    updated: "Updated {date}",
    pause: "Pause", paused: "Paused", resume: "Keep going", restart: "Start again",
    controls: "Controls", soundOn: "Sound on", soundOff: "Sound off",
    noWebgl: "This game needs 3D graphics, and your browser could not start them. Try another browser.",
  },

  a11y: {
    canvas: "Ten-chan in giant cherry trees at night, chased by flying wolves",
    novel: "Story",
    captions: "Captions",
    walk: "Walk",
    look: "Look around",
    wolf: { ahead: "Wolf ahead", behind: "Wolf behind you", left: "Wolf on your left", right: "Wolf on your right" },
    howl: "The wolves have stopped to howl at the moon",
    stolen: "A wolf has taken the necklace",
  },
};
