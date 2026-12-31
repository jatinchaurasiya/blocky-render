"""Pre-render retention, hook & packaging gate for History By Trey (@historybytrey) Shorts.
Enforces the vyralcontent/content-skills checks BEFORE spending TTS or render time.

Usage:
  python tools/audit_short.py <script.txt> [--words words.json] [--title "Title #shorts"] [--hook "3-5 WORD HOOK"] [--cuts 0,2.1,4.3,...]

Exits 0 if all critical gates PASS (warnings allowed), 1 if any critical FAIL triggers.
"""
import argparse
import json
import re
import sys
from pathlib import Path

BANNED_OPENERS = [
    (r"^in\s+(1[0-9]{3}|20[0-9]{2})\b", 'Starts with "In [YEAR], ..." — textbook opener kills 0-3s VVSA'),
    (r"^(on|during|back in)\s+[a-z]+\s+\d", "Starts with a calendar date instead of conflict/stakes"),
    (r"^(hey guys|welcome|hello|hi everyone|today we|in this video|let me tell you)", "Welcome/throat-clearing intro"),
    (r"^(you won'?t believe|this changed everything|what i'?m about to show)", "Vague tease without a concrete subject"),
    (r"^(subscribe|follow for more|like if)", "CTA before delivering value"),
]

CLOSED_MORAL_ENDINGS = [
    r"nearly ended civilization",
    r"humanity survived",
    r"saved humanity from",
    r"changed the world forever",
    r"public didn'?t know for decades",
    r"came dangerously close to",
    r"thanks for watching",
]

DATE_ONLY_RE = re.compile(
    r"^(january|february|march|april|may|june|july|august|september|october|november|december)\s+[\w-]+,?\s+\d{4}\.?$",
    re.I,
)
MONTH_YEAR_RE = re.compile(
    r"^(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}\.?$",
    re.I,
)


def split_sentences(text: str):
    cleaned = re.sub(r"\s+", " ", text.strip())
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", cleaned) if s.strip()]


def audit_script(text: str):
    fails, warns = [], []
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    sents = split_sentences(text)
    words = text.split()
    wc = len(words)

    if not sents:
        return ["Script is empty"], warns, {}

    hook = sents[0]
    hook_wc = len(hook.split())
    for pat, msg in BANNED_OPENERS:
        if re.search(pat, hook.strip(), re.I):
            fails.append(f"HOOK: {msg} -> \"{hook}\"")

    if hook_wc > 12:
        fails.append(f"HOOK TOO LONG: {hook_wc} words (target <= 12 words, <= 2.5s spoken) -> \"{hook}\"")
    elif hook_wc > 9:
        warns.append(f"Hook is {hook_wc} words (tighter 5-9 words lands faster)")

    # Dead date-card brake check in line 2 / sentence 2
    line2 = lines[1] if len(lines) > 1 else (sents[1] if len(sents) > 1 else "")
    if DATE_ONLY_RE.match(line2) or MONTH_YEAR_RE.match(line2):
        fails.append(f"DEAD BRAKE: Line 2 is a standalone date stamp (\"{line2}\"). Escalate stakes instead; weave the year into action or Hooks/Slug.")

    # Target length sweet spot: 30-42s @ ~185-195 WPM => ~95-135 words
    if wc > 142:
        fails.append(f"LENGTH: {wc} words (too long for tight 30-42s Short; trim to 95-135 words)")
    elif wc > 135:
        warns.append(f"Length is {wc} words (~43-47s); 95-130 words hits 30-42s APV sweet spot")
    elif wc < 75:
        warns.append(f"Length is {wc} words (<25s); watch absolute watch-time floor")

    # Ending check (closed textbook moral kills loop rate)
    last_sent = sents[-1]
    for pat in CLOSED_MORAL_ENDINGS:
        if re.search(pat, last_sent, re.I):
            warns.append(f"ENDING: Closed summary/moral (\"{last_sent}\") kills loops. Try a question/twist/loop-back line.")
            break

    # "And then" vs "but / therefore" check (crude escalation signal)
    joined_low = text.lower()
    if not any(k in joined_low for k in ("but ", "until ", "except ", "instead ", "the problem", "nobody ", "only one")):
        warns.append("ESCALATION: No clear pivot word (but/until/instead/except/only one) detected in script.")

    stats = {"words": wc, "hook_words": hook_wc, "sentences": len(sents), "hook": hook, "ending": last_sent}
    return fails, warns, stats


def audit_words_json(path: Path):
    fails, warns = [], []
    d = json.loads(path.read_text(encoding="utf-8"))
    ws = d.get("words", [])
    dur = float(d.get("speech_end", 0))
    if not ws or dur <= 0:
        return ["words.json is empty or missing speech_end"], warns, {}

    wpm = len(ws) / dur * 60.0
    t0 = float(ws[0]["t"])
    gaps = [float(ws[i]["t"]) - float(ws[i - 1].get("end", ws[i - 1]["t"])) for i in range(1, len(ws))]
    max_gap = max(gaps) if gaps else 0.0

    # First sentence duration
    first_end = None
    for w in ws:
        if re.search(r"[.!?]$", w["w"]):
            first_end = float(w.get("end", w["t"]))
            break

    if t0 > 0.08:
        fails.append(f"LEAD SILENCE: First word starts at {t0:.2f}s (must be <= 0.08s; trim leading dead air)")
    if wpm < 175:
        warns.append(f"PACE: {wpm:.1f} WPM is sluggish for Shorts (target 182-200 WPM via atempo=1.15-1.18 + tighten_pauses)")
    if max_gap > 0.35:
        warns.append(f"DEAD AIR: max gap is {max_gap:.2f}s (target <= 0.25s with tighten_pauses.py --threshold -38 --target 0.15)")
    if first_end is not None and first_end > 3.0:
        fails.append(f"SLOW HOOK AUDIO: First sentence takes {first_end:.2f}s (target <= 2.6s)")
    elif first_end is not None and first_end > 2.6:
        warns.append(f"First sentence takes {first_end:.2f}s (aim for <= 2.4s)")
    if dur > 46.0:
        warns.append(f"DURATION: {dur:.2f}s (30-42s typically retains much higher APV)")

    return fails, warns, {"dur": round(dur, 2), "wpm": round(wpm, 1), "t0": round(t0, 2), "max_gap": round(max_gap, 2), "hook_sec": round(first_end, 2) if first_end else None}


def audit_title(title: str):
    fails, warns = [], []
    if "#shorts" not in title.lower():
        fails.append("TITLE: Missing #shorts tag")
    if len(re.findall(r"#\w+", title)) > 2:
        fails.append("TITLE: Too many hashtags stuffed in title (keep only #shorts in title; put 3-5 niche tags in description)")
    if len(title) > 70:
        warns.append(f"TITLE: {len(title)} chars (may truncate on mobile; aim <= 60 chars before #shorts)")
    if "IIl" in title or "  " in title:
        fails.append("TITLE: Typo detected (e.g., lowercase 'l' in Roman numeral 'IIl' or double space)")
    return fails, warns


def audit_hook_banner(hook_banner: str):
    fails, warns = [], []
    hw = hook_banner.split()
    if len(hw) > 7:
        fails.append(f"HOOK BANNER: {len(hw)} words (too slow to read muted on Frame 0; keep to 3-5 words)")
    elif len(hw) < 2:
        warns.append("HOOK BANNER: Single word rarely stops the scroll; use 3-5 punchy words")
    return fails, warns


def audit_cuts(cuts_str: str):
    fails, warns = [], []
    vals = [float(x.strip()) for x in cuts_str.split(",") if x.strip()]
    if len(vals) < 2:
        return fails, warns
    durs = [round(vals[i] - vals[i - 1], 2) for i in range(1, len(vals))]
    longest = max(durs)
    if longest > 3.6:
        fails.append(f"SHOT PACING: Longest shot is {longest:.2f}s (max allowed 3.2s; target 1.4-2.5s visual cuts)")
    elif longest > 2.8:
        warns.append(f"Longest shot is {longest:.2f}s (aim for <= 2.6s between cuts/angle resets)")
    return fails, warns


def audit_film_tsx(path: Path):
    """Static checks ensuring a Remotion *Film.tsx follows trey-dark-toons v2 UI & lighting rules."""
    fails, warns = [], []
    src = path.read_text(encoding="utf-8")
    if "HookBanner" not in src:
        fails.append(f"FILM UI: {path.name} missing mandatory Frame-0 <HookBanner> from ../gulf/ShortsUI")
    if "ShortsSlug" not in src:
        warns.append(f"FILM UI: {path.name} does not use safe-zone <ShortsSlug> (avoid top-right tiny labels)")
    if "SubscribeBadge" not in src:
        warns.append(f"FILM CTA: {path.name} missing outro <SubscribeBadge /> from ../gulf/ShortsUI")
    if "ConsolePanel" in src and "WallBoard" in src:
        warns.append(f"FILM OPENER: {path.name} uses ConsolePanel + WallBoard — make sure Frame 0 is NOT a cloned desk opener")
    hot_fills = re.findall(r"intensity=\{?(9(?:\.\d+)?|1[0-9](?:\.\d+)?)\}?", src)
    if hot_fills:
        warns.append(f"LIGHTING: High pointLight intensity ({', '.join(hot_fills[:3])}) can blow out cartoon faces; keep face fill <= 4.5")
    if "682 / 960" in src or "682/960" in src:
        fails.append(f"SAFE ZONE: {path.name} overrides legacy 682/960 caption baseline; use default 632/960 from Captions.tsx")
    return fails, warns


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script", help="Path to *_script.txt")
    ap.add_argument("--words", help="Optional path to *_words.json")
    ap.add_argument("--title", help="Optional YouTube Short title")
    ap.add_argument("--hook", help="Optional Frame 0 HookBanner text (3-5 words)")
    ap.add_argument("--cuts", help="Optional comma-separated shot cut timestamps in seconds")
    ap.add_argument("--film", help="Optional path to Remotion *Film.tsx for v2 UI & lighting checks")
    args = ap.parse_args()

    text = Path(args.script).read_text(encoding="utf-8")
    fails, warns, sstats = audit_script(text)
    wstats = {}

    if args.words:
        wf, ww, wstats = audit_words_json(Path(args.words))
        fails.extend(wf)
        warns.extend(ww)
    if args.title:
        tf, tw = audit_title(args.title)
        fails.extend(tf)
        warns.extend(tw)
    if args.hook:
        hf, hw = audit_hook_banner(args.hook)
        fails.extend(hf)
        warns.extend(hw)
    if args.cuts:
        cf, cw = audit_cuts(args.cuts)
        fails.extend(cf)
        warns.extend(cw)
    if args.film:
        ff, fw = audit_film_tsx(Path(args.film))
        fails.extend(ff)
        warns.extend(fw)

    print(f"=== AUDIT: {Path(args.script).name} ===")
    print("Stats:", {**sstats, **wstats})
    for f in fails:
        print(f"  [FAIL] {f}")
    for w in warns:
        print(f"  [WARN] {w}")
    if not fails:
        print("RESULT: PASS (ready for production)" + (f" with {len(warns)} warning(s)" if warns else ""))
        sys.exit(0)
    print(f"RESULT: FAIL ({len(fails)} critical issue(s) — fix before rendering/uploading!)")
    sys.exit(1)


if __name__ == "__main__":
    main()
