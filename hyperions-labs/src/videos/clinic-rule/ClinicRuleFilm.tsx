// "Maharashtra Clinic Website Rule" — Hyperions Labs Service Short (9:16, 1080x1920, 50.67s, 1520 frames).
//   Part 1 (0.00 - 18.60 s): Hook (Competitors Online) -> Maharashtra Rule (MANDATORY Stamp) -> मराठी/हिंदी/English Rate Screen
//   Part 2 (18.60 - 33.73 s): ₹50,000 Fine Alert -> Patient Checks Google -> No Website / Scrolls & Books Next Clinic
//   Part 3 (33.73 - 50.67 s): Clean Fast Compliant Solution -> Upgrade FOMO Two-Shot -> Hyperions Labs Branded Outro
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../../engine/gulf/Captions";
import { Cutout, Redraw, useLiveSprites } from "../../engine/gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../../engine/gulf/Dark";
import { Desk, Phone } from "../../engine/gulf/props";
import { useFonts } from "../../engine/inkbeat/core/frame";
import { M, boxG } from "../../engine/inkbeat/core/kit";
import { View } from "../../engine/inkbeat/core/View";
import type { V3 } from "../../engine/inkbeat/types";
import {
  BrandPill,
  FPS,
  H,
  HypStamp,
  LowerThird,
  Slug,
  W,
  camAt,
  cl,
  handheld,
  perform,
} from "../../shared/HyperionsKit";
import type { Key, Reg } from "../../shared/HyperionsKit";
import {
  ClinicBoard,
  GooglePhone,
  HyperionsOutroBoard,
  MedCross,
  PenaltyInvoice,
  RateScreen,
  SirenLamp,
  useBrandMark,
} from "../../shared/HyperionsProps";
import { HYPERIONS_CAPTIONS, HYPERIONS_TOTAL_FRAMES } from "./clinicRuleWords";

const NARRATION = "videos/clinic-rule/narration.mp3";

// =====================================================================================================
// PART 1 (0.00 - 18.60 s): Hook -> Maharashtra Rule (MANDATORY) -> मराठी / हिंदी / English Rates
// =====================================================================================================
const CUTS1 = [0, 4.83, 13.27, 18.6];

const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.35, 1.24, 4.45], look: [0.06, 1.32, -0.45], fov: 49, roll: 2 },
    { t: 2.4, pos: [-0.08, 1.2, 3.85], look: [0.08, 1.34, -0.45], fov: 45, roll: -1 },
  ],
  [
    { t: 2.4, pos: [0.56, 1.18, 3.65], look: [0.08, 1.36, -0.5], fov: 44, roll: -2 },
    { t: 4.83, pos: [0.1, 1.2, 3.08], look: [0.05, 1.38, -0.5], fov: 40, roll: 1 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.007, [[0.06, 0.015], [3.55, 0.014]], u);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "facepalm", expr: "weary", yaw: 0.14 },
      { t: 2.4, pose: "spread", expr: "shocked", yaw: -0.1, talk: true, dur: 0.42 },
    ],
    u,
    t,
    2,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0.05, 1.35, -0.5] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141a24" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#1b2634" tex="plaster" p={[0, 3, -2.35]} />
        <MedCross p={[-1.18, 2.75, -2.14]} s={0.44} color="#45f298" />
        <ClinicBoard
          p={[0.14, 3.04, -2.16]}
          title="MAHARASHTRA CLINICS"
          target="ALREADY ONLINE"
          sub="Website + Live Rates"
          color="#45f298"
          bg="#0b1d22"
          border="#2ca872"
        />
        <Desk p={[-0.1, 0, 0.14]} s={1.06} />
        <DeskLamp p={[-0.84, 0.84, 0.12]} yaw={0.42} power={6.2} />
        <RateScreen p={[0.78, 0.82, -0.06]} yaw={-0.36} s={0.48} lang="en" glow="#45f298" />
        <pointLight position={[0, 2.55, 1.65]} color="#cbeeff" intensity={6.8} distance={7.8} decay={2} castShadow />
        <Shafts from={[0.4, 4.6, -1.2]} to={[0.1, 0.1, -0.8]} w={2.8} color="#45f298" op={0.07} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.22, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="MAHARASHTRA // 2026" />
        <LowerThird title="Clinics Are Online" slug="UPGRADE BEFORE YOU FALL BEHIND" u={u} at={0.14} out={4.55} />
      </>
    ),
  };
};

const RULE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.82, 1.18, 4.85], look: [0, 1.28, -0.45], fov: 49, roll: -2 },
    { t: 4.97, pos: [-0.15, 1.2, 4.05], look: [0, 1.32, -0.45], fov: 45, roll: 1 },
  ],
  [
    { t: 4.97, pos: [0.32, 1.24, 4.15], look: [0, 1.4, -0.45], fov: 45, roll: 1.5 },
    { t: 8.44, pos: [-0.06, 1.26, 3.65], look: [0, 1.42, -0.45], fov: 43, roll: -0.8 },
  ],
];
const ShotRule = (u: number, t: number, reg: Reg) => {
  const stampAt = 7.8;
  const cam = handheld(camAt(RULE_CAM, u), t, 0.007, [[stampAt, 0.02]], u);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "hold", expr: "neutral", yaw: 0.2 },
      { t: 4.97, pose: "hips", expr: "shocked", yaw: -0.04, dur: 0.42 },
    ],
    u,
    t,
    3,
    [stampAt],
  );
  const I1 = perform(
    reg,
    "inspector",
    [
      { t: -1, pose: "point", expr: "angry", yaw: -0.3, talk: true },
      { t: 4.97, pose: "point", expr: "smug", yaw: -0.22, dur: 0.45 },
    ],
    u,
    t + 0.4,
    6,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.34, -0.48] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1c1c22" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#262834" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.06, -2.14]}
          title="MAHARASHTRA NEW RULE"
          target="RATES MANDATORY"
          sub="Hospital • Clinic • Lab"
          color="#ffd84d"
          bg="#1e1b14"
          border="#b88d2c"
        />
        <Desk p={[0, 0, 0.12]} s={1.08} />
        <DeskLamp p={[-0.78, 0.84, 0.08]} yaw={0.44} power={6.4} />
        <Phone p={[0.45, 0.84, 0.18]} yaw={-0.3} s={1.15} />
        <pointLight position={[0, 2.55, 1.65]} color="#ffe2a8" intensity={6.8} distance={7.8} decay={2} castShadow />
        <Shafts from={[-0.3, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={2.8} color="#ffd84d" op={0.07} n={3} />
        <Cutout sprite={D1.sprite} p={[u < 4.97 ? -0.48 : 0, 0.08, -0.62]} h={2.2} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} />
        {u < 4.97 ? <Cutout sprite={I1.sprite} p={[0.56, 0.06, -0.52]} h={2.12} cam={cam.pos} lit flip squash={I1.squash} tilt={-I1.tilt} /> : null}
        <HypStamp text="MANDATORY" p={[0, 1.06, 0.56]} w={0.86} k={cl((u - stampAt) / 0.16)} color="#c8232c" roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="GOVT COMPLIANCE RULE" color="#ffd84d" />
        <LowerThird title="Official Website Rule" slug="HOSPITAL • CLINIC • DIAGNOSTIC LAB" u={u} at={0.14} out={8.15} accent="#ffd84d" />
      </>
    ),
  };
};

const LANG_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.2, 1.38, 4.25], look: [0, 1.48, -0.1], fov: 47, roll: 0.8 },
    { t: 5.33, pos: [0.14, 1.34, 3.72], look: [0, 1.5, -0.1], fov: 43, roll: -0.8 },
  ],
];
const ShotLanguages = (u: number, t: number) => {
  const lang: "mr" | "hi" | "en" = u < 1.36 ? "mr" : u < 1.96 ? "hi" : "en";
  const hiddenAt = 4.1;
  const cam = handheld(camAt(LANG_CAM, u), t, 0.005, [[0.66, 0.01], [1.36, 0.01], [1.96, 0.01], [hiddenAt, 0.014]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.34, 0.1] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#111d24" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#162832" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.22, -2.14]}
          title="3 LANGUAGES REQUIRED"
          target="मराठी • हिंदी • English"
          sub="Clear Transparent Rates"
          color="#45f298"
          bg="#09201c"
          border="#2ca872"
        />
        <Desk p={[0, 0, 0.05]} s={1.1} />
        <RateScreen p={[0, 0.68, 0.1]} yaw={0} s={0.7} lang={lang} glow="#45f298" />
        <pointLight position={[0, 2.4, 1.8]} color="#a7f3d0" intensity={8.2} distance={7.5} decay={2} />
        <HypStamp text="NO HIDDEN FEES" p={[0, 0.94, 0.56]} w={0.9} k={cl((u - hiddenAt) / 0.16)} color="#0e9f6e" roll={-0.05} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text={lang === "mr" ? "LANGUAGE: मराठी" : lang === "hi" ? "LANGUAGE: हिंदी" : "LANGUAGE: ENGLISH"} color="#45f298" />
        <LowerThird title="3 Languages Required" slug="ZERO HIDDEN CHARGES" u={u} at={0.12} out={5.05} />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (18.60 - 33.73 s): ₹50,000 Fine Alert -> Patient Google Check -> Scroll & Book Next Clinic
// =====================================================================================================
const CUTS2 = [18.6, 23.1, 28.07, 33.73];

const FINE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.42, 1.24, 4.75], look: [0, 1.4, -0.35], fov: 49, roll: 2 },
    { t: 4.5, pos: [0.06, 1.24, 4.12], look: [0, 1.42, -0.35], fov: 45, roll: -1.2 },
  ],
];
const ShotFine = (u: number, t: number, reg: Reg) => {
  const fineAt = 3.0;
  const cam = handheld(camAt(FINE_CAM, u), t, 0.009, [[fineAt, 0.024]], u);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "hold", expr: "dazed", yaw: 0.1 },
      { t: fineAt, pose: "cheer", expr: "shocked", yaw: 0.0, hop: 0.14, wag: 8, dur: 0.3 },
    ],
    u,
    t,
    2,
    [fineAt],
  );
  return {
    cam,
    mood: WAR,
    focus: [0, 1.35, -0.35] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201618" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#30181c" tex="plaster" p={[0, 3, -2.3]} />
        <SirenLamp p={[-1.08, 2.78, -2.02]} on={flash} color="#ff3a28" />
        <SirenLamp p={[1.08, 2.78, -2.02]} on={1 - flash} color="#ff3a28" />
        <ClinicBoard
          p={[0, 3.08, -2.14]}
          title="PENALTY WARNING"
          target="₹50,000 FINE"
          sub="Overcharging Violation"
          color="#ff5a4f"
          bg="#260c0c"
          border="#d9382e"
        />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <PenaltyInvoice p={[0.64, 0.8, 0.14]} yaw={-0.25} s={0.52} />
        <pointLight position={[0, 2.55, 1.5]} color="#ff9282" intensity={8.2} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={2.8} color="#ff3a28" op={0.09} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.36, 0.08, -0.58]} h={2.15} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} hop={D1.hop} />
        <HypStamp text="₹50,000 FINE" p={[-0.08, 1.04, 0.56]} w={0.86} k={cl((u - fineAt) / 0.16)} color="#dc2626" roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="VIOLATION ALERT" color="#ff6b61" />
        <LowerThird title="Up To ₹50,000 Fine" slug="IF BILLED ABOVE DISPLAYED RATE" u={u} at={0.12} out={4.2} accent="#ff5a4f" />
      </>
    ),
  };
};

const GOOGLE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.72, 1.24, 5.25], look: [0.06, 1.38, -0.45], fov: 50, roll: -1.5 },
    { t: 4.97, pos: [0.1, 1.28, 4.55], look: [0.12, 1.4, -0.3], fov: 47, roll: 0.8 },
  ],
];
const ShotGoogleCheck = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(GOOGLE_CAM, u), t, 0.006, [[3.55, 0.014]], u);
  const P1 = perform(
    reg,
    "patient",
    [
      { t: -1, pose: "hold", expr: "neutral", yaw: 0.28 },
      { t: 2.3, pose: "point", expr: "suspicious", yaw: 0.32, dur: 0.45 },
    ],
    u,
    t,
    4,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0.15, 1.34, -0.3] as V3,
    blur: 1.4,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141826" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#1a2238" tex="plaster" p={[0, 3, -2.35]} />
        <ClinicBoard
          p={[0, 3.16, -2.16]}
          title="THE BIGGER LOSS"
          target="GOOGLE CHECK FIRST"
          sub="Before Calling Any Clinic"
          color="#60a5fa"
          bg="#0f172a"
          border="#3b82f6"
        />
        <GooglePhone p={[0.42, 1.32, -0.15]} yaw={-0.18} roll={-0.04} s={0.72} state="search" />
        <pointLight position={[-0.3, 2.5, 1.7]} color="#dbeafe" intensity={8.4} distance={7.8} decay={2} castShadow />
        <Cutout sprite={P1.sprite} p={[-0.46, 0.08, -0.58]} h={2.02} cam={cam.pos} shadow={false} lit squash={P1.squash} tilt={P1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="PATIENT BEHAVIOR" color="#93c5fd" />
        <LowerThird title="Patients Check Google" slug="BEFORE THEY EVER CALL" u={u} at={0.14} out={4.65} accent="#60a5fa" />
      </>
    ),
  };
};

const SCROLL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.22, 1.4, 4.65], look: [0, 1.54, -0.2], fov: 49, roll: 0.8 },
    { t: 3.2, pos: [0.04, 1.42, 4.25], look: [0, 1.56, -0.2], fov: 46, roll: -0.8 },
  ],
  [
    { t: 3.2, pos: [0.18, 1.42, 4.35], look: [0, 1.56, -0.2], fov: 46, roll: -1 },
    { t: 5.66, pos: [0.0, 1.4, 4.02], look: [0, 1.54, -0.2], fov: 44, roll: 0.6 },
  ],
];
const ShotScrollBook = (u: number, t: number) => {
  const booked = u >= 3.2;
  const cam = handheld(camAt(SCROLL_CAM, u), t, 0.006, [[3.2, 0.016], [4.7, 0.012]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, 0] as V3,
    blur: 1.1,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#141822" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c={booked ? "#102822" : "#2b1620"} tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.28, -2.14]}
          title={booked ? "PATIENT SWITCHED" : "MISSING WEBSITE"}
          target={booked ? "NEXT CLINIC BOOKED" : "NO CLEAR RATES"}
          sub={booked ? "Lost Patient Forever" : "Patients Simply Scroll"}
          color={booked ? "#34d399" : "#fb7185"}
          bg={booked ? "#08241b" : "#240d15"}
          border={booked ? "#10b981" : "#e11d48"}
        />
        <GooglePhone p={[0, 1.5, 0.08]} yaw={0} roll={booked ? 0.02 : -0.02} s={0.76} state={booked ? "booked" : "noweb"} />
        <pointLight position={[0, 2.35, 1.9]} color={booked ? "#a7f3d0" : "#fecdd3"} intensity={9.5} distance={7.5} decay={2} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text={booked ? "COMPETITOR WINS" : "SCROLLING PAST YOU"} color={booked ? "#34d399" : "#fb7185"} />
        <LowerThird
          title={booked ? "Next Clinic Booked" : "No Clear Prices"}
          slug={booked ? "PATIENT CHOSE ONLINE RIVAL" : "INSTANT SCROLL AWAY"}
          u={u}
          at={0.12}
          out={5.35}
          accent={booked ? "#34d399" : "#fb7185"}
        />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (33.73 - 50.67 s): Clean Fast Solution -> Upgrade FOMO -> Hyperions Labs Outro
// =====================================================================================================
const CUTS3 = [33.73, 41.9, 45.13, 50.67];

const SOL_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.68, 1.24, 5.25], look: [0.04, 1.4, -0.35], fov: 50, roll: -1.5 },
    { t: 4.27, pos: [-0.06, 1.26, 4.55], look: [0.06, 1.42, -0.35], fov: 46, roll: 0.8 },
  ],
  [
    { t: 4.27, pos: [0.36, 1.28, 4.35], look: [0.1, 1.42, -0.15], fov: 45, roll: 0.8 },
    { t: 8.17, pos: [0.02, 1.3, 3.85], look: [0.08, 1.42, -0.15], fov: 43, roll: -0.6 },
  ],
];
const ShotSolution = (u: number, t: number, reg: Reg) => {
  const lang: "mr" | "hi" | "en" = u < 4.5 ? "en" : u < 5.6 ? "mr" : u < 6.7 ? "hi" : "en";
  const cam = handheld(camAt(SOL_CAM, u), t, 0.005, [[0.06, 0.012], [4.5, 0.009]], u);
  const B1 = perform(
    reg,
    "builder",
    [
      { t: -1, pose: "point", expr: "happy", yaw: 0.24, talk: true },
      { t: 4.27, pose: "hold", expr: "smug", yaw: 0.2, nod: true, dur: 0.4 },
    ],
    u,
    t,
    5,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0.1, 1.34, -0.25] as V3,
    blur: 1.3,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0c1d1f" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#0f2c2a" tex="plaster" p={[0, 3, -2.3]} />
        <MedCross p={[-1.22, 2.75, -2.14]} s={0.42} color="#45f298" />
        <ClinicBoard
          p={[0.1, 3.16, -2.16]}
          title="SIMPLE SOLUTION"
          target="CLEAN • FAST • COMPLIANT"
          sub="मराठी • हिंदी • English + Booking"
          color="#45f298"
          bg="#08241d"
          border="#2dd4bf"
        />
        <RateScreen p={[0.42, 0.62, -0.02]} yaw={-0.18} s={0.68} lang={lang} glow="#45f298" />
        <pointLight position={[0, 2.6, 1.8]} color="#d1fae5" intensity={8.6} distance={8.0} decay={2} castShadow />
        <Shafts from={[0.2, 4.6, -1.2]} to={[0.2, 0.1, -0.6]} w={3.0} color="#45f298" op={0.08} n={3} />
        <Cutout sprite={B1.sprite} p={[-0.5, 0.08, -0.58]} h={2.02} cam={cam.pos} shadow={false} lit squash={B1.squash} tilt={B1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="CLEAN • FAST • COMPLIANT" color="#45f298" />
        <LowerThird title="Easy Mobile Booking" slug="3-LANGUAGE RATE CARD BUILT IN" u={u} at={0.14} out={7.85} accent="#45f298" />
      </>
    ),
  };
};

const UPGRADE_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.45, 1.18, 4.65], look: [0, 1.32, -0.45], fov: 49, roll: -2 },
    { t: 3.23, pos: [0.04, 1.2, 3.85], look: [0, 1.34, -0.45], fov: 44, roll: 1 },
  ],
];
const ShotUpgrade = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(UPGRADE_CAM, u), t, 0.006, [[2.15, 0.014]], u);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "cheer", expr: "happy", yaw: 0.18, hop: 0.1 },
      { t: 2.0, pose: "point", expr: "happy", yaw: 0.05, wag: 7, dur: 0.35 },
    ],
    u,
    t,
    2,
  );
  const B1 = perform(
    reg,
    "builder",
    [{ t: -1, pose: "point", expr: "smug", yaw: -0.25, nod: true }],
    u,
    t + 0.3,
    7,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.34, -0.45] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#102026" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#162e36" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 2.82, -2.14]}
          title="EVERYONE IS MOVING"
          target="UPGRADE NOW"
          sub="Don't Stay Behind"
          color="#ffd84d"
          bg="#0f1f28"
          border="#eab308"
        />
        <pointLight position={[0, 2.6, 1.8]} color="#fef08a" intensity={10.2} distance={8.0} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.7]} w={3.0} color="#ffd84d" op={0.08} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.48, 0.08, -0.58]} h={2.18} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} hop={D1.hop} />
        <Cutout sprite={B1.sprite} p={[0.5, 0.08, -0.54]} h={2.16} cam={cam.pos} shadow={false} lit flip squash={B1.squash} tilt={-B1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="DON'T GET LEFT BEHIND" color="#ffd84d" />
        <LowerThird title="Upgrade Your Clinic" slug="STAY AHEAD & COMPLIANT" u={u} at={0.12} out={2.95} accent="#ffd84d" />
      </>
    ),
  };
};

const OUTRO_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.38, 5.45], look: [0.02, 1.56, -0.45], fov: 50, roll: -0.6 },
    { t: 5.54, pos: [0.06, 1.42, 4.9], look: [0.04, 1.58, -0.45], fov: 47, roll: 0.4 },
  ],
];
const ShotOutro = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(OUTRO_CAM, u), t, 0.004, [[0.04, 0.012], [2.5, 0.01]], u);
  const B1 = perform(
    reg,
    "builder",
    [{ t: -1, pose: "point", expr: "happy", yaw: 0.28, talk: true, hop: 0.08 }],
    u,
    t,
    9,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.44, -0.45] as V3,
    blur: 1.0,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#07070E" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 7.0, 0.3)} c="#0E0B1E" tex="plaster" p={[0, 3.2, -2.5]} />
        <HyperionsOutroBoard p={[0.32, 2.02, -0.62]} s={0.78} />
        <pointLight position={[0, 2.75, 2.1]} color="#DDD6FE" intensity={8.4} distance={8.5} decay={2} />
        <Shafts from={[0.2, 5.0, -1.3]} to={[0.2, 0.2, -0.5]} w={3.4} color="#8B5CF6" op={0.09} n={4} />
        <Cutout sprite={B1.sprite} p={[-0.74, 0.06, -0.18]} h={1.74} cam={cam.pos} shadow={false} lit squash={B1.squash} tilt={B1.tilt} hop={B1.hop} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="CONTACT US TODAY" color="#A78BFA" />
        <LowerThird title="Hyperion Labs" slug="BUILD • AUTOMATE • SCALE" u={u} at={0.14} out={5.2} accent="#8B5CF6" />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 1520 frames = 50.67 s)
// =====================================================================================================
export const CLINIC_RULE_PART1_FRAMES = Math.round(CUTS1[3] * FPS); // 558
export const ClinicRulePart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : 2;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotRule(u, t, reg) : ShotLanguages(u, t);
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
        {sh.scene}
        <Redraw ver={live.ver} done={live.done} />
      </View>
      {sh.overlay}
      <Bars />
      <Captions captions={HYPERIONS_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile(NARRATION)} /> : null}
    </AbsoluteFill>
  );
};

export const CLINIC_RULE_PART2_START = CLINIC_RULE_PART1_FRAMES; // 558
export const CLINIC_RULE_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - CLINIC_RULE_PART2_START; // 454
export const ClinicRulePart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = (CLINIC_RULE_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotFine(u, t, reg) : i === 1 ? ShotGoogleCheck(u, t, reg) : ShotScrollBook(u, t);
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
        {sh.scene}
        <Redraw ver={live.ver} done={live.done} />
      </View>
      {sh.overlay}
      <Bars />
      <Captions captions={HYPERIONS_CAPTIONS} baseFrame={CLINIC_RULE_PART2_START} />
      {audio ? <Audio src={staticFile(NARRATION)} startFrom={CLINIC_RULE_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const CLINIC_RULE_PART3_START = CLINIC_RULE_PART2_START + CLINIC_RULE_PART2_FRAMES; // 1012
export const CLINIC_RULE_PART3_FRAMES = HYPERIONS_TOTAL_FRAMES - CLINIC_RULE_PART3_START; // 508
export const ClinicRulePart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const brandOk = useBrandMark();
  const f = useCurrentFrame();
  const s = (CLINIC_RULE_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : s < CUTS3[2] ? 1 : 2;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotSolution(u, t, reg) : i === 1 ? ShotUpgrade(u, t, reg) : ShotOutro(u, t, reg);
    return { sh, reg };
  }, [f]);
  const live = useLiveSprites(reg);
  if (!fonts || !brandOk) return <AbsoluteFill style={{ background: "#000" }} />;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <View key={i} mood={sh.mood} cam={sh.cam} t={t} focus={sh.focus} blur={sh.blur} sky={false} width={W} height={H}>
        {sh.scene}
        <Redraw ver={live.ver} done={live.done} />
      </View>
      {sh.overlay}
      <Bars />
      <Captions captions={HYPERIONS_CAPTIONS} baseFrame={CLINIC_RULE_PART3_START} />
      {audio ? <Audio src={staticFile(NARRATION)} startFrom={CLINIC_RULE_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
