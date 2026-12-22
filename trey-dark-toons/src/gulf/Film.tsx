// The film, part 1 (first 16.1 s): three shots in 3D, driven only by the frame number.
//   A 0.00-5.45  the map: tanks roll from Baghdad to Kuwait, Kuwait is annexed
//   B 5.45-8.30  the assembly hall condemns it
//   C 8.30-16.1  USA and USSR, for once on the same side (master, then a close-up each)
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Character3D, headOf } from "../inkbeat/char/Character3D";
import type { CharacterSpec } from "../inkbeat/char/Character3D";
import { CastLight } from "../inkbeat/core/castLight";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, cylG, sphG } from "../inkbeat/core/kit";
import { moodOf } from "../inkbeat/core/moods";
import { aim } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { Cam } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { Flag, LEADER, MW, Text, mapTexture, slab, world } from "./Look";
import { GroundArrow, Tank } from "./props";

export const FPS = 30;
export const PART1_FRAMES = Math.round(16.1 * FPS);
const CUTS = [0, 5.45, 8.3, 16.1];

const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};
const back = (x: number) => {
  const t = cl(x), c = 2.2;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixV = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const push = (p0: V3, p1: V3, l0: V3, l1: V3, fov: number, k: number): Cam => aim(mixV(p0, p1, k), mixV(l0, l1, k), fov, 0.5);

// ------------------------------------------------------------------ cast (one family: the leader's build)
const suit = (hair: "swoop" | "sides" | "crop", hairColor: string, top: string, accent: string, seed: number): CharacterSpec => ({
  height: LEADER.height,
  build: LEADER.build,
  look: { skin: "#f7f5f2", outfit: "jacket", colors: { top, inner: "#efe6d2", bottom: "#2c2a31", shoes: "#1c1a1f", accent }, hair, hairColor, ears: false, face: { nose: "none", blush: 0, brow: 1.3, eyeColor: "#33222b" }, seed },
});
const USA = suit("swoop", "#b9b3ad", "#243a66", "#c8322c", 5);
const USSR = suit("sides", "#8a8a90", "#4a4650", "#a82020", 8);
const DIPS = [suit("crop", "#3d2a22", "#2f4466", "#f2c23a", 11), suit("sides", "#9a9aa6", "#5a4a3c", "#c8b89a", 12), suit("swoop", "#a04e2c", "#3d5a4a", "#efe6d2", 13)];

// ------------------------------------------------------------------ painted signs and flags
const stampTex = (text: string) =>
  canvasTex(`fstamp${text}`, 1024, 300, (g, w, h) => {
    g.fillStyle = "#fbf6ea";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c2251f";
    g.fillStyle = "#c2251f";
    g.lineWidth = 26;
    g.strokeRect(22, 22, w - 44, h - 44);
    g.textAlign = "center";
    g.textBaseline = "middle";
    let fs = 190;
    g.font = `700 ${fs}px "Courier New", monospace`;
    while (g.measureText(text).width > w * 0.82 && fs > 20) g.font = `700 ${(fs -= 8)}px "Courier New", monospace`;
    g.fillText(text, w / 2, h / 2 + 8);
  });
/** a red rubber-stamp card that pops in (k 0..1) */
export const Stamp: React.FC<{ text: string; p: V3; w: number; k: number; yaw?: number; roll?: number }> = ({ text, p, w, k, yaw = 0, roll = -0.12 }) =>
  k <= 0 ? null : (
    <group position={p} rotation={[0, yaw, roll]} scale={0.001 + back(k)}>
      <mesh castShadow>
        <boxGeometry args={[w, w * 0.293, 0.03]} />
        <meshToonMaterial color="#fbf6ea" />
      </mesh>
      <mesh position={[0, 0, 0.018]} userData={{ outline: false }}>
        <planeGeometry args={[w, w * 0.293]} />
        <meshBasicMaterial map={stampTex(text)} toneMapped={false} />
      </mesh>
    </group>
  );
export const usaTex = () =>
  canvasTex("flagUSA", 760, 400, (g, w, h) => {
    for (let i = 0; i < 13; i++) {
      g.fillStyle = i % 2 ? "#fbfbf7" : "#c8322c";
      g.fillRect(0, (i * h) / 13, w, h / 13 + 1);
    }
    g.fillStyle = "#2a3f7a";
    g.fillRect(0, 0, w * 0.42, (h * 7) / 13);
    g.fillStyle = "#fbfbf7";
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
      g.beginPath();
      g.arc(34 + c * 62, 30 + r * 52, 11, 0, 7);
      g.fill();
    }
  });
export const ussrTex = () =>
  canvasTex("flagUSSR", 760, 400, (g, w, h) => {
    g.fillStyle = "#c8201c";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#f2c23a";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 26 : 62;
      g.lineTo(150 + Math.cos(a) * r, 120 + Math.sin(a) * r);
    }
    g.fill();
  });
export const WallFlag: React.FC<{ tex: THREE.Texture; p: V3; roll?: number }> = ({ tex, p, roll = 0 }) => (
  <group position={p} rotation={[0, 0, roll]}>
    <mesh castShadow>
      <boxGeometry args={[1.98, 1.06, 0.04]} />
      <meshToonMaterial color="#2a2630" />
    </mesh>
    <mesh position={[0, 0, 0.025]} userData={{ outline: false }}>
      <planeGeometry args={[1.9, 1.0]} />
      <meshToonMaterial map={tex} />
    </mesh>
  </group>
);

// ------------------------------------------------------------------ the year tag (2D graphic over the picture)
export const Tag: React.FC<{ text: string; k: number; top?: number }> = ({ text, k, top = 54 }) => (
  <div style={{ position: "absolute", top, right: 70 - (1 - ease(k)) * 520, transform: "skewX(-14deg)", background: "linear-gradient(#f6cf52,#d99a1e)", border: "9px solid #17130f", boxShadow: "8px 10px 0 rgba(0,0,0,.3)", padding: "6px 34px" }}>
    <div style={{ transform: "skewX(14deg)", font: "800 54px Poppins", color: "#17130f", letterSpacing: 1 }}>{text}</div>
  </div>
);

// ------------------------------------------------------------------ shots
const ShotMap = (u: number, t: number) => {
  const k = ease(u / 5.45);
  const cam = push([0.9, 3.6, 5.2], [1.1, 3.1, 4.6], [0.5, 0.5, -0.5], [0.75, 0.4, -0.25], 34, k);
  const lp = world(41.2, 31.6, 0.09);
  const head = headOf(lp, LEADER.height, LEADER.build);
  const roll = ease((u - 0.6) / 3.0);
  const taken = u > 3.9;
  const raise = ease(u / 0.7);
  const kw = world(47.7, 29.3);
  return {
    cam,
    mood: "day",
    exposure: -1.1,
    focus: mixV(head, [kw[0], 0.3, kw[2]], k),
    blur: 0.5,
    light: head,
    scene: (
      <>
        <M g={boxG(MW + 3, 0.3, 10.7)} c="#7a5236" tex="wood" p={[0, -0.17, 0]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ outline: false }}>
          <planeGeometry args={[MW, 7.68]} />
          <meshToonMaterial map={mapTexture()} />
        </mesh>
        <M g={slab("iraq", 0.09)} c="#ea5f5b" />
        <M g={slab("kuwait", 0.13)} c={taken ? "#ea5f5b" : "#9fd67c"} />
        <Text text="IRAQ" p={world(43.6, 33.4, 0.125)} w={1.9} flat fill="#6a4a4c" />
        <Text text="KUWAIT" p={world(50.0, 28.4, 0.45)} w={1.1} fill="#ffffff" stroke="#1b1a2a" yaw={-0.15} />
        <Flag p={world(44.4, 33.3, 0.09)} t={t} />
        {[0, 1, 2].map((i) => {
          const a = world(44.6 + i * 1.0, 31.6 - i * 0.75), b = world(45.9 + i * 1.0, 30.5 - i * 0.75);
          const p = mixV(a, b, roll);
          const onKw = i === 2 ? ease((roll - 0.35) / 0.3) : 0;
          return <Tank key={i} p={[p[0], 0.09 + 0.04 * onKw + (roll > 0 && roll < 1 ? Math.abs(Math.sin(u * 9 + i)) * 0.006 : 0), p[2]]} yaw={Math.atan2(-(b[2] - a[2]), b[0] - a[0])} s={0.36} />;
        })}
        <GroundArrow a={[world(45.6, 32.6)[0], world(45.6, 32.6)[2]]} b={[world(47.9, 30.2)[0], world(47.9, 30.2)[2]]} y={0.1} w={0.13} color="#a8141a" grow={ease((u - 0.3) / 2.2)} />
        <Stamp text="ANNEXED" p={[kw[0] + 0.1, 0.95, kw[2] - 0.1]} w={1.5} k={(u - 4.0) / 0.35} yaw={-0.2} />
        <Character3D
          {...LEADER}
          position={lp}
          yaw={0.5}
          t={t}
          face={{ eyes: taken ? "squint" : "open", mouth: taken ? "grin" : "flat", brows: taken ? "raised" : "angry" }}
          pose={{ armL: [10, 8], armR: [mix(10, 95, raise), 20], armRFwd: 30, headTilt: taken ? 6 : 0 }}
          faceCamera={cam.pos}
        />
      </>
    ),
    overlay: <Tag text="LATE 1990" k={(u - 0.2) / 0.5} />,
  };
};

const ShotHall = (u: number, t: number) => {
  const cam = push([0.3, 1.75, 5.6], [0.2, 1.7, 5.0], [0, 1.3, -0.3], [0, 1.3, -0.3], 34, ease(u / 2.85));
  const xs = [-1.45, 0, 1.45];
  return {
    cam,
    mood: "day",
    exposure: -0.9,
    focus: [0, 1.4, -0.55] as V3,
    blur: 0.6,
    light: headOf([0, 0, -0.55], LEADER.height, LEADER.build),
    scene: (
      <>
        <M g={boxG(14, 0.1, 9)} c="#8fa0b8" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 5, 0.2)} c="#3f5f9a" tex="plaster" p={[0, 2.5, -2.4]} />
        {[-4.2, -2.1, 2.1, 4.2].map((x) => (
          <M key={x} g={cylG(0.22, 0.24, 5, 20)} c="#e9e4d8" p={[x, 2.5, -2.0]} />
        ))}
        <M g={sphG(0.85, 28)} c="#7fb0e0" p={[0, 3.1, -2.25]} s={[1, 1, 0.12]} />
        <M g={boxG(5.0, 0.6, 0.7)} c="#6b4b3b" tex="wood" p={[0, 0.3, 0.15]} />
        <M g={boxG(5.2, 0.08, 0.9)} c="#7a5236" tex="wood" p={[0, 0.64, 0.15]} />
        <Stamp text="CONDEMNED" p={[0, 0.31, 0.52]} w={1.8} k={(u - 0.9) / 0.3} roll={-0.06} />
        {DIPS.map((d, i) => {
          const bang = 62 + 30 * Math.sin(u * Math.PI * 2 * 1.5 + i * 2.1);
          return (
            <Character3D
              key={i}
              {...d}
              position={[xs[i], 0, -0.55]}
              yaw={-xs[i] * 0.12}
              t={t + i * 0.7}
              face={{ eyes: "angry", mouth: i === 1 ? "yell" : "frown", brows: "angry" }}
              pose={i === 1 ? { armL: [bang, 70], armR: [150 - bang, 70], armLFwd: 40, armRFwd: 40 } : { armL: [14, 10], armR: [bang * 1.5, 25], armRFwd: 35 }}
              faceCamera={cam.pos}
              threeQuarter={0}
            />
          );
        })}
      </>
    ),
    overlay: null,
  };
};

const ShotRivals = (u: number, t: number) => {
  const L: V3 = [-1.25, 0, 0], R: V3 = [1.25, 0, 0];
  const hl = headOf(L, LEADER.height, LEADER.build), hr = headOf(R, LEADER.height, LEADER.build);
  const cam =
    u < 3.2
      ? push([0, 1.6, 5.3], [0, 1.55, 4.8], [0, 1.3, 0], [0, 1.3, 0], 34, ease(u / 3.2))
      : u < 5.3
        ? push([-0.5, 1.6, 3.1], [-0.55, 1.6, 2.85], hl, hl, 30, ease((u - 3.2) / 2.1))
        : push([0.5, 1.6, 3.1], [0.55, 1.6, 2.85], hr, hr, 30, ease((u - 5.3) / 2.5));
  const dn = 1 - ease((u - 2.9) / 0.3);
  const upL = ease((u - 0.5) / 0.5) * dn, upR = ease((u - 1.4) / 0.5) * dn;
  const shake = (ph: number) => 8 * Math.sin(u * Math.PI * 2 * 1.6 + ph);
  const nod = (a: number) => (u > a ? 9 * Math.max(0, Math.sin((u - a) * Math.PI * 2 * 1.4)) * cl(1.6 - (u - a)) : 0);
  return {
    cam,
    mood: "day",
    exposure: -0.9,
    focus: u < 3.2 ? ([0, 1.5, 0] as V3) : u < 5.3 ? hl : hr,
    blur: u < 3.2 ? 0.5 : 1.3,
    light: u < 3.2 ? ([0, hl[1], 0] as V3) : u < 5.3 ? hl : hr,
    scene: (
      <>
        <M g={boxG(14, 0.1, 9)} c="#b9a58c" tex="planks" p={[0, -0.05, 0]} />
        <M g={boxG(7, 5, 0.2)} c="#2f4f96" tex="plaster" p={[-3.5, 2.5, -1.8]} />
        <M g={boxG(7, 5, 0.2)} c="#b0302a" tex="plaster" p={[3.5, 2.5, -1.81]} />
        <M g={boxG(0.12, 5, 0.26)} c="#1b1a2a" p={[0, 2.5, -1.75]} />
        <WallFlag tex={usaTex()} p={[-2.1, 3.0, -1.66]} roll={0.05} />
        <WallFlag tex={ussrTex()} p={[2.1, 3.0, -1.66]} roll={-0.05} />
        <Character3D
          {...USA}
          position={L}
          yaw={0.25}
          t={t}
          face={{ eyes: u < 3.2 ? "angry" : "open", mouth: u < 3.2 ? "frown" : "smirk", brows: u < 3.2 ? "angry" : "raised" }}
          pose={{ armL: [12, 10], armR: [mix(10, 85 + shake(0), upL), mix(10, 95, upL)], armRFwd: 15, headNod: nod(3.5) }}
          faceCamera={cam.pos}
        />
        <Character3D
          {...USSR}
          position={R}
          yaw={-0.25}
          t={t + 1.3}
          face={{ eyes: u < 5.3 ? "angry" : "half", mouth: u < 5.3 ? "frown" : "smirk", brows: u < 5.3 ? "angry" : "neutral" }}
          pose={{ armR: [12, 10], armL: [mix(10, 85 + shake(2), upR), mix(10, 95, upR)], armLFwd: 15, headNod: nod(5.7) }}
          faceCamera={cam.pos}
        />
      </>
    ),
    overlay: null,
  };
};

export const GulfFilm: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const ready = useFonts();
  const f = useCurrentFrame();
  if (!ready) return <AbsoluteFill style={{ background: "#1a1220" }} />;
  const s = f / FPS;
  const i = s < CUTS[1] ? 0 : s < CUTS[2] ? 1 : 2;
  const u = s - CUTS[i];
  const t = 1.2 + s;
  const sh = i === 0 ? ShotMap(u, t) : i === 1 ? ShotHall(u, t) : ShotRivals(u, t);
  const m = moodOf(sh.mood);
  return (
    <AbsoluteFill style={{ background: "#1a1220" }}>
      <View key={i} mood={m} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} exposure={sh.exposure} width={1920} height={1080}>
        {sh.scene}
        <CastLight at={sh.light} cam={sh.cam.pos} mood={m} />
      </View>
      {sh.overlay}
      {audio ? <Audio src={staticFile("vo82.mp3")} /> : null}
    </AbsoluteFill>
  );
};
