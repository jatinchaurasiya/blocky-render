"""Build src/damascus_v2/damascusV2Words.ts from damascus_v2_words.json."""
import json, re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "damascus_v2_words.json").read_text(encoding="utf-8"))
FPS = 30
NAMES = ["Arkansas", "Soviet", "Titan", "Two", "AM", "Hiroshima"]
HOT_UPPER = {
    "DROPPED", "WRENCH", "WIPED", "ARKANSAS", "BOMB", "SOVIET", "STRIKE",
    "EIGHT-POUND", "SOCKET", "FALLING", "SEVENTY", "FEET", "TITAN", "TWO",
    "SILO", "PUNCHED", "NUCLEAR", "MISSILE", "TOXIC", "ROCKET", "FUEL",
    "HISSED", "PATCH", "BACKUP", "SWITCH", "NINE", "BRUTAL", "HOURS",
    "THREE", "AM", "SPARK", "FUMES", "MONSTER", "BLAST", "RIPPED",
    "SEVEN-HUNDRED-FORTY-TON", "LID", "HURLED", "WARHEAD", "SIX", "HUNDRED",
    "STRONGER", "HIROSHIMA", "DITCH", "SAFETY", "LOCKS", "CITY", "VANISHING",
    "FOLLOW", "SUBSCRIBE", "DAILY", "DARK", "HISTORY", "TRUST",
}


def fmt(raw: str):
    bare = re.sub(r"[^\w'’.-]", "", raw.replace("’", "'"), flags=re.UNICODE).strip(".")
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
                entries.append({"w": text, "f": round((t0 + dur * (idx / len(parts))) * FPS), "hot": hot})
    else:
        text, hot = fmt(raw)
        if text:
            entries.append({"w": text, "f": round(t0 * FPS), "hot": hot})

speech_end = float(data["speech_end"])
total_frames = round((speech_end + 0.50) * FPS)
lines = [
    "// Auto-generated from damascus_v2_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const DAMASCUS_V2_SPEECH_END = {speech_end};",
    f"export const DAMASCUS_V2_TOTAL_FRAMES = {total_frames};",
    "export const DAMASCUS_V2_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "damascus_v2" / "damascusV2Words.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
