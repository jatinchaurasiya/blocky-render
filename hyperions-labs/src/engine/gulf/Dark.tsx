// Dark, cinematic look-dev: low-key light, warm practicals against cold moonlight, light shafts, heavy vignette and
// 2.39:1 bars. The drawn cut-out characters use a lit material here, so lamps and shadow fall across them.
import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import * as THREE from "three";
import { useFonts } from "../inkbeat/core/frame";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../inkbeat/core/kit";
import { mk } from "../inkbeat/core/moods";
import type { MoodPreset } from "../inkbeat/core/moods";
import { aim } from "../inkbeat/core/rig";
import { View } from "../inkbeat/core/View";
import type { V3 } from "../inkbeat/types";
import { C2, Cutout, useSprites } from "./Cutout";
import { Flag, MW, Text, flagTex, mapTexture, slab, world } from "./Look";
import { Desk, Phone, Tank } from "./props";
import { charSVG } from "./rig2d.gen";

// ------------------------------------------------------------------ moods
const dark = (m: MoodPreset, vig: number): MoodPreset => ({
  ...m,
  post: {
    ...m.post,
    vignette: { amount: vig, softness: 0.62, color: "#05040a" },
    grade: { ...m.post.grade, lift: "#0e0a12" },
    bloom: { ...m.post.bloom, threshold: 0.95, strength: 0.85, radiusPx: 60 },
  },
});
/** a study at night: one warm desk lamp against blue moonlight from a window */
export const NOIR = dark(
  mk({
    note: "night study, lamp vs moon", hemi: ["#2c3668", "#0a0810", 0.2], key: ["#8fa6ff", 1.0, [0.75, 0.55, 0.25]], rim: ["#7f96ff", 1.6, [0.6, 0.5, -0.7]],
    fill: ["#ff9a4a", 0.18, [-0.8, 0.2, 0.5]], prac: ["#ffb050", 8, "#ffe0a0"], fog: ["#0b0a16", 0.035],
    sky: { top: "#05040a", mid: "#0a0a18", bottom: "#101028", cloudColor: "#0a0a18", cloudLit: "#20204a", clouds: 0, stars: 0, rays: 0, horizon: 0.16, brush: 0.05, sun: { dir: [-0.6, 0.12, -1], color: "#ffd9a0", size: 7 }, sunOn: 0, moon: { dir: [-0.4, 0.45, -1], color: "#e6eaff", size: 4 }, moonOn: 0 },
    toon: { shadowTint: [0.7, 0.74, 1.15], hiTint: [1.1, 1.0, 0.86], rimColor: "#9fb2ff" },
    grade: { exposure: 0.95, contrast: 1.3, saturation: 1.02, shadowTint: "#141c50", highlightTint: "#ffd09a", gain: "#fff2e2" }, bloomTint: "#ffb868", ink: "#07060c",
    camFill: ["#8090c0", 0.06], cast: { rim: ["#8fa6ff", 1.6], fill: ["#ffb070", 0.4] },
  }),
  0.62,
);
/** a war room: one hard warm light over the table, everything else falls to black, a red glow on the target */
export const WAR = dark(
  mk({
    note: "war room, one overhead light", hemi: ["#2a3350", "#0a0810", 0.22], key: ["#ffc888", 0.9, [0.15, 0.95, 0.25]], rim: ["#5f7bff", 1.3, [-0.6, 0.35, -0.75]],
    fill: ["#40508a", 0.15, [-0.8, 0.3, 0.4]], prac: ["#ffb050", 8, "#ffe0a0"], fog: ["#07060d", 0.055],
    sky: { top: "#05040a", mid: "#07060d", bottom: "#0a0812", cloudColor: "#07060d", cloudLit: "#141428", clouds: 0, stars: 0, rays: 0, horizon: 0.16, brush: 0.05, sun: { dir: [-0.6, 0.12, -1], color: "#ffd9a0", size: 7 }, sunOn: 0, moon: { dir: [-0.4, 0.45, -1], color: "#e6eaff", size: 4 }, moonOn: 0 },
    toon: { shadowTint: [0.72, 0.72, 1.1], hiTint: [1.1, 1.0, 0.86], rimColor: "#8aa0ff" },
    grade: { exposure: 0.9, contrast: 1.32, saturation: 1.0, shadowTint: "#101844", highlightTint: "#ffcf96", gain: "#fff0dc" }, bloomTint: "#ff9060", ink: "#07060c",
    camFill: ["#8090c0", 0.05], cast: { rim: ["#8fa6ff", 1.4], fill: ["#ffb070", 0.4] },
  }),
  0.7,
);

// ------------------------------------------------------------------ cinema dressing
/** 2.39:1 bars over 16:9 frames; subtle top/bottom edge vignette on 9:16 vertical Shorts */
export const Bars: React.FC = () => {
  const { width, height } = useVideoConfig();
  if (height > width) {
    return (
      <>
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 110, background: "linear-gradient(to bottom, rgba(0,0,0,0.72), transparent)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 220, background: "linear-gradient(to top, rgba(0,0,0,0.82), transparent)", pointerEvents: "none" }} />
      </>
    );
  }
  const h = (1080 - 1920 / 2.39) / 2;
  return (
    <>
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: h, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: h, background: "#000" }} />
    </>
  );
};
const shaftMats = new Map<string, THREE.MeshBasicMaterial>();
const shaftMat = (c: string, op: number) => {
  const k = c + op;
  let m = shaftMats.get(k);
  if (!m) {
    // soft edges: the beam fades to nothing at both sides and toward its far end
    const map = canvasTex("shaft", 64, 256, (g, w, h) => {
      const im = g.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const a = Math.pow(Math.sin((Math.PI * (x + 0.5)) / w), 2) * Math.pow(1 - y / h, 0.7);
        const i = (y * w + x) * 4;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
        im.data[i + 3] = Math.round(255 * a);
      }
      g.putImageData(im, 0, 0);
    });
    m = new THREE.MeshBasicMaterial({ color: c, map, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    shaftMats.set(k, m);
  }
  return m;
};
/** soft slabs of light falling from `from` toward `to` (additive sheets, a little apart, so the beam has body) */
export const Shafts: React.FC<{ from: V3; to: V3; w: number; color?: string; op?: number; n?: number }> = ({ from, to, w, color = "#7f9cff", op = 0.05, n = 5 }) => {
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = d.length();
  const mid: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return (
    <group position={mid} quaternion={q}>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} position={[0, 0, (i - (n - 1) / 2) * 0.14]} material={shaftMat(color, op)} userData={{ outline: false }}>
          <planeGeometry args={[w * (1 - i * 0.05), len]} />
        </mesh>
      ))}
    </group>
  );
};
/** a banker's desk lamp with a glowing bulb (sits on a surface) */
export const DeskLamp: React.FC<{ p: V3; yaw?: number; power?: number }> = ({ p, yaw = 0, power = 9 }) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <M g={cylG(0.11, 0.13, 0.03, 20)} c="#8a6a2a" p={[0, 0.015, 0]} />
    <M g={cylG(0.014, 0.014, 0.36, 10)} c="#8a6a2a" p={[0, 0.2, 0]} />
    <M g={cylG(0.07, 0.17, 0.13, 20, true)} c="#0f3326" p={[0.05, 0.41, 0]} r={[0, 0, -0.25]} side={THREE.DoubleSide} />
    <mesh geometry={sphG(0.05, 14)} material={coreMat("#ffd38a", 1.9)} position={[0.05, 0.37, 0]} userData={{ outline: false }} />
    <pointLight position={[0.08, 0.34, 0.05]} color="#ffa64a" intensity={power} distance={5.5} decay={2} />
  </group>
);
/** a night window: a glowing pane with a cross frame, set into a wall facing +z */
export const Window: React.FC<{ p: V3; w?: number; h?: number }> = ({ p, w = 1.2, h = 1.7 }) => (
  <group position={p}>
    <mesh material={coreMat("#6f8cff", 1.25)} userData={{ outline: false }}>
      <planeGeometry args={[w, h]} />
    </mesh>
    <M g={boxG(w + 0.16, 0.08, 0.08)} c="#2a2430" p={[0, h / 2 + 0.04, 0.02]} />
    <M g={boxG(w + 0.16, 0.08, 0.08)} c="#2a2430" p={[0, -h / 2 - 0.04, 0.02]} />
    <M g={boxG(0.08, h, 0.08)} c="#2a2430" p={[-w / 2 - 0.04, 0, 0.02]} />
    <M g={boxG(0.08, h, 0.08)} c="#2a2430" p={[w / 2 + 0.04, 0, 0.02]} />
    <M g={boxG(0.05, h, 0.05)} c="#2a2430" p={[0, 0, 0.02]} />
    <M g={boxG(w, 0.05, 0.05)} c="#2a2430" p={[0, 0.1, 0.02]} />
  </group>
);

export const GulfDark: React.FC<{ shot?: "office" | "map" }> = ({ shot = "office" }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const sprites = React.useMemo(
    () => ({
      "leader.suspicious.idle": charSVG(C2.leader, "suspicious", "idle"),
      "leader.angry.point": charSVG(C2.leader, "angry", "point"),
      "emir.angry.hips": charSVG(C2.emir, "angry", "hips"),
    }),
    [],
  );
  const ok = useSprites(sprites);
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  const t = 1.2 + f / 30;
  if (shot === "office") {
    // low lens looking slightly up at him: the desk is a dark bar across the foreground
    const cam = aim([-0.6, 0.95, 4.9], [0.05, 1.42, -0.6], 27, 0.5);
    return (
      <AbsoluteFill style={{ background: "#000" }}>
        <View mood={NOIR} cam={cam} t={t} focus={[0, 1.3, -0.7]} blur={1.6} sky={false} width={1920} height={1080}>
          <M g={boxG(12, 0.1, 8)} c="#6a4a34" tex="planks" p={[0, -0.05, 0]} />
          <M g={boxG(12, 5, 0.2)} c="#8a7a62" tex="plaster" p={[0, 2.5, -1.6]} />
          <M g={boxG(0.2, 5, 8)} c="#7a6c58" tex="plaster" p={[3.3, 2.5, 0]} />
          <mesh position={[-0.2, 2.0, -1.48]} receiveShadow userData={{ outline: false }}>
            <planeGeometry args={[3.4, 2.25]} />
            <meshLambertMaterial map={flagTex()} />
          </mesh>
          <group position={[3.18, 2.1, -0.35]} rotation={[0, -Math.PI / 2, 0]}>
            <Window p={[0, 0, 0]} />
          </group>
          <pointLight position={[2.6, 2.2, -0.35]} color="#6f8cff" intensity={5} distance={7} decay={2} />
          <Shafts from={[3.1, 2.4, -0.6]} to={[0.6, 0.0, -1.2]} w={1.5} op={0.16} n={3} />
          <Cutout sprite="leader.suspicious.idle" p={[0, 0.12, -0.7]} h={2.3} cam={cam.pos} shadow={false} lit />
          <Desk p={[0, 0, 0.1]} s={1.1} />
          <Phone p={[0.7, 0.86, 0.2]} yaw={-0.3} s={1.2} />
          <DeskLamp p={[-0.72, 0.86, 0.05]} yaw={0.4} power={7} />
        </View>
        <Bars />
      </AbsoluteFill>
    );
  }
  const cam = aim([0.2, 1.2, 4.7], [0.75, 0.7, 0], 30, 0.5);
  const lp = world(42.6, 30.6, 0.05), ep = world(50.6, 29.9, 0.0), kw = world(47.7, 29.3);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View mood={WAR} cam={cam} t={t} focus={[lp[0], 0.9, lp[2]]} blur={1.5} sky={false} width={1920} height={1080}>
        <M g={boxG(MW + 2.4, 0.3, 10)} c="#3a2a22" tex="wood" p={[0, -0.17, 0]} />
        <M g={boxG(40, 0.1, 40)} c="#14101a" p={[0, -1.2, 0]} />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow userData={{ outline: false }}>
          <planeGeometry args={[MW, 7.68]} />
          <meshLambertMaterial map={mapTexture()} />
        </mesh>
        <M g={slab("iraq", 0.05)} c="#ea5f5b" />
        <M g={slab("kuwait", 0.07)} c="#9fd67c" />
        <Text text="IRAQ" p={world(43.6, 33.6, 0.07)} w={2.2} flat fill="#4a2a2c" />
        <Flag p={world(44.4, 33.3, 0.05)} t={t} />
        {[0, 1, 2].map((i) => {
          const a = world(45.4 + i * 0.75, 31.4 - i * 0.6, 0.05);
          return <Tank key={i} p={a} yaw={Math.atan2(-(kw[2] - a[2]), kw[0] - a[0])} s={0.3} />;
        })}
        {/* the hanging lamp over the table and its pool of light */}
        <M g={cylG(0.012, 0.012, 3, 8)} c="#1a1620" p={[0.9, 4.1, -0.2]} />
        <M g={cylG(0.1, 0.42, 0.28, 24, true)} c="#2a2a30" p={[0.9, 2.55, -0.2]} side={THREE.DoubleSide} />
        <mesh geometry={sphG(0.09, 14)} material={coreMat("#ffd89a", 2.0)} position={[0.9, 2.45, -0.2]} userData={{ outline: false }} />
        <pointLight position={[0.9, 2.3, -0.2]} color="#ffb060" intensity={7} distance={7} decay={2} castShadow />
        <Shafts from={[0.9, 2.45, -0.2]} to={[0.9, 0.05, -0.2]} w={3.2} color="#ffb060" op={0.1} n={3} />
        <pointLight position={[kw[0], 0.35, kw[2] + 0.2]} color="#ff3020" intensity={0.6} distance={2.2} decay={2} />
        <pointLight position={[lp[0] + 0.9, 1.5, lp[2] + 1.6]} color="#ffc890" intensity={3.2} distance={4} decay={2} />
        <pointLight position={[ep[0] - 0.8, 1.5, ep[2] + 1.6]} color="#9fb4ff" intensity={2.4} distance={4} decay={2} />
        <Cutout sprite="leader.angry.point" p={lp} h={1.5} cam={cam.pos} lit />
        <Cutout sprite="emir.angry.hips" p={ep} h={1.5} cam={cam.pos} flip lit />
      </View>
      <Bars />
    </AbsoluteFill>
  );
};
