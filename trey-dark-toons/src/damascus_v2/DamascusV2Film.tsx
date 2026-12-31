// "One Dropped Wrench Almost Blew Up Arkansas" — High-Retention v2 Short (1080x1920, 38.13s, 1144 frames).
// Rotating opening archetype: MACRO-PROP (plummeting 8-lb wrench socket inside missile shaft — ZERO cloned desk!).
// Includes v2 safe-zone <HookBanner>, <ShortsSlug>, <ShortsLowerThird>, <SubscribeBadge /> CTA, and Frame-0 loop-back.
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../gulf/Captions";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, NOIR, Shafts, WAR } from "../gulf/Dark";
import { Stamp } from "../gulf/Film";
import { charLive } from "../gulf/rig2d.gen";
import { HookBanner, ShortsLowerThird, ShortsSlug, SubscribeBadge } from "../gulf/ShortsUI";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import {
  ARKANSAS, DamascusMapFrame, cl, ease, mix, mixV,
  shotDamascusV2BlastMap, useDamascusSheets,
} from "./DamascusV2Map";
import { DAMASCUS_V2_CAPTIONS, DAMASCUS_V2_TOTAL_FRAMES } from "./damascusV2Words";

export const FPS = 30;
const SANS = "Poppins, Helvetica, Arial, sans-serif";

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
    if (dt >= 0 && dt < 0.45) {
      const e = Math.exp(-10 * dt) * mag;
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

type Beat = { t: number; pose: string; expr: string; dur?: number; yaw?: number; lean?: number; talk?: boolean };
type Reg = Record<string, string>;
const ANT = 0.2;

const perform = (reg: Reg, who: string, beats: Beat[], u: number, t: number, seed: number, hits: number[] = []) => {
  let i = 0;
  while (i < beats.length - 1 && u >= beats[i + 1].t) i++;
  const cur = beats[i], prev = beats[Math.max(0, i - 1)];
  const moving = i > 0;
  const tau = Math.max(0, u - cur.t);
  const x = moving ? tau / (cur.dur ?? 0.5) : 9;
  const spring = (q: number) => {
    const w = Math.max(0, (q - ANT) / (1 - ANT));
    return q < ANT ? -0.07 * Math.sin((Math.PI * q) / ANT) : 1 - Math.exp(-4.2 * w) * Math.cos(5.4 * w);
  };
  let flinch = 0;
  for (const h of hits) {
    const dt = u - h - seed * 0.012;
    if (dt >= 0 && dt < 0.6) flinch += Math.exp(-7 * dt) * Math.cos(15 * dt);
  }
  const syl = cur.talk ? Math.abs(Math.sin(tau * 11 + seed * 2)) * (0.55 + 0.45 * Math.sin(tau * 3.5 + seed)) : 0;
  const svg = charLive(CAST[who], {
    a: { pose: prev.pose, expr: prev.expr },
    b: moving ? { pose: cur.pose, expr: cur.expr } : undefined,
    k: spring(x),
    kL: spring(x),
    ke: cl(x / 0.45),
    blink: ((t + seed * 1.3) % 2.6) < 0.14 ? 0.1 : 1,
    mouth: syl > 0.3 ? "shout" : undefined,
    mouthOpen: syl > 0.3 ? 0.35 + 0.65 * syl : 1,
    yaw: mix(prev.yaw ?? 0, cur.yaw ?? 0, moving ? ease(x / 0.65) : 1),
    tilt: 1.5 * Math.sin(t * 1.1 + seed) + flinch * 4,
    dy: flinch * 10 - syl * 3,
    sway: [2 * Math.sin(t * 1.8 + seed), 2 * Math.sin(t * 2.1 + seed), 2 * Math.sin(t * 1.6 + seed), 2 * Math.sin(t * 2.0 + seed)],
  });
  const key = hashKey(who, svg);
  reg[key] = svg;
  return { sprite: key, squash: 1 + 0.012 * Math.sin(t * 2.2 + seed) - flinch * 0.08, tilt: mix(prev.lean ?? 0, cur.lean ?? 0, moving ? ease(x) : 1) };
};

const CAST: Record<string, Record<string, unknown>> = {
  tech: { hair: "short", hairColor: "#423426", hat: "helmet", hatColor: "#f0be4a", outfit: { type: "uniform", color: "#3d4652", accent: "#f0be4a" } },
  chief: { hair: "sides", hairColor: "#9a9690", hat: "helmet", hatColor: "#e6edf4", facial: "moustache", outfit: { type: "uniform", color: "#2d3c52", accent: "#e0364a", medals: true } },
};

// ------------------------------------------------------------------ 3D Silo & Missile Props
const WrenchSocket: React.FC<{ p: V3; rot?: V3; s?: number }> = ({ p, rot = [0.4, 0.3, -0.35], s = 1 }) => (
  <group position={p} rotation={rot} scale={s}>
    {/* Heavy chrome 8-lb socket cylinder + drive collar + glowing edge highlight */}
    <M g={cylG(0.32, 0.32, 0.88, 12)} c="#9aa6b2" p={[0, 0, 0]} />
    <M g={cylG(0.24, 0.24, 0.14, 8)} c="#2a3038" p={[0, 0.45, 0]} />
    <M g={cylG(0.34, 0.34, 0.10, 12)} c="#d6e2ec" p={[0, -0.25, 0]} />
    {/* Knurled grip band */}
    <M g={cylG(0.335, 0.335, 0.16, 16)} c="#e0364a" p={[0, 0.12, 0]} />
    <pointLight position={[0, 0.1, 0.8]} color="#ffbe70" intensity={3.2} distance={4.5} decay={2} />
  </group>
);

const TitanMissile: React.FC<{ p: V3; s?: number; glowColor?: string }> = ({ p, s = 1, glowColor = "#ff7838" }) => (
  <group position={p} scale={s}>
    {/* Main fuselage stages */}
    <M g={cylG(0.56, 0.56, 2.2, 20)} c="#b8c0c6" p={[0, 1.1, 0]} />
    <M g={cylG(0.56, 0.56, 1.8, 20)} c="#cdd4d8" p={[0, 3.1, 0]} />
    {/* Black USAF collar band */}
    <M g={cylG(0.58, 0.58, 0.28, 20)} c="#22262c" p={[0, 2.15, 0]} />
    {/* Warhead nosecone */}
    <M g={cylG(0.08, 0.56, 1.35, 20)} c="#2a2e34" p={[0, 4.68, 0]} />
    <M g={cylG(0.02, 0.16, 0.36, 16)} c={glowColor} p={[0, 5.25, 0]} />
    {/* Fin accents */}
    <M g={boxG(1.55, 0.42, 0.10)} c="#e0364a" p={[0, 0.22, 0]} />
  </group>
);

const SiloShaft: React.FC<{ alarm?: number; vapor?: number }> = ({ alarm = 0.6, vapor = 0 }) => (
  <>
    <M g={boxG(12, 0.14, 12)} c="#181a1e" tex="stone" p={[0, -0.07, 0]} />
    {/* Circular ribbed concrete walls simulated with dark arched panels */}
    <M g={boxG(14, 12, 0.4)} c="#1d222a" tex="plaster" p={[0, 5, -3.4]} />
    {[-1.5, 1.0, 3.5, 6.0].map((y, idx) => (
      <M key={idx} g={boxG(12, 0.22, 0.45)} c="#2e3540" p={[0, y, -3.1]} />
    ))}
    {/* Side catwalk rail */}
    <M g={boxG(4.5, 0.12, 0.8)} c="#363c46" p={[-2.2, 2.8, -1.6]} />
    <M g={boxG(4.5, 0.12, 0.8)} c="#363c46" p={[2.2, 2.8, -1.6]} />
    {/* Warning beacon */}
    <mesh geometry={sphG(0.18, 12)} material={coreMat("#ff4028", 1.15)} position={[1.45, 3.8, -2.5]} userData={{ outline: false }} />
    <pointLight position={[1.45, 3.8, -1.8]} color="#ff4e38" intensity={3.4 * alarm} distance={8} decay={2} />
    <pointLight position={[-1.4, 2.8, 1.6]} color="#9cd0ff" intensity={3.0} distance={9} decay={2} />
    <Shafts from={[0, 6.4, -1.2]} to={[0, 0.1, -1.0]} w={3.0} color={vapor > 0.2 ? "#ff9840" : "#ffd088"} op={0.10 + vapor * 0.14} n={3} />
    {vapor > 0 && (
      <>
        <mesh geometry={sphG(1.1 + vapor * 0.9, 14)} position={[-0.7, 0.6, -0.4]} userData={{ outline: false }}>
          <meshBasicMaterial color="#ff9d2e" transparent opacity={0.38 * vapor} toneMapped={false} />
        </mesh>
        <mesh geometry={sphG(0.95 + vapor * 0.8, 14)} position={[0.8, 0.85, -0.2]} userData={{ outline: false }}>
          <meshBasicMaterial color="#ff6028" transparent opacity={0.32 * vapor} toneMapped={false} />
        </mesh>
      </>
    )}
  </>
);

const BadgePill: React.FC<{ text: string; color?: string; y?: number }> = ({ text, color = "#ffd84d", y = 260 }) => (
  <div
    style={{
      position: "absolute",
      left: "50%",
      top: y,
      transform: "translateX(-50%)",
      background: "rgba(8, 8, 14, 0.86)",
      border: `3px solid ${color}`,
      borderRadius: 10,
      padding: "8px 24px",
      fontFamily: SANS,
      fontWeight: 800,
      fontSize: 40,
      color,
      letterSpacing: "0.05em",
      whiteSpace: "nowrap",
      boxShadow: "0 10px 26px rgba(0,0,0,0.72)",
      pointerEvents: "none",
    }}
  >
    {text}
  </div>
);

// =====================================================================================================
// PART 1 (0.00 - 11.56s, 347 frames): Falling Wrench Macro-Prop Hook -> Not A Bomb -> 8-lb -> 70ft Plunge -> Silo -> Puncture
// =====================================================================================================
const CUTS1 = [0, 2.26, 4.16, 5.60, 7.08, 8.84, 11.56];

const ShotWrenchHook = (u: number, t: number, isLoopEnd = false) => {
  const drop = isLoopEnd ? 0.45 * Math.sin(u * 2.2) : ease(u / 2.26) * 0.9;
  const cam = handheld(
    camAt([[{ t: 0, pos: [0, 2.3, 5.5], look: [0, 1.85, -0.35], fov: 48, roll: -3 }, { t: 2.26, pos: [0, 1.9, 4.7], look: [0, 1.65, -0.35], fov: 45, roll: 2 }]], u),
    t, 0.01, isLoopEnd ? [] : [[0.02, 0.022]], u,
  );
  return {
    cam,
    mood: WAR,
    focus: [0, 1.9, 0] as V3,
    blur: 0.7,
    scene: (
      <>
        <SiloShaft alarm={0.8 + 0.3 * Math.sin(t * 14)} />
        <TitanMissile p={[0, -2.2, -1.6]} s={1.05} />
        <WrenchSocket p={[0.1, 2.35 - drop, 0.35]} rot={[0.5 + u * 2.4, 0.3 + u * 1.9, -0.4 + u * 1.6]} s={1.25} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="DAMASCUS // 18 SEP 1980" />
        {!isLoopEnd ? (
          <HookBanner line1="1 WRENCH:" accent="600x BLAST" line2="NEARLY WIPED OUT ARKANSAS" durationSec={2.3} />
        ) : (
          <SubscribeBadge u={u} at={0} />
        )}
      </>
    ),
  };
};

const ShotNotABomb = (u: number, t: number) => {
  const cam = handheld(camAt([[{ t: 0, pos: [-0.8, 3.2, 4.8], look: [0, 2.6, -1.2], fov: 46, roll: 2 }, { t: 1.9, pos: [0.5, 3.6, 4.1], look: [0, 3.0, -1.2], fov: 42, roll: -1 }]], u), t, 0.008, [[0.2, 0.015]], u);
  return {
    cam, mood: WAR, focus: [0, 2.8, -1.2] as V3, blur: 0.8,
    scene: (<><SiloShaft alarm={0.9} /><TitanMissile p={[0, -1.0, -1.2]} s={0.95} /></>),
    overlay: (<><ShortsSlug text="TITAN II // W53 WARHEAD" /><BadgePill text="NO BOMB. NO STRIKE." color="#ff5848" y={270} /></>),
  };
};

const ShotEightPound = (u: number, t: number) => {
  const cam = handheld(camAt([[{ t: 0, pos: [0.3, 1.5, 3.2], look: [0, 1.4, 0.2], fov: 38, roll: 3 }, { t: 1.44, pos: [-0.2, 1.4, 2.7], look: [0, 1.4, 0.2], fov: 35, roll: -2 }]], u), t, 0.009, [], u);
  return {
    cam, mood: NOIR, focus: [0, 1.4, 0.2] as V3, blur: 0.8,
    scene: (<><SiloShaft alarm={0.6} /><WrenchSocket p={[0, 1.42, 0.25]} rot={[0.3 + u * 3.1, u * 2.2, 0.6]} s={1.38} /></>),
    overlay: (<><ShortsSlug text="MAINTENANCE // 1980" /><BadgePill text="8-POUND SOCKET" color="#ffd84d" y={270} /></>),
  };
};

const ShotFallingShaft = (u: number, t: number) => {
  const fall = ease(u / 1.48);
  const cam = handheld(camAt([[{ t: 0, pos: [0, 4.4, 3.8], look: [0, 3.4, -0.4], fov: 48, roll: -2 }, { t: 1.48, pos: [0, 1.1, 3.2], look: [0, 0.6, -0.4], fov: 44, roll: 4 }]], u), t, 0.011, [], u);
  return {
    cam, mood: WAR, focus: [0, 2.0, -0.4] as V3, blur: 0.6,
    scene: (<><SiloShaft alarm={1.0} /><TitanMissile p={[0, -0.4, -1.6]} s={1.0} /><WrenchSocket p={[0.1, mix(4.2, 0.5, fall), 0.1]} rot={[u * 8, u * 6, u * 5]} s={0.95} /></>),
    overlay: (<><ShortsSlug text="70 FT FREEFALL" /><BadgePill text="▼ 70 FEET DOWN" color="#ff9d2e" y={270} /></>),
  };
};

const ShotSiloWide = (u: number, t: number) => {
  const cam = handheld(camAt([[{ t: 0, pos: [-1.4, 1.2, 6.2], look: [0, 2.2, -1.2], fov: 50, roll: -1 }, { t: 1.76, pos: [1.1, 2.8, 5.5], look: [0, 2.4, -1.2], fov: 47, roll: 1 }]], u), t, 0.007, [], u);
  return {
    cam, mood: NOIR, focus: [0, 2.2, -1.2] as V3, blur: 0.7,
    scene: (<><SiloShaft alarm={0.5} /><TitanMissile p={[0, 0, -1.2]} s={0.96} /></>),
    overlay: (<><ShortsSlug text="SILO 374-7 // ARKANSAS" /><BadgePill text="TITAN II ICBM" color="#58d4ff" y={270} /></>),
  };
};

const ShotPuncture = (u: number, t: number) => {
  const hit = ease(u / 0.36);
  const sparkOn = u >= 0.36 && u < 1.1;
  const cam = handheld(camAt([[{ t: 0, pos: [-0.6, 1.5, 3.8], look: [0.1, 1.2, -0.6], fov: 44, roll: 2 }, { t: 2.72, pos: [0.3, 1.35, 3.1], look: [0.2, 1.2, -0.6], fov: 40, roll: -1 }]], u), t, 0.01, [[0.38, 0.025]], u);
  return {
    cam, mood: WAR, focus: [0.2, 1.2, -0.6] as V3, blur: 0.8,
    scene: (
      <>
        <SiloShaft alarm={1.2} vapor={cl((u - 0.5) / 1.4) * 0.65} />
        <TitanMissile p={[0.35, -0.2, -0.95]} s={1.15} />
        <WrenchSocket p={[mix(-1.1, -0.22, hit), mix(1.9, 1.15, hit), -0.35]} rot={[hit * 3.5, 0.4, hit * 2.2]} s={0.85} />
        {sparkOn && <pointLight position={[-0.2, 1.2, -0.2]} color="#ffe080" intensity={5.2} distance={5} decay={2} />}
      </>
    ),
    overlay: (<><ShortsSlug text="HULL BREACH // FUEL TANK" /><BadgePill text="DIRECT PUNCTURE" color="#ff5848" y={270} /></>),
  };
};

// =====================================================================================================
// PART 2 (11.56 - 25.54s, 419 frames): Fuel Hiss -> Tech Panic -> Crew Scramble -> 3 AM -> Spark -> Blast -> 740t Lid
// =====================================================================================================
const CUTS2 = [11.56, 14.28, 16.04, 18.86, 20.94, 22.28, 23.90, 25.54];

const ShotFuelHiss = (u: number, t: number) => {
  const cam = handheld(camAt([[{ t: 0, pos: [-0.8, 1.35, 4.6], look: [0, 0.9, -0.8], fov: 46, roll: -1 }, { t: 2.72, pos: [0.6, 1.25, 3.8], look: [0, 0.9, -0.8], fov: 43, roll: 1 }]], u), t, 0.008, [], u);
  return {
    cam, mood: WAR, focus: [0, 1.0, -0.8] as V3, blur: 0.7,
    scene: (<><SiloShaft alarm={1.2} vapor={0.85} /><TitanMissile p={[0, 0, -1.3]} s={0.95} /></>),
    overlay: (<><ShortsSlug text="TOXIC AEROZINE-50 LEAK" /><BadgePill text="HIGHLY EXPLOSIVE" color="#ff9d2e" y={270} /></>),
  };
};

const ShotNoPatch = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt([[{ t: 0, pos: [-0.2, 1.4, 3.65], look: [0, 1.56, -0.55], fov: 42, roll: -2 }, { t: 1.76, pos: [0.1, 1.4, 3.25], look: [0, 1.56, -0.55], fov: 39, roll: 1 }]], u), t, 0.008, [], u);
  const T1 = perform(reg, "tech", [{ t: -1, pose: "hold", expr: "shocked", yaw: 0.05 }, { t: 0.7, pose: "hips", expr: "angry", yaw: -0.05, dur: 0.35 }], u, t, 4);
  return {
    cam, mood: WAR, focus: [0, 1.5, -0.55] as V3, blur: 1.3,
    scene: (
      <>
        <SiloShaft alarm={1.1} vapor={0.45} />
        <pointLight position={[-0.3, 2.2, 1.4]} color="#ffd098" intensity={3.3} distance={6} decay={2} />
        <Cutout sprite={T1.sprite} p={[0, 0.14, -0.55]} h={2.18} cam={cam.pos} shadow={false} lit squash={T1.squash} tilt={T1.tilt} />
      </>
    ),
    overlay: (<><ShortsSlug text="EMERGENCY // EVACUATE" /><BadgePill text="NO BACKUP SWITCH" color="#ff5848" y={255} /></>),
  };
};

const ShotCrewScramble = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt([[{ t: 0, pos: [-0.2, 1.3, 4.4], look: [0, 1.32, -0.55], fov: 47, roll: -1 }, { t: 2.82, pos: [0.15, 1.28, 3.9], look: [0, 1.32, -0.55], fov: 44, roll: 1 }]], u), t, 0.008, [[0.15, 0.015]], u);
  const T1 = perform(reg, "tech", [{ t: -1, pose: "point", expr: "shocked", yaw: 0.25, talk: true }], u, t, 2);
  const C1 = perform(reg, "chief", [{ t: -1, pose: "hips", expr: "angry", yaw: -0.25, talk: true }], u, t + 0.3, 6);
  return {
    cam, mood: WAR, focus: [0, 1.3, -0.55] as V3, blur: 1.2,
    scene: (
      <>
        <SiloShaft alarm={1.0} vapor={0.5} />
        <pointLight position={[-0.8, 2.2, 1.4]} color="#ffd098" intensity={3.2} distance={6} decay={2} />
        <pointLight position={[0.8, 2.2, 1.4]} color="#9cd0ff" intensity={3.0} distance={6} decay={2} />
        <Cutout sprite={T1.sprite} p={[-0.64, 0.1, -0.55]} h={2.12} cam={cam.pos} shadow={false} lit squash={T1.squash} tilt={T1.tilt} />
        <Cutout sprite={C1.sprite} p={[0.64, 0.1, -0.55]} h={2.12} cam={cam.pos} shadow={false} lit flip squash={C1.squash} tilt={-C1.tilt} />
        <Stamp text="9 HOURS" p={[0, 1.72, 0.35]} w={0.78} k={cl((u - 0.15) / 0.16)} roll={-0.05} />
      </>
    ),
    overlay: (<><ShortsSlug text="CONTAINMENT // FAILED" /><ShortsLowerThird title="9 Brutal Hours" slug="TRYING TO STOP THE LEAK" u={u} at={0.12} out={2.5} /></>),
  };
};

const ShotThreeAM = (u: number, t: number) => {
  const cam = handheld(camAt([[{ t: 0, pos: [0, 1.4, 4.4], look: [0, 1.2, -1.0], fov: 46, roll: 0 }, { t: 2.08, pos: [0, 1.3, 3.6], look: [0, 1.2, -1.0], fov: 42, roll: 1 }]], u), t, 0.005, [], u);
  return {
    cam, mood: NOIR, focus: [0, 1.2, -1.0] as V3, blur: 0.7,
    scene: (<><SiloShaft alarm={0.4} vapor={0.75} /><TitanMissile p={[0, 0, -1.3]} s={0.95} /></>),
    overlay: (<><ShortsSlug text="SEP 19, 1980 // NIGHT" /><BadgePill text="03:00 AM" color="#ff5848" y={340} /></>),
  };
};

const ShotSpark = (u: number, t: number) => {
  const flash = 0.65 + 0.55 * Math.sin(u * 26);
  const cam = handheld(camAt([[{ t: 0, pos: [0, 1.4, 3.6], look: [0, 1.3, -0.4], fov: 42, roll: 2 }, { t: 1.34, pos: [0, 1.35, 2.8], look: [0, 1.3, -0.4], fov: 38, roll: -2 }]], u), t, 0.012, [[0.06, 0.02]], u);
  return {
    cam, mood: WAR, focus: [0, 1.3, -0.4] as V3, blur: 0.7,
    scene: (
      <>
        <SiloShaft alarm={1.5} vapor={1.0} />
        <mesh geometry={sphG(0.32 + 0.14 * flash, 14)} material={coreMat("#fff2a0", 1.2)} position={[0, 1.32, -0.2]} userData={{ outline: false }} />
        <pointLight position={[0, 1.32, 0.4]} color="#ffe080" intensity={5.4} distance={9} decay={2} />
      </>
    ),
    overlay: (<><ShortsSlug text="IGNITION // FUMES" /><BadgePill text="ONE TINY SPARK" color="#ffd84d" y={270} /></>),
  };
};

const ShotBlastWave = (u: number, t: number) => {
  const exp = ease(u / 1.2);
  const cam = handheld(camAt([[{ t: 0, pos: [0, 1.5, 4.4], look: [0, 1.8, -0.8], fov: 48, roll: -3 }, { t: 1.62, pos: [0, 2.0, 5.6], look: [0, 2.2, -0.8], fov: 52, roll: 2 }]], u), t, 0.018, [[0.02, 0.032]], u);
  return {
    cam, mood: WAR, focus: [0, 2.0, -0.8] as V3, blur: 0.5,
    scene: (
      <>
        <SiloShaft alarm={1.5} vapor={1.0} />
        <mesh geometry={sphG(0.9 + exp * 2.2, 16)} material={coreMat("#ff6a28", 1.15)} position={[0, 1.7, -0.5]} userData={{ outline: false }} />
        <pointLight position={[0, 2.0, 1.0]} color="#ff9d2e" intensity={6.0} distance={14} decay={2} />
      </>
    ),
    overlay: (<><ShortsSlug text="DETONATION // 03:00 AM" /><BadgePill text="FUEL EXPLOSION!" color="#ff5848" y={270} /></>),
  };
};

const ShotLidLaunch = (u: number, t: number) => {
  const lift = ease(u / 1.5);
  const cam = handheld(camAt([[{ t: 0, pos: [0.4, 1.4, 5.8], look: [0, 2.1, -0.6], fov: 50, roll: 2 }, { t: 1.64, pos: [-0.3, 2.6, 6.2], look: [0, 3.2, -0.6], fov: 52, roll: -2 }]], u), t, 0.014, [[0.04, 0.026]], u);
  return {
    cam, mood: WAR, focus: [0, 2.4, -0.6] as V3, blur: 0.6,
    scene: (
      <>
        <M g={boxG(22, 0.14, 14)} c="#201e1c" tex="stone" p={[0, -0.07, 0]} />
        <M g={cylG(1.35, 1.45, 0.4, 20)} c="#2c3034" p={[0, 0.2, -0.6]} />
        {/* 740-ton steel concrete silo lid blasting upward! */}
        <M g={boxG(2.9, 0.55, 2.2)} c="#5a6068" p={[0.3 * lift, 0.8 + lift * 3.8, -0.6]} r={[0.25 * lift, 0.1, -0.35 * lift]} />
        <mesh geometry={sphG(1.1 + lift * 0.9, 14)} material={coreMat("#ff7828", 1.15)} position={[0, 0.9 + lift * 0.5, -0.6]} userData={{ outline: false }} />
        <pointLight position={[0, 2.6, 1.8]} color="#ffbe70" intensity={5.2} distance={12} decay={2} />
      </>
    ),
    overlay: (<><ShortsSlug text="740-TON SILO DOOR" /><BadgePill text="LID RIPPED OFF" color="#ffd84d" y={270} /></>),
  };
};

// =====================================================================================================
// PART 3 (25.54 - 38.13s, 378 frames): Warhead Fly -> Ditch -> Arkansas Map -> Subscribe CTA -> Locks -> Loop-Back Wrench
// =====================================================================================================
const CUTS3 = [25.54, 27.42, 29.26, 32.12, 34.84, 36.46, 38.13];

const ShotWarheadFly = (u: number, t: number) => {
  const k = ease(u / 1.88);
  const cam = handheld(camAt([[{ t: 0, pos: [-0.8, 1.6, 4.6], look: [0, 1.6, -0.5], fov: 46, roll: -3 }, { t: 1.88, pos: [0.6, 1.8, 4.2], look: [0, 1.7, -0.5], fov: 44, roll: 3 }]], u), t, 0.009, [], u);
  return {
    cam, mood: NOIR, focus: [0, 1.6, -0.5] as V3, blur: 0.7,
    scene: (
      <>
        <M g={boxG(22, 12, 0.4)} c="#141824" p={[0, 4, -4]} />
        <group position={[mix(-1.0, 0.8, k), mix(1.0, 2.3, Math.sin(k * Math.PI)), -0.5]} rotation={[0.4, 0.2, k * 2.8]}>
          <M g={cylG(0.12, 0.62, 1.65, 20)} c="#2a2e34" p={[0, 0, 0]} />
          <M g={cylG(0.62, 0.62, 0.25, 20)} c="#e0364a" p={[0, -0.82, 0]} />
        </group>
        <pointLight position={[0, 2.6, 2.2]} color="#ffbe80" intensity={4.0} distance={9} decay={2} />
      </>
    ),
    overlay: (<><ShortsSlug text="9 MEGATONS // AIRBORNE" /><BadgePill text="600x HIROSHIMA" color="#ff5848" y={270} /></>),
  };
};

const ShotWarheadDitch = (u: number, t: number) => {
  const cam = handheld(camAt([[{ t: 0, pos: [-0.5, 1.4, 4.2], look: [0, 0.7, -0.4], fov: 44, roll: -1 }, { t: 1.84, pos: [0.4, 1.1, 3.6], look: [0, 0.7, -0.4], fov: 40, roll: 1 }]], u), t, 0.006, [], u);
  return {
    cam, mood: NOIR, focus: [0, 0.7, -0.4] as V3, blur: 0.8,
    scene: (
      <>
        <M g={boxG(22, 0.14, 14)} c="#28221c" tex="stone" p={[0, -0.07, 0]} />
        <group position={[0.1, 0.52, -0.4]} rotation={[0.2, 0.3, 1.28]}>
          <M g={cylG(0.12, 0.58, 1.65, 20)} c="#2a2e34" p={[0, 0, 0]} />
          <M g={cylG(0.58, 0.58, 0.24, 20)} c="#e0364a" p={[0, -0.82, 0]} />
        </group>
        <pointLight position={[0, 2.6, 1.4]} color="#ffd898" intensity={4.2} distance={8} decay={2} />
      </>
    ),
    overlay: (<><ShortsSlug text="100 FT FROM SILO" /><BadgePill text="LANDED IN A DITCH" color="#ffd84d" y={270} /></>),
  };
};

const ShotSubscribeCTA = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt([[{ t: 0, pos: [-0.15, 1.38, 3.85], look: [0, 1.48, -0.55], fov: 43, roll: -1 }, { t: 2.72, pos: [0.12, 1.38, 3.55], look: [0, 1.48, -0.55], fov: 41, roll: 1 }]], u), t, 0.005, [], u);
  const C1 = perform(reg, "chief", [{ t: -1, pose: "point", expr: "smug", yaw: 0.05, talk: true }], u, t, 8);
  return {
    cam, mood: NOIR, focus: [0, 1.48, -0.55] as V3, blur: 1.2,
    scene: (
      <>
        <SiloShaft alarm={0.4} />
        <pointLight position={[0, 2.2, 1.4]} color="#b8dcff" intensity={3.3} distance={6.5} decay={2} />
        <Cutout sprite={C1.sprite} p={[0, 0.14, -0.55]} h={2.16} cam={cam.pos} shadow={false} lit squash={C1.squash} tilt={C1.tilt} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="DAILY DARK HISTORY" />
        <SubscribeBadge u={u} at={0.08} />
      </>
    ),
  };
};

const ShotLocksCheck = (u: number, t: number) => {
  const cam = handheld(camAt([[{ t: 0, pos: [0.2, 1.35, 3.4], look: [0, 1.25, -0.2], fov: 42, roll: 1 }, { t: 1.62, pos: [-0.2, 1.32, 3.0], look: [0, 1.25, -0.2], fov: 39, roll: -1 }]], u), t, 0.006, [[0.15, 0.015]], u);
  return {
    cam, mood: NOIR, focus: [0, 1.25, -0.2] as V3, blur: 0.8,
    scene: (
      <>
        <M g={boxG(14, 0.12, 10)} c="#1c1e22" tex="stone" p={[0, -0.06, 0]} />
        <M g={boxG(14, 8, 0.3)} c="#1a222c" p={[0, 3.5, -2.4]} />
        <pointLight position={[0, 2.4, 1.6]} color="#9cd8ff" intensity={3.6} distance={7} decay={2} />
        <Stamp text="LOCKS HELD" p={[0, 1.38, 0.25]} w={0.72} k={cl((u - 0.1) / 0.15)} roll={-0.05} />
      </>
    ),
    overlay: (
      <>
        <ShortsSlug text="W53 // SAFETY INTERLOCK" />
        <SubscribeBadge u={u} at={0} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition Wrappers (3 9:16 parts = 1144 frames = 38.13 s)
// =====================================================================================================
export const DAMASCUS_V2_PART1_FRAMES = Math.round(CUTS1[6] * FPS); // 347
export const DamascusV2Part1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : s < CUTS1[3] ? 2 : s < CUTS1[4] ? 3 : s < CUTS1[5] ? 4 : 5;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const sh = React.useMemo(
    () => (i === 0 ? ShotWrenchHook(u, t, false) : i === 1 ? ShotNotABomb(u, t) : i === 2 ? ShotEightPound(u, t) : i === 3 ? ShotFallingShaft(u, t) : i === 4 ? ShotSiloWide(u, t) : ShotPuncture(u, t)),
    [i, u, t],
  );
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {audio && <Audio src={staticFile("damascus_v2_mix.wav")} />}
      <View mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={1080} height={1920}>{sh.scene}</View>
      {sh.overlay}
      <Bars />
      <Captions captions={DAMASCUS_V2_CAPTIONS} baseFrame={0} />
    </AbsoluteFill>
  );
};

export const DAMASCUS_V2_PART2_START = DAMASCUS_V2_PART1_FRAMES; // 347
export const DAMASCUS_V2_PART2_FRAMES = Math.round(CUTS2[7] * FPS) - DAMASCUS_V2_PART2_START; // 419
export const DamascusV2Part2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = (DAMASCUS_V2_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : s < CUTS2[4] ? 3 : s < CUTS2[5] ? 4 : s < CUTS2[6] ? 5 : 6;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotFuelHiss(u, t) :
      i === 1 ? ShotNoPatch(u, t, reg) :
      i === 2 ? ShotCrewScramble(u, t, reg) :
      i === 3 ? ShotThreeAM(u, t) :
      i === 4 ? ShotSpark(u, t) :
      i === 5 ? ShotBlastWave(u, t) :
      ShotLidLaunch(u, t);
    return { sh, reg };
  }, [i, u, t]);
  const live = useLiveSprites(reg);
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {audio && <Audio src={staticFile("damascus_v2_mix.wav")} startFrom={DAMASCUS_V2_PART2_START} />}
      <View mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={1080} height={1920}>
        <Redraw ver={live.ver} done={live.done} />
        {sh.scene}
      </View>
      {sh.overlay}
      <Bars />
      <Captions captions={DAMASCUS_V2_CAPTIONS} baseFrame={DAMASCUS_V2_PART2_START} />
    </AbsoluteFill>
  );
};

export const DAMASCUS_V2_PART3_START = DAMASCUS_V2_PART2_START + DAMASCUS_V2_PART2_FRAMES; // 766
export const DAMASCUS_V2_PART3_FRAMES = DAMASCUS_V2_TOTAL_FRAMES - DAMASCUS_V2_PART3_START; // 378
export const DamascusV2Part3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useDamascusSheets([ARKANSAS]);
  const f = useCurrentFrame();
  const s = (DAMASCUS_V2_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : s < CUTS3[3] ? 2 : s < CUTS3[4] ? 3 : s < CUTS3[5] ? 4 : 5;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh =
      i === 0 ? ShotWarheadFly(u, t) :
      i === 1 ? ShotWarheadDitch(u, t) :
      i === 2 ? null :
      i === 3 ? ShotSubscribeCTA(u, t, reg) :
      i === 4 ? ShotLocksCheck(u, t) :
      ShotWrenchHook(u, t, true);
    return { sh, reg };
  }, [i, u, t]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {audio && <Audio src={staticFile("damascus_v2_mix.wav")} startFrom={DAMASCUS_V2_PART3_START} />}
      {i === 2 ? (
        <DamascusMapFrame sh={shotDamascusV2BlastMap(u, s, CUTS3[3] - CUTS3[2])} id={i} />
      ) : (
        <>
          <View mood={sh!.mood} cam={sh!.cam} t={t} focus={sh!.focus} blur={sh!.blur} sky={false} width={1080} height={1920}>
            <Redraw ver={live.ver} done={live.done} />
            {sh!.scene}
          </View>
          {sh!.overlay}
        </>
      )}
      <Bars />
      <Captions captions={DAMASCUS_V2_CAPTIONS} baseFrame={DAMASCUS_V2_PART3_START} />
    </AbsoluteFill>
  );
};
