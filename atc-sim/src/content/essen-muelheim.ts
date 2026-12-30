// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
import type { LevelDef } from "../sim/types";
import { T } from "../i18n";
import { light } from "./schwarze-heide";

/** Saturday morning: everything flies below the airspace of the big neighbour, and a helicopter has to give way */
const CITY_MORNING: LevelDef = {
  id: "essen-morning", get name() { return T.level.essenMorning.name; }, get description() { return T.level.essenMorning.description; },
  airportId: "edle", startClockMin: 9 * 60 + 10, durationMin: 38, typicalMin: 27, runwayId: "24", wind: { dirDeg: 230, speedKt: 8 },
  maxAircraft: 10, targetMovements: 11, sky: [{ atMin: 0, visibilityM: 14000, rain: 0 }],
  helicopters: [{ callsign: "D-HXMA", atMin: 9, stayMin: 8 }],
  flights: [
    light("D-EXMH", "SEP", "dep", 0, "P1"), light("D-EQMX", "SEPL", "arr", .5, "NORDOST"), light("D-MXMQ", "UL", "arr", 3, "OBERHAUSEN"), light("D-EWMX", "SEP", "dep", 4, "P5"),
    light("D-GXMQ", "MEP", "arr", 6.5, "STEELE", ["F24"]), light("D-EYMX", "SEPL", "arr", 9.5, "NORDOST"), light("D-MQMX", "UL", "dep", 11, "P2"), light("D-EXMW", "SEP", "arr", 13, "NORDOST"),
    light("D-GQMX", "MEP", "dep", 15, "P8"), light("D-EHMX", "SEP", "arr", 17, "OBERHAUSEN"), light("D-EXMY", "SEPL", "dep", 19, "P3"),
  ],
};
/** The information desk closes at 13:15 for half an hour. Whoever asks in time still gets an answer. */
const CITY_BREAK: LevelDef = {
  id: "essen-break", get name() { return T.level.essenBreak.name; }, get description() { return T.level.essenBreak.description; },
  airportId: "edle", startClockMin: 12 * 60 + 48, durationMin: 42, typicalMin: 30, runwayId: "06", wind: { dirDeg: 80, speedKt: 7 },
  maxAircraft: 10, targetMovements: 11,
  flights: [
    light("D-EXPA", "SEP", "arr", 0, "OBERHAUSEN"), light("D-EQPX", "SEPL", "dep", 1, "P1"), light("D-GXPQ", "MEP", "arr", 3, "WEST", ["F06"]), light("D-MXPQ", "UL", "dep", 5, "P7"),
    light("D-EWPX", "SEP", "arr", 6.5, "OBERHAUSEN"), light("D-EXPH", "SEPL", "dep", 9, "P2"), light("D-EYPX", "SEP", "arr", 10.5, "NORDOST"), light("D-GQPX", "MEP", "dep", 13, "P5"),
    light("D-MQPX", "UL", "arr", 14.5, "OBERHAUSEN"), light("D-EHPX", "SEP", "dep", 17, "P3"), light("D-EXPY", "SEPL", "arr", 20, "NORDOST"),
  ],
};
/** Last flights before the regular hours end at 21:00. Afterwards nobody answers any more. */
const CITY_EVENING: LevelDef = {
  id: "essen-evening", get name() { return T.level.essenEvening.name; }, get description() { return T.level.essenEvening.description; },
  airportId: "edle", startClockMin: 20 * 60 + 22, durationMin: 42, typicalMin: 35, runwayId: "24", wind: { dirDeg: 260, speedKt: 6 },
  maxAircraft: 10, targetMovements: 9, ppr: ["D-GXVQ", "D-EXVA"],
  helicopters: [{ callsign: "D-HXVA", atMin: 5, stayMin: 6 }],
  flights: [
    light("D-EQVX", "SEP", "arr", 0, "NORDOST"), light("D-EXVH", "SEPL", "dep", 1.5, "P1"), { ...light("D-EWVX", "SEP", "arr", 4.5, "NORDOST"), circuits: 1 }, light("D-GQVX", "MEP", "dep", 8, "P8"),
    light("D-EYVX", "SEPL", "arr", 11, "OBERHAUSEN"), light("D-MXVQ", "UL", "arr", 14, "NORDOST"), light("D-EHVX", "SEP", "dep", 17, "P5"), light("D-GXVQ", "MEP", "arr", 23, "STEELE", ["F24"]), light("D-EXVA", "SEPL", "arr", 26, "NORDOST"),
  ],
};
export const ESSEN_LEVELS: LevelDef[] = [CITY_MORNING, CITY_BREAK, CITY_EVENING];
