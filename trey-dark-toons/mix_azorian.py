"""Mix public/azorian_narration.mp3 + deep-sea Cold War heist underscore + sonar/winch/claw-snap/boom SFX
into public/azorian_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 47.23
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 34 + 76 * np.exp(-t / 0.072)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.44)
    punch = np.random.default_rng(201).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur=0.50):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(203).standard_normal(d)
    dark = np.convolve(noise, np.ones(110) / 110, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(16) / 16, mode="same") * 1.7
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 1980 if hi else 1400
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(37 if hi else 38).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_sonar(freq=1320.0, dur=1.15):
    d = int(dur * SR); t = np.arange(d) / SR
    ping = np.sin(2 * np.pi * freq * t) + 0.18 * np.sin(2 * np.pi * (freq * 2) * t)
    env = np.minimum(1, t / 0.008) * np.exp(-t / 0.34)
    return ping * env * 0.30

def syn_winch_groan(dur=2.6):
    d = int(dur * SR); t = np.arange(d) / SR
    f0 = 72 + 18 * (t / dur) + 4 * np.sin(2 * np.pi * 2.4 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    metal = np.sin(ph) * 0.45 + np.sin(2.03 * ph) * 0.3 + np.sin(3.11 * ph) * 0.2
    grit = np.convolve(np.random.default_rng(209).standard_normal(d), np.ones(18) / 18, mode="same") * 1.4
    creak = (0.55 + 0.45 * np.sin(2 * np.pi * 4.5 * t))
    env = np.minimum(1, t / 0.22) * np.minimum(1, (dur - t) / 0.28)
    return (metal + grit * 0.32) * creak * env * 0.30

def syn_metal_snap(dur=0.95):
    d = int(dur * SR); t = np.arange(d) / SR
    rng = np.random.default_rng(211)
    crack = rng.standard_normal(d) * np.exp(-t / 0.025) * 0.65
    ring = (np.sin(2 * np.pi * 420 * t) * 0.45 + np.sin(2 * np.pi * 890 * t) * 0.32 + np.sin(2 * np.pi * 1540 * t) * 0.2) * np.exp(-t / 0.22)
    whip = np.sin(2 * np.pi * np.cumsum(180 * np.exp(-t / 0.14) + 36) / SR) * np.exp(-t / 0.32) * 0.5
    return (crack + ring + whip) * 0.62

def syn_claw_clank(dur=0.48):
    d = int(dur * SR); t = np.arange(d) / SR
    rng = np.random.default_rng(213)
    hit = rng.standard_normal(d) * np.exp(-t / 0.015) * 0.45
    bell = (np.sin(2 * np.pi * 240 * t) * 0.5 + np.sin(2 * np.pi * 610 * t) * 0.28) * np.exp(-t / 0.13)
    return (hit + bell) * 0.46

def syn_splash_plunge(dur=1.6):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(217).standard_normal(d)
    low = np.convolve(n, np.ones(120) / 120, mode="same") * 5.0
    env = np.minimum(1, t / 0.1) * np.exp(-t / 0.55)
    return low * env * 0.36

def main():
    voice = load_mono(PROJ / "public" / "azorian_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Deep-sea Cold War heist underscore (C minor / Ab / Fm / G) + stealth sonar pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (32.70, 65.41, 130.81, 155.56),   # Cm deep
        (25.96, 51.91, 103.83, 130.81),   # Ab
        (21.83, 43.65, 87.31, 130.81),    # Fm
        (24.50, 49.00, 98.00, 146.83),    # G
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 5.2 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.7
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * 2 * f * t + 0.4))
    pulse = np.sin(2 * np.pi * 52 * (t % 0.6)) * np.exp(-(t % 0.6) / 0.055) * 0.24
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "sonar": syn_sonar(1320.0),
        "sonar_lo": syn_sonar(980.0),
        "winch": syn_winch_groan(),
        "snap": syn_metal_snap(),
        "clank": syn_claw_clank(),
        "plunge": syn_splash_plunge(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene cuts
    for cut in [2.60, 5.74, 7.64, 14.64, 17.90, 21.62, 24.68, 28.42, 31.42, 35.12, 38.34, 42.54]:
        events.append(("wh", cut - 0.25, -9.2))
    # Sub booms on hook, date stamp, wreck reveal, Azorian stamp, claw reveal, snap, epilogue
    for bt in [0.02, 5.96, 14.68, 20.76, 30.32, 39.56, 42.56]:
        events.append(("boom", bt, -7.8))
    # Deep-sea sonar pings (K-129 map, abyss grab, epilogue)
    for st in [8.05, 9.32, 13.52, 31.80, 33.40, 43.24]:
        events.append(("sonar" if st < 30 else "sonar_lo", st, -11.5))
    # Claw hydraulic clank when grabbing wreck at 34.10s
    events.append(("clank", 34.10, -8.5))
    # Heavy steel winches groaning while hauling
    events.append(("winch", 35.15, -10.5))
    # Sudden claw snap + plunging sub rumble
    events.append(("snap", 39.56, -7.5))
    events.append(("plunge", 40.32, -9.5))
    # Map pins
    for mp in [7.98, 9.32, 12.40, 13.20, 24.88, 26.43]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.8))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.16, 5.84, 14.82, 18.08, 21.82, 28.60, 31.60, 35.30, 38.52]:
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

    out_wav = PROJ / "public" / "azorian_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
