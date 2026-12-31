"""Mix public/charlie_v2_narration.mp3 + tense Berlin standoff underscore + synced SFX
into public/charlie_v2_mix.wav (40.00s, 48kHz stereo, SFX capped at <= -8 dB under voice peak).
"""
import math
import subprocess
import wave
from pathlib import Path
import numpy as np

PROJ = Path(__file__).resolve().parent
SFX_LIB = PROJ / "sfx"
SR = 48000
LEN = 40.00
N = int(LEN * SR)


def load_mono(path, sr=SR):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    return np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0


def syn_boom(dur=1.25):
    d = int(dur * SR)
    t = np.arange(d) / SR
    freq = 36 + 84 * np.exp(-t / 0.065)
    body = np.sin(2 * np.pi * np.cumsum(freq) / SR) * np.exp(-t / 0.38)
    punch = np.random.default_rng(811).standard_normal(d) * np.exp(-t / 0.016) * 0.36
    return (body + punch) * 0.65


def syn_whoosh(dur=0.38):
    d = int(dur * SR)
    t = np.arange(d) / SR
    noise = np.random.default_rng(813).standard_normal(d)
    dark = np.convolve(noise, np.ones(90) / 90, mode="same") * 4.5
    bright = np.convolve(noise, np.ones(12) / 12, mode="same") * 1.8
    sw = np.sin(np.pi * t / dur) ** 2
    return (dark * (1 - sw) + bright * sw) * (np.sin(np.pi * t / dur) ** 1.35) * 0.30


def syn_tick(hi=True):
    d = int(0.05 * SR)
    t = np.arange(d) / SR
    f = 2100 if hi else 1480
    return (np.sin(2 * np.pi * f * t) * 0.45 + np.random.default_rng(91 if hi else 92).standard_normal(d) * 0.22) * np.exp(-t / 0.009)


def syn_tank_rumble(dur=2.2):
    d = int(dur * SR)
    t = np.arange(d) / SR
    f = 42 + 6 * np.sin(2 * np.pi * 1.7 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    chug = np.sin(ph) * 0.48 + np.sin(2 * ph) * 0.28 + np.sin(3 * ph) * 0.16
    n = np.convolve(np.random.default_rng(817).standard_normal(d), np.ones(36) / 36, mode="same") * 2.1
    env = np.minimum(1, t / 0.22) * np.minimum(1, (dur - t) / 0.28)
    return (chug + n * 0.28) * env * 0.30


def syn_shell_clank(dur=0.45):
    d = int(dur * SR)
    t = np.arange(d) / SR
    n = np.random.default_rng(819).standard_normal(d)
    hit = n * np.exp(-t / 0.014) * 0.50
    bell = (np.sin(2 * np.pi * 540 * t) * 0.45 + np.sin(2 * np.pi * 1240 * t) * 0.30) * np.exp(-t / 0.13)
    return (hit + bell) * 0.48


def syn_phone_ring(dur=0.62):
    d = int(dur * SR)
    t = np.arange(d) / SR
    bell = np.sin(2 * np.pi * 1120 * t) * 0.45 + np.sin(2 * np.pi * 1500 * t) * 0.35
    pulse = 0.5 + 0.5 * np.sin(2 * np.pi * 18 * t)
    env = np.minimum(1, t / 0.02) * np.minimum(1, (dur - t) / 0.05)
    return bell * pulse * env * 0.24


def syn_clock_beat(dur=0.14):
    d = int(dur * SR)
    t = np.arange(d) / SR
    thump = np.sin(2 * np.pi * 68 * t) * np.exp(-t / 0.045) * 0.55
    click = np.sin(2 * np.pi * 1850 * t) * np.exp(-t / 0.006) * 0.32
    return thump + click


def main():
    voice = load_mono(PROJ / "public" / "charlie_v2_narration.mp3")[:N]
    voice = np.pad(voice, (0, max(0, N - len(voice))))
    rms_v = float(np.sqrt((voice[np.abs(voice) > 1e-4] ** 2).mean() + 1e-12))
    voice *= 0.145 / rms_v
    v_max = float(np.abs(voice).max())
    if v_max > 0.85:
        voice *= 0.85 / v_max
    voice_peak_db = 20 * math.log10(max(1e-6, float(np.abs(voice).max())))

    # Tight D-minor Cold War rhythmic underscore (loop-friendly fade)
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
    # Subtle drop-out at 23.74..25.45 ("One second. Two seconds.") for suspense
    pulse = np.sin(2 * np.pi * 54 * (t % 0.50)) * np.exp(-(t % 0.50) / 0.05) * 0.28
    bed = bed + pulse
    suspense_duck = np.where((t >= 23.5) & (t <= 25.45), 0.25, 1.0)
    bed *= suspense_duck
    bed *= 0.020 / max(1e-6, float(np.sqrt((bed ** 2).mean())))
    bed[: int(0.15 * SR)] *= np.linspace(0, 1, int(0.15 * SR))
    bed[-int(0.35 * SR) :] *= np.linspace(1, 0, int(0.35 * SR))

    clips = {
        "boom": syn_boom(),
        "wh": syn_whoosh(),
        "tick": syn_tick(True),
        "tock": syn_tick(False),
        "tank": syn_tank_rumble(),
        "clank": syn_shell_clank(),
        "ring": syn_phone_ring(),
        "beat": syn_clock_beat(),
        "pop": load_mono(SFX_LIB / "pop_soft_in.wav"),
        "click": load_mono(SFX_LIB / "click.wav"),
    }
    for k in ("pop", "click"):
        c = clips[k]
        clips[k] = c / max(1e-6, float(np.abs(c).max()))

    events = []
    # Immediate Frame-0 hook impact (boom + metallic cannon clank)
    events.append(("boom", 0.01, -7.8))
    events.append(("clank", 0.03, -9.8))

    # Crisp whooshes right before every fast visual cut
    cuts = [1.84, 3.14, 5.10, 7.20, 8.82, 10.46, 12.98, 14.64, 16.40, 18.22, 19.42, 21.08, 23.74, 25.52, 27.90, 30.52, 33.15, 35.80, 37.72]
    for c in cuts:
        events.append(("wh", max(0.0, c - 0.18), -10.0))

    # Narrative sub-booms
    for bt in [6.26, 8.86, 18.24, 33.16, 37.74]:
        events.append(("boom", bt, -8.2))

    # Tank rumbles & shell chamber clank
    events.append(("tank", 0.25, -11.2))
    events.append(("clank", 11.82, -8.8))  # "live shells chambered"
    events.append(("tank", 25.80, -10.5))  # Soviet tank reverses
    events.append(("tank", 28.90, -10.8))  # American tank matches it

    # Kennedy back-channel phone ring
    events.append(("ring", 16.55, -10.2))

    # Suspense countdown heartbeat ("One second. Two seconds.")
    events.append(("beat", 23.74, -8.5))
    events.append(("beat", 24.46, -8.5))

    # Aerial map pin pops
    for mp in [3.35, 3.85, 4.20, 30.78, 31.35]:
        events.append(("pop" if int(mp * 10) % 2 else "click", mp, -11.0))

    # Subtle typewriter ticks on lower-thirds
    for t0 in [8.96, 19.52]:
        for k in range(4):
            events.append(("tock" if k % 2 else "tick", t0 + k * 0.07, -14.5))

    sfx = np.zeros(N, np.float32)
    for kind, at_s, db in events:
        i0 = max(0, int(at_s * SR))
        if i0 >= N:
            continue
        w = clips[kind] * (10 ** (db / 20.0))
        w = w[: N - i0]
        sfx[i0 : i0 + len(w)] += w

    sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))
    if sfx_peak_db > voice_peak_db - 8.0:
        sfx *= 10 ** ((voice_peak_db - 8.2 - sfx_peak_db) / 20.0)
        sfx_peak_db = 20 * math.log10(max(1e-6, float(np.abs(sfx).max())))

    mix = voice + bed + sfx
    peak = float(np.abs(mix).max())
    if peak > 0.89:
        mix *= 0.89 / peak

    out_wav = PROJ / "public" / "charlie_v2_mix.wav"
    with wave.open(str(out_wav), "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        st = np.column_stack([mix, mix])
        w.writeframes((np.clip(st, -1, 1) * 32767).astype(np.int16).tobytes())

    print(f"voice peak: {voice_peak_db:.1f} dBFS | sfx stem peak: {sfx_peak_db:.1f} dBFS ({len(events)} events) | wrote {out_wav}")


if __name__ == "__main__":
    main()
