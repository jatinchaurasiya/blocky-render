"""Mix public/goldsboro_narration.mp3 + dark 1961 atomic suspense underscore + aircraft/switch/stamp/boom SFX
into public/goldsboro_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 47.83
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
    punch = np.random.default_rng(31).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.52):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(37).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 1980 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(9 if hi else 10).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_switch_snap(fail=True):
    d = int(0.14 * SR); t = np.arange(d) / SR
    f1 = 2200 if fail else 1480
    f2 = 760 if fail else 2100
    c1 = np.sin(2 * np.pi * f1 * t) * np.exp(-t / 0.012) * 0.55
    c2 = np.sin(2 * np.pi * f2 * np.maximum(0, t - 0.035)) * np.exp(-np.maximum(0, t - 0.035) / 0.025) * (t >= 0.035) * 0.42
    return c1 + c2

def syn_jet_rumble(dur=2.2):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(43).standard_normal(d)
    low = np.convolve(noise, np.ones(140) / 140, mode="same") * 5.5
    env = np.minimum(1, t / 0.2) * np.exp(-np.maximum(0, t - 0.9) / 0.85)
    return low * env * 0.28

def main():
    voice = load_mono(PROJ / "public" / "goldsboro_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Dark 1961 atomic suspense underscore (E minor / C / Am / B7) + faint Geiger-like tick pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (41.20, 82.41, 123.47, 164.81),   # Em
        (65.41, 130.81, 164.81, 196.00),  # C
        (55.00, 110.00, 130.81, 164.81),  # Am
        (61.74, 123.47, 155.56, 185.00),  # B7
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    pulse = np.sin(2 * np.pi * 55 * (t % 0.5)) * np.exp(-(t % 0.5) / 0.05) * 0.22
    bed = bed + pulse
    bed *= 0.019 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "snap_fail": syn_switch_snap(True),
        "snap_safe": syn_switch_snap(False),
        "jet": syn_jet_rumble(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
        "thunder": load_mono(SFX_LIB / "thunder.wav"),
    }
    for k in ("pop", "click", "thunder"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [1.72, 3.78, 6.14, 10.14, 12.54, 14.60, 21.48, 24.40, 27.06, 30.06, 31.88, 35.00, 39.54, 43.58]:
        events.append(("wh", cut - 0.26, -9.0))
    # Sub booms on hook, date stamp, breakup, classified stamp, armed, fallout, epilogue
    for bt in [0.02, 3.96, 7.78, 17.14, 27.84, 30.44, 40.58, 43.58]:
        events.append(("boom", bt, -7.8))
    # B-52 engine roar / thunder tear-apart
    events.append(("jet", 6.24, -10.5))
    events.append(("thunder", 7.80, -10.5))
    # Metallic switches snapping FAILED (1, 2, 3) & SAFE (4)
    events.append(("snap_fail", 31.92, -8.5))
    events.append(("snap_fail", 32.52, -8.5))
    events.append(("snap_fail", 33.14, -8.5))
    events.append(("snap_safe", 36.02, -9.0))
    # Map pins & counters
    for mp in [15.85, 16.15, 40.78, 42.06, 42.92]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.5))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.22, 4.10, 6.40, 10.40, 21.70, 24.65, 32.10, 35.25]:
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

    out_wav = PROJ / "public" / "goldsboro_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
