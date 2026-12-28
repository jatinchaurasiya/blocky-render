// "1980: Damascus Titan II Missile Explosion" — 9:16 Vertical Short (1080x1920, 44.87s, 1346 frames).
//   Part 1 (0.00 - 14.98 s): Hook (Silo Control + Dropped Wrench Panel) -> Sept 18 Stamp -> Arkansas Blast Map
//   Part 2 (14.98 - 28.98 s): Socket Drops & Punctures Tank -> Toxic Fuel Mist -> Evacuation Alarms
//   Part 3 (28.98 - 44.87 s): 3 AM Blast Launches Lid & Warhead -> Safety Locks Held -> Epilogue Map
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
  ARKANSAS, DamascusMapFrame, cl, ease, mix, mixV,
  shotDamascusEpilogue, shotSiloMap, useDamascusSheets,
} from "./DamascusMap";
import { DAMASCUS_CAPTIONS, DAMASCUS_TOTAL_FRAMES } from "./damascusWords";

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
      <div style={{ height: 3, width: 520 * ease(a / 0.32), background: "#ff9d2e", marginBottom: 12 }} />
      <div style={{ font: `700 40px ${SERIF}`, letterSpacing: "0.14em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.1) / 0.3), transform: `translateY(${(1 - ease((a - 0.1) / 0.3)) * 12}px)` }}>{title}</div>
      <div style={{ font: `700 25px ${TYPE}`, letterSpacing: "0.08em", color: "#ff9d2e", marginTop: 8, height: 28 }}>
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
  tech: { hair: "short", hairColor: "#3e3024", hat: "helmet", hatColor: "#ff9d2e", outfit: { type: "uniform", color: "#32443c", accent: "#ff9d2e" } },
  commander: { hair: "sides", hairColor: "#8c8880", hat: "cap", hatColor: "#26364c", facial: "moustache", outfit: { type: "uniform", color: "#2d3c52", accent: "#f0be4a", medals: true } },
};

// ------------------------------------------------------------------ 1980 Damascus Titan II props
const WallBoard: React.FC<{ p: V3; title: string; target: string; color?: string }> = ({ p, title, target, color = "#ff9d2e" }) => {
  const tex = canvasTex(`dm_wb_${title}_${target}`, 640, 384, (g, w, h) => {
    g.fillStyle = "#181410";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8a5a2c";
    g.lineWidth = 10;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#ff9d2e";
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
      <M g={boxG(2.35, 1.45, 0.08)} c="#2b2218" p={[0, 0, 0]} />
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

const panelTex = () =>
  canvasTex("dm_panel_titan", 512, 320, (g, w, h) => {
    g.fillStyle = "#1c120c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#ff9d2e";
    g.lineWidth = 8;
    g.strokeRect(12, 12, w - 24, h - 24);
    // stylized Titan II missile diagram
    g.fillStyle = "#d8dce0";
    g.fillRect(234, 92, 44, 118);
    g.fillStyle = "#ff402c";
    g.beginPath(); g.moveTo(234, 92); g.lineTo(256, 62); g.lineTo(278, 92); g.closePath(); g.fill();
    g.fillStyle = "#ff9d2e";
    g.font = '800 28px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText("TITAN II // W53", w / 2, 48);
    g.fillStyle = "#ff4e38";
    g.font = '800 32px Poppins, sans-serif';
    g.fillText("600x HIROSHIMA", w / 2, 266);
  });

const ConsolePanel: React.FC<{ p: V3; yaw?: number; s?: number }> = ({ p, yaw = 0, s = 1 }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    <M g={boxG(1.16, 0.72, 0.24)} c="#24201c" p={[0, 0.36, 0]} />
    <mesh position={[0, 0.38, 0.128]} userData={{ outline: false }}>
      <planeGeometry args={[1.02, 0.62]} />
      <meshBasicMaterial map={panelTex()} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 0.45, 0.55]} color="#ff9d2e" intensity={3.2} distance={4.5} decay={2} />
  </group>
);

// Giant Titan II ICBM standing inside concrete silo
const TitanMissile: React.FC<{ p: V3; leak?: number }> = ({ p, leak = 0 }) => (
  <group position={p}>
    <M g={cylG(0.46, 0.46, 3.8, 20)} c="#b8bec4" p={[0, 1.9, 0]} />
    <M g={cylG(0.47, 0.47, 0.18, 20)} c="#1e2228" p={[0, 2.55, 0]} />
    <M g={cylG(0.47, 0.47, 0.14, 20)} c="#e0364a" p={[0, 1.25, 0]} />
    {/* Dark conical W53 9-megaton reentry vehicle */}
    <M g={cylG(0.06, 0.42, 0.92, 18)} c="#24282e" p={[0, 4.25, 0]} />
    {leak > 0 ? (
      <mesh geometry={sphG(0.14 + leak * 0.1, 14)} material={coreMat("#88ff48", 0.9 + leak * 0.4)} position={[-0.48, 0.95, 0.15]} userData={{ outline: false }} />
    ) : null}
  </group>
);

// Heavy 8-pound chrome wrench socket
const WrenchSocket: React.FC<{ p: V3; rot?: V3 }> = ({ p, rot = [0, 0, 0] }) => (
  <group position={p} rotation={rot}>
    <M g={cylG(0.14, 0.14, 0.34, 14)} c="#d8dfe6" p={[0, 0, 0]} />
    <M g={cylG(0.09, 0.09, 0.36, 10)} c="#303840" p={[0, 0, 0]} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 14.98 s): Hook -> Sept 18 Stamp -> Arkansas Silo Map
// =====================================================================================================
const CUTS1 = [0, 6.88, 8.86, 14.98];

// A (0.00 - 6.88 s): "In 1980, a dropped wrench socket nearly blew up Arkansas with a nuclear warhead six hundred times stronger than Hiroshima."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.16, 3.45], look: [0, 1.42, -0.58], fov: 45, roll: 2 },
    { t: 3.06, pos: [0.08, 1.14, 3.0], look: [0, 1.44, -0.58], fov: 41, roll: -1 },
  ],
  [
    { t: 3.06, pos: [0.76, 1.12, 4.45], look: [0, 1.28, -0.35], fov: 46, roll: -3 },
    { t: 6.88, pos: [0.22, 1.16, 3.72], look: [0, 1.3, -0.35], fov: 42, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.015], [3.06, 0.014], [4.62, 0.016]], u);
  const T1 = perform(reg, "tech", [{ t: -1, pose: "point", expr: "shocked", yaw: -0.06 }, { t: 3.06, pose: "facepalm", expr: "weary", yaw: 0.08, dur: 0.45 }], u, t, 2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1a16" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#2c2016" tex="plaster" p={[0, 3, -2.3]} />
        <WallBoard p={[0.0, 2.74, -2.12]} title="1980 // SILO 374-7" target="1 DROPPED TOOL" color="#ff9d2e" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.74, 0.84, 0.06]} yaw={0.45} power={8} />
        <ConsolePanel p={[0.05, 0.84, 0.16]} yaw={-0.08} s={0.65} />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd088" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.1]} w={2.8} color="#ff9d2e" op={0.09} n={3} />
        <Cutout sprite={T1.sprite} p={[0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={T1.squash} tilt={T1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="DAMASCUS // ARKANSAS 1980" />
        <LowerThird title="Dropped Socket" slug="NEARLY NUKED ARKANSAS" u={u} at={0.14} out={6.5} />
      </>
    ),
  };
};

// B (6.88 - 8.86 s): "September eighteenth, 1980."
const DATE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.32, 3.45], look: [0, 1.32, 0.14], fov: 46, roll: 1 },
    { t: 1.98, pos: [0.12, 1.28, 3.05], look: [0, 1.32, 0.14], fov: 43, roll: -1 },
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
        <M g={boxG(14, 6, 0.3)} c="#282018" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.12} />
        <DeskLamp p={[-0.76, 0.88, 0.05]} yaw={0.48} power={10} />
        <Phone p={[0.42, 0.89, 0.18]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#ffd490" intensity={8.5} distance={6} decay={2} />
        <Stamp text="SEPT 18, 1980" p={[0, 1.72, 0.34]} w={0.96} k={cl((u - 0.2) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="LAUNCH COMPLEX 374-7" />
        <LowerThird title="Sept 18th, 1980" slug="ROUTINE MAINTENANCE" u={u} at={0.08} out={1.7} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (14.98 - 28.98 s): Socket Drops -> Fuel Mist -> Evacuate Silo
// =====================================================================================================
const CUTS2 = [14.98, 22.02, 24.88, 28.98];

// D (14.98 - 22.02 s): "During routine maintenance, a technician dropped a heavy eight-pound socket. It tumbled seventy feet down the shaft and punctured the missile's fuel tank."
const DROP_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.55, 5.1], look: [0, 1.6, -0.75], fov: 49, roll: -2 },
    { t: 7.04, pos: [0.22, 1.15, 4.1], look: [0, 1.25, -0.75], fov: 45, roll: 1 },
  ],
];
const ShotSocketDrop = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(DROP_CAM, u), t, 0.008, [[3.86, 0.015], [5.42, 0.028]], u);
  const fall = ease((u - 1.58) / 3.84);
  const hit = u >= 5.42 ? Math.exp(-(u - 5.42) * 8) : 0;
  const T1 = perform(reg, "tech", [{ t: -1, pose: "hold", expr: "neutral", yaw: 0.2 }, { t: 1.58, pose: "facepalm", expr: "shocked", yaw: 0.15, dur: 0.35 }], u, t, 3);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.35, -0.75] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(18, 0.12, 12)} c="#1e2022" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(18, 10, 0.3)} c="#202428" tex="plaster" p={[0, 3.8, -2.9]} />
        <TitanMissile p={[0.35, 0, -0.9]} leak={u >= 5.42 ? 1 : 0} />
        <WrenchSocket p={[-0.22 + fall * 0.1, mix(3.45, 0.92, fall), -0.4]} rot={[u * 5.2, u * 3.1, u * 2.4]} />
        {hit > 0.05 ? (
          <mesh geometry={sphG(0.26 + (1 - hit) * 0.4, 14)} material={coreMat("#ff8024", 1.15 * hit)} position={[-0.12, 0.95, -0.65]} userData={{ outline: false }} />
        ) : null}
        <pointLight position={[0, 3.2, 1.6]} color={hit > 0.1 ? "#ff8830" : "#ffd490"} intensity={10 + hit * 10} distance={10} decay={2} />
        <Cutout sprite={T1.sprite} p={[-0.95, 0.06, -0.25]} h={1.85} cam={cam.pos} lit squash={T1.squash} tilt={T1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="70-FOOT DROP // IMPACT" />
        <LowerThird title="8-Pound Socket" slug="PUNCTURED THE FUEL TANK" u={u} at={0.14} out={6.65} />
      </>
    ),
  };
};

// E (22.02 - 24.88 s): "Toxic rocket fuel hissed across the concrete floor."
const LEAK_CAM: Key[][] = [
  [
    { t: 0, pos: [0.45, 1.25, 4.4], look: [0, 1.15, -0.8], fov: 47, roll: 2 },
    { t: 2.86, pos: [-0.25, 1.15, 3.8], look: [0, 1.1, -0.8], fov: 44, roll: -1 },
  ],
];
const ShotFuelLeak = (u: number, t: number) => {
  const cam = handheld(camAt(LEAK_CAM, u), t, 0.008, [[0.1, 0.014]], u);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.15, -0.8] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(18, 0.12, 12)} c="#1c2218" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(18, 10, 0.3)} c="#242820" tex="plaster" p={[0, 3.8, -2.9]} />
        <TitanMissile p={[0.1, 0, -0.9]} leak={1} />
        <Shafts from={[-0.35, 1.1, -0.75]} to={[-1.4, 0.1, 0.6]} w={2.4} color="#88ff48" op={0.2} n={4} />
        <pointLight position={[0, 2.2, 1.2]} color="#9aff68" intensity={7 + flash * 4} distance={9} decay={2} />
        <SirenLamp p={[-1.08, 2.75, -1.8]} on={flash} />
        <SirenLamp p={[1.08, 2.75, -1.8]} on={1 - flash} />
      </>
    ),
    overlay: (
      <>
        <Slug text="AEROZINE 50 // LEAK" />
        <LowerThird title="Toxic Fuel" slug="FLOODING THE SILO FLOOR" u={u} at={0.08} out={2.65} />
      </>
    ),
  };
};

// F (24.88 - 28.98 s): "Crews evacuated and scrambled for nearly nine hours to stop the leak."
const EVAC_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.16, 4.65], look: [0, 1.28, -0.48], fov: 48, roll: 3 },
    { t: 4.1, pos: [0.12, 1.18, 3.65], look: [0, 1.34, -0.48], fov: 44, roll: -1 },
  ],
];
const ShotEvacuate = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(EVAC_CAM, u), t, 0.009, [[0.12, 0.018], [2.0, 0.014]], u);
  const C1 = perform(reg, "commander", [{ t: -1, pose: "point", expr: "shocked", yaw: 0.2 }, { t: 1.8, pose: "hold", expr: "angry", yaw: 0.05, talk: true, dur: 0.4 }], u, t, 2);
  const T1 = perform(reg, "tech", [{ t: -1, pose: "facepalm", expr: "weary", yaw: -0.3 }], u, t + 0.4, 5);
  const flash = 0.5 + 0.5 * Math.sin(u * 15);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.3, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201816" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#301c1a" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.08, 2.76, -2.0]} on={flash} />
        <SirenLamp p={[1.08, 2.76, -2.0]} on={1 - flash} />
        <WallBoard p={[0.0, 2.74, -2.1]} title="9-HOUR SCRAMBLE" target="EVACUATE!" color="#ff4e38" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.4]} color="#ff9068" intensity={10} distance={7.5} decay={2} castShadow />
        <Cutout sprite={C1.sprite} p={[-0.46, 0.08, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
        <Cutout sprite={T1.sprite} p={[0.52, 0.06, -0.5]} h={2.08} cam={cam.pos} lit flip squash={T1.squash} tilt={-T1.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="EMERGENCY // 9 HOURS" />
        <LowerThird title="Crews Evacuated" slug="RACING TO STOP THE LEAK" u={u} at={0.12} out={3.85} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (28.98 - 44.87 s): 3 AM Blast -> Safety Locks Held -> Epilogue Map
// =====================================================================================================
const CUTS3 = [28.98, 37.72, 39.98, 44.87];

// G (28.98 - 37.72 s): "Then, at three in the morning, a spark ignited the fumes. A massive blast ripped off the seven-hundred-forty-ton silo lid and hurled the nine-megaton warhead into a ditch."
const BLAST_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.38, 5.2], look: [0, 1.35, -0.8], fov: 49, roll: -2 },
    { t: 8.74, pos: [0.3, 1.55, 4.65], look: [0, 1.65, -0.8], fov: 47, roll: 2 },
  ],
];
const ShotBlast = (u: number, t: number) => {
  const cam = handheld(camAt(BLAST_CAM, u), t, 0.01, [[1.58, 0.036], [3.32, 0.025]], u);
  const boomK = ease((u - 1.58) / 2.2);
  const flash = u >= 1.58 && u < 2.25 ? Math.exp(-(u - 1.58) * 5.2) : 0;
  const arcK = ease((u - 3.6) / 3.2);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.45, -0.8] as V3,
    blur: 0.8,
    scene: (
      <>
        <M g={boxG(22, 0.14, 14)} c="#1c1814" tex="stone" p={[0, -0.07, 0]} />
        <M g={boxG(22, 12, 0.3)} c="#141016" tex="plaster" p={[0, 4.0, -3.8]} />
        {/* Silo concrete rim */}
        <M g={cylG(1.45, 1.65, 0.45, 20)} c="#3a3c3e" p={[0, 0.18, -0.9]} />
        {/* 740-ton blast lid blasted skyward */}
        <M g={boxG(2.4, 0.32, 1.8)} c="#5a5c60" p={[boomK * 1.15, 0.55 + boomK * 3.1, -0.9]} r={[boomK * 0.4, boomK * 0.2, -boomK * 0.8]} />
        {/* W53 9-megaton warhead hurled into ditch */}
        <group position={[mix(0, -1.25, arcK), Math.sin(Math.PI * arcK) * 3.1 + 0.38, -0.4]} rotation={[0, 0, arcK * 1.8]}>
          <M g={cylG(0.06, 0.36, 0.88, 16)} c="#24282e" p={[0, 0, 0]} />
        </group>
        {/* Massive explosion fireball */}
        {u >= 1.58 ? (
          <mesh geometry={sphG(0.65 + boomK * 1.15, 18)} material={coreMat("#ff6420", 1.1 + flash * 0.8)} position={[0, 1.1 + boomK * 0.6, -0.9]} userData={{ outline: false }} />
        ) : null}
        <pointLight position={[0, 2.5, 1.6]} color="#ff8030" intensity={10 + flash * 20} distance={12} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="3:00 AM // DETONATION" />
        <LowerThird title="Massive Blast" slug="740-TON LID RIPPED OFF" u={u} at={0.14} out={8.3} />
      </>
    ),
  };
};

// H (37.72 - 39.98 s): "Miraculously, its safety locks held."
const SAFE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.16, 3.45], look: [0, 1.38, -0.55], fov: 44, roll: -2 },
    { t: 2.26, pos: [0.08, 1.16, 2.95], look: [0, 1.4, -0.55], fov: 40, roll: 1 },
  ],
];
const ShotSafetyLocks = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(SAFE_CAM, u), t, 0.005, [[1.64, 0.018]], u);
  const C1 = perform(reg, "commander", [{ t: -1, pose: "hips", expr: "weary", yaw: 0.05 }, { t: 1.0, pose: "cheer", expr: "happy", yaw: 0, dur: 0.45 }], u, t, 4);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, -0.55] as V3,
    blur: 1.6,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#18201c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1e2a24" tex="plaster" p={[0, 3, -2.2]} />
        <WallBoard p={[0.0, 2.74, -2.08]} title="W53 WARHEAD" target="NO DETONATION" color="#45f298" />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.5, 1.5]} color="#b8ffd8" intensity={9.5} distance={7.5} decay={2} castShadow />
        <Cutout sprite={C1.sprite} p={[0, 0.08, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
        <Stamp text="LOCKS HELD" p={[0.0, 1.72, 0.34]} w={0.96} k={cl((u - 1.64) / 0.16)} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="MIRACLE // INTACT" />
        <LowerThird title="Safety Locks Held" slug="NO NUCLEAR EXPLOSION" u={u} at={0.08} out={2.05} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1346 frames = 44.87 s)
// =====================================================================================================
export const DAMASCUS_PART1_FRAMES = Math.round(CUTS1[3] * FPS); // 449 frames (0..448)
export const DamascusPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useDamascusSheets([ARKANSAS]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : 2;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotDateCard(u, t) : null;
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
        <DamascusMapFrame sh={shotSiloMap(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      )}
      <Bars />
      <Captions captions={DAMASCUS_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("damascus_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const DAMASCUS_PART2_START = DAMASCUS_PART1_FRAMES; // 449
export const DAMASCUS_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - DAMASCUS_PART2_START; // 420 frames (449..868)
export const DamascusPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useDamascusSheets([ARKANSAS]);
  const f = useCurrentFrame();
  const s = (DAMASCUS_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotSocketDrop(u, t, reg) : i === 1 ? ShotFuelLeak(u, t) : ShotEvacuate(u, t, reg);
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
      <Captions captions={DAMASCUS_CAPTIONS} baseFrame={DAMASCUS_PART2_START} />
      {audio ? <Audio src={staticFile("damascus_narration.mp3")} startFrom={DAMASCUS_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const DAMASCUS_PART3_START = DAMASCUS_PART2_START + DAMASCUS_PART2_FRAMES; // 869
export const DAMASCUS_PART3_FRAMES = DAMASCUS_TOTAL_FRAMES - DAMASCUS_PART3_START; // 477 frames (869..1345)
export const DamascusPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useDamascusSheets([ARKANSAS]);
  const f = useCurrentFrame();
  const s = (DAMASCUS_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotBlast(u, t) : i === 1 ? ShotSafetyLocks(u, t, reg) : null;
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
        <DamascusMapFrame sh={shotDamascusEpilogue(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      )}
      <Bars />
      <Captions captions={DAMASCUS_CAPTIONS} baseFrame={DAMASCUS_PART3_START} />
      {audio ? <Audio src={staticFile("damascus_narration.mp3")} startFrom={DAMASCUS_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
