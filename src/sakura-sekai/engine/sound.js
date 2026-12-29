// What can be heard. For now that is the music (music.js), which follows the run: quieter in the story, near
// silence at a treetop while the circle closes, one more voice for every moon, and muffled once the necklace is gone.
//   sound.mute(boolean)   the player's choice, kept for the next visit
import { createMusic } from "./music.js";

const CHOICE = "sakura.sound", LOUD = 0.8;

export function createSound(ctx) {
  const { events, state, debug } = ctx;
  let ac = null, master = null, music = null, was = "", muted = false;
  try { muted = localStorage.getItem(CHOICE) === "off"; } catch { /* storage is off */ }

  // A browser lets a page make sound only after a click, so it starts with the Start button.
  function start() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (ac || !Audio || debug) return;
    try {
      ac = new Audio({ latencyHint: "playback" });
      const soft = ac.createDynamicsCompressor(); soft.threshold.value = -14; soft.ratio.value = 4; // many voices at once must not crackle
      master = ac.createGain(); master.gain.value = 0; soft.connect(master); master.connect(ac.destination);
      music = createMusic(ac, soft); loud(); ac.resume();
    } catch { ac = null; } // no sound is better than no game
  }
  const loud = () => master?.gain.setTargetAtTime(muted ? 0 : LOUD, ac.currentTime, 0.12);
  const off = [
    events.on("story", start), events.on("begin", start),
    events.on("moon", ({ perfect }) => music?.sparkle(ac.currentTime + 0.02, perfect)),
  ];

  return {
    get muted() { return muted; },
    mute(yes) { muted = yes; try { localStorage.setItem(CHOICE, yes ? "off" : "on"); } catch { /* storage is off */ } loud(); },
    suspend() { ac?.suspend(); }, resume() { ac?.resume(); },
    update() {
      if (!ac) return;
      const { phase, moons, watch } = state, now = `${phase} ${moons} ${watch}`;
      if (now !== was) { was = now; music.mood({ moons, calm: phase === "play" && watch ? 1 : phase === "story" ? 0.45 : 0, far: phase === "stolen" ? 1 : 0 }); }
      if (ac.state === "running" && !muted) music.play(ac.currentTime + 0.5); // far enough ahead for a slow device
    },
    dispose() { off.forEach((f) => f?.()); ac?.close(); ac = null; },
  };
}
