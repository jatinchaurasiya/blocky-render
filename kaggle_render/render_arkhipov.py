"""Kaggle GPU (NvidiaTeslaT4) Remotion renderer for 1962: Vasili Arkhipov (9:16 Short, 1547 frames).
Clones the repo, ensures Node 20 + Chromium + ffmpeg, probes fastest GPU GL backend,
renders ArkhipovPart1/2/3 as JPEG frame sequences, and muxes public/arkhipov_mix.wav into
/kaggle/working/arkhipov-1962-9x16.mp4.
"""
import os
import re
import shutil
import subprocess
import time
from pathlib import Path

REPO_URL = "https://github.com/jatinchaurasiya/blocky-render.git"
WORK = Path("/kaggle/working")
REPO_DIR = Path("/tmp/blocky-render")
PROJ = REPO_DIR / "trey-dark-toons"
OUT_MP4 = WORK / "arkhipov-1962-9x16.mp4"

PARTS = [
    ("ArkhipovPart1", 537, 0),
    ("ArkhipovPart2", 542, 537),
    ("ArkhipovPart3", 468, 1079),
]
TOTAL_FRAMES = 1547


def run(cmd, cwd=None, check=True, env=None):
    print(f"$ {' '.join(cmd) if isinstance(cmd, list) else cmd}", flush=True)
    return subprocess.run(cmd, cwd=cwd, check=check, env=env, stdin=subprocess.DEVNULL)


def ensure_node20():
    node_bin = Path("/tmp/node20/bin")
    if not (node_bin / "node").exists():
        run([
            "bash", "-lc",
            "curl -fsSL https://nodejs.org/dist/v20.18.1/node-v20.18.1-linux-x64.tar.xz -o /tmp/node20.tar.xz && "
            "mkdir -p /tmp/node20 && tar -xJf /tmp/node20.tar.xz -C /tmp/node20 --strip-components=1 && "
            "rm -f /tmp/node20.tar.xz"
        ])
    env = os.environ.copy()
    env["PATH"] = f"{node_bin}:{env.get('PATH', '')}"
    run(["node", "-v"], env=env)
    return env


def ensure_system_deps(env):
    run([
        "bash", "-lc",
        "apt-get update -qq && apt-get install -y -qq ffmpeg libnss3 libatk1.0-0 libatk-bridge2.0-0 "
        "libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 "
        "libpango-1.0-0 libcairo2 libasound2t64 || apt-get install -y -qq ffmpeg libnss3 libatk1.0-0 "
        "libatk-bridge2.0-0 libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 "
        "libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2"
    ], env=env)


def probe_gl(env, bundle_dir):
    run(["nvidia-smi"], check=False, env=env)
    for gl in ["angle-egl", "vulkan", "egl", "angle", "swangle"]:
        test_dir = Path("/tmp/gl_probe")
        if test_dir.exists():
            shutil.rmtree(test_dir)
        t0 = time.time()
        r = subprocess.run(
            [
                "npx", "remotion", "render", str(bundle_dir), "ArkhipovPart1", str(test_dir),
                "--sequence", "--image-format=jpeg", "--scale=1", f"--gl={gl}",
                "--concurrency=1", "--timeout=120000", "--frames=0-0",
            ],
            cwd=PROJ, env=env, capture_output=True, text=True, stdin=subprocess.DEVNULL,
        )
        dt = time.time() - t0
        if r.returncode == 0 and (test_dir / "element-0.jpeg").exists():
            print(f"GL backend '{gl}' succeeded in {dt:.1f}s!", flush=True)
            return gl
        print(f"GL backend '{gl}' failed ({r.returncode}): {(r.stderr or r.stdout)[-400:]}", flush=True)
    raise RuntimeError("No Remotion GL backend succeeded")


def main():
    t_start = time.time()
    WORK.mkdir(parents=True, exist_ok=True)
    env = ensure_node20()
    ensure_system_deps(env)

    if REPO_DIR.exists():
        shutil.rmtree(REPO_DIR)
    run(["git", "clone", "--depth=1", REPO_URL, str(REPO_DIR)], env=env)
    run(["npm", "ci"], cwd=PROJ, env=env)
    run(["npx", "tsc", "--noEmit"], cwd=PROJ, env=env)
    run(["npx", "remotion", "browser", "ensure"], cwd=PROJ, env=env)

    bundle_dir = Path("/tmp/arkhipov_bundle")
    if bundle_dir.exists():
        shutil.rmtree(bundle_dir)
    run(["npx", "remotion", "bundle", "src/index.ts", f"--out-dir={bundle_dir}"], cwd=PROJ, env=env)

    gl = probe_gl(env, bundle_dir)
    conc = "4" if gl != "swangle" else str(max(2, (os.cpu_count() or 4) // 2))

    frames_dir = Path("/tmp/frames_arkhipov")
    if frames_dir.exists():
        shutil.rmtree(frames_dir)
    frames_dir.mkdir(parents=True)

    for comp, count, offset in PARTS:
        seg_dir = Path(f"/tmp/seg_{comp}")
        if seg_dir.exists():
            shutil.rmtree(seg_dir)
        t0 = time.time()
        run([
            "npx", "remotion", "render", str(bundle_dir), comp, str(seg_dir),
            "--sequence", "--image-format=jpeg", "--scale=1", f"--gl={gl}",
            f"--concurrency={conc}", "--timeout=240000", f"--frames=0-{count - 1}",
        ], cwd=PROJ, env=env)
        print(f"Rendered {comp} ({count} frames) in {time.time() - t0:.1f}s", flush=True)

        copied = 0
        for p in sorted(seg_dir.glob("element-*.jpeg")):
            m = re.search(r"element-(\d+)\.jpeg$", p.name)
            if not m:
                continue
            g = offset + int(m.group(1))
            shutil.copy(p, frames_dir / f"{g:06d}.jpg")
            copied += 1
        assert copied == count, f"{comp}: expected {count} frames, got {copied}"

    assembled = sorted(frames_dir.glob("*.jpg"))
    assert len(assembled) == TOTAL_FRAMES, f"expected {TOTAL_FRAMES} total frames, got {len(assembled)}"

    mix_wav = PROJ / "public" / "arkhipov_mix.wav"
    run([
        "ffmpeg", "-y", "-framerate", "30", "-i", str(frames_dir / "%06d.jpg"),
        "-i", str(mix_wav),
        "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", str(OUT_MP4),
    ], env=env)
    run([
        "ffprobe", "-v", "error", "-show_entries", "format=duration,size",
        "-show_entries", "stream=width,height", "-of", "default=nw=1", str(OUT_MP4),
    ], env=env)
    print(f"DONE in {time.time() - t_start:.1f}s -> {OUT_MP4}", flush=True)


if __name__ == "__main__":
    main()
