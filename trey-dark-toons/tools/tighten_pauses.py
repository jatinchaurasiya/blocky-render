"""Shortens pauses AND trims leading silence in a voice-over without touching speech.
usage: python tighten_pauses.py <in.wav> <words.json> <out.wav> [--target 0.15] [--threshold -38] [--max-lead 0.03]

Upgrades over v1:
- Hard-caps every silence gap above --target (instead of gentle median scaling that left 0.5-1.2s dead air).
- Uses -38 dBFS default threshold so faint TTS room tone / breath tails don't defeat pause detection.
- Trims leading silence before word 0 so Frame 0 speech hits inside 30ms (critical for Shorts VVSA).
- Keeps 55ms speech guard margins + 8ms crossfades so plosives and tails never clip.
Run align.py again on the result."""
import json
import subprocess
import sys
import wave
import imageio_ffmpeg
import numpy as np

args = sys.argv[1:]
target = 0.15
threshold = -38.0
max_lead = 0.03

def pop_flag(name, cast, default):
    if name in args:
        i = args.index(name)
        val = cast(args[i + 1])
        del args[i : i + 2]
        return val
    return default

target = pop_flag("--target", float, target)
threshold = pop_flag("--threshold", float, threshold)
max_lead = pop_flag("--max-lead", float, max_lead)

src, wj, out = args
sr = 48000
raw = subprocess.run(
    [imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", src, "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
    capture_output=True,
    check=True,
).stdout
a = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
words = json.load(open(wj, encoding="utf-8"))["words"]

hop = sr // 200  # 5 ms
n = len(a) // hop
db = 20 * np.log10(np.sqrt((a[: n * hop].reshape(n, hop) ** 2).mean(axis=1)) + 1e-9)
quiet = db < threshold

cuts = []
margin = int(0.055 * sr)
fade = int(0.008 * sr)

# 1. Trim leading dead air so Frame 0 voice hits instantaneously.
first_loud = int(np.argmax(~quiet)) if (~quiet).any() else 0
lead_cut = max(0, first_loud * hop - int(max_lead * sr))
if lead_cut > int(0.02 * sr):
    cuts.append((0, lead_cut))

# 2. Hard-cap every silent stretch between words to `target`.
gaps = [(words[i]["end"], words[i + 1]["t"]) for i in range(len(words) - 1)]
for end, start in gaps:
    if start - end < target + 0.04:
        continue
    lo = max(0, int((end - 0.08) * 200))
    hi = min(n, int((start + 0.08) * 200))
    best, run = (0, 0), None
    for k in range(lo, hi + 1):
        q = k < hi and quiet[k]
        if q and run is None:
            run = k
        if not q and run is not None:
            if k - run > best[1] - best[0]:
                best = (run, k)
            run = None
    s0, s1 = best[0] * hop, best[1] * hop
    sil = (s1 - s0) / sr
    if sil <= target + 0.03:
        continue
    # Remove from the middle so both speech edges keep at least `margin`.
    max_removable = max(0.0, sil - 2 * margin / sr)
    remove = min(sil - target, max_removable)
    if remove < 0.03:
        continue
    mid = (s0 + s1) // 2
    r = int(remove * sr)
    c0, c1 = mid - r // 2, mid - r // 2 + r
    if c0 > lead_cut:
        cuts.append((c0, c1))

# 3. Trim trailing dead silence past 180ms after speech end.
if (~quiet).any():
    last_loud = n - 1 - int(np.argmax((~quiet)[::-1]))
    tail_start = min(len(a), (last_loud + 1) * hop + int(0.18 * sr))
    if len(a) - tail_start > int(0.08 * sr):
        cuts.append((tail_start, len(a)))

cuts.sort()
merged = []
for c0, c1 in cuts:
    if merged and c0 <= merged[-1][1]:
        merged[-1] = (merged[-1][0], max(merged[-1][1], c1))
    else:
        merged.append((c0, c1))

pieces, pos = [], 0
for c0, c1 in merged:
    if c0 > pos:
        seg = a[pos:c0].copy()
        if len(seg) > fade and c0 < len(a):
            seg[-fade:] *= np.linspace(1, 0, fade)
        pieces.append(seg)
    pos = c1
    if pos < len(a) and len(a) - pos > fade and c0 > 0:
        a[pos : pos + fade] *= np.linspace(0, 1, fade)
if pos < len(a):
    pieces.append(a[pos:])

o = np.concatenate(pieces) if pieces else a
with wave.open(out, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(sr)
    w.writeframes((np.clip(o, -1, 1) * 32767).astype(np.int16).tobytes())

removed_s = sum(c1 - c0 for c0, c1 in merged) / sr
max_db = (
    max(20 * np.log10(np.abs(a[c0:c1]).max() + 1e-9) for c0, c1 in merged)
    if merged
    else -99.0
)
print(
    f"threshold={threshold:.0f}dB target={target:.2f}s | {len(merged)} cuts, "
    f"{removed_s:.2f}s removed | {len(a)/sr:.2f}s -> {len(o)/sr:.2f}s | "
    f"loudest cut={max_db:.1f} dBFS"
)
