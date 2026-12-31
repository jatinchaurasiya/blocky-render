// High-contrast, brightened 9:16 (1080x1920) Esri satellite map shots for Checkpoint Charlie v2.
// All labels sit strictly inside YouTube Shorts safe zone (top >= 230, bottom <= 1140) above Captions.
import React from "react";
import {
  BERLIN_CC, CharlieMapFrame, atMap, cl, ease, mix, mixV, useCharlieSheets,
} from "../charlie/CharlieMap";
import type { MapCam, MapKey, MapShot } from "../charlie/CharlieMap";
import { ShortsSlug } from "../gulf/ShortsUI";
import type { V3 } from "../inkbeat/types";

export { BERLIN_CC, CharlieMapFrame, cl, ease, mix, mixV, useCharlieSheets };

const W = 1080;
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const CRIMSON = "#e0364a";
const GOLD = "#ffd84d";
const SKY = "#58d4ff";

const back = (x: number) => {
  const t = cl(x);
  return 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
};

const camAt = (keys: MapKey[], u: number): MapCam => {
  let i = 0;
  while (i < keys.length - 2 && u >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const k = b.t > a.t ? ease((u - a.t) / (b.t - a.t)) : 0;
  return { pos: mixV(a.pos, b.pos, k), look: mixV(a.look, b.look, k), fov: mix(a.fov, b.fov, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k) };
};

const drift = (c: MapCam, t: number, amp: number): MapCam => {
  const d = Math.hypot(c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]);
  const n = (a: number, b: number, p: number) => Math.sin(t * a + p) * 0.6 + Math.sin(t * b + p * 1.7) * 0.4;
  return {
    ...c,
    look: [c.look[0] + n(1.1, 2.2, 1) * amp * d, c.look[1], c.look[2] + n(0.9, 2.3, 3) * amp * d],
    roll: (c.roll ?? 0) + n(0.7, 1.5, 5) * amp * 14,
  };
};

type Proj = (p: V3) => { x: number; y: number; s: number; ok: boolean };

const pathOf = (P: Proj, pts: V3[], close = false) => {
  let d = "";
  pts.forEach((p, i) => {
    const q = P(p);
    d += (i ? "L" : "M") + q.x.toFixed(1) + "," + q.y.toFixed(1);
  });
  return d + (close ? "Z" : "");
};

const WallLine: React.FC<{ P: Proj; pts: V3[]; grow: number; color?: string }> = ({ P, pts, grow, color = GOLD }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={pathOf(P, pts)} stroke={color} strokeWidth={11} opacity={0.55 * cl(grow)} filter="url(#glow)" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - cl(grow)} />
    <path d={pathOf(P, pts)} stroke="#fff6d6" strokeWidth={4} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - cl(grow)} />
  </g>
);

const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string }> = ({
  P, c, r, grow, spin = 0, n = 22, w = 0.2, color = CRIMSON,
}) => {
  const dashes: string[] = [];
  const shown = Math.floor(cl(grow) * n);
  for (let i = 0; i < shown; i++) {
    const a0 = spin + (i / n) * Math.PI * 2, a1 = spin + ((i + 0.58) / n) * Math.PI * 2;
    const q: V3[] = [];
    for (let j = 0; j <= 4; j++) {
      const a = mix(a0, a1, j / 4);
      q.push([c[0] + Math.cos(a) * (r + w), 0, c[2] + Math.sin(a) * (r + w)]);
    }
    for (let j = 4; j >= 0; j--) {
      const a = mix(a0, a1, j / 4);
      q.push([c[0] + Math.cos(a) * (r - w), 0, c[2] + Math.sin(a) * (r - w)]);
    }
    dashes.push(pathOf(P, q, true));
  }
  return (
    <g>
      <path d={dashes.join("")} fill={color} opacity={0.55} filter="url(#glow)" />
      <path d={dashes.join("")} fill={color} />
    </g>
  );
};

const Pin: React.FC<{ P: Proj; p: V3; text: string; k: number; color?: string; fg?: string; up?: number }> = ({
  P, p, text, k, color = CRIMSON, fg = "#fff", up = 52,
}) => {
  if (k <= 0) return null;
  const q = P(p);
  const s = back(k);
  const cx = Math.max(190, Math.min(W - 190, q.x));
  return (
    <div style={{ position: "absolute", left: q.x, top: q.y, opacity: cl(k * 4) }}>
      <div style={{ position: "absolute", left: -7, top: -7, width: 14, height: 14, borderRadius: 7, background: "#fff", boxShadow: "0 0 14px rgba(255,255,255,0.85)" }} />
      <div style={{ position: "absolute", left: -1, top: -up * s, width: 2, height: up * s, background: "#fff" }} />
      <div
        style={{
          position: "absolute",
          left: cx - q.x,
          top: -up * s,
          transform: `translate(-50%,-100%) scale(${s})`,
          transformOrigin: "50% 100%",
          whiteSpace: "nowrap",
          background: color,
          color: fg,
          font: `800 24px ${SANS}`,
          padding: "6px 16px",
          borderRadius: 6,
          boxShadow: "0 8px 22px rgba(0,0,0,0.7)",
        }}
      >
        {text}
      </div>
    </div>
  );
};

const Strip: React.FC<{ x: number; y: number; text: string; k: number; bg?: string; fg?: string }> = ({
  x, y, text, k, bg = CRIMSON, fg = "#fff",
}) =>
  k <= 0 ? null : (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(-50%,-50%) scale(${mix(1.35, 1, back(k))})`,
        opacity: cl(k * 5),
        background: bg,
        color: fg,
        font: `800 38px ${SANS}`,
        letterSpacing: "0.04em",
        padding: "8px 24px",
        borderRadius: 8,
        whiteSpace: "nowrap",
        boxShadow: "0 10px 28px rgba(0,0,0,0.75)",
      }}
    >
      {text}
    </div>
  );

// Geography
const CHECKPOINT = atMap(BERLIN_CC, 13.39, 52.507);
const WEST_NEAR = atMap(BERLIN_CC, 13.383, 52.503);
const EAST_NEAR = atMap(BERLIN_CC, 13.397, 52.511);
const WEST_FAR = atMap(BERLIN_CC, 13.370, 52.497);
const EAST_FAR = atMap(BERLIN_CC, 13.410, 52.517);
const WALL_PTS: V3[] = [
  atMap(BERLIN_CC, 13.34, 52.512),
  atMap(BERLIN_CC, 13.377, 52.516),
  atMap(BERLIN_CC, 13.385, 52.508),
  CHECKPOINT,
  atMap(BERLIN_CC, 13.41, 52.505),
  atMap(BERLIN_CC, 13.44, 52.501),
];

// Brighter, punchier satellite grade (never black void on phone screens!)
const BRIGHT_BERLIN = "grayscale(0.28) contrast(1.22) brightness(1.06)";

/** Shot 1 (3.14 - 5.10s): Fast zoom slam onto Checkpoint Charlie — "Just one hundred yards apart in Berlin." */
export const shotV2BerlinSlam = (u: number, t: number, dur = 1.96): MapShot => {
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [CHECKPOINT[0] - 2.0, 17.5, CHECKPOINT[2] + 14.5], look: CHECKPOINT, fov: 50, roll: -2 },
        { t: dur, pos: [CHECKPOINT[0] + 0.6, 11.2, CHECKPOINT[2] + 8.8], look: CHECKPOINT, fov: 44, roll: 1 },
      ],
      u,
    ),
    t,
    0.0025,
  );
  return {
    sheet: BERLIN_CC,
    cam,
    wash: "#2a2024",
    washK: 0.45,
    filter: BRIGHT_BERLIN,
    svg: (P) => (
      <>
        <WallLine P={P} pts={WALL_PTS} grow={cl(u / 0.65)} color={GOLD} />
        <Ring P={P} c={CHECKPOINT} r={1.65 + 0.22 * Math.sin(u * 12)} grow={cl((u - 0.15) / 0.35)} spin={u * 1.1} n={20} w={0.18} color={CRIMSON} />
      </>
    ),
    html: (P) => (
      <>
        <ShortsSlug text="CHECKPOINT CHARLIE // BERLIN" />
        <Strip x={540} y={320} text="100 YARDS APART" k={(u - 0.12) / 0.22} bg={CRIMSON} fg="#fff" />
        <Pin P={P} p={WEST_NEAR} text="10 U.S. TANKS" k={(u - 0.2) / 0.22} color={SKY} fg="#061c28" up={-44} />
        <Pin P={P} p={EAST_NEAR} text="10 SOVIET TANKS" k={(u - 0.35) / 0.22} color={CRIMSON} up={52} />
      </>
    ),
  };
};

/** Shot 14 (30.52 - 33.15s): Aerial withdrawal — "Tank by tank, both armies backed out of armageddon." */
export const shotV2Withdrawal = (u: number, t: number, dur = 2.63): MapShot => {
  const kBack = ease(u / (dur * 0.85));
  const westPos = mixV(WEST_NEAR, WEST_FAR, kBack);
  const eastPos = mixV(EAST_NEAR, EAST_FAR, kBack);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [CHECKPOINT[0] - 0.6, 12.5, CHECKPOINT[2] + 9.5], look: CHECKPOINT, fov: 46, roll: 1 },
        { t: dur, pos: [CHECKPOINT[0] + 0.5, 18.2, CHECKPOINT[2] + 14.2], look: CHECKPOINT, fov: 48, roll: 0 },
      ],
      u,
    ),
    t,
    0.002,
  );
  return {
    sheet: BERLIN_CC,
    cam,
    wash: "#202430",
    washK: 0.42,
    filter: BRIGHT_BERLIN,
    svg: (P) => (
      <>
        <WallLine P={P} pts={WALL_PTS} grow={1} color={GOLD} />
        <Ring P={P} c={CHECKPOINT} r={mix(1.7, 2.4, kBack)} grow={1} spin={u * 0.5} n={22} w={0.18} color={SKY} />
      </>
    ),
    html: (P) => (
      <>
        <ShortsSlug text="OCT 28, 1961 // WITHDRAWAL" />
        <Strip x={540} y={320} text="BOTH ARMIES BACKED OUT" k={(u - 0.1) / 0.22} bg="#0d1320" fg={GOLD} />
        <Pin P={P} p={westPos} text="← U.S. PULLBACK" k={cl((u + 0.2) / 0.3)} color={SKY} fg="#061c28" up={-44} />
        <Pin P={P} p={eastPos} text="SOVIET PULLBACK →" k={cl((u + 0.2) / 0.3)} color={CRIMSON} up={52} />
      </>
    ),
  };
};
