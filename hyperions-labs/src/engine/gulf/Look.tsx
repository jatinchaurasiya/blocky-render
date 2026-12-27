// Look-dev for the 3D remake: a painted paper map as the floor, Iraq and Kuwait raised as flat-colored slabs,
// and the leader (white-headed family) standing on it. 2D drawings are used as textures on real 3D geometry.
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { Character3D, headOf } from "../inkbeat/char/Character3D";
import type { CharacterSpec } from "../inkbeat/char/Character3D";
import { CastLight } from "../inkbeat/core/castLight";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, cylG, sphG } from "../inkbeat/core/kit";
import { moodOf } from "../inkbeat/core/moods";
import { aim } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { Cash, Crate, Desk, GroundArrow, Phone, Tank, TV } from "./props";
import { GEO, ISLES, NAMES, RIVERS, SEAS } from "./mapdata";

// ---- map space: lon 34..54, lat 23..39 on a plane 8.4 x 7.68 world units (north = -z)
const LON0 = 34, LON1 = 54, LAT0 = 23, LAT1 = 39;
export const MW = 8.4, MD = 7.68;
export const world = (lon: number, lat: number, y = 0): V3 => [(lon - 44) * 0.42, y, -(lat - 31) * 0.48];

const TW = 2048, TH = Math.round((2048 * MD) / MW);
const px = (lon: number, lat: number): [number, number] => [((lon - LON0) / (LON1 - LON0)) * TW, ((LAT1 - lat) / (LAT1 - LAT0)) * TH];
const trace = (g: CanvasRenderingContext2D, pts: number[][], close = true) => {
  g.beginPath();
  pts.forEach(([lo, la], i) => {
    const [x, y] = px(lo, la);
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  });
  if (close) g.closePath();
};
export const mapTexture = () =>
  canvasTex("gulfmap", TW, TH, (g) => {
    g.fillStyle = "#e8b872";
    g.fillRect(0, 0, TW, TH);
    // halftone dots
    g.fillStyle = "rgba(190,140,70,.28)";
    for (let y = 0; y < TH; y += 22) for (let x = (y / 22) % 2 ? 11 : 0; x < TW; x += 22) g.fillRect(x, y, 4, 4);
    g.lineJoin = "round";
    // seas with a pale shore band
    for (const s of SEAS as number[][][]) {
      trace(g, s);
      g.fillStyle = "#a9a4e6";
      g.fill();
      g.strokeStyle = "#d9d5f5";
      g.lineWidth = 26;
      g.save();
      g.clip();
      g.stroke();
      g.restore();
      g.strokeStyle = "#d8843c";
      g.lineWidth = 7;
      g.stroke();
    }
    for (const s of ISLES as number[][][]) {
      trace(g, s);
      g.fillStyle = "#f3d09c";
      g.fill();
      g.strokeStyle = "#d8843c";
      g.lineWidth = 5;
      g.stroke();
    }
    // borders
    for (const k of Object.keys(GEO)) {
      trace(g, (GEO as Record<string, number[][]>)[k]);
      g.strokeStyle = "#d8843c";
      g.lineWidth = 6;
      g.stroke();
    }
    for (const r of RIVERS as number[][][]) {
      trace(g, r, false);
      g.strokeStyle = "#8f8be0";
      g.lineWidth = 6;
      g.stroke();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "rgba(170,110,60,.75)";
    for (const k of Object.keys(NAMES)) {
      const [lo, la, s, size] = (NAMES as unknown as Record<string, [number, number, string, number]>)[k];
      const [x, y] = px(lo, la);
      g.font = `800 ${size * 2.4}px Poppins`;
      g.fillText(s, x, y);
    }
  });

const slabCache = new Map<string, THREE.BufferGeometry>();
export const slab = (k: string, h: number) => {
  const key = k + h;
  let geo = slabCache.get(key);
  if (!geo) {
    const sh = new THREE.Shape();
    ((GEO as Record<string, number[][]>)[k]).forEach(([lo, la], i) => {
      const [x, , z] = world(lo, la);
      if (i) sh.lineTo(x, -z);
      else sh.moveTo(x, -z);
    });
    geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
    geo.rotateX(-Math.PI / 2);
    slabCache.set(key, geo);
  }
  return geo;
};

const labelTex = (text: string, fill: string, stroke: string) =>
  canvasTex(`t${text}${fill}`, 1024, 256, (g, w, h) => {
    g.font = "800 190px Poppins";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    if (stroke !== "none") {
      g.strokeStyle = stroke;
      g.lineWidth = 34;
      g.strokeText(text, w / 2, h / 2);
    }
    g.fillStyle = fill;
    g.fillText(text, w / 2, h / 2);
  });
/** flat text lying on a surface (printed) or standing up (a sign) */
export const Text: React.FC<{ text: string; p: V3; w: number; flat?: boolean; fill?: string; stroke?: string; yaw?: number }> = ({ text, p, w, flat, fill = "#5a4a48", stroke = "none", yaw = 0 }) => (
  <mesh position={p} rotation={flat ? [-Math.PI / 2, 0, yaw] : [0, yaw, 0]} userData={{ outline: false }}>
    <planeGeometry args={[w, w / 4]} />
    <meshBasicMaterial map={labelTex(text, fill, stroke)} transparent alphaTest={0.4} toneMapped={false} />
  </mesh>
);

export const flagTex = () =>
  canvasTex("flagIraq", 600, 400, (g, w, h) => {
    g.fillStyle = "#d8262c";
    g.fillRect(0, 0, w, h / 3);
    g.fillStyle = "#fbfbf7";
    g.fillRect(0, h / 3, w, h / 3);
    g.fillStyle = "#1a1a1e";
    g.fillRect(0, (2 * h) / 3, w, h / 3);
    g.fillStyle = "#1f8a4c";
    for (const x of [0.28, 0.5, 0.72]) {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2, r = i % 2 ? 16 : 38;
        g.lineTo(w * x + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
      }
      g.fill();
    }
  });
export const Flag: React.FC<{ p: V3; t: number }> = ({ p, t }) => (
  <group position={p}>
    <M g={cylG(0.025, 0.025, 1.5, 12)} c="#6b4b3b" p={[0, 0.75, 0]} />
    <M g={sphG(0.05, 12)} c="#e2b23a" p={[0, 1.52, 0]} />
    <mesh position={[0.36, 1.22, 0]} rotation={[0, Math.sin(t * 1.6) * 0.12, 0]} castShadow>
      <planeGeometry args={[0.7, 0.46]} />
      <meshToonMaterial map={flagTex()} side={THREE.DoubleSide} />
    </mesh>
  </group>
);

export const LEADER: CharacterSpec = {
  height: 1.9,
  build: { headScale: 1.8, torso: "pear", torsoWidth: 1.4, torsoHeight: 0.82, limb: 1.5, armLength: 0.9, hand: 1.35, neck: 0.3 },
  look: {
    skin: "#f7f5f2",
    outfit: "jacket",
    colors: { top: "#3a383f", inner: "#efe6d2", bottom: "#302e35", shoes: "#1c1a1f", accent: "#8f8b82" },
    hair: "swoop",
    hairColor: "#4c3326",
    mustache: "#35221a",
    ears: false,
    face: { nose: "none", blush: 0, brow: 1.4, eyeColor: "#33222b" },
    seed: 3,
  },
};

export const GulfLook: React.FC<{ shot?: "map" | "close" | "props" }> = ({ shot = "map" }) => {
  const ready = useFonts();
  const f = useCurrentFrame();
  if (!ready) return <AbsoluteFill style={{ background: "#1a1220" }} />;
  const t = 1.2 + f / 30;
  if (shot === "props") {
    const pc = aim([0.6, 1.9, 5.2], [0.1, 0.75, 0], 34, 0.5);
    return (
      <AbsoluteFill style={{ background: "#1a1220" }}>
        <View mood={moodOf("day")} cam={pc} t={t} focus={[0, 0.8, 0]} blur={0.5} sky={false} exposure={-0.9} width={1920} height={1080}>
          <M g={boxG(12, 0.1, 8)} c="#c9a36f" tex="planks" p={[0, -0.05, 0]} />
          <M g={boxG(12, 4.4, 0.2)} c="#ecd9a6" tex="plaster" p={[0, 2.2, -2.2]} />
          <M g={boxG(12, 0.22, 0.06)} c="#f4ead6" p={[0, 0.11, -2.07]} />
          <Desk p={[-1.5, 0, -0.6]} yaw={0.25} />
          <Phone p={[-1.15, 0.78, -0.45]} yaw={0.25} />
          <Cash p={[-1.95, 0.78, -0.6]} yaw={0.4} n={5} />
          <TV p={[0.55, 0, -1.2]} yaw={-0.25} />
          <Crate p={[2.0, 0, -0.5]} yaw={-0.4} stamp="SANCTIONED" />
          <Tank p={[0.3, 0, 1.3]} yaw={0.5} gun={8} />
        </View>
      </AbsoluteFill>
    );
  }
  const m = moodOf("day");
  const lp = world(41.2, 31.6, 0.09);
  const head = headOf(lp, LEADER.height, LEADER.build);
  const cam = shot === "close" ? aim([lp[0] + 1.2, 1.7, lp[2] + 3.6], [lp[0] + 0.3, 1.15, lp[2]], 30, 0.5) : aim([0.9, 3.4, 4.9], [0.5, 0.55, -0.5], 34, 0.5);
  return (
    <AbsoluteFill style={{ background: "#1a1220" }}>
      <View mood={m} cam={cam} t={t} focus={head} blur={shot === "close" ? 1.4 : 0.5} sky={false} exposure={-1.1} width={1920} height={1080}>
        {/* table and the paper map */}
        <M g={boxG(MW + 3, 0.3, MD + 3)} c="#7a5236" tex="wood" p={[0, -0.17, 0]} />
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ outline: false }}>
          <planeGeometry args={[MW, MD]} />
          <meshToonMaterial map={mapTexture()} />
        </mesh>
        {/* raised countries */}
        <M g={slab("iraq", 0.09)} c="#ea5f5b" />
        <M g={slab("kuwait", 0.13)} c="#9fd67c" />
        <Text text="IRAQ" p={world(43.6, 33.4, 0.125)} w={1.9} flat fill="#6a4a4c" />
        <Text text="KUWAIT" p={world(49.6, 28.6, 0.5)} w={1.1} fill="#ffffff" stroke="#1b1a2a" yaw={-0.15} />
        <Flag p={world(44.4, 33.3, 0.09)} t={t} />
        {[0, 1, 2].map((i) => {
          const a = world(44.6 + i * 1.0, 31.6 - i * 0.75, 0.09), b = world(47.6, 29.6);
          return <Tank key={i} p={a} yaw={Math.atan2(-(b[2] - a[2]), b[0] - a[0])} s={0.36} />;
        })}
        <GroundArrow a={[world(45.6, 32.6)[0], world(45.6, 32.6)[2]]} b={[world(47.9, 30.2)[0], world(47.9, 30.2)[2]]} y={0.1} w={0.13} color="#a8141a" />
        <Character3D
          {...LEADER}
          position={lp}
          yaw={0.5}
          t={t}
          face={{ eyes: "open", mouth: "flat", brows: "angry", blink: false }}
          pose={{ armL: [10, 8], armR: [95, 20], armRFwd: 30 }}
          faceCamera={cam.pos}
        />
        <CastLight at={head} cam={cam.pos} mood={m} />
      </View>
    </AbsoluteFill>
  );
};
