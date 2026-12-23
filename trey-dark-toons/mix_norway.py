"""Mix public/norway_narration.mp3 + icy Cold War nuclear thriller underscore + radar/siren/rocket/latch SFX
into public/norway_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 48.67
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 36 + 78 * np.exp(-t / 0.065)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.42)
    punch = np.random.default_rng(19).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.52):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(29).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2050 if hi else 1480
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(7 if hi else 8).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_radar_ping(f=1340, dur=0.40):
    d = int(dur * SR); t = np.arange(d) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.11) * 0.30

def syn_klaxon(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 520 + 170 * np.sin(2 * np.pi * 3.8 * t)
    sig = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR))
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    return sig * env * 0.20

def syn_latch():
    d = int(0.18 * SR); t = np.arange(d) / SR
    c1 = np.sin(2 * np.pi * 920 * t) * np.exp(-t / 0.015) * 0.5
    c2 = np.sin(2 * np.pi * 1650 * np.maximum(0, t - 0.055)) * np.exp(-np.maximum(0, t - 0.055) / 0.012) * (t >= 0.055) * 0.45
    return c1 + c2

def syn_rocket_rumble(dur=1.4):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(41).standard_normal(d)
    low = np.convolve(noise, np.ones(160) / 160, mode="same") * 6.0
    env = np.minimum(1, t / 0.15) * np.exp(-np.maximum(0, t - 0.5) / 0.55)
    return low * env * 0.34

def main():
    voice = load_mono(PROJ / "public" / "norway_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Icy Arctic nuclear suspense underscore (F# minor / D / Bm / C#7) + 1 Hz countdown tick
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (46.25, 92.50, 138.59, 185.00),   # F#m
        (36.71, 73.42, 110.00, 146.83),   # D
        (61.74, 123.47, 146.83, 185.00),  # Bm
        (69.30, 103.83, 138.59, 164.81),  # C#7
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.25))
    pulse = np.sin(2 * np.pi * 58 * (t % 0.5)) * np.exp(-(t % 0.5) / 0.05) * 0.22
    bed = bed + pulse
    bed *= 0.019 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "ping": syn_radar_ping(1340),
        "pinghi": syn_radar_ping(1720),
        "klaxon": syn_klaxon(),
        "latch": syn_latch(),
        "rocket": syn_rocket_rumble(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [1.94, 4.56, 6.88, 10.20, 12.84, 15.38, 22.58, 24.92, 27.02, 29.24, 31.32, 33.64, 35.46, 36.88, 39.24, 42.92, 44.28]:
        events.append(("wh", cut - 0.26, -9.0))
    # Sub booms on opening hook, WW3 stamp, Jan 25 stamp, Cheget unlock, False Alarm, epilogue
    for bt in [0.02, 3.34, 4.76, 17.50, 28.38, 43.10, 44.28]:
        events.append(("boom", bt, -7.8))
    # Rocket launch rumble at Andøya & Arctic climb
    events.append(("rocket", 7.82, -10.5))
    events.append(("rocket", 15.58, -11.5))
    # Klaxons when alarms go wild & sirens reach Kremlin
    for kt in [17.52, 18.25, 23.56]:
        events.append(("klaxon", kt, -12.0))
    # Metallic briefcase latch open & shut
    events.append(("latch", 27.58, -8.5))
    events.append(("latch", 44.64, -9.5))
    # Radar pings during Olenegorsk track & blinking screen suspense
    for pt in [13.14, 16.12, 19.26, 20.66, 37.48, 38.14, 38.64, 40.24]:
        events.append(("pinghi" if pt > 37 and pt < 39 else "ping", pt, -10.5))
    # Map pins & counters
    for mp in [7.52, 9.22, 16.84, 21.82, 40.58, 41.76]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.5))
    # Countdown ticks during "less than ten minutes"
    for ct in [33.90, 34.40, 34.90, 35.40, 35.90, 36.40]:
        events.append(("tick" if int(ct * 10) % 2 else "tock", ct, -11.5))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.22, 4.90, 10.45, 22.80, 25.15, 29.50, 33.85, 37.10]:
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

    out_wav = PROJ / "public" / "norway_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
