"""Render 12 stills per part from build/ and assemble 4x3 contact sheets (out/check_part1..4.jpg)."""
import concurrent.futures, subprocess
from pathlib import Path
import cv2, numpy as np

PROJ = Path(__file__).resolve().parent
PARTS = [
    ("BerlinPart1", 610, 0.00),
    ("BerlinPart2", 508, 20.34),
    ("BerlinPart3", 458, 37.26),
    ("BerlinPart4", 584, 52.54),
]

def render_still(comp, frame, out_path):
    cmd = [
        "npx", "remotion", "still", "build/", comp, str(out_path),
        f"--frame={frame}", "--scale=0.3334", "--gl=angle",
        "--browser-executable=/opt/google/chrome/chrome",
        '--chromium-flags={"use-angle":"gl"}', "--timeout=120000", "--log=error",
    ]
    subprocess.run(cmd, cwd=str(PROJ), check=True)
    return out_path

def main():
    stills_dir = PROJ / "out" / "stills"
    stills_dir.mkdir(parents=True, exist_ok=True)
    tasks = []
    for comp, nframes, _ in PARTS:
        frames = [int(round(i * (nframes - 1) / 11)) for i in range(12)]
        for k, f in enumerate(frames):
            p = stills_dir / f"{comp}_{k:02d}_f{f}.jpg"
            tasks.append((comp, f, p))
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
        list(ex.map(lambda args: render_still(*args), tasks))
    for comp, nframes, t0 in PARTS:
        frames = [int(round(i * (nframes - 1) / 11)) for i in range(12)]
        tiles = []
        for k, f in enumerate(frames):
            im = cv2.imread(str(stills_dir / f"{comp}_{k:02d}_f{f}.jpg"))
            im = cv2.resize(im, (480, 270), interpolation=cv2.INTER_AREA)
            cv2.putText(im, f"{comp[-5:]} f{f} ({t0 + f / 30:.2f}s)", (10, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (217, 178, 90), 2, cv2.LINE_AA)
            tiles.append(im)
        sheet = np.vstack([np.hstack(tiles[r * 4:(r + 1) * 4]) for r in range(3)])
        out = PROJ / "out" / f"check_{comp.lower()}.jpg"
        cv2.imwrite(str(out), sheet, [cv2.IMWRITE_JPEG_QUALITY, 90])
        print("wrote", out)

if __name__ == "__main__":
    main()
