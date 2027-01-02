"""Makes every sound proposed for Sakura Sekai, as MP3 files next to this script.

    python3 studio/sounds/make.py            all of them
    python3 studio/sounds/make.py howl wolf  only names that contain one of these words

Needs numpy and ffmpeg. Everything is computed here, nothing is recorded or downloaded, so there are no rights to
clear. The notes are in D, the key of the theme song. `level` is how loud a sound is beside the others, in dB.
"""
import pathlib, subprocess, sys
import numpy as np

SR = 48000
HERE = pathlib.Path(__file__).parent
TAU = 2 * np.pi
D4, E4, Fs4, A4, B4 = 293.66, 329.63, 369.99, 440.0, 493.88
rng = np.random.default_rng(1)
SOUNDS = {}


def sound(name, level):
    def keep(make):
        SOUNDS[name] = (level, make)
        return make
    return keep


# ---- building blocks -------------------------------------------------------------------------------------------
def T(s): return np.arange(int(s * SR)) / SR
def noise(s): return rng.standard_normal(int(s * SR))
def curve(s, *points):
    """A line through (time, value) points, rounded off a little."""
    x, y = zip(*points)
    return np.interp(T(s), x, y)
def glide(s, *points):
    """The same for pitches: straight on a musical scale."""
    return np.exp(curve(s, *[(a, np.log(b)) for a, b in points]))
def phase(hz): return TAU * np.cumsum(hz) / SR
def hump(s, peak, power=2.0):
    """Swells to its loudest at `peak` seconds and dies away at the end."""
    t = T(s)
    up, down = np.clip(t / peak, 0, 1), np.clip((s - t) / (s - peak), 0, 1)
    return np.sin(up * np.pi / 2) ** power * np.sin(down * np.pi / 2) ** power

def svf(x, hz, q=0.7, kind="band"):
    """A filter whose frequency may move from sample to sample."""
    hz = np.broadcast_to(np.asarray(hz, float), x.shape)
    g = np.tan(np.pi * np.minimum(hz, SR * 0.45) / SR); k = 1 / q
    a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2
    low, band = np.empty_like(x), np.empty_like(x); s1 = s2 = 0.0
    for i, (v0, b1, b2, b3) in enumerate(zip(x.tolist(), a1.tolist(), a2.tolist(), a3.tolist())):
        v3 = v0 - s2; v1 = b1 * s1 + b2 * v3; v2 = s2 + b2 * s1 + b3 * v3
        s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; low[i] = v2; band[i] = v1
    return {"low": low, "band": band * k, "high": x - k * band - low}[kind]

def mix(*parts):
    """Adds (start, gain, sound[, pan -1..1]) together into stereo."""
    n = max(int(p[0] * SR) + len(p[2]) for p in parts); out = np.zeros((n, 2))
    for at, gain, x, *pan in parts:
        a = (pan[0] if pan else 0) * np.pi / 4 + np.pi / 4; i = int(at * SR)
        x = x if x.ndim == 2 else np.stack([x * np.cos(a), x * np.sin(a)], 1) * 2 ** 0.5
        out[i:i + len(x)] += gain * x
    return out

def room(x, size=1.2, wet=0.25, dark=5000, early=0.012):
    """Open night air: what comes back gets darker the further away it was."""
    x = x if x.ndim == 2 else np.stack([x, x], 1)
    t = T(size); n = len(x) + len(t); N = 1 << int(np.ceil(np.log2(n))); out = np.zeros((n, 2)); out[:len(x)] = x
    for c in range(2):
        h = svf(noise(size), dark * np.exp(-1.8 * t / size) + 300, 0.6, "low") * np.exp(-6.9 * t / size) * np.clip(t / early, 0, 1)
        h /= np.sqrt(np.sum(h ** 2))
        out[:, c] += wet * np.fft.irfft(np.fft.rfft(x[:, c], N) * np.fft.rfft(h, N), N)[:n]
    return out

def bell(hz, ring=0.9, bright=1.0):
    """The stone and the moon: glass, soft at the front."""
    t = T(ring * 3); out = np.zeros_like(t)
    for m, a, d in ((1, 1, 1), (2, 0.35, 0.6), (2.99, 0.16 * bright, 0.35), (4.21, 0.10 * bright, 0.2), (6.3, 0.05 * bright, 0.1)):
        for off in (-0.0009, 0.0009): out += 0.5 * a * np.sin(TAU * hz * m * (1 + off) * t) * np.exp(-t / (ring * d * 0.6))
    return out * np.clip(t / 0.003, 0, 1)

def koto(hz, ring=1.0, bright=0.5):
    """A plucked string (Karplus-Strong), for buttons and the record."""
    n = int(ring * 2 * SR); p = SR / hz - 0.5; L = int(p); frac = p - L
    y = np.zeros(n); burst = svf(rng.uniform(-1, 1, L + 2), 1200 + 7000 * bright, 0.6, "low"); y[:L + 2] = burst - burst.mean()
    keep = 0.001 ** (1 / (hz * ring * 1.6)); y = y.tolist()
    for i in range(L + 2, n):
        a = y[i - L] * (1 - frac) + y[i - L - 1] * frac; b = y[i - L - 1] * (1 - frac) + y[i - L - 2] * frac if i > L + 2 else a
        y[i] += keep * 0.5 * (a + b)
    y = np.array(y); return y * np.exp(-T(ring * 2)[:n] / ring * 1.5)

def wood(hz, hard=1.0, ring=1.0):
    """A knock on a thick living branch: a few dull tones that stop at once."""
    t = T(0.35); out = np.zeros_like(t)
    for m, a, d in ((1, 1, 0.055), (2.27, 0.6, 0.032), (3.9, 0.35 * hard, 0.018), (6.1, 0.22 * hard, 0.010)):
        out += a * np.sin(TAU * hz * m * t + m) * np.exp(-t / (d * ring))
    click = svf(noise(0.35), 2400, 0.8) * np.exp(-t / 0.004)
    return (out + 0.5 * hard * click) * np.clip(t / 0.0012, 0, 1)

def thump(f0, f1, s=0.3, fall=0.07):
    t = T(s); return np.sin(phase(f1 + (f0 - f1) * np.exp(-t / 0.03))) * np.exp(-t / fall) * np.clip(t / 0.003, 0, 1)

def petals(s, count, hz=4200, fall=0.35):
    """Many tiny touches of petals, thick at first and then thinning out."""
    out = np.zeros(int((s + 0.06) * SR))
    for _ in range(count):
        at = min(rng.exponential(s * fall), s * 0.95); d = rng.uniform(0.006, 0.028); g = noise(d) * np.hanning(int(d * SR)) * rng.uniform(0.2, 1) * np.exp(-at / s)
        i = int(at * SR); out[i:i + len(g)] += g
    return svf(svf(out, hz, 0.6), 1500, 0.7, "high")

def air(s, peak, hz, q=1.1, power=2.0): return svf(noise(s), hz, q) * hump(s, peak, power)

def throat(hz, rough=0.0, breath=0.05, formants=((420, 5, 1), (900, 6, 0.6), (2300, 5, 0.2)), tilt=1.2):
    """A wolf's voice: a buzzing throat behind a mouth. `rough` turns a call into a growl."""
    n = len(hz); wobble = svf(rng.standard_normal(n), 14, 0.7, "low") * 6; hz = hz * (1 + 0.012 * wobble * (1 + 7 * rough))
    ph = phase(hz); src = np.zeros(n)
    for h in range(1, 40):
        src += np.where(hz * h < 9000, np.sin(h * ph + 0.3 * h * h), 0) / h ** tilt
    if rough:
        flap = phase(np.full(n, 27.0) * (1 + 0.15 * wobble)); src *= 1 - rough * 0.75 * (0.5 + 0.5 * np.sin(flap)) ** 1.5
    src += breath * rng.standard_normal(n) * (1 + (np.sin(ph) if rough else 0))
    return sum(a * svf(src, f, q) for f, q, a in formants)


# ---- Ten-chan --------------------------------------------------------------------------------------------------
@sound("jump", -23)
def _():
    a = air(0.34, 0.07, glide(0.34, (0, 480), (0.16, 1500), (0.34, 800)))
    cloth = svf(noise(0.34), 2600, 0.8) * hump(0.34, 0.05) * (0.5 + 0.5 * np.sin(TAU * 31 * T(0.34))) ** 2
    hop = np.sin(phase(glide(0.2, (0, D4), (0.12, A4), (0.2, A4)))) * hump(0.2, 0.03)
    return room(mix((0, 1, a), (0, 0.35, cloth), (0, 0.16, hop)), 0.5, 0.15)

@sound("flip", -22)
def _():
    s = 0.5; spin = 0.25 + 0.75 * np.sin(np.pi * np.clip(T(s) / 0.46, 0, 1) * 2) ** 2
    a = air(s, 0.16, glide(s, (0, 700), (0.25, 2400), (s, 1300)), 1.4) * spin
    return room(mix((0, 1, a), (0, 0.16, np.sin(phase(glide(0.3, (0, A4), (0.2, 2 * D4), (0.3, 2 * D4)))) * hump(0.3, 0.08))), 0.7, 0.2)

def landing(hz, seed):
    return room(mix((0, 0.75, wood(hz)), (0, 0.6, thump(150, 75)), (0.015, 0.9, petals(0.4, 60))), 0.5, 0.14)
for k, hz in enumerate((172, 190, 158), 1):
    sound(f"land-branch-{k}", -24)(lambda hz=hz, k=k: landing(hz, k))

@sound("land-grass", -24)
def _():
    grass = svf(noise(0.3), 2600, 0.6) * np.exp(-T(0.3) / 0.05) * np.clip(T(0.3) / 0.006, 0, 1)
    return room(mix((0, 1, thump(130, 60)), (0, 0.5, grass), (0.02, 0.8, petals(0.4, 70, 3300))), 0.4, 0.08)

for k, hz in enumerate((265, 290, 248), 1):
    sound(f"step-branch-{k}", -29)(lambda hz=hz: room(mix((0, 0.7, wood(hz, 0.5, 0.6)), (0, 0.3, thump(170, 110, 0.15, 0.03)), (0.01, 0.35, petals(0.12, 14))), 0.3, 0.08))
for k, hz in enumerate((2300, 2700, 2050), 1):
    sound(f"step-grass-{k}", -30)(lambda hz=hz: mix((0, 0.45, thump(120, 75, 0.15, 0.03)), (0, 0.6, air(0.13, 0.025, hz, 0.7)), (0.03, 0.7, petals(0.1, 12, 3600))))

# ---- the stone and the jump to the top -------------------------------------------------------------------------
@sound("stone-1", -21)
def _(): return room(mix((0, 1, bell(587.3, 0.55))), 1.0, 0.25)
@sound("stone-2", -20)
def _(): return room(mix((0, 1, bell(740, 0.6)), (0, 0.3, bell(587.3, 0.5))), 1.0, 0.25)
@sound("stone-3-full", -18)
def _():
    return room(mix((0, 0.9, bell(880, 0.5)), (0.07, 0.9, bell(1174.7, 0.6)), (0.07, 0.4, bell(587.3, 0.5)), (0.14, 0.5, bell(1480, 0.5), 0.4), (0.21, 0.35, bell(1760, 0.45), -0.4),
                    (0, 0.35, air(0.8, 0.2, glide(0.8, (0, 2000), (0.8, 7000)), 2))), 1.0, 0.3)

@sound("not-yet", -22)
def _(): return mix((0, 0.8, wood(233, 0.3, 0.7)), (0.07, 0.6, wood(208, 0.2, 0.7)))

@sound("leap-to-top", -20)
def _():
    s = 1.7; rush = air(s, 0.55, glide(s, (0, 300), (0.7, 2200), (s, 900)), 0.9, 1.6)
    body = np.sin(phase(glide(0.5, (0, 90), (0.25, 190), (0.5, 220)))) * hump(0.5, 0.06)
    notes = [293.7, 370, 440, 587.3, 740, 880, 1174.7, 1480, 1760]
    run = [(0.04 + i * 0.085, 0.24 + 0.02 * i, bell(hz, 0.3 + i * 0.02), (-1) ** i * 0.45) for i, hz in enumerate(notes)]
    return room(mix((0, 1, rush), (0, 0.55, body), *run), 1.0, 0.3)

# ---- catching the moon -----------------------------------------------------------------------------------------
@sound("circle-closing", -24)
def _():
    s = 3.0; hz = glide(s, (0, D4), (s, 2 * D4)); t = T(s)
    beat = 0.6 + 0.4 * np.sin(phase(curve(s, (0, 2), (s, 9))))
    hum = (np.sin(phase(hz)) + 0.4 * np.sin(phase(hz * 1.5)) + 0.25 * np.sin(phase(hz * 2.003))) * beat * np.clip(t / 0.5, 0, 1) * (0.35 + 0.65 * t / s) * np.clip((s - t) / 0.03, 0, 1)
    return room(mix((0, 0.6, hum)), 1.0, 0.3)

@sound("miss", -22)
def _():
    fall = np.sin(phase(glide(0.5, (0, B4), (0.1, B4), (0.5, D4)))) * hump(0.5, 0.05, 1.5)
    return room(mix((0, 0.6, koto(B4, 0.3, 0.2)), (0, 0.5, fall), (0.13, 0.6, koto(E4, 0.4, 0.2))), 0.8, 0.22)

@sound("moon-slipped-away", -21)
def _():
    down = [(i * 0.16, 0.6 - i * 0.06, bell(hz, 0.7, 0.5)) for i, hz in enumerate((740, 659.3, 493.9, 440))]
    return room(mix(*down, (0.1, 0.3, air(1.2, 0.3, glide(1.2, (0, 1800), (1.2, 300)), 1.2))), 1.8, 0.4)

# ---- wolves ----------------------------------------------------------------------------------------------------
@sound("wolf-warning", -17)
def _():
    # A wolf lines up for 0.95 s. Until 0.5 s it still follows her, so the high call that says "now" comes there.
    s = 0.97; hz = glide(s, (0, 82), (0.6, 98), (s, 128))
    g = throat(hz, 0.9, 0.35, ((380, 4, 1), (950, 5, 1.1), (1900, 4, 0.9), (3200, 4, 0.5)), 0.8) * curve(s, (0, 0), (0.06, 0.5), (0.5, 0.7), (0.9, 1), (s, 0))
    sting = (np.sin(phase(glide(0.5, (0, 311), (0.5, 311)))) + np.sin(phase(glide(0.5, (0, 440), (0.5, 440))))) * np.exp(-T(0.5) / 0.14) * np.clip(T(0.5) / 0.004, 0, 1)
    return room(mix((0, 1, np.tanh(1.6 * g)), (0.5, 0.45, sting)), 0.5, 0.14)

@sound("wolf-dive", -18)
def _():
    s = 0.85; rush = air(s, 0.56, glide(s, (0, 500), (0.52, 2400), (0.66, 700), (s, 300)), 0.9, 2.2)
    low = np.sin(phase(glide(s, (0, 170), (0.52, 210), (0.7, 95), (s, 70)))) * hump(s, 0.56)
    snarl = throat(glide(0.5, (0, 150), (0.5, 210)), 0.8, 0.4, ((500, 4, 1), (1300, 4, 1), (2600, 4, 0.6)), 0.8) * hump(0.5, 0.4)
    return room(mix((0, 1, rush), (0, 0.5, low), (0.1, 0.22, snarl)), 0.6, 0.15)

@sound("wolves-are-back", -21)
def _():
    g = throat(glide(1.3, (0, 74), (0.6, 92), (1.3, 70)), 0.8, 0.25, ((360, 4, 1), (800, 4, 0.8), (1500, 4, 0.4)), 0.9) * hump(1.3, 0.5)
    return room(g, 1.8, 0.9, 1800, 0.04)

def jaws(): return svf(noise(0.12), 1900, 1.2) * np.exp(-T(0.12) / 0.006) + 0.8 * wood(620, 1, 0.5)[:int(0.12 * SR)]
@sound("dodge", -22)
def _(): return room(mix((0, 0.9, jaws()), (0.0, 1, air(0.45, 0.06, glide(0.45, (0, 2200), (0.45, 400)), 1)), (0.08, 0.25, koto(A4, 0.4))), 0.6, 0.18)

@sound("dodge-last-moment", -18)
def _():
    s = 1.1; slow = np.sin(phase(glide(s, (0, 260), (0.35, 62), (0.6, 62), (s, 140)))) * hump(s, 0.12, 1.2)
    beat = mix((0, 1, thump(95, 50, 0.3, 0.08)), (0.2, 0.7, thump(85, 48, 0.3, 0.08)))
    return room(mix((0, 1.0, jaws()), (0, 1.1, air(0.9, 0.08, glide(0.9, (0, 2600), (0.4, 350), (0.9, 900)), 1)), (0, 0.5, slow), (0.15, 0.5, beat),
                    (0.5, 0.35, bell(880, 0.6)), (0.57, 0.35, bell(1174.7, 0.7)), (0.64, 0.3, bell(1760, 0.7))), 1.3, 0.28)

@sound("necklace-stolen", -15)
def _():
    snap = svf(noise(0.1), 3200, 0.9) * np.exp(-T(0.1) / 0.007)
    beads = [(0.12 + i * 0.055 + rng.uniform(0, 0.03) + 0.004 * i * i, 0.20 * 0.9 ** i, bell(rng.choice([2349, 2794, 3136, 3520, 2637]), 0.1, 0.4), rng.uniform(-0.7, 0.7)) for i in range(12)]
    boom = np.sin(phase(glide(1.6, (0, 130), (0.3, 62), (1.6, 42)))) * np.exp(-T(1.6) / 0.45)
    bite = throat(glide(0.7, (0, 190), (0.15, 230), (0.7, 110)), 0.85, 0.5, ((550, 4, 1), (1300, 4, 1.1), (2600, 4, 0.7)), 0.8) * hump(0.7, 0.1)
    sad = [(0.55 + i * 0.22, 0.34, bell(hz, 1.0, 0.4)) for i, hz in enumerate((587.3, 466.2, 349.2, 293.7))]
    return room(mix((0, 1.6, snap), (0, 0.9, boom), (0.02, 0.55, np.tanh(1.5 * bite)), *beads, *sad), 2.2, 0.35)

MOUTH = ((480, 3, 1), (950, 4, 0.5), (2500, 4, 0.10))
def call(s, *points, shake=0.012):
    t = T(s); hz = glide(s, *points) * (1 + shake * np.sin(TAU * 5.1 * t) * np.clip((t - 0.7) / 0.8, 0, 1))
    return throat(hz, 0, 0.05, MOUTH, 1.9) * np.clip(t / 0.22, 0, 1) ** 1.3 * np.clip((s - t) / 0.7, 0, 1) ** 1.4
CALLS = {
    1: lambda: call(3.4, (0, 250), (0.45, A4), (2.2, A4 * 0.99), (3.4, Fs4 * 0.9)),
    2: lambda: call(3.9, (0, 300), (0.35, 2 * D4 * 0.97), (0.6, 2 * D4), (1.5, 2 * D4 * 0.985), (1.75, A4), (2.9, A4 * 0.98), (3.9, E4)),
    3: lambda: call(3.0, (0, 190), (0.6, D4), (2.0, D4 * 1.01), (3.0, 220)),
}
for k in CALLS: sound(f"howl-{k}", -23)(lambda k=k: room(CALLS[k](), 3.2, 0.75, 2600, 0.05))
@sound("howl-pack", -20)
def _(): return room(mix((0, 1, CALLS[1](), -0.3), (0.9, 0.8, CALLS[3](), 0.6), (1.7, 0.75, CALLS[2](), 0.2), (3.1, 0.55, CALLS[1](), 0.8), (3.9, 0.5, CALLS[3](), -0.8)), 3.4, 0.8, 2600, 0.05)

# ---- wings, mirrors, record, buttons ---------------------------------------------------------------------------
def flap(s=0.34, hz=520): return air(s, s * 0.35, glide(s, (0, hz), (s * 0.4, hz * 1.9), (s, hz * 0.7)), 0.8) + 0.25 * np.sin(phase(glide(s, (0, 120), (s, 70)))) * hump(s, s * 0.3)
@sound("wings-open", -19)
def _():
    chord = [(0.1 + i * 0.07, 0.30, bell(hz, 1.5), (-1) ** i * 0.5) for i, hz in enumerate((293.7, 440, 587.3, 740, 880, 1318.5, 1760))]
    return room(mix((0, 0.5, air(0.6, 0.45, glide(0.6, (0, 900), (0.6, 4200)), 1)), (0.42, 1.1, flap(0.45, 480)), (0.86, 0.8, flap(0.42, 440)), (0.45, 0.5, petals(0.9, 130, 4800)), *chord), 2.2, 0.38)
@sound("wing-beat", -26)
def _(): return room(flap(), 0.5, 0.12)

@sound("mirror-about-to-sink", -23)
def _():
    s = 0.95; t = T(s); tremble = 0.5 + 0.5 * np.sin(phase(curve(s, (0, 9), (0.8, 17), (s, 17))))
    hz = glide(s, (0, 1318.5), (0.75, 1318.5), (s, 880))
    return room(mix((0, 1, (np.sin(phase(hz)) + 0.5 * np.sin(phase(hz * 1.498)) + 0.2 * np.sin(phase(hz * 2.76))) * tremble * hump(s, 0.5, 1))), 0.8, 0.25)

@sound("new-best", -18)
def _():
    run = [(i * 0.09, 0.75, koto(hz, 0.9, 0.7), (i - 4) / 8) for i, hz in enumerate((293.7, 370, 440, 493.9, 587.3, 740, 880))]
    top = [(0.72, 0.5, koto(hz, 1.6, 0.8)) for hz in (293.7, 440, 587.3, 740)] + [(0.72 + i * 0.06, 0.25, bell(hz, 1.1)) for i, hz in enumerate((1174.7, 1480, 1760))]
    return room(mix(*run, *top), 1.8, 0.3)

@sound("button", -21)
def _(): return room(mix((0, 0.9, koto(587.3, 0.35, 0.6)), (0, 0.4, wood(700, 0.6, 0.5)), (0.05, 0.6, koto(880, 0.4, 0.6))), 0.6, 0.18)
@sound("story-next", -27)
def _(): return room(mix((0, 0.8, air(0.16, 0.04, glide(0.16, (0, 2200), (0.16, 3800)), 0.8)), (0, 0.35, koto(440, 0.25, 0.3))), 0.4, 0.12)

# ---- the night, in a loop --------------------------------------------------------------------------------------
@sound("night-loop", -33)
def _():
    s = 16.0; n = int(s * SR); t = T(s); f = np.fft.rfftfreq(n, 1 / SR); out = np.zeros((n, 2))
    def band(lo, hi, slope):  # noise that goes round without a seam
        spec = np.fft.rfft(rng.standard_normal(n)) * (f > 20) * np.maximum(f, 20) ** slope / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4)
        x = np.fft.irfft(spec, n); return x / x.std()
    slow = lambda *k: 0.5 + 0.5 * sum(np.sin(TAU * m * t / s + p) for m, p in k) / len(k)
    gust, leaves = slow((1, 0), (2, 1.3), (5, 0.4)), slow((2, 2.0), (3, 0.3), (7, 1))
    for c in range(2): out[:, c] = band(150, 700, -0.5) * (0.35 + 0.65 * gust) + 0.28 * band(1800, 5000, -0.3) * leaves ** 2
    for at, hz, pan in ((1.2, 4150, -0.7), (5.6, 4420, 0.6), (9.1, 4150, -0.5), (12.7, 4300, 0.8)):  # a bell cricket, far off
        m = T(1.9); rings = np.sin(TAU * hz * m) * (0.5 + 0.5 * np.sin(TAU * 21 * m)) ** 2 * hump(1.9, 0.8, 1.2)
        out += np.roll(np.pad(mix((0, 0.16, rings, pan)), ((0, n - len(m)), (0, 0))), int(at * SR), 0)
    return out


# ---- writing them out ------------------------------------------------------------------------------------------
def loudest(x):
    """How loud the loudest 60 ms sound to an ear, or on a phone, which hardly plays anything below 200 Hz."""
    m = x.mean(1); f = np.fft.rfftfreq(len(m), 1 / SR); m = np.fft.irfft(np.fft.rfft(m) / (1 + (220 / np.maximum(f, 1)) ** 4) ** 0.5, len(m))
    w = min(int(0.06 * SR), len(m)); e = np.convolve(m ** 2, np.ones(w) / w, "valid"); return 10 * np.log10(e.max() + 1e-12)

def main(words):
    global rng
    for i, (name, (level, make)) in enumerate(SOUNDS.items()):
        if words and not any(w in name for w in words): continue
        rng = np.random.default_rng(100 + i); x = np.asarray(make()); x = x if x.ndim == 2 else np.stack([x, x], 1); loop = name.endswith("loop")
        x = x - x.mean(0); x *= 10 ** ((level - loudest(x)) / 20); peak = np.abs(x).max(); top = 0.84
        if peak > top: x = np.where(np.abs(x) > top * 0.6, np.sign(x) * top * (0.6 + 0.4 * np.tanh((np.abs(x) / top - 0.6) / 0.4)), x)
        if not loop:
            last = np.nonzero(np.abs(x).max(1) > 10 ** (-66 / 20))[0][-1] + 1; x = x[:last]; k = min(int(0.03 * SR), len(x)); x[-k:] *= np.linspace(1, 0, k)[:, None]
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-", "-b:a", "128k", str(HERE / f"{name}.mp3")], input=x.astype("<f4").tobytes(), check=True)
        print(f"{name:22} {len(x) / SR:5.2f} s   loud {loudest(x):6.1f} dB   peak {20 * np.log10(np.abs(x).max()):6.1f} dB")

if __name__ == "__main__":
    main(sys.argv[1:])
