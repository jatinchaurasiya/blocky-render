// Vertical 9:16 (1080x1920) satellite map scenes for "1974: Project Azorian" Short.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import type { V3 } from "../inkbeat/types";

const W = 1080, H = 1920;
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const SERIF = 'Georgia, "Times New Roman", serif';
const CRIMSON = "#e0364a", IVORY = "#f4f1ea", GOLD = "#d9b25a", TEAL = "#45d4c8";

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

// Wrapped Mercator X so longitudes across the 180° International Date Line stay continuous
const mx = (lon: number) => (lon >= 0 ? (lon + 180) / 360 : (lon + 180) / 360 + 1.0);
const my = (lat: number) => (1 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / Math.PI) / 2;

export type MapSheet = { file: string; x0: number; x1: number; y0: number; y1: number; cx: number; cy: number; scale: number };

// z=5, x=29..38 (wraps across 180° Date Line), y=8..15 (Kamchatka -> K-129 -> Hawaii -> Long Beach CA)
export const PACIFIC: MapSheet = {
  file: "maps/pacific_azorian_sat.jpg",
  x0: 29 / 32,
  x1: 39 / 32,
  y0: 8 / 32,
  y1: 16 / 32,
  cx: mx(-172.0),
  cy: my(39.0),
  scale: 180,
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
export const useAzorianSheets = (sheets: MapSheet[]) => {
  const [ok, setOk] = React.useState(() => sheets.every((s) => texStore.has(s.file)));
  React.useEffect(() => {
    if (sheets.every((s) => texStore.has(s.file))) return setOk(true);
    const h = delayRender("azorian satellite sheets");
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

const Route: React.FC<{ P: Proj; a: V3; b: V3; grow: number; lift?: number; color?: string; op?: number; dashed?: boolean }> = ({
  P, a, b, grow, lift = 0.22, color = TEAL, op = 1, dashed = false,
}) => {
  if (grow <= 0 || op <= 0) return null;
  const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const pts: V3[] = [];
  for (let i = 0; i <= 48; i++) {
    const k = i / 48;
    pts.push([mix(a[0], b[0], k), Math.sin(Math.PI * k) * len * lift, mix(a[2], b[2], k)]);
  }
  const d = pathOf(P, pts);
  const dash = dashed ? { strokeDasharray: "14 14" } : { pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - cl(grow) };
  const head = P(pts[Math.min(48, Math.round(cl(grow) * 48))]);
  return (
    <g fill="none" strokeLinecap="round" opacity={op}>
      <path d={pathOf(P, [a, b])} stroke="#000" strokeWidth={5} opacity={0.32 * cl(grow)} filter="url(#glow)" {...dash} />
      <path d={d} stroke={color} strokeWidth={12} opacity={dashed ? 0.35 : 0.44} filter="url(#glow)" {...dash} />
      <path d={d} stroke={dashed ? color : "#e8fffc"} strokeWidth={3.2} {...dash} />
      {!dashed && grow > 0 && grow < 1 ? <circle cx={head.x} cy={head.y} r={6.5} fill="#fff" filter="url(#glow)" /> : null}
    </g>
  );
};

const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string }> = ({
  P, c, r, grow, spin = 0, n = 26, w = 0.22, color = CRIMSON,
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
  P, p, text, k, color = "#c1272d", fg = "#fff", up = 48, size = 22,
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

export const AzorianMapFrame: React.FC<{ sh: MapShot; id: number }> = ({ sh, id }) => {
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
const KAMCHATKA = atMap(PACIFIC, 158.65, 53.02);
const K129 = atMap(PACIFIC, 179.9, 40.1);
const HAWAII = atMap(PACIFIC, -157.9, 21.3);
const LONGBEACH = atMap(PACIFIC, -118.2, 33.7);

const CHARCOAL = "grayscale(0.9) contrast(1.35) brightness(1.0)";
const DEEP_SEA = "grayscale(0.45) contrast(1.24) brightness(0.86)";
const COLD_TRACK = "grayscale(0.55) contrast(1.25) brightness(0.85)";

// Sunken sub discovery map: "Six years earlier, Soviet sub K-129 vanished three miles beneath the Pacific. Moscow couldn't find it. The United States did."
export const shotK129Map = (u: number, t: number, dur = 5.4): MapShot => {
  const c = mixV(KAMCHATKA, K129, 0.6);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [KAMCHATKA[0] + 2.0, 26.0, KAMCHATKA[2] + 19.0], look: [c[0], 0, c[2]], fov: 49, roll: -2 },
        { t: dur, pos: [K129[0] + 1.5, 22.0, K129[2] + 16.0], look: [mix(K129[0], HAWAII[0], 0.25), 0, mix(K129[2], HAWAII[2], 0.25)], fov: 47, roll: 1 },
      ],
      u,
    ),
    t,
    0.0028,
  );
  return {
    sheet: PACIFIC,
    cam,
    wash: "#0c2d3e",
    washK: 0.76,
    filter: DEEP_SEA,
    svg: (P) => (
      <>
        <Route P={P} a={KAMCHATKA} b={K129} grow={cl((u - 0.15) / 1.7)} lift={0.18} color="#ff4e3b" dashed />
        <Ring P={P} c={K129} r={2.2 + 0.3 * Math.sin(u * 9)} grow={cl((u - 1.55) / 0.5)} spin={u * 0.65} n={24} w={0.22} color={TEAL} />
        <Ring P={P} c={K129} r={3.6 + 0.25 * Math.sin(u * 7)} grow={cl((u - 5.15) / 0.5)} spin={-u * 0.5} n={26} w={0.18} color={GOLD} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="North Pacific, 1968" k={(u - 0.05) / 0.28} />
        <Pin P={P} p={KAMCHATKA} text="Soviet Base" k={(u - 0.35) / 0.24} color="#c1272d" up={46} size={22} />
        <Pin P={P} p={K129} text="K-129 WRECK (16,500 FT)" k={(u - 1.68) / 0.24} color={TEAL} fg="#061c1a" up={54} size={22} />
        <Pin P={P} p={HAWAII} text="Pearl Harbor" k={(u - 4.75) / 0.24} color={GOLD} fg="#1a1408" up={-38} size={21} />
        <Strip x={540} y={390} text="U.S. FOUND THE WRECK" k={(u - 5.55) / 0.24} rot={-2} size={34} bg="#0d222c" fg={TEAL} />
        <Slug text="40.1 N, 179.9 E // PACIFIC" />
      </>
    ),
  };
};

// Glomar Explorer sailing route map: "To the world, his massive ship was just mining the ocean floor for rocks."
export const shotGlomarRoute = (u: number, t: number, dur = 4.2): MapShot => {
  const c = mixV(K129, LONGBEACH, 0.45);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [LONGBEACH[0] - 4.0, 28.0, LONGBEACH[2] + 20.0], look: [c[0] + 2.0, 0, c[2]], fov: 50, roll: 2 },
        { t: dur, pos: [K129[0] + 3.0, 24.0, K129[2] + 17.0], look: [mix(K129[0], HAWAII[0], 0.35), 0, K129[2] + 1.5], fov: 47, roll: -1 },
      ],
      u,
    ),
    t,
    0.0028,
  );
  return {
    sheet: PACIFIC,
    cam,
    wash: "#152b3c",
    washK: 0.74,
    filter: COLD_TRACK,
    svg: (P) => (
      <>
        <Route P={P} a={LONGBEACH} b={K129} grow={cl((u - 0.15) / 1.9)} lift={0.2} color={GOLD} />
        <Ring P={P} c={K129} r={2.2 + 0.24 * Math.sin(u * 8)} grow={cl((u - 1.5) / 0.45)} spin={u * 0.6} n={22} w={0.2} color={TEAL} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="The Cover Voyage" k={(u - 0.05) / 0.28} />
        <Pin P={P} p={LONGBEACH} text="Long Beach, CA" k={(u - 0.2) / 0.24} color={GOLD} fg="#1a1408" up={46} size={22} />
        <Pin P={P} p={K129} text="Glomar Explorer" k={(u - 1.75) / 0.24} color={TEAL} fg="#061c1a" up={50} size={23} />
        <Strip x={540} y={390} text="FAKE MINING MISSION" k={(u - 0.65) / 0.24} rot={-2} size={34} bg={IVORY} fg="#0e2230" />
        <Slug text="JULY 1974 // SECRET TRANSIT" />
      </>
    ),
  };
};

// Epilogue map card: "Still, the CIA recovered a piece, and Russia didn't know for years."
export const shotAzorianEpilogue = (u: number, t: number, dur = 4.2): MapShot => {
  const c = atMap(PACIFIC, -172.0, 38.0);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.8, 29.0, c[2] + 20.5], look: c, fov: 49, roll: 1 },
        { t: dur, pos: [c[0] + 0.6, 33.0, c[2] + 23.0], look: c, fov: 47, roll: 0 },
      ],
      u,
    ),
    t,
    0.002,
  );
  const fadeRoutes = 1 - ease((u - 0.15) / 1.4);
  const words: [string, number, boolean?][] = [
    ["The", 0.02], ["CIA", 0.24, true], ["stole", 0.56, true],
    ["a", 0.88], ["Soviet", 1.12, true], ["sub.", 1.44],
  ];
  return {
    sheet: PACIFIC,
    cam,
    wash: "#15222c",
    washK: 0.84,
    filter: CHARCOAL,
    svg: (P) => (
      <>
        <Route P={P} a={LONGBEACH} b={K129} grow={0.95} lift={0.2} color={GOLD} op={fadeRoutes} />
        <Ring P={P} c={K129} r={2.2} grow={0.92} spin={u * 0.25} n={24} w={0.2} color={TEAL} />
      </>
    ),
    html: () => (
      <>
        <div style={{ position: "absolute", left: 64, top: 430, width: 952, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "14px 20px", font: `700 62px ${SERIF}`, lineHeight: 1.24, textShadow: "0 4px 20px rgba(0,0,0,.92)" }}>
          {words.map(([w, at0, hot], i) => {
            const k = cl((u - at0) / 0.16);
            return (
              <span key={i} style={{ opacity: k, transform: `translateY(${(1 - ease(k)) * 12}px)`, color: hot ? "#08201e" : IVORY, background: hot ? TEAL : "transparent", padding: hot ? "0 12px" : 0, textShadow: hot ? "none" : undefined }}>
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 44, bottom: 88, font: `700 18px ${SANS}`, color: "rgba(244,241,234,.55)", letterSpacing: "0.04em" }}>
          {"Map imagery \u00A9 Esri, Maxar, Earthstar Geographics"}
        </div>
        <Slug text="JULY 1974 // PROJECT AZORIAN" />
      </>
    ),
  };
};
