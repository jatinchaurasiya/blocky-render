// "1961: The Goldsboro B-52 Crash" — 9:16 Vertical Short (1080x1920, 47.83s, 1435 frames).
//   Part 1 (0.00 - 14.60 s): Hook (Switch Panel) -> Jan 24, 1961 Card -> B-52 Mid-Air Breakup -> Two H-Bombs (250x Hiroshima)
//   Part 2 (14.60 - 31.88 s): Goldsboro Drop Zone Map -> Parachute in Tree -> Disarm Team / Classified 50 Yrs -> Armed Mid-Air
//   Part 3 (31.88 - 47.83 s): 3 of 4 Switches Failed -> 1 Low-Voltage Switch -> East Coast Fallout Map -> Epilogue
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { Desk } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  GOLDSBORO, GoldsboroMapFrame, US_EAST, cl, ease, mix, mixV,
  shotFalloutMap, shotGoldsboroDrop, shotGoldsboroEpilogue, useGoldsboroSheets,
} from "./GoldsboroMap";
import { GOLDSBORO_CAPTIONS, GOLDSBORO_TOTAL_FRAMES } from "./goldsboroWords";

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
  engineer: { hair: "short", hairColor: "#46382c", glasses: true, outfit: { type: "uniform", color: "#364454", accent: "#d9b25a" } },
  commander: { hair: "sides", hairColor: "#8c8880", hat: "cap", hatColor: "#263448", facial: "moustache", outfit: { type: "uniform", color: "#28364a", accent: "#d9b25a", medals: true } },
  eod: { hair: "short", hairColor: "#2e2824", hat: "helmet", hatColor: "#4e5642", outfit: { type: "uniform", color: "#434c3a", accent: "#c8322c" } },
};

// ------------------------------------------------------------------ 1961 Goldsboro props
const switchPanelTex = (failedCount: number) =>
  canvasTex(`gb_sw_${failedCount}`, 512, 340, (g, w, h) => {
    g.fillStyle = "#181c20";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a929c";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#d9b25a";
    g.font = '800 28px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText("MK-39 ARMING PANEL", w / 2, 58);
    const xs = [84, 198, 312, 426];
    xs.forEach((x, idx) => {
      const failed = idx < failedCount;
      g.fillStyle = failed ? "#3b1012" : "#0b281c";
      g.fillRect(x - 42, 92, 84, 178);
      g.strokeStyle = failed ? "#ff4032" : "#3ce68e";
      g.lineWidth = 5;
      g.strokeRect(x - 42, 92, 84, 178);
      // indicator dot
      g.fillStyle = failed ? "#ff3b28" : "#45f298";
      g.beginPath(); g.arc(x, 148, 20, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#f4f1ea";
      g.font = '800 20px "Courier New", monospace';
      g.fillText(`SW ${idx + 1}`, x, 206);
      g.fillStyle = failed ? "#ff5c4a" : "#45f298";
      g.font = '800 20px Poppins, sans-serif';
      g.fillText(failed ? "FAIL" : "SAFE", x, 246);
    });
    g.fillStyle = failedCount >= 3 ? "#ff5c4a" : "#d9b25a";
    g.font = '700 22px "Courier New", monospace';
    g.fillText(failedCount >= 3 ? "3 OF 4 FAILED — 1 LEFT!" : "4 SAFETY INTERLOCKS", w / 2, 306);
  });

const SwitchPanel: React.FC<{ p: V3; yaw?: number; s?: number; failed?: number }> = ({ p, yaw = 0, s = 1, failed = 0 }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.12, 0.72, 0.22)} c="#262b30" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.118]} userData={{ outline: false }}>
      <planeGeometry args={[0.98, 0.64]} />
      <meshBasicMaterial map={switchPanelTex(failed)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color={failed >= 3 ? "#ff4e38" : "#45f298"} intensity={3.2} distance={4.5} decay={2} />
  </group>
);

const Mk39Bomb: React.FC<{ p: V3; r?: V3; s?: number; glow?: number }> = ({ p, r = [0, 0, 0], s = 1, glow = 0 }) => (
  <group position={p} rotation={r} scale={s}>
    <M g={cylG(0.24, 0.24, 1.35, 20)} c="#8a9096" p={[0, 0, 0]} />
    <M g={sphG(0.24, 18)} c="#7c8288" p={[0, -0.675, 0]} />
    <M g={cylG(0.14, 0.24, 0.34, 20)} c="#2a2d32" p={[0, 0.84, 0]} />
    {/* yellow nuclear stripe */}
    <M g={cylG(0.246, 0.246, 0.12, 20)} c="#e0b83a" p={[0, -0.18, 0]} />
    {/* tail fins */}
    <M g={boxG(0.76, 0.28, 0.04)} c="#363c42" p={[0, 0.78, 0]} />
    <M g={boxG(0.04, 0.28, 0.76)} c="#363c42" p={[0, 0.78, 0]} />
    {glow > 0 ? <pointLight position={[0, -0.2, 0.65]} color="#ff4a38" intensity={glow * 4.5} distance={4.5} decay={2} /> : null}
  </group>
);

const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#e04238" }) => {
  const tex = canvasTex(`gb_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#161b22";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a7248";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#d9b25a";
    g.font = '800 32px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText(title, w / 2, 102);
    g.fillStyle = color;
    g.font = '800 56px Poppins, sans-serif';
    g.fillText(target, w / 2, 178);
    g.strokeStyle = "#f4f1ea";
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(120, 210); g.lineTo(w - 120, 210); g.stroke();
  });
  return (
    <group position={p}>
      <M g={boxG(2.35, 1.45, 0.08)} c="#26201a" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.048]} userData={{ outline: false }}>
        <planeGeometry args={[2.15, 1.28]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

// =====================================================================================================
// PART 1 (0.00 - 14.60 s): Hook -> Jan 24, 1961 -> B-52 Breakup -> Two H-Bombs (250x Hiroshima)
// =====================================================================================================
const CUTS1 = [0, 3.78, 6.14, 10.14, 14.60];

// A (0.00 - 3.78 s): "One tiny switch kept America from accidentally nuking itself."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.18, 1.16, 3.35], look: [0, 1.44, -0.58], fov: 45, roll: 2 },
    { t: 1.72, pos: [0.05, 1.15, 2.95], look: [0, 1.46, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 1.72, pos: [0.95, 1.12, 4.55], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 3.78, pos: [0.28, 1.16, 3.8], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [1.72, 0.012], [2.64, 0.016]], u);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.08 }, { t: 0.8, pose: "point", expr: "shocked", yaw: 0.1, talk: true, wag: 6, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.42, -0.58] as V3,
    blur: u < 1.72 ? 2.0 : 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242022" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e282a" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="1961 ACCIDENT" target="BROKEN ARROW" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <SwitchPanel p={[0.02, 0.84, 0.16]} yaw={-0.06} s={0.62} failed={3} />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd098" intensity={9.5} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.6} color="#ff5840" op={0.08} n={3} />
        <Cutout sprite={E1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={E1.squash} tilt={E1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="GOLDSBORO // 24 JAN 1961" />
        <LowerThird title="One Tiny Switch" slug="STOPPED A NUCLEAR DISASTER" u={u} at={0.14} out={3.5} />
      </>
    ),
  };
};

// B (3.78 - 6.14 s): "January 24th, 1961."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.22, 1.38, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 2.36, pos: [0.14, 1.34, 3.1], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
  ],
];
const ShotDateCard = (u: number, t: number) => {
  const cam = handheld(camAt(DATE_CAM, u), t, 0.005, [[0.18, 0.018]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.15, 0.14] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201c1e" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#262228" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.15} />
        <DeskLamp p={[-0.78, 0.88, 0.05]} yaw={0.5} power={10} />
        <SwitchPanel p={[0.0, 0.89, 0.14]} yaw={0.0} s={0.82} failed={3} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="JAN 24, 1961" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.18) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="NORTH CAROLINA // 1961" />
        <LowerThird title="January 24th, 1961" slug="MIDNIGHT TRAINING FLIGHT" u={u} at={0.12} out={2.15} />
      </>
    ),
  };
};

// C (6.14 - 10.14 s): "A massive B-52 bomber tore apart in mid-air over North Carolina."
const SKY_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.8, 1.4, 5.8], look: [0, 1.65, -0.8], fov: 48, roll: -4 },
    { t: 4.0, pos: [0.45, 1.25, 4.9], look: [0.05, 1.55, -0.7], fov: 44, roll: 3 },
  ],
];
const ShotBomberBreakup = (u: number, t: number) => {
  const cam = handheld(camAt(SKY_CAM, u), t, 0.011, [[1.64, 0.024]], u);
  const split = ease((u - 1.5) / 1.8);
  const fire = 0.5 + 0.5 * Math.sin(u * 22);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.6, -0.8] as V3,
    blur: 1.1,
    scene: (
      <>
        <M g={boxG(18, 8, 0.3)} c="#141824" tex="plaster" p={[0, 2.5, -3.6]} />
        {/* Stylized B-52 fuselage + swept wings breaking apart */}
        <group position={[0.0, 1.95 - split * 0.25, -0.9]} rotation={[0.12, -0.25, -0.18 - split * 0.35]}>
          <M g={cylG(0.18, 0.22, 2.3, 18)} c="#6e7680" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
          <M g={boxG(0.32, 0.65, 0.08)} c="#5a626b" p={[-0.95, 0.32, 0]} r={[0, 0, 0.22]} />
          {/* left intact wing */}
          <M g={boxG(0.45, 0.08, 1.7)} c="#666e78" p={[0.05, 0.05, -0.95]} r={[0, 0.32, 0]} />
          {/* right wing detaching */}
          <group position={[0.05 + split * 0.55, 0.05 - split * 0.45, 0.95 + split * 0.75]} rotation={[split * 0.5, -0.32 + split * 0.4, split * 0.6]}>
            <M g={boxG(0.45, 0.08, 1.65)} c="#565e68" p={[0, 0, 0]} />
          </group>
          {/* orange fire burst */}
          <mesh geometry={sphG(0.38 + fire * 0.16, 16)} material={coreMat("#ff6428", 0.9 + fire * 0.6)} position={[0.12, 0.12, 0.42]} userData={{ outline: false }} />
          <pointLight position={[0.15, 0.2, 0.9]} color="#ff7230" intensity={10 + fire * 6} distance={9} decay={2} />
        </group>
        {/* Two Mark 39 bombs falling free */}
        {u > 1.55 ? (
          <>
            <Mk39Bomb p={[-0.35 - split * 0.25, 1.25 - split * 0.95, -0.55]} r={[0.3 + split * 0.6, 0, 0.2]} s={0.48} glow={0.7} />
            <Mk39Bomb p={[0.45 + split * 0.2, 1.15 - split * 1.15, -0.45]} r={[-0.25 - split * 0.5, 0, -0.3]} s={0.48} glow={0.7} />
          </>
        ) : null}
        <Shafts from={[-0.5, 4.2, -1.8]} to={[0.2, 0.2, -0.8]} w={3.2} color="#ff8a48" op={0.09} n={4} />
      </>
    ),
    overlay: (
      <>
        <Slug text="10,000 FT // B-52G BREAKUP" />
        <LowerThird title="Mid-Air Breakup" slug="RIGHT WING TORE APART" u={u} at={0.14} out={3.75} />
      </>
    ),
  };
};

// D (10.14 - 14.60 s): "On board were two hydrogen bombs, each over two hundred times stronger than Hiroshima."
const NUKES_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.14, 4.75], look: [0, 1.24, -0.45], fov: 48, roll: -2 },
    { t: 2.4, pos: [-0.25, 1.15, 3.95], look: [0, 1.26, -0.45], fov: 44, roll: 1 },
  ],
  [
    { t: 2.4, pos: [0.35, 1.14, 2.85], look: [-0.35, 1.38, -0.55], fov: 38, roll: 3 },
    { t: 4.46, pos: [0.08, 1.16, 2.45], look: [-0.35, 1.4, -0.55], fov: 35, roll: 0 },
  ],
];
const ShotTwoNukes = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(NUKES_CAM, u), t, 0.007, [[2.4, 0.015], [3.84, 0.016]], u);
  const C1 = perform(reg, "commander", [{ t: -1, pose: "hips", expr: "shocked", yaw: 0.25 }, { t: 1.2, pose: "point", expr: "angry", yaw: 0.15, talk: true, dur: 0.48 }], u, t, 3);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "hold", expr: "suspicious", yaw: -0.35 }, { t: 2.0, pose: "facepalm", expr: "weary", yaw: -0.25, dur: 0.5 }], u, t + 0.5, 6);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.4 ? [0, 1.26, -0.45] : [-0.35, 1.4, -0.55]) as V3,
    blur: u < 2.4 ? 1.4 : 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242022" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2a2830" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="MARK 39 H-BOMB" target="250X HIROSHIMA" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <Mk39Bomb p={[-0.42, 0.96, 0.14]} r={[0, 0, Math.PI / 2]} s={0.42} glow={0.35} />
        <Mk39Bomb p={[0.42, 0.96, 0.14]} r={[0, 0, Math.PI / 2]} s={0.42} glow={0.35} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffd298" intensity={9.5} distance={7} decay={2} castShadow />
        <Cutout sprite={C1.sprite} p={[-0.45, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
        <Cutout sprite={E1.sprite} p={[0.48, 0.04, -0.46]} h={2.05} cam={cam.pos} lit flip squash={E1.squash} tilt={-E1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PAYLOAD // TWO MK-39 BOMBS" />
        <LowerThird title="Hydrogen Bombs" slug="3.8 MEGATONS EACH" u={u} at={0.18} out={4.15} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (14.60 - 31.88 s): Drop Map -> Parachute Tree -> Disarm Team / Classified -> Armed Mid-Air
// =====================================================================================================
const CUTS2 = [14.60, 21.48, 24.40, 30.06, 31.88];

// F (21.48 - 24.40 s): "The other popped its parachute and dangled gently from a tree."
const TREE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.08, 4.95], look: [0, 1.65, -0.5], fov: 48, roll: -2 },
    { t: 2.92, pos: [0.35, 1.18, 4.15], look: [0, 1.58, -0.45], fov: 44, roll: 1 },
  ],
];
const ShotParachuteTree = (u: number, t: number) => {
  const cam = handheld(camAt(TREE_CAM, u), t, 0.006, [], u);
  const sway = Math.sin(u * 2.2) * 0.08;
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.55, -0.45] as V3,
    blur: 1.3,
    scene: (
      <>
        <M g={boxG(16, 0.1, 12)} c="#1e221c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(16, 7, 0.3)} c="#141a26" tex="plaster" p={[0, 3.5, -3.2]} />
        {/* stylized dark NC pine tree trunks */}
        <M g={cylG(0.16, 0.22, 4.8, 12)} c="#2b211a" p={[-1.35, 2.4, -1.2]} />
        <M g={cylG(0.14, 0.2, 4.6, 12)} c="#261d17" p={[1.45, 2.3, -1.4]} />
        {/* parachute canopy + hanging Mark 39 bomb */}
        <group position={[0, 3.15, -0.45]} rotation={[0, 0, sway]}>
          <mesh geometry={sphG(1.18, 22)} scale={[1, 0.52, 1]} userData={{ outline: false }}>
            <meshLambertMaterial color="#e6dfd2" />
          </mesh>
          <M g={cylG(0.015, 0.015, 1.5, 6)} c="#c8c2b6" p={[-0.55, -0.75, 0]} r={[0, 0, 0.35]} />
          <M g={cylG(0.015, 0.015, 1.5, 6)} c="#c8c2b6" p={[0.55, -0.75, 0]} r={[0, 0, -0.35]} />
          <Mk39Bomb p={[0, -1.7, 0]} s={0.72} glow={0.55} />
        </group>
        <pointLight position={[0.2, 2.4, 1.6]} color="#b8d0ff" intensity={8.5} distance={8} decay={2} />
        <Shafts from={[-1.2, 4.6, -1.6]} to={[0, 0.3, -0.4]} w={2.6} color="#9ab8ff" op={0.09} n={4} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BOMB 01 // PARACHUTE DEPLOYED" />
        <LowerThird title="Hanging From a Tree" slug="INTACT THERMONUCLEAR BOMB" u={u} at={0.14} out={2.7} />
      </>
    ),
  };
};

// G (24.40 - 30.06 s): "Air Force engineers rushed in to disarm it. What they found stayed classified for fifty years."
const DISARM_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.05, 1.15, 4.85], look: [0, 1.24, -0.45], fov: 48, roll: 3 },
    { t: 2.66, pos: [-0.28, 1.14, 4.05], look: [0, 1.26, -0.45], fov: 44, roll: -1 },
  ],
  [
    { t: 2.66, pos: [0.35, 1.18, 3.65], look: [0, 1.42, -0.55], fov: 44, roll: -2 },
    { t: 5.66, pos: [0.05, 1.2, 3.25], look: [0, 1.44, -0.55], fov: 41, roll: 0 },
  ],
];
const ShotDisarmTeam = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(DISARM_CAM, u), t, 0.007, [[2.66, 0.015], [3.44, 0.018]], u);
  const T1 = perform(reg, "eod", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.25 }, { t: 1.0, pose: "point", expr: "angry", yaw: 0.15, talk: true, dur: 0.45 }], u, t, 4);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "hips", expr: "suspicious", yaw: -0.3 }, { t: 2.7, pose: "hold", expr: "shocked", yaw: -0.05, head: -6, dur: 0.42 }], u, t + 0.5, 7);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.66 ? [0, 1.24, -0.45] : [0, 1.38, -0.55]) as V3,
    blur: u < 2.66 ? 1.4 : 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#24282b" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2a3034" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="DISARM REPORT" target="TOP SECRET" color="#d9b25a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <Mk39Bomb p={[0.0, 0.98, 0.16]} r={[0, 0, Math.PI / 2]} s={0.55} glow={0.45} />
        <pointLight position={[0, 2.5, 1.5]} color="#b8d0ff" intensity={8.5} distance={7} decay={2} castShadow />
        {u < 2.66 ? <Cutout sprite={T1.sprite} p={[-0.48, 0.08, -0.58]} h={2.16} cam={cam.pos} shadow={false} lit squash={T1.squash} tilt={T1.tilt} /> : null}
        <Cutout sprite={E1.sprite} p={[u < 2.66 ? 0.5 : 0, 0.06, -0.58]} h={2.18} cam={cam.pos} lit squash={E1.squash} tilt={E1.tilt} />
        <Stamp text="CLASSIFIED" p={[0.0, 1.7, 0.36]} w={0.96} k={cl((u - 3.44) / 0.16)} roll={-0.07} />
      </>
    ),
    overlay: (
      <>
        <Slug text="EOD TEAM // SECRET REPORT" />
        <LowerThird title="Classified 50 Years" slug="SEALED UNTIL 2013" u={u} at={0.18} out={5.3} />
      </>
    ),
  };
};

// H (30.06 - 31.88 s): "The bomb had armed itself on the way down."
const ARMED_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.12, 2.8], look: [0, 1.38, -0.55], fov: 39, roll: -4 },
    { t: 1.82, pos: [0.08, 1.15, 2.38], look: [0, 1.42, -0.55], fov: 35, roll: 1 },
  ],
];
const ShotArmed = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ARMED_CAM, u), t, 0.009, [[0.38, 0.02]], u);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.06 }, { t: 0.35, pose: "facepalm", expr: "shocked", yaw: -0.05, head: -5, dur: 0.35 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.4, -0.55] as V3,
    blur: 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a1c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e1e20" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="BOMB STATUS" target="ARMED MID-AIR" color="#ff4a38" />
        <pointLight position={[0, 2.3, 1.4]} color="#ff8e58" intensity={10} distance={6.5} decay={2} />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.2, -1.0]} w={2.4} color="#ff4a38" op={0.1} n={3} />
        <Cutout sprite={E1.sprite} p={[0, 0.08, -0.6]} h={2.24} cam={cam.pos} shadow={false} lit squash={E1.squash} tilt={E1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PARKER JONES REPORT // 1961" />
        <LowerThird title="Armed Mid-Air" slug="READY TO DETONATE" u={u} at={0.08} out={1.7} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (31.88 - 47.83 s): 3 Switches Failed -> 1 Low-Voltage Switch -> Fallout Map -> Epilogue
// =====================================================================================================
const CUTS3 = [31.88, 35.00, 39.54, 43.58, 47.83];

// I (31.88 - 35.00 s): "Three out of four safety switches had completely failed."
const FAIL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.22, 1.32, 3.65], look: [0, 1.24, 0.14], fov: 46, roll: 1 },
    { t: 3.12, pos: [0.16, 1.28, 3.2], look: [0, 1.24, 0.14], fov: 42, roll: -1 },
  ],
];
const ShotThreeFailed = (u: number, t: number) => {
  const cam = handheld(camAt(FAIL_CAM, u), t, 0.007, [[0.06, 0.015], [0.64, 0.015], [1.26, 0.018]], u);
  const failed = u < 0.06 ? 0 : u < 0.64 ? 1 : u < 1.26 ? 2 : 3;
  return {
    cam,
    mood: WAR,
    focus: [0, 1.24, 0.14] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201c1e" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2a1f22" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.15} />
        <SwitchPanel p={[0.0, 0.89, 0.14]} yaw={0.0} s={0.92} failed={failed} />
        <pointLight position={[0, 2.2, 1.4]} color={failed >= 3 ? "#ff8868" : "#ffd098"} intensity={8.5} distance={6} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SAFETY INTERLOCKS // 1 OF 4" />
        <LowerThird title="3 of 4 Failed" slug="ONLY ONE SWITCH HELD" u={u} at={0.12} out={2.9} />
      </>
    ),
  };
};

// J (35.00 - 39.54 s): "Only one simple, low-voltage switch stood between peace and annihilation."
const ONE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.9, 1.16, 4.4], look: [0, 1.26, -0.4], fov: 46, roll: -2 },
    { t: 4.54, pos: [0.1, 1.18, 3.0], look: [0, 1.32, -0.4], fov: 39, roll: 1 },
  ],
];
const ShotOneSwitch = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ONE_CAM, u), t, 0.006, [[1.02, 0.014]], u);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "hold", expr: "stare", yaw: 0.05 }, { t: 1.5, pose: "hold", expr: "shocked", yaw: -0.05, head: 4, dur: 0.5 }], u, t, 5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.4] as V3,
    blur: 1.8,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e2220" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202a28" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="LOW-VOLTAGE" target="PEACE HELD" color="#45f298" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <SwitchPanel p={[0.0, 0.84, 0.18]} yaw={0.0} s={0.82} failed={3} />
        <pointLight position={[0, 2.3, 1.5]} color="#88ffc8" intensity={9} distance={7} decay={2} />
        <Shafts from={[0, 4.4, -1.2]} to={[0, 0.2, -0.4]} w={2.4} color="#45f298" op={0.09} n={3} />
        <Cutout sprite={E1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={E1.squash} tilt={E1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARM/SAFE SWITCH // HELD" />
        <LowerThird title="One Simple Switch" slug="BETWEEN PEACE & ANNIHILATION" u={u} at={0.18} out={4.2} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1435 frames = 47.83 s)
// =====================================================================================================
export const GOLDSBORO_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 438 frames (0..437)
export const GoldsboroPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useGoldsboroSheets([GOLDSBORO]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotHook(u, t, reg)
      : i === 1 ? ShotDateCard(u, t)
      : i === 2 ? ShotBomberBreakup(u, t)
      : ShotTwoNukes(u, t, reg);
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
      <Captions captions={GOLDSBORO_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("goldsboro_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const GOLDSBORO_PART2_START = GOLDSBORO_PART1_FRAMES; // 438
export const GOLDSBORO_PART2_FRAMES = Math.round(CUTS2[4] * FPS) - GOLDSBORO_PART2_START; // 518 frames (438..955)
export const GoldsboroPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useGoldsboroSheets([GOLDSBORO]);
  const f = useCurrentFrame();
  const s = (GOLDSBORO_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : 3;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 1 ? ShotParachuteTree(u, t)
      : i === 2 ? ShotDisarmTeam(u, t, reg)
      : i === 3 ? ShotArmed(u, t, reg)
      : null;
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
        <GoldsboroMapFrame sh={shotGoldsboroDrop(u, s, CUTS2[1] - CUTS2[0])} id={i} />
      )}
      <Bars />
      <Captions captions={GOLDSBORO_CAPTIONS} baseFrame={GOLDSBORO_PART2_START} />
      {audio ? <Audio src={staticFile("goldsboro_narration.mp3")} startFrom={GOLDSBORO_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const GOLDSBORO_PART3_START = GOLDSBORO_PART2_START + GOLDSBORO_PART2_FRAMES; // 956
export const GOLDSBORO_PART3_FRAMES = GOLDSBORO_TOTAL_FRAMES - GOLDSBORO_PART3_START; // 479 frames (956..1434)
export const GoldsboroPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useGoldsboroSheets([US_EAST]);
  const f = useCurrentFrame();
  const s = (GOLDSBORO_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotThreeFailed(u, t) : i === 1 ? ShotOneSwitch(u, t, reg) : null;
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
        <GoldsboroMapFrame sh={i === 2 ? shotFalloutMap(u, s, CUTS3[3] - CUTS3[2]) : shotGoldsboroEpilogue(u, s, CUTS3[4] - CUTS3[3])} id={i} />
      )}
      <Bars />
      <Captions captions={GOLDSBORO_CAPTIONS} baseFrame={GOLDSBORO_PART3_START} />
      {audio ? <Audio src={staticFile("goldsboro_narration.mp3")} startFrom={GOLDSBORO_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
