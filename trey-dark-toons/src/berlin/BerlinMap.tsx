// Vertical 9:16 (1080x1920) satellite map scenes for "Berlin, November 9, 1989" Short.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import type { V3 } from "../inkbeat/types";

const W = 1080, H = 1920;
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const SERIF = 'Georgia, "Times New Roman", serif';
const CRIMSON = "#e0364a", IVORY = "#f4f1ea", GOLD = "#d9b25a";

export const cl = (x: number) => Math.max(0, Math.min(1, x));
export const ease = (x: number) => {
  const t = cl(x);
  return t * t * (3 - 2 * t);
};
const back = (x: number) => {
  const t = cl(x);
  return 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixV = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

const mx = (lon: number) => (lon + 180) / 360;
const my = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;

export type MapSheet = { file: string; x0: number; x1: number; y0: number; y1: number; cx: number; cy: number; scale: number };

export const BERLIN: MapSheet = {
  file: "maps/berlin_sat.jpg",
  x0: 4397 / 8192,
  x1: 4405 / 8192,
  y0: 2683 / 8192,
  y1: 2691 / 8192,
  cx: 4401 / 8192,
  cy: 2687 / 8192,
  scale: 8000,
};

export const atMap = (s: MapSheet, lon: number, lat: number, h = 0): V3 => [(mx(lon) - s.cx) * s.scale, h, (my(lat) - s.cy) * s.scale];

export type MapCam = { pos: V3; look: V3; fov: number; roll?: number };
export type MapKey = MapCam & { t: number };

const camAt = (keys: MapKey[], u: number): MapCam => {
  let i = 0;
  while (i < keys.length - 2 && u >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)];
  const k = b.t > a.t ? ease((u - a.t) / (b.t - a.t)) : 0;
  return { pos: mixV(a.pos, b.pos, k), look: mixV(a.look, b.look, k), fov: mix(a.fov, b.fov, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k) };
};

const drift = (c: MapCam, t: number, amp: number): MapCam => {
  const d = Math.hypot(c.pos[0] - c.look[0], c.pos[1] - c.look[1], c.pos[2] - c.look[2]);
  const n = (a: number, b: number, p: number) => Math.sin(t * a + p) * 0.6 + Math.sin(t * b + p * 1.7) * 0.4;
  return {
    ...c,
    look: [c.look[0] + n(1.1, 2.2, 1) * amp * d, c.look[1], c.look[2] + n(0.9, 2.3, 3) * amp * d],
    roll: (c.roll ?? 0) + n(0.7, 1.5, 5) * amp * 18,
  };
};

const setCam = (c: THREE.PerspectiveCamera, cam: MapCam) => {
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

const CamSet: React.FC<{ cam: MapCam }> = ({ cam }) => {
  const { camera } = useThree();
  setCam(camera as THREE.PerspectiveCamera, cam);
  return null;
};

type Proj = (p: V3) => { x: number; y: number; s: number; ok: boolean };
const projector = (cam: MapCam): Proj => {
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

const texStore = new Map<string, THREE.Texture>();
export const useBerlinSheets = (sheets: MapSheet[]) => {
  const [ok, setOk] = React.useState(() => sheets.every((s) => texStore.has(s.file)));
  React.useEffect(() => {
    if (sheets.every((s) => texStore.has(s.file))) return setOk(true);
    const h = delayRender("berlin satellite sheets");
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

const Terrain: React.FC<{ s: MapSheet }> = ({ s }) => {
  const w = (s.x1 - s.x0) * s.scale, h = (s.y1 - s.y0) * s.scale;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[((s.x0 + s.x1) / 2 - s.cx) * s.scale, 0, ((s.y0 + s.y1) / 2 - s.cy) * s.scale]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texStore.get(s.file)} toneMapped={false} />
    </mesh>
  );
};

// ------------------------------------------------------------------ 9:16 SVG & HTML overlays
const pathOf = (P: Proj, pts: V3[], close = false) => {
  let d = "";
  pts.forEach((p, i) => {
    const q = P(p);
    d += (i ? "L" : "M") + q.x.toFixed(1) + "," + q.y.toFixed(1);
  });
  return d + (close ? "Z" : "");
};

const Border: React.FC<{ P: Proj; pts: V3[]; grow?: number; close?: boolean; w?: number; color?: string; op?: number }> = ({ P, pts, grow = 1, close = false, w = 4, color = "#f97316", op = 1 }) => {
  const d = pathOf(P, pts, close);
  const dash = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - cl(grow) };
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round" opacity={op}>
      <path d={d} stroke={color} strokeWidth={w * 3.5} opacity={0.55} filter="url(#glow)" {...dash} />
      <path d={d} stroke="#fffbeb" strokeWidth={w} {...dash} />
    </g>
  );
};

const Route: React.FC<{ P: Proj; a: V3; b: V3; grow: number; lift?: number; color?: string }> = ({ P, a, b, grow, lift = 0.2, color = "#fff" }) => {
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const pts: V3[] = [];
  for (let i = 0; i <= 44; i++) {
    const k = i / 44;
    pts.push([mix(a[0], b[0], k), Math.sin(Math.PI * k) * len * lift, mix(a[2], b[2], k)]);
  }
  const d = pathOf(P, pts);
  const dash = { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - cl(grow) };
  const head = P(pts[Math.min(44, Math.round(cl(grow) * 44))]);
  return (
    <g fill="none" strokeLinecap="round">
      <path d={pathOf(P, [a, b])} stroke="#000" strokeWidth={5} opacity={0.3 * cl(grow)} filter="url(#glow)" {...dash} />
      <path d={d} stroke={color} strokeWidth={9} opacity={0.35} filter="url(#glow)" {...dash} />
      <path d={d} stroke={color} strokeWidth={3} {...dash} />
      {grow > 0 && grow < 1 ? <circle cx={head.x} cy={head.y} r={5.5} fill="#fff" filter="url(#glow)" /> : null}
    </g>
  );
};

const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string }> = ({ P, c, r, grow, spin = 0, n = 40, w = 0.04, color = CRIMSON }) => {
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

const Pin: React.FC<{ P: Proj; p: V3; text: string; k: number; color?: string; fg?: string; up?: number; size?: number }> = ({ P, p, text, k, color = "#c1272d", fg = "#fff", up = 50, size = 24 }) => {
  if (k <= 0) return null;
  const q = P(p);
  const s = back(k);
  return (
    <div style={{ position: "absolute", left: q.x, top: q.y, opacity: cl(k * 3) }}>
      <div style={{ position: "absolute", left: -6, top: -6, width: 12, height: 12, borderRadius: 6, background: "#fff", boxShadow: `0 0 0 ${4 + 10 * cl(1 - k)}px rgba(255,255,255,${0.35 * cl(1.4 - k)}), 0 2px 8px rgba(0,0,0,.65)` }} />
      <div style={{ position: "absolute", left: -1, top: -up * s, width: 2, height: up * s, background: "rgba(255,255,255,.85)" }} />
      <div style={{ position: "absolute", left: 0, top: -up * s, transform: `translate(-50%,-100%) scale(${s})`, transformOrigin: "50% 100%", whiteSpace: "nowrap", background: color, color: fg, font: `700 ${size}px ${SANS}`, padding: "5px 14px 4px", boxShadow: "0 6px 18px rgba(0,0,0,.6)" }}>{text}</div>
    </div>
  );
};

const Strip: React.FC<{ x: number; y: number; text: string; k: number; rot?: number; size?: number; bg?: string; fg?: string }> = ({ x, y, text, k, rot = -3, size = 32, bg = "#0c0c10", fg = "#fff" }) =>
  k <= 0 ? null : (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${mix(1.45, 1, back(k))})`, opacity: cl(k * 4), background: bg, color: fg, font: `800 ${size}px ${SANS}`, letterSpacing: "0.04em", padding: "6px 18px 4px", whiteSpace: "nowrap", boxShadow: "0 10px 30px rgba(0,0,0,.65)" }}>{text}</div>
  );

const Tag: React.FC<{ x: number; y: number; text: string; k: number; size?: number; inv?: boolean }> = ({ x, y, text, k, size = 26, inv }) =>
  k <= 0 ? null : (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) translateY(${(1 - ease(k)) * 16}px)`, opacity: ease(k), background: inv ? "#c1272d" : IVORY, color: inv ? "#fff" : "#c1272d", font: `700 ${size}px ${SANS}`, padding: "6px 16px 4px", whiteSpace: "nowrap", boxShadow: "0 8px 24px rgba(0,0,0,.55)" }}>{text}</div>
  );

const Header: React.FC<{ text: string; k: number }> = ({ text, k }) => (
  <div style={{ position: "absolute", left: 48, top: 120, font: `italic 700 44px ${SERIF}`, color: IVORY, opacity: ease(k), letterSpacing: "0.02em", textShadow: "0 4px 22px rgba(0,0,0,.9)", transform: `translateY(${(1 - ease(k)) * -12}px)` }}>{text}</div>
);

const Slug: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", right: 44, top: 64, font: '700 22px "Courier New", Courier, monospace', letterSpacing: "0.14em", color: "rgba(243,236,220,.74)", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{text}</div>
);

export type MapShot = { sheet: MapSheet; cam: MapCam; wash: string; washK: number; filter: string; svg: (P: Proj) => React.ReactNode; html: (P: Proj) => React.ReactNode };

export const BerlinMapFrame: React.FC<{ sh: MapShot; id: number }> = ({ sh, id }) => {
  const P = projector(sh.cam);
  return (
    <AbsoluteFill style={{ background: "#050406" }}>
      <ThreeCanvas key={id} width={W} height={H} flat style={{ position: "absolute", inset: 0, filter: sh.filter }}>
        <CamSet cam={sh.cam} />
        <Terrain s={sh.sheet} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: sh.wash, mixBlendMode: "multiply", opacity: sh.washK }} />
      <AbsoluteFill style={{ backdropFilter: "blur(6px)", WebkitMaskImage: "linear-gradient(to bottom, #000 0%, #000 10%, transparent 28%, transparent 74%, #000 92%, #000 100%)", maskImage: "linear-gradient(to bottom, #000 0%, #000 10%, transparent 28%, transparent 74%, #000 92%, #000 100%)" }} />
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        {sh.svg(P)}
      </svg>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 78% 70% at 50% 48%, transparent 34%, rgba(4,2,6,.55) 74%, rgba(2,1,3,.92) 100%)" }} />
      {sh.html(P)}
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ Geography of Divided Berlin
const WALL_LINE: V3[] = [
  [13.385, 52.592], [13.395, 52.568], [13.3987, 52.554], [13.391, 52.536], [13.379, 52.526],
  [13.3777, 52.5163], [13.3765, 52.509], [13.3904, 52.5075], [13.412, 52.505], [13.445, 52.501],
  [13.462, 52.49], [13.492, 52.472], [13.52, 52.442],
].map(([lo, la]) => atMap(BERLIN, lo, la));

const WEST_POLY: V3[] = [
  [13.24, 52.595], [13.385, 52.592], [13.395, 52.568], [13.3987, 52.554], [13.391, 52.536],
  [13.379, 52.526], [13.3777, 52.5163], [13.3765, 52.509], [13.3904, 52.5075], [13.412, 52.505],
  [13.445, 52.501], [13.462, 52.49], [13.492, 52.472], [13.48, 52.42], [13.26, 52.415],
].map(([lo, la]) => atMap(BERLIN, lo, la));

const BORNHOLMER = atMap(BERLIN, 13.3987, 52.554);
const BRANDENBURG = atMap(BERLIN, 13.3777, 52.5163);
const CHECKPOINT = atMap(BERLIN, 13.3904, 52.5075);

const CHARCOAL = "grayscale(0.9) contrast(1.35) brightness(1.0)";
const BLOOD = "grayscale(0.55) contrast(1.24) brightness(0.84)";

// Shot B (4.14 - 10.06 s): "November 9th, 1989. For twenty-eight years, concrete split East and West Berlin in half."
export const shotBerlinDivide = (u: number, t: number): MapShot => {
  const c = atMap(BERLIN, 13.392, 52.522);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.5, 4.9, c[2] + 3.0], look: [c[0], 0, c[2] - 0.08], fov: 48, roll: -5 },
        { t: 2.0, pos: [c[0] + 0.1, 3.5, c[2] + 2.3], look: [c[0], 0, c[2] - 0.12], fov: 44, roll: -1 },
        { t: 5.92, pos: [c[0] + 0.4, 2.8, c[2] + 1.85], look: [c[0], 0, c[2] - 0.14], fov: 42, roll: 2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const wallSplit = ease((u - 1.9) / 1.1);
  return {
    sheet: BERLIN,
    cam,
    wash: "#6b2626",
    washK: 0.78,
    filter: BLOOD,
    svg: (P) => (
      <>
        <path d={pathOf(P, WEST_POLY, true)} fill="#22457a" opacity={0.28 * wallSplit} />
        <Border P={P} pts={WALL_LINE} grow={ease((u - 0.35) / 2.2)} w={4.5} color="#f97316" />
        <Ring P={P} c={BRANDENBURG} r={0.26} grow={(u - 2.2) / 0.5} spin={u * 0.45} n={24} w={0.024} color={GOLD} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="November 9, 1989" k={(u - 0.06) / 0.35} />
        <Strip x={280} y={770} text="WEST BERLIN" k={(u - 4.35) / 0.25} rot={-3} size={32} bg="#1f3d7a" fg="#fff" />
        <Strip x={795} y={650} text="EAST BERLIN" k={(u - 3.82) / 0.25} rot={2} size={32} bg="#b82424" fg="#fff" />
        <Tag x={P(BRANDENBURG).x + 90} y={Math.min(1100, P(BRANDENBURG).y + 110)} text={"1961\u20131989 \u00B7 28 YEARS"} k={(u - 2.04) / 0.28} size={26} inv />
        <Slug text="ARCHIVE 01 // DIVIDED BERLIN" />
      </>
    ),
  };
};

// Shot H (32.96 - 38.54 s): "Twenty thousand citizens flooded Bornholmer Strasse, Checkpoint Charlie, and the Brandenburg Gate."
export const shotBerlinSurge = (u: number, t: number): MapShot => {
  const f = atMap(BERLIN, 13.392, 52.528);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [f[0] + 0.7, 3.8, f[2] + 2.75], look: [f[0], 0, f[2] - 0.05], fov: 48, roll: 4 },
        { t: 2.6, pos: [f[0] + 0.15, 3.2, f[2] + 2.35], look: [f[0] - 0.04, 0, f[2] - 0.06], fov: 45, roll: 1 },
        { t: 5.58, pos: [f[0] - 0.2, 2.8, f[2] + 2.05], look: [f[0] - 0.06, 0, f[2] - 0.08], fov: 43, roll: -2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const flows: [V3, V3, number][] = [
    [atMap(BERLIN, 13.445, 52.558), BORNHOLMER, 0.4],
    [atMap(BERLIN, 13.455, 52.542), BORNHOLMER, 0.9],
    [atMap(BERLIN, 13.448, 52.512), CHECKPOINT, 1.8],
    [atMap(BERLIN, 13.44, 52.522), BRANDENBURG, 2.8],
  ];
  return {
    sheet: BERLIN,
    cam,
    wash: "#8a2622",
    washK: 0.76,
    filter: BLOOD,
    svg: (P) => (
      <>
        <Border P={P} pts={WALL_LINE} grow={1} w={3.8} color="#e0364a" />
        {flows.map(([a, b, s], i) => (
          <Route key={i} P={P} a={a} b={b} grow={(u - s) / 1.0} lift={0.14} color="#ffe8a8" />
        ))}
        <Ring P={P} c={BORNHOLMER} r={0.2 + 0.04 * Math.sin(u * 5)} grow={(u - 1.45) / 0.45} spin={u * 0.5} n={20} w={0.025} color={GOLD} />
        <Ring P={P} c={CHECKPOINT} r={0.18} grow={(u - 2.9) / 0.45} spin={-u * 0.4} n={18} w={0.022} color="#fff" />
        <Ring P={P} c={BRANDENBURG} r={0.2} grow={(u - 4.2) / 0.45} spin={u * 0.4} n={20} w={0.024} color={GOLD} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Crowds converge on the Wall" k={(u - 0.05) / 0.35} />
        <Strip x={340} y={295} text="20,000+ AT THE WALL" k={(u - 0.25) / 0.22} rot={-3} size={34} bg={IVORY} fg="#c1272d" />
        <Pin P={P} p={BORNHOLMER} text={"Bornholmer Stra\u00dfe"} k={(u - 1.56) / 0.25} color="#c1272d" up={42} size={24} />
        <Pin P={P} p={CHECKPOINT} text="Checkpoint Charlie" k={(u - 2.98) / 0.25} color="#284894" up={38} size={23} />
        <Pin P={P} p={BRANDENBURG} text="Brandenburg Gate" k={(u - 4.3) / 0.25} color="#d99a1e" fg="#14100c" up={96} size={24} />
        <Slug text="ARCHIVE 04 // 21:00 CET" />
      </>
    ),
  };
};

// Shot L (49.52 - 52.90 s): "...twenty-eight years of division in a single night."
export const shotBerlinEpilogue = (u: number, t: number): MapShot => {
  const c = atMap(BERLIN, 13.385, 52.52);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.3, 2.7, c[2] + 2.1], look: c, fov: 46, roll: 3 },
        { t: 3.38, pos: [c[0] + 0.2, 4.1, c[2] + 2.9], look: c, fov: 44, roll: 0 },
      ],
      u,
    ),
    t,
    0.0025,
  );
  const fadeWall = 1 - ease((u - 0.2) / 1.5);
  const words: [string, number, boolean?][] = [
    ["One", 0.02], ["unbriefed", 0.16, true], ["sentence", 0.32], ["ended", 0.48], ["28", 0.65, true], ["years", 0.82],
    ["of", 1.0], ["division", 1.15], ["in", 1.35], ["a", 1.48], ["single", 1.62, true], ["night.", 1.85],
  ];
  return {
    sheet: BERLIN,
    cam,
    wash: "#2c1d28",
    washK: 0.82,
    filter: CHARCOAL,
    svg: (P) => <Border P={P} pts={WALL_LINE} grow={1} w={4.0} color="#f97316" op={fadeWall} />,
    html: () => (
      <>
        <div style={{ position: "absolute", left: 64, top: 430, width: 952, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "14px 20px", font: `700 58px ${SERIF}`, lineHeight: 1.24, textShadow: "0 4px 20px rgba(0,0,0,.92)" }}>
          {words.map(([w, at0, hot], i) => {
            const k = cl((u - at0) / 0.16);
            return (
              <span key={i} style={{ opacity: k, transform: `translateY(${(1 - ease(k)) * 12}px)`, color: hot ? "#c1272d" : IVORY, background: hot ? IVORY : "transparent", padding: hot ? "0 12px" : 0, textShadow: hot ? "none" : undefined }}>
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 44, bottom: 88, font: `700 18px ${SANS}`, color: "rgba(244,241,234,.55)", letterSpacing: "0.04em" }}>
          {"Map imagery \u00A9 Esri, Maxar, Earthstar Geographics"}
        </div>
        <Slug text="9 NOVEMBER 1989 // BERLIN" />
      </>
    ),
  };
};
