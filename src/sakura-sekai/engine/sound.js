// What can be heard. For now that is the theme song (theme.mp3), which follows the run: softer in the story,
// hushed at a treetop while the circle closes, a run of high notes for a caught moon, and muffled once the necklace is gone.
//   sound.mute(boolean)   the player's choice, kept for the next visit
const THEME = new URL("../theme.mp3", import.meta.url).href;
const CHOICE = "sakura.sound", LOUD = 0.75;
// The song is 16.8 s and stops in the middle of a bar. Its opening is played once, then the eight bars up to
// `end` go round. `fade` is how long the end melts into the notes before the start of those bars.
const LOOP = { from: 0.3, end: 16.43, length: 11.897, fade: 0.06 };
// How loud the song is and how much of its high notes is left, in Hz. `soon`: how fast it gets there.
const MOOD = {
  play: { gain: 1, high: 18000, soon: 0.35 }, story: { gain: 0.55, high: 9000, soon: 0.5 },
  treetop: { gain: 0.4, high: 2200, soon: 0.4 }, stolen: { gain: 0.6, high: 600, soon: 0.15 },
};

// The song with its join already mixed in, so that the browser can repeat it without a gap.
function join(song) {
  const rate = song.sampleRate, end = Math.round(LOOP.end * rate), back = Math.round(LOOP.length * rate), n = Math.round(LOOP.fade * rate);
  for (let c = 0; c < song.numberOfChannels; c++) {
    const d = song.getChannelData(c);
    for (let i = 0; i < n; i++) { const k = i / n, at = end - n + i; d[at] = d[at] * (1 - k) + d[at - back] * k; }
  }
  return { start: (end - back) / rate, end: end / rate };
}

export function createSound(ctx) {
  const { events, state, debug } = ctx;
  let ac = null, master = null, song = null, far = null, file = null, tape = null, voice = null, busy = false, was = null, muted = false;
  try { muted = localStorage.getItem(CHOICE) === "off"; } catch { /* storage is off */ }

  // Someone who plays without sound never downloads the song.
  const load = () => (file ??= fetch(THEME).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))));
  if (!muted && !debug) load().catch(() => {});

  // A browser lets a page make sound only after a click, so it starts with the Start button.
  function start() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio || debug) return;
    try {
      if (!ac) {
        ac = new Audio({ latencyHint: "playback" });
        master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
        far = ac.createBiquadFilter(); far.type = "lowpass"; far.Q.value = 0.3; far.connect(master);
        song = ac.createGain(); song.connect(far); loud();
      }
      ac.resume(); if (!muted) sing(true);
    } catch { ac = null; } // no sound is better than no game
  }
  // The story and every run begin with the opening of the song (again); without that it goes on where it is.
  async function sing(again) {
    if (busy || (voice && !again)) return;
    busy = true;
    try {
      if (!tape) { const buffer = await ac.decodeAudioData((await load()).slice(0)); tape = { buffer, ...join(buffer) }; }
      const src = ac.createBufferSource(), g = ac.createGain(), now = ac.currentTime;
      if (voice) { voice.g.gain.setTargetAtTime(0, now, 0.04); voice.src.stop(now + 0.3); }
      src.buffer = tape.buffer; src.loop = true; src.loopStart = tape.start; src.loopEnd = tape.end;
      src.connect(g); g.connect(song); src.start(0, LOOP.from); src.onended = () => g.disconnect(); voice = { src, g };
    } catch { file = null; } // offline or closed: the next start tries again
    busy = false;
  }
  const loud = () => { if (ac) master.gain.setTargetAtTime(muted ? 0 : LOUD, ac.currentTime, 0.12); };

  // Notes of the song's own key, D. A perfect catch goes two notes higher.
  function sparkle(perfect) {
    for (const [i, hz] of [587.3, 740, 880, 1174.7, 1480, ...(perfect ? [1760, 2349.3] : [])].entries()) {
      const at = ac.currentTime + 0.02 + i * 0.075, o = ac.createOscillator(), g = ac.createGain(), peak = 0.16 * (i > 4 ? 0.9 : 0.9 - i * 0.07);
      o.frequency.value = hz; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.005); g.gain.setTargetAtTime(0, at + 0.03, 0.5);
      o.connect(g); g.connect(master); o.start(at); o.stop(at + 3); o.onended = () => { o.disconnect(); g.disconnect(); };
    }
  }
  const off = [
    events.on("story", start), events.on("begin", start),
    events.on("moon", ({ perfect }) => { if (ac && !muted) sparkle(perfect); }),
  ];

  return {
    get muted() { return muted; },
    mute(yes) { muted = yes; try { localStorage.setItem(CHOICE, yes ? "off" : "on"); } catch { /* storage is off */ } loud(); if (!yes && ac) sing(); },
    suspend() { ac?.suspend(); }, resume() { ac?.resume(); },
    update() {
      if (!ac) return;
      const { phase, watch } = state, mood = MOOD[phase === "play" ? (watch ? "treetop" : "play") : phase === "stolen" ? "stolen" : "story"];
      if (mood === was) return;
      was = mood;
      song.gain.setTargetAtTime(mood.gain, ac.currentTime, mood.soon); far.frequency.setTargetAtTime(mood.high, ac.currentTime, mood.soon);
    },
    dispose() { off.forEach((f) => f?.()); ac?.close().catch(() => {}); ac = null; },
  };
}
