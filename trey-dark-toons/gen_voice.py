"""Synthesize fast-paced, high-retention Short narration via OpenRouter heygen/heygen-voice-1-turbo:free,
apply crisp tempo boost (atempo=1.14) and silence tightening (tighten_pauses.py --target 0.18),
and write 48kHz stereo public/narration.mp3 + aligned words.json.
"""
import json, os, re, shutil, subprocess, sys, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJ = Path(__file__).resolve().parent
MODEL = "heygen/heygen-voice-1-turbo:free"
VOICE = os.environ.get("TTS_VOICE", "gareth")
TEMPO = float(os.environ.get("TTS_TEMPO", "1.14"))
PAUSE_TARGET = float(os.environ.get("PAUSE_TARGET", "0.18"))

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

def speakable(line: str) -> str:
    s = line.replace("—", ", ").replace("ß", "ss").replace("Straße", "Strasse")
    s = s.replace("1989", "nineteen eighty-nine")
    s = s.replace("6:53 PM", "six fifty-three P M")
    s = s.replace("11:30 PM", "eleven thirty P M")
    s = s.replace("9th", "ninth")
    return re.sub(r"\s+", " ", s).strip()

def synth(text, key, dest):
    body = json.dumps({
        "model": MODEL,
        "input": text,
        "voice": VOICE,
        "response_format": "pcm",
    }).encode()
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
    lines = [speakable(l) for l in (PROJ / "script.txt").read_text().splitlines() if l.strip()]
    audio_dir = PROJ / "public" / "audio_chunks"
    if audio_dir.exists() and "--reuse" not in sys.argv:
        shutil.rmtree(audio_dir)
    audio_dir.mkdir(parents=True, exist_ok=True)

    # Keep short-attention micro-chunks (<= 320 chars) so energy stays high per line
    parts, cur = [], ""
    for l in lines:
        if len(cur) + len(l) + 1 > 320 and cur:
            parts.append(cur); cur = l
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

    # 1) Decode & apply pitch-preserving tempo boost for crisp Shorts cadence
    subprocess.run(
        ["ffmpeg", "-y", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", str(raw_all),
         "-af", f"atempo={TEMPO}", "-ar", "48000", "-ac", "1", str(fast_wav)],
        check=True, capture_output=True,
    )

    py = str(ROOT / ".venv" / "bin" / "python")
    if not Path(py).exists():
        py = sys.executable

    # 2) Initial alignment to detect inter-word gaps
    subprocess.run([py, str(ROOT / "scripts" / "align.py"), str(fast_wav), str(PROJ / "script.txt"), str(raw_words)], check=True)

    # 3) Tighten pauses to target (removes sluggish breathing gaps without touching speech)
    subprocess.run([py, str(PROJ / "tools" / "tighten_pauses.py"), str(fast_wav), str(raw_words), str(tight_wav), "--target", str(PAUSE_TARGET)], check=True)

    # 4) Re-encode 48kHz stereo MP3 + final frame-locked alignment
    out_mp3 = PROJ / "public" / "narration.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(tight_wav), "-ar", "48000", "-ac", "2", "-b:a", "192k", str(out_mp3)],
        check=True, capture_output=True,
    )
    subprocess.run([py, str(ROOT / "scripts" / "align.py"), str(out_mp3), str(PROJ / "script.txt"), str(PROJ / "words.json")], check=True)
    print(f"wrote {out_mp3} + words.json")

if __name__ == "__main__":
    main()
