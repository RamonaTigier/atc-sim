// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
import type { LevelDef } from "../sim/types";
import { T } from "../i18n";
import { light } from "./schwarze-heide";

/** Dawn over the Hill Country: the neighbours leave first, two early guests come in */
const AIRPARK_FIRST_LIGHT: LevelDef = {
  id: "kestrel-first-light", get name() { return T.level.airparkFirstLight.name; }, get description() { return T.level.airparkFirstLight.description; },
  airportId: "k1t7", startClockMin: 6 * 60 + 40, durationMin: 24, typicalMin: 13, runwayId: "13", wind: { dirDeg: 120, speedKt: 3 },
  maxAircraft: 12, targetMovements: 5,
  flights: [
    light("N664YG", "UL", "arr", 0, "WIMBERLEY"), light("N55721", "SEP", "dep", .5, "W5"), light("N8691N", "SEPL", "dep", 3.25, "W6"), light("N825RW", "MEP", "arr", 3.5, "SISTERDALE", ["F13"]),
    light("N524U", "SEP", "dep", 5.75, "W4"), light("N379QS", "UL", "dep", 8.5, "W3"),
  ],
};
/** Saturday breakfast at the airpark: everybody wants to land, hardly anybody leaves */
const AIRPARK_PANCAKES: LevelDef = {
  id: "kestrel-pancakes", get name() { return T.level.airparkPancakes.name; }, get description() { return T.level.airparkPancakes.description; },
  airportId: "k1t7", startClockMin: 9 * 60 + 5, durationMin: 32, typicalMin: 21, runwayId: "13", wind: { dirDeg: 150, speedKt: 7 },
  maxAircraft: 12, targetMovements: 8,
  flights: [
    light("N155WC", "SEPL", "arr", 0, "WIMBERLEY"), light("N3439Z", "SEPL", "arr", 2.5, "WIMBERLEY"), light("N2230U", "SEP", "arr", 5, "CANYON"), light("N670AE", "UL", "dep", 6, "W5"),
    light("N710EN", "SEPL", "arr", 7.25, "CANYON"), light("N8023V", "SEP", "dep", 8.5, "W2"), light("N4393G", "SEP", "arr", 9.25, "CANYON"), light("N8174S", "SEP", "arr", 12.25, "WIMBERLEY"),
    light("N612R", "MEP", "arr", 14.25, "SISTERDALE", ["F13"]),
  ],
};
/** Six hangars open at once, one taxiway leads to the runway */
const AIRPARK_HANGAR_ROW: LevelDef = {
  id: "kestrel-hangar-row", get name() { return T.level.airparkHangarRow.name; }, get description() { return T.level.airparkHangarRow.description; },
  airportId: "k1t7", startClockMin: 10 * 60 + 30, durationMin: 28, typicalMin: 17, runwayId: "31", wind: { dirDeg: 320, speedKt: 8 },
  maxAircraft: 12, targetMovements: 8,
  flights: [
    light("N8099U", "SEP", "arr", 0, "BLANCO"), light("N756RL", "SEP", "dep", .5, "W5"), light("N998VF", "SEP", "dep", 2.75, "W2"), light("N79980", "SEPL", "arr", 3.5, "BLANCO"),
    light("N417FQ", "SEP", "dep", 5, "W3"), light("N299ZN", "MEP", "arr", 6.75, "BRACKEN", ["F31"]), light("N61872", "SEPL", "dep", 6.75, "W6"), light("N7244S", "UL", "dep", 9.5, "W1"),
    light("N482GS", "UL", "dep", 11.5, "W4"),
  ],
};
/** 38 degrees: thin air, long takeoff rolls */
const AIRPARK_HEAT: LevelDef = {
  id: "kestrel-heat", get name() { return T.level.airparkHeat.name; }, get description() { return T.level.airparkHeat.description; },
  airportId: "k1t7", startClockMin: 15 * 60 + 10, durationMin: 30, typicalMin: 19, runwayId: "13", wind: { dirDeg: 160, speedKt: 6 },
  maxAircraft: 12, targetMovements: 8, temperatureC: 38,
  flights: [
    light("N832EM", "SEP", "arr", 0, "CANYON"), light("N98WE", "SEPL", "dep", .5, "W1"), light("N342ZU", "SEPL", "arr", 3.25, "WIMBERLEY"), light("N4660L", "SEPL", "dep", 3.5, "W4"),
    light("N594FX", "SEPL", "arr", 5.75, "CANYON"), light("N641XX", "SEP", "dep", 7, "W2"), light("N647YW", "MEP", "arr", 8.5, "SISTERDALE", ["F13"]), light("N3802P", "SEPL", "dep", 9.75, "W5"),
    light("N6503Z", "SEP", "arr", 11.5, "WIMBERLEY"),
  ],
};
/** A cold front has passed: strong wind from the north, slow approaches over the ground */
const AIRPARK_NORTHER: LevelDef = {
  id: "kestrel-norther", get name() { return T.level.airparkNorther.name; }, get description() { return T.level.airparkNorther.description; },
  airportId: "k1t7", startClockMin: 13 * 60 + 20, durationMin: 34, typicalMin: 22, runwayId: "31", wind: { dirDeg: 340, speedKt: 17 },
  maxAircraft: 12, targetMovements: 9, temperatureC: 9,
  flights: [
    light("N592TC", "SEP", "arr", 0, "WIMBERLEY"), light("N612XC", "SEPL", "dep", .5, "W2"), light("N7877K", "MEP", "arr", 2.75, "BRACKEN", ["F31"]), light("N7276C", "SEPL", "dep", 3.5, "W4"),
    light("N309A", "SEP", "arr", 5.5, "BLANCO"), light("N894JC", "UL", "dep", 6.25, "W1"), light("N7347C", "UL", "arr", 8.25, "WIMBERLEY"), light("N995Y", "UL", "dep", 9.25, "W6"),
    light("N760VS", "SEPL", "arr", 10.75, "BLANCO"), light("N6147D", "UL", "arr", 13.5, "WIMBERLEY"),
  ],
};
/** Humid air from the Gulf: 4.5 km of visibility, pilots spot each other late */
const AIRPARK_HAZE: LevelDef = {
  id: "kestrel-haze", get name() { return T.level.airparkHaze.name; }, get description() { return T.level.airparkHaze.description; },
  airportId: "k1t7", startClockMin: 11 * 60 + 15, durationMin: 32, typicalMin: 21, runwayId: "13", wind: { dirDeg: 130, speedKt: 4 },
  maxAircraft: 12, targetMovements: 8,
  sky: [{ atMin: 0, visibilityM: 4500, rain: 0 }, { atMin: 14, visibilityM: 4200, rain: 0 }, { atMin: 26, visibilityM: 6500, rain: 0 }],
  flights: [
    light("N7010D", "SEPL", "arr", 0, "CANYON"), light("N3653U", "SEPL", "dep", .5, "W1"), light("N96887", "UL", "arr", 3.25, "WIMBERLEY"), light("N4011K", "UL", "dep", 4, "W4"),
    light("N8583L", "SEP", "arr", 6.5, "CANYON"), light("N9106M", "SEPL", "dep", 7.75, "W6"), light("N601VE", "MEP", "arr", 10, "SISTERDALE", ["F13"]), light("N2075G", "SEPL", "dep", 11.25, "W2"),
    light("N7619R", "SEP", "arr", 13.25, "CANYON"),
  ],
};
/** Rain is moving in from the west, everybody wants to be down before it */
const AIRPARK_STORM: LevelDef = {
  id: "kestrel-storm", get name() { return T.level.airparkStorm.name; }, get description() { return T.level.airparkStorm.description; },
  airportId: "k1t7", startClockMin: 16 * 60 + 20, durationMin: 34, typicalMin: 23, runwayId: "13", wind: { dirDeg: 140, speedKt: 9 },
  maxAircraft: 12, targetMovements: 8,
  sky: [{ atMin: 0, visibilityM: 16000, rain: 0 }, { atMin: 10, visibilityM: 9000, rain: .2 }, { atMin: 16, visibilityM: 5600, rain: .8 }, { atMin: 26, visibilityM: 7000, rain: .5 }],
  flights: [
    light("N294QX", "UL", "arr", 0, "WIMBERLEY"), light("N980EX", "UL", "dep", .5, "W4"), light("N415WR", "UL", "arr", 2.75, "WIMBERLEY"), light("N326SK", "UL", "dep", 3.25, "W6"),
    light("N4254V", "UL", "arr", 5.75, "WIMBERLEY"), light("N153DA", "SEP", "dep", 6.5, "W3"), light("N129U", "MEP", "arr", 8.25, "SISTERDALE", ["F13"]), light("N60545", "SEPL", "arr", 11, "CANYON"),
    light("N450RV", "UL", "arr", 13.5, "WIMBERLEY"),
  ],
};
/** Training day: touch-and-goes between the residents */
const AIRPARK_SCHOOL: LevelDef = {
  id: "kestrel-school", get name() { return T.level.airparkSchool.name; }, get description() { return T.level.airparkSchool.description; },
  airportId: "k1t7", startClockMin: 8 * 60 + 30, durationMin: 36, typicalMin: 24, runwayId: "31", wind: { dirDeg: 300, speedKt: 5 },
  maxAircraft: 12, targetMovements: 6,
  flights: [
    { ...light("N96195", "UL", "arr", 0, "WIMBERLEY"), circuits: 2 }, light("N756X", "SEPL", "dep", .5, "W5"), light("N2843Y", "SEP", "arr", 3.25, "BLANCO"), light("N4255W", "SEP", "dep", 4.75, "W4"),
    { ...light("N2399K", "SEP", "arr", 7, "BLANCO"), circuits: 1 }, light("N6062L", "UL", "dep", 8.5, "W6"), { ...light("N246CL", "SEP", "arr", 10.5, "WIMBERLEY"), circuits: 1 },
  ],
};
/** Many twins come straight in and meet singles on the circuit */
const AIRPARK_TWINS: LevelDef = {
  id: "kestrel-twins", get name() { return T.level.airparkTwins.name; }, get description() { return T.level.airparkTwins.description; },
  airportId: "k1t7", startClockMin: 12 * 60 + 10, durationMin: 34, typicalMin: 22, runwayId: "31", wind: { dirDeg: 290, speedKt: 9 },
  maxAircraft: 12, targetMovements: 9,
  flights: [
    light("N424Q", "UL", "arr", 0, "WIMBERLEY"), light("N456YX", "SEP", "dep", .5, "W2"), light("N119N", "MEP", "arr", 2.75, "BRACKEN", ["F31"]), light("N160JU", "MEP", "dep", 3.5, "W6"),
    light("N72980", "MEP", "arr", 5.5, "BRACKEN", ["F31"]), light("N726Y", "MEP", "dep", 7, "W4"), light("N106HU", "MEP", "arr", 8.5, "BRACKEN", ["F31"]), light("N70DC", "SEPL", "dep", 9.75, "W5"),
    light("N7760D", "UL", "arr", 11, "WIMBERLEY"), light("N394UX", "SEP", "arr", 14.25, "WIMBERLEY"),
  ],
};
/** The last hour of light, and the first in the dark */
const AIRPARK_SUNDOWN: LevelDef = {
  id: "kestrel-sundown", get name() { return T.level.airparkSundown.name; }, get description() { return T.level.airparkSundown.description; },
  airportId: "k1t7", startClockMin: 19 * 60 + 35, durationMin: 32, typicalMin: 21, runwayId: "13", wind: { dirDeg: 110, speedKt: 4 },
  maxAircraft: 12, targetMovements: 8,
  flights: [
    light("N44929", "SEPL", "arr", 0, "CANYON"), light("N5900D", "UL", "dep", .5, "W2"), light("N714VE", "SEP", "arr", 2.75, "WIMBERLEY"), light("N243R", "SEP", "dep", 3.25, "W3"),
    light("N476PW", "SEP", "arr", 5.5, "CANYON"), light("N7010Q", "UL", "dep", 6.5, "W5"), light("N3081C", "UL", "arr", 8.25, "WIMBERLEY"), light("N688YC", "MEP", "arr", 11, "SISTERDALE", ["F13"]),
    light("N646QZ", "SEP", "arr", 13.75, "WIMBERLEY"),
  ],
};

export const AIRPARK_LEVELS: LevelDef[] = [AIRPARK_FIRST_LIGHT, AIRPARK_PANCAKES, AIRPARK_HANGAR_ROW, AIRPARK_HEAT, AIRPARK_NORTHER, AIRPARK_HAZE, AIRPARK_STORM, AIRPARK_SCHOOL, AIRPARK_TWINS, AIRPARK_SUNDOWN];
