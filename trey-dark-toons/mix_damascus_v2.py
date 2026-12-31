"""Mix public/damascus_v2_narration.mp3 + tense silo underscore + metallic wrench clang /
vapor hiss / spark / 740-ton explosion SFX into public/damascus_v2_mix.wav (38.13s, 48kHz stereo).
"""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 1144 / 30.0
N = int(LEN * SR)


def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0


def syn_boom(dur=1.4):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 32 + 90 * np.exp(-t / 0.07)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.45)
    punch = np.random.default_rng(901).standard_normal(d) * np.exp(-t / 0.02) * 0.42
    return (body + punch) * 0.68


def syn_clang(dur=0.65):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(903).standard_normal(d) * np.exp(-t / 0.012) * 0.45
    ring = (
        np.sin(2 * np.pi * 680 * t) * 0.42
        + np.sin(2 * np.pi * 1490 * t) * 0.34
        + np.sin(2 * np.pi * 2380 * t) * 0.20
    ) * np.exp(-t / 0.16)
    return (n + ring) * 0.52


def syn_hiss(dur=2.4):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(905).standard_normal(d)
    hi = n - np.convolve(n, np.ones(12) / 12, mode="same")
    env = np.minimum(1, t / 0.15) * np.minimum(1, (dur - t) / 0.35)
    return hi * env * 0.22


def syn_spark(dur=0.25):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(907).standard_normal(d) * np.exp(-t / 0.04)
    zap = np.sin(2 * np.pi * (3200 - 2400 * t / dur) * t) * np.exp(-t / 0.06) * 0.45
    return (n * 0.55 + zap) * 0.55


def syn_whoosh(dur=0.36):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(909).standard_normal(d)
    dark = np.convolve(n, np.ones(88) / 88, mode="same") * 4.5
    bright = np.convolve(n, np.ones(12) / 12, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.3) * 0.30


def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    return (np.sin(2 * np.pi * (2050 if hi else 1480) * t) * 0.42 + np.random.default_rng(71 if hi else 72).standard_normal(d) * 0.22) * np.exp(-t / 0.008)


def main():
    voice = load_mono(PROJ / "public" / "damascus_v2_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.145 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Dark C-minor industrial missile-silo underscore
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (32.70, 65.41, 98.00, 130.81),  # Cm
        (29.14, 58.27, 87.31, 116.54),  # Bb
        (25.96, 51.91, 77.78, 103.83),  # Ab
        (24.50, 49.00, 73.42, 98.00),   # G
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.7
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.20 * np.sin(2 * np.pi * 2 * f * t + 0.4))
    pulse = np.sin(2 * np.pi * 56 * (t % 0.48)) * np.exp(-(t % 0.48) / 0.05) * 0.28
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.15 * SR)] *= np.linspace(0, 1, int(0.15 * SR))
    bed[-int(0.35 * SR):] *= np.linspace(1, 0, int(0.35 * SR))

    clips = {
        "boom": syn_boom(),
        "clang": syn_clang(),
        "hiss": syn_hiss(),
        "spark": syn_spark(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
    }
    clips["pop"] = clips["pop"] / max(1e-6, float(np.abs(clips["pop"]).max()))

    events = [
        ("clang", 0.01, -7.8),
        ("boom", 0.03, -8.4),
        ("clang", 9.22, -7.8),   # punched straight through
        ("hiss", 11.58, -10.5),  # toxic fuel hiss
        ("spark", 20.94, -8.2),  # one tiny spark
        ("boom", 22.28, -7.6),   # monster blast!
        ("boom", 23.90, -8.0),   # 740-ton lid ripped off
        ("clang", 29.92, -9.8),  # safety locks held
        ("pop", 32.16, -10.5),   # SubscribeBadge pop
    ]
    cuts = [2.26, 4.16, 5.60, 7.08, 8.84, 11.56, 14.28, 16.04, 18.86, 20.94, 22.28, 23.90, 25.54, 27.42, 29.26, 32.12, 34.84, 36.46]
    for c in cuts:
        events.append(("wh", max(0.0, c - 0.17), -10.2))
    for mp in [29.40, 29.85, 30.25]:
        events.append(("pop", mp, -11.2))
    for t0 in [16.14]:
        for k in range(4):
            events.append(("tock" if k % 2 else "tick", t0 + k * 0.07, -14.5))

    sfx = np.zeros(N, np.float32)
    for kind, at_s, db in events:
        i0 = max(0, int(at_s * SR))
        if i0 >= N:
            continue
        w = clips[kind] * (10 ** (db / 20.0))
        w = w[:N - i0]
        sfx[i0:i0 + len(w)] += w

    sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))
    if sfx_peak_db > voice_peak_db - 8.0:
        sfx *= 10 ** ((voice_peak_db - 8.2 - sfx_peak_db) / 20.0)
        sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))

    mix = voice + bed + sfx
    peak = float(np.abs(mix).max())
    if peak > 0.89:
        mix *= 0.89 / peak

    out_wav = PROJ / "public" / "damascus_v2_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")


if __name__ == "__main__":
    main()
