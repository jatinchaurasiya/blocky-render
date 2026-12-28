// "1987: Mathias Rust — The Red Square Cessna" — 9:16 Vertical Short (1080x1920, 45.87s, 1376 frames).
//   Part 1 (0.00 - 16.50 s): Hook (Moscow + Cessna Panel) -> May 28 Stamp -> Helsinki Airfield -> Border Map
//   Part 2 (16.50 - 30.24 s): Soviet Radar Alert -> MiG-23 Intercept -> Hold Fire Stamp -> 400-Mi Flight Map
//   Part 3 (30.24 - 45.87 s): Red Square Bridge Landing -> Autographs -> Gorbachev Fired! -> Epilogue Map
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
  BALTIC, RustMapFrame, cl, ease, mix, mixV,
  shotBorderCross, shotFlightCorridor, shotRustEpilogue, useRustSheets,
} from "./RustMap";
import { RUST_CAPTIONS, RUST_TOTAL_FRAMES } from "./rustWords";

export const FPS = 30;
const W = 1080, H = 1920;
const SERIF = 'Georgia, "Times New Roman", serif';
const TYPE = '"Courier New", Courier, monospace';

// Warm Moscow dusk/sunset mood for Red Square & intercept shots
const SUNSET = {
  ...mk({
    note: "warm Moscow sunset over Red Square",
    hemi: ["#8e5a54", "#1c1214", 0.34],
    key: ["#ffb86c", 1.05, [0.45, 0.72, 0.35]],
    rim: ["#58a8e0", 1.1, [-0.55, 0.45, -0.7]],
    fill: ["#b85848", 0.24, [-0.7, 0.25, 0.4]],
    prac: ["#ffd080", 8, "#fff0c8"],
    fog: ["#2a161a", 0.032],
    sky: { top: "#181e38", mid: "#5c2e3c", bottom: "#d4724a", cloudColor: "#482632", cloudLit: "#f09c60", clouds: 0, stars: 0, rays: 0, horizon: 0.22, brush: 0.05, sun: { dir: [-0.25, 0.2, -1], color: "#ffd288", size: 8 }, sunOn: 0, moon: { dir: [-0.4, 0.45, -1], color: "#e6eaff", size: 4 }, moonOn: 0 },
    toon: { shadowTint: [0.82, 0.65, 0.85], hiTint: [1.1, 1.0, 0.84], rimColor: "#ffb878" },
    grade: { exposure: 0.98, contrast: 1.24, saturation: 1.1, shadowTint: "#28141c", highlightTint: "#ffd4a0", gain: "#fff2e0" },
    bloomTint: "#ff9e58",
    ink: "#120a0c",
    camFill: ["#a07868", 0.08],
    cast: { rim: ["#ffc078", 1.4], fill: ["#88b8e0", 0.35] },
  }),
  post: {
    ...NOIR.post,
    vignette: { amount: 0.54, softness: 0.62, color: "#12080a" },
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
  mathias: { hair: "short", hairColor: "#6e4c2e", glasses: true, outfit: { type: "hoodie", color: "#b82e2e", accent: "#f4f1ea" } },
  soviet_gen: { hair: "sides", hairColor: "#9c9890", hat: "cap", hatColor: "#303a2d", facial: "moustache", outfit: { type: "uniform", color: "#3d4635", accent: "#e0364a", medals: true } },
  soviet_op: { hair: "side", hairColor: "#2d2622", hat: "cap", hatColor: "#2c342e", outfit: { type: "uniform", color: "#2d352e", accent: "#f0be4a" } },
  tourist: { hair: "short", hairColor: "#3e322a", outfit: { type: "suit", color: "#3e4858", accent: "#f0be4a" } },
  gorbachev: { hair: "sides", hairColor: "#a8a49c", outfit: { type: "suit", color: "#1d222c", accent: "#c1272d" } },
};

// ------------------------------------------------------------------ 1987 Mathias Rust props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#f0be4a" }) => {
  const tex = canvasTex(`mr_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#1a1414";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a3c3c";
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

const panelTex = (mode: "flight" | "radar") =>
  canvasTex(`mr_panel_${mode}`, 512, 320, (g, w, h) => {
    g.fillStyle = mode === "radar" ? "#0b2016" : "#181822";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = mode === "radar" ? "#45f298" : "#f0be4a";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    if (mode === "radar") {
      // circular radar sweep
      g.strokeStyle = "rgba(69,242,152,0.45)";
      g.lineWidth = 3;
      g.beginPath(); g.arc(w / 2, 174, 88, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(w / 2, 174, 52, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(w / 2, 174); g.lineTo(w / 2 + 64, 118); g.stroke();
      // intruder blip
      g.fillStyle = "#ff4030";
      g.beginPath(); g.arc(w / 2 - 28, 146, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#45f298";
      g.font = '800 30px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("INTRUDER BLIP", w / 2, 56);
    } else {
      g.strokeStyle = "#f0be4a";
      g.lineWidth = 5;
      g.setLineDash([12, 10]);
      g.beginPath(); g.moveTo(64, 210); g.lineTo(420, 120); g.stroke();
      g.setLineDash([]);
      g.fillStyle = "#58d4ff";
      g.beginPath(); g.arc(64, 210, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#e0364a";
      g.beginPath(); g.arc(420, 120, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#f0be4a";
      g.font = '800 28px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("HELSINKI -> MOSCOW", w / 2, 56);
      g.fillStyle = "#fff";
      g.font = '800 34px Poppins, sans-serif';
      g.fillText("400+ MILES", w / 2, 274);
    }
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number; mode: "flight" | "radar" }> = ({ p, yaw = 0, s = 1, mode }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#1e222a" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={panelTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color={mode === "radar" ? "#45f298" : "#f0be4a"} intensity={3.0} distance={4.5} decay={2} />
  </group>
);

// Stylized 3D Cessna 172 Skyhawk (white + blue/red stripes + spinning propeller)
const Cessna: React.FC<{ p: V3; rot?: V3; s?: number; t?: number }> = ({ p, rot = [0, 0, 0], s = 1, t = 0 }) => (
  <group position={p} rotation={rot} scale={s}>
    {/* Fuselage */}
    <M g={cylG(0.18, 0.11, 1.55, 14)} c="#f4f1ea" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={boxG(0.68, 0.34, 0.32)} c="#f4f1ea" p={[0.25, 0.08, 0]} />
    <M g={boxG(0.28, 0.22, 0.33)} c="#26405c" p={[0.38, 0.15, 0]} /> {/* cockpit glass */}
    <M g={boxG(1.3, 0.07, 0.38)} c="#2874c8" p={[-0.08, -0.04, 0]} /> {/* blue stripe */}
    {/* High wing */}
    <M g={boxG(0.42, 0.05, 2.35)} c="#f4f1ea" p={[0.18, 0.28, 0]} />
    <M g={boxG(0.16, 0.06, 2.36)} c="#e0364a" p={[0.04, 0.28, 0]} />
    {/* Tail fin & stabilizer */}
    <M g={boxG(0.32, 0.46, 0.05)} c="#e0364a" p={[-0.74, 0.24, 0]} r={[0, 0, 0.28]} />
    <M g={boxG(0.24, 0.04, 0.78)} c="#f4f1ea" p={[-0.74, 0.04, 0]} />
    {/* Landing gear */}
    <M g={cylG(0.025, 0.025, 0.32, 8)} c="#303840" p={[0.18, -0.22, 0.22]} r={[0.4, 0, 0]} />
    <M g={cylG(0.025, 0.025, 0.32, 8)} c="#303840" p={[0.18, -0.22, -0.22]} r={[-0.4, 0, 0]} />
    <M g={cylG(0.07, 0.07, 0.06, 10)} c="#1c1c20" p={[0.18, -0.34, 0.3]} r={[Math.PI / 2, 0, 0]} />
    <M g={cylG(0.07, 0.07, 0.06, 10)} c="#1c1c20" p={[0.18, -0.34, -0.3]} r={[Math.PI / 2, 0, 0]} />
    {/* Spinning propeller */}
    <group position={[0.82, 0.0, 0]} rotation={[t * 28, 0, 0]}>
      <M g={boxG(0.04, 0.88, 0.08)} c="#202428" p={[0, 0, 0]} />
      <mesh geometry={sphG(0.07, 10)} position={[0.02, 0, 0]} userData={{ outline: false }}>
        <meshLambertMaterial color="#e0364a" />
      </mesh>
    </group>
  </group>
);

// Sleek Soviet MiG-23 interceptor silhouette
const MigJet: React.FC<{ p: V3; rot?: V3; s?: number; pulse?: number }> = ({ p, rot = [0, 0, 0], s = 1, pulse = 0.5 }) => (
  <group position={p} rotation={rot} scale={s}>
    <M g={cylG(0.14, 0.2, 2.2, 14)} c="#56626e" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={boxG(0.65, 0.06, 1.9)} c="#444e58" p={[-0.1, 0.02, 0]} r={[0, 0.35, 0]} />
    <M g={boxG(0.45, 0.58, 0.06)} c="#c1272d" p={[-0.95, 0.28, 0]} r={[0, 0, 0.32]} />
    <mesh geometry={sphG(0.19 + pulse * 0.06, 12)} material={coreMat("#ff6424", 0.95 + pulse * 0.4)} position={[-1.16, 0, 0]} userData={{ outline: false }} />
  </group>
);

// Stylized Kremlin wall + Saint Basil's colorful onion domes
const RedSquareBackdrop: React.FC<{ p: V3 }> = ({ p }) => (
  <group position={p}>
    {/* Red brick Kremlin wall */}
    <M g={boxG(14, 1.75, 0.4)} c="#8e2822" p={[0, 0.85, 0]} />
    {[-4.2, -2.8, -1.4, 0, 1.4, 2.8, 4.2].map((x) => (
      <M key={x} g={boxG(0.42, 0.48, 0.44)} c="#7a201c" p={[x, 1.92, 0]} />
    ))}
    {/* Central Spasskaya-style tower */}
    <M g={boxG(1.15, 3.6, 1.1)} c="#86241e" p={[-1.55, 2.2, -0.35]} />
    <M g={cylG(0.08, 0.62, 1.25, 4)} c="#1e5c3e" p={[-1.55, 4.55, -0.35]} r={[0, Math.PI / 4, 0]} />
    <mesh geometry={sphG(0.15, 12)} material={coreMat("#ff3020", 1.1)} position={[-1.55, 5.26, -0.35]} userData={{ outline: false }} />
    {/* St. Basil's iconic domes */}
    <M g={boxG(1.5, 2.5, 1.2)} c="#a83228" p={[1.45, 1.7, -0.45]} />
    <mesh geometry={sphG(0.46, 16)} position={[1.45, 3.25, -0.45]} userData={{ outline: false }}>
      <meshLambertMaterial color="#e0364a" />
    </mesh>
    <mesh geometry={sphG(0.32, 14)} position={[0.75, 2.75, -0.35]} userData={{ outline: false }}>
      <meshLambertMaterial color="#2a86c8" />
    </mesh>
    <mesh geometry={sphG(0.32, 14)} position={[2.15, 2.75, -0.35]} userData={{ outline: false }}>
      <meshLambertMaterial color="#f0be4a" />
    </mesh>
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 16.50 s): Hook -> May 28 Stamp -> Helsinki Airfield -> Border Map
// =====================================================================================================
const CUTS1 = [0, 6.70, 8.58, 12.20, 16.50];

// A (0.00 - 6.70 s): "In 1987, an eighteen-year-old pilot flew a tiny Cessna straight into Moscow and parked outside Red Square."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 3.28, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 3.28, pos: [0.76, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 6.7, pos: [0.22, 1.16, 3.72], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [3.28, 0.014], [5.16, 0.016]], u);
  const M1 = perform(reg, "mathias", [{ t: -1, pose: "point", expr: "smug", yaw: -0.06 }, { t: 3.28, pose: "cheer", expr: "happy", yaw: 0.08, wag: 10, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2a1a1c" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="1987 // RED SQUARE" target="CESSNA VS USSR" color="#f0be4a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} mode="flight" />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd088" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#f0be4a" op={0.09} n={3} />
        <Cutout sprite={M1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={M1.squash} tilt={M1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MOSCOW // 28 MAY 1987" />
        <LowerThird title="Tiny Cessna" slug="PARKED OUTSIDE RED SQUARE" u={u} at={0.14} out={6.3} />
      </>
    ),
  };
};

// B (6.70 - 8.58 s): "May twenty-eighth, 1987."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 1.88, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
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
        <M g={boxG(14, 0.1, 10)} c="#1e1a18" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#28201c" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Phone p={[0.42, 0.89, 0.18]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="MAY 28, 1987" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.22) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BORDER GUARDS DAY // USSR" />
        <LowerThird title="May 28th, 1987" slug="COLD WAR EMBARRASSMENT" u={u} at={0.08} out={1.65} />
      </>
    ),
  };
};

// C (8.58 - 12.20 s): "Mathias Rust rented a small propeller plane in Helsinki, Finland."
const HELSINKI_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.32, 4.9], look: [0, 1.05, -0.6], fov: 49, roll: -2 },
    { t: 3.62, pos: [0.35, 1.24, 4.0], look: [0, 1.1, -0.6], fov: 45, roll: 1 },
  ],
];
const ShotHelsinki = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HELSINKI_CAM, u), t, 0.006, [[0.6, 0.01]], u);
  const M1 = perform(reg, "mathias", [{ t: -1, pose: "hips", expr: "happy", yaw: 0.2 }], u, t, 3);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.05, -0.6] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(18, 0.12, 12)} c="#20262c" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(18, 8, 0.3)} c="#1c2a3c" tex="plaster" p={[0, 3.2, -3.4]} />
        <Cessna p={[0.35, 0.44, -0.85]} rot={[0.04, -0.45, 0]} s={1.08} t={u} />
        <pointLight position={[0, 3.0, 1.6]} color="#ffe4b0" intensity={10} distance={9} decay={2} />
        <Cutout sprite={M1.sprite} p={[-0.78, 0.06, -0.25]} h={2.02} cam={cam.pos} lit squash={M1.squash} tilt={M1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MALMI AIRPORT // HELSINKI" />
        <LowerThird title="Mathias Rust, 18" slug="RENTED A CESSNA 172" u={u} at={0.14} out={3.4} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (16.50 - 30.24 s): Radar Alert -> MiG-23 Intercept -> Hold Fire -> 400-Mile Flight Map
// =====================================================================================================
const CUTS2 = [16.50, 18.84, 23.34, 25.74, 30.24];

// E (16.50 - 18.84 s): "Soviet radar spotted him almost immediately."
const RADAR_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.45, 1.16, 3.85], look: [0, 1.36, -0.55], fov: 45, roll: 3 },
    { t: 2.34, pos: [0.1, 1.16, 3.2], look: [0, 1.38, -0.55], fov: 42, roll: -1 },
  ],
];
const ShotSovietRadar = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(RADAR_CAM, u), t, 0.009, [[0.66, 0.018]], u);
  const O1 = perform(reg, "soviet_op", [{ t: -1, pose: "point", expr: "shocked", yaw: 0.12 }], u, t, 5);
  const flash = 0.5 + 0.5 * Math.sin(u * 15);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1c1a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#28221e" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.08, 2.76, -2.0]} on={flash} />
        <SirenLamp p={[1.08, 2.76, -2.0]} on={1 - flash} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="AIR DEFENSE" target="BLIP DETECTED" color="#45f298" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <ConsolePanel p={[0.0, 0.86, 0.16]} yaw={0} s={0.72} mode="radar" />
        <pointLight position={[0, 2.5, 1.5]} color="#88ffb8" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={O1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SOVIET PVO // RADAR" />
        <LowerThird title="Spotted on Radar" slug="ALMOST IMMEDIATELY" u={u} at={0.1} out={2.15} />
      </>
    ),
  };
};

// F (18.84 - 23.34 s): "Fighter jets scrambled, roared right beside his wings, and stared in confusion."
const MIG_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.9, 1.45, 5.1], look: [0, 1.45, -0.8], fov: 49, roll: -3 },
    { t: 4.5, pos: [0.35, 1.35, 4.25], look: [0.1, 1.45, -0.8], fov: 45, roll: 2 },
  ],
];
const ShotMigIntercept = (u: number, t: number) => {
  const cam = handheld(camAt(MIG_CAM, u), t, 0.009, [[0.52, 0.02], [2.2, 0.014]], u);
  const jetX = mix(-2.8, 0.35, ease((u - 0.1) / 2.2));
  const pulse = 0.5 + 0.5 * Math.sin(u * 18);
  return {
    cam,
    mood: SUNSET,
    focus: [0, 1.45, -0.8] as V3,
    blur: 0.8,
    scene: (
      <>
        <M g={boxG(22, 12, 0.3)} c="#283452" tex="plaster" p={[0, 3.0, -4.0]} />
        {/* Tiny Cessna cruising calmly */}
        <Cessna p={[0.32, 1.95 + Math.sin(u * 2.4) * 0.08, -0.6]} rot={[0.04, -0.18, 0.06 * Math.sin(u * 2.2)]} s={0.96} t={u} />
        {/* MiG-23 interceptor roaring alongside */}
        <MigJet p={[jetX, 1.15, -1.2]} rot={[0.02, -0.18, 0.08]} s={1.06} pulse={pulse} />
        <pointLight position={[0, 2.8, 1.6]} color="#ffc888" intensity={11} distance={10} decay={2} />
        <Shafts from={[-1.4, 4.6, -1.5]} to={[0.4, 0.4, -0.8]} w={2.8} color="#ffb870" op={0.11} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="INTERCEPT // MIG-23" />
        <LowerThird title="Fighter Jets Scrambled" slug="STARED IN TOTAL CONFUSION" u={u} at={0.14} out={4.2} />
      </>
    ),
  };
};

// G (23.34 - 25.74 s): "Some thought he was a friendly trainer, and nobody dared shoot."
const HOLD_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.18, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: 2 },
    { t: 2.4, pos: [0.08, 1.18, 3.0], look: [0, 1.4, -0.55], fov: 41, roll: -1 },
  ],
];
const ShotHoldFire = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOLD_CAM, u), t, 0.006, [[1.6, 0.02]], u);
  const G1 = perform(reg, "soviet_gen", [{ t: -1, pose: "facepalm", expr: "weary", yaw: 0.05 }, { t: 1.2, pose: "hips", expr: "shocked", yaw: -0.05, dur: 0.4 }], u, t, 4);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a18" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2e1e1c" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="SHOOTDOWN ORDER" target="NOBODY DARED" color="#f0be4a" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <Phone p={[0.45, 0.84, 0.16]} yaw={-0.3} s={1.2} />
        <pointLight position={[0, 2.4, 1.4]} color="#ffb87c" intensity={10} distance={7} decay={2} castShadow />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
        <Stamp text="HOLD FIRE" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 1.6) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="COMMAND // CONFUSION" />
        <LowerThird title="Nobody Dared Shoot" slug="THOUGHT HE WAS FRIENDLY" u={u} at={0.08} out={2.2} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (30.24 - 45.87 s): Red Square Landing -> Autographs -> Gorbachev Fired! -> Epilogue Map
// =====================================================================================================
const CUTS3 = [30.24, 35.14, 38.06, 41.78, 45.87];

// I (30.24 - 35.14 s): "At sunset, he circled Saint Basil's Cathedral and landed right on the bridge beside Red Square."
const LAND_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.48, 5.25], look: [0, 1.35, -1.2], fov: 50, roll: -2 },
    { t: 4.9, pos: [0.25, 1.25, 4.35], look: [0, 1.2, -1.2], fov: 46, roll: 1 },
  ],
];
const ShotRedSquareLanding = (u: number, t: number) => {
  const cam = handheld(camAt(LAND_CAM, u), t, 0.007, [[2.66, 0.02]], u);
  const landK = ease(u / 2.66);
  const rollOut = ease((u - 2.66) / 1.8);
  return {
    cam,
    mood: SUNSET,
    focus: [0, 1.25, -1.2] as V3,
    blur: 0.9,
    scene: (
      <>
        {/* Bridge pavement */}
        <M g={boxG(20, 0.12, 10)} c="#2a2422" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(20, 10, 0.3)} c="#3a2028" tex="plaster" p={[0, 4.2, -3.6]} />
        <RedSquareBackdrop p={[0, 0, -2.5]} />
        <Cessna
          p={[mix(-1.4, 0.15, landK) + rollOut * 0.45, mix(2.55, 0.44, landK), -0.4]}
          rot={[0, -0.1, mix(0.18, 0.0, landK)]}
          s={1.08}
          t={u}
        />
        <pointLight position={[0, 3.2, 1.8]} color="#ffbe78" intensity={11} distance={10} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MOSCOW // 7:15 PM" />
        <LowerThird title="Touchdown!" slug="RIGHT BESIDE RED SQUARE" u={u} at={0.14} out={4.6} />
      </>
    ),
  };
};

// J (35.14 - 38.06 s): "Shocked tourists watched him step out and sign autographs."
const AUTO_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.82, 1.16, 4.65], look: [0, 1.26, -0.45], fov: 48, roll: 2 },
    { t: 2.92, pos: [0.12, 1.18, 3.85], look: [0, 1.32, -0.45], fov: 44, roll: -1 },
  ],
];
const ShotAutographs = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(AUTO_CAM, u), t, 0.006, [[1.8, 0.012]], u);
  const M1 = perform(reg, "mathias", [{ t: -1, pose: "cheer", expr: "happy", yaw: 0.2, wag: 10, hop: 0.12 }], u, t, 2);
  const T1 = perform(reg, "tourist", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.35 }], u, t + 0.4, 5);
  return {
    cam,
    mood: SUNSET,
    focus: [0, 1.28, -0.45] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(20, 0.12, 10)} c="#2a2422" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(20, 10, 0.3)} c="#341e26" tex="plaster" p={[0, 4.2, -3.6]} />
        <RedSquareBackdrop p={[0, 0, -2.5]} />
        <pointLight position={[0, 2.8, 1.8]} color="#ffd490" intensity={11} distance={9} decay={2} castShadow />
        <Cutout sprite={M1.sprite} p={[-0.48, 0.06, -0.45]} h={2.15} cam={cam.pos} shadow={false} lit squash={M1.squash} tilt={M1.tilt} hop={M1.hop} />
        <Cutout sprite={T1.sprite} p={[0.52, 0.06, -0.42]} h={2.1} cam={cam.pos} lit flip squash={T1.squash} tilt={-T1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="RED SQUARE // CROWD" />
        <LowerThird title="Signing Autographs" slug="STUNNED MOSCOW TOURISTS" u={u} at={0.12} out={2.7} />
      </>
    ),
  };
};

// K (38.06 - 41.78 s): "By morning, Gorbachev had fired his defense minister and air defense chief."
const FIRE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.3, 1.16, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: -2 },
    { t: 3.72, pos: [0.08, 1.16, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotGorbachevFired = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(FIRE_CAM, u), t, 0.007, [[1.26, 0.022]], u);
  const G1 = perform(reg, "gorbachev", [{ t: -1, pose: "point", expr: "angry", yaw: 0.08 }, { t: 1.5, pose: "hips", expr: "angry", yaw: -0.04, dur: 0.4 }], u, t, 7);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#30181a" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="THE NEXT MORNING" target="DEFENSE CHIEFS" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <pointLight position={[0, 2.5, 1.5]} color="#ff9068" intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
        <Stamp text="FIRED!" p={[0.0, 1.72, 0.34]} w={0.94} k={cl((u - 1.26) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="KREMLIN // FALLOUT" />
        <LowerThird title="Gorbachev's Purge" slug="TOP GENERALS DISMISSED" u={u} at={0.12} out={3.5} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1376 frames = 45.87 s)
// =====================================================================================================
export const RUST_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 495 frames (0..494)
export const RustPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useRustSheets([BALTIC]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 2 ? ShotHelsinki(u, t, reg) : null;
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
        <RustMapFrame sh={shotBorderCross(u, s, CUTS1[4] - CUTS1[3])} id={i} />
      )}
      <Bars />
      <Captions captions={RUST_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("rust_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const RUST_PART2_START = RUST_PART1_FRAMES; // 495
export const RUST_PART2_FRAMES = Math.round(CUTS2[4] * FPS) - RUST_PART2_START; // 412 frames (495..906)
export const RustPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useRustSheets([BALTIC]);
  const f = useCurrentFrame();
  const s = (RUST_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : 3;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotSovietRadar(u, t, reg)
      : i === 1 ? ShotMigIntercept(u, t)
      : i === 2 ? ShotHoldFire(u, t, reg)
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
        <RustMapFrame sh={shotFlightCorridor(u, s, CUTS2[4] - CUTS2[3])} id={i} />
      )}
      <Bars />
      <Captions captions={RUST_CAPTIONS} baseFrame={RUST_PART2_START} />
      {audio ? <Audio src={staticFile("rust_narration.mp3")} startFrom={RUST_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const RUST_PART3_START = RUST_PART2_START + RUST_PART2_FRAMES; // 907
export const RUST_PART3_FRAMES = RUST_TOTAL_FRAMES - RUST_PART3_START; // 469 frames (907..1375)
export const RustPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useRustSheets([BALTIC]);
  const f = useCurrentFrame();
  const s = (RUST_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotRedSquareLanding(u, t)
      : i === 1 ? ShotAutographs(u, t, reg)
      : i === 2 ? ShotGorbachevFired(u, t, reg)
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
        <RustMapFrame sh={shotRustEpilogue(u, s, CUTS3[4] - CUTS3[3])} id={i} />
      )}
      <Bars />
      <Captions captions={RUST_CAPTIONS} baseFrame={RUST_PART3_START} />
      {audio ? <Audio src={staticFile("rust_narration.mp3")} startFrom={RUST_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
