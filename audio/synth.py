"""Build audio/soundtrack.wav from recorded samples and SoundFont instruments (needs fluidsynth + FluidR3_GM.sf2).

python audio/synth.py            uses build/events.json written by tools/render.py
"""
import json
import os
import subprocess

import mido
import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FONT = os.environ.get("SOUNDFONT", "/usr/share/sounds/sf2/FluidR3_GM.sf2")
SR = 48000
rng = np.random.default_rng(7)
ev = json.load(open(f"{ROOT}/build/events.json"))
LEN = ev["duration"]
N = int(LEN * SR)
T = np.arange(N) / SR


def filt(x, f, kind="low", order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output="sos"), x, axis=0)


# ---------- recorded samples ----------
cache = {}


def smp(name, pitch=1.0, cut=None):
    if name not in cache:
        x, sr = sf.read(f"{ROOT}/audio/samples/{name}.wav")
        x = x if x.ndim == 1 else x.mean(1)
        cache[name] = resample_poly(x, 160, 147) if sr == 44100 else x
    x = cache[name]
    if pitch != 1:
        x = np.interp(np.arange(0, len(x) - 1, pitch), np.arange(len(x)), x)
    if cut:
        x = x[: int(cut * SR)].copy()
        n = min(len(x), int(0.03 * SR))
        x[-n:] *= np.linspace(1, 0, n)
    return x


drums, fx, wet = (np.zeros((N, 2)) for _ in range(3))


def put(bus, t, x, g=1.0, pan=0.0, send=0.0):
    i = max(0, int(t * SR))
    x = x[: max(0, N - i)]
    st = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * g * 1.41
    bus[i:i + len(x)] += st
    wet[i:i + len(x)] += st * send


def swell(end, d, g, send=0.3):
    """Reversed crash that lands exactly on `end`."""
    x = smp("crash", 0.8)[: int(d * SR)][::-1] * np.linspace(0, 1, int(d * SR)) ** 1.5
    put(fx, end - d, filt(x, 6500), g, 0, send)


# ---------- instruments ----------
def play(program, notes, gain=0.6):
    """notes: (start, length, midi note, velocity)"""
    mid = mido.MidiFile(ticks_per_beat=480)
    tr = mido.MidiTrack()
    mid.tracks.append(tr)
    tr.append(mido.MetaMessage("set_tempo", tempo=500000))
    tr.append(mido.Message("program_change", program=program))
    msgs = []
    for s, d, n, v in notes:
        s = max(0, s + rng.uniform(-0.004, 0.004))
        msgs += [(s, 1, n, int(np.clip(v + rng.integers(-5, 6), 1, 127))), (s + d, 0, n, 0)]
    last = 0
    for s, on, n, v in sorted(msgs):
        tick = round(s * 960)
        tr.append(mido.Message("note_on" if on else "note_off", note=n, velocity=v, time=tick - last))
        last = tick
    mid.save("/tmp/part.mid")
    subprocess.run(["fluidsynth", "-ni", "-q", "-g", str(gain), "-r", str(SR), "-o", "synth.reverb.active=0", "-o", "synth.chorus.active=0",
                    "-F", "/tmp/part.wav", FONT, "/tmp/part.mid"], check=True, stdout=subprocess.DEVNULL)
    x, _ = sf.read("/tmp/part.wav")
    out = np.zeros((N, 2))
    out[: min(N, len(x))] = x[:N]
    peak = np.abs(out).max()
    return out / peak if peak else out


RHODES, MARIMBA, PIANO, BASS, STRINGS, PIZZ, HARP = 4, 12, 0, 33, 48, 45, 46
# Fmaj9 | G6/9 | Em7 | Am9, one chord per 2 s bar
CHORDS = [(41, [57, 60, 64, 67]), (43, [59, 62, 64, 69]), (40, [59, 62, 67, 71]), (45, [60, 64, 67, 71])]
at = lambda t: CHORDS[int(t // 2) % 4]
full = lambda t: 8.5 <= t < 11.49 or 12.5 <= t < 19.49
soft = lambda t: 6 <= t < 8.49

rh, mar, bass, strg, pizz, pno, harp = ([] for _ in range(7))
for t, n in zip(ev["words"], (64, 67, 69, 71, 72, 76)):
    mar.append((t, 0.4, n, 78))
    rh.append((t, 1.2, n - 12, 52))
for bar in range(1, 10):
    a = bar * 2.0
    root, ch = CHORDS[bar % 4]
    if a < 6:
        rh += [(a, 1.9, n, 50) for n in ch]
        rh += [(a + 1.25, 0.6, n, 38) for n in ch[1:]]
    else:
        for off, d, v in ((0, 0.42, 72), (0.75, 0.2, 60), (1.25, 0.2, 66), (1.625, 0.3, 58)):
            if full(a + off) or soft(a + off):
                rh += [(a + off, d, n, v if full(a + off) else v - 16) for n in ch]
    for off, d, n, v in ((0, 0.3, 0, 100), (0.375, 0.12, 0, 78), (0.75, 0.22, 7, 88), (1.0, 0.2, 0, 96), (1.375, 0.12, 12, 80), (1.625, 0.3, 7, 86)):
        if full(a + off) or soft(a + off):
            bass.append((a + off, d, root - 12 + n if root - 12 + n >= 28 else root + n, v))
    arp = [ch[0] + 12, ch[2] + 12, ch[1] + 12, ch[3] + 12, ch[2] + 12, ch[0] + 24, ch[3] + 12, ch[1] + 12]
    for q in range(8):
        if 12.5 <= a + q * 0.25 < 19.4:
            pizz.append((a + q * 0.25, 0.2, arp[q], 82 if q % 2 == 0 else 62))
    if a >= 12:
        strg += [(max(a, 12.5), 2.0 if a >= 14 else 1.5, n + 12, 62) for n in ch[1:]]
strg += [(11.5, 1.0, n, 55) for n in (60, 64, 69)]
harp += [(11.5 + i * 0.055, 1.0, n, 60 + i) for i, n in enumerate((57, 60, 64, 67, 69, 72, 76, 79, 81, 84, 88, 91))]
# finale: big chord, one note per word, answer on the falling letter
pno += [(20.0, 3.5, n, 92) for n in (29, 41, 53, 60, 64)]
pno += [(t, 2.0, n, 84) for t, n in zip(ev["title"], (72, 74, 76, 79))]
pno += [(ev["drop"], 2.6, n, v) for n, v in ((36, 90), (48, 84), (64, 78), (67, 78), (74, 80), (84, 96))]
strg += [(20.0, 2.3, n, 70) for n in (53, 60, 64, 69)] + [(ev["drop"], 2.2, n, 74) for n in (48, 55, 64, 67, 74)]
mar += [(ev["drop"], 0.5, 96, 88), (ev["drop"] + 0.125, 0.5, 91, 60)]

GAINS = {"rh": 0.34, "mar": 0.2, "bass": 0.34, "strg": 0.15, "pizz": 0.13, "pno": 0.42, "harp": 0.2}
SENDS = {"rh": 0.16, "mar": 0.3, "bass": 0.0, "strg": 0.35, "pizz": 0.3, "pno": 0.3, "harp": 0.45}
parts = {"rh": play(RHODES, rh), "mar": play(MARIMBA, mar), "bass": play(BASS, bass), "strg": play(STRINGS, strg),
         "pizz": play(PIZZ, pizz), "pno": play(PIANO, pno), "harp": play(HARP, harp)}
parts["bass"] = np.tanh(filt(parts["bass"], 1400) * 1.6) / 1.2
for k in ("rh", "strg", "pizz", "harp", "mar"):
    parts[k] = filt(parts[k], 170, "high")

# ---------- drums ----------
duck = np.ones(N)
for i in range(int(LEN * 8)):
    t = i / 8
    hv = lambda: rng.uniform(0.85, 1.1)
    if full(t):
        if i % 4 == 0:
            put(drums, t, smp("kick", 1, 0.45), 0.62)
            a, m = int(t * SR), int(0.22 * SR)
            duck[a:a + m] = np.minimum(duck[a:a + m], (0.5 + 0.5 * np.linspace(0, 1, m) ** 1.3)[: len(duck[a:a + m])])
        if i % 8 == 4:
            put(drums, t, smp("clap", 1, 0.3), 0.17, 0, 0.14)
            put(drums, t, smp("snap", 1, 0.3), 0.14, 0.15, 0.2)
        if i % 4 == 2:
            put(drums, t, smp("ohat", 1, 0.16), 0.13 * hv(), 0.12)
        put(drums, t + (0.012 if i % 2 else 0), smp("shaker", 1.05, 0.1), (0.09 if i % 2 == 0 else 0.055) * hv(), -0.25)
    elif soft(t) or 2.4 < t < 5.4:
        if i % 8 == 4:
            put(drums, t, smp("snap", 1, 0.35), 0.13, 0.1, 0.35)
        if soft(t):
            put(drums, t, smp("shaker", 1.05, 0.1), (0.06 if i % 2 == 0 else 0.035) * hv(), -0.25)
        if soft(t) and i % 8 in (0, 6):
            put(drums, t, filt(smp("kick", 1, 0.4), 900), 0.34)
for i, g in enumerate((0.07, 0.09, 0.12)):
    put(drums, 8.125 + i * 0.125, smp("clap", 1, 0.12), g)

# ---------- picture sync ----------
for i, (t, sp) in enumerate(zip(ev["keys"], ev["spaces"])):
    put(fx, t, filt(smp("click1", rng.uniform(0.85, 1.05)), 5200), 0.075 * rng.uniform(0.7, 1.1), rng.uniform(-0.2, 0.2), 0.05)
    put(fx, t, smp(f"impactWood_medium{i % 5}", 1.5 if sp else rng.uniform(1.9, 2.3), 0.05), 0.075 * rng.uniform(0.7, 1.1), rng.uniform(-0.2, 0.2), 0.05)
swell(2.0, 0.9, 0.12)
put(fx, 2.0, smp("impactSoft_heavy1"), 0.3, 0, 0.2)
put(fx, ev["send"], smp("select", 1, 0.5), 0.2, 0.15, 0.25)
put(fx, 5.95, smp("drop"), 0.22, 0, 0.3)
put(fx, 6.05, smp("impactSoft_heavy2"), 0.36, 0, 0.2)
for i in range(6):
    put(fx, 6.45 + i * 0.09, smp(f"impactWood_medium{i % 5}", 1.25 + 0.07 * i, 0.15), 0.12, -0.6 + 0.24 * i, 0.25)
swell(8.5, 1.0, 0.13)
MATERIAL = [("impactMining0", 1), ("impactWood_heavy1", 0.9), ("impactPlank_medium1", 1), ("impactGlass_medium0", 1.1), ("impactPlank_medium3", 0.85), ("impactMining2", 1.25)]
for i, (t, (name, p)) in enumerate(zip(ev["hits"], MATERIAL)):
    put(fx, t, smp(name, p), 0.42, [0, -0.25, 0.25, 0, 0.1, 0.3][i], 0.22)
    put(fx, t, smp(f"impactSoft_heavy{i % 5}"), 0.24, 0, 0.05)
put(fx, 9.5 + 0.66, smp("impactWood_medium2", 1.1), 0.0)
for i in range(5):
    put(fx, 11.5 + i * 0.05, smp(f"impactWood_medium{i}", 1.2 + 0.12 * i, 0.2), 0.14, -0.5 + 0.25 * i, 0.4)
swell(12.5, 0.9, 0.2)
for i, name in enumerate(("impactWood_heavy0", "impactPlank_medium4", "impactMining3", "impactSoft_heavy0")):
    put(fx, 12.5 + 0.006 * i, smp(name, 0.85), 0.32, [-0.3, 0.3, 0, 0][i], 0.35)
put(fx, 12.5, smp("crash"), 0.13, 0.1, 0.2)
for t, (name, p) in zip(ev["mats"], (("impactPlank_medium2", 1.1), ("impactMining1", 1.1), ("impactGlass_light3", 1), ("impactGlass_light1", 1.4))):
    put(fx, t, smp(name, p), 0.34, 0, 0.35)
swell(18.0, 0.8, 0.13)
for i, t in enumerate(ev["verbs"]):
    put(fx, t, smp(f"impactSoft_heavy{i}"), 0.34, 0, 0.15)
put(fx, 18.0, smp("crash"), 0.08, -0.1, 0.2)
swell(20.0, 1.0, 0.24, 0.5)
put(fx, 20.0, smp("boom"), 0.55)
put(fx, ev["drop"], smp("impactWood_heavy2", 1), 0.26, 0, 0.35)
put(fx, ev["drop"], smp("impactGlass_light2", 1.2), 0.12, 0.1, 0.6)

# ---------- mix ----------
music = np.zeros((N, 2))
for k, x in parts.items():
    y = x * GAINS[k]
    if k not in ("pno", "mar", "harp"):
        y = y * duck[:, None]
    music += y
    wet += y * SENDS[k]
n = int(2.4 * SR)
rev = np.zeros((N, 2))
for ch in range(2):
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR / 0.42)
    ir = filt(filt(ir, 280, "high"), 5200)
    ir[: int(0.018 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum())
    rev[:, ch] = np.fft.irfft(np.fft.rfft(wet[:, ch], N + n) * np.fft.rfft(ir, N + n), N + n)[:N]
mix = drums + fx + music + 0.75 * rev
mix = filt(mix, 28, "high")
mix *= np.clip((LEN - T) / 0.9, 0, 1)[:, None]
for b, name in ((drums, "drums"), (fx, "fx"), (music, "music"), (rev, "reverb")):
    print(name, "rms", round(20 * np.log10(b.std() + 1e-9), 1), "peak", round(float(np.abs(b).max()), 2))
sf.write("/tmp/mix.wav", mix / np.abs(mix).max() * 0.5, SR, subtype="FLOAT")
subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", "/tmp/mix.wav", "-af",
                "acompressor=threshold=0.18:ratio=2:attack=12:release=140:makeup=1.6,volume=4.5dB,alimiter=limit=0.89:attack=4:release=60:level=false",
                "-ar", str(SR), "-c:a", "pcm_s16le", f"{ROOT}/audio/soundtrack.wav"], check=True)
