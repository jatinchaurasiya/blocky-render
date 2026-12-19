# dont-count-stairs-short — QA report (60s remake)

Final score **68.3 / 100** (measured 71.0 × 0.7 + visual 62 × 0.3), up from 65.6 for the 146s version. 16.7 points below the 85 goal.

Measured: camera 50, detail 53, colour 67, pacing 79, arc 62, narration 96, captions 88, sound 100.
Verify: captions 208/210 exact, sync median +0ms, silent hold 1.08s, 69.10s total.

Visual rubric (self-review from `out/dont-count-stairs-short_check.jpg`): character 7, world 6, framing 6, angles 6, movement 5, staging 6, lighting 6, effects 6, captions/faces 8, overall 6. Improvements over v1: varsity hero detail, thinner rain, warm grade (warmth 1.14). Remaining: whip-frame smear, dark courtyard coda, grey stair massif in wides.

## What to change next time
1. Rain at 0.3 scale with the box centred away from camera read much better — keep it.
2. Segment 1480 (act) was again the slowest in CI (~35 min); crowd-cheer shots are heavy under llvmpipe.
3. Matrix segment boundaries must be computed, not hand-typed (1928 typo cost a gap job + manual assembly).
4. Camera category remains weakest (50): frame change median 1.88 vs 9.62 — increase travel/drift, not just push %.
