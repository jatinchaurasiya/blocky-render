"""Synthesize Hyperions Labs Maharashtra Clinic Compliance Short narration via
OpenRouter heygen/heygen-voice-1-turbo:free, apply subtle tempo boost (atempo=1.08),
tighten dead pauses (target=0.18s), encode 48kHz stereo public/hyperions_narration.mp3,
and write hyperions_words.json via tools/align_hi.py.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJ = Path(__file__).resolve().parent
MODEL = "heygen/heygen-voice-1-turbo:free"
VOICE = os.environ.get("TTS_VOICE", "gareth")
TEMPO = float(os.environ.get("TTS_TEMPO", "1.08"))
PAUSE_TARGET = float(os.environ.get("PAUSE_TARGET", "0.18"))

def load_key() -> str:
    if os.environ.get("OPENROUTER_API_KEY"):
        return os.environ["OPENROUTER_API_KEY"]
    for p in [ROOT / ".env", PROJ / ".env"]:
        if p.exists():
            for line in p.read_text().splitlines():
                m = re.match(r"\s*OPENROUTER_API_KEY\s*=\s*(\S+)", line)
                if m:
                    return m.group(1).strip().strip('"').strip("'")
    sys.exit("OPENROUTER_API_KEY not found")

def speakable(line: str) -> str:
    s = line.replace("₹50,000", "पचास हज़ार रुपये")
    s = s.replace("।", ".")
    return re.sub(r"\s+", " ", s).strip()

def synth(text: str, key: str, dest: Path):
    body = json.dumps({
        "model": MODEL,
        "input": text,
        "voice": VOICE,
        "response_format": "pcm",
    }).encode("utf-8")
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/audio/speech",
        data=body,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"OpenRouter HTTP {e.code}: {e.read().decode()[:800]}")
    dest.write_bytes(data)
    print("wrote", dest.name, len(data), "bytes")

def main():
    key = load_key()
    raw_lines = [l.strip() for l in (PROJ / "hyperions_script.txt").read_text(encoding="utf-8").splitlines() if l.strip()]
    lines = [speakable(l) for l in raw_lines]

    audio_dir = PROJ / "public" / "hyperions_chunks"
    if audio_dir.exists() and "--reuse" not in sys.argv:
        shutil.rmtree(audio_dir)
    audio_dir.mkdir(parents=True, exist_ok=True)

    # Chunk neatly into ~260-320 char chunks along sentence boundaries
    parts, cur = [], ""
    for l in lines:
        if len(cur) + len(l) + 1 > 280 and cur:
            parts.append(cur)
            cur = l
        else:
            cur = (cur + " " + l).strip()
    if cur:
        parts.append(cur)

    print(f"{len(parts)} chunks via {MODEL} (voice={VOICE}, tempo={TEMPO}, pause_target={PAUSE_TARGET}s)")
    pcms = []
    for i, part in enumerate(parts):
        pcm = audio_dir / f"chunk{i}.pcm"
        if not pcm.exists():
            print(f"chunk {i}: {len(part)} chars -> {part}")
            synth(part, key, pcm)
        pcms.append(pcm)

    raw_all = audio_dir / "all.pcm"
    with open(raw_all, "wb") as out:
        for p in pcms:
            out.write(p.read_bytes())

    sr = int(os.environ.get("PCM_SR", "44100"))
    fast_wav = audio_dir / "fast.wav"
    tight_wav = audio_dir / "tight.wav"
    raw_words = audio_dir / "raw_words.json"

    subprocess.run(
        [
            "ffmpeg", "-y", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", str(raw_all),
            "-af", f"atempo={TEMPO}", "-ar", "48000", "-ac", "1", str(fast_wav),
        ],
        check=True,
        capture_output=True,
    )

    py = str(ROOT / ".venv" / "bin" / "python")
    if not Path(py).exists():
        py = sys.executable

    subprocess.run([py, str(PROJ / "tools" / "align_hi.py"), str(fast_wav), str(PROJ / "hyperions_script.txt"), str(raw_words)], check=True)
    subprocess.run([py, str(PROJ / "tools" / "tighten_pauses.py"), str(fast_wav), str(raw_words), str(tight_wav), "--target", str(PAUSE_TARGET)], check=True)

    out_mp3 = PROJ / "public" / "hyperions_narration.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(tight_wav), "-ar", "48000", "-ac", "2", "-b:a", "192k", str(out_mp3)],
        check=True,
        capture_output=True,
    )
    subprocess.run([py, str(PROJ / "tools" / "align_hi.py"), str(out_mp3), str(PROJ / "hyperions_script.txt"), str(PROJ / "hyperions_words.json")], check=True)
    print(f"wrote {out_mp3} + hyperions_words.json")

if __name__ == "__main__":
    main()
