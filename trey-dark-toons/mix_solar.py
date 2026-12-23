"""Mix public/solar_narration.mp3 + fiery 1967 Cold War solar suspense underscore + static/klaxon/jet/phone/flare SFX
into public/solar_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 54.47
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 36 + 78 * np.exp(-t / 0.068)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.42)
    punch = np.random.default_rng(101).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.52):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(103).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(27 if hi else 28).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_static(dur=2.4):
    d = int(dur * SR); t = np.arange(d) / SR
    rng = np.random.default_rng(107)
    n = rng.standard_normal(d)
    band = np.convolve(n, np.ones(10) / 10, mode="same") * 2.2
    mod = 0.65 + 0.35 * np.sin(2 * np.pi * 17 * t)
    env = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.22)
    return band * mod * env * 0.24

def syn_klaxon(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 540 + 180 * np.sin(2 * np.pi * 3.8 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    return sig * env * 0.20

def syn_jet(dur=2.5):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(109).standard_normal(d)
    low = np.convolve(noise, np.ones(140) / 140, mode="same") * 5.2
    mid = np.convolve(noise, np.ones(20) / 20, mode="same") * 1.4
    env = np.sin(np.pi * t / dur) ** 1.1
    return (low * 0.72 + mid * 0.38) * env * 0.32

def syn_phone_ring(dur=0.72):
    d = int(dur * SR); t = np.arange(d) / SR
    bell = np.sin(2 * np.pi * 1140 * t) * 0.45 + np.sin(2 * np.pi * 1520 * t) * 0.35
    pulse = 0.5 + 0.5 * np.sin(2 * np.pi * 18 * t)
    env = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.05)
    return bell * pulse * env * 0.24

def main():
    voice = load_mono(PROJ / "public" / "solar_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Dramatic solar-thriller underscore (A minor / F / Dm / E7) + driving pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (55.00, 110.00, 164.81, 220.00),  # Am
        (43.65, 87.31, 130.81, 174.61),   # F
        (36.71, 73.42, 110.00, 146.83),   # Dm
        (41.20, 82.41, 123.47, 155.56),   # E
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 5.0 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    pulse = np.sin(2 * np.pi * 58 * (t % 0.5)) * np.exp(-(t % 0.5) / 0.05) * 0.24
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "static": syn_static(),
        "klaxon": syn_klaxon(),
        "jet": syn_jet(),
        "ring": syn_phone_ring(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [2.22, 4.76, 6.88, 11.76, 16.32, 18.58, 24.04, 27.04, 31.68, 35.20, 39.70, 43.18, 46.24, 49.80]:
        events.append(("wh", cut - 0.26, -9.0))
    # Sub booms on hook, date stamp, blind, alarms, act of war, flare explosion, stopped launch, epilogue
    for bt in [0.02, 4.90, 11.00, 17.34, 26.34, 41.08, 48.88, 49.80]:
        events.append(("boom", bt, -7.8))
    # Deafening Arctic radio static
    events.append(("static", 13.66, -11.5))
    events.append(("static", 44.06, -12.5))
    # NORAD alarm klaxons
    events.append(("klaxon", 17.36, -12.0))
    events.append(("klaxon", 22.82, -12.5))
    # Nuclear bomber jet roar on runway
    events.append(("jet", 31.68, -10.5))
    # Frantic phone ring calling NORAD
    events.append(("ring", 46.60, -9.5))
    events.append(("click", 48.88, -9.0))
    # Map pins
    for mp in [11.76, 13.32, 32.04, 34.36]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.5))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.22, 5.00, 11.95, 16.55, 24.25, 27.30, 35.40, 39.95, 46.45]:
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

    out_wav = PROJ / "public" / "solar_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
