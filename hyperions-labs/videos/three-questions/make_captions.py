"""Build src/videos/three-questions/threeQuestionsWords.ts from videos/three-questions/words.json."""
import json
from pathlib import Path

VIDEO_DIR = Path(__file__).resolve().parent
HL_DIR = VIDEO_DIR.parents[1]
data = json.loads((VIDEO_DIR / "words.json").read_text(encoding="utf-8"))
FPS = 30

# Map multi-word Hindi number phrases -> clean punchy numerals in captions
PHRASE_MAP = [
    (["पचास", "हज़ार"], "₹50,000"),
    (["ढाई", "हज़ार"], "₹2,500"),
    (["पांच", "हज़ार"], "₹5,000"),
    (["पांच", "लाख"], "₹5,00,000"),
]

HOT_LATIN = {
    "DOCTOR", "FINE", "BILL", "RATES", "WEBSITE", "REGISTRATION",
    "HOSPITAL", "TIME", "HYPERION", "LABS", "COMMENT", "CLINIC",
}
HOT_DEVA = {
    "तीन", "सवाल", "खतरा", "नहीं", "पहला", "दूसरा", "तीसरा",
    "बड़ा", "बार-बार", "पकड़े", "सौ", "रुकिए", "कानून", "लागू",
}
PROPER = {
    "doctor": "DOCTOR",
    "hyperion": "HYPERION",
    "labs": "LABS",
    "clinic": "CLINIC",
}

def clean(raw: str) -> str:
    return raw.strip("।.,!?;:\"“”‘’()[]")

raw_words = data["words"]
entries = []
i = 0
while i < len(raw_words):
    w0 = clean(raw_words[i]["w"])
    matched = False
    if i + 1 < len(raw_words):
        w1 = clean(raw_words[i + 1]["w"])
        for seq, label in PHRASE_MAP:
            if w0 == seq[0] and w1 == seq[1]:
                entries.append({"w": label, "f": round(float(raw_words[i]["t"]) * FPS), "hot": True})
                i += 2
                matched = True
                break
    if matched:
        continue
    if not w0:
        i += 1
        continue
    low = w0.lower()
    if low in PROPER:
        out = PROPER[low]
        hot = out.upper() in HOT_LATIN
    elif w0 == "सौ":
        out, hot = "100", True
    elif w0 in HOT_DEVA:
        out, hot = w0, True
    elif w0.isascii() and w0.upper() in HOT_LATIN:
        out, hot = w0.upper(), True
    elif w0.isascii():
        out, hot = low, False
    else:
        out, hot = w0, False
    entries.append({"w": out, "f": round(float(raw_words[i]["t"]) * FPS), "hot": hot})
    i += 1

speech_end = float(data["speech_end"])
total_frames = round((speech_end + 1.5) * FPS)

lines = [
    "// Auto-generated from videos/three-questions/words.json",
    'import type { Caption } from "../../engine/gulf/Captions";',
    "",
    f"export const TQ_SPEECH_END = {speech_end};",
    f"export const TQ_TOTAL_FRAMES = {total_frames};",
    "export const TQ_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = HL_DIR / "src" / "videos" / "three-questions" / "threeQuestionsWords.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
