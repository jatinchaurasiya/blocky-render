"""Word timestamps for Hindi/Hinglish narration using faster-whisper, aligned to script.txt.
Handles mixed Devanagari + Latin words without stripping Unicode characters.
"""
import difflib
import json
import re
import subprocess
import sys
import unicodedata
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from faster_whisper import WhisperModel

def norm(s: str) -> str:
    s = unicodedata.normalize("NFC", s.lower())
    # Strip punctuation/symbols while keeping Devanagari marks, letters, and digits.
    out = []
    for ch in s:
        cat = unicodedata.category(ch)
        if cat[0] in ("L", "M", "N"):
            out.append(ch)
    return "".join(out)

def main():
    wav, script_path, out = sys.argv[1:4]
    raw = subprocess.run(
        [imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-i", wav, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"],
        capture_output=True,
        check=True,
    ).stdout
    audio = np.frombuffer(raw, np.int16).astype(np.float32) / 32768.0
    total_dur = len(audio) / 16000.0

    model_name = "small"
    if "--model" in sys.argv:
        mi = sys.argv.index("--model")
        model_name = sys.argv[mi + 1]
    model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=4)
    segs_gen, info = model.transcribe(
        audio,
        word_timestamps=True,
        vad_filter=True,
        beam_size=1,
        condition_on_previous_text=False,
        language="hi",
    )
    heard = []
    for s in segs_gen:
        print(f"  [{s.start:.2f}->{s.end:.2f}] {s.text.strip()}", flush=True)
        heard.extend(s.words or [])
    print(f"whisper ({model_name}) detected lang={info.language} ({info.language_probability:.2f}), heard {len(heard)} words, dur={total_dur:.2f}s", flush=True)

    # Split script into display words (keep non-empty tokens that contain letters or digits).
    script_tokens = [w for w in Path(script_path).read_text(encoding="utf-8").split() if norm(w)]
    a = [norm(w) for w in script_tokens]
    b = [norm(w.word) for w in heard]

    # Direct positional anchor pass + SequenceMatcher for exact Devanagari matches
    times = [None] * len(script_tokens)
    for tag, i0, i1, j0, j1 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tag == "equal":
            for k in range(i1 - i0):
                times[i0 + k] = (float(heard[j0 + k].start), float(heard[j0 + k].end))
        elif tag == "replace":
            # Same-length replace or proportional stretch across the heard span
            span_s = float(heard[j0].start)
            span_e = float(heard[j1 - 1].end)
            cnt = i1 - i0
            if cnt == j1 - j0:
                for k in range(cnt):
                    times[i0 + k] = (float(heard[j0 + k].start), float(heard[j0 + k].end))
            else:
                step = max(0.01, (span_e - span_s) / cnt)
                for k in range(cnt):
                    times[i0 + k] = (span_s + k * step, span_s + (k + 1) * step)

    # Interpolate any remaining gaps (e.g., pure insertions/deletions)
    missing = [i for i, t in enumerate(times) if t is None]
    for i in missing:
        p = next((k for k in range(i - 1, -1, -1) if times[k] is not None), None)
        n = next((k for k in range(i + 1, len(times)) if times[k] is not None and k not in missing), None)
        t0 = times[p][1] if p is not None else 0.0
        t1 = times[n][0] if n is not None else total_dur
        run = [k for k in missing if (p is None or k > p) and (n is None or k < n)]
        j = run.index(i)
        step = max(0.01, (t1 - t0) / len(run))
        times[i] = (t0 + j * step, t0 + (j + 1) * step)

    # End of speech = last loud window > -40 dBFS
    win = 320
    n_win = len(audio) // win
    rms = np.sqrt((audio[: n_win * win].reshape(n_win, win) ** 2).mean(axis=1) + 1e-12)
    loud = np.nonzero(20 * np.log10(rms) > -40)[0]
    speech_end = float((loud[-1] + 1) * win / 16000.0) if len(loud) else total_dur

    result = {
        "speech_end": round(speech_end, 3),
        "words": [
            {"w": w, "t": round(t[0], 3), "end": round(t[1], 3)}
            for w, t in zip(script_tokens, times)
        ],
        "heard_preview": " ".join(w.word.strip() for w in heard),
    }
    Path(out).write_text(json.dumps(result, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(script_tokens)} script words, {len(heard)} heard, {len(missing)} gap-interpolated; speech_end={speech_end:.2f}s")

if __name__ == "__main__":
    main()
