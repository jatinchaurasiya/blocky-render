"""Generate narration.wav via OpenRouter fish-audio/s3-pro:free.
Reads OPENROUTER_API_KEY from env or ./.env (workspace root) or project .env.
Chunks script.txt by sentences, synthesizes each chunk, concatenates to WAV 48k mono.
"""
import json, os, re, subprocess, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PROJ = Path(__file__).resolve().parent
MODEL = "fish-audio/s3-pro:free"
SPEED = float(os.environ.get("TTS_SPEED", "1.4"))  # channel default (locked 2026-12-19)

def load_key():
    if os.environ.get("OPENROUTER_API_KEY"):
        return os.environ["OPENROUTER_API_KEY"]
    for p in [ROOT / ".env", PROJ / ".env", Path.home() / ".config/opencode/openrouter.env"]:
        if p.exists():
            for line in p.read_text().splitlines():
                m = re.match(r"\s*OPENROUTER_API_KEY\s*=\s*(\S+)", line)
                if m:
                    return m.group(1).strip().strip('"').strip("'")
    sys.exit("OPENROUTER_API_KEY not found (env, workspace .env, project .env, or ~/.config/opencode/openrouter.env)")

NUM = {"0":"zero","1":"one","2":"two","3":"three","4":"four","5":"five","6":"six","7":"seven","8":"eight","9":"nine",
       "10":"ten","11":"eleven","12":"twelve","13":"thirteen","40":"forty","60":"sixty","99":"ninety-nine"}
def speakable(text):
    text = re.sub(r"\d+", lambda m: NUM.get(m.group(0), m.group(0)), text)
    text = text.replace('"', "")
    return re.sub(r"\s+", " ", text).strip()

def chunks(sentences, limit=550):
    out, cur = [], ""
    for s in sentences:
        if len(cur) + len(s) + 1 > limit and cur:
            out.append(cur); cur = s
        else:
            cur = (cur + " " + s).strip()
    if cur: out.append(cur)
    return out

def synth(text, key, dest):
    body = json.dumps({"model": MODEL, "input": text, "response_format": "mp3",
                       "speed": SPEED, "provider": {"only": ["fish-audio"]}}).encode()
    req = urllib.request.Request("https://openrouter.ai/api/v1/audio/speech", data=body,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        sys.exit(f"OpenRouter HTTP {e.code}: {e.read().decode()[:500]}")
    dest.write_bytes(data)
    print("chunk", dest.name, len(data), "bytes; gen-id header unavailable")

def main():
    key = load_key()
    raw = (PROJ / "script.txt").read_text()
    flat = re.sub(r"\s+", " ", raw).strip()
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", flat) if s.strip()]
    parts = chunks([speakable(s) for s in sents])
    print(f"{len(parts)} chunks, speed={SPEED}")
    audio_dir = PROJ / "audio"; audio_dir.mkdir(exist_ok=True)
    mp3s = []
    for i, part in enumerate(parts):
        mp3 = audio_dir / f"chunk{i}.mp3"
        if not mp3.exists():
            print("chunk", i, "chars", len(part))
            synth(part, key, mp3)
        mp3s.append(mp3)
    concat_list = audio_dir / "concat.txt"
    concat_list.write_text("".join(f"file '{p.resolve()}'\n" for p in mp3s))
    out = audio_dir / "narration_raw.wav"
    subprocess.run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list),
                    "-ar", "48000", "-ac", "1", str(out)], check=True, capture_output=True)
    subprocess.run(["ffmpeg", "-y", "-i", str(out), "-ar", "48000", "-ac", "1",
                    str(audio_dir / "narration.wav")], check=True, capture_output=True)
    print("wrote", audio_dir / "narration.wav")

if __name__ == "__main__":
    main()
