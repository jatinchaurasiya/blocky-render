// "Berlin, November 9, 1989" — 9:16 Vertical Short (1080x1920, 52.90s) in trey-dark-toons Shorts style.
//   Part 1 (0.00 - 19.96 s): Live TV Hook -> Divided Berlin 9:16 Map -> Politburo Memo -> Handoff to Schabowski
//   Part 2 (19.96 - 38.54 s): 6:53 PM Press Room -> "Immediately" Stamp -> East Berlin TVs -> Wall Surge 9:16 Map
//   Part 3 (38.54 - 52.90 s): Bornholmer Guard Post -> 11:30 PM "Open the Gate" -> Barrier Lifts -> Epilogue
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR, Window } from "../gulf/Dark";
import { Stamp, WallFlag } from "../gulf/Film";
import { Desk, Phone, TV } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { BERLIN, BerlinMapFrame, cl, ease, mix, mixV, shotBerlinDivide, shotBerlinEpilogue, shotBerlinSurge, useBerlinSheets } from "./BerlinMap";
import { BERLIN_CAPTIONS, BERLIN_TOTAL_FRAMES } from "./berlinWords";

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
// Placed cleanly below the word-by-word caption band (captions occupy y ~1260..1385) and above bottom Reels UI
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

// ------------------------------------------------------------------ cast & custom textures
const CAST: Record<string, Record<string, unknown>> = {
  official1: { hair: "sides", hairColor: "#9a9590", glasses: true, outfit: { type: "suit", color: "#3d3b44", accent: "#a82424" } },
  official2: { hair: "side", hairColor: "#5a4638", facial: "walrus", outfit: { type: "suit", color: "#2d3848", accent: "#8c8276", db: true }, prop: "paper" },
  schabowski: { hair: "sides", hairColor: "#b8b2a8", glasses: true, outfit: { type: "suit", color: "#343642", accent: "#8f2222", db: true } },
  reporter: { hair: "short", hairColor: "#3a281d", facial: "moustache", outfit: { type: "suit", color: "#4e443b", accent: "#d9a441" } },
  jaeger: { hair: "short", hairColor: "#56483d", hat: "cap", facial: "moustache", outfit: { type: "uniform", color: "#4b523e", accent: "#c8322c", medals: true } },
  cit1: { hair: "curly", hairColor: "#6e472b", outfit: { type: "hoodie", color: "#2d5575", accent: "#e8d8b8" } },
  cit2: { hair: "long", hairColor: "#261c18", outfit: { type: "hoodie", color: "#7a3044", accent: "#f2e6cf" } },
  cit3: { hair: "bun", hairColor: "#c8964a", outfit: { type: "suit", color: "#52463a", accent: "#d9a441" } },
};

const gdrTex = () =>
  canvasTex("flagGDR", 760, 400, (g, w, h) => {
    g.fillStyle = "#18161a"; g.fillRect(0, 0, w, h / 3);
    g.fillStyle = "#b82020"; g.fillRect(0, h / 3, w, h / 3);
    g.fillStyle = "#e0b02c"; g.fillRect(0, (2 * h) / 3, w, h / 3);
    g.strokeStyle = "#e0b02c"; g.lineWidth = 10;
    g.beginPath(); g.arc(w / 2, h / 2, 54, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#b82020"; g.beginPath(); g.arc(w / 2, h / 2, 42, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#f2cf58"; g.lineWidth = 6;
    g.beginPath(); g.moveTo(w / 2 - 18, h / 2 + 20); g.lineTo(w / 2, h / 2 - 22); g.lineTo(w / 2 + 18, h / 2 + 20); g.stroke();
  });

const barrierTex = () =>
  canvasTex("barrierGate", 512, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#e8e2d4" : "#c82420";
      g.fillRect((i * w) / 8, 0, w / 8 + 1, h);
    }
  });

const Mic: React.FC<{ p: V3; yaw?: number }> = ({ p, yaw = 0 }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <M g={cylG(0.055, 0.065, 0.02, 16)} c="#1e1c22" p={[0, 0.01, 0]} />
    <M g={cylG(0.01, 0.01, 0.22, 10)} c="#2c2a32" p={[0, 0.12, 0]} />
    <M g={cylG(0.01, 0.01, 0.16, 10)} c="#2c2a32" p={[0, 0.25, 0.05]} r={[0.65, 0, 0]} />
    <M g={sphG(0.028, 12)} c="#8a8e96" p={[0, 0.31, 0.1]} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 19.96 s): Hook -> Divided Berlin 9:16 Map -> Politburo Memo -> Hand-off
// =====================================================================================================
const CUTS1 = [0, 4.14, 10.06, 15.32, 19.96];

// A (0.00 - 4.14 s): Immediate Hook — "One wrong sentence on live TV accidentally tore down the Berlin Wall."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.4, 1.15, 2.75], look: [0, 1.38, -0.65], fov: 40, roll: 5 },
    { t: 1.76, pos: [0.1, 1.1, 2.3], look: [0, 1.4, -0.65], fov: 35, roll: -2 },
  ],
  [
    { t: 1.76, pos: [-0.6, 1.1, 5.2], look: [0, 1.15, -0.3], fov: 48, roll: -4 },
    { t: 4.14, pos: [0.25, 1.3, 4.3], look: [0, 1.2, -0.3], fov: 43, roll: 2 },
  ],
];
const HOOK_SCHAB: Beat[] = [
  { t: -1, pose: "point", expr: "shocked", yaw: 0.1, talk: true, wag: 10 },
  { t: 0.7, pose: "spread", expr: "angry", yaw: -0.15, talk: true, head: -6, dur: 0.45 },
];
const HOOK_C1: Beat[] = [
  { t: -1, pose: "point", expr: "shocked", yaw: 0.2 },
  { t: 1.9, pose: "cheer", expr: "happy", yaw: 0.1, wag: 12, hop: 0.2, stomp: 0.05, dur: 0.4 },
];
const HOOK_C2: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: -0.2 },
  { t: 2.1, pose: "cheer", expr: "happy", yaw: -0.1, wag: 11, hop: 0.18, dur: 0.4 },
];

const ShotHookTV = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.008, [[0.05, 0.012], [1.76, 0.018], [3.32, 0.014]], u);
  const A = perform(reg, "schabowski", HOOK_SCHAB, u, t, 3);
  const C1 = perform(reg, "cit1", HOOK_C1, u, t + 1, 6);
  const C2 = perform(reg, "cit2", HOOK_C2, u, t + 2, 7);
  const part2 = u >= 1.76;
  const gateAng = part2 ? ease((u - 2.3) / 0.9) * 1.25 : 0;
  return {
    cam,
    mood: NOIR,
    focus: (part2 ? [0, 1.35, -0.3] : [0, 1.45, -0.65]) as V3,
    blur: part2 ? 1.4 : 2.1,
    scene: !part2 ? (
      <>
        <M g={boxG(14, 0.1, 10)} c="#3c2f2a" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#44383a" tex="plaster" p={[0, 3, -2.2]} />
        <WallFlag tex={gdrTex()} p={[0, 2.35, -2.04]} />
        <pointLight position={[0, 3.2, 1.5]} color="#ffe0b0" intensity={18} distance={7} decay={2} castShadow />
        <pointLight position={[-0.8, 1.8, 0.9]} color="#ff3828" intensity={6} distance={4} decay={2} />
        <Shafts from={[0, 5.2, -1.35]} to={[0, 0.1, -1.35]} w={2.6} color="#ffd098" op={0.1} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.1, -0.7]} h={2.2} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <M g={boxG(3.4, 0.72, 0.7)} c="#4f3524" tex="wood" p={[0, 0.36, -0.05]} />
        <M g={boxG(3.6, 0.07, 0.85)} c="#62422d" tex="wood" p={[0, 0.75, -0.05]} />
        <M g={boxG(0.48, 0.18, 0.12)} c="#b8221e" e="#ff382e" ei={1.15} p={[0, 2.35, -1.95]} />
        <Mic p={[-0.25, 0.79, 0.15]} yaw={0.1} />
        <Mic p={[0.25, 0.79, 0.15]} yaw={-0.1} />
      </>
    ) : (
      <>
        <M g={boxG(18, 0.1, 14)} c="#424046" tex="stone" p={[0, -0.05, 0]} />
        {[-2.4, -1.1, 1.3, 2.6].map((x, idx) => (
          <M key={idx} g={boxG(1.15, 2.3, 0.45)} c={idx % 2 ? "#6e6b66" : "#5e5c58"} tex="stone" p={[x, 1.15, -1.4]} />
        ))}
        <M g={boxG(0.32, 0.95, 0.32)} c="#3a3c42" p={[1.1, 0.48, 0.25]} />
        <group position={[1.1, 0.88, 0.25]} rotation={[0, 0, -gateAng]}>
          <mesh position={[-1.25, 0, 0]} castShadow userData={{ outline: false }}>
            <boxGeometry args={[2.5, 0.14, 0.14]} />
            <meshLambertMaterial map={barrierTex()} />
          </mesh>
        </group>
        <pointLight position={[-1.2, 3.4, 1.8]} color="#ffd58a" intensity={18} distance={8} decay={2} castShadow />
        <pointLight position={[1.4, 3.0, 1.6]} color="#ff4a38" intensity={9} distance={6} decay={2} />
        <Shafts from={[-0.8, 5.0, -1.15]} to={[-0.6, 0.1, -1.05]} w={3.2} color="#ffd080" op={0.11} n={3} />
        <Cutout sprite={C1.sprite} p={[-0.55, 0, 0.2]} h={1.95} cam={cam.pos} lit squash={C1.squash} tilt={C1.tilt} hop={C1.hop} />
        <Cutout sprite={C2.sprite} p={[0.55, 0, 0.1]} h={1.9} cam={cam.pos} lit flip squash={C2.squash} tilt={-C2.tilt} hop={C2.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="9 NOV 1989 // BERLIN" />
        <LowerThird title="One wrong sentence" slug="TORE DOWN THE BERLIN WALL" u={u} at={0.15} out={3.9} />
      </>
    ),
  };
};

// C (10.06 - 15.32 s): Politburo closed room
const MEMO_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.1, 1.08, 5.6], look: [0, 1.15, -0.5], fov: 48, roll: 4 },
    { t: 3.24, pos: [-0.2, 1.06, 5.0], look: [0, 1.18, -0.5], fov: 45, roll: 1 },
  ],
  [
    { t: 3.24, pos: [1.35, 1.08, 3.35], look: [-0.15, 1.24, -0.5], fov: 40, roll: -5 },
    { t: 5.26, pos: [1.05, 1.12, 2.95], look: [-0.1, 1.28, -0.5], fov: 37, roll: -2 },
  ],
];
const MEMO_O1: Beat[] = [
  { t: -1, pose: "hold", expr: "suspicious", yaw: 0.35 },
  { t: 0.5, pose: "point", expr: "suspicious", yaw: 0.45, talk: true, wag: 8, lean: -0.05, dur: 0.55 },
  { t: 3.2, pose: "hips", expr: "smug", yaw: 0.35, nod: true, dur: 0.5 },
];
const MEMO_O2: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: -0.4 },
  { t: 0.9, pose: "hold", expr: "suspicious", yaw: -0.5, talk: true, wag: 6, dur: 0.55 },
  { t: 3.4, pose: "point", expr: "smug", yaw: -0.3, lean: -0.06, stomp: 0.03, dur: 0.45 },
];

const ShotMemoRoom = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(MEMO_CAM, u), t, 0.006, [[4.58, 0.015]], u);
  const A = perform(reg, "official1", MEMO_O1, u, t, 1, [4.58]);
  const B = perform(reg, "official2", MEMO_O2, u, t + 1, 2, [4.58]);
  return {
    cam,
    mood: NOIR,
    focus: (u < 3.24 ? [0, 1.25, -0.4] : [-0.15, 1.28, -0.5]) as V3,
    blur: u < 3.24 ? 1.4 : 2.1,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#5a402c" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(12, 5, 0.2)} c="#756854" tex="plaster" p={[0, 2.5, -1.7]} />
        <M g={boxG(0.2, 5, 8)} c="#685c4a" tex="plaster" p={[3.3, 2.5, 0]} />
        <WallFlag tex={gdrTex()} p={[0, 2.35, -1.56]} />
        <group position={[3.18, 2.1, -0.35]} rotation={[0, -Math.PI / 2, 0]}>
          <Window p={[0, 0, 0]} />
        </group>
        <pointLight position={[2.6, 2.2, -0.35]} color="#6f8cff" intensity={5.5} distance={7} decay={2} />
        <Shafts from={[3.1, 2.4, -0.6]} to={[0.5, 0.0, -1.2]} w={1.6} op={0.14} n={3} />
        <Desk p={[0, 0, 0.1]} s={1.1} />
        {[[-0.25, 0.2, 0.15], [0.1, 0.28, -0.2], [-0.08, 0.35, 0.06]].map(([x, z, r], i) => (
          <M key={i} g={boxG(0.32, 0.015, 0.42)} c="#efe6cf" p={[x, 0.87 + i * 0.016, z]} r={[0, r, 0]} />
        ))}
        <DeskLamp p={[-0.72, 0.86, 0.05]} yaw={0.4} power={8} />
        <pointLight position={[-0.7, 1.5, 1.3]} color="#ffc890" intensity={4.5} distance={5} decay={2} />
        <pointLight position={[0.8, 1.5, 1.3]} color="#9fb4ff" intensity={3.8} distance={5} decay={2} />
        <Cutout sprite={A.sprite} p={[-0.65, 0.12, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Cutout sprite={B.sprite} p={[0.72, 0.12, -0.65]} h={2.2} cam={cam.pos} shadow={false} lit flip squash={B.squash} tilt={-B.tilt} />
        <Stamp text="NOV 10" p={[0.18, 1.36, 0.42]} w={0.72} k={(u - 4.58) / 0.18} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 02 // EAST BERLIN" />
        <LowerThird title="Behind closed doors" slug="TRAVEL MEMO -- EFFECTIVE MORNING" u={u} at={0.2} out={4.8} />
      </>
    ),
  };
};

// D (15.32 - 19.96 s): Handed to Schabowski minutes before live TV
const HAND_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.8, 1.0, 4.9], look: [0.05, 1.18, 0], fov: 46, roll: 4 },
    { t: 2.3, pos: [-0.25, 1.02, 4.2], look: [-0.15, 1.24, 0], fov: 42, roll: 1 },
  ],
  [
    { t: 2.3, pos: [-0.1, 0.92, 2.75], look: [-0.42, 1.4, 0], fov: 38, roll: -5 },
    { t: 4.64, pos: [-0.32, 0.98, 2.35], look: [-0.42, 1.42, 0], fov: 35, roll: -2 },
  ],
];
const SCHAB_C: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: 0.2 },
  { t: 0.45, pose: "hold", expr: "suspicious", yaw: 0.45, head: -5, dur: 0.5 },
  { t: 2.2, pose: "hold", expr: "dazed", yaw: -0.25, head: 6, dur: 0.55 },
  { t: 3.4, pose: "spread", expr: "suspicious", yaw: 0.1, head: -7, dur: 0.55 },
];
const ENVOY_C: Beat[] = [
  { t: -1, pose: "hold", expr: "angry", yaw: 0.5 },
  { t: 0.3, pose: "point", expr: "suspicious", yaw: 0.6, talk: true, wag: 8, lean: -0.08, dur: 0.5 },
  { t: 1.5, pose: "idle", expr: "weary", yaw: 0.4, dur: 0.5 },
];

const ShotHandOff = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HAND_CAM, u), t, 0.006);
  const A = perform(reg, "schabowski", SCHAB_C, u, t, 3);
  const B = perform(reg, "official2", ENVOY_C, u, t + 1, 4);
  const walk = ease((u - 1.5) / 0.8);
  const ex = mix(2.2, 0.65, walk);
  const step = walk > 0 && walk < 1 ? 0.05 * Math.abs(Math.sin(u * Math.PI * 4.5)) : 0;
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.3 ? [0, 1.35, 0] : [-0.42, 1.42, 0]) as V3,
    blur: u < 2.3 ? 1.4 : 2.3,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#423632" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#584c46" tex="plaster" p={[0, 3, -2.0]} />
        <pointLight position={[-0.6, 3.2, 1.6]} color="#ffd49c" intensity={18} distance={7} decay={2} castShadow />
        <pointLight position={[1.1, 2.4, 1.5]} color="#8ea8ff" intensity={7} distance={6} decay={2} />
        <Shafts from={[-0.4, 5.2, -0.8]} to={[-0.4, 0.1, -1.0]} w={2.4} color="#ffc98a" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[-0.42, 0, 0]} h={2.0} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} />
        {u >= 1.4 && u < 2.55 ? <Cutout sprite={B.sprite} p={[ex, 0, 0.35]} h={1.95} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop + step} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 02 // 18:50 CET" />
        <LowerThird title={"G\u00FCnter Schabowski"} slug="NO BRIEFING -- MINUTES BEFORE AIR" u={u} at={0.2} out={4.4} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (19.96 - 38.54 s): 6:53 PM Press Conf -> Fumble Stamp -> East Berlin TVs -> Surge 9:16 Map
// =====================================================================================================
const CUTS2 = [19.96, 23.84, 29.14, 32.96, 38.54];

// E (19.96 - 23.84 s): Press room + reporter shouts
const PRESS_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.6, 1.05, 4.9], look: [0.1, 1.25, -0.6], fov: 46, roll: 3 },
    { t: 1.48, pos: [-0.1, 1.08, 4.2], look: [0.1, 1.28, -0.6], fov: 43, roll: 0 },
  ],
  [
    { t: 1.48, pos: [-0.35, 0.96, 3.25], look: [0.75, 1.15, 0.65], fov: 42, roll: -5 },
    { t: 3.88, pos: [-0.1, 1.0, 2.9], look: [0.75, 1.18, 0.65], fov: 38, roll: -2 },
  ],
];
const SCHAB_D: Beat[] = [
  { t: -1, pose: "hold", expr: "neutral", yaw: 0 },
  { t: 0.35, pose: "point", expr: "neutral", yaw: 0.15, talk: true, wag: 6, dur: 0.5 },
  { t: 1.6, pose: "idle", expr: "suspicious", yaw: -0.4, head: 5, dur: 0.45 },
];
const REP_D: Beat[] = [
  { t: -1, pose: "idle", expr: "neutral", yaw: 0.45 },
  { t: 1.55, pose: "point", expr: "angry", yaw: 0.55, talk: true, wag: 10, lean: -0.09, hop: 0.12, dur: 0.45 },
];

const ShotPressConf = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(PRESS_CAM, u), t, 0.006);
  const A = perform(reg, "schabowski", SCHAB_D, u, t, 3);
  const R = perform(reg, "reporter", REP_D, u, t + 1, 5);
  return {
    cam,
    mood: NOIR,
    focus: (u < 1.48 ? [0, 1.4, -0.6] : [0.78, 1.25, 0.8]) as V3,
    blur: u < 1.48 ? 1.4 : 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#3c2f2a" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#44383a" tex="plaster" p={[0, 3, -2.2]} />
        <WallFlag tex={gdrTex()} p={[0, 2.35, -2.04]} />
        <pointLight position={[0, 3.4, 1.4]} color="#ffe0b0" intensity={18} distance={7} decay={2} castShadow />
        <pointLight position={[1.8, 2.5, 2.2]} color="#92aeff" intensity={10} distance={6} decay={2} />
        <Shafts from={[0, 5.2, -1.35]} to={[0, 0.1, -1.35]} w={3.0} color="#ffd098" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.1, -0.7]} h={2.2} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <M g={boxG(3.4, 0.72, 0.7)} c="#4f3524" tex="wood" p={[0, 0.36, -0.05]} />
        <M g={boxG(3.6, 0.07, 0.85)} c="#62422d" tex="wood" p={[0, 0.75, -0.05]} />
        <Mic p={[-0.28, 0.79, 0.15]} yaw={0.1} />
        <Mic p={[0.25, 0.79, 0.15]} yaw={-0.1} />
        <M g={boxG(0.48, 0.18, 0.12)} c="#b8221e" e="#ff382e" ei={1.1} p={[-1.0, 2.3, -2.05]} />
        <Cutout sprite={R.sprite} p={[0.78, 0, 0.82]} h={1.85} cam={cam.pos} lit flip squash={R.squash} tilt={-R.tilt} hop={R.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // 18:53 CET" />
        <LowerThird title="Live press conference" slug="WHEN DOES IT TAKE EFFECT?" u={u} at={0.18} out={3.7} />
      </>
    ),
  };
};

// F (23.84 - 29.14 s): "Schabowski shuffled his notes, shrugged, and guessed: 'As far as I know — immediately, without delay.'"
const FUMBLE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.45, 0.98, 3.45], look: [0, 1.38, -0.65], fov: 40, roll: 4 },
    { t: 2.12, pos: [-0.15, 1.02, 3.0], look: [0, 1.4, -0.65], fov: 38, roll: 1 },
  ],
  [
    { t: 2.12, pos: [0.4, 0.92, 2.75], look: [-0.04, 1.4, -0.65], fov: 36, roll: -5 },
    { t: 5.3, pos: [0.18, 0.96, 2.45], look: [-0.04, 1.42, -0.65], fov: 34, roll: -2 },
  ],
];
const SCHAB_E: Beat[] = [
  { t: -1, pose: "hold", expr: "dazed", yaw: -0.35, head: -5 },
  { t: 0.45, pose: "hold", expr: "suspicious", yaw: 0.45, head: 5, dur: 0.45 },
  { t: 1.4, pose: "spread", expr: "smug", yaw: 0, head: -7, dur: 0.5 },
  { t: 2.3, pose: "point", expr: "neutral", yaw: 0.15, talk: true, wag: 8, nod: true, dur: 0.5 },
  { t: 3.9, pose: "hips", expr: "smug", yaw: 0.05, talk: true, head: -4, dur: 0.5 },
];

const ShotFumble = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(FUMBLE_CAM, u), t, 0.006, [[4.04, 0.015]], u);
  const A = perform(reg, "schabowski", SCHAB_E, u, t, 3, [4.04]);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.45, -0.65] as V3,
    blur: 2.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#3c2f2a" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#44383a" tex="plaster" p={[0, 3, -2.2]} />
        <WallFlag tex={gdrTex()} p={[0, 2.35, -2.04]} />
        <pointLight position={[0, 3.3, 1.6]} color="#ffe0b0" intensity={18} distance={7} decay={2} castShadow />
        <Shafts from={[0, 5.2, -1.35]} to={[0, 0.1, -1.35]} w={2.6} color="#ffd098" op={0.1} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.1, -0.7]} h={2.2} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <M g={boxG(3.4, 0.72, 0.7)} c="#4f3524" tex="wood" p={[0, 0.36, -0.05]} />
        <M g={boxG(3.6, 0.07, 0.85)} c="#62422d" tex="wood" p={[0, 0.75, -0.05]} />
        {[[-0.42, 0.12, 0.25], [0.4, 0.15, -0.35]].map(([x, z, r], i) => (
          <M key={i} g={boxG(0.3, 0.015, 0.38)} c="#efe6cf" p={[x, 0.8, z]} r={[0, r, 0]} />
        ))}
        <Mic p={[-0.28, 0.79, 0.15]} yaw={0.1} />
        <Mic p={[0.25, 0.79, 0.15]} yaw={-0.1} />
        <pointLight position={[0.75, 1.85, 0.9]} color="#ff4030" intensity={u > 4.0 ? 7 : 0} distance={4} decay={2} />
        <Stamp text="IMMEDIATELY" p={[-0.12, 1.38, 0.45]} w={0.78} k={(u - 4.04) / 0.18} yaw={0.12} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // LIVE BROADCAST" />
        <LowerThird title={"\u201CImmediately, without delay\u201D"} slug={"SOFORT, UNVERZ\u00DCGLICH"} u={u} at={2.1} out={5.1} />
      </>
    ),
  };
};

// G (29.14 - 32.96 s): West German television echoes across East Berlin
const TV_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.8, 0.98, 4.1], look: [0.05, 1.05, -0.3], fov: 48, roll: 4 },
    { t: 1.86, pos: [-0.95, 1.02, 3.6], look: [0.1, 1.1, -0.3], fov: 45, roll: 1 },
  ],
  [
    { t: 1.86, pos: [0.45, 0.98, 3.05], look: [0.45, 1.25, -0.6], fov: 40, roll: -5 },
    { t: 3.82, pos: [0.22, 1.02, 2.7], look: [0.45, 1.28, -0.6], fov: 37, roll: -2 },
  ],
];
const CIT1_F: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: -0.35 },
  { t: 0.55, pose: "hold", expr: "shocked", yaw: -0.5, hop: 0.14, dur: 0.4 },
  { t: 1.9, pose: "point", expr: "stare", yaw: -0.55, talk: true, wag: 9, dur: 0.45 },
];
const CIT2_F: Beat[] = [
  { t: -1, pose: "hips", expr: "neutral", yaw: -0.3 },
  { t: 0.85, pose: "spread", expr: "shocked", yaw: -0.5, hop: 0.12, dur: 0.45 },
  { t: 2.2, pose: "cheer", expr: "happy", yaw: -0.4, wag: 11, dur: 0.45 },
];

const ShotLivingRoom = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(TV_CAM, u), t, 0.006);
  const A = perform(reg, "cit1", CIT1_F, u, t, 6);
  const B = perform(reg, "cit2", CIT2_F, u, t + 1, 7);
  const flicker = 0.8 + 0.2 * Math.sin(u * 20);
  return {
    cam,
    mood: NOIR,
    focus: (u < 1.86 ? [-0.85, 0.95, 0.45] : [0.45, 1.28, -0.6]) as V3,
    blur: u < 1.86 ? 1.6 : 2.1,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#4a382c" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(12, 5, 0.2)} c="#4e524a" tex="plaster" p={[0, 2.5, -1.8]} />
        <M g={boxG(0.2, 5, 8)} c="#454840" tex="plaster" p={[-3.2, 2.5, 0]} />
        <group position={[-3.08, 2.0, -0.3]} rotation={[0, Math.PI / 2, 0]}>
          <Window p={[0, 0, 0]} />
        </group>
        <pointLight position={[-2.5, 2.0, -0.3]} color="#6f8cff" intensity={4.5} distance={6} decay={2} />
        <TV p={[-0.95, 0, 0.45]} yaw={2.4} screen="#72b4e8" />
        <pointLight position={[-0.65, 1.1, 0.15]} color="#78c0ff" intensity={6 * flicker} distance={4.5} decay={2} />
        <pointLight position={[0.55, 1.7, 1.2]} color="#ffd49a" intensity={5.5} distance={5} decay={2} />
        <Cutout sprite={A.sprite} p={[0.05, 0, -0.55]} h={1.95} cam={cam.pos} lit flip squash={A.squash} tilt={-A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={[0.98, 0, -0.75]} h={1.9} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // WEST TV SIGNAL" />
        <LowerThird title="Word spreads fast" slug="TAGESSCHAU -- ACROSS EAST BERLIN" u={u} at={0.18} out={3.6} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (38.54 - 52.90 s): Bornholmer Guard Post -> 11:30 PM "Open the Gate" -> Wall Falls -> Epilogue
// =====================================================================================================
const CUTS3 = [38.54, 41.92, 46.88, 49.52, 52.90];
const PH_G: V3 = [0.65, 0.86, 0.15];
const rings = (u: number, on: [number, number][]) => on.reduce((a, [s, e]) => Math.max(a, cl((u - s) * 8) * cl((e - u) * 8)), 0);

// I (38.54 - 41.92 s): "Commander Harald Jäger called headquarters for orders. Nobody answered."
const GUARD_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.8, 1.1, 6.2], look: [-0.3, 1.05, -0.25], fov: 50, roll: 3 },
    { t: 2.04, pos: [-0.85, 1.06, 5.4], look: [-0.15, 1.1, -0.25], fov: 46, roll: 1 },
  ],
  [
    { t: 2.04, pos: [1.65, 1.0, 2.5], look: [0.1, 1.25, -0.35], fov: 39, roll: -5 },
    { t: 3.38, pos: [1.25, 1.04, 2.45], look: [-0.08, 1.32, -0.5], fov: 36, roll: -2 },
  ],
];
const JAEGER_H: Beat[] = [
  { t: -1, pose: "hips", expr: "suspicious", yaw: -0.3 },
  { t: 0.45, pose: "hold", expr: "shocked", yaw: -0.5, head: -5, dur: 0.45 },
  { t: 1.5, pose: "point", expr: "angry", yaw: -0.4, talk: true, wag: 9, stomp: 0.03, dur: 0.45 },
  { t: 2.35, pose: "facepalm", expr: "weary", yaw: 0.65, pitch: 0.4, head: 6, dur: 0.5 },
];
const CROWD_B1: Beat[] = [
  { t: -1, pose: "point", expr: "angry", yaw: 0.55 },
  { t: 0.35, pose: "cheer", expr: "angry", yaw: 0.6, talk: true, wag: 11, stomp: 0.04, hop: 0.14 },
];
const CROWD_B2: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.5 },
  { t: 0.7, pose: "cheer", expr: "angry", yaw: 0.55, wag: 10, hop: 0.15, stomp: 0.04 },
];

const ShotGuardPost = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(GUARD_CAM, u), t, 0.007);
  const J = perform(reg, "jaeger", JAEGER_H, u, t, 2);
  const C1 = perform(reg, "cit1", CROWD_B1, u, t + 1, 6);
  const C2 = perform(reg, "cit2", CROWD_B2, u, t + 2, 7);
  const ring = rings(u, [[0.8, 1.8], [2.1, 3.2]]);
  const focus: V3 = u < 2.04 ? [-0.3, 1.2, -0.2] : mixV([PH_G[0], PH_G[1] + 0.1, PH_G[2]], [-0.15, 1.45, -0.65], ease((u - 2.1) / 0.7));
  return {
    cam,
    mood: WAR,
    focus,
    blur: u < 2.04 ? 1.4 : 2.3,
    scene: (
      <>
        <M g={boxG(16, 0.1, 12)} c="#3a383c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(16, 6, 0.3)} c="#42444a" tex="plaster" p={[0, 3, -2.5]} />
        <M g={boxG(1.3, 2.3, 1.1)} c="#5a5c62" tex="stone" p={[2.2, 1.15, -1.0]} />
        <M g={boxG(0.35, 1.0, 0.35)} c="#3a3c42" p={[0.9, 0.5, 0.55]} />
        <mesh position={[-0.65, 0.92, 0.55]} castShadow userData={{ outline: false }}>
          <boxGeometry args={[3.2, 0.14, 0.14]} />
          <meshLambertMaterial map={barrierTex()} />
        </mesh>
        <Desk p={[0.1, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.6, 0.86, 0.05]} yaw={0.4} power={7} />
        <group position={PH_G} rotation={[0, -0.35, ring * 0.08 * Math.sin(u * 40)]}>
          <Phone p={[0, ring * 0.015 * Math.abs(Math.sin(u * 20)), 0]} s={1.2} />
        </group>
        <pointLight position={[PH_G[0], PH_G[1] + 0.35, PH_G[2] + 0.1]} color="#ff3524" intensity={ring * (1.6 + 1.2 * Math.sin(u * Math.PI * 4))} distance={2.5} decay={2} />
        <pointLight position={[-0.2, 2.9, 1.2]} color="#ffc888" intensity={12} distance={7} decay={2} castShadow />
        <pointLight position={[-2.0, 2.2, 1.8]} color="#7f96ff" intensity={8} distance={6} decay={2} />
        <Shafts from={[-0.2, 4.8, -0.4]} to={[-0.2, 0.1, -0.4]} w={2.8} color="#ffb868" op={0.09} n={3} />
        <Cutout sprite={J.sprite} p={[-0.15, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={J.squash} tilt={J.tilt} hop={J.hop} />
        <Cutout sprite={C1.sprite} p={[-1.5, 0, 0.8]} h={1.9} cam={cam.pos} lit squash={C1.squash} tilt={C1.tilt} hop={C1.hop} />
        <Cutout sprite={C2.sprite} p={[-2.15, 0, 1.05]} h={1.85} cam={cam.pos} lit squash={C2.squash} tilt={C2.tilt} hop={C2.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 05 // BORNHOLMER STRASSE" />
        <LowerThird title={"Harald J\u00E4ger"} slug="COMMANDER -- NO ORDERS FROM ABOVE" u={u} at={0.18} out={3.2} />
      </>
    ),
  };
};

// J (41.92 - 46.88 s): "At 11:30 PM, cornered by the crowd, Jäger gave one order: 'Open the gate!'"
const ORDER_CAM: Key[][] = [
  [
    { t: 0, pos: [1.35, 0.98, 3.6], look: [0, 1.22, -0.5], fov: 40, roll: -5 },
    { t: 2.72, pos: [0.95, 1.02, 3.1], look: [0, 1.26, -0.55], fov: 37, roll: -2 },
  ],
  [
    { t: 2.72, pos: [-1.0, 0.98, 3.2], look: [-0.04, 1.24, -0.55], fov: 36, roll: 5 },
    { t: 4.96, pos: [-0.75, 1.02, 2.85], look: [-0.04, 1.28, -0.55], fov: 34, roll: 2 },
  ],
];
const JAEGER_I: Beat[] = [
  { t: -1, pose: "facepalm", expr: "weary", yaw: 0.2, pitch: 0.35 },
  { t: 1.0, pose: "hips", expr: "angry", yaw: 0.4, head: 4, dur: 0.45 },
  { t: 2.5, pose: "point", expr: "angry", yaw: 0.55, talk: true, wag: 11, lean: -0.09, stomp: 0.04, dur: 0.4 },
  { t: 3.9, pose: "cheer", expr: "angry", yaw: 0.3, talk: true, hop: 0.1, dur: 0.45 },
];

const ShotOrderGate = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ORDER_CAM, u), t, 0.006, [[4.08, 0.016]], u);
  const J = perform(reg, "jaeger", JAEGER_I, u, t, 2, [4.08]);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.48, -0.55] as V3,
    blur: 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#3a383c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#42444a" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.68, 0.86, 0.05]} yaw={0.4} power={8} />
        <Phone p={[0.7, 0.86, 0.15]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.2, 2.8, 1.4]} color="#ffc888" intensity={12} distance={7} decay={2} castShadow />
        <pointLight position={[-1.4, 2.0, 1.2]} color="#ff4030" intensity={u > 4.0 ? 8 : 2.5} distance={4.5} decay={2} />
        <Shafts from={[0, 4.8, -0.5]} to={[0, 0.1, -0.5]} w={2.6} color="#ffb868" op={0.09} n={3} />
        <Cutout sprite={J.sprite} p={[0, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={J.squash} tilt={J.tilt} hop={J.hop} />
        <Stamp text="OPEN THE GATE" p={[-0.14, 1.36, 0.45]} w={0.82} k={(u - 4.08) / 0.18} yaw={0.14} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 06 // 23:30 CET" />
        <LowerThird title="11:30 PM" slug="JAEGER ORDERS THE GATE OPEN" u={u} at={0.15} out={4.7} />
      </>
    ),
  };
};

// K (46.88 - 49.52 s): "The barrier lifted. One unbriefed sentence ended..."
const WALL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.6, 1.0, 5.8], look: [0, 1.2, -0.3], fov: 48, roll: -4 },
    { t: 1.35, pos: [0.25, 1.15, 4.9], look: [0, 1.25, -0.3], fov: 45, roll: -1 },
  ],
  [
    { t: 1.35, pos: [0.45, 1.5, 4.8], look: [-0.1, 1.4, -0.35], fov: 44, roll: 2 },
    { t: 2.64, pos: [0.85, 2.75, 5.9], look: [-0.1, 1.3, -0.4], fov: 42, roll: 0 },
  ],
];
const C_CHEER = (delay: number): Beat[] => [
  { t: -1, pose: "point", expr: "shocked", yaw: 0.2 },
  { t: delay, pose: "cheer", expr: "happy", yaw: 0.1, wag: 12, hop: 0.22, stomp: 0.06, dur: 0.4 },
];

const ShotWallFall = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(WALL_CAM, u), t, 0.007, [[0.1, 0.014]], u);
  const A = perform(reg, "cit1", C_CHEER(0.25), u, t, 6);
  const B = perform(reg, "cit2", C_CHEER(0.45), u, t + 1, 7);
  const C = perform(reg, "cit3", C_CHEER(0.6), u, t + 2, 8);
  const gateAng = ease(u / 0.65) * 1.32;
  const surge = ease((u - 0.35) / 1.6);
  return {
    cam,
    mood: NOIR,
    focus: (u < 1.35 ? [0, 1.3, 0.2] : [0, 1.3, -0.4]) as V3,
    blur: u < 1.35 ? 1.4 : 1.1,
    scene: (
      <>
        <M g={boxG(18, 0.1, 14)} c="#424046" tex="stone" p={[0, -0.05, 0]} />
        {[-2.8, -1.5, 1.7, 3.0].map((x, idx) => (
          <M key={idx} g={boxG(1.2, 2.35, 0.45)} c={idx % 2 ? "#6e6b66" : "#5e5c58"} tex="stone" p={[x, 1.18, -1.4]} />
        ))}
        <M g={boxG(0.35, 1.0, 0.35)} c="#3a3c42" p={[1.2, 0.5, 0.2]} />
        <group position={[1.2, 0.92, 0.2]} rotation={[0, 0, -gateAng]}>
          <mesh position={[-1.4, 0, 0]} castShadow userData={{ outline: false }}>
            <boxGeometry args={[2.8, 0.14, 0.14]} />
            <meshLambertMaterial map={barrierTex()} />
          </mesh>
        </group>
        <pointLight position={[-1.4, 3.6, 1.8]} color="#ffd58a" intensity={18} distance={8} decay={2} castShadow />
        <pointLight position={[1.6, 3.4, 1.6]} color="#9cb8ff" intensity={12} distance={7} decay={2} />
        <Shafts from={[-0.9, 5.2, -1.15]} to={[-0.7, 0.1, -1.05]} w={3.6} color="#ffd080" op={0.11} n={3} />
        <Shafts from={[1.2, 5.2, -1.15]} to={[1.0, 0.1, -1.05]} w={3.0} color="#ffd080" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[mix(-0.85, -0.35, surge), 0, mix(1.3, -0.5, surge)]} h={1.95} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={[mix(0.4, 0.18, surge), 0, mix(1.5, -0.7, surge)]} h={1.9} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop} />
        <Cutout sprite={C.sprite} p={[-1.45, 2.38, -1.4]} h={1.75} cam={cam.pos} lit squash={C.squash} tilt={C.tilt} hop={C.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 07 // 9 NOVEMBER 1989" />
        <LowerThird title="The Wall falls" slug="THOUSANDS FLOOD INTO WEST BERLIN" u={u} at={0.15} out={2.45} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 balanced 9:16 parts covering all 1587 frames = 52.90 s)
// =====================================================================================================
export const BERLIN_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 599 frames (0..598)
export const BerlinPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBerlinSheets([BERLIN]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHookTV(u, t, reg) : i === 2 ? ShotMemoRoom(u, t, reg) : i === 3 ? ShotHandOff(u, t, reg) : null;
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
        <BerlinMapFrame sh={shotBerlinDivide(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={BERLIN_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const BERLIN_PART2_START = BERLIN_PART1_FRAMES; // 599
export const BERLIN_PART2_FRAMES = Math.round(CUTS2[4] * FPS) - BERLIN_PART2_START; // 557 frames (599..1155)
export const BerlinPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBerlinSheets([BERLIN]);
  const f = useCurrentFrame();
  const s = (BERLIN_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : 3;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotPressConf(u, t, reg) : i === 1 ? ShotFumble(u, t, reg) : i === 2 ? ShotLivingRoom(u, t, reg) : null;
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
        <BerlinMapFrame sh={shotBerlinSurge(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={BERLIN_CAPTIONS} baseFrame={BERLIN_PART2_START} />
      {audio ? <Audio src={staticFile("narration.mp3")} startFrom={BERLIN_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const BERLIN_PART3_START = BERLIN_PART2_START + BERLIN_PART2_FRAMES; // 1156
export const BERLIN_PART3_FRAMES = BERLIN_TOTAL_FRAMES - BERLIN_PART3_START; // 431 frames (1156..1586)
export const BerlinPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBerlinSheets([BERLIN]);
  const f = useCurrentFrame();
  const s = (BERLIN_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotGuardPost(u, t, reg) : i === 1 ? ShotOrderGate(u, t, reg) : i === 2 ? ShotWallFall(u, t, reg) : null;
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
        <BerlinMapFrame sh={shotBerlinEpilogue(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={BERLIN_CAPTIONS} baseFrame={BERLIN_PART3_START} />
      {audio ? <Audio src={staticFile("narration.mp3")} startFrom={BERLIN_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
