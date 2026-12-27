"""Mix public/videos/clinic-rule/narration.mp3 + modern tech-urgency underscore + SFX
into public/videos/clinic-rule/mix.wav (48kHz stereo).
"""
import math
import subprocess
import wave
from pathlib import Path

import numpy as np

VIDEO_DIR = Path(__file__).resolve().parent
HL_DIR = VIDEO_DIR.parents[1]
PUB_DIR = HL_DIR / "public" / "videos" / "clinic-rule"
SFX_LIB = HL_DIR / "sfx"
SR = 48000
LEN = 50.67
N = int(LEN * SR)

def load_mono(path: Path, sr: int = SR) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur: float = 1.1) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 42 + 95 * np.exp(-t / 0.06)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.34)
    punch = np.random.default_rng(201).standard_normal(d) * np.exp(-t / 0.015) * 0.32
    return (body + punch) * 0.65

def syn_whoosh(dur: float = 0.42) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(203).standard_normal(d)
    dark = np.convolve(noise, np.ones(90) / 90, mode="same") * 4.5
    bright = np.convolve(noise, np.ones(12) / 12, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.3) * 0.32

def syn_tick(hi: bool = True) -> np.ndarray:
    d = int(0.04 * SR); t = np.arange(d) / SR
    f = 2200 if hi else 1560
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(31 if hi else 32).standard_normal(d) * 0.2) * np.exp(-t / 0.007)

def syn_alert(dur: float = 0.48) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    f = 620 + 210 * np.sin(2 * np.pi * 6.5 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.25 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / 0.025) * np.minimum(1, (dur - t) / 0.05)
    return sig * env * 0.22

def syn_chime(dur: float = 0.65) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    c1 = np.sin(2 * np.pi * 587.33 * t) * np.exp(-t / 0.28)
    c2 = np.sin(2 * np.pi * 880.00 * np.maximum(0, t - 0.08)) * (t >= 0.08) * np.exp(-np.maximum(0, t - 0.08) / 0.34)
    c3 = np.sin(2 * np.pi * 1174.66 * np.maximum(0, t - 0.16)) * (t >= 0.16) * np.exp(-np.maximum(0, t - 0.16) / 0.38)
    return (c1 * 0.4 + c2 * 0.42 + c3 * 0.45) * 0.55

def syn_swipe(dur: float = 0.24) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    f = 420 + 900 * (t / dur)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / dur) * 0.18

def main():
    voice = load_mono(PUB_DIR / "narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.145 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (61.74, 123.47, 185.00, 246.94),
        (49.00, 98.00, 146.83, 196.00),
        (73.42, 146.83, 220.00, 293.66),
        (55.00, 110.00, 164.81, 220.00),
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.0 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.5
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * 2 * f * t + 0.2))
    beat_phase = t % 0.5
    pulse = np.sin(2 * np.pi * 62 * beat_phase) * np.exp(-beat_phase / 0.045) * 0.26
    hi_hat_phase = t % 0.25
    lift = np.clip((t - 33.5) / 1.5, 0.0, 1.0)
    shimmer = np.sin(2 * np.pi * 440 * hi_hat_phase) * np.exp(-hi_hat_phase / 0.012) * 0.04 * lift
    bed = bed + pulse + shimmer
    bed *= 0.022 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[: int(0.25 * SR)] *= np.linspace(0, 1, int(0.25 * SR))
    bed[-int(1.2 * SR) :] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(), "wh": syn_whoosh(), "tick": syn_tick(True), "tock": syn_tick(False),
        "alert": syn_alert(), "chime": syn_chime(), "swipe": syn_swipe(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"), "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    for cut in [2.40, 4.83, 9.80, 13.27, 18.60, 23.10, 28.07, 31.27, 33.73, 38.00, 41.90, 45.13]:
        events.append(("wh", cut - 0.22, -9.5))
    for bt in [0.02, 12.63, 21.60, 33.75, 45.15]:
        events.append(("boom", bt, -7.8))
    for lp in [13.93, 14.63, 15.23, 38.30, 39.20, 40.10]:
        events.append(("pop", lp, -10.5))
    events.append(("chime", 17.37, -10.0))
    events.append(("alert", 21.55, -11.5))
    events.append(("click", 26.67, -10.0))
    events.append(("swipe", 31.27, -10.5))
    events.append(("chime", 32.77, -10.0))
    events.append(("chime", 41.47, -10.5))
    events.append(("chime", 47.63, -9.0))
    for t0 in [0.22, 5.05, 13.48, 18.82, 23.35, 28.30, 33.98, 42.15, 45.38]:
        for k in range(5):
            events.append(("tock" if k % 2 else "tick", t0 + k * 0.075, -14.5))

    sfx = np.zeros(N, np.float32)
    for kind, at_s, db in events:
        i0 = max(0, int(at_s * SR))
        if i0 >= N:
            continue
        w = clips[kind] * (10 ** (db / 20.0))
        w = w[: N - i0]
        sfx[i0 : i0 + len(w)] += w

    sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))
    if sfx_peak_db > voice_peak_db - 7.5:
        sfx *= 10 ** ((voice_peak_db - 8.0 - sfx_peak_db) / 20.0)
        sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))

    mix = voice + bed + sfx
    peak = float(np.abs(mix).max())
    if peak > 0.89:
        mix *= 0.89 / peak

    out_wav = PUB_DIR / "mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())
    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
