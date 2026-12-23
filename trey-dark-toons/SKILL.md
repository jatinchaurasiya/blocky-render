---
name: trey-dark-toons
description: Make a dark, fast-paced 9:16 vertical Short cartoon explainer (1080x1920) from an engaging voiceover, in Remotion. Hand-drawn 2D cut-out characters act inside real 3D noir sets with snappy camera cuts every 1.2-2.6s, word-by-word Poppins captions, tightened speech pacing, and vertical satellite map inserts. Use for a history or news explainer Short, a "dark toons" Short, or /trey-dark-toons.
---

# trey-dark-toons (9:16 Shorts Edition)

Turns a tight, high-retention script and energetic voiceover into a 9:16 dark cartoon Short (`1080x1920`, `30 fps`): big-head 2D paper-doll characters inside lit 3D noir rooms, rapid cuts every 1.2–2.6 seconds, word-by-word synced captions, and tilted vertical satellite map inserts.

`template/` is a working Remotion project with the whole 3D look, caption overlay (`src/gulf/Captions.tsx`), and 9:16 vignette (`Bars` in `src/gulf/Dark.tsx`) wired. Build on it; do not rebuild it.

## 0. Setup & Cloud Render

Needs Node.js 20+, FFmpeg, Python (`faster-whisper`), and Remotion (render locally only for `still` contact sheets, and run full renders on GitHub Actions with `--gl=swangle` when local hardware is limited).

1. Copy `template/` into the working folder and run `npm install`.
2. Write an attention-grabbing Shorts script (`~130–160 words`, `42–52 s`, hook in the first 2 seconds) and generate `public/narration.mp3` via OpenRouter TTS (`heygen/heygen-voice-1-turbo:free` or configured model) + tempo boost + pause tightening (see Section 1).
3. Local frame checks use light stills (`--scale=0.3334`). Full 1080x1920 matrix rendering runs on GitHub Actions (`ubuntu-latest`) using `--gl=swangle` (`--use-gl=angle --use-angle=swiftshader`) with a 1-frame `preflight` job before the 20-way matrix.
4. Map shots use stitched Esri World Imagery sheets in `public/maps/` (`tools/fetch_tiles.mjs` + OpenCV stitch; show `"Map imagery © Esri, Maxar, Earthstar Geographics"` wherever published).

## 1. Script, Engaging Voice Pacing & Alignment

Short-attention viewers drop off during slow intros and dead air. Lock the audio rhythm **before** touching keyframes:2m

- **Hook in 0–2.5 s:** Open on the sharpest conflict, twist, or visual shock on Frame 0 (e.g. `"One accidental sentence on live TV tore down the Berlin Wall."`). Never open with slow background lectures.
- **Punchy cadence:** Short clauses (3–7 words each), active verbs, direct quotes, cliffhanger micro-beats (`"No briefing. No warning."`, `"Live on air."`).
- **Energize the vocal track:**
  - Synthesize clean chunks with OpenRouter (`heygen/heygen-voice-1-turbo:free`), speed up naturally (`ffmpeg -af atempo=1.15` for ~185–200 WPM crisp urgency without pitch shift), then run `tools/tighten_pauses.py --target 0.18` (trims dead gaps between words to ~180 ms while keeping 70 ms speech margins and 8 ms crossfades).
  - Encode `public/narration.mp3` (`48000 Hz`, stereo, `192k`).
- **Word timestamps:** Run `faster-whisper` (`word_timestamps=True` on 16 kHz mono PCM) -> `words.json`. Every camera cut, beat change, stamp slam, and word caption locks directly to `words.json` frame indices (`round(t * 30)`).

## 2. Captions (`src/gulf/Captions.tsx`)

- Layer `<Captions captions={CAPTIONS} baseFrame={PART_START} />` **above** `<View>`, overlays, and `Bars` so captions stay razor-sharp and never shake.
- Visual spec (scaled automatically to `1080x1920`):
  - Font: `Poppins` weight `800` (`fonts/Poppins-ExtraBold.ttf`, already loaded by `useFonts()`).
  - Style: `#FCFCFC` fill (`#ffd84d` gold for optional `hot` emphasis words), thick `#000` stroke (`paintOrder: "stroke fill"`), hard black drop shadow `(+3px, +3px)` with zero blur, centered, `whiteSpace: "nowrap"`, hard cut on each word's exact onset frame (`holds` across short pauses, never flashes blank mid-speech).
  - Placement: `baselineRatio = 682 / 960` (`~71%` down the `1920px` frame, `y ≈ 1364`), keeping faces (`22%–64%`) and bottom Shorts UI (`78%–100%`) clear.
  - Text casing via `captionText()`: lowercase by default, capitalize `"I"` and proper nouns, and `ALL CAPS` (+ `hot: true`) for impact/number/action words (`LIVE`, `SOFORT`, `IMMEDIATELY`, `28`, `OPEN`, `TEN`, `THOUSAND`).

## 3. Fast-Paced Shot Grammar (9:16)

- **A visual change every 1.2–2.6 seconds:** Never let a static angle sit for 4+ seconds. Cut between 2–3 setups per scene (wide two-shot -> tight low hero -> over-the-shoulder -> reaction snap-zoom) timed to clause starts in `words.json`.
- **Characters carry the story:** Maps are brisk 2–4 second inserts only when geography makes the point.
- **One idea per beat:** Literal visual payoff (`"next morning"` -> `NOV 10` stamp slam; `"immediately"` -> red `IMMEDIATELY` stamp; `"open the gate"` -> barrier arm swinging up).
- **Safe overlays for `1080x1920`:**
  - `Bars`: automatically renders subtle top/bottom edge vignette (`height > width`) instead of 2.39:1 bars so full vertical screen real estate stays usable.
  - `Slug`: `top: 64, right: 44`, compact `22px` tracked monospace.
  - `LowerThird`: `left: 44, right: 44, bottom: 355` (75px cleanly below the `y ≈ 1260..1385` caption band and above bottom Reels/Shorts UI so it never collides with word captions!).

## 4. 9:16 Camera Math & Framing

- In Three.js, `fov` is **vertical FOV**. At `aspect = 9/16 (0.5625)`, a `16:9` lens (`fov = 30`) crops the left/right edges to ~1/3 width.
- **9:16 lens targets:**
  - Two-character desk or room master: `fov: 44–54`, distance `4.5–5.8` so both characters fit cleanly inside `1080px` width.
  - Single-character hero close-up / reaction push: `fov: 34–42`, distance `2.4–3.4`.
  - Keep faces and upper torsos in the middle `24%–62%` of the frame height (`look.y` around `1.05–1.35` depending on desk/stage), leaving bottom `30%` for `LowerThird` + `Captions`.
- `handheld(cam, t, amp, hits, u)`: keep energetic micro-drift (`amp: 0.005–0.008`) and crisp impact jolts (`hits`) on stamp slams, phone rings, and gate openings.
- Always check every setup with 9:16 stills before launching cloud render.

## 5. Characters & Acting

- Cast in `src/gulf/rig2d.gen.js` (`charLive`) rendered via `<Cutout sprite h p cam lit squash tilt hop />` inside `<View ...><Redraw ver={live.ver} done={live.done} /></View>`.
- Stagger reaction beats by `0.25–0.45 s` between speaker and listener; use `hop`, `stomp`, `wag`, `talk: true`, and snap `yaw`/`head` turns to keep silhouettes kinetic on small phone screens.
- Keep faces lit (`NOIR` / `WAR` + warm face fill `pointLight`), light shafts behind characters, emissive props under `1.2`.

## 6. Map Shots (9:16)

- Set `W = 1080, H = 1920` and `c.aspect = 1080 / 1920` in map scenes.
- Frame routes vertically (`fov: 42–50`) and place `<Pin>`, `<Strip>`, `<Header>`, `<Tag>` inside `x: 70..1010`, `y: 160..1240` so map labels never overlap `Captions` (`y ≈ 1364`).
- Include `"Map imagery © Esri, Maxar, Earthstar Geographics"` above the bottom vignette (`bottom: 100`).

## 7. Sound

- Voice (after `atempo` + `tighten_pauses.py`) is the master clock.
- Mix SFX (`whoosh` before every fast cut, `boom` on stamps/impacts, `tick`/`tock` on typewriter slugs, `pop`/`click` on map pins, scene ambience like phone rings or cheers) at **`-8 dB` under voice peak** (`volumedetect` check on isolated SFX stem).
- Add a tight dark rhythmic pulse / minor-key underscore bed ducked cleanly under speech.

## 8. Build in Parts, Check Stills Locally, Render Final in CI

1. Split into 3–4 parts (`~14–18 s` each, `1080x1920` @ `30 fps`, `defaultProps={{ audio: false }}` for frame-sequence render).
2. Run `npx tsc --noEmit`.
3. Render 12 stills per part locally at `--scale=0.3334` (`360x640`) and inspect contact sheets for 9:16 framing, caption-vs-lower-third clearance, map label bounds, and face lighting.
4. Push & run GitHub Actions matrix (`--gl=swangle`) + `combine` (`ffmpeg` assemble + `berlin_mix.wav` mux) to produce final `1080x1920` MP4.
5. Download artifact, run `ffprobe` + `volumedetect` + 2 fps contact sheet check, and report what was checked vs not watched at 1x speed.
