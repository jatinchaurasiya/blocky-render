// "1943: Operation Mincemeat" — 9:16 Vertical Short (1080x1920, 50.63s, 1519 frames).
//   Part 1 (0.00 - 15.34 s): Hook (MI5 Basement) -> Briefcase/Fake Letter -> Sicily Target Map -> Operation Mincemeat
//   Part 2 (15.34 - 32.94 s): Dressing Major Martin -> Briefcase Props -> Deadly Lie -> Greece Decoy Map -> Huelva Sub Drop Map
//   Part 3 (32.94 - 50.63 s): Spanish Fisherman -> Secret Handoff to Nazi Spies -> Berlin War Room Bait Taken -> Trap Map -> Epilogue
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR, Window } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { Desk, Phone, Tank } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  EUROPE_MED, HUELVA, MincemeatMapFrame, cl, ease, mix, mixV,
  shotHuelvaDrop, shotMincemeatEpilogue, shotMincemeatLie, shotMincemeatTarget, shotMincemeatTrap, useMincemeatSheets,
} from "./MincemeatMap";
import { MINCEMEAT_CAPTIONS, MINCEMEAT_TOTAL_FRAMES } from "./mincemeatWords";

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
  montagu: { hair: "side", hairColor: "#3a3028", facial: "moustache", outfit: { type: "uniform", color: "#26364d", accent: "#d9b25a", medals: true } },
  cholmondeley: { hair: "short", hairColor: "#5c4a38", glasses: true, facial: "walrus", outfit: { type: "suit", color: "#4a4332", accent: "#b83a2d" } },
  fisherman: { hair: "short", hairColor: "#2d2622", hat: "beret", hatColor: "#23222b", beard: true, outfit: { type: "hoodie", color: "#3b4654", accent: "#d9b25a" } },
  spanish: { hair: "side", hairColor: "#221e20", facial: "moustache", outfit: { type: "suit", color: "#35313a", accent: "#9c2828" } },
  abwehr: { hair: "short", hairColor: "#6e685e", hat: "cap", hatColor: "#2a2d32", glasses: true, outfit: { type: "uniform", color: "#2d3238", accent: "#c8322c" } },
  commander: { hair: "sides", hairColor: "#524c46", hat: "cap", hatColor: "#363834", facial: "moustache", outfit: { type: "uniform", color: "#3c4038", accent: "#c8322c", medals: true } },
};

// ------------------------------------------------------------------ WWII espionage props
const letterTex = (kind: "love" | "secret" | "id") =>
  canvasTex(`mm_${kind}`, 512, 340, (g, w, h) => {
    g.fillStyle = kind === "love" ? "#f2d8d8" : kind === "id" ? "#e5dfd0" : "#efe6cf";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = kind === "secret" ? "#b82424" : "#6a5a4e";
    g.lineWidth = 8;
    g.strokeRect(16, 16, w - 32, h - 32);
    g.fillStyle = kind === "secret" ? "#b82424" : "#2d2622";
    g.textAlign = "center";
    if (kind === "love") {
      g.font = "italic 700 48px Georgia, serif";
      g.fillText("My Dearest Bill,", w / 2, 110);
      g.fillStyle = "#c8323e";
      g.beginPath(); g.arc(w / 2, 225, 36, 0, Math.PI * 2); g.fill();
    } else if (kind === "id") {
      g.font = '800 32px "Courier New", monospace';
      g.fillText("ROYAL MARINES", w / 2, 82);
      g.fillStyle = "#1f2e42";
      g.fillRect(54, 118, 120, 148);
      g.fillStyle = "#222";
      g.textAlign = "left";
      g.font = '700 28px "Courier New", monospace';
      g.fillText("MAJ. W. MARTIN", 200, 165);
      g.font = '700 22px "Courier New", monospace';
      g.fillText("RANK: ACTING MAJOR", 200, 212);
      g.fillStyle = "#b82424";
      g.fillText("STATUS: FORGED", 200, 255);
    } else {
      g.font = '800 46px "Courier New", monospace';
      g.fillText("TOP SECRET", w / 2, 102);
      g.fillStyle = "#2a2522";
      g.font = '700 32px "Courier New", monospace';
      g.fillText("TARGET: GREECE", w / 2, 195);
      g.fillStyle = "#7a7066";
      g.fillText("NOT SICILY", w / 2, 250);
    }
  });

const Briefcase: React.FC<{ p: V3; yaw?: number; s?: number; open?: number }> = ({ p, yaw = 0, s = 1, open = 0 }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    {/* leather case body */}
    <M g={boxG(0.68, 0.14, 0.48)} c="#4a2e1c" tex="wood" p={[0, 0.07, 0]} />
    {/* brass latches */}
    <M g={boxG(0.08, 0.05, 0.03)} c="#d9a840" p={[-0.18, 0.09, 0.25]} />
    <M g={boxG(0.08, 0.05, 0.03)} c="#d9a840" p={[0.18, 0.09, 0.25]} />
    {/* handle */}
    <M g={boxG(0.22, 0.04, 0.04)} c="#2b1b12" p={[0, 0.08, 0.28]} />
    {/* hinged lid */}
    <group position={[0, 0.14, -0.24]} rotation={[-open * 1.45, 0, 0]}>
      <M g={boxG(0.68, 0.05, 0.48)} c="#5a3822" tex="wood" p={[0, 0.025, 0.24]} />
    </group>
    {/* compact steel chain stub */}
    <M g={cylG(0.012, 0.012, 0.14, 8)} c="#5a626e" p={[-0.39, 0.05, 0.08]} r={[0, 0, Math.PI / 2 - 0.18]} />
    <M g={cylG(0.012, 0.012, 0.12, 8)} c="#464d58" p={[-0.50, 0.03, 0.14]} r={[0, 0.65, Math.PI / 2 - 0.12]} />
  </group>
);

const DocCard: React.FC<{ kind: "love" | "secret" | "id"; p: V3; r?: V3; w?: number }> = ({ kind, p, r = [-Math.PI / 2, 0, 0], w = 0.46 }) => (
  <group position={p} rotation={r}>
    <mesh userData={{ outline: false }}>
      <planeGeometry args={[w, w * 0.66]} />
      <meshBasicMaterial map={letterTex(kind)} toneMapped={false} />
    </mesh>
  </group>
);

const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#b82424" }) => {
  const tex = canvasTex(`wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#1a1f24";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a7248";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#d9b25a";
    g.font = '800 30px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText(title, w / 2, 74);
    g.fillStyle = color;
    g.font = '800 58px Poppins, sans-serif';
    g.fillText(target, w / 2, 160);
    g.strokeStyle = "#f4f1ea";
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(120, 200); g.lineTo(w - 120, 200); g.stroke();
  });
  return (
    <group position={p}>
      <M g={boxG(2.35, 1.45, 0.08)} c="#2b2218" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.048]} userData={{ outline: false }}>
        <planeGeometry args={[2.15, 1.28]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

// =====================================================================================================
// PART 1 (0.00 - 15.34 s): Hook -> Forged Letter -> April 30 -> Sicily Map -> Two Officers -> MINCEMEAT
// =====================================================================================================
const CUTS1 = [0, 5.28, 7.40, 10.94, 15.34];

// A (0.00 - 5.28 s): "In 1943, British spies fooled Hitler using a dead man and a fake love letter."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.15, 2.75], look: [0, 1.38, -0.55], fov: 40, roll: 4 },
    { t: 2.22, pos: [0.05, 1.12, 2.38], look: [0, 1.40, -0.55], fov: 36, roll: -1 },
  ],
  [
    { t: 2.22, pos: [0.95, 1.08, 4.35], look: [0, 1.25, -0.35], fov: 46, roll: -4 },
    { t: 5.28, pos: [0.35, 1.14, 3.65], look: [0.05, 1.28, -0.35], fov: 42, roll: 1 },
  ],
];
const MON_HOOK: Beat[] = [
  { t: -1, pose: "hold", expr: "suspicious", yaw: -0.15 },
  { t: 0.5, pose: "point", expr: "smug", yaw: 0.1, talk: true, wag: 5, dur: 0.5 },
  { t: 2.3, pose: "hips", expr: "suspicious", yaw: 0.28, head: -4, dur: 0.5 },
];
const CHO_HOOK: Beat[] = [
  { t: -1, pose: "hold", expr: "smug", yaw: -0.25 },
  { t: 2.6, pose: "hold", expr: "happy", yaw: -0.15, head: 5, talk: true, dur: 0.45 },
];

const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [2.22, 0.012], [4.32, 0.018]], u);
  const M1 = perform(reg, "montagu", MON_HOOK, u, t, 2);
  const C1 = perform(reg, "cholmondeley", CHO_HOOK, u, t + 0.6, 5);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.22 ? [0, 1.38, -0.55] : [0, 1.28, -0.35]) as V3,
    blur: u < 2.22 ? 2.1 : 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242022" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2b262a" tex="plaster" p={[0, 3, -2.3]} />
        <Window p={[-1.4, 2.35, -2.14]} w={1.1} h={1.55} />
        <WallBoard p={[0.0, 2.58, -2.12]} title="ADMIRALTY ROOM 13" target="LONDON, 1943" color="#d9b25a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.68, 0.84, 0.08]} yaw={0.45} power={9} />
        <Briefcase p={[0.32, 0.84, 0.2]} yaw={-0.2} s={0.92} open={u > 2.22 ? ease((u - 2.22) / 0.4) : 0} />
        <DocCard kind="love" p={[0.25, 0.90, 0.32]} r={[-1.32, 0, 0.18]} w={0.42} />
        <pointLight position={[0, 2.4, 1.5]} color="#ffd29a" intensity={9.5} distance={7} decay={2} castShadow />
        <Shafts from={[-1.4, 3.0, -2.0]} to={[0.2, 0.4, -0.2]} w={2.4} color="#7f9cff" op={0.07} n={4} />
        <Cutout sprite={M1.sprite} p={[u < 2.22 ? 0 : -0.52, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={M1.squash} tilt={M1.tilt} />
        {u >= 2.22 ? <Cutout sprite={C1.sprite} p={[0.56, 0.04, -0.52]} h={2.06} cam={cam.pos} lit flip squash={C1.squash} tilt={-C1.tilt} /> : null}
        <Stamp text="TOP SECRET" p={[0.0, 1.56, 0.38]} w={1.32} k={cl((u - 4.32) / 0.18)} roll={-0.1} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MI5 // ADMIRALTY ROOM 13" />
        <LowerThird title="Operation Mincemeat" slug="LONDON, APRIL 1943" u={u} at={0.2} out={4.95} />
      </>
    ),
  };
};

// B (5.28 - 7.40 s): "April 30th, 1943."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.3, 1.38, 2.25], look: [0, 0.98, 0.15], fov: 40, roll: 2 },
    { t: 2.12, pos: [0.15, 1.28, 1.85], look: [0.05, 1.0, 0.18], fov: 36, roll: -2 },
  ],
];
const ShotDateCard = (u: number, t: number) => {
  const cam = handheld(camAt(DATE_CAM, u), t, 0.006, [[0.18, 0.02]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 0.98, 0.18] as V3,
    blur: 1.8,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201c1e" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#262228" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.15} />
        <DeskLamp p={[-0.7, 0.88, 0.05]} yaw={0.5} power={11} />
        <Briefcase p={[0.04, 0.89, 0.18]} yaw={-0.12} s={1.25} open={0.2} />
        <DocCard kind="secret" p={[0.18, 0.96, 0.38]} r={[-1.4, 0, -0.15]} w={0.5} />
        <pointLight position={[0.1, 2.0, 1.2]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Shafts from={[-0.6, 3.8, -0.5]} to={[0.1, 0.7, 0.2]} w={1.8} color="#ffb868" op={0.08} n={3} />
        <Stamp text="APR 30, 1943" p={[0, 1.28, 0.42]} w={1.22} k={cl((u - 0.18) / 0.16)} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CLASSIFIED // 30 APR 1943" />
        <LowerThird title="April 30th, 1943" slug="THE DECEPTION BEGINS" u={u} at={0.12} out={1.9} />
      </>
    ),
  };
};

// D (10.94 - 15.34 s): "So two British officers hatched an insane plan: Operation Mincemeat."
const PLAN_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.05, 1.12, 4.9], look: [0, 1.22, -0.45], fov: 48, roll: -3 },
    { t: 2.46, pos: [-0.35, 1.1, 4.15], look: [0, 1.25, -0.45], fov: 44, roll: 1 },
  ],
  [
    { t: 2.46, pos: [0.35, 1.12, 2.75], look: [-0.38, 1.38, -0.55], fov: 37, roll: 4 },
    { t: 4.4, pos: [0.1, 1.14, 2.38], look: [-0.38, 1.4, -0.55], fov: 34, roll: 0 },
  ],
];
const MON_PLAN: Beat[] = [
  { t: -1, pose: "hips", expr: "suspicious", yaw: 0.25 },
  { t: 0.7, pose: "point", expr: "smug", yaw: 0.2, talk: true, wag: 7, dur: 0.48 },
  { t: 2.5, pose: "hold", expr: "smug", yaw: -0.05, head: -5, dur: 0.42 },
];
const CHO_PLAN: Beat[] = [
  { t: -1, pose: "hold", expr: "neutral", yaw: -0.35 },
  { t: 1.0, pose: "cheer", expr: "happy", yaw: -0.25, hop: 0.1, dur: 0.45 },
];

const ShotPlan = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(PLAN_CAM, u), t, 0.007, [[2.46, 0.015], [2.96, 0.02]], u);
  const M1 = perform(reg, "montagu", MON_PLAN, u, t, 2);
  const C1 = perform(reg, "cholmondeley", CHO_PLAN, u, t + 0.8, 4);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.46 ? [0, 1.25, -0.45] : [-0.38, 1.4, -0.55]) as V3,
    blur: u < 2.46 ? 1.4 : 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242022" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2a2830" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.58, -2.12]} title="CODENAME" target="MINCEMEAT" color="#e04238" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.08]} yaw={0.45} power={8} />
        <Phone p={[0.68, 0.84, 0.15]} yaw={-0.3} s={1.15} />
        <Briefcase p={[0.0, 0.84, 0.15]} yaw={0.1} s={0.9} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffd098" intensity={9.5} distance={7} decay={2} castShadow />
        <Shafts from={[0.9, 4.2, -1.6]} to={[-0.2, 0.2, -0.8]} w={2.5} color="#7f9cff" op={0.07} n={3} />
        <Cutout sprite={M1.sprite} p={[-0.45, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={M1.squash} tilt={M1.tilt} />
        <Cutout sprite={C1.sprite} p={[0.48, 0.04, -0.46]} h={2.05} cam={cam.pos} lit flip squash={C1.squash} tilt={-C1.tilt} hop={C1.hop} />
        <Stamp text="MINCEMEAT" p={[-0.36, 1.52, 0.36]} w={1.24} k={cl((u - 2.96) / 0.16)} roll={-0.09} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MONTAGU & CHOLMONDELEY" />
        <LowerThird title="Two MI5 Officers" slug="AN INSANE DECEPTION" u={u} at={0.2} out={4.05} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (15.34 - 32.94 s): Dress Corpse -> Major Martin ID -> Briefcase -> Deadly Lie -> Greece Map -> Huelva Map
// =====================================================================================================
const CUTS2 = [15.34, 18.44, 21.08, 24.50, 26.20, 29.08, 32.94];

// E (15.34 - 18.44 s): "They dressed a dead homeless man as a Royal Marines officer."
const PREP_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.18, 4.85], look: [0, 1.15, -0.45], fov: 48, roll: 3 },
    { t: 3.1, pos: [-0.25, 1.14, 4.05], look: [0, 1.18, -0.45], fov: 43, roll: -1 },
  ],
];
const ShotPrep = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(PREP_CAM, u), t, 0.006, [[0.04, 0.012]], u);
  const M1 = perform(reg, "montagu", [{ t: -1, pose: "hold", expr: "neutral", yaw: 0.25 }, { t: 0.7, pose: "point", expr: "suspicious", yaw: 0.35, dur: 0.5 }], u, t, 1);
  const C1 = perform(reg, "cholmondeley", [{ t: -1, pose: "hips", expr: "suspicious", yaw: -0.3 }, { t: 1.2, pose: "hold", expr: "smug", yaw: -0.2, nod: true, dur: 0.5 }], u, t + 0.5, 3);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.18, -0.45] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#24282b" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2d3438" tex="plaster" p={[0, 3, -2.3]} />
        {/* steel prep table with Royal Marines uniform drape */}
        <M g={boxG(2.3, 0.1, 0.95)} c="#5a6268" p={[0, 0.78, 0.12]} />
        <M g={boxG(0.08, 0.76, 0.08)} c="#3a4046" p={[-0.95, 0.38, 0.45]} />
        <M g={boxG(0.08, 0.76, 0.08)} c="#3a4046" p={[0.95, 0.38, 0.45]} />
        <M g={boxG(1.1, 0.16, 0.55)} c="#2d3e34" p={[-0.08, 0.91, 0.12]} />
        {/* officer cap silhouette */}
        <M g={cylG(0.18, 0.15, 0.11, 18)} c="#24303e" p={[0.62, 0.91, 0.12]} />
        <M g={boxG(0.24, 0.02, 0.14)} c="#181a1f" p={[0.62, 0.87, 0.24]} />
        <pointLight position={[0, 2.7, 1.3]} color="#b8d0ff" intensity={8.5} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.4, -0.6]} to={[0, 0.3, -0.2]} w={2.4} color="#8fb4ff" op={0.09} n={4} />
        <Cutout sprite={M1.sprite} p={[-0.58, 0.08, -0.68]} h={2.12} cam={cam.pos} shadow={false} lit squash={M1.squash} tilt={M1.tilt} />
        <Cutout sprite={C1.sprite} p={[0.58, 0.04, -0.62]} h={2.02} cam={cam.pos} lit flip squash={C1.squash} tilt={-C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="COVER IDENTITY // STAGE 01" />
        <LowerThird title="Glyndwr Michael" slug="DRESSED AS ROYAL MARINES" u={u} at={0.18} out={2.85} />
      </>
    ),
  };
};

// F (18.44 - 21.08 s): "They gave him a fake name: Major William Martin."
const ID_CAM: Key[][] = [
  [
    { t: 0, pos: [0.32, 1.18, 2.75], look: [0, 1.28, -0.3], fov: 39, roll: -3 },
    { t: 2.64, pos: [0.05, 1.15, 2.3], look: [0, 1.28, -0.22], fov: 35, roll: 1 },
  ],
];
const ShotFakeID = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ID_CAM, u), t, 0.006, [[1.28, 0.015]], u);
  const C1 = perform(reg, "cholmondeley", [{ t: -1, pose: "hold", expr: "smug", yaw: -0.1 }, { t: 0.9, pose: "point", expr: "happy", yaw: 0.08, talk: true, dur: 0.45 }], u, t, 4);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.22, -0.2] as V3,
    blur: 1.9,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242022" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2b262a" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.65, 0.84, 0.06]} yaw={0.4} power={9} />
        <DocCard kind="id" p={[0.04, 1.12, 0.42]} r={[-0.22, 0, -0.04]} w={0.76} />
        <pointLight position={[0.1, 2.2, 1.6]} color="#ffd496" intensity={10} distance={7} decay={2} />
        <Cutout sprite={C1.sprite} p={[0, 0.06, -0.68]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="FORGED IDENTITY CARD" />
        <LowerThird title="Major William Martin" slug="ROYAL MARINES — FAKE ID" u={u} at={0.18} out={2.45} />
      </>
    ),
  };
};

// G (21.08 - 24.50 s): "Then they stuffed a briefcase with fake love letters, ticket stubs,"
const CASE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.56, 2.1], look: [0.02, 0.96, 0.16], fov: 44, roll: 2 },
    { t: 3.42, pos: [0.22, 1.38, 1.72], look: [0.04, 0.98, 0.22], fov: 39, roll: -2 },
  ],
];
const ShotBriefcase = (u: number, t: number) => {
  const cam = handheld(camAt(CASE_CAM, u), t, 0.005, [[0.64, 0.012]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0.04, 0.98, 0.2] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201c1e" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#262228" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.18} />
        <DeskLamp p={[-0.78, 0.88, 0.04]} yaw={0.48} power={11} />
        <Briefcase p={[0.02, 0.89, 0.14]} yaw={0.05} s={1.25} open={ease(u / 0.9)} />
        <DocCard kind="love" p={[-0.18, 1.02 + 0.05 * Math.sin(u * 2), 0.32]} r={[-1.18, 0, -0.18]} w={0.44} />
        <DocCard kind="secret" p={[0.24, 1.00, 0.30]} r={[-1.24, 0, 0.14]} w={0.44} />
        {/* ticket stub prop */}
        <M g={boxG(0.24, 0.01, 0.12)} c="#f0d98c" p={[0.02, 0.95, 0.44]} r={[0, 0.35, 0]} />
        <pointLight position={[0.1, 2.2, 1.3]} color="#ffcf88" intensity={9} distance={6} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="WALLET LITTER // POCKET PROPS" />
        <LowerThird title="The Briefcase" slug="LOVE LETTERS & TICKET STUBS" u={u} at={0.18} out={3.15} />
      </>
    ),
  };
};

// H (24.50 - 26.20 s): "and one deadly lie."
const LIE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.25, 1.15, 2.65], look: [0, 1.4, -0.58], fov: 38, roll: -4 },
    { t: 1.7, pos: [0.08, 1.16, 2.15], look: [0, 1.42, -0.58], fov: 33, roll: 2 },
  ],
];
const ShotDeadlyLie = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(LIE_CAM, u), t, 0.008, [[0.82, 0.022]], u);
  const M1 = perform(reg, "montagu", [{ t: -1, pose: "hips", expr: "smug", yaw: 0.08 }, { t: 0.55, pose: "point", expr: "angry", yaw: 0.0, head: -6, dur: 0.35 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.4, -0.58] as V3,
    blur: 2.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1a1c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2b1e20" tex="plaster" p={[0, 3, -2.2]} />
        <pointLight position={[0, 2.3, 1.4]} color="#ff8e58" intensity={10} distance={6.5} decay={2} />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.2, -1.0]} w={2.4} color="#ff4a38" op={0.1} n={3} />
        <Cutout sprite={M1.sprite} p={[0, 0.08, -0.6]} h={2.28} cam={cam.pos} shadow={false} lit squash={M1.squash} tilt={M1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="FORGED GENERAL'S LETTER" />
        <LowerThird title="One Deadly Lie" slug="INVADE GREECE, NOT SICILY" u={u} at={0.1} out={1.55} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (32.94 - 50.63 s): Fisherman -> Spy Handoff -> Berlin War Room -> Trap Map -> Epilogue Map
// =====================================================================================================
const CUTS3 = [32.94, 34.60, 38.54, 41.06, 45.54, 50.63];

// K (32.94 - 34.60 s): "A local fisherman pulled him ashore."
const BEACH_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.1, 1.15, 4.85], look: [0.1, 1.15, -0.35], fov: 46, roll: -4 },
    { t: 1.66, pos: [-0.35, 1.12, 3.95], look: [0.12, 1.18, -0.3], fov: 42, roll: 1 },
  ],
];
const ShotFisherman = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(BEACH_CAM, u), t, 0.007, [[0.04, 0.01]], u);
  const F1 = perform(reg, "fisherman", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.25 }, { t: 0.3, pose: "point", expr: "shocked", yaw: 0.32, hop: 0.08, dur: 0.45 }], u, t, 6);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.18, -0.35] as V3,
    blur: 1.4,
    scene: (
      <>
        {/* wet sand & dawn sea horizon */}
        <M g={boxG(18, 0.1, 12)} c="#2b3844" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(18, 6, 0.3)} c="#23344a" tex="plaster" p={[0, 3, -3.2]} />
        {/* golden dawn sun glow */}
        <mesh geometry={sphG(1.1, 20)} material={coreMat("#ffbe68", 0.95)} position={[1.4, 2.2, -3.0]} userData={{ outline: false }} />
        <Briefcase p={[0.55, 0.02 + 0.03 * Math.sin(u * 5), 0.15]} yaw={-0.35} s={1.1} />
        <pointLight position={[1.2, 2.0, 0.8]} color="#ffbe78" intensity={9.5} distance={8} decay={2} />
        <Shafts from={[1.4, 2.4, -2.8]} to={[-0.2, 0.2, 0.2]} w={3.0} color="#ffd088" op={0.09} n={4} />
        <Cutout sprite={F1.sprite} p={[-0.38, 0.06, -0.45]} h={2.15} cam={cam.pos} shadow={false} lit squash={F1.squash} tilt={F1.tilt} hop={F1.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PUNTA UMBRIA // HUELVA" />
        <LowerThird title="Spanish Fisherman" slug="FOUND AT DAWN" u={u} at={0.08} out={1.5} />
      </>
    ),
  };
};

// L (34.60 - 38.54 s): "Spanish officials secretly handed copies of the letters straight to Nazi spies."
const HANDOFF_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.12, 4.75], look: [0, 1.22, -0.45], fov: 48, roll: 3 },
    { t: 1.9, pos: [-0.2, 1.14, 4.1], look: [0, 1.24, -0.45], fov: 44, roll: -1 },
  ],
  [
    { t: 1.9, pos: [0.45, 1.12, 2.8], look: [0.45, 1.32, -0.42], fov: 38, roll: -4 },
    { t: 3.94, pos: [0.22, 1.15, 2.42], look: [0.45, 1.34, -0.42], fov: 35, roll: 0 },
  ],
];
const ShotHandoff = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HANDOFF_CAM, u), t, 0.007, [[1.38, 0.014], [1.9, 0.012]], u);
  const S1 = perform(reg, "spanish", [{ t: -1, pose: "hold", expr: "suspicious", yaw: 0.35 }, { t: 0.65, pose: "point", expr: "smug", yaw: 0.45, dur: 0.45 }], u, t, 3);
  const N1 = perform(reg, "abwehr", [{ t: -1, pose: "hips", expr: "suspicious", yaw: -0.35 }, { t: 1.5, pose: "hold", expr: "happy", yaw: -0.25, nod: true, dur: 0.45 }], u, t + 0.5, 7);
  const flash = Math.exp(-Math.pow((u - 1.38) / 0.08, 2)) * 10;
  return {
    cam,
    mood: NOIR,
    focus: (u < 1.9 ? [0, 1.24, -0.45] : [0.45, 1.34, -0.42]) as V3,
    blur: u < 1.9 ? 1.4 : 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#26201f" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#302826" tex="plaster" p={[0, 3, -2.3]} />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[0, 0.84, 0.1]} yaw={0.1} power={9.5 + flash} />
        <DocCard kind="secret" p={[mix(-0.28, 0.28, ease((u - 0.6) / 0.85)), 0.89, 0.26]} r={[-1.52, 0, -0.08]} w={0.44} />
        <pointLight position={[0, 2.4, 1.5]} color="#ffd296" intensity={9 + flash * 0.5} distance={7} decay={2} castShadow />
        <Shafts from={[-1.1, 4.2, -1.5]} to={[0.2, 0.2, -0.5]} w={2.4} color="#ffaa58" op={0.07} n={3} />
        <Cutout sprite={S1.sprite} p={[-0.5, 0.06, -0.55]} h={2.12} cam={cam.pos} shadow={false} lit squash={S1.squash} tilt={S1.tilt} />
        <Cutout sprite={N1.sprite} p={[0.5, 0.06, -0.52]} h={2.16} cam={cam.pos} lit flip squash={N1.squash} tilt={-N1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ABWEHR // SECRET COPIES" />
        <LowerThird title="Straight to Nazi Spies" slug="COPIED & RETURNED" u={u} at={0.18} out={3.65} />
      </>
    ),
  };
};

// M (38.54 - 41.06 s): "The bait worked. Hitler fell for it completely."
const BERLIN_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.15, 2.85], look: [0, 1.38, -0.55], fov: 40, roll: 5 },
    { t: 2.52, pos: [0.12, 1.12, 2.35], look: [0, 1.4, -0.55], fov: 35, roll: -2 },
  ],
];
const ShotBaitWorked = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(BERLIN_CAM, u), t, 0.008, [[0.22, 0.022], [1.1, 0.015]], u);
  const G1 = perform(reg, "commander", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.1 }, { t: 0.25, pose: "point", expr: "angry", yaw: -0.05, talk: true, wag: 10, hop: 0.1, dur: 0.42 }], u, t, 8);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#242020" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#302224" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0, 2.58, -2.04]} title="BERLIN OKW HQ" target="DEFEND GREECE" color="#ff4a38" />
        <Desk p={[0, 0, 0.12]} s={1.08} />
        <Tank p={[-0.45, 0.84, 0.12]} s={0.42} yaw={0.3} />
        <Tank p={[0.45, 0.84, 0.14]} s={0.42} yaw={-0.3} />
        <pointLight position={[0, 2.5, 1.4]} color="#ffb87c" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.0]} w={2.6} color="#ff5840" op={0.09} n={3} />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.6]} h={2.26} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} hop={G1.hop} />
        <Stamp text="BAIT TAKEN" p={[0.0, 1.54, 0.36]} w={1.26} k={cl((u - 0.22) / 0.16)} roll={0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BERLIN // HIGH COMMAND" />
        <LowerThird title="The Bait Worked" slug="GERMAN HQ FOOLED" u={u} at={0.14} out={2.3} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1519 frames = 50.63 s)
// =====================================================================================================
export const MINCEMEAT_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 460 frames (0..459)
export const MincemeatPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useMincemeatSheets([EUROPE_MED]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 3 ? ShotPlan(u, t, reg) : null;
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
        <MincemeatMapFrame sh={shotMincemeatTarget(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={MINCEMEAT_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("mincemeat_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const MINCEMEAT_PART2_START = MINCEMEAT_PART1_FRAMES; // 460
export const MINCEMEAT_PART2_FRAMES = Math.round(CUTS2[6] * FPS) - MINCEMEAT_PART2_START; // 528 frames (460..987)
export const MincemeatPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useMincemeatSheets([EUROPE_MED, HUELVA]);
  const f = useCurrentFrame();
  const s = (MINCEMEAT_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : s < CUTS2[4] ? 3 : s < CUTS2[5] ? 4 : 5;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotPrep(u, t, reg)
      : i === 1 ? ShotFakeID(u, t, reg)
      : i === 2 ? ShotBriefcase(u, t)
      : i === 3 ? ShotDeadlyLie(u, t, reg)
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
        <MincemeatMapFrame sh={i === 4 ? shotMincemeatLie(u, s, CUTS2[5] - CUTS2[4]) : shotHuelvaDrop(u, s, CUTS2[6] - CUTS2[5])} id={i} />
      )}
      <Bars />
      <Captions captions={MINCEMEAT_CAPTIONS} baseFrame={MINCEMEAT_PART2_START} />
      {audio ? <Audio src={staticFile("mincemeat_narration.mp3")} startFrom={MINCEMEAT_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const MINCEMEAT_PART3_START = MINCEMEAT_PART2_START + MINCEMEAT_PART2_FRAMES; // 988
export const MINCEMEAT_PART3_FRAMES = MINCEMEAT_TOTAL_FRAMES - MINCEMEAT_PART3_START; // 531 frames (988..1518)
export const MincemeatPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useMincemeatSheets([EUROPE_MED]);
  const f = useCurrentFrame();
  const s = (MINCEMEAT_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : s < CUTS3[4] ? 3 : 4;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotFisherman(u, t, reg) : i === 1 ? ShotHandoff(u, t, reg) : i === 2 ? ShotBaitWorked(u, t, reg) : null;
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
        <MincemeatMapFrame sh={i === 3 ? shotMincemeatTrap(u, s, CUTS3[4] - CUTS3[3]) : shotMincemeatEpilogue(u, s, CUTS3[5] - CUTS3[4])} id={i} />
      )}
      <Bars />
      <Captions captions={MINCEMEAT_CAPTIONS} baseFrame={MINCEMEAT_PART3_START} />
      {audio ? <Audio src={staticFile("mincemeat_narration.mp3")} startFrom={MINCEMEAT_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
