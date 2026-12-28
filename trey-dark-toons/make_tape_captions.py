"""Build src/tape/tapeWords.ts from tape_words.json."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "tape_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["America", "World", "War", "Three", "November", "Cheyenne", "Mountain",
         "Colorado", "NORAD's", "Soviet", "North", "Pole"]
HOT_UPPER = {"1979", "TRAINING", "TAPE", "TRICKED", "LAUNCHING", "WORLD", "WAR",
             "THREE", "NORAD'S", "FLASHED", "RED", "TWO", "THOUSAND", "SOVIET",
             "NUCLEAR", "MISSILES", "STREAKING", "SIRENS", "BLARED", "TEN",
             "FIGHTER", "JETS", "SCRAMBLED", "DOOMSDAY", "PLANE", "ROARED",
             "LAUNCH", "KEYS", "SIX", "MINUTES", "BYPASSED", "SATELLITES",
             "RADAR", "EMPTY", "WAR-GAME", "LIVE", "MIX-UP", "CIVILIZATION"}

def fmt(raw: str):
    bare = re.sub(r"[^\w'’-]", "", raw.replace("’", "'"), flags=re.UNICODE)
    low = bare.lower()
    if not bare:
        return "", False
    if low.upper() in HOT_UPPER:
        return bare.upper(), True
    for n in NAMES:
        if n.lower() == low:
            return n, False
    if low == "i" or low.startswith("i'"):
        return "I" + low[1:], False
    return low, False

entries = []
for w in data["words"]:
    text, hot = fmt(w["w"])
    if not text:
        continue
    entries.append({"w": text, "f": round(w["t"] * FPS), "hot": hot})

speech_end = float(data["speech_end"])
total_frames = round((speech_end + 1.04) * FPS)

lines = [
    "// Auto-generated from tape_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const TAPE_SPEECH_END = {speech_end};",
    f"export const TAPE_TOTAL_FRAMES = {total_frames};",
    "export const TAPE_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "tape" / "tapeWords.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
