// High-contrast brightened 9:16 (1080x1920) Esri satellite map shots for Damascus Titan II v2.
// Labels stay strictly inside YouTube Shorts safe zones (top >= 230, bottom <= 1140) above Captions.
import React from "react";
import {
  ARKANSAS, DamascusMapFrame, atMap, cl, ease, mix, mixV, useDamascusSheets,
} from "../damascus/DamascusMap";
import type { MapCam, MapKey, MapShot } from "../damascus/DamascusMap";
import { ShortsSlug } from "../gulf/ShortsUI";
import type { V3 } from "../inkbeat/types";

export { ARKANSAS, DamascusMapFrame, cl, ease, mix, mixV, useDamascusSheets };

const W = 1080;
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const CRIMSON = "#e0364a";
const GOLD = "#ffd84d";
const AMBER = "#ff9d2e";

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
        font: `800 36px ${SANS}`,
        letterSpacing: "0.04em",
        padding: "8px 22px",
        borderRadius: 8,
        whiteSpace: "nowrap",
        boxShadow: "0 10px 28px rgba(0,0,0,0.75)",
      }}
    >
      {text}
    </div>
  );

const DAMASCUS = atMap(ARKANSAS, -92.41, 35.37);
const LITTLE_ROCK = atMap(ARKANSAS, -92.29, 34.75);
const MEMPHIS = atMap(ARKANSAS, -90.05, 35.15);
const BRIGHT_AR = "grayscale(0.28) contrast(1.22) brightness(1.06)";

export const shotDamascusV2BlastMap = (u: number, t: number, dur = 2.4): MapShot => {
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [DAMASCUS[0] - 1.2, 14.5, DAMASCUS[2] + 11.2], look: [DAMASCUS[0] + 0.4, 0, DAMASCUS[2] + 0.4], fov: 46, roll: -2 },
        { t: dur, pos: [DAMASCUS[0] + 0.8, 19.5, DAMASCUS[2] + 15.0], look: [DAMASCUS[0] + 0.5, 0, DAMASCUS[2] + 0.6], fov: 48, roll: 1 },
      ],
      u,
    ),
    t,
    0.0024,
  );
  const pulse = 1 + 0.12 * Math.sin(u * 10);
  return {
    sheet: ARKANSAS,
    cam,
    wash: "#2e1a12",
    washK: 0.44,
    filter: BRIGHT_AR,
    svg: (P) => (
      <>
        <Ring P={P} c={DAMASCUS} r={1.6 * pulse} grow={cl(u / 0.4)} spin={u * 1.1} n={20} w={0.18} color={CRIMSON} />
        <Ring P={P} c={DAMASCUS} r={3.6} grow={cl((u - 0.18) / 0.5)} spin={-u * 0.55} n={24} w={0.14} color={AMBER} />
      </>
    ),
    html: (P) => (
      <>
        <ShortsSlug text="DAMASCUS, ARKANSAS // 1980" />
        <Strip x={540} y={320} text="9 MEGATON BLAST ZONE" k={(u - 0.08) / 0.2} bg={CRIMSON} fg="#fff" />
        <Pin P={P} p={DAMASCUS} text="SILO 374-7" k={(u - 0.12) / 0.2} color={CRIMSON} up={52} />
        <Pin P={P} p={LITTLE_ROCK} text="LITTLE ROCK (45 MI)" k={(u - 0.3) / 0.22} color={GOLD} fg="#18120a" up={-48} />
        <Pin P={P} p={MEMPHIS} text="MEMPHIS" k={(u - 0.48) / 0.22} color="#181a24" fg="#fff" up={46} />
      </>
    ),
  };
};
