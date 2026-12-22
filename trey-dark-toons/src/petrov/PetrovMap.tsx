// Vertical 9:16 (1080x1920) satellite map scenes for "1983: Stanislav Petrov" Short.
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

// z=9, x=306..313, y=158..165 (Moscow & Serpukhov-15)
export const MOSCOW: MapSheet = {
  file: "maps/moscow_sat.jpg",
  x0: 306 / 512,
  x1: 314 / 512,
  y0: 158 / 512,
  y1: 166 / 512,
  cx: mx(37.55),
  cy: my(55.45),
  scale: 1200,
};

// z=4, x=2..10, y=1..7 (Montana to Moscow across North America, North Atlantic & Europe)
export const NORTH: MapSheet = {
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
    roll: (c.roll ?? 0) + n(0.7, 1.5, 5) * amp * 16,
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
export const usePetrovSheets = (sheets: MapSheet[]) => {
  const [ok, setOk] = React.useState(() => sheets.every((s) => texStore.has(s.file)));
  React.useEffect(() => {
    if (sheets.every((s) => texStore.has(s.file))) return setOk(true);
    const h = delayRender("petrov satellite sheets");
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

const Route: React.FC<{ P: Proj; a: V3; b: V3; grow: number; lift?: number; color?: string; op?: number }> = ({ P, a, b, grow, lift = 0.22, color = "#ff4e3b", op = 1 }) => {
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
      <path d={pathOf(P, [a, b])} stroke="#000" strokeWidth={5} opacity={0.35 * cl(grow)} filter="url(#glow)" {...dash} />
      <path d={d} stroke={color} strokeWidth={11} opacity={0.42} filter="url(#glow)" {...dash} />
      <path d={d} stroke="#fff2d6" strokeWidth={3.2} {...dash} />
      {grow > 0 && grow < 1 ? <circle cx={head.x} cy={head.y} r={6.5} fill="#fff" filter="url(#glow)" /> : null}
    </g>
  );
};

const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string }> = ({ P, c, r, grow, spin = 0, n = 32, w = 0.04, color = CRIMSON }) => {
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

const Strip: React.FC<{ x: number; y: number; text: string; k: number; rot?: number; size?: number; bg?: string; fg?: string }> = ({ x, y, text, k, rot = -3, size = 34, bg = "#0c0c10", fg = "#fff" }) =>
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

export const PetrovMapFrame: React.FC<{ sh: MapShot; id: number }> = ({ sh, id }) => {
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
const MOSCOW_CITY = atMap(MOSCOW, 37.617, 55.755);
const SERPUKHOV15 = atMap(MOSCOW, 37.45, 55.14);

const MALMSTROM = atMap(NORTH, -111.18, 47.50);
const MINOT = atMap(NORTH, -101.35, 48.41);
const ELLSWORTH = atMap(NORTH, -103.10, 44.14);
const GRAND_FORKS = atMap(NORTH, -97.40, 47.96);
const WARREN = atMap(NORTH, -104.86, 41.15);
const MOSCOW_WORLD = atMap(NORTH, 37.62, 55.75);

const CHARCOAL = "grayscale(0.9) contrast(1.35) brightness(1.0)";
const BLOOD = "grayscale(0.55) contrast(1.25) brightness(0.84)";

// Shot B (5.32 - 7.80 s): "Deep inside a Soviet bunker near Moscow,"
export const shotMoscowBunker = (u: number, t: number): MapShot => {
  const c = atMap(MOSCOW, 37.53, 55.44);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.8, 8.2, c[2] + 6.5], look: c, fov: 48, roll: -5 },
        { t: 2.48, pos: [c[0] + 0.3, 5.2, c[2] + 4.4], look: SERPUKHOV15, fov: 42, roll: 2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  return {
    sheet: MOSCOW,
    cam,
    wash: "#732020",
    washK: 0.78,
    filter: BLOOD,
    svg: (P) => (
      <>
        <Ring P={P} c={MOSCOW_CITY} r={0.55} grow={(u - 0.1) / 0.4} spin={u * 0.4} n={24} w={0.04} color={GOLD} />
        <Ring P={P} c={SERPUKHOV15} r={0.45 + 0.08 * Math.sin(u * 8)} grow={(u - 0.35) / 0.4} spin={-u * 0.6} n={20} w={0.05} color={CRIMSON} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Near Moscow, USSR" k={(u - 0.05) / 0.3} />
        <Pin P={P} p={MOSCOW_CITY} text="Moscow" k={(u - 0.15) / 0.25} color="#b82424" up={38} size={24} />
        <Pin P={P} p={SERPUKHOV15} text="Serpukhov-15 Bunker" k={(u - 0.5) / 0.25} color={IVORY} fg="#b82424" up={44} size={25} />
        <Slug text="00:15 MSK // 26 SEPT 1983" />
      </>
    ),
  };
};

// Shot D (13.04 - 17.58 s): "One American nuclear missile had just launched from Montana. The computer flashed LAUNCH."
export const shotPetrovLaunch = (u: number, t: number): MapShot => {
  const atl = atMap(NORTH, -68.0, 52.0);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [MALMSTROM[0] - 1.5, 13.5, MALMSTROM[2] + 7.5], look: [MALMSTROM[0] + 1.0, 0, MALMSTROM[2]], fov: 46, roll: -4 },
        { t: 2.3, pos: [MALMSTROM[0] + 3.0, 14.5, MALMSTROM[2] + 8.0], look: [MALMSTROM[0] + 4.5, 0, MALMSTROM[2] - 0.5], fov: 45, roll: -1 },
        { t: 4.54, pos: [atl[0], 16.0, atl[2] + 8.8], look: [atl[0] + 1.5, 0, atl[2] - 0.5], fov: 46, roll: 2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  const launch = cl((u - 1.7) / 2.6);
  return {
    sheet: NORTH,
    cam,
    wash: "#7d2222",
    washK: 0.78,
    filter: BLOOD,
    svg: (P) => (
      <>
        <Ring P={P} c={MALMSTROM} r={0.9 + 0.15 * Math.sin(u * 9)} grow={(u - 0.1) / 0.45} spin={u * 0.7} n={22} w={0.1} color="#ff5838" />
        <Route P={P} a={MALMSTROM} b={MOSCOW_WORLD} grow={launch} lift={0.22} color="#ff4e3b" />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Oko Satellite Warning" k={(u - 0.06) / 0.32} />
        <Pin P={P} p={MALMSTROM} text="Malmstrom AFB, Montana" k={(u - 0.4) / 0.25} color="#1f3d7a" up={46} size={24} />
        <Strip x={540} y={420} text="MISSILE LAUNCH DETECTED" k={(u - 3.6) / 0.22} rot={-3} size={38} bg="#d12020" fg="#fff" />
        <Slug text="ALERT // ICBM TRACK 01" />
      </>
    ),
  };
};

// Shot E (17.58 - 22.68 s): "Minutes later, four more rockets appeared on the screen. Five missiles heading straight toward Moscow."
export const shotPetrovFive = (u: number, t: number): MapShot => {
  const eur = atMap(NORTH, -12.0, 55.0);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [eur[0], 16.5, eur[2] + 9.0], look: [eur[0] + 4.0, 0, eur[2]], fov: 46, roll: 3 },
        { t: 2.6, pos: [MOSCOW_WORLD[0] - 5.5, 14.5, MOSCOW_WORLD[2] + 7.5], look: [MOSCOW_WORLD[0] - 2.0, 0, MOSCOW_WORLD[2]], fov: 44, roll: 0 },
        { t: 5.1, pos: [MOSCOW_WORLD[0] - 2.0, 12.2, MOSCOW_WORLD[2] + 6.5], look: MOSCOW_WORLD, fov: 42, roll: -2 },
      ],
      u,
    ),
    t,
    0.0035,
  );
  const rockets: [V3, number][] = [
    [MALMSTROM, 0.0],
    [MINOT, 0.8],
    [ELLSWORTH, 1.1],
    [GRAND_FORKS, 1.4],
    [WARREN, 1.7],
  ];
  return {
    sheet: NORTH,
    cam,
    wash: "#8c1e1e",
    washK: 0.8,
    filter: BLOOD,
    svg: (P) => (
      <>
        {rockets.map(([orig, s], i) => (
          <Route key={i} P={P} a={orig} b={MOSCOW_WORLD} grow={i === 0 ? mix(0.55, 0.94, cl(u / 3.8)) : cl((u - s) / 2.2) * 0.9} lift={0.19 + i * 0.018} color="#ff4e3b" />
        ))}
        <Ring P={P} c={MOSCOW_WORLD} r={1.2 + 0.16 * Math.sin(u * 10)} grow={(u - 1.5) / 0.5} spin={-u * 0.8} n={26} w={0.12} color="#ff3b30" />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Trajectory: Moscow" k={(u - 0.05) / 0.3} />
        <Pin P={P} p={MOSCOW_WORLD} text="TARGET: MOSCOW" k={(u - 1.8) / 0.25} color="#c1272d" up={48} size={26} />
        <Strip x={540} y={390} text="5 INCOMING MISSILES" k={(u - 2.65) / 0.22} rot={2} size={40} bg={IVORY} fg="#c1272d" />
        <Slug text="IMPACT WINDOW // 20 MIN" />
      </>
    ),
  };
};

// Shot K (48.20 - 52.10 s): "One calm decision saved humanity from nuclear war."
export const shotPetrovEpilogue = (u: number, t: number): MapShot => {
  const c = atMap(NORTH, -22.0, 52.0);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 1.0, 17.0, c[2] + 9.0], look: c, fov: 46, roll: 2 },
        { t: 3.9, pos: [c[0] + 0.6, 19.5, c[2] + 10.2], look: c, fov: 44, roll: 0 },
      ],
      u,
    ),
    t,
    0.002,
  );
  const fadeRoutes = 1 - ease((u - 0.15) / 1.4);
  const words: [string, number, boolean?][] = [
    ["One", 0.02], ["calm", 0.22, true], ["decision", 0.48], ["saved", 0.78, true],
    ["humanity", 1.15], ["from", 1.55], ["nuclear", 1.82, true], ["war.", 2.15],
  ];
  return {
    sheet: NORTH,
    cam,
    wash: "#231d2c",
    washK: 0.84,
    filter: CHARCOAL,
    svg: (P) => (
      <>
        <Route P={P} a={MALMSTROM} b={MOSCOW_WORLD} grow={0.92} lift={0.2} color="#ff553b" op={fadeRoutes} />
        <Route P={P} a={MINOT} b={MOSCOW_WORLD} grow={0.86} lift={0.22} color="#ff553b" op={fadeRoutes} />
      </>
    ),
    html: () => (
      <>
        <div style={{ position: "absolute", left: 64, top: 430, width: 952, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "14px 20px", font: `700 60px ${SERIF}`, lineHeight: 1.24, textShadow: "0 4px 20px rgba(0,0,0,.92)" }}>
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
        <Slug text="26 SEPTEMBER 1983 // SERPUKHOV-15" />
      </>
    ),
  };
};
