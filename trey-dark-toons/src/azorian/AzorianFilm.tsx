// "1974: Project Azorian" — 9:16 Vertical Short (1080x1920, 47.23s, 1417 frames).
//   Part 1 (0.00 - 17.90 s): Hook (CIA + Claw Blueprint) -> July 1974 Stamp -> K-129 Map -> Wreck & Codebooks
//   Part 2 (17.90 - 35.12 s): Project Azorian Stamp -> Howard Hughes Cover -> Glomar Route Map -> Secret Claw -> Abyss Grab
//   Part 3 (35.12 - 47.23 s): Winches Groaning -> Claw Snaps & Sub Plunges -> Epilogue Map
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
  AzorianMapFrame, PACIFIC, cl, ease, mix, mixV,
  shotAzorianEpilogue, shotGlomarRoute, shotK129Map, useAzorianSheets,
} from "./AzorianMap";
import { AZORIAN_CAPTIONS, AZORIAN_TOTAL_FRAMES } from "./azorianWords";

export const FPS = 30;
const W = 1080, H = 1920;
const SERIF = 'Georgia, "Times New Roman", serif';
const TYPE = '"Courier New", Courier, monospace';

// Deep-sea Cold War lighting mood
const ABYSS = {
  ...mk({
    note: "deep Pacific ocean abyss, cold teal vs gold",
    hemi: ["#1b4e5a", "#040b10", 0.28],
    key: ["#5cd8d2", 0.95, [0.2, 0.95, 0.35]],
    rim: ["#d9b25a", 1.35, [-0.55, 0.4, -0.7]],
    fill: ["#1c4252", 0.22, [-0.8, 0.25, 0.4]],
    prac: ["#45d4c8", 8, "#a6fff6"],
    fog: ["#06141e", 0.045],
    sky: { top: "#02080d", mid: "#041018", bottom: "#081c28", cloudColor: "#041018", cloudLit: "#0d2838", clouds: 0, stars: 0, rays: 0, horizon: 0.16, brush: 0.05, sun: { dir: [-0.4, 0.6, -1], color: "#80fff0", size: 6 }, sunOn: 0, moon: { dir: [-0.4, 0.45, -1], color: "#a0fff8", size: 4 }, moonOn: 0 },
    toon: { shadowTint: [0.62, 0.8, 1.08], hiTint: [0.9, 1.08, 1.05], rimColor: "#65e6dc" },
    grade: { exposure: 0.96, contrast: 1.28, saturation: 1.06, shadowTint: "#081c28", highlightTint: "#9af6f0", gain: "#e6faf8" },
    bloomTint: "#45d4c8",
    ink: "#030a0e",
    camFill: ["#45a0a8", 0.08],
    cast: { rim: ["#65e6dc", 1.5], fill: ["#d9b25a", 0.35] },
  }),
  post: {
    ...NOIR.post,
    vignette: { amount: 0.68, softness: 0.62, color: "#02080c" },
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
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#45d4c8", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#45d4c8", marginTop: 8, height: 28 }}>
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
  cia_chief: { hair: "side", hairColor: "#48423c", glasses: true, outfit: { type: "suit", color: "#1e2634", accent: "#45d4c8" } },
  hughes: { hair: "short", hairColor: "#3a2f26", facial: "moustache", glasses: true, outfit: { type: "suit", color: "#3b2c20", accent: "#d9b25a" } },
  engineer: { hair: "short", hairColor: "#2d2622", hat: "helmet", hatColor: "#d9b25a", outfit: { type: "uniform", color: "#2b3844", accent: "#d9b25a" } },
};

// ------------------------------------------------------------------ Project Azorian props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#45d4c8" }) => {
  const tex = canvasTex(`az_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#0e1a22";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#3f7a82";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#1e2a32" p={[0, 0, 0]} />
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

const panelTex = (mode: "blueprint" | "winch") =>
  canvasTex(`az_panel_${mode}`, 512, 320, (g, w, h) => {
    g.fillStyle = mode === "winch" ? "#26120c" : "#0b2230";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = mode === "winch" ? "#ff4e38" : "#45d4c8";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    if (mode === "blueprint") {
      // simple white-on-blue schematic of Glomar Explorer + cable + claw + sub
      g.strokeStyle = "rgba(69,212,200,0.28)";
      g.lineWidth = 2;
      for (let x = 48; x < w - 32; x += 44) { g.beginPath(); g.moveTo(x, 28); g.lineTo(x, h - 28); g.stroke(); }
      for (let y = 48; y < h - 28; y += 44) { g.beginPath(); g.moveTo(28, y); g.lineTo(w - 28, y); g.stroke(); }
      g.strokeStyle = "#f4f1ea";
      g.lineWidth = 5;
      g.strokeRect(156, 72, 200, 32); // ship hull
      g.beginPath(); g.moveTo(256, 104); g.lineTo(256, 214); g.stroke(); // cable
      g.beginPath(); g.moveTo(206, 240); g.lineTo(256, 206); g.lineTo(306, 240); g.stroke(); // claw arms
      g.fillStyle = "#e0364a";
      g.fillRect(190, 242, 132, 24); // sub K-129
      g.fillStyle = "#45d4c8";
      g.font = '800 28px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("GRAB SCHEMATIC", w / 2, 52);
      g.fillStyle = "#d9b25a";
      g.font = '800 28px Poppins, sans-serif';
      g.fillText("DEPTH: 16,500 FT", w / 2, 294);
    } else {
      g.fillStyle = "#ff4e38";
      g.font = '800 32px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("WINCH LOAD", w / 2, 62);
      // rising danger meter
      g.fillStyle = "#180a08";
      g.fillRect(60, 108, w - 120, 62);
      g.fillStyle = "#ff3c26";
      g.fillRect(64, 112, (w - 128) * 0.88, 54);
      g.strokeStyle = "#fff";
      g.lineWidth = 4;
      g.strokeRect(60, 108, w - 120, 62);
      g.fillStyle = "#ffb838";
      g.font = '800 42px Poppins, sans-serif';
      g.fillText("CRITICAL!", w / 2, 250);
    }
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number; mode: "blueprint" | "winch" }> = ({ p, yaw = 0, s = 1, mode }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#1e242c" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={panelTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color={mode === "winch" ? "#ff4e38" : "#45d4c8"} intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// Stylized 3D Soviet submarine K-129 hull
const SubK129: React.FC<{ p: V3; rot?: V3; s?: number; showRedStripe?: boolean; splitDrop?: number }> = ({
  p, rot = [0, 0, 0], s = 1, showRedStripe = true, splitDrop = 0,
}) => (
  <group position={p} rotation={rot} scale={s}>
    {/* Front bow section (kept by claw) */}
    <group position={[-0.65, 0, 0]}>
      <M g={cylG(0.32, 0.32, 1.35, 18)} c="#202a32" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
      <mesh geometry={sphG(0.32, 16)} position={[-0.66, 0, 0]} userData={{ outline: false }}>
        <meshLambertMaterial color="#1a242c" />
      </mesh>
      {showRedStripe ? <M g={cylG(0.335, 0.335, 0.14, 18)} c="#c1272d" p={[-0.18, 0, 0]} r={[0, 0, Math.PI / 2]} /> : null}
    </group>
    {/* Rear section + conning tower (breaks off and plunges when splitDrop > 0) */}
    <group position={[0.72, -splitDrop * 2.8, 0]} rotation={[0, 0, -splitDrop * 0.72]}>
      <M g={cylG(0.31, 0.25, 1.65, 18)} c="#1e2730" p={[0.1, 0, 0]} r={[0, 0, Math.PI / 2]} />
      <M g={boxG(0.75, 0.56, 0.26)} c="#26313a" p={[-0.22, 0.44, 0]} />
      <M g={cylG(0.03, 0.03, 0.42, 10)} c="#5a656e" p={[-0.15, 0.85, 0]} />
      <M g={boxG(0.08, 0.56, 0.52)} c="#1a222a" p={[0.92, 0.05, 0]} />
      {showRedStripe ? (
        <mesh geometry={boxG(0.18, 0.16, 0.29)} position={[-0.22, 0.54, 0]} material={coreMat("#e0364a", 0.55)} userData={{ outline: false }} />
      ) : null}
    </group>
  </group>
);

// Animated 3D steel claw ("Clementine") descending from Glomar Explorer
const SteelClaw: React.FC<{ p: V3; open?: number; snap?: number; s?: number }> = ({ p, open = 0.25, snap = 0, s = 1 }) => (
  <group position={p} scale={s}>
    {/* Heavy lift pipe extending up off-frame */}
    <M g={cylG(0.075, 0.075, 4.4, 12)} c="#58646e" p={[0, 2.4, 0]} />
    {/* Main horizontal beam */}
    <M g={boxG(2.1, 0.22, 0.36)} c="#d9b25a" p={[0, 0.2, 0]} />
    <M g={boxG(1.85, 0.12, 0.44)} c="#303c44" p={[0, 0.04, 0]} />
    {/* Left prong pair (stays intact) */}
    {[-0.68, -0.34].map((x, idx) => (
      <group key={`l${idx}`} position={[x, 0, 0]}>
        <group rotation={[0.16 + open * 0.65, 0, 0]} position={[0, 0, 0.2]}>
          <M g={boxG(0.1, 0.72, 0.1)} c="#8a96a0" p={[0, -0.34, 0]} />
          <M g={boxG(0.1, 0.38, 0.1)} c="#d9b25a" p={[0, -0.68, -0.14]} r={[-0.9, 0, 0]} />
        </group>
        <group rotation={[-(0.16 + open * 0.65), 0, 0]} position={[0, 0, -0.2]}>
          <M g={boxG(0.1, 0.72, 0.1)} c="#8a96a0" p={[0, -0.34, 0]} />
          <M g={boxG(0.1, 0.38, 0.1)} c="#d9b25a" p={[0, -0.68, 0.14]} r={[0.9, 0, 0]} />
        </group>
      </group>
    ))}
    {/* Right prong pair (snaps off & tumbles when snap > 0) */}
    <group position={[0.42 + snap * 1.15, -snap * 2.1, snap * 0.35]} rotation={[snap * 0.9, snap * 0.4, -snap * 1.35]}>
      {[0.0, 0.34].map((dx, idx) => (
        <group key={`r${idx}`} position={[dx, 0, 0]}>
          <group rotation={[0.16 + open * 0.65, 0, 0]} position={[0, 0, 0.2]}>
            <M g={boxG(0.1, 0.72, 0.1)} c="#8a96a0" p={[0, -0.34, 0]} />
            <M g={boxG(0.1, 0.38, 0.1)} c="#d9b25a" p={[0, -0.68, -0.14]} r={[-0.9, 0, 0]} />
          </group>
          <group rotation={[-(0.16 + open * 0.65), 0, 0]} position={[0, 0, -0.2]}>
            <M g={boxG(0.1, 0.72, 0.1)} c="#8a96a0" p={[0, -0.34, 0]} />
            <M g={boxG(0.1, 0.38, 0.1)} c="#d9b25a" p={[0, -0.68, 0.14]} r={[0.9, 0, 0]} />
          </group>
        </group>
      ))}
    </group>
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 17.90 s): Hook -> July 1974 Stamp -> K-129 Map -> Wreck & Codebooks
// =====================================================================================================
const CUTS1 = [0, 5.74, 7.64, 14.64, 17.90];

// A (0.00 - 5.74 s): "In 1974, the CIA built a giant claw ship to steal a sunken Soviet submarine."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 2.6, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 2.6, pos: [0.78, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 5.74, pos: [0.22, 1.16, 3.72], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [2.6, 0.012], [4.14, 0.016]], u);
  const C1 = perform(reg, "cia_chief", [{ t: -1, pose: "point", expr: "smug", yaw: -0.06 }, { t: 2.6, pose: "hold", expr: "stare", yaw: 0.1, talk: true, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141a20" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#16222c" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="1974 // CIA HEIST" target="STEAL A SUB" color="#45d4c8" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} mode="blueprint" />
        <pointLight position={[0, 2.6, 1.4]} color="#88f2ea" intensity={9.0} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#45d4c8" op={0.09} n={3} />
        <Cutout sprite={C1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CIA // PACIFIC 1974" />
        <LowerThird title="Giant Claw Ship" slug="TO STEAL A SOVIET SUB" u={u} at={0.14} out={5.35} />
      </>
    ),
  };
};

// B (5.74 - 7.64 s): "July 1974."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 1.9, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
  ],
];
const ShotDateCard = (u: number, t: number) => {
  const cam = handheld(camAt(DATE_CAM, u), t, 0.005, [[0.22, 0.018]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.2, 0.14] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c20" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1e242a" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Phone p={[0.42, 0.89, 0.18]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#d9b25a" intensity={8.5} distance={6} decay={2} />
        <Stamp text="JULY 1974" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.22) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CLASSIFICATION // TOP SECRET" />
        <LowerThird title="July 1974" slug="COLD WAR UNDERSEA HEIST" u={u} at={0.08} out={1.65} />
      </>
    ),
  };
};

// D (14.64 - 17.90 s): "Buried inside were nuclear missiles and top-secret codebooks."
const WRECK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.9, 1.42, 4.85], look: [0, 0.85, -0.8], fov: 47, roll: -2 },
    { t: 3.26, pos: [0.35, 1.24, 3.85], look: [0.05, 0.85, -0.8], fov: 42, roll: 1 },
  ],
];
const ShotWreckCargo = (u: number, t: number) => {
  const cam = handheld(camAt(WRECK_CAM, u), t, 0.006, [[0.84, 0.015]], u);
  const pulse = 0.5 + 0.5 * Math.sin(u * 6);
  return {
    cam,
    mood: ABYSS,
    focus: [0, 0.85, -0.8] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(20, 0.15, 14)} c="#0c1820" tex="stone" p={[0, -0.08, -0.5]} />
        <M g={boxG(20, 10, 0.3)} c="#06121a" tex="plaster" p={[0, 3.5, -4.0]} />
        <SubK129 p={[0.0, 0.52, -0.8]} rot={[0.06, 0.25, -0.08]} s={1.08} />
        {/* Glowing missile hatch beacon */}
        <mesh geometry={sphG(0.14 + pulse * 0.04, 14)} material={coreMat("#ff3c2a", 0.9 + pulse * 0.5)} position={[-0.25, 0.98, -0.55]} userData={{ outline: false }} />
        <pointLight position={[-0.4, 2.4, 1.2]} color="#45d4c8" intensity={11} distance={9} decay={2} />
        <Shafts from={[-0.6, 5.2, -0.5]} to={[0, 0.2, -0.8]} w={2.6} color="#45d4c8" op={0.14} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="K-129 // 16,500 FT DOWN" />
        <LowerThird title="Buried Inside" slug="MISSILES & CODEBOOKS" u={u} at={0.14} out={3.0} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (17.90 - 35.12 s): Azorian Stamp -> Howard Hughes -> Route Map -> Secret Claw -> Abyss Grab
// =====================================================================================================
const CUTS2 = [17.90, 21.62, 24.68, 28.42, 31.42, 35.12];

// E (17.90 - 21.62 s): "So the CIA hatched an insane heist: Project Azorian."
const HEIST_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.16, 4.5], look: [0, 1.28, -0.45], fov: 47, roll: 3 },
    { t: 3.72, pos: [0.12, 1.18, 3.3], look: [0, 1.36, -0.45], fov: 42, roll: -1 },
  ],
];
const ShotHeistPlan = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HEIST_CAM, u), t, 0.007, [[2.86, 0.02]], u);
  const C1 = perform(reg, "cia_chief", [{ t: -1, pose: "point", expr: "smug", yaw: 0.2 }, { t: 1.8, pose: "hips", expr: "angry", yaw: 0.04, dur: 0.4 }], u, t, 2);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.3 }], u, t + 0.4, 5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.32, -0.48] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c20" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1a242e" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="INSANE CIA HEIST" target="PROJECT AZORIAN" color="#d9b25a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.5]} color="#d9b25a" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={C1.sprite} p={[-0.44, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
        <Cutout sprite={E1.sprite} p={[0.5, 0.06, -0.52]} h={2.12} cam={cam.pos} lit flip squash={E1.squash} tilt={-E1.tilt} />
        <Stamp text="AZORIAN" p={[0.0, 1.72, 0.34]} w={0.94} k={cl((u - 2.86) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CODENAME // AZORIAN" />
        <LowerThird title="Project Azorian" slug="SECRET CIA SUB RECOVERY" u={u} at={0.14} out={3.45} />
      </>
    ),
  };
};

// F (21.62 - 24.68 s): "They hired billionaire Howard Hughes as the ultimate cover story."
const HUGHES_CAM: Key[][] = [
  [
    { t: 0, pos: [0.35, 1.18, 3.65], look: [0, 1.36, -0.55], fov: 44, roll: -2 },
    { t: 3.06, pos: [-0.08, 1.18, 3.05], look: [0, 1.38, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotHughesCover = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HUGHES_CAM, u), t, 0.005, [[1.14, 0.012]], u);
  const H1 = perform(reg, "hughes", [{ t: -1, pose: "hips", expr: "smug", yaw: -0.06 }, { t: 1.5, pose: "spread", expr: "happy", yaw: 0.06, talk: true, dur: 0.45 }], u, t, 4);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.7,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201812" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2a2016" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="THE COVER STORY" target="HOWARD HUGHES" color="#d9b25a" />
        <Desk p={[0, 0, 0.1]} s={1.1} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <pointLight position={[0, 2.5, 1.4]} color="#ffd490" intensity={10} distance={7} decay={2} castShadow />
        <Cutout sprite={H1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={H1.squash} tilt={H1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SUMMA CORP // COVER" />
        <LowerThird title="Howard Hughes" slug="ULTIMATE BILLIONAIRE DECOY" u={u} at={0.14} out={2.85} />
      </>
    ),
  };
};

// H (28.42 - 31.42 s): "In reality, its belly hid a secret steel claw."
const CLAW_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.8, 1.35, 5.1], look: [0, 1.45, -0.7], fov: 49, roll: -2 },
    { t: 3.0, pos: [0.32, 1.25, 4.15], look: [0, 1.4, -0.7], fov: 44, roll: 1 },
  ],
];
const ShotSecretClaw = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(CLAW_CAM, u), t, 0.007, [[1.9, 0.016]], u);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "point", expr: "stare", yaw: 0.25 }], u, t, 6);
  const drop = ease(u / 2.2) * 0.45;
  return {
    cam,
    mood: ABYSS,
    focus: [0, 1.4, -0.7] as V3,
    blur: 1.1,
    scene: (
      <>
        <M g={boxG(18, 0.1, 14)} c="#101820" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(18, 8, 0.3)} c="#14202a" tex="plaster" p={[0, 3.2, -3.2]} />
        {/* Moonpool bay overhead walls */}
        <M g={boxG(1.1, 5.0, 2.2)} c="#242e36" p={[-2.2, 2.6, -1.1]} />
        <M g={boxG(1.1, 5.0, 2.2)} c="#242e36" p={[2.2, 2.6, -1.1]} />
        <SteelClaw p={[0.15, 2.25 - drop, -0.75]} open={0.35 + 0.15 * Math.sin(u * 3)} s={0.95} />
        <pointLight position={[0, 2.8, 1.5]} color="#d9b25a" intensity={10} distance={9} decay={2} />
        <Shafts from={[0, 4.8, -0.7]} to={[0, 0.1, -0.7]} w={2.8} color="#45d4c8" op={0.12} n={3} />
        <Cutout sprite={E1.sprite} p={[-0.95, 0.06, -0.25]} h={1.85} cam={cam.pos} lit squash={E1.squash} tilt={E1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="GLOMAR MOONPOOL // SECRET" />
        <LowerThird title="Hidden Steel Claw" slug="INSIDE THE SHIP'S BELLY" u={u} at={0.14} out={2.8} />
      </>
    ),
  };
};

// I (31.42 - 35.12 s): "Over sixteen thousand feet down, the giant claw grabbed the wreck."
const GRAB_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.7, 1.55, 5.15], look: [0, 0.95, -0.75], fov: 49, roll: 2 },
    { t: 3.7, pos: [0.22, 1.25, 4.05], look: [0, 0.85, -0.75], fov: 44, roll: -1 },
  ],
];
const ShotGrabWreck = (u: number, t: number) => {
  const cam = handheld(camAt(GRAB_CAM, u), t, 0.008, [[2.68, 0.024]], u);
  const descend = ease(u / 2.68);
  const closeK = ease((u - 2.45) / 0.35);
  return {
    cam,
    mood: ABYSS,
    focus: [0, 0.85, -0.75] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(20, 0.15, 14)} c="#0a161e" tex="stone" p={[0, -0.08, -0.5]} />
        <M g={boxG(20, 10, 0.3)} c="#051018" tex="plaster" p={[0, 3.5, -4.0]} />
        <SubK129 p={[0, 0.45, -0.8]} rot={[0.02, 0.08, -0.03]} s={1.08} />
        <SteelClaw p={[0, mix(2.75, 1.02, descend), -0.8]} open={mix(0.62, 0.0, closeK)} s={1.04} />
        <pointLight position={[0, 3.2, 1.2]} color="#45d4c8" intensity={12} distance={10} decay={2} />
        <Shafts from={[0, 5.4, -0.6]} to={[0, 0.2, -0.8]} w={2.8} color="#45d4c8" op={0.16} n={4} />
      </>
    ),
    overlay: (
      <>
        <Slug text="DEPTH // 16,500 FEET" />
        <LowerThird title="Claw Locked On" slug="GRABBED SOVIET SUB K-129" u={u} at={0.14} out={3.5} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (35.12 - 47.23 s): Winches Groaning -> Claw Snaps -> Epilogue Map
// =====================================================================================================
const CUTS3 = [35.12, 38.34, 42.54, 47.23];

// J (35.12 - 38.34 s): "Winches groaned, slowly hauling the sub toward the surface."
const WINCH_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.36, 1.16, 3.65], look: [0, 1.38, -0.55], fov: 45, roll: -3 },
    { t: 3.22, pos: [0.1, 1.18, 3.05], look: [0, 1.4, -0.55], fov: 41, roll: 2 },
  ],
];
const ShotWinchHaul = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(WINCH_CAM, u), t, 0.011, [[0.3, 0.015], [1.6, 0.016], [2.7, 0.018]], u);
  const E1 = perform(reg, "engineer", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.08 }, { t: 1.5, pose: "facepalm", expr: "weary", yaw: -0.04, dur: 0.4 }], u, t, 6);
  const flash = 0.5 + 0.5 * Math.sin(u * 15);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201816" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2c1c18" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.08, 2.76, -2.0]} on={flash} />
        <SirenLamp p={[1.08, 2.76, -2.0]} on={1 - flash} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="WINCH TENSION" target="HAULING K-129" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <ConsolePanel p={[0.0, 0.86, 0.16]} yaw={0.0} s={0.72} mode="winch" />
        <pointLight position={[0, 2.5, 1.4]} color="#ff8050" intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={E1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={E1.squash} tilt={E1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="WINCHES // MAX LOAD" />
        <LowerThird title="Winches Groaned" slug="PULLING UP 1,750 TONS" u={u} at={0.14} out={3.0} />
      </>
    ),
  };
};

// K (38.34 - 42.54 s): "Suddenly, half the claw snapped, plunging most of the submarine back into the abyss."
const SNAP_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.55, 1.48, 4.95], look: [0, 1.25, -0.75], fov: 49, roll: 3 },
    { t: 4.2, pos: [0.3, 1.28, 4.25], look: [0, 0.9, -0.75], fov: 45, roll: -3 },
  ],
];
const ShotClawSnap = (u: number, t: number) => {
  const cam = handheld(camAt(SNAP_CAM, u), t, 0.012, [[1.22, 0.032], [1.98, 0.02]], u);
  const snapK = ease((u - 1.22) / 1.8);
  const flash = u >= 1.22 && u < 1.55 ? Math.exp(-(u - 1.22) * 9) : 0;
  return {
    cam,
    mood: ABYSS,
    focus: [0, 1.15, -0.75] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(20, 10, 0.3)} c="#040b12" tex="plaster" p={[0, 3.0, -4.0]} />
        <SubK129 p={[0, 1.12, -0.8]} rot={[0.02, 0.06, -0.02]} s={1.08} splitDrop={snapK} />
        <SteelClaw p={[0, 1.68, -0.8]} open={0.0} snap={snapK} s={1.04} />
        {flash > 0.02 ? (
          <mesh geometry={sphG(0.35 + (1 - flash) * 0.5, 14)} material={coreMat("#ff6430", 1.2 * flash)} position={[0.55, 1.55, -0.5]} userData={{ outline: false }} />
        ) : null}
        <pointLight position={[0, 2.8, 1.4]} color={flash > 0.1 ? "#ff6438" : "#45d4c8"} intensity={11 + flash * 12} distance={10} decay={2} />
        <Shafts from={[0, 5.2, -0.7]} to={[0, 0.2, -0.8]} w={2.6} color="#45d4c8" op={0.14} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="STRUCTURAL FAILURE" />
        <LowerThird title="The Claw Snapped" slug="MOST OF K-129 LOST" u={u} at={0.12} out={3.95} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1417 frames = 47.23 s)
// =====================================================================================================
export const AZORIAN_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 537 frames (0..536)
export const AzorianPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useAzorianSheets([PACIFIC]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 3 ? ShotWreckCargo(u, t) : null;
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
        <AzorianMapFrame sh={shotK129Map(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={AZORIAN_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("azorian_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const AZORIAN_PART2_START = AZORIAN_PART1_FRAMES; // 537
export const AZORIAN_PART2_FRAMES = Math.round(CUTS2[5] * FPS) - AZORIAN_PART2_START; // 517 frames (537..1053)
export const AzorianPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useAzorianSheets([PACIFIC]);
  const f = useCurrentFrame();
  const s = (AZORIAN_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : s < CUTS2[4] ? 3 : 4;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotHeistPlan(u, t, reg)
      : i === 1 ? ShotHughesCover(u, t, reg)
      : i === 3 ? ShotSecretClaw(u, t, reg)
      : i === 4 ? ShotGrabWreck(u, t)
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
        <AzorianMapFrame sh={shotGlomarRoute(u, s, CUTS2[3] - CUTS2[2])} id={i} />
      )}
      <Bars />
      <Captions captions={AZORIAN_CAPTIONS} baseFrame={AZORIAN_PART2_START} />
      {audio ? <Audio src={staticFile("azorian_narration.mp3")} startFrom={AZORIAN_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const AZORIAN_PART3_START = AZORIAN_PART2_START + AZORIAN_PART2_FRAMES; // 1054
export const AZORIAN_PART3_FRAMES = AZORIAN_TOTAL_FRAMES - AZORIAN_PART3_START; // 363 frames (1054..1416)
export const AzorianPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useAzorianSheets([PACIFIC]);
  const f = useCurrentFrame();
  const s = (AZORIAN_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotWinchHaul(u, t, reg) : i === 1 ? ShotClawSnap(u, t) : null;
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
        <AzorianMapFrame sh={shotAzorianEpilogue(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      )}
      <Bars />
      <Captions captions={AZORIAN_CAPTIONS} baseFrame={AZORIAN_PART3_START} />
      {audio ? <Audio src={staticFile("azorian_narration.mp3")} startFrom={AZORIAN_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
