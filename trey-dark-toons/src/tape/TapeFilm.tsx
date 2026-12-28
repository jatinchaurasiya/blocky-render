// "1979: The NORAD Training Tape Panic" — 9:16 Vertical Short (1080x1920, 46.57s, 1397 frames).
//   Part 1 (0.00 - 17.86 s): Hook (NORAD + Tape Panel) -> Nov 9 Stamp -> Flash Red -> Fake Attack Map
//   Part 2 (17.86 - 30.10 s): Doomsday Plane Takeoff -> Launch Keys -> 6 Minutes Stamp
//   Part 3 (30.10 - 46.57 s): Empty Skies / Live Radar -> Spinning Reel-to-Reel Tape -> Epilogue Map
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
  NORAD_NA, TapeMapFrame, cl, ease, mix, mixV,
  shotFakeAttack, shotTapeEpilogue, useTapeSheets,
} from "./TapeMap";
import { TAPE_CAPTIONS, TAPE_TOTAL_FRAMES } from "./tapeWords";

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
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#ff4e38", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#ff4e38", marginTop: 8, height: 28 }}>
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
  norad_officer: { hair: "sides", hairColor: "#9c9890", hat: "cap", hatColor: "#26364c", facial: "moustache", outfit: { type: "uniform", color: "#2d3c52", accent: "#ff4e38", medals: true } },
  tech: { hair: "short", hairColor: "#382c24", glasses: true, outfit: { type: "uniform", color: "#344048", accent: "#f0be4a" } },
  crew: { hair: "short", hairColor: "#46382c", hat: "helmet", hatColor: "#48545e", outfit: { type: "uniform", color: "#2e3c48", accent: "#f0be4a" } },
};

// ------------------------------------------------------------------ 1979 NORAD Tape props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#ff4e38" }) => {
  const tex = canvasTex(`tp_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#181214";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a3838";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#2b1e1c" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.048]} userData={{ outline: false }}>
        <planeGeometry args={[2.15, 1.28]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

const SirenLamp: React.FC<{ p: V3; on: number }> = ({ p, on }) => (
  <group position={p}>
    <M g={cylG(0.11, 0.13, 0.08, 16)} c="#25282c" p={[0, 0, 0]} />
    <mesh geometry={sphG(0.1, 16)} material={coreMat("#ff4024", 0.35 + on * 1.1)} position={[0, 0.08, 0]} userData={{ outline: false }} />
    <pointLight position={[0, 0.15, 0.2]} color="#ff3a20" intensity={on * 7.5} distance={6.5} decay={2} />
  </group>
);

const panelTex = (mode: "tape" | "clear" | "keys") =>
  canvasTex(`tp_panel_${mode}`, 512, 320, (g, w, h) => {
    g.fillStyle = mode === "clear" ? "#0b2218" : mode === "keys" ? "#26120c" : "#1e1214";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = mode === "clear" ? "#45f298" : mode === "keys" ? "#ff9d2e" : "#ff4e38";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    if (mode === "tape") {
      // two reel-to-reel circles
      g.strokeStyle = "#f4f1ea";
      g.lineWidth = 6;
      g.beginPath(); g.arc(172, 152, 54, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(340, 152, 54, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(172, 206); g.lineTo(340, 206); g.stroke();
      g.fillStyle = "#ff4e38";
      g.font = '800 30px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("WAR GAME TAPE", w / 2, 54);
      g.fillStyle = "#f0be4a";
      g.font = '800 32px Poppins, sans-serif';
      g.fillText("2,000+ MISSILES", w / 2, 268);
    } else if (mode === "clear") {
      g.strokeStyle = "#45f298";
      g.lineWidth = 4;
      g.beginPath(); g.arc(w / 2, 158, 72, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(w / 2, 158, 36, 0, Math.PI * 2); g.stroke();
      g.fillStyle = "#45f298";
      g.font = '800 30px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("LIVE SATELLITE", w / 2, 54);
      g.fillStyle = "#fff";
      g.font = '800 34px Poppins, sans-serif';
      g.fillText("SKIES: CLEAR", w / 2, 272);
    } else {
      g.fillStyle = "#ff9d2e";
      g.font = '800 30px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("LAUNCH CONSOLE", w / 2, 62);
      g.fillStyle = "#ff402c";
      g.beginPath(); g.arc(178, 166, 36, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(334, 166, 36, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#fff";
      g.font = '800 32px Poppins, sans-serif';
      g.fillText("KEYS READY", w / 2, 268);
    }
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number; mode: "tape" | "clear" | "keys" }> = ({ p, yaw = 0, s = 1, mode }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#1e2026" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={panelTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color={mode === "clear" ? "#45f298" : "#ff4e38"} intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// Spinning 3D reel-to-reel magnetic tape deck
const ReelTapeDeck: React.FC<{ p: V3; spin: number }> = ({ p, spin }) => (
  <group position={p}>
    <M g={boxG(1.9, 1.35, 0.42)} c="#282c32" p={[0, 0.68, 0]} />
    <M g={boxG(1.68, 1.12, 0.08)} c="#1a1e24" p={[0, 0.72, 0.22]} />
    {/* Left & right spinning silver tape reels */}
    {[-0.46, 0.46].map((x, idx) => (
      <group key={idx} position={[x, 0.88, 0.3]} rotation={[0, 0, spin * (idx === 0 ? -1 : -0.82)]}>
        <M g={cylG(0.36, 0.36, 0.08, 18)} c="#b8bec6" p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} />
        <M g={cylG(0.22, 0.22, 0.1, 14)} c="#2c241e" p={[0, 0, 0]} r={[Math.PI / 2, 0, 0]} />
        <M g={boxG(0.08, 0.64, 0.12)} c="#e0364a" p={[0, 0, 0]} />
      </group>
    ))}
    {/* Status LED */}
    <mesh geometry={sphG(0.07, 12)} material={coreMat("#ff4028", 1.1)} position={[0, 0.32, 0.28]} userData={{ outline: false }} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 17.86 s): Hook -> Nov 9 Stamp -> Flash Red -> Fake Attack Map
// =====================================================================================================
const CUTS1 = [0, 5.60, 7.42, 12.50, 17.86];

// A (0.00 - 5.60 s): "In 1979, a single training tape almost tricked America into launching World War Three."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 2.32, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 2.32, pos: [0.76, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 5.6, pos: [0.22, 1.16, 3.72], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [2.32, 0.014], [4.38, 0.016]], u);
  const O1 = perform(reg, "norad_officer", [{ t: -1, pose: "point", expr: "shocked", yaw: -0.06 }, { t: 2.32, pose: "hold", expr: "angry", yaw: 0.08, talk: true, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e181a" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="NORAD // NOV 1979" target="FALSE WWIII" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} mode="tape" />
        <pointLight position={[0, 2.6, 1.4]} color="#ff9068" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#ff4e38" op={0.09} n={3} />
        <Cutout sprite={O1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="NORAD // 09 NOV 1979" />
        <LowerThird title="Training Tape" slug="ALMOST STARTED WWIII" u={u} at={0.14} out={5.25} />
      </>
    ),
  };
};

// B (5.60 - 7.42 s): "November ninth, 1979."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 1.82, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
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
        <Stamp text="NOV 9, 1979" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.2) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CHEYENNE MTN // COLORADO" />
        <LowerThird title="Nov 9th, 1979" slug="MORNING WARNING ALERT" u={u} at={0.08} out={1.6} />
      </>
    ),
  };
};

// C (7.42 - 12.50 s): "Deep inside Cheyenne Mountain, Colorado, NORAD's warning screens suddenly flashed red."
const RED_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.16, 4.65], look: [0, 1.28, -0.48], fov: 48, roll: 3 },
    { t: 5.08, pos: [0.12, 1.18, 3.65], look: [0, 1.34, -0.48], fov: 44, roll: -1 },
  ],
];
const ShotFlashRed = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(RED_CAM, u), t, 0.009, [[4.08, 0.02]], u);
  const O1 = perform(reg, "norad_officer", [{ t: -1, pose: "hips", expr: "neutral", yaw: 0.2 }, { t: 4.08, pose: "point", expr: "shocked", yaw: 0.05, dur: 0.35 }], u, t, 2);
  const T1 = perform(reg, "tech", [{ t: -1, pose: "hold", expr: "stare", yaw: -0.3 }, { t: 4.08, pose: "facepalm", expr: "shocked", yaw: -0.2, dur: 0.35 }], u, t + 0.4, 5);
  const alertOn = u >= 4.08 ? 0.5 + 0.5 * Math.sin(u * 18) : 0.12;
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a1a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#301a1c" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.08, 2.76, -2.0]} on={alertOn} />
        <SirenLamp p={[1.08, 2.76, -2.0]} on={u >= 4.08 ? 1 - alertOn : 0.12} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="CHEYENNE MOUNTAIN" target={u >= 4.08 ? "DEFCON ALERT" : "MONITORING"} color={u >= 4.08 ? "#ff4e38" : "#45f298"} />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.4]} color={u >= 4.08 ? "#ff6850" : "#b8ffd8"} intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={O1.sprite} p={[-0.46, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
        <Cutout sprite={T1.sprite} p={[0.52, 0.06, -0.5]} h={2.08} cam={cam.pos} lit flip squash={T1.squash} tilt={-T1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="NORAD BUNKER // LIVE" />
        <LowerThird title="Screens Flashed Red" slug="UNDERGROUND COMMAND" u={u} at={0.14} out={4.75} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (17.86 - 30.10 s): Doomsday Plane Takeoff -> Launch Keys -> 6 Minutes Stamp
// =====================================================================================================
const CUTS2 = [17.86, 24.40, 26.76, 30.10];

// E (17.86 - 24.40 s): "Sirens blared. Ten fighter jets scrambled into the sky, and America's nuclear doomsday plane roared off the runway."
const JET_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.25, 5.1], look: [0, 1.35, -0.9], fov: 49, roll: -2 },
    { t: 6.54, pos: [0.35, 1.35, 4.25], look: [0.1, 1.65, -0.9], fov: 45, roll: 2 },
  ],
];
const ShotScramble = (u: number, t: number) => {
  const cam = handheld(camAt(JET_CAM, u), t, 0.01, [[0.1, 0.016], [4.26, 0.02]], u);
  const lift = ease((u - 3.6) / 2.6);
  const pulse = 0.5 + 0.5 * Math.sin(u * 18);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.45, -0.9] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(20, 0.12, 12)} c="#1e2024" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(20, 10, 0.3)} c="#181c28" tex="plaster" p={[0, 3.6, -3.6]} />
        {/* E-4B doomsday jet lifting off runway */}
        <group position={[mix(-0.6, 0.65, lift), 0.72 + lift * 1.85, -0.9]} rotation={[0.04, -0.25, lift * 0.22]}>
          <M g={cylG(0.24, 0.28, 3.1, 18)} c="#d8dce0" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
          <M g={boxG(0.65, 0.08, 3.3)} c="#a8b0b8" p={[0.1, 0.04, 0]} r={[0, 0.24, 0]} />
          <M g={boxG(0.45, 0.72, 0.08)} c="#284878" p={[-1.28, 0.4, 0]} r={[0, 0, 0.25]} />
          <mesh geometry={sphG(0.26 + pulse * 0.1, 14)} material={coreMat("#ff6424", 0.95 + pulse * 0.45)} position={[-1.56, 0, 0]} userData={{ outline: false }} />
        </group>
        <pointLight position={[0, 2.5, 1.6]} color="#ffa868" intensity={10} distance={10} decay={2} />
        <Shafts from={[-1.0, 4.4, -1.6]} to={[0.2, 0.2, -0.8]} w={3.0} color="#ffaa58" op={0.09} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="AIRBORNE ALERT // E-4B" />
        <LowerThird title="Jets Scrambled" slug="DOOMSDAY PLANE LAUNCHED" u={u} at={0.14} out={6.2} />
      </>
    ),
  };
};

// F (24.40 - 26.76 s): "Missile crews waited with hands on launch keys."
const KEYS_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.16, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: 2 },
    { t: 2.36, pos: [0.08, 1.18, 3.0], look: [0, 1.4, -0.55], fov: 41, roll: -1 },
  ],
];
const ShotLaunchKeys = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(KEYS_CAM, u), t, 0.008, [[1.54, 0.015]], u);
  const C1 = perform(reg, "crew", [{ t: -1, pose: "hold", expr: "stare", yaw: 0.04 }], u, t, 3);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a16" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2c1e18" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="MISSILE SILOS" target="HANDS ON KEYS" color="#ff9d2e" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <ConsolePanel p={[0.0, 0.86, 0.16]} yaw={0} s={0.7} mode="keys" />
        <pointLight position={[0, 2.5, 1.4]} color="#ffa868" intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={C1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SAC // LAUNCH STANDBY" />
        <LowerThird title="Launch Keys" slug="WAITING FOR THE ORDER" u={u} at={0.08} out={2.15} />
      </>
    ),
  };
};

// G (26.76 - 30.10 s): "Officers had just six minutes to verify the attack before responding."
const SIX_CAM: Key[][] = [
  [
    { t: 0, pos: [0.3, 1.16, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: -2 },
    { t: 3.34, pos: [-0.08, 1.18, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotSixMinutes = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(SIX_CAM, u), t, 0.008, [[1.0, 0.02]], u);
  const O1 = perform(reg, "norad_officer", [{ t: -1, pose: "facepalm", expr: "weary", yaw: 0.05 }, { t: 1.4, pose: "point", expr: "angry", yaw: -0.05, dur: 0.4 }], u, t, 4);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#301a1a" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="DECISION CLOCK" target="06:00 LEFT" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.4]} color="#ff9068" intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={O1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
        <Stamp text="6 MINUTES" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 1.0) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="COUNTDOWN // VERIFY" />
        <LowerThird title="Six Minutes" slug="BEFORE RETALIATION" u={u} at={0.1} out={3.1} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (30.10 - 46.57 s): Empty Skies -> Spinning Reel-to-Reel Tape -> Epilogue Map
// =====================================================================================================
const CUTS3 = [30.10, 37.88, 42.42, 46.57];

// H (30.10 - 37.88 s): "Desperate, they bypassed the computer and checked live satellites and radar directly. The skies were completely empty. No missiles. No attack."
const CLEAR_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.32, 1.16, 3.6], look: [0, 1.38, -0.55], fov: 45, roll: -2 },
    { t: 7.78, pos: [0.1, 1.18, 3.0], look: [0, 1.4, -0.55], fov: 41, roll: 1 },
  ],
];
const ShotEmptySkies = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(CLEAR_CAM, u), t, 0.006, [[5.48, 0.015], [7.16, 0.018]], u);
  const O1 = perform(reg, "norad_officer", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.08 }, { t: 5.0, pose: "hips", expr: "weary", yaw: 0.0, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#18221c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1e2c24" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="LIVE SATELLITES" target="EMPTY SKIES" color="#45f298" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <ConsolePanel p={[0.0, 0.86, 0.16]} yaw={0} s={0.72} mode="clear" />
        <pointLight position={[0, 2.5, 1.5]} color="#b8ffd8" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={O1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
        <Stamp text="NO ATTACK" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 7.16) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="DIRECT FEED // CLEAR" />
        <LowerThird title="Skies Empty" slug="ZERO MISSILES LAUNCHED" u={u} at={0.14} out={7.45} />
      </>
    ),
  };
};

// I (37.88 - 42.42 s): "Someone had accidentally loaded a war-game training tape into the live defense network."
const TAPE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.25, 4.65], look: [0, 1.15, -0.55], fov: 47, roll: 2 },
    { t: 4.54, pos: [0.22, 1.2, 3.65], look: [0, 1.15, -0.55], fov: 43, roll: -1 },
  ],
];
const ShotReelTape = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(TAPE_CAM, u), t, 0.006, [[2.26, 0.015]], u);
  const T1 = perform(reg, "tech", [{ t: -1, pose: "facepalm", expr: "weary", yaw: 0.2 }], u, t, 5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.15, -0.55] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1e22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#24242a" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="THE CULPRIT" target="TRAINING TAPE" color="#f0be4a" />
        <ReelTapeDeck p={[0.42, 0.05, -0.7]} spin={u * 2.6} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffd490" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={T1.sprite} p={[-0.78, 0.06, -0.35]} h={2.05} cam={cam.pos} lit squash={T1.squash} tilt={T1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="COMPUTER ROOM // ERROR" />
        <LowerThird title="Wrong Tape Loaded" slug="WAR-GAME IN LIVE NETWORK" u={u} at={0.14} out={4.25} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1397 frames = 46.57 s)
// =====================================================================================================
export const TAPE_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 536 frames (0..535)
export const TapePart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useTapeSheets([NORAD_NA]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 2 ? ShotFlashRed(u, t, reg) : null;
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
        <TapeMapFrame sh={shotFakeAttack(u, s, CUTS1[4] - CUTS1[3])} id={i} />
      )}
      <Bars />
      <Captions captions={TAPE_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("tape_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const TAPE_PART2_START = TAPE_PART1_FRAMES; // 536
export const TAPE_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - TAPE_PART2_START; // 367 frames (536..902)
export const TapePart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useTapeSheets([NORAD_NA]);
  const f = useCurrentFrame();
  const s = (TAPE_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotScramble(u, t) : i === 1 ? ShotLaunchKeys(u, t, reg) : ShotSixMinutes(u, t, reg);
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
      <Captions captions={TAPE_CAPTIONS} baseFrame={TAPE_PART2_START} />
      {audio ? <Audio src={staticFile("tape_narration.mp3")} startFrom={TAPE_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const TAPE_PART3_START = TAPE_PART2_START + TAPE_PART2_FRAMES; // 903
export const TAPE_PART3_FRAMES = TAPE_TOTAL_FRAMES - TAPE_PART3_START; // 494 frames (903..1396)
export const TapePart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useTapeSheets([NORAD_NA]);
  const f = useCurrentFrame();
  const s = (TAPE_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotEmptySkies(u, t, reg) : i === 1 ? ShotReelTape(u, t, reg) : null;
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
        <TapeMapFrame sh={shotTapeEpilogue(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      )}
      <Bars />
      <Captions captions={TAPE_CAPTIONS} baseFrame={TAPE_PART3_START} />
      {audio ? <Audio src={staticFile("tape_narration.mp3")} startFrom={TAPE_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
