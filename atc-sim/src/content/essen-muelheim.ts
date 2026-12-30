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
/** The desk has just opened, the first ones are already waiting */
const ESSEN_EARLY: LevelDef = {
  id: "essen-early", get name() { return T.level.essenEarly.name; }, get description() { return T.level.essenEarly.description; },
  airportId: "edle", startClockMin: 7 * 60 + 35, durationMin: 32, typicalMin: 21, runwayId: "24", wind: { dirDeg: 240, speedKt: 5 },
  maxAircraft: 12, targetMovements: 8,
  flights: [
    light("D-EPRY", "SEPL", "arr", 0, "NORDOST"), light("D-ENQD", "SEPL", "dep", .5, "P7"), light("D-EAJU", "SEP", "dep", 2.75, "P1"), light("D-EUWP", "SEP", "arr", 3.25, "NORDOST"),
    light("D-EJYH", "SEP", "dep", 5, "P8"), light("D-ILVD", "MEP", "arr", 6.5, "STEELE", ["F24"]), light("D-EDHT", "SEPL", "dep", 7.75, "P4"), light("D-ETET", "SEPL", "arr", 9.5, "NORDOST"),
    light("D-MTGP", "UL", "dep", 10.25, "P2"),
  ],
};
/** Friday afternoon: the densest hour of the week */
const ESSEN_BUSY: LevelDef = {
  id: "essen-busy", get name() { return T.level.essenBusy.name; }, get description() { return T.level.essenBusy.description; },
  airportId: "edle", startClockMin: 15 * 60 + 5, durationMin: 40, typicalMin: 29, runwayId: "24", wind: { dirDeg: 230, speedKt: 9 },
  maxAircraft: 12, targetMovements: 12,
  flights: [
    light("D-EUZH", "SEP", "arr", 0, "NORDOST"), light("D-EZCG", "SEPL", "dep", .5, "P8"), light("D-EMGU", "SEP", "arr", 2.5, "NORDOST"), light("D-EGBM", "SEP", "dep", 3.25, "P1"),
    light("D-MJRX", "UL", "arr", 4.75, "OBERHAUSEN"), light("D-EUTS", "SEPL", "dep", 5.75, "P2"), light("D-MLHG", "UL", "arr", 6.75, "OBERHAUSEN"), light("D-MDCN", "UL", "dep", 8.25, "P4"),
    light("D-IGCI", "MEP", "arr", 9.25, "STEELE", ["F24"]), light("D-ECYM", "SEP", "dep", 10.75, "P7"), light("D-EHDD", "SEP", "arr", 11.75, "NORDOST"), light("D-EAGS", "SEPL", "arr", 13.75, "OBERHAUSEN"),
    light("D-MOIM", "UL", "arr", 16, "OBERHAUSEN"),
  ],
};
/** Haze over the river valley, runway 06 */
const ESSEN_HAZE: LevelDef = {
  id: "essen-haze", get name() { return T.level.essenHaze.name; }, get description() { return T.level.essenHaze.description; },
  airportId: "edle", startClockMin: 10 * 60 + 20, durationMin: 36, typicalMin: 24, runwayId: "06", wind: { dirDeg: 70, speedKt: 4 },
  maxAircraft: 12, targetMovements: 9,
  sky: [{ atMin: 0, visibilityM: 4600, rain: 0 }, { atMin: 15, visibilityM: 4300, rain: 0 }, { atMin: 28, visibilityM: 7000, rain: 0 }],
  flights: [
    light("D-EUAQ", "SEPL", "arr", 0, "OBERHAUSEN"), light("D-EUKL", "SEPL", "dep", .5, "P1"), light("D-EMSW", "SEP", "arr", 3.5, "OBERHAUSEN"), light("D-EUXV", "SEP", "dep", 3.75, "P4"),
    light("D-MXTJ", "UL", "arr", 6.25, "NORDOST"), light("D-EHMP", "SEP", "dep", 7.75, "P6"), light("D-EOJE", "SEP", "arr", 9.75, "OBERHAUSEN"), light("D-EHAT", "SEP", "dep", 11, "P8"),
    light("D-IMOH", "MEP", "arr", 12.5, "WEST", ["F06"]), light("D-EVKT", "SEP", "arr", 16, "OBERHAUSEN"),
  ],
};
/** A band of rain passes from west to east */
const ESSEN_RAIN: LevelDef = {
  id: "essen-rain", get name() { return T.level.essenRain.name; }, get description() { return T.level.essenRain.description; },
  airportId: "edle", startClockMin: 16 * 60 + 30, durationMin: 36, typicalMin: 24, runwayId: "24", wind: { dirDeg: 260, speedKt: 12 },
  maxAircraft: 12, targetMovements: 9,
  sky: [{ atMin: 0, visibilityM: 14000, rain: 0 }, { atMin: 8, visibilityM: 5500, rain: .7 }, { atMin: 17, visibilityM: 5300, rain: .9 }, { atMin: 25, visibilityM: 11000, rain: .1 }],
  flights: [
    light("D-MTGW", "UL", "arr", 0, "OBERHAUSEN"), light("D-EOSN", "SEPL", "dep", .5, "P1"), light("D-EDRX", "SEPL", "arr", 2.75, "NORDOST"), light("D-EJNX", "SEPL", "dep", 3.75, "P4"),
    light("D-MWCS", "UL", "arr", 5.5, "OBERHAUSEN"), light("D-EEDE", "SEPL", "dep", 6.5, "P8"), light("D-IUPL", "MEP", "arr", 8.5, "STEELE", ["F24"]), light("D-EAEW", "SEPL", "dep", 10, "P6"),
    light("D-EWQF", "SEP", "arr", 11.5, "OBERHAUSEN"), light("D-EZKR", "SEP", "arr", 14, "NORDOST"),
  ],
};
/** Exam day: student pilots show their touch-and-goes */
const ESSEN_EXAM: LevelDef = {
  id: "essen-exam", get name() { return T.level.essenExam.name; }, get description() { return T.level.essenExam.description; },
  airportId: "edle", startClockMin: 11 * 60 + 10, durationMin: 40, typicalMin: 29, runwayId: "24", wind: { dirDeg: 250, speedKt: 6 },
  maxAircraft: 12, targetMovements: 6,
  flights: [
    { ...light("D-EEGI", "SEPL", "arr", 0, "NORDOST"), circuits: 2 }, light("D-EEUW", "SEP", "dep", .5, "P1"), light("D-MDZO", "UL", "arr", 4, "OBERHAUSEN"), light("D-EVGY", "SEP", "dep", 4.75, "P8"),
    { ...light("D-ERAO", "SEP", "arr", 7.5, "NORDOST"), circuits: 2 }, light("D-MXJI", "UL", "dep", 9, "P6"), { ...light("D-MNVT", "UL", "arr", 11, "OBERHAUSEN"), circuits: 1 },
  ],
};
/** Easterly wind: runway 06, twins straight in from the west */
const ESSEN_EAST: LevelDef = {
  id: "essen-east", get name() { return T.level.essenEast.name; }, get description() { return T.level.essenEast.description; },
  airportId: "edle", startClockMin: 17 * 60 + 40, durationMin: 42, typicalMin: 30, runwayId: "06", wind: { dirDeg: 60, speedKt: 10 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    light("D-MIUY", "UL", "arr", 0, "NORDOST"), light("D-MPHE", "UL", "dep", .5, "P7"), light("D-MJJK", "UL", "arr", 2.5, "NORDOST"), light("D-IZRU", "MEP", "dep", 3.25, "P4"),
    light("D-ILES", "MEP", "arr", 5.25, "WEST", ["F06"]), light("D-IOSP", "MEP", "dep", 6.25, "P2"), light("D-EDQB", "SEPL", "arr", 7.75, "OBERHAUSEN"), light("D-MGUQ", "UL", "dep", 9.25, "P6"),
    light("D-ETRJ", "SEP", "arr", 10.5, "OBERHAUSEN"), light("D-EKMB", "SEP", "arr", 13.25, "OBERHAUSEN"), light("D-IDSD", "MEP", "arr", 15.75, "WEST", ["F06"]),
  ],
};
/** Two helicopters use different ways in while motor traffic goes on */
const ESSEN_RESCUE: LevelDef = {
  id: "essen-rescue", get name() { return T.level.essenRescue.name; }, get description() { return T.level.essenRescue.description; },
  airportId: "edle", startClockMin: 14 * 60 + 10, durationMin: 36, typicalMin: 24, runwayId: "24", wind: { dirDeg: 220, speedKt: 7 },
  maxAircraft: 12, targetMovements: 9,
  helicopters: [{ callsign: "D-HXKA", atMin: 3, stayMin: 6, route: "HOTEL 1" }, { callsign: "D-HQMA", atMin: 13, stayMin: 6, route: "HOTEL 3" }],
  flights: [
    light("D-MMRD", "UL", "arr", 0, "OBERHAUSEN"), light("D-ENIK", "SEP", "dep", .5, "P1"), light("D-MVZC", "UL", "arr", 3, "OBERHAUSEN"), light("D-ELXM", "SEPL", "dep", 3.5, "P6"),
    light("D-EVLM", "SEPL", "arr", 5.75, "NORDOST"), light("D-EMDH", "SEPL", "dep", 6.75, "P8"), light("D-EFHL", "SEPL", "arr", 8.75, "NORDOST"), light("D-EYEL", "SEP", "dep", 10, "P2"),
    light("D-MTQP", "UL", "arr", 11.75, "OBERHAUSEN"), light("D-IHUW", "MEP", "arr", 14.5, "STEELE", ["F24"]),
  ],
};

export const ESSEN_LEVELS: LevelDef[] = [CITY_MORNING, CITY_BREAK, CITY_EVENING, ESSEN_EARLY, ESSEN_BUSY, ESSEN_HAZE, ESSEN_RAIN, ESSEN_EXAM, ESSEN_EAST, ESSEN_RESCUE];
