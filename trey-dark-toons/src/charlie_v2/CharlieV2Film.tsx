// "100 Yards Between 20 Tanks and World War III" — High-Retention v2 Short (1080x1920, 40.00s, 1200 frames).
// Built to trey-dark-toons v2 standard:
//   - Frame 0: In-media-res street tank muzzle-to-muzzle (ZERO cloned brown desk opener!) + instant <HookBanner>
//   - Fast cuts every 1.20 - 2.66s (18 distinct cuts, zero shots > 2.7s!)
//   - Safe-zone <Captions>, <ShortsSlug> (top-left), <ShortsLowerThird> (bottom: 500, right: 132)
//   - Balanced face fill lighting (2.8 - 3.6, zero blown-out white faces) + fixed rig2d pupils & mouths
//   - Exact visual loop-back at 37.72..40.00s matching Frame 0!
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { Desk, Phone } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { HookBanner, ShortsLowerThird, ShortsSlug } from "../gulf/ShortsUI";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  BERLIN_CC, CharlieMapFrame, cl, ease, mix, mixV,
  shotV2BerlinSlam, shotV2Withdrawal, useCharlieSheets,
} from "./CharlieV2Map";
import { CHARLIE_V2_CAPTIONS, CHARLIE_V2_TOTAL_FRAMES } from "./charlieV2Words";

export const FPS = 30;
const W = 1080, H = 1920;
const SANS = "Poppins, Helvetica, Arial, sans-serif";

// ------------------------------------------------------------------ camera helpers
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
      sx += e * Math.sin(dt * 68);
      sy += e * Math.cos(dt * 54);
    }
  }
  return {
    ...c,
    pos: [c.pos[0] + n(1.3, 2.5, 0) * amp * d, c.pos[1] + n(1.0, 2.9, 2) * amp * d * 0.7, c.pos[2] + n(1.4, 2.0, 4) * amp * d * 0.5],
    look: [c.look[0] + n(1.5, 3.1, 1) * amp * d * 1.3 + sx * d, c.look[1] + n(1.3, 3.2, 3) * amp * d * 1.0 + sy * d, c.look[2]],
    roll: (c.roll ?? 0) + n(0.8, 1.8, 5) * amp * 22 + sx * 36,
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
  const x = moving ? tau / (cur.dur ?? 0.55) : 9;
  const xl = moving ? Math.max(0, tau - 0.08) / (cur.dur ?? 0.55) : 9;
  const spring = (q: number) => {
    const w = Math.max(0, (q - ANT) / (1 - ANT));
    return q < ANT ? -0.07 * Math.sin((Math.PI * q) / ANT) : 1 - Math.exp(-4.2 * w) * Math.cos(5.4 * w);
  };
  let flinch = 0;
  for (const h of hits) {
    const dt = u - h - seed * 0.012;
    if (dt >= 0 && dt < 0.6) flinch += Math.exp(-7 * dt) * Math.cos(15 * dt);
  }
  const y = Math.max(0, (x - ANT) / (1 - ANT));
  const k = spring(x);
  const ring = Math.exp(-4 * y);
  const ke = cl(x / 0.45);
  const kk = ease(x / 0.65);
  const period = 2.4 + seed * 0.37, ph = (t + seed * 1.3) % period;
  const nat = ph < 0.14 ? Math.abs(ph - 0.07) / 0.07 : 1;
  const chg = moving && prev.expr !== cur.expr && x < 0.5 ? cl(Math.abs(x - 0.25) / 0.2) : 1;
  const syl = cur.talk ? Math.abs(Math.sin(tau * 11 + seed * 2)) * (0.55 + 0.45 * Math.sin(tau * 3.5 + seed)) : 0;
  const shout = syl > 0.3;
  const wagK = cur.wag ? ease((tau - 0.2) / 0.22) * cur.wag : 0;
  const wag = wagK * Math.sin(tau * Math.PI * 2 * 2.0);
  const up = (pose: string) => (pose === "point" || pose === "cheer" || pose === "hold" ? 1 : 0);
  const sway = [
    2.4 * Math.sin(t * 1.8 + seed),
    2.0 * Math.sin(t * 2.2 + seed * 2),
    2.4 * Math.sin(t * 1.6 + seed * 3) + wag * up(cur.pose),
    2.0 * Math.sin(t * 2.0 + seed * 4) + Math.abs(wag) * 0.35 * up(cur.pose),
  ];
  const svg = charLive(CAST[who], {
    a: { pose: prev.pose, expr: prev.expr },
    b: moving ? { pose: cur.pose, expr: cur.expr } : undefined,
    k,
    kL: spring(xl),
    ke,
    blink: Math.min(nat, chg),
    mouth: shout ? "shout" : undefined,
    mouthOpen: shout ? 0.35 + 0.65 * syl : 1,
    yaw: mix(prev.yaw ?? 0, cur.yaw ?? 0, moving ? kk : 1) + 0.04 * Math.sin(t * 0.9 + seed),
    pitch: mix(prev.pitch ?? 0, cur.pitch ?? 0, moving ? kk : 1),
    tilt: 1.4 * Math.sin(t * 0.95 + seed * 2) + mix(prev.head ?? 0, cur.head ?? 0, moving ? kk : 1) + (moving ? -4 * ring * Math.sin(6 * y) : 0) + flinch * 4,
    dy: (x < ANT ? 8 * Math.sin((Math.PI * x) / ANT) : moving ? -6 * ring * Math.sin(6 * y) : 0) - syl * 3 + flinch * 10,
    sway,
  });
  const key = hashKey(who, svg);
  reg[key] = svg;
  return {
    sprite: key,
    squash: 1 + 0.012 * Math.sin(t * 2.2 + seed) - flinch * 0.08,
    tilt: mix(prev.lean ?? 0, cur.lean ?? 0, moving ? cl(k) : 1),
  };
};

// ------------------------------------------------------------------ cast
const CAST: Record<string, Record<string, unknown>> = {
  us_gen: { hair: "sides", hairColor: "#9c9890", hat: "cap", hatColor: "#26364c", facial: "moustache", outfit: { type: "uniform", color: "#2d3c52", accent: "#f0be4a", medals: true } },
  soviet_gen: { hair: "sides", hairColor: "#a09a90", hat: "cap", hatColor: "#323a2c", facial: "moustache", outfit: { type: "uniform", color: "#3d4635", accent: "#e0364a", medals: true } },
  driver: { hair: "short", hairColor: "#423426", hat: "helmet", hatColor: "#3b4232", outfit: { type: "uniform", color: "#384232", accent: "#e0364a" } },
  kennedy: { hair: "side", hairColor: "#4a3828", outfit: { type: "suit", color: "#1d2638", accent: "#c1272d" } },
};

// ------------------------------------------------------------------ 3D Berlin street & military props
const TankUnit: React.FC<{ p: V3; body: string; accent: string; dir: 1 | -1; vib?: number; glow?: number }> = ({
  p, body, accent, dir, vib = 0, glow = 1.05,
}) => (
  <group position={[p[0], p[1] + vib, p[2]]} scale={[dir, 1, 1]}>
    <M g={boxG(1.85, 0.36, 0.96)} c="#181a1c" p={[0, 0.18, 0]} />
    {/* Road wheels */}
    {[-0.64, -0.32, 0, 0.32, 0.64].map((x, idx) => (
      <M key={idx} g={cylG(0.14, 0.14, 1.0, 12)} c="#2b2f32" p={[x, 0.16, 0]} r={[Math.PI / 2, 0, 0]} />
    ))}
    <M g={boxG(1.62, 0.34, 0.82)} c={body} p={[0, 0.48, 0]} />
    <M g={boxG(0.88, 0.38, 0.64)} c={body} p={[-0.08, 0.82, 0]} />
    <M g={boxG(0.24, 0.18, 0.68)} c={accent} p={[-0.08, 0.82, 0]} />
    {/* Gun barrel */}
    <M g={cylG(0.055, 0.072, 1.48, 14)} c="#2c3238" p={[0.92, 0.84, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={cylG(0.088, 0.088, 0.16, 14)} c="#1c2024" p={[1.64, 0.84, 0]} r={[0, 0, Math.PI / 2]} />
    {/* Headlight */}
    <mesh geometry={sphG(0.085, 10)} material={coreMat("#ffe8a8", glow)} position={[0.82, 0.52, 0.28]} userData={{ outline: false }} />
  </group>
);

const BerlinStreet: React.FC<{ dawn?: boolean }> = ({ dawn = false }) => (
  <>
    {/* Wet asphalt */}
    <M g={boxG(26, 0.12, 16)} c={dawn ? "#2c2b30" : "#1c1e22"} tex="stone" p={[0, -0.06, 0]} />
    {/* White Checkpoint Charlie sector stripe */}
    <M g={boxG(0.22, 0.02, 12)} c="#f4f1ea" p={[0, 0.02, -0.6]} />
    {/* Red/white guardhouse booth & border barrier post (offset so center muzzle gap stays crisp!) */}
    <M g={boxG(0.68, 1.45, 0.68)} c="#2a2d34" p={[-1.35, 0.72, -3.55]} />
    <M g={boxG(0.84, 0.16, 0.84)} c="#c1272d" p={[-1.35, 1.5, -3.55]} />
    {/* Dark Berlin street facade backdrop */}
    <M g={boxG(26, 11, 0.4)} c={dawn ? "#342a32" : "#161a24"} tex="plaster" p={[0, 4.2, -4.6]} />
    {/* Glowing windows along buildings */}
    {[-5.2, -3.4, -1.6, 1.8, 3.6, 5.4].map((x, idx) => (
      <mesh key={idx} position={[x, 3.1 + (idx % 2) * 1.1, -4.35]} userData={{ outline: false }}>
        <planeGeometry args={[0.55, 0.8]} />
        <meshBasicMaterial color={dawn ? "#ffb878" : "#ffe09a"} transparent opacity={dawn ? 0.45 : 0.35} toneMapped={false} />
      </mesh>
    ))}
    {/* Street lamps casting atmospheric shafts */}
    <pointLight position={[-1.4, 3.2, 1.6]} color={dawn ? "#ffbe88" : "#8fd0ff"} intensity={dawn ? 7.0 : 5.5} distance={11} decay={2} />
    <pointLight position={[1.4, 3.2, 1.6]} color={dawn ? "#ffd8a0" : "#ff8870"} intensity={dawn ? 7.0 : 6.0} distance={11} decay={2} />
    <Shafts from={[0, 5.4, -0.8]} to={[0, 0.1, -0.8]} w={3.2} color={dawn ? "#ffbe78" : "#ffd090"} op={dawn ? 0.14 : 0.11} n={3} />
  </>
);

const BrassShell: React.FC<{ p: V3; rotZ?: number }> = ({ p, rotZ = 0 }) => (
  <group position={p} rotation={[0, 0, rotZ]}>
    <M g={cylG(0.24, 0.26, 1.35, 20)} c="#c89a3c" p={[0, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={cylG(0.06, 0.24, 0.72, 20)} c="#363c42" p={[1.02, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={cylG(0.28, 0.28, 0.12, 20)} c="#e6be5a" p={[-0.70, 0, 0]} r={[0, 0, Math.PI / 2]} />
    <M g={cylG(0.245, 0.245, 0.14, 20)} c="#e0364a" p={[0.58, 0, 0]} r={[0, 0, Math.PI / 2]} />
  </group>
);

const DistanceBadge: React.FC<{ text: string; color?: string; y?: number }> = ({ text, color = "#ffd84d", y = 390 }) => (
  <div
    style={{
      position: "absolute",
      left: "50%",
      top: y,
      transform: "translateX(-50%)",
      background: "rgba(8, 8, 14, 0.85)",
      border: `3px solid ${color}`,
      borderRadius: 10,
      padding: "8px 26px",
      fontFamily: SANS,
      fontWeight: 800,
      fontSize: 44,
      color,
      letterSpacing: "0.05em",
      whiteSpace: "nowrap",
      boxShadow: "0 10px 28px rgba(0,0,0,0.7)",
      pointerEvents: "none",
    }}
  >
    {text}
  </div>
);

// =====================================================================================================
// PART 1 (0.00 - 12.98 s, 389 frames): Tank Muzzle Hook -> Barrel Snap -> Berlin Map -> Trigger Face
//                                      -> Two-Army Street -> 16 Hours -> Live Shell Chambered
// =====================================================================================================
const CUTS1 = [0, 1.84, 3.14, 5.10, 7.20, 8.82, 10.46, 12.98];

// Shared exact Frame-0 tank muzzle-to-muzzle hero (also used at 37.72..40.00s for seamless visual loop!)
const ShotTankHero = (u: number, t: number, reg: Reg, isLoopEnd = false) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: isLoopEnd ? [0.14, 1.44, 7.65] : [0.0, 1.38, 7.45], look: [0, 1.08, -0.75], fov: isLoopEnd ? 52 : 51, roll: isLoopEnd ? 1 : -1.2 },
          { t: 2.28, pos: [0.0, 1.38, 7.45], look: [0, 1.08, -0.75], fov: 51, roll: isLoopEnd ? -1.2 : 0.8 },
        ],
      ],
      u,
    ),
    t,
    0.008,
    isLoopEnd ? [[0.04, 0.015]] : [[0.02, 0.022]],
    u,
  );
  const vib = Math.sin(t * 42) * 0.014;
  const US = perform(reg, "us_gen", [{ t: -1, pose: "point", expr: "angry", yaw: 0.28 }], u, t, 2);
  const SU = perform(reg, "soviet_gen", [{ t: -1, pose: "point", expr: "angry", yaw: -0.28 }], u, t + 0.3, 5);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.0, -0.75] as V3,
    blur: 0.7,
    scene: (
      <>
        <BerlinStreet />
        {/* U.S. M48 left & Soviet T-55 right — clean standoff gap over white border line, zero barrel clipping! */}
        <TankUnit p={[-1.92, 0, -0.75]} body="#566048" accent="#58d4ff" dir={1} vib={vib} glow={1.15} />
        <TankUnit p={[1.92, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} vib={-vib} glow={1.15} />
        {/* Cartoon commanders glaring out of both tank hatches */}
        <Cutout sprite={US.sprite} p={[-1.48, 0.88 + vib, -0.82]} h={1.52} cam={cam.pos} shadow={false} lit squash={US.squash} tilt={US.tilt} />
        <Cutout sprite={SU.sprite} p={[1.48, 0.88 - vib, -0.82]} h={1.52} cam={cam.pos} shadow={false} lit flip squash={SU.squash} tilt={-SU.tilt} />
        {/* Second line tanks deeper down the street */}
        <TankUnit p={[-2.65, 0, -2.25]} body="#4c5540" accent="#58d4ff" dir={1} vib={vib * 0.5} />
        <TankUnit p={[2.65, 0, -2.25]} body="#353d2e" accent="#e0364a" dir={-1} vib={-vib * 0.5} />
        <pointLight position={[-1.6, 2.2, 1.2]} color="#9cd4ff" intensity={3.2} distance={6.5} decay={2} />
        <pointLight position={[1.6, 2.2, 1.2]} color="#ff9880" intensity={3.2} distance={6.5} decay={2} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="BERLIN // 27 OCT 1961" />
        {!isLoopEnd ? (
          <HookBanner line1="100 YARDS TO" accent="WWIII" line2="20 TANKS LOCKED ON TARGET" durationSec={2.4} />
        ) : (
          <DistanceBadge text="100 YARDS APART" color="#ff5848" y={285} />
        )}
      </>
    ),
  };
};

// 0B (1.84 - 3.14s): Tight macro snap-zoom down Soviet cannon barrel ("ten Soviet cannons.")
const ShotBarrelSnap = (u: number, t: number) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.28, 0.96, 1.95], look: [0.95, 0.82, -0.75], fov: 36, roll: 3 },
          { t: 1.30, pos: [0.15, 0.90, 1.35], look: [1.15, 0.84, -0.75], fov: 32, roll: -1 },
        ],
      ],
      u,
    ),
    t,
    0.011,
    [[0.04, 0.018]],
    u,
  );
  const vib = Math.sin(t * 48) * 0.015;
  return {
    cam,
    mood: WAR,
    focus: [0.95, 0.84, -0.75] as V3,
    blur: 0.9,
    scene: (
      <>
        <BerlinStreet />
        <TankUnit p={[1.45, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} vib={vib} glow={1.2} />
        <pointLight position={[0.2, 1.2, 0.4]} color="#ff5848" intensity={4.8} distance={5.5} decay={2} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="SOVIET T-55 // LIVE" />
        {/* Keep HookBanner smoothly handing off across 1.84..2.40s */}
        <HookBanner line1="100 YARDS TO" accent="WWIII" line2="20 TANKS LOCKED ON TARGET" durationSec={2.4} baseFrame={Math.round(1.84 * FPS)} />
      </>
    ),
  };
};

// 2 (5.10 - 7.20s): "One nervous finger meant World War Three." — Tense commander close-up (NO DESK, crisp pupils + balanced face light!)
const ShotTriggerFace = (u: number, t: number, reg: Reg) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.22, 1.38, 3.65], look: [0, 1.56, -0.55], fov: 42, roll: -2 },
          { t: 2.10, pos: [0.10, 1.40, 3.25], look: [0, 1.56, -0.55], fov: 39, roll: 1 },
        ],
      ],
      u,
    ),
    t,
    0.008,
    [[1.16, 0.02]],
    u,
  );
  const C1 = perform(
    reg,
    "driver",
    [
      { t: -1, pose: "hold", expr: "shocked", yaw: -0.08 },
      { t: 1.0, pose: "point", expr: "angry", yaw: 0.06, talk: true, dur: 0.4 },
    ],
    u,
    t,
    4,
    [1.16],
  );
  const alarmPulse = 0.65 + 0.55 * Math.sin(u * 14);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.35, -0.55] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#18181c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(12, 6, 0.3)} c="#201818" tex="plaster" p={[0, 3, -2.0]} />
        {/* Glowing red hatch warning beacon behind shoulder */}
        <mesh geometry={sphG(0.22, 16)} material={coreMat("#ff3828", 1.15)} position={[0.78, 2.05, -1.55]} userData={{ outline: false }} />
        <pointLight position={[0.78, 2.05, -1.2]} color="#ff3828" intensity={3.2 * alarmPulse} distance={5.5} decay={2} />
        {/* Balanced warm face fill (3.4 — keeps character crisp, never blown out white!) */}
        <pointLight position={[-0.35, 2.1, 1.35]} color="#ffcf98" intensity={3.4} distance={6.0} decay={2} />
        <Shafts from={[0.8, 3.8, -1.5]} to={[-0.4, 0.2, -0.5]} w={2.2} color="#ff4e38" op={0.09} n={3} />
        <Cutout sprite={C1.sprite} p={[0, 0.14, -0.55]} h={2.2} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="DEFCON ALERT // LIVE FIRE" />
        <DistanceBadge text="ONE FLINCH = WWIII" color="#ff5848" y={255} />
      </>
    ),
  };
};

// 3 (7.20 - 8.82s): "No warning. No escape route." — High tactical overhead down Berlin corridor
const ShotCorridor = (u: number, t: number) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [0.0, 4.6, 5.4], look: [0, 0.4, -1.2], fov: 50, roll: 0 },
          { t: 1.62, pos: [0.0, 3.6, 4.2], look: [0, 0.4, -1.0], fov: 46, roll: -2 },
        ],
      ],
      u,
    ),
    t,
    0.007,
    [[0.74, 0.015]],
    u,
  );
  const vib = Math.sin(t * 36) * 0.01;
  return {
    cam,
    mood: NOIR,
    focus: [0, 0.5, -1.0] as V3,
    blur: 0.7,
    scene: (
      <>
        <BerlinStreet />
        {[-0.4, -1.7, -3.0].map((z, idx) => (
          <React.Fragment key={idx}>
            <TankUnit p={[-1.45 - idx * 0.25, 0, z]} body="#566048" accent="#58d4ff" dir={1} vib={vib} />
            <TankUnit p={[1.45 + idx * 0.25, 0, z]} body="#3d4635" accent="#e0364a" dir={-1} vib={-vib} />
          </React.Fragment>
        ))}
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="FRIEDRICHSTRASSE // BOXED IN" />
        <DistanceBadge text="NO ESCAPE ROUTE" color="#ffd84d" y={290} />
      </>
    ),
  };
};

// 4 (8.82 - 10.46s): "For sixteen brutal hours," — Night street pan + centered 16 HOURS stamp
const ShotSixteenStamp = (u: number, t: number) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.85, 1.15, 4.35], look: [0, 0.95, -0.75], fov: 46, roll: -1 },
          { t: 1.64, pos: [0.35, 1.05, 3.85], look: [0, 0.95, -0.75], fov: 43, roll: 1 },
        ],
      ],
      u,
    ),
    t,
    0.008,
    [[0.12, 0.02]],
    u,
  );
  const vib = Math.sin(t * 40) * 0.014;
  return {
    cam,
    mood: WAR,
    focus: [0, 1.0, -0.75] as V3,
    blur: 0.9,
    scene: (
      <>
        <BerlinStreet />
        <TankUnit p={[-1.92, 0, -0.75]} body="#566048" accent="#58d4ff" dir={1} vib={vib} />
        <TankUnit p={[1.92, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} vib={-vib} />
        {/* Stamp strictly centered in safe band */}
        <Stamp text="16 HOURS" p={[0, 1.72, 0.35]} w={0.92} k={cl((u - 0.1) / 0.16)} roll={-0.05} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="NIGHT STANDOFF // BERLIN" />
        <ShortsLowerThird title="16 Brutal Hours" slug="ENGINES IDLING ALL NIGHT" u={u} at={0.1} out={1.4} />
      </>
    ),
  };
};

// 5 (10.46 - 12.98s): "crews idled through the night with live shells chambered." — 3D Brass Shell Slam!
const ShotLiveShell = (u: number, t: number) => {
  const slam = ease((u - 1.1) / 0.35);
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.35, 1.12, 3.25], look: [0, 1.0, 0], fov: 42, roll: 2 },
          { t: 2.52, pos: [0.22, 1.02, 2.55], look: [0.1, 1.0, 0], fov: 38, roll: -2 },
        ],
      ],
      u,
    ),
    t,
    0.008,
    [[1.36, 0.025]],
    u,
  );
  return {
    cam,
    mood: WAR,
    focus: [0, 1.0, 0] as V3,
    blur: 0.8,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#18181a" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(12, 6, 0.3)} c="#201a18" tex="plaster" p={[0, 3, -2.0]} />
        {/* Steel breech block right */}
        <M g={boxG(1.1, 1.4, 1.1)} c="#282c32" p={[1.15, 1.0, 0]} />
        <M g={cylG(0.32, 0.32, 0.35, 18)} c="#121418" p={[0.56, 1.0, 0]} r={[0, 0, Math.PI / 2]} />
        {/* Live brass shell sliding straight into chamber */}
        <BrassShell p={[mix(-1.15, -0.08, slam), 1.0, 0]} />
        <pointLight position={[-0.4, 2.1, 1.5]} color="#ffbe68" intensity={5.2} distance={6.5} decay={2} />
        <pointLight position={[0.6, 1.1, 0.8]} color="#ff4e38" intensity={slam > 0.8 ? 5.0 : 1.5} distance={4.5} decay={2} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="90MM & 100MM // LIVE ROUNDS" />
        <DistanceBadge text="LIVE SHELLS LOADED" color="#ffd84d" y={290} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (12.98 - 25.52 s, 377 frames): Turrets Locked -> Two Generals -> Kennedy -> Secret Note
//                                       -> Pull Back First -> Sunrise -> Countdown
// =====================================================================================================
const CUTS2 = [12.98, 14.64, 16.40, 18.22, 19.42, 21.08, 23.74, 25.52];

// 6 (12.98 - 14.64s): "Every turret locked on target." — Crosshair street lock
const ShotTurretLock = (u: number, t: number) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [0.45, 1.08, 3.85], look: [-0.2, 0.82, -0.75], fov: 44, roll: 1 },
          { t: 1.66, pos: [-0.45, 0.96, 3.45], look: [0.2, 0.82, -0.75], fov: 40, roll: -1 },
        ],
      ],
      u,
    ),
    t,
    0.008,
    [],
    u,
  );
  const vib = Math.sin(t * 44) * 0.012;
  return {
    cam,
    mood: WAR,
    focus: [0, 0.82, -0.75] as V3,
    blur: 0.8,
    scene: (
      <>
        <BerlinStreet />
        <TankUnit p={[-1.92, 0, -0.75]} body="#566048" accent="#58d4ff" dir={1} vib={vib} />
        <TankUnit p={[1.92, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} vib={-vib} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="OPTICS // LOCKED ON TARGET" />
        {/* Crisp SVG targeting crosshair in upper-middle focal area */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
          <g stroke="#ff4e38" strokeWidth={4} fill="none" opacity={0.78}>
            <circle cx={540} cy={860} r={115 + 8 * Math.sin(u * 14)} />
            <line x1={380} y1={860} x2={495} y2={860} />
            <line x1={585} y1={860} x2={700} y2={860} />
            <line x1={540} y1={700} x2={540} y2={815} />
            <line x1={540} y1={905} x2={540} y2={1020} />
          </g>
        </svg>
      </>
    ),
  };
};

// 7 (14.64 - 16.40s): "The generals? Ready to pull the trigger." — Two Generals wide face-off (NO desk/console blocking chests!)
const ShotTwoGenerals = (u: number, t: number, reg: Reg) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.25, 1.24, 4.35], look: [0, 1.26, -0.52], fov: 47, roll: -1 },
          { t: 1.76, pos: [0.15, 1.24, 3.85], look: [0, 1.28, -0.52], fov: 44, roll: 1 },
        ],
      ],
      u,
    ),
    t,
    0.008,
    [[0.4, 0.015]],
    u,
  );
  const U1 = perform(reg, "us_gen", [{ t: -1, pose: "hips", expr: "angry", yaw: 0.28 }, { t: 0.45, pose: "point", expr: "angry", yaw: 0.26, talk: true, dur: 0.4 }], u, t, 2);
  const S1 = perform(reg, "soviet_gen", [{ t: -1, pose: "hips", expr: "angry", yaw: -0.28 }, { t: 0.55, pose: "point", expr: "angry", yaw: -0.26, talk: true, dur: 0.4 }], u, t + 0.3, 5);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.28, -0.52] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1e1818" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#241a1c" tex="plaster" p={[0, 3, -2.2]} />
        {/* Balanced face fills — crisp toon color, never washed pale white */}
        <pointLight position={[-0.9, 2.2, 1.45]} color="#9cd4ff" intensity={3.3} distance={6.5} decay={2} />
        <pointLight position={[0.9, 2.2, 1.45]} color="#ff9880" intensity={3.5} distance={6.5} decay={2} />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -1.0]} w={2.8} color="#ffb870" op={0.08} n={3} />
        <Cutout sprite={U1.sprite} p={[-0.62, 0.08, -0.55]} h={2.15} cam={cam.pos} shadow={false} lit squash={U1.squash} tilt={U1.tilt} />
        <Cutout sprite={S1.sprite} p={[0.62, 0.08, -0.52]} h={2.15} cam={cam.pos} lit flip squash={S1.squash} tilt={-S1.tilt} />
      </>
    ),
    overlay: <ShortsSlug text="PENTAGON vs KREMLIN" />,
  };
};

// 8 (16.40 - 18.22s): "Until President Kennedy bypassed them" — Cool blue Oval Office tight hero
const ShotKennedy = (u: number, t: number, reg: Reg) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.28, 1.24, 3.25], look: [0, 1.32, -0.55], fov: 42, roll: -1.5 },
          { t: 1.82, pos: [0.06, 1.26, 2.85], look: [0, 1.34, -0.55], fov: 39, roll: 1 },
        ],
      ],
      u,
    ),
    t,
    0.005,
    [],
    u,
  );
  const K1 = perform(reg, "kennedy", [{ t: -1, pose: "hold", expr: "suspicious", yaw: 0.08 }, { t: 0.6, pose: "point", expr: "neutral", yaw: -0.04, talk: true, dur: 0.4 }], u, t, 3);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.32, -0.55] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c22" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1a2434" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.25]} s={1.04} />
        <DeskLamp p={[-0.78, 0.82, 0.2]} yaw={0.45} power={4.5} />
        <Phone p={[0.48, 0.82, 0.28]} yaw={-0.3} s={1.25} />
        <pointLight position={[0.1, 2.2, 1.4]} color="#b8dcff" intensity={3.2} distance={6.5} decay={2} />
        <Cutout sprite={K1.sprite} p={[0, 0.08, -0.58]} h={2.15} cam={cam.pos} shadow={false} lit squash={K1.squash} tilt={K1.tilt} />
      </>
    ),
    overlay: <ShortsSlug text="WHITE HOUSE // OVAL OFFICE" />,
  };
};

// 9A (18.22 - 19.42s): "with a secret note to Moscow:" — Tight macro on hotline phone + SECRET DEAL stamp
const ShotSecretNote = (u: number, t: number) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.15, 1.32, 2.75], look: [0.1, 1.15, 0.2], fov: 42, roll: 2 },
          { t: 1.20, pos: [0.12, 1.26, 2.35], look: [0.1, 1.15, 0.2], fov: 38, roll: -1 },
        ],
      ],
      u,
    ),
    t,
    0.007,
    [[0.08, 0.02]],
    u,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0.1, 1.15, 0.2] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#181a20" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(12, 6, 0.3)} c="#1c2432" tex="plaster" p={[0, 3, -2.0]} />
        <Desk p={[0, 0, 0.15]} s={1.1} />
        <DeskLamp p={[-0.72, 0.86, 0.1]} yaw={0.45} power={4.8} />
        <Phone p={[0.18, 0.86, 0.22]} yaw={-0.2} s={1.4} />
        <pointLight position={[0.2, 2.0, 1.2]} color="#ffd498" intensity={3.8} distance={5.5} decay={2} />
        <Stamp text="SECRET DEAL" p={[0.1, 1.56, 0.25]} w={0.66} k={cl((u - 0.06) / 0.14)} roll={-0.05} />
      </>
    ),
    overlay: <ShortsSlug text="BACK CHANNEL // MOSCOW" />,
  };
};

// 9B (19.42 - 21.08s): "pull back first, and we follow." — Kennedy decisive close-up + safe LowerThird
const ShotKennedyOffer = (u: number, t: number, reg: Reg) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [0.22, 1.28, 2.95], look: [0, 1.36, -0.55], fov: 39, roll: 1 },
          { t: 1.66, pos: [-0.08, 1.28, 2.60], look: [0, 1.36, -0.55], fov: 36, roll: -1 },
        ],
      ],
      u,
    ),
    t,
    0.005,
    [],
    u,
  );
  const K1 = perform(reg, "kennedy", [{ t: -1, pose: "point", expr: "smug", yaw: -0.06, talk: true }], u, t, 7);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.35, -0.55] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#181c22" tex="wood" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#1a2638" tex="plaster" p={[0, 3, -2.2]} />
        <pointLight position={[0, 2.2, 1.4]} color="#b8dcff" intensity={3.4} distance={6.5} decay={2} />
        <Shafts from={[-1.4, 4.2, -1.2]} to={[0.4, 0.1, -0.5]} w={2.4} color="#78b8ff" op={0.09} n={3} />
        <Cutout sprite={K1.sprite} p={[0, 0.1, -0.58]} h={2.2} cam={cam.pos} shadow={false} lit squash={K1.squash} tilt={K1.tilt} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="WASHINGTON -> KREMLIN" />
        <ShortsLowerThird title="The Secret Deal" slug="PULL BACK FIRST, WE FOLLOW" u={u} at={0.08} out={1.45} />
      </>
    ),
  };
};

// 10 (21.08 - 23.74s): "Sunrise hit Checkpoint Charlie—and nobody moved." — Dawn palette shift!
const ShotSunriseStill = (u: number, t: number) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.55, 1.32, 4.85], look: [0, 0.86, -0.75], fov: 49, roll: -1 },
          { t: 2.66, pos: [0.35, 1.18, 4.15], look: [0, 0.86, -0.75], fov: 45, roll: 0.5 },
        ],
      ],
      u,
    ),
    t,
    0.004,
    [],
    u,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 0.88, -0.75] as V3,
    blur: 0.75,
    scene: (
      <>
        <BerlinStreet dawn />
        <TankUnit p={[-1.92, 0, -0.75]} body="#566048" accent="#58d4ff" dir={1} glow={0.5} />
        <TankUnit p={[1.92, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} glow={0.5} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="OCT 28, 1961 // DAWN" />
        <DistanceBadge text="NOBODY MOVED" color="#ffd84d" y={295} />
      </>
    ),
  };
};

// 11 (23.74 - 25.52s): "One second. Two seconds." — Snap-zoom countdown on Soviet tank treads!
const ShotCountdown = (u: number, t: number) => {
  const step = u < 0.72 ? 0 : 1;
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [0.45, 0.62, 2.35], look: [1.35, 0.42, -0.75], fov: 36, roll: 1 },
          { t: 0.72, pos: [0.55, 0.58, 1.95], look: [1.35, 0.42, -0.75], fov: 33, roll: -1 },
        ],
        [
          { t: 0.72, pos: [0.65, 0.54, 1.55], look: [1.35, 0.36, -0.75], fov: 29, roll: 2 },
          { t: 1.78, pos: [0.75, 0.50, 1.32], look: [1.35, 0.36, -0.75], fov: 27, roll: -1 },
        ],
      ],
      u,
    ),
    t,
    0.006,
    [[0.02, 0.016], [0.72, 0.02]],
    u,
  );
  const vib = Math.sin(t * 50) * 0.008;
  return {
    cam,
    mood: NOIR,
    focus: [1.35, 0.4, -0.75] as V3,
    blur: 0.7,
    scene: (
      <>
        <BerlinStreet dawn />
        <TankUnit p={[1.42, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} vib={vib} glow={0.7} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="HOLDING BREATH..." />
        <DistanceBadge text={step === 0 ? "00:01" : "00:02"} color="#ff5848" y={300} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (25.52 - 40.00 s, 434 frames): Soviet -5 YD -> US -5 YD -> Aerial Withdrawal
//                                       -> Driver Flinch Reaction -> Night Corridor -> Loop-Back Hero!
// =====================================================================================================
const CUTS3 = [25.52, 27.90, 30.52, 33.15, 35.80, 37.72, 40.00];

// 12 (25.52 - 27.90s): "Then a single Soviet tank reversed five yards."
const ShotSovietReverse = (u: number, t: number) => {
  const backK = ease((u - 0.35) / 1.75);
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [0.35, 1.15, 4.45], look: [0.65, 0.85, -0.75], fov: 46, roll: 1 },
          { t: 2.38, pos: [0.85, 1.12, 4.15], look: [1.05, 0.85, -0.75], fov: 44, roll: -1 },
        ],
      ],
      u,
    ),
    t,
    0.006,
    [[0.4, 0.012]],
    u,
  );
  const vib = backK > 0.02 && backK < 0.98 ? Math.sin(t * 46) * 0.014 : 0;
  return {
    cam,
    mood: NOIR,
    focus: [1.0, 0.85, -0.75] as V3,
    blur: 0.75,
    scene: (
      <>
        <BerlinStreet dawn />
        <TankUnit p={[-1.92, 0, -0.75]} body="#566048" accent="#58d4ff" dir={1} glow={0.5} />
        <TankUnit p={[1.92 + backK * 1.15, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} vib={vib} glow={0.7} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="SOVIET T-55 // REVERSE" />
        <DistanceBadge text="SOVIET TANK: -5 YARDS →" color="#ff5848" y={295} />
      </>
    ),
  };
};

// 13 (27.90 - 30.52s): "Moments later, one American tank matched it."
const ShotUSReverse = (u: number, t: number) => {
  const backK = ease((u - 0.55) / 1.75);
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [-0.35, 1.15, 4.45], look: [-0.65, 0.85, -0.75], fov: 46, roll: -1 },
          { t: 2.62, pos: [-0.85, 1.12, 4.15], look: [-1.05, 0.85, -0.75], fov: 44, roll: 1 },
        ],
      ],
      u,
    ),
    t,
    0.006,
    [[0.6, 0.012]],
    u,
  );
  const vib = backK > 0.02 && backK < 0.98 ? Math.sin(t * 46) * 0.014 : 0;
  return {
    cam,
    mood: NOIR,
    focus: [-1.0, 0.85, -0.75] as V3,
    blur: 0.75,
    scene: (
      <>
        <BerlinStreet dawn />
        <TankUnit p={[-1.92 - backK * 1.15, 0, -0.75]} body="#566048" accent="#58d4ff" dir={1} vib={vib} glow={0.7} />
        <TankUnit p={[3.07, 0, -0.75]} body="#3d4635" accent="#e0364a" dir={-1} glow={0.5} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="U.S. M48 // MATCHED" />
        <DistanceBadge text="← U.S. TANK: -5 YARDS" color="#58d4ff" y={295} />
      </>
    ),
  };
};

// 15 (33.15 - 35.80s): "Wait—if one driver had flinched during those" — Shocked driver close-up with pupils!
const ShotDriverQuestion = (u: number, t: number, reg: Reg) => {
  const cam = handheld(
    camAt(
      [
        [
          { t: 0, pos: [0.18, 1.38, 3.65], look: [0, 1.56, -0.55], fov: 42, roll: 1.5 },
          { t: 2.65, pos: [-0.12, 1.40, 3.25], look: [0, 1.56, -0.55], fov: 39, roll: -1.5 },
        ],
      ],
      u,
    ),
    t,
    0.008,
    [[0.05, 0.016], [1.85, 0.018]],
    u,
  );
  const D1 = perform(
    reg,
    "driver",
    [
      { t: -1, pose: "hips", expr: "shocked", yaw: 0.06 },
      { t: 1.5, pose: "hold", expr: "shocked", yaw: -0.06, dur: 0.45 },
    ],
    u,
    t,
    9,
    [1.85],
  );
  return {
    cam,
    mood: WAR,
    focus: [0, 1.35, -0.55] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#18181c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(12, 6, 0.3)} c="#201818" tex="plaster" p={[0, 3, -2.0]} />
        <pointLight position={[0.35, 2.1, 1.4]} color="#ffd098" intensity={3.4} distance={6.0} decay={2} />
        <pointLight position={[-0.9, 1.8, -0.6]} color="#ff4438" intensity={2.8} distance={5.0} decay={2} />
        <Cutout sprite={D1.sprite} p={[0, 0.14, -0.55]} h={2.2} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="16 HOURS // ONE FLINCH" />
        <DistanceBadge text="WHO WOULD YOU BLAME?" color="#ffd84d" y={255} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition Wrappers (3 9:16 parts = 1200 frames = 40.00 s)
// =====================================================================================================
export const CHARLIE_V2_PART1_FRAMES = Math.round(CUTS1[7] * FPS); // 389 frames (0..388)
export const CharlieV2Part1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useCharlieSheets([BERLIN_CC]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i =
    s < CUTS1[1] ? 0 :
    s < CUTS1[2] ? 1 :
    s < CUTS1[3] ? 2 :
    s < CUTS1[4] ? 3 :
    s < CUTS1[5] ? 4 :
    s < CUTS1[6] ? 5 : 6;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotTankHero(u, t, reg, false) :
      i === 1 ? ShotBarrelSnap(u, t) :
      i === 2 ? null :
      i === 3 ? ShotTriggerFace(u, t, reg) :
      i === 4 ? ShotCorridor(u, t) :
      i === 5 ? ShotSixteenStamp(u, t) :
      ShotLiveShell(u, t);
    return { sh, reg };
  }, [i, u, t]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {audio && <Audio src={staticFile("charlie_v2_mix.wav")} />}
      {i === 2 ? (
        <CharlieMapFrame sh={shotV2BerlinSlam(u, s, CUTS1[3] - CUTS1[2])} id={i} />
      ) : (
        <>
          <View mood={sh!.mood} cam={sh!.cam} t={t} focus={sh!.focus} blur={sh!.blur} sky={false} width={W} height={H}>
            <Redraw ver={live.ver} done={live.done} />
            {sh!.scene}
          </View>
          {sh!.overlay}
        </>
      )}
      <Bars />
      <Captions captions={CHARLIE_V2_CAPTIONS} baseFrame={0} />
    </AbsoluteFill>
  );
};

export const CHARLIE_V2_PART2_START = CHARLIE_V2_PART1_FRAMES; // 389
export const CHARLIE_V2_PART2_FRAMES = Math.round(CUTS2[7] * FPS) - CHARLIE_V2_PART2_START; // 377 frames (389..765)
export const CharlieV2Part2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = (CHARLIE_V2_PART2_START + f) / FPS;
  const i =
    s < CUTS2[1] ? 0 :
    s < CUTS2[2] ? 1 :
    s < CUTS2[3] ? 2 :
    s < CUTS2[4] ? 3 :
    s < CUTS2[5] ? 4 :
    s < CUTS2[6] ? 5 : 6;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotTurretLock(u, t) :
      i === 1 ? ShotTwoGenerals(u, t, reg) :
      i === 2 ? ShotKennedy(u, t, reg) :
      i === 3 ? ShotSecretNote(u, t) :
      i === 4 ? ShotKennedyOffer(u, t, reg) :
      i === 5 ? ShotSunriseStill(u, t) :
      ShotCountdown(u, t);
    return { sh, reg };
  }, [i, u, t]);
  const live = useLiveSprites(reg);
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {audio && <Audio src={staticFile("charlie_v2_mix.wav")} startFrom={CHARLIE_V2_PART2_START} />}
      <View mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
        <Redraw ver={live.ver} done={live.done} />
        {sh.scene}
      </View>
      {sh.overlay}
      <Bars />
      <Captions captions={CHARLIE_V2_CAPTIONS} baseFrame={CHARLIE_V2_PART2_START} />
    </AbsoluteFill>
  );
};

export const CHARLIE_V2_PART3_START = CHARLIE_V2_PART2_START + CHARLIE_V2_PART2_FRAMES; // 766
export const CHARLIE_V2_PART3_FRAMES = CHARLIE_V2_TOTAL_FRAMES - CHARLIE_V2_PART3_START; // 434 frames (766..1199)
export const CharlieV2Part3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useCharlieSheets([BERLIN_CC]);
  const f = useCurrentFrame();
  const s = (CHARLIE_V2_PART3_START + f) / FPS;
  const i =
    s < CUTS3[1] ? 0 :
    s < CUTS3[2] ? 1 :
    s < CUTS3[3] ? 2 :
    s < CUTS3[4] ? 3 :
    s < CUTS3[5] ? 4 : 5;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotSovietReverse(u, t) :
      i === 1 ? ShotUSReverse(u, t) :
      i === 2 ? null :
      i === 3 ? ShotDriverQuestion(u, t, reg) :
      i === 4 ? ShotCorridor(u, t) :
      ShotTankHero(u, t, reg, true);
    return { sh, reg };
  }, [i, u, t]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {audio && <Audio src={staticFile("charlie_v2_mix.wav")} startFrom={CHARLIE_V2_PART3_START} />}
      {i === 2 ? (
        <CharlieMapFrame sh={shotV2Withdrawal(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      ) : (
        <>
          <View mood={sh!.mood} cam={sh!.cam} t={t} focus={sh!.focus} blur={sh!.blur} sky={false} width={W} height={H}>
            <Redraw ver={live.ver} done={live.done} />
            {sh!.scene}
          </View>
          {sh!.overlay}
        </>
      )}
      <Bars />
      <Captions captions={CHARLIE_V2_CAPTIONS} baseFrame={CHARLIE_V2_PART3_START} />
    </AbsoluteFill>
  );
};
