"""Mix public/videos/three-questions/narration.mp3 + urgent modern synth pulse + SFX
into public/videos/three-questions/mix.wav (48kHz stereo).
"""
import math
import subprocess
import wave
from pathlib import Path

import numpy as np

VIDEO_DIR = Path(__file__).resolve().parent
HL_DIR = VIDEO_DIR.parents[1]
PUB_DIR = HL_DIR / "public" / "videos" / "three-questions"
SFX_LIB = HL_DIR / "sfx"
SR = 48000
LEN = 29.93
N = int(LEN * SR)

def load_mono(path: Path, sr: int = SR) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur: float = 0.95) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 44 + 100 * np.exp(-t / 0.055)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.30)
    punch = np.random.default_rng(301).standard_normal(d) * np.exp(-t / 0.014) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur: float = 0.36) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(303).standard_normal(d)
    dark = np.convolve(noise, np.ones(82) / 82, mode="same") * 4.4
    bright = np.convolve(noise, np.ones(11) / 11, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.3) * 0.32

def syn_tick(hi: bool = True) -> np.ndarray:
    d = int(0.038 * SR); t = np.arange(d) / SR
    f = 2250 if hi else 1580
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(41 if hi else 42).standard_normal(d) * 0.2) * np.exp(-t / 0.007)

def syn_buzz(dur: float = 0.32) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    sig = np.sin(2 * np.pi * 175 * t) * 0.6 + np.sin(2 * np.pi * 235 * t) * 0.4
    return sig * np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.06) * 0.34

def syn_chime(dur: float = 0.62) -> np.ndarray:
    d = int(dur * SR); t = np.arange(d) / SR
    c1 = np.sin(2 * np.pi * 587.33 * t) * np.exp(-t / 0.26)
    c2 = np.sin(2 * np.pi * 880.00 * np.maximum(0, t - 0.08)) * (t >= 0.08) * np.exp(-np.maximum(0, t - 0.08) / 0.32)
    c3 = np.sin(2 * np.pi * 1174.66 * np.maximum(0, t - 0.16)) * (t >= 0.16) * np.exp(-np.maximum(0, t - 0.16) / 0.36)
    return (c1 * 0.4 + c2 * 0.42 + c3 * 0.45) * 0.55

def main():
    voice = load_mono(PUB_DIR / "narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.15 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Fast high-retention 128 BPM synth pulse (Gm -> Eb -> Bb -> F), bright lift at 22.3s relief!
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (49.00, 98.00, 146.83, 196.00),  # Gm/G
        (38.89, 77.78, 116.54, 155.56),  # Eb
        (58.27, 116.54, 174.61, 233.08), # Bb
        (43.65, 87.31, 130.81, 174.61),  # F
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 3.0 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.5
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * 2 * f * t + 0.2))
    beat = t % 0.468
    pulse = np.sin(2 * np.pi * 64 * beat) * np.exp(-beat / 0.042) * 0.28
    lift = np.clip((t - 22.2) / 1.0, 0.0, 1.0)
    shimmer = np.sin(2 * np.pi * 523.25 * (t % 0.234)) * np.exp(-(t % 0.234) / 0.012) * 0.045 * lift
    bed = bed + pulse + shimmer
    bed *= 0.023 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[: int(0.18 * SR)] *= np.linspace(0, 1, int(0.18 * SR))
    bed[-int(1.0 * SR) :] *= np.linspace(1, 0, int(1.0 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "buzz": syn_buzz(),
        "chime": syn_chime(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Fast cut whooshes
    for cut in [3.43, 7.87, 10.00, 13.67, 17.17, 20.03, 22.30, 24.97]:
        events.append(("wh", cut - 0.18, -9.5))

    # Impact booms on hook, ₹50,000, DANGER, ₹50,000 repeat, ₹5,00,000 hospital, outro
    for bt in [0.02, 1.60, 6.97, 18.70, 21.23, 24.98]:
        events.append(("boom", bt, -7.8))

    # Q1 / Q2 / Q3 pop-ins
    for qp in [7.90, 10.05, 13.70]:
        events.append(("pop", qp, -9.8))

    # Wrong-answer buzzers on "नहीं?" (Q1: 8.87s, Q2: 12.50s, Q3: 16.63s)
    for bz in [8.87, 12.50, 16.63]:
        events.append(("buzz", bz, -11.0))

    # Relief chime ("रुकिए! अभी time है") + Hyperion Labs CTA chime + Comment trigger pop
    events.append(("chime", 22.32, -10.5))
    events.append(("chime", 24.57, -10.0))
    events.append(("chime", 27.40, -9.0))
    events.append(("click", 28.27, -9.5))

    # Typewriter ticks on LowerThird slugs
    for t0 in [0.18, 3.60, 8.05, 10.20, 13.85, 17.35, 22.48, 25.18]:
        for k in range(5):
            events.append(("tock" if k % 2 else "tick", t0 + k * 0.068, -14.5))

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
