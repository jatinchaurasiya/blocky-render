"""Mix public/rust_narration.mp3 + upbeat tense Cold War caper underscore + prop plane/MiG jet/radar/alarm/stamp SFX
into public/rust_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 45.87
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.35):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 36 + 78 * np.exp(-t / 0.068)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.42)
    punch = np.random.default_rng(301).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.64

def syn_whoosh(dur=0.48):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(303).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1440
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(47 if hi else 48).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_prop(dur=2.8):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 84 + 6 * np.sin(2 * np.pi * 1.2 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    buzz = np.sin(ph) * 0.45 + np.sin(2 * ph) * 0.25 + np.sin(3 * ph) * 0.14
    chop = 0.6 + 0.4 * np.sin(2 * np.pi * 24 * t)
    env = np.minimum(1, t / 0.22) * np.minimum(1, (dur - t) / 0.35)
    return buzz * chop * env * 0.26

def syn_jet_pass(dur=2.2):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(307).standard_normal(d)
    low = np.convolve(n, np.ones(130) / 130, mode="same") * 5.0
    hi = np.convolve(n, np.ones(16) / 16, mode="same") * 1.6
    env = np.sin(np.pi * t / dur) ** 1.15
    return (low * 0.65 + hi * 0.45) * env * 0.34

def syn_radar_ping(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    return (np.sin(2 * np.pi * 1480 * t) + 0.2 * np.sin(2 * np.pi * 2960 * t)) * np.exp(-t / 0.16) * 0.28

def syn_klaxon(dur=0.45):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 560 + 160 * np.sin(2 * np.pi * 4.2 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.05)
    return sig * env * 0.19

def syn_touchdown(dur=0.65):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(311).standard_normal(d)
    screech = np.sin(2 * np.pi * 1150 * t) * np.exp(-t / 0.09) * 0.28
    thump = np.sin(2 * np.pi * 55 * t) * np.exp(-t / 0.14) * 0.55
    chirp = np.convolve(n, np.ones(8) / 8, mode="same") * np.exp(-t / 0.06) * 0.35
    return (screech + thump + chirp) * 0.52

def main():
    voice = load_mono(PROJ / "public" / "rust_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Driving Cold War caper underscore (D minor / Bb / Gm / A)
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (36.71, 73.42, 110.00, 146.83),  # Dm
        (29.14, 58.27, 87.31, 116.54),   # Bb
        (24.50, 49.00, 73.42, 98.00),    # G
        (27.50, 55.00, 82.41, 110.00),   # A
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.4 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t + 0.25))
    pulse = np.sin(2 * np.pi * 62 * (t % 0.44)) * np.exp(-(t % 0.44) / 0.045) * 0.26
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "prop": syn_prop(),
        "jet": syn_jet_pass(),
        "radar": syn_radar_ping(),
        "klaxon": syn_klaxon(),
        "land": syn_touchdown(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast cuts
    for cut in [3.28, 6.70, 8.58, 12.20, 16.50, 18.84, 23.34, 25.74, 30.24, 35.14, 38.06, 41.78]:
        events.append(("wh", cut - 0.24, -9.2))
    # Sub booms on hook, date stamp, border breach, hold-fire stamp, landing, fired stamp, epilogue
    for bt in [0.02, 6.92, 13.08, 24.94, 39.32, 41.80]:
        events.append(("boom", bt, -7.8))
    # Small prop plane buzz in Helsinki + flying
    events.append(("prop", 8.85, -11.5))
    events.append(("prop", 26.20, -12.5))
    # Soviet radar pings + alarm klaxon
    events.append(("radar", 16.84, -10.5))
    events.append(("radar", 17.66, -11.0))
    events.append(("klaxon", 17.88, -12.5))
    # MiG-23 fighter jet roar beside wings
    events.append(("jet", 19.36, -9.5))
    # Tire chirp touchdown on bridge
    events.append(("land", 32.90, -8.5))
    # Map pins
    for mp in [12.38, 13.45, 14.20, 25.92, 27.59]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.8))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.16, 6.80, 8.76, 16.68, 19.04, 23.52, 30.42, 35.32, 38.26]:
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

    out_wav = PROJ / "public" / "rust_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
