---
name: trey-dark-toons
description: Make a high-retention 9:16 vertical Short cartoon explainer (1080x1920, 30-42s) in Remotion for @historybytrey. Enforces the vyralcontent/content-skills VVSA gates: Frame 0 three-layer hook (HookBanner + mid-action visual + <=2.2s verbal line), rotating non-templated opening scenes, fast 1.4-2.6s cuts, YouTube Shorts safe-zone overlays, tight 185-200 WPM audio, loop endings, and automated pre-render audit. Use for a history or news explainer Short, a "dark toons" Short, or /trey-dark-toons.
---

# trey-dark-toons v2 (High-Retention 9:16 Shorts Edition)

Turns a tight **30–42 second** script (`95–130 words`) into a scroll-stopping dark cartoon Short (`1080x1920`, `30 fps`) that clears YouTube's **VVSA (Viewed vs Swiped Away > 70%)** and **APV (Average Percentage Viewed)** gates.

> **Root-cause rules (baked in after auditing `@historybytrey`):**
> 1. **NEVER** start scripts with `"In [YEAR], ..."` (killed 11/16 scripts; Frame 0 caption literally showed `"in"`).
> 2. **NEVER** put a standalone date-stamp card at `t = 5–8s` (slams the brakes right where retention needs an escalation beat!).
> 3. **NEVER** reuse the same brown-desk + banker-lamp + pointing-guy + WallBoard + ConsolePanel opener back-to-back (looks mass-produced / repetitious in the Shorts Feed).
> 4. **ALWAYS** render `<HookBanner>` on **Frame 0** (3–5 words, zero fade-in) so the 70–85% of muted viewers immediately see the hook.
> 5. **ALWAYS** run `python tools/audit_short.py` BEFORE spending TTS credits or rendering.

---

## 0. Setup & Mandatory Pre-Render Gate

Needs Node.js 20+, FFmpeg, Python (`faster-whisper`, `numpy`, `imageio-ffmpeg`), and Remotion.

1. Write `<slug>_script.txt` (`95–130 words`, `30–42s`, hook `<= 9 words` / `<= 2.2s`).
2. **Run the gate:**
   ```bash
   python tools/audit_short.py <slug>_script.txt --hook "100 YARDS TO WWIII" --title "10 Tanks Faced Off in Berlin #shorts"
   ```
   Fix every `[FAIL]` before generating voice.
3. Synthesize voice with `OPENROUTER_API_KEY`, apply `atempo=1.15–1.18` (`~185–200 WPM`), and tighten silence aggressively:
   ```bash
   python tools/tighten_pauses.py fast.wav raw_words.json tight.wav --target 0.15 --threshold -38 --max-lead 0.03
   ```
4. Re-align with `tools/align.py`, then re-run `audit_short.py` with `--words <slug>_words.json` to confirm:
   - `t0 <= 0.08s` (voice hits on Frame 0)
   - `wpm >= 180`
   - `max_gap <= 0.35s`
   - `hook_sec <= 2.6s`
5. **NO local rendering** (not even `still` checks unless explicitly requested — runs strictly on GitHub Actions `--gl=swangle` to avoid CPU lag). Verify visually using GitHub Actions preflight/artifact contact sheets.
6. Map shots use Esri World Imagery sheets in `public/maps/` (credit `"Map imagery © Esri, Maxar, Earthstar Geographics"` in the **description**, not cluttering the Short's UI bar).

---

## 1. Script Formula (30–42s, "But / Therefore" Escalation)

Use **three different hook archetypes** when brainstorming (Contrarian, In-Media-Res, Investigator, Big-Number Stake). Pick the sharpest.

| Window | Beat | Rule |
|---|---|---|
| `0.0–2.4s` | **Hook** | `5–9 words`, concrete noun + danger/contrast, NO `"In [YEAR]"`, NO throat-clearing. Pair with **3–5 word `<HookBanner>`** on Frame 0 + mid-action visual + audio hit (`boom` or `alarm` at `0.02s`). |
| `2.4–8.0s` | **Stakes Raise** | First twist or ticking clock right at 5–8s (`"Then ten Soviet cannons leveled straight back."`). Weave the date naturally inside the action or `<ShortsSlug>` — **NO dead date-card pause**. |
| `8.0–26.0s` | **Escalation** | Every beat connects with **"but / until / instead / only one"** (never flat `"and then"`). 1 short clause per cut (`3–7 words`). |
| `26.0–36.0s` | **Payoff** | Deliver the exact promise from the hook — clear winner, twist, or shocking reveal. |
| `last 3–5s` | **Loop + Subscribe/Follow CTA** | Do **NOT** end with `"humanity survived"` / `"nearly ended civilization"`. Include a crisp **Subscribe & Follow** CTA pill (`<SubscribeBadge />` from `src/gulf/ShortsUI.tsx`) + short spoken line (`"Follow for daily untold history—..."`) and hand seamlessly back into Frame 0 for the loop! **Never** ask for Subscribe/Follow in the first 3 seconds. |

---

## 2. Four Rotating Opening Visual Archetypes (NO Cloned Desk Openers!)

**Rule:** Never use the same opening archetype on consecutive Shorts.

1. **In-Media-Res Danger (No Desk!):** Tanks muzzle-to-muzzle, missile hatch opening, submarine hull shaking, mid-air wing explosion, diver's flashlight dying — Frame 0 starts **inside** the conflict.
2. **Macro Prop Slam:** Close-up on the smoking-gun object (a dropped wrench socket, a red launch key, a cassette tape labeled `WAR GAME`, a forged love letter) with kinetic motion + bold stamp.
3. **Aerial Map Zoom Slam:** Brightened, high-contrast tilted Esri satellite shot plunging straight onto the exact border/bunker/wreck with pulsing red/gold rings — zero black ocean void!
4. **Two-Character Confrontation (Wide, No Console Blocking Chest):** Two opposing characters nose-to-nose across the divide, clear silhouettes, expressive eyes/mouths (never `m:'none'`!). Only use a desk setup in at most **1 out of every 4** Shorts, and never place a `ConsolePanel` directly in front of the character's torso or behind the caption band.

---

## 3. Three-Layer Frame 0 Hook + Safe-Zone Pixel Map (`1080x1920`)

Import shared safe-zone components from `src/gulf/Captions.tsx` and `src/gulf/ShortsUI.tsx`:

```
y = 0..220      YouTube top UI chrome (keep clear of critical text)
y = 232..395    <HookBanner line1="..." accent="..." durationSec={2.4} />  ← MANDATORY Frame 0!
y = 170         <ShortsSlug text="..." /> (top-LEFT, clears top-right ⋮ / Ask controls)
y = 410..1120   Character faces / focal action / map graphics (keep bright & uncropped!)
y = 1145..1270  <Captions captions={...} /> (baselineRatio = 632/960, y≈1264)
y = 1310..1420  <ShortsLowerThird ... /> or <SubscribeBadge ... /> (last 3-4s, bottom: 500, right: 132 — clears bottom UI & right rail!)
y = 1440..1920  YouTube Shorts bottom UI (avatar, title, subscribe, sound bar — ZERO text here!)
x = 960..1080   YouTube right action rail (Like/Comment/Share below y=960 — keep right margin clear!)
```

- **Captions (`src/gulf/Captions.tsx`):** `Poppins` `800`, `#FCFCFC` (`#ffd84d` gold for `hot` words), thick black stroke, hard shadow. Because `<HookBanner>` carries Frame 0 for muted scrollers, single-word captions work cleanly during speech (just never block them with a `ConsolePanel` border).
- **No overlapping wall text:** Never place `<ShortsSlug>` on top of a `WallBoard`. Never allow a character's head to obscure key wall text (shift `WallBoard` up to `y >= 3.05` or remove it).
- **Never duplicate narration:** Do not render a floating sentence summary card at the same time captions speak those exact words.

---

## 4. Fast-Paced Shot Grammar & Lighting

- **Hard cut or angle reset every `1.4–2.6s` (max `3.2s`).** Verify with `audit_short.py --cuts 0,2.1,4.4,...`.
- **Keep faces crisp, never blown out:** Use face fill `pointLight` intensity **`2.2–4.2`** (NOT `9.5–10` which turns skin into flat blown-out white!). Keep warm/cool rim contrast for the signature noir look.
- **Avoid cropping heads or stamps:** Verify every `Stamp` stays strictly inside `x: 90..990` on `1080x1920` (no `VETO: NO` cut off at the edge!).
- **Map brightness floor:** Never leave dark ocean tiles near black; lift map ambient/emissive slightly so coastline and target rings pop instantly on dimmed phone screens.
- **Rig expression safety:** `src/gulf/rig2d.gen.js` now gives `wide`/`dazed`/`stare` real pupils and ensures no expression renders a missing mouth. Always inspect Frame 0 with `still`.

---

## 5. Sound Design (Original Audio Only)

- **Under 50k subs:** Always use **original audio** (no licensed trending tracks — preserves freshness signal + avoids 50% revenue split).
- Voice normalized as master clock (`t0 <= 0.03s`!).
- Hit an impact SFX (`boom`, metallic `clank`, `alarm`, or `whoosh`) at `t = 0.00–0.05s` right on Frame 0.
- `whoosh` before every shot cut; SFX stem peak capped at **`-8 dB` under voice peak**.
- Tight minor-key rhythmic pulse bed ducked cleanly under speech.

---

## 6. Packaging, Metadata & Funnel Checklist (Do NOT Skip!)

- **Title:** Clean Title Case, concrete curiosity gap, `<= 60` chars + `#shorts` at the end. Zero extra hashtags in the title, zero typos (check `III` vs `IIl`!).
- **Description (first 125 chars = SEO hook):** Summarize the conflict with primary keywords naturally. Add **3–5 niche hashtags** at the bottom (`#history #coldwar #historyshorts #darkhistory #shorts`). Include `"Map imagery © Esri, Maxar, Earthstar Geographics"` when using maps.
- **Pinned Comment (post within 60s of upload!):** Ask a sharp 1-line debate question (`"Who blinked first — Kennedy or Khrushchev? Would you have held your fire for 16 hours?"`) to break the `0 comments` ceiling.
- **Related Video Link:** **NEVER** link a strong Short to a weak/broken Short! Only link to a matching **long-form** video (or your strongest top-performing thematic follow-up).
- **Post-Upload Read (72h):** Read **VVSA** (target `> 70%`; `< 60%` = rewrite first 3s), **retention graph shape** (3s cliff vs slow bleed vs late cliff), and **Engaged Views** (not raw Views).

---

## 7. Build, Verify & Render

1. Run `python tools/audit_short.py <slug>_script.txt --words <slug>_words.json --title "..." --hook "..." --cuts ...` — must exit `0` (`PASS`).
2. Run `npx tsc --noEmit`.
3. Render local stills (`--scale=0.3334`) for Frame 0 + every shot cut + stamps + maps. Check visually for:
   - Distinct opener vs previous 2 Shorts
   - Zero head/wall-text/stamp cropping
   - Safe-zone clearance (`HookBanner`, `Captions`, `ShortsLowerThird` vs YouTube UI)
   - Faces not blown out white
4. Render final `1080x1920` MP4 via CI/Kaggle (`--gl=swangle`), verify with `ffprobe` + `volumedetect` + contact sheet.
