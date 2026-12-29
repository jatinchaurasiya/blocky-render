// "1966: Palomares Broken Arrow" — 9:16 Vertical Short (1080x1920, 48.53s, 1456 frames).
//   Part 1 (0.00 - 20.18 s): Hook (4 Lost H-Bombs) -> Jan 17 Stamp -> Midair Crash -> Fireball & 4 Bombs
//   Part 2 (20.18 - 35.68 s): Tomato Farms Dust -> Intact Parachute Drop -> Mediterranean Search Map
//   Part 3 (35.68 - 48.53 s): Spanish Fisherman Tip -> Yellow DSV Alvin Sub -> Epilogue Map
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
  PalomaresMapFrame, SPAIN_MED, cl, ease, mix, mixV,
  shotPalomaresEpilogue, shotSeaSearch, usePalomaresSheets,
} from "./PalomaresMap";
import { PALOMARES_CAPTIONS, PALOMARES_TOTAL_FRAMES } from "./palomaresWords";

export const FPS = 30;
const W = 1080, H = 1920;
const SERIF = 'Georgia, "Times New Roman", serif';
const TYPE = '"Courier New", Courier, monospace';

// Deep Mediterranean seabed mood
const ABYSS = {
  ...mk({
    note: "Mediterranean seabed teal spotlight",
    hemi: ["#1c5260", "#050d12", 0.28],
    key: ["#5cd8d2", 0.95, [0.25, 0.95, 0.35]],
    rim: ["#f0be4a", 1.3, [-0.55, 0.4, -0.7]],
    fill: ["#1c4252", 0.22, [-0.8, 0.25, 0.4]],
    prac: ["#45d4c8", 8, "#a6fff6"],
    fog: ["#061620", 0.042],
    sky: { top: "#02080d", mid: "#04121a", bottom: "#08202c", cloudColor: "#04121a", cloudLit: "#0d2a3a", clouds: 0, stars: 0, rays: 0, horizon: 0.16, brush: 0.05, sun: { dir: [-0.4, 0.6, -1], color: "#80fff0", size: 6 }, sunOn: 0, moon: { dir: [-0.4, 0.45, -1], color: "#a0fff8", size: 4 }, moonOn: 0 },
    toon: { shadowTint: [0.62, 0.8, 1.08], hiTint: [0.9, 1.08, 1.05], rimColor: "#65e6dc" },
    grade: { exposure: 0.98, contrast: 1.26, saturation: 1.08, shadowTint: "#081c28", highlightTint: "#9af6f0", gain: "#e6faf8" },
    bloomTint: "#45d4c8",
    ink: "#030a0e",
    camFill: ["#45a0a8", 0.08],
    cast: { rim: ["#65e6dc", 1.5], fill: ["#f0be4a", 0.35] },
  }),
  post: {
    ...NOIR.post,
    vignette: { amount: 0.66, softness: 0.62, color: "#02080c" },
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
  fisherman: { hair: "short", hairColor: "#382c24", hat: "beret", hatColor: "#2c3442", facial: "moustache", outfit: { type: "hoodie", color: "#c87828", accent: "#f4f1ea" } },
};

// ------------------------------------------------------------------ 1966 Palomares props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#f0be4a" }) => {
  const tex = canvasTex(`pl_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#14181e";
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
  canvasTex("pl_panel_4bombs", 512, 320, (g, w, h) => {
    g.fillStyle = "#101c26";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#f0be4a";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#f0be4a";
    g.font = '800 28px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText("BROKEN ARROW // 1966", w / 2, 52);
    // 4 bomb slots: 3 amber/green found, 1 red missing
    for (let i = 0; i < 4; i++) {
      const cx = 104 + i * 102;
      g.fillStyle = i === 3 ? "#e0364a" : "#45d4c8";
      g.beginPath(); g.arc(cx, 152, 28, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#08121a";
      g.font = '800 26px Poppins, sans-serif';
      g.fillText(i === 3 ? "?" : "OK", cx, 161);
    }
    g.fillStyle = "#e0364a";
    g.font = '800 32px Poppins, sans-serif';
    g.fillText("1 LOST AT SEA", w / 2, 266);
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number }> = ({ p, yaw = 0, s = 1 }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#1e242c" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={panelTex()} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color="#f0be4a" intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// Stylized silver B28 hydrogen bomb
const HBomb: React.FC<{ p: V3; rot?: V3; s?: number }> = ({ p, rot = [0, 0, 0], s = 1 }) => (
  <group position={p} rotation={rot} scale={s}>
    <M g={cylG(0.18, 0.18, 1.35, 16)} c="#c8d0d8" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <mesh geometry={sphG(0.18, 14)} position={[0.66, 0, 0]} userData={{ outline: false }}>
      <meshLambertMaterial color="#e0364a" />
    </mesh>
    <M g={boxG(0.28, 0.54, 0.05)} c="#4a545e" p={[-0.58, 0, 0]} />
    <M g={boxG(0.28, 0.05, 0.54)} c="#4a545e" p={[-0.58, 0, 0]} />
  </group>
);

// Jet silhouette (B-52 bomber / KC-135 tanker)
const JetPlane: React.FC<{ p: V3; rot?: V3; c?: string; s?: number }> = ({ p, rot = [0, 0, 0], c = "#5a646e", s = 1 }) => (
  <group position={p} rotation={rot} scale={s}>
    <M g={cylG(0.16, 0.18, 2.5, 14)} c={c} p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={boxG(0.45, 0.06, 2.8)} c={c} p={[0.1, 0.04, 0]} r={[0, 0.25, 0]} />
    <M g={boxG(0.38, 0.62, 0.06)} c="#3a424a" p={[-1.08, 0.34, 0]} r={[0, 0, 0.25]} />
  </group>
);

// Bright-yellow DSV Alvin mini-submarine
const AlvinSub: React.FC<{ p: V3; rot?: V3; s?: number }> = ({ p, rot = [0, 0, 0], s = 1 }) => (
  <group position={p} rotation={rot} scale={s}>
    <mesh geometry={sphG(0.55, 18)} position={[0, 0, 0]} scale={[1.35, 0.85, 0.9]} userData={{ outline: false }}>
      <meshLambertMaterial color="#f0be4a" />
    </mesh>
    <M g={boxG(0.38, 0.38, 0.38)} c="#f4f1ea" p={[-0.1, 0.45, 0]} />
    <mesh geometry={sphG(0.14, 14)} material={coreMat("#5ce1e6", 0.95)} position={[0.65, -0.05, 0]} userData={{ outline: false }} />
    <M g={cylG(0.06, 0.06, 0.4, 10)} c="#303840" p={[-0.75, 0, 0]} r={[0, 0, Math.PI / 2]} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 20.18 s): Hook -> Jan 17 Stamp -> Midair Crash -> Fireball & 4 Bombs
// =====================================================================================================
const CUTS1 = [0, 7.36, 9.76, 15.20, 20.18];

// A (0.00 - 7.36 s): "In 1966, America accidentally dropped four hydrogen bombs over a quiet Spanish village — and lost one in the sea."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 3.74, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 3.74, pos: [0.76, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 7.36, pos: [0.22, 1.16, 3.72], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [3.74, 0.014], [6.1, 0.016]], u);
  const G1 = perform(reg, "us_gen", [{ t: -1, pose: "point", expr: "shocked", yaw: -0.06 }, { t: 3.74, pose: "facepalm", expr: "weary", yaw: 0.08, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1e2630" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="1966 // PALOMARES" target="4 LOST H-BOMBS" color="#f0be4a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd490" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#f0be4a" op={0.09} n={3} />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PALOMARES // SPAIN 1966" />
        <LowerThird title="4 Hydrogen Bombs" slug="DROPPED ON SPAIN" u={u} at={0.14} out={7.0} />
      </>
    ),
  };
};

// B (7.36 - 9.76 s): "January seventeenth, 1966."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 2.4, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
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
        <Stamp text="JAN 17, 1966" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.2) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MIDAIR REFUELING // FAIL" />
        <LowerThird title="Jan 17th, 1966" slug="ABOVE PALOMARES, SPAIN" u={u} at={0.08} out={2.15} />
      </>
    ),
  };
};

// C (9.76 - 15.20 s): "High above Palomares, Spain, a nuclear bomber collided midair with its refueling tanker."
const CRASH_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.45, 5.2], look: [0, 1.55, -0.8], fov: 49, roll: -2 },
    { t: 5.44, pos: [0.3, 1.35, 4.35], look: [0, 1.55, -0.8], fov: 45, roll: 2 },
  ],
];
const ShotMidairCrash = (u: number, t: number) => {
  const cam = handheld(camAt(CRASH_CAM, u), t, 0.009, [[2.96, 0.032]], u);
  const close = ease(u / 2.96);
  const flash = u >= 2.96 && u < 3.6 ? Math.exp(-(u - 2.96) * 5.8) : 0;
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.55, -0.8] as V3,
    blur: 0.8,
    scene: (
      <>
        <M g={boxG(22, 12, 0.3)} c="#182a44" tex="plaster" p={[0, 3.0, -4.2]} />
        {/* B-52 bomber */}
        <JetPlane p={[mix(-1.8, -0.15, close), mix(1.25, 1.62, close), -0.7]} rot={[0, -0.15, 0.12]} c="#4c5660" s={0.96} />
        {/* KC-135 tanker */}
        <JetPlane p={[mix(1.7, 0.25, close), mix(2.2, 1.72, close), -0.9]} rot={[0, -0.15, -0.1]} c="#c4ccd4" s={0.9} />
        {flash > 0.02 ? (
          <mesh geometry={sphG(0.55 + (1 - flash) * 1.1, 16)} material={coreMat("#ff6c24", 1.2 * flash)} position={[0, 1.66, -0.8]} userData={{ outline: false }} />
        ) : null}
        <pointLight position={[0, 2.6, 1.6]} color={flash > 0.1 ? "#ff8830" : "#ffd8a8"} intensity={10 + flash * 16} distance={12} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="31,000 FT // COLLISION" />
        <LowerThird title="Midair Crash" slug="B-52 HIT KC-135 TANKER" u={u} at={0.14} out={5.1} />
      </>
    ),
  };
};

// D (15.20 - 20.18 s): "Both planes exploded in a fireball, scattering four live hydrogen bombs toward Earth."
const DROP_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.6, 1.5, 5.1], look: [0, 1.35, -0.8], fov: 49, roll: 2 },
    { t: 4.98, pos: [0.25, 1.25, 4.3], look: [0, 1.1, -0.8], fov: 45, roll: -1 },
  ],
];
const ShotFireballDrop = (u: number, t: number) => {
  const cam = handheld(camAt(DROP_CAM, u), t, 0.009, [[0.46, 0.024]], u);
  const fall = ease((u - 0.6) / 3.8);
  const blast = 0.5 + 0.5 * Math.sin(u * 6);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.8] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(22, 12, 0.3)} c="#26181c" tex="plaster" p={[0, 3.0, -4.2]} />
        <mesh geometry={sphG(1.05 + blast * 0.18, 18)} material={coreMat("#ff6420", 1.05)} position={[0, 2.75, -1.6]} userData={{ outline: false }} />
        {/* 4 falling live hydrogen bombs */}
        {[-1.05, -0.35, 0.38, 1.08].map((bx, idx) => (
          <HBomb
            key={idx}
            p={[bx, mix(2.4, 0.3 + idx * 0.18, fall), -0.6 - idx * 0.12]}
            rot={[0, 0, -Math.PI / 2 + Math.sin(u * 2 + idx) * 0.2]}
            s={0.76}
          />
        ))}
        <pointLight position={[0, 2.8, 1.5]} color="#ff9850" intensity={12} distance={11} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="4 LIVE H-BOMBS FALLING" />
        <LowerThird title="Fireball in the Sky" slug="SCATTERED OVER SPAIN" u={u} at={0.14} out={4.65} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (20.18 - 35.68 s): Tomato Farms -> Dry Riverbed Parachute -> Mediterranean Search Map
// =====================================================================================================
const CUTS2 = [20.18, 25.70, 28.62, 35.68];

// E (20.18 - 25.70 s): "Two smashed into tomato farms, blasting radioactive dust across the fields — though neither went nuclear."
const FARM_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.32, 4.75], look: [0, 1.05, -0.6], fov: 48, roll: -2 },
    { t: 5.52, pos: [0.22, 1.22, 3.85], look: [0, 1.15, -0.6], fov: 44, roll: 1 },
  ],
];
const ShotTomatoFarms = (u: number, t: number) => {
  const cam = handheld(camAt(FARM_CAM, u), t, 0.008, [[0.3, 0.02], [4.6, 0.018]], u);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.15, -0.6] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(20, 0.14, 12)} c="#2a2218" tex="stone" p={[0, -0.07, 0]} />
        <M g={boxG(20, 10, 0.3)} c="#281c16" tex="plaster" p={[0, 3.6, -3.4]} />
        <HBomb p={[-0.75, 0.38, -0.65]} rot={[0, 0, -1.15]} s={0.95} />
        <HBomb p={[0.78, 0.36, -0.82]} rot={[0, 0, -1.95]} s={0.95} />
        <Shafts from={[-0.75, 0.8, -0.6]} to={[-0.2, 3.4, -0.8]} w={2.4} color="#88ff48" op={0.16} n={3} />
        <Shafts from={[0.78, 0.8, -0.7]} to={[0.2, 3.4, -0.8]} w={2.4} color="#ff9d2e" op={0.16} n={3} />
        <pointLight position={[0, 2.5, 1.6]} color="#ffb870" intensity={10} distance={9} decay={2} />
        <Stamp text="NO BLAST" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 4.6) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="FARMLAND // CONTAMINATED" />
        <LowerThird title="Tomato Farms" slug="PLUTONIUM DUST — NO NUKE" u={u} at={0.14} out={5.2} />
      </>
    ),
  };
};

// F (25.70 - 28.62 s): "One drifted intact into a dry riverbed."
const CHUTE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.55, 1.4, 4.9], look: [0, 1.55, -0.6], fov: 49, roll: 2 },
    { t: 2.92, pos: [0.2, 1.2, 4.15], look: [0, 1.2, -0.6], fov: 45, roll: -1 },
  ],
];
const ShotRiverbed = (u: number, t: number) => {
  const cam = handheld(camAt(CHUTE_CAM, u), t, 0.005, [], u);
  const drop = ease(u / 2.92);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.6] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(20, 0.14, 12)} c="#2a241e" tex="stone" p={[0, -0.07, 0]} />
        <M g={boxG(20, 10, 0.3)} c="#182230" tex="plaster" p={[0, 3.6, -3.6]} />
        <group position={[0, mix(1.45, 0.42, drop), -0.6]} rotation={[0, 0, Math.sin(u * 2.2) * 0.06]}>
          <mesh geometry={sphG(0.95, 18)} position={[0, 1.55, 0]} scale={[1, 0.52, 1]} userData={{ outline: false }}>
            <meshLambertMaterial color="#f4f1ea" />
          </mesh>
          {[-0.6, -0.2, 0.2, 0.6].map((x) => (
            <M key={x} g={cylG(0.012, 0.012, 1.4, 6)} c="#d8d4ca" p={[x * 0.5, 0.85, 0]} r={[0, 0, x * 0.42]} />
          ))}
          <HBomb p={[0, 0.1, 0]} rot={[0, 0, -Math.PI / 2]} s={0.85} />
        </group>
        <pointLight position={[0, 2.8, 1.6]} color="#ffe4b0" intensity={10} distance={10} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="DRY RIVERBED // INTACT" />
        <LowerThird title="Third Bomb Found" slug="LANDED BY PARACHUTE" u={u} at={0.08} out={2.7} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (35.68 - 48.53 s): Fisherman Tip -> Yellow DSV Alvin Sub -> Epilogue Map
// =====================================================================================================
const CUTS3 = [35.68, 39.72, 44.84, 48.53];

// H (35.68 - 39.72 s): "Finally, a local Spanish fisherman pointed to where he saw the parachute splash down."
const FISH_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.16, 4.65], look: [0, 1.28, -0.48], fov: 48, roll: 2 },
    { t: 4.04, pos: [0.12, 1.18, 3.65], look: [0, 1.34, -0.48], fov: 44, roll: -1 },
  ],
];
const ShotFisherman = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(FISH_CAM, u), t, 0.006, [[1.56, 0.014]], u);
  const F1 = perform(reg, "fisherman", [{ t: -1, pose: "point", expr: "smug", yaw: 0.25 }, { t: 1.56, pose: "cheer", expr: "happy", yaw: 0.12, dur: 0.45 }], u, t, 4);
  const G1 = perform(reg, "us_gen", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.3 }], u, t + 0.4, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#182026" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1c2a36" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="LOCAL EYEWITNESS" target="FOUND THE SPOT" color="#45d4c8" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.5]} color="#90f2e8" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={F1.sprite} p={[-0.48, 0.08, -0.58]} h={2.15} cam={cam.pos} shadow={false} lit squash={F1.squash} tilt={F1.tilt} />
        <Cutout sprite={G1.sprite} p={[0.52, 0.06, -0.5]} h={2.15} cam={cam.pos} lit flip squash={G1.squash} tilt={-G1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="EYEWITNESS // COAST" />
        <LowerThird title="Spanish Fisherman" slug="SAW THE PARACHUTE SPLASH" u={u} at={0.12} out={3.75} />
      </>
    ),
  };
};

// I (39.72 - 44.84 s): "A tiny submarine dove nearly three thousand feet and pulled the lost H-bomb back to the surface."
const SUB_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.45, 5.1], look: [0, 1.15, -0.75], fov: 49, roll: -2 },
    { t: 5.12, pos: [0.3, 1.25, 4.15], look: [0, 1.25, -0.75], fov: 44, roll: 1 },
  ],
];
const ShotAlvinSub = (u: number, t: number) => {
  const cam = handheld(camAt(SUB_CAM, u), t, 0.006, [[2.82, 0.014]], u);
  const dive = ease(u / 2.2);
  const lift = ease((u - 2.6) / 2.3);
  return {
    cam,
    mood: ABYSS,
    focus: [0, 1.15, -0.75] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(20, 0.15, 14)} c="#0a161e" tex="stone" p={[0, -0.08, -0.5]} />
        <M g={boxG(20, 10, 0.3)} c="#05121c" tex="plaster" p={[0, 3.5, -4.0]} />
        <HBomb p={[0.35, mix(0.32, 1.85, lift), -0.75]} rot={[0, 0, -0.25]} s={0.95} />
        <AlvinSub p={[-0.65, mix(2.35, 1.15, dive) + lift * 1.15, -0.7]} rot={[0, 0.15, 0]} s={1.0} />
        <Shafts from={[-0.1, mix(2.3, 1.1, dive) + lift * 1.15, -0.7]} to={[0.5, 0.2, -0.75]} w={1.8} color="#45d4c8" op={0.2} n={3} />
        <pointLight position={[0, 2.8, 1.4]} color="#5ce1e6" intensity={12} distance={10} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="DSV ALVIN // 2,850 FT" />
        <LowerThird title="H-Bomb Recovered" slug="PULLED FROM THE SEABED" u={u} at={0.14} out={4.8} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1456 frames = 48.53 s)
// =====================================================================================================
export const PALOMARES_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 605 frames (0..604)
export const PalomaresPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = usePalomaresSheets([SPAIN_MED]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 2 ? ShotMidairCrash(u, t) : ShotFireballDrop(u, t);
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
      <Captions captions={PALOMARES_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("palomares_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const PALOMARES_PART2_START = PALOMARES_PART1_FRAMES; // 605
export const PALOMARES_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - PALOMARES_PART2_START; // 465 frames (605..1069)
export const PalomaresPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = usePalomaresSheets([SPAIN_MED]);
  const f = useCurrentFrame();
  const s = (PALOMARES_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotTomatoFarms(u, t) : i === 1 ? ShotRiverbed(u, t) : null;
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
        <PalomaresMapFrame sh={shotSeaSearch(u, s, CUTS2[3] - CUTS2[2])} id={i} />
      )}
      <Bars />
      <Captions captions={PALOMARES_CAPTIONS} baseFrame={PALOMARES_PART2_START} />
      {audio ? <Audio src={staticFile("palomares_narration.mp3")} startFrom={PALOMARES_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const PALOMARES_PART3_START = PALOMARES_PART2_START + PALOMARES_PART2_FRAMES; // 1070
export const PALOMARES_PART3_FRAMES = PALOMARES_TOTAL_FRAMES - PALOMARES_PART3_START; // 386 frames (1070..1455)
export const PalomaresPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = usePalomaresSheets([SPAIN_MED]);
  const f = useCurrentFrame();
  const s = (PALOMARES_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotFisherman(u, t, reg) : i === 1 ? ShotAlvinSub(u, t) : null;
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
        <PalomaresMapFrame sh={shotPalomaresEpilogue(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      )}
      <Bars />
      <Captions captions={PALOMARES_CAPTIONS} baseFrame={PALOMARES_PART3_START} />
      {audio ? <Audio src={staticFile("palomares_narration.mp3")} startFrom={PALOMARES_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
