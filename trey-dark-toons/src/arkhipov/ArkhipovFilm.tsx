// "1962: Vasili Arkhipov (Submarine B-59)" — 9:16 Vertical Short (1080x1920, 51.57 s).
//   Part 1 (0.00 - 17.90 s): Submarine Hook -> Cuba/Atlantic Map -> US Destroyer Depth Charges -> 120°F Hull Heat
//   Part 2 (17.90 - 35.96 s): Dead Radio & Blast -> Savitsky Orders Nuclear Torpedo -> Blast Quote -> 3-Officer Key Rule
//   Part 3 (35.96 - 51.57 s): Key 1 & 2 YES -> Arkhipov Veto NO -> Surface Orders -> Hiroshima Epilogue Map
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
  ArkhipovMapFrame, CUBA_ATLANTIC, cl, ease, mix, mixV,
  shotArkhipovEpilogue, shotDestroyerRing, shotSubAtlantic, useArkhipovSheets,
} from "./ArkhipovMap";
import { ARKHIPOV_CAPTIONS, ARKHIPOV_TOTAL_FRAMES } from "./arkhipovWords";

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
    if (dt >= 0 && dt < 0.48) {
      const e = Math.exp(-10 * dt) * mag;
      sx += e * Math.sin(dt * 64);
      sy += e * Math.cos(dt * 53);
    }
  }
  return {
    ...c,
    pos: [c.pos[0] + n(1.3, 2.5, 0) * amp * d, c.pos[1] + n(1.0, 2.9, 2) * amp * d * 0.7, c.pos[2] + n(1.4, 2.0, 4) * amp * d * 0.5],
    look: [c.look[0] + n(1.5, 3.1, 1) * amp * d * 1.3 + sx * d, c.look[1] + n(1.3, 3.2, 3) * amp * d * 1.0 + sy * d, c.look[2]],
    roll: (c.roll ?? 0) + n(0.8, 1.8, 5) * amp * 26 + sx * 44,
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
    <div style={{ position: "absolute", left: 32, right: 32, bottom: 350, opacity: fade, padding: "10px 14px", borderRadius: 6, background: "linear-gradient(to right, rgba(5,5,10,.74) 0%, rgba(5,5,10,.42) 78%, transparent 100%)", textShadow: "0 3px 14px rgba(0,0,0,.95)", pointerEvents: "none" }}>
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

// ------------------------------------------------------------------ cast & Soviet Submarine B-59 sets
const CAST: Record<string, Record<string, unknown>> = {
  arkhipov: { hair: "short", hairColor: "#3d332c", hat: "cap", hatColor: "#1b2430", outfit: { type: "uniform", color: "#1d2734", accent: "#d9a441", medals: true } },
  savitsky: { hair: "sides", hairColor: "#6e6860", hat: "cap", hatColor: "#181e28", facial: "moustache", outfit: { type: "uniform", color: "#232c38", accent: "#c8322c", medals: true } },
  maslennikov: { hair: "side", hairColor: "#463628", glasses: true, outfit: { type: "uniform", color: "#2b333d", accent: "#b82a2a" } },
};

const SirenLamp: React.FC<{ p: V3; on: number; color?: string }> = ({ p, on, color = "#ff2e24" }) => (
  <group position={p}>
    <M g={cylG(0.11, 0.13, 0.08, 16)} c="#20252c" p={[0, 0, 0]} />
    <mesh geometry={sphG(0.1, 16)} material={coreMat(color, 0.35 + on * 1.1)} position={[0, 0.08, 0]} userData={{ outline: false }} />
    <pointLight position={[0, 0.15, 0.2]} color={color} intensity={on * 7.5} distance={6.5} decay={2} />
  </group>
);

const panelTex = (mode: "sonar" | "heat" | "dead" | "keys0" | "keys2" | "keys3") =>
  canvasTex(`subpanel_${mode}`, 512, 384, (g, w, h) => {
    const isHeat = mode === "heat";
    const isDead = mode === "dead";
    g.fillStyle = isHeat ? "#280908" : isDead ? "#0d1118" : "#08171c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = isHeat ? "#ff6842" : isDead ? "#68788a" : "#3de0b8";
    g.lineWidth = 4;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.textAlign = "center";
    if (mode === "sonar") {
      const cx = w * 0.5, cy = h * 0.56;
      for (const r of [42, 84, 126]) {
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = "#ff4e38";
      for (const [dx, dy] of [[52, -48], [-58, -36], [42, 46], [-48, 52]]) {
        g.beginPath(); g.arc(cx + dx, cy + dy, 9, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = "#6fffe0";
      g.font = '700 30px "Courier New", monospace';
      g.fillText("SONAR: 4 DESTROYERS", cx, 50);
    } else if (mode === "heat") {
      g.fillStyle = "#ff5538";
      g.font = '800 84px "Courier New", monospace';
      g.fillText("120°F", w / 2, 185);
      g.fillStyle = "#ffd48a";
      g.font = '700 30px "Courier New", monospace';
      g.fillText("AC FAILED // CO2 HIGH", w / 2, 265);
    } else if (mode === "dead") {
      g.fillStyle = "#ff4c4c";
      g.font = '800 58px "Courier New", monospace';
      g.fillText("MOSCOW", w / 2, 145);
      g.fillText("NO SIGNAL", w / 2, 225);
      g.fillStyle = "#98a8b8";
      g.font = '700 26px "Courier New", monospace';
      g.fillText("RADIO LINK: DEAD", w / 2, 300);
    } else {
      g.fillStyle = "#f4efe0";
      g.font = '700 28px "Courier New", monospace';
      g.fillText("T-5 NUCLEAR LAUNCH AUTH", w / 2, 54);
      const states =
        mode === "keys0" ? ["WAIT", "WAIT", "WAIT"] :
        mode === "keys2" ? ["YES", "YES", "???"] :
        ["YES", "YES", "VETO NO"];
      const labels = ["CAPTAIN", "POL. OFF", "ARKHIPOV"];
      for (let i = 0; i < 3; i++) {
        const bx = 42 + i * 148;
        const st = states[i];
        g.fillStyle = st === "YES" ? "#c82828" : st === "VETO NO" ? "#1e7a52" : "#1c2632";
        g.fillRect(bx, 96, 132, 210);
        g.strokeStyle = "#d9b25a";
        g.strokeRect(bx, 96, 132, 210);
        g.fillStyle = "#f4efe0";
        g.font = '700 21px "Courier New", monospace';
        g.fillText(labels[i], bx + 66, 148);
        g.fillStyle = st === "YES" ? "#ffd84d" : st === "VETO NO" ? "#7cffbe" : "#8da2b8";
        g.font = '800 28px "Courier New", monospace';
        g.fillText(st, bx + 66, 232);
      }
    }
  });

const SubConsole: React.FC<{ p: V3; yaw?: number; mode: "sonar" | "heat" | "dead" | "keys0" | "keys2" | "keys3" }> = ({ p, yaw = 0, mode }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <M g={boxG(1.18, 0.88, 0.74)} c="#262f38" p={[0, 0.44, 0]} />
    <M g={boxG(1.02, 0.74, 0.6)} c="#1c232a" p={[0, 1.2, -0.02]} />
    <mesh position={[0, 1.22, 0.29]} userData={{ outline: false }}>
      <planeGeometry args={[0.84, 0.6]} />
      <meshBasicMaterial map={panelTex(mode)} toneMapped={false} />
    </mesh>
    <pointLight
      position={[0, 1.2, 0.65]}
      color={mode === "heat" ? "#ff4e30" : mode === "dead" ? "#6c84a8" : mode === "keys3" ? "#3ce096" : "#40d4b0"}
      intensity={2.8}
      distance={3.6}
      decay={2}
    />
  </group>
);

const SubBulkhead: React.FC<{ flash?: number; cool?: boolean }> = ({ flash = 0.5, cool = false }) => (
  <group>
    <M g={boxG(14, 0.1, 10)} c="#1b2128" tex="stone" p={[0, -0.05, 0]} />
    <M g={boxG(14, 6.2, 0.3)} c="#202832" tex="plaster" p={[0, 3.1, -2.2]} />
    {/* Submarine steel bulkhead ribs & overhead coolant pipes */}
    {[-1.9, -0.95, 0, 0.95, 1.9].map((x, i) => (
      <M key={i} g={boxG(0.16, 6.0, 0.28)} c="#171d24" p={[x, 3.0, -2.02]} />
    ))}
    <M g={cylG(0.08, 0.08, 8.0, 14)} c="#39444e" p={[0, 2.72, -1.85]} r={[0, 0, Math.PI / 2]} />
    <M g={cylG(0.06, 0.06, 8.0, 14)} c="#5a4530" p={[0, 2.48, -1.88]} r={[0, 0, Math.PI / 2]} />
    {/* Periscope column */}
    <M g={cylG(0.11, 0.11, 3.6, 16)} c="#2e3842" p={[-1.15, 1.8, -1.35]} />
    <SirenLamp p={[-0.95, 2.52, -1.9]} on={cool ? 0.15 : flash} color={cool ? "#5ea8ff" : "#ff2e24"} />
    <SirenLamp p={[0.95, 2.52, -1.9]} on={cool ? 0.15 : 1 - flash} color={cool ? "#5ea8ff" : "#ff2e24"} />
  </group>
);

const NuclearTorpedo: React.FC<{ p: V3; yaw?: number }> = ({ p, yaw = 0 }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    {/* Steel torpedo cradle */}
    <M g={boxG(1.9, 0.52, 0.55)} c="#20262e" p={[0, 0.26, 0]} />
    {/* Torpedo body + yellow/red nuclear warhead band */}
    <M g={cylG(0.24, 0.24, 2.1, 18)} c="#2e3e36" p={[0, 0.68, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={cylG(0.25, 0.25, 0.22, 18)} c="#d9382c" p={[0.55, 0.68, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={cylG(0.25, 0.25, 0.12, 18)} c="#ffd84d" p={[0.34, 0.68, 0]} r={[0, 0, Math.PI / 2]} />
    <mesh geometry={sphG(0.24, 16)} position={[1.05, 0.68, 0]} userData={{ outline: false }}>
      <meshToonMaterial color="#2b3832" />
    </mesh>
    <pointLight position={[0.6, 1.0, 0.4]} color="#ff4a30" intensity={3.2} distance={3.5} decay={2} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 17.90 s): Submarine Hook -> Cuba/Atlantic Map -> US Destroyers -> 120°F Hull Heat
// =====================================================================================================
const CUTS1 = [0, 6.78, 10.68, 14.42, 17.90];

// A (0.00 - 6.78 s): 'One stubborn "no" inside a dark submarine saved the world from nuclear war. October 27th, 1962.'
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.3, 1.15, 2.75], look: [0, 1.4, -0.6], fov: 40, roll: 5 },
    { t: 2.32, pos: [0.08, 1.12, 2.32], look: [0, 1.42, -0.6], fov: 35, roll: -2 },
  ],
  [
    { t: 2.32, pos: [-1.1, 1.1, 4.8], look: [0.15, 1.2, -0.45], fov: 46, roll: -4 },
    { t: 4.5, pos: [-0.55, 1.12, 4.25], look: [0.15, 1.22, -0.45], fov: 42, roll: 1 },
  ],
  [
    { t: 4.5, pos: [0.42, 1.08, 3.05], look: [0, 1.34, -0.5], fov: 38, roll: -3 },
    { t: 6.78, pos: [0.15, 1.12, 2.65], look: [0, 1.36, -0.5], fov: 36, roll: 1 },
  ],
];
const ARK_HOOK: Beat[] = [
  { t: -1, pose: "hips", expr: "suspicious", yaw: -0.1 },
  { t: 0.75, pose: "point", expr: "angry", yaw: 0.12, talk: true, wag: 7, dur: 0.45 },
  { t: 2.4, pose: "hips", expr: "neutral", yaw: -0.2, head: -4, dur: 0.45 },
  { t: 4.6, pose: "hold", expr: "suspicious", yaw: 0.1, dur: 0.45 },
];

const ShotSubHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.04, 0.014], [2.32, 0.01], [4.68, 0.014]], u);
  const A = perform(reg, "arkhipov", ARK_HOOK, u, t, 2, [4.68]);
  const flash = 0.5 + 0.5 * Math.sin(u * 12);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.4, -0.6] as V3,
    blur: u < 2.32 ? 2.1 : 1.5,
    scene: (
      <>
        <SubBulkhead flash={flash} />
        <Desk p={[0, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.65, 0.86, 0.05]} yaw={0.4} power={7} />
        <SubConsole p={[1.1, 0, -0.65]} yaw={-0.4} mode="sonar" />
        <pointLight position={[0, 2.6, 1.4]} color="#ffd098" intensity={10} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={2.6} color="#ff5840" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Stamp text="OCT 27 1962" p={[0.06, 1.26, -0.05]} w={0.44} k={(u - 4.68) / 0.18} yaw={0.05} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="27 OCT 1962 // SUBMARINE B-59" />
        <LowerThird title="One stubborn no" slug="CUBAN MISSILE CRISIS // BLACK SATURDAY" u={u} at={0.18} out={6.5} />
      </>
    ),
  };
};

// C (14.42 - 17.90 s): "Inside the hull, temperatures hit one hundred twenty degrees."
const HEAT_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.08, 4.4], look: [0.15, 1.22, -0.45], fov: 45, roll: 4 },
    { t: 1.66, pos: [-0.4, 1.1, 3.8], look: [0.15, 1.25, -0.45], fov: 42, roll: 1 },
  ],
  [
    { t: 1.66, pos: [0.45, 1.02, 2.65], look: [-0.15, 1.38, -0.6], fov: 36, roll: -5 },
    { t: 3.48, pos: [0.18, 1.06, 2.3], look: [-0.15, 1.4, -0.6], fov: 34, roll: -2 },
  ],
];
const ARK_HEAT: Beat[] = [
  { t: -1, pose: "hips", expr: "weary", yaw: 0.25 },
  { t: 0.8, pose: "facepalm", expr: "shocked", yaw: -0.1, pitch: 0.25, dur: 0.5 },
  { t: 1.8, pose: "hold", expr: "weary", yaw: 0.15, head: -5, dur: 0.45 },
];

const ShotHullHeat = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HEAT_CAM, u), t, 0.008, [[1.66, 0.012]], u);
  const A = perform(reg, "arkhipov", ARK_HEAT, u, t, 2);
  const pulse = 0.5 + 0.5 * Math.sin(u * 10);
  return {
    cam,
    mood: WAR,
    focus: (u < 1.66 ? [0.4, 1.2, -0.4] : [-0.15, 1.4, -0.6]) as V3,
    blur: u < 1.66 ? 1.4 : 2.1,
    scene: (
      <>
        <SubBulkhead flash={pulse} />
        <SubConsole p={[0.92, 0, -0.35]} yaw={-0.45} mode="heat" />
        <Desk p={[-0.25, 0, 0.1]} s={1.0} />
        <pointLight position={[-0.2, 2.5, 1.3]} color="#ffaa68" intensity={11} distance={7} decay={2} castShadow />
        <pointLight position={[0.9, 1.5, 1.0]} color="#ff4228" intensity={4.8} distance={5} decay={2} />
        <Shafts from={[-0.2, 4.8, -1.2]} to={[-0.2, 0.1, -1.2]} w={2.6} color="#ff6038" op={0.11} n={3} />
        <Cutout sprite={A.sprite} p={[-0.2, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Stamp text="120°F HULL" p={[-0.08, 1.26, -0.15]} w={0.44} k={(u - 1.95) / 0.18} yaw={0.05} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="HULL TEMP // 120°F (49°C)" />
        <LowerThird title="Air running out" slug="BATTERY POWER FAILING" u={u} at={0.18} out={3.2} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (17.90 - 35.96 s): Dead Radio & Blast -> Savitsky Nuclear Order -> Blast Quote -> 3 Keys
// =====================================================================================================
const CUTS2 = [17.90, 23.46, 28.90, 33.08, 35.96];

// D (17.90 - 23.46 s): "Radio contact with Moscow was completely dead. Boom! Another blast shook the steel walls."
const BLAST_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.05, 3.6], look: [0.15, 1.2, -0.3], fov: 42, roll: 4 },
    { t: 2.94, pos: [-0.45, 1.08, 3.1], look: [0.22, 1.18, -0.25], fov: 39, roll: 1 },
  ],
  [
    { t: 2.94, pos: [0.48, 1.0, 2.75], look: [-0.1, 1.38, -0.6], fov: 38, roll: -6 },
    { t: 4.16, pos: [0.15, 1.04, 2.4], look: [-0.1, 1.4, -0.6], fov: 35, roll: -2 },
  ],
  [
    { t: 4.16, pos: [-0.7, 1.06, 4.1], look: [0, 1.25, -0.5], fov: 44, roll: 5 },
    { t: 5.56, pos: [-0.3, 1.08, 3.7], look: [0, 1.28, -0.5], fov: 42, roll: 2 },
  ],
];
const ARK_BLAST: Beat[] = [
  { t: -1, pose: "hold", expr: "weary", yaw: 0.35 },
  { t: 1.5, pose: "facepalm", expr: "sad", yaw: 0.2, head: 5, dur: 0.5 },
  { t: 2.94, pose: "hold", expr: "shocked", yaw: -0.15, hop: 0.14, head: -8, dur: 0.35 },
  { t: 4.2, pose: "hips", expr: "shocked", yaw: 0.1, dur: 0.4 },
];

const ShotRadioDeadBlast = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(BLAST_CAM, u), t, u > 2.9 ? 0.011 : 0.006, [[2.94, 0.03], [3.82, 0.022], [4.16, 0.016]], u);
  const A = perform(reg, "arkhipov", ARK_BLAST, u, t, 2, [2.94, 3.82]);
  const flash = u > 2.9 ? 0.5 + 0.5 * Math.sin(u * 20) : 0.25;
  return {
    cam,
    mood: u > 2.9 ? WAR : NOIR,
    focus: (u < 2.94 ? [0.6, 1.15, -0.25] : [-0.1, 1.4, -0.6]) as V3,
    blur: 2.0,
    scene: (
      <>
        <SubBulkhead flash={flash} />
        <SubConsole p={[0.88, 0, -0.3]} yaw={-0.45} mode="dead" />
        <Desk p={[-0.2, 0, 0.1]} s={1.0} />
        <Phone p={[0.45, 0.86, 0.15]} yaw={-0.3} s={1.2} />
        <pointLight position={[-0.2, 2.6, 1.3]} color={u > 2.9 ? "#ff9870" : "#9fc0ff"} intensity={11} distance={7} decay={2} castShadow />
        <Shafts from={[-0.2, 4.8, -1.2]} to={[-0.2, 0.1, -1.2]} w={2.6} color={u > 2.9 ? "#ff5238" : "#7f9cff"} op={0.1} n={3} />
        <Cutout sprite={A.sprite} p={[-0.15, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
        {u > 2.94 ? <Stamp text="DEPTH CHARGE!" p={[-0.04, 1.26, -0.15]} w={0.48} k={(u - 2.94) / 0.16} yaw={0.04} roll={-0.08} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="MOSCOW RADIO // NO SIGNAL" />
        <LowerThird title="Cut off undersea" slug={u > 2.9 ? "ANOTHER DEPTH CHARGE HIT" : "NO ORDERS FROM MOSCOW"} u={u} at={0.18} out={5.3} />
      </>
    ),
  };
};

// E (23.46 - 28.90 s): "Captain Savitsky thought World War Three had already started. He gave a chilling order: load the nuclear torpedo."
const ORDER_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.15, 1.08, 4.8], look: [0, 1.22, -0.45], fov: 46, roll: 4 },
    { t: 2.84, pos: [-0.45, 1.1, 4.15], look: [0, 1.25, -0.45], fov: 43, roll: 1 },
  ],
  [
    { t: 2.84, pos: [0.42, 1.04, 2.7], look: [-0.2, 1.38, -0.6], fov: 36, roll: -5 },
    { t: 4.24, pos: [0.16, 1.08, 2.35], look: [-0.2, 1.4, -0.6], fov: 34, roll: -2 },
  ],
  [
    { t: 4.24, pos: [-0.45, 1.02, 3.3], look: [0.1, 1.16, -0.3], fov: 40, roll: 4 },
    { t: 5.44, pos: [-0.1, 1.06, 2.95], look: [0.1, 1.2, -0.3], fov: 38, roll: 1 },
  ],
];
const SAV_ORDER: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.25 },
  { t: 0.5, pose: "point", expr: "angry", yaw: 0.35, talk: true, wag: 10, dur: 0.45 },
  { t: 2.84, pose: "cheer", expr: "angry", yaw: 0.15, talk: true, wag: 12, hop: 0.15, dur: 0.45 },
];
const ARK_LISTEN: Beat[] = [
  { t: -1, pose: "hold", expr: "shocked", yaw: -0.45 },
  { t: 1.5, pose: "hips", expr: "suspicious", yaw: -0.5, head: -5, dur: 0.45 },
];

const ShotSavitskyOrder = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ORDER_CAM, u), t, 0.008, [[2.84, 0.012], [4.76, 0.018]], u);
  const S = perform(reg, "savitsky", SAV_ORDER, u, t, 3, [4.76]);
  const A = perform(reg, "arkhipov", ARK_LISTEN, u, t + 1, 2);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  return {
    cam,
    mood: WAR,
    focus: (u < 2.84 ? [0, 1.25, -0.45] : [-0.15, 1.38, -0.55]) as V3,
    blur: u < 2.84 ? 1.4 : 2.1,
    scene: (
      <>
        <SubBulkhead flash={flash} />
        <NuclearTorpedo p={[0.95, 0, -0.85]} yaw={-0.35} />
        <Desk p={[-0.15, 0, 0.1]} s={1.0} />
        <pointLight position={[-0.2, 2.6, 1.4]} color="#ffb880" intensity={11} distance={7} decay={2} castShadow />
        <Shafts from={[-0.2, 4.8, -1.2]} to={[-0.2, 0.1, -1.2]} w={2.8} color="#ff4a38" op={0.1} n={3} />
        <Cutout sprite={S.sprite} p={[-0.3, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={S.squash} tilt={S.tilt} hop={S.hop} />
        {u < 2.84 ? <Cutout sprite={A.sprite} p={[0.52, 0, -0.15]} h={1.92} cam={cam.pos} lit flip squash={A.squash} tilt={-A.tilt} /> : null}
        <Stamp text="T-5 NUCLEAR" p={[0.02, 1.24, -0.05]} w={0.48} k={(u - 4.76) / 0.18} yaw={0.05} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="CAPTAIN VALENTIN SAVITSKY" />
        <LowerThird title="Arm the torpedo" slug="10 KILOTON NUCLEAR WARHEAD" u={u} at={0.18} out={5.1} />
      </>
    ),
  };
};

// F (28.90 - 33.08 s): '"We're going to blast them now! We will die, but we will sink them all!"'
const BLASTQ_CAM: Key[][] = [
  [
    { t: 0, pos: [0.35, 0.96, 2.55], look: [-0.08, 1.4, -0.6], fov: 35, roll: -6 },
    { t: 2.02, pos: [0.1, 1.0, 2.25], look: [-0.08, 1.42, -0.6], fov: 33, roll: -2 },
  ],
  [
    { t: 2.02, pos: [-0.85, 1.08, 4.4], look: [0.1, 1.22, -0.4], fov: 46, roll: 4 },
    { t: 4.18, pos: [-0.35, 1.12, 3.8], look: [0.1, 1.24, -0.4], fov: 43, roll: 1 },
  ],
];
const SAV_QUOTE: Beat[] = [
  { t: -1, pose: "point", expr: "angry", yaw: 0.15, talk: true, wag: 12 },
  { t: 1.0, pose: "cheer", expr: "angry", yaw: -0.05, talk: true, wag: 14, hop: 0.16, stomp: 0.5, dur: 0.4 },
];
const MAS_QUOTE: Beat[] = [
  { t: -1, pose: "hold", expr: "shocked", yaw: -0.45 },
  { t: 2.1, pose: "hips", expr: "angry", yaw: -0.35, nod: true, dur: 0.45 },
];

const ShotBlastQuote = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(BLASTQ_CAM, u), t, 0.009, [[0.04, 0.014], [2.02, 0.014]], u);
  const S = perform(reg, "savitsky", SAV_QUOTE, u, t, 3);
  const M2 = perform(reg, "maslennikov", MAS_QUOTE, u, t + 1, 5);
  const flash = 0.5 + 0.5 * Math.sin(u * 18);
  return {
    cam,
    mood: WAR,
    focus: (u < 2.02 ? [-0.08, 1.4, -0.6] : [0.1, 1.25, -0.4]) as V3,
    blur: u < 2.02 ? 2.1 : 1.5,
    scene: (
      <>
        <SubBulkhead flash={flash} />
        <NuclearTorpedo p={[0.7, 0, -1.0]} yaw={-0.28} />
        <Desk p={[-0.15, 0, 0.1]} s={1.0} />
        <pointLight position={[0, 2.6, 1.3]} color="#ff9d78" intensity={11} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={2.6} color="#ff4230" op={0.11} n={3} />
        <Cutout sprite={S.sprite} p={[-0.15, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={S.squash} tilt={S.tilt} hop={S.hop} />
        {u >= 2.02 ? <Cutout sprite={M2.sprite} p={[0.52, 0, -0.15]} h={1.92} cam={cam.pos} lit flip squash={M2.squash} tilt={-M2.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="TORPEDO BAY // LAUNCH READY" />
        <LowerThird title="Sink them all" slug='"WE ARE GOING TO BLAST THEM NOW"' u={u} at={0.15} out={4.0} />
      </>
    ),
  };
};

// G (33.08 - 35.96 s): "Launching a nuclear weapon required three officers to agree."
const RULE_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.15, 1.12, 5.2], look: [0, 1.18, -0.4], fov: 49, roll: 3 },
    { t: 1.3, pos: [-0.45, 1.12, 4.65], look: [0, 1.2, -0.4], fov: 46, roll: 0 },
  ],
  [
    { t: 1.3, pos: [0.65, 1.05, 3.3], look: [0.15, 1.18, -0.25], fov: 40, roll: -4 },
    { t: 2.88, pos: [0.35, 1.08, 2.95], look: [0.15, 1.2, -0.25], fov: 38, roll: -1 },
  ],
];
const RULE_SAV: Beat[] = [{ t: -1, pose: "point", expr: "angry", yaw: 0.35, talk: true }];
const RULE_MAS: Beat[] = [{ t: -1, pose: "hold", expr: "suspicious", yaw: 0.1 }];
const RULE_ARK: Beat[] = [{ t: -1, pose: "hips", expr: "suspicious", yaw: -0.35 }];

const ShotThreeKeysRule = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(RULE_CAM, u), t, 0.006, [[1.3, 0.012]], u);
  const S = perform(reg, "savitsky", RULE_SAV, u, t, 3);
  const M2 = perform(reg, "maslennikov", RULE_MAS, u, t + 1, 5);
  const A = perform(reg, "arkhipov", RULE_ARK, u, t + 2, 2);
  return {
    cam,
    mood: NOIR,
    focus: [0.1, 1.2, -0.35] as V3,
    blur: 1.6,
    scene: (
      <>
        <SubBulkhead flash={0.4} />
        <group position={[0.05, 0, 0.35]} scale={0.7}>
          <SubConsole p={[0, 0, 0]} yaw={-0.08} mode="keys0" />
        </group>
        <pointLight position={[0, 2.7, 1.5]} color="#ffd29a" intensity={11} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={3.0} color="#ffd088" op={0.08} n={3} />
        <Cutout sprite={S.sprite} p={[-0.82, 0.18, -0.65]} h={2.2} cam={cam.pos} shadow={false} lit squash={S.squash} tilt={S.tilt} />
        <Cutout sprite={M2.sprite} p={[0.02, 0.22, -0.78]} h={2.2} cam={cam.pos} shadow={false} lit squash={M2.squash} tilt={M2.tilt} />
        <Cutout sprite={A.sprite} p={[0.84, 0.18, -0.6]} h={2.2} cam={cam.pos} shadow={false} lit flip squash={A.squash} tilt={-A.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="LAUNCH PROTOCOL // 3 KEYS" />
        <LowerThird title="Unanimous vote" slug="ALL 3 OFFICERS MUST AGREE" u={u} at={0.14} out={2.7} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (35.96 - 51.57 s): Key 1 & 2 YES -> Arkhipov Veto NO -> Surface Orders -> Epilogue Map
// =====================================================================================================
const CUTS3 = [35.96, 40.44, 44.18, 47.14, 51.57];

// H (35.96 - 40.44 s): "The captain said yes. The political officer said yes. Only one man stood in the way:"
const KEYS_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.85, 1.05, 3.0], look: [-0.35, 1.38, -0.6], fov: 38, roll: 4 },
    { t: 1.14, pos: [-0.55, 1.08, 2.65], look: [-0.35, 1.4, -0.6], fov: 36, roll: 1 },
  ],
  [
    { t: 1.14, pos: [0.65, 1.05, 3.05], look: [0.18, 1.36, -0.6], fov: 38, roll: -4 },
    { t: 2.9, pos: [0.35, 1.08, 2.65], look: [0.18, 1.38, -0.6], fov: 36, roll: -1 },
  ],
  [
    { t: 2.9, pos: [-0.3, 1.02, 2.8], look: [0.1, 1.4, -0.6], fov: 36, roll: 5 },
    { t: 4.48, pos: [-0.08, 1.08, 2.35], look: [0.1, 1.42, -0.6], fov: 34, roll: 2 },
  ],
];
const K_SAV: Beat[] = [
  { t: -1, pose: "point", expr: "angry", yaw: 0.2 },
  { t: 0.25, pose: "cheer", expr: "smug", yaw: 0.0, nod: true, dur: 0.4 },
];
const K_MAS: Beat[] = [
  { t: -1, pose: "hips", expr: "suspicious", yaw: -0.1 },
  { t: 1.25, pose: "point", expr: "angry", yaw: 0.0, nod: true, dur: 0.4 },
];
const K_ARK: Beat[] = [
  { t: -1, pose: "hips", expr: "suspicious", yaw: -0.15 },
  { t: 2.95, pose: "hold", expr: "stare", yaw: 0.0, head: -3, dur: 0.45 },
];

const ShotKeysTurned = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(KEYS_CAM, u), t, 0.007, [[0.5, 0.014], [1.7, 0.014], [2.9, 0.012]], u);
  const S = perform(reg, "savitsky", K_SAV, u, t, 3);
  const M2 = perform(reg, "maslennikov", K_MAS, u, t + 1, 5);
  const A = perform(reg, "arkhipov", K_ARK, u, t + 2, 2);
  const stage = u < 1.14 ? 0 : u < 2.9 ? 1 : 2;
  return {
    cam,
    mood: WAR,
    focus: (stage === 0 ? [-0.35, 1.4, -0.6] : stage === 1 ? [0.18, 1.38, -0.6] : [0.1, 1.4, -0.6]) as V3,
    blur: 2.0,
    scene: (
      <>
        <SubBulkhead flash={stage < 2 ? 0.65 : 0.35} />
        <SubConsole p={[0.78, 0, -0.2]} yaw={-0.45} mode="keys2" />
        <pointLight position={[0, 2.6, 1.4]} color={stage === 2 ? "#ffd6a0" : "#ffaa80"} intensity={11} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={2.6} color={stage === 2 ? "#ffc98a" : "#ff5038"} op={0.09} n={3} />
        {stage === 0 ? <Cutout sprite={S.sprite} p={[-0.35, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={S.squash} tilt={S.tilt} /> : null}
        {stage === 1 ? <Cutout sprite={M2.sprite} p={[0.18, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={M2.squash} tilt={M2.tilt} /> : null}
        {stage === 2 ? <Cutout sprite={A.sprite} p={[0.1, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text={stage === 0 ? "KEY 1 // CAPTAIN: YES" : stage === 1 ? "KEY 2 // POLITICAL OFF: YES" : "KEY 3 // ARKHIPOV"} />
        <LowerThird
          title={stage === 0 ? "Captain says yes" : stage === 1 ? "Political officer: yes" : "One man left"}
          slug={stage === 0 ? "LAUNCH KEY 1 ARMED" : stage === 1 ? "LAUNCH KEY 2 ARMED" : "FINAL KEY REQUIRED"}
          u={u}
          at={0.12}
          out={4.3}
        />
      </>
    ),
  };
};

// I (40.44 - 44.18 s): "Vasili Arkhipov. Sweat dripping, he refused to turn his key."
const VETO_CAM: Key[][] = [
  [
    { t: 0, pos: [0.38, 1.04, 2.7], look: [0, 1.4, -0.6], fov: 36, roll: -4 },
    { t: 2.34, pos: [0.15, 1.08, 2.35], look: [0, 1.42, -0.6], fov: 34, roll: -1 },
  ],
  [
    { t: 2.34, pos: [-0.3, 1.02, 2.45], look: [0, 1.38, -0.55], fov: 35, roll: 4 },
    { t: 3.74, pos: [-0.08, 1.06, 2.15], look: [0, 1.4, -0.55], fov: 33, roll: 1 },
  ],
];
const ARK_VETO: Beat[] = [
  { t: -1, pose: "hold", expr: "stare", yaw: 0.1 },
  { t: 1.4, pose: "hips", expr: "shocked", yaw: -0.1, head: -5, dur: 0.45 },
  { t: 2.38, pose: "point", expr: "angry", yaw: 0.0, talk: true, head: 2, dur: 0.4 },
];

const ShotArkhipovVeto = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(VETO_CAM, u), t, 0.006, [[2.4, 0.018]], u);
  const A = perform(reg, "arkhipov", ARK_VETO, u, t, 2, [2.4]);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.4, -0.6] as V3,
    blur: 2.1,
    scene: (
      <>
        <SubBulkhead flash={0.25} />
        <SubConsole p={[0.85, 0, -0.25]} yaw={-0.55} mode={u >= 2.4 ? "keys3" : "keys2"} />
        <Desk p={[-0.15, 0, 0.1]} s={1.0} />
        <DeskLamp p={[-0.65, 0.86, 0.05]} yaw={0.4} power={8} />
        <pointLight position={[0, 2.7, 1.4]} color={u >= 2.4 ? "#a8f0c8" : "#ffd29a"} intensity={12} distance={7} decay={2} castShadow />
        <Shafts from={[0, 4.8, -1.2]} to={[0, 0.1, -1.2]} w={2.6} color={u >= 2.4 ? "#68e8a8" : "#ffc98a"} op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Stamp text="VETO: NO" p={[-0.05, 1.24, -0.18]} w={0.42} k={(u - 2.4) / 0.18} yaw={0.05} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="VASILI ARKHIPOV // 2ND IN COMMAND" />
        <LowerThird title="Vasili Arkhipov" slug="REFUSED TO TURN THE LAUNCH KEY" u={u} at={0.14} out={3.6} />
      </>
    ),
  };
};

// J (44.18 - 47.14 s): "He convinced the captain to surface and await orders."
const SURF_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.95, 1.06, 4.35], look: [0, 1.25, -0.5], fov: 44, roll: 3 },
    { t: 1.08, pos: [-0.55, 1.1, 3.85], look: [0, 1.28, -0.5], fov: 41, roll: 1 },
  ],
  [
    { t: 1.08, pos: [0.4, 1.02, 2.85], look: [-0.15, 1.38, -0.6], fov: 37, roll: -3 },
    { t: 2.96, pos: [0.15, 1.08, 2.45], look: [-0.15, 1.42, -0.6], fov: 35, roll: 0 },
  ],
];
const ARK_SURF: Beat[] = [
  { t: -1, pose: "point", expr: "neutral", yaw: -0.2, talk: true },
  { t: 1.1, pose: "hips", expr: "smug", yaw: 0.05, nod: true, head: -4, dur: 0.45 },
];
const SAV_SURF: Beat[] = [
  { t: -1, pose: "hips", expr: "weary", yaw: 0.35 },
  { t: 1.2, pose: "hold", expr: "sad", yaw: 0.2, nod: true, dur: 0.45 },
];

const ShotSurfaceOrders = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(SURF_CAM, u), t, 0.005);
  const A = perform(reg, "arkhipov", ARK_SURF, u, t, 2);
  const S = perform(reg, "savitsky", SAV_SURF, u, t + 1, 3);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.55] as V3,
    blur: 1.8,
    scene: (
      <>
        <SubBulkhead flash={0.2} cool />
        <Desk p={[0, 0, 0.1]} s={1.0} />
        {/* Moonlight shaft from opened conning tower hatch */}
        <Shafts from={[0, 5.2, -0.8]} to={[0, 0.1, -0.6]} w={2.8} color="#82b8ff" op={0.18} n={4} />
        <pointLight position={[0, 3.0, 1.4]} color="#9ec8ff" intensity={12} distance={8} decay={2} castShadow />
        <Cutout sprite={A.sprite} p={[-0.25, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        {u < 1.15 ? <Cutout sprite={S.sprite} p={[0.48, 0, -0.15]} h={1.92} cam={cam.pos} lit flip squash={S.squash} tilt={-S.tilt} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="ORDER // SURFACE SUBMARINE" />
        <LowerThird title="Stand down" slug="B-59 SURFACED AT NIGHT" u={u} at={0.12} out={2.8} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1547 frames = 51.57 s)
// =====================================================================================================
export const ARKHIPOV_PART1_FRAMES = Math.round(CUTS1[4] * FPS); // 537 frames (0..536)
export const ArkhipovPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useArkhipovSheets([CUBA_ATLANTIC]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : 3;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotSubHook(u, t, reg) : i === 3 ? ShotHullHeat(u, t, reg) : null;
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
        <ArkhipovMapFrame sh={i === 1 ? shotSubAtlantic(u, s) : shotDestroyerRing(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={ARKHIPOV_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile("arkhipov_narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const ARKHIPOV_PART2_START = ARKHIPOV_PART1_FRAMES; // 537
export const ARKHIPOV_PART2_FRAMES = Math.round(CUTS2[4] * FPS) - ARKHIPOV_PART2_START; // 542 frames (537..1078)
export const ArkhipovPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useArkhipovSheets([CUBA_ATLANTIC]);
  const f = useCurrentFrame();
  const s = (ARKHIPOV_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : 3;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotRadioDeadBlast(u, t, reg) :
      i === 1 ? ShotSavitskyOrder(u, t, reg) :
      i === 2 ? ShotBlastQuote(u, t, reg) :
      ShotThreeKeysRule(u, t, reg);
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
      <Captions captions={ARKHIPOV_CAPTIONS} baseFrame={ARKHIPOV_PART2_START} />
      {audio ? <Audio src={staticFile("arkhipov_narration.mp3")} startFrom={ARKHIPOV_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const ARKHIPOV_PART3_START = ARKHIPOV_PART2_START + ARKHIPOV_PART2_FRAMES; // 1079
export const ARKHIPOV_PART3_FRAMES = ARKHIPOV_TOTAL_FRAMES - ARKHIPOV_PART3_START; // 468 frames (1079..1546)
export const ArkhipovPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useArkhipovSheets([CUBA_ATLANTIC]);
  const f = useCurrentFrame();
  const s = (ARKHIPOV_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : 3;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotKeysTurned(u, t, reg) :
      i === 1 ? ShotArkhipovVeto(u, t, reg) :
      i === 2 ? ShotSurfaceOrders(u, t, reg) :
      null;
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
        <ArkhipovMapFrame sh={shotArkhipovEpilogue(u, s)} id={i} />
      )}
      <Bars />
      <Captions captions={ARKHIPOV_CAPTIONS} baseFrame={ARKHIPOV_PART3_START} />
      {audio ? <Audio src={staticFile("arkhipov_narration.mp3")} startFrom={ARKHIPOV_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
