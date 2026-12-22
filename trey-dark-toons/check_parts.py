"""Render 12 lightweight stills per 9:16 part at scale=0.3334 (360x640) and stack into 6x2 contact sheets."""
import subprocess
from pathlib import Path

PROJ = Path(__file__).resolve().parent
PARTS = [
    ("BerlinPart1", 599),
    ("BerlinPart2", 557),
    ("BerlinPart3", 431),
]
OUT = PROJ / "out"
OUT.mkdir(exist_ok=True)

for cid, n in PARTS:
    frames = [round(i * (n - 1) / 11) for i in range(12)]
    imgs = []
    for k, fr in enumerate(frames):
        p = OUT / f"{cid}_f{k:02d}.jpg"
        imgs.append(p)
        subprocess.run(
            ["npx", "remotion", "still", "src/index.ts", cid, str(p),
             f"--frame={fr}", "--scale=0.3334", "--gl=swangle", "--timeout=240000"],
            cwd=PROJ, check=True, stdout=subprocess.DEVNULL,
        )
    sheet = OUT / f"check_{cid.lower()}.jpg"
    inputs = []
    for p in imgs:
        inputs += ["-i", str(p)]
    layout = "|".join(f"{(i % 6) * 360}_{(i // 6) * 640}" for i in range(12))
    subprocess.run(
        ["ffmpeg", "-y", *inputs, "-filter_complex", f"xstack=inputs=12:layout={layout}", "-q:v", "2", str(sheet)],
        check=True, capture_output=True,
    )
    for p in imgs:
        p.unlink()
    print("wrote", sheet)
