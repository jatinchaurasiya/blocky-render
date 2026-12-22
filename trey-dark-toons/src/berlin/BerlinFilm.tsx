// "Berlin, November 9, 1989": 4-part dark cartoon explainer in the trey-dark-toons style.
//   Part 1 (0.00 - 20.34 s): Divided Berlin map -> Politburo quiet memo -> handoff to Schabowski
//   Part 2 (20.34 - 37.26 s): 6:53 PM live press conference -> "immediately, without delay" -> East Berlin TVs
//   Part 3 (37.26 - 52.54 s): Berlin Wall surge map -> Bornholmer Strasse guard post & unanswered phone
//   Part 4 (52.54 - 72.00 s): 11:30 PM "Open the gate" -> barrier swings up & wall celebration -> Epilogue
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Cutout, Redraw, hashKey, useLiveSprites } from "../gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR, Window } from "../gulf/Dark";
import { Stamp, WallFlag } from "../gulf/Film";
import { Desk, Phone, TV } from "../gulf/props";
import { charLive } from "../gulf/rig2d.gen";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { BERLIN, BerlinMapFrame, cl, ease, mix, mixV, shotBerlinDivide, shotBerlinEpilogue, shotBerlinSurge, useBerlinSheets } from "./BerlinMap";

export const FPS = 30;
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
    if (dt >= 0 && dt < 0.45) {
      const e = Math.exp(-11 * dt) * mag;
      sx += e * Math.sin(dt * 62);
      sy += e * Math.cos(dt * 51);
    }
  }
  return {
    ...c,
    pos: [c.pos[0] + n(1.1, 2.3, 0) * amp * d, c.pos[1] + n(0.9, 2.7, 2) * amp * d * 0.7, c.pos[2] + n(1.3, 1.9, 4) * amp * d * 0.5],
    look: [c.look[0] + n(1.4, 2.9, 1) * amp * d * 1.4 + sx * d, c.look[1] + n(1.2, 3.1, 3) * amp * d * 1.1 + sy * d, c.look[2]],
    roll: (c.roll ?? 0) + n(0.7, 1.6, 5) * amp * 26 + sx * 40,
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
  const x = moving ? tau / (cur.dur ?? 0.75) : 9;
  const xl = moving ? Math.max(0, tau - 0.09) / (cur.dur ?? 0.75) : 9;
  const spring = (q: number) => {
    const w = Math.max(0, (q - ANT) / (1 - ANT));
    return q < ANT ? -0.07 * Math.sin((Math.PI * q) / ANT) : 1 - Math.exp(-4.2 * w) * Math.cos(5.4 * w);
  };
  let flinch = 0;
  for (const h of hits) {
    const dt = u - h - seed * 0.012;
    if (dt >= 0 && dt < 0.7) flinch += Math.exp(-7 * dt) * Math.cos(15 * dt);
  }
  const st = cur.stomp ? ease((tau - 0.5) / 0.3) * cur.stomp : 0;
  const stPh = (tau * 1.9 + seed * 0.3) % 1;
  const stUp = st * Math.max(0, Math.sin(Math.PI * Math.min(1, stPh / 0.55)));
  const stLand = st * (stPh > 0.55 ? Math.exp(-9 * (stPh - 0.55)) : 0);
  const y = Math.max(0, (x - ANT) / (1 - ANT));
  const k = spring(x);
  const ring = Math.exp(-4 * y);
  const ke = cl(x / 0.5);
  const kk = ease(x / 0.8);
  const period = 2.6 + seed * 0.37, ph = (t + seed * 1.3) % period;
  const nat = ph < 0.16 ? Math.abs(ph - 0.08) / 0.08 : 1;
  const chg = moving && prev.expr !== cur.expr && x < 0.5 ? cl(Math.abs(x - 0.25) / 0.2) : 1;
  const syl = cur.talk ? Math.abs(Math.sin(tau * 9.5 + seed * 2)) * (0.55 + 0.45 * Math.sin(tau * 3.1 + seed)) : 0;
  const shout = syl > 0.3;
  const wagK = cur.wag ? ease((tau - 0.35) / 0.3) * cur.wag : 0;
  const wag = wagK * Math.sin(tau * Math.PI * 2 * 1.7);
  const up = (pose: string) => (pose === "point" || pose === "cheer" || pose === "hold" ? 1 : 0);
  const sway = [
    2.5 * Math.sin(t * 1.7 + seed) + (cur.pose === "cheer" ? -wag : 0),
    2 * Math.sin(t * 2.1 + seed * 2) + Math.abs(wag) * 0.35 * (cur.pose === "cheer" ? 1 : 0),
    2.5 * Math.sin(t * 1.5 + seed * 3) + wag * up(cur.pose),
    2 * Math.sin(t * 1.9 + seed * 4) + Math.abs(wag) * 0.35 * up(cur.pose),
  ];
  const nod = cur.nod ? Math.max(0, Math.sin((tau - 0.5) * Math.PI * 2 * 1.4)) * cl(1.9 - tau) * cl((tau - 0.5) * 4) : 0;
  const hopK = cur.hop ? cur.hop * Math.abs(Math.sin(Math.max(0, tau - 0.12) * Math.PI * 2.4)) * Math.exp(-1.1 * tau) * cl((tau - 0.12) * 20) : 0;
  const svg = charLive(CAST[who], {
    a: { pose: prev.pose, expr: prev.expr },
    b: moving ? { pose: cur.pose, expr: cur.expr } : undefined,
    k,
    kL: spring(xl),
    ke,
    blink: Math.min(nat, chg),
    mouth: shout ? "shout" : undefined,
    mouthOpen: shout ? 0.35 + 0.65 * syl : cur.expr === "happy" ? 0.8 + 0.2 * Math.sin(tau * 9) : 1,
    yaw: mix(prev.yaw ?? 0, cur.yaw ?? 0, moving ? kk : 1) + 0.04 * Math.sin(t * 0.8 + seed),
    pitch: mix(prev.pitch ?? 0, cur.pitch ?? 0, moving ? kk : 1) + nod * 0.9 + (x < ANT ? 0.5 * Math.sin((Math.PI * x) / ANT) : 0),
    tilt: 1.6 * Math.sin(t * 0.9 + seed * 2) + mix(prev.head ?? 0, cur.head ?? 0, moving ? kk : 1) + (moving ? -5 * ring * Math.sin(6 * y) : 0) + wag * 0.12 + syl * 2 * Math.sin(tau * 5) + flinch * 4,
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

// ------------------------------------------------------------------ documentary overlays
const LowerThird: React.FC<{ title: string; slug: string; u: number; at: number; out: number }> = ({ title, slug, u, at, out }) => {
  const a = u - at;
  if (a < 0 || u > out + 0.3) return null;
  const fade = 1 - ease((u - out) / 0.3);
  const typed = slug.slice(0, Math.floor(cl((a - 0.45) / 0.9) * slug.length));
  const cursor = a > 0.45 && Math.floor(a * 3) % 2 === 0 && typed.length < slug.length;
  return (
    <div style={{ position: "absolute", left: 120, bottom: 196, opacity: fade, textShadow: "0 3px 14px rgba(0,0,0,.85)" }}>
      <div style={{ height: 3, width: 620 * ease(a / 0.45), background: "#d9b25a", marginBottom: 16 }} />
      <div style={{ font: `700 50px ${SERIF}`, letterSpacing: "0.16em", color: "#f3ecdc", textTransform: "uppercase", opacity: ease((a - 0.15) / 0.4), transform: `translateY(${(1 - ease((a - 0.15) / 0.4)) * 14}px)` }}>{title}</div>
      <div style={{ font: `700 32px ${TYPE}`, letterSpacing: "0.1em", color: "#d9b25a", marginTop: 10, height: 34 }}>
        {typed}
        {cursor ? "\u2588" : ""}
      </div>
    </div>
  );
};

const Slug: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", right: 120, top: 164, font: `700 25px ${TYPE}`, letterSpacing: "0.14em", color: "rgba(243,236,220,.7)", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{text}</div>
);

// ------------------------------------------------------------------ cast & custom textures
const CAST: Record<string, Record<string, unknown>> = {
  // East German officials & Schabowski
  official1: { hair: "sides", hairColor: "#9a9590", glasses: true, outfit: { type: "suit", color: "#3d3b44", accent: "#a82424" } },
  official2: { hair: "side", hairColor: "#5a4638", facial: "walrus", outfit: { type: "suit", color: "#2d3848", accent: "#8c8276", db: true }, prop: "paper" },
  schabowski: { hair: "sides", hairColor: "#b8b2a8", glasses: true, outfit: { type: "suit", color: "#343642", accent: "#8f2222", db: true } },
  reporter: { hair: "short", hairColor: "#3a281d", facial: "moustache", outfit: { type: "suit", color: "#4e443b", accent: "#d9a441" } },
  // Border guard Harald Jaeger
  jaeger: { hair: "short", hairColor: "#56483d", hat: "cap", facial: "moustache", outfit: { type: "uniform", color: "#4b523e", accent: "#c8322c", medals: true } },
  // Berlin citizens
  cit1: { hair: "curly", hairColor: "#6e472b", outfit: { type: "hoodie", color: "#2d5575", accent: "#e8d8b8" } },
  cit2: { hair: "long", hairColor: "#261c18", outfit: { type: "hoodie", color: "#7a3044", accent: "#f2e6cf" } },
  cit3: { hair: "bun", hairColor: "#c8964a", outfit: { type: "suit", color: "#52463a", accent: "#d9a441" } },
};

const gdrTex = () =>
  canvasTex("flagGDR", 760, 400, (g, w, h) => {
    g.fillStyle = "#18161a"; g.fillRect(0, 0, w, h / 3);
    g.fillStyle = "#b82020"; g.fillRect(0, h / 3, w, h / 3);
    g.fillStyle = "#e0b02c"; g.fillRect(0, (2 * h) / 3, w, h / 3);
    g.strokeStyle = "#e0b02c"; g.lineWidth = 10;
    g.beginPath(); g.arc(w / 2, h / 2, 54, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#b82020"; g.beginPath(); g.arc(w / 2, h / 2, 42, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#f2cf58"; g.lineWidth = 6;
    g.beginPath(); g.moveTo(w / 2 - 18, h / 2 + 20); g.lineTo(w / 2, h / 2 - 22); g.lineTo(w / 2 + 18, h / 2 + 20); g.stroke();
  });

const barrierTex = () =>
  canvasTex("barrierGate", 512, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? "#e8e2d4" : "#c82420";
      g.fillRect((i * w) / 8, 0, w / 8 + 1, h);
    }
  });

const Mic: React.FC<{ p: V3; yaw?: number }> = ({ p, yaw = 0 }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <M g={cylG(0.055, 0.065, 0.02, 16)} c="#1e1c22" p={[0, 0.01, 0]} />
    <M g={cylG(0.01, 0.01, 0.22, 10)} c="#2c2a32" p={[0, 0.12, 0]} />
    <M g={cylG(0.01, 0.01, 0.16, 10)} c="#2c2a32" p={[0, 0.25, 0.05]} r={[0.65, 0, 0]} />
    <M g={sphG(0.028, 12)} c="#8a8e96" p={[0, 0.31, 0.1]} />
  </group>
);

// =====================================================================================================
// PART 1 (0.00 - 20.34 s): Divided Berlin Map -> Quiet Memo Room -> Hand-off to Schabowski
// =====================================================================================================
const CUTS1 = [0, 7.52, 14.16, 20.34];

// B (7.52 - 14.16 s): Politburo closed room
const MEMO_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.4, 1.08, 5.5], look: [0, 1.25, -0.5], fov: 31, roll: 4 },
    { t: 3.4, pos: [-0.2, 1.05, 4.8], look: [0, 1.28, -0.5], fov: 30, roll: 1 },
  ],
  [
    { t: 3.4, pos: [1.65, 1.08, 3.15], look: [-0.2, 1.25, -0.5], fov: 30, roll: -5 },
    { t: 6.64, pos: [1.25, 1.12, 2.75], look: [-0.15, 1.28, -0.5], fov: 29, roll: -2 },
  ],
];
const MEMO_O1: Beat[] = [
  { t: -1, pose: "hold", expr: "suspicious", yaw: 0.35 },
  { t: 0.8, pose: "point", expr: "suspicious", yaw: 0.45, talk: true, wag: 7, lean: -0.05, dur: 0.7 },
  { t: 3.6, pose: "hips", expr: "smug", yaw: 0.35, nod: true, dur: 0.6 },
];
const MEMO_O2: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: -0.4 },
  { t: 1.4, pose: "hold", expr: "suspicious", yaw: -0.5, talk: true, wag: 6, dur: 0.7 },
  { t: 4.1, pose: "point", expr: "smug", yaw: -0.3, lean: -0.06, stomp: 0.02, dur: 0.5 },
];

const ShotMemoRoom = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(MEMO_CAM, u), t, 0.005, [[4.4, 0.012]], u);
  const A = perform(reg, "official1", MEMO_O1, u, t, 1, [4.4]);
  const B = perform(reg, "official2", MEMO_O2, u, t + 1, 2, [4.4]);
  return {
    cam,
    mood: NOIR,
    focus: (u < 3.4 ? [0, 1.3, -0.4] : [-0.2, 1.3, -0.5]) as V3,
    blur: u < 3.4 ? 1.5 : 2.3,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#5a402c" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(12, 5, 0.2)} c="#756854" tex="plaster" p={[0, 2.5, -1.7]} />
        <M g={boxG(0.2, 5, 8)} c="#685c4a" tex="plaster" p={[3.3, 2.5, 0]} />
        <WallFlag tex={gdrTex()} p={[0, 2.35, -1.56]} />
        <group position={[3.18, 2.1, -0.35]} rotation={[0, -Math.PI / 2, 0]}>
          <Window p={[0, 0, 0]} />
        </group>
        <pointLight position={[2.6, 2.2, -0.35]} color="#6f8cff" intensity={5.5} distance={7} decay={2} />
        <Shafts from={[3.1, 2.4, -0.6]} to={[0.5, 0.0, -1.2]} w={1.6} op={0.14} n={3} />
        <Desk p={[0, 0, 0.1]} s={1.1} />
        {[[-0.25, 0.2, 0.15], [0.1, 0.28, -0.2], [-0.08, 0.35, 0.06]].map(([x, z, r], i) => (
          <M key={i} g={boxG(0.32, 0.015, 0.42)} c="#efe6cf" p={[x, 0.87 + i * 0.016, z]} r={[0, r, 0]} />
        ))}
        <DeskLamp p={[-0.72, 0.86, 0.05]} yaw={0.4} power={8} />
        <pointLight position={[-0.75, 1.5, 1.3]} color="#ffc890" intensity={4} distance={5} decay={2} />
        <pointLight position={[0.85, 1.5, 1.3]} color="#9fb4ff" intensity={3.5} distance={5} decay={2} />
        <Cutout sprite={A.sprite} p={[-0.75, 0.12, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Cutout sprite={B.sprite} p={[0.85, 0.12, -0.65]} h={2.2} cam={cam.pos} shadow={false} lit flip squash={B.squash} tilt={-B.tilt} />
        <Stamp text="NOV 10" p={[0.48, 1.38, 0.42]} w={0.68} k={(u - 4.4) / 0.22} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 02 // EAST BERLIN" />
        <LowerThird title="Behind closed doors" slug="TRAVEL MEMO -- EFFECTIVE NEXT MORNING" u={u} at={0.35} out={4.0} />
      </>
    ),
  };
};

// C (14.16 - 20.34 s): Handed to Schabowski minutes before live TV
const HAND_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.9, 0.95, 5.2], look: [0.1, 1.25, 0], fov: 31, roll: 3 },
    { t: 2.9, pos: [-0.2, 0.98, 4.4], look: [-0.15, 1.28, 0], fov: 30, roll: 1 },
  ],
  [
    { t: 2.9, pos: [-0.1, 0.85, 2.55], look: [-0.45, 1.48, 0], fov: 28, roll: -6 },
    { t: 6.18, pos: [-0.35, 0.92, 2.15], look: [-0.45, 1.5, 0], fov: 27, roll: -3 },
  ],
];
const SCHAB_C: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: 0.2 },
  { t: 0.7, pose: "hold", expr: "suspicious", yaw: 0.45, head: -5, dur: 0.6 },
  { t: 2.9, pose: "hold", expr: "dazed", yaw: -0.25, head: 6, dur: 0.7 },
  { t: 4.5, pose: "spread", expr: "suspicious", yaw: 0.1, head: -7, dur: 0.7 },
];
const ENVOY_C: Beat[] = [
  { t: -1, pose: "hold", expr: "angry", yaw: 0.5 },
  { t: 0.4, pose: "point", expr: "suspicious", yaw: 0.6, talk: true, wag: 8, lean: -0.08, dur: 0.6 },
  { t: 1.9, pose: "idle", expr: "weary", yaw: 0.4, dur: 0.6 },
];

const ShotHandOff = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HAND_CAM, u), t, 0.005);
  const A = perform(reg, "schabowski", SCHAB_C, u, t, 3);
  const B = perform(reg, "official2", ENVOY_C, u, t + 1, 4);
  const walk = ease(u / 0.85);
  const ex = mix(2.7, 0.85, walk);
  const step = walk > 0 && walk < 1 ? 0.05 * Math.abs(Math.sin(u * Math.PI * 4.5)) : 0;
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.9 ? [0, 1.35, 0] : [-0.45, 1.48, 0]) as V3,
    blur: u < 2.9 ? 1.4 : 2.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#423632" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#584c46" tex="plaster" p={[0, 3, -2.0]} />
        <pointLight position={[-0.6, 3.2, 1.6]} color="#ffd49c" intensity={18} distance={7} decay={2} castShadow />
        <pointLight position={[1.2, 2.4, 1.5]} color="#8ea8ff" intensity={7} distance={6} decay={2} />
        <Shafts from={[-0.4, 5.2, -0.8]} to={[-0.4, 0.1, -1.0]} w={2.4} color="#ffc98a" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[-0.45, 0, 0]} h={2.0} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} />
        {u < 3.1 ? <Cutout sprite={B.sprite} p={[ex, 0, 0.35]} h={1.95} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop + step} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 02 // 18:50 CET" />
        <LowerThird title={"G\u00FCnter Schabowski"} slug="NO BRIEFING  --  MINUTES BEFORE AIR" u={u} at={0.4} out={5.8} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (20.34 - 37.26 s): 6:53 PM Live Press Room -> "Immediately" Stamp -> East Berlin TVs
// =====================================================================================================
const CUTS2 = [20.34, 26.18, 32.44, 37.26];

// D (20.34 - 26.18 s): Press room + reporter question
const PRESS_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.8, 1.02, 5.1], look: [0, 1.32, -0.6], fov: 30, roll: 3 },
    { t: 3.1, pos: [-0.1, 1.06, 4.3], look: [0, 1.35, -0.6], fov: 29, roll: 0 },
  ],
  [
    { t: 3.1, pos: [-0.4, 0.92, 3.1], look: [0.95, 1.18, 0.8], fov: 30, roll: -5 },
    { t: 5.84, pos: [-0.1, 0.96, 2.85], look: [0.95, 1.2, 0.8], fov: 29, roll: -2 },
  ],
];
const SCHAB_D: Beat[] = [
  { t: -1, pose: "hold", expr: "neutral", yaw: 0 },
  { t: 0.5, pose: "point", expr: "neutral", yaw: 0.15, talk: true, wag: 6, dur: 0.6 },
  { t: 3.3, pose: "idle", expr: "suspicious", yaw: -0.4, head: 5, dur: 0.5 },
];
const REP_D: Beat[] = [
  { t: -1, pose: "idle", expr: "neutral", yaw: 0.45 },
  { t: 3.15, pose: "point", expr: "angry", yaw: 0.55, talk: true, wag: 9, lean: -0.08, hop: 0.08, dur: 0.55 },
];

const ShotPressConf = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(PRESS_CAM, u), t, 0.005);
  const A = perform(reg, "schabowski", SCHAB_D, u, t, 3);
  const R = perform(reg, "reporter", REP_D, u, t + 1, 5);
  return {
    cam,
    mood: NOIR,
    focus: (u < 3.1 ? [0, 1.45, -0.6] : [0.95, 1.35, 0.8]) as V3,
    blur: u < 3.1 ? 1.5 : 2.3,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#3c2f2a" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#44383a" tex="plaster" p={[0, 3, -2.2]} />
        <WallFlag tex={gdrTex()} p={[0, 2.35, -2.04]} />
        <pointLight position={[0, 3.4, 1.4]} color="#ffe0b0" intensity={18} distance={7} decay={2} castShadow />
        <pointLight position={[1.8, 2.5, 2.2]} color="#92aeff" intensity={10} distance={6} decay={2} />
        <Shafts from={[0, 5.2, -1.35]} to={[0, 0.1, -1.35]} w={3.0} color="#ffd098" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.1, -0.7]} h={2.2} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <M g={boxG(3.4, 0.72, 0.7)} c="#4f3524" tex="wood" p={[0, 0.36, -0.05]} />
        <M g={boxG(3.6, 0.07, 0.85)} c="#62422d" tex="wood" p={[0, 0.75, -0.05]} />
        <Mic p={[-0.28, 0.79, 0.15]} yaw={0.1} />
        <Mic p={[0.25, 0.79, 0.15]} yaw={-0.1} />
        {/* ON AIR red lamp */}
        <M g={boxG(0.48, 0.18, 0.12)} c="#b8221e" e="#ff382e" ei={1.1} p={[-1.4, 2.3, -2.05]} />
        <Cutout sprite={R.sprite} p={[0.95, 0, 0.85]} h={1.85} cam={cam.pos} lit flip squash={R.squash} tilt={-R.tilt} hop={R.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // 18:53 CET" />
        <LowerThird title="Live press conference" slug="WHEN DOES IT TAKE EFFECT?" u={u} at={0.3} out={5.5} />
      </>
    ),
  };
};

// E (26.18 - 32.44 s): "Schabowski shuffled his notes, shrugged, and said: 'As far as I know — immediately, without delay.'"
const FUMBLE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.5, 0.96, 3.45], look: [0, 1.42, -0.65], fov: 29, roll: 4 },
    { t: 2.5, pos: [-0.15, 1.0, 2.9], look: [0, 1.44, -0.65], fov: 28, roll: 1 },
  ],
  [
    { t: 2.5, pos: [0.45, 0.88, 2.75], look: [-0.05, 1.44, -0.65], fov: 28, roll: -5 },
    { t: 6.26, pos: [0.22, 0.94, 2.45], look: [-0.05, 1.46, -0.65], fov: 27, roll: -2 },
  ],
];
const SCHAB_E: Beat[] = [
  { t: -1, pose: "hold", expr: "dazed", yaw: -0.35, head: -5 },
  { t: 0.55, pose: "hold", expr: "suspicious", yaw: 0.45, head: 5, dur: 0.55 },
  { t: 1.75, pose: "spread", expr: "smug", yaw: 0, head: -7, dur: 0.65 },
  { t: 2.65, pose: "point", expr: "neutral", yaw: 0.15, talk: true, wag: 8, nod: true, dur: 0.6 },
  { t: 4.12, pose: "hips", expr: "smug", yaw: 0.05, talk: true, head: -4, dur: 0.6 },
];

const ShotFumble = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(FUMBLE_CAM, u), t, 0.0055, [[4.12, 0.014]], u);
  const A = perform(reg, "schabowski", SCHAB_E, u, t, 3, [4.12]);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.5, -0.65] as V3,
    blur: 2.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#3c2f2a" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#44383a" tex="plaster" p={[0, 3, -2.2]} />
        <WallFlag tex={gdrTex()} p={[0, 2.35, -2.04]} />
        <pointLight position={[0, 3.3, 1.6]} color="#ffe0b0" intensity={18} distance={7} decay={2} castShadow />
        <Shafts from={[0, 5.2, -1.35]} to={[0, 0.1, -1.35]} w={2.6} color="#ffd098" op={0.1} n={3} />
        <Cutout sprite={A.sprite} p={[0, 0.1, -0.7]} h={2.2} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <M g={boxG(3.4, 0.72, 0.7)} c="#4f3524" tex="wood" p={[0, 0.36, -0.05]} />
        <M g={boxG(3.6, 0.07, 0.85)} c="#62422d" tex="wood" p={[0, 0.75, -0.05]} />
        {[[-0.45, 0.12, 0.25], [0.42, 0.15, -0.35]].map(([x, z, r], i) => (
          <M key={i} g={boxG(0.3, 0.015, 0.38)} c="#efe6cf" p={[x, 0.8, z]} r={[0, r, 0]} />
        ))}
        <Mic p={[-0.28, 0.79, 0.15]} yaw={0.1} />
        <Mic p={[0.25, 0.79, 0.15]} yaw={-0.1} />
        <pointLight position={[0.75, 1.85, 0.9]} color="#ff4030" intensity={u > 4.1 ? 6 : 0} distance={4} decay={2} />
        <Stamp text="IMMEDIATELY" p={[-0.48, 1.4, 0.45]} w={0.82} k={(u - 4.12) / 0.2} yaw={0.3} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // LIVE BROADCAST" />
        <LowerThird title={"\u201CImmediately, without delay\u201D"} slug={"SOFORT, UNVERZ\u00DCGLICH"} u={u} at={2.5} out={6.0} />
      </>
    ),
  };
};

// F (32.44 - 37.26 s): West German television echoes across East Berlin living rooms
const TV_CAM: Key[][] = [
  [
    { t: 0, pos: [-2.2, 0.95, 3.6], look: [0.1, 1.1, -0.4], fov: 32, roll: 4 },
    { t: 2.3, pos: [-1.2, 1.0, 3.1], look: [0.15, 1.15, -0.4], fov: 30, roll: 1 },
  ],
  [
    { t: 2.3, pos: [0.55, 0.95, 2.75], look: [0.4, 1.35, -0.6], fov: 30, roll: -5 },
    { t: 4.82, pos: [0.25, 1.0, 2.35], look: [0.4, 1.38, -0.6], fov: 29, roll: -2 },
  ],
];
const CIT1_F: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: -0.35 },
  { t: 0.9, pose: "hold", expr: "shocked", yaw: -0.5, hop: 0.12, dur: 0.45 },
  { t: 2.6, pose: "point", expr: "stare", yaw: -0.55, talk: true, wag: 8, dur: 0.5 },
];
const CIT2_F: Beat[] = [
  { t: -1, pose: "hips", expr: "neutral", yaw: -0.3 },
  { t: 1.3, pose: "spread", expr: "shocked", yaw: -0.5, hop: 0.1, dur: 0.5 },
  { t: 3.1, pose: "cheer", expr: "happy", yaw: -0.4, wag: 10, dur: 0.5 },
];

const ShotLivingRoom = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(TV_CAM, u), t, 0.005);
  const A = perform(reg, "cit1", CIT1_F, u, t, 6);
  const B = perform(reg, "cit2", CIT2_F, u, t + 1, 7);
  const flicker = 0.8 + 0.2 * Math.sin(u * 18);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.3 ? [-1.0, 0.95, 0.5] : [0.45, 1.35, -0.6]) as V3,
    blur: u < 2.3 ? 1.8 : 2.3,
    scene: (
      <>
        <M g={boxG(12, 0.1, 8)} c="#4a382c" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(12, 5, 0.2)} c="#4e524a" tex="plaster" p={[0, 2.5, -1.8]} />
        <M g={boxG(0.2, 5, 8)} c="#454840" tex="plaster" p={[-3.2, 2.5, 0]} />
        <group position={[-3.08, 2.0, -0.3]} rotation={[0, Math.PI / 2, 0]}>
          <Window p={[0, 0, 0]} />
        </group>
        <pointLight position={[-2.5, 2.0, -0.3]} color="#6f8cff" intensity={4.5} distance={6} decay={2} />
        <TV p={[-1.05, 0, 0.55]} yaw={2.4} screen="#72b4e8" />
        <pointLight position={[-0.7, 1.1, 0.2]} color="#78c0ff" intensity={6 * flicker} distance={4.5} decay={2} />
        <pointLight position={[0.6, 1.7, 1.2]} color="#ffd49a" intensity={5.5} distance={5} decay={2} />
        <Cutout sprite={A.sprite} p={[0.1, 0, -0.55]} h={1.95} cam={cam.pos} lit flip squash={A.squash} tilt={-A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={[1.15, 0, -0.75]} h={1.9} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // WEST TV SIGNAL" />
        <LowerThird title="Word spreads fast" slug="TAGESSCHAU -- ACROSS EAST BERLIN" u={u} at={0.25} out={4.5} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (37.26 - 52.54 s): Berlin Surge Map -> Bornholmer Strasse Guard Post & Unanswered Phone
// =====================================================================================================
const CUTS3 = [37.26, 44.3, 52.54];
const PH_G: V3 = [0.65, 0.86, 0.15];
const rings = (u: number, on: [number, number][]) => on.reduce((a, [s, e]) => Math.max(a, cl((u - s) * 8) * cl((e - u) * 8)), 0);

// H (44.30 - 52.54 s): Bornholmer Strasse guard post, surging crowd, ringing unanswered phone
const GUARD_CAM: Key[][] = [
  [
    { t: 0, pos: [-2.2, 1.08, 5.85], look: [-0.25, 1.08, -0.3], fov: 32, roll: 3 },
    { t: 4.1, pos: [-1.0, 1.04, 5.1], look: [-0.1, 1.12, -0.3], fov: 31, roll: 1 },
  ],
  [
    { t: 4.1, pos: [2.15, 1.0, 2.25], look: [0.1, 1.32, -0.3], fov: 31, roll: -5 },
    { t: 8.24, pos: [1.55, 1.04, 2.5], look: [-0.1, 1.38, -0.5], fov: 29, roll: -2 },
  ],
];
const JAEGER_H: Beat[] = [
  { t: -1, pose: "hips", expr: "suspicious", yaw: -0.3 },
  { t: 0.7, pose: "hold", expr: "shocked", yaw: -0.5, head: -5, dur: 0.6 },
  { t: 2.8, pose: "point", expr: "angry", yaw: -0.4, talk: true, wag: 9, stomp: 0.03, dur: 0.55 },
  { t: 5.5, pose: "facepalm", expr: "weary", yaw: 0.65, pitch: 0.4, head: 6, dur: 0.7 },
];
const CROWD_B1: Beat[] = [
  { t: -1, pose: "point", expr: "angry", yaw: 0.55 },
  { t: 0.4, pose: "cheer", expr: "angry", yaw: 0.6, talk: true, wag: 11, stomp: 0.04, hop: 0.12 },
  { t: 3.0, pose: "point", expr: "shocked", yaw: 0.6, wag: 12, stomp: 0.05 },
];
const CROWD_B2: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.5 },
  { t: 1.0, pose: "cheer", expr: "angry", yaw: 0.55, wag: 10, hop: 0.14, stomp: 0.04 },
];

const ShotGuardPost = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(GUARD_CAM, u), t, 0.006);
  const J = perform(reg, "jaeger", JAEGER_H, u, t, 2);
  const C1 = perform(reg, "cit1", CROWD_B1, u, t + 1, 6);
  const C2 = perform(reg, "cit2", CROWD_B2, u, t + 2, 7);
  const ring = rings(u, [[4.6, 5.7], [6.1, 7.6]]);
  const focus: V3 = u < 4.1 ? [-0.3, 1.25, -0.2] : mixV([PH_G[0], PH_G[1] + 0.1, PH_G[2]], [-0.2, 1.48, -0.65], ease((u - 5.2) / 0.8));
  return {
    cam,
    mood: WAR,
    focus,
    blur: u < 4.1 ? 1.4 : 2.6,
    scene: (
      <>
        <M g={boxG(16, 0.1, 12)} c="#3a383c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(16, 6, 0.3)} c="#42444a" tex="plaster" p={[0, 3, -2.5]} />
        {/* concrete border checkpoint wall & closed barrier arm */}
        <M g={boxG(1.3, 2.3, 1.1)} c="#5a5c62" tex="stone" p={[2.4, 1.15, -1.0]} />
        <M g={boxG(0.35, 1.0, 0.35)} c="#3a3c42" p={[0.9, 0.5, 0.55]} />
        <mesh position={[-0.65, 0.92, 0.55]} castShadow userData={{ outline: false }}>
          <boxGeometry args={[3.2, 0.14, 0.14]} />
          <meshLambertMaterial map={barrierTex()} />
        </mesh>
        {/* guard desk & ringing phone */}
        <Desk p={[0.1, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.6, 0.86, 0.05]} yaw={0.4} power={7} />
        <group position={PH_G} rotation={[0, -0.35, ring * 0.08 * Math.sin(u * 40)]}>
          <Phone p={[0, ring * 0.015 * Math.abs(Math.sin(u * 20)), 0]} s={1.2} />
        </group>
        <pointLight position={[PH_G[0], PH_G[1] + 0.35, PH_G[2] + 0.1]} color="#ff3524" intensity={ring * (1.4 + 1.2 * Math.sin(u * Math.PI * 4))} distance={2.5} decay={2} />
        <pointLight position={[-0.2, 2.9, 1.2]} color="#ffc888" intensity={12} distance={7} decay={2} castShadow />
        <pointLight position={[-2.1, 2.2, 1.8]} color="#7f96ff" intensity={8} distance={6} decay={2} />
        <Shafts from={[-0.2, 4.8, -0.4]} to={[-0.2, 0.1, -0.4]} w={2.8} color="#ffb868" op={0.09} n={3} />
        <Cutout sprite={J.sprite} p={[-0.15, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={J.squash} tilt={J.tilt} hop={J.hop} />
        <Cutout sprite={C1.sprite} p={[-1.9, 0, 0.85]} h={1.9} cam={cam.pos} lit squash={C1.squash} tilt={C1.tilt} hop={C1.hop} />
        <Cutout sprite={C2.sprite} p={[-2.55, 0, 1.15]} h={1.85} cam={cam.pos} lit squash={C2.squash} tilt={C2.tilt} hop={C2.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 05 // BORNHOLMER STRASSE" />
        <LowerThird title={"Harald J\u00E4ger"} slug="COMMANDER  --  NO ORDERS FROM ABOVE" u={u} at={0.35} out={7.8} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 4 (52.54 - 72.00 s): 11:30 PM "Open the gate" -> Barrier swings up -> Berlin Wall Epilogue
// =====================================================================================================
const CUTS4 = [52.54, 58.68, 65.14, 72.0];

// I (52.54 - 58.68 s): "At 11:30 PM, outnumbered and out of time, Jaeger gave one order: open the gate."
const ORDER_CAM: Key[][] = [
  [
    { t: 0, pos: [1.5, 0.95, 3.55], look: [0, 1.24, -0.5], fov: 30, roll: -5 },
    { t: 3.1, pos: [1.1, 1.0, 3.0], look: [0, 1.26, -0.55], fov: 28, roll: -2 },
  ],
  [
    { t: 3.1, pos: [-1.15, 0.95, 3.25], look: [-0.05, 1.24, -0.55], fov: 29, roll: 5 },
    { t: 6.14, pos: [-0.9, 1.0, 2.9], look: [-0.05, 1.26, -0.55], fov: 28, roll: 2 },
  ],
];
const JAEGER_I: Beat[] = [
  { t: -1, pose: "facepalm", expr: "weary", yaw: 0.2, pitch: 0.35 },
  { t: 1.6, pose: "hips", expr: "angry", yaw: 0.4, head: 4, dur: 0.55 },
  { t: 3.4, pose: "point", expr: "angry", yaw: 0.55, talk: true, wag: 11, lean: -0.09, stomp: 0.04, dur: 0.45 },
  { t: 4.9, pose: "cheer", expr: "angry", yaw: 0.3, talk: true, hop: 0.08, dur: 0.5 },
];

const ShotOrderGate = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ORDER_CAM, u), t, 0.0055, [[4.95, 0.015]], u);
  const J = perform(reg, "jaeger", JAEGER_I, u, t, 2, [4.95]);
  return {
    cam,
    mood: WAR,
    focus: [0, 1.52, -0.55] as V3,
    blur: 2.3,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#3a383c" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.3)} c="#42444a" tex="plaster" p={[0, 3, -2.2]} />
        <Desk p={[0, 0, 0.1]} s={1.05} />
        <DeskLamp p={[-0.68, 0.86, 0.05]} yaw={0.4} power={8} />
        <Phone p={[0.7, 0.86, 0.15]} yaw={-0.3} s={1.2} />
        <pointLight position={[0.2, 2.8, 1.4]} color="#ffc888" intensity={12} distance={7} decay={2} castShadow />
        <pointLight position={[-1.4, 2.0, 1.2]} color="#ff4030" intensity={u > 4.9 ? 7 : 2.5} distance={4.5} decay={2} />
        <Shafts from={[0, 4.8, -0.5]} to={[0, 0.1, -0.5]} w={2.6} color="#ffb868" op={0.09} n={3} />
        <Cutout sprite={J.sprite} p={[0, 0.1, -0.65]} h={2.25} cam={cam.pos} shadow={false} lit squash={J.squash} tilt={J.tilt} hop={J.hop} />
        <Stamp text="OPEN THE GATE" p={[-0.48, 1.38, 0.45]} w={0.86} k={(u - 4.96) / 0.22} yaw={0.35} roll={-0.08} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 06 // 23:30 CET" />
        <LowerThird title="11:30 PM" slug="JAEGER ORDERS THE GATE OPEN" u={u} at={0.2} out={5.8} />
      </>
    ),
  };
};

// J (58.68 - 65.14 s): Barrier swings up, East & West Berliners flood across & climb the wall
const WALL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.8, 0.95, 5.7], look: [0.05, 1.12, -0.2], fov: 33, roll: -4 },
    { t: 2.8, pos: [0.3, 1.02, 4.9], look: [0.05, 1.15, -0.2], fov: 32, roll: -1 },
  ],
  [
    { t: 2.8, pos: [0.5, 1.4, 4.8], look: [-0.15, 1.35, -0.3], fov: 31, roll: 2 },
    { t: 6.46, pos: [1.1, 3.1, 6.4], look: [-0.15, 1.2, -0.4], fov: 30, roll: 0 },
  ],
];
const C_CHEER = (delay: number): Beat[] => [
  { t: -1, pose: "point", expr: "shocked", yaw: 0.2 },
  { t: delay, pose: "cheer", expr: "happy", yaw: 0.1, wag: 12, hop: 0.22, stomp: 0.06, dur: 0.45 },
];

const ShotWallFall = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(WALL_CAM, u), t, 0.006, [[0.15, 0.012]], u);
  const A = perform(reg, "cit1", C_CHEER(0.35), u, t, 6);
  const B = perform(reg, "cit2", C_CHEER(0.6), u, t + 1, 7);
  const C = perform(reg, "cit3", C_CHEER(0.85), u, t + 2, 8);
  const gateAng = ease(u / 0.85) * 1.32; // barrier swings upward
  const surge = ease((u - 0.5) / 2.2);
  return {
    cam,
    mood: NOIR,
    focus: (u < 2.8 ? [0, 1.3, 0.2] : [0, 1.3, -0.4]) as V3,
    blur: u < 2.8 ? 1.5 : 1.1,
    scene: (
      <>
        <M g={boxG(18, 0.1, 14)} c="#424046" tex="stone" p={[0, -0.05, 0]} />
        {/* Berlin Wall concrete panels flanking the open checkpoint */}
        {[-3.4, -2.0, 2.2, 3.6].map((x, idx) => (
          <M key={idx} g={boxG(1.3, 2.4, 0.45)} c={idx % 2 ? "#6e6b66" : "#5e5c58"} tex="stone" p={[x, 1.2, -1.4]} />
        ))}
        {/* Raising striped barrier arm pivoted on the right post */}
        <M g={boxG(0.35, 1.0, 0.35)} c="#3a3c42" p={[1.45, 0.5, 0.2]} />
        <group position={[1.45, 0.92, 0.2]} rotation={[0, 0, -gateAng]}>
          <mesh position={[-1.55, 0, 0]} castShadow userData={{ outline: false }}>
            <boxGeometry args={[3.1, 0.14, 0.14]} />
            <meshLambertMaterial map={barrierTex()} />
          </mesh>
        </group>
        {/* Golden floodlights celebrating the breach */}
        <pointLight position={[-1.5, 3.6, 1.8]} color="#ffd58a" intensity={18} distance={8} decay={2} castShadow />
        <pointLight position={[1.8, 3.4, 1.6]} color="#9cb8ff" intensity={12} distance={7} decay={2} />
        <Shafts from={[-1.0, 5.2, -0.6]} to={[-0.8, 0.1, -0.4]} w={3.6} color="#ffd080" op={0.11} n={3} />
        <Shafts from={[1.4, 5.2, -0.6]} to={[1.2, 0.1, -0.4]} w={3.0} color="#ffd080" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={[mix(-1.1, -0.4, surge), 0, mix(1.4, -0.6, surge)]} h={1.95} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={[mix(0.4, 0.15, surge), 0, mix(1.6, -0.8, surge)]} h={1.9} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop} />
        <Cutout sprite={C.sprite} p={[-2.1, 2.42, -1.4]} h={1.75} cam={cam.pos} lit squash={C.squash} tilt={C.tilt} hop={C.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 07 // 9 NOVEMBER 1989" />
        <LowerThird title="The Wall falls" slug="THOUSANDS FLOOD INTO WEST BERLIN" u={u} at={0.25} out={6.0} />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (15-20 s parts, plus full-film helper)
// =====================================================================================================
export const BERLIN_PART1_FRAMES = Math.round(CUTS1[3] * FPS);
export const BerlinPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBerlinSheets([BERLIN]);
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : 2;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 1 ? ShotMemoRoom(u, t, reg) : i === 2 ? ShotHandOff(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {sh ? (
        <>
          <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={1920} height={1080}>
            {sh.scene}
            <Redraw ver={live.ver} done={live.done} />
          </View>
          {sh.overlay}
        </>
      ) : (
        <BerlinMapFrame sh={shotBerlinDivide(u, s)} id={i} />
      )}
      <Bars />
      {audio ? <Audio src={staticFile("narration.mp3")} /> : null}
    </AbsoluteFill>
  );
};

export const BERLIN_PART2_START = Math.round(CUTS2[0] * FPS);
export const BERLIN_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - BERLIN_PART2_START;
export const BerlinPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = CUTS2[0] + f / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotPressConf(u, t, reg) : i === 1 ? ShotFumble(u, t, reg) : ShotLivingRoom(u, t, reg);
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={1920} height={1080}>
        {sh.scene}
        <Redraw ver={live.ver} done={live.done} />
      </View>
      {sh.overlay}
      <Bars />
      {audio ? <Audio src={staticFile("narration.mp3")} startFrom={BERLIN_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const BERLIN_PART3_START = Math.round(CUTS3[0] * FPS);
export const BERLIN_PART3_FRAMES = Math.round(CUTS3[2] * FPS) - BERLIN_PART3_START;
export const BerlinPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBerlinSheets([BERLIN]);
  const f = useCurrentFrame();
  const s = CUTS3[0] + f / FPS;
  const i = s < CUTS3[1] ? 0 : 1;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 1 ? ShotGuardPost(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {sh ? (
        <>
          <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={1920} height={1080}>
            {sh.scene}
            <Redraw ver={live.ver} done={live.done} />
          </View>
          {sh.overlay}
        </>
      ) : (
        <BerlinMapFrame sh={shotBerlinSurge(u, s)} id={i} />
      )}
      <Bars />
      {audio ? <Audio src={staticFile("narration.mp3")} startFrom={BERLIN_PART3_START} /> : null}
    </AbsoluteFill>
  );
};

export const BERLIN_PART4_START = Math.round(CUTS4[0] * FPS);
export const BERLIN_PART4_FRAMES = Math.round(CUTS4[3] * FPS) - BERLIN_PART4_START;
export const BerlinPart4: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useBerlinSheets([BERLIN]);
  const f = useCurrentFrame();
  const s = CUTS4[0] + f / FPS;
  const i = s < CUTS4[1] ? 0 : s < CUTS4[2] ? 1 : 2;
  const u = s - CUTS4[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotOrderGate(u, t, reg) : i === 1 ? ShotWallFall(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {sh ? (
        <>
          <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={1920} height={1080}>
            {sh.scene}
            <Redraw ver={live.ver} done={live.done} />
          </View>
          {sh.overlay}
        </>
      ) : (
        <BerlinMapFrame sh={shotBerlinEpilogue(u, s)} id={i} />
      )}
      <Bars />
      {audio ? <Audio src={staticFile("narration.mp3")} startFrom={BERLIN_PART4_START} /> : null}
    </AbsoluteFill>
  );
};
