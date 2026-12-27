# Hyperions Labs — 9:16 Service Shorts

Standalone Remotion project for **Hyperions Labs** promo/service/client explainer Shorts — completely separated from `trey-dark-toons/` (which stays purely for History/Dark Toons content).

Uses the exact same visual language: 2D paper-doll characters inside lit 3D noir/modern sets, `Poppins` + `Noto Sans Devanagari` word-by-word captions, rubber stamps, snappy 9:16 camera cuts, and **GitHub Actions** rendering (`--gl=swangle`).

## Structure

- `src/engine/` — Self-contained 3D cartoon renderer (`gulf/` + `inkbeat/`) with zero imports from `trey-dark-toons/`
- `src/shared/` — Reusable Hyperions Labs kit:
  - `HyperionsKit.tsx` (`BrandPill`, `LowerThird`, `Slug`, `HypStamp`, `CAST`, `perform`, `camAt`, `handheld`)
  - `HyperionsProps.tsx` (`ClinicBoard`, `RateScreen`, `GooglePhone`, `PenaltyInvoice`, `HyperionsOutroBoard`, `MedCross`, `SirenLamp`)
- `src/videos/<slug>/` — One folder per video story/script (`*Film.tsx`, `*Words.ts`)
- `videos/<slug>/` — Script, word timestamps JSON, voiceover, caption builder, and audio mixer scripts
- `public/videos/<slug>/` — Final `narration.mp3` and `mix.wav` (tracked for GitHub Actions; `chunks/` is gitignored)
- `public/brand/` — Official **Hyperion Labs** logo variations (`hyperion-mark-h.png`, `hyperion-icon-dark.png`, `hyperion-logo-horizontal-tight.png`, `hyperion-banner-dark.jpg`, master sheets) — see [`BRAND.md`](./BRAND.md)
- `public/fonts/` — `Poppins` + `Noto Sans Devanagari` (Marathi, Hindi, English)
- `tools/` — `align_hi.py` (Hindi/Hinglish Whisper aligner) & `tighten_pauses.py`

## Videos

| Slug | Topic | Compositions | Workflow |
| --- | --- | --- | --- |
| `clinic-rule` | Maharashtra mandatory clinic website & trilingual rates (`₹50,000` fine) | `ClinicRulePart1..3` | `.github/workflows/render-hyperions-clinic.yml` |
| `three-questions` | 3 Questions for Doctors (`₹2,500` / `₹5,000` / `₹50,000` / `₹5,00,000` fine) + `Comment CLINIC` CTA | `ThreeQuestionsPart1..3` | `.github/workflows/render-hyperions-three-questions.yml` |

## Adding a new Hyperions Labs video

1. Create `videos/<slug>/script.txt` and copy/adapt `gen_voice.py`, `make_captions.py`, and `mix.py` from `videos/clinic-rule/`.
2. Generate `public/videos/<slug>/narration.mp3`, `videos/<slug>/words.json`, `public/videos/<slug>/mix.wav`, and `src/videos/<slug>/<slug>Words.ts`.
3. Create `src/videos/<slug>/<Name>Film.tsx` importing from `../../engine/...` and `../../shared/...`.
4. Register its 3 parts in `src/Root.tsx`.
5. Add `.github/workflows/render-hyperions-<slug>.yml` with `working-directory: hyperions-labs`.
6. Check `npx tsc --noEmit` + light preview stills locally, push to `main`, and run via GitHub Actions!
