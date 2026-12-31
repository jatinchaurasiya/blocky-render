"""Fast local visual verification for Charlie v2:
Bundles once and renders 6 key frames across all 3 parts at scale=0.3334 (360x640):
  1. Frame 0 (Tank Hero + Commanders + HookBanner)
  2. Berlin Aerial Map Slam (Part 1 f=115)
  3. Trigger Face Close-Up (Part 1 f=175)
  4. Two Generals Face-Off (Part 2 f=75)
  5. Secret Deal Stamp (Part 2 f=175)
  6. Loop-Back Tank Hero (Part 3 f=385)
Saves out/charlie_v2_f0.jpg + 3x2 contact sheet out/charlie_v2_preview_grid.jpg.
"""
import shutil
import subprocess
from pathlib import Path

PROJ = Path(__file__).resolve().parent
OUT = PROJ / "out"
OUT.mkdir(exist_ok=True)
BUNDLE = Path("/tmp/charlie_v2_bundle")
if BUNDLE.exists():
    shutil.rmtree(BUNDLE)

subprocess.run(["npx", "remotion", "bundle", "src/index.ts", f"--out-dir={BUNDLE}"], cwd=PROJ, check=True, stdin=subprocess.DEVNULL)

SAMPLES = [
    ("CharlieV2Part1", 0, "s0_hook.jpg"),
    ("CharlieV2Part1", 115, "s1_map.jpg"),
    ("CharlieV2Part1", 175, "s2_face.jpg"),
    ("CharlieV2Part2", 75, "s3_generals.jpg"),
    ("CharlieV2Part2", 175, "s4_secret.jpg"),
    ("CharlieV2Part3", 385, "s5_loop.jpg"),
]

tmp = OUT / "tmp_v2_samples"
if tmp.exists():
    shutil.rmtree(tmp)
tmp.mkdir()

paths = []
for comp, fr, fname in SAMPLES:
    dest = tmp / fname
    subprocess.run(
        [
            "npx", "remotion", "still", str(BUNDLE), comp, str(dest),
            f"--frame={fr}", "--image-format=jpeg", "--scale=0.3334", "--gl=swangle", "--timeout=240000",
        ],
        cwd=PROJ, check=True, stdin=subprocess.DEVNULL,
    )
    paths.append(dest)
    print("rendered", fname)

shutil.copy(paths[0], OUT / "charlie_v2_f0.jpg")
inputs = []
for p in paths:
    inputs += ["-i", str(p)]
layout = "|".join(f"{(i % 3) * 360}_{(i // 3) * 640}" for i in range(6))
grid = OUT / "charlie_v2_preview_grid.jpg"
subprocess.run(
    ["ffmpeg", "-y", *inputs, "-filter_complex", f"xstack=inputs=6:layout={layout}", "-q:v", "2", str(grid)],
    check=True, capture_output=True,
)
shutil.rmtree(tmp, ignore_errors=True)
shutil.rmtree(OUT / "tmp_CharlieV2Part1", ignore_errors=True)
shutil.rmtree(BUNDLE, ignore_errors=True)
print("wrote", OUT / "charlie_v2_f0.jpg", "and", grid)
