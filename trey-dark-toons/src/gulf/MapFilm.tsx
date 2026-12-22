// Part 2 (16.07 s - 35.7 s): documentary map animation on real satellite imagery, in the dark crimson look.
//   A 16.07-20.37  "Over the next five months, Iraq faced diplomatic pressure,"   world map, routes converge on Baghdad
//   B 20.37-22.57  "economic sanctions,"                                          Iraq sealed inside a dashed ring
//   C 22.57-26.20  "and a major military buildup on its border by an international coalition."   bases along the Saudi border
//   D 26.20-35.70  "And during this period, at no point did Iraq ... back down or defuse the situation,"   the big "5 months"
// The satellite plane is drawn in WebGL and graded dark with a crimson wash; every line, fill, pin and label is
// projected through the same camera and drawn on top, so nothing drifts off the terrain.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import * as THREE from "three";
import { useFonts } from "../inkbeat/core/frame";
import type { V3 } from "../inkbeat/types";
import { Bars } from "./Dark";
import { GEO } from "./mapdata";

export const FPS = 30;
const T0 = 16.0667, T1 = 35.7;
export const MAP_START = Math.round(T0 * FPS);
export const MAP_FRAMES = Math.round(T1 * FPS) - MAP_START;
export const CUTS = [T0, 20.3667, 22.5667, 26.2, T1];
const W = 1920, H = 1080;

const cl = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};
const back = (x: number) => {
  const t = cl(x);
  return 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixV = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

// ------------------------------------------------------------------ geography (web mercator, like the tiles)
const K = 80; // world units per full map width
const mx = (lon: number) => (lon + 180) / 360;
const my = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;
type Sheet = { file: string; x0: number; x1: number; y0: number; y1: number; cx: number; cy: number };
export const GULF: Sheet = { file: "maps/gulf_sat.jpg", x0: 72 / 128, x1: 88 / 128, y0: 44 / 128, y1: 60 / 128, cx: mx(45), cy: my(30.5) };
export const WORLD: Sheet = { file: "maps/world_sat.jpg", x0: 0, x1: 1, y0: 2 / 16, y1: 10 / 16, cx: mx(-12), cy: my(38) };
const at = (s: Sheet, lon: number, lat: number, h = 0): V3 => [(mx(lon) - s.cx) * K, h, (my(lat) - s.cy) * K];

// ------------------------------------------------------------------ camera
type Cam = { pos: V3; look: V3; fov: number; roll?: number };
type Key = Cam & { t: number };
const camAt = (keys: Key[], u: number): Cam => {
  let i = 0;
  while (i < keys.length - 2 && u >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const k = b.t > a.t ? ease((u - a.t) / (b.t - a.t)) : 0;
  return { pos: mixV(a.pos, b.pos, k), look: mixV(a.look, b.look, k), fov: mix(a.fov, b.fov, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k) };
};
const drift = (c: Cam, t: number, amp: number): Cam => {
  const d = Math.hypot(c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]);
  const n = (a: number, b: number, p: number) => Math.sin(t * a + p) * 0.6 + Math.sin(t * b + p * 1.7) * 0.4;
  return { ...c, look: [c.look[0] + n(0.9, 1.9, 1) * amp * d, c.look[1], c.look[2] + n(0.8, 2.1, 3) * amp * d], roll: (c.roll ?? 0) + n(0.6, 1.3, 5) * amp * 20 };
};
const setCam = (c: THREE.PerspectiveCamera, cam: Cam) => {
  c.fov = cam.fov;
  c.aspect = W / H;
  c.near = 0.05;
  c.far = 500;
  c.position.set(...cam.pos);
  const dir = new THREE.Vector3(...cam.look).sub(c.position).normalize();
  c.up.copy(new THREE.Vector3(0, 0, -1).applyAxisAngle(dir, ((cam.roll ?? 0) * Math.PI) / 180));
  c.lookAt(...cam.look);
  c.updateProjectionMatrix();
  c.updateMatrixWorld(true);
};
const CamSet: React.FC<{ cam: Cam }> = ({ cam }) => {
  const { camera } = useThree();
  setCam(camera as THREE.PerspectiveCamera, cam);
  return null;
};
/** screen position (px) of a point on the terrain, and its distance scale (1 at the look point) */
const projector = (cam: Cam) => {
  const c = new THREE.PerspectiveCamera();
  setCam(c, cam);
  const d0 = new THREE.Vector3(...cam.pos).distanceTo(new THREE.Vector3(...cam.look));
  return (p: V3) => {
    const v = new THREE.Vector3(...p);
    const dist = v.distanceTo(c.position);
    v.project(c);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H, s: d0 / dist, ok: v.z < 1 };
  };
};
type Proj = ReturnType<typeof projector>;

// ------------------------------------------------------------------ satellite textures (loaded before the canvas mounts)
const texStore = new Map<string, THREE.Texture>();
export const useSheets = (sheets: Sheet[]) => {
  const [ok, setOk] = React.useState(() => sheets.every((s) => texStore.has(s.file)));
  React.useEffect(() => {
    if (sheets.every((s) => texStore.has(s.file))) return setOk(true);
    const h = delayRender("satellite sheets");
    Promise.all(
      sheets.map(
        (s) =>
          new Promise<void>((res, rej) =>
            new THREE.TextureLoader().load(
              staticFile(s.file),
              (t) => {
                t.colorSpace = THREE.SRGBColorSpace;
                t.anisotropy = 16;
                t.minFilter = THREE.LinearMipmapLinearFilter;
                texStore.set(s.file, t);
                res();
              },
              undefined,
              () => rej(new Error("map sheet failed: " + s.file)),
            ),
          ),
      ),
    ).then(() => {
      setOk(true);
      continueRender(h);
    });
  }, []);
  return ok;
};
const Terrain: React.FC<{ s: Sheet; o?: Sheet; y?: number }> = ({ s, o = s, y = 0 }) => {
  const w = (s.x1 - s.x0) * K, h = (s.y1 - s.y0) * K;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[((s.x0 + s.x1) / 2 - o.cx) * K, y, ((s.y0 + s.y1) / 2 - o.cy) * K]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texStore.get(s.file)} toneMapped={false} />
    </mesh>
  );
};

// ------------------------------------------------------------------ drawn layers
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const SERIF = 'Georgia, "Times New Roman", serif';
const CRIMSON = "#e0364a", IVORY = "#f4f1ea";

const pathOf = (P: Proj, pts: V3[], close = false) => {
  let d = "";
  pts.forEach((p, i) => {
    const q = P(p);
    d += (i ? "L" : "M") + q.x.toFixed(1) + "," + q.y.toFixed(1);
  });
  return d + (close ? "Z" : "");
};
const outline = (s: Sheet, k: keyof typeof GEO) => (GEO[k] as number[][]).map(([lo, la]) => at(s, lo, la));
/** a glowing border: warm glow under a cream core, drawn on along its length */
const Border: React.FC<{ P: Proj; pts: V3[]; grow?: number; close?: boolean; w?: number; color?: string }> = ({ P, pts, grow = 1, close = true, w = 3, color = "#f97316" }) => {
  const d = pathOf(P, pts, close);
  const dash = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - cl(grow) };
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} stroke={color} strokeWidth={w * 3.4} opacity={0.5} filter="url(#glow)" {...dash} />
      <path d={d} stroke="#fffbeb" strokeWidth={w} {...dash} />
    </g>
  );
};
/** a dashed ring lying on the terrain: every dash is a ground-space quad, so dashes shrink with distance */
const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string }> = ({ P, c, r, grow, spin = 0, n = 44, w = 0.085, color = CRIMSON }) => {
  const dashes: string[] = [];
  const shown = Math.floor(cl(grow) * n);
  for (let i = 0; i < shown; i++) {
    const a0 = spin + (i / n) * Math.PI * 2, a1 = spin + ((i + 0.58) / n) * Math.PI * 2;
    const q: V3[] = [];
    for (let j = 0; j <= 4; j++) {
      const a = mix(a0, a1, j / 4);
      q.push([c[0] + Math.cos(a) * (r + w), 0, c[2] + Math.sin(a) * (r + w)]);
    }
    for (let j = 4; j >= 0; j--) {
      const a = mix(a0, a1, j / 4);
      q.push([c[0] + Math.cos(a) * (r - w), 0, c[2] + Math.sin(a) * (r - w)]);
    }
    dashes.push(pathOf(P, q, true));
  }
  return (
    <g>
      <path d={dashes.join("")} fill={color} opacity={0.55} filter="url(#glow)" />
      <path d={dashes.join("")} fill={color} />
    </g>
  );
};
/** a thin white route that rises off the map and lands on its target */
const Route: React.FC<{ P: Proj; a: V3; b: V3; grow: number; lift?: number }> = ({ P, a, b, grow, lift = 0.22 }) => {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const pts: V3[] = [];
  for (let i = 0; i <= 48; i++) {
    const k = i / 48;
    pts.push([mix(a[0], b[0], k), Math.sin(Math.PI * k) * len * lift, mix(a[2], b[2], k)]);
  }
  const d = pathOf(P, pts);
  const dash = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - cl(grow) };
  const head = P(pts[Math.min(48, Math.round(cl(grow) * 48))]);
  return (
    <g fill="none" strokeLinecap="round">
      <path d={pathOf(P, [a, b])} stroke="#000" strokeWidth={5} opacity={0.28 * cl(grow)} filter="url(#glow)" {...dash} />
      <path d={d} stroke="#fff" strokeWidth={9} opacity={0.3} filter="url(#glow)" {...dash} />
      <path d={d} stroke="#fff" strokeWidth={2.6} {...dash} />
      {grow > 0 && grow < 1 ? <circle cx={head.x} cy={head.y} r={5} fill="#fff" filter="url(#glow)" /> : null}
    </g>
  );
};
/** an upright pin: a dot on the terrain, a stem, and a boxed label that pops in */
const Pin: React.FC<{ P: Proj; p: V3; text: string; k: number; color?: string; fg?: string; up?: number; size?: number }> = ({ P, p, text, k, color = "#3f5fd0", fg = "#fff", up = 46, size = 22 }) => {
  if (k <= 0) return null;
  const q = P(p);
  const s = back(k);
  return (
    <div style={{ position: "absolute", left: q.x, top: q.y, opacity: cl(k * 3) }}>
      <div style={{ position: "absolute", left: -6, top: -6, width: 12, height: 12, borderRadius: 6, background: "#fff", boxShadow: `0 0 0 ${4 + 10 * cl(1 - k)}px rgba(255,255,255,${0.35 * cl(1.4 - k)}), 0 2px 8px rgba(0,0,0,.6)` }} />
      <div style={{ position: "absolute", left: -1, top: -up * s, width: 2, height: up * s, background: "rgba(255,255,255,.85)" }} />
      <div style={{ position: "absolute", left: 0, top: -up * s, transform: `translate(-50%,-100%) scale(${s})`, transformOrigin: "50% 100%", whiteSpace: "nowrap", background: color, color: fg, font: `700 ${size}px ${SANS}`, padding: "5px 12px 4px", boxShadow: "0 6px 18px rgba(0,0,0,.55)" }}>{text}</div>
    </div>
  );
};
/** bold capitals in a slightly tilted black strip, stamped onto the map */
const Strip: React.FC<{ x: number; y: number; text: string; k: number; rot?: number; size?: number; bg?: string; fg?: string }> = ({ x, y, text, k, rot = -3, size = 34, bg = "#0c0c10", fg = "#fff" }) =>
  k <= 0 ? null : (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${mix(1.5, 1, back(k))})`, opacity: cl(k * 4), background: bg, color: fg, font: `800 ${size}px ${SANS}`, letterSpacing: "0.04em", padding: "6px 18px 4px", whiteSpace: "nowrap", boxShadow: "0 10px 30px rgba(0,0,0,.6)" }}>{text}</div>
  );
/** an ivory box with crimson text (dates, sources) */
const Tag: React.FC<{ x: number; y: number; text: string; k: number; size?: number; inv?: boolean }> = ({ x, y, text, k, size = 30, inv }) =>
  k <= 0 ? null : (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) translateY(${(1 - ease(k)) * 16}px)`, opacity: ease(k), background: inv ? "#c1272d" : IVORY, color: inv ? "#fff" : "#c1272d", font: `700 ${size}px ${SANS}`, padding: "6px 16px 4px", whiteSpace: "nowrap", boxShadow: "0 8px 24px rgba(0,0,0,.5)" }}>{text}</div>
  );
/** words that appear one by one on their spoken moment; key words snap into inverted boxes */
const Words: React.FC<{ x: number; y: number; words: [string, number, boolean?][]; u: number; size?: number; width?: number }> = ({ x, y, words, u, size = 56, width = 900 }) => (
  <div style={{ position: "absolute", left: x, top: y, width, display: "flex", flexWrap: "wrap", gap: `${size * 0.16}px ${size * 0.3}px`, font: `700 ${size}px ${SANS}`, lineHeight: 1.18, textShadow: "0 3px 16px rgba(0,0,0,.8)" }}>
    {words.map(([w, t, hot], i) => {
      const k = cl((u - t) / 0.16);
      return (
        <span key={i} style={{ opacity: k, transform: `translateY(${(1 - ease(k)) * 10}px)`, color: hot ? "#c1272d" : "#fff", background: hot ? IVORY : "transparent", padding: hot ? "0 12px" : 0, textShadow: hot ? "none" : undefined }}>
          {w}
        </span>
      );
    })}
  </div>
);

// ------------------------------------------------------------------ the frame: graded terrain + drawn layers + type
type Shot = { sheet: Sheet; cam: Cam; wash: string; washK: number; filter: string; svg: (P: Proj) => React.ReactNode; html: (P: Proj) => React.ReactNode };
export const Frame: React.FC<{ sh: Shot; id: number }> = ({ sh, id }) => {
  const P = projector(sh.cam);
  return (
    <AbsoluteFill style={{ background: "#050406" }}>
      <ThreeCanvas key={id} width={W} height={H} flat style={{ position: "absolute", inset: 0, filter: sh.filter }}>
        <CamSet cam={sh.cam} />
        {sh.sheet === GULF ? <Terrain s={WORLD} o={GULF} y={-0.02} /> : null}
        <Terrain s={sh.sheet} />
      </ThreeCanvas>
      {/* the colour wash that makes the look: dark charcoal or deep crimson, multiplied over the terrain */}
      <AbsoluteFill style={{ background: sh.wash, mixBlendMode: "multiply", opacity: sh.washK }} />
      {/* tilt-shift: the far and near bands fall out of focus */}
      <AbsoluteFill style={{ backdropFilter: "blur(7px)", WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 12%, transparent 34%, transparent 70%, #000 92%, #000 100%)", maskImage: "linear-gradient(to bottom, #000 0%, #000 12%, transparent 34%, transparent 70%, #000 92%, #000 100%)" }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        {sh.svg(P)}
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 78% 70% at 50% 52%, transparent 34%, rgba(4,2,6,.55) 74%, rgba(2,1,3,.93) 100%)" }} />
      {sh.html(P)}
    </AbsoluteFill>
  );
};
const Header: React.FC<{ text: string; k: number }> = ({ text, k }) => (
  <div style={{ position: "absolute", left: 120, top: 176, font: `italic 700 50px ${SERIF}`, color: IVORY, opacity: ease(k), letterSpacing: "0.02em", textShadow: "0 4px 22px rgba(0,0,0,.9)", transform: `translateY(${(1 - ease(k)) * -12}px)` }}>{text}</div>
);
const Slug: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", right: 120, top: 164, font: '700 25px "Courier New", Courier, monospace', letterSpacing: "0.14em", color: "rgba(243,236,220,.7)", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{text}</div>
);
const CHARCOAL = "grayscale(0.9) contrast(1.35) brightness(1.05)";
const BLOOD = "grayscale(0.55) contrast(1.22) brightness(0.86)";

// A: diplomatic pressure --------------------------------------------------------------------------------
const BAGHDAD_W = at(WORLD, 44.4, 33.3);
const CAPITALS: { name: string; p: V3; t: number; red?: boolean }[] = [
  { name: "Washington", p: at(WORLD, -77.0, 38.9), t: 0.55 },
  { name: "London", p: at(WORLD, -0.1, 51.5), t: 1.15 },
  { name: "Paris", p: at(WORLD, 2.35, 48.85), t: 1.5 },
  { name: "Moscow", p: at(WORLD, 37.6, 55.75), t: 1.85, red: true },
  { name: "Cairo", p: at(WORLD, 31.2, 30.0), t: 2.2 },
  { name: "Riyadh", p: at(WORLD, 46.7, 24.7), t: 2.5 },
];
const shotA = (u: number, t: number): Shot => {
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [-2, 31, 20], look: [-2, 0, -0.5], fov: 34, roll: -2 },
        { t: 2.4, pos: [1.5, 27, 17.5], look: [2, 0, -0.8], fov: 33, roll: 1 },
        { t: 4.3, pos: [5.5, 21, 14], look: [5.5, 0, -1.2], fov: 32, roll: 2 },
      ],
      u,
    ),
    t,
    0.0025,
  );
  return {
    sheet: WORLD,
    cam,
    wash: "#5a6072",
    washK: 0.8,
    filter: CHARCOAL,
    svg: (P) => (
      <>
        {CAPITALS.map((c) => (
          <Route key={c.name} P={P} a={c.p} b={BAGHDAD_W} grow={(u - c.t) / 1.05} lift={c.name === "Washington" ? 0.16 : 0.24} />
        ))}
        <Ring P={P} c={BAGHDAD_W} r={0.5 + 0.12 * Math.sin(u * 4)} grow={(u - 2.2) / 0.5} spin={u * 0.5} n={20} w={0.035} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Five months of pressure" k={(u - 0.1) / 0.5} />
        {CAPITALS.map((c) => (
          <Pin key={c.name} P={P} p={c.p} text={c.name} k={(u - c.t + 0.15) / 0.3} color={c.red ? "#c1272d" : "#3f5fd0"} />
        ))}
        <Pin P={P} p={BAGHDAD_W} text="Baghdad" k={(u - 2.3) / 0.3} color="#0c0c10" up={62} size={26} />
        <Tag x={P(BAGHDAD_W).x + 210} y={P(BAGHDAD_W).y - 14} text="Diplomatic pressure" k={(u - 3.0) / 0.35} size={26} />
        <Slug text="ARCHIVE 04 // AUG 1990 - JAN 1991" />
      </>
    ),
  };
};

// B: sanctions ---------------------------------------------------------------------------------------
const IRAQ_C = at(GULF, 43.9, 33.1);
export const shotB = (u: number, t: number): Shot => {
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [IRAQ_C[0] + 0.3, 5.4, IRAQ_C[2] + 3.6], look: [IRAQ_C[0], 0, IRAQ_C[2] + 0.1], fov: 34, roll: -4 },
        { t: 2.2, pos: [IRAQ_C[0] - 0.2, 4.7, IRAQ_C[2] + 3.2], look: [IRAQ_C[0], 0, IRAQ_C[2] + 0.1], fov: 33, roll: -1 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const iraq = outline(GULF, "iraq");
  return {
    sheet: GULF,
    cam,
    wash: "#9a2c26",
    washK: 0.8,
    filter: BLOOD,
    svg: (P) => (
      <>
        <path d={pathOf(P, iraq, true)} fill="#c1272d" opacity={0.3 * ease(u / 0.4)} />
        <Border P={P} pts={iraq} grow={u / 0.7} w={2.6} />
        <Ring P={P} c={IRAQ_C} r={1.36} grow={(u - 0.25) / 0.6} spin={u * 0.22} n={60} w={0.045} />
      </>
    ),
    html: (P) => (
      <>
        <Strip x={P(IRAQ_C).x} y={P(IRAQ_C).y - 10} text="IRAQ" k={(u - 0.15) / 0.25} size={40} />
        <Strip x={520} y={742} text="ECONOMIC SANCTIONS" k={(u - 0.55) / 0.25} rot={-4} size={50} bg={IVORY} fg="#c1272d" />
        <Tag x={500} y={826} text="UN Resolution 661 · 6 Aug 1990" k={(u - 1.0) / 0.3} size={24} inv />
        <Slug text="ARCHIVE 05 // EMBARGO" />
      </>
    ),
  };
};

// C: the coalition builds up --------------------------------------------------------------------------
const BASES: { name: string; p: V3; t: number }[] = [
  { name: "Hafar al-Batin", p: at(GULF, 45.97, 28.43), t: 0.5 },
  { name: "King Khalid Mil. City", p: at(GULF, 45.53, 27.9), t: 0.95 },
  { name: "Dhahran", p: at(GULF, 50.11, 26.29), t: 1.4 },
  { name: "Riyadh", p: at(GULF, 46.7, 24.7), t: 1.85 },
];
const BORDER_S: V3[] = [[39.2, 32.15], [40.4, 31.95], [42.08, 31.1], [44.72, 29.2], [46.55, 29.1], [47.45, 28.99], [47.7, 28.53], [48.42, 28.55]].map(([lo, la]) => at(GULF, lo, la));
export const shotC = (u: number, t: number): Shot => {
  const f = at(GULF, 46.2, 28.5);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [f[0] - 1.1, 1.25, f[2] + 2.0], look: [f[0] - 0.5, 0, f[2] - 0.1], fov: 36, roll: 3 },
        { t: 3.7, pos: [f[0] + 0.1, 1.55, f[2] + 2.5], look: [f[0] + 0.35, 0, f[2] - 0.35], fov: 34, roll: -1 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const kuwait = outline(GULF, "kuwait");
  // arrows of arriving forces: short routes from the south and the sea toward the border
  const flows: [V3, V3, number][] = [
    [at(GULF, 46.7, 24.7), at(GULF, 45.53, 27.9), 1.2],
    [at(GULF, 50.11, 26.29), at(GULF, 47.3, 28.3), 1.6],
    [at(GULF, 42.5, 26.3), at(GULF, 44.3, 28.9), 2.0],
  ];
  return {
    sheet: GULF,
    cam,
    wash: "#8a3028",
    washK: 0.72,
    filter: BLOOD,
    svg: (P) => (
      <>
        <path d={pathOf(P, kuwait, true)} fill="#c1272d" opacity={0.5} />
        <Border P={P} pts={BORDER_S} close={false} grow={u / 1.1} w={3.2} />
        {flows.map(([a, b, s], i) => (
          <Route key={i} P={P} a={a} b={b} grow={(u - s) / 0.9} lift={0.12} />
        ))}
      </>
    ),
    html: (P) => (
      <>
        {BASES.map((b) => (
          <Pin key={b.name} P={P} p={b.p} text={b.name} k={(u - b.t) / 0.3} up={b.name === "Hafar al-Batin" ? 104 : 46} />
        ))}
        <Pin P={P} p={at(GULF, 44.4, 33.3)} text="Iraq" k={(u - 0.2) / 0.3} color="#0c0c10" up={30} />
        <Strip x={1340} y={760} text="35-NATION COALITION" k={(u - 2.3) / 0.25} rot={-3} size={46} bg="#f2c23a" fg="#14100c" />
        <Slug text="ARCHIVE 06 // SAUDI BORDER" />
      </>
    ),
  };
};

// D: five months, and no step back -----------------------------------------------------------------------
const shotD = (u: number, t: number): Shot => {
  const f = at(GULF, 45.6, 31.2);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [f[0] - 1.2, 2.5, f[2] + 4.6], look: [f[0], 0, f[2]], fov: 36, roll: -5 },
        { t: 4.5, pos: [f[0] - 0.4, 3.0, f[2] + 4.0], look: [f[0], 0, f[2]], fov: 34, roll: -2 },
        { t: 9.5, pos: [f[0] + 0.5, 3.8, f[2] + 3.4], look: [f[0], 0, f[2] - 0.1], fov: 32, roll: 1 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const pulse = 1 + 0.02 * Math.sin(u * 3);
  const big = back((u - 0.55) / 0.4);
  const out = 1 - ease((u - 4.6) / 0.4); // the number clears for the sentence
  return {
    sheet: GULF,
    cam,
    wash: "#7a1f1c",
    washK: 0.9,
    filter: "grayscale(0.6) contrast(1.25) brightness(0.6)",
    svg: (P) => (
      <>
        <Border P={P} pts={outline(GULF, "iraq")} grow={u / 1.2} w={2} color="#e0364a" />
        <Ring P={P} c={f} r={2.3 * pulse} grow={(u - 0.1) / 0.8} spin={u * 0.12} n={52} w={0.055} />
      </>
    ),
    html: () => (
      <>
        <div style={{ position: "absolute", left: 30, top: 172, font: `700 20px ${SANS}`, color: "rgba(255,255,255,.6)", marginLeft: 90 }}>2 Aug 1990 invasion · 15 Jan 1991 UN deadline</div>
        {u > 0.55 && out > 0 ? (
          <div style={{ position: "absolute", left: 0, right: 0, top: 388, textAlign: "center", font: `800 236px ${SANS}`, color: "#fff", letterSpacing: "-0.03em", lineHeight: 1, opacity: cl((u - 0.55) * 8) * out, transform: `scale(${mix(1.25, 1, big) * (1 + 0.012 * u)})`, textShadow: "0 12px 50px rgba(0,0,0,.75)" }}>5 months</div>
        ) : null}
        <Tag x={1390} y={368} text="Aug 1990 → Jan 1991" k={Math.min((u - 1.0) / 0.3, out * 3)} />
        <Tag x={960} y={676} text="at no point" k={Math.min((u - 2.0) / 0.25, out * 3)} size={40} inv />
        <Words
          x={330}
          y={400}
          width={1300}
          size={74}
          u={u}
          words={[
            ["No", 5.0], ["attempt", 5.3], ["to", 5.9], ["back down", 6.2, true], ["or", 7.2], ["defuse", 7.5, true], ["the", 8.1], ["situation.", 8.3],
          ]}
        />
        <Slug text="ARCHIVE 07 // BAGHDAD" />
      </>
    ),
  };
};

export const GulfMapFilm: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const ok = useSheets([GULF, WORLD]);
  const f = useCurrentFrame();
  if (!fonts || !ok) return <AbsoluteFill style={{ background: "#000" }} />;
  const s = T0 + f / FPS;
  const i = s < CUTS[1] ? 0 : s < CUTS[2] ? 1 : s < CUTS[3] ? 2 : 3;
  const u = s - CUTS[i];
  const sh = [shotA, shotB, shotC, shotD][i](u, s);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Frame sh={sh} id={i} />
      <Bars />
      {audio ? <Audio src={staticFile("vo82.mp3")} startFrom={MAP_START} /> : null}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ part 3 map shots (35.7 s onward)
// title card: "Why didn't Iraq back down in the face of all of this?" over the dark terrain
export const shotTitle = (u: number, t: number): Shot => {
  const f = at(GULF, 45.0, 31.5);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [f[0] + 0.8, 4.6, f[2] + 4.4], look: [f[0], 0, f[2]], fov: 34, roll: 4 },
        { t: 4, pos: [f[0] + 0.2, 3.6, f[2] + 3.6], look: [f[0], 0, f[2]], fov: 33, roll: 1 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const line1: [string, number][] = [["Why", 0.05], ["didn\u2019t", 0.3], ["Iraq", 0.65], ["back", 0.95], ["down", 1.2]];
  const line2: [string, number][] = [["in", 1.6], ["the", 1.75], ["face", 1.9], ["of", 2.2], ["all", 2.35], ["of", 2.6], ["this?", 2.75]];
  const word = (w: string, at0: number, i: number, hot?: boolean) => {
    const k = cl((u - at0) / 0.18);
    return (
      <span key={i} style={{ display: "inline-block", marginRight: "0.26em", opacity: k, transform: `translateY(${(1 - ease(k)) * 18}px)`, color: hot ? "#e0364a" : IVORY }}>
        {w}
      </span>
    );
  };
  return {
    sheet: GULF,
    cam,
    wash: "#5a1614",
    washK: 0.92,
    filter: "grayscale(0.7) contrast(1.25) brightness(0.55)",
    svg: (P) => <Border P={P} pts={outline(GULF, "iraq")} grow={u / 1.6} w={2} color="#e0364a" />,
    html: () => (
      <>
        <div style={{ position: "absolute", left: 0, right: 0, top: 356, textAlign: "center", textShadow: "0 8px 40px rgba(0,0,0,.9)" }}>
          <div style={{ height: 3, width: 520 * ease(u / 0.5), background: "#d9b25a", margin: "0 auto 26px" }} />
          <div style={{ font: `700 112px ${SERIF}`, letterSpacing: "0.01em", lineHeight: 1.1 }}>{line1.map(([w, a], i) => word(w, a, i, w === "back" || w === "down"))}</div>
          <div style={{ font: `italic 400 58px ${SERIF}`, marginTop: 18 }}>{line2.map(([w, a], i) => word(w, a, i))}</div>
        </div>
        <Slug text="CHAPTER 01 // THE QUESTION" />
      </>
    ),
  };
};
// "Due to its previous war with Iran," : the long border lights up, clashes flash along it
const IRAN_BORDER: V3[] = [[44.8, 37.15], [45.0, 36.5], [45.4, 35.95], [46.0, 35.7], [46.3, 35.1], [45.7, 34.55], [45.4, 33.95], [46.2, 32.95], [47.4, 32.4], [47.85, 31.8], [47.7, 31.0], [48.0, 30.45], [48.55, 29.95]].map(([lo, la]) => at(GULF, lo, la));
export const shotIran = (u: number, t: number): Shot => {
  const f = at(GULF, 46.6, 33.2);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [f[0] - 0.6, 2.6, f[2] + 3.3], look: [f[0], 0, f[2]], fov: 36, roll: -5 },
        { t: 2.1, pos: [f[0] + 0.2, 2.2, f[2] + 2.9], look: [f[0] + 0.1, 0, f[2] - 0.1], fov: 34, roll: -2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const clashes: [number, number][] = [[2, 0.5], [5, 0.75], [8, 1.0], [10, 1.25], [6, 1.5]];
  return {
    sheet: GULF,
    cam,
    wash: "#8a2620",
    washK: 0.82,
    filter: BLOOD,
    svg: (P) => (
      <>
        <path d={pathOf(P, outline(GULF, "iraq"), true)} fill="#c1272d" opacity={0.26} />
        <path d={pathOf(P, outline(GULF, "iran"), true)} fill="#1c2a55" opacity={0.3 * ease(u / 0.5)} />
        <Border P={P} pts={IRAN_BORDER} close={false} grow={u / 0.9} w={3.4} />
        {clashes.map(([i, at0], j) => {
          const k = (u - at0) / 0.55;
          if (k <= 0 || k >= 1) return null;
          const q = P(IRAN_BORDER[i]);
          return (
            <g key={j} opacity={1 - k}>
              <circle cx={q.x} cy={q.y} r={10 + 70 * ease(k)} fill="none" stroke="#fff" strokeWidth={5 * (1 - k)} />
              <circle cx={q.x} cy={q.y} r={18 * (1 - k)} fill="#fff" filter="url(#glow)" />
            </g>
          );
        })}
      </>
    ),
    html: (P) => (
      <>
        <Strip x={P(at(GULF, 43.3, 32.8)).x} y={P(at(GULF, 43.3, 32.8)).y} text="IRAQ" k={(u - 0.1) / 0.25} size={40} />
        <Strip x={P(at(GULF, 51.5, 33.0)).x} y={P(at(GULF, 51.5, 33.0)).y} text="IRAN" k={(u - 0.9) / 0.25} rot={3} size={40} />
        <Tag x={1380} y={760} text={"Iran\u2013Iraq War · 1980\u20131988"} k={(u - 1.1) / 0.3} size={34} />
        <Slug text="ARCHIVE 08 // THE LAST WAR" />
      </>
    ),
  };
};
// ------------------------------------------------------------------ part 4 map shots (54.9 s onward)
const KUWAIT_CITY = at(GULF, 47.98, 29.37);
const RUMAILA: V3[] = Array.from({ length: 20 }, (_, i) => {
  const a = (i / 20) * Math.PI * 2;
  return at(GULF, 47.36 + 0.17 * Math.cos(a) + 0.05 * Math.sin(a), 30.33 + 0.36 * Math.sin(a));
});
// "...of stealing oil from right underneath it": the oil field on the border, drained from the Kuwaiti side
export const shotOil = (u: number, t: number): Shot => {
  const f = at(GULF, 47.5, 30.0);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [f[0] - 0.2, 0.85, f[2] + 1.0], look: [f[0], 0, f[2] - 0.03], fov: 36, roll: 5 },
        { t: 3.1, pos: [f[0] + 0.03, 0.7, f[2] + 0.82], look: [f[0], 0, f[2] - 0.05], fov: 34, roll: 2 },
      ],
      u,
    ),
    t,
    0.002,
  );
  const kuwait = outline(GULF, "kuwait");
  const fc = at(GULF, 47.36, 30.33);
  const taps: V3[] = [at(GULF, 47.62, 29.98), at(GULF, 47.8, 29.86), at(GULF, 47.52, 29.82)];
  return {
    sheet: GULF,
    cam,
    wash: "#7a2a1c",
    washK: 0.8,
    filter: BLOOD,
    svg: (P) => (
      <>
        <path d={pathOf(P, outline(GULF, "iraq"), true)} fill="#c1272d" opacity={0.2} />
        <path d={pathOf(P, kuwait, true)} fill="#3f8f5a" opacity={0.3} />
        <Border P={P} pts={kuwait} grow={u / 0.6} w={2.6} color="#f4f1ea" />
        <path d={pathOf(P, RUMAILA, true)} fill="#0b0708" opacity={0.85 * ease(u / 0.5)} stroke="#f2b23a" strokeWidth={3} filter="url(#glow)" />
        <Ring P={P} c={fc} r={0.13} grow={(u - 0.2) / 0.6} spin={u * 0.5} n={40} w={0.008} color="#f2b23a" />
        {taps.map((a, i) => (
          <Route key={i} P={P} a={a} b={[fc[0], 0, fc[2] + (i - 1) * 0.03]} grow={(u - 1.0 - i * 0.3) / 0.7} lift={0.04} />
        ))}
      </>
    ),
    html: (P) => (
      <>
        <Pin P={P} p={fc} text="Rumaila oil field" k={(u - 0.4) / 0.3} color="#f2b23a" fg="#14080c" up={150} size={30} />
        <Strip x={P(at(GULF, 46.1, 31.0)).x} y={P(at(GULF, 46.1, 31.0)).y} text="IRAQ" k={(u - 0.1) / 0.25} size={38} />
        <Strip x={P(at(GULF, 47.75, 29.3)).x} y={P(at(GULF, 47.75, 29.3)).y} text="KUWAIT" k={(u - 0.3) / 0.25} rot={3} size={38} />
        <Strip x={1300} y={300} text={"\u201CSTOLEN OIL\u201D"} k={(u - 1.5) / 0.25} rot={-4} size={54} bg="#c1272d" fg="#fff" />
        <Tag x={1300} y={372} text={"Iraq\u2019s accusation \u00B7 July 1990"} k={(u - 1.8) / 0.3} size={30} />
        <Slug text="ARCHIVE 12 // THE BORDER FIELD" />
      </>
    ),
  };
};
// "and Kuwait was conquered in no time at all."
export const shotConquest = (u: number, t: number): Shot => {
  const f = at(GULF, 47.5, 29.6);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [f[0] - 0.5, 1.9, f[2] + 1.5], look: [f[0], 0, f[2] - 0.15], fov: 36, roll: -6 },
        { t: 1.6, pos: [f[0] + 0.05, 0.8, f[2] + 0.95], look: [f[0] + 0.05, 0, f[2] - 0.02], fov: 34, roll: -2 },
        { t: 3.3, pos: [f[0] + 0.1, 0.72, f[2] + 0.86], look: [f[0] + 0.05, 0, f[2] - 0.02], fov: 33, roll: -1 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const kuwait = outline(GULF, "kuwait");
  const starts: V3[] = [at(GULF, 46.75, 30.75), at(GULF, 47.55, 30.6), at(GULF, 46.45, 29.95)];
  const taken = ease((u - 0.9) / 0.9);
  return {
    sheet: GULF,
    cam,
    wash: "#8a2620",
    washK: 0.84,
    filter: BLOOD,
    svg: (P) => (
      <>
        <path d={pathOf(P, outline(GULF, "iraq"), true)} fill="#c1272d" opacity={0.3} />
        <path d={pathOf(P, kuwait, true)} fill="#3f8f5a" opacity={0.32 * (1 - taken)} />
        <path d={pathOf(P, kuwait, true)} fill="#e0262e" opacity={0.62 * taken} filter="url(#glow)" />
        <Border P={P} pts={kuwait} grow={1} w={2.8} color={taken > 0.5 ? "#ffd0c8" : "#f4f1ea"} />
        {starts.map((a, i) => (
          <Route key={i} P={P} a={a} b={[KUWAIT_CITY[0] - 0.05 + i * 0.02, 0, KUWAIT_CITY[2] - 0.03 * i]} grow={(u - 0.15 - i * 0.2) / 0.8} lift={0.04} />
        ))}
      </>
    ),
    html: (P) => (
      <>
        <Pin P={P} p={KUWAIT_CITY} text="Kuwait City" k={(u - 0.5) / 0.3} up={70} size={28} />
        <Strip x={P(at(GULF, 45.9, 30.9)).x} y={P(at(GULF, 45.9, 30.9)).y} text="IRAQ" k={u / 0.25} size={38} />
        <Strip x={1240} y={330} text="CONQUERED" k={(u - 1.7) / 0.22} rot={-5} size={84} bg="#c1272d" fg="#fff" />
        <Tag x={1240} y={430} text={"2\u20134 August 1990 \u00B7 about two days"} k={(u - 2.0) / 0.3} size={32} />
        <Slug text="ARCHIVE 14 // KUWAIT" />
      </>
    ),
  };
};