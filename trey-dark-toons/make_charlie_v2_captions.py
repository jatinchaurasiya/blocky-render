"""Build src/charlie_v2/charlieV2Words.ts from charlie_v2_words.json.
Handles em-dash compounds (e.g. 'Charlie—and', 'Wait—if') by splitting cleanly into separate caption words.
"""
import json
import re
from pathlib import Path

PROJ = Path(__file__).resolve().parent
data = json.loads((PROJ / "charlie_v2_words.json").read_text(encoding="utf-8"))
FPS = 30

NAMES = [
    "American", "Soviet", "Berlin", "World", "War", "Three",
    "President", "Kennedy", "Moscow", "Checkpoint", "Charlie",
]
HOT_UPPER = {
    "TEN", "TANKS", "AIMED", "CANNONS", "HUNDRED", "YARDS", "BERLIN",
    "NERVOUS", "FINGER", "WORLD", "WAR", "THREE", "WARNING", "ESCAPE",
    "SIXTEEN", "BRUTAL", "HOURS", "LIVE", "SHELLS", "CHAMBERED", "LOCKED",
    "TARGET", "TRIGGER", "KENNEDY", "SECRET", "MOSCOW", "FIRST", "SUNRISE",
    "NOBODY", "MOVED", "SECOND", "SECONDS", "REVERSED", "FIVE", "MATCHED",
    "ARMAGEDDON", "WAIT", "FLINCHED", "BLAME", "BACK",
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
    raw = w["w"]
    t0, t1 = float(w["t"]), float(w["end"])
    if "—" in raw:
        parts = [p for p in raw.split("—") if p.strip()]
        dur = max(0.08, t1 - t0)
        for idx, p in enumerate(parts):
            text, hot = fmt(p)
            if not text:
                continue
            pt = t0 + dur * (idx / len(parts))
            entries.append({"w": text, "f": round(pt * FPS), "hot": hot})
    else:
        text, hot = fmt(raw)
        if not text:
            continue
        entries.append({"w": text, "f": round(t0 * FPS), "hot": hot})

speech_end = float(data["speech_end"])
# Tight 0.50s loop handoff so Shorts auto-loop snaps straight back into Frame 0
total_frames = round((speech_end + 0.50) * FPS)

lines = [
    "// Auto-generated from charlie_v2_words.json",
    'import type { Caption } from "../gulf/Captions";',
    "",
    f"export const CHARLIE_V2_SPEECH_END = {speech_end};",
    f"export const CHARLIE_V2_TOTAL_FRAMES = {total_frames};",
    "export const CHARLIE_V2_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = PROJ / "src" / "charlie_v2" / "charlieV2Words.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
