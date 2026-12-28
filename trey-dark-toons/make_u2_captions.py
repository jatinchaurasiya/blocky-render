"""Build src/u2/u2Words.ts from u2_words.json."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "u2_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["CIA", "Russia", "White", "House", "May", "Francis", "Gary", "Powers",
         "U-2", "Pakistan", "Soviet", "Union", "Sverdlovsk", "Washington", "NASA",
         "Nikita", "Khrushchev", "America"]
HOT_UPPER = {"1960", "CIA", "SPY", "PLANE", "VANISHED", "SEVENTY", "THOUSAND",
             "CAUGHT", "LIE", "U-2", "TOP-SECRET", "MISSILES", "NEVER", "WRONG",
             "SVERDLOVSK", "DETONATED", "BROKE", "APART", "SURVIVED", "PARACHUTED",
             "FAKE", "COVER", "STORY", "NASA", "WEATHER", "TRAP", "REVEALED",
             "WRECKAGE", "CAMERAS", "ALIVE", "HUMILIATED", "SUPERPOWER", "KILLED",
             "SUMMIT"}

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
    "// Auto-generated from u2_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const U2_SPEECH_END = {speech_end};",
    f"export const U2_TOTAL_FRAMES = {total_frames};",
    "export const U2_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "u2" / "u2Words.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
