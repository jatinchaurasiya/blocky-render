// Part 1 (first 16.1 s) in the dark look, with the drawn cut-out characters and film-style camera coverage.
//   A 0.00-5.45  war room: crane down over the map, low track with the tanks, insert on Kuwait, low hero on the leader
//   B 5.45-8.30  the assembly: a truck along the desk, then a low push as the stamp lands
//   C 8.30-16.1  USA and USSR: an arc with a rack focus, a low close-up each, a crane back to both
// Every set-up is a list of camera keys (position, aim, lens, roll); a little hand-held drift and impact shakes are
// added on top. Cut-outs act by swapping drawings with a squash pop on each swap, plus breathing and leaning.
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { C2, Cutout, Redraw, hashKey, useLiveSprites } from "./Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR, Window } from "./Dark";
import { CUTS as CUTS2, Frame as MapFrame, GULF, MAP_START, WORLD, shotB, shotC, shotConquest, shotIran, shotOil, shotTitle, useSheets } from "./MapFilm";
import { Stamp, WallFlag, usaTex, ussrTex } from "./Film";
import { Flag, MW, flagTex, mapTexture, slab, world } from "./Look";
import { Desk, GroundArrow, Phone, Tank } from "./props";
import { charLive } from "./rig2d.gen";

export const FPS = 30;
export const DARK_FRAMES = Math.round(16.1 * FPS);
const CUTS = [0, 5.45, 8.3, 16.1];

const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixV = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

// ------------------------------------------------------------------ camera
type Key = { t: number; pos: V3; look: V3; fov: number; roll?: number };
/** a set-up is a run of keys; a new set-up is a cut. The camera eases between the keys of the set-up that is on. */
const camAt = (setups: Key[][], u: number): Cam => {
  let s = setups[0];
  for (const x of setups) if (u >= x[0].t) s = x;
  let i = 0;
  while (i < s.length - 2 && u >= s[i + 1].t) i++;
  const a = s[i], b = s[Math.min(i + 1, s.length - 1)];
  const k = b.t > a.t ? ease((u - a.t) / (b.t - a.t)) : 0;
  return { pos: mixV(a.pos, b.pos, k), look: mixV(a.look, b.look, k), fov: mix(a.fov, b.fov, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k) };
};
/** hand-held drift (slow, under 2 Hz) plus decaying impact shakes at the given times */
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
    roll: (c.roll ?? 0) + n(0.7, 1.6, 5) * amp * 28 + sx * 40,
  };
};
// ------------------------------------------------------------------ acting
// A performance is a list of beats. Between beats the rig draws the true in-between for every frame: the arm swings
// round the shoulder, fingers re-shape, brows slide. Each move has an anticipation (a small dip the other way), a
// springy overshoot and a settle; the body squashes and stretches with it, the head drags behind, the eyes blink on
// the change of expression. On top: breathing, blinks, hand sway, shouting mouths, finger wags and hops.
type Beat = { t: number; pose: string; expr: string; dur?: number; yaw?: number; pitch?: number; lean?: number; talk?: boolean; wag?: number; hop?: number; nod?: boolean; stomp?: number; head?: number };
type Reg = Record<string, string>;
const ANT = 0.2; // share of a move spent on the anticipation
const perform = (reg: Reg, who: string, beats: Beat[], u: number, t: number, seed: number, hits: number[] = []) => {
  let i = 0;
  while (i < beats.length - 1 && u >= beats[i + 1].t) i++;
  const cur = beats[i], prev = beats[Math.max(0, i - 1)];
  const moving = i > 0;
  const tau = Math.max(0, u - cur.t);
  const x = moving ? tau / (cur.dur ?? 0.75) : 9;
  // the other arm follows a few frames behind, so the two never move as one
  const xl = moving ? Math.max(0, tau - 0.09) / (cur.dur ?? 0.75) : 9;
  const spring = (q: number) => {
    const w = Math.max(0, (q - ANT) / (1 - ANT));
    return q < ANT ? -0.07 * Math.sin((Math.PI * q) / ANT) : 1 - Math.exp(-4.2 * w) * Math.cos(5.4 * w);
  };
  // a flinch when something slams down nearby: duck, then spring back
  let flinch = 0;
  for (const h of hits) {
    const dt = u - h - seed * 0.012;
    if (dt >= 0 && dt < 0.7) flinch += Math.exp(-7 * dt) * Math.cos(15 * dt);
  }
  // stomping: two small jumps a second, landing with a squash
  const st = cur.stomp ? ease((tau - 0.5) / 0.3) * cur.stomp : 0;
  const stPh = (tau * 1.9 + seed * 0.3) % 1;
  const stUp = st * Math.max(0, Math.sin(Math.PI * Math.min(1, stPh / 0.55)));
  const stLand = st * (stPh > 0.55 ? Math.exp(-9 * (stPh - 0.55)) : 0);
  const y = Math.max(0, (x - ANT) / (1 - ANT));
  // spring: 0 -> overshoot -> 1, after a small pull the other way
  const k = spring(x);
  const ring = Math.exp(-4 * y); // how much of the move is still ringing
  const ke = cl(x / 0.5);
  const kk = ease(x / 0.8);
  // blinks: a natural one every few seconds, and one that hides the change of eyes
  const period = 2.6 + seed * 0.37, ph = (t + seed * 1.3) % period;
  const nat = ph < 0.16 ? Math.abs(ph - 0.08) / 0.08 : 1;
  const chg = moving && prev.expr !== cur.expr && x < 0.5 ? cl(Math.abs(x - 0.25) / 0.2) : 1;
  // shouting: syllables from two beating sines, so the mouth never loops evenly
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

// ------------------------------------------------------------------ documentary type
const SERIF = 'Georgia, "Times New Roman", serif';
const TYPE = '"Courier New", Courier, monospace';
/** lower third: a thin rule that draws on, a serif title in tracked capitals, and a typewritten slug under it */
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
/** a small archive slug in the corner (reel and date), as on documentary footage */
const Slug: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", right: 120, top: 164, font: `700 25px ${TYPE}`, letterSpacing: "0.14em", color: "rgba(243,236,220,.7)", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{text}</div>
);
/** a country name printed on the map in tracked serif capitals */
const MapName: React.FC<{ text: string; p: V3; w: number; color?: string }> = ({ text, p, w, color = "#4a2a2c" }) => (
  <mesh position={p} rotation={[-Math.PI / 2, 0, 0]} userData={{ outline: false }}>
    <planeGeometry args={[w, w / 4]} />
    <meshBasicMaterial
      map={canvasTex(`mapname${text}${color}`, 1024, 256, (g, cw, ch) => {
        (g as unknown as { letterSpacing: string }).letterSpacing = "34px";
        g.font = `700 150px ${SERIF}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillStyle = color;
        g.fillText(text, cw / 2 + 17, ch / 2);
      })}
      transparent
      alphaTest={0.4}
      toneMapped={false}
    />
  </mesh>
);

// ------------------------------------------------------------------ cast and their drawings
const CAST = {
  ...C2,
  usa: { hair: "side", hairColor: "#b9b3ad", outfit: { type: "suit", color: "#243a66", accent: "#c8322c" } },
  ussr: { hair: "sides", hairColor: "#8a8a90", outfit: { type: "suit", color: "#4a4650", accent: "#a82020" } },
  d1: { hair: "short", hairColor: "#6a4a2a", outfit: { type: "suit", color: "#3b3540", accent: "#6ec1ff" } },
  d2: { hair: "sides", hairColor: "#d8d2c8", glasses: true, outfit: { type: "suit", color: "#2f5a4a", accent: "#c8322c" } },
  d3: { hair: "side", hairColor: "#4a3222", facial: "moustache", outfit: { type: "suit", color: "#2f4466", accent: "#f2c23a" } },
} as Record<string, Record<string, unknown>>;
// ------------------------------------------------------------------ A: the war room
const LP = world(42.2, 31.0, 0.05), KW = world(47.7, 29.3);
const MAP_CAM: Key[][] = [
  // crane: almost straight down on the table, sinking and levelling out
  [
    { t: 0, pos: [0.7, 7.2, 1.3], look: [0.7, 0, 0.25], fov: 32, roll: 16 },
    { t: 1.7, pos: [0.5, 3.9, 3.0], look: [0.6, 0, 0.1], fov: 32, roll: 0 },
  ],
  // down on the table: the column drives toward the lens, the leader a soft shape behind it
  [
    { t: 1.7, pos: [1.75, 0.2, 1.55], look: [0.75, 0.2, 0.25], fov: 40, roll: -3 },
    { t: 3.55, pos: [2.25, 0.3, 1.95], look: [1.2, 0.22, 0.6], fov: 36, roll: 2 },
  ],
  // insert: Kuwait as it is taken
  [
    { t: 3.55, pos: [2.75, 1.05, 2.5], look: [KW[0], 0.25, KW[2]], fov: 30, roll: 5 },
    { t: 4.6, pos: [2.6, 0.9, 2.45], look: [KW[0] + 0.05, 0.5, KW[2] - 0.1], fov: 29, roll: 2 },
  ],
  // low hero: arcing across the leader from below
  [
    { t: 4.6, pos: [0.15, 0.22, 1.7], look: [LP[0], 1.0, LP[2]], fov: 30, roll: -8 },
    { t: 5.45, pos: [-0.75, 0.28, 1.95], look: [LP[0], 1.05, LP[2]], fov: 28, roll: -3 },
  ],
];
const LEADER_A: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.2 },
  { t: 0.6, pose: "point", expr: "angry", yaw: 0.75, lean: -0.07, wag: 9, stomp: 0.03, head: 4 },
  { t: 3.85, pose: "cheer", expr: "happy", yaw: 0.15, hop: 0.16, wag: 12, dur: 0.6, stomp: 0.05 },
];
const ShotMap = (u: number, t: number, reg: Reg) => {
  const A = perform(reg, "leader", LEADER_A, u, t, 1, [4.02]);
  const cam = handheld(camAt(MAP_CAM, u), t, u < 1.7 ? 0.002 : 0.006, [[4.02, 0.012]], u);
  const roll = ease((u - 0.6) / 3.0);
  const taken = u > 3.9;
  const red = taken ? 0.5 + 0.8 * ease((u - 3.9) / 0.5) : 0.3;
  const tanks = [0, 1, 2].map((i) => {
    const a = world(44.6 + i * 0.85, 31.9 - i * 0.7), b = world(46.1 + i * 0.85, 30.6 - i * 0.7);
    return { a, b, p: mixV(a, b, roll) };
  });
  const lead = tanks[2].p;
  const focus: V3 = u < 1.7 ? [0.6, 0, 0.1] : u < 3.55 ? [lead[0], 0.15, lead[2]] : u < 4.6 ? [KW[0], 0.4, KW[2]] : [LP[0], 1.0, LP[2]];
  return {
    cam,
    mood: WAR,
    focus,
    blur: u < 1.7 ? 0.6 : u < 3.55 ? 2.6 : 1.8,
    scene: (
      <>
        <M g={boxG(MW + 2.4, 0.3, 10)} c="#3a2a22" tex="wood" p={[0, -0.17, 0]} />
        <M g={boxG(40, 0.1, 40)} c="#14101a" p={[0, -1.2, 0]} />
        <M g={boxG(40, 9, 0.3)} c="#4a3a2e" tex="plaster" p={[0, 3.3, -6.5]} />
        <M g={boxG(0.3, 9, 40)} c="#3a2e26" tex="plaster" p={[-7.5, 3.3, 0]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ outline: false }}>
          <planeGeometry args={[MW, 7.68]} />
          <meshLambertMaterial map={mapTexture()} />
        </mesh>
        <M g={slab("iraq", 0.05)} c="#ea5f5b" />
        <M g={slab("kuwait", 0.07)} c={taken ? "#ea5f5b" : "#8fd060"} />
        <MapName text="IRAQ" p={world(45.0, 34.0, 0.07)} w={1.9} />
        <Flag p={world(44.4, 33.3, 0.05)} t={t} />
        {tanks.map((k, i) => {
          const rumble = roll > 0 && roll < 1 ? Math.abs(Math.sin(u * 9 + i)) * 0.006 : 0;
          return <Tank key={i} p={[k.p[0], 0.05 + (i === 2 ? 0.02 * ease((roll - 0.4) / 0.3) : 0) + rumble, k.p[2]]} yaw={Math.atan2(-(k.b[2] - k.a[2]), k.b[0] - k.a[0])} s={0.3} />;
        })}
        <GroundArrow a={[world(45.7, 32.7)[0], world(45.7, 32.7)[2]]} b={[world(47.9, 30.3)[0], world(47.9, 30.3)[2]]} y={0.06} w={0.12} color="#a8141a" grow={ease((u - 0.3) / 2.2)} />
        <Stamp text="ANNEXED" p={[KW[0] + 0.1, 0.62, KW[2] - 0.25]} w={1.0} k={(u - 4.0) / 0.3} yaw={0.55} />
        {/* the hanging lamp and its pool of light */}
        <M g={cylG(0.012, 0.012, 6, 8)} c="#1a1620" p={[0.9, 5.7, -0.2]} />
        <M g={cylG(0.1, 0.42, 0.28, 24, true)} c="#2a2a30" p={[0.9, 2.65, -0.2]} side={THREE.DoubleSide} />
        <mesh geometry={sphG(0.09, 14)} material={coreMat("#ffd89a", 2.0)} position={[0.9, 2.55, -0.2]} userData={{ outline: false }} />
        <pointLight position={[0.9, 2.3, -0.2]} color="#ffb060" intensity={7} distance={7} decay={2} castShadow />
        {u >= 1.7 ? <Shafts from={[0.9, 2.55, -0.2]} to={[0.9, 0.05, -0.2]} w={3.2} color="#ffb060" op={0.1} n={3} /> : null}
        <pointLight position={[KW[0], 0.4, KW[2] + 0.25]} color="#ff3020" intensity={red} distance={2.6} decay={2} />
        <pointLight position={[LP[0] + 0.9, 1.5, LP[2] + 1.6]} color="#ffc890" intensity={u >= 4.6 ? 8 : 3.2} distance={4} decay={2} />
        <Cutout sprite={A.sprite} p={LP} h={1.5} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 01 // 1990" />
        <LowerThird title="Iraq invades Kuwait" slug="PERSIAN GULF  --  LATE 1990" u={u} at={0.25} out={3.4} />
      </>
    ),
  };
};

// ------------------------------------------------------------------ B: the assembly
const HALL_CAM: Key[][] = [
  // truck along the desk at lamp height
  [
    { t: 0, pos: [-3.0, 0.98, 1.9], look: [-0.9, 1.3, -0.6], fov: 36, roll: 4 },
    { t: 1.4, pos: [-1.0, 0.98, 2.5], look: [0.3, 1.3, -0.6], fov: 34, roll: 1 },
  ],
  // from the floor, pushing in as the stamp lands
  [
    { t: 1.4, pos: [0.25, 0.38, 4.5], look: [0, 1.0, -0.4], fov: 32, roll: -6 },
    { t: 2.85, pos: [0.1, 0.46, 3.5], look: [0, 1.05, -0.4], fov: 30, roll: -2 },
  ],
];
const HALL: { id: string; x: number; beats: Beat[] }[] = [
  { id: "d1", x: -1.5, beats: [
    { t: -1, pose: "idle", expr: "angry", yaw: 0.3 },
    { t: 0.05, pose: "point", expr: "angry", yaw: 0.45, talk: true, wag: 10, lean: -0.05, head: 5 },
    { t: 1.75, pose: "hips", expr: "shocked", yaw: 0.05, dur: 0.5 },
    { t: 2.3, pose: "hold", expr: "angry", yaw: 0.3, talk: true, wag: 8, dur: 0.6 },
  ] },
  { id: "d2", x: 0, beats: [
    { t: -1, pose: "hips", expr: "angry" },
    { t: 0.4, pose: "cheer", expr: "angry", talk: true, wag: 12, stomp: 0.04 },
    { t: 1.8, pose: "facepalm", expr: "weary", dur: 0.6, head: -6, pitch: 0.5 },
  ] },
  { id: "d3", x: 1.5, beats: [
    { t: -1, pose: "idle", expr: "angry", yaw: -0.35 },
    { t: 0.75, pose: "point", expr: "angry", yaw: -0.5, talk: true, wag: 10, lean: 0.05, head: -5 },
    { t: 1.75, pose: "idle", expr: "shocked", yaw: -0.1, dur: 0.5 },
    { t: 2.25, pose: "hips", expr: "angry", yaw: -0.3, talk: true, head: -4, dur: 0.6 },
  ] },
];
const ShotHall = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HALL_CAM, u), t, 0.006, [[1.62, 0.014]], u);
  const acts = HALL.map((w, i) => perform(reg, w.id, w.beats, u, t + i, 2 + i, [1.62]));
  return {
    cam,
    mood: NOIR,
    focus: (u < 1.4 ? [mix(-1.5, 0, ease(u / 1.4)), 1.4, -0.6] : [0, 1.3, -0.6]) as V3,
    blur: 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 9)} c="#3a4458" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6, 0.2)} c="#2c3f6e" tex="plaster" p={[0, 3, -2.4]} />
        {[-4.2, -2.1, 2.1, 4.2].map((x) => (
          <M key={x} g={cylG(0.22, 0.24, 6, 20)} c="#8f8a80" p={[x, 3, -2.0]} />
        ))}
        <mesh geometry={sphG(0.8, 28)} material={coreMat("#4f7fd0", 0.9)} position={[0, 3.2, -2.3]} scale={[1, 1, 0.1]} userData={{ outline: false }} />
        <pointLight position={[0, 3.2, -1.4]} color="#5f8fe0" intensity={9} distance={7} decay={2} />
        <Shafts from={[0, 5.2, -1.6]} to={[0, 0.4, -1.3]} w={4.6} color="#8fb0ff" op={0.07} n={3} />
        {HALL.map((w, i) => (
          <Cutout key={w.id} sprite={acts[i].sprite} p={[w.x, 0.05, -0.6]} h={2.0} cam={cam.pos} lit shadow={false} squash={acts[i].squash} tilt={acts[i].tilt} hop={acts[i].hop} />
        ))}
        <M g={boxG(5.2, 0.62, 0.7)} c="#3a2a22" tex="wood" p={[0, 0.31, 0.15]} />
        <M g={boxG(5.4, 0.08, 0.9)} c="#4a3426" tex="wood" p={[0, 0.66, 0.15]} />
        <DeskLamp p={[-2.2, 0.7, 0.2]} yaw={0.3} power={6} />
        <DeskLamp p={[2.2, 0.7, 0.2]} yaw={2.8} power={6} />
        <Stamp text="CONDEMNED" p={[0, 0.32, 0.52]} w={1.9} k={(u - 1.6) / 0.25} roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 02 // NEW YORK" />
        <LowerThird title="The world responds" slug="UNITED NATIONS  --  SECURITY COUNCIL" u={u} at={0.1} out={1.3} />
      </>
    ),
  };
};

// ------------------------------------------------------------------ C: the rivals
const L: V3 = [-1.3, 0, 0], R: V3 = [1.3, 0, 0];
const HL: V3 = [L[0], 1.5, 0], HR: V3 = [R[0], 1.5, 0];
const RIV_CAM: Key[][] = [
  // an arc from behind the American's side round to the front
  [
    { t: 0, pos: [-3.7, 1.55, 3.4], look: [-0.3, 1.25, 0], fov: 32, roll: 5 },
    { t: 1.6, pos: [-1.9, 1.2, 5.0], look: [0, 1.2, 0], fov: 31, roll: 2 },
    { t: 3.2, pos: [0.5, 0.95, 5.5], look: [0.1, 1.2, 0], fov: 30, roll: 0 },
  ],
  // low close-up, creeping in
  [
    { t: 3.2, pos: [-0.35, 0.7, 2.7], look: HL, fov: 29, roll: -6 },
    { t: 5.3, pos: [-0.75, 0.82, 2.25], look: HL, fov: 27, roll: -3 },
  ],
  // the mirror of it, then the camera cranes up and back to hold both
  [
    { t: 5.3, pos: [0.35, 0.7, 2.7], look: HR, fov: 29, roll: 6 },
    { t: 6.9, pos: [0.75, 0.82, 2.25], look: HR, fov: 27, roll: 3 },
    { t: 7.8, pos: [0.2, 2.5, 6.4], look: [0, 1.1, 0], fov: 30, roll: 0 },
  ],
];
const USA: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.45 },
  { t: 0.5, pose: "point", expr: "angry", yaw: 0.6, talk: true, wag: 10, lean: -0.06, head: 5, stomp: 0.025 },
  { t: 2.3, pose: "hips", expr: "angry", yaw: 0.5, talk: true, dur: 0.45 },
  { t: 3.45, pose: "idle", expr: "smug", yaw: 0.1, nod: true, dur: 0.8, head: -7 },
  { t: 7.0, pose: "hold", expr: "smug", yaw: 0.5, dur: 0.7, wag: 5 },
];
const USSR: Beat[] = [
  { t: -1, pose: "idle", expr: "angry", yaw: 0.45 },
  { t: 1.4, pose: "point", expr: "angry", yaw: 0.6, talk: true, wag: 10, lean: -0.06, head: 5, stomp: 0.025 },
  { t: 2.9, pose: "hips", expr: "angry", yaw: 0.4, talk: true, dur: 0.5 },
  { t: 5.75, pose: "idle", expr: "smug", yaw: 0.1, nod: true, dur: 0.8, head: -7 },
  { t: 7.15, pose: "hold", expr: "smug", yaw: 0.5, dur: 0.7, wag: 5 },
];
const ShotRivals = (u: number, t: number, reg: Reg) => {
  const A = perform(reg, "usa", USA, u, t, 5), B = perform(reg, "ussr", USSR, u, t + 1, 6);
  const cam = handheld(camAt(RIV_CAM, u), t, 0.005);
  // rack focus in the arc: from the American to the Soviet as he answers
  const focus: V3 = u < 3.2 ? mixV(HL, HR, ease((u - 1.3) / 0.5)) : u < 5.3 ? HL : u < 6.9 ? HR : mixV(HR, [0, 1.3, 0], ease((u - 6.9) / 0.9));
  return {
    cam,
    mood: NOIR,
    focus,
    blur: u < 3.2 ? 3.0 : 2.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 9)} c="#4a3a30" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(7, 6, 0.2)} c="#23407e" tex="plaster" p={[-3.5, 3, -1.8]} />
        <M g={boxG(7, 6, 0.2)} c="#8a2420" tex="plaster" p={[3.5, 3, -1.81]} />
        <M g={boxG(0.12, 6, 0.26)} c="#0c0a12" p={[0, 3, -1.75]} />
        <WallFlag tex={usaTex()} p={[-2.2, 2.9, -1.66]} roll={0.05} />
        <WallFlag tex={ussrTex()} p={[2.2, 2.9, -1.66]} roll={-0.05} />
        {/* one hard top light each, in their own colour temperature */}
        <pointLight position={[-1.6, 3.4, 1.2]} color="#9fb8ff" intensity={16} distance={7} decay={2} />
        <pointLight position={[1.6, 3.4, 1.2]} color="#ff9a70" intensity={16} distance={7} decay={2} />
        <Shafts from={[-1.5, 5, -0.7]} to={[-1.3, 0.1, -0.9]} w={2.2} color="#8fb0ff" op={0.09} n={3} />
        <Shafts from={[1.5, 5, -0.7]} to={[1.3, 0.1, -0.9]} w={2.2} color="#ff9a70" op={0.09} n={3} />
        <Cutout sprite={A.sprite} p={L} h={1.9} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={R} h={1.9} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 03 // COLD WAR" />
        <LowerThird title="Old rivals agree" slug="WASHINGTON  +  MOSCOW" u={u} at={0.4} out={3.0} />
        <LowerThird title="United States" slug="CONDEMNS THE INVASION" u={u} at={3.45} out={5.05} />
        <LowerThird title="Soviet Union" slug="CONDEMNS IT TOO" u={u} at={5.55} out={6.8} />
      </>
    ),
  };
};

export const GulfDarkFilm: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS[1] ? 0 : s < CUTS[2] ? 1 : 2;
  const u = s - CUTS[i];
  const t = 1.2 + s;
  // this frame's drawings and scene (a pure function of the frame number)
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotMap(u, t, reg) : i === 1 ? ShotHall(u, t, reg) : ShotRivals(u, t, reg);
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
      {audio ? <Audio src={staticFile("vo82.mp3")} /> : null}
    </AbsoluteFill>
  );
};

// =====================================================================================================
// Part 2 (16.07 s - 35.7 s). Maps only where geography is the point; the rest is played by the characters.
//   E 16.07-20.37  "Over the next five months, Iraq faced diplomatic pressure,"    the study: envoys press, he will not look
//   F 20.37-22.57  "economic sanctions,"                                           satellite map: Iraq sealed in a ring
//   G 22.57-26.20  "and a major military buildup on its border ..."                satellite map: the Saudi border
//   H 26.20-35.70  "... at no point did Iraq or its leaders make any attempt to back down ..."   the study at night, alone
const PH: V3 = [0.75, 0.86, 0.2];
/** the leader's study at night: moonlit window, banker's lamp, flag in shadow, a phone that keeps ringing */
const Study: React.FC<{ u: number; ring: number }> = ({ u, ring }) => (
  <>
    <M g={boxG(12, 0.1, 8)} c="#6a4a34" tex="planks" p={[0, -0.05, 0]} />
    <M g={boxG(12, 5, 0.2)} c="#8a7a62" tex="plaster" p={[0, 2.5, -1.6]} />
    <M g={boxG(0.2, 5, 8)} c="#7a6c58" tex="plaster" p={[3.3, 2.5, 0]} />
    <M g={boxG(0.2, 5, 8)} c="#6a5c4c" tex="plaster" p={[-3.9, 2.5, 0]} />
    <mesh position={[-0.2, 2.0, -1.48]} receiveShadow userData={{ outline: false }}>
      <planeGeometry args={[3.4, 2.25]} />
      <meshLambertMaterial map={flagTex()} />
    </mesh>
    <group position={[3.18, 2.1, -0.35]} rotation={[0, -Math.PI / 2, 0]}>
      <Window p={[0, 0, 0]} />
    </group>
    <pointLight position={[2.6, 2.2, -0.35]} color="#6f8cff" intensity={5} distance={7} decay={2} />
    <Shafts from={[3.1, 2.4, -0.6]} to={[0.6, 0.0, -1.2]} w={1.5} op={0.16} n={3} />
    <Desk p={[0, 0, 0.1]} s={1.1} />
    {/* unanswered paperwork */}
    {[[-0.2, 0.12, 0.2], [0.12, 0.3, -0.25], [-0.42, 0.34, 0.5]].map(([x, z, r], i) => (
      <M key={i} g={boxG(0.3, 0.012, 0.4)} c="#efe6cf" p={[x, 0.868 + i * 0.013, z]} r={[0, r, 0]} />
    ))}
    <group position={PH} rotation={[0, -0.3, ring * 0.07 * Math.sin(u * 38)]}>
      <Phone p={[0, ring * 0.012 * Math.abs(Math.sin(u * 19)), 0]} s={1.2} />
    </group>
    <pointLight position={[PH[0], PH[1] + 0.35, PH[2] + 0.1]} color="#ff3524" intensity={ring * (1.2 + 1.2 * Math.sin(u * Math.PI * 4))} distance={2.4} decay={2} />
    <DeskLamp p={[-0.72, 0.86, 0.05]} yaw={0.4} power={7} />
  </>
);
const LP2: V3 = [0, 0.12, -0.7];
const HEAD2: V3 = [0, 1.75, -0.7];
const rings = (u: number, on: [number, number][]) => on.reduce((a, [s, e]) => Math.max(a, cl((u - s) * 8) * cl((e - u) * 8)), 0);

// E: diplomatic pressure -------------------------------------------------------------------------------
const PRESS_CAM: Key[][] = [
  // wide, drifting in: two envoys lean on the desk from either side
  [
    { t: 0, pos: [-0.9, 1.05, 5.6], look: [0, 1.3, -0.5], fov: 30, roll: 3 },
    { t: 2.25, pos: [-0.3, 1.0, 4.9], look: [0, 1.32, -0.5], fov: 29, roll: 1 },
  ],
  // past an envoy's shoulder, low, onto the man who will not look at them
  [
    { t: 2.25, pos: [1.5, 0.95, 2.6], look: [-0.1, 1.6, -0.7], fov: 30, roll: -6 },
    { t: 4.3, pos: [1.15, 1.0, 2.2], look: [-0.05, 1.65, -0.7], fov: 28, roll: -3 },
  ],
];
const PRESS_LEADER: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: 0 },
  { t: 0.7, pose: "idle", expr: "bored", yaw: -0.7, head: -4, dur: 0.7 },
  { t: 1.6, pose: "hips", expr: "suspicious", yaw: 0.7, head: 4, dur: 0.7 },
  { t: 2.9, pose: "idle", expr: "smug", yaw: 0.25, head: -6, dur: 0.8 },
];
const ENVOY_L: Beat[] = [
  { t: -1, pose: "hold", expr: "angry", yaw: 0.5 },
  { t: 0.25, pose: "point", expr: "angry", yaw: 0.6, talk: true, wag: 10, lean: -0.08, head: 5 },
  { t: 2.0, pose: "spread", expr: "shocked", yaw: 0.5, dur: 0.6 },
  { t: 3.2, pose: "facepalm", expr: "weary", yaw: 0.2, pitch: 0.5, head: 6, dur: 0.7 },
];
const ENVOY_R: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.5 },
  { t: 0.9, pose: "hold", expr: "angry", yaw: 0.6, talk: true, wag: 9, lean: -0.07, head: 5 },
  { t: 2.6, pose: "point", expr: "angry", yaw: 0.6, talk: true, wag: 11, stomp: 0.03 },
];
const ShotPress = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(PRESS_CAM, u), t, 0.005);
  const A = perform(reg, "leader", PRESS_LEADER, u, t, 1);
  const B = perform(reg, "d1", ENVOY_L, u, t + 1, 3), C = perform(reg, "d3", ENVOY_R, u, t + 2, 4);
  return {
    cam,
    mood: NOIR,
    focus: u < 2.25 ? ([0, 1.4, -0.4] as V3) : HEAD2,
    blur: u < 2.25 ? 1.4 : 2.6,
    scene: (
      <>
        <Study u={u} ring={rings(u, [[0.4, 1.5], [2.4, 3.6]])} />
        <Cutout sprite={A.sprite} p={LP2} h={2.3} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <Cutout sprite={B.sprite} p={[-1.85, 0, 0.55]} h={1.9} cam={cam.pos} lit squash={B.squash} tilt={B.tilt} hop={B.hop} />
        <Cutout sprite={C.sprite} p={[1.9, 0, 0.75]} h={1.9} cam={cam.pos} lit flip squash={C.squash} tilt={-C.tilt} hop={C.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 04 // BAGHDAD" />
        <LowerThird title="Five months of pressure" slug="DIPLOMACY  --  AUG 1990 TO JAN 1991" u={u} at={0.2} out={3.9} />
      </>
    ),
  };
};

// H: no step back --------------------------------------------------------------------------------------
const DEFY_CAM: Key[][] = [
  // along the desk at phone height: the phone rings in the foreground, then focus pulls to him
  [
    { t: 0, pos: [2.75, 1.02, 2.1], look: [0.45, 1.42, -0.2], fov: 32, roll: 4 },
    { t: 3.2, pos: [2.1, 1.08, 2.7], look: [0.2, 1.5, -0.4], fov: 31, roll: 2 },
  ],
  // low and close: a slow shake of the head
  [
    { t: 3.2, pos: [-0.55, 0.9, 2.3], look: HEAD2, fov: 29, roll: -6 },
    { t: 6.4, pos: [-0.3, 0.98, 1.85], look: [0, 1.8, -0.7], fov: 27, roll: -3 },
  ],
  // the camera cranes up and away and leaves him alone in the lamp light
  [
    { t: 6.4, pos: [0.3, 1.5, 3.4], look: [0, 1.35, -0.5], fov: 30, roll: 2 },
    { t: 9.5, pos: [0.9, 3.5, 6.2], look: [0, 1.0, -0.4], fov: 30, roll: 0 },
  ],
];
const DEFY: Beat[] = [
  { t: -1, pose: "idle", expr: "bored", yaw: -0.3 },
  { t: 1.5, pose: "idle", expr: "suspicious", yaw: 0.75, head: 5, dur: 0.8 }, // a glance at the phone
  { t: 2.6, pose: "hips", expr: "bored", yaw: 0.1, dur: 0.7 },
  { t: 3.5, pose: "hips", expr: "smug", yaw: -0.6, head: -4, dur: 0.6 }, // the head shake
  { t: 4.15, pose: "hips", expr: "smug", yaw: 0.6, head: 4, dur: 0.6 },
  { t: 4.8, pose: "hips", expr: "smug", yaw: -0.5, head: -3, dur: 0.6 },
  { t: 5.45, pose: "idle", expr: "smug", yaw: 0, head: -6, dur: 0.7 },
  { t: 6.9, pose: "spread", expr: "angry", yaw: 0.2, talk: true, lean: 0.04, dur: 0.7 }, // waves it all away
  { t: 8.2, pose: "hips", expr: "smug", yaw: 0, head: -5, dur: 0.8 },
];
const ShotDefy = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(DEFY_CAM, u), t, 0.005);
  const A = perform(reg, "leader", DEFY, u, t, 1);
  const focus: V3 = u < 3.2 ? mixV([PH[0], PH[1] + 0.1, PH[2]], HEAD2, ease((u - 1.5) / 0.6)) : u < 6.4 ? HEAD2 : [0, 1.4, -0.6];
  return {
    cam,
    mood: NOIR,
    focus,
    blur: u < 3.2 ? 3.0 : u < 6.4 ? 2.4 : 1.2,
    scene: (
      <>
        <Study u={u} ring={rings(u, [[0.1, 1.3], [1.9, 3.1], [4.0, 5.2], [6.5, 7.2]])} />
        <Cutout sprite={A.sprite} p={LP2} h={2.3} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 07 // BAGHDAD" />
        <LowerThird title="At no point" slug="DID IRAQ MOVE TO BACK DOWN" u={u} at={1.7} out={5.9} />
        <LowerThird title="No retreat" slug="KUWAIT STAYS OCCUPIED  --  JAN 1991" u={u} at={6.8} out={9.3} />
      </>
    ),
  };
};

export const PART2_FRAMES = Math.round(CUTS2[4] * FPS) - MAP_START;
export const GulfPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const sheets = useSheets([GULF, WORLD]);
  const f = useCurrentFrame();
  const s = CUTS2[0] + f / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : s < CUTS2[3] ? 2 : 3;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotPress(u, t, reg) : i === 3 ? ShotDefy(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !sheets) return <AbsoluteFill style={{ background: "#000" }} />;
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
        <MapFrame sh={i === 1 ? shotB(u, s) : shotC(u, s)} id={i} />
      )}
      <Bars />
      {audio ? <Audio src={staticFile("vo82.mp3")} startFrom={MAP_START} /> : null}
    </AbsoluteFill>
  );
};
// =====================================================================================================
// Part 3 (35.7 s - 54.9 s)
//   I 35.70-39.42  "which raises the obvious question: why not?"                     a bare stage, one light, a shrug
//   J 39.42-43.40  title: "Why didn't Iraq back down in the face of all of this?"    title card over dark terrain
//   K 43.40-48.20  "So in mid-1990, Iraq-Kuwait relations were terrible."            the war room: leader against emir
//   L 48.20-50.30  "Due to its previous war with Iran,"                              satellite map: the Iran border
//   M 50.30-54.90  "Iraq was heavily in debt, much of which was owed to Kuwait."     the study: bills pile up, the emir collects
const CUTS3 = [35.7, 39.42, 43.4, 48.2, 50.3, 54.9];
const CAST3 = { emirBill: { ...C2.emir, prop: "paper" } } as Record<string, Record<string, unknown>>;
Object.assign(CAST, CAST3);

/** a big glowing character standing in the scene (the question mark) */
const Glyph: React.FC<{ ch: string; p: V3; h: number; k: number; rot?: number; color?: string }> = ({ ch, p, h, k, rot = 0, color = "#f2c23a" }) =>
  k <= 0 ? null : (
    <mesh position={p} rotation={[0, 0, rot]} scale={Math.max(0.001, k)} userData={{ outline: false }}>
      <planeGeometry args={[h * 0.75, h]} />
      <meshBasicMaterial
        map={canvasTex(`glyph${ch}${color}`, 384, 512, (g, w, hh) => {
          g.font = `700 470px Georgia, "Times New Roman", serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.lineWidth = 22;
          g.lineJoin = "round";
          g.strokeStyle = "#14080c";
          g.strokeText(ch, w / 2, hh / 2 + 16);
          g.fillStyle = color;
          g.fillText(ch, w / 2, hh / 2 + 16);
        })}
        transparent
        alphaTest={0.3}
        toneMapped={false}
      />
    </mesh>
  );
const pop = (x: number) => {
  const q = cl(x);
  return q <= 0 ? 0 : 1 - Math.exp(-6 * q) * Math.cos(9 * q);
};

// I: the obvious question ------------------------------------------------------------------------------
const Q_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.6, 0.7, 5.4], look: [0.3, 1.3, 0], fov: 30, roll: 5 },
    { t: 2.5, pos: [-0.4, 0.75, 4.7], look: [0.35, 1.35, 0], fov: 29, roll: 2 },
  ],
  // "why not?": straight in on his face, tilted
  [
    { t: 2.5, pos: [0.45, 1.0, 3.0], look: [-0.25, 1.5, 0], fov: 28, roll: -7 },
    { t: 3.72, pos: [0.3, 1.05, 2.6], look: [-0.25, 1.52, 0], fov: 27, roll: -4 },
  ],
];
const Q_LEADER: Beat[] = [
  { t: -1, pose: "hips", expr: "smug", yaw: 0.2 },
  { t: 0.45, pose: "spread", expr: "smug", yaw: 0, head: -7, dur: 0.8 }, // the shrug
  { t: 2.3, pose: "idle", expr: "suspicious", yaw: 0.3, head: 6, dur: 0.6 },
];
const ShotQuestion = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(Q_CAM, u), t, 0.005);
  const A = perform(reg, "leader", Q_LEADER, u, t, 1);
  const qk = pop((u - 0.7) / 0.9);
  return {
    cam,
    mood: NOIR,
    focus: [-0.3, 1.4, 0] as V3,
    blur: u < 2.5 ? 1.6 : 2.6,
    scene: (
      <>
        <M g={boxG(16, 0.1, 12)} c="#3a2a30" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(16, 7, 0.2)} c="#4a1c20" tex="plaster" p={[0, 3.5, -2.4]} />
        <pointLight position={[-0.2, 3.6, 1.4]} color="#ffd9a8" intensity={22} distance={8} decay={2} castShadow />
        <Shafts from={[-0.3, 5.2, -0.8]} to={[-0.3, 0.1, -1.0]} w={2.6} color="#ffcf96" op={0.1} n={3} />
        <pointLight position={[1.5, 1.8, -0.6]} color="#f2c23a" intensity={qk * 5} distance={4} decay={2} />
        <Glyph ch="?" p={[1.5, 1.55 + 0.06 * Math.sin(u * 2.2), -1.0]} h={2.3} k={qk} rot={-0.12 + 0.05 * Math.sin(u * 1.6)} />
        <Cutout sprite={A.sprite} p={[-0.3, 0, 0]} h={2.0} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 07 // BAGHDAD" />
        <LowerThird title="The obvious question" slug="WHY NOT?" u={u} at={0.3} out={3.5} />
      </>
    ),
  };
};

// K: relations were terrible ---------------------------------------------------------------------------
const KL: V3 = world(42.2, 31.0, 0.05), KE: V3 = world(49.4, 28.4, 0.05);
const FEUD_CAM: Key[][] = [
  // low two-shot across the table, sliding sideways
  [
    { t: 0, pos: [-0.2, 0.42, 5.4], look: [0.95, 0.85, 0.6], fov: 32, roll: -4 },
    { t: 1.7, pos: [1.1, 0.46, 5.2], look: [0.95, 0.85, 0.6], fov: 31, roll: -1 },
  ],
  // past the emir onto the leader
  [
    { t: 1.7, pos: [1.5, 0.95, 2.7], look: [KL[0], 1.05, KL[2]], fov: 30, roll: 6 },
    { t: 3.2, pos: [1.2, 1.0, 2.3], look: [KL[0], 1.08, KL[2]], fov: 28, roll: 3 },
  ],
  // and the reverse onto the emir
  [
    { t: 3.2, pos: [0.3, 0.95, 3.2], look: [KE[0], 1.05, KE[2]], fov: 30, roll: -6 },
    { t: 4.8, pos: [0.6, 1.0, 2.9], look: [KE[0], 1.08, KE[2]], fov: 28, roll: -3 },
  ],
];
const FEUD_L: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.6 },
  { t: 0.35, pose: "point", expr: "angry", yaw: 0.7, talk: true, wag: 10, lean: -0.08, head: 5, stomp: 0.03 },
  { t: 2.4, pose: "hold", expr: "angry", yaw: 0.6, talk: true, wag: 9, dur: 0.6 },
  { t: 3.6, pose: "hips", expr: "angry", yaw: 0.6, dur: 0.5 },
];
const FEUD_E: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.6 },
  { t: 0.9, pose: "spread", expr: "shocked", yaw: 0.6, dur: 0.6 },
  { t: 1.9, pose: "point", expr: "angry", yaw: 0.7, talk: true, wag: 10, lean: -0.07, stomp: 0.03 },
  { t: 3.9, pose: "hold", expr: "angry", yaw: 0.6, talk: true, wag: 9, dur: 0.6 },
];
const ShotFeud = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(FEUD_CAM, u), t, 0.006);
  const A = perform(reg, "leader", FEUD_L, u, t, 1), B = perform(reg, "emir", FEUD_E, u, t + 1, 7);
  const kw = world(47.7, 29.3);
  const focus: V3 = u < 1.7 ? [0.8, 0.8, 0.6] : u < 3.2 ? [KL[0], 1.0, KL[2]] : [KE[0], 1.0, KE[2]];
  return {
    cam,
    mood: WAR,
    focus,
    blur: u < 1.7 ? 1.4 : 2.4,
    scene: (
      <>
        <M g={boxG(MW + 2.4, 0.3, 10)} c="#3a2a22" tex="wood" p={[0, -0.17, 0]} />
        <M g={boxG(40, 0.1, 40)} c="#14101a" p={[0, -1.2, 0]} />
        <M g={boxG(40, 9, 0.3)} c="#4a3a2e" tex="plaster" p={[0, 3.3, -6.5]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ outline: false }}>
          <planeGeometry args={[MW, 7.68]} />
          <meshLambertMaterial map={mapTexture()} />
        </mesh>
        <M g={slab("iraq", 0.05)} c="#ea5f5b" />
        <M g={slab("kuwait", 0.07)} c="#8fd060" />
        <Flag p={world(44.4, 33.3, 0.05)} t={t} />
        <M g={cylG(0.012, 0.012, 6, 8)} c="#1a1620" p={[0.9, 5.7, 0.4]} />
        <M g={cylG(0.1, 0.42, 0.28, 24, true)} c="#2a2a30" p={[0.9, 2.65, 0.4]} side={THREE.DoubleSide} />
        <mesh geometry={sphG(0.09, 14)} material={coreMat("#ffd89a", 2.0)} position={[0.9, 2.55, 0.4]} userData={{ outline: false }} />
        <pointLight position={[0.9, 2.3, 0.4]} color="#ffb060" intensity={8} distance={7} decay={2} castShadow />
        <Shafts from={[0.9, 2.55, 0.4]} to={[0.9, 0.05, 0.4]} w={3.2} color="#ffb060" op={0.1} n={3} />
        <pointLight position={[kw[0], 0.4, kw[2] + 0.2]} color="#ff3020" intensity={0.5 + 0.5 * Math.sin(u * 5)} distance={2.6} decay={2} />
        <pointLight position={[KL[0] + 0.9, 1.5, KL[2] + 1.6]} color="#ffc890" intensity={4} distance={4} decay={2} />
        <pointLight position={[KE[0] - 0.6, 1.5, KE[2] + 1.6]} color="#9fb4ff" intensity={4} distance={4} decay={2} />
        <Cutout sprite={A.sprite} p={KL} h={1.5} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={KE} h={1.5} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 09 // MID-1990" />
        <LowerThird title="Relations collapse" slug="IRAQ  vs  KUWAIT  --  MID-1990" u={u} at={0.2} out={4.4} />
      </>
    ),
  };
};

// M: heavily in debt -----------------------------------------------------------------------------------
const DEBT_CAM: Key[][] = [
  // looking down across the desk as the bills stack up
  [
    { t: 0, pos: [-2.5, 2.35, 3.7], look: [-0.1, 1.5, -0.3], fov: 32, roll: 5 },
    { t: 2.24, pos: [-2.0, 2.15, 3.2], look: [-0.05, 1.5, -0.35], fov: 30, roll: 2 },
  ],
  // wide and low: the creditor walks in
  [
    { t: 2.24, pos: [0.2, 0.95, 5.9], look: [0.75, 1.3, -0.3], fov: 30, roll: -3 },
    { t: 4.6, pos: [0.7, 1.0, 5.3], look: [0.8, 1.32, -0.3], fov: 29, roll: -1 },
  ],
];
const DEBT_L: Beat[] = [
  { t: -1, pose: "idle", expr: "weary", yaw: -0.4, pitch: 0.4 },
  { t: 0.7, pose: "facepalm", expr: "weary", yaw: -0.3, pitch: 0.6, head: -5, dur: 0.8 },
  { t: 2.5, pose: "spread", expr: "shocked", yaw: 0.7, dur: 0.6 },
  { t: 3.6, pose: "hips", expr: "angry", yaw: 0.6, head: 4, dur: 0.6 },
];
const DEBT_E: Beat[] = [
  { t: -1, pose: "hold", expr: "smug", yaw: 0.5 },
  { t: 2.9, pose: "hold", expr: "smug", yaw: 0.6, wag: 8, head: -5, dur: 0.5 },
];
const ShotDebt = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(DEBT_CAM, u), t, 0.005);
  const A = perform(reg, "leader", DEBT_L, u, t, 1), B = perform(reg, "emirBill", DEBT_E, u, t + 1, 7);
  const n = Math.floor(ease(u / 2.1) * 14);
  const walk = ease((u - 2.24) / 0.7);
  const ex = mix(3.9, 1.85, walk);
  const step = walk > 0 && walk < 1 ? 0.05 * Math.abs(Math.sin((u - 2.24) * Math.PI * 4.2)) : 0;
  return {
    cam,
    mood: NOIR,
    focus: u < 2.24 ? ([-0.4, 1.0, 0.3] as V3) : ([0.6, 1.4, -0.2] as V3),
    blur: u < 2.24 ? 2.2 : 1.3,
    scene: (
      <>
        <Study u={u} ring={0} />
        {/* the bills: each one drops onto the pile and settles */}
        {Array.from({ length: n }, (_, i) => {
          const born = (i / 14) * 2.1 * 0.9;
          const drop = Math.max(0, 1 - (u - born) / 0.18);
          return <M key={i} g={boxG(0.34, 0.026, 0.2)} c={i % 4 === 3 ? "#d8473c" : "#efe6cf"} p={[-0.38 + 0.02 * Math.sin(i * 2.4), 0.9 + i * 0.027 + drop * drop * 0.5, 0.42 + 0.02 * Math.cos(i * 1.7)]} r={[0, 0.25 * Math.sin(i * 1.3), 0]} />;
        })}
        <Cutout sprite={A.sprite} p={LP2} h={2.3} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <pointLight position={[ex - 0.5, 1.9, 2.2]} color="#ffd2a0" intensity={u > 2.2 ? 9 : 0} distance={4.5} decay={2} />
        {u > 2.2 ? <Cutout sprite={B.sprite} p={[ex, 0, 0.7]} h={1.9} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop + step} /> : null}
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 10 // THE DEBT" />
        <LowerThird title="Heavily in debt" slug="MUCH OF IT OWED TO KUWAIT" u={u} at={0.25} out={4.3} />
      </>
    ),
  };
};

export const PART3_START = Math.round(CUTS3[0] * FPS);
export const PART3_FRAMES = Math.round(CUTS3[5] * FPS) - PART3_START;
export const GulfPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const sheets = useSheets([GULF, WORLD]);
  const f = useCurrentFrame();
  const s = CUTS3[0] + f / FPS;
  let i = 0;
  while (i < 4 && s >= CUTS3[i + 1]) i++;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotQuestion(u, t, reg) : i === 2 ? ShotFeud(u, t, reg) : i === 4 ? ShotDebt(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !sheets) return <AbsoluteFill style={{ background: "#000" }} />;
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
        <MapFrame sh={i === 1 ? shotTitle(u, s) : shotIran(u, s)} id={i} />
      )}
      <Bars />
      {audio ? <Audio src={staticFile("vo82.mp3")} startFrom={PART3_START} /> : null}
    </AbsoluteFill>
  );
};
// =====================================================================================================
// Part 4 (54.9 s - 78.55 s)
//   N 54.90-61.84  "...the price of oil was very low at this time, which was bad for the Iraqi economy."   a wall chart falls
//   O 61.84-65.55  "And furthermore, the Iraqi government accused the Kuwaitis"                           the war room: the accusation
//   P 65.55-68.65  "of stealing oil from right underneath it."                                            satellite map: the border field
//   Q 68.65-75.26  "As such, Saddam Hussein, Iraq's leader, gave the order on August 2nd to invade,"       the study: the order
//   R 75.26-78.55  "and Kuwait was conquered in no time at all."                                          satellite map: Kuwait falls
const CUTS4 = [54.9, 61.84, 65.55, 68.65, 75.26, 78.55];

// N: the oil price ------------------------------------------------------------------------------------
const BC: V3 = [1.45, 1.95, -2.22]; // chart board centre
const BW = 3.0, BH = 1.9;
const CHART: [number, number][] = [[0, 0.84], [0.1, 0.9], [0.2, 0.78], [0.3, 0.83], [0.42, 0.6], [0.52, 0.66], [0.64, 0.42], [0.74, 0.46], [0.86, 0.22], [1, 0.07]];
const cpt = (i: number): [number, number] => [BC[0] + (CHART[i][0] - 0.5) * (BW - 0.5), BC[1] + (CHART[i][1] - 0.5) * (BH - 0.55) - 0.1];
const Bar3: React.FC<{ a: [number, number]; b: [number, number]; k: number; z: number; th?: number; color?: string }> = ({ a, b, k, z, th = 0.075, color = "#b3141a" }) => {
  if (k <= 0) return null;
  const q = Math.min(1, k);
  const ex = a[0] + (b[0] - a[0]) * q, ey = a[1] + (b[1] - a[1]) * q;
  const len = Math.hypot(ex - a[0], ey - a[1]);
  return (
    <mesh position={[(a[0] + ex) / 2, (a[1] + ey) / 2, z]} rotation={[0, 0, Math.atan2(ey - a[1], ex - a[0])]} scale={[Math.max(0.001, len), th, 0.02]} userData={{ outline: false }}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
};
const OIL_CAM: Key[][] = [
  [
    { t: 0, pos: [-1.4, 1.0, 5.9], look: [0.35, 1.5, -1], fov: 32, roll: 4 },
    { t: 4.39, pos: [-0.2, 1.1, 5.0], look: [0.5, 1.5, -1], fov: 31, roll: 1 },
  ],
  // "bad for the Iraqi economy": low on him, the chart out of focus behind
  [
    { t: 4.39, pos: [-0.1, 0.85, 2.7], look: [-1.0, 1.45, -0.4], fov: 30, roll: -7 },
    { t: 6.94, pos: [-0.3, 0.9, 2.35], look: [-1.0, 1.48, -0.4], fov: 29, roll: -4 },
  ],
];
const OIL_L: Beat[] = [
  { t: -1, pose: "hips", expr: "neutral", yaw: 0.5 },
  { t: 0.5, pose: "point", expr: "suspicious", yaw: 0.7, head: 4, dur: 0.6 },
  { t: 2.5, pose: "spread", expr: "shocked", yaw: 0.7, dur: 0.6 },
  { t: 4.5, pose: "facepalm", expr: "weary", yaw: 0.2, pitch: 0.5, head: -6, dur: 0.9 },
];
const ShotOilPrice = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(OIL_CAM, u), t, 0.005);
  const A = perform(reg, "leader", OIL_L, u, t, 1);
  const g = ease((u - 1.3) / 3.0) * (CHART.length - 1);
  const gi = Math.min(CHART.length - 2, Math.floor(g));
  const a = cpt(gi), b = cpt(gi + 1), q = Math.min(1, g - gi);
  const tip: V3 = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, BC[2] + 0.09];
  return {
    cam,
    mood: NOIR,
    focus: u < 4.39 ? ([0.4, 1.5, -1.2] as V3) : ([-1.0, 1.45, -0.4] as V3),
    blur: u < 4.39 ? 1.2 : 2.6,
    scene: (
      <>
        <M g={boxG(16, 0.1, 12)} c="#3a2a30" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(16, 7, 0.2)} c="#3d2a2e" tex="plaster" p={[0, 3.5, -2.4]} />
        <pointLight position={[-0.8, 3.6, 1.6]} color="#ffd9a8" intensity={20} distance={8} decay={2} castShadow />
        <pointLight position={[1.5, 2.9, 0.2]} color="#ffe6c0" intensity={9} distance={6} decay={2} />
        <Shafts from={[1.5, 5.2, -1.2]} to={[1.5, 0.1, -1.4]} w={3.4} color="#ffcf96" op={0.07} n={3} />
        {/* the chart board */}
        <M g={boxG(BW + 0.16, BH + 0.16, 0.06)} c="#2a1c16" p={[BC[0], BC[1], BC[2] - 0.02]} />
        <M g={boxG(BW, BH, 0.06)} c="#eadfc4" p={[BC[0], BC[1], BC[2] + 0.01]} />
        <mesh position={[BC[0], BC[1] + BH / 2 - 0.2, BC[2] + 0.05]} userData={{ outline: false }}>
          <planeGeometry args={[BW - 0.3, 0.26]} />
          <meshBasicMaterial
            map={canvasTex("oilhead", 1024, 96, (c, w, h) => {
              c.fillStyle = "#eadfc4";
              c.fillRect(0, 0, w, h);
              c.fillStyle = "#2a1c16";
              c.font = `700 58px "Courier New", Courier, monospace`;
              c.textBaseline = "middle";
              c.fillText("OIL PRICE  //  $ PER BARREL", 8, h / 2 + 4);
            })}
            toneMapped={false}
          />
        </mesh>
        {[0.2, 0.4, 0.6, 0.8].map((y, i) => (
          <Bar3 key={i} a={[BC[0] - BW / 2 + 0.2, BC[1] - BH / 2 + 0.12 + y * (BH - 0.55)]} b={[BC[0] + BW / 2 - 0.2, BC[1] - BH / 2 + 0.12 + y * (BH - 0.55)]} k={1} z={BC[2] + 0.045} th={0.008} color="#b9ab8c" />
        ))}
        {CHART.slice(0, -1).map((_, i) => (
          <Bar3 key={i} a={cpt(i)} b={cpt(i + 1)} k={g - i} z={BC[2] + 0.06} />
        ))}
        {g > 0 ? (
          <mesh position={tip} userData={{ outline: false }}>
            <circleGeometry args={[0.07, 20]} />
            <meshBasicMaterial color="#d5302a" toneMapped={false} />
          </mesh>
        ) : null}
        {/* barrels */}
        {([[3.5, -1.3, 0], [4.25, -1.0, 0.4]] as [number, number, number][]).map(([x, z, ry], i) => (
          <group key={i} position={[x, 0, z]} rotation={[0, ry, 0]}>
            <M g={cylG(0.33, 0.33, 0.95, 20)} c="#24364a" p={[0, 0.475, 0]} />
            <M g={cylG(0.345, 0.345, 0.05, 20)} c="#3c5672" p={[0, 0.3, 0]} />
            <M g={cylG(0.345, 0.345, 0.05, 20)} c="#3c5672" p={[0, 0.66, 0]} />
            <M g={cylG(0.3, 0.3, 0.02, 20)} c="#16222e" p={[0, 0.955, 0]} />
          </group>
        ))}
        <Cutout sprite={A.sprite} p={[-1.0, 0, -0.4]} h={2.0} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 11 // OIL MARKET, 1990" />
        <LowerThird title="Oil prices slump" slug="BAD NEWS FOR IRAQ'S ECONOMY" u={u} at={1.5} out={6.5} />
      </>
    ),
  };
};

// O: the accusation -----------------------------------------------------------------------------------
const ACC_CAM: Key[][] = [
  // tight and low on the leader as he points
  [
    { t: 0, pos: [KL[0] + 1.8, 0.7, KL[2] + 2.9], look: [KL[0] + 0.2, 1.12, KL[2]], fov: 30, roll: 6 },
    { t: 1.11, pos: [KL[0] + 1.6, 0.75, KL[2] + 2.6], look: [KL[0] + 0.2, 1.14, KL[2]], fov: 29, roll: 4 },
  ],
  // high over the table: the accuser and the accused
  [
    { t: 1.11, pos: [0.3, 2.3, 5.3], look: [0.95, 0.75, 0.5], fov: 31, roll: -3 },
    { t: 3.71, pos: [0.9, 2.0, 4.8], look: [0.95, 0.8, 0.5], fov: 30, roll: -1 },
  ],
];
const ACC_L: Beat[] = [
  { t: -1, pose: "hips", expr: "angry", yaw: 0.6 },
  { t: 0.15, pose: "point", expr: "angry", yaw: 0.7, talk: true, wag: 11, lean: -0.1, head: 5, stomp: 0.03, dur: 0.5 },
  { t: 2.6, pose: "hold", expr: "angry", yaw: 0.6, talk: true, wag: 8, dur: 0.6 },
];
const ACC_E: Beat[] = [
  { t: -1, pose: "idle", expr: "neutral", yaw: 0.5 },
  { t: 1.3, pose: "spread", expr: "shocked", yaw: 0.6, hop: 0.05, dur: 0.5 },
  { t: 2.7, pose: "spread", expr: "smug", yaw: 0.5, head: -6, dur: 0.6 },
];
const ShotAccuse = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ACC_CAM, u), t, 0.006, [[0.3, 0.01]], u);
  const A = perform(reg, "leader", ACC_L, u, t, 1), B = perform(reg, "emir", ACC_E, u, t + 1, 7);
  const kw = world(47.7, 29.3);
  return {
    cam,
    mood: WAR,
    focus: u < 1.11 ? ([KL[0], 1.0, KL[2]] as V3) : ([0.95, 0.8, 0.5] as V3),
    blur: u < 1.11 ? 2.4 : 1.3,
    scene: (
      <>
        <M g={boxG(MW + 2.4, 0.3, 10)} c="#3a2a22" tex="wood" p={[0, -0.17, 0]} />
        <M g={boxG(40, 0.1, 40)} c="#14101a" p={[0, -1.2, 0]} />
        <M g={boxG(40, 9, 0.3)} c="#4a3a2e" tex="plaster" p={[0, 3.3, -6.5]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ outline: false }}>
          <planeGeometry args={[MW, 7.68]} />
          <meshLambertMaterial map={mapTexture()} />
        </mesh>
        <M g={slab("iraq", 0.05)} c="#ea5f5b" />
        <M g={slab("kuwait", 0.07)} c="#8fd060" />
        <Flag p={world(44.4, 33.3, 0.05)} t={t} />
        <M g={cylG(0.012, 0.012, 6, 8)} c="#1a1620" p={[0.9, 5.7, 0.4]} />
        <M g={cylG(0.1, 0.42, 0.28, 24, true)} c="#2a2a30" p={[0.9, 2.65, 0.4]} side={THREE.DoubleSide} />
        <mesh geometry={sphG(0.09, 14)} material={coreMat("#ffd89a", 2.0)} position={[0.9, 2.55, 0.4]} userData={{ outline: false }} />
        <pointLight position={[0.9, 2.3, 0.4]} color="#ffb060" intensity={8} distance={7} decay={2} castShadow />
        <Shafts from={[0.9, 2.55, 0.4]} to={[0.9, 0.05, 0.4]} w={3.2} color="#ffb060" op={0.1} n={3} />
        <pointLight position={[kw[0], 0.4, kw[2] + 0.2]} color="#ffb020" intensity={0.8 + 0.6 * Math.sin(u * 6)} distance={2.6} decay={2} />
        <pointLight position={[KL[0] + 0.9, 1.5, KL[2] + 1.6]} color="#ffc890" intensity={4} distance={4} decay={2} />
        <pointLight position={[KE[0] - 0.6, 1.5, KE[2] + 1.6]} color="#9fb4ff" intensity={4} distance={4} decay={2} />
        <Cutout sprite={A.sprite} p={KL} h={1.5} cam={cam.pos} lit squash={A.squash} tilt={A.tilt} hop={A.hop} />
        <Cutout sprite={B.sprite} p={KE} h={1.5} cam={cam.pos} lit flip squash={B.squash} tilt={-B.tilt} hop={B.hop} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 12 // THE ACCUSATION" />
        <LowerThird title="The accusation" slug="BAGHDAD BLAMES KUWAIT" u={u} at={1.2} out={3.4} />
      </>
    ),
  };
};

// Q: the order ----------------------------------------------------------------------------------------
const ORDER_CAM: Key[][] = [
  // slow push straight at him across the desk
  [
    { t: 0, pos: [-0.5, 1.25, 5.2], look: [0, 1.5, -0.6], fov: 31, roll: 2 },
    { t: 3.3, pos: [-0.2, 1.3, 3.9], look: [0, 1.55, -0.6], fov: 30, roll: 0 },
  ],
  // low from the side as he gives it
  [
    { t: 3.3, pos: [1.9, 0.75, 3.3], look: [0.15, 1.55, -0.5], fov: 30, roll: -6 },
    { t: 6.61, pos: [1.6, 0.8, 2.9], look: [0.15, 1.58, -0.5], fov: 29, roll: -3 },
  ],
];
const ORDER_L: Beat[] = [
  { t: -1, pose: "hold", expr: "suspicious", yaw: 0, pitch: 0.3 },
  { t: 0.9, pose: "hips", expr: "smug", yaw: 0.1, head: -4, dur: 0.7 },
  { t: 3.4, pose: "hips", expr: "angry", yaw: 0.5, dur: 0.5 },
  { t: 4.2, pose: "point", expr: "angry", yaw: 0.6, talk: true, wag: 10, lean: -0.08, stomp: 0.04, dur: 0.5 },
  { t: 5.9, pose: "hips", expr: "smug", yaw: 0.4, head: -5, dur: 0.6 },
];
const ShotOrder = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(ORDER_CAM, u), t, 0.005, [[5.42, 0.014]], u);
  const A = perform(reg, "leader", ORDER_L, u, t, 1);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.5, -0.6] as V3,
    blur: u < 3.3 ? 1.3 : 2.0,
    scene: (
      <>
        <Study u={u} ring={0} />
        <Cutout sprite={A.sprite} p={LP2} h={2.3} cam={cam.pos} shadow={false} lit squash={A.squash} tilt={A.tilt} />
        <pointLight position={[1.4, 1.9, 1.2]} color="#ff5040" intensity={u > 5.4 ? 6 : 0} distance={4} decay={2} />
        <Stamp text="INVADE" p={[-0.62, 1.68, 0.5]} w={0.9} k={(u - 5.42) / 0.22} yaw={0.45} roll={-0.1} />
      </>
    ),
    overlay: (
      <>
        <Slug text="ARCHIVE 13 // BAGHDAD" />
        <LowerThird title="Saddam Hussein" slug="LEADER OF IRAQ" u={u} at={0.9} out={3.2} />
        <LowerThird title="The order" slug="2 AUGUST 1990  --  INVADE KUWAIT" u={u} at={3.6} out={6.4} />
      </>
    ),
  };
};

export const PART4_START = Math.round(CUTS4[0] * FPS);
export const PART4_FRAMES = Math.round(CUTS4[5] * FPS) - PART4_START;
export const GulfPart4: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const sheets = useSheets([GULF, WORLD]);
  const f = useCurrentFrame();
  const s = CUTS4[0] + f / FPS;
  let i = 0;
  while (i < 4 && s >= CUTS4[i + 1]) i++;
  const u = s - CUTS4[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotOilPrice(u, t, reg) : i === 1 ? ShotAccuse(u, t, reg) : i === 3 ? ShotOrder(u, t, reg) : null;
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !sheets) return <AbsoluteFill style={{ background: "#000" }} />;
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
        <MapFrame sh={i === 2 ? shotOil(u, s) : shotConquest(u, s)} id={i} />
      )}
      <Bars />
      {audio ? <Audio src={staticFile("vo82.mp3")} startFrom={PART4_START} /> : null}
    </AbsoluteFill>
  );
};