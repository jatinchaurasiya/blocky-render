"""Build src/berlin/berlinWords.ts from words.json with Shorts casing & hot highlights."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["Berlin", "East", "West", "Günter", "Schabowski", "Harald", "Jäger",
         "Bornholmer", "Straße", "Checkpoint", "Charlie", "Brandenburg", "Gate",
         "November", "German", "TV", "PM"]
HOT_UPPER = {"WRONG", "LIVE", "TORE", "WALL", "28", "TWENTY-EIGHT", "HALF", "NOBODY",
             "IMMEDIATELY", "DELAY", "TWENTY", "THOUSAND", "FLOODED", "ANSWERED",
             "OPEN", "GATE", "LIFTED", "SINGLE", "NIGHT"}

def fmt(raw: str):
    bare = re.sub(r"[^\w'’-]", "", raw.replace("’", "'"), flags=re.UNICODE)
    # preserve colons inside times like 6:53 or 11:30
    if re.match(r"^\d+:\d+$", raw.rstrip(".,!?\"'")):
        bare = raw.rstrip(".,!?\"'")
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
    f = round(w["t"] * FPS)
    entries.append({"w": text, "f": f, "hot": hot})

speech_end = float(data["speech_end"])
total_frames = round((speech_end + 1.06) * FPS)

lines = [
    "// Auto-generated from words.json by make_captions.py",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const SPEECH_END = {speech_end};",
    f"export const BERLIN_TOTAL_FRAMES = {total_frames};",
    "export const BERLIN_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];")
lines.append("")

out = PROJ / "src" / "berlin" / "berlinWords.ts"
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
