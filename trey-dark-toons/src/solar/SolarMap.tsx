// Vertical 9:16 (1080x1920) satellite map scenes for "1967: The Great Solar Storm" Short.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import type { V3 } from "../inkbeat/types";

const W = 1080, H = 1920;
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const SERIF = 'Georgia, "Times New Roman", serif';
const CRIMSON = "#e0364a", IVORY = "#f4f1ea", GOLD = "#ffb838", SOLAR = "#ff7824";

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

// Reuses z=4, x=2..10, y=1..7 sheet (NORAD Colorado, Thule Greenland, Fylingdales UK, Moscow)
export const ARCTIC_RADAR: MapSheet = {
  file: "maps/world_north_sat.jpg",
  x0: 2 / 16,
  x1: 11 / 16,
  y0: 1 / 16,
  y1: 8 / 16,
  cx: mx(-36.0),
  cy: my(54.0),
  scale: 80,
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
export const useSolarSheets = (sheets: MapSheet[]) => {
  const [ok, setOk] = React.useState(() => sheets.every((s) => texStore.has(s.file)));
  React.useEffect(() => {
    if (sheets.every((s) => texStore.has(s.file))) return setOk(true);
    const h = delayRender("solar satellite sheets");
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
  P, a, b, grow, lift = 0.22, color = SOLAR, op = 1,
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
      <path d={d} stroke={color} strokeWidth={12} opacity={0.45} filter="url(#glow)" {...dash} />
      <path d={d} stroke="#fff3d4" strokeWidth={3.2} {...dash} />
      {grow > 0 && grow < 1 ? <circle cx={head.x} cy={head.y} r={6.5} fill="#fff" filter="url(#glow)" /> : null}
    </g>
  );
};

const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string }> = ({
  P, c, r, grow, spin = 0, n = 26, w = 0.14, color = SOLAR,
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

export const SolarMapFrame: React.FC<{ sh: MapShot; id: number }> = ({ sh, id }) => {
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
const THULE = atMap(ARCTIC_RADAR, -68.7, 76.5);
const FYLINGDALES = atMap(ARCTIC_RADAR, -0.67, 54.36);
const NORAD = atMap(ARCTIC_RADAR, -104.85, 38.74);
const MOSCOW = atMap(ARCTIC_RADAR, 37.62, 55.75);

const CHARCOAL = "grayscale(0.9) contrast(1.35) brightness(1.0)";
const SOLAR_WASH = "grayscale(0.45) contrast(1.25) brightness(0.86)";
const BLOOD = "grayscale(0.55) contrast(1.25) brightness(0.84)";

// Arctic radar blackout map: "Suddenly, every massive U.S. radar station in the Arctic went completely blind. Greenland, Alaska, and England..."
export const shotRadarBlackout = (u: number, t: number, dur = 4.6): MapShot => {
  const c = mixV(THULE, FYLINGDALES, 0.35);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [THULE[0] - 1.5, 16.5, THULE[2] + 10.5], look: [c[0], 0, c[2] + 1.0], fov: 49, roll: -2 },
        { t: dur, pos: [c[0] + 1.2, 18.5, c[2] + 12.0], look: [c[0] + 1.0, 0, c[2] + 2.0], fov: 48, roll: 2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  return {
    sheet: ARCTIC_RADAR,
    cam,
    wash: "#5e2d0c",
    washK: 0.74,
    filter: SOLAR_WASH,
    svg: (P) => (
      <>
        <Ring P={P} c={THULE} r={1.6 + 0.3 * Math.sin(u * 10)} grow={cl((u - 0.15) / 0.45)} spin={u * 0.7} n={22} w={0.14} color={SOLAR} />
        <Ring P={P} c={FYLINGDALES} r={1.4 + 0.28 * Math.sin(u * 10 + 1)} grow={cl((u - 0.7) / 0.45)} spin={-u * 0.7} n={22} w={0.13} color={CRIMSON} />
        <Route P={P} a={THULE} b={NORAD} grow={cl((u - 1.0) / 1.4)} lift={0.22} color={GOLD} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="BMEWS Radar Network" k={(u - 0.05) / 0.28} />
        <Pin P={P} p={THULE} text="Thule, Greenland — JAMMED" k={(u - 0.25) / 0.24} color={SOLAR} fg="#1a0d04" up={46} size={21} />
        <Pin P={P} p={FYLINGDALES} text="England — JAMMED" k={(u - 0.85) / 0.24} color="#c1272d" up={46} size={21} />
        <Strip x={540} y={390} text="TOTAL RADIO BLACKOUT" k={(u - 0.5) / 0.22} rot={-2} size={34} bg="#d12020" fg="#fff" />
        <Slug text="23 MAY 1967 // ARCTIC SITES" />
      </>
    ),
  };
};

// Strike route map: "Engines roared, ready to launch a massive strike against Moscow."
export const shotStrikePath = (u: number, t: number, dur = 3.6): MapShot => {
  const c = mixV(NORAD, MOSCOW, 0.5);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [NORAD[0] + 2.0, 21.0, NORAD[2] + 12.5], look: [mix(NORAD[0], MOSCOW[0], 0.35), 0, c[2]], fov: 49, roll: -2 },
        { t: dur, pos: [c[0] + 2.0, 23.0, c[2] + 13.5], look: [mix(NORAD[0], MOSCOW[0], 0.65), 0, c[2]], fov: 48, roll: 2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  return {
    sheet: ARCTIC_RADAR,
    cam,
    wash: "#7c1e1e",
    washK: 0.78,
    filter: BLOOD,
    svg: (P) => (
      <>
        <Route P={P} a={NORAD} b={MOSCOW} grow={cl((u - 0.2) / 1.8)} lift={0.26} color="#ff4e3b" />
        <Ring P={P} c={NORAD} r={1.2 + 0.16 * Math.sin(u * 9)} grow={cl((u - 0.1) / 0.4)} spin={u * 0.6} n={20} w={0.12} color={GOLD} />
        <Ring P={P} c={MOSCOW} r={1.8 + 0.22 * Math.sin(u * 10)} grow={cl((u - 1.3) / 0.45)} spin={-u * 0.7} n={24} w={0.16} color={CRIMSON} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Retaliation Vector" k={(u - 0.05) / 0.28} />
        <Pin P={P} p={NORAD} text="NORAD" k={(u - 0.15) / 0.22} color={GOLD} fg="#1a1204" up={44} size={22} />
        <Pin P={P} p={MOSCOW} text="TARGET: MOSCOW" k={(u - 1.55) / 0.24} color="#c1272d" up={48} size={23} />
        <Strip x={540} y={390} text="BOMBERS ON RUNWAY" k={(u - 0.45) / 0.22} rot={-2} size={34} bg="#d12020" fg="#fff" />
        <Slug text="DEFCON ALERT // 1967" />
      </>
    ),
  };
};

// Epilogue map card: "The Sun nearly ended civilization, and the public didn't know for decades."
export const shotSolarEpilogue = (u: number, t: number, dur = 4.2): MapShot => {
  const c = atMap(ARCTIC_RADAR, -32.0, 56.0);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.8, 22.0, c[2] + 13.0], look: c, fov: 48, roll: 1 },
        { t: dur, pos: [c[0] + 0.6, 25.0, c[2] + 14.5], look: c, fov: 46, roll: 0 },
      ],
      u,
    ),
    t,
    0.002,
  );
  const fadeRoutes = 1 - ease((u - 0.15) / 1.4);
  const words: [string, number, boolean?][] = [
    ["The", 0.02], ["Sun", 0.22, true], ["nearly", 0.56],
    ["started", 0.9], ["World", 1.24, true], ["War", 1.56, true], ["III.", 1.84, true],
  ];
  return {
    sheet: ARCTIC_RADAR,
    cam,
    wash: "#2c1e10",
    washK: 0.84,
    filter: CHARCOAL,
    svg: (P) => (
      <>
        <Route P={P} a={NORAD} b={MOSCOW} grow={0.95} lift={0.24} color={SOLAR} op={fadeRoutes} />
        <Ring P={P} c={THULE} r={1.6} grow={0.9} spin={u * 0.3} n={20} w={0.14} color={GOLD} />
      </>
    ),
    html: () => (
      <>
        <div style={{ position: "absolute", left: 64, top: 430, width: 952, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "14px 20px", font: `700 60px ${SERIF}`, lineHeight: 1.24, textShadow: "0 4px 20px rgba(0,0,0,.92)" }}>
          {words.map(([w, at0, hot], i) => {
            const k = cl((u - at0) / 0.16);
            return (
              <span key={i} style={{ opacity: k, transform: `translateY(${(1 - ease(k)) * 12}px)`, color: hot ? "#1c0e04" : IVORY, background: hot ? GOLD : "transparent", padding: hot ? "0 12px" : 0, textShadow: hot ? "none" : undefined }}>
                {w}
              </span>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 44, bottom: 88, font: `700 18px ${SANS}`, color: "rgba(244,241,234,.55)", letterSpacing: "0.04em" }}>
          {"Map imagery \u00A9 Esri, Maxar, Earthstar Geographics"}
        </div>
        <Slug text="23 MAY 1967 // SOLAR FLARE" />
      </>
    ),
  };
};
