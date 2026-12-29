"""Mix public/charlie_narration.mp3 + tense Berlin Cold War standoff underscore + tank engine rumble/clank/phone/boom SFX
into public/charlie_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 46.17
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 34 + 78 * np.exp(-t / 0.07)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.44)
    punch = np.random.default_rng(801).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur=0.48):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(803).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 2000 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(97 if hi else 98).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_tank_rumble(dur=2.8):
    d = int(dur * SR); t = np.arange(d) / SR
    f = 42 + 6 * np.sin(2 * np.pi * 1.6 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    chug = (np.sin(ph) * 0.48 + np.sin(2 * ph) * 0.28 + np.sin(3 * ph) * 0.16)
    n = np.convolve(np.random.default_rng(807).standard_normal(d), np.ones(40) / 40, mode="same") * 2.2
    env = np.minimum(1, t / 0.28) * np.minimum(1, (dur - t) / 0.35)
    return (chug + n * 0.3) * env * 0.32

def syn_shell_clank(dur=0.5):
    d = int(dur * SR); t = np.arange(d) / SR
    n = np.random.default_rng(809).standard_normal(d)
    hit = n * np.exp(-t / 0.015) * 0.48
    bell = (np.sin(2 * np.pi * 520 * t) * 0.45 + np.sin(2 * np.pi * 1180 * t) * 0.28) * np.exp(-t / 0.14)
    return (hit + bell) * 0.46

def syn_phone_ring(dur=0.7):
    d = int(dur * SR); t = np.arange(d) / SR
    bell = np.sin(2 * np.pi * 1120 * t) * 0.45 + np.sin(2 * np.pi * 1500 * t) * 0.35
    pulse = 0.5 + 0.5 * np.sin(2 * np.pi * 18 * t)
    env = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.05)
    return bell * pulse * env * 0.24

def main():
    voice = load_mono(PROJ / "public" / "charlie_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Heavy Berlin standoff underscore (D minor / C / Bb / A)
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (36.71, 73.42, 110.00, 146.83),  # Dm
        (32.70, 65.41, 98.00, 130.81),   # C
        (29.14, 58.27, 87.31, 116.54),   # Bb
        (27.50, 55.00, 82.41, 110.00),   # A
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 5.0 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.7
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.18 * np.sin(2 * np.pi * 2 * f * t + 0.3))
    pulse = np.sin(2 * np.pi * 52 * (t % 0.58)) * np.exp(-(t % 0.58) / 0.055) * 0.25
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "tank": syn_tank_rumble(),
        "clank": syn_shell_clank(),
        "ring": syn_phone_ring(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene cuts
    for cut in [4.00, 8.04, 10.42, 16.58, 22.18, 29.12, 35.14, 41.42]:
        events.append(("wh", cut - 0.24, -9.2))
    # Sub booms on hook, date stamp, 16 hours, secret deal, epilogue
    for bt in [0.02, 8.24, 22.30, 31.84, 41.44]:
        events.append(("boom", bt, -7.8))
    # Heavy tank engine rumbles + shell clank
    events.append(("tank", 17.56, -10.0))
    events.append(("tank", 24.48, -11.5))
    events.append(("clank", 25.94, -9.5))
    events.append(("tank", 36.56, -11.5))
    events.append(("tank", 39.88, -11.5))
    # Kennedy secret back-channel phone ring
    events.append(("ring", 31.10, -10.5))
    # Map pins
    for mp in [10.80, 11.40, 11.72]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.8))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.16, 8.14, 16.76, 22.36, 29.30, 35.32]:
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

    out_wav = PROJ / "public" / "charlie_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
