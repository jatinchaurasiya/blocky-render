// "3 Questions For Doctors" — Hyperion Labs Service Short (9:16, 1080x1920, 29.93s, 898 frames).
//   Part 1 (0.00 - 10.00 s): Hook (₹50,000 Fine) -> 3 Questions / Danger -> Q1 Website Rates (₹2,500)
//   Part 2 (10.00 - 22.30 s): Q2 Full Patient Bill (₹5,000) -> Q3 Registration -> Repeat ₹50K & 100-Bed ₹5 Lakh
//   Part 3 (22.30 - 29.93 s): Relief (Not Live Yet! Time Left) -> Official Hyperion Labs Branded Outro (Comment CLINIC)
import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Captions } from "../../engine/gulf/Captions";
import { Cutout, Redraw, useLiveSprites } from "../../engine/gulf/Cutout";
import { Bars, DeskLamp, NOIR, Shafts, WAR } from "../../engine/gulf/Dark";
import { Desk } from "../../engine/gulf/props";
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
  HyperionsOutroBoard,
  PatientBill,
  QuestionCard,
  RateScreen,
  SirenLamp,
  useBrandMark,
} from "../../shared/HyperionsProps";
import { TQ_CAPTIONS, TQ_TOTAL_FRAMES } from "./threeQuestionsWords";

const NARRATION = "videos/three-questions/narration.mp3";

// =====================================================================================================
// PART 1 (0.00 - 10.00 s): Hook -> 3 Questions -> Q1 (Rates on Website?)
// =====================================================================================================
const CUTS1 = [0, 3.43, 7.87, 10.0];

// A (0.00 - 3.43 s): "Doctor, आपके clinic पर ₹50,000 तक का fine लग सकता है।"
const HOOK_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.42, 1.24, 4.7], look: [0, 1.4, -0.35], fov: 49, roll: 2 },
    { t: 3.43, pos: [0.06, 1.24, 4.05], look: [0, 1.42, -0.35], fov: 45, roll: -1.2 },
  ],
];
const ShotHook = (u: number, t: number, reg: Reg) => {
  const fineAt = 1.6; // f:48 "₹50,000"
  const cam = handheld(camAt(HOOK_CAM, u), t, 0.009, [[0.04, 0.015], [fineAt, 0.022]], u);
  const flash = 0.5 + 0.5 * Math.sin(u * 14);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "hold", expr: "dazed", yaw: 0.1 },
      { t: fineAt, pose: "cheer", expr: "shocked", yaw: 0.0, hop: 0.13, wag: 7, dur: 0.3 },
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
        <M g={boxG(14, 0.1, 10)} c="#1F1216" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#2F161D" tex="plaster" p={[0, 3, -2.3]} />
        <SirenLamp p={[-1.08, 2.82, -2.02]} on={flash} color="#ff3a28" />
        <SirenLamp p={[1.08, 2.82, -2.02]} on={1 - flash} color="#ff3a28" />
        <ClinicBoard
          p={[0, 3.08, -2.14]}
          title="DOCTOR ALERT"
          target="₹50,000 FINE"
          sub="New Clinic Compliance Bill"
          color="#ff5a4f"
          bg="#240b0e"
          border="#dc2626"
        />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <DeskLamp p={[-0.78, 0.84, 0.08]} yaw={0.44} power={6.0} />
        <pointLight position={[0, 2.55, 1.5]} color="#ff988a" intensity={7.2} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={2.8} color="#ff3a28" op={0.09} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.18, 0.08, -0.58]} h={2.15} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} hop={D1.hop} />
        <HypStamp text="₹50,000 FINE" p={[0, 1.04, 0.56]} w={0.86} k={cl((u - fineAt) / 0.16)} color="#dc2626" roll={-0.06} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="CLINIC ALERT // 2026" color="#ff6b61" />
        <LowerThird title="Up To ₹50,000 Fine" slug="CHECK IF YOUR CLINIC IS READY" u={u} at={0.1} out={3.2} accent="#ff5a4f" />
      </>
    ),
  };
};

// B (3.43 - 7.87 s): "नए bill के तीन सवाल। एक भी जवाब नहीं हुआ, तो खतरा।"
const THREE_Q_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.76, 1.2, 4.95], look: [0, 1.32, -0.45], fov: 49, roll: -1.8 },
    { t: 4.44, pos: [0.1, 1.22, 4.0], look: [0, 1.36, -0.45], fov: 44, roll: 1 },
  ],
];
const ShotThreeQuestions = (u: number, t: number, reg: Reg) => {
  const dangerAt = 3.54; // f:209 "खतरा"
  const cam = handheld(camAt(THREE_Q_CAM, u), t, 0.007, [[dangerAt, 0.02]], u);
  const I1 = perform(
    reg,
    "inspector",
    [
      { t: -1, pose: "point", expr: "angry", yaw: -0.26, talk: true },
      { t: dangerAt, pose: "hips", expr: "smug", yaw: -0.18, dur: 0.35 },
    ],
    u,
    t + 0.3,
    6,
  );
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "hold", expr: "neutral", yaw: 0.22 },
      { t: dangerAt, pose: "facepalm", expr: "shocked", yaw: 0.06, dur: 0.35 },
    ],
    u,
    t,
    3,
    [dangerAt],
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.36, -0.45] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0A0A14" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#141128" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.08, -2.14]}
          title="NEW CLINIC BILL"
          target="3 QUESTIONS"
          sub="Miss Even 1 = Penalty Risk"
          color="#A78BFA"
          bg="#0C0A1E"
          border="#7C3AED"
        />
        <Desk p={[0, 0, 0.12]} s={1.08} />
        <pointLight position={[0, 2.55, 1.65]} color="#DDD6FE" intensity={6.8} distance={7.8} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={2.8} color="#8B5CF6" op={0.08} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.48, 0.08, -0.62]} h={2.15} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} />
        <Cutout sprite={I1.sprite} p={[0.54, 0.06, -0.52]} h={2.1} cam={cam.pos} lit flip squash={I1.squash} tilt={-I1.tilt} />
        <HypStamp text="DANGER!" p={[0, 1.04, 0.56]} w={0.82} k={cl((u - dangerAt) / 0.16)} color="#dc2626" roll={-0.07} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="3-QUESTION CHECKLIST" color="#A78BFA" />
        <LowerThird title="3 Questions To Pass" slug="MISS EVEN ONE = DANGER" u={u} at={0.12} out={4.2} accent="#8B5CF6" />
      </>
    ),
  };
};

// C (7.87 - 10.00 s): "पहला: rates website पर हैं? नहीं? ₹2,500 तक।"
const Q1_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.28, 1.38, 4.85], look: [0, 1.54, -0.2], fov: 49, roll: 1 },
    { t: 2.13, pos: [0.06, 1.4, 4.25], look: [0, 1.56, -0.2], fov: 46, roll: -0.8 },
  ],
];
const ShotQ1 = (u: number, t: number) => {
  const no = u >= 1.0; // f:266 "नहीं"
  const cam = handheld(camAt(Q1_CAM, u), t, 0.006, [[1.0, 0.018]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.52, -0.15] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0A0A14" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c={no ? "#261016" : "#121028"} tex="plaster" p={[0, 3, -2.3]} />
        <QuestionCard
          p={[0, 2.52, -0.45]}
          s={0.9}
          num="Q1"
          question="Rates Website पर हैं?"
          sub="मराठी • हिंदी • English"
          fine="₹2,500"
          failed={no}
          accent="#8B5CF6"
        />
        <RateScreen p={[0, 0.62, 0.16]} yaw={0} s={0.46} lang="en" glow={no ? "#ff5a4f" : "#8B5CF6"} />
        <pointLight position={[0, 2.4, 1.9]} color={no ? "#fecdd3" : "#DDD6FE"} intensity={7.5} distance={7.8} decay={2} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="QUESTION 1 OF 3" color={no ? "#ff6b61" : "#A78BFA"} />
        <LowerThird
          title="Q1: Rates On Website?"
          slug={no ? "MISSING? UP TO ₹2,500 FINE" : "MANDATORY ONLINE DISPLAY"}
          u={u}
          at={0.08}
          out={1.98}
          accent={no ? "#ff5a4f" : "#8B5CF6"}
        />
      </>
    ),
  };
};

// =====================================================================================================
// PART 2 (10.00 - 22.30 s): Q2 (Full Bill ₹5,000) -> Q3 (Registration) -> ₹50,000 & ₹5,00,000
// =====================================================================================================
const CUTS2 = [10.0, 13.67, 17.17, 22.3];

// D (10.00 - 13.67 s): "दूसरा: हर patient को पूरा bill देते हो? नहीं? ₹5,000 तक।"
const Q2_CAM: Key[][] = [
  [
    { t: 0, pos: [0.3, 1.38, 4.9], look: [0, 1.54, -0.2], fov: 49, roll: -1 },
    { t: 3.67, pos: [-0.06, 1.4, 4.3], look: [0, 1.56, -0.2], fov: 46, roll: 0.8 },
  ],
];
const ShotQ2 = (u: number, t: number) => {
  const no = u >= 2.5; // f:375 "नहीं"
  const cam = handheld(camAt(Q2_CAM, u), t, 0.006, [[2.5, 0.018]], u);
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.52, -0.15] as V3,
    blur: 1.2,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0A0A14" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c={no ? "#261016" : "#121028"} tex="plaster" p={[0, 3, -2.3]} />
        <QuestionCard
          p={[0, 2.56, -0.45]}
          s={0.9}
          num="Q2"
          question="पूरा Patient Bill देते हो?"
          sub="Itemized Official Receipt"
          fine="₹5,000"
          failed={no}
          accent="#3B82F6"
        />
        <Desk p={[0, 0, 0.1]} s={1.06} />
        <PatientBill p={[0, 0.82, 0.16]} yaw={no ? -0.08 : 0.04} s={0.58} missing={no} />
        <pointLight position={[0, 2.4, 1.9]} color={no ? "#fecdd3" : "#BFDBFE"} intensity={7.5} distance={7.8} decay={2} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="QUESTION 2 OF 3" color={no ? "#ff6b61" : "#93c5fd"} />
        <LowerThird
          title="Q2: Full Patient Bill?"
          slug={no ? "NO RECEIPT? UP TO ₹5,000 FINE" : "ITEMIZED BILL REQUIRED"}
          u={u}
          at={0.1}
          out={3.45}
          accent={no ? "#ff5a4f" : "#3B82F6"}
        />
      </>
    ),
  };
};

// E (13.67 - 17.17 s): "तीसरा, सबसे बड़ा: registration है? नहीं?"
const Q3_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.36, 1.36, 4.95], look: [0, 1.54, -0.2], fov: 49, roll: 1.5 },
    { t: 3.5, pos: [0.06, 1.4, 4.2], look: [0, 1.56, -0.2], fov: 45, roll: -1 },
  ],
];
const ShotQ3 = (u: number, t: number, reg: Reg) => {
  const no = u >= 2.96; // f:499 "नहीं"
  const cam = handheld(camAt(Q3_CAM, u), t, 0.008, [[2.96, 0.02]], u);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "hips", expr: "suspicious", yaw: 0.1 },
      { t: 2.96, pose: "spread", expr: "shocked", yaw: 0.0, dur: 0.3 },
    ],
    u,
    t,
    2,
    [2.96],
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.52, -0.35] as V3,
    blur: 1.3,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#1A0C12" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c={no ? "#32101A" : "#1C1226"} tex="plaster" p={[0, 3, -2.3]} />
        <QuestionCard
          p={[0, 2.74, -0.58]}
          s={0.86}
          num="Q3"
          question="Registration है?"
          sub="सबसे बड़ा सवाल • Mandatory"
          fine="BIGGEST RISK"
          failed={no}
          accent="#F59E0B"
        />
        <pointLight position={[0, 2.45, 1.85]} color={no ? "#fecdd3" : "#FEF08A"} intensity={7.2} distance={7.8} decay={2} />
        <Cutout sprite={D1.sprite} p={[0, 0.06, -0.38]} h={1.85} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="QUESTION 3 OF 3" color={no ? "#ff6b61" : "#ffd84d"} />
        <LowerThird
          title="Q3: Registration?"
          slug={no ? "MISSING? BIGGEST PENALTY" : "MOST CRITICAL REQUIREMENT"}
          u={u}
          at={0.1}
          out={3.3}
          accent={no ? "#ff5a4f" : "#ffd84d"}
        />
      </>
    ),
  };
};

// F (17.17 - 22.30 s): "और बार-बार पकड़े गए, तो ₹50,000 तक, और 100 bed से बड़ा hospital, ₹5,00,000 तक।"
const ESC_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.46, 1.24, 4.8], look: [0, 1.42, -0.35], fov: 49, roll: 2 },
    { t: 2.86, pos: [0.06, 1.24, 4.25], look: [0, 1.42, -0.35], fov: 46, roll: -1.5 },
  ],
  [
    { t: 2.86, pos: [0.36, 1.26, 4.65], look: [0, 1.44, -0.35], fov: 48, roll: -2 },
    { t: 5.13, pos: [-0.04, 1.26, 4.05], look: [0, 1.44, -0.35], fov: 45, roll: 1 },
  ],
];
const ShotEscalation = (u: number, t: number, reg: Reg) => {
  const bigHosp = u >= 2.86; // f:601 "100 bed"
  const stamp50 = 1.53; // f:561 "₹50,000"
  const stamp5L = 4.06; // f:637 "₹5,00,000"
  const cam = handheld(camAt(ESC_CAM, u), t, 0.01, [[stamp50, 0.02], [2.86, 0.016], [stamp5L, 0.026]], u);
  const flash = 0.5 + 0.5 * Math.sin(u * 16);
  const D1 = perform(
    reg,
    "doctor",
    [
      { t: -1, pose: "cheer", expr: "shocked", yaw: 0.08, wag: 8 },
      { t: 2.86, pose: "cheer", expr: "crying", yaw: -0.04, hop: 0.14, wag: 11, dur: 0.25 },
    ],
    u,
    t,
    2,
    [stamp50, stamp5L],
  );
  return {
    cam,
    mood: WAR,
    focus: [0, 1.38, -0.35] as V3,
    blur: 1.5,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#201014" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#34121A" tex="plaster" p={[0, 3, -2.3]} />
        <SirenLamp p={[-1.08, 2.82, -2.02]} on={flash} color="#ff3a28" />
        <SirenLamp p={[1.08, 2.82, -2.02]} on={1 - flash} color="#ff3a28" />
        <ClinicBoard
          p={[0, 3.08, -2.14]}
          title={bigHosp ? "100+ BED HOSPITAL" : "REPEAT VIOLATION"}
          target={bigHosp ? "₹5,00,000 FINE" : "₹50,000 FINE"}
          sub={bigHosp ? "Maximum Escalation Penalty" : "Caught Multiple Times"}
          color="#ff5a4f"
          bg="#26080C"
          border="#ef4444"
        />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.55, 1.55]} color="#ff8e80" intensity={7.8} distance={7.5} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={3.0} color="#ff3a28" op={0.1} n={3} />
        <Cutout sprite={D1.sprite} p={[-0.12, 0.08, -0.58]} h={2.15} cam={cam.pos} shadow={false} lit squash={D1.squash} tilt={D1.tilt} hop={D1.hop} />
        {!bigHosp ? (
          <HypStamp text="₹50,000" p={[0, 1.04, 0.56]} w={0.86} k={cl((u - stamp50) / 0.15)} color="#dc2626" roll={-0.06} />
        ) : (
          <HypStamp text="₹5,00,000!" p={[0, 1.04, 0.56]} w={0.92} k={cl((u - stamp5L) / 0.15)} color="#dc2626" roll={-0.05} />
        )}
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text={bigHosp ? "100+ BED HOSPITAL" : "REPEAT OFFENCE"} color="#ff6b61" />
        <LowerThird
          title={bigHosp ? "Up To ₹5,00,000 Fine" : "Repeat Fine: ₹50,000"}
          slug={bigHosp ? "FOR 100+ BED HOSPITALS" : "MULTIPLE VIOLATIONS"}
          u={u}
          at={0.1}
          out={4.9}
          accent="#ff5a4f"
        />
      </>
    ),
  };
};

// =====================================================================================================
// PART 3 (22.30 - 29.93 s): Relief (Not Live Yet!) -> Hyperion Labs Branded Outro (Comment CLINIC)
// =====================================================================================================
const CUTS3 = [22.3, 24.97, 29.93];

// G (22.30 - 24.97 s): "रुकिए, कानून अभी लागू नहीं हुआ। अभी time है।"
const RELIEF_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.42, 1.24, 4.75], look: [0, 1.4, -0.35], fov: 49, roll: -1 },
    { t: 2.67, pos: [0.06, 1.24, 4.15], look: [0, 1.42, -0.35], fov: 45, roll: 0.6 },
  ],
];
const ShotRelief = (u: number, t: number, reg: Reg) => {
  const timeAt = 2.27; // f:737 "TIME"
  const cam = handheld(camAt(RELIEF_CAM, u), t, 0.005, [[0.04, 0.012], [timeAt, 0.012]], u);
  const B1 = perform(
    reg,
    "builder",
    [
      { t: -1, pose: "spread", expr: "happy", yaw: 0.14, talk: true },
      { t: 1.5, pose: "point", expr: "smug", yaw: 0.04, nod: true, dur: 0.35 },
    ],
    u,
    t,
    5,
  );
  return {
    cam,
    mood: NOIR,
    focus: [0, 1.38, -0.45] as V3,
    blur: 1.3,
    scene: (
      <>
        <M g={boxG(14, 0.1, 10)} c="#0A0A14" tex="stone" p={[0, -0.05, 0]} />
        <M g={boxG(14, 6.5, 0.3)} c="#0E1B28" tex="plaster" p={[0, 3, -2.3]} />
        <ClinicBoard
          p={[0, 3.08, -2.14]}
          title="GOOD NEWS"
          target="YOU HAVE TIME"
          sub="Law Not Enforced Yet!"
          color="#34D399"
          bg="#08241C"
          border="#10B981"
        />
        <Desk p={[0, 0, 0.1]} s={1.08} />
        <pointLight position={[0, 2.55, 1.75]} color="#D1FAE5" intensity={7.8} distance={7.8} decay={2} castShadow />
        <Shafts from={[0, 4.6, -1.2]} to={[0, 0.1, -0.9]} w={3.0} color="#34D399" op={0.08} n={3} />
        <Cutout sprite={B1.sprite} p={[0, 0.08, -0.58]} h={2.15} cam={cam.pos} shadow={false} lit squash={B1.squash} tilt={B1.tilt} />
        <HypStamp text="TIME LEFT ✓" p={[0, 1.04, 0.56]} w={0.86} k={cl((u - timeAt) / 0.16)} color="#059669" roll={-0.05} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text="STILL TIME TO PREPARE" color="#34D399" />
        <LowerThird title="Law Not Live Yet" slug="GET COMPLIANT BEFORE IT HITS" u={u} at={0.1} out={2.48} accent="#34D399" />
      </>
    ),
  };
};

// H (24.97 - 29.93 s): "Hyperion Labs आपकी website तैयार करेगा। Comment करो CLINIC।"
const OUTRO_CAM: Key[][] = [
  [
    { t: 0, pos: [-0.24, 1.38, 5.45], look: [0.02, 1.56, -0.45], fov: 50, roll: -0.6 },
    { t: 4.96, pos: [0.06, 1.42, 4.9], look: [0.04, 1.58, -0.45], fov: 47, roll: 0.4 },
  ],
];
const ShotOutro = (u: number, t: number, reg: Reg) => {
  const cam = handheld(camAt(OUTRO_CAM, u), t, 0.004, [[0.04, 0.012], [2.4, 0.012]], u);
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
        <HyperionsOutroBoard
          p={[0.32, 2.02, -0.62]}
          s={0.78}
          features={[
            "✓  मराठी • हिंदी • English Rates",
            "✓  Full Transparent Billing UI",
            "✓  Fast Mobile-First Website",
            "✓  Ready Before The Rule Hits",
          ]}
          cta={'COMMENT "CLINIC"  ↓'}
        />
        <pointLight position={[0, 2.75, 2.1]} color="#DDD6FE" intensity={8.4} distance={8.5} decay={2} />
        <Shafts from={[0.2, 5.0, -1.3]} to={[0.2, 0.2, -0.5]} w={3.4} color="#8B5CF6" op={0.09} n={4} />
        <Cutout sprite={B1.sprite} p={[-0.74, 0.06, -0.18]} h={1.74} cam={cam.pos} shadow={false} lit squash={B1.squash} tilt={B1.tilt} hop={B1.hop} />
      </>
    ),
    overlay: (
      <>
        <BrandPill />
        <Slug text='COMMENT "CLINIC"' color="#A78BFA" />
        <LowerThird title="Hyperion Labs" slug="BUILD • AUTOMATE • SCALE" u={u} at={0.12} out={4.7} accent="#8B5CF6" />
      </>
    ),
  };
};

// =====================================================================================================
// Composition wrappers (3 9:16 parts covering all 898 frames = 29.93 s)
// =====================================================================================================
export const TQ_PART1_FRAMES = Math.round(CUTS1[3] * FPS); // 300
export const ThreeQuestionsPart1: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = f / FPS;
  const i = s < CUTS1[1] ? 0 : s < CUTS1[2] ? 1 : 2;
  const u = s - CUTS1[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotHook(u, t, reg) : i === 1 ? ShotThreeQuestions(u, t, reg) : ShotQ1(u, t);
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
      <Captions captions={TQ_CAPTIONS} baseFrame={0} />
      {audio ? <Audio src={staticFile(NARRATION)} /> : null}
    </AbsoluteFill>
  );
};

export const TQ_PART2_START = TQ_PART1_FRAMES; // 300
export const TQ_PART2_FRAMES = Math.round(CUTS2[3] * FPS) - TQ_PART2_START; // 369
export const ThreeQuestionsPart2: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const f = useCurrentFrame();
  const s = (TQ_PART2_START + f) / FPS;
  const i = s < CUTS2[1] ? 0 : s < CUTS2[2] ? 1 : 2;
  const u = s - CUTS2[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotQ2(u, t) : i === 1 ? ShotQ3(u, t, reg) : ShotEscalation(u, t, reg);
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
      <Captions captions={TQ_CAPTIONS} baseFrame={TQ_PART2_START} />
      {audio ? <Audio src={staticFile(NARRATION)} startFrom={TQ_PART2_START} /> : null}
    </AbsoluteFill>
  );
};

export const TQ_PART3_START = TQ_PART2_START + TQ_PART2_FRAMES; // 669
export const TQ_PART3_FRAMES = TQ_TOTAL_FRAMES - TQ_PART3_START; // 229
export const ThreeQuestionsPart3: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const fonts = useFonts();
  const brandOk = useBrandMark();
  const f = useCurrentFrame();
  const s = (TQ_PART3_START + f) / FPS;
  const i = s < CUTS3[1] ? 0 : 1;
  const u = s - CUTS3[i];
  const t = 1.2 + s;
  const { sh, reg } = React.useMemo(() => {
    const reg: Reg = {};
    const sh = i === 0 ? ShotRelief(u, t, reg) : ShotOutro(u, t, reg);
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
      <Captions captions={TQ_CAPTIONS} baseFrame={TQ_PART3_START} />
      {audio ? <Audio src={staticFile(NARRATION)} startFrom={TQ_PART3_START} /> : null}
    </AbsoluteFill>
  );
};
