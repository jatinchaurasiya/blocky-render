"""Build src/goldsboro/goldsboroWords.ts from goldsboro_words.json."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "goldsboro_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["America", "January", "North", "Carolina", "Hiroshima", "Air", "Force",
         "Washington", "New", "York", "American"]
HOT_UPPER = {"SWITCH", "NUKING", "1961", "B-52", "BOMBER", "MID-AIR", "TWO", "HYDROGEN",
             "BOMBS", "HIROSHIMA", "BURNING", "NUKES", "MUDDY", "UNDERGROUND", "PARACHUTE",
             "TREE", "DISARM", "CLASSIFIED", "FIFTY", "ARMED", "THREE", "FOUR", "SAFETY",
             "SWITCHES", "FAILED", "LOW-VOLTAGE", "ANNIHILATION", "FLIPPED", "FALLOUT",
             "FRAGILE", "METAL", "SAVED", "MILLIONS"}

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
    "// Auto-generated from goldsboro_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const GOLDSBORO_SPEECH_END = {speech_end};",
    f"export const GOLDSBORO_TOTAL_FRAMES = {total_frames};",
    "export const GOLDSBORO_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "goldsboro" / "goldsboroWords.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
