import React from "react";
import { Composition } from "remotion";
import { Demo, DEMO_MOODS } from "./demo/Demo";
import { DemoCast } from "./demo/DemoCast";
import { DemoMove, MOVE_FRAMES } from "./demo/DemoMove";
import { GulfFilm, PART1_FRAMES } from "./gulf/Film";
import { GulfCut } from "./gulf/Cutout";
import { GulfDark } from "./gulf/Dark";
import { DARK_FRAMES, GulfDarkFilm, GulfPart2, GulfPart3, GulfPart4, PART2_FRAMES, PART3_FRAMES, PART4_FRAMES } from "./gulf/DarkFilm";
import { GulfMapFilm, MAP_FRAMES } from "./gulf/MapFilm";
import { GulfLook } from "./gulf/Look";
import { SUB } from "./inkbeat/core/frame";
import {
  BERLIN_PART1_FRAMES, BERLIN_PART2_FRAMES, BERLIN_PART3_FRAMES,
  BerlinPart1, BerlinPart2, BerlinPart3,
} from "./berlin/BerlinFilm";
import {
  PETROV_PART1_FRAMES, PETROV_PART2_FRAMES, PETROV_PART3_FRAMES,
  PetrovPart1, PetrovPart2, PetrovPart3,
} from "./petrov/PetrovFilm";
import {
  ARKHIPOV_PART1_FRAMES, ARKHIPOV_PART2_FRAMES, ARKHIPOV_PART3_FRAMES,
  ArkhipovPart1, ArkhipovPart2, ArkhipovPart3,
} from "./arkhipov/ArkhipovFilm";
import {
  MINCEMEAT_PART1_FRAMES, MINCEMEAT_PART2_FRAMES, MINCEMEAT_PART3_FRAMES,
  MincemeatPart1, MincemeatPart2, MincemeatPart3,
} from "./mincemeat/MincemeatFilm";
import {
  NORWAY_PART1_FRAMES, NORWAY_PART2_FRAMES, NORWAY_PART3_FRAMES,
  NorwayPart1, NorwayPart2, NorwayPart3,
} from "./norway/NorwayFilm";
import {
  GOLDSBORO_PART1_FRAMES, GOLDSBORO_PART2_FRAMES, GOLDSBORO_PART3_FRAMES,
  GoldsboroPart1, GoldsboroPart2, GoldsboroPart3,
} from "./goldsboro/GoldsboroFilm";
import {
  CHERNOBYL_PART1_FRAMES, CHERNOBYL_PART2_FRAMES, CHERNOBYL_PART3_FRAMES,
  ChernobylPart1, ChernobylPart2, ChernobylPart3,
} from "./chernobyl/ChernobylFilm";
import {
  BUNYAN_PART1_FRAMES, BUNYAN_PART2_FRAMES, BUNYAN_PART3_FRAMES,
  BunyanPart1, BunyanPart2, BunyanPart3,
} from "./bunyan/BunyanFilm";
import {
  ARCHER_PART1_FRAMES, ARCHER_PART2_FRAMES, ARCHER_PART3_FRAMES,
  ArcherPart1, ArcherPart2, ArcherPart3,
} from "./archer/ArcherFilm";
import {
  SOLAR_PART1_FRAMES, SOLAR_PART2_FRAMES, SOLAR_PART3_FRAMES,
  SolarPart1, SolarPart2, SolarPart3,
} from "./solar/SolarFilm";
import {
  AZORIAN_PART1_FRAMES, AZORIAN_PART2_FRAMES, AZORIAN_PART3_FRAMES,
  AzorianPart1, AzorianPart2, AzorianPart3,
} from "./azorian/AzorianFilm";
import {
  RUST_PART1_FRAMES, RUST_PART2_FRAMES, RUST_PART3_FRAMES,
  RustPart1, RustPart2, RustPart3,
} from "./rust/RustFilm";
import {
  U2_PART1_FRAMES, U2_PART2_FRAMES, U2_PART3_FRAMES,
  U2Part1, U2Part2, U2Part3,
} from "./u2/U2Film";
import {
  DAMASCUS_PART1_FRAMES, DAMASCUS_PART2_FRAMES, DAMASCUS_PART3_FRAMES,
  DamascusPart1, DamascusPart2, DamascusPart3,
} from "./damascus/DamascusFilm";
import {
  TAPE_PART1_FRAMES, TAPE_PART2_FRAMES, TAPE_PART3_FRAMES,
  TapePart1, TapePart2, TapePart3,
} from "./tape/TapeFilm";
import {
  PALOMARES_PART1_FRAMES, PALOMARES_PART2_FRAMES, PALOMARES_PART3_FRAMES,
  PalomaresPart1, PalomaresPart2, PalomaresPart3,
} from "./palomares/PalomaresFilm";
import {
  CHARLIE_PART1_FRAMES, CHARLIE_PART2_FRAMES, CHARLIE_PART3_FRAMES,
  CharliePart1, CharliePart2, CharliePart3,
} from "./charlie/CharlieFilm";
import {
  CHARLIE_V2_PART1_FRAMES, CHARLIE_V2_PART2_FRAMES, CHARLIE_V2_PART3_FRAMES,
  CharlieV2Part1, CharlieV2Part2, CharlieV2Part3,
} from "./charlie_v2/CharlieV2Film";
import {
  DAMASCUS_V2_PART1_FRAMES, DAMASCUS_V2_PART2_FRAMES, DAMASCUS_V2_PART3_FRAMES,
  DamascusV2Part1, DamascusV2Part2, DamascusV2Part3,
} from "./damascus_v2/DamascusV2Film";

// DemoHero: a low hero framing with foreground props. Demo: one still. Demo-<mood>: the same frame in each act light. DemoWide: the whole set.
// DemoCast: the three example characters in a row (a landscape family sheet).
// DemoMove: a 3 s beat-rig move (sharp). DemoMoveSub: the same at SUB × fps for motion blur (average with ffmpeg tmix).
export const Root: React.FC = () => (
  <>
    <Composition id="Demo" component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: "day", wide: false }} />
    <Composition id="DemoHero" component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: "dusk", wide: false, hero: true }} />
    <Composition id="DemoWide" component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: "day", wide: true }} />
    {DEMO_MOODS.map((m) => (
      <Composition key={m} id={`Demo-${m}`} component={Demo} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{ mood: m, wide: false }} />
    ))}
    <Composition id="DemoCast" component={DemoCast} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ mood: "day" }} />
    <Composition id="GulfFilm" component={GulfFilm} durationInFrames={PART1_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ audio: true }} />
    <Composition id="CutMap" component={GulfCut} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ shot: "map" as const }} />
    <Composition id="CutOffice" component={GulfCut} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ shot: "office" as const }} />
    <Composition id="DarkOffice" component={GulfDark} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ shot: "office" as const }} />
    <Composition id="DarkMap" component={GulfDark} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ shot: "map" as const }} />
    <Composition id="DarkFilm" component={GulfDarkFilm} durationInFrames={DARK_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ audio: true }} />
    <Composition id="MapFilm" component={GulfMapFilm} durationInFrames={MAP_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ audio: true }} />
    <Composition id="Part2" component={GulfPart2} durationInFrames={PART2_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ audio: true }} />
    <Composition id="Part3" component={GulfPart3} durationInFrames={PART3_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ audio: true }} />
    <Composition id="Part4" component={GulfPart4} durationInFrames={PART4_FRAMES} fps={30} width={1920} height={1080} defaultProps={{ audio: true }} />
    <Composition id="GulfMap" component={GulfLook} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ shot: "map" as const }} />
    <Composition id="GulfProps" component={GulfLook} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ shot: "props" as const }} />
    <Composition id="GulfClose" component={GulfLook} durationInFrames={30} fps={30} width={1920} height={1080} defaultProps={{ shot: "close" as const }} />
    <Composition id="DemoMove"component={DemoMove} durationInFrames={MOVE_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ sub: false }} />
    <Composition id="DemoMoveSub" component={DemoMove} durationInFrames={MOVE_FRAMES * SUB} fps={30 * SUB} width={1080} height={1920} defaultProps={{ sub: true }} />
    <Composition id="BerlinPart1" component={BerlinPart1} durationInFrames={BERLIN_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="BerlinPart2" component={BerlinPart2} durationInFrames={BERLIN_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="BerlinPart3" component={BerlinPart3} durationInFrames={BERLIN_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="PetrovPart1" component={PetrovPart1} durationInFrames={PETROV_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="PetrovPart2" component={PetrovPart2} durationInFrames={PETROV_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="PetrovPart3" component={PetrovPart3} durationInFrames={PETROV_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ArkhipovPart1" component={ArkhipovPart1} durationInFrames={ARKHIPOV_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ArkhipovPart2" component={ArkhipovPart2} durationInFrames={ARKHIPOV_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ArkhipovPart3" component={ArkhipovPart3} durationInFrames={ARKHIPOV_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="MincemeatPart1" component={MincemeatPart1} durationInFrames={MINCEMEAT_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="MincemeatPart2" component={MincemeatPart2} durationInFrames={MINCEMEAT_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="MincemeatPart3" component={MincemeatPart3} durationInFrames={MINCEMEAT_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="NorwayPart1" component={NorwayPart1} durationInFrames={NORWAY_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="NorwayPart2" component={NorwayPart2} durationInFrames={NORWAY_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="NorwayPart3" component={NorwayPart3} durationInFrames={NORWAY_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="GoldsboroPart1" component={GoldsboroPart1} durationInFrames={GOLDSBORO_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="GoldsboroPart2" component={GoldsboroPart2} durationInFrames={GOLDSBORO_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="GoldsboroPart3" component={GoldsboroPart3} durationInFrames={GOLDSBORO_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ChernobylPart1" component={ChernobylPart1} durationInFrames={CHERNOBYL_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ChernobylPart2" component={ChernobylPart2} durationInFrames={CHERNOBYL_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ChernobylPart3" component={ChernobylPart3} durationInFrames={CHERNOBYL_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="BunyanPart1" component={BunyanPart1} durationInFrames={BUNYAN_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="BunyanPart2" component={BunyanPart2} durationInFrames={BUNYAN_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="BunyanPart3" component={BunyanPart3} durationInFrames={BUNYAN_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ArcherPart1" component={ArcherPart1} durationInFrames={ARCHER_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ArcherPart2" component={ArcherPart2} durationInFrames={ARCHER_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="ArcherPart3" component={ArcherPart3} durationInFrames={ARCHER_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="SolarPart1" component={SolarPart1} durationInFrames={SOLAR_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="SolarPart2" component={SolarPart2} durationInFrames={SOLAR_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="SolarPart3" component={SolarPart3} durationInFrames={SOLAR_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="AzorianPart1" component={AzorianPart1} durationInFrames={AZORIAN_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="AzorianPart2" component={AzorianPart2} durationInFrames={AZORIAN_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="AzorianPart3" component={AzorianPart3} durationInFrames={AZORIAN_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="RustPart1" component={RustPart1} durationInFrames={RUST_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="RustPart2" component={RustPart2} durationInFrames={RUST_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="RustPart3" component={RustPart3} durationInFrames={RUST_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="U2Part1" component={U2Part1} durationInFrames={U2_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="U2Part2" component={U2Part2} durationInFrames={U2_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="U2Part3" component={U2Part3} durationInFrames={U2_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="DamascusPart1" component={DamascusPart1} durationInFrames={DAMASCUS_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="DamascusPart2" component={DamascusPart2} durationInFrames={DAMASCUS_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="DamascusPart3" component={DamascusPart3} durationInFrames={DAMASCUS_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="TapePart1" component={TapePart1} durationInFrames={TAPE_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="TapePart2" component={TapePart2} durationInFrames={TAPE_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="TapePart3" component={TapePart3} durationInFrames={TAPE_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="PalomaresPart1" component={PalomaresPart1} durationInFrames={PALOMARES_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="PalomaresPart2" component={PalomaresPart2} durationInFrames={PALOMARES_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="PalomaresPart3" component={PalomaresPart3} durationInFrames={PALOMARES_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="CharliePart1" component={CharliePart1} durationInFrames={CHARLIE_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="CharliePart2" component={CharliePart2} durationInFrames={CHARLIE_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="CharliePart3" component={CharliePart3} durationInFrames={CHARLIE_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="CharlieV2Part1" component={CharlieV2Part1} durationInFrames={CHARLIE_V2_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="CharlieV2Part2" component={CharlieV2Part2} durationInFrames={CHARLIE_V2_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="CharlieV2Part3" component={CharlieV2Part3} durationInFrames={CHARLIE_V2_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="DamascusV2Part1" component={DamascusV2Part1} durationInFrames={DAMASCUS_V2_PART1_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="DamascusV2Part2" component={DamascusV2Part2} durationInFrames={DAMASCUS_V2_PART2_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
    <Composition id="DamascusV2Part3" component={DamascusV2Part3} durationInFrames={DAMASCUS_V2_PART3_FRAMES} fps={30} width={1080} height={1920} defaultProps={{ audio: false }} />
  </>
);
