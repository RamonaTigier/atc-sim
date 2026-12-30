// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
import type { LevelDef } from "../sim/types";
import { T } from "../i18n";
import { light, liner } from "./schwarze-heide";

/** First airliner of your own: one landing, two departures */
const NIEDERRHEIN_FIRST: LevelDef = {
  id: "niederrhein-first", get name() { return T.level.niederrheinFirst.name; }, get description() { return T.level.niederrheinFirst.description; },
  airportId: "edlv", startClockMin: 10 * 60 + 15, durationMin: 22, typicalMin: 11, runwayId: "27", wind: { dirDeg: 270, speedKt: 7 },
  maxAircraft: 12, targetMovements: 3, lesson: true,
  flights: [
    light("D-MLRW", "UL", "dep", 0, "G1"), liner("KST327", "Breeze Air", "B738", "arr", 0, "WESEL", "I27"), liner("KST328", "Breeze Air", "B738", "dep", 3, "2"),
  ],
};
/** Early wave: the based aircraft all want to leave before six */
const NIEDERRHEIN_EARLY: LevelDef = {
  id: "niederrhein-early", get name() { return T.level.niederrheinEarly.name; }, get description() { return T.level.niederrheinEarly.description; },
  airportId: "edlv", startClockMin: 5 * 60 + 10, durationMin: 34, typicalMin: 23, runwayId: "27", wind: { dirDeg: 260, speedKt: 6 },
  maxAircraft: 12, targetMovements: 7,
  flights: [
    liner("AUR416", "Aurora Air", "B738", "arr", 0, "MOERS", "I27"), liner("KST418", "Breeze Air", "B738", "dep", 0, "3"), liner("KST419", "Breeze Air", "B738", "dep", 2, "9"), liner("AUR420", "Aurora Air", "B738", "dep", 4.5, "8"),
    light("D-IVUJ", "MEP", "dep", 6.75, "G4"), liner("AUR417", "Aurora Air", "A320", "arr", 7.5, "WESEL", "I27"), liner("AUR421", "Aurora Air", "B738", "dep", 8.5, "1"), liner("AUR422", "Aurora Air", "B738", "dep", 10.75, "7"),
  ],
};
/** First day of the holidays: full jets, hardly a gap */
const NIEDERRHEIN_HOLIDAYS: LevelDef = {
  id: "niederrhein-holidays", get name() { return T.level.niederrheinHolidays.name; }, get description() { return T.level.niederrheinHolidays.description; },
  airportId: "edlv", startClockMin: 11 * 60 + 30, durationMin: 50, typicalMin: 38, runwayId: "27", wind: { dirDeg: 280, speedKt: 9 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    liner("KST344", "Breeze Air", "A320", "arr", 0, "WESEL", "I27"), liner("KST349", "Breeze Air", "B738", "dep", 0, "3"), light("D-EFZV", "SEP", "arr", 5.5, "SONSBECK", ["F27"]), light("D-MFIM", "UL", "dep", 5.75, "G4"),
    liner("KST350", "Breeze Air", "AT72", "dep", 11.25, "1"), liner("AUR345", "Aurora Air", "B738", "arr", 11.5, "MOERS", "I27"), liner("VLT351", "Northwind", "B738", "dep", 17, "7"), liner("VLT346", "Northwind", "B738", "arr", 17.25, "WESEL", "I27"),
    liner("NRD347", "Nordic Air", "AT72", "arr", 21.5, "WESEL", "I27"), liner("VLT352", "Northwind", "A21N", "dep", 23, "8"), liner("NRD348", "Nordic Air", "B738", "arr", 26.75, "WESEL", "I27"),
  ],
};
/** Half jets, half small aircraft: different speeds on one final */
const NIEDERRHEIN_MIXED: LevelDef = {
  id: "niederrhein-mixed", get name() { return T.level.niederrheinMixed.name; }, get description() { return T.level.niederrheinMixed.description; },
  airportId: "edlv", startClockMin: 14 * 60 + 5, durationMin: 52, typicalMin: 40, runwayId: "27", wind: { dirDeg: 250, speedKt: 8 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    liner("SKY295", "Skyline Air", "AT72", "arr", 0, "MOERS", "I27"), liner("VLT298", "Northwind", "A320", "dep", 0, "7"), light("D-ISYW", "MEP", "dep", 5.5, "G2"), light("D-ILLN", "MEP", "arr", 7.75, "GELDERN", ["F27"]),
    light("D-EXKX", "SEPL", "dep", 11, "G4"), light("D-MNRJ", "UL", "arr", 11.75, "SONSBECK", ["F27"]), liner("NRD299", "Nordic Air", "A320", "dep", 16.5, "1"), liner("SKY296", "Skyline Air", "A21N", "arr", 18.75, "MOERS", "I27"),
    light("D-EAIF", "SEP", "dep", 22.75, "G3"), light("D-EBID", "SEP", "arr", 24.75, "SONSBECK", ["F27"]), liner("AUR297", "Aurora Air", "A320", "arr", 31.75, "WESEL", "I27"),
  ],
};
/** Easterly wind: runway 09, long way to the holding point */
const NIEDERRHEIN_EAST: LevelDef = {
  id: "niederrhein-east", get name() { return T.level.niederrheinEast.name; }, get description() { return T.level.niederrheinEast.description; },
  airportId: "edlv", startClockMin: 12 * 60 + 40, durationMin: 50, typicalMin: 38, runwayId: "09", wind: { dirDeg: 90, speedKt: 10 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    light("D-MYLC", "UL", "dep", 0, "G4"), liner("KST326", "Breeze Air", "AT72", "arr", 0, "GEMERT", "I09"), liner("KST327", "Breeze Air", "B738", "arr", 5.25, "GEMERT", "I09"), liner("NRD330", "Nordic Air", "B738", "dep", 5.75, "9"),
    liner("AUR328", "Aurora Air", "A21N", "arr", 9.25, "UDEN", "I09"), light("D-ETFZ", "SEP", "dep", 11.5, "G3"), light("D-IJVS", "MEP", "arr", 16.75, "OVERLOON", ["F09"]), liner("KST331", "Breeze Air", "B738", "dep", 16.75, "3"),
    liner("SKY329", "Skyline Air", "A21N", "arr", 21.5, "UDEN", "I09"), liner("SKY332", "Skyline Air", "A21N", "dep", 22.25, "2"), light("D-IDZK", "MEP", "arr", 28.75, "BOXMEER", ["F09"]),
  ],
};
/** Fog: jets may land from 600 m, small aircraft stay at home */
const NIEDERRHEIN_FOG: LevelDef = {
  id: "niederrhein-fog", get name() { return T.level.niederrheinFog.name; }, get description() { return T.level.niederrheinFog.description; },
  airportId: "edlv", startClockMin: 7 * 60 + 30, durationMin: 46, typicalMin: 35, runwayId: "27", wind: { dirDeg: 240, speedKt: 3 },
  maxAircraft: 12, targetMovements: 8,
  sky: [{ atMin: 0, visibilityM: 1300, rain: 0 }, { atMin: 12, visibilityM: 900, rain: 0 }, { atMin: 24, visibilityM: 1200, rain: 0 }, { atMin: 34, visibilityM: 3000, rain: 0 }],
  flights: [
    liner("KST494", "Breeze Air", "A320", "dep", 0, "3"), liner("VLT489", "Northwind", "B738", "arr", 0, "MOERS", "I27"), liner("VLT490", "Northwind", "A21N", "arr", 6.75, "WESEL", "I27"), liner("NRD495", "Nordic Air", "B738", "dep", 7.5, "8"),
    liner("SKY491", "Skyline Air", "B738", "arr", 12.5, "WESEL", "I27"), liner("VLT496", "Northwind", "A21N", "dep", 14.5, "2"), liner("NRD492", "Nordic Air", "A21N", "arr", 18.5, "WESEL", "I27"), liner("VLT497", "Northwind", "A320", "dep", 21.75, "9"),
    liner("KST493", "Breeze Air", "A320", "arr", 23.5, "MOERS", "I27"),
  ],
};
/** A band of rain, wet runway, longer rolls */
const NIEDERRHEIN_RAIN: LevelDef = {
  id: "niederrhein-rain", get name() { return T.level.niederrheinRain.name; }, get description() { return T.level.niederrheinRain.description; },
  airportId: "edlv", startClockMin: 17 * 60 + 10, durationMin: 52, typicalMin: 40, runwayId: "09", wind: { dirDeg: 110, speedKt: 13 },
  maxAircraft: 12, targetMovements: 10,
  sky: [{ atMin: 0, visibilityM: 9000, rain: .2 }, { atMin: 8, visibilityM: 5400, rain: .8 }, { atMin: 24, visibilityM: 5600, rain: .7 }, { atMin: 34, visibilityM: 9000, rain: .1 }],
  flights: [
    liner("KST212", "Breeze Air", "A320", "arr", 0, "GEMERT", "I09"), liner("SKY216", "Skyline Air", "A21N", "dep", 0, "3"), liner("NRD213", "Nordic Air", "B738", "arr", 5.25, "GEMERT", "I09"), light("D-ESLF", "SEP", "dep", 6.25, "G3"),
    liner("KST214", "Breeze Air", "A320", "arr", 10.25, "GEMERT", "I09"), light("D-EUXE", "SEPL", "dep", 12, "G4"), light("D-EYBQ", "SEPL", "arr", 16.5, "OVERLOON", ["F09"]), liner("AUR217", "Aurora Air", "A21N", "dep", 18.25, "9"),
    light("D-EEKN", "SEPL", "arr", 23, "BOXMEER", ["F09"]), liner("AUR218", "Aurora Air", "B738", "dep", 24.25, "1"), liner("AUR215", "Aurora Air", "A21N", "arr", 29, "UDEN", "I09"),
  ],
};
/** Gusts from the south, small aircraft have to wait */
const NIEDERRHEIN_GUSTS: LevelDef = {
  id: "niederrhein-gusts", get name() { return T.level.niederrheinGusts.name; }, get description() { return T.level.niederrheinGusts.description; },
  airportId: "edlv", startClockMin: 15 * 60 + 50, durationMin: 52, typicalMin: 40, runwayId: "27", wind: { dirDeg: 260, speedKt: 10 },
  maxAircraft: 12, targetMovements: 9,
  operations: [{ id: "gusts", kind: "weather", get name() { return T.level.gustsPassing; }, announceMin: 7, atMin: 14, durationSec: 240, wind: { dirDeg: 200, speedKt: 17, gustKt: 24 } }],
  flights: [
    liner("KST713", "Breeze Air", "A320", "dep", 0, "7"), liner("NRD710", "Nordic Air", "AT72", "arr", 0, "MOERS", "I27"), light("D-EZWO", "SEPL", "arr", 5.5, "XANTEN", ["F27"]), light("D-MJLI", "UL", "dep", 8, "G2"),
    light("D-IWOE", "MEP", "arr", 15.25, "SONSBECK", ["F27"]), liner("VLT714", "Northwind", "A320", "dep", 15.25, "1"), liner("SKY711", "Skyline Air", "B738", "arr", 21, "WESEL", "I27"), light("D-ERJV", "SEP", "dep", 23.25, "G3"),
    liner("AUR712", "Aurora Air", "AT72", "arr", 24.75, "MOERS", "I27"), light("D-EOLU", "SEP", "arr", 32, "SONSBECK", ["F27"]),
  ],
};
/** Return wave: seven arrivals, and the stands get scarce */
const NIEDERRHEIN_RETURN: LevelDef = {
  id: "niederrhein-return", get name() { return T.level.niederrheinReturn.name; }, get description() { return T.level.niederrheinReturn.description; },
  airportId: "edlv", startClockMin: 18 * 60 + 20, durationMin: 54, typicalMin: 42, runwayId: "27", wind: { dirDeg: 270, speedKt: 8 },
  maxAircraft: 12, targetMovements: 9,
  flights: [
    liner("VLT214", "Northwind", "AT72", "arr", 0, "WESEL", "I27"), liner("VLT220", "Northwind", "A21N", "dep", 0, "9"), liner("VLT215", "Northwind", "A21N", "arr", 5, "WESEL", "I27"), liner("AUR216", "Aurora Air", "B738", "arr", 9, "MOERS", "I27"),
    light("D-MKJT", "UL", "dep", 10.75, "G1"), light("D-EYGX", "SEP", "arr", 14.75, "GELDERN", ["F27"]), liner("KST217", "Breeze Air", "B738", "arr", 21.75, "WESEL", "I27"), liner("SKY221", "Skyline Air", "B738", "dep", 22, "1"),
    liner("VLT218", "Northwind", "AT72", "arr", 25.25, "MOERS", "I27"), liner("VLT219", "Northwind", "AT72", "arr", 30.75, "WESEL", "I27"),
  ],
};
/** The last machines of the day, before the airport closes at midnight */
const NIEDERRHEIN_NIGHT: LevelDef = {
  id: "niederrhein-night", get name() { return T.level.niederrheinNight.name; }, get description() { return T.level.niederrheinNight.description; },
  airportId: "edlv", startClockMin: 22 * 60 + 5, durationMin: 44, typicalMin: 32, runwayId: "09", wind: { dirDeg: 80, speedKt: 5 },
  maxAircraft: 12, targetMovements: 8,
  flights: [
    light("D-ITIN", "MEP", "arr", 0, "OVERLOON", ["F09"]), liner("SKY331", "Skyline Air", "B738", "dep", 0, "9"), liner("SKY327", "Skyline Air", "A21N", "arr", 5, "UDEN", "I09"), liner("SKY332", "Skyline Air", "A320", "dep", 6.75, "1"),
    liner("KST328", "Breeze Air", "B738", "arr", 10.5, "UDEN", "I09"), light("D-MLOD", "UL", "dep", 12.75, "G2"), liner("SKY329", "Skyline Air", "A21N", "arr", 15.5, "UDEN", "I09"), liner("NRD333", "Nordic Air", "AT72", "dep", 19.5, "2"),
    liner("SKY330", "Skyline Air", "B738", "arr", 20.75, "UDEN", "I09"),
  ],
};

export const NIEDERRHEIN_LEVELS: LevelDef[] = [NIEDERRHEIN_FIRST, NIEDERRHEIN_EARLY, NIEDERRHEIN_HOLIDAYS, NIEDERRHEIN_MIXED, NIEDERRHEIN_EAST, NIEDERRHEIN_FOG, NIEDERRHEIN_RAIN, NIEDERRHEIN_GUSTS, NIEDERRHEIN_RETURN, NIEDERRHEIN_NIGHT];
