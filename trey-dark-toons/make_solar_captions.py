"""Build src/solar/solarWords.ts from solar_words.json."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "solar_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["Sun", "America", "May", "U.S.", "Arctic", "Greenland", "Alaska",
         "England", "NORAD", "Soviet", "American", "Moscow", "Earth", "World", "War", "Three"]
HOT_UPPER = {"1967", "SUN", "TRICKED", "WORLD", "THREE", "BLIND", "DEAFENING",
             "STATIC", "NORAD", "ALARMS", "SCREAMED", "JAM", "SOVIET", "ATTACK",
             "WAR", "NUCLEAR", "JETS", "ROARED", "STRIKE", "MOSCOW", "HORROR",
             "FLARE", "EXPLODED", "BLASTING", "RADIO", "NOISE", "STOPPED", "LAUNCH",
             "CIVILIZATION", "DECADES"}

def fmt(raw: str):
    bare = re.sub(r"[^\w'’.-]", "", raw.replace("’", "'"), flags=re.UNICODE).strip(".")
    low = bare.lower()
    if not bare:
        return "", False
    if low == "u.s":
        return "U.S.", False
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
    "// Auto-generated from solar_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const SOLAR_SPEECH_END = {speech_end};",
    f"export const SOLAR_TOTAL_FRAMES = {total_frames};",
    "export const SOLAR_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "solar" / "solarWords.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
