// "1976: Operation Paul Bunyan" — 9:16 Vertical Short (1080x1920, 50.63s, 1519 frames).
//   Part 1 (0.00 - 14.26 s): Hook (Giant Poplar + Army) -> Aug 18, 1976 Stamp -> DMZ Map -> Trim Branches
//   Part 2 (14.26 - 35.70 s): Axe Ambush -> Washington Snapped -> Op Paul Bunyan -> 800 Troops -> 27 Helis & B-52 Bombers
//   Part 3 (35.70 - 50.63 s): Korea Carrier Map -> North Koreans Froze -> Tree Sawed Down (42 Min) -> Epilogue Map
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { Desk, Phone, Tank } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  BunyanMapFrame, DMZ, KOREA, cl, ease, mix, mixV,
  shotBunyanEpilogue, shotDmzMap, shotKoreaForceMap, useBunyanSheets,
} from "./BunyanMap";
import { BUNYAN_CAPTIONS, BUNYAN_TOTAL_FRAMES } from "./bunyanWords";

export const FPS = 30;
const W = 1080, H = 1920;
const SERIF = 'Georgia, "Times New Roman", serif';
const TYPE = '"Courier New", Courier, monospace';

// ------------------------------------------------------------------ camera
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const camAt = (setups: Key[][], u: number): Cam => {
  let s = setups[0];
  for (const x of setups) if (u >= x[0].t) s = x;
  let i = 0;
  while (i < s.length - 2 && u >= s[i + 1].t) i++;
  const a = s[i], b = s[Math.min(i + 1, s.length - 1)];
  const k = b.t > a.t ? ease((u - a.t) / (b.t - a.t)) : 0;
  return { pos: mixV(a.pos, b.pos, k), look: mixV(a.look, b.look, k), fov: mix(a.fov, b.fov, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k) };
};

const handheld = (c: Cam, t: number, amp: number, hits: [number, number][] = [], u = 0): Cam => {
  const d = Math.hypot(c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]);
  const n = (a: number, b: number, p: number) => Math.sin(t * a + p) * 0.6 + Math.sin(t * b + p * 1.7) * 0.4;
  let sx = 0, sy = 0;
  for (const [at, mag] of hits) {
    const dt = u - at;
    if (dt >= 0 && dt < 0.42) {
      const e = Math.exp(-11 * dt) * mag;
      sx += e * Math.sin(dt * 62);
      sy += e * Math.cos(dt * 51);
    }
  }
  return {
    ...c,
    pos: [c.pos[0] + n(1.3, 2.5, 0) * amp * d, c.pos[1] + n(1.0, 2.9, 2) * amp * d * 0.7, c.pos[2] + n(1.4, 2.0, 4) * amp * d * 0.5],
    look: [c.look[0] + n(1.5, 3.1, 1) * amp * d * 1.3 + sx * d, c.look[1] + n(1.3, 3.2, 3) * amp * d * 1.0 + sy * d, c.look[2]],
    roll: (c.roll ?? 0) + n(0.8, 1.8, 5) * amp * 24 + sx * 38,
  };
};

// ------------------------------------------------------------------ acting
type Beat = { t: number; pose: string; expr: string; dur?: number; yaw?: number; pitch?: number; lean?: number; talk?: boolean; wag?: number; hop?: number; nod?: boolean; stomp?: number; head?: number };
type Reg = Record<string, string>;
const ANT = 0.2;

const perform = (reg: Reg, who: string, beats: Beat[], u: number, t: number, seed: number, hits: number[] = []) => {
  let i = 0;
  while (i < beats.length - 1 && u >= beats[i + 1].t) i++;
  const cur = beats[i], prev = beats[Math.max(0, i - 1)];
  const moving = i > 0;
  const tau = Math.max(0, u - cur.t);
  const x = moving ? tau / (cur.dur ?? 0.65) : 9;
  const xl = moving ? Math.max(0, tau - 0.08) / (cur.dur ?? 0.65) : 9;
  const spring = (q: number) => {
    const w = Math.max(0, (q - ANT) / (1 - ANT));
    return q < ANT ? -0.07 * Math.sin((Math.PI * q) / ANT) : 1 - Math.exp(-4.2 * w) * Math.cos(5.4 * w);
  };
  let flinch = 0;
  for (const h of hits) {
    const dt = u - h - seed * 0.012;
    if (dt >= 0 && dt < 0.65) flinch += Math.exp(-7 * dt) * Math.cos(15 * dt);
  }
  const st = cur.stomp ? ease((tau - 0.35) / 0.25) * cur.stomp : 0;
  const stPh = (tau * 2.1 + seed * 0.3) % 1;
  const stUp = st * Math.max(0, Math.sin(Math.PI * Math.min(1, stPh / 0.55)));
  const stLand = st * (stPh > 0.55 ? Math.exp(-9 * (stPh - 0.55)) : 0);
  const y = Math.max(0, (x - ANT) / (1 - ANT));
  const k = spring(x);
  const ring = Math.exp(-4 * y);
  const ke = cl(x / 0.45);
  const kk = ease(x / 0.7);
  const period = 2.4 + seed * 0.37, ph = (t + seed * 1.3) % period;
  const nat = ph < 0.15 ? Math.abs(ph - 0.075) / 0.075 : 1;
  const chg = moving && prev.expr !== cur.expr && x < 0.5 ? cl(Math.abs(x - 0.25) / 0.2) : 1;
  const syl = cur.talk ? Math.abs(Math.sin(tau * 10.5 + seed * 2)) * (0.55 + 0.45 * Math.sin(tau * 3.4 + seed)) : 0;
  const shout = syl > 0.28;
  const wagK = cur.wag ? ease((tau - 0.25) / 0.25) * cur.wag : 0;
  const wag = wagK * Math.sin(tau * Math.PI * 2 * 1.9);
  const up = (pose: string) => (pose === "point" || pose === "cheer" || pose === "hold" ? 1 : 0);
  const sway = [
    2.5 * Math.sin(t * 1.8 + seed) + (cur.pose === "cheer" ? -wag : 0),
    2 * Math.sin(t * 2.2 + seed * 2) + Math.abs(wag) * 0.35 * (cur.pose === "cheer" ? 1 : 0),
    2.5 * Math.sin(t * 1.6 + seed * 3) + wag * up(cur.pose),
    2 * Math.sin(t * 2.0 + seed * 4) + Math.abs(wag) * 0.35 * up(cur.pose),
  ];
  const nod = cur.nod ? Math.max(0, Math.sin((tau - 0.35) * Math.PI * 2 * 1.5)) * cl(1.8 - tau) * cl((tau - 0.35) * 4) : 0;
  const hopK = cur.hop ? cur.hop * Math.abs(Math.sin(Math.max(0, tau - 0.1) * Math.PI * 2.6)) * Math.exp(-1.1 * tau) * cl((tau - 0.1) * 20) : 0;
  const svg = charLive(CAST[who], {
    a: { pose: prev.pose, expr: prev.expr },
    b: moving ? { pose: cur.pose, expr: cur.expr } : undefined,
    k,
    kL: spring(xl),
    ke,
    blink: Math.min(nat, chg),
    mouth: shout ? "shout" : undefined,
    mouthOpen: shout ? 0.35 + 0.65 * syl : cur.expr === "happy" ? 0.8 + 0.2 * Math.sin(tau * 9) : 1,
    yaw: mix(prev.yaw ?? 0, cur.yaw ?? 0, moving ? kk : 1) + 0.04 * Math.sin(t * 0.9 + seed),
    pitch: mix(prev.pitch ?? 0, cur.pitch ?? 0, moving ? kk : 1) + nod * 0.9 + (x < ANT ? 0.5 * Math.sin((Math.PI * x) / ANT) : 0),
    tilt: 1.6 * Math.sin(t * 0.95 + seed * 2) + mix(prev.head ?? 0, cur.head ?? 0, moving ? kk : 1) + (moving ? -5 * ring * Math.sin(6 * y) : 0) + wag * 0.12 + syl * 2 * Math.sin(tau * 5) + flinch * 4,
    dy: (x < ANT ? 9 * Math.sin((Math.PI * x) / ANT) : moving ? -7 * ring * Math.sin(6 * y) : 0) + nod * 10 - syl * 3 + flinch * 12 + stLand * 60,
    sway,
  });
  const key = hashKey(who, svg);
  reg[key] = svg;
  return {
    sprite: key,
    squash: 1 + 0.012 * Math.sin(t * 2.2 + seed) + (x < ANT ? -0.07 * Math.sin((Math.PI * x) / ANT) : moving ? 0.07 * ring * Math.sin(7 * y) : 0) + syl * 0.012 - flinch * 0.09 - stLand * 0.9,
    tilt: mix(prev.lean ?? 0, cur.lean ?? 0, moving ? cl(k) : 1) + (moving ? 0.03 * ring * Math.sin(6 * y) : 0),
    hop: hopK + stUp,
  };
};

// ------------------------------------------------------------------ 9:16 documentary overlays
const LowerThird: React.FC<{ title: string; slug: string; u: number; at: number; out: number }> = ({ title, slug, u, at, out }) => {
  const a = u - at;
  if (a < 0 || u > out + 0.25) return null;
  const fade = 1 - ease((u - out) / 0.25);
  const typed = slug.slice(0, Math.floor(cl((a - 0.3) / 0.65) * slug.length));
  const cursor = a > 0.3 && Math.floor(a * 4) % 2 === 0 && typed.length < slug.length;
  return (
    <div style={{ position: "absolute", left: 44, right: 44, bottom: 355, opacity: fade, textShadow: "0 3px 16px rgba(0,0,0,.95)", pointerEvents: "none" }}>
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#d9b25a", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#d9b25a", marginTop: 8, height: 28 }}>
        {typed}
        {cursor ? "\u2588" : ""}
      </div>
    </div>
  );
};

const Slug: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", right: 44, top: 64, font: `700 22px ${TYPE}`, letterSpacing: "0.14em", color: "rgba(243,236,220,.78)", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{text}</div>
);

// ------------------------------------------------------------------ cast
const CAST: Record<string, Record<string, unknown>> = {
  us_officer: { hair: "short", hairColor: "#463628", hat: "helmet", hatColor: "#465238", outfit: { type: "uniform", color: "#4d593e", accent: "#d9b25a", medals: true } },
  us_engineer: { hair: "short", hairColor: "#3a2e26", hat: "helmet", hatColor: "#3e4a34", outfit: { type: "uniform", color: "#465038", accent: "#e8a838" } },
  nk_guard: { hair: "short", hairColor: "#1f1d1e", hat: "cap", hatColor: "#3a3e32", outfit: { type: "uniform", color: "#4a4838", accent: "#c8322c" } },
  general: { hair: "sides", hairColor: "#8c8882", hat: "cap", hatColor: "#2e362c", facial: "walrus", outfit: { type: "uniform", color: "#344032", accent: "#d9b25a", medals: true } },
};

// ------------------------------------------------------------------ 1976 DMZ / Paul Bunyan props
const PoplarTree: React.FC<{ p: V3; fall?: number; s?: number }> = ({ p, fall = 0, s = 1 }) => (
  <group position={p} scale={s}>
    {/* permanent stump */}
    <M g={cylG(0.24, 0.3, 0.65, 16)} c="#4f3722" p={[0, 0.325, 0]} />
    {/* cut upper trunk & leafy crown that topples */}
    <group position={[0, 0.65, 0]} rotation={[0, 0, -fall * 1.48]}>
      <M g={cylG(0.16, 0.24, 2.2, 16)} c="#5a3e26" p={[0, 1.1, 0]} />
      <M g={sphG(0.95, 16)} c="#264a28" p={[0, 2.45, 0]} />
      <M g={sphG(0.75, 14)} c="#305a30" p={[-0.45, 2.2, 0.2]} />
      <M g={sphG(0.72, 14)} c="#1f3e22" p={[0.45, 2.15, -0.15]} />
    </group>
  </group>
);

const Chainsaw: React.FC<{ p: V3; r?: V3; s?: number; vibe?: number }> = ({ p, r = [0, 0, 0], s = 1, vibe = 0 }) => (
  <group position={[p[0], p[1] + vibe * 0.015, p[2]]} rotation={r} scale={s}>
    <M g={boxG(0.42, 0.28, 0.24)} c="#d95a1e" p={[0, 0, 0]} />
    <M g={boxG(0.16, 0.22, 0.28)} c="#222528" p={[-0.14, 0.14, 0]} />
    <M g={boxG(0.78, 0.11, 0.035)} c="#9ca4ac" p={[0.55, 0, 0]} />
  </group>
);

const Heli: React.FC<{ p: V3; spin: number; s?: number; yaw?: number }> = ({ p, spin, s = 1, yaw = 0 }) => (
  <group position={p} rotation={[0.08, yaw, -0.06]} scale={s}>
    <M g={boxG(0.9, 0.34, 0.32)} c="#3e4638" p={[0, 0, 0]} />
    <M g={boxG(0.85, 0.14, 0.12)} c="#343c2e" p={[-0.82, 0.06, 0]} />
    <M g={boxG(0.14, 0.28, 0.08)} c="#4c5442" p={[-1.22, 0.18, 0]} />
    <group position={[0, 0.24, 0]} rotation={[0, spin, 0]}>
      <M g={boxG(2.2, 0.025, 0.09)} c="#1e2220" p={[0, 0, 0]} />
      <M g={boxG(0.09, 0.025, 2.2)} c="#1e2220" p={[0, 0, 0]} />
    </group>
    <M g={boxG(0.65, 0.04, 0.04)} c="#222624" p={[0, -0.22, 0.18]} />
    <M g={boxG(0.65, 0.04, 0.04)} c="#222624" p={[0, -0.22, -0.18]} />
  </group>
);

const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#d9b25a" }) => {
  const tex = canvasTex(`by_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#181d18";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#7e8064";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#d9b25a";
    g.font = '800 32px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText(title, w / 2, 102);
    g.fillStyle = color;
    g.font = '800 54px Poppins, sans-serif';
    g.fillText(target, w / 2, 178);
    g.strokeStyle = "#f4f1ea";
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(120, 210); g.lineTo(w - 120, 210); g.stroke();
  });
  return (
    <group position={p}>
      <M g={boxG(2.35, 1.45, 0.08)} c="#242820" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.048]} userData={{ outline: false }}>
        <planeGeometry args={[2.15, 1.28]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

// =====================================================================================================
// PART 1 (0.00 - 14.26 s): Hook -> Aug 18, 1976 -> DMZ Map -> Trim Branches
// =====================================================================================================
const CUTS1 = [0, 4.90, 7.20, 11.92, 14.26];

// A (0.00 - 4.90 s): "The United States once mobilized an entire army just to chop down one tree."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.18, 4.55], look: [0, 1.32, -0.45], fov: 48, roll: 3 },
    { t: 2.38, pos: [0.12, 1.16, 3.85], look: [0, 1.34, -0.45], fov: 44, roll: -1 },
  ],
  [
    { t: 2.38, pos: [0.5, 1.15, 3.25], look: [0, 1.38, -0.5], fov: 42, roll: -2 },
    { t: 4.9, pos: [-0.1, 1.16, 2.85], look: [0, 1.4, -0.5], fov: 39, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [2.38, 0.012], [4.2, 0.016]], u);
  const G1 = perform(reg, "general", [{ t: -1, pose: "point", expr: "angry", yaw: -0.08 }, { t: 1.5, pose: "hips", expr: "smug", yaw: 0.12, talk: true, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.32, -0.45] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#20261e" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202820" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[-0.18, 2.74, -2.12]} title="KOREAN DMZ // 1976" target="ONE TREE" color="#d9b25a" />
        <PoplarTree p={[1.55, 0, -1.65]} s={0.8} />
        <Desk p={[-0.2, 0, 0.1]} s={1.0} />
        <Chainsaw p={[0.06, 0.92, 0.14]} r={[0, -0.25, 0]} s={0.78} vibe={Math.sin(u * 40)} />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd8a0" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[-0.6, 4.6, -1.2]} to={[0.2, 0.2, -0.8]} w={2.8} color="#d9b25a" op={0.08} n={3} />
        <Cutout sprite={G1.sprite} p={[-0.32, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PANMUNJOM // AUGUST 1976" />
        <LowerThird title="Operation Paul Bunyan" slug="AN ARMY FOR ONE TREE" u={u} at={0.16} out={4.6} />
      </>
    ),
  };
};

// B (4.90 - 7.20 s): "August 18th, 1976."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 2.3, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
  ],
];
const ShotDateCard = (u: number, t: number) => {
  const cam = handheld(camAt(DATE_CAM, u), t, 0.005, [[0.18, 0.018]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.2, 0.14] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e201a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#242820" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Chainsaw p={[0.12, 0.94, 0.16]} r={[0, -0.18, 0]} s={0.9} vibe={Math.sin(u * 35)} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="AUG 18, 1976" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.18) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="JOINT SECURITY AREA // DMZ" />
        <LowerThird title="August 18th, 1976" slug="THE AXE MURDER INCIDENT" u={u} at={0.1} out={2.1} />
      </>
    ),
  };
};

// D (11.92 - 14.26 s): "American soldiers walked in to trim the branches."
const TRIM_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.14, 4.6], look: [0, 1.24, -0.45], fov: 46, roll: -2 },
    { t: 2.34, pos: [0.1, 1.16, 3.85], look: [0, 1.28, -0.45], fov: 42, roll: 1 },
  ],
];
const ShotTrim = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(TRIM_CAM, u), t, 0.006, [], u);
  const O1 = perform(reg, "us_officer", [{ t: -1, pose: "hold", expr: "neutral", yaw: 0.2 }, { t: 0.9, pose: "point", expr: "smug", yaw: 0.28, dur: 0.45 }], u, t, 3);
  const E1 = perform(reg, "us_engineer", [{ t: -1, pose: "hips", expr: "neutral", yaw: -0.25 }], u, t + 0.5, 6);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.26, -0.45] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242e1e" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1e2a26" tex="plaster" p={[0, 3, -2.5]} />
        <PoplarTree p={[0, 0, -0.95]} s={1.15} />
        <pointLight position={[0, 2.5, 1.6]} color="#ffe0a8" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[-1.0, 4.4, -1.6]} to={[0, 0.2, -0.6]} w={2.6} color="#ffe0a0" op={0.08} n={3} />
        <Cutout sprite={O1.sprite} p={[-0.62, 0.06, -0.45]} h={2.08} cam={cam.pos} lit squash={O1.squash} tilt={O1.tilt} />
        <Cutout sprite={E1.sprite} p={[0.62, 0.06, -0.48]} h={2.02} cam={cam.pos} lit flip squash={E1.squash} tilt={-E1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ROUTINE TRIMMING WORK" />
        <LowerThird title="UN Work Crew" slug="JUST TRIMMING BRANCHES" u={u} at={0.08} out={2.15} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (14.26 - 35.70 s): Axe Ambush -> Washington Snapped -> Paul Bunyan -> 800 Troops -> 27 Helis & B-52
// =====================================================================================================
const CUTS2 = [14.26, 18.72, 23.18, 26.04, 29.81, 35.70];

// E (14.26 - 18.72 s): "Suddenly, North Korean guards attacked them with axes, killing two U.S. officers."
const AMBUSH_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.12, 4.65], look: [0, 1.24, -0.45], fov: 46, roll: 5 },
    { t: 2.1, pos: [-0.15, 1.14, 3.65], look: [0, 1.28, -0.45], fov: 42, roll: -2 },
  ],
  [
    { t: 2.1, pos: [0.3, 1.14, 2.95], look: [0, 1.38, -0.52], fov: 39, roll: -4 },
    { t: 4.46, pos: [-0.08, 1.16, 2.55], look: [0, 1.4, -0.52], fov: 36, roll: 1 },
  ],
];
const ShotAmbush = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(AMBUSH_CAM, u), t, 0.011, [[1.58, 0.024], [2.26, 0.02]], u);
  const N1 = perform(reg, "nk_guard", [{ t: -1, pose: "point", expr: "angry", yaw: 0.3 }, { t: 1.5, pose: "cheer", expr: "angry", yaw: 0.15, hop: 0.14, wag: 12, dur: 0.35 }], u, t, 4);
  const O1 = perform(reg, "us_officer", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.3 }], u, t + 0.4, 7);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e1a1c" tex="plaster" p={[0, 3, -2.3]} />
        <PoplarTree p={[0, 0, -1.05]} s={1.08} />
        <pointLight position={[0, 2.5, 1.5]} color="#ff7248" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.2, -1.0]} w={2.8} color="#ff4a38" op={0.11} n={3} />
        <Cutout sprite={N1.sprite} p={[u < 2.1 ? -0.48 : 0, 0.06, -0.52]} h={2.16} cam={cam.pos} shadow={false} lit squash={N1.squash} tilt={N1.tilt} hop={N1.hop} />
        {u < 2.1 ? <Cutout sprite={O1.sprite} p={[0.56, 0.04, -0.45]} h={2.08} cam={cam.pos} lit flip squash={O1.squash} tilt={-O1.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="DMZ AMBUSH // 18 AUG 1976" />
        <LowerThird title="Sudden Ambush" slug="2 U.S. OFFICERS KILLED" u={u} at={0.14} out={4.15} />
      </>
    ),
  };
};

// F (18.72 - 23.18 s): "Washington snapped. Three days later, America launched Operation Paul Bunyan."
const HQ_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.32, 1.15, 3.3], look: [0, 1.38, -0.55], fov: 44, roll: 3 },
    { t: 2.96, pos: [0.1, 1.16, 2.8], look: [0, 1.4, -0.55], fov: 40, roll: -1 },
  ],
  [
    { t: 2.96, pos: [0.3, 1.15, 3.1], look: [0, 1.38, -0.52], fov: 42, roll: -2 },
    { t: 4.46, pos: [-0.08, 1.16, 2.7], look: [0, 1.4, -0.52], fov: 39, roll: 1 },
  ],
];
const ShotWashington = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HQ_CAM, u), t, 0.008, [[0.28, 0.02], [2.96, 0.018]], u);
  const G1 = perform(reg, "general", [{ t: -1, pose: "hips", expr: "angry", yaw: 0.05 }, { t: 0.25, pose: "point", expr: "angry", yaw: -0.05, talk: true, wag: 10, dur: 0.42 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.8,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201e1c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e2022" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="OPERATION" target="PAUL BUNYAN" color="#ff4e38" />
        <Desk p={[0, 0, 0.12]} s={1.08} />
        <Phone p={[0.58, 0.84, 0.16]} yaw={-0.3} s={1.2} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <pointLight position={[0, 2.5, 1.4]} color="#ffb87c" intensity={10} distance={7} decay={2} castShadow />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
        <Stamp text="GO ORDER" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 2.96) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PENTAGON // 21 AUG 1976" />
        <LowerThird title="Washington Snapped" slug="OPERATION PAUL BUNYAN" u={u} at={0.14} out={4.15} />
      </>
    ),
  };
};

// G (23.18 - 26.04 s): "They didn't send gardeners. They sent overwhelming force."
const FORCE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.12, 4.65], look: [0, 1.24, -0.4], fov: 46, roll: -2 },
    { t: 2.86, pos: [0.15, 1.14, 3.65], look: [0, 1.26, -0.4], fov: 42, roll: 1 },
  ],
];
const ShotForce = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(FORCE_CAM, u), t, 0.008, [[1.72, 0.02]], u);
  const G1 = perform(reg, "general", [{ t: -1, pose: "point", expr: "smug", yaw: 0.1 }, { t: 1.5, pose: "cheer", expr: "angry", yaw: 0.0, hop: 0.1, dur: 0.42 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.26, -0.4] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#20201c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#282220" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="RESPONSE" target="MAX FORCE" color="#ff4e38" />
        <Tank p={[-0.78, 0, 0.1]} yaw={0.3} s={0.72} />
        <Tank p={[0.78, 0, 0.1]} yaw={-0.3} s={0.72} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffc888" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} hop={G1.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="TASK FORCE // DEPLOYED" />
        <LowerThird title="Overwhelming Force" slug="NOT JUST GARDENERS" u={u} at={0.12} out={2.65} />
      </>
    ),
  };
};

// H (26.04 - 29.81 s): "Eight hundred troops marched in with chainsaws and rifles."
const TROOPS_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.55, 1.16, 4.95], look: [0, 1.28, -0.5], fov: 49, roll: -2 },
    { t: 3.77, pos: [0.22, 1.18, 4.25], look: [0, 1.3, -0.5], fov: 45, roll: 1 },
  ],
];
const ShotTroops = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(TROOPS_CAM, u), t, 0.008, [[0.1, 0.015], [2.34, 0.015]], u);
  const A = perform(reg, "us_engineer", [{ t: -1, pose: "hold", expr: "angry", yaw: 0.08, stomp: 0.06 }], u, t, 2);
  const B = perform(reg, "us_officer", [{ t: -1, pose: "point", expr: "angry", yaw: 0.0, stomp: 0.06 }], u, t + 0.3, 5);
  const C = perform(reg, "us_engineer", [{ t: -1, pose: "hold", expr: "angry", yaw: -0.08, stomp: 0.06 }], u, t + 0.6, 8);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.5] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e241c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202820" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="DMZ CONVOY" target="800 TROOPS" color="#d9b25a" />
        <Chainsaw p={[0, 0.85, 0.2]} r={[0, -0.2, 0]} s={0.85} vibe={Math.sin(u * 48)} />
        <pointLight position={[0, 2.5, 1.6]} color="#ffd898" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={A.sprite} p={[-0.78, 0.06, -0.58]} h={2.02} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={[0.0, 0.06, -0.52]} h={2.08} cam={cam.pos} shadow={false} lit squash={B.squash} tilt={B.tilt} hop={B.hop} />
        <Cutout sprite={C.sprite} p={[0.78, 0.06, -0.58]} h={2.02} cam={cam.pos} lit flip squash={C.squash} tilt={-C.tilt} hop={C.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CHAINSAWS & RIFLES" />
        <LowerThird title="800 Troops" slug="MARCHED INTO THE DMZ" u={u} at={0.14} out={3.5} />
      </>
    ),
  };
};

// I (29.81 - 35.70 s): "Twenty-seven attack helicopters circled overhead. Nuclear-capable B-52 bombers roared across the sky."
const AIR_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.8, 1.2, 5.4], look: [0, 1.85, -0.6], fov: 50, roll: -3 },
    { t: 5.89, pos: [0.45, 1.35, 4.65], look: [0, 1.95, -0.6], fov: 46, roll: 2 },
  ],
];
const ShotAirPower = (u: number, t: number) => {
  const cam = handheld(camAt(AIR_CAM, u), t, 0.01, [[2.23, 0.018]], u);
  const spin = u * 26;
  const jetX = mix(-4.2, 4.2, cl((u - 2.1) / 3.2));
  return {
    cam,
    mood: WAR,
    focus: [0, 1.9, -0.6] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(18, 9, 0.3)} c="#141a24" tex="plaster" p={[0, 3.0, -3.5]} />
        <M g={boxG(18, 0.1, 10)} c="#1e241c" tex="stone" p={[0, -0.05, 0]} />
        {/* circling helicopters */}
        <Heli p={[-0.95 + Math.sin(u * 1.4) * 0.25, 2.55 + Math.cos(u * 2) * 0.12, -0.8]} spin={spin} s={0.78} yaw={0.35} />
        <Heli p={[0.92 + Math.cos(u * 1.2) * 0.22, 2.15 + Math.sin(u * 2.2) * 0.1, -0.55]} spin={spin + 1} s={0.72} yaw={-0.35} />
        <Heli p={[0.05, 3.1 + Math.sin(u * 1.8) * 0.1, -1.25]} spin={spin + 2} s={0.62} yaw={0.1} />
        {/* B-52 silhouette streaking across sky */}
        {u > 2.0 ? (
          <group position={[jetX, 2.85, -2.1]} rotation={[0.06, -0.25, -0.1]}>
            <M g={cylG(0.14, 0.18, 2.2, 16)} c="#5e6872" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
            <M g={boxG(0.4, 0.06, 2.6)} c="#4f5862" p={[0, 0.04, 0]} r={[0, 0.18, 0]} />
            <mesh geometry={sphG(0.24, 14)} material={coreMat("#ff8e3c", 0.85)} position={[-1.1, 0, 0]} userData={{ outline: false }} />
          </group>
        ) : null}
        <pointLight position={[0, 3.2, 1.4]} color="#ffb870" intensity={10} distance={9} decay={2} />
        <Shafts from={[-0.8, 4.8, -1.4]} to={[0.2, 0.2, -0.6]} w={3.2} color="#ffaa58" op={0.08} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="27 HELICOPTERS • B-52 BOMBERS" />
        <LowerThird title="Skies Filled" slug="NUCLEAR-CAPABLE AIR SUPPORT" u={u} at={0.14} out={5.6} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (35.70 - 50.63 s): Korea Carrier Map -> NK Froze -> Tree Sawed Down -> Epilogue Map
// =====================================================================================================
const CUTS3 = [35.70, 38.92, 42.44, 47.70, 50.63];

// K (38.92 - 42.44 s): "Hundreds of North Korean soldiers rushed to the border and froze."
const FROZE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.14, 4.55], look: [0, 1.26, -0.45], fov: 46, roll: 2 },
    { t: 3.52, pos: [0.15, 1.16, 3.65], look: [0, 1.3, -0.45], fov: 42, roll: -1 },
  ],
];
const ShotFroze = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(FROZE_CAM, u), t, 0.006, [[2.78, 0.015]], u);
  const N1 = perform(reg, "nk_guard", [{ t: -1, pose: "point", expr: "angry", yaw: 0.15 }, { t: 2.3, pose: "hold", expr: "shocked", yaw: 0.0, head: -6, dur: 0.35 }], u, t, 3);
  const N2 = perform(reg, "nk_guard", [{ t: -1, pose: "hips", expr: "angry", yaw: -0.2 }, { t: 2.45, pose: "hold", expr: "shocked", yaw: -0.1, dur: 0.35 }], u, t + 0.5, 6);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.28, -0.45] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201e1c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#282626" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="BORDER STANDOFF" target="NO SHOT FIRED" color="#d9b25a" />
        <pointLight position={[0, 2.5, 1.5]} color="#b8d0ff" intensity={9} distance={7.5} decay={2} castShadow />
        <Cutout sprite={N1.sprite} p={[-0.48, 0.06, -0.58]} h={2.12} cam={cam.pos} shadow={false} lit squash={N1.squash} tilt={N1.tilt} />
        <Cutout sprite={N2.sprite} p={[0.52, 0.06, -0.54]} h={2.06} cam={cam.pos} lit flip squash={N2.squash} tilt={-N2.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="NORTH KOREAN BORDER" />
        <LowerThird title="They Froze" slug="STUNNED BY THE SHOW OF FORCE" u={u} at={0.14} out={3.3} />
      </>
    ),
  };
};

// L (42.44 - 47.70 s): "In just forty-two minutes, engineers sawed the tree down to a stump. Not a single shot was fired."
const STUMP_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.65, 1.22, 4.75], look: [0.1, 1.4, -0.5], fov: 48, roll: -2 },
    { t: 5.26, pos: [0.18, 1.18, 3.85], look: [0.1, 1.32, -0.5], fov: 44, roll: 1 },
  ],
];
const ShotStump = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(STUMP_CAM, u), t, 0.007, [[3.04, 0.02]], u);
  const fall = ease((u - 1.75) / 1.35);
  const E1 = perform(reg, "us_engineer", [{ t: -1, pose: "hold", expr: "angry", yaw: 0.2 }, { t: 3.1, pose: "cheer", expr: "happy", yaw: 0.05, hop: 0.12, dur: 0.45 }], u, t, 4);
  return {
    cam,
    mood: NOIR,
    focus: [0.1, 1.3, -0.5] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242e1e" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202a24" tex="plaster" p={[0, 3, -2.5]} />
        <PoplarTree p={[0.35, 0, -0.9]} fall={fall} s={1.1} />
        <Chainsaw p={[-0.08, 0.85, -0.25]} r={[0, 0.25, 0]} s={0.82} vibe={u < 2.5 ? Math.sin(u * 50) : 0} />
        <pointLight position={[0, 2.5, 1.6]} color="#ffe0a0" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={E1.sprite} p={[-0.65, 0.06, -0.45]} h={2.1} cam={cam.pos} shadow={false} lit squash={E1.squash} tilt={E1.tilt} hop={E1.hop} />
        <Stamp text="42 MINUTES" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 3.04) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MISSION COMPLETE // 0 SHOTS" />
        <LowerThird title="Cut to a Stump" slug="NOT A SINGLE SHOT FIRED" u={u} at={0.14} out={4.95} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1519 frames = 50.63 s)
// =====================================================================================================
export const BUNYAN_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 428 frames (0..427)
export const BunyanPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBunyanSheets([DMZ]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 3 ? ShotTrim(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {sh ? (
        <>
          <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
            {sh.scene}
            <Redraw ver={live.ver} done={live.done} />
          </View>
          {sh.overlay}
        </>
      ) : (
        <BunyanMapFrame sh={shotDmzMap(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={BUNYAN_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("bunyan_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const BUNYAN_PART2_START = BUNYAN_PART1_FRAMES; // 428
export const BUNYAN_PART2_FRAMES = Math.round(CUTS2[5] * FPS) - BUNYAN_PART2_START; // 643 frames (428..1070)
export const BunyanPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = (BUNYAN_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : s < CUTS2[4] ? 3 : 4;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotAmbush(u, t, reg)
      : i === 1 ? ShotWashington(u, t, reg)
      : i === 2 ? ShotForce(u, t, reg)
      : i === 3 ? ShotTroops(u, t, reg)
      : ShotAirPower(u, t);
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
        {sh.scene}
        <Redraw ver={live.ver} done={live.done} />
      </View>
      {sh.overlay}
      <Bars />
      <Captions captions={BUNYAN_CAPTIONS} baseFrame={BUNYAN_PART2_START} />
      {audio ? <Audio src={staticFile("bunyan_narration.mp3")} startFrom={BUNYAN_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const BUNYAN_PART3_START = BUNYAN_PART2_START + BUNYAN_PART2_FRAMES; // 1071
export const BUNYAN_PART3_FRAMES = BUNYAN_TOTAL_FRAMES - BUNYAN_PART3_START; // 448 frames (1071..1518)
export const BunyanPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBunyanSheets([KOREA]);
  const f = useCurrentFrame();
  const s = (BUNYAN_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 1 ? ShotFroze(u, t, reg) : i === 2 ? ShotStump(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {sh ? (
        <>
          <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
            {sh.scene}
            <Redraw ver={live.ver} done={live.done} />
          </View>
          {sh.overlay}
        </>
      ) : (
        <BunyanMapFrame sh={i === 0 ? shotKoreaForceMap(u, s, CUTS3[1] - CUTS3[0]) : shotBunyanEpilogue(u, s, CUTS3[4] - CUTS3[3])} id={i} />
      )}
      <Bars />
      <Captions captions={BUNYAN_CAPTIONS} baseFrame={BUNYAN_PART3_START} />
      {audio ? <Audio src={staticFile("bunyan_narration.mp3")} startFrom={BUNYAN_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
