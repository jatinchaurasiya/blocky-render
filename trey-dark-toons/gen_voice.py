"""Synthesize trey-dark-toons/public/narration.mp3 using OpenRouter heygen/heygen-voice-1-turbo:free."""
import json, os, re, subprocess, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJ = Path(__file__).resolve().parent
MODEL = "heygen/heygen-voice-1-turbo:free"

def load_key():
    if os.environ.get("OPENROUTER_API_KEY"):
        return os.environ["OPENROUTER_API_KEY"]
    for p in [ROOT / ".env", PROJ / ".env"]:
        if p.exists():
            for line in p.read_text().splitlines():
                m = re.match(r"\s*OPENROUTER_API_KEY\s*=\s*(\S+)", line)
                if m:
                    return m.group(1).strip().strip('"').strip("'")
    sys.exit("OPENROUTER_API_KEY not found")

def synth(text, key, dest):
    body = json.dumps({
        "model": MODEL,
        "input": text,
        "voice": "gareth",
        "response_format": "pcm",
    }).encode()
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/audio/speech",
        data=body,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            print("headers:", dict(r.headers))
            data = r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"OpenRouter HTTP {e.code}: {e.read().decode()[:800]}")
    dest.write_bytes(data)
    print("wrote", dest.name, len(data), "bytes")

def main():
    key = load_key()
    lines = [l.strip() for l in (PROJ / "script.txt").read_text().splitlines() if l.strip()]
    audio_dir = PROJ / "public" / "audio_chunks"
    audio_dir.mkdir(parents=True, exist_ok=True)
    parts = []
    cur = ""
    for l in lines:
        if len(cur) + len(l) + 1 > 500 and cur:
            parts.append(cur); cur = l
        else:
            cur = (cur + " " + l).strip()
    if cur:
        parts.append(cur)
    print(f"{len(parts)} chunks via {MODEL}")
    pcms = []
    for i, part in enumerate(parts):
        pcm = audio_dir / f"chunk{i}.pcm"
        if not pcm.exists():
            print(f"chunk {i}: {len(part)} chars")
            synth(part, key, pcm)
        pcms.append(pcm)
    raw_all = audio_dir / "all.pcm"
    with open(raw_all, "wb") as out:
        for p in pcms:
            out.write(p.read_bytes())
    # HeyGen PCM is typically 24000 Hz or 16000 Hz s16le mono; check size vs ~150-180 wpm
    total_samples = raw_all.stat().st_size // 2
    for sr in (16000, 22050, 24000, 44100, 48000):
        print(f"  if {sr} Hz: {total_samples / sr:.2f} s ({191 / (total_samples / sr) * 60:.0f} wpm)")
    sr = int(os.environ.get("PCM_SR", "44100"))
    out_mp3 = PROJ / "public" / "narration.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", str(raw_all), "-ar", "48000", "-ac", "2", "-b:a", "192k", str(out_mp3)],
        check=True, capture_output=True,
    )
    print(f"wrote {out_mp3} at {sr} Hz input")

if __name__ == "__main__":
    main()
