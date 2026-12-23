// "1995: The Norwegian Rocket Incident" — 9:16 Vertical Short (1080x1920, 48.67s, 1460 frames).
//   Part 1 (0.00 - 15.38 s): Hook (Kremlin + Cheget) -> Jan 25 Briefcase Card -> Andoya Launch Map -> Lost Memo at Olenegorsk
//   Part 2 (15.38 - 33.64 s): Arctic Missile Alert Map -> Kremlin Sirens -> Yeltsin Unlocks Cheget -> Launch Codes Inside
//   Part 3 (33.64 - 48.67 s): 10-Minute Countdown -> Blinking Radar Screen -> Safe Curve Map -> Science Rocket Payoff -> Epilogue
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR, Window } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { Desk, Phone } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  ANDOYA, ARCTIC_NORWAY, NorwayMapFrame, cl, ease, mix, mixV,
  shotAndoyaLaunch, shotArcticAlert, shotNorwayEpilogue, shotRocketCurve, useNorwaySheets,
} from "./NorwayMap";
import { NORWAY_CAPTIONS, NORWAY_TOTAL_FRAMES } from "./norwayWords";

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
    roll: (c.roll ?? 0) + n(0.8, 1.8, 5) * amp * 26 + sx * 42,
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
    <div style={{ position: "absolute", left: 44, right: 44, bottom: 355, opacity: fade, textShadow: "0 3px 14px rgba(0,0,0,.9)", pointerEvents: "none" }}>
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
  <div style={{ position: "absolute", right: 44, top: 64, font: `700 22px ${TYPE}`, letterSpacing: "0.14em", color: "rgba(243,236,220,.74)", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{text}</div>
);

// ------------------------------------------------------------------ cast
const CAST: Record<string, Record<string, unknown>> = {
  yeltsin: { hair: "side", hairColor: "#d0cac0", outfit: { type: "suit", color: "#222a38", accent: "#c8322c" } },
  minister: { hair: "short", hairColor: "#504a42", hat: "cap", hatColor: "#353a34", facial: "moustache", outfit: { type: "uniform", color: "#3b433c", accent: "#c8322c", medals: true } },
  operator: { hair: "short", hairColor: "#42342c", glasses: true, outfit: { type: "uniform", color: "#2d373d", accent: "#45a0c4" } },
  aide: { hair: "side", hairColor: "#2a2320", outfit: { type: "suit", color: "#2d2f3a", accent: "#d9b25a" } },
  scientist: { hair: "short", hairColor: "#8c6d46", glasses: true, outfit: { type: "hoodie", color: "#1f4a52", accent: "#45e6b0" } },
};

// ------------------------------------------------------------------ 1995 Arctic / Kremlin props
const chegetPanelTex = () =>
  canvasTex("nw_cheget_panel", 512, 340, (g, w, h) => {
    g.fillStyle = "#181d22";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a94a0";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#ff4e38";
    g.font = '800 32px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText("CHEGET // ARMED", w / 2, 62);
    // glowing code display
    g.fillStyle = "#08180e";
    g.fillRect(46, 86, w - 92, 68);
    g.strokeStyle = "#3ad67e";
    g.lineWidth = 3;
    g.strokeRect(46, 86, w - 92, 68);
    g.fillStyle = "#56f2a2";
    g.font = '800 38px "Courier New", monospace';
    g.fillText("CODE: 9-4-1-8", w / 2, 134);
    // red LAUNCH & white CANCEL buttons
    g.fillStyle = "#d92626";
    g.fillRect(62, 190, 174, 102);
    g.fillStyle = "#fff";
    g.font = '800 32px Poppins, sans-serif';
    g.fillText("LAUNCH", 149, 252);
    g.fillStyle = "#48525c";
    g.fillRect(276, 190, 174, 102);
    g.fillStyle = "#e8e4da";
    g.fillText("WAIT", 363, 252);
  });

const ChegetCase: React.FC<{ p: V3; yaw?: number; s?: number; open?: number; glow?: number }> = ({ p, yaw = 0, s = 1, open = 0, glow = 0 }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    {/* armored body */}
    <M g={boxG(0.76, 0.16, 0.52)} c="#1d2026" p={[0, 0.08, 0]} />
    {/* metallic latches */}
    <M g={boxG(0.1, 0.06, 0.04)} c="#b8c0c8" p={[-0.22, 0.12, 0.27]} />
    <M g={boxG(0.1, 0.06, 0.04)} c="#b8c0c8" p={[0.22, 0.12, 0.27]} />
    <M g={boxG(0.24, 0.04, 0.05)} c="#121418" p={[0, 0.09, 0.30]} />
    {/* inner keypad panel visible when open */}
    <mesh position={[0, 0.165, 0]} rotation={[-Math.PI / 2, 0, 0]} userData={{ outline: false }}>
      <planeGeometry args={[0.66, 0.44]} />
      <meshBasicMaterial map={chegetPanelTex()} toneMapped={false} />
    </mesh>
    {/* hinged armored lid */}
    <group position={[0, 0.16, -0.26]} rotation={[-open * 1.48, 0, 0]}>
      <M g={boxG(0.76, 0.06, 0.52)} c="#262a32" p={[0, 0.03, 0.26]} />
      <M g={boxG(0.68, 0.02, 0.04)} c="#c8322c" p={[0, 0.065, 0.04]} />
    </group>
    {glow > 0 ? <pointLight position={[0, 0.45, 0.12]} color="#ff4e38" intensity={glow * 6.5} distance={4.5} decay={2} /> : null}
  </group>
);

const memoTex = () =>
  canvasTex("nw_memo_sheet", 512, 340, (g, w, h) => {
    g.fillStyle = "#efe8d6";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#6e6556";
    g.lineWidth = 8;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#1f2428";
    g.textAlign = "center";
    g.font = '800 30px "Courier New", monospace';
    g.fillText("NORWAY DIPLOMATIC NOTE", w / 2, 74);
    g.font = '700 26px "Courier New", monospace';
    g.fillText("SCIENCE ROCKET LAUNCH", w / 2, 134);
    g.fillText("25 JAN 1995 // ANDOYA", w / 2, 178);
    g.strokeStyle = "#c8322c";
    g.lineWidth = 8;
    g.strokeRect(116, 212, 280, 74);
    g.fillStyle = "#c8322c";
    g.font = '800 44px Poppins, sans-serif';
    g.fillText("UNREAD", w / 2, 266);
  });

const MemoSheet: React.FC<{ p: V3; r?: V3; w?: number }> = ({ p, r = [-Math.PI / 2, 0, 0], w = 0.56 }) => (
  <group position={p} rotation={r}>
    <mesh userData={{ outline: false }}>
      <planeGeometry args={[w, w * 0.66]} />
      <meshBasicMaterial map={memoTex()} toneMapped={false} />
    </mesh>
  </group>
);

const radarTex = (mode: "track" | "alert" | "clear") =>
  canvasTex(`nw_radar_${mode}`, 512, 384, (g, w, h) => {
    g.fillStyle = mode === "clear" ? "#061b18" : "#1c080b";
    g.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.54;
    g.strokeStyle = mode === "clear" ? "#36e0a8" : "#d94038";
    g.lineWidth = 3;
    for (const r of [46, 94, 142]) {
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    }
    g.beginPath(); g.moveTo(cx - 160, cy); g.lineTo(cx + 160, cy); g.stroke();
    g.beginPath(); g.moveTo(cx, cy - 160); g.lineTo(cx, cy + 160); g.stroke();
    if (mode !== "clear") {
      g.fillStyle = mode === "alert" ? "#ff3b28" : "#ffaa38";
      g.beginPath(); g.arc(cx - 32, cy - 62, 12, 0, Math.PI * 2); g.fill();
      g.strokeStyle = "#fff2d0";
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx - 72, cy - 102); g.lineTo(cx - 32, cy - 62); g.stroke();
    } else {
      g.strokeStyle = "#45e6b0";
      g.lineWidth = 5;
      g.beginPath(); g.moveTo(cx - 72, cy - 30); g.quadraticCurveTo(cx - 35, cy - 110, cx + 45, cy - 118); g.stroke();
    }
    g.fillStyle = mode === "clear" ? "#5ef2c0" : "#ff6b52";
    g.font = '700 32px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText(mode === "clear" ? "PATH: ARCTIC SEA" : mode === "alert" ? "ALERT: TRIDENT?" : "TRACK: UNKNOWN", w / 2, 34);
  });

const RadarConsole: React.FC<{ p: V3; yaw?: number; mode: "track" | "alert" | "clear" }> = ({ p, yaw = 0, mode }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <M g={boxG(1.1, 0.85, 0.72)} c="#363d40" p={[0, 0.425, 0]} />
    <M g={boxG(0.95, 0.72, 0.6)} c="#262c2e" p={[0, 1.18, -0.02]} />
    <mesh position={[0, 1.2, 0.29]} userData={{ outline: false }}>
      <planeGeometry args={[0.78, 0.56]} />
      <meshBasicMaterial map={radarTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 1.2, 0.6]} color={mode === "clear" ? "#45e6b0" : "#ff4535"} intensity={2.8} distance={3.5} decay={2} />
  </group>
);

const SirenLamp: React.FC<{ p: V3; on: number }> = ({ p, on }) => (
  <group position={p}>
    <M g={cylG(0.11, 0.13, 0.08, 16)} c="#25282c" p={[0, 0, 0]} />
    <mesh geometry={sphG(0.1, 16)} material={coreMat("#ff2e24", 0.35 + on * 1.1)} position={[0, 0.08, 0]} userData={{ outline: false }} />
    <pointLight position={[0, 0.15, 0.2]} color="#ff2a20" intensity={on * 7.5} distance={6.5} decay={2} />
  </group>
);

const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#e04238" }) => {
  const tex = canvasTex(`nw_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#161b22";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a7248";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#d9b25a";
    g.font = '800 32px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText(title, w / 2, 70);
    g.fillStyle = color;
    g.font = '800 60px Poppins, sans-serif';
    g.fillText(target, w / 2, 152);
    g.strokeStyle = "#f4f1ea";
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(120, 186); g.lineTo(w - 120, 186); g.stroke();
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
// PART 1 (0.00 - 15.38 s): Hook -> Jan 25 Briefcase Card -> Andoya Map -> Lost Memo at Olenegorsk
// =====================================================================================================
const CUTS1 = [0, 4.56, 6.88, 10.20, 15.38];

// A (0.00 - 4.56 s): "In 1995, a single science rocket almost triggered World War Three."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.15, 2.75], look: [0, 1.4, -0.58], fov: 40, roll: 4 },
    { t: 1.94, pos: [0.06, 1.12, 2.38], look: [0, 1.42, -0.58], fov: 36, roll: -1 },
  ],
  [
    { t: 1.94, pos: [0.95, 1.08, 4.45], look: [0.05, 1.24, -0.35], fov: 46, roll: -4 },
    { t: 4.56, pos: [0.3, 1.14, 3.7], look: [0.05, 1.26, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [1.94, 0.012], [3.34, 0.02]], u);
  const Y1 = perform(reg, "yeltsin", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.1 }, { t: 1.2, pose: "point", expr: "shocked", yaw: 0.12, talk: true, wag: 6, dur: 0.45 }], u, t, 2);
  const flash = 0.5 + 0.5 * Math.sin(u * 12);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.4, -0.58] as V3,
    blur: u < 1.94 ? 2.1 : 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242024" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e2a30" tex="plaster" p={[0, 3, -2.3]} />
        <SirenLamp p={[-1.08, 2.76, -2.0]} on={flash} />
        <SirenLamp p={[1.08, 2.76, -2.0]} on={1 - flash} />
        <WallBoard p={[0.0, 2.95, -2.12]} title="KREMLIN // 1995" target="ALERT LEVEL 1" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={8} />
        <ChegetCase p={[0.3, 0.84, 0.18]} yaw={-0.18} s={0.95} open={u > 1.94 ? ease((u - 1.94) / 0.5) : 0} glow={u > 1.94 ? 0.8 : 0} />
        <pointLight position={[0, 2.5, 1.4]} color="#ffd098" intensity={9.5} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.6} color="#ff5840" op={0.08} n={3} />
        <Cutout sprite={Y1.sprite} p={[0, 0.08, -0.62]} h={2.24} cam={cam.pos} shadow={false} lit squash={Y1.squash} tilt={Y1.tilt} />
        <Stamp text="WW III ALERT" p={[0.0, 1.54, 0.38]} w={1.28} k={cl((u - 3.34) / 0.16)} roll={-0.09} />
      </>
    ),
    overlay: (
      <>
        <Slug text="25 JAN 1995 // MOSCOW" />
        <LowerThird title="One Science Rocket" slug="ALMOST TRIGGERED WWIII" u={u} at={0.18} out={4.3} />
      </>
    ),
  };
};

// B (4.56 - 6.88 s): "January 25th, 1995."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.38, 2.25], look: [0, 1.0, 0.15], fov: 40, roll: 2 },
    { t: 2.32, pos: [0.16, 1.28, 1.82], look: [0.04, 1.02, 0.18], fov: 36, roll: -2 },
  ],
];
const ShotDateCard = (u: number, t: number) => {
  const cam = handheld(camAt(DATE_CAM, u), t, 0.006, [[0.2, 0.02]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.0, 0.18] as V3,
    blur: 1.7,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201c1e" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#262228" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.15} />
        <DeskLamp p={[-0.74, 0.88, 0.05]} yaw={0.5} power={11} />
        <ChegetCase p={[0.02, 0.89, 0.16]} yaw={-0.1} s={1.2} open={0.22} glow={0.35} />
        <pointLight position={[0.1, 2.1, 1.3]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Shafts from={[-0.6, 3.8, -0.5]} to={[0.1, 0.7, 0.2]} w={1.8} color="#ff7a58" op={0.08} n={3} />
        <Stamp text="JAN 25, 1995" p={[0, 1.3, 0.42]} w={1.24} k={cl((u - 0.2) / 0.16)} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CLASSIFIED // 25 JAN 1995" />
        <LowerThird title="January 25th, 1995" slug="THE NUCLEAR BRIEFCASE" u={u} at={0.12} out={2.1} />
      </>
    ),
  };
};

// D (10.20 - 15.38 s): "They had warned Moscow weeks earlier. The problem? Russian radar operators never got the memo."
const MEMO_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.15, 4.75], look: [0, 1.2, -0.4], fov: 48, roll: -3 },
    { t: 2.64, pos: [-0.28, 1.16, 3.95], look: [0, 1.22, -0.4], fov: 44, roll: 1 },
  ],
  [
    { t: 2.64, pos: [0.42, 1.12, 2.7], look: [-0.32, 1.38, -0.55], fov: 38, roll: 4 },
    { t: 5.18, pos: [0.12, 1.14, 2.3], look: [-0.32, 1.4, -0.55], fov: 34, roll: -1 },
  ],
];
const ShotLostMemo = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(MEMO_CAM, u), t, 0.007, [[2.64, 0.015], [4.1, 0.014]], u);
  const O1 = perform(reg, "operator", [{ t: -1, pose: "hips", expr: "neutral", yaw: 0.25 }, { t: 2.7, pose: "hold", expr: "shocked", yaw: 0.35, head: -6, dur: 0.42 }], u, t, 4);
  const A1 = perform(reg, "aide", [{ t: -1, pose: "hold", expr: "bored", yaw: -0.3 }, { t: 1.8, pose: "facepalm", expr: "weary", yaw: -0.2, dur: 0.5 }], u, t + 0.5, 7);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.64 ? [0, 1.2, -0.4] : [-0.32, 1.4, -0.55]) as V3,
    blur: u < 2.64 ? 1.4 : 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#24282b" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2d3438" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.95, -2.12]} title="OLENEGORSK RADAR" target="NO WARNING" color="#d9b25a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <MemoSheet p={[0.14, 0.86, 0.26]} r={[-1.42, 0, 0.16]} w={0.56} />
        <RadarConsole p={[1.05, 0, -0.55]} yaw={-0.42} mode="track" />
        <pointLight position={[0, 2.5, 1.4]} color="#b8d0ff" intensity={8.5} distance={7} decay={2} castShadow />
        <Shafts from={[-1.2, 4.0, -1.6]} to={[0.1, 0.3, -0.5]} w={2.4} color="#7f9cff" op={0.07} n={3} />
        <Cutout sprite={O1.sprite} p={[-0.45, 0.08, -0.6]} h={2.18} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
        <Cutout sprite={A1.sprite} p={[0.52, 0.04, -0.48]} h={2.02} cam={cam.pos} lit flip squash={A1.squash} tilt={-A1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BUREAUCRATIC ERROR // 1995" />
        <LowerThird title="Lost Memo" slug="RADAR CREW NEVER TOLD" u={u} at={0.2} out={4.9} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (15.38 - 33.64 s): Arctic Alert Map -> Kremlin Sirens -> Unlock Cheget -> Launch Codes
// =====================================================================================================
const CUTS2 = [15.38, 22.58, 24.92, 29.24, 33.64];

// F (22.58 - 24.92 s): "Minutes later, sirens reached the Kremlin."
const SIREN_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.1, 4.9], look: [0, 1.2, -0.45], fov: 48, roll: 5 },
    { t: 2.34, pos: [-0.25, 1.12, 3.85], look: [0.05, 1.25, -0.45], fov: 43, roll: -1 },
  ],
];
const ShotKremlinSirens = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(SIREN_CAM, u), t, 0.008, [[0.04, 0.016], [0.98, 0.014]], u);
  const M1 = perform(reg, "minister", [{ t: -1, pose: "point", expr: "shocked", yaw: 0.2 }, { t: 0.4, pose: "cheer", expr: "angry", yaw: 0.35, talk: true, wag: 10, hop: 0.12, dur: 0.42 }], u, t, 3);
  const A1 = perform(reg, "aide", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.35 }, { t: 0.7, pose: "point", expr: "shocked", yaw: -0.45, hop: 0.1, dur: 0.4 }], u, t + 0.4, 5);
  const flash = 0.5 + 0.5 * Math.sin(u * 16);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.25, -0.45] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#2b2628" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#36282a" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.0, 2.48, -2.0]} on={flash} />
        <SirenLamp p={[1.0, 2.48, -2.0]} on={1 - flash} />
        <Desk p={[0, 0, 0.1]} s={1.06} />
        <Phone p={[0.52, 0.84, 0.16]} yaw={-0.3} s={1.25} />
        <RadarConsole p={[-1.05, 0, -0.55]} yaw={0.42} mode="alert" />
        <pointLight position={[0, 2.5, 1.4]} color="#ff9068" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#ff4a38" op={0.1} n={3} />
        <Cutout sprite={M1.sprite} p={[-0.46, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={M1.squash} tilt={M1.tilt} hop={M1.hop} />
        <Cutout sprite={A1.sprite} p={[0.5, 0.04, -0.45]} h={2.02} cam={cam.pos} lit flip squash={A1.squash} tilt={-A1.tilt} hop={A1.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="KREMLIN // COMMAND ALARM" />
        <LowerThird title="Sirens in Moscow" slug="DIRECT ALERT TO YELTSIN" u={u} at={0.12} out={2.15} />
      </>
    ),
  };
};

// G (24.92 - 29.24 s): "For the first time in history, President Boris Yeltsin unlocked the nuclear briefcase."
const UNLOCK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.12, 4.75], look: [0, 1.22, -0.42], fov: 46, roll: -3 },
    { t: 2.1, pos: [-0.25, 1.14, 3.85], look: [0, 1.25, -0.42], fov: 42, roll: 1 },
  ],
  [
    { t: 2.1, pos: [0.35, 1.12, 2.75], look: [0, 1.32, -0.45], fov: 38, roll: 4 },
    { t: 4.32, pos: [0.05, 1.14, 2.32], look: [0, 1.34, -0.45], fov: 34, roll: -1 },
  ],
];
const ShotUnlockBriefcase = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(UNLOCK_CAM, u), t, 0.007, [[2.1, 0.014], [2.66, 0.02], [3.46, 0.018]], u);
  const Y1 = perform(reg, "yeltsin", [{ t: -1, pose: "hips", expr: "suspicious", yaw: 0.15 }, { t: 2.1, pose: "hold", expr: "shocked", yaw: -0.05, head: -6, dur: 0.45 }], u, t, 2);
  const M1 = perform(reg, "minister", [{ t: -1, pose: "hold", expr: "angry", yaw: -0.35 }, { t: 2.5, pose: "point", expr: "angry", yaw: -0.25, talk: true, dur: 0.45 }], u, t + 0.6, 6);
  const open = ease((u - 2.66) / 0.55);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.1 ? [0, 1.24, -0.4] : [0, 1.34, -0.4]) as V3,
    blur: u < 2.1 ? 1.4 : 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242022" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2b262a" tex="plaster" p={[0, 3, -2.3]} />
        <Window p={[-1.4, 2.35, -2.14]} w={1.1} h={1.55} />
        <WallBoard p={[0.0, 2.95, -2.12]} title="FIRST TIME IN HISTORY" target="CHEGET ACTIVE" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={8} />
        <ChegetCase p={[0.02, 0.84, 0.18]} yaw={0.0} s={1.05} open={open} glow={open} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffd298" intensity={9.5} distance={7} decay={2} castShadow />
        <Shafts from={[-1.4, 3.0, -2.0]} to={[0.2, 0.4, -0.2]} w={2.4} color="#7f9cff" op={0.07} n={4} />
        <Cutout sprite={Y1.sprite} p={[u < 2.1 ? -0.46 : 0, 0.08, -0.6]} h={2.24} cam={cam.pos} shadow={false} lit squash={Y1.squash} tilt={Y1.tilt} />
        {u < 2.1 ? <Cutout sprite={M1.sprite} p={[0.52, 0.04, -0.5]} h={2.12} cam={cam.pos} lit flip squash={M1.squash} tilt={-M1.tilt} /> : null}
        <Stamp text="UNLOCKED" p={[0.0, 1.54, 0.38]} w={1.24} k={cl((u - 3.46) / 0.16)} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BORIS YELTSIN // CHEGET" />
        <LowerThird title="Boris Yeltsin" slug="UNLOCKED NUCLEAR BRIEFCASE" u={u} at={0.2} out={4.05} />
      </>
    ),
  };
};

// H (29.24 - 33.64 s): "Inside sat the launch codes for Russia's entire atomic arsenal."
const CODES_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.25, 1.55, 2.08], look: [0.02, 0.96, 0.16], fov: 44, roll: 2 },
    { t: 2.08, pos: [0.18, 1.38, 1.65], look: [0.02, 0.98, 0.18], fov: 38, roll: -2 },
  ],
  [
    { t: 2.08, pos: [-0.4, 1.08, 2.75], look: [0, 1.36, -0.55], fov: 38, roll: -4 },
    { t: 4.4, pos: [0.1, 1.12, 2.3], look: [0, 1.4, -0.55], fov: 34, roll: 1 },
  ],
];
const ShotLaunchCodes = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(CODES_CAM, u), t, 0.006, [[2.08, 0.015]], u);
  const Y1 = perform(reg, "yeltsin", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.05 }, { t: 2.2, pose: "hips", expr: "suspicious", yaw: -0.05, head: -5, dur: 0.48 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: (u < 2.08 ? [0.02, 0.98, 0.18] : [0, 1.38, -0.55]) as V3,
    blur: 1.7,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1a1c" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#282024" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.95, -2.08]} title="STRATEGIC FORCES" target="CODES ARMED" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.15} />
        <DeskLamp p={[-0.78, 0.88, 0.04]} yaw={0.48} power={10} />
        <ChegetCase p={[0.02, 0.89, 0.16]} yaw={0.0} s={1.22} open={0.95} glow={1.0} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ff9e70" intensity={9} distance={6} decay={2} />
        {u >= 2.08 ? <Cutout sprite={Y1.sprite} p={[0, 0.08, -0.6]} h={2.26} cam={cam.pos} shadow={false} lit squash={Y1.squash} tilt={Y1.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="LAUNCH AUTHORIZATION // LIVE" />
        <LowerThird title="Atomic Arsenal" slug="ONE COMMAND FROM WAR" u={u} at={0.18} out={4.1} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (33.64 - 48.67 s): 10-Min Countdown -> Blinking Screen -> Safe Curve Map -> Science Rocket -> Epilogue
// =====================================================================================================
const CUTS3 = [33.64, 36.88, 39.24, 42.92, 44.28, 48.67];

// I (33.64 - 36.88 s): "He had less than ten minutes to decide: strike back, or wait."
const COUNT_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.15, 2.85], look: [0, 1.38, -0.55], fov: 40, roll: 4 },
    { t: 1.82, pos: [0.08, 1.12, 2.4], look: [0, 1.4, -0.55], fov: 36, roll: -1 },
  ],
  [
    { t: 1.82, pos: [0.35, 1.12, 2.35], look: [0, 1.4, -0.55], fov: 34, roll: -4 },
    { t: 3.24, pos: [-0.08, 1.15, 2.1], look: [0, 1.42, -0.55], fov: 32, roll: 2 },
  ],
];
const ShotCountdown = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(COUNT_CAM, u), t, 0.008, [[1.82, 0.016], [2.76, 0.012]], u);
  const Y1 = perform(reg, "yeltsin", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.05 }, { t: 1.82, pose: "facepalm", expr: "weary", yaw: 0.08, pitch: 0.3, dur: 0.45 }], u, t, 2);
  const sec = Math.max(0, 59 - Math.floor(u * 2));
  const timerStr = `09:${sec < 10 ? "0" : ""}${sec}`;
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201c1e" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2c1e20" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.95, -2.04]} title="DECISION WINDOW" target={timerStr} color="#ff4a38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <ChegetCase p={[0.02, 0.84, 0.18]} yaw={0.0} s={0.95} open={0.95} glow={0.9} />
        <pointLight position={[0, 2.5, 1.4]} color="#ff9668" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.0]} w={2.4} color="#ff4a38" op={0.09} n={3} />
        <Cutout sprite={Y1.sprite} p={[0, 0.08, -0.6]} h={2.26} cam={cam.pos} shadow={false} lit squash={Y1.squash} tilt={Y1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="COUNTDOWN // UNDER 10 MIN" />
        <LowerThird title="Strike Back or Wait" slug="THE WORLD ON A KNIFE EDGE" u={u} at={0.14} out={3.0} />
      </>
    ),
  };
};

// J (36.88 - 39.24 s): "Every eye stared at the blinking screen."
const SCREEN_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.9, 1.15, 4.65], look: [0.25, 1.2, -0.4], fov: 46, roll: -3 },
    { t: 2.36, pos: [-0.15, 1.16, 3.6], look: [0.4, 1.2, -0.42], fov: 40, roll: 1 },
  ],
];
const ShotBlinkingScreen = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(SCREEN_CAM, u), t, 0.006, [[0.6, 0.01]], u);
  const O1 = perform(reg, "operator", [{ t: -1, pose: "hold", expr: "stare", yaw: 0.45 }, { t: 1.2, pose: "hold", expr: "shocked", yaw: 0.5, head: -4, dur: 0.45 }], u, t, 4);
  const A1 = perform(reg, "aide", [{ t: -1, pose: "hips", expr: "stare", yaw: -0.25 }], u, t + 0.3, 8);
  const blink = 0.5 + 0.5 * Math.sin(u * 14);
  return {
    cam,
    mood: NOIR,
    focus: [0.55, 1.2, -0.45] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e2426" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#263034" tex="plaster" p={[0, 3, -2.3]} />
        <RadarConsole p={[0.72, 0, -0.48]} yaw={-0.38} mode={blink > 0.35 ? "alert" : "track"} />
        <pointLight position={[-0.4, 2.4, 1.2]} color="#9ab8ff" intensity={8} distance={7} decay={2} />
        <Shafts from={[0.72, 3.8, -0.8]} to={[0.72, 0.2, -0.4]} w={2.2} color="#ff5840" op={0.08 * blink} n={3} />
        <Cutout sprite={O1.sprite} p={[-0.48, 0.06, -0.58]} h={2.18} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
        <Cutout sprite={A1.sprite} p={[0.18, 0.02, -0.95]} h={2.0} cam={cam.pos} lit flip squash={A1.squash} tilt={-A1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SIGNAL // TRACKING ARC" />
        <LowerThird title="Frozen in Silence" slug="BLINKING RADAR SCREEN" u={u} at={0.1} out={2.15} />
      </>
    ),
  };
};

// L (42.92 - 44.28 s): "It was just a science rocket."
const SCI_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.45, 1.18, 3.2], look: [0, 1.32, -0.45], fov: 42, roll: -3 },
    { t: 1.36, pos: [0.1, 1.16, 2.65], look: [0, 1.35, -0.45], fov: 38, roll: 1 },
  ],
];
const ShotScienceRocket = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(SCI_CAM, u), t, 0.006, [[0.18, 0.02]], u);
  const S1 = perform(reg, "scientist", [{ t: -1, pose: "hold", expr: "happy", yaw: -0.1 }, { t: 0.25, pose: "cheer", expr: "happy", yaw: 0.08, hop: 0.12, dur: 0.45 }], u, t, 5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.34, -0.45] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#142628" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#142b30" tex="plaster" p={[0, 3, -2.3]} />
        {/* aurora teal glow behind scientist + miniature sounding rocket */}
        <Shafts from={[-0.8, 4.4, -1.8]} to={[0.4, 0.2, -0.5]} w={2.8} color="#45e6b0" op={0.14} n={4} />
        <group position={[0.62, 1.35 + u * 0.25, -0.35]} rotation={[0.1, 0, -0.18]}>
          <M g={cylG(0.08, 0.09, 0.85, 16)} c="#f0ece2" p={[0, 0, 0]} />
          <M g={cylG(0.01, 0.08, 0.24, 16)} c="#45e6b0" p={[0, 0.54, 0]} />
          <M g={boxG(0.28, 0.14, 0.03)} c="#e05838" p={[0, -0.36, 0]} />
        </group>
        <pointLight position={[0, 2.2, 1.5]} color="#88ffe0" intensity={9.5} distance={7} decay={2} />
        <Cutout sprite={S1.sprite} p={[-0.24, 0.06, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={S1.squash} tilt={S1.tilt} hop={S1.hop} />
        <Stamp text="FALSE ALARM" p={[0.0, 1.54, 0.36]} w={1.26} k={cl((u - 0.18) / 0.16)} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BLACK BRANT XII // AURORA" />
        <LowerThird title="Science Rocket" slug="STUDYING NORTHERN LIGHTS" u={u} at={0.08} out={1.25} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1460 frames = 48.67 s)
// =====================================================================================================
export const NORWAY_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 461 frames (0..460)
export const NorwayPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useNorwaySheets([ANDOYA]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 3 ? ShotLostMemo(u, t, reg) : null;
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
        <NorwayMapFrame sh={shotAndoyaLaunch(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={NORWAY_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("norway_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const NORWAY_PART2_START = NORWAY_PART1_FRAMES; // 461
export const NORWAY_PART2_FRAMES = Math.round(CUTS2[4] * FPS) - NORWAY_PART2_START; // 548 frames (461..1008)
export const NorwayPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useNorwaySheets([ARCTIC_NORWAY]);
  const f = useCurrentFrame();
  const s = (NORWAY_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : 3;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 1 ? ShotKremlinSirens(u, t, reg)
      : i === 2 ? ShotUnlockBriefcase(u, t, reg)
      : i === 3 ? ShotLaunchCodes(u, t, reg)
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
        <NorwayMapFrame sh={shotArcticAlert(u, s, CUTS2[1] - CUTS2[0])} id={i} />
      )}
      <Bars />
      <Captions captions={NORWAY_CAPTIONS} baseFrame={NORWAY_PART2_START} />
      {audio ? <Audio src={staticFile("norway_narration.mp3")} startFrom={NORWAY_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const NORWAY_PART3_START = NORWAY_PART2_START + NORWAY_PART2_FRAMES; // 1009
export const NORWAY_PART3_FRAMES = NORWAY_TOTAL_FRAMES - NORWAY_PART3_START; // 451 frames (1009..1459)
export const NorwayPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useNorwaySheets([ARCTIC_NORWAY]);
  const f = useCurrentFrame();
  const s = (NORWAY_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : s < CUTS3[4] ? 3 : 4;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotCountdown(u, t, reg) : i === 1 ? ShotBlinkingScreen(u, t, reg) : i === 3 ? ShotScienceRocket(u, t, reg) : null;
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
        <NorwayMapFrame sh={i === 2 ? shotRocketCurve(u, s, CUTS3[3] - CUTS3[2]) : shotNorwayEpilogue(u, s, CUTS3[5] - CUTS3[4])} id={i} />
      )}
      <Bars />
      <Captions captions={NORWAY_CAPTIONS} baseFrame={NORWAY_PART3_START} />
      {audio ? <Audio src={staticFile("norway_narration.mp3")} startFrom={NORWAY_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
