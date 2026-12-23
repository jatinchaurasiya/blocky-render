"""Bundle once and render ~12 stills per 9:16 Arkhipov part at scale=0.3334 (360x640) into 6x2 contact sheets."""
import glob
import math
import shutil
import subprocess
from pathlib import Path

PROJ = Path(__file__).resolve().parent
PARTS = [
    ("ArkhipovPart1", 537),
    ("ArkhipovPart2", 542),
    ("ArkhipovPart3", 468),
]
OUT = PROJ / "out"
OUT.mkdir(exist_ok=True)
BUNDLE = Path("/tmp/arkhipov_bundle")
if BUNDLE.exists():
    shutil.rmtree(BUNDLE)

subprocess.run(["npx", "remotion", "bundle", "src/index.ts", f"--out-dir={BUNDLE}"], cwd=PROJ, check=True, stdin=subprocess.DEVNULL)

for cid, n in PARTS:
    step = max(1, math.floor((n - 1) / 11))
    seg_dir = OUT / f"tmp_{cid}"
    if seg_dir.exists():
        shutil.rmtree(seg_dir)
    subprocess.run(
        [
            "npx", "remotion", "render", str(BUNDLE), cid, str(seg_dir),
            "--sequence", "--image-format=jpeg", "--scale=0.3334", "--gl=swangle",
            "--concurrency=2", f"--every-nth-frame={step}", "--timeout=240000",
        ],
        cwd=PROJ, check=True, stdin=subprocess.DEVNULL,
    )
    imgs = sorted(seg_dir.glob("element-*.jpeg"))[:12]
    assert len(imgs) == 12, f"{cid}: expected >=12 frames, got {len(imgs)}"
    sheet = OUT / f"check_{cid.lower()}.jpg"
    inputs = []
    for p in imgs:
        inputs += ["-i", str(p)]
    layout = "|".join(f"{(i % 6) * 360}_{(i // 6) * 640}" for i in range(12))
    subprocess.run(
        ["ffmpeg", "-y", *inputs, "-filter_complex", f"xstack=inputs=12:layout={layout}", "-q:v", "2", str(sheet)],
        check=True, capture_output=True,
    )
    shutil.rmtree(seg_dir)
    print("wrote", sheet)

shutil.rmtree(BUNDLE, ignore_errors=True)
for old in glob.glob(str(OUT / "ArkhipovPart*_f*.jpg")):
    Path(old).unlink()
