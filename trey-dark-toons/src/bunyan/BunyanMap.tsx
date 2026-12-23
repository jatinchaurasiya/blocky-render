// Vertical 9:16 (1080x1920) satellite map scenes for "1976: Operation Paul Bunyan" Short.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import type { V3 } from "../inkbeat/types";

const W = 1080, H = 1920;
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const SERIF = 'Georgia, "Times New Roman", serif';
const CRIMSON = "#e0364a", IVORY = "#f4f1ea", GOLD = "#d9b25a", NAVY = "#45a6e6";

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

// z=6, x=52..57, y=21..27 (Korean Peninsula & East Sea / USS Midway carrier station)
export const KOREA: MapSheet = {
  file: "maps/korea_sat.jpg",
  x0: 52 / 64,
  x1: 58 / 64,
  y0: 21 / 64,
  y1: 28 / 64,
  cx: mx(127.5),
  cy: my(38.0),
  scale: 460,
};

// z=11, x=1741..1747, y=787..793 (Panmunjom / Joint Security Area / Bridge of No Return)
export const DMZ: MapSheet = {
  file: "maps/dmz_sat.jpg",
  x0: 1741 / 2048,
  x1: 1748 / 2048,
  y0: 787 / 2048,
  y1: 794 / 2048,
  cx: mx(126.677),
  cy: my(37.956),
  scale: 9800,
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
    roll: (c.roll ?? 0) + n(0.7, 1.5, 5) * amp * 14,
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
export const useBunyanSheets = (sheets: MapSheet[]) => {
  const [ok, setOk] = React.useState(() => sheets.every((s) => texStore.has(s.file)));
  React.useEffect(() => {
    if (sheets.every((s) => texStore.has(s.file))) return setOk(true);
    const h = delayRender("bunyan satellite sheets");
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

// ------------------------------------------------------------------ 9:16 overlays
const pathOf = (P: Proj, pts: V3[], close = false) => {
  let d = "";
  pts.forEach((p, i) => {
    const q = P(p);
    d += (i ? "L" : "M") + q.x.toFixed(1) + "," + q.y.toFixed(1);
  });
  return d + (close ? "Z" : "");
};

const Route: React.FC<{ P: Proj; a: V3; b: V3; grow: number; lift?: number; color?: string; op?: number }> = ({
  P, a, b, grow, lift = 0.22, color = GOLD, op = 1,
}) => {
  if (grow <= 0 || op <= 0) return null;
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
    <g fill="none" strokeLinecap="round" opacity={op}>
      <path d={pathOf(P, [a, b])} stroke="#000" strokeWidth={5} opacity={0.32 * cl(grow)} filter="url(#glow)" {...dash} />
      <path d={d} stroke={color} strokeWidth={11} opacity={0.44} filter="url(#glow)" {...dash} />
      <path d={d} stroke="#fff2d6" strokeWidth={3.2} {...dash} />
      {grow > 0 && grow < 1 ? <circle cx={head.x} cy={head.y} r={6.5} fill="#fff" filter="url(#glow)" /> : null}
    </g>
  );
};

const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string }> = ({
  P, c, r, grow, spin = 0, n = 28, w = 0.2, color = CRIMSON,
}) => {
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
      <path d={dashes.join("")} fill={color} opacity={0.52} filter="url(#glow)" />
      <path d={dashes.join("")} fill={color} />
    </g>
  );
};

const Pin: React.FC<{ P: Proj; p: V3; text: string; k: number; color?: string; fg?: string; up?: number; size?: number }> = ({
  P, p, text, k, color = "#c1272d", fg = "#fff", up = 48, size = 23,
}) => {
  if (k <= 0) return null;
  const q = P(p);
  const s = back(k);
  const cx = Math.max(170, Math.min(W - 170, q.x));
  return (
    <div style={{ position: "absolute", left: q.x, top: q.y, opacity: cl(k * 3) }}>
      <div style={{ position: "absolute", left: -6, top: -6, width: 12, height: 12, borderRadius: 6, background: "#fff", boxShadow: `0 0 0 ${4 + 10 * cl(1 - k)}px rgba(255,255,255,${0.35 * cl(1.4 - k)}), 0 2px 8px rgba(0,0,0,.65)` }} />
      <div style={{ position: "absolute", left: -1, top: -up * s, width: 2, height: up * s, background: "rgba(255,255,255,.85)" }} />
      <div style={{ position: "absolute", left: cx - q.x, top: -up * s, transform: `translate(-50%,-100%) scale(${s})`, transformOrigin: "50% 100%", whiteSpace: "nowrap", background: color, color: fg, font: `700 ${size}px ${SANS}`, padding: "5px 14px 4px", boxShadow: "0 6px 18px rgba(0,0,0,.6)" }}>{text}</div>
    </div>
  );
};

const Strip: React.FC<{ x: number; y: number; text: string; k: number; rot?: number; size?: number; bg?: string; fg?: string }> = ({
  x, y, text, k, rot = -2, size = 34, bg = "#0c0c10", fg = "#fff",
}) =>
  k <= 0 ? null : (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) rotate(${rot}deg) scale(${mix(1.45, 1, back(k))})`, opacity: cl(k * 4), background: bg, color: fg, font: `800 ${size}px ${SANS}`, letterSpacing: "0.04em", padding: "6px 18px 4px", whiteSpace: "nowrap", boxShadow: "0 10px 30px rgba(0,0,0,.65)" }}>{text}</div>
  );

const Header: React.FC<{ text: string; k: number }> = ({ text, k }) => (
  <div style={{ position: "absolute", left: 48, top: 120, font: `italic 700 44px ${SERIF}`, color: IVORY, opacity: ease(k), letterSpacing: "0.02em", textShadow: "0 4px 22px rgba(0,0,0,.9)", transform: `translateY(${(1 - ease(k)) * -12}px)` }}>{text}</div>
);

const Slug: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", right: 44, top: 64, font: '700 22px "Courier New", Courier, monospace', letterSpacing: "0.14em", color: "rgba(243,236,220,.74)", textShadow: "0 2px 10px rgba(0,0,0,.9)" }}>{text}</div>
);

export type MapShot = { sheet: MapSheet; cam: MapCam; wash: string; washK: number; filter: string; svg: (P: Proj) => React.ReactNode; html: (P: Proj) => React.ReactNode };

export const BunyanMapFrame: React.FC<{ sh: MapShot; id: number }> = ({ sh, id }) => {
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

// ------------------------------------------------------------------ Geography
const POPLAR = atMap(DMZ, 126.674, 37.956);
const BRIDGE = atMap(DMZ, 126.671, 37.957);
const CP3 = atMap(DMZ, 126.677, 37.954);

const DMZ_K = atMap(KOREA, 126.68, 37.96);
const SEOUL = atMap(KOREA, 126.98, 37.57);
const PYONGYANG = atMap(KOREA, 125.76, 39.04);
const CARRIER = atMap(KOREA, 130.6, 37.4);

const CHARCOAL = "grayscale(0.9) contrast(1.35) brightness(1.0)";
const BLOOD = "grayscale(0.55) contrast(1.25) brightness(0.84)";
const OCEAN = "grayscale(0.42) contrast(1.22) brightness(0.88)";

// Close-up Panmunjom JSA map: "Inside the Korean DMZ, a giant poplar tree blocked a UN watchtower's view."
export const shotDmzMap = (u: number, t: number, dur = 4.2): MapShot => {
  const c = mixV(POPLAR, CP3, 0.35);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.8, 9.2, c[2] + 7.2], look: c, fov: 48, roll: -3 },
        { t: dur, pos: [c[0] + 0.5, 6.8, c[2] + 5.2], look: POPLAR, fov: 44, roll: 1 },
      ],
      u,
    ),
    t,
    0.0028,
  );
  return {
    sheet: DMZ,
    cam,
    wash: "#2d3220",
    washK: 0.72,
    filter: OCEAN,
    svg: (P) => (
      <>
        <Ring P={P} c={POPLAR} r={0.55 + 0.08 * Math.sin(u * 8)} grow={cl((u - 0.15) / 0.45)} spin={u * 0.6} n={20} w={0.06} color={GOLD} />
        <Ring P={P} c={BRIDGE} r={0.4} grow={cl((u - 0.65) / 0.4)} spin={-u * 0.5} n={16} w={0.045} color={CRIMSON} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Korean DMZ // JSA" k={(u - 0.05) / 0.28} />
        <Pin P={P} p={POPLAR} text="The Poplar Tree" k={(u - 0.3) / 0.25} color={GOLD} fg="#1a1814" up={48} size={23} />
        <Pin P={P} p={CP3} text="UN Checkpoint 3" k={(u - 0.85) / 0.25} color={NAVY} fg="#081826" up={-38} size={21} />
        <Strip x={540} y={395} text="BRIDGE OF NO RETURN" k={(u - 0.45) / 0.24} rot={-2} size={32} bg="#0d1814" fg={GOLD} />
        <Slug text="37.96 N, 126.68 E // 1976" />
      </>
    ),
  };
};

// Korean Peninsula show-of-force map: "And off the coast, an American aircraft carrier stood ready for war."
export const shotKoreaForceMap = (u: number, t: number, dur = 4.2): MapShot => {
  const c = mixV(DMZ_K, CARRIER, 0.35);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [CARRIER[0] - 0.6, 17.5, CARRIER[2] + 12.2], look: [c[0], 0, c[2]], fov: 49, roll: -2 },
        { t: dur, pos: [DMZ_K[0] + 1.2, 16.5, DMZ_K[2] + 11.4], look: [mix(DMZ_K[0], PYONGYANG[0], 0.35), 0, mix(DMZ_K[2], PYONGYANG[2], 0.35)], fov: 47, roll: 2 },
      ],
      u,
    ),
    t,
    0.0028,
  );
  return {
    sheet: KOREA,
    cam,
    wash: "#702420",
    washK: 0.74,
    filter: BLOOD,
    svg: (P) => (
      <>
        <Route P={P} a={CARRIER} b={DMZ_K} grow={cl((u - 0.15) / 1.4)} lift={0.22} color={NAVY} />
        <Route P={P} a={SEOUL} b={DMZ_K} grow={cl((u - 0.35) / 1.0)} lift={0.14} color={GOLD} />
        <Ring P={P} c={CARRIER} r={1.2 + 0.18 * Math.sin(u * 8)} grow={cl((u - 0.08) / 0.45)} spin={u * 0.6} n={22} w={0.14} color={NAVY} />
        <Ring P={P} c={DMZ_K} r={1.35 + 0.2 * Math.sin(u * 9)} grow={cl((u - 0.9) / 0.45)} spin={-u * 0.7} n={24} w={0.15} color="#ff4e3b" />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Overwhelming Force" k={(u - 0.05) / 0.28} />
        <Pin P={P} p={CARRIER} text="USS Midway Carrier" k={(u - 0.2) / 0.24} color={NAVY} fg="#081826" up={46} size={22} />
        <Pin P={P} p={DMZ_K} text="DMZ Target" k={(u - 0.95) / 0.24} color="#c1272d" up={48} size={23} />
        <Pin P={P} p={PYONGYANG} text="Pyongyang" k={(u - 1.55) / 0.24} color={IVORY} fg="#1a1814" up={44} size={21} />
        <Strip x={540} y={390} text="CARRIER TASK FORCE" k={(u - 0.45) / 0.22} rot={-2} size={34} bg="#d12020" fg="#fff" />
        <Slug text="21 AUG 1976 // EAST SEA" />
      </>
    ),
  };
};

// Epilogue map card: "America sent a message using a chainsaw."
export const shotBunyanEpilogue = (u: number, t: number, dur = 3.8): MapShot => {
  const c = atMap(KOREA, 127.6, 38.0);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.8, 20.5, c[2] + 14.0], look: c, fov: 48, roll: 1 },
        { t: dur, pos: [c[0] + 0.6, 23.5, c[2] + 16.0], look: c, fov: 46, roll: 0 },
      ],
      u,
    ),
    t,
    0.002,
  );
  const fadeRoutes = 1 - ease((u - 0.15) / 1.4);
  const words: [string, number, boolean?][] = [
    ["Message", 0.02], ["sent", 0.32, true], ["with", 0.66],
    ["a", 0.9], ["chainsaw.", 1.15, true],
  ];
  return {
    sheet: KOREA,
    cam,
    wash: "#231f24",
    washK: 0.84,
    filter: CHARCOAL,
    svg: (P) => (
      <>
        <Route P={P} a={CARRIER} b={DMZ_K} grow={0.95} lift={0.22} color={NAVY} op={fadeRoutes} />
        <Ring P={P} c={DMZ_K} r={1.4} grow={0.95} spin={u * 0.25} n={22} w={0.14} color={GOLD} />
      </>
    ),
    html: () => (
      <>
        <div style={{ position: "absolute", left: 64, top: 430, width: 952, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "14px 20px", font: `700 62px ${SERIF}`, lineHeight: 1.24, textShadow: "0 4px 20px rgba(0,0,0,.92)" }}>
          {words.map(([w, at0, hot], i) => {
            const k = cl((u - at0) / 0.16);
            return (
              <span key={i} style={{ opacity: k, transform: `translateY(${(1 - ease(k)) * 12}px)`, color: hot ? "#1a1408" : IVORY, background: hot ? GOLD : "transparent", padding: hot ? "0 12px" : 0, textShadow: hot ? "none" : undefined }}>
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 44, bottom: 88, font: `700 18px ${SANS}`, color: "rgba(244,241,234,.55)", letterSpacing: "0.04em" }}>
          {"Map imagery \u00A9 Esri, Maxar, Earthstar Geographics"}
        </div>
        <Slug text="21 AUGUST 1976 // KOREAN DMZ" />
      </>
    ),
  };
};
