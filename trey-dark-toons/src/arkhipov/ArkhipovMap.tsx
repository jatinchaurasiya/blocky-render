// Vertical 9:16 (1080x1920) satellite map scenes for "1962: Vasili Arkhipov (Submarine B-59)" Short.
import { useThree } from "@react-three/fiber";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import type { V3 } from "../inkbeat/types";

const W = 1080, H = 1920;
const SANS = "Poppins, Helvetica, Arial, sans-serif";
const SERIF = 'Georgia, "Times New Roman", serif';
const CRIMSON = "#e0364a", IVORY = "#f4f1ea", GOLD = "#d9b25a", CYAN = "#5ce0ff";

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

// z=6, x=15..22, y=24..30 (Florida, Cuba, Bahamas & Sargasso Sea)
export const CUBA_ATLANTIC: MapSheet = {
  file: "maps/cuba_sat.jpg",
  x0: 15 / 64,
  x1: 23 / 64,
  y0: 24 / 64,
  y1: 31 / 64,
  cx: mx(-72.0),
  cy: my(24.0),
  scale: 420,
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
export const useArkhipovSheets = (sheets: MapSheet[]) => {
  const [ok, setOk] = React.useState(() => sheets.every((s) => texStore.has(s.file)));
  React.useEffect(() => {
    if (sheets.every((s) => texStore.has(s.file))) return setOk(true);
    const h = delayRender("arkhipov satellite sheets");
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

const Route: React.FC<{ P: Proj; a: V3; b: V3; grow: number; lift?: number; color?: string; op?: number }> = ({ P, a, b, grow, lift = 0.08, color = CRIMSON, op = 1 }) => {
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

const Ring: React.FC<{ P: Proj; c: V3; r: number; grow: number; spin?: number; n?: number; w?: number; color?: string; op?: number }> = ({ P, c, r, grow, spin = 0, n = 28, w = 0.08, color = CRIMSON, op = 1 }) => {
  if (grow <= 0 || op <= 0) return null;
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
    <g opacity={op}>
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

export const ArkhipovMapFrame: React.FC<{ sh: MapShot; id: number }> = ({ sh, id }) => {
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
const HAVANA = atMap(CUBA_ATLANTIC, -82.36, 23.11);
const B59_START = atMap(CUBA_ATLANTIC, -63.5, 28.0);
const B59_POS = atMap(CUBA_ATLANTIC, -68.8, 25.4);
const SHIP1 = atMap(CUBA_ATLANTIC, -70.1, 26.2);
const SHIP2 = atMap(CUBA_ATLANTIC, -67.5, 26.3);
const SHIP3 = atMap(CUBA_ATLANTIC, -67.7, 24.4);
const SHIP4 = atMap(CUBA_ATLANTIC, -70.0, 24.5);

const CHARCOAL = "grayscale(0.85) contrast(1.28) brightness(1.32)";
const OCEAN_COLD = "grayscale(0.55) contrast(1.22) brightness(1.5)";
const BLOOD = "grayscale(0.5) contrast(1.22) brightness(1.4)";

// Shot B1 (6.78 - 10.68 s): "Deep under the Atlantic, Soviet submarine B-59 ran out of air."
export const shotSubAtlantic = (u: number, t: number): MapShot => {
  const c = atMap(CUBA_ATLANTIC, -72.8, 24.6);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 1.5, 19.5, c[2] + 10.8], look: c, fov: 48, roll: -4 },
        { t: 3.9, pos: [B59_POS[0] - 1.5, 12.8, B59_POS[2] + 7.4], look: B59_POS, fov: 43, roll: 2 },
      ],
      u,
    ),
    t,
    0.003,
  );
  return {
    sheet: CUBA_ATLANTIC,
    cam,
    wash: "#2a749c",
    washK: 0.52,
    filter: OCEAN_COLD,
    svg: (P) => (
      <>
        <Ring P={P} c={HAVANA} r={3.6} grow={(u - 0.1) / 0.5} spin={u * 0.25} n={32} w={0.12} color={GOLD} />
        <Route P={P} a={B59_START} b={B59_POS} grow={(u - 0.6) / 1.8} lift={0.04} color={CYAN} />
        <Ring P={P} c={B59_POS} r={0.9 + 0.15 * Math.sin(u * 8)} grow={(u - 1.4) / 0.45} spin={-u * 0.6} n={20} w={0.1} color={CRIMSON} />
      </>
    ),
    html: (P) => (
      <>
        <Header text="Sargasso Sea // Atlantic" k={(u - 0.05) / 0.3} />
        <Pin P={P} p={HAVANA} text="Cuba Blockade" k={(u - 0.2) / 0.25} color="#1f3d7a" up={42} size={23} />
        <Pin P={P} p={B59_POS} text="Submarine B-59" k={(u - 1.6) / 0.25} color="#c1272d" up={48} size={26} />
        <Strip x={540} y={420} text="OXYGEN CRITICAL" k={(u - 2.6) / 0.22} rot={-2} size={36} bg="#d12020" fg="#fff" />
        <Slug text="60 METERS DEEP // 27 OCT 1962" />
      </>
    ),
  };
};

// Shot B2 (10.68 - 14.42 s): "American warships circled overhead, dropping depth charges to force them up."
export const shotDestroyerRing = (u: number, t: number): MapShot => {
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [B59_POS[0] - 0.6, 8.2, B59_POS[2] + 5.2], look: B59_POS, fov: 44, roll: 3 },
        { t: 3.74, pos: [B59_POS[0] + 0.4, 6.2, B59_POS[2] + 4.0], look: B59_POS, fov: 40, roll: -2 },
      ],
      u,
    ),
    t,
    0.004,
  );
  const pulse1 = (u * 1.1) % 1;
  const pulse2 = ((u * 1.1) + 0.5) % 1;
  return {
    sheet: CUBA_ATLANTIC,
    cam,
    wash: "#9c2e36",
    washK: 0.54,
    filter: BLOOD,
    svg: (P) => (
      <>
        <Ring P={P} c={B59_POS} r={0.6 + pulse1 * 2.4} grow={1} spin={u * 0.4} n={24} w={0.07} color="#ff6048" op={1 - pulse1} />
        <Ring P={P} c={B59_POS} r={0.6 + pulse2 * 2.4} grow={1} spin={-u * 0.4} n={24} w={0.07} color="#ffaa48" op={1 - pulse2} />
        {[SHIP1, SHIP2, SHIP3, SHIP4].map((sp, i) => (
          <Route key={i} P={P} a={sp} b={B59_POS} grow={(u - 0.2 - i * 0.2) / 0.8} lift={0.03} color="#ffd84d" />
        ))}
      </>
    ),
    html: (P) => (
      <>
        <Header text="US Navy Hunter-Killers" k={(u - 0.05) / 0.28} />
        <Pin P={P} p={SHIP1} text="USS Beale" k={(u - 0.35) / 0.25} color="#1f3d7a" up={40} size={22} />
        <Pin P={P} p={SHIP3} text="USS Cony" k={(u - 0.7) / 0.25} color="#1f3d7a" up={40} size={22} />
        <Pin P={P} p={B59_POS} text="B-59 TRAPPED" k={(u - 1.1) / 0.25} color={IVORY} fg="#b82424" up={46} size={25} />
        <Strip x={540} y={400} text="DEPTH CHARGES DROPPED" k={(u - 1.95) / 0.22} rot={2} size={36} bg="#d12020" fg="#fff" />
        <Slug text="QUARANTINE ZONE // SONAR LOCK" />
      </>
    ),
  };
};

// Shot K (47.14 - 51.57 s): "One calm veto stopped a nuclear blast as big as Hiroshima."
export const shotArkhipovEpilogue = (u: number, t: number): MapShot => {
  const c = atMap(CUBA_ATLANTIC, -74.5, 24.2);
  const cam = drift(
    camAt(
      [
        { t: 0, pos: [c[0] - 0.8, 15.0, c[2] + 8.5], look: c, fov: 46, roll: 2 },
        { t: 4.43, pos: [c[0] + 0.6, 18.5, c[2] + 10.2], look: c, fov: 44, roll: 0 },
      ],
      u,
    ),
    t,
    0.002,
  );
  const fade = 1 - ease((u - 0.15) / 1.5);
  const words: [string, number, boolean?][] = [
    ["One", 0.02], ["calm", 0.24, true], ["veto", 0.56, true], ["stopped", 0.92],
    ["a", 1.32], ["nuclear", 1.52, true], ["blast", 1.88], ["as", 2.24], ["big", 2.46], ["as", 2.68], ["Hiroshima.", 2.86, true],
  ];
  return {
    sheet: CUBA_ATLANTIC,
    cam,
    wash: "#2b3248",
    washK: 0.62,
    filter: CHARCOAL,
    svg: (P) => (
      <>
        <Ring P={P} c={B59_POS} r={1.8} grow={0.95} spin={u * 0.3} n={28} w={0.1} color="#ff553b" op={fade} />
        <Route P={P} a={B59_START} b={B59_POS} grow={0.95} lift={0.04} color={CYAN} op={fade} />
      </>
    ),
    html: () => (
      <>
        <div style={{ position: "absolute", left: 64, top: 410, width: 952, display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "14px 18px", font: `700 58px ${SERIF}`, lineHeight: 1.24, textShadow: "0 4px 20px rgba(0,0,0,.92)" }}>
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
        <Slug text="27 OCTOBER 1962 // B-59 SURFACED" />
      </>
    ),
  };
};
