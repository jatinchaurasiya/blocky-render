"""Mix public/mincemeat_narration.mp3 + noir espionage underscore + spy/stamp/submarine SFX
into public/mincemeat_mix.wav."""
import math, subprocess, wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 50.64
N = int(LEN * SR)

def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0

def syn_boom(dur=1.45):
    d = int(dur * SR); t = np.arange(d) / SR
    freq = 38 + 72 * np.exp(-t / 0.068)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.40)
    punch = np.random.default_rng(17).standard_normal(d) * np.exp(-t / 0.018) * 0.34
    return (body + punch) * 0.65

def syn_whoosh(dur=0.52):
    d = int(dur * SR); t = np.arange(d) / SR
    noise = np.random.default_rng(23).standard_normal(d)
    dark = np.convolve(noise, np.ones(105) / 105, mode="same") * 5.0
    bright = np.convolve(noise, np.ones(14) / 14, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.4) * 0.32

def syn_tick(hi=True):
    d = int(0.045 * SR); t = np.arange(d) / SR
    f = 1920 if hi else 1380
    return (np.sin(2 * np.pi * f * t) * 0.4 + np.random.default_rng(5 if hi else 6).standard_normal(d) * 0.25) * np.exp(-t / 0.008)

def syn_sonar(f=1040, dur=0.72):
    d = int(dur * SR); t = np.arange(d) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t / 0.22) * 0.26

def main():
    voice = load_mono(PROJ / "public" / "mincemeat_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.14 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Dark WWII espionage underscore (D minor / Bb / Gm / A7) + subtle clockwork pulse
    t = np.arange(N) / SR
    bed = np.zeros(N, np.float32)
    chords = [
        (73.42, 146.83, 220.00, 261.63),  # Dm7
        (58.27, 116.54, 174.61, 220.00),  # Bbmaj7
        (49.00, 98.00, 146.83, 174.61),   # Gm7
        (55.00, 110.00, 164.81, 196.00),  # A7
    ]
    for ci, ch in enumerate(chords):
        env = np.clip(1 - np.abs(((t / 4.8 - ci + 0.5) % len(chords)) - 0.5), 0, 1) ** 1.6
        for f in ch:
            bed += env * (np.sin(2 * np.pi * f * t) + 0.22 * np.sin(2 * np.pi * 2 * f * t + 0.35))
    # subtle tension heartbeat pulse (120 BPM eighth-note thump under speech)
    pulse = np.sin(2 * np.pi * 62 * (t % 0.5)) * np.exp(-(t % 0.5) / 0.055) * 0.26
    bed = bed + pulse
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[:int(0.3 * SR)] *= np.linspace(0, 1, int(0.3 * SR))
    bed[-int(1.2 * SR):] *= np.linspace(1, 0, int(1.2 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "sonar": syn_sonar(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
        "shutter": load_mono(SFX_LIB / "camera_shutter.wav"),
        "splash": load_mono(SFX_LIB / "splash.wav"),
    }
    for k in ("pop", "click", "shutter", "splash"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Whooshes before fast scene/angle cuts
    for cut in [2.22, 5.28, 7.40, 10.94, 13.40, 15.34, 18.44, 21.08, 24.50, 26.20, 29.08, 32.94, 34.60, 38.54, 41.06, 45.54]:
        events.append(("wh", cut - 0.26, -9.0))
    # Sub booms on opening hook, stamp slams, deadly lie, bait worked, epilogue
    for bt in [0.02, 4.32, 5.46, 13.90, 25.32, 38.76, 45.54]:
        events.append(("boom", bt, -7.8))
    # Spy camera shutter when Spanish officials secretly copy letters
    events.append(("shutter", 35.98, -8.5))
    events.append(("shutter", 36.60, -10.5))
    # Submarine sonar + splash off Huelva coast
    events.append(("sonar", 29.42, -10.5))
    events.append(("splash", 30.88, -10.0))
    events.append(("sonar", 31.96, -12.0))
    # Map pins & counter pops
    for mp in [7.60, 8.52, 26.50, 27.74, 29.60, 31.10, 41.30, 43.24, 44.12]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -10.5))
    # Typewriter ticks on LowerThird slugs
    for t0 in [0.25, 5.55, 11.20, 18.65, 21.30, 33.15, 34.85, 38.80]:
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

    out_wav = PROJ / "public" / "mincemeat_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")

if __name__ == "__main__":
    main()
