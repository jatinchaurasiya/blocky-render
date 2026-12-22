"""Mix narration.mp3 + dark documentary underscore + precision SFX stem for Berlin Wall 1989.
Follows SKILL.md Section 8: SFX peaks sit ~8 dB under the voice peak; prints volumedetect of SFX stem."""
import json, math, os, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ.parent / "sfx"
SR = 48000
LEN = 52.90
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.6):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 36 + 74 * np.exp(-t / 0.065)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.42)
    punch = np.random.default_rng(7).standard_normal(d) * np.exp(-t / 0.018) * 0.35
    return (body + punch) * 0.65

def syn_whoosh(dur=0.65):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(11).standard_normal(d)
    dark = np.convolve(noise, np.ones(110) / 110, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.05 * SR); t = np.arange(d) / SR
    f = 1950 if hi else 1420
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(3 if hi else 4).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_phone_ring(dur=0.9):
    d = int(dur * SR); t = np.arange(d) / SR
    bell = np.sin(2 * np.pi * 1140 * t) * 0.45 + np.sin(2 * np.pi * 1520 * t) * 0.35
    pulse = 0.5 + 0.5 * np.sin(2 * np.pi * 18 * t)
    env = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.05)
    return bell * pulse * env * 0.22

def main():
    voice = load_mono(PROJ / "public" / "narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Dark minor documentary underscore pad (D minor / F / Bb / A) sitting ~20 dB below voice
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (73.42, 146.83, 220.00, 261.63),  # Dm7
        (87.31, 174.61, 220.00, 261.63),  # F
        (58.27, 116.54, 174.61, 220.00),  # Bbmaj7
        (55.00, 110.00, 164.81, 220.00),  # Am
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 6.0 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t + 0.4))
    bed *= 0.018 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.4 * SR)] *= np.linspace(0, 1, int(0.4 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "ring": syn_phone_ring(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
        "cheer": load_mono(SFX_LIB / "crowd_cheer.wav"),
    }
    for k in ("pop", "click", "cheer"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Soft whooshes ending on every fast cut (1.2-2.6s retention cadence)
    for cut in [1.76, 4.14, 10.06, 13.30, 15.32, 16.98, 19.96, 21.44, 23.84, 25.96, 29.14, 31.00, 32.96, 38.54, 40.58, 41.92, 44.64, 46.88, 49.52]:
        events.append(("wh", cut - 0.30, -9.0))
    # Booms on opening hook, 3D stamps, gate lift, and epilogue
    for bt in [0.03, 1.76, 14.66, 27.88, 46.02, 46.88, 49.52]:
        events.append(("boom", bt, -7.5))
    # Typewriter ticks when LowerThird slugs type on
    for t0 in [0.35, 10.50, 15.70, 20.30, 26.20, 29.50, 38.90, 42.20, 47.10]:
        for k in range(5):
            events.append(("tock" if k % 2 else "tick", t0 + k * 0.08, -14.0))
    # Map pins, pills & routes landing on exact words
    for pt in [6.20, 8.00, 8.54, 33.22, 34.54, 35.96, 37.28]:
        events.append(("pop" if int(pt * 10) % 2 else "click", pt, -10.0))
    # Phone ringing in Bornholmer Strasse guard post ("called headquarters... Nobody answered.")
    events.append(("ring", 39.40, -9.5))
    events.append(("ring", 40.85, -9.5))
    # Wall celebration crowd cheer
    events.append(("cheer", 46.95, -13.0))

    sfx = np.zeros(N, np.float32)
    for kind, at_s, db in events:
        i0 = max(0, int(at_s * SR))
        if i0 >= N:
            continue
        w = clips[kind] * (10 ** (db / 20.0))
        w = w[:N - i0]
        sfx[i0:i0 + len(w)] += w

    # Check SFX peak vs voice peak (keep SFX peak ~8 dB under voice peak)
    sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))
    if sfx_peak_db > voice_peak_db - 7.5:
        scale = 10 ** ((voice_peak_db - 8.0 - sfx_peak_db) / 20.0)
        sfx *= scale
        sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))

    sfx_wav = PROJ / "out" / "sfx_stem.wav"
    sfx_wav.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(sfx_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([sfx, sfx])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    mix = voice + bed + sfx
    peak = float(np.abs(mix).max())
    if peak > 0.89:
        mix *= 0.89 / peak
    out_wav = PROJ / "out" / "berlin_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
