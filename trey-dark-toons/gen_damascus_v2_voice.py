"""Synthesize high-retention 1980 Damascus Titan II v2 narration via OpenRouter
heygen/heygen-voice-1-turbo:free, run audit_short.py pre-TTS gate, apply atempo=1.16 +
tighten_pauses (-38dB, target=0.15s, max-lead=0.03s), write narration + words.json.
"""
import json, os, re, shutil, subprocess, sys, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJ = Path(__file__).resolve().parent
MODEL = "heygen/heygen-voice-1-turbo:free"
VOICE = os.environ.get("TTS_VOICE", "gareth")
TEMPO = float(os.environ.get("TTS_TEMPO", "1.16"))
PAUSE_TARGET = float(os.environ.get("PAUSE_TARGET", "0.15"))
PAUSE_THRESHOLD = float(os.environ.get("PAUSE_THRESHOLD", "-38"))
HOOK = "1 WRENCH: 600x BLAST"
TITLE = "One Dropped Wrench Almost Blew Up Arkansas #shorts"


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
    s = line.replace("—", ", ").replace("AM", "A M")
    return re.sub(r"\s+", " ", s).strip()


def synth(text, key, dest):
    body = json.dumps({"model": MODEL, "input": text, "voice": VOICE, "response_format": "pcm"}).encode()
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/audio/speech",
        data=body,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            dest.write_bytes(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"OpenRouter HTTP {e.code}: {e.read().decode()[:800]}")


def main():
    py = str(ROOT / ".venv" / "bin" / "python")
    if not Path(py).exists():
        py = sys.executable

    subprocess.run(
        [py, str(PROJ / "tools" / "audit_short.py"), str(PROJ / "damascus_v2_script.txt"),
         "--hook", HOOK, "--title", TITLE],
        check=True,
    )

    key = load_key()
    lines = [speakable(l) for l in (PROJ / "damascus_v2_script.txt").read_text().splitlines() if l.strip()]
    audio_dir = PROJ / "public" / "damascus_v2_chunks"
    if audio_dir.exists() and "--reuse" not in sys.argv:
        shutil.rmtree(audio_dir)
    audio_dir.mkdir(parents=True, exist_ok=True)

    parts, cur = [], ""
    for l in lines:
        if len(cur) + len(l) + 1 > 320 and cur:
            parts.append(cur); cur = l
        else:
            cur = (cur + " " + l).strip()
    if cur:
        parts.append(cur)

    print(f"{len(parts)} chunks via {MODEL} (voice={VOICE}, tempo={TEMPO}, target={PAUSE_TARGET}s, thr={PAUSE_THRESHOLD}dB)")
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

    sr = int(os.environ.get("PCM_SR", "44100"))
    fast_wav, tight_wav, raw_words = audio_dir / "fast.wav", audio_dir / "tight.wav", audio_dir / "raw_words.json"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "s16le", "-ar", str(sr), "-ac", "1", "-i", str(raw_all),
         "-af", f"atempo={TEMPO}", "-ar", "48000", "-ac", "1", str(fast_wav)],
        check=True, capture_output=True,
    )
    subprocess.run([py, str(PROJ / "tools" / "align.py"), str(fast_wav), str(PROJ / "damascus_v2_script.txt"), str(raw_words)], check=True)
    subprocess.run(
        [py, str(PROJ / "tools" / "tighten_pauses.py"), str(fast_wav), str(raw_words), str(tight_wav),
         "--target", str(PAUSE_TARGET), "--threshold", str(PAUSE_THRESHOLD), "--max-lead", "0.03"],
        check=True,
    )
    out_mp3 = PROJ / "public" / "damascus_v2_narration.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(tight_wav), "-ar", "48000", "-ac", "2", "-b:a", "192k", str(out_mp3)],
        check=True, capture_output=True,
    )
    subprocess.run([py, str(PROJ / "tools" / "align.py"), str(out_mp3), str(PROJ / "damascus_v2_script.txt"), str(PROJ / "damascus_v2_words.json")], check=True)
    subprocess.run(
        [py, str(PROJ / "tools" / "audit_short.py"), str(PROJ / "damascus_v2_script.txt"),
         "--words", str(PROJ / "damascus_v2_words.json"), "--hook", HOOK, "--title", TITLE],
        check=True,
    )
    print(f"wrote {out_mp3} + damascus_v2_words.json")


if __name__ == "__main__":
    main()
