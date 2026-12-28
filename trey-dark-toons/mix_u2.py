"""Mix public/u2_narration.mp3 + Cold War espionage underscore + high-altitude jet/SAM missile/blast/chute/stamp SFX
into public/u2_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 48.73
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
    punch = np.random.default_rng(401).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur=0.50):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(403).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(57 if hi else 58).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_missile_launch(dur=2.3):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(407).standard_normal(d)
    roar = np.convolve(n, np.ones(70) / 70, mode="same") * 4.2
    whine = np.sin(2 * np.pi * np.cumsum(260 + 620 * (t / dur)) / SR) * 0.16
    env = np.minimum(1, t / 0.14) * np.minimum(1, (dur - t) / 0.18)
    return (roar + whine) * env * 0.34

def syn_detonation(dur=1.4):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(409).standard_normal(d)
    crack = n * np.exp(-t / 0.04) * 0.72
    rumble = np.convolve(n, np.ones(160) / 160, mode="same") * np.exp(-t / 0.48) * 4.5
    sub = np.sin(2 * np.pi * np.cumsum(30 + 68 * np.exp(-t / 0.08)) / SR) * np.exp(-t / 0.45) * 0.65
    return (crack + rumble * 0.55 + sub) * 0.58

def syn_chute_open(dur=0.8):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(411).standard_normal(d)
    snap = np.convolve(n, np.ones(28) / 28, mode="same") * np.exp(-t / 0.16) * 2.8
    return snap * 0.44

def syn_camera_flash(dur=0.25):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(413).standard_normal(d)
    click = np.sin(2 * np.pi * 2400 * t) * np.exp(-t / 0.01) * 0.45
    pop = n * np.exp(-t / 0.008) * 0.5
    return (click + pop) * 0.45

def main():
    voice = load_mono(PROJ / "public" / "u2_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Cold War espionage underscore (E minor / C / Am / B)
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (41.20, 82.41, 123.47, 164.81),  # Em
        (32.70, 65.41, 98.00, 130.81),   # C
        (27.50, 55.00, 82.41, 110.00),   # Am
        (30.87, 61.74, 92.50, 123.47),   # B
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.7
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.2 * np.sin(2 * np.pi * 2 * f * t + 0.35))
    pulse = np.sin(2 * np.pi * 55 * (t % 0.52)) * np.exp(-(t % 0.52) / 0.05) * 0.24
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "sam": syn_missile_launch(),
        "blast": syn_detonation(),
        "chute": syn_chute_open(),
        "flash": syn_camera_flash(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene cuts
    for cut in [4.30, 7.60, 9.24, 15.08, 19.40, 23.72, 28.83, 34.78, 40.24, 43.96]:
        events.append(("wh", cut - 0.25, -9.2))
    # Sub booms on hook, date stamp, dead wrong stamp, trap stamp, caught stamp, epilogue
    for bt in [0.02, 7.80, 18.68, 36.66, 43.06, 43.98]:
        events.append(("boom", bt, -7.8))
    # SA-2 missile streaking up and detonating behind U-2
    events.append(("sam", 19.70, -10.5))
    events.append(("blast", 21.86, -7.5))
    # Parachute canopy snap open
    events.append(("chute", 26.54, -10.0))
    # Camera shutters on Khrushchev reveal
    events.append(("flash", 40.82, -10.5))
    events.append(("flash", 41.82, -10.5))
    events.append(("flash", 43.06, -9.5))
    # Map pins
    for mp in [9.44, 11.09, 12.70]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.8))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.16, 7.70, 15.26, 19.58, 23.90, 29.02, 34.96, 40.42]:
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

    out_wav = PROJ / "public" / "u2_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
