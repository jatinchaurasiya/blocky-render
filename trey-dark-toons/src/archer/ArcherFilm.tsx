// "1983: Able Archer War Scare" — 9:16 Vertical Short (1080x1920, 49.33s, 1480 frames).
//   Part 1 (0.00 - 15.70 s): Hook -> Nov 1983 Stamp -> NATO Drill Map -> Simulated Attack -> Moscow Believed It Real
//   Part 2 (15.70 - 32.16 s): KGB Spies & Silent Radios -> Kremlin Panic -> Soviet Alert Map
//   Part 3 (32.16 - 49.33 s): Hair-Trigger Launch Keys -> Double Agent Warns MI6 -> Drill Ended Quietly -> Epilogue Map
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
  ArcherMapFrame, EUROPE_NATO, cl, ease, mix, mixV,
  shotArcherEpilogue, shotNatoDrillMap, shotSovietAlertMap, useArcherSheets,
} from "./ArcherMap";
import { ARCHER_CAPTIONS, ARCHER_TOTAL_FRAMES } from "./archerWords";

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
  nato_gen: { hair: "sides", hairColor: "#9c9890", hat: "cap", hatColor: "#24344c", outfit: { type: "uniform", color: "#2c3c52", accent: "#d9b25a", medals: true } },
  kgb_spy: { hair: "short", hairColor: "#2b2522", glasses: true, outfit: { type: "suit", color: "#26282e", accent: "#b82828" } },
  kremlin: { hair: "sides", hairColor: "#a8a49c", facial: "walrus", outfit: { type: "uniform", color: "#3b3e38", accent: "#c8322c", medals: true } },
  silo: { hair: "short", hairColor: "#46382c", hat: "cap", hatColor: "#363e34", outfit: { type: "uniform", color: "#3e463a", accent: "#c8322c" } },
  mi6: { hair: "side", hairColor: "#5c4a38", facial: "moustache", outfit: { type: "suit", color: "#3a3846", accent: "#4ca6ff" } },
};

// ------------------------------------------------------------------ 1983 Able Archer props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#d9b25a" }) => {
  const tex = canvasTex(`aa_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#141922";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#708096";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#202630" p={[0, 0, 0]} />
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
    <mesh geometry={sphG(0.1, 16)} material={coreMat("#ff2e24", 0.35 + on * 1.1)} position={[0, 0.08, 0]} userData={{ outline: false }} />
    <pointLight position={[0, 0.15, 0.2]} color="#ff2a20" intensity={on * 7.5} distance={6.5} decay={2} />
  </group>
);

const launchTex = (armed: boolean) =>
  canvasTex(`aa_key_${armed}`, 512, 320, (g, w, h) => {
    g.fillStyle = "#181d22";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a929c";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = armed ? "#ff4e38" : "#4ca6ff";
    g.font = '800 32px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText(armed ? "HAIR-TRIGGER ALERT" : "DRILL MODE: SIM", w / 2, 74);
    g.fillStyle = armed ? "#3a1012" : "#0e2236";
    g.fillRect(88, 118, 336, 132);
    g.strokeStyle = armed ? "#ff4032" : "#4ca6ff";
    g.lineWidth = 6;
    g.strokeRect(88, 118, 336, 132);
    g.fillStyle = "#fff";
    g.font = '800 44px Poppins, sans-serif';
    g.fillText(armed ? "KEYS ARMED" : "SIMULATED", w / 2, 200);
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number; armed: boolean }> = ({ p, yaw = 0, s = 1, armed }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#262c32" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={launchTex(armed)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color={armed ? "#ff4e38" : "#4ca6ff"} intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 15.70 s): Hook -> Nov 1983 -> NATO Drill Map -> Simulated Attack -> Moscow Thought Real
// =====================================================================================================
const CUTS1 = [0, 4.68, 6.08, 10.64, 13.38, 15.70];

// A (0.00 - 4.68 s): "In 1983, a fake war game almost triggered a real nuclear apocalypse."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.26, 1.16, 3.35], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 2.36, pos: [0.08, 1.14, 2.95], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 2.36, pos: [0.85, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 4.68, pos: [0.22, 1.16, 3.75], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [2.36, 0.012], [3.44, 0.018]], u);
  const G1 = perform(reg, "nato_gen", [{ t: -1, pose: "point", expr: "smug", yaw: -0.08 }, { t: 2.36, pose: "hold", expr: "shocked", yaw: 0.1, talk: true, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e222a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202834" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="ABLE ARCHER // 1983" target="WAR GAME" color="#4ca6ff" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} armed={u > 2.36} />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd098" intensity={9.5} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.6} color="#4ca6ff" op={0.08} n={3} />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="NATO // NOVEMBER 1983" />
        <LowerThird title="Fake War Game" slug="ALMOST REAL APOCALYPSE" u={u} at={0.14} out={4.4} />
      </>
    ),
  };
};

// B (4.68 - 6.08 s): "November 1983."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 1.4, pos: [0.12, 1.28, 3.1], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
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
        <M g={boxG(14, 0.1, 10)} c="#1e2024" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#242830" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Phone p={[0.42, 0.89, 0.18]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="NOV 1983" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.18) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="COLD WAR // HEIGHT OF TENSION" />
        <LowerThird title="November 1983" slug="OPERATION ABLE ARCHER" u={u} at={0.08} out={1.28} />
      </>
    ),
  };
};

// D (10.64 - 13.38 s): "It simulated a full nuclear attack on the Soviet Union."
const SIM_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.25, 1.32, 3.55], look: [0, 1.26, 0.14], fov: 46, roll: -2 },
    { t: 2.74, pos: [0.16, 1.28, 3.1], look: [0, 1.26, 0.14], fov: 42, roll: 1 },
  ],
];
const ShotSimulated = (u: number, t: number) => {
  const cam = handheld(camAt(SIM_CAM, u), t, 0.006, [[0.92, 0.015]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.26, 0.14] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1c2228" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202a36" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="DRILL SCRIPT" target="SIMULATED" color="#4ca6ff" />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <ConsolePanel p={[0.0, 0.89, 0.14]} yaw={0.0} s={0.92} armed={false} />
        <pointLight position={[0, 2.2, 1.4]} color="#88c4ff" intensity={9} distance={6.5} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="EXERCISE ONLY // ON PAPER" />
        <LowerThird title="Simulated Attack" slug="FULL NUCLEAR SCENARIO" u={u} at={0.12} out={2.55} />
      </>
    ),
  };
};

// E (13.38 - 15.70 s): "The problem? Moscow thought it was completely real."
const MOSCOW_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.32, 1.15, 3.1], look: [0, 1.38, -0.55], fov: 42, roll: 4 },
    { t: 2.32, pos: [0.08, 1.16, 2.55], look: [0, 1.42, -0.55], fov: 37, roll: -1 },
  ],
];
const ShotMoscowReal = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(MOSCOW_CAM, u), t, 0.009, [[0.62, 0.02]], u);
  const K1 = perform(reg, "kremlin", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.05 }, { t: 0.6, pose: "point", expr: "angry", yaw: -0.05, talk: true, wag: 8, dur: 0.4 }], u, t, 4);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.4, -0.55] as V3,
    blur: 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a1c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#301e20" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="MOSCOW INTEL" target="REAL ATTACK" color="#ff4e38" />
        <pointLight position={[0, 2.3, 1.4]} color="#ff8e58" intensity={10} distance={6.5} decay={2} />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.2, -1.0]} w={2.4} color="#ff4a38" op={0.1} n={3} />
        <Cutout sprite={K1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={K1.squash} tilt={K1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="KREMLIN // MISCALCULATION" />
        <LowerThird title="Thought It Was Real" slug="MOSCOW SAW A FIRST STRIKE" u={u} at={0.08} out={2.15} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (15.70 - 32.16 s): KGB Spies -> Kremlin Panic -> Soviet Alert Map
// =====================================================================================================
const CUTS2 = [15.70, 21.74, 27.16, 32.16];

// F (15.70 - 21.74 s): "KGB spies saw encrypted messages, silent radios, and generals flying straight into war bunkers."
const KGB_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.15, 4.65], look: [0, 1.24, -0.45], fov: 48, roll: -2 },
    { t: 3.2, pos: [-0.25, 1.15, 3.85], look: [0, 1.28, -0.45], fov: 44, roll: 1 },
  ],
  [
    { t: 3.2, pos: [0.35, 1.14, 2.95], look: [0, 1.38, -0.52], fov: 39, roll: 3 },
    { t: 6.04, pos: [0.05, 1.16, 2.55], look: [0, 1.4, -0.52], fov: 36, roll: -1 },
  ],
];
const ShotKgb = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(KGB_CAM, u), t, 0.007, [[3.2, 0.015]], u);
  const S1 = perform(reg, "kgb_spy", [{ t: -1, pose: "hold", expr: "suspicious", yaw: 0.2 }, { t: 1.5, pose: "point", expr: "shocked", yaw: 0.1, dur: 0.45 }], u, t, 3);
  const S2 = perform(reg, "kgb_spy", [{ t: -1, pose: "hips", expr: "suspicious", yaw: -0.25 }], u, t + 0.5, 6);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201e22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#26242c" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="KGB // OPERATION RYAN" target="ENCRYPTED" color="#d9b25a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <Phone p={[0.58, 0.84, 0.16]} yaw={-0.3} s={1.18} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffd098" intensity={9} distance={7} decay={2} castShadow />
        <Cutout sprite={S1.sprite} p={[u < 3.2 ? -0.45 : 0, 0.08, -0.58]} h={2.16} cam={cam.pos} shadow={false} lit squash={S1.squash} tilt={S1.tilt} />
        {u < 3.2 ? <Cutout sprite={S2.sprite} p={[0.5, 0.06, -0.52]} h={2.08} cam={cam.pos} lit flip squash={S2.squash} tilt={-S2.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="SILENT RADIOS // ENCRYPTED" />
        <LowerThird title="KGB Spy Reports" slug="GENERALS ENTERING BUNKERS" u={u} at={0.18} out={5.7} />
      </>
    ),
  };
};

// G (21.74 - 27.16 s): "Inside the Kremlin, panic exploded. Soviet leaders believed America was launching a surprise first strike."
const PANIC_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.12, 4.75], look: [0, 1.24, -0.45], fov: 48, roll: 4 },
    { t: 2.36, pos: [-0.2, 1.14, 3.85], look: [0, 1.28, -0.45], fov: 43, roll: -1 },
  ],
  [
    { t: 2.36, pos: [0.32, 1.14, 2.9], look: [0, 1.38, -0.55], fov: 38, roll: -3 },
    { t: 5.42, pos: [-0.08, 1.16, 2.5], look: [0, 1.4, -0.55], fov: 35, roll: 1 },
  ],
];
const ShotKremlinPanic = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(PANIC_CAM, u), t, 0.009, [[1.12, 0.02], [2.36, 0.015]], u);
  const K1 = perform(reg, "kremlin", [{ t: -1, pose: "point", expr: "shocked", yaw: 0.2 }, { t: 1.0, pose: "cheer", expr: "angry", yaw: 0.05, talk: true, wag: 10, hop: 0.12, dur: 0.4 }], u, t, 4);
  const S1 = perform(reg, "kgb_spy", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.35 }], u, t + 0.5, 7);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#241c1e" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#342022" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.08, 2.76, -2.0]} on={flash} />
        <SirenLamp p={[1.08, 2.76, -2.0]} on={1 - flash} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="KREMLIN ALERT" target="FIRST STRIKE?" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.4]} color="#ff9068" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.0]} w={2.8} color="#ff4a38" op={0.1} n={3} />
        <Cutout sprite={K1.sprite} p={[u < 2.36 ? -0.46 : 0, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={K1.squash} tilt={K1.tilt} hop={K1.hop} />
        {u < 2.36 ? <Cutout sprite={S1.sprite} p={[0.52, 0.06, -0.5]} h={2.08} cam={cam.pos} lit flip squash={S1.squash} tilt={-S1.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="MOSCOW // FULL PANIC" />
        <LowerThird title="Kremlin Panic" slug="SURPRISE ATTACK FEARED" u={u} at={0.14} out={5.1} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (32.16 - 49.33 s): Launch Keys -> Double Agent -> Drill Ended Quietly -> Epilogue Map
// =====================================================================================================
const CUTS3 = [32.16, 38.58, 42.54, 45.38, 49.33];

// I (32.16 - 38.58 s): "Missile crews sat on hair-trigger alert, fingers hovering over launch keys. NATO had no idea how close they were to dying."
const KEYS_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.32, 1.24, 3.65], look: [0, 1.32, -0.35], fov: 46, roll: -2 },
    { t: 3.96, pos: [0.12, 1.22, 3.1], look: [0, 1.34, -0.35], fov: 42, roll: 1 },
  ],
  [
    { t: 3.96, pos: [0.3, 1.16, 2.95], look: [0, 1.4, -0.55], fov: 39, roll: 3 },
    { t: 6.42, pos: [-0.08, 1.16, 2.55], look: [0, 1.42, -0.55], fov: 36, roll: -1 },
  ],
];
const ShotLaunchKeys = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(KEYS_CAM, u), t, 0.008, [[3.08, 0.018], [3.96, 0.015]], u);
  const C1 = perform(reg, "silo", [{ t: -1, pose: "hold", expr: "stare", yaw: 0.06 }, { t: 3.0, pose: "hold", expr: "shocked", yaw: -0.05, dur: 0.4 }], u, t, 3);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.34, -0.45] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201c1c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e1e20" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="SILO STATUS" target="HAIR-TRIGGER" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <ConsolePanel p={[0.0, 0.89, 0.14]} yaw={0.0} s={0.86} armed />
        <pointLight position={[0, 2.3, 1.4]} color="#ff8e58" intensity={9.5} distance={7} decay={2} castShadow />
        <Cutout sprite={C1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="FINGERS ON LAUNCH KEYS" />
        <LowerThird title="Hair-Trigger Alert" slug="NATO HAD NO IDEA" u={u} at={0.14} out={6.1} />
      </>
    ),
  };
};

// J (38.58 - 42.54 s): "At the last moment, a Soviet double agent secretly warned British spies."
const AGENT_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.14, 4.55], look: [0, 1.24, -0.45], fov: 46, roll: 2 },
    { t: 3.96, pos: [0.1, 1.16, 3.65], look: [0, 1.28, -0.45], fov: 42, roll: -1 },
  ],
];
const ShotDoubleAgent = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(AGENT_CAM, u), t, 0.006, [[1.98, 0.012]], u);
  const A1 = perform(reg, "kgb_spy", [{ t: -1, pose: "hold", expr: "suspicious", yaw: 0.3 }, { t: 1.5, pose: "point", expr: "shocked", yaw: 0.38, talk: true, dur: 0.45 }], u, t, 5);
  const B1 = perform(reg, "mi6", [{ t: -1, pose: "hips", expr: "suspicious", yaw: -0.3 }, { t: 2.2, pose: "hold", expr: "shocked", yaw: -0.25, nod: true, dur: 0.45 }], u, t + 0.5, 8);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.26, -0.45] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e2026" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#242834" tex="plaster" p={[0, 3, -2.3]} />
        <Window p={[-1.4, 2.35, -2.14]} w={1.1} h={1.55} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="OLEG GORDIEVSKY" target="SECRET TIP" color="#4ca6ff" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[0, 0.84, 0.1]} yaw={0.1} power={9.5} />
        <pointLight position={[0, 2.4, 1.5]} color="#ffd296" intensity={9} distance={7} decay={2} castShadow />
        <Shafts from={[-1.4, 3.0, -2.0]} to={[0.2, 0.3, -0.2]} w={2.4} color="#7f9cff" op={0.08} n={4} />
        <Cutout sprite={A1.sprite} p={[-0.48, 0.08, -0.58]} h={2.12} cam={cam.pos} shadow={false} lit squash={A1.squash} tilt={A1.tilt} />
        <Cutout sprite={B1.sprite} p={[0.5, 0.06, -0.54]} h={2.14} cam={cam.pos} lit flip squash={B1.squash} tilt={-B1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MI6 // DOUBLE AGENT WARNING" />
        <LowerThird title="Last-Second Warning" slug="SECRETLY ALERTED BRITISH SPIES" u={u} at={0.14} out={3.65} />
      </>
    ),
  };
};

// K (42.54 - 45.38 s): "Hearing the truth, NATO ended the drill quietly."
const END_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.32, 1.16, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: -2 },
    { t: 2.84, pos: [0.08, 1.16, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotDrillEnded = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(END_CAM, u), t, 0.005, [[1.0, 0.018]], u);
  const G1 = perform(reg, "nato_gen", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.08 }, { t: 1.0, pose: "hips", expr: "weary", yaw: 0.0, dur: 0.48 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1c222a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202a36" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="ABLE ARCHER" target="STAND DOWN" color="#45f298" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <ConsolePanel p={[0.0, 0.84, 0.16]} yaw={0.0} s={0.7} armed={false} />
        <pointLight position={[0, 2.5, 1.5]} color="#b8ffd8" intensity={9.5} distance={7} decay={2} castShadow />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
        <Stamp text="ENDED" p={[0.0, 1.72, 0.34]} w={0.94} k={cl((u - 1.0) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="11 NOV 1983 // CRISIS OVER" />
        <LowerThird title="Drill Ended Quietly" slug="WORLD STEPPED BACK" u={u} at={0.1} out={2.6} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1480 frames = 49.33 s)
// =====================================================================================================
export const ARCHER_PART1_FRAMES = Math.round(CUTS1[5] * FPS); // 471 frames (0..470)
export const ArcherPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useArcherSheets([EUROPE_NATO]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : s < CUTS1[4] ? 3 : 4;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotHook(u, t, reg)
      : i === 1 ? ShotDateCard(u, t)
      : i === 3 ? ShotSimulated(u, t)
      : i === 4 ? ShotMoscowReal(u, t, reg)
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
        <ArcherMapFrame sh={shotNatoDrillMap(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={ARCHER_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("archer_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const ARCHER_PART2_START = ARCHER_PART1_FRAMES; // 471
export const ARCHER_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - ARCHER_PART2_START; // 494 frames (471..964)
export const ArcherPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useArcherSheets([EUROPE_NATO]);
  const f = useCurrentFrame();
  const s = (ARCHER_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotKgb(u, t, reg) : i === 1 ? ShotKremlinPanic(u, t, reg) : null;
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
        <ArcherMapFrame sh={shotSovietAlertMap(u, s, CUTS2[3] - CUTS2[2])} id={i} />
      )}
      <Bars />
      <Captions captions={ARCHER_CAPTIONS} baseFrame={ARCHER_PART2_START} />
      {audio ? <Audio src={staticFile("archer_narration.mp3")} startFrom={ARCHER_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const ARCHER_PART3_START = ARCHER_PART2_START + ARCHER_PART2_FRAMES; // 965
export const ARCHER_PART3_FRAMES = ARCHER_TOTAL_FRAMES - ARCHER_PART3_START; // 515 frames (965..1479)
export const ArcherPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useArcherSheets([EUROPE_NATO]);
  const f = useCurrentFrame();
  const s = (ARCHER_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotLaunchKeys(u, t, reg) : i === 1 ? ShotDoubleAgent(u, t, reg) : i === 2 ? ShotDrillEnded(u, t, reg) : null;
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
        <ArcherMapFrame sh={shotArcherEpilogue(u, s, CUTS3[4] - CUTS3[3])} id={i} />
      )}
      <Bars />
      <Captions captions={ARCHER_CAPTIONS} baseFrame={ARCHER_PART3_START} />
      {audio ? <Audio src={staticFile("archer_narration.mp3")} startFrom={ARCHER_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
