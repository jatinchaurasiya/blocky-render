// Toon-shaded props for the film, built from simple solids. Each has its origin on the floor at its centre.
// Parts only touch or sit a few millimetres proud of each other (coplanar overlaps flicker).
import React from "react";
import * as THREE from "three";
import { M, boxG, canvasTex, cylG, sphG } from "../inkbeat/core/kit";
import type { V3 } from "../inkbeat/types";

type GP = { p?: V3; yaw?: number; s?: number; children?: React.ReactNode };
const G: React.FC<GP> = ({ p = [0, 0, 0], yaw = 0, s = 1, children }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    {children}
  </group>
);
const HALF = Math.PI / 2;

/** a stubby cartoon tank, about 1.5 long (x), 0.8 wide, 0.8 tall; the gun points along +x */
export const Tank: React.FC<GP & { color?: string; gun?: number }> = ({ color = "#6f7d45", gun = 0, ...g }) => {
  const dark = "#4d5a30";
  const wheels = [-0.5, -0.25, 0, 0.25, 0.5];
  return (
    <G {...g}>
      {[-1, 1].map((sd) => (
        <group key={sd} position={[0, 0, sd * 0.33]}>
          <M g={boxG(1.2, 0.26, 0.2)} c="#2e2b2f" p={[0, 0.15, 0]} />
          <M g={cylG(0.13, 0.13, 0.2, 18)} c="#2e2b2f" p={[0.6, 0.15, 0]} r={[HALF, 0, 0]} />
          <M g={cylG(0.13, 0.13, 0.2, 18)} c="#2e2b2f" p={[-0.6, 0.15, 0]} r={[HALF, 0, 0]} />
          {wheels.map((x) => (
            <M key={x} g={cylG(0.085, 0.085, 0.03, 14)} c="#8a8f86" p={[x, 0.15, sd * 0.11]} r={[HALF, 0, 0]} />
          ))}
        </group>
      ))}
      <M g={boxG(1.3, 0.2, 0.46)} c={color} p={[0, 0.36, 0]} />
      <M g={boxG(1.5, 0.05, 0.88)} c={dark} p={[0, 0.485, 0]} />
      <M g={cylG(0.27, 0.33, 0.24, 20)} c={color} p={[-0.08, 0.63, 0]} />
      <M g={cylG(0.1, 0.1, 0.04, 14)} c={dark} p={[-0.16, 0.77, 0.08]} />
      <group position={[0.1, 0.64, 0]} rotation={[0, 0, (gun * Math.PI) / 180]}>
        <M g={cylG(0.045, 0.05, 0.75, 12)} c={dark} p={[0.42, 0, 0]} r={[0, 0, -HALF]} />
        <M g={cylG(0.065, 0.065, 0.12, 12)} c="#2e2b2f" p={[0.82, 0, 0]} r={[0, 0, -HALF]} />
      </group>
    </G>
  );
};

/** a wooden shipping crate, side `size`, with plank bands and an optional painted stamp on the front */
export const Crate: React.FC<GP & { size?: number; stamp?: string }> = ({ size = 0.9, stamp, ...g }) => {
  const h = size / 2, b = size * 0.11;
  const tex = stamp
    ? canvasTex(`stamp${stamp}`, 1024, 320, (c, w, hh) => {
        c.font = "800 190px Poppins";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.strokeStyle = "#c2251f";
        c.fillStyle = "#c2251f";
        c.lineWidth = 22;
        c.strokeRect(20, 20, w - 40, hh - 40);
        let fs = 190;
        while (c.measureText(stamp).width > w * 0.84 && fs > 20) c.font = `800 ${(fs -= 8)}px Poppins`;
        c.fillText(stamp, w / 2, hh / 2 + 8);
      })
    : null;
  return (
    <G {...g}>
      <M g={boxG(size, size, size)} c="#c69256" tex="planks" p={[0, h, 0]} />
      {[-1, 1].map((sy) => (
        <React.Fragment key={sy}>
          <M g={boxG(size + 0.04, b, size + 0.04)} c="#9a6a38" p={[0, h + sy * (h - b / 2 + 0.006), 0]} />
        </React.Fragment>
      ))}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <M key={`${sx}${sz}`} g={boxG(b, size - 2 * b, b)} c="#9a6a38" p={[sx * (h - b / 2 + 0.02), h, sz * (h - b / 2 + 0.02)]} />))}
      {tex ? (
        <mesh position={[0, h, h + 0.006]} rotation={[0, 0, -0.14]} userData={{ outline: false }}>
          <planeGeometry args={[size * 0.74, size * 0.23]} />
          <meshBasicMaterial map={tex} transparent alphaTest={0.4} toneMapped={false} />
        </mesh>
      ) : null}
    </G>
  );
};

/** an office desk 1.9 wide, 0.78 high, 0.85 deep: a top on two drawer pedestals with brass knobs (front = +z) */
export const Desk: React.FC<GP> = (g) => (
  <G {...g}>
    <M g={boxG(1.9, 0.07, 0.85)} c="#7a4a2c" tex="wood" p={[0, 0.745, 0]} />
    {[-1, 1].map((sd) => (
      <group key={sd} position={[sd * 0.66, 0, 0]}>
        <M g={boxG(0.5, 0.7, 0.75)} c="#633a22" tex="wood" p={[0, 0.36, 0]} />
        {[0.56, 0.36, 0.16].map((y) => (
          <React.Fragment key={y}>
            <M g={boxG(0.42, 0.16, 0.02)} c="#7a4a2c" p={[0, y, 0.386]} />
            <M g={sphG(0.022, 12)} c="#d9aa3c" p={[0, y, 0.41]} />
          </React.Fragment>
        ))}
      </group>
    ))}
    <M g={boxG(0.8, 0.5, 0.03)} c="#5a331e" p={[0, 0.45, -0.34]} />
  </G>
);

/** a 1990 tube TV on a small stand, about 1.25 tall in all; `screen` is the glass colour (emissive) */
export const TV: React.FC<GP & { screen?: string }> = ({ screen = "#5f8fb8", ...g }) => (
  <G {...g}>
    <M g={boxG(0.8, 0.05, 0.5)} c="#6b4b3b" tex="wood" p={[0, 0.55, 0]} />
    {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <M key={`${sx}${sz}`} g={boxG(0.05, 0.525, 0.05)} c="#5a3a2b" p={[sx * 0.34, 0.2625, sz * 0.2]} />))}
    <M g={boxG(0.74, 0.56, 0.42)} c="#4a4650" p={[0, 0.855, 0]} />
    <M g={boxG(0.5, 0.4, 0.2)} c="#3b3840" p={[0, 0.86, -0.3]} />
    <M g={boxG(0.5, 0.4, 0.02)} c={screen} e={screen} ei={0.55} p={[-0.08, 0.875, 0.216]} />
    {[0.99, 0.9].map((y) => (
      <M key={y} g={cylG(0.03, 0.03, 0.025, 12)} c="#c9c4b8" p={[0.28, y, 0.22]} r={[HALF, 0, 0]} />
    ))}
    <M g={cylG(0.008, 0.008, 0.45, 6)} c="#8a8f96" p={[-0.12, 1.33, -0.1]} r={[0, 0, 0.45]} />
    <M g={cylG(0.008, 0.008, 0.45, 6)} c="#8a8f96" p={[0.12, 1.33, -0.1]} r={[0, 0, -0.45]} />
  </G>
);

/** a red desk telephone, about 0.3 wide (sits on a surface) */
export const Phone: React.FC<GP> = (g) => (
  <G {...g}>
    <M g={boxG(0.3, 0.07, 0.22)} c="#c2302b" p={[0, 0.035, 0]} />
    <M g={boxG(0.24, 0.05, 0.16)} c="#c2302b" p={[0, 0.095, -0.01]} />
    <M g={cylG(0.055, 0.055, 0.012, 16)} c="#f2ead8" p={[0, 0.127, 0]} />
    <M g={boxG(0.34, 0.045, 0.06)} c="#a32622" p={[0, 0.17, -0.02]} />
    {[-1, 1].map((sd) => (
      <M key={sd} g={cylG(0.045, 0.05, 0.07, 14)} c="#a32622" p={[sd * 0.15, 0.14, -0.02]} />
    ))}
  </G>
);

/** a stack of banknote bundles, n high */
export const Cash: React.FC<GP & { n?: number }> = ({ n = 6, ...g }) => (
  <G {...g}>
    {Array.from({ length: n }, (_, i) => (
      <group key={i} position={[((i * 7) % 3) * 0.012 - 0.012, 0.045 + i * 0.09, 0]} rotation={[0, ((i * 5) % 4) * 0.05 - 0.07, 0]}>
        <M g={boxG(0.42, 0.085, 0.2)} c="#8fc27a" />
        <M g={boxG(0.08, 0.089, 0.204)} c="#f2ead8" />
      </group>
    ))}
  </G>
);

const arrowCache = new Map<string, THREE.BufferGeometry>();
/** a flat arrow lying on a surface from a to b (world x, z), raised y */
export const GroundArrow: React.FC<{ a: [number, number]; b: [number, number]; y: number; w?: number; color?: string; grow?: number }> = ({ a, b, y, w = 0.14, color = "#d8262c", grow = 1 }) => {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz) * Math.max(0.001, Math.min(1, grow));
  const head = Math.min(len * 0.5, w * 2.2);
  const sh = new THREE.Shape();
  sh.moveTo(0, -w / 2);
  sh.lineTo(len - head, -w / 2);
  sh.lineTo(len - head, -w * 1.1);
  sh.lineTo(len, 0);
  sh.lineTo(len - head, w * 1.1);
  sh.lineTo(len - head, w / 2);
  sh.lineTo(0, w / 2);
  sh.closePath();
  const key = `${len.toFixed(2)}|${w}`;
  let geo = arrowCache.get(key);
  if (!geo) {
    if (arrowCache.size > 400) arrowCache.clear();
    geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false });
    geo.rotateX(-HALF);
    arrowCache.set(key, geo);
  }
  return <M g={geo} c={color} p={[a[0], y, a[1]]} r={[0, Math.atan2(-dz, dx), 0]} cast={false} />;
};
