// "1986: Chernobyl's 3 Divers" — 9:16 Vertical Short (1080x1920, 51.90s, 1557 frames).
//   Part 1 (0.00 - 16.52 s): Hook -> May 1986 Stamp -> Reactor 4 Map -> Molten Core & Flooded Basement
//   Part 2 (16.52 - 36.28 s): Steam Explosion Threat -> Europe Fallout Map -> Order -> 3 Volunteers -> Wading Into Darkness
//   Part 3 (36.28 - 51.90 s): Flashlights Die -> Blindly Open Valves -> Tanks Drained / Mission Complete -> Epilogue Map
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { Desk } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  CHERNOBYL, ChernobylMapFrame, EUROPE_EAST, cl, ease, mix, mixV,
  shotChernobylEpilogue, shotEuropeThreat, shotReactorMap, useChernobylSheets,
} from "./ChernobylMap";
import { CHERNOBYL_CAPTIONS, CHERNOBYL_TOTAL_FRAMES } from "./chernobylWords";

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
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#58f28a", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#58f28a", marginTop: 8, height: 28 }}>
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
  ananenko: { hair: "short", hairColor: "#3c322b", hat: "helmet", hatColor: "#26323a", outfit: { type: "hoodie", color: "#1d2a30", accent: "#58f28a" } },
  bespalov: { hair: "side", hairColor: "#4f4338", glasses: true, outfit: { type: "hoodie", color: "#1f2c2a", accent: "#d9b25a" } },
  baranov: { hair: "short", hairColor: "#2a2522", facial: "moustache", outfit: { type: "hoodie", color: "#252b34", accent: "#e04238" } },
  scientist: { hair: "sides", hairColor: "#8c8882", glasses: true, outfit: { type: "suit", color: "#34383e", accent: "#c8322c" } },
};

// ------------------------------------------------------------------ Chernobyl reactor / basement props
const ValveWheel: React.FC<{ p: V3; rot?: number; s?: number; color?: string }> = ({ p, rot = 0, s = 1, color = "#c8382e" }) => (
  <group position={p} scale={s}>
    {/* vertical pipe trunk */}
    <M g={cylG(0.11, 0.11, 2.2, 16)} c="#4a5258" p={[0, 0, -0.22]} />
    {/* valve stem */}
    <M g={cylG(0.05, 0.05, 0.28, 12)} c="#7a828a" p={[0, 0, -0.06]} r={[Math.PI / 2, 0, 0]} />
    {/* rotating wheel */}
    <group rotation={[0, 0, rot]}>
      <M g={cylG(0.32, 0.32, 0.055, 20)} c={color} p={[0, 0, 0.08]} r={[Math.PI / 2, 0, 0]} />
      <M g={cylG(0.22, 0.22, 0.062, 18)} c="#14181a" p={[0, 0, 0.08]} r={[Math.PI / 2, 0, 0]} />
      <M g={boxG(0.62, 0.055, 0.065)} c={color} p={[0, 0, 0.08]} />
      <M g={boxG(0.055, 0.62, 0.065)} c={color} p={[0, 0, 0.08]} />
    </group>
  </group>
);

const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#58f28a" }) => {
  const tex = canvasTex(`ch_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#121a18";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#6e7a6e";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#1e2420" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.048]} userData={{ outline: false }}>
        <planeGeometry args={[2.15, 1.28]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

// =====================================================================================================
// PART 1 (0.00 - 16.52 s): Hook -> May 1986 -> Reactor 4 Map -> Molten Core & Flooded Tanks
// =====================================================================================================
const CUTS1 = [0, 4.58, 6.10, 9.60, 16.52];

// A (0.00 - 4.58 s): "Three men walked into pitch-black radioactive water to stop a second Chernobyl blast."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.18, 4.65], look: [0, 1.28, -0.45], fov: 48, roll: 3 },
    { t: 2.18, pos: [0.1, 1.16, 4.05], look: [0, 1.3, -0.45], fov: 44, roll: -1 },
  ],
  [
    { t: 2.18, pos: [0.3, 1.14, 3.15], look: [0, 1.38, -0.52], fov: 40, roll: -2 },
    { t: 4.58, pos: [-0.08, 1.16, 2.75], look: [0, 1.4, -0.52], fov: 37, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [2.18, 0.012], [3.9, 0.018]], u);
  const A = perform(reg, "ananenko", [{ t: -1, pose: "hold", expr: "stare", yaw: 0.05 }, { t: 1.4, pose: "point", expr: "shocked", yaw: 0.1, talk: true, dur: 0.45 }], u, t, 2);
  const B = perform(reg, "bespalov", [{ t: -1, pose: "hips", expr: "suspicious", yaw: 0.25 }], u, t + 0.4, 5);
  const C = perform(reg, "baranov", [{ t: -1, pose: "hold", expr: "angry", yaw: -0.25 }], u, t + 0.8, 8);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#10221c" tex="stone" p={[0, -0.05, 0]} />
        {/* glowing murky radioactive water floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.28, 0]} userData={{ outline: false }}>
          <planeGeometry args={[14, 10]} />
          <meshBasicMaterial color="#184a2c" transparent opacity={0.62} />
        </mesh>
        <M g={boxG(14, 6, 0.3)} c="#1a2220" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="REACTOR NO. 4" target="3 DIVERS" color="#58f28a" />
        <pointLight position={[0, 2.6, 1.4]} color="#88ffb0" intensity={8.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.2, -0.8]} w={2.8} color="#58f28a" op={0.09} n={4} />
        {u < 2.18 ? (
          <>
            <Cutout sprite={B.sprite} p={[-0.78, 0.08, -0.78]} h={2.06} cam={cam.pos} lit squash={B.squash} tilt={B.tilt} />
            <Cutout sprite={C.sprite} p={[0.78, 0.08, -0.76]} h={2.1} cam={cam.pos} lit flip squash={C.squash} tilt={-C.tilt} />
          </>
        ) : null}
        <Cutout sprite={A.sprite} p={[0, 0.08, -0.52]} h={2.2} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CHERNOBYL // MAY 1986" />
        <LowerThird title="Chernobyl's 3 Divers" slug="TO STOP A SECOND BLAST" u={u} at={0.16} out={4.3} />
      </>
    ),
  };
};

// B (4.58 - 6.10 s): "May 1986."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 1.52, pos: [0.12, 1.28, 3.1], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
  ],
];
const ShotDateCard = (u: number, t: number) => {
  const cam = handheld(camAt(DATE_CAM, u), t, 0.005, [[0.16, 0.02]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.2, 0.14] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141a18" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1c2420" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.74, 0.88, 0.05]} yaw={0.48} power={10} />
        <ValveWheel p={[0.35, 1.25, -0.25]} rot={u * 0.4} s={0.9} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#aaffc0" intensity={8} distance={6} decay={2} />
        <Stamp text="MAY 1986" p={[0, 1.65, 0.32]} w={0.94} k={cl((u - 0.16) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PRIPYAT // SOVIET UKRAINE" />
        <LowerThird title="May 1986" slug="DAYS AFTER EXPLOSION" u={u} at={0.08} out={1.38} />
      </>
    ),
  };
};

// D (9.60 - 16.52 s): "A molten radioactive mass was burning straight down through concrete. Right beneath it sat flooded basement tanks filled with water."
const CORE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 2.25, 4.55], look: [0, 1.85, -0.3], fov: 46, roll: -2 },
    { t: 3.76, pos: [0.15, 1.55, 4.1], look: [0, 1.2, -0.3], fov: 44, roll: 1 },
  ],
  [
    { t: 3.76, pos: [0.45, 0.95, 3.85], look: [0, 0.78, -0.3], fov: 45, roll: 2 },
    { t: 6.92, pos: [-0.15, 1.05, 3.3], look: [0, 0.85, -0.3], fov: 42, roll: -1 },
  ],
];
const ShotMoltenCore = (u: number, t: number) => {
  const cam = handheld(camAt(CORE_CAM, u), t, 0.008, [[0.1, 0.014], [3.76, 0.012]], u);
  const melt = ease(u / 5.5);
  const pulse = 0.5 + 0.5 * Math.sin(u * 10);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.3] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#14181a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 7, 0.3)} c="#201a1a" tex="plaster" p={[0, 3.5, -2.5]} />
        {/* concrete slab dividing reactor floor from basement water */}
        <M g={boxG(4.2, 0.38, 2.6)} c="#4e5250" p={[0, 1.65, -0.3]} />
        {/* glowing molten corium burning downward */}
        <mesh geometry={sphG(0.68 + pulse * 0.08, 18)} scale={[1.3, 0.55 + melt * 0.55, 1.1]} position={[0, 2.02 - melt * 0.42, -0.25]} material={coreMat("#ff5a1f", 0.95 + pulse * 0.45)} userData={{ outline: false }} />
        <pointLight position={[0, 1.9 - melt * 0.3, 0.6]} color="#ff6024" intensity={11 + pulse * 4} distance={7.5} decay={2} />
        {/* flooded bubbler tank underneath */}
        <M g={boxG(3.8, 0.85, 2.2)} c="#164642" p={[0, 0.42, -0.3]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.86, -0.3]} userData={{ outline: false }}>
          <planeGeometry args={[3.72, 2.12]} />
          <meshBasicMaterial color="#24887c" />
        </mesh>
        <pointLight position={[0, 1.1, 0.8]} color="#38e6c8" intensity={5.5} distance={6} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BELOW CORE // BUBBLER POOLS" />
        <LowerThird title="Molten Mass" slug="BURNING TOWARD WATER" u={u} at={0.18} out={6.5} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (16.52 - 36.28 s): Steam Explosion -> Europe Map -> Valves Order -> 3 Volunteers -> Wading
// =====================================================================================================
const CUTS2 = [16.52, 20.44, 23.46, 26.42, 32.08, 36.28];

// E (16.52 - 20.44 s): "If that lava hit the water, scientists feared a colossal steam explosion."
const STEAM_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.3, 1.18, 3.25], look: [0, 1.42, -0.58], fov: 44, roll: -3 },
    { t: 3.92, pos: [0.08, 1.16, 2.85], look: [0, 1.44, -0.58], fov: 40, roll: 1 },
  ],
];
const ShotSteamThreat = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(STEAM_CAM, u), t, 0.008, [[2.42, 0.02]], u);
  const S1 = perform(reg, "scientist", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.08 }, { t: 1.5, pose: "point", expr: "angry", yaw: -0.05, talk: true, wag: 8, dur: 0.45 }], u, t, 3);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.42, -0.58] as V3,
    blur: 1.8,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a1a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#301e1e" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="CORE + WATER" target="STEAM BLAST" color="#ff4e38" />
        <pointLight position={[0, 2.5, 1.4]} color="#ff9258" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.2, -1.0]} w={2.6} color="#ff5838" op={0.1} n={3} />
        <Cutout sprite={S1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={S1.squash} tilt={S1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="THERMAL RISK // CRITICAL" />
        <LowerThird title="Steam Explosion" slug="CATASTROPHIC CHAIN BLAST" u={u} at={0.16} out={3.65} />
      </>
    ),
  };
};

// G (23.46 - 26.42 s): "Someone had to go under the core and open two drain valves by hand."
const ORDER_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.75, 1.15, 4.2], look: [0, 1.25, -0.4], fov: 46, roll: 2 },
    { t: 2.96, pos: [0.1, 1.18, 3.45], look: [0, 1.28, -0.4], fov: 42, roll: -1 },
  ],
];
const ShotValvesOrder = (u: number, t: number) => {
  const cam = handheld(camAt(ORDER_CAM, u), t, 0.006, [[1.5, 0.012]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.28, -0.35] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141a18" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1d2422" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="MANUAL DRAIN" target="2 VALVES" color="#d9b25a" />
        <ValveWheel p={[-0.48, 1.22, -0.35]} rot={u * 0.2} s={0.95} color="#c8382e" />
        <ValveWheel p={[0.48, 1.22, -0.35]} rot={-u * 0.2} s={0.95} color="#c8382e" />
        <pointLight position={[0, 2.2, 1.4]} color="#ffd098" intensity={9} distance={7} decay={2} />
        <Shafts from={[-0.8, 4.2, -1.2]} to={[0, 0.2, -0.4]} w={2.4} color="#58f28a" op={0.07} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SUB-LEVEL CORRIDOR // 00" />
        <LowerThird title="Two Drain Valves" slug="OPENED ONLY BY HAND" u={u} at={0.14} out={2.75} />
      </>
    ),
  };
};

// H (26.42 - 32.08 s): "Three engineers volunteered: Alexei Ananenko, Valeri Bespalov, and Boris Baranov."
const VOL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.45, 1.16, 4.95], look: [0, 1.28, -0.5], fov: 49, roll: -2 },
    { t: 5.66, pos: [0.22, 1.18, 4.35], look: [0, 1.3, -0.5], fov: 45, roll: 1 },
  ],
];
const ShotThreeVolunteers = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(VOL_CAM, u), t, 0.006, [[1.98, 0.012], [3.12, 0.012], [4.48, 0.012]], u);
  const A = perform(reg, "ananenko", [{ t: -1, pose: "hips", expr: "neutral", yaw: 0.1 }, { t: 1.98, pose: "point", expr: "stare", yaw: 0.05, dur: 0.45 }], u, t, 2);
  const B = perform(reg, "bespalov", [{ t: -1, pose: "hips", expr: "neutral", yaw: 0.0 }, { t: 3.12, pose: "hold", expr: "stare", yaw: 0.0, dur: 0.45 }], u, t + 0.4, 5);
  const C = perform(reg, "baranov", [{ t: -1, pose: "hips", expr: "neutral", yaw: -0.1 }, { t: 4.48, pose: "hold", expr: "angry", yaw: -0.05, dur: 0.45 }], u, t + 0.8, 8);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.5] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c1a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202624" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="VOLUNTEERS" target="THE 3 DIVERS" color="#58f28a" />
        <pointLight position={[0, 2.5, 1.6]} color="#d8ffd8" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={3.0} color="#58f28a" op={0.07} n={3} />
        <Cutout sprite={A.sprite} p={[-0.78, 0.06, -0.58]} h={2.02} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} />
        <Cutout sprite={B.sprite} p={[0.0, 0.06, -0.52]} h={2.08} cam={cam.pos} shadow={false} lit squash={B.squash} tilt={B.tilt} />
        <Cutout sprite={C.sprite} p={[0.78, 0.06, -0.58]} h={2.04} cam={cam.pos} lit flip squash={C.squash} tilt={-C.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ANANENKO • BESPALOV • BARANOV" />
        <LowerThird title="The 3 Volunteers" slug="PLANT ENGINEERS" u={u} at={0.18} out={5.3} />
      </>
    ),
  };
};

// I (32.08 - 36.28 s): "In thin wetsuits, they waded into knee-deep radioactive darkness."
const WADE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.65, 1.08, 4.55], look: [0, 1.24, -0.4], fov: 46, roll: -3 },
    { t: 4.2, pos: [0.15, 1.12, 3.65], look: [0, 1.26, -0.4], fov: 42, roll: 2 },
  ],
];
const ShotWadingDark = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(WADE_CAM, u), t, 0.008, [[1.22, 0.01]], u);
  const A = perform(reg, "ananenko", [{ t: -1, pose: "hold", expr: "stare", yaw: 0.1 }], u, t, 2);
  const B = perform(reg, "bespalov", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.15 }], u, t + 0.5, 5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.24, -0.4] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0c1814" tex="stone" p={[0, -0.05, 0]} />
        {/* knee-deep glowing dark water */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.48 + 0.02 * Math.sin(u * 4), 0]} userData={{ outline: false }}>
          <planeGeometry args={[14, 10]} />
          <meshBasicMaterial color="#1a4e32" transparent opacity={0.78} />
        </mesh>
        <M g={boxG(14, 6, 0.3)} c="#141a18" tex="plaster" p={[0, 3, -2.3]} />
        {/* flashlight beam */}
        <Shafts from={[-0.2, 1.45, 0.3]} to={[0.4, 1.2, -2.1]} w={1.6} color="#fff4c4" op={0.16} n={4} />
        <pointLight position={[0, 1.8, 1.2]} color="#88ffc8" intensity={5.5} distance={6.5} decay={2} />
        <Cutout sprite={A.sprite} p={[-0.36, 0.04, -0.45]} h={2.12} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Cutout sprite={B.sprite} p={[0.48, 0.02, -0.78]} h={1.98} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="BASEMENT // KNEE-DEEP WATER" />
        <LowerThird title="Into the Dark" slug="NO ESCAPE IN SIGHT" u={u} at={0.16} out={3.9} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (36.28 - 51.90 s): Flashlights Die -> Wrench Valves -> Drained / Suicide Mission -> Epilogue
// =====================================================================================================
const CUTS3 = [36.28, 38.88, 42.90, 47.70, 51.90];

// J (36.28 - 38.88 s): "Halfway through, their flashlights suddenly died."
const DARK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.25, 1.15, 3.25], look: [0, 1.38, -0.52], fov: 42, roll: 3 },
    { t: 2.6, pos: [0.1, 1.16, 2.75], look: [0, 1.4, -0.52], fov: 38, roll: -2 },
  ],
];
const ShotLightsOut = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(DARK_CAM, u), t, 0.009, [[1.9, 0.02]], u);
  const A = perform(reg, "ananenko", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.05 }, { t: 1.85, pose: "facepalm", expr: "shocked", yaw: -0.08, dur: 0.35 }], u, t, 2);
  const dead = u > 1.85 ? 0.14 : u > 1.3 ? (Math.sin(u * 38) > 0 ? 1 : 0.2) : 1;
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.52] as V3,
    blur: 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#080e0c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#0d1210" tex="plaster" p={[0, 3, -2.3]} />
        <pointLight position={[0, 1.8, 1.4]} color="#fff0b8" intensity={8.5 * dead + 1.8} distance={6.5} decay={2} />
        <pointLight position={[0, 1.4, -1.2]} color="#58f28a" intensity={2.2} distance={5} decay={2} />
        <Shafts from={[0.2, 1.6, 0.6]} to={[0, 1.2, -1.8]} w={1.6} color="#fff2c0" op={0.14 * dead} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="VISIBILITY // ZERO" />
        <LowerThird title="Lights Out" slug="FLASHLIGHTS DIED MID-SEARCH" u={u} at={0.1} out={2.45} />
      </>
    ),
  };
};

// K (38.88 - 42.90 s): "Feeling blindly along freezing pipes, they gripped the wheels and wrenched them open."
const VALVE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.22, 3.35], look: [0, 1.28, -0.32], fov: 44, roll: -2 },
    { t: 4.02, pos: [0.12, 1.22, 2.85], look: [0, 1.3, -0.32], fov: 40, roll: 1 },
  ],
];
const ShotWrenchValves = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(VALVE_CAM, u), t, 0.009, [[2.54, 0.018], [3.5, 0.018]], u);
  const A = perform(reg, "ananenko", [{ t: -1, pose: "hold", expr: "angry", yaw: 0.2 }, { t: 2.5, pose: "cheer", expr: "angry", yaw: 0.15, hop: 0.08, dur: 0.45 }], u, t, 2);
  const turn = ease((u - 2.1) / 1.6) * Math.PI * 1.5;
  return {
    cam,
    mood: NOIR,
    focus: [0.25, 1.28, -0.32] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0c1816" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#141e1c" tex="plaster" p={[0, 3, -2.2]} />
        <ValveWheel p={[0.38, 1.28, -0.3]} rot={turn} s={1.1} color="#d9382c" />
        <pointLight position={[0.2, 2.1, 1.5]} color="#88ffc8" intensity={7.5} distance={6.5} decay={2} />
        <Shafts from={[0.3, 4.0, -1.0]} to={[0.3, 0.3, -0.3]} w={2.0} color="#58f28a" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[-0.42, 0.06, -0.5]} h={2.14} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="DRAIN VALVES // TURNING" />
        <LowerThird title="Valves Opened" slug="BLINDLY IN FREEZING WATER" u={u} at={0.14} out={3.75} />
      </>
    ),
  };
};

// L (42.90 - 47.70 s): "The tanks drained, stopping the nightmare cold. The world called it a suicide mission."
const DRAIN_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.45, 1.16, 4.35], look: [0, 1.26, -0.45], fov: 46, roll: 2 },
    { t: 4.8, pos: [0.15, 1.18, 3.45], look: [0, 1.32, -0.45], fov: 42, roll: -1 },
  ],
];
const ShotDrained = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(DRAIN_CAM, u), t, 0.006, [[0.3, 0.016], [3.6, 0.015]], u);
  const A = perform(reg, "ananenko", [{ t: -1, pose: "hold", expr: "weary", yaw: 0.08 }, { t: 1.4, pose: "hips", expr: "happy", yaw: 0.0, dur: 0.5 }], u, t, 2);
  const B = perform(reg, "bespalov", [{ t: -1, pose: "hips", expr: "weary", yaw: -0.2 }, { t: 1.6, pose: "cheer", expr: "happy", yaw: -0.1, dur: 0.5 }], u, t + 0.4, 5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.28, -0.45] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#14201c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1c2a24" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="BUBBLER TANKS" target="DRAINED" color="#58f28a" />
        <pointLight position={[0, 2.5, 1.6]} color="#98ffd0" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.2, -0.8]} w={2.8} color="#58f28a" op={0.09} n={4} />
        <Cutout sprite={A.sprite} p={[-0.45, 0.06, -0.58]} h={2.14} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Cutout sprite={B.sprite} p={[0.48, 0.06, -0.54]} h={2.08} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} />
        <Stamp text="AVERTED" p={[0.0, 1.72, 0.34]} w={0.94} k={cl((u - 0.3) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="DISASTER // AVERTED" />
        <LowerThird title="Tanks Drained" slug="SECOND BLAST STOPPED" u={u} at={0.18} out={4.5} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1557 frames = 51.90 s)
// =====================================================================================================
export const CHERNOBYL_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 496 frames (0..495)
export const ChernobylPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useChernobylSheets([CHERNOBYL]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 3 ? ShotMoltenCore(u, t) : null;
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
        <ChernobylMapFrame sh={shotReactorMap(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={CHERNOBYL_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("chernobyl_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const CHERNOBYL_PART2_START = CHERNOBYL_PART1_FRAMES; // 496
export const CHERNOBYL_PART2_FRAMES = Math.round(CUTS2[5] * FPS) - CHERNOBYL_PART2_START; // 592 frames (496..1087)
export const ChernobylPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useChernobylSheets([EUROPE_EAST]);
  const f = useCurrentFrame();
  const s = (CHERNOBYL_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : s < CUTS2[4] ? 3 : 4;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotSteamThreat(u, t, reg)
      : i === 2 ? ShotValvesOrder(u, t)
      : i === 3 ? ShotThreeVolunteers(u, t, reg)
      : i === 4 ? ShotWadingDark(u, t, reg)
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
        <ChernobylMapFrame sh={shotEuropeThreat(u, s, CUTS2[2] - CUTS2[1])} id={i} />
      )}
      <Bars />
      <Captions captions={CHERNOBYL_CAPTIONS} baseFrame={CHERNOBYL_PART2_START} />
      {audio ? <Audio src={staticFile("chernobyl_narration.mp3")} startFrom={CHERNOBYL_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const CHERNOBYL_PART3_START = CHERNOBYL_PART2_START + CHERNOBYL_PART2_FRAMES; // 1088
export const CHERNOBYL_PART3_FRAMES = CHERNOBYL_TOTAL_FRAMES - CHERNOBYL_PART3_START; // 469 frames (1088..1556)
export const ChernobylPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useChernobylSheets([EUROPE_EAST]);
  const f = useCurrentFrame();
  const s = (CHERNOBYL_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotLightsOut(u, t, reg) : i === 1 ? ShotWrenchValves(u, t, reg) : i === 2 ? ShotDrained(u, t, reg) : null;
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
        <ChernobylMapFrame sh={shotChernobylEpilogue(u, s, CUTS3[4] - CUTS3[3])} id={i} />
      )}
      <Bars />
      <Captions captions={CHERNOBYL_CAPTIONS} baseFrame={CHERNOBYL_PART3_START} />
      {audio ? <Audio src={staticFile("chernobyl_narration.mp3")} startFrom={CHERNOBYL_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
