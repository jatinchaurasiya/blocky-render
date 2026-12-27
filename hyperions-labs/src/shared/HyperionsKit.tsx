// Shared visual kit for ALL Hyperions Labs 9:16 Shorts.
// Keeps the exact same look, lighting, fonts, stamps, and acting grammar across every story/script.
import React from "react";
import { Img, staticFile } from "remotion";
import { charLive } from "../engine/gulf/rig2d.gen";
import { hashKey } from "../engine/gulf/Cutout";
import { canvasTex } from "../engine/inkbeat/core/kit";
import type { Cam } from "../engine/inkbeat/core/View";
import type { V3 } from "../engine/inkbeat/types";

export const FPS = 30;
export const W = 1080;
export const H = 1920;
export const FONT = 'Poppins, "Noto Sans Devanagari", Helvetica, Arial, sans-serif';
export const TYPE = '"Courier New", Courier, monospace';

// ------------------------------------------------------------------ math & camera
export const cl = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};
export const back = (x: number) => {
  const t = cl(x), c = 2.2;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixV = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

export type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
export const camAt = (setups: Key[][], u: number): Cam => {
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

export const handheld = (c: Cam, t: number, amp: number, hits: [number, number][] = [], u = 0): Cam => {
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

// ------------------------------------------------------------------ Unicode-safe rubber stamp (supports ₹ + Devanagari)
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

export const HypStamp: React.FC<{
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

// ------------------------------------------------------------------ shared cast & acting rig
export const CAST: Record<string, Record<string, unknown>> = {
  doctor: { hair: "side", hairColor: "#26201e", glasses: true, facial: "moustache", outfit: { type: "suit", color: "#e8eef5", accent: "#0e9f6e", pants: "#2b3948" } },
  inspector: { hair: "sides", hairColor: "#787a82", glasses: true, outfit: { type: "suit", color: "#2d3545", accent: "#c8232c", db: true } },
  patient: { hair: "short", hairColor: "#2a201b", outfit: { type: "hoodie", color: "#35557a", accent: "#93c5fd" } },
  builder: { hair: "curly", hairColor: "#1f1b1a", outfit: { type: "hoodie", color: "#0c352e", accent: "#45f298" } },
  owner: { hair: "side", hairColor: "#2b2420", outfit: { type: "suit", color: "#283548", accent: "#45f298", pants: "#1c2430" } },
};

export type Beat = {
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
export type Reg = Record<string, string>;
const ANT = 0.2;

export const perform = (reg: Reg, who: string, beats: Beat[], u: number, t: number, seed: number, hits: number[] = []) => {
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

// ------------------------------------------------------------------ 9:16 overlays
export const LowerThird: React.FC<{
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

export const Slug: React.FC<{ text: string; color?: string }> = ({ text, color = "rgba(243,236,220,.82)" }) => (
  <div style={{ position: "absolute", right: 44, top: 64, font: `700 22px ${TYPE}`, letterSpacing: "0.12em", color, textShadow: "0 2px 10px rgba(0,0,0,.92)" }}>{text}</div>
);

export const BRAND = {
  name: "Hyperion Labs",
  handle: "@HyperionLabs",
  tagline: "Build. Automate. Scale.",
  violet: "#8B5CF6",
  indigo: "#4F46E5",
  blue: "#3B82F6",
  obsidian: "#07070E",
};

export const BrandPill: React.FC<{ label?: string }> = ({ label = "HYPERION LABS" }) => (
  <div
    style={{
      position: "absolute",
      left: 44,
      top: 52,
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "7px 18px 7px 11px",
      borderRadius: 999,
      background: "rgba(7,7,14,0.86)",
      border: "2px solid #8B5CF6",
      boxShadow: "0 4px 18px rgba(124,58,237,0.35)",
      font: `800 18px ${FONT}`,
      letterSpacing: "0.1em",
      color: "#FFFFFF",
      pointerEvents: "none",
    }}
  >
    <Img
      src={staticFile("brand/hyperion-mark-h.png")}
      style={{ width: 26, height: 26, objectFit: "contain", display: "block" }}
    />
    <span>{label}</span>
  </div>
);
