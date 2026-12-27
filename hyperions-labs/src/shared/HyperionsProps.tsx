// Bespoke 3D props for the Hyperions Labs Maharashtra Clinic Compliance Short.
// Crisp unlit display canvases (Poppins + Noto Sans Devanagari) inside lit toon 3D frames.
import React from "react";
import { M, boxG, canvasTex, coreMat, cylG, sphG } from "../engine/inkbeat/core/kit";
import type { V3 } from "../engine/inkbeat/types";

const FONT = 'Poppins, "Noto Sans Devanagari", sans-serif';
const MONO = '"Courier New", Courier, monospace';

const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
};

/** Glowing wall notice board with optional subtitle and accent bar */
export const ClinicBoard: React.FC<{
  p: V3;
  title: string;
  target: string;
  sub?: string;
  color?: string;
  bg?: string;
  border?: string;
  w?: number;
  h?: number;
}> = ({
  p,
  title,
  target,
  sub = "",
  color = "#45f298",
  bg = "#101822",
  border = "#3a6878",
  w = 2.42,
  h = 1.48,
}) => {
  const key = `hyp_wb_${title}_${target}_${sub}_${color}_${bg}`;
  const tex = canvasTex(key, 768, 464, (g, cw, ch) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, cw, ch);
    g.strokeStyle = border;
    g.lineWidth = 10;
    roundRect(g, 14, 14, cw - 28, ch - 28, 22);
    g.stroke();

    // Accent strip top
    g.fillStyle = color;
    g.fillRect(cw / 2 - 140, 44, 280, 7);

    g.fillStyle = "#e6eef5";
    g.font = `700 32px ${MONO}`;
    g.textAlign = "center";
    g.fillText(title, cw / 2, 118);

    g.fillStyle = color;
    let fs = 74;
    g.font = `800 ${fs}px ${FONT}`;
    while (g.measureText(target).width > cw * 0.84 && fs > 34) {
      fs -= 4;
      g.font = `800 ${fs}px ${FONT}`;
    }
    g.fillText(target, cw / 2, 242);

    if (sub) {
      g.fillStyle = "#f3ecdc";
      let sfs = 34;
      g.font = `700 ${sfs}px ${FONT}`;
      while (g.measureText(sub).width > cw * 0.86 && sfs > 22) {
        sfs -= 2;
        g.font = `700 ${sfs}px ${FONT}`;
      }
      g.fillText(sub, cw / 2, 344);
    }

    g.strokeStyle = "rgba(255,255,255,0.22)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(120, 392);
    g.lineTo(cw - 120, 392);
    g.stroke();
  });
  return (
    <group position={p}>
      <M g={boxG(w, h, 0.09)} c="#1c222b" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.052]} userData={{ outline: false }}>
        <planeGeometry args={[w - 0.16, h - 0.16]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Medical cross sign mounted on wall or stand */
export const MedCross: React.FC<{ p: V3; s?: number; color?: string }> = ({ p, s = 1, color = "#45f298" }) => (
  <group position={p} scale={s}>
    <mesh geometry={boxG(0.32, 0.92, 0.08)} material={coreMat(color, 1.05)} userData={{ outline: false }} />
    <mesh geometry={boxG(0.92, 0.32, 0.08)} material={coreMat(color, 1.05)} userData={{ outline: false }} />
  </group>
);

/** Flashing warning siren lamp */
export const SirenLamp: React.FC<{ p: V3; on: number; color?: string }> = ({ p, on, color = "#ff3a28" }) => (
  <group position={p}>
    <M g={cylG(0.11, 0.14, 0.09, 16)} c="#20242c" p={[0, 0, 0]} />
    <mesh geometry={sphG(0.11, 16)} material={coreMat(color, 0.35 + on * 1.15)} position={[0, 0.09, 0]} userData={{ outline: false }} />
    <pointLight position={[0, 0.16, 0.25]} color={color} intensity={on * 8.0} distance={6.8} decay={2} />
  </group>
);

/** Multilingual clinic website rate-card screen (switches Marathi / Hindi / English) */
const langScreenTex = (lang: "mr" | "hi" | "en") =>
  canvasTex(`hyp_lang_${lang}`, 640, 820, (g, w, h) => {
    g.fillStyle = "#f7fafc";
    g.fillRect(0, 0, w, h);

    // Browser bar
    g.fillStyle = "#0f1e2e";
    g.fillRect(0, 0, w, 96);
    g.fillStyle = "#ff5f57";
    g.beginPath(); g.arc(40, 48, 10, 0, 7); g.fill();
    g.fillStyle = "#febc2e";
    g.beginPath(); g.arc(72, 48, 10, 0, 7); g.fill();
    g.fillStyle = "#28c840";
    g.beginPath(); g.arc(104, 48, 10, 0, 7); g.fill();

    // URL pill
    g.fillStyle = "#1c334a";
    roundRect(g, 138, 26, 464, 44, 14);
    g.fill();
    g.fillStyle = "#7cf5b6";
    g.font = `700 22px ${MONO}`;
    g.textAlign = "left";
    g.fillText("https://yourclinic.in/rates", 162, 55);

    // Language pills
    const pills: [string, "mr" | "hi" | "en"][] = [
      ["मराठी", "mr"],
      ["हिंदी", "hi"],
      ["English", "en"],
    ];
    pills.forEach(([label, code], idx) => {
      const x = 38 + idx * 194;
      const active = code === lang;
      g.fillStyle = active ? "#0e9f6e" : "#e2e8f0";
      roundRect(g, x, 122, 174, 58, 16);
      g.fill();
      g.fillStyle = active ? "#ffffff" : "#334155";
      g.font = `800 28px ${FONT}`;
      g.textAlign = "center";
      g.fillText(label, x + 87, 160);
    });

    const header =
      lang === "mr" ? "उपचार दर पत्रक"
      : lang === "hi" ? "उपचार दर सूची"
      : "Treatment Rate Card";
    const sub =
      lang === "mr" ? "कोणतेही छुपे शुल्क नाही"
      : lang === "hi" ? "कोई hidden charges नहीं"
      : "100% Transparent • No Hidden Fees";
    const rows =
      lang === "mr"
        ? [["OPD तपासणी", "₹300"], ["रक्त तपासणी (CBC)", "₹450"], ["ECG तपासणी", "₹400"], ["डेंग्यू चाचणी", "₹600"]]
        : lang === "hi"
        ? [["OPD परामर्श", "₹300"], ["ब्लड टेस्ट (CBC)", "₹450"], ["ECG जाँच", "₹400"], ["डेंगू टेस्ट", "₹600"]]
        : [["OPD Consultation", "₹300"], ["Blood Test (CBC)", "₹450"], ["ECG Screening", "₹400"], ["Dengue Panel", "₹600"]];
    const cta =
      lang === "mr" ? "अपॉइंटमेंट बुक करा"
      : lang === "hi" ? "अभी बुक करें"
      : "BOOK APPOINTMENT";

    g.fillStyle = "#0f172a";
    g.font = `800 42px ${FONT}`;
    g.textAlign = "left";
    g.fillText(header, 42, 246);

    g.fillStyle = "#0e9f6e";
    g.font = `700 24px ${FONT}`;
    g.fillText("✓  " + sub, 42, 290);

    // Rate table rows
    rows.forEach(([label, price], idx) => {
      const y = 324 + idx * 82;
      g.fillStyle = idx % 2 === 0 ? "#eaf3f1" : "#ffffff";
      roundRect(g, 38, y, w - 76, 68, 12);
      g.fill();
      g.strokeStyle = "#cbd5e1";
      g.lineWidth = 2;
      g.stroke();

      g.fillStyle = "#1e293b";
      g.font = `700 28px ${FONT}`;
      g.textAlign = "left";
      g.fillText(label, 62, y + 44);

      g.fillStyle = "#0f766e";
      g.font = `800 32px ${FONT}`;
      g.textAlign = "right";
      g.fillText(price, w - 62, y + 45);
    });

    // Mobile Booking CTA Button
    g.fillStyle = "#0e9f6e";
    roundRect(g, 42, 690, w - 84, 86, 22);
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = `800 32px ${FONT}`;
    g.textAlign = "center";
    g.fillText(cta + "  →", w / 2, 745);
  });

/** Glowing 3D website monitor frame */
export const RateScreen: React.FC<{
  p: V3;
  yaw?: number;
  s?: number;
  lang: "mr" | "hi" | "en";
  glow?: string;
}> = ({ p, yaw = 0, s = 1, lang, glow = "#45f298" }) => (
  <group position={p} rotation={[0, yaw, 0]} scale={s}>
    {/* Stand + outer bezel */}
    <M g={boxG(0.68, 0.06, 0.36)} c="#1e2530" p={[0, 0.03, 0]} />
    <M g={boxG(0.14, 0.32, 0.12)} c="#26303d" p={[0, 0.18, -0.05]} />
    <M g={boxG(1.36, 1.72, 0.14)} c="#111824" p={[0, 1.05, 0]} />
    <mesh position={[0, 1.05, 0.078]} userData={{ outline: false }}>
      <planeGeometry args={[1.22, 1.56]} />
      <meshBasicMaterial map={langScreenTex(lang)} toneMapped={false} />
    </mesh>
    <pointLight position={[0, 1.1, 0.72]} color={glow} intensity={3.2} distance={5.0} decay={2} />
  </group>
);

/** 3D Smartphone showing Google Search comparison ("No Website" vs "Booked Next Clinic") */
const googlePhoneTex = (state: "search" | "noweb" | "booked") =>
  canvasTex(`hyp_gphone_${state}`, 512, 920, (g, w, h) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, w, h);

    // Status bar
    g.fillStyle = "#0f172a";
    g.fillRect(0, 0, w, 46);
    g.fillStyle = "#fff";
    g.font = `700 20px ${MONO}`;
    g.textAlign = "left";
    g.fillText("9:41", 26, 30);
    g.textAlign = "right";
    g.fillText("5G  100%", w - 26, 30);

    // Google search pill
    g.fillStyle = "#f1f5f9";
    roundRect(g, 24, 72, w - 48, 68, 34);
    g.fill();
    g.strokeStyle = "#cbd5e1";
    g.lineWidth = 3;
    g.stroke();

    // Google colored dots
    const cols = ["#4285f4", "#ea4335", "#fbbc05", "#34a853"];
    cols.forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath();
      g.arc(52 + i * 11, 106, 5, 0, 7);
      g.fill();
    });
    g.fillStyle = "#0f172a";
    g.font = `700 25px ${FONT}`;
    g.textAlign = "left";
    g.fillText("clinic near me", 112, 115);

    // Card 1: Old Clinic (no website, unclear prices)
    const fade1 = state === "booked" ? 0.55 : 1;
    g.save();
    g.globalAlpha = fade1;
    g.fillStyle = state === "noweb" ? "#fff1f2" : "#f1f5f9";
    roundRect(g, 24, 174, w - 48, 250, 22);
    g.fill();
    g.strokeStyle = state === "noweb" ? "#e11d48" : "#94a3b8";
    g.lineWidth = state === "noweb" ? 5 : 2.5;
    g.stroke();

    g.fillStyle = "#0f172a";
    g.font = `800 30px ${FONT}`;
    g.fillText("Your Clinic", 48, 228);
    g.fillStyle = "#be123c";
    g.font = `700 24px ${FONT}`;
    g.fillText("✕  No Website Found", 48, 276);
    g.fillText("✕  Rates Not Listed", 48, 318);
    g.fillStyle = "#475569";
    roundRect(g, 48, 344, 210, 52, 14);
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = `800 22px ${FONT}`;
    g.textAlign = "center";
    g.fillText("SKIPPED ↓", 153, 378);
    g.restore();

    // Card 2: Upgraded Competitor Clinic
    const highlight2 = state === "booked";
    g.fillStyle = highlight2 ? "#ecfdf5" : "#f8fafc";
    roundRect(g, 24, 456, w - 48, 318, 22);
    g.fill();
    g.strokeStyle = highlight2 ? "#10b981" : "#cbd5e1";
    g.lineWidth = highlight2 ? 6 : 2;
    g.stroke();

    g.fillStyle = "#0f172a";
    g.textAlign = "left";
    g.font = `800 30px ${FONT}`;
    g.fillText("Next Clinic  ★ 4.9", 48, 512);
    g.fillStyle = "#059669";
    g.font = `700 23px ${FONT}`;
    g.fillText("✓  Official Website Online", 48, 558);
    g.fillText("✓  मराठी • हिंदी • English", 48, 598);
    g.fillText("✓  OPD ₹300 • Clear Rates", 48, 638);

    // Booking button
    g.fillStyle = highlight2 ? "#059669" : "#0ea5e9";
    roundRect(g, 48, 672, w - 96, 72, 18);
    g.fill();
    g.fillStyle = "#ffffff";
    g.font = `800 28px ${FONT}`;
    g.textAlign = "center";
    g.fillText(highlight2 ? "✓  BOOKED!" : "BOOK NOW", w / 2, 718);

    // Bottom swipe indicator
    g.fillStyle = "#cbd5e1";
    roundRect(g, w / 2 - 70, h - 38, 140, 10, 5);
    g.fill();
  });

export const GooglePhone: React.FC<{
  p: V3;
  yaw?: number;
  roll?: number;
  s?: number;
  state: "search" | "noweb" | "booked";
}> = ({ p, yaw = 0, roll = 0, s = 1, state }) => (
  <group position={p} rotation={[0, yaw, roll]} scale={s}>
    {/* Phone chassis */}
    <M g={boxG(1.12, 1.98, 0.12)} c="#141923" p={[0, 0, 0]} />
    {/* Camera notch bar */}
    <M g={boxG(0.28, 0.05, 0.03)} c="#05070a" p={[0, 0.89, 0.072]} />
    <mesh position={[0, 0, 0.068]} userData={{ outline: false }}>
      <planeGeometry args={[1.0, 1.8]} />
      <meshBasicMaterial map={googlePhoneTex(state)} toneMapped={false} />
    </mesh>
    <pointLight
      position={[0, 0.1, 0.8]}
      color={state === "booked" ? "#34d399" : state === "noweb" ? "#fb7185" : "#93c5fd"}
      intensity={3.4}
      distance={5.2}
      decay={2}
    />
  </group>
);

/** Penalty / Invoice sheet resting on desk for the ₹50,000 fine scene */
export const PenaltyInvoice: React.FC<{ p: V3; yaw?: number; s?: number }> = ({ p, yaw = 0, s = 1 }) => {
  const tex = canvasTex("hyp_penalty_bill", 512, 640, (g, w, h) => {
    g.fillStyle = "#fbf6ea";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#dc2626";
    g.lineWidth = 10;
    g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = "#dc2626";
    g.font = `800 38px ${MONO}`;
    g.textAlign = "center";
    g.fillText("OVERCHARGE NOTICE", w / 2, 92);
    g.fillStyle = "#1e293b";
    g.font = `700 28px ${FONT}`;
    g.textAlign = "left";
    g.fillText("Displayed Rate:  ₹300", 48, 188);
    g.fillText("Charged Bill:     ₹1,200", 48, 246);
    g.strokeStyle = "#94a3b8";
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(48, 290); g.lineTo(w - 48, 290); g.stroke();
    g.fillStyle = "#dc2626";
    g.font = `800 30px ${FONT}`;
    g.textAlign = "center";
    g.fillText("PENALTY UP TO", w / 2, 372);
    g.font = `800 68px ${FONT}`;
    g.fillText("₹50,000", w / 2, 466);
    g.fillStyle = "#334155";
    g.font = `700 24px ${MONO}`;
    g.fillText("MAHARASHTRA RULE", w / 2, 548);
  });
  return (
    <group position={p} rotation={[0, yaw, 0]} scale={s}>
      <M g={boxG(1.12, 1.38, 0.05)} c="#fbf6ea" p={[0, 0.69, 0]} />
      <mesh position={[0, 0.69, 0.03]} userData={{ outline: false }}>
        <planeGeometry args={[1.04, 1.3]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Branded Hyperions Labs hero outro board */
export const HyperionsOutroBoard: React.FC<{ p: V3; s?: number }> = ({ p, s = 1 }) => {
  const tex = canvasTex("hyp_outro_card", 768, 920, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "#07131e");
    grd.addColorStop(1, "#0b2530");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);

    g.strokeStyle = "#45f298";
    g.lineWidth = 10;
    roundRect(g, 24, 24, w - 48, h - 48, 34);
    g.stroke();

    // Glowing H emblem
    g.fillStyle = "#45f298";
    roundRect(g, w / 2 - 74, 86, 148, 148, 32);
    g.fill();
    g.fillStyle = "#07131e";
    g.font = `800 94px ${FONT}`;
    g.textAlign = "center";
    g.fillText("H", w / 2, 194);

    g.fillStyle = "#ffffff";
    g.font = `800 58px ${FONT}`;
    g.fillText("HYPERIONS LABS", w / 2, 326);

    g.fillStyle = "#ffd84d";
    g.font = `700 28px ${MONO}`;
    g.fillText("CLINIC & HOSPITAL WEBSITES", w / 2, 386);

    // Feature pills
    const feats = [
      "✓  मराठी • हिंदी • English Rates",
      "✓  Clean, Fast & Mobile-First",
      "✓  1-Tap Appointment Booking",
      "✓  Maharashtra Rule Compliant",
    ];
    feats.forEach((ft, i) => {
      const y = 456 + i * 74;
      g.fillStyle = "rgba(69,242,152,0.12)";
      roundRect(g, 66, y, w - 132, 58, 14);
      g.fill();
      g.fillStyle = "#e2fdf0";
      g.font = `700 28px ${FONT}`;
      g.textAlign = "center";
      g.fillText(ft, w / 2, y + 39);
    });

    // CTA button
    g.fillStyle = "#45f298";
    roundRect(g, 82, 778, w - 164, 92, 26);
    g.fill();
    g.fillStyle = "#062016";
    g.font = `800 36px ${FONT}`;
    g.textAlign = "center";
    g.fillText("CONTACT TODAY  →", w / 2, 837);
  });
  return (
    <group position={p} scale={s}>
      <M g={boxG(2.26, 2.7, 0.14)} c="#0c1d28" p={[0, 0, 0]} />
      <mesh position={[0, 0, 0.08]} userData={{ outline: false }}>
        <planeGeometry args={[2.1, 2.52]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <pointLight position={[0, 0.1, 1.3]} color="#45f298" intensity={5.2} distance={7.5} decay={2} />
    </group>
  );
};
