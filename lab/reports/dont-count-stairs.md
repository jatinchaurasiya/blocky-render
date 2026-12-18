# dont-count-stairs — QA report

Final score **65.6 / 100** (measured 68.5 × 0.7 + visual 59 × 0.3). First video in this studio's log; 19.4 points below the 85 goal — keep the self-improving loop on.

Measured categories: camera 42, detail 56, colour 66, pacing 68, arc 76, narration 85, captions 88, sound 98.
Verify: captions 426/428 switches exact, no frames without caption; all 81 cuts at exact frames; silent hold 1.05s (after re-mux without `-shortest`).

Visual rubric (self-review from `out/dont-count-stairs_check.jpg`; no target sheet exists in this studio):
1. Character style 7 — blocky flat avatars read well; Seven's plain teal torso is a flat slab in close-ups.
2. World style 5 — street/kitchen fine; the grey stair massif and gravel yard are plain.
3. Framing 6 — full mix of wide/medium/close; several close-ups are torso-dominated.
4. Camera angles 6 — eye-level people, low wide for the stairs; no confusing angles.
5. Camera movement 5 — push-ins present but frame-to-frame change median 1.90 vs target 9.62; whip frames smear.
6. Staging 5 — crowds present, but wide stairs shots have empty foreground (stalls were removed after cropping into frame).
7. Lighting/colour 6 — bright day, grey rain act, dark coda courtyard.
8. Effects 4 — rain volume surrounds the camera: frame-filling streaks dominate the disaster act; river water is a bright slab.
9. Captions/faces 8 — captions exact, faces swap and talk throughout.
10. Overall 6 — recognisably the same series, blander and cooler than the target.

## What to change next time
1. Rain: keep the rain box in front of the camera (centre z well behind the subject from camera view), count low (~300) — segment 2860 (rain shots) took ~55 min in CI vs 10–16 for others, and rain dominates its frames.
2. Render route: bundled SwiftShader here measured ~30s/frame; system Chrome `--use-angle=gl` measured 0.7s/frame on simple scenes; GitHub Actions matrix (20 jobs) finished all frames in ~50 min wall. Prefer the matrix; install ffmpeg in the combine job (runner image lacks it).
3. mux: never use ffmpeg `-shortest` with the mixed WAV — it trims the ~1s silent end hold (measured −0.01s before, 1.05s after).
4. Camera/detail: raise push-in travel and sideways drift so frame change approaches the target; give the hero outfit detail (varsity/coat trim) and dress the foreground of wide shots (barrels/banners at front corners, not behind the set piece).
5. verify_final.py now streams frames (built in) — loading all frames OOM-killed the machine twice on this 146s video.
