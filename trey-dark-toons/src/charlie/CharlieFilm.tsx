// "1961: Checkpoint Charlie Tank Standoff" — 9:16 Vertical Short (1080x1920, 46.17s, 1385 frames).
//   Part 1 (0.00 - 16.58 s): Hook (100 Yards Apart) -> Oct 27 Stamp -> Divided Berlin Aerial Map
//   Part 2 (16.58 - 29.12 s): Soviet & U.S. Tanks Face Off -> 16-Hour Standoff
//   Part 3 (29.12 - 46.17 s): Kennedy Secret Deal -> Tanks Reverse 5 Yards -> Epilogue Map
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { Desk, Phone } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  BERLIN_CC, CharlieMapFrame, cl, ease, mix, mixV,
  shotBerlinStandoff, shotCharlieEpilogue, useCharlieSheets,
} from "./CharlieMap";
import { CHARLIE_CAPTIONS, CHARLIE_TOTAL_FRAMES } from "./charlieWords";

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
    if (dt >= 0 && dt < 0.44) {
      const e = Math.exp(-10.5 * dt) * mag;
      sx += e * Math.sin(dt * 64);
      sy += e * Math.cos(dt * 52);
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
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#f0be4a", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#f0be4a", marginTop: 8, height: 28 }}>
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
  us_gen: { hair: "sides", hairColor: "#9c9890", hat: "cap", hatColor: "#26364c", facial: "moustache", outfit: { type: "uniform", color: "#2d3c52", accent: "#f0be4a", medals: true } },
  soviet_gen: { hair: "sides", hairColor: "#a09a90", hat: "cap", hatColor: "#323a2c", facial: "moustache", outfit: { type: "uniform", color: "#3d4635", accent: "#e0364a", medals: true } },
  kennedy: { hair: "side", hairColor: "#4a3828", outfit: { type: "suit", color: "#1d2638", accent: "#c1272d" } },
};

// ------------------------------------------------------------------ 1961 Checkpoint Charlie props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#f0be4a" }) => {
  const tex = canvasTex(`cc_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#181614";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a6838";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#f0be4a";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#282218" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.048]} userData={{ outline: false }}>
        <planeGeometry args={[2.15, 1.28]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

const panelTex = () =>
  canvasTex("cc_panel_standoff", 512, 320, (g, w, h) => {
    g.fillStyle = "#181414";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#e0364a";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#f0be4a";
    g.font = '800 28px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText("CHECKPOINT CHARLIE", w / 2, 54);
    // U.S. vs Soviet opposing blocks
    g.fillStyle = "#58d4ff";
    g.fillRect(68, 122, 118, 54);
    g.fillStyle = "#e0364a";
    g.fillRect(326, 122, 118, 54);
    g.font = '800 26px Poppins, sans-serif';
    g.fillStyle = "#081c28";
    g.fillText("10 US", 127, 158);
    g.fillStyle = "#fff";
    g.fillText("10 USSR", 385, 158);
    g.fillStyle = "#f4f1ea";
    g.font = '800 32px Poppins, sans-serif';
    g.fillText("100 YARDS APART", w / 2, 266);
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number }> = ({ p, yaw = 0, s = 1 }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#1e2228" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={panelTex()} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color="#f0be4a" intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// Stylized 3D Battle Tank (dir: 1 faces right, -1 faces left)
const TankUnit: React.FC<{ p: V3; body: string; accent: string; dir: 1 | -1; vib?: number }> = ({ p, body, accent, dir, vib = 0 }) => (
  <group position={[p[0], p[1] + vib, p[2]]} scale={[dir, 1, 1]}>
    {/* Treads */}
    <M g={boxG(1.75, 0.34, 0.92)} c="#1e2022" p={[0, 0.17, 0]} />
    {/* Armored hull */}
    <M g={boxG(1.55, 0.32, 0.78)} c={body} p={[0, 0.46, 0]} />
    {/* Turret */}
    <M g={boxG(0.84, 0.36, 0.62)} c={body} p={[-0.08, 0.78, 0]} />
    {/* Color stripe / star accent */}
    <M g={boxG(0.24, 0.18, 0.66)} c={accent} p={[-0.08, 0.78, 0]} />
    {/* Long gun barrel */}
    <M g={cylG(0.055, 0.068, 1.35, 12)} c="#2c3236" p={[0.85, 0.8, 0]} r={[0, 0, Math.PI / 2]} />
    {/* Glowing headlight */}
    <mesh geometry={sphG(0.08, 10)} material={coreMat("#ffe8a8", 1.1)} position={[0.78, 0.5, 0.25]} userData={{ outline: false }} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 16.58 s): Hook -> Oct 27 Stamp -> Divided Berlin Map
// =====================================================================================================
const CUTS1 = [0, 8.04, 10.42, 16.58];

// A (0.00 - 8.04 s): "In 1961, American and Soviet tanks stared down each other just one hundred yards apart — and one flinch could have started World War Three."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 4.0, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 4.0, pos: [0.76, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 8.04, pos: [0.22, 1.16, 3.72], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [4.0, 0.014], [6.06, 0.016]], u);
  const G1 = perform(reg, "us_gen", [{ t: -1, pose: "point", expr: "angry", yaw: -0.06 }, { t: 4.0, pose: "hips", expr: "shocked", yaw: 0.08, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1a18" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2b1e1c" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="1961 // BERLIN" target="TANK STANDOFF" color="#f0be4a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd088" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#f0be4a" op={0.09} n={3} />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BERLIN // 27 OCT 1961" />
        <LowerThird title="100 Yards Apart" slug="TANKS MUZZLE TO MUZZLE" u={u} at={0.14} out={7.65} />
      </>
    ),
  };
};

// B (8.04 - 10.42 s): "October twenty-seventh, 1961."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 2.38, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
  ],
];
const ShotDateCard = (u: number, t: number) => {
  const cam = handheld(camAt(DATE_CAM, u), t, 0.005, [[0.2, 0.018]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.2, 0.14] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1a18" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#28201c" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Phone p={[0.42, 0.89, 0.18]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="OCT 27, 1961" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.2) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="FRIEDRICHSTRASSE // BORDER" />
        <LowerThird title="Oct 27th, 1961" slug="CHECKPOINT CHARLIE CRISIS" u={u} at={0.08} out={2.15} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (16.58 - 29.12 s): Soviet & U.S. Tanks Face Off -> 16-Hour Standoff
// =====================================================================================================
const CUTS2 = [16.58, 22.18, 29.12];

// D (16.58 - 22.18 s): "Within hours, ten Soviet tanks thundered up the opposite street, cannons leveled directly at them."
const ROLL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.42, 5.2], look: [0, 1.0, -0.75], fov: 50, roll: -2 },
    { t: 5.6, pos: [0.3, 1.25, 4.35], look: [0, 0.95, -0.75], fov: 46, roll: 1 },
  ],
];
const ShotTankRollup = (u: number, t: number) => {
  const cam = handheld(camAt(ROLL_CAM, u), t, 0.009, [[2.18, 0.02]], u);
  const rollIn = ease((u - 0.4) / 3.2);
  const vib = Math.sin(u * 38) * 0.012;
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.0, -0.75] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(22, 0.12, 12)} c="#1e2022" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(22, 10, 0.3)} c="#181c24" tex="plaster" p={[0, 3.6, -3.5]} />
        {/* White border stripe */}
        <M g={boxG(0.18, 0.02, 8)} c="#f4f1ea" p={[0, 0.02, -0.5]} />
        {/* U.S. M48 tank left */}
        <TankUnit p={[-1.45, 0.0, -0.75]} body="#566048" accent="#58d4ff" dir={1} vib={vib} />
        {/* Soviet T-55 rolling in right */}
        <TankUnit p={[mix(3.2, 1.45, rollIn), 0.0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} vib={vib} />
        <pointLight position={[0, 3.2, 1.8]} color="#ffe4b0" intensity={10} distance={11} decay={2} />
        <Shafts from={[0, 5.0, -0.7]} to={[0, 0.1, -0.7]} w={2.6} color="#ffd090" op={0.12} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="M48 vs T-55 // NIGHT" />
        <LowerThird title="Cannons Leveled" slug="10 SOVIET TANKS ARRIVED" u={u} at={0.14} out={5.3} />
      </>
    ),
  };
};

// E (22.18 - 29.12 s): "For sixteen brutal hours, crews sat inside idling machines with live shells in the chambers. Generals waited for the first shot."
const STAND_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.16, 4.65], look: [0, 1.28, -0.48], fov: 48, roll: 2 },
    { t: 6.94, pos: [0.12, 1.18, 3.65], look: [0, 1.34, -0.48], fov: 44, roll: -1 },
  ],
];
const ShotSixteenHours = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(STAND_CAM, u), t, 0.008, [[3.76, 0.015], [6.66, 0.018]], u);
  const U1 = perform(reg, "us_gen", [{ t: -1, pose: "hips", expr: "angry", yaw: 0.28 }], u, t, 2);
  const S1 = perform(reg, "soviet_gen", [{ t: -1, pose: "hips", expr: "angry", yaw: -0.28 }], u, t + 0.4, 5);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2c1c1c" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="CHECKPOINT CHARLIE" target="16 HOURS" color="#e0364a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffa870" intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={U1.sprite} p={[-0.5, 0.08, -0.58]} h={2.18} cam={cam.pos} shadow={false} lit squash={U1.squash} tilt={U1.tilt} />
        <Cutout sprite={S1.sprite} p={[0.5, 0.06, -0.52]} h={2.18} cam={cam.pos} lit flip squash={S1.squash} tilt={-S1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="LIVE SHELLS // LOADED" />
        <LowerThird title="16 Brutal Hours" slug="WAITING FOR THE FIRST SHOT" u={u} at={0.14} out={6.55} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (29.12 - 46.17 s): Kennedy Deal -> Tanks Reverse 5 Yards -> Epilogue Map
// =====================================================================================================
const CUTS3 = [29.12, 35.14, 41.42, 46.17];

// F (29.12 - 35.14 s): "Instead of ordering an attack, President Kennedy sent a secret message to Moscow: pull back first, and we will follow."
const JFK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.16, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: -2 },
    { t: 6.02, pos: [0.08, 1.18, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotKennedyDeal = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(JFK_CAM, u), t, 0.005, [[2.72, 0.018]], u);
  const K1 = perform(reg, "kennedy", [{ t: -1, pose: "hold", expr: "smug", yaw: 0.06 }, { t: 2.5, pose: "point", expr: "happy", yaw: -0.04, talk: true, dur: 0.45 }], u, t, 3);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1c2634" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="BACK CHANNEL" target="PULL BACK FIRST" color="#58d4ff" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <Phone p={[0.45, 0.84, 0.16]} yaw={-0.3} s={1.25} />
        <pointLight position={[0, 2.5, 1.5]} color="#b8e4ff" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={K1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={K1.squash} tilt={K1.tilt} />
        <Stamp text="SECRET DEAL" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 2.72) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="WHITE HOUSE // MOSCOW" />
        <LowerThird title="Kennedy's Message" slug="YOU BACK UP, WE FOLLOW" u={u} at={0.14} out={5.65} />
      </>
    ),
  };
};

// G (35.14 - 41.42 s): "The next morning, one Soviet tank slowly reversed five yards. Moments later, one American tank backed away."
const REV_CAM: Key[][] = [
  [
    { t: 0, pos: [0.45, 1.38, 5.1], look: [0, 0.95, -0.75], fov: 50, roll: 1 },
    { t: 6.28, pos: [-0.25, 1.28, 4.4], look: [0, 0.95, -0.75], fov: 47, roll: -1 },
  ],
];
const ShotReverseFiveYards = (u: number, t: number) => {
  const cam = handheld(camAt(REV_CAM, u), t, 0.005, [], u);
  const sovBack = ease((u - 1.42) / 1.8);
  const usBack = ease((u - 4.7) / 1.5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.0, -0.75] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(22, 0.12, 12)} c="#282624" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(22, 10, 0.3)} c="#2c2428" tex="plaster" p={[0, 3.6, -3.5]} />
        <M g={boxG(0.18, 0.02, 8)} c="#f4f1ea" p={[0, 0.02, -0.5]} />
        <TankUnit p={[-1.45 - usBack * 1.15, 0.0, -0.75]} body="#566048" accent="#58d4ff" dir={1} />
        <TankUnit p={[1.45 + sovBack * 1.15, 0.0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} />
        <pointLight position={[0, 3.4, 1.8]} color="#ffd898" intensity={11} distance={12} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="OCT 28, 1961 // MORNING" />
        <LowerThird title="Backing Away" slug="FIVE YARDS AT A TIME" u={u} at={0.14} out={5.9} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1385 frames = 46.17 s)
// =====================================================================================================
export const CHARLIE_PART1_FRAMES = Math.round(CUTS1[3] * FPS); // 497 frames (0..496)
export const CharliePart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useCharlieSheets([BERLIN_CC]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : 2;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : null;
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
        <CharlieMapFrame sh={shotBerlinStandoff(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={CHARLIE_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("charlie_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const CHARLIE_PART2_START = CHARLIE_PART1_FRAMES; // 497
export const CHARLIE_PART2_FRAMES = Math.round(CUTS2[2] * FPS) - CHARLIE_PART2_START; // 377 frames (497..873)
export const CharliePart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useCharlieSheets([BERLIN_CC]);
  const f = useCurrentFrame();
  const s = (CHARLIE_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : 1;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotTankRollup(u, t) : ShotSixteenHours(u, t, reg);
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
        {sh.scene}
        <Redraw ver={live.ver} done={live.done} />
      </View>
      {sh.overlay}
      <Bars />
      <Captions captions={CHARLIE_CAPTIONS} baseFrame={CHARLIE_PART2_START} />
      {audio ? <Audio src={staticFile("charlie_narration.mp3")} startFrom={CHARLIE_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const CHARLIE_PART3_START = CHARLIE_PART2_START + CHARLIE_PART2_FRAMES; // 874
export const CHARLIE_PART3_FRAMES = CHARLIE_TOTAL_FRAMES - CHARLIE_PART3_START; // 511 frames (874..1384)
export const CharliePart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useCharlieSheets([BERLIN_CC]);
  const f = useCurrentFrame();
  const s = (CHARLIE_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotKennedyDeal(u, t, reg) : i === 1 ? ShotReverseFiveYards(u, t) : null;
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
        <CharlieMapFrame sh={shotCharlieEpilogue(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      )}
      <Bars />
      <Captions captions={CHARLIE_CAPTIONS} baseFrame={CHARLIE_PART3_START} />
      {audio ? <Audio src={staticFile("charlie_narration.mp3")} startFrom={CHARLIE_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
