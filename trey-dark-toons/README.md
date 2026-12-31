# trey-dark-toons v2 (`@historybytrey`)

High-retention 9:16 Remotion Shorts pipeline (`1080x1920`, `30 fps`, `30–42 s`).
Follow **`SKILL.md`** for the full v2 spec and **`src/charlie_v2/CharlieV2Film.tsx`** as the reference build.

## Mandatory v2 Workflow (All New Shorts)

1. **Scaffold:** `python3 tools/new_short_v2.py <slug> --hook "3-5 WORD HOOK" --title "Clean Title #shorts" --archetype <in-media-res|macro-prop|map-slam|two-char>`
   - Rotate opening archetypes across consecutive Shorts — **never** clone the legacy brown-desk + WallBoard + ConsolePanel opener.
2. **Write & Audit:** `python3 tools/audit_short.py <slug>_script.txt --hook "..." --title "..."`
   - Blocks `"In [YEAR], ..."`, hooks > 12 words, standalone line-2 date brakes, scripts > 142 words, and title typos/tag stuffing.
3. **Voice & Timing:** `python3 gen_<slug>_voice.py`
   - Uses `atempo=1.16` + `tools/tighten_pauses.py` (`-38 dBFS`, `0.15 s` max gap, `<= 0.03 s` lead silence) + `tools/align.py`.
4. **Build Film Using v2 Shared Components:**
   - `src/gulf/Captions.tsx`: safe-zone baseline `632/960` (`y ≈ 1264`).
   - `src/gulf/ShortsUI.tsx`: mandatory Frame-0 `<HookBanner>`, top-left `<ShortsSlug>`, safe `<ShortsLowerThird>`.
   - `src/gulf/rig2d.gen.js`: fixed pupils (`wide`, `dazed`, `stare`) & guaranteed mouths (no `m:'none'`).
   - Keep face-fill `pointLight` intensity `<= 4.2` and cuts every `1.4–2.6 s`.
5. **Pre-Render Gate (Local & CI):**
   ```bash
   python3 tools/audit_short.py <slug>_script.txt --words <slug>_words.json --hook "..." --title "..." --cuts ... --film src/<slug>/<Slug>Film.tsx
   npx tsc --noEmit
   ```

## Key Folders
- `src/charlie_v2/`: Reference v2 build (`CharlieV2Film.tsx`, `CharlieV2Map.tsx`, `charlieV2Words.ts`).
- `src/gulf/`: Shared v2 UI overlays, captions, 2D puppet rig, lighting moods, and props.
- `src/inkbeat/`: Toon post-processing, moods, and camera/geometry helpers.
- `tools/`: `audit_short.py` (v2 gate), `new_short_v2.py` (scaffolder), `tighten_pauses.py` (v2 audio trimmer), `align.py`, map tile tools.
