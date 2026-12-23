"""Mix public/archer_narration.mp3 + dark 1983 Cold War espionage underscore + radio static/morse/klaxon/stamp SFX
into public/archer_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 49.33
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
    punch = np.random.default_rng(91).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.52):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(97).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2020 if hi else 1440
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(21 if hi else 22).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_morse(dur=1.1):
    d = int(dur * SR)
    out = np.zeros(d, np.float32)
    pattern = [(0.0, 0.07), (0.12, 0.07), (0.24, 0.19), (0.50, 0.07), (0.62, 0.19), (0.88, 0.07)]
    for st, ln in pattern:
        i0 = int(st * SR); i1 = min(d, int((st + ln) * SR))
        t = np.arange(i1 - i0) / SR
        out[i0:i1] += np.sin(2 * np.pi * 1120 * t) * 0.45
    return out * 0.48

def syn_klaxon(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 530 + 175 * np.sin(2 * np.pi * 3.6 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    return sig * env * 0.20

def syn_key_click():
    d = int(0.14 * SR); t = np.arange(d) / SR
    c1 = np.sin(2 * np.pi * 1680 * t) * np.exp(-t / 0.01) * 0.5
    c2 = np.sin(2 * np.pi * 920 * np.maximum(0, t - 0.045)) * np.exp(-np.maximum(0, t - 0.045) / 0.018) * (t >= 0.045) * 0.4
    return c1 + c2

def main():
    voice = load_mono(PROJ / "public" / "archer_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Dark 1983 espionage tension underscore (G minor / Eb / Cm / D7) + crisp 120 BPM pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (49.00, 98.00, 146.83, 174.61),   # Gm
        (38.89, 77.78, 116.54, 155.56),   # Eb
        (65.41, 130.81, 155.56, 196.00),  # Cm
        (36.71, 73.42, 110.00, 146.83),   # D
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    pulse = np.sin(2 * np.pi * 56 * (t % 0.5)) * np.exp(-(t % 0.5) / 0.05) * 0.24
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "morse": syn_morse(),
        "klaxon": syn_klaxon(),
        "key": syn_key_click(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [2.36, 4.68, 6.08, 10.64, 13.38, 15.70, 18.90, 21.74, 24.10, 27.16, 32.16, 35.48, 38.58, 42.54, 45.38]:
        events.append(("wh", cut - 0.26, -9.0))
    # Sub booms on hook, date stamp, Moscow thought real, panic exploded, armed bombers, called off, epilogue
    for bt in [0.02, 4.86, 14.00, 22.86, 28.78, 43.54, 45.38]:
        events.append(("boom", bt, -7.8))
    # Encrypted morse transmission & spy warning
    events.append(("morse", 16.86, -11.0))
    events.append(("morse", 40.56, -11.5))
    # Kremlin panic klaxon bursts
    events.append(("klaxon", 22.90, -12.0))
    events.append(("klaxon", 26.48, -12.5))
    # Launch key metallic click
    events.append(("key", 35.24, -9.0))
    # Map pins
    for mp in [6.78, 9.88, 12.56, 30.48, 31.50]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.5))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.22, 4.95, 10.85, 15.95, 22.00, 32.40, 38.80, 42.75]:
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

    out_wav = PROJ / "public" / "archer_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
