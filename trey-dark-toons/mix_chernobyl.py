"""Mix public/chernobyl_narration.mp3 + dark Soviet reactor drone + Geiger/steam/water/valve SFX
into public/chernobyl_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 51.90
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 34 + 74 * np.exp(-t / 0.07)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.44)
    punch = np.random.default_rng(47).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.52):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(53).standard_normal(d)
    dark = np.convolve(noise, np.ones(110) / 110, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1440
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(13 if hi else 14).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_geiger(dur=2.4, seed=71, rate=11.0):
    d = int(dur * SR)
    rng = np.random.default_rng(seed)
    out = np.zeros(d, np.float32)
    pos = 0
    while pos < d:
        gap = int(rng.exponential(SR / rate))
        pos += max(120, gap)
        if pos >= d:
            break
        ln = min(140, d - pos)
        t = np.arange(ln) / SR
        out[pos:pos + ln] += (rng.standard_normal(ln) * 0.5 + np.sin(2 * np.pi * 3800 * t) * 0.5) * np.exp(-t / 0.0012)
    return out * 0.55

def syn_valve_creak(dur=0.95):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 190 + 45 * np.sin(2 * np.pi * 5.2 * t)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.45 + np.sin(2 * np.pi * np.cumsum(f * 2.7) / SR) * 0.25
    env = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.12)
    return sig * env * 0.30

def main():
    voice = load_mono(PROJ / "public" / "chernobyl_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Heavy underground reactor drone (C# minor / A / F#m / G#7) + slow ominous pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (34.65, 69.30, 103.83, 164.81),  # C#m
        (55.00, 110.00, 138.59, 164.81), # A
        (46.25, 92.50, 110.00, 138.59),  # F#m
        (51.91, 103.83, 130.81, 155.56), # G#
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 5.2 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    pulse = np.sin(2 * np.pi * 52 * (t % 0.6)) * np.exp(-(t % 0.6) / 0.06) * 0.24
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "geiger": syn_geiger(2.6, 71, 10.5),
        "geiger_hot": syn_geiger(2.4, 79, 20.0),
        "valve": syn_valve_creak(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
        "splash": load_mono(SFX_LIB / "splash.wav"),
        "hiss": load_mono(SFX_LIB / "hiss.wav"),
        "drip": load_mono(SFX_LIB / "drip.wav"),
    }
    for k in ("pop", "click", "splash", "hiss", "drip"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [2.18, 4.58, 6.10, 9.60, 13.36, 16.52, 20.44, 23.46, 26.42, 32.08, 36.28, 38.88, 42.90, 45.70, 47.70]:
        events.append(("wh", cut - 0.26, -9.0))
    # Sub booms on hook, date stamp, exploded, colossal blast, lights died, drained, epilogue
    for bt in [0.02, 4.78, 7.10, 18.94, 38.18, 43.20, 47.70]:
        events.append(("boom", bt, -7.8))
    # Geiger counter crackle during radioactive water & molten core & wading
    events.append(("geiger", 1.14, -10.5))
    events.append(("geiger_hot", 9.98, -10.0))
    events.append(("geiger_hot", 33.40, -10.5))
    # Water wading splash & steam hiss & basement drips
    events.append(("splash", 33.30, -10.0))
    events.append(("drip", 14.56, -12.0))
    events.append(("hiss", 19.30, -11.5))
    events.append(("click", 37.82, -8.5))  # flashlight dies click
    # Valve wrench creak
    events.append(("valve", 41.42, -9.5))
    # Map pins
    for mp in [6.58, 7.10, 21.42, 22.84]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.5))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.22, 4.90, 9.85, 16.75, 23.65, 26.65, 32.30, 39.10, 43.10]:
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

    out_wav = PROJ / "public" / "chernobyl_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
