// YouTube Shorts 9:16 (1080x1920) safe-zone overlays designed for VVSA & muted scrollers.
// Safe pixel map on 1080x1920:
//   0..220    -> YouTube top chrome (leave clear of critical copy)
//   230..395  -> HookBanner (Frame 0 instant 3-5 word hook, holds 0..2.4s, zero fade-in delay)
//   410..1120 -> Main character / action / map focal zone
//   1145..1270 -> Captions (baselineRatio = 632/960, y≈1264)
//   1310..1420 -> ShortsLowerThird (bottom: 500, safely above YouTube bottom 25% UI bar)
//   1440..1920 -> YouTube bottom UI zone (avatar, title, sound bar — keep completely clear!)
//   right > 960 (below y=960) -> Like/Comment/Share action rail
import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";

const SANS = "Poppins, Helvetica, Arial, sans-serif";
const SERIF = 'Georgia, "Times New Roman", serif';
const TYPE = '"Courier New", Courier, monospace';

const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};

/**
 * Mandatory Frame 0 hook headline (3–5 words, muted-safe, ZERO fade-in delay).
 * Gives scrollers an immediate promise in the first 100ms instead of a lone filler caption word ("in").
 * Put the punch word in `accent` to render it in gold (#ffd84d) or crimson (#ff4e38).
 */
export const HookBanner: React.FC<{
  line1: string;
  accent?: string;
  line2?: string;
  accentColor?: string;
  durationSec?: number;
  baseFrame?: number;
  fps?: number;
}> = ({
  line1,
  accent,
  line2,
  accentColor = "#ffd84d",
  durationSec = 2.4,
  baseFrame = 0,
  fps = 30,
}) => {
  const frame = baseFrame + useCurrentFrame();
  const u = frame / fps;
  const { width, height } = useVideoConfig();
  if (u > durationSec + 0.18) return null;

  const k = Math.min(width / 1080, height / 1920);
  // Instant visibility on Frame 0 (no fade-in!); subtle punch scale settle in first 0.14s, fast exit.
  const pop = u < 0.14 ? 1.07 - 0.07 * ease(u / 0.14) : 1;
  const fadeOut = u > durationSec ? 1 - ease((u - durationSec) / 0.18) : 1;

  return (
    <div
      style={{
        position: "absolute",
        left: 56 * k,
        right: 56 * k,
        top: 232 * k,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "none",
        opacity: fadeOut,
        transform: `scale(${pop})`,
      }}
    >
      <div
        style={{
          background: "rgba(8, 8, 14, 0.86)",
          border: `${3 * k}px solid ${accentColor}`,
          borderRadius: 14 * k,
          padding: `${16 * k}px ${30 * k}px`,
          boxShadow: `0 ${10 * k}px ${28 * k}px rgba(0,0,0,0.68)`,
          textAlign: "center",
          maxWidth: 940 * k,
        }}
      >
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 800,
            fontSize: 58 * k,
            lineHeight: 1.08,
            letterSpacing: "0.01em",
            textTransform: "uppercase",
            color: "#fcfcfc",
            textShadow: `${3 * k}px ${3 * k}px 0 #000`,
          }}
        >
          {line1}
          {accent ? (
            <>
              {" "}
              <span style={{ color: accentColor }}>{accent}</span>
            </>
          ) : null}
        </div>
        {line2 ? (
          <div
            style={{
              fontFamily: SANS,
              fontWeight: 800,
              fontSize: 42 * k,
              lineHeight: 1.15,
              marginTop: 6 * k,
              textTransform: "uppercase",
              color: "#f4f1ea",
              opacity: 0.96,
              textShadow: `${2 * k}px ${2 * k}px 0 #000`,
            }}
          >
            {line2}
          </div>
        ) : null}
      </div>
    </div>
  );
};

/**
 * Safe-zone location/date stamp placed top-LEFT below YouTube chrome (never under top-right ⋮ / Ask controls).
 */
export const ShortsSlug: React.FC<{ text: string }> = ({ text }) => {
  const { width, height } = useVideoConfig();
  const k = Math.min(width / 1080, height / 1920);
  return (
    <div
      style={{
        position: "absolute",
        left: 48 * k,
        top: 170 * k,
        padding: `${6 * k}px ${14 * k}px`,
        background: "rgba(8, 8, 14, 0.72)",
        borderLeft: `${4 * k}px solid #f0be4a`,
        font: `700 ${24 * k}px ${TYPE}`,
        letterSpacing: "0.1em",
        color: "#f4f1ea",
        textShadow: `0 ${2 * k}px ${8 * k}px rgba(0,0,0,0.95)`,
        pointerEvents: "none",
      }}
    >
      {text}
    </div>
  );
};

/**
 * Safe-zone lower-third positioned cleanly BETWEEN Captions (y≈1264) and YouTube Shorts bottom UI (y>=1440).
 * Keeps right margin >= 120px to stay clear of Like/Comment/Share buttons.
 */
export const ShortsLowerThird: React.FC<{
  title: string;
  slug: string;
  u: number;
  at: number;
  out: number;
}> = ({ title, slug, u, at, out }) => {
  const { width, height } = useVideoConfig();
  const k = Math.min(width / 1080, height / 1920);
  const a = u - at;
  if (a < 0 || u > out + 0.2) return null;
  const fade = 1 - ease((u - out) / 0.2);
  const typed = slug.slice(0, Math.floor(cl((a - 0.16) / 0.52) * slug.length));
  const cursor = a > 0.16 && Math.floor(a * 4) % 2 === 0 && typed.length < slug.length;
  return (
    <div
      style={{
        position: "absolute",
        left: 48 * k,
        right: 132 * k,
        bottom: 500 * k,
        opacity: fade,
        pointerEvents: "none",
        background: "linear-gradient(90deg, rgba(6,6,12,0.84) 0%, rgba(6,6,12,0.48) 78%, transparent 100%)",
        padding: `${12 * k}px ${20 * k}px`,
        borderLeft: `${5 * k}px solid #f0be4a`,
      }}
    >
      <div
        style={{
          font: `700 ${34 * k}px ${SERIF}`,
          letterSpacing: "0.08em",
          color: "#f8f4ea",
          textTransform: "uppercase",
          textShadow: `0 ${2 * k}px ${10 * k}px rgba(0,0,0,0.95)`,
          opacity: ease(a / 0.18),
        }}
      >
        {title}
      </div>
      <div
        style={{
          font: `700 ${23 * k}px ${TYPE}`,
          letterSpacing: "0.06em",
          color: "#ffd84d",
          marginTop: 4 * k,
          height: 26 * k,
          textShadow: `0 ${2 * k}px ${8 * k}px rgba(0,0,0,0.95)`,
        }}
      >
        {typed}
        {cursor ? "\u2588" : ""}
      </div>
    </div>
  );
};

/**
 * Compact safe-zone Follow / Subscribe CTA pill for the final 3-4 seconds of a Short.
 * Never show in the first 3 seconds (protects VVSA); sits cleanly below Captions & above YouTube bottom UI.
 */
export const SubscribeBadge: React.FC<{
  u: number;
  at?: number;
  handle?: string;
  label?: string;
}> = ({
  u,
  at = 0,
  handle = "@historybytrey",
  label = "FOLLOW & SUBSCRIBE",
}) => {
  const { width, height } = useVideoConfig();
  const k = Math.min(width / 1080, height / 1920);
  const a = u - at;
  if (a < 0) return null;
  const pop = a < 0.2 ? 0.85 + 0.15 * ease(a / 0.2) : 1 + 0.025 * Math.sin((a - 0.2) * 7);
  const op = ease(a / 0.18);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 500 * k,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
        opacity: op,
        transform: `scale(${pop})`,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14 * k,
          background: "rgba(10, 10, 16, 0.90)",
          border: `${3 * k}px solid #e0364a`,
          borderRadius: 999,
          padding: `${12 * k}px ${28 * k}px`,
          boxShadow: `0 ${8 * k}px ${24 * k}px rgba(0,0,0,0.75)`,
        }}
      >
        <div
          style={{
            background: "#e0364a",
            color: "#fff",
            fontFamily: SANS,
            fontWeight: 800,
            fontSize: 24 * k,
            letterSpacing: "0.06em",
            padding: `${5 * k}px ${14 * k}px`,
            borderRadius: 999,
          }}
        >
          {label}
        </div>
        <div
          style={{
            color: "#ffd84d",
            fontFamily: SANS,
            fontWeight: 800,
            fontSize: 26 * k,
            letterSpacing: "0.02em",
          }}
        >
          {handle}
        </div>
      </div>
    </div>
  );
};
