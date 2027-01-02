// What can be heard. That is the theme song (theme.mp3), which follows the run: softer in the story, hushed
// at a treetop while the circle closes, and muffled once the necklace is gone. Over it a run of high notes for a
// caught moon, and the road of mirrors: a shimmer as it comes up, a note higher with every mirror she lands on and a
// chord in the garden. Who falls in hears a splash and the goldfish's bubbles.
//   sound.mute(boolean)   the player's choice, kept for the next visit
import { grab } from "../download.js";

const CHOICE = "sakura.sound", LOUD = 0.75;
// The song is 16.8 s and stops in the middle of a bar. Its opening is played once, then the eight bars up to
// `end` go round. `fade` is how long the end melts into the notes before the start of those bars.
const LOOP = { from: 0.3, end: 16.43, length: 11.897, fade: 0.06 };
// How loud the song is and how much of its high notes is left, in Hz. `soon`: how fast it gets there.
const MOOD = {
  play: { gain: 1, high: 18000, soon: 0.35 }, story: { gain: 0.55, high: 9000, soon: 0.5 },
  treetop: { gain: 0.4, high: 2200, soon: 0.4 }, stolen: { gain: 0.6, high: 600, soon: 0.15 },
};

// Five notes of the song's key, D, over and over: whichever follow each other, they sound well together and with the song.
const SCALE = [293.7, 329.6, 370, 440, 493.9, 587.3, 659.3, 740, 880, 987.8, 1174.7, 1318.5];

// The song with its join already mixed in, so that the browser can repeat it without a gap.
function join(song) {
  const rate = song.sampleRate, end = Math.round(LOOP.end * rate), back = Math.round(LOOP.length * rate), n = Math.round(LOOP.fade * rate);
  for (let c = 0; c < song.numberOfChannels; c++) {
    const d = song.getChannelData(c);
    for (let i = 0; i < n; i++) { const k = i / n, at = end - n + i; d[at] = d[at] * (1 - k) + d[at - back] * k; }
  }
  return { start: (end - back) / rate, end: end / rate };
}

export const isMuted = () => { try { return localStorage.getItem(CHOICE) === "off"; } catch { return false; /* storage is off */ } };

export function createSound(ctx) {
  const { events, state, debug } = ctx;
  let ac = null, master = null, song = null, far = null, tape = null, voice = null, busy = false, was = null, muted = isMuted();

  // Someone who plays without sound never downloads the song.
  if (!muted && !debug) grab("song").catch(() => {});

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
      if (!tape) { const buffer = await ac.decodeAudioData((await grab("song")).slice(0)); tape = { buffer, ...join(buffer) }; }
      const src = ac.createBufferSource(), g = ac.createGain(), now = ac.currentTime;
      if (voice) { voice.g.gain.setTargetAtTime(0, now, 0.04); voice.src.stop(now + 0.3); }
      src.buffer = tape.buffer; src.loop = true; src.loopStart = tape.start; src.loopEnd = tape.end;
      src.connect(g); g.connect(song); src.start(0, LOOP.from); src.onended = () => g.disconnect(); voice = { src, g };
    } catch { /* offline or closed: the next start tries again */ }
    busy = false;
  }
  const loud = () => { if (ac) master.gain.setTargetAtTime(muted ? 0 : LOUD, ac.currentTime, 0.12); };

  // One clear note, `wait` seconds from now. It starts at once and rings out; `to`: it slides to that pitch.
  function note(hz, wait, peak, ring = 0.5, to = 0, slide = 0.1) {
    const at = ac.currentTime + 0.02 + wait, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(hz, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + slide);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.005); g.gain.setTargetAtTime(0, at + 0.03, ring);
    o.connect(g); g.connect(master); o.start(at); o.stop(at + ring * 6); o.onended = () => { o.disconnect(); g.disconnect(); };
  }
  // Notes of the song's own key, D. A perfect catch goes two notes higher.
  function sparkle(perfect) {
    for (const [i, hz] of [587.3, 740, 880, 1174.7, 1480, ...(perfect ? [1760, 2349.3] : [])].entries()) note(hz, i * 0.075, 0.16 * (i > 4 ? 0.9 : 0.9 - i * 0.07));
  }
  const shimmer = () => SCALE.slice(5).forEach((hz, i) => note(hz, i * 0.028, 0.055, 0.8)); // all of them nearly at once, as the mirrors are
  const step = (i) => { const hz = SCALE[Math.min(i, SCALE.length - 1)]; note(hz, 0, 0.17, 0.32); note(hz * 2, 0, 0.05, 0.16); };
  const arrive = () => [587.3, 740, 880, 1174.7, 1480].forEach((hz, i) => note(hz, i * 0.05, 0.12, 0.7));
  const bubbles = () => [[330, 0], [415, 0.15], [523, 0.27]].forEach(([hz, wait]) => note(hz, wait, 0.10, 0.04, hz * 2, 0.07));
  // Water: a burst of noise that gets darker, and one deep drop.
  let noise = null;
  function splash(hit) {
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate * 0.8, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = ctx.rng() * 2 - 1; }
    const at = ac.currentTime + 0.02, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = "bandpass"; f.Q.value = 0.6; f.frequency.setValueAtTime(2600, at); f.frequency.exponentialRampToValueAtTime(420, at + 0.5);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.22 + 0.22 * hit, at + 0.012); g.gain.setTargetAtTime(0, at + 0.05, 0.14);
    s.connect(f); f.connect(g); g.connect(master); s.start(at); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
    note(240, 0, 0.30, 0.07, 80, 0.18);
  }
  const off = [
    events.on("story", start), events.on("begin", start),
    ...Object.entries({
      moon: ({ perfect }) => sparkle(perfect), road: shimmer, fall: ({ hit }) => splash(hit), ride: bubbles,
      land: ({ mode, mirror, garden }) => { if (garden) arrive(); else if (mode === "mirror") step(mirror); },
    }).map(([name, play]) => events.on(name, (e) => { if (ac && !muted) play(e); })),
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
