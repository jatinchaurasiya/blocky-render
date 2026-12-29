"""Mix public/palomares_narration.mp3 + Mediterranean Cold War thriller underscore + collision/blast/chute/sonar/sub SFX
into public/palomares_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 48.53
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
    punch = np.random.default_rng(701).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur=0.48):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(703).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(87 if hi else 88).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_crash_blast(dur=2.1):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(707).standard_normal(d)
    crack = n * np.exp(-t / 0.05) * 0.78
    roar = np.convolve(n, np.ones(160) / 160, mode="same") * np.exp(-t / 0.68) * 4.8
    sub = np.sin(2 * np.pi * np.cumsum(30 + 70 * np.exp(-t / 0.085)) / SR) * np.exp(-t / 0.55) * 0.68
    return (crack + roar * 0.52 + sub) * 0.60

def syn_chute(dur=0.75):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(709).standard_normal(d)
    return np.convolve(n, np.ones(26) / 26, mode="same") * np.exp(-t / 0.16) * 1.15

def syn_sonar(freq=1240.0, dur=1.15):
    d = int(dur * SR); t = np.arange(d) / SR
    ping = np.sin(2 * np.pi * freq * t) + 0.18 * np.sin(2 * np.pi * (freq * 2) * t)
    env = np.minimum(1, t / 0.008) * np.exp(-t / 0.34)
    return ping * env * 0.30

def syn_splash(dur=1.2):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(713).standard_normal(d)
    band = np.convolve(n, np.ones(45) / 45, mode="same") * 3.4
    return band * np.minimum(1, t / 0.05) * np.exp(-t / 0.36) * 0.36

def main():
    voice = load_mono(PROJ / "public" / "palomares_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Cold War Mediterranean thriller underscore (A minor / F / G / Em)
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (27.50, 55.00, 82.41, 110.00),   # Am
        (21.83, 43.65, 65.41, 87.31),    # F
        (24.50, 49.00, 73.42, 98.00),    # G
        (20.60, 41.20, 61.74, 82.41),    # Em
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.9 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.65
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.19 * np.sin(2 * np.pi * 2 * f * t + 0.35))
    pulse = np.sin(2 * np.pi * 55 * (t % 0.54)) * np.exp(-(t % 0.54) / 0.05) * 0.24
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "crash": syn_crash_blast(),
        "chute": syn_chute(),
        "sonar": syn_sonar(1240.0),
        "sonar_lo": syn_sonar(940.0),
        "splash": syn_splash(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene cuts
    for cut in [3.74, 7.36, 9.76, 15.20, 20.18, 25.70, 28.62, 35.68, 39.72, 44.84]:
        events.append(("wh", cut - 0.24, -9.2))
    # Sub booms on hook, date stamp, tomato blasts, no-blast stamp, epilogue
    for bt in [0.02, 7.56, 20.48, 25.00, 44.86]:
        events.append(("boom", bt, -7.8))
    # Midair bomber-tanker collision + fireball
    events.append(("crash", 12.72, -7.2))
    # Parachute + sea splash
    events.append(("chute", 26.32, -10.5))
    events.append(("splash", 29.00, -10.0))
    # Deep-sea Navy search sonar pings & Alvin mini-sub
    for st in [31.60, 33.84, 40.52, 42.90]:
        events.append(("sonar" if st < 38 else "sonar_lo", st, -11.2))
    # Map pins
    for mp in [28.82, 29.52, 30.22]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.8))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.16, 7.46, 9.94, 15.38, 20.36, 25.88, 35.86, 39.90]:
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

    out_wav = PROJ / "public" / "palomares_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
