// Word-by-word kinetic captions for 9:16 vertical Shorts (matching workspace Caps spec):
//   white #FCFCFC fill, thick black outline, hard black drop shadow (+2, +2), no blur,
//   centered, never wraps, hard switch on word onset frame, holds across pauses.
// Uses "Poppins" (weight 800/700) already preloaded by useFonts() in inkbeat/core/frame.tsx.
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

export type Caption = { w: string; f: number; hot?: boolean };

export const CAPTION_TUNE = {
  xHeight: 36, // measured at 960px height / 720px width -> scales cleanly by k
  baselineRatio: 682 / 960, // ~71% down the 9:16 frame, clear of mid-frame faces & lower Shorts UI
  outline: 4,
  shadow: 2,
};

const EM_PER_XHEIGHT = 1 / 0.548;
const ASCENT = 1.05;

export const Captions: React.FC<{ captions: Caption[]; baseFrame?: number }> = ({ captions, baseFrame = 0 }) => {
  const frame = baseFrame + useCurrentFrame();
  const { width, height } = useVideoConfig();
  let active: Caption | null = null;
  for (const c of captions) {
    if (c.f <= frame) active = c;
    else break;
  }
  if (!active) return null;

  // Scale proportional to 720x960 reference so 1080x1920 gets ~98px punchy single-word caps without wrapping.
  const k = Math.min(width / 720, height / 960);
  const size = CAPTION_TUNE.xHeight * EM_PER_XHEIGHT * k;
  const baseline = CAPTION_TUNE.baselineRatio * height;
  const base: React.CSSProperties = {
    position: "absolute",
    left: 0,
    width,
    textAlign: "center",
    whiteSpace: "nowrap",
    top: baseline - ASCENT * size,
    fontFamily: 'Poppins, "Noto Sans Devanagari", Helvetica, Arial, sans-serif',
    fontSize: size,
    lineHeight: 1.4,
    fontWeight: 800,
    WebkitTextStroke: `${CAPTION_TUNE.outline * 2 * k}px #000`,
    paintOrder: "stroke fill",
    letterSpacing: 0,
    pointerEvents: "none",
  };
  const s = CAPTION_TUNE.shadow * k;
  const fill = active.hot ? "#ffd84d" : "#FCFCFC";
  return (
    <>
      <div style={{ ...base, color: "#000", transform: `translate(${s}px, ${s}px)` }}>{active.w}</div>
      <div style={{ ...base, color: fill }}>{active.w}</div>
    </>
  );
};

/** Format a spoken word into Shorts caption text: lowercase by default, preserves "I", proper names, and ALL-CAPS emphasis. */
export const captionText = (spoken: string, names: string[] = [], capsWords: string[] = []) => {
  const bare = spoken.replace(/[^\p{L}\p{N}'’-]/gu, "").replace(/’/g, "'");
  const low = bare.toLowerCase();
  if (!bare) return "";
  if (capsWords.some((x) => x.toLowerCase() === low)) return bare.toUpperCase();
  const name = names.find((x) => x.toLowerCase() === low);
  if (name) return name;
  if (low === "i" || low.startsWith("i'")) return "I" + low.slice(1);
  return low;
};
