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
import {
  TQ_PART1_FRAMES,
  TQ_PART2_FRAMES,
  TQ_PART3_FRAMES,
  ThreeQuestionsPart1,
  ThreeQuestionsPart2,
  ThreeQuestionsPart3,
} from "./videos/three-questions/ThreeQuestionsFilm";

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
    <Composition
      id="ThreeQuestionsPart1"
      component={ThreeQuestionsPart1}
      durationInFrames={TQ_PART1_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ audio: false }}
    />
    <Composition
      id="ThreeQuestionsPart2"
      component={ThreeQuestionsPart2}
      durationInFrames={TQ_PART2_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ audio: false }}
    />
    <Composition
      id="ThreeQuestionsPart3"
      component={ThreeQuestionsPart3}
      durationInFrames={TQ_PART3_FRAMES}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ audio: false }}
    />
  </>
);
