// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
import type { LevelDef } from "../sim/types";
import { T } from "../i18n";
import { light, liner } from "./schwarze-heide";

/** First clearances at a real tower: two departures and one landing */
const GLADBACH_FIRST: LevelDef = {
  id: "gladbach-first", get name() { return T.level.gladbachFirst.name; }, get description() { return T.level.gladbachFirst.description; },
  airportId: "edln", startClockMin: 10 * 60, durationMin: 22, typicalMin: 11, runwayId: "31", wind: { dirDeg: 300, speedKt: 6 },
  maxAircraft: 12, targetMovements: 3, lesson: true,
  flights: [
    liner("AUR329", "Aurora Air", "AT72", "dep", 0, "R3"), liner("SKY328", "Skyline Air", "AT72", "arr", 0, "DORMAGEN", "I31"), light("D-MJPM", "UL", "dep", 2.25, "P5"),
  ],
};
/** The tower opens, singles, twins and the first turboprop */
const GLADBACH_MORNING: LevelDef = {
  id: "gladbach-morning", get name() { return T.level.gladbachMorning.name; }, get description() { return T.level.gladbachMorning.description; },
  airportId: "edln", startClockMin: 8 * 60 + 5, durationMin: 42, typicalMin: 30, runwayId: "31", wind: { dirDeg: 290, speedKt: 8 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    light("D-ISOZ", "MEP", "arr", 0, "GREVENBROICH", ["F31"]), light("D-IWKG", "MEP", "dep", 0, "P1"), light("D-EEOU", "SEPL", "arr", 2.5, "GREVENBROICH", ["F31"]), light("D-EJUI", "SEP", "dep", 4.5, "P6"),
    light("D-EFTO", "SEPL", "arr", 7.5, "NEUSS", ["F31"]), liner("KST344", "Breeze Air", "AT72", "dep", 8.25, "R1"), light("D-EYUK", "SEPL", "arr", 10, "GREVENBROICH", ["F31"]), light("D-EXKF", "SEP", "dep", 12.5, "P5"),
    light("D-EHKY", "SEP", "arr", 14.5, "NEUSS", ["F31"]), light("D-EVOJ", "SEP", "dep", 16.5, "P2"), liner("SKY343", "Skyline Air", "AT72", "arr", 18.75, "DORMAGEN", "I31"),
  ],
};
/** Workshop day: turboprops come for maintenance and leave again */
const GLADBACH_HANGAR: LevelDef = {
  id: "gladbach-hangar", get name() { return T.level.gladbachHangar.name; }, get description() { return T.level.gladbachHangar.description; },
  airportId: "edln", startClockMin: 11 * 60 + 20, durationMin: 38, typicalMin: 27, runwayId: "31", wind: { dirDeg: 320, speedKt: 7 },
  maxAircraft: 12, targetMovements: 9,
  flights: [
    liner("NRD414", "Nordic Air", "AT72", "dep", 0, "R2"), liner("SKY411", "Skyline Air", "AT72", "arr", 0, "DORMAGEN", "I31"), light("D-ECNL", "SEPL", "dep", 3.75, "P5"), liner("VLT412", "Northwind", "AT72", "arr", 3.75, "DORMAGEN", "I31"),
    light("D-ECTV", "SEPL", "arr", 7.25, "GREVENBROICH", ["F31"]), liner("AUR415", "Aurora Air", "AT72", "dep", 7.75, "R3"), liner("VLT416", "Northwind", "AT72", "dep", 11.25, "R1"), liner("SKY413", "Skyline Air", "AT72", "arr", 12.5, "DORMAGEN", "I31"),
    light("D-MZDY", "UL", "dep", 15, "P3"), light("D-ILMO", "MEP", "arr", 17, "GREVENBROICH", ["F31"]),
  ],
};
/** South-easterly wind: runway 13, everything taxis the other way round */
const GLADBACH_EAST: LevelDef = {
  id: "gladbach-east", get name() { return T.level.gladbachEast.name; }, get description() { return T.level.gladbachEast.description; },
  airportId: "edln", startClockMin: 13 * 60 + 30, durationMin: 40, typicalMin: 29, runwayId: "13", wind: { dirDeg: 120, speedKt: 10 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    light("D-IVYV", "MEP", "arr", 0, "KEMPEN", ["F13"]), light("D-MHLL", "UL", "dep", 0, "P3"), light("D-EODC", "SEP", "arr", 2.25, "KEMPEN", ["F13"]), liner("NRD675", "Nordic Air", "AT72", "dep", 4.5, "R2"),
    liner("NRD674", "Nordic Air", "AT72", "arr", 7.5, "VENLO", "I13"), light("D-EVWD", "SEP", "dep", 8.25, "P6"), light("D-ESTK", "SEPL", "arr", 10.75, "NETTETAL", ["F13"]), light("D-IGLJ", "MEP", "dep", 12.5, "P5"),
    light("D-IDCW", "MEP", "arr", 15.5, "NETTETAL", ["F13"]), light("D-EZDK", "SEP", "dep", 16.5, "P2"), light("D-EKAB", "SEPL", "arr", 18.5, "KEMPEN", ["F13"]),
  ],
};
/** Haze over the Lower Rhine, more room between the landings */
const GLADBACH_HAZE: LevelDef = {
  id: "gladbach-haze", get name() { return T.level.gladbachHaze.name; }, get description() { return T.level.gladbachHaze.description; },
  airportId: "edln", startClockMin: 9 * 60 + 20, durationMin: 42, typicalMin: 31, runwayId: "13", wind: { dirDeg: 140, speedKt: 4 },
  maxAircraft: 12, targetMovements: 9,
  sky: [{ atMin: 0, visibilityM: 4400, rain: 0 }, { atMin: 16, visibilityM: 4200, rain: 0 }, { atMin: 30, visibilityM: 6500, rain: 0 }],
  flights: [
    light("D-IMRJ", "MEP", "dep", 0, "P1"), liner("SKY578", "Skyline Air", "AT72", "arr", 0, "VENLO", "I13"), light("D-IDYB", "MEP", "arr", 5.75, "KEMPEN", ["F13"]), liner("NRD579", "Nordic Air", "AT72", "dep", 6.75, "R1"),
    light("D-ENLR", "SEPL", "arr", 9.5, "KEMPEN", ["F13"]), light("D-EJNU", "SEP", "dep", 13.5, "P5"), light("D-ESYD", "SEP", "arr", 13.75, "NETTETAL", ["F13"]), light("D-IUWW", "MEP", "arr", 20.25, "KEMPEN", ["F13"]),
    light("D-EYFQ", "SEPL", "dep", 20.75, "P6"), light("D-EVHE", "SEPL", "arr", 24, "KEMPEN", ["F13"]),
  ],
};
/** Steady rain, wet runway, long rolls */
const GLADBACH_RAIN: LevelDef = {
  id: "gladbach-rain", get name() { return T.level.gladbachRain.name; }, get description() { return T.level.gladbachRain.description; },
  airportId: "edln", startClockMin: 16 * 60 + 10, durationMin: 44, typicalMin: 33, runwayId: "31", wind: { dirDeg: 280, speedKt: 12 },
  maxAircraft: 12, targetMovements: 10,
  sky: [{ atMin: 0, visibilityM: 8000, rain: .3 }, { atMin: 8, visibilityM: 5400, rain: .8 }, { atMin: 22, visibilityM: 5600, rain: .7 }, { atMin: 32, visibilityM: 9000, rain: .2 }],
  flights: [
    light("D-ETMU", "SEPL", "dep", 0, "P6"), light("D-MANF", "UL", "arr", 0, "NEUSS", ["F31"]), light("D-IRUV", "MEP", "dep", 4.75, "P3"), light("D-ELUZ", "SEP", "arr", 5.25, "NEUSS", ["F31"]),
    liner("VLT294", "Northwind", "AT72", "dep", 9, "R1"), light("D-ETAH", "SEPL", "arr", 9.5, "NEUSS", ["F31"]), light("D-ESPH", "SEP", "dep", 13.75, "P4"), light("D-ISDD", "MEP", "arr", 14.5, "NEUSS", ["F31"]),
    liner("SKY293", "Skyline Air", "AT72", "arr", 17.75, "DORMAGEN", "I31"), light("D-ERBL", "SEP", "dep", 18.5, "P2"), light("D-EXPR", "SEP", "arr", 22, "NEUSS", ["F31"]),
  ],
};
/** Fog lifts, then everybody comes at once */
const GLADBACH_FOG: LevelDef = {
  id: "gladbach-fog", get name() { return T.level.gladbachFog.name; }, get description() { return T.level.gladbachFog.description; },
  airportId: "edln", startClockMin: 8 * 60 + 20, durationMin: 52, typicalMin: 41, runwayId: "31", wind: { dirDeg: 300, speedKt: 3 },
  maxAircraft: 12, targetMovements: 9,
  sky: [{ atMin: 0, visibilityM: 700, rain: 0 }, { atMin: 9, visibilityM: 1100, rain: 0 }, { atMin: 13, visibilityM: 3500, rain: 0 }, { atMin: 20, visibilityM: 9000, rain: 0 }],
  flights: [
    light("D-EAKY", "SEP", "dep", 12, "P5"), light("D-IAEE", "MEP", "arr", 12.25, "GREVENBROICH", ["F31"]), light("D-IIQH", "MEP", "arr", 17.25, "NEUSS", ["F31"]), light("D-IRQI", "MEP", "dep", 17.25, "P6"),
    liner("VLT485", "Northwind", "AT72", "arr", 20.5, "DORMAGEN", "I31"), liner("SKY486", "Skyline Air", "AT72", "dep", 23, "R3"), light("D-MJQJ", "UL", "arr", 23.75, "NEUSS", ["F31"]), light("D-EFTO", "SEP", "arr", 27.25, "GREVENBROICH", ["F31"]),
    light("D-EJZY", "SEP", "dep", 28.75, "P2"), light("D-EJOW", "SEP", "arr", 32.25, "NEUSS", ["F31"]),
  ],
};
/** Trade fair in the region: the densest shift of the airfield */
const GLADBACH_FAIR: LevelDef = {
  id: "gladbach-fair", get name() { return T.level.gladbachFair.name; }, get description() { return T.level.gladbachFair.description; },
  airportId: "edln", startClockMin: 14 * 60 + 40, durationMin: 46, typicalMin: 35, runwayId: "31", wind: { dirDeg: 310, speedKt: 9 },
  maxAircraft: 12, targetMovements: 12,
  flights: [
    light("D-EFSZ", "SEPL", "arr", 0, "GREVENBROICH", ["F31"]), light("D-EXFY", "SEPL", "dep", 0, "P2"), light("D-EJOE", "SEP", "dep", 4, "P3"), liner("SKY750", "Skyline Air", "AT72", "arr", 5, "DORMAGEN", "I31"),
    light("D-ECXF", "SEPL", "dep", 8.25, "P4"), light("D-EDEY", "SEP", "arr", 9, "NEUSS", ["F31"]), light("D-MYZH", "UL", "arr", 11.5, "NEUSS", ["F31"]), light("D-ETGD", "SEP", "dep", 12.5, "P6"),
    light("D-EDHA", "SEP", "dep", 16.25, "P5"), light("D-IOXG", "MEP", "arr", 17.75, "NEUSS", ["F31"]), liner("AUR752", "Aurora Air", "AT72", "dep", 20.5, "R2"), liner("VLT751", "Northwind", "AT72", "arr", 20.5, "DORMAGEN", "I31"),
    light("D-ETCD", "SEP", "arr", 24.5, "NEUSS", ["F31"]),
  ],
};
/** A line of gusts closes the runway for small aircraft for a few minutes */
const GLADBACH_GUSTS: LevelDef = {
  id: "gladbach-gusts", get name() { return T.level.gladbachGusts.name; }, get description() { return T.level.gladbachGusts.description; },
  airportId: "edln", startClockMin: 15 * 60 + 15, durationMin: 42, typicalMin: 31, runwayId: "31", wind: { dirDeg: 300, speedKt: 9 },
  maxAircraft: 12, targetMovements: 10,
  operations: [{ id: "gusts", kind: "weather", get name() { return T.level.gustsPassing; }, announceMin: 6, atMin: 13, durationSec: 240, wind: { dirDeg: 235, speedKt: 18, gustKt: 25 } }],
  flights: [
    liner("AUR119", "Aurora Air", "AT72", "arr", 0, "DORMAGEN", "I31"), light("D-IDSC", "MEP", "dep", 0, "P6"), light("D-EWMG", "SEPL", "dep", 4.25, "P2"), light("D-IRCF", "MEP", "arr", 5.5, "NEUSS", ["F31"]),
    light("D-MXYM", "UL", "arr", 7, "NEUSS", ["F31"]), liner("NRD120", "Nordic Air", "AT72", "dep", 9, "R2"), light("D-EKKL", "SEP", "arr", 11, "GREVENBROICH", ["F31"]), light("D-IMTS", "MEP", "dep", 13.5, "P3"),
    light("D-EGKO", "SEP", "arr", 16, "NEUSS", ["F31"]), light("D-EJRL", "SEP", "dep", 18.25, "P5"), light("D-IIHI", "MEP", "arr", 20.5, "GREVENBROICH", ["F31"]),
  ],
};
/** The last hour before the regular end of operations, it is getting dark */
const GLADBACH_EVENING: LevelDef = {
  id: "gladbach-evening", get name() { return T.level.gladbachEvening.name; }, get description() { return T.level.gladbachEvening.description; },
  airportId: "edln", startClockMin: 19 * 60 + 20, durationMin: 44, typicalMin: 32, runwayId: "13", wind: { dirDeg: 130, speedKt: 5 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    light("D-IATE", "MEP", "dep", 0, "P4"), light("D-IENU", "MEP", "arr", 0, "KEMPEN", ["F13"]), light("D-ITIX", "MEP", "arr", 3.75, "NETTETAL", ["F13"]), liner("VLT492", "Northwind", "AT72", "dep", 6, "R1"),
    light("D-IOOH", "MEP", "arr", 7.5, "NETTETAL", ["F13"]), light("D-EUMS", "SEP", "arr", 9.75, "NETTETAL", ["F13"]), light("D-IHMZ", "MEP", "dep", 12.75, "P6"), light("D-EPHO", "SEP", "arr", 13.75, "KEMPEN", ["F13"]),
    liner("AUR490", "Aurora Air", "AT72", "arr", 19, "VENLO", "I13"), light("D-EXBI", "SEPL", "dep", 19.25, "P1"), liner("SKY491", "Skyline Air", "AT72", "arr", 22.75, "VENLO", "I13"),
  ],
};

export const GLADBACH_LEVELS: LevelDef[] = [GLADBACH_FIRST, GLADBACH_MORNING, GLADBACH_HANGAR, GLADBACH_EAST, GLADBACH_HAZE, GLADBACH_RAIN, GLADBACH_FOG, GLADBACH_FAIR, GLADBACH_GUSTS, GLADBACH_EVENING];
