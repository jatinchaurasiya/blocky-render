// "Maharashtra Clinic Website Rule" — Hyperions Labs Service Test Short (9:16, 1080x1920, 50.67s, 1520 frames).
//   Part 1 (0.00 - 18.60 s): Hook (Competitors Online) -> Maharashtra Rule (MANDATORY Stamp) -> मराठी/हिंदी/English Rate Screen
//   Part 2 (18.60 - 33.73 s): ₹50,000 Fine Alert -> Patient Checks Google -> No Website / Scrolls & Books Next Clinic
//   Part 3 (33.73 - 50.67 s): Clean Fast Compliant Solution -> Upgrade FOMO Two-Shot -> Hyperions Labs Branded Outro
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../gulf/Dark";
import { Desk, Phone } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  ClinicBoard,
  GooglePhone,
  HyperionsOutroBoard,
  MedCross,
  PenaltyInvoice,
  RateScreen,
  SirenLamp,
} from "./HyperionsProps";
import { HYPERIONS_CAPTIONS, HYPERIONS_TOTAL_FRAMES } from "./hyperionsWords";

export const FPS = 30;
const W = 1080, H = 1920;
const FONT = 'Poppins, "Noto Sans Devanagari", Helvetica, Arial, sans-serif';
const TYPE = '"Courier New", Courier, monospace';

// ------------------------------------------------------------------ math & camera
const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};
const back = (x: number) => {
  const t = cl(x), c = 2.2;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixV = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
const camAt = (setups: Key[][], u: number): Cam => {
  let s = setups[0];
  for (const x of setups) if (u >= x[0].t) s = x;
  let i = 0;
  while (i < s.length - 2 && u >= s[i + 1].t) i++;
  const a = s[i], b = s[Math.min(i + 1, s.length - 1)];
  const k = b.t > a.t ? ease((u - a.t) / (b.t - a.t)) : 0;
  return {
    pos: mixV(a.pos, b.pos, k),
    look: mixV(a.look, b.look, k),
    fov: mix(a.fov, b.fov, k),
    roll: mix(a.roll ?? 0, b.roll ?? 0, k),
  };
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

// ------------------------------------------------------------------ unicode-safe rubber stamp (supports ₹ + Devanagari)
const hypStampTex = (text: string, color: string) =>
  canvasTex(`hyp_stamp_${text}_${color}`, 1024, 300, (g, w, h) => {
    g.fillStyle = "#fbf6ea";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 24;
    g.strokeRect(20, 20, w - 40, h - 40);
    g.textAlign = "center";
    g.textBaseline = "middle";
    let fs = 152;
    g.font = `800 ${fs}px ${FONT}`;
    while (g.measureText(text).width > w * 0.84 && fs > 32) {
      fs -= 6;
      g.font = `800 ${fs}px ${FONT}`;
    }
    g.fillText(text, w / 2, h / 2 + 6);
  });

const HypStamp: React.FC<{
  text: string;
  p: V3;
  w: number;
  k: number;
  color?: string;
  roll?: number;
}> = ({ text, p, w, k, color = "#c8232c", roll = -0.08 }) =>
  k <= 0 ? null : (
    <group position={p} rotation={[0, 0, roll]} scale={0.001 + back(k)}>
      <mesh castShadow>
        <boxGeometry args={[w, w * 0.293, 0.035]} />
        <meshToonMaterial color="#fbf6ea" />
      </mesh>
      <mesh position={[0, 0, 0.022]} userData={{ outline: false }}>
        <planeGeometry args={[w, w * 0.293]} />
        <meshBasicMaterial map={hypStampTex(text, color)} toneMapped={false} />
      </mesh>
    </group>
  );

// ------------------------------------------------------------------ acting
type Beat = {
  t: number;
  pose: string;
  expr: string;
  dur?: number;
  yaw?: number;
  pitch?: number;
  lean?: number;
  talk?: boolean;
  wag?: number;
  hop?: number;
  nod?: boolean;
  stomp?: number;
  head?: number;
};
type Reg = Record<string, string>;
const ANT = 0.2;

const perform = (reg: Reg, who: string, beats: Beat[], u: number, t: number, seed: number, hits: number[] = []) => {
  let i = 0;
  while (i < beats.length - 1 && u >= beats[i + 1].t) i++;
  const cur = beats[i], prev = beats[Math.max(0, i - 1)];
  const moving = i > 0;
  const tau = Math.max(0, u - cur.t);
  const x = moving ? tau / (cur.dur ?? 0.6) : 9;
  const xl = moving ? Math.max(0, tau - 0.08) / (cur.dur ?? 0.6) : 9;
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
const LowerThird: React.FC<{
  title: string;
  slug: string;
  u: number;
  at: number;
  out: number;
  accent?: string;
}> = ({ title, slug, u, at, out, accent = "#45f298" }) => {
  const a = u - at;
  if (a < 0 || u > out + 0.25) return null;
  const fade = 1 - ease((u - out) / 0.25);
  const typed = slug.slice(0, Math.floor(cl((a - 0.25) / 0.6) * slug.length));
  const cursor = a > 0.25 && Math.floor(a * 4) % 2 === 0 && typed.length < slug.length;
  return (
    <div style={{ position: "absolute", left: 44, right: 44, bottom: 355, opacity: fade, textShadow: "0 3px 16px rgba(0,0,0,.95)", pointerEvents: "none" }}>
      <div style={{ height: 4, width: 540 * ease(a / 0.3), background: accent, marginBottom: 12 }} />
      <div style={{ font: `800 38px ${FONT}`, letterSpacing: "0.06em", color: "#f8fafc", textTransform: "uppercase", opacity: ease((a - 0.08) / 0.28), transform: `translateY(${(1 - ease((a - 0.08) / 0.28)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 24px ${TYPE}`, letterSpacing: "0.08em", color: accent, marginTop: 8, height: 28 }}>
        {typed}
        {cursor ? "\u2588" : ""}
      </div>
    </div>
  );
};

const Slug: React.FC<{ text: string; color?: string }> = ({ text, color = "rgba(243,236,220,.82)" }) => (
  <div style={{ position: "absolute", right: 44, top: 64, font: `700 22px ${TYPE}`, letterSpacing: "0.12em", color, textShadow: "0 2px 10px rgba(0,0,0,.92)" }}>{text}</div>
);

const BrandPill: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: 44,
      top: 56,
      padding: "6px 16px",
      borderRadius: 999,
      background: "rgba(7,19,30,0.78)",
      border: "2px solid #45f298",
      font: `800 18px ${FONT}`,
      letterSpacing: "0.12em",
      color: "#45f298",
      pointerEvents: "none",
    }}
  >
    HYPERIONS LABS
  </div>
);

// ------------------------------------------------------------------ cast
const CAST: Record<string, Record<string, unknown>> = {
  doctor: { hair: "side", hairColor: "#26201e", glasses: true, facial: "moustache", outfit: { type: "suit", color: "#e8eef5", accent: "#0e9f6e", pants: "#2b3948" } },
  inspector: { hair: "sides", hairColor: "#787a82", glasses: true, outfit: { type: "suit", color: "#2d3545", accent: "#c8232c", db: true } },
  patient: { hair: "short", hairColor: "#2a201b", outfit: { type: "hoodie", color: "#35557a", accent: "#93c5fd" } },
  builder: { hair: "curly", hairColor: "#1f1b1a", outfit: { type: "hoodie", color: "#0c352e", accent: "#45f298" } },
};

// =====================================================================================================
// PART 1 (0.00 - 18.60 s): Hook -> Maharashtra Rule (MANDATORY) -> मराठी / हिंदी / English Rates
// =====================================================================================================
const CUTS1 = [0, 4.83, 13.27, 18.60];

// A (0.00 - 4.83 s): "जब तक आप सोच ही रहे हैं, आपके आसपास के clinics already online जा चुके हैं।"
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.24, 4.45], look: [0.06, 1.32, -0.45], fov: 49, roll: 2 },
    { t: 2.4, pos: [-0.08, 1.2, 3.85], look: [0.08, 1.34, -0.45], fov: 45, roll: -1 },
  ],
  [
    { t: 2.4, pos: [0.56, 1.18, 3.65], look: [0.08, 1.36, -0.5], fov: 44, roll: -2 },
    { t: 4.83, pos: [0.1, 1.2, 3.08], look: [0.05, 1.38, -0.5], fov: 40, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.06, 0.015], [3.55, 0.014]], u);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "facepalm", expr: "weary", yaw: 0.14 },
      { t: 2.4, pose: "spread", expr: "shocked", yaw: -0.1, talk: true, dur: 0.42 },
    ],
    u,
    t,
    2,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0.05, 1.35, -0.5] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141a24" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#1b2634" tex="plaster" p={[0, 3, -2.35]} />
        <MedCross p={[-1.18, 2.75, -2.14]} s={0.44} color="#45f298" />
        <ClinicBoard
          p={[0.14, 3.04, -2.16]}
          title="MAHARASHTRA CLINICS"
          target="ALREADY ONLINE"
          sub="Website + Live Rates"
          color="#45f298"
          bg="#0b1d22"
          border="#2ca872"
        />
        <Desk p={[-0.1, 0, 0.14]} s={1.06} />
        <DeskLamp p={[-0.84, 0.84, 0.12]} yaw={0.42} power={6.2} />
        <RateScreen p={[0.78, 0.82, -0.06]} yaw={-0.36} s={0.48} lang="en" glow="#45f298" />
        <pointLight position={[0, 2.55, 1.65]} color="#cbeeff" intensity={6.8} distance={7.8} decay={2} castShadow />
        <Shafts from={[0.4, 4.6, -1.2]} to={[0.1, 0.1, -0.8]} w={2.8} color="#45f298" op={0.07} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.22, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="MAHARASHTRA // 2026" />
        <LowerThird title="Clinics Are Online" slug="UPGRADE BEFORE YOU FALL BEHIND" u={u} at={0.14} out={4.55} />
      </>
    ),
  };
};

// B (4.83 - 13.27 s): "महाराष्ट्र के नए rule के according, हर private hospital, clinic और diagnostic lab को अपनी official website पर treatment rates show करना mandatory है।"
const RULE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.82, 1.18, 4.85], look: [0, 1.28, -0.45], fov: 49, roll: -2 },
    { t: 4.97, pos: [-0.15, 1.2, 4.05], look: [0, 1.32, -0.45], fov: 45, roll: 1 },
  ],
  [
    { t: 4.97, pos: [0.32, 1.24, 4.15], look: [0, 1.4, -0.45], fov: 45, roll: 1.5 },
    { t: 8.44, pos: [-0.06, 1.26, 3.65], look: [0, 1.42, -0.45], fov: 43, roll: -0.8 },
  ],
];
const ShotRule = (u: number, t: number, reg: Reg) => {
  const stampAt = 7.8; // global 12.63s (f: 379 "MANDATORY")
  const cam = handheld(camAt(RULE_CAM, u), t, 0.007, [[stampAt, 0.02]], u);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "hold", expr: "neutral", yaw: 0.2 },
      { t: 4.97, pose: "hips", expr: "shocked", yaw: -0.04, dur: 0.42 },
    ],
    u,
    t,
    3,
    [stampAt],
  );
  const I1 = perform(
    reg,
    "inspector",
    [
      { t: -1, pose: "point", expr: "angry", yaw: -0.3, talk: true },
      { t: 4.97, pose: "point", expr: "smug", yaw: -0.22, dur: 0.45 },
    ],
    u,
    t + 0.4,
    6,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.34, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1c1c22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#262834" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.06, -2.14]}
          title="MAHARASHTRA NEW RULE"
          target="RATES MANDATORY"
          sub="Hospital • Clinic • Lab"
          color="#ffd84d"
          bg="#1e1b14"
          border="#b88d2c"
        />
        <Desk p={[0, 0, 0.12]} s={1.08} />
        <DeskLamp p={[-0.78, 0.84, 0.08]} yaw={0.44} power={6.4} />
        <Phone p={[0.45, 0.84, 0.18]} yaw={-0.3} s={1.15} />
        <pointLight position={[0, 2.55, 1.65]} color="#ffe2a8" intensity={6.8} distance={7.8} decay={2} castShadow />
        <Shafts from={[-0.3, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={2.8} color="#ffd84d" op={0.07} n={3} />
        <Cutout sprite={D1.sprite} p={[u < 4.97 ? -0.48 : 0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} />
        {u < 4.97 ? <Cutout sprite={I1.sprite} p={[0.56, 0.06, -0.52]} h={2.12} cam={cam.pos} lit flip squash={I1.squash} tilt={-I1.tilt} /> : null}
        <HypStamp text="MANDATORY" p={[0, 1.06, 0.56]} w={0.86} k={cl((u - stampAt) / 0.16)} color="#c8232c" roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="GOVT COMPLIANCE RULE" color="#ffd84d" />
        <LowerThird title="Official Website Rule" slug="HOSPITAL • CLINIC • DIAGNOSTIC LAB" u={u} at={0.14} out={8.15} accent="#ffd84d" />
      </>
    ),
  };
};

// C (13.27 - 18.60 s): "वह भी मराठी, हिंदी और English, तीनों languages में। कोई hidden charges नहीं।"
const LANG_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.38, 4.25], look: [0, 1.48, -0.1], fov: 47, roll: 0.8 },
    { t: 5.33, pos: [0.14, 1.34, 3.72], look: [0, 1.5, -0.1], fov: 43, roll: -0.8 },
  ],
];
const ShotLanguages = (u: number, t: number) => {
  // Exact word onset offsets from 13.27s: मराठी ~0.66s (f:418), हिंदी ~1.36s (f:439), English ~1.96s (f:457)
  const lang: "mr" | "hi" | "en" = u < 1.36 ? "mr" : u < 1.96 ? "hi" : "en";
  const hiddenAt = 4.1; // global 17.37s (f:521 "HIDDEN CHARGES")
  const cam = handheld(camAt(LANG_CAM, u), t, 0.005, [[0.66, 0.01], [1.36, 0.01], [1.96, 0.01], [hiddenAt, 0.014]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.34, 0.1] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#111d24" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#162832" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.22, -2.14]}
          title="3 LANGUAGES REQUIRED"
          target="मराठी • हिंदी • English"
          sub="Clear Transparent Rates"
          color="#45f298"
          bg="#09201c"
          border="#2ca872"
        />
        <Desk p={[0, 0, 0.05]} s={1.1} />
        <RateScreen p={[0, 0.68, 0.1]} yaw={0} s={0.7} lang={lang} glow="#45f298" />
        <pointLight position={[0, 2.4, 1.8]} color="#a7f3d0" intensity={8.2} distance={7.5} decay={2} />
        <HypStamp text="NO HIDDEN FEES" p={[0, 0.94, 0.56]} w={0.9} k={cl((u - hiddenAt) / 0.16)} color="#0e9f6e" roll={-0.05} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text={lang === "mr" ? "LANGUAGE: मराठी" : lang === "hi" ? "LANGUAGE: हिंदी" : "LANGUAGE: ENGLISH"} color="#45f298" />
        <LowerThird title="3 Languages Required" slug="ZERO HIDDEN CHARGES" u={u} at={0.12} out={5.05} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (18.60 - 33.73 s): ₹50,000 Fine Alert -> Patient Google Check -> Scroll & Book Next Clinic
// =====================================================================================================
const CUTS2 = [18.60, 23.10, 28.07, 33.73];

// D (18.60 - 23.10 s): "और अगर displayed rate से ज्यादा charge किया, तो सीधा ₹50,000 तक का fine।"
const FINE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.42, 1.24, 4.75], look: [0, 1.4, -0.35], fov: 49, roll: 2 },
    { t: 4.5, pos: [0.06, 1.24, 4.12], look: [0, 1.42, -0.35], fov: 45, roll: -1.2 },
  ],
];
const ShotFine = (u: number, t: number, reg: Reg) => {
  const fineAt = 3.0; // global 21.60s (f:648 "₹50,000")
  const cam = handheld(camAt(FINE_CAM, u), t, 0.009, [[fineAt, 0.024]], u);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "hold", expr: "dazed", yaw: 0.1 },
      { t: fineAt, pose: "cheer", expr: "shocked", yaw: 0.0, hop: 0.14, wag: 8, dur: 0.3 },
    ],
    u,
    t,
    2,
    [fineAt],
  );
  return {
    cam,
    mood: WAR,
    focus: [0, 1.35, -0.35] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201618" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#30181c" tex="plaster" p={[0, 3, -2.3]} />
        <SirenLamp p={[-1.08, 2.78, -2.02]} on={flash} color="#ff3a28" />
        <SirenLamp p={[1.08, 2.78, -2.02]} on={1 - flash} color="#ff3a28" />
        <ClinicBoard
          p={[0, 3.08, -2.14]}
          title="PENALTY WARNING"
          target="₹50,000 FINE"
          sub="Overcharging Violation"
          color="#ff5a4f"
          bg="#260c0c"
          border="#d9382e"
        />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <PenaltyInvoice p={[0.64, 0.8, 0.14]} yaw={-0.25} s={0.52} />
        <pointLight position={[0, 2.55, 1.5]} color="#ff9282" intensity={8.2} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={2.8} color="#ff3a28" op={0.09} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.36, 0.08, -0.58]} h={2.15} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} hop={D1.hop} />
        <HypStamp text="₹50,000 FINE" p={[-0.08, 1.04, 0.56]} w={0.86} k={cl((u - fineAt) / 0.16)} color="#dc2626" roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="VIOLATION ALERT" color="#ff6b61" />
        <LowerThird title="Up To ₹50,000 Fine" slug="IF BILLED ABOVE DISPLAYED RATE" u={u} at={0.12} out={4.2} accent="#ff5a4f" />
      </>
    ),
  };
};

// E (23.10 - 28.07 s): "पर इससे भी बड़ा नुकसान कुछ और है। आजकल patients call करने से पहले Google check करते हैं।"
const GOOGLE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.72, 1.24, 5.25], look: [0.06, 1.38, -0.45], fov: 50, roll: -1.5 },
    { t: 4.97, pos: [0.1, 1.28, 4.55], look: [0.12, 1.4, -0.3], fov: 47, roll: 0.8 },
  ],
];
const ShotGoogleCheck = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(GOOGLE_CAM, u), t, 0.006, [[3.55, 0.014]], u);
  const P1 = perform(
    reg,
    "patient",
    [
      { t: -1, pose: "hold", expr: "neutral", yaw: 0.28 },
      { t: 2.3, pose: "point", expr: "suspicious", yaw: 0.32, dur: 0.45 },
    ],
    u,
    t,
    4,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0.15, 1.34, -0.3] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141826" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#1a2238" tex="plaster" p={[0, 3, -2.35]} />
        <ClinicBoard
          p={[0, 3.16, -2.16]}
          title="THE BIGGER LOSS"
          target="GOOGLE CHECK FIRST"
          sub="Before Calling Any Clinic"
          color="#60a5fa"
          bg="#0f172a"
          border="#3b82f6"
        />
        <GooglePhone p={[0.42, 1.32, -0.15]} yaw={-0.18} roll={-0.04} s={0.72} state="search" />
        <pointLight position={[-0.3, 2.5, 1.7]} color="#dbeafe" intensity={8.4} distance={7.8} decay={2} castShadow />
        <Cutout sprite={P1.sprite} p={[-0.46, 0.08, -0.58]} h={2.02} cam={cam.pos} shadow={false} lit squash={P1.squash} tilt={P1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="PATIENT BEHAVIOR" color="#93c5fd" />
        <LowerThird title="Patients Check Google" slug="BEFORE THEY EVER CALL" u={u} at={0.14} out={4.65} accent="#60a5fa" />
      </>
    ),
  };
};

// F (28.07 - 33.73 s): "Website नहीं है, prices clear नहीं हैं, तो वो simply scroll करते हैं और next clinic book कर लेते हैं।"
const SCROLL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.22, 1.4, 4.65], look: [0, 1.54, -0.2], fov: 49, roll: 0.8 },
    { t: 3.2, pos: [0.04, 1.42, 4.25], look: [0, 1.56, -0.2], fov: 46, roll: -0.8 },
  ],
  [
    { t: 3.2, pos: [0.18, 1.42, 4.35], look: [0, 1.56, -0.2], fov: 46, roll: -1 },
    { t: 5.66, pos: [0.0, 1.4, 4.02], look: [0, 1.54, -0.2], fov: 44, roll: 0.6 },
  ],
];
const ShotScrollBook = (u: number, t: number) => {
  // global 31.27s (f:938 "SCROLL") => u = 3.20s
  const booked = u >= 3.2;
  const cam = handheld(camAt(SCROLL_CAM, u), t, 0.006, [[3.2, 0.016], [4.7, 0.012]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, 0] as V3,
    blur: 1.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141822" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c={booked ? "#102822" : "#2b1620"} tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.28, -2.14]}
          title={booked ? "PATIENT SWITCHED" : "MISSING WEBSITE"}
          target={booked ? "NEXT CLINIC BOOKED" : "NO CLEAR RATES"}
          sub={booked ? "Lost Patient Forever" : "Patients Simply Scroll"}
          color={booked ? "#34d399" : "#fb7185"}
          bg={booked ? "#08241b" : "#240d15"}
          border={booked ? "#10b981" : "#e11d48"}
        />
        <GooglePhone p={[0, 1.5, 0.08]} yaw={0} roll={booked ? 0.02 : -0.02} s={0.76} state={booked ? "booked" : "noweb"} />
        <pointLight position={[0, 2.35, 1.9]} color={booked ? "#a7f3d0" : "#fecdd3"} intensity={9.5} distance={7.5} decay={2} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text={booked ? "COMPETITOR WINS" : "SCROLLING PAST YOU"} color={booked ? "#34d399" : "#fb7185"} />
        <LowerThird
          title={booked ? "Next Clinic Booked" : "No Clear Prices"}
          slug={booked ? "PATIENT CHOSE ONLINE RIVAL" : "INSTANT SCROLL AWAY"}
          u={u}
          at={0.12}
          out={5.35}
          accent={booked ? "#34d399" : "#fb7185"}
        />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (33.73 - 50.67 s): Clean Fast Solution -> Upgrade FOMO -> Hyperions Labs Outro
// =====================================================================================================
const CUTS3 = [33.73, 41.90, 45.13, 50.67];

// G (33.73 - 41.90 s): "आपको कुछ complicated नहीं चाहिए। बस एक clean, fast और compliant website, जिसमें तीनों languages में rates हों और easy mobile booking हो।"
const SOL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.68, 1.24, 5.25], look: [0.04, 1.4, -0.35], fov: 50, roll: -1.5 },
    { t: 4.27, pos: [-0.06, 1.26, 4.55], look: [0.06, 1.42, -0.35], fov: 46, roll: 0.8 },
  ],
  [
    { t: 4.27, pos: [0.36, 1.28, 4.35], look: [0.1, 1.42, -0.15], fov: 45, roll: 0.8 },
    { t: 8.17, pos: [0.02, 1.3, 3.85], look: [0.08, 1.42, -0.15], fov: 43, roll: -0.6 },
  ],
];
const ShotSolution = (u: number, t: number, reg: Reg) => {
  const lang: "mr" | "hi" | "en" = u < 4.5 ? "en" : u < 5.6 ? "mr" : u < 6.7 ? "hi" : "en";
  const cam = handheld(camAt(SOL_CAM, u), t, 0.005, [[0.06, 0.012], [4.5, 0.009]], u);
  const B1 = perform(
    reg,
    "builder",
    [
      { t: -1, pose: "point", expr: "happy", yaw: 0.24, talk: true },
      { t: 4.27, pose: "hold", expr: "smug", yaw: 0.2, nod: true, dur: 0.4 },
    ],
    u,
    t,
    5,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0.1, 1.34, -0.25] as V3,
    blur: 1.3,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0c1d1f" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#0f2c2a" tex="plaster" p={[0, 3, -2.3]} />
        <MedCross p={[-1.22, 2.75, -2.14]} s={0.42} color="#45f298" />
        <ClinicBoard
          p={[0.1, 3.16, -2.16]}
          title="SIMPLE SOLUTION"
          target="CLEAN • FAST • COMPLIANT"
          sub="मराठी • हिंदी • English + Booking"
          color="#45f298"
          bg="#08241d"
          border="#2dd4bf"
        />
        <RateScreen p={[0.42, 0.62, -0.02]} yaw={-0.18} s={0.68} lang={lang} glow="#45f298" />
        <pointLight position={[0, 2.6, 1.8]} color="#d1fae5" intensity={8.6} distance={8.0} decay={2} castShadow />
        <Shafts from={[0.2, 4.6, -1.2]} to={[0.2, 0.1, -0.6]} w={3.0} color="#45f298" op={0.08} n={3} />
        <Cutout sprite={B1.sprite} p={[-0.5, 0.08, -0.58]} h={2.02} cam={cam.pos} shadow={false} lit squash={B1.squash} tilt={B1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="CLEAN • FAST • COMPLIANT" color="#45f298" />
        <LowerThird title="Easy Mobile Booking" slug="3-LANGUAGE RATE CARD BUILT IN" u={u} at={0.14} out={7.85} accent="#45f298" />
      </>
    ),
  };
};

// H (41.90 - 45.13 s): "बाकी सब upgrade कर रहे हैं। आप पीछे मत रहिए।"
const UPGRADE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.45, 1.18, 4.65], look: [0, 1.32, -0.45], fov: 49, roll: -2 },
    { t: 3.23, pos: [0.04, 1.2, 3.85], look: [0, 1.34, -0.45], fov: 44, roll: 1 },
  ],
];
const ShotUpgrade = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(UPGRADE_CAM, u), t, 0.006, [[2.15, 0.014]], u);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "cheer", expr: "happy", yaw: 0.18, hop: 0.1 },
      { t: 2.0, pose: "point", expr: "happy", yaw: 0.05, wag: 7, dur: 0.35 },
    ],
    u,
    t,
    2,
  );
  const B1 = perform(
    reg,
    "builder",
    [{ t: -1, pose: "point", expr: "smug", yaw: -0.25, nod: true }],
    u,
    t + 0.3,
    7,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.34, -0.45] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#102026" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#162e36" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 2.82, -2.14]}
          title="EVERYONE IS MOVING"
          target="UPGRADE NOW"
          sub="Don't Stay Behind"
          color="#ffd84d"
          bg="#0f1f28"
          border="#eab308"
        />
        <pointLight position={[0, 2.6, 1.8]} color="#fef08a" intensity={10.2} distance={8.0} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.7]} w={3.0} color="#ffd84d" op={0.08} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.48, 0.08, -0.58]} h={2.18} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} hop={D1.hop} />
        <Cutout sprite={B1.sprite} p={[0.5, 0.08, -0.54]} h={2.16} cam={cam.pos} shadow={false} lit flip squash={B1.squash} tilt={-B1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="DON'T GET LEFT BEHIND" color="#ffd84d" />
        <LowerThird title="Upgrade Your Clinic" slug="STAY AHEAD & COMPLIANT" u={u} at={0.12} out={2.95} accent="#ffd84d" />
      </>
    ),
  };
};

// I (45.13 - 50.67 s): "अगर आप अपनी website बनवाना चाहते हैं, तो आज ही Hyperions Labs को contact करें।"
const OUTRO_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.38, 5.45], look: [0.02, 1.56, -0.45], fov: 50, roll: -0.6 },
    { t: 5.54, pos: [0.06, 1.42, 4.9], look: [0.04, 1.58, -0.45], fov: 47, roll: 0.4 },
  ],
];
const ShotOutro = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(OUTRO_CAM, u), t, 0.004, [[0.04, 0.012], [2.5, 0.01]], u);
  const B1 = perform(
    reg,
    "builder",
    [{ t: -1, pose: "point", expr: "happy", yaw: 0.28, talk: true, hop: 0.08 }],
    u,
    t,
    9,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.44, -0.45] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#06121b" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 7.0, 0.3)} c="#091f2c" tex="plaster" p={[0, 3.2, -2.5]} />
        <HyperionsOutroBoard p={[0.32, 2.02, -0.62]} s={0.78} />
        <pointLight position={[0, 2.75, 2.1]} color="#a7f3d0" intensity={9.0} distance={8.5} decay={2} />
        <Shafts from={[0.2, 5.0, -1.3]} to={[0.2, 0.2, -0.5]} w={3.4} color="#45f298" op={0.09} n={4} />
        <Cutout sprite={B1.sprite} p={[-0.74, 0.06, -0.18]} h={1.74} cam={cam.pos} shadow={false} lit squash={B1.squash} tilt={B1.tilt} hop={B1.hop} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="CONTACT US TODAY" color="#45f298" />
        <LowerThird title="Hyperions Labs" slug="BUILD YOUR COMPLIANT WEBSITE" u={u} at={0.14} out={5.2} accent="#45f298" />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1520 frames = 50.67 s)
// =====================================================================================================
export const HYPERIONS_PART1_FRAMES = Math.round(CUTS1[3] * FPS); // 558 frames (0..557)
export const HyperionsPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : 2;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotRule(u, t, reg) : ShotLanguages(u, t);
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
      <Captions captions={HYPERIONS_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("hyperions_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const HYPERIONS_PART2_START = HYPERIONS_PART1_FRAMES; // 558
export const HYPERIONS_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - HYPERIONS_PART2_START; // 454 frames (558..1011)
export const HyperionsPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = (HYPERIONS_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotFine(u, t, reg) : i === 1 ? ShotGoogleCheck(u, t, reg) : ShotScrollBook(u, t);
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
      <Captions captions={HYPERIONS_CAPTIONS} baseFrame={HYPERIONS_PART2_START} />
      {audio ? <Audio src={staticFile("hyperions_narration.mp3")} startFrom={HYPERIONS_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const HYPERIONS_PART3_START = HYPERIONS_PART2_START + HYPERIONS_PART2_FRAMES; // 1012
export const HYPERIONS_PART3_FRAMES = HYPERIONS_TOTAL_FRAMES - HYPERIONS_PART3_START; // 508 frames (1012..1519)
export const HyperionsPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = (HYPERIONS_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotSolution(u, t, reg) : i === 1 ? ShotUpgrade(u, t, reg) : ShotOutro(u, t, reg);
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
      <Captions captions={HYPERIONS_CAPTIONS} baseFrame={HYPERIONS_PART3_START} />
      {audio ? <Audio src={staticFile("hyperions_narration.mp3")} startFrom={HYPERIONS_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
