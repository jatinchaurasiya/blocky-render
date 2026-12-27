"""Build src/videos/clinic-rule/clinicRuleWords.ts from videos/clinic-rule/words.json."""
import json
from pathlib import Path

VIDEO_DIR = Path(__file__).resolve().parent
HL_DIR = VIDEO_DIR.parents[1]
data = json.loads((VIDEO_DIR / "words.json").read_text(encoding="utf-8"))
FPS = 30

HOT_LATIN = {
    "ONLINE", "MANDATORY", "ENGLISH", "HIDDEN", "CHARGES",
    "FINE", "GOOGLE", "SCROLL", "NEXT", "CLEAN", "FAST",
    "COMPLIANT", "MOBILE", "BOOKING", "UPGRADE", "HYPERIONS", "LABS", "CONTACT",
}
HOT_DEVA = {
    "महाराष्ट्र", "मराठी", "हिंदी", "तीनों", "सीधा", "₹50,000", "50,000",
    "बड़ा", "नुकसान", "पीछे", "बनवाना",
}
PROPER = {
    "google": "Google",
    "english": "English",
    "hyperions": "HYPERIONS",
    "labs": "LABS",
}

def fmt(raw: str):
    s = raw.strip("।.,!?;:\"“”‘’()[]")
    if not s:
        return "", False
    if "50,000" in s or "50000" in s:
        return "₹50,000", True
    low = s.lower()
    if low in PROPER:
        out = PROPER[low]
        return out, out.upper() in HOT_LATIN
    if s in HOT_DEVA:
        return s, True
    if s.isascii() and s.upper() in HOT_LATIN:
        return s.upper(), True
    if s.isascii():
        return low, False
    return s, False

entries = []
for w in data["words"]:
    text, hot = fmt(w["w"])
    if not text:
        continue
    entries.append({"w": text, "f": round(float(w["t"]) * FPS), "hot": hot})

speech_end = float(data["speech_end"])
total_frames = round((speech_end + 1.4) * FPS)

lines = [
    "// Auto-generated from videos/clinic-rule/words.json",
    'import type { Caption } from "../../engine/gulf/Captions";',
    "",
    f"export const HYPERIONS_SPEECH_END = {speech_end};",
    f"export const HYPERIONS_TOTAL_FRAMES = {total_frames};",
    "export const HYPERIONS_CAPTIONS: Caption[] = [",
]
for e in entries:
    hot_s = ", hot: true" if e["hot"] else ""
    lines.append(f'  {{ w: {json.dumps(e["w"], ensure_ascii=False)}, f: {e["f"]}{hot_s} }},')
lines.append("];\n")

out = HL_DIR / "src" / "videos" / "clinic-rule" / "clinicRuleWords.ts"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(f"wrote {len(entries)} captions, total={total_frames} frames ({total_frames / FPS:.2f}s) -> {out}")
