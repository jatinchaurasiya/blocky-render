"""Mix public/arkhipov_narration.mp3 + dark submarine tension underscore + sonar/depth-charge/klaxon/key SFX into public/arkhipov_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 51.57
N = int(round(LEN * SR))

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.6):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 34 + 78 * np.exp(-t / 0.07)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.45)
    punch = np.random.default_rng(7).standard_normal(d) * np.exp(-t / 0.02) * 0.38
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

def syn_sonar_ping(f=1120, dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.14) * 0.30

def syn_klaxon(dur=0.55):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 480 + 160 * np.sin(2 * np.pi * 3.5 * t)
    sig = (np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.35 * np.sin(4 * np.pi * np.cumsum(f) / SR))
    env = np.minimum(1, t / 0.03) * np.minimum(1, (dur - t) / 0.06)
    return sig * env * 0.20

def syn_key_turn(dur=0.16):
    d = int(dur * SR); t = np.arange(d) / SR
    clink = np.sin(2 * np.pi * 2400 * t) * np.exp(-t / 0.015) * 0.4
    latch = np.sin(2 * np.pi * 680 * t) * np.exp(-t / 0.03) * 0.45
    return clink + latch

def main():
    voice = load_mono(PROJ / "public" / "arkhipov_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Deep submarine tension underscore (D minor / Bb / Gm / A7sus)
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (58.27, 116.54, 174.61, 220.00),  # Dm/Bb
        (49.00, 98.00, 146.83, 196.00),   # Gm
        (55.00, 110.00, 164.81, 207.65),  # A
        (46.25, 92.50, 138.59, 174.61),   # Bb5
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
        "ping": syn_sonar_ping(1120),
        "pinghi": syn_sonar_ping(1480),
        "klaxon": syn_klaxon(),
        "key": syn_key_turn(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [2.32, 4.50, 6.78, 10.68, 14.42, 16.08, 17.90, 20.84, 22.06, 23.46, 26.30, 27.70, 28.90, 30.92, 33.08, 34.38, 35.96, 37.10, 38.86, 40.44, 42.78, 44.18, 45.26, 47.14]:
        events.append(("wh", cut - 0.26, -9.5))
    # Depth charge booms & impact stamps
    for bt in [0.03, 4.68, 12.74, 16.36, 20.84, 21.72, 28.22, 42.84, 47.14]:
        events.append(("boom", bt, -7.5))
    # Submarine sonar pings
    for pt in [7.20, 8.90, 10.90, 11.95, 13.40, 18.20, 44.50]:
        events.append(("pinghi" if pt > 10.5 and pt < 14.0 else "ping", pt, -10.5))
    # Klaxons on depth charges & nuclear torpedo order
    for kt in [12.80, 21.00, 28.25, 29.50]:
        events.append(("klaxon", kt, -12.0))
    # Map pins & launch key turns
    for mp in [7.0, 8.4, 11.0, 11.4, 11.8]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.0))
    events.append(("key", 36.45, -8.5))
    events.append(("key", 37.90, -8.5))
    events.append(("click", 42.84, -8.0))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.22, 14.65, 18.12, 23.68, 29.10, 33.25, 36.12, 40.60, 44.32]:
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

    out_wav = PROJ / "public" / "arkhipov_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
