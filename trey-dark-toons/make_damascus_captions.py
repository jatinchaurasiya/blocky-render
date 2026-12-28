"""Build src/damascus/damascusWords.ts from damascus_words.json."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "damascus_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["Arkansas", "Hiroshima", "September", "Damascus", "Titan", "Two"]
HOT_UPPER = {"1980", "DROPPED", "WRENCH", "SOCKET", "ARKANSAS", "NUCLEAR", "WARHEAD",
             "SIX", "HUNDRED", "HIROSHIMA", "SILO", "DAMASCUS", "TITAN", "MISSILE",
             "EIGHT-POUND", "SEVENTY", "FEET", "PUNCTURED", "FUEL", "TANK", "TOXIC",
             "HISSED", "EVACUATED", "NINE", "HOURS", "SPARK", "IGNITED", "FUMES",
             "MASSIVE", "BLAST", "RIPPED", "HURLED", "NINE-MEGATON", "DITCH",
             "MIRACULOUSLY", "SAFETY", "LOCKS", "HELD", "DEVASTATED", "TOOL"}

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
    "// Auto-generated from damascus_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const DAMASCUS_SPEECH_END = {speech_end};",
    f"export const DAMASCUS_TOTAL_FRAMES = {total_frames};",
    "export const DAMASCUS_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "damascus" / "damascusWords.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
