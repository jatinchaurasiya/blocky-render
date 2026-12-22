// "1983: The Man Who Stopped World War III" — 9:16 Vertical Short (1080x1920, 52.10s).
//   Part 1 (0.00 - 17.58 s): 5-Minute Hook -> Moscow/Serpukhov Map -> Bunker Sirens -> Montana Launch Map
//   Part 2 (17.58 - 35.98 s): 5 Missiles Map -> Red Phone Retaliation Choice -> Empty Horizon Radar
//   Part 3 (35.98 - 52.10 s): Trusting His Gut -> "FALSE ALARM" Stamp -> Sunlight-on-Clouds -> Epilogue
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
  MOSCOW, NORTH, PetrovMapFrame, cl, ease, mix, mixV,
  shotMoscowBunker, shotPetrovEpilogue, shotPetrovFive, shotPetrovLaunch, usePetrovSheets,
} from "./PetrovMap";
import { PETROV_CAPTIONS, PETROV_TOTAL_FRAMES } from "./petrovWords";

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
  const cur = beats[i], prev = Math.max(0, i - 1) >= 0 ? beats[Math.max(0, i - 1)] : beats[0];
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

// ------------------------------------------------------------------ cast & Cold War bunker props
const CAST: Record<string, Record<string, unknown>> = {
  petrov: { hair: "short", hairColor: "#4f463d", hat: "cap", facial: "moustache", outfit: { type: "uniform", color: "#445240", accent: "#c8322c", medals: true } },
  aide: { hair: "side", hairColor: "#3a2e26", glasses: true, outfit: { type: "uniform", color: "#3b433c", accent: "#9a2a24" } },
  hq: { hair: "sides", hairColor: "#9a9690", facial: "walrus", outfit: { type: "uniform", color: "#2d353c", accent: "#d9a441", medals: true } },
};

const radarTex = (mode: "alert" | "five" | "empty") =>
  canvasTex(`radar_${mode}`, 512, 384, (g, w, h) => {
    g.fillStyle = mode === "empty" ? "#061a12" : "#1c080b";
    g.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.52;
    g.strokeStyle = mode === "empty" ? "#26c478" : "#d94038";
    g.lineWidth = 3;
    for (const r of [48, 96, 144]) {
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    }
    g.beginPath(); g.moveTo(cx - 160, cy); g.lineTo(cx + 160, cy); g.stroke();
    g.beginPath(); g.moveTo(cx, cy - 160); g.lineTo(cx, cy + 160); g.stroke();
    if (mode !== "empty") {
      const pts = mode === "alert" ? [[cx + 42, cy - 54]] : [[cx + 42, cy - 54], [cx + 22, cy - 36], [cx + 58, cy - 28], [cx + 32, cy - 72], [cx + 12, cy - 52]];
      for (const [bx, by] of pts) {
        g.fillStyle = "#ff4e38";
        g.beginPath(); g.arc(bx, by, 10, 0, Math.PI * 2); g.fill();
      }
    }
    g.fillStyle = mode === "empty" ? "#56f2a2" : "#ff6b52";
    g.font = '700 34px "Courier New", monospace';
    g.textAlign = "center";
    g.fillText(mode === "empty" ? "GROUND RADAR: CLEAR" : mode === "five" ? "ALERT: 5 MISSILES" : "WARNING: LAUNCH", w / 2, 34);
  });

const RadarConsole: React.FC<{ p: V3; yaw?: number; mode: "alert" | "five" | "empty" }> = ({ p, yaw = 0, mode }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <M g={boxG(1.1, 0.85, 0.72)} c="#3c4240" p={[0, 0.425, 0]} />
    <M g={boxG(0.95, 0.72, 0.6)} c="#2b302e" p={[0, 1.18, -0.02]} />
    <mesh position={[0, 1.2, 0.29]} userData={{ outline: false }}>
      <planeGeometry args={[0.78, 0.56]} />
      <meshBasicMaterial map={radarTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 1.2, 0.6]} color={mode === "empty" ? "#45e696" : "#ff4535"} intensity={2.8} distance={3.5} decay={2} />
  </group>
);

const SirenLamp: React.FC<{ p: V3; on: number }> = ({ p, on }) => (
  <group position={p}>
    <M g={cylG(0.11, 0.13, 0.08, 16)} c="#25282c" p={[0, 0, 0]} />
    <mesh geometry={sphG(0.1, 16)} material={coreMat("#ff2e24", 0.35 + on * 1.1)} position={[0, 0.08, 0]} userData={{ outline: false }} />
    <pointLight position={[0, 0.15, 0.2]} color="#ff2a20" intensity={on * 7.5} distance={6.5} decay={2} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 17.58 s): 5-Minute Hook -> Moscow Map -> Bunker Sirens -> Montana Launch Map
// =====================================================================================================
const CUTS1 = [0, 5.32, 7.80, 13.04, 17.58];

// A (0.00 - 5.32 s): "This man had five minutes to decide if the world would burn. September 26th, 1983."
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.18, 2.75], look: [0, 1.42, -0.6], fov: 40, roll: 5 },
    { t: 2.9, pos: [0.1, 1.12, 2.3], look: [0, 1.44, -0.6], fov: 35, roll: -2 },
  ],
  [
    { t: 2.9, pos: [-1.15, 1.1, 4.9], look: [0.15, 1.2, -0.4], fov: 46, roll: -4 },
    { t: 5.32, pos: [-0.55, 1.15, 4.3], look: [0.15, 1.22, -0.4], fov: 42, roll: 1 },
  ],
];
const PET_HOOK: Beat[] = [
  { t: -1, pose: "hold", expr: "shocked", yaw: -0.1 },
  { t: 0.7, pose: "point", expr: "shocked", yaw: 0.15, talk: true, wag: 7, dur: 0.5 },
  { t: 3.0, pose: "hips", expr: "suspicious", yaw: -0.25, head: -5, dur: 0.5 },
];

const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.014], [2.9, 0.012]], u);
  const P = perform(reg, "petrov", PET_HOOK, u, t, 2);
  const flash = 0.5 + 0.5 * Math.sin(u * 12);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.42, -0.6] as V3,
    blur: u < 2.9 ? 2.1 : 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#2b2d30" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#363a3e" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-0.95, 2.5, -2.0]} on={flash} />
        <SirenLamp p={[0.95, 2.5, -2.0]} on={1 - flash} />
        <Desk p={[0, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.65, 0.86, 0.05]} yaw={0.4} power={7} />
        <Phone p={[0.62, 0.86, 0.15]} yaw={-0.3} s={1.2} />
        <RadarConsole p={[1.15, 0, -0.7]} yaw={-0.38} mode="alert" />
        <pointLight position={[0, 2.6, 1.4]} color="#ffc890" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={2.6} color="#ff5840" op={0.09} n={3} />
        <Cutout sprite={P.sprite} p={[0, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={P.squash} tilt={P.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="26 SEPT 1983 // SERPUKHOV-15" />
        <LowerThird title="Five minutes to decide" slug="WILL THE WORLD BURN?" u={u} at={0.18} out={5.0} />
      </>
    ),
  };
};

// C (7.80 - 13.04 s): "...sirens screamed after midnight. Lieutenant Colonel Stanislav Petrov froze at the radar screen."
const SIREN_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.1, 1.1, 5.4], look: [0, 1.15, -0.45], fov: 48, roll: 5 },
    { t: 2.02, pos: [-0.4, 1.08, 4.8], look: [0, 1.18, -0.45], fov: 45, roll: 1 },
  ],
  [
    { t: 2.02, pos: [0.55, 1.05, 2.95], look: [-0.35, 1.38, -0.6], fov: 38, roll: -5 },
    { t: 5.24, pos: [0.28, 1.1, 2.55], look: [-0.35, 1.4, -0.6], fov: 35, roll: -2 },
  ],
];
const PET_SIREN: Beat[] = [
  { t: -1, pose: "hips", expr: "shocked", yaw: 0.35 },
  { t: 0.6, pose: "hold", expr: "shocked", yaw: 0.5, head: -6, dur: 0.45 },
  { t: 2.3, pose: "hold", expr: "stare", yaw: 0.55, head: 4, dur: 0.45 },
];
const AIDE_SIREN: Beat[] = [
  { t: -1, pose: "point", expr: "shocked", yaw: -0.4 },
  { t: 0.4, pose: "cheer", expr: "angry", yaw: -0.5, talk: true, wag: 11, hop: 0.14, dur: 0.45 },
];

const ShotBunkerAlert = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(SIREN_CAM, u), t, 0.008, [[0.04, 0.015], [2.02, 0.012]], u);
  const P = perform(reg, "petrov", PET_SIREN, u, t, 2);
  const A = perform(reg, "aide", AIDE_SIREN, u, t + 1, 4);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  return {
    cam,
    mood: WAR,
    focus: (u < 2.02 ? [0, 1.25, -0.4] : [-0.35, 1.4, -0.6]) as V3,
    blur: u < 2.02 ? 1.4 : 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#2b2d30" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#363a3e" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-1.0, 2.45, -2.0]} on={flash} />
        <SirenLamp p={[1.0, 2.45, -2.0]} on={1 - flash} />
        <RadarConsole p={[0.95, 0, -0.4]} yaw={-0.45} mode="alert" />
        <Desk p={[-0.25, 0, 0.1]} s={1.0} />
        <pointLight position={[-0.3, 2.5, 1.3]} color="#ffd098" intensity={10} distance={7} decay={2} castShadow />
        <pointLight position={[0.9, 1.8, 1.1]} color="#ff4a38" intensity={4.5} distance={5} decay={2} />
        <Shafts from={[-0.3, 4.8, -1.2]} to={[-0.3, 0.1, -1.2]} w={2.8} color="#ff5840" op={0.09} n={3} />
        <Cutout sprite={P.sprite} p={[-0.45, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={P.squash} tilt={P.tilt} />
        <Cutout sprite={A.sprite} p={[0.45, 0, -0.15]} h={1.92} cam={cam.pos} lit flip squash={A.squash} tilt={-A.tilt} hop={A.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 01 // OKO EARLY WARNING" />
        <LowerThird title="Stanislav Petrov" slug="SOVIET COMMAND DUTY OFFICER" u={u} at={0.2} out={4.9} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (17.58 - 35.98 s): 5 Missiles Map -> Red Phone Decision -> Empty Horizon Radar
// =====================================================================================================
const CUTS2 = [17.58, 22.68, 29.90, 35.98];

// F (22.68 - 29.90 s): "Petrov's orders were simple: pick up the red phone and trigger full nuclear retaliation. His hand hovered over the receiver. Something felt wrong."
const PHONE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.0, 3.65], look: [0.15, 1.18, -0.25], fov: 42, roll: 4 },
    { t: 4.17, pos: [-0.35, 1.04, 3.1], look: [0.22, 1.16, -0.15], fov: 38, roll: 1 },
  ],
  [
    { t: 4.17, pos: [0.45, 1.02, 2.55], look: [0, 1.38, -0.55], fov: 35, roll: -5 },
    { t: 7.22, pos: [0.18, 1.08, 2.25], look: [0, 1.4, -0.55], fov: 33, roll: -2 },
  ],
];
const PET_PHONE: Beat[] = [
  { t: -1, pose: "hips", expr: "shocked", yaw: 0.25 },
  { t: 1.3, pose: "hold", expr: "angry", yaw: 0.45, head: -6, dur: 0.5 },
  { t: 4.2, pose: "hold", expr: "suspicious", yaw: 0.2, head: 7, dur: 0.55 },
  { t: 5.7, pose: "facepalm", expr: "weary", yaw: 0.05, pitch: 0.35, dur: 0.55 },
];

const ShotRedPhone = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(PHONE_CAM, u), t, 0.006, [[1.6, 0.012], [5.7, 0.012]], u);
  const P = perform(reg, "petrov", PET_PHONE, u, t, 2);
  const redPulse = 0.5 + 0.5 * Math.sin(u * 10);
  const cold = ease((u - 5.5) / 1.1);
  return {
    cam,
    mood: WAR,
    focus: (u < 4.17 ? [0.55, 0.92, 0.15] : [0, 1.42, -0.55]) as V3,
    blur: 2.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#2b2d30" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#363a3e" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-0.9, 2.4, -2.0]} on={redPulse * (1 - cold * 0.7)} />
        <Desk p={[0, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.65, 0.86, 0.05]} yaw={0.4} power={8} />
        <group position={[0.58, 0.86, 0.18]} rotation={[0, -0.35, u < 5.5 ? redPulse * 0.05 * Math.sin(u * 36) : 0]}>
          <Phone p={[0, 0, 0]} s={1.28} />
        </group>
        <pointLight position={[0.58, 1.25, 0.25]} color="#ff3020" intensity={(1.8 + 1.8 * redPulse) * (1 - cold * 0.6)} distance={3.5} decay={2} />
        <pointLight position={[0, 2.6, 1.3]} color={cold > 0.4 ? "#8cb4ff" : "#ffc888"} intensity={11} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={2.6} color={cold > 0.4 ? "#7f9cff" : "#ffb868"} op={0.09} n={3} />
        <Cutout sprite={P.sprite} p={[0, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={P.squash} tilt={P.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="PROTOCOL // FULL RETALIATION" />
        <LowerThird title="Red phone standby" slug="ORDERS: LAUNCH COUNTERSTRIKE" u={u} at={0.2} out={6.9} />
      </>
    ),
  };
};

// G (29.90 - 35.98 s): "Ground radar showed empty skies over the horizon. If America started World War Three, why only five missiles?"
const VERIFY_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.1, 1.08, 4.8], look: [0.25, 1.15, -0.4], fov: 46, roll: 4 },
    { t: 2.82, pos: [-0.45, 1.1, 4.2], look: [0.25, 1.18, -0.4], fov: 43, roll: 1 },
  ],
  [
    { t: 2.82, pos: [0.45, 1.02, 2.9], look: [-0.25, 1.38, -0.6], fov: 38, roll: -5 },
    { t: 6.08, pos: [0.15, 1.06, 2.55], look: [-0.25, 1.4, -0.6], fov: 35, roll: -2 },
  ],
];
const PET_VERIFY: Beat[] = [
  { t: -1, pose: "hold", expr: "suspicious", yaw: 0.45 },
  { t: 0.7, pose: "point", expr: "suspicious", yaw: 0.55, talk: true, wag: 7, dur: 0.45 },
  { t: 2.9, pose: "spread", expr: "dazed", yaw: -0.1, head: -7, nod: true, dur: 0.55 },
  { t: 4.8, pose: "hips", expr: "suspicious", yaw: 0.05, head: 5, dur: 0.5 },
];
const AIDE_VERIFY: Beat[] = [
  { t: -1, pose: "hold", expr: "bored", yaw: -0.35 },
  { t: 0.8, pose: "spread", expr: "shocked", yaw: -0.45, dur: 0.5 },
];

const ShotRadarVerify = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(VERIFY_CAM, u), t, 0.006, [[5.04, 0.012]], u);
  const P = perform(reg, "petrov", PET_VERIFY, u, t, 2);
  const A = perform(reg, "aide", AIDE_VERIFY, u, t + 1, 4);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.82 ? [0.75, 1.18, -0.4] : [-0.25, 1.4, -0.6]) as V3,
    blur: u < 2.82 ? 1.4 : 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#2b2d30" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#363a3e" tex="plaster" p={[0, 3, -2.2]} />
        <RadarConsole p={[0.92, 0, -0.35]} yaw={-0.45} mode="empty" />
        <Desk p={[-0.3, 0, 0.1]} s={1.0} />
        <pointLight position={[-0.3, 2.5, 1.4]} color="#9fc0ff" intensity={10} distance={7} decay={2} castShadow />
        <pointLight position={[0.9, 1.6, 1.2]} color="#52e89c" intensity={4.5} distance={5} decay={2} />
        <Shafts from={[-0.3, 4.8, -1.2]} to={[-0.3, 0.1, -1.2]} w={2.6} color="#7f9cff" op={0.09} n={3} />
        <Cutout sprite={P.sprite} p={[-0.35, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={P.squash} tilt={P.tilt} />
        {u < 3.0 ? <Cutout sprite={A.sprite} p={[0.42, 0, -0.15]} h={1.9} cam={cam.pos} lit flip squash={A.squash} tilt={-A.tilt} /> : null}
        <Stamp text="ONLY 5?" p={[0.02, 1.28, 0.45]} w={0.54} k={(u - 5.04) / 0.18} yaw={0.06} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // GROUND RADAR" />
        <LowerThird title="Empty horizon" slug="NO RADAR CONTACT CONFIRMED" u={u} at={0.2} out={5.8} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (35.98 - 52.10 s): Gut vs Machine -> "FALSE ALARM" Stamp -> Sunlight Clouds -> Epilogue
// =====================================================================================================
const CUTS3 = [35.98, 40.28, 44.74, 48.20, 52.10];

// H (35.98 - 40.28 s): "The computer insisted the threat was real. Petrov trusted his gut instead of the machine."
const GUT_CAM: Key[][] = [
  [
    { t: 0, pos: [1.05, 1.08, 3.65], look: [-0.05, 1.24, -0.4], fov: 42, roll: -5 },
    { t: 2.02, pos: [0.7, 1.1, 3.1], look: [-0.15, 1.28, -0.45], fov: 39, roll: -2 },
  ],
  [
    { t: 2.02, pos: [-0.35, 1.06, 2.75], look: [-0.15, 1.38, -0.6], fov: 36, roll: 4 },
    { t: 4.3, pos: [-0.15, 1.12, 2.35], look: [-0.15, 1.4, -0.6], fov: 34, roll: 1 },
  ],
];
const PET_GUT: Beat[] = [
  { t: -1, pose: "hold", expr: "suspicious", yaw: 0.3 },
  { t: 1.8, pose: "hips", expr: "neutral", yaw: 0.05, nod: true, head: -3, dur: 0.55 },
  { t: 3.1, pose: "point", expr: "smug", yaw: 0.0, head: 2, dur: 0.5 },
];

const ShotTrustGut = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(GUT_CAM, u), t, 0.0055);
  const P = perform(reg, "petrov", PET_GUT, u, t, 2);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.02 ? [0.75, 1.15, -0.25] : [-0.15, 1.4, -0.6]) as V3,
    blur: 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#2b2d30" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#363a3e" tex="plaster" p={[0, 3, -2.2]} />
        <RadarConsole p={[0.85, 0, -0.25]} yaw={-0.6} mode="five" />
        <Desk p={[-0.2, 0, 0.1]} s={1.0} />
        <DeskLamp p={[-0.75, 0.86, 0.05]} yaw={0.4} power={8} />
        <pointLight position={[-0.2, 2.6, 1.4]} color="#ffd09a" intensity={11} distance={7} decay={2} castShadow />
        <Shafts from={[-0.2, 4.8, -1.2]} to={[-0.2, 0.1, -1.2]} w={2.6} color="#ffc98a" op={0.09} n={3} />
        <Cutout sprite={P.sprite} p={[-0.15, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={P.squash} tilt={P.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 04 // THE DECISION" />
        <LowerThird title="Machine vs intuition" slug="COMPUTER: THREAT HIGH  //  PETROV: DOUBT" u={u} at={0.18} out={4.0} />
      </>
    ),
  };
};

// I (40.28 - 44.74 s): "He called headquarters and reported one word: false alarm. The missiles never existed."
const CALL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.9, 1.02, 3.45], look: [0.05, 1.24, -0.4], fov: 40, roll: 4 },
    { t: 2.22, pos: [-0.55, 1.06, 2.95], look: [0.05, 1.28, -0.45], fov: 37, roll: 1 },
  ],
  [
    { t: 2.22, pos: [0.35, 1.0, 2.65], look: [0, 1.38, -0.55], fov: 35, roll: -4 },
    { t: 4.46, pos: [0.15, 1.04, 2.38], look: [0, 1.4, -0.55], fov: 34, roll: -1 },
  ],
];
const PET_CALL: Beat[] = [
  { t: -1, pose: "hold", expr: "neutral", yaw: 0.3 },
  { t: 0.4, pose: "point", expr: "neutral", yaw: 0.2, talk: true, wag: 7, dur: 0.45 },
  { t: 2.38, pose: "hips", expr: "smug", yaw: 0.0, talk: true, nod: true, dur: 0.45 },
];

const ShotFalseAlarm = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(CALL_CAM, u), t, 0.006, [[2.38, 0.015]], u);
  const P = perform(reg, "petrov", PET_CALL, u, t, 2, [2.38]);
  const off = ease((u - 2.38) / 0.5);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.42, -0.55] as V3,
    blur: 2.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#2b2d30" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#363a3e" tex="plaster" p={[0, 3, -2.2]} />
        <SirenLamp p={[-0.95, 2.45, -2.0]} on={1 - off} />
        <Desk p={[0, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.65, 0.86, 0.05]} yaw={0.4} power={8} />
        <Phone p={[0.58, 0.86, 0.18]} yaw={-0.35} s={1.25} />
        <pointLight position={[0, 2.7, 1.4]} color={off > 0.4 ? "#ffd69a" : "#ff9b70"} intensity={12} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={2.6} color="#ffd088" op={0.09} n={3} />
        <Cutout sprite={P.sprite} p={[0, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={P.squash} tilt={P.tilt} />
        <Stamp text="FALSE ALARM" p={[0.04, 1.28, 0.45]} w={0.56} k={(u - 2.38) / 0.18} yaw={0.06} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 05 // STAND DOWN" />
        <LowerThird title="False alarm" slug="RETALIATION ABORTED" u={u} at={0.18} out={4.2} />
      </>
    ),
  };
};

// J (44.74 - 48.20 s): "Sunlight bouncing off clouds had fooled the satellite."
const SUN_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.4, 1.3, 5.2], look: [0, 1.5, -0.6], fov: 46, roll: -4 },
    { t: 3.46, pos: [0.8, 1.9, 4.4], look: [0, 1.85, -0.6], fov: 42, roll: 2 },
  ],
];

const ShotSunGlint = (u: number, t: number) => {
  const cam = handheld(camAt(SUN_CAM, u), t, 0.004);
  const glint = 0.6 + 0.4 * Math.sin(u * 8);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.75, -0.5] as V3,
    blur: 1.3,
    scene: (
      <>
        <M g={boxG(18, 0.1, 14)} c="#141824" p={[0, -0.05, 0]} />
        {/* Dark high-altitude storm clouds */}
        {[[-1.4, 0.55, -0.6, 0.85], [-0.4, 0.72, -0.4, 1.05], [0.65, 0.65, -0.5, 0.95], [1.45, 0.5, -0.7, 0.8]].map(([x, y, z, s], i) => (
          <mesh key={i} geometry={sphG(s, 18)} position={[x, y, z]} userData={{ outline: false }}>
            <meshLambertMaterial color={i === 1 ? "#3e465c" : "#252b3b"} />
          </mesh>
        ))}
        {/* Golden sun beam bouncing off clouds into the Soviet Oko satellite */}
        <Shafts from={[-2.2, 4.8, -0.4]} to={[-0.2, 0.9, -0.4]} w={2.4} color="#ffe08a" op={0.18} n={4} />
        <Shafts from={[-0.2, 0.9, -0.4]} to={[0.85, 3.15, -0.6]} w={1.6} color="#ffbe58" op={0.16 * glint} n={3} />
        {/* Orbiting satellite */}
        <group position={[0.85, 3.15, -0.6]} rotation={[0.25, -0.4, -0.35]}>
          <M g={cylG(0.2, 0.2, 0.75, 16)} c="#8e98a6" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
          <M g={boxG(0.12, 0.04, 1.7)} c="#284c82" p={[0, 0, 0]} />
          <mesh geometry={sphG(0.14, 14)} material={coreMat("#ff4e30", 0.9 + glint * 0.7)} position={[-0.4, -0.05, 0]} userData={{ outline: false }} />
        </group>
        <pointLight position={[-0.2, 1.2, 0.6]} color="#ffe090" intensity={10} distance={7} decay={2} />
        <pointLight position={[0.85, 3.15, 0.4]} color="#ff7a45" intensity={5 * glint} distance={5} decay={2} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CAUSE // EQUINOX SUN GLINT" />
        <LowerThird title="The satellite error" slug="SUNLIGHT REFLECTED OFF CLOUDS" u={u} at={0.15} out={3.3} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1563 frames = 52.10 s)
// =====================================================================================================
export const PETROV_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 527 frames (0..526)
export const PetrovPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = usePetrovSheets([MOSCOW, NORTH]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 2 ? ShotBunkerAlert(u, t, reg) : null;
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
        <PetrovMapFrame sh={i === 1 ? shotMoscowBunker(u, s) : shotPetrovLaunch(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={PETROV_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("petrov_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const PETROV_PART2_START = PETROV_PART1_FRAMES; // 527
export const PETROV_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - PETROV_PART2_START; // 552 frames (527..1078)
export const PetrovPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = usePetrovSheets([NORTH]);
  const f = useCurrentFrame();
  const s = (PETROV_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 1 ? ShotRedPhone(u, t, reg) : i === 2 ? ShotRadarVerify(u, t, reg) : null;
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
        <PetrovMapFrame sh={shotPetrovFive(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={PETROV_CAPTIONS} baseFrame={PETROV_PART2_START} />
      {audio ? <Audio src={staticFile("petrov_narration.mp3")} startFrom={PETROV_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const PETROV_PART3_START = PETROV_PART2_START + PETROV_PART2_FRAMES; // 1079
export const PETROV_PART3_FRAMES = PETROV_TOTAL_FRAMES - PETROV_PART3_START; // 484 frames (1079..1562)
export const PetrovPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = usePetrovSheets([NORTH]);
  const f = useCurrentFrame();
  const s = (PETROV_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotTrustGut(u, t, reg) : i === 1 ? ShotFalseAlarm(u, t, reg) : i === 2 ? ShotSunGlint(u, t) : null;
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
        <PetrovMapFrame sh={shotPetrovEpilogue(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={PETROV_CAPTIONS} baseFrame={PETROV_PART3_START} />
      {audio ? <Audio src={staticFile("petrov_narration.mp3")} startFrom={PETROV_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
