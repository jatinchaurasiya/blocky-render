// Hyperions Labs — Standalone Root (separate from trey-dark-toons history Shorts).
// Add new Hyperions Labs videos under src/videos/<slug>/ and register their parts here.
import React from "react";
import { Composition } from "remotion";
import {
  CLINIC_RULE_PART1_FRAMES,
  CLINIC_RULE_PART2_FRAMES,
  CLINIC_RULE_PART3_FRAMES,
  ClinicRulePart1,
  ClinicRulePart2,
  ClinicRulePart3,
} from "./videos/clinic-rule/ClinicRuleFilm";

export const Root: React.FC = () => (
  <>
    <Composition
      id="ClinicRulePart1"
      component={ClinicRulePart1}
      durationInFrames={CLINIC_RULE_PART1_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ audio: false }}
    />
    <Composition
      id="ClinicRulePart2"
      component={ClinicRulePart2}
      durationInFrames={CLINIC_RULE_PART2_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ audio: false }}
    />
    <Composition
      id="ClinicRulePart3"
      component={ClinicRulePart3}
      durationInFrames={CLINIC_RULE_PART3_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ audio: false }}
    />
  </>
);
