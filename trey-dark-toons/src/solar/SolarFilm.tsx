// "1967: The Great Solar Storm" — 9:16 Vertical Short (1080x1920, 54.47s, 1634 frames).
//   Part 1 (0.00 - 16.32 s): Hook (Sun + NORAD) -> May 23, 1967 Stamp -> Arctic Radar Blackout Map -> Radio Static Room
//   Part 2 (16.32 - 35.20 s): NORAD Alarms -> Act of War Stamp -> Runway Jets -> Strike Path Map
//   Part 3 (35.20 - 54.47 s): Weather Center -> 3D Solar Flare & Earth -> Frantic Call Aborts Launch -> Epilogue Map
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
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  ARCTIC_RADAR, SolarMapFrame, cl, ease, mix, mixV,
  shotRadarBlackout, shotSolarEpilogue, shotStrikePath, useSolarSheets,
} from "./SolarMap";
import { SOLAR_CAPTIONS, SOLAR_TOTAL_FRAMES } from "./solarWords";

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
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#ffb838", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#ffb838", marginTop: 8, height: 28 }}>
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
  norad_gen: { hair: "sides", hairColor: "#9c9890", hat: "cap", hatColor: "#26364c", facial: "moustache", outfit: { type: "uniform", color: "#2d3c52", accent: "#ffb838", medals: true } },
  forecaster: { hair: "short", hairColor: "#46382c", glasses: true, outfit: { type: "uniform", color: "#34464e", accent: "#ffb838" } },
  radar_op: { hair: "side", hairColor: "#2e2824", glasses: true, outfit: { type: "uniform", color: "#2c343d", accent: "#ff7824" } },
};

// ------------------------------------------------------------------ 1967 Solar Storm props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#ffb838" }) => {
  const tex = canvasTex(`ss_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#181412";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a6838";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#ffb838";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#282018" p={[0, 0, 0]} />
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

const staticPanelTex = (mode: "static" | "solar") =>
  canvasTex(`ss_panel_${mode}`, 512, 320, (g, w, h) => {
    g.fillStyle = mode === "solar" ? "#261208" : "#18181c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = mode === "solar" ? "#ff9030" : "#ff4032";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    if (mode === "static") {
      // jagged radio static noise lines
      g.fillStyle = "#d8d4ca";
      for (let i = 0; i < 60; i++) {
        const y = 92 + (i * 3.1) % 165;
        const x = 36 + ((i * 73) % 340);
        g.fillRect(x, y, 32 + (i % 5) * 14, 4);
      }
      g.fillStyle = "#ff4e38";
      g.font = '800 32px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("RADAR: JAMMED", w / 2, 66);
      g.fillStyle = "#fff";
      g.font = '800 38px Poppins, sans-serif';
      g.fillText("SIGNAL LOST", w / 2, 290);
    } else {
      g.strokeStyle = "#ffb838";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(40, 220); g.lineTo(140, 215); g.lineTo(185, 110); g.lineTo(230, 200);
      g.lineTo(280, 96); g.lineTo(340, 210); g.lineTo(470, 218);
      g.stroke();
      g.fillStyle = "#ffb838";
      g.font = '800 30px "Courier New", monospace';
      g.textAlign = "center";
      g.fillText("SOLAR FLARE SPIKE", w / 2, 66);
      g.fillStyle = "#fff";
      g.font = '800 34px Poppins, sans-serif';
      g.fillText("NOT SOVIET", w / 2, 290);
    }
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number; mode: "static" | "solar" }> = ({ p, yaw = 0, s = 1, mode }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#26282e" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={staticPanelTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color={mode === "solar" ? "#ffb838" : "#ff4e38"} intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 16.32 s): Hook -> May 23 Stamp -> Radar Blackout Map -> Radio Static Room
// =====================================================================================================
const CUTS1 = [0, 4.76, 6.88, 11.76, 16.32];

// A (0.00 - 4.76 s): "In 1967, the Sun nearly tricked America into starting World War Three."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.26, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 2.22, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 2.22, pos: [0.82, 1.12, 4.5], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 4.76, pos: [0.22, 1.16, 3.75], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [2.22, 0.012], [3.6, 0.018]], u);
  const G1 = perform(reg, "norad_gen", [{ t: -1, pose: "point", expr: "shocked", yaw: -0.08 }, { t: 2.22, pose: "hold", expr: "angry", yaw: 0.1, talk: true, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a16" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2c1e16" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="MAY 1967 // SOLAR STORM" target="BLIND RADAR" color="#ffb838" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} mode="static" />
        <pointLight position={[0, 2.6, 1.4]} color="#ffcc78" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#ff9030" op={0.09} n={3} />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="NORAD // 23 MAY 1967" />
        <LowerThird title="The Sun's False Alarm" slug="ALMOST STARTED WWIII" u={u} at={0.14} out={4.45} />
      </>
    ),
  };
};

// B (4.76 - 6.88 s): "May 23rd, 1967."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 2.12, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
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
        <M g={boxG(14, 0.1, 10)} c="#1e1a18" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#282018" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Phone p={[0.42, 0.89, 0.18]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="MAY 23, 1967" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.18) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCTIC RADAR // BLACKOUT" />
        <LowerThird title="May 23rd, 1967" slug="COLD WAR SOLAR CRISIS" u={u} at={0.08} out={1.9} />
      </>
    ),
  };
};

// D (11.76 - 16.32 s): "Greenland, Alaska, and England all flooded with deafening radio static."
const STATIC_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.15, 4.65], look: [0, 1.24, -0.4], fov: 48, roll: -2 },
    { t: 4.56, pos: [0.15, 1.18, 3.35], look: [0, 1.3, -0.4], fov: 42, roll: 1 },
  ],
];
const ShotStaticFlood = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(STATIC_CAM, u), t, 0.008, [[1.9, 0.015]], u);
  const O1 = perform(reg, "radar_op", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.15 }, { t: 2.0, pose: "facepalm", expr: "weary", yaw: -0.05, dur: 0.45 }], u, t, 3);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.4] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a1a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#281e1c" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="BMEWS SITES" target="ALL JAMMED" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.1} />
        <ConsolePanel p={[0.0, 0.86, 0.16]} yaw={0.0} s={0.78} mode="static" />
        <pointLight position={[0, 2.4, 1.5]} color="#ff9058" intensity={9.5} distance={7} decay={2} castShadow />
        <Cutout sprite={O1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={O1.squash} tilt={O1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="GREENLAND • ALASKA • ENGLAND" />
        <LowerThird title="Radio Static" slug="DEAFENING NOISE EVERYWHERE" u={u} at={0.14} out={4.25} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (16.32 - 35.20 s): NORAD Alarms -> Act of War -> Runway Jets -> Strike Path Map
// =====================================================================================================
const CUTS2 = [16.32, 24.04, 27.04, 31.68, 35.20];

// E (16.32 - 24.04 s): "Inside NORAD, alarms screamed. Commanders knew only one thing could jam all three radar bases at once: a Soviet attack."
const NORAD_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.12, 4.75], look: [0, 1.24, -0.45], fov: 48, roll: 4 },
    { t: 3.4, pos: [-0.2, 1.14, 3.85], look: [0, 1.28, -0.45], fov: 43, roll: -1 },
  ],
  [
    { t: 3.4, pos: [0.32, 1.14, 2.95], look: [0, 1.38, -0.55], fov: 39, roll: -3 },
    { t: 7.72, pos: [-0.08, 1.16, 2.55], look: [0, 1.4, -0.55], fov: 36, roll: 1 },
  ],
];
const ShotNoradAlarms = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(NORAD_CAM, u), t, 0.009, [[1.02, 0.02], [6.5, 0.018]], u);
  const G1 = perform(reg, "norad_gen", [{ t: -1, pose: "point", expr: "shocked", yaw: 0.2 }, { t: 2.2, pose: "cheer", expr: "angry", yaw: 0.05, talk: true, wag: 10, hop: 0.12, dur: 0.4 }], u, t, 2);
  const O1 = perform(reg, "radar_op", [{ t: -1, pose: "hold", expr: "shocked", yaw: -0.35 }], u, t + 0.5, 5);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#241c1a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#34201c" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.08, 2.76, -2.0]} on={flash} />
        <SirenLamp p={[1.08, 2.76, -2.0]} on={1 - flash} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="NORAD COMMAND" target="SOVIET ATTACK?" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.4]} color="#ff9068" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.0]} w={2.8} color="#ff4a38" op={0.1} n={3} />
        <Cutout sprite={G1.sprite} p={[u < 3.4 ? -0.46 : 0, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} hop={G1.hop} />
        {u < 3.4 ? <Cutout sprite={O1.sprite} p={[0.52, 0.06, -0.5]} h={2.08} cam={cam.pos} lit flip squash={O1.squash} tilt={-O1.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="CHEYENNE MTN // NORAD" />
        <LowerThird title="Alarms Screamed" slug="ASSUMED SOVIET JAMMING" u={u} at={0.14} out={7.35} />
      </>
    ),
  };
};

// F (24.04 - 27.04 s): "Jamming those radars was officially considered an act of war."
const WAR_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.18, 3.4], look: [0, 1.38, -0.55], fov: 44, roll: 2 },
    { t: 3.0, pos: [0.08, 1.18, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: -1 },
  ],
];
const ShotActOfWar = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(WAR_CAM, u), t, 0.008, [[2.3, 0.02]], u);
  const G1 = perform(reg, "norad_gen", [{ t: -1, pose: "hips", expr: "angry", yaw: 0.05 }, { t: 1.5, pose: "point", expr: "angry", yaw: -0.05, dur: 0.42 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.8,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201a18" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#301e1c" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="U.S. DOCTRINE" target="ACT OF WAR" color="#ff4e38" />
        <pointLight position={[0, 2.4, 1.4]} color="#ffb87c" intensity={10} distance={7} decay={2} castShadow />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
        <Stamp text="ACT OF WAR" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 2.3) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PROTOCOL // RETALIATION" />
        <LowerThird title="Act of War" slug="NUCLEAR RESPONSE TRIGGERED" u={u} at={0.1} out={2.8} />
      </>
    ),
  };
};

// G (27.04 - 31.68 s): "Within minutes, American bomber crews sprinted to nuclear jets waiting on the runway."
const JET_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.15, 4.9], look: [0, 1.45, -0.8], fov: 49, roll: -3 },
    { t: 4.64, pos: [0.35, 1.25, 4.15], look: [0, 1.5, -0.8], fov: 45, roll: 2 },
  ],
];
const ShotRunwayJets = (u: number, t: number) => {
  const cam = handheld(camAt(JET_CAM, u), t, 0.009, [[0.1, 0.014]], u);
  const pulse = 0.5 + 0.5 * Math.sin(u * 18);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.45, -0.8] as V3,
    blur: 1.1,
    scene: (
      <>
        <M g={boxG(18, 0.1, 12)} c="#1e2024" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(18, 8, 0.3)} c="#181c28" tex="plaster" p={[0, 3.0, -3.5]} />
        {/* stylized nuclear bomber silhouette on runway */}
        <group position={[0.0, 1.1, -0.9]} rotation={[0.04, -0.35, 0]}>
          <M g={cylG(0.22, 0.28, 3.0, 18)} c="#6e7680" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
          <M g={boxG(0.55, 0.08, 3.2)} c="#5a626c" p={[0.1, 0.06, 0]} r={[0, 0.24, 0]} />
          <M g={boxG(0.45, 0.72, 0.08)} c="#4a525c" p={[-1.28, 0.4, 0]} r={[0, 0, 0.25]} />
          <mesh geometry={sphG(0.26 + pulse * 0.1, 14)} material={coreMat("#ff6428", 0.9 + pulse * 0.5)} position={[-1.55, 0, 0]} userData={{ outline: false }} />
        </group>
        <pointLight position={[0, 2.5, 1.6]} color="#ffa868" intensity={10} distance={9} decay={2} />
        <Shafts from={[-1.0, 4.4, -1.6]} to={[0.2, 0.2, -0.8]} w={3.0} color="#ffaa58" op={0.09} n={3} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SAC AIRBASES // ALERT" />
        <LowerThird title="Jets on the Runway" slug="CREWS SPRINTED TO LAUNCH" u={u} at={0.14} out={4.35} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (35.20 - 54.47 s): Weather Center -> 3D Solar Flare -> Aborted Call -> Epilogue Map
// =====================================================================================================
const CUTS3 = [35.20, 39.70, 46.24, 49.80, 54.47];

// I (35.20 - 39.70 s): "Deep inside a military weather center, forecasters stared at solar charts in horror."
const WX_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.9, 1.15, 4.55], look: [0, 1.26, -0.4], fov: 48, roll: -2 },
    { t: 4.5, pos: [0.15, 1.18, 3.35], look: [0, 1.32, -0.4], fov: 42, roll: 1 },
  ],
];
const ShotWeatherCenter = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(WX_CAM, u), t, 0.006, [[2.0, 0.012]], u);
  const F1 = perform(reg, "forecaster", [{ t: -1, pose: "hold", expr: "stare", yaw: 0.12 }, { t: 2.0, pose: "point", expr: "shocked", yaw: -0.05, dur: 0.45 }], u, t, 4);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.3, -0.4] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e2226" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#26282e" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="SOLAR OBSERVATORY" target="MEGA FLARE" color="#ffb838" />
        <Desk p={[0, 0, 0.1]} s={1.1} />
        <DeskLamp p={[-0.72, 0.84, 0.06]} yaw={0.45} power={9} />
        <ConsolePanel p={[0.0, 0.86, 0.16]} yaw={0.0} s={0.78} mode="solar" />
        <pointLight position={[0, 2.4, 1.5]} color="#ffd490" intensity={9.5} distance={7} decay={2} castShadow />
        <Cutout sprite={F1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={F1.squash} tilt={F1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="SPACE WEATHER // 1967" />
        <LowerThird title="Solar Forecasters" slug="SPOTTED THE REAL CULPRIT" u={u} at={0.14} out={4.2} />
      </>
    ),
  };
};

// J (39.70 - 46.24 s): "A gigantic flare had just exploded off the surface of the Sun. It was blasting Earth with radio noise — not Soviet weapons."
const FLARE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.6, 1.35, 5.2], look: [0, 1.55, -0.8], fov: 49, roll: -2 },
    { t: 6.54, pos: [0.35, 1.25, 4.35], look: [0.1, 1.5, -0.8], fov: 45, roll: 2 },
  ],
];
const ShotSolarFlare = (u: number, t: number) => {
  const cam = handheld(camAt(FLARE_CAM, u), t, 0.008, [[1.38, 0.02]], u);
  const pulse = 0.5 + 0.5 * Math.sin(u * 10);
  const blast = ease((u - 1.1) / 2.2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.5, -0.8] as V3,
    blur: 0.9,
    scene: (
      <>
        <M g={boxG(20, 10, 0.3)} c="#080812" tex="plaster" p={[0, 2.5, -3.8]} />
        {/* Blazing Sun */}
        <mesh geometry={sphG(1.15 + pulse * 0.06, 24)} material={coreMat("#ff8e24", 1.05 + pulse * 0.3)} position={[-0.95, 2.25, -1.6]} userData={{ outline: false }} />
        <pointLight position={[-0.7, 2.2, -0.2]} color="#ffa030" intensity={14 + pulse * 5} distance={10} decay={2} />
        {/* Solar radio-noise beam blasting toward Earth */}
        <Shafts from={[-0.4, 2.1, -1.4]} to={[0.85, 0.95, -0.6]} w={0.9 + blast * 1.4} color="#ffb838" op={0.18 * blast} n={4} />
        {/* Earth */}
        <mesh geometry={sphG(0.46, 22)} position={[0.92, 0.95, -0.6]} userData={{ outline: false }}>
          <meshLambertMaterial color="#2a68b8" />
        </mesh>
      </>
    ),
    overlay: (
      <>
        <Slug text="SOLAR FLARE // RADIO STORM" />
        <LowerThird title="Not Soviet Weapons" slug="THE SUN BLASTED EARTH" u={u} at={0.16} out={6.2} />
      </>
    ),
  };
};

// K (46.24 - 49.80 s): "Frantically, they called NORAD just before takeoff and stopped the launch."
const STOP_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.32, 1.16, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: -2 },
    { t: 3.56, pos: [0.08, 1.16, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotStopLaunch = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(STOP_CAM, u), t, 0.006, [[2.64, 0.018]], u);
  const G1 = perform(reg, "norad_gen", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.1 }, { t: 1.8, pose: "hips", expr: "weary", yaw: 0.0, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e2226" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#202a26" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="LAST-SECOND CALL" target="ABORT LAUNCH" color="#45f298" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <Phone p={[0.45, 0.84, 0.16]} yaw={-0.3} s={1.25} />
        <pointLight position={[0, 2.5, 1.5]} color="#b8ffd8" intensity={9.5} distance={7} decay={2} castShadow />
        <Cutout sprite={G1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={G1.squash} tilt={G1.tilt} />
        <Stamp text="ABORTED" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 2.64) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="JUST BEFORE TAKEOFF" />
        <LowerThird title="Launch Stopped" slug="SAVED BY WEATHER FORECASTERS" u={u} at={0.1} out={3.3} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1634 frames = 54.47 s)
// =====================================================================================================
export const SOLAR_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 490 frames (0..489)
export const SolarPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useSolarSheets([ARCTIC_RADAR]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : i === 3 ? ShotStaticFlood(u, t, reg) : null;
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
        <SolarMapFrame sh={shotRadarBlackout(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={SOLAR_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("solar_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const SOLAR_PART2_START = SOLAR_PART1_FRAMES; // 490
export const SOLAR_PART2_FRAMES = Math.round(CUTS2[4] * FPS) - SOLAR_PART2_START; // 566 frames (490..1055)
export const SolarPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useSolarSheets([ARCTIC_RADAR]);
  const f = useCurrentFrame();
  const s = (SOLAR_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : 3;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotNoradAlarms(u, t, reg)
      : i === 1 ? ShotActOfWar(u, t, reg)
      : i === 2 ? ShotRunwayJets(u, t)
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
        <SolarMapFrame sh={shotStrikePath(u, s, CUTS2[4] - CUTS2[3])} id={i} />
      )}
      <Bars />
      <Captions captions={SOLAR_CAPTIONS} baseFrame={SOLAR_PART2_START} />
      {audio ? <Audio src={staticFile("solar_narration.mp3")} startFrom={SOLAR_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const SOLAR_PART3_START = SOLAR_PART2_START + SOLAR_PART2_FRAMES; // 1056
export const SOLAR_PART3_FRAMES = SOLAR_TOTAL_FRAMES - SOLAR_PART3_START; // 578 frames (1056..1633)
export const SolarPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useSolarSheets([ARCTIC_RADAR]);
  const f = useCurrentFrame();
  const s = (SOLAR_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotWeatherCenter(u, t, reg) : i === 1 ? ShotSolarFlare(u, t) : i === 2 ? ShotStopLaunch(u, t, reg) : null;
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
        <SolarMapFrame sh={shotSolarEpilogue(u, s, CUTS3[4] - CUTS3[3])} id={i} />
      )}
      <Bars />
      <Captions captions={SOLAR_CAPTIONS} baseFrame={SOLAR_PART3_START} />
      {audio ? <Audio src={staticFile("solar_narration.mp3")} startFrom={SOLAR_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
