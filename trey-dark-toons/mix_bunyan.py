"""Mix public/bunyan_narration.mp3 + dark Cold War military tension underscore + helicopter/jet/chainsaw/axe/stamp SFX
into public/bunyan_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 50.63
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 36 + 76 * np.exp(-t / 0.068)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.42)
    punch = np.random.default_rng(59).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.52):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(61).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(17 if hi else 18).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_chop(dur=0.22):
    d = int(dur * SR); t = np.arange(d) / SR
    thud = np.sin(2 * np.pi * (120 * np.exp(-t / 0.04) + 52) * t) * np.exp(-t / 0.055)
    crack = np.random.default_rng(67).standard_normal(d) * np.exp(-t / 0.015) * 0.4
    return (thud * 0.8 + crack) * 0.6

def syn_heli(dur=2.3):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(73).standard_normal(d)
    low = np.convolve(noise, np.ones(90) / 90, mode="same") * 4.5
    blades = (0.5 + 0.5 * np.sin(2 * np.pi * 11.5 * t)) ** 2
    env = np.minimum(1, t / 0.25) * np.minimum(1, (dur - t) / 0.35)
    return low * blades * env * 0.38

def syn_jet(dur=2.4):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(83).standard_normal(d)
    low = np.convolve(noise, np.ones(140) / 140, mode="same") * 5.2
    mid = np.convolve(noise, np.ones(22) / 22, mode="same") * 1.4
    env = np.sin(np.pi * t / dur) ** 1.15
    return (low * 0.7 + mid * 0.4) * env * 0.32

def syn_chainsaw(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 95 + 32 * np.sin(2 * np.pi * 2.2 * t)
    ph = np.cumsum(f) / SR
    saw = 2 * (ph - np.floor(ph + 0.5))
    grit = np.random.default_rng(89).standard_normal(d) * 0.18
    env = np.minimum(1, t / 0.12) * np.minimum(1, (dur - t) / 0.18)
    return (saw * 0.42 + grit) * env * 0.26

def main():
    voice = load_mono(PROJ / "public" / "bunyan_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Dark Cold War tactical tension underscore (D minor / C / Bb / A7) + crisp march pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (36.71, 73.42, 110.00, 174.61),   # Dm
        (65.41, 130.81, 164.81, 196.00),  # C
        (58.27, 116.54, 146.83, 174.61),  # Bb
        (55.00, 110.00, 138.59, 164.81),  # A
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.28))
    pulse = np.sin(2 * np.pi * 58 * (t % 0.5)) * np.exp(-(t % 0.5) / 0.045) * 0.26
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "chop": syn_chop(),
        "heli": syn_heli(),
        "jet": syn_jet(),
        "saw": syn_chainsaw(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [2.38, 4.90, 7.20, 11.92, 14.26, 18.72, 19.96, 23.18, 26.04, 29.81, 32.04, 35.70, 38.92, 42.44, 46.10, 47.70]:
        events.append(("wh", cut - 0.26, -9.0))
    # Sub booms on hook, date stamp, attack, Washington snapped, Op Paul Bunyan, stump, epilogue
    for bt in [0.02, 5.06, 14.96, 19.00, 21.68, 24.90, 45.48, 47.70]:
        events.append(("boom", bt, -7.8))
    # Axe ambush thuds
    events.append(("chop", 15.84, -8.5))
    events.append(("chop", 16.52, -8.0))
    # Helicopter rotor chop & B-52 roar
    events.append(("heli", 29.90, -10.5))
    events.append(("jet", 32.80, -10.5))
    # Chainsaw rev on troops & cutting the poplar tree + final sting
    events.append(("saw", 28.38, -11.5))
    events.append(("saw", 44.12, -10.0))
    events.append(("saw", 49.00, -12.0))
    # Map pins
    for mp in [7.90, 9.44, 10.52, 36.94, 37.82]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.5))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.22, 5.15, 12.15, 14.50, 20.20, 26.25, 30.05, 39.15, 42.70]:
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

    out_wav = PROJ / "public" / "bunyan_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
