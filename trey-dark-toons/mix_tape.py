"""Mix public/tape_narration.mp3 + tense 1979 NORAD computer thriller underscore + alarm/jet/tape/sonar/boom SFX
into public/tape_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 46.57
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 35 + 78 * np.exp(-t / 0.07)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.44)
    punch = np.random.default_rng(601).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur=0.48):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(603).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(77 if hi else 78).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_klaxon(dur=0.58):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 540 + 190 * np.sin(2 * np.pi * 4.2 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    return sig * env * 0.20

def syn_jet(dur=2.6):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(607).standard_normal(d)
    low = np.convolve(n, np.ones(140) / 140, mode="same") * 5.2
    mid = np.convolve(n, np.ones(20) / 20, mode="same") * 1.4
    env = np.sin(np.pi * t / dur) ** 1.1
    return (low * 0.72 + mid * 0.38) * env * 0.32

def syn_tape_whir(dur=1.9):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 240 + 180 * (t / dur) + 12 * np.sin(2 * np.pi * 12 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.28 + np.sin(4 * np.pi * np.cumsum(f) / SR) * 0.14
    n = np.convolve(np.random.default_rng(611).standard_normal(d), np.ones(14) / 14, mode="same") * 0.8
    env = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.22)
    return (sig + n * 0.18) * env * 0.32

def syn_radar_clear(dur=0.65):
    d = int(dur * SR); t = np.arange(d) / SR
    return (np.sin(2 * np.pi * 1120 * t) + 0.15 * np.sin(2 * np.pi * 2240 * t)) * np.exp(-t / 0.22) * 0.26

def main():
    voice = load_mono(PROJ / "public" / "tape_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Cold War bunker thriller underscore (B minor / G / Em / F#)
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (30.87, 61.74, 92.50, 123.47),   # Bm
        (24.50, 49.00, 73.42, 98.00),    # G
        (20.60, 41.20, 61.74, 82.41),    # Em
        (23.12, 46.25, 69.30, 92.50),    # F#
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.6 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    pulse = np.sin(2 * np.pi * 60 * (t % 0.48)) * np.exp(-(t % 0.48) / 0.045) * 0.25
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "klaxon": syn_klaxon(),
        "jet": syn_jet(),
        "tape": syn_tape_whir(),
        "clear": syn_radar_clear(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast cuts
    for cut in [2.32, 5.60, 7.42, 12.50, 17.86, 24.40, 26.76, 30.10, 37.88, 42.42]:
        events.append(("wh", cut - 0.24, -9.2))
    # Sub booms on hook, date stamp, flashing red, 6 minutes stamp, no attack stamp, epilogue
    for bt in [0.02, 5.80, 11.50, 27.76, 37.26, 42.44]:
        events.append(("boom", bt, -7.8))
    # NORAD sirens
    events.append(("klaxon", 11.55, -12.0))
    events.append(("klaxon", 17.88, -11.5))
    events.append(("klaxon", 18.60, -12.5))
    # Doomsday plane roaring off runway
    events.append(("jet", 22.12, -10.0))
    # Live radar check clear pings
    events.append(("clear", 33.30, -11.0))
    events.append(("clear", 35.58, -10.5))
    # Reel-to-reel tape deck whirring
    events.append(("tape", 38.76, -10.5))
    # Map pins
    for mp in [12.70, 13.70, 14.20]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.8))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.16, 5.70, 7.60, 18.04, 24.58, 26.94, 30.28, 38.06]:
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

    out_wav = PROJ / "public" / "tape_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
