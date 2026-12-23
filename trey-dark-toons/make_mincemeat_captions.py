"""Build src/mincemeat/mincemeatWords.ts from mincemeat_words.json."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "mincemeat_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["April", "British", "Hitler", "Allies", "Sicily", "Operation", "Mincemeat",
         "Royal", "Marines", "Major", "William", "Martin", "Greece", "Spain",
         "Spanish", "Nazi", "Europe", "July"]
HOT_UPPER = {"1943", "FOOLED", "DEAD", "FAKE", "LOVE", "SICILY", "INSANE", "MINCEMEAT",
             "MAJOR", "BRIEFCASE", "DEADLY", "LIE", "GREECE", "SUBMARINE", "SPAIN",
             "COPIES", "NAZI", "SPIES", "BAIT", "WORKED", "TANKS", "OPEN", "CORPSE",
             "SAVED", "THOUSANDS"}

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
    "// Auto-generated from mincemeat_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const MINCEMEAT_SPEECH_END = {speech_end};",
    f"export const MINCEMEAT_TOTAL_FRAMES = {total_frames};",
    "export const MINCEMEAT_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "mincemeat" / "mincemeatWords.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
