"""Synthesize three-questions narration via OpenRouter heygen/heygen-voice-1-turbo:free,
apply crisp tempo boost (atempo=1.10), tighten dead pauses (target=0.17s),
encode 48kHz stereo public/videos/three-questions/narration.mp3, and align words.json.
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

VIDEO_DIR = Path(__file__).resolve().parent
HL_DIR = VIDEO_DIR.parents[1]
ROOT = HL_DIR.parent
PUB_DIR = HL_DIR / "public" / "videos" / "three-questions"
MODEL = "heygen/heygen-voice-1-turbo:free"
VOICE = os.environ.get("TTS_VOICE", "gareth")
TEMPO = float(os.environ.get("TTS_TEMPO", "1.10"))
PAUSE_TARGET = float(os.environ.get("PAUSE_TARGET", "0.17"))

def load_key() -> str:
    if os.environ.get("OPENROUTER_API_KEY"):
        return os.environ["OPENROUTER_API_KEY"]
    for p in [ROOT / ".env", HL_DIR / ".env"]:
        if p.exists():
            for line in p.read_text().splitlines():
                m = re.match(r"\s*OPENROUTER_API_KEY\s*=\s*(\S+)", line)
                if m:
                    return m.group(1).strip().strip('"').strip("'")
    sys.exit("OPENROUTER_API_KEY not found")

def speakable(line: str) -> str:
    s = line.replace("।", ".").replace(":", ",").replace("—", ", ")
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
    print("wrote", dest.name, len(data), "bytes", flush=True)

def main():
    key = load_key()
    raw_lines = [l.strip() for l in (VIDEO_DIR / "script.txt").read_text(encoding="utf-8").splitlines() if l.strip()]
    lines = [speakable(l) for l in raw_lines]

    audio_dir = PUB_DIR / "chunks"
    if audio_dir.exists() and "--reuse" not in sys.argv:
        shutil.rmtree(audio_dir)
    audio_dir.mkdir(parents=True, exist_ok=True)

    parts, cur = [], ""
    for l in lines:
        if len(cur) + len(l) + 1 > 240 and cur:
            parts.append(cur)
            cur = l
        else:
            cur = (cur + " " + l).strip()
    if cur:
        parts.append(cur)

    print(f"{len(parts)} chunks via {MODEL} (voice={VOICE}, tempo={TEMPO}, pause_target={PAUSE_TARGET}s)", flush=True)
    pcms = []
    for i, part in enumerate(parts):
        pcm = audio_dir / f"chunk{i}.pcm"
        if not pcm.exists():
            print(f"chunk {i}: {len(part)} chars -> {part}", flush=True)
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
        ["ffmpeg", "-y", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", str(raw_all),
         "-af", f"atempo={TEMPO}", "-ar", "48000", "-ac", "1", str(fast_wav)],
        check=True,
        capture_output=True,
    )

    py = str(ROOT / ".venv" / "bin" / "python")
    if not Path(py).exists():
        py = sys.executable

    subprocess.run([py, str(HL_DIR / "tools" / "align_hi.py"), str(fast_wav), str(VIDEO_DIR / "script.txt"), str(raw_words)], check=True)
    subprocess.run([py, str(HL_DIR / "tools" / "tighten_pauses.py"), str(fast_wav), str(raw_words), str(tight_wav), "--target", str(PAUSE_TARGET)], check=True)

    out_mp3 = PUB_DIR / "narration.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(tight_wav), "-ar", "48000", "-ac", "2", "-b:a", "192k", str(out_mp3)],
        check=True,
        capture_output=True,
    )
    subprocess.run([py, str(HL_DIR / "tools" / "align_hi.py"), str(out_mp3), str(VIDEO_DIR / "script.txt"), str(VIDEO_DIR / "words.json")], check=True)
    print(f"wrote {out_mp3} + words.json", flush=True)

if __name__ == "__main__":
    main()
