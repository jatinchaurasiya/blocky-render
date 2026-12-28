"""Mix public/damascus_narration.mp3 + tense underground silo underscore + socket clang/hiss/alarm/massive blast SFX
into public/damascus_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 44.87
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 34 + 78 * np.exp(-t / 0.07)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.44)
    punch = np.random.default_rng(501).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur=0.48):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(503).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(67 if hi else 68).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_metal_clang(dur=0.65):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(507).standard_normal(d)
    hit = n * np.exp(-t / 0.012) * 0.52
    ring = (np.sin(2 * np.pi * 680 * t) * 0.45 + np.sin(2 * np.pi * 1290 * t) * 0.32 + np.sin(2 * np.pi * 2140 * t) * 0.2) * np.exp(-t / 0.19)
    return (hit + ring) * 0.56

def syn_hiss(dur=2.6):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(509).standard_normal(d)
    band = np.convolve(n, np.ones(12) / 12, mode="same") * 2.0
    env = np.minimum(1, t / 0.16) * np.minimum(1, (dur - t) / 0.32)
    return band * env * 0.24

def syn_klaxon(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 520 + 180 * np.sin(2 * np.pi * 4.0 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    return sig * env * 0.20

def syn_mega_blast(dur=2.4):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(511).standard_normal(d)
    crack = n * np.exp(-t / 0.05) * 0.8
    roar = np.convolve(n, np.ones(180) / 180, mode="same") * np.exp(-t / 0.78) * 5.2
    sub = np.sin(2 * np.pi * np.cumsum(28 + 75 * np.exp(-t / 0.09)) / SR) * np.exp(-t / 0.65) * 0.7
    return (crack + roar * 0.55 + sub) * 0.62

def main():
    voice = load_mono(PROJ / "public" / "damascus_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Deep industrial silo underscore (C# minor / A / F#m / G#)
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (34.65, 69.30, 103.83, 138.59),  # C#m
        (27.50, 55.00, 82.41, 110.00),   # A
        (23.12, 46.25, 69.30, 92.50),    # F#m
        (25.96, 51.91, 77.78, 103.83),   # G#
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.7
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    pulse = np.sin(2 * np.pi * 54 * (t % 0.55)) * np.exp(-(t % 0.55) / 0.05) * 0.24
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "clang": syn_metal_clang(),
        "hiss": syn_hiss(),
        "klaxon": syn_klaxon(),
        "blast": syn_mega_blast(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast cuts
    for cut in [3.06, 6.88, 8.86, 14.98, 22.02, 24.88, 28.98, 37.72, 39.98]:
        events.append(("wh", cut - 0.24, -9.2))
    # Sub booms on hook, date stamp, locks held, epilogue
    for bt in [0.02, 7.08, 39.36, 40.00]:
        events.append(("boom", bt, -7.8))
    # Socket clang puncturing fuel tank!
    events.append(("clang", 18.84, -10.5))
    events.append(("clang", 20.40, -7.8))
    # Toxic rocket fuel hissing across silo floor
    events.append(("hiss", 22.04, -11.0))
    # Silo evacuation alarms
    events.append(("klaxon", 25.00, -12.0))
    events.append(("klaxon", 26.80, -12.5))
    # Massive 3 AM explosion!
    events.append(("blast", 30.56, -7.2))
    # Map pins
    for mp in [9.10, 9.86, 10.42]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.8))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.16, 6.98, 15.16, 22.20, 25.06, 29.16, 37.90]:
        for k in range(5):
            events.append(("tock" if k % 2 else "tick", t0 + k * 0.075, -14.0))

    sfx = np.zeros(N, np.float32)
    for kind, at_s, db in events:
        i0 = max(0, int(at_s * SR))
        if i0 >= N:
            continue
        w = clips[kind] * (10 ** (db / 20.0))
        w = w[:N - i0]
        sfx[i0:i0 + len(w)] += w

    sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))
    if sfx_peak_db > voice_peak_db - 7.5:
        sfx *= 10 ** ((voice_peak_db - 8.0 - sfx_peak_db) / 20.0)
        sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))

    mix = voice + bed + sfx
    peak = float(np.abs(mix).max())
    if peak > 0.89:
        mix *= 0.89 / peak

    out_wav = PROJ / "public" / "damascus_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
