// Downloads Esri World_Imagery tiles for a tile range and writes them as numbered files (row-major) for ffmpeg to stitch.
// usage: node fetch_tiles.mjs <outDir> <z> <x0> <x1> <y0> <y1>
import fs from "node:fs";
import path from "node:path";
const [out, z, x0, x1, y0, y1] = [process.argv[2], ...process.argv.slice(3).map(Number)];
fs.mkdirSync(out, { recursive: true });
const jobs = [];
let n = 0;
for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) jobs.push({ x, y, i: n++ });
const N = 1 << z;
const get = async (j) => {
  const f = path.join(out, String(j.i).padStart(4, "0") + ".jpg");
  if (fs.existsSync(f) && fs.statSync(f).size > 500) return;
  const url = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${j.y}/${((j.x % N) + N) % N}`;
  for (let a = 0; a < 5; a++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "map-stitcher" } });
      if (!r.ok) throw new Error("http " + r.status);
      fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
      return;
    } catch (e) {
      await new Promise((s) => setTimeout(s, 600 * (a + 1)));
      if (a === 4) throw new Error("tile failed " + url + " " + e.message);
    }
  }
};
let k = 0;
const worker = async () => { while (k < jobs.length) await get(jobs[k++]); };
await Promise.all([worker(), worker(), worker(), worker()]);
console.log("tiles", jobs.length);