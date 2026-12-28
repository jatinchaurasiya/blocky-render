// "1960: The U-2 Spy Plane Incident" — 9:16 Vertical Short (1080x1920, 48.73s, 1462 frames).
//   Part 1 (0.00 - 19.40 s): Hook (CIA + U-2 70,000ft) -> May 1 Stamp -> U-2 Route Map -> "WRONG!" Stamp
//   Part 2 (19.40 - 34.78 s): SA-2 Missile Strike -> Parachute Descent -> NASA Weather Cover Story
//   Part 3 (34.78 - 48.73 s): Khrushchev Trap -> Wreckage & Powers Alive -> Epilogue Map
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
import { mk } from "../inkbeat/core/moods";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  U2_CORRIDOR, U2MapFrame, cl, ease, mix, mixV,
  shotU2Epilogue, shotU2Route, useU2Sheets,
} from "./U2Map";
import { U2_CAPTIONS, U2_TOTAL_FRAMES } from "./u2Words";

export const FPS = 30;
const W = 1080, H = 1920;
const SERIF = 'Georgia, "Times New Roman", serif';
const TYPE = '"Courier New", Courier, monospace';

// High-altitude stratosphere mood for 70,000 ft U-2 & missile shots
const STRATO = {
  ...mk({
    note: "70,000 ft stratosphere blue-black sky",
    hemi: ["#2c5884", "#08121e", 0.3],
    key: ["#d0ecff", 1.0, [0.35, 0.85, 0.35]],
    rim: ["#5ce1e6", 1.25, [-0.55, 0.45, -0.7]],
    fill: ["#203a5a", 0.22, [-0.8, 0.25, 0.4]],
    prac: ["#ff8838", 8, "#ffd0a0"],
    fog: ["#08162a", 0.036],
    sky: { top: "#030812", mid: "#0a1e38", bottom: "#1d446e", cloudColor: "#0a1e38", cloudLit: "#3a6ca0", clouds: 0, stars: 0, rays: 0, horizon: 0.2, brush: 0.05, sun: { dir: [-0.4, 0.4, -1], color: "#e8f4ff", size: 6 }, sunOn: 0, moon: { dir: [-0.4, 0.45, -1], color: "#e6eaff", size: 4 }, moonOn: 0 },
    toon: { shadowTint: [0.68, 0.78, 1.1], hiTint: [1.0, 1.04, 1.08], rimColor: "#78e6ff" },
    grade: { exposure: 0.96, contrast: 1.28, saturation: 1.06, shadowTint: "#0a1c34", highlightTint: "#c8ecff", gain: "#f0f8ff" },
    bloomTint: "#ff9a58",
    ink: "#040810",
    camFill: ["#5080b0", 0.07],
    cast: { rim: ["#78e6ff", 1.4], fill: ["#ffb070", 0.35] },
  }),
  post: {
    ...NOIR.post,
    vignette: { amount: 0.62, softness: 0.62, color: "#030812" },
  },
};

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
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#5ce1e6", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#5ce1e6", marginTop: 8, height: 28 }}>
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
  cia_boss: { hair: "side", hairColor: "#4a443e", glasses: true, outfit: { type: "suit", color: "#1d2736", accent: "#5ce1e6" } },
  us_official: { hair: "short", hairColor: "#5a544e", outfit: { type: "suit", color: "#2c3442", accent: "#c1272d" } },
  khrushchev: { hair: "sides", hairColor: "#a8a298", outfit: { type: "suit", color: "#2d2a28", accent: "#c1272d" } },
  powers: { hair: "short", hairColor: "#4c3828", hat: "helmet", hatColor: "#d9d2c4", outfit: { type: "uniform", color: "#4e5c4e", accent: "#f0be4a" } },
};

// ------------------------------------------------------------------ 1960 U-2 props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#5ce1e6" }) => {
  const tex = canvasTex(`u2_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#101a24";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#3f7a8e";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#1e2a34" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.048]} userData={{ outline: false }}>
        <planeGeometry args={[2.15, 1.28]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

const panelTex = (mode: "altitude" | "nasa") =>
  canvasTex(`u2_panel_${mode}`, 512, 320, (g, w, h) => {
    g.fillStyle = mode === "nasa" ? "#16202e" : "#0b1a28";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = mode === "nasa" ? "#f0be4a" : "#5ce1e6";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    if (mode === "altitude") {
      g.strokeStyle = "rgba(92,225,230,0.28)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(48, 224); g.lineTo(w - 48, 224); g.stroke();
      g.strokeStyle = "#e0364a";
      g.setLineDash([10, 8]);
      g.beginPath(); g.moveTo(48, 152); g.lineTo(w - 48, 152); g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#f4f1ea";
      g.fillRect(190, 96, 132, 14); // U-2 wing silhouette
      g.fillRect(244, 80, 24, 46);
      g.fillStyle = "#5ce1e6";
      g.font = '800 30px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("SPY PLANE: U-2", w / 2, 54);
      g.fillStyle = "#f0be4a";
      g.font = '800 34px Poppins, sans-serif';
      g.fillText("70,000 FT", w / 2, 266);
    } else {
      g.fillStyle = "#f0be4a";
      g.font = '800 30px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("OFFICIAL STORY", w / 2, 62);
      g.fillStyle = "#fff";
      g.font = '800 40px Poppins, sans-serif';
      g.fillText("NASA WEATHER", w / 2, 158);
      g.fillStyle = "#e0364a";
      g.font = '800 36px Poppins, sans-serif';
      g.fillText("\"OFF COURSE\"", w / 2, 232);
    }
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number; mode: "altitude" | "nasa" }> = ({ p, yaw = 0, s = 1, mode }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#1e242c" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={panelTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color={mode === "nasa" ? "#f0be4a" : "#5ce1e6"} intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// Sleek black CIA U-2 spy plane (long glider wings)
const U2Jet: React.FC<{ p: V3; rot?: V3; s?: number; breakK?: number }> = ({ p, rot = [0, 0, 0], s = 1, breakK = 0 }) => (
  <group position={p} rotation={rot} scale={s}>
    {/* Fuselage */}
    <M g={cylG(0.11, 0.14, 2.3, 14)} c="#1e242c" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={boxG(0.45, 0.18, 0.18)} c="#58a8c8" p={[0.42, 0.12, 0]} />
    {/* Signature ultra-long wings */}
    <M g={boxG(0.32, 0.04, 3.6)} c="#252c36" p={[0.05, 0.03, 0]} />
    {/* Tail breaks away on hit */}
    <group position={[-0.95 - breakK * 0.8, -breakK * 1.1, breakK * 0.4]} rotation={[breakK * 0.6, breakK * 0.4, breakK * 0.9]}>
      <M g={boxG(0.38, 0.48, 0.05)} c="#1e242c" p={[0, 0.24, 0]} r={[0, 0, 0.28]} />
      <M g={boxG(0.24, 0.04, 0.95)} c="#252c36" p={[0, 0.04, 0]} />
    </group>
  </group>
);

// Soviet SA-2 surface-to-air missile
const SamMissile: React.FC<{ p: V3; rot?: V3; pulse?: number }> = ({ p, rot = [0, 0, 0], pulse = 0.5 }) => (
  <group position={p} rotation={rot}>
    <M g={cylG(0.08, 0.1, 1.35, 12)} c="#d8dce0" p={[0, 0, 0]} />
    <M g={cylG(0.02, 0.08, 0.32, 12)} c="#c1272d" p={[0, 0.82, 0]} />
    <M g={boxG(0.42, 0.26, 0.04)} c="#4a545e" p={[0, -0.45, 0]} />
    <mesh geometry={sphG(0.18 + pulse * 0.06, 12)} material={coreMat("#ff6424", 1.1 + pulse * 0.4)} position={[0, -0.78, 0]} userData={{ outline: false }} />
  </group>
);

// White domed parachute canopy + suspended pilot
const ParachuteCanopy: React.FC<{ p: V3; sway?: number }> = ({ p, sway = 0 }) => (
  <group position={p} rotation={[0, 0, sway]}>
    <mesh geometry={sphG(0.95, 18)} position={[0, 1.25, 0]} scale={[1, 0.52, 1]} userData={{ outline: false }}>
      <meshLambertMaterial color="#f4f1ea" />
    </mesh>
    {[-0.65, -0.22, 0.22, 0.65].map((x) => (
      <M key={x} g={cylG(0.012, 0.012, 1.45, 6)} c="#d8d4ca" p={[x * 0.5, 0.55, 0]} r={[0, 0, x * 0.42]} />
    ))}
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 19.40 s): Hook -> May 1 Stamp -> U-2 Route Map -> "WRONG!"
// =====================================================================================================
const CUTS1 = [0, 7.60, 9.24, 15.08, 19.40];

// A (0.00 - 7.60 s): "In 1960, a CIA spy plane vanished seventy thousand feet over Russia, and the White House got caught in history's biggest lie."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 4.3, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 4.3, pos: [0.76, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 7.6, pos: [0.22, 1.16, 3.72], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [4.3, 0.014], [6.94, 0.016]], u);
  const C1 = perform(reg, "cia_boss", [{ t: -1, pose: "point", expr: "smug", yaw: -0.06 }, { t: 4.3, pose: "hold", expr: "shocked", yaw: 0.08, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141a22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#182432" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="1960 // CIA RECON" target="U-2 VANISHED" color="#5ce1e6" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} mode="altitude" />
        <pointLight position={[0, 2.6, 1.4]} color="#90e8ff" intensity={9.2} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#5ce1e6" op={0.09} n={3} />
        <Cutout sprite={C1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CIA // MAY 1960" />
        <LowerThird title="U-2 Spy Plane" slug="HISTORY'S BIGGEST LIE" u={u} at={0.14} out={7.2} />
      </>
    ),
  };
};

// B (7.60 - 9.24 s): "May first, 1960."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 1.64, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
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
        <M g={boxG(14, 0.1, 10)} c="#181c22" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202630" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Phone p={[0.42, 0.89, 0.18]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="MAY 1, 1960" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.2) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="OPERATION GRAND SLAM" />
        <LowerThird title="May 1st, 1960" slug="DEEP OVER THE USSR" u={u} at={0.08} out={1.45} />
      </>
    ),
  };
};

// D (15.08 - 19.40 s): "The CIA swore Soviet missiles could never reach that high. They were dead wrong."
const WRONG_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.18, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: 2 },
    { t: 4.32, pos: [0.08, 1.18, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: -1 },
  ],
];
const ShotUnreachable = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(WRONG_CAM, u), t, 0.007, [[3.6, 0.022]], u);
  const C1 = perform(reg, "cia_boss", [{ t: -1, pose: "hips", expr: "smug", yaw: 0.05 }, { t: 3.1, pose: "facepalm", expr: "shocked", yaw: -0.05, dur: 0.35 }], u, t, 3);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a18" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2c1e1c" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="SOVIET MISSILES" target="CAN'T REACH" color="#f0be4a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.4, 1.4]} color="#ffb87c" intensity={10} distance={7} decay={2} castShadow />
        <Cutout sprite={C1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
        <Stamp text="DEAD WRONG" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 3.42) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ALTITUDE // 70,000 FT" />
        <LowerThird title="Untouchable?" slug="THEY WERE DEAD WRONG" u={u} at={0.12} out={4.05} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (19.40 - 34.78 s): SA-2 Missile Strike -> Parachute Descent -> NASA Weather Cover Story
// =====================================================================================================
const CUTS2 = [19.40, 23.72, 28.83, 34.78];

// E (19.40 - 23.72 s): "Over Sverdlovsk, a Soviet surface-to-air missile detonated right behind his plane."
const STRIKE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.48, 5.2], look: [0, 1.65, -0.8], fov: 49, roll: -2 },
    { t: 4.32, pos: [0.3, 1.38, 4.3], look: [0, 1.7, -0.8], fov: 45, roll: 2 },
  ],
];
const ShotMissileStrike = (u: number, t: number) => {
  const cam = handheld(camAt(STRIKE_CAM, u), t, 0.01, [[2.46, 0.035]], u);
  const hitK = ease((u - 2.46) / 1.4);
  const climb = ease((u - 0.3) / 2.16);
  const flash = u >= 2.46 && u < 2.95 ? Math.exp(-(u - 2.46) * 7.5) : 0;
  const pulse = 0.5 + 0.5 * Math.sin(u * 18);
  return {
    cam,
    mood: STRATO,
    focus: [0, 1.65, -0.8] as V3,
    blur: 0.8,
    scene: (
      <>
        <M g={boxG(22, 12, 0.3)} c="#081a30" tex="plaster" p={[0, 3.0, -4.2]} />
        <U2Jet p={[0.15, 2.05 - hitK * 0.45, -0.7]} rot={[0.04, -0.18, -hitK * 0.25]} s={1.04} breakK={hitK} />
        {u < 2.52 ? (
          <SamMissile p={[mix(-1.4, -0.68, climb), mix(-0.4, 1.85, climb), -0.9]} rot={[0, 0, -0.3]} pulse={pulse} />
        ) : null}
        {flash > 0.02 ? (
          <mesh geometry={sphG(0.45 + (1 - flash) * 0.9, 16)} material={coreMat("#ff6c24", 1.25 * flash)} position={[-0.72, 1.92, -0.75]} userData={{ outline: false }} />
        ) : null}
        <pointLight position={[-0.5, 2.2, 1.2]} color={flash > 0.1 ? "#ff7830" : "#90d8ff"} intensity={11 + flash * 16} distance={11} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SVERDLOVSK // SA-2 SAM" />
        <LowerThird title="Direct Hit" slug="DETONATED BEHIND THE TAIL" u={u} at={0.14} out={4.0} />
      </>
    ),
  };
};

// F (23.72 - 28.83 s): "His jet broke apart in midair, but Powers survived and parachuted straight into Soviet hands."
const CHUTE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.6, 1.4, 4.9], look: [0, 1.65, -0.6], fov: 49, roll: 2 },
    { t: 5.11, pos: [0.22, 1.15, 4.1], look: [0, 1.2, -0.6], fov: 45, roll: -1 },
  ],
];
const ShotParachute = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(CHUTE_CAM, u), t, 0.006, [[2.82, 0.015]], u);
  const drop = ease(u / 5.11);
  const P1 = perform(reg, "powers", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.05 }], u, t, 5);
  return {
    cam,
    mood: STRATO,
    focus: [0, 1.4, -0.6] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(22, 12, 0.3)} c="#0c2038" tex="plaster" p={[0, 3.0, -4.2]} />
        <group position={[0, mix(1.4, -0.35, drop), -0.6]}>
          <ParachuteCanopy p={[0, 1.55, 0]} sway={Math.sin(u * 2.2) * 0.08} />
          <Cutout sprite={P1.sprite} p={[0, 0.0, 0]} h={1.85} cam={cam.pos} shadow={false} lit squash={P1.squash} tilt={Math.sin(u * 2.2) * 0.06} />
        </group>
        <pointLight position={[0, 2.8, 1.6]} color="#cceeff" intensity={10} distance={10} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CAPTURED // ALIVE" />
        <LowerThird title="Powers Survived" slug="PARACHUTED INTO USSR" u={u} at={0.14} out={4.8} />
      </>
    ),
  };
};

// G (28.83 - 34.78 s): "Thinking he was dead, Washington rushed out a fake cover story: an unarmed NASA weather plane drifted off course."
const COVER_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.3, 1.16, 3.65], look: [0, 1.38, -0.55], fov: 45, roll: -2 },
    { t: 5.95, pos: [0.1, 1.18, 3.05], look: [0, 1.4, -0.55], fov: 41, roll: 1 },
  ],
];
const ShotCoverStory = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(COVER_CAM, u), t, 0.006, [[2.23, 0.015]], u);
  const U1 = perform(reg, "us_official", [{ t: -1, pose: "point", expr: "weary", yaw: 0.08 }, { t: 2.8, pose: "hold", expr: "shocked", yaw: -0.05, talk: true, dur: 0.45 }], u, t, 4);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202834" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="FAKE COVER STORY" target="WEATHER PLANE" color="#f0be4a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.06} s={0.65} mode="nasa" />
        <pointLight position={[0, 2.5, 1.4]} color="#ffd490" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={U1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={U1.squash} tilt={U1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="WASHINGTON // MAY 5, 1960" />
        <LowerThird title="NASA Cover Story" slug="UNARMED WEATHER PLANE" u={u} at={0.14} out={5.6} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (34.78 - 48.73 s): Khrushchev Trap -> Wreckage & Powers Alive -> Epilogue Map
// =====================================================================================================
const CUTS3 = [34.78, 40.24, 43.96, 48.73];

// H (34.78 - 40.24 s): "Soviet leader Nikita Khrushchev set a trap. He waited two days until America locked in the lie —"
const TRAP_CAM: Key[][] = [
  [
    { t: 0, pos: [0.35, 1.18, 3.65], look: [0, 1.38, -0.55], fov: 44, roll: -2 },
    { t: 5.46, pos: [-0.08, 1.18, 3.0], look: [0, 1.4, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotKhrushchevTrap = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(TRAP_CAM, u), t, 0.006, [[1.88, 0.02]], u);
  const K1 = perform(reg, "khrushchev", [{ t: -1, pose: "hips", expr: "smug", yaw: -0.06 }, { t: 2.5, pose: "point", expr: "happy", yaw: 0.06, talk: true, dur: 0.45 }], u, t, 6);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#301a1c" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="KREMLIN // MAY 1960" target="WAIT FOR THE LIE" color="#f0be4a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <pointLight position={[0, 2.5, 1.5]} color="#ff9e68" intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={K1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={K1.squash} tilt={K1.tilt} />
        <Stamp text="THE TRAP" p={[0.0, 1.72, 0.34]} w={0.94} k={cl((u - 1.88) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MOSCOW // SUPREME SOVIET" />
        <LowerThird title="Khrushchev's Trap" slug="LET AMERICA DOUBLE DOWN" u={u} at={0.14} out={5.15} />
      </>
    ),
  };
};

// I (40.24 - 43.96 s): "— then revealed the wreckage, the spy cameras, and Powers alive."
const REVEAL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.16, 4.65], look: [0, 1.28, -0.45], fov: 48, roll: 3 },
    { t: 3.72, pos: [0.12, 1.18, 3.65], look: [0, 1.34, -0.45], fov: 43, roll: -1 },
  ],
];
const ShotRevealProof = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(REVEAL_CAM, u), t, 0.008, [[2.82, 0.022]], u);
  const K1 = perform(reg, "khrushchev", [{ t: -1, pose: "cheer", expr: "happy", yaw: 0.2, wag: 10, hop: 0.12 }], u, t, 6);
  const P1 = perform(reg, "powers", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.35 }], u, t + 0.4, 5);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#30181c" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="THE BIG REVEAL" target="POWERS ALIVE!" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.5]} color="#ffd490" intensity={10} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.0]} w={2.8} color="#f0be4a" op={0.1} n={3} />
        <Cutout sprite={K1.sprite} p={[-0.48, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={K1.squash} tilt={K1.tilt} hop={K1.hop} />
        <Cutout sprite={P1.sprite} p={[0.52, 0.06, -0.5]} h={2.12} cam={cam.pos} lit flip squash={P1.squash} tilt={-P1.tilt} />
        <Stamp text="CAUGHT!" p={[0.0, 1.72, 0.34]} w={0.94} k={cl((u - 2.82) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MAY 7, 1960 // EXPOSED" />
        <LowerThird title="Caught Red-Handed" slug="WRECKAGE, CAMERAS & PILOT" u={u} at={0.12} out={3.5} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1462 frames = 48.73 s)
// =====================================================================================================
export const U2_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 582 frames (0..581)
export const U2Part1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useU2Sheets([U2_CORRIDOR]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 3 ? ShotUnreachable(u, t, reg) : null;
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
        <U2MapFrame sh={shotU2Route(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={U2_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("u2_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const U2_PART2_START = U2_PART1_FRAMES; // 582
export const U2_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - U2_PART2_START; // 461 frames (582..1042)
export const U2Part2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useU2Sheets([U2_CORRIDOR]);
  const f = useCurrentFrame();
  const s = (U2_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotMissileStrike(u, t) : i === 1 ? ShotParachute(u, t, reg) : ShotCoverStory(u, t, reg);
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
      <Captions captions={U2_CAPTIONS} baseFrame={U2_PART2_START} />
      {audio ? <Audio src={staticFile("u2_narration.mp3")} startFrom={U2_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const U2_PART3_START = U2_PART2_START + U2_PART2_FRAMES; // 1043
export const U2_PART3_FRAMES = U2_TOTAL_FRAMES - U2_PART3_START; // 419 frames (1043..1461)
export const U2Part3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useU2Sheets([U2_CORRIDOR]);
  const f = useCurrentFrame();
  const s = (U2_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotKhrushchevTrap(u, t, reg) : i === 1 ? ShotRevealProof(u, t, reg) : null;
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
        <U2MapFrame sh={shotU2Epilogue(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      )}
      <Bars />
      <Captions captions={U2_CAPTIONS} baseFrame={U2_PART3_START} />
      {audio ? <Audio src={staticFile("u2_narration.mp3")} startFrom={U2_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
