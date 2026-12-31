"""Scaffold a new trey-dark-toons v2 Short with every retention, safe-zone, and audit guardrail pre-wired.

Never copy legacy v1 desk-opener scripts (charlie/palomares/tape/etc.) — use this generator instead.
Reference implementation: src/charlie_v2/CharlieV2Film.tsx

Usage:
  python3 tools/new_short_v2.py <slug> --hook "5 YARDS TO WWIII" --title "Short Title #shorts" --archetype in-media-res

Generates (without overwriting existing files):
  - <slug>_script.txt            (v2 30-42s script skeleton)
  - gen_<slug>_voice.py          (runs audit_short.py gate -> OpenRouter TTS -> atempo=1.16 -> tighten_pauses -38dB/0.15s)
  - make_<slug>_captions.py      (em-dash safe word-by-word captions + 0.50s loop tail)
  - src/<slug>/<Slug>Film.tsx    (Frame-0 <HookBanner>, <ShortsSlug>, <ShortsLowerThird>, balanced lighting note)
"""
import argparse
import re
from pathlib import Path

PROJ = Path(__file__).resolve().parents[1]
ARCHETYPES = ["in-media-res", "macro-prop", "map-slam", "two-char"]


def pascal(slug: str) -> str:
    return "".join(p.capitalize() for p in re.split(r"[^a-zA-Z0-9]+", slug) if p)


def write_if_missing(path: Path, content: str):
    if path.exists():
        print(f"SKIP (exists): {path.relative_to(PROJ)}")
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    print(f"WROTE: {path.relative_to(PROJ)}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug", help="Short lowercase identifier, e.g. able_archer_v2")
    ap.add_argument("--hook", default="REPLACE HOOK TEXT", help="3-5 word Frame-0 HookBanner")
    ap.add_argument("--title", default="Replace Short Title #shorts", help="Title (<=60 chars + #shorts)")
    ap.add_argument("--archetype", choices=ARCHETYPES, default="in-media-res", help="Rotate so consecutive Shorts differ!")
    args = ap.parse_args()

    slug = re.sub(r"[^a-z0-9_]", "_", args.slug.lower()).strip("_")
    cls = pascal(slug)
    upper = slug.upper()

    write_if_missing(
        PROJ / f"{slug}_script.txt",
        f"""Write a 5-9 word concrete hook here without starting with "In [YEAR]".
Escalate the stakes immediately instead of dropping a standalone date line.
Use short clauses connected by but, until, instead, or only one.
Keep total length to 95-130 words (30-42s at ~190 WPM).
End with a quick "Follow and subscribe for daily dark history" CTA + loop-back line?
""",
    )

    write_if_missing(
        PROJ / f"gen_{slug}_voice.py",
        f'''"""v2 TTS pipeline for {slug}: runs audit_short.py BEFORE spending TTS credits,
applies atempo=1.16 + tighten_pauses (-38dB, target=0.15s, max-lead=0.03s), writes narration + words.json.
"""
import json, os, re, shutil, subprocess, sys, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJ = Path(__file__).resolve().parent
SLUG = "{slug}"
MODEL = "heygen/heygen-voice-1-turbo:free"
VOICE = os.environ.get("TTS_VOICE", "gareth")
TEMPO = float(os.environ.get("TTS_TEMPO", "1.16"))
PAUSE_TARGET = float(os.environ.get("PAUSE_TARGET", "0.15"))
PAUSE_THRESHOLD = float(os.environ.get("PAUSE_THRESHOLD", "-38"))


def load_key():
    if os.environ.get("OPENROUTER_API_KEY"):
        return os.environ["OPENROUTER_API_KEY"]
    for p in [ROOT / ".env", PROJ / ".env"]:
        if p.exists():
            for line in p.read_text().splitlines():
                m = re.match(r"\\s*OPENROUTER_API_KEY\\s*=\\s*(\\S+)", line)
                if m:
                    return m.group(1).strip().strip('"').strip("'")
    sys.exit("OPENROUTER_API_KEY not found")


def speakable(line: str) -> str:
    return re.sub(r"\\s+", " ", line.replace("—", ", ").replace("...", ", ")).strip()


def synth(text, key, dest):
    body = json.dumps({{"model": MODEL, "input": text, "voice": VOICE, "response_format": "pcm"}}).encode()
    req = urllib.request.Request(
        "https://openrouter.ai/api/v1/audio/speech",
        data=body,
        headers={{"Authorization": f"Bearer {{key}}", "Content-Type": "application/json"}},
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            dest.write_bytes(r.read())
    except urllib.error.HTTPError as e:
        sys.exit(f"OpenRouter HTTP {{e.code}}: {{e.read().decode()[:800]}}")


def main():
    py = str(ROOT / ".venv" / "bin" / "python")
    if not Path(py).exists():
        py = sys.executable

    # Mandatory v2 pre-TTS script gate
    subprocess.run(
        [py, str(PROJ / "tools" / "audit_short.py"), str(PROJ / f"{{SLUG}}_script.txt"),
         "--hook", {args.hook!r}, "--title", {args.title!r}],
        check=True,
    )

    key = load_key()
    lines = [speakable(l) for l in (PROJ / f"{{SLUG}}_script.txt").read_text().splitlines() if l.strip()]
    audio_dir = PROJ / "public" / f"{{SLUG}}_chunks"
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

    pcms = []
    for i, part in enumerate(parts):
        pcm = audio_dir / f"chunk{{i}}.pcm"
        if not pcm.exists():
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
         "-af", f"atempo={{TEMPO}}", "-ar", "48000", "-ac", "1", str(fast_wav)],
        check=True, capture_output=True,
    )
    subprocess.run([py, str(PROJ / "tools" / "align.py"), str(fast_wav), str(PROJ / f"{{SLUG}}_script.txt"), str(raw_words)], check=True)
    subprocess.run(
        [py, str(PROJ / "tools" / "tighten_pauses.py"), str(fast_wav), str(raw_words), str(tight_wav),
         "--target", str(PAUSE_TARGET), "--threshold", str(PAUSE_THRESHOLD), "--max-lead", "0.03"],
        check=True,
    )
    out_mp3 = PROJ / "public" / f"{{SLUG}}_narration.mp3"
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(tight_wav), "-ar", "48000", "-ac", "2", "-b:a", "192k", str(out_mp3)],
        check=True, capture_output=True,
    )
    subprocess.run([py, str(PROJ / "tools" / "align.py"), str(out_mp3), str(PROJ / f"{{SLUG}}_script.txt"), str(PROJ / f"{{SLUG}}_words.json")], check=True)
    subprocess.run(
        [py, str(PROJ / "tools" / "audit_short.py"), str(PROJ / f"{{SLUG}}_script.txt"),
         "--words", str(PROJ / f"{{SLUG}}_words.json"), "--hook", {args.hook!r}, "--title", {args.title!r}],
        check=True,
    )


if __name__ == "__main__":
    main()
''',
    )

    write_if_missing(
        PROJ / f"make_{slug}_captions.py",
        f'''"""Build src/{slug}/{cls}Words.ts from {slug}_words.json (em-dash safe + 0.50s loop tail)."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "{slug}_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = []
HOT_UPPER = set()


def fmt(raw: str):
    bare = re.sub(r"[^\\w'’.-]", "", raw.replace("’", "'"), flags=re.UNICODE).strip(".")
    low = bare.lower()
    if not bare:
        return "", False
    if low.upper() in HOT_UPPER:
        return bare.upper(), True
    for n in NAMES:
        if n.lower().strip(".") == low:
            return n, False
    if low == "i" or low.startswith("i'"):
        return "I" + low[1:], False
    return low, False


entries = []
for w in data["words"]:
    raw, t0, t1 = w["w"], float(w["t"]), float(w["end"])
    if "—" in raw:
        parts = [p for p in raw.split("—") if p.strip()]
        dur = max(0.08, t1 - t0)
        for idx, p in enumerate(parts):
            text, hot = fmt(p)
            if text:
                entries.append({{"w": text, "f": round((t0 + dur * (idx / len(parts))) * FPS), "hot": hot}})
    else:
        text, hot = fmt(raw)
        if text:
            entries.append({{"w": text, "f": round(t0 * FPS), "hot": hot}})

speech_end = float(data["speech_end"])
total_frames = round((speech_end + 0.50) * FPS)
lines = [
    "// Auto-generated from {slug}_words.json",
    'import type {{ Caption }} from "../gulf/Captions";',
    "",
    f"export const {upper}_SPEECH_END = {{speech_end}};",
    f"export const {upper}_TOTAL_FRAMES = {{total_frames}};",
    "export const {upper}_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{{{ w: {{json.dumps(e["w"], ensure_ascii=False)}}, f: {{e["f"]}}{{hot_s}} }}}},')
lines.append("];\\n")

out = PROJ / "src" / "{slug}" / "{slug}Words.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\\n".join(lines), encoding="utf-8")
print(f"wrote {{len(entries)}} captions, total={{total_frames}} frames ({{total_frames / FPS:.2f}}s) -> {{out}}")
''',
    )

    print(
        f"\nNext: build src/{slug}/{cls}Film.tsx using archetype='{args.archetype}' "
        f"(see src/charlie_v2/CharlieV2Film.tsx for Frame-0 <HookBanner>, <ShortsSlug>, "
        f"<ShortsLowerThird>, balanced lighting <=4.2, and loop-back ending)."
    )


if __name__ == "__main__":
    main()
