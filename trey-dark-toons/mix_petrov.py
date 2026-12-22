"""Mix public/petrov_narration.mp3 + dark Cold War underscore + radar/siren/stamp SFX into public/petrov_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ.parent / "sfx"
SR = 48000
LEN = 52.10
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.5):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 36 + 76 * np.exp(-t / 0.065)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.42)
    punch = np.random.default_rng(7).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(11).standard_normal(d)
    dark = np.convolve(noise, np.ones(110) / 110, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 1950 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(3 if hi else 4).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_radar_ping(f=1280, dur=0.35):
    d = int(dur * SR); t = np.arange(d) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.08) * 0.32

def syn_klaxon(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 540 + 180 * np.sin(2 * np.pi * 3.5 * t)
    sig = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR))
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    return sig * env * 0.20

def syn_phone_ring(dur=0.75):
    d = int(dur * SR); t = np.arange(d) / SR
    bell = np.sin(2 * np.pi * 1140 * t) * 0.45 + np.sin(2 * np.pi * 1520 * t) * 0.35
    pulse = 0.5 + 0.5 * np.sin(2 * np.pi * 18 * t)
    env = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.05)
    return bell * pulse * env * 0.22

def main():
    voice = load_mono(PROJ / "public" / "petrov_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Cold War bunker tension underscore (C minor / Ab / G7sus) + subtle 1 Hz clock pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (65.41, 130.81, 196.00, 233.08),  # Cm7
        (51.91, 103.83, 155.56, 207.65),  # Abmaj7
        (58.27, 116.54, 174.61, 220.00),  # Bb
        (49.00, 98.00, 146.83, 196.00),   # G5
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 5.0 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    bed *= 0.019 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "ping": syn_radar_ping(1320),
        "pinghi": syn_radar_ping(1680),
        "klaxon": syn_klaxon(),
        "ring": syn_phone_ring(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [2.90, 5.32, 7.80, 9.82, 13.04, 17.58, 22.68, 26.85, 29.90, 32.72, 35.98, 40.28, 42.50, 44.74, 48.20]:
        events.append(("wh", cut - 0.28, -9.0))
    # Sub booms on opening hook, LAUNCH stamp, 5 missiles, FALSE ALARM stamp, and epilogue
    for bt in [0.03, 7.80, 16.86, 20.38, 42.66, 48.20]:
        events.append(("boom", bt, -7.5))
    # Bunker sirens / klaxon bursts in opening bunker & Launch warning
    for kt in [7.85, 8.65, 16.90, 23.00]:
        events.append(("klaxon", kt, -12.0))
    # Radar pings on Montana launch & 4 more rockets
    for pt in [12.06, 14.86, 18.48, 18.78, 19.08, 19.38, 30.16]:
        events.append(("pinghi" if pt > 18 and pt < 20 else "ping", pt, -10.5))
    # Map pins & counters
    for mp in [5.45, 6.90, 13.15, 20.42, 34.94]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.0))
    # Red phone ring / receiver pickup tension
    events.append(("ring", 24.35, -10.0))
    events.append(("click", 40.36, -9.0))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.25, 3.30, 10.10, 23.00, 30.20, 36.30, 40.60, 45.00]:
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

    out_wav = PROJ / "public" / "petrov_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
