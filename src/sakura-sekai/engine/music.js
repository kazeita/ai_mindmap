// The music, played note by note from here: an original piece in D, 32 bars long, so there is nothing to
// download and nobody else's rights to ask for. It is made of voices that can be turned up one by one, and
// each moon she catches adds one.
//   createMusic(ac, out)   ac: an AudioContext (or an offline one, to listen to it as a file), out: where it goes
//     play(until)          plans every note up to that time on the clock of ac
//     mood({ moons, calm, far }, now)   calm 0..1: near silence and one chord, at a treetop. far 0..1: as if behind a door
//     sparkle(when)        a run of high notes, for a caught moon
const BEAT = 60 / 96, STEP = BEAT / 2, BAR = 8; // a bar is eight steps
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

// Chords, one a bar: the bass, then the notes above it.
const G = [43, 59, 62, 66, 69], A = [45, 57, 61, 64, 69], Fs = [42, 57, 61, 64, 69], Bm = [47, 57, 62, 66, 69], D = [38, 57, 62, 66, 69], Em = [40, 59, 62, 66, 67];
const VERSE = [G, A, Fs, Bm, G, A, D, D], CHORUS = [Em, A, D, Bm, G, A, Bm, A];
// Tunes, eight steps a bar, 0: nothing new.
const HOME = [71, 0, 74, 0, 76, 0, 74, 0, 69, 0, 0, 71, 73, 0, 76, 0, 78, 0, 0, 76, 73, 0, 69, 0, 71, 0, 0, 0, 0, 0, 66, 69, 71, 0, 74, 0, 78, 0, 76, 74, 76, 0, 0, 73, 69, 0, 73, 0];
const ASK = [74, 0, 0, 0, 78, 0, 81, 0, 78, 0, 0, 0, 0, 0, 0, 0], REST = [74, 0, 73, 0, 74, 0, 78, 0, 74, 0, 0, 0, 0, 0, 0, 0];
const SKY = [79, 0, 0, 78, 76, 0, 0, 0, 81, 0, 0, 79, 76, 0, 0, 0, 78, 0, 81, 0, 86, 0, 0, 85, 83, 0, 0, 0, 78, 0, 0, 0, 79, 0, 78, 0, 74, 0, 71, 0, 73, 0, 74, 0, 76, 0, 81, 0, 83, 0, 0, 81, 78, 0, 74, 0, 76, 0, 0, 0, 0, 0, 73, 0];
const TUNE = [...HOME, ...ASK, ...HOME, ...REST, ...SKY, ...HOME, ...REST], CHORDS = [...VERSE, ...VERSE, ...CHORUS, ...VERSE];
// A second voice that answers where the tune holds its breath. [bar, step, note, steps long]
const FLUTE = [[3, 1, 81, 5], [6, 1, 86, 3], [7, 1, 85, 2], [7, 3, 81, 5], [11, 1, 78, 5], [15, 1, 81, 3], [15, 4, 78, 4], [17, 5, 88, 3], [19, 1, 86, 3], [21, 0, 81, 8], [23, 1, 85, 5], [27, 1, 81, 5], [30, 4, 86, 4], [31, 0, 81, 6]];
export const BARS = CHORDS.length, LENGTH = BARS * BAR * STEP;

export function createMusic(ac, out) {
  const rate = ac.sampleRate, buffer = (seconds, fill) => { const b = ac.createBuffer(1, Math.ceil(rate * seconds), rate); fill(b.getChannelData(0)); return b; };
  // A plucked string: a burst of noise that goes round and round and loses its edge.
  const string = (note, bright) => buffer(2.4, (d) => {
    const n = Math.round(rate / hz(note)); let seed = 7, low = 0;
    for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; low += ((seed / 1073741823.5 - 1) - low) * bright; d[i] = low; }
    for (let i = n; i < d.length; i++) d[i] = (d[i - n] * 0.5 + d[i - n + 1] * 0.5) * 0.9985;
    let most = 0; for (const x of d) most = Math.max(most, Math.abs(x));
    for (let i = 0; i < d.length; i++) d[i] = (d[i] / most) * Math.min(1, (d.length - i) / (rate * 0.3));
  });
  const strings = [50, 62, 74].map((note) => { const b = string(note, 0.55), n = Math.round(rate / hz(note)); return { note, b, real: rate / (n - 0.5) }; });
  const hiss = buffer(1, (d) => { let seed = 99; for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1; } });

  // out <- far (a filter) <- everything, and a hall for what should ring
  const far = ac.createBiquadFilter(); far.type = "lowpass"; far.frequency.value = 14000; far.Q.value = 0.3; far.connect(out);
  const hall = ac.createConvolver(), wet = ac.createGain(); wet.gain.value = 0.30;
  { const n = Math.ceil(rate * 2.2), b = ac.createBuffer(2, n, rate); let seed = 5; for (const ch of [0, 1]) { const d = b.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; low += (seed / 1073741823.5 - 1 - low) * (0.5 - 0.4 * (i / n)); d[i] = low * (1 - i / n) ** 3.2; } } hall.buffer = b; }
  hall.connect(wet); wet.connect(far);
  // Every voice: how loud it is when it sings, from which moon on, and whether it falls silent at a treetop.
  const voice = (loud, from, stays, pan = 0) => { const g = ac.createGain(), p = ac.createStereoPanner(); g.gain.value = from ? 0 : loud; p.pan.value = pan; g.connect(p); p.connect(far); p.connect(hall); return { g, loud, from, stays }; };
  const v = { pad: voice(0.50, 0, 1), harp: voice(0.26, 0, 0.35, -0.25), tune: voice(0.62, 0, 0.12, 0.1), bass: voice(0.42, 0, 0), drum: voice(0.80, 1, 0), shaker: voice(0.70, 1, 0, 0.35), flute: voice(0.36, 2, 0.1, 0.3), bells: voice(0.30, 3, 0.1, -0.4), choir: voice(0.80, 4, 0.35), light: voice(0.16, 0, 1, 0.15) };

  const done = (node, all) => { node.onended = () => all.forEach((x) => x.disconnect()); };
  function pluck(to, note, at, loud) {
    const s = strings.reduce((a, b) => (Math.abs(b.note - note) < Math.abs(a.note - note) ? b : a)), src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = s.b; src.playbackRate.value = hz(note) / s.real; g.gain.value = loud; src.connect(g); g.connect(to.g); src.start(at); done(src, [src, g]);
  }
  function tone(to, type, note, at, long, loud, { rise = 0.02, fall = 0.2, bend = 0, off = 0, dull = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain(), all = [o, g]; o.type = type; o.frequency.value = hz(note); o.detune.value = off;
    if (bend) o.frequency.setTargetAtTime(hz(note + bend), at, 0.05);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + rise); g.gain.setValueAtTime(loud, Math.max(at + rise, at + long)); g.gain.setTargetAtTime(0, Math.max(at + rise, at + long), fall / 3);
    let end = o; if (dull) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = dull; o.connect(f); end = f; all.push(f); }
    end.connect(g); g.connect(to.g); o.start(at); o.stop(at + Math.max(rise, long) + fall * 2); done(o, all);
    return o;
  }
  function puff(to, at, loud, high) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = hiss; f.type = "bandpass"; f.frequency.value = high; f.Q.value = 0.8;
    g.gain.setValueAtTime(loud, at); g.gain.exponentialRampToValueAtTime(0.0005, at + 0.09); src.connect(f); f.connect(g); g.connect(to.g); src.start(at, (at * 7.3) % 0.8, 0.12); done(src, [src, f, g]);
  }

  let step = 0, next = null, moons = 0, greet = false; // greet: the flute has just joined and says so at the next bar
  const on = (x) => moons >= x.from;
  function one(at) {
    const bar = Math.floor(step / BAR) % BARS, s = step % BAR, chord = CHORDS[bar], hour = step % (BARS * BAR), note = TUNE[hour], lift = bar >= 16 && bar < 24; // the middle part opens up
    if (!s) {
      for (const [i, n] of chord.slice(1).entries()) for (const off of [-6, 6]) tone(v.pad, "triangle", n, at, BAR * STEP * 0.92, 0.075, { rise: 0.7, fall: 1.6, off: off + i, dull: lift ? 1500 : 950 });
      if (on(v.choir)) for (const n of chord.slice(2, 4)) for (const off of [-9, 8]) tone(v.choir, "sawtooth", n + 12, at, BAR * STEP * 0.9, 0.06, { rise: 0.9, fall: 1.5, off, dull: 1300 });
      if (on(v.bells)) tone(v.bells, "sine", chord[4] + 24, at, 0.02, 0.5, { rise: 0.004, fall: 2.6 });
      const sings = FLUTE.filter((f) => f[0] === bar); if (greet && !sings.length) sings.push([bar, 1, chord[3] + 12, 2], [bar, 3, chord[4] + 12, 5]);
      if (on(v.flute)) greet = false;
      for (const [, from, n, long] of on(v.flute) ? sings : []) {
        const o = tone(v.flute, "sine", n - 12, at + from * STEP, long * STEP * 0.9, 0.7, { rise: 0.09, fall: 0.35 }), w = ac.createOscillator(), g = ac.createGain(); // it wavers a little once it is held
        w.frequency.value = 5; g.gain.setValueAtTime(0, at + from * STEP); g.gain.linearRampToValueAtTime(12, at + from * STEP + 0.5); w.connect(g); g.connect(o.detune); w.start(at + from * STEP); w.stop(at + (from + long) * STEP + 0.7); done(w, [w, g]);
      }
    }
    if (s === 0 || s === 5) tone(v.bass, "triangle", chord[0], at, STEP * (s ? 2.2 : 4), s ? 0.45 : 0.65, { rise: 0.012, fall: 0.3, dull: 420 });
    pluck(v.harp, chord[1 + [0, 2, 1, 3, 2, 1, 3, 2][s]] + (lift && s % 2 ? 12 : 0), at + 0.006, s ? 0.55 : 0.8);
    if (note) { pluck(v.tune, note, at, s ? 0.75 : 0.95); if (lift) pluck(v.tune, note - 12, at + 0.02, 0.35); }
    if (on(v.drum)) { if (s === 0 || s === 3) tone(v.drum, "sine", s ? 38 : 40, at, 0.01, s ? 0.45 : 0.9, { rise: 0.004, fall: 0.38, bend: -9 }); if (s === 4) puff(v.drum, at, 0.30, 1500); }
    if (on(v.shaker)) puff(v.shaker, at, s % 2 ? 1 : 0.5, 7200);
    if (on(v.bells) && s === 6 && bar % 2) tone(v.bells, "sine", chord[3] + 24, at, 0.02, 0.35, { rise: 0.004, fall: 2 });
  }

  return {
    play(until) {
      if (next === null || next < ac.currentTime) next = ac.currentTime + 0.08; // the page was busy: go on from here, and don't rush after it
      while (next < until) { one(next + (step % 2 ? STEP * 0.06 : 0)); next += STEP; step++; } // every second step comes a touch late
    },
    mood({ moons: m = moons, calm = 0, far: away = 0 }, now = ac.currentTime) {
      if (m >= v.flute.from && moons < v.flute.from) greet = true;
      moons = m;
      for (const x of Object.values(v)) x.g.gain.setTargetAtTime(on(x) ? x.loud * (1 + (x.stays - 1) * calm) * (away && (x === v.drum || x === v.shaker) ? 0 : 1) : 0, now, away ? 0.15 : 0.5);
      far.frequency.setTargetAtTime(14000 * (650 / 14000) ** away, now, away ? 0.15 : 0.4); // the loss is heard at once
    },
    sparkle(when, perfect) { for (const [i, n] of [74, 78, 81, 86, 90, ...(perfect ? [93, 98] : [])].entries()) tone(v.light, "sine", n, when + i * 0.075, 0.03, i > 4 ? 0.9 : 0.9 - i * 0.07, { rise: 0.005, fall: 1.5 }); },
  };
}
