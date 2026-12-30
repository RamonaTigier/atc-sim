// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
import type { FlightPlanDef, LevelDef } from "../sim/types";
import { T } from "../i18n";

/** Small aircraft at an airfield without control. They fly the circuit unless a route is given for a straight-in approach. */
export const light = (callsign: string, typeId: string, kind: "arr" | "dep", atMin: number, where: string, arrivalRoute?: string[]): FlightPlanDef => ({
  callsign, airline: callsign, typeId, kind, atMin, ...(kind === "dep" ? { standId: where } : { entryFix: where, arrivalRoute }),
});
/** Airliner at a real airport with a tower. Approach control brings it to the final approach point. */
export const liner = (callsign: string, airline: string, typeId: string, kind: "arr" | "dep", atMin: number, where: string, final?: string): FlightPlanDef => ({
  callsign, airline, typeId, kind, atMin, ...(kind === "dep" ? { standId: where } : { entryFix: where, arrivalRoute: [final!], initialAltFt: typeId === "AT72" ? 5000 : 6000, initialSpeedKt: typeId === "AT72" ? 220 : 250 }),
});
const FIELD_LESSON: LevelDef = {
  id: "heide-first", get name() { return T.level.heideFirst.name; }, get description() { return T.level.heideFirst.description; },
  airportId: "edld", startClockMin: 10 * 60, durationMin: 20, typicalMin: 9, runwayId: "26", wind: { dirDeg: 250, speedKt: 7 },
  maxAircraft: 4, targetMovements: 3, lesson: true,
  flights: [light("D-EHXA", "SEP", "dep", 0, "P3"), light("D-EKWT", "SEPL", "arr", .5, "DINSLAKEN"), light("D-MXHD", "UL", "dep", 3, "P5")],
};
const FIELD_WEEKEND: LevelDef = {
  id: "heide-weekend", get name() { return T.level.heideWeekend.name; }, get description() { return T.level.heideWeekend.description; },
  airportId: "edld", startClockMin: 13 * 60 + 30, durationMin: 34, typicalMin: 26, runwayId: "26", wind: { dirDeg: 240, speedKt: 9 },
  maxAircraft: 10, targetMovements: 12, sky: [{ atMin: 0, visibilityM: 16000, rain: 0 }],
  gliders: [{ callsign: "D-4718", launchesMin: [4], flightMin: 9 }, { callsign: "D-2093", launchesMin: [11.5], flightMin: 8 }],
  flights: [
    light("D-EQHA", "SEP", "dep", 0, "P3"), light("D-EXWN", "SEPL", "arr", .5, "DINSLAKEN"), light("D-MQXB", "UL", "arr", 1.5, "BOTTROP"),
    light("D-MHXK", "UL", "dep", 2.5, "W1"), light("D-GXQT", "MEP", "arr", 4.5, "DORSTEN", ["F26"]), light("D-EWQX", "SEP", "dep", 6, "P1"),
    light("D-EXKQ", "SEP", "arr", 7, "DINSLAKEN"), light("D-EYXH", "SEPL", "arr", 8, "DINSLAKEN"), light("D-EQXV", "SEPL", "dep", 9.5, "W2"),
    light("D-MXWQ", "UL", "arr", 11, "BOTTROP"), light("D-EXHY", "SEP", "arr", 13, "DINSLAKEN"), light("D-GQXA", "MEP", "dep", 14, "P4"),
    light("D-EQWX", "SEP", "arr", 15.5, "DINSLAKEN"), light("D-MYXD", "UL", "dep", 17, "W1"), light("D-GXWA", "MEP", "arr", 17.5, "GLADBECK", ["F26"]),
  ],
};
const FIELD_EAST: LevelDef = {
  id: "heide-east", get name() { return T.level.heideEast.name; }, get description() { return T.level.heideEast.description; },
  airportId: "edld", startClockMin: 18 * 60 + 20, durationMin: 30, typicalMin: 22, runwayId: "08", wind: { dirDeg: 100, speedKt: 10 },
  maxAircraft: 10, targetMovements: 9, sky: [{ atMin: 0, visibilityM: 12000, rain: 0 }, { atMin: 14, visibilityM: 6500, rain: .15 }],
  flights: [
    light("D-EXQB", "SEPL", "arr", 0, "GLADBECK"), light("D-EHQX", "SEP", "dep", .5, "P2"), light("D-GXWK", "MEP", "arr", 2.5, "DINSLAKEN", ["F08"]),
    light("D-MXQY", "UL", "dep", 3.5, "W2"), light("D-EQKX", "SEP", "arr", 5, "GLADBECK"), light("D-EXYW", "SEPL", "dep", 7.5, "P4"),
    light("D-MQHX", "UL", "arr", 8, "BOTTROP"), light("D-EWXH", "SEP", "arr", 10.5, "GLADBECK"), light("D-GQXH", "MEP", "dep", 12, "P1"),
    light("D-EYQX", "SEP", "dep", 13.5, "W1"), light("D-EXVQ", "SEPL", "arr", 14, "BOTTROP"),
  ],
};

const FIELD_GLIDERS: LevelDef = {
  id: "heide-gliders", get name() { return T.level.heideGliders.name; }, get description() { return T.level.heideGliders.description; },
  airportId: "edld", startClockMin: 11 * 60 + 30, durationMin: 32, typicalMin: 24, runwayId: "26", wind: { dirDeg: 255, speedKt: 6 },
  maxAircraft: 10, targetMovements: 10,
  gliders: [{ callsign: "D-4718", launchesMin: [1.5, 14.5], flightMin: 7 }, { callsign: "D-2093", launchesMin: [4.5], flightMin: 9 }, { callsign: "D-7350", launchesMin: [8.5], flightMin: 8 }],
  flights: [
    light("D-EXDH", "SEP", "dep", 0, "P1"), light("D-MXKA", "UL", "arr", .5, "BOTTROP"), light("D-EQXD", "SEPL", "dep", 2, "P3"),
    light("D-EXPW", "SEP", "arr", 3.5, "DINSLAKEN"), light("D-MQXP", "UL", "dep", 5.5, "W1"), light("D-EYXP", "SEP", "dep", 8, "P2"),
    light("D-GXDQ", "MEP", "arr", 8.25, "GLADBECK", ["F26"]), light("D-EXQY", "SEPL", "arr", 10, "DINSLAKEN"), light("D-EWXD", "SEPL", "dep", 11.5, "W2"),
    light("D-MXPH", "UL", "arr", 12, "BOTTROP"), light("D-EXKD", "SEP", "dep", 14, "P4"),
  ],
};

/** Early in the morning: only registered guests until 08:00, no circuits until 09:00 */
const FIELD_MORNING: LevelDef = {
  id: "heide-morning", get name() { return T.level.heideMorning.name; }, get description() { return T.level.heideMorning.description; },
  airportId: "edld", startClockMin: 7 * 60 + 45, durationMin: 36, typicalMin: 28, runwayId: "26", wind: { dirDeg: 230, speedKt: 4 },
  maxAircraft: 10, targetMovements: 9, sky: [{ atMin: 0, visibilityM: 9000, rain: 0 }],
  ppr: ["D-EHXQ", "D-GXQP", "D-MXTH"],
  flights: [
    light("D-EHXQ", "SEP", "arr", 0, "DINSLAKEN"), light("D-EQTX", "SEPL", "dep", 1, "P2"), light("D-EXTQ", "SEPL", "arr", 2, "BOTTROP"),
    light("D-GXQP", "MEP", "arr", 4.5, "GLADBECK", ["F26"]), light("D-MXTQ", "UL", "arr", 6, "DINSLAKEN"), light("D-EWTX", "SEP", "dep", 7, "W1"),
    light("D-MXTH", "UL", "arr", 9, "BOTTROP"), { ...light("D-EXTW", "SEP", "arr", 15, "DINSLAKEN"), circuits: 2, quiet: true }, light("D-EQXT", "SEPL", "dep", 14, "P4"),
    light("D-MYXT", "UL", "arr", 17.5, "BOTTROP"), light("D-EXHT", "SEP", "dep", 18, "P1"),
  ],
};
/** Around noon: training until and into the quiet hours, a helicopter and one load of parachutists */
const FIELD_NOON: LevelDef = {
  id: "heide-noon", get name() { return T.level.heideNoon.name; }, get description() { return T.level.heideNoon.description; },
  airportId: "edld", startClockMin: 12 * 60 + 45, durationMin: 42, typicalMin: 32, runwayId: "26", wind: { dirDeg: 260, speedKt: 7 },
  maxAircraft: 10, targetMovements: 10,
  helicopters: [{ callsign: "D-HXQA", atMin: 3, stayMin: 9 }], jumps: [{ callsign: "D-EXJP", atMin: 9, jumpers: 6 }],
  flights: [
    { ...light("D-EXCQ", "SEP", "arr", 0, "DINSLAKEN"), circuits: 1 }, light("D-MQXC", "UL", "dep", .5, "W1"), light("D-EXCH", "SEPL", "dep", 3.5, "P3"),
    { ...light("D-GXCQ", "MEP", "arr", 5.5, "GLADBECK", ["F26"]), circuits: 1, quiet: true }, light("D-EQXC", "SEP", "dep", 10, "P1"),
    { ...light("D-MXCW", "UL", "arr", 13.5, "BOTTROP"), circuits: 1, quiet: true }, light("D-EWXC", "SEPL", "dep", 14, "P4"),
    { ...light("D-EXCY", "SEPL", "arr", 17, "DINSLAKEN"), circuits: 2 }, light("D-MXCK", "UL", "dep", 19, "W2"), light("D-EYXC", "SEP", "arr", 21, "BOTTROP"), light("D-EHXC", "SEP", "dep", 22, "P2"),
  ],
};
/** After dark: regular hours end at 20:30 */
const FIELD_NIGHT: LevelDef = {
  id: "heide-night", get name() { return T.level.heideNight.name; }, get description() { return T.level.heideNight.description; },
  airportId: "edld", startClockMin: 20 * 60 + 12, durationMin: 40, typicalMin: 32, runwayId: "26", wind: { dirDeg: 270, speedKt: 5 },
  maxAircraft: 10, targetMovements: 8, ppr: ["D-GXNK", "D-EXNW", "D-EQXN"],
  helicopters: [{ callsign: "D-HNXA", atMin: 9, stayMin: 5 }],
  flights: [
    light("D-EXNQ", "SEP", "arr", 0, "DINSLAKEN"), light("D-EHXN", "SEPL", "dep", 1, "P3"), { ...light("D-EWXN", "SEP", "arr", 5, "BOTTROP"), circuits: 2, quiet: true },
    light("D-GXNH", "MEP", "dep", 8, "P5"), light("D-GXNK", "MEP", "arr", 17.5, "GLADBECK", ["F26"]), light("D-EXNY", "SEPL", "arr", 18.5, "DINSLAKEN"),
    light("D-EXNW", "SEP", "arr", 20, "BOTTROP"), light("D-MXNQ", "UL", "arr", 21, "DINSLAKEN"), light("D-EYXN", "SEP", "dep", 21.5, "P1"), light("D-EQXN", "SEPL", "arr", 23, "DINSLAKEN"),
  ],
};
/** Fog lifts for a while and comes back: some flights should wait, others should not */
const FIELD_FOG: LevelDef = {
  id: "heide-fog", get name() { return T.level.heideFog.name; }, get description() { return T.level.heideFog.description; },
  airportId: "edld", startClockMin: 9 * 60 + 5, durationMin: 50, typicalMin: 42, runwayId: "26", wind: { dirDeg: 240, speedKt: 3 },
  maxAircraft: 10, targetMovements: 7,
  sky: [{ atMin: 0, visibilityM: 700, rain: 0 }, { atMin: 12, visibilityM: 900, rain: 0 }, { atMin: 20, visibilityM: 2200, rain: 0 }, { atMin: 23, visibilityM: 5500, rain: 0 }, { atMin: 32, visibilityM: 5000, rain: 0 }, { atMin: 36, visibilityM: 900, rain: 0 }],
  flights: [
    light("D-EXFQ", "SEP", "arr", 0, "DINSLAKEN"), light("D-EHXF", "SEPL", "dep", 4, "P3"), light("D-EXFH", "SEPL", "arr", 7, "DINSLAKEN"), light("D-MXFQ", "UL", "arr", 11, "BOTTROP"),
    light("D-EWXF", "SEP", "dep", 13, "P1"), light("D-MQXF", "UL", "dep", 17, "W1"), light("D-EQXF", "SEP", "arr", 21, "GLADBECK"), light("D-EXFW", "SEPL", "dep", 23, "P5"),
    light("D-EYXF", "SEP", "arr", 37, "DINSLAKEN"),
  ],
};
/** Showers cross the field, gliders stay in the hangar */
const HEIDE_RAIN: LevelDef = {
  id: "heide-rain", get name() { return T.level.heideRain.name; }, get description() { return T.level.heideRain.description; },
  airportId: "edld", startClockMin: 15 * 60 + 20, durationMin: 36, typicalMin: 24, runwayId: "26", wind: { dirDeg: 250, speedKt: 11 },
  maxAircraft: 12, targetMovements: 9,
  sky: [{ atMin: 0, visibilityM: 12000, rain: 0 }, { atMin: 7, visibilityM: 6000, rain: .6 }, { atMin: 14, visibilityM: 5300, rain: .9 }, { atMin: 22, visibilityM: 9000, rain: .2 }],
  flights: [
    light("D-MTGW", "UL", "arr", 0, "BOTTROP"), light("D-EOSN", "SEPL", "dep", .5, "P1"), light("D-EDRX", "SEPL", "arr", 2.75, "DINSLAKEN"), light("D-EJNX", "SEPL", "dep", 4, "P3"),
    light("D-MWCS", "UL", "arr", 5.75, "BOTTROP"), light("D-EEDE", "SEPL", "dep", 6.5, "W1"), light("D-IUPL", "MEP", "arr", 8.75, "GLADBECK", ["F26"]), light("D-EAEW", "SEPL", "dep", 10.25, "P4"),
    light("D-EWQF", "SEP", "arr", 11.75, "BOTTROP"), light("D-EZKR", "SEP", "arr", 14.5, "DINSLAKEN"),
  ],
};
/** Easterly wind, a helicopter, a load of parachutists and motor traffic in between */
const HEIDE_ALL: LevelDef = {
  id: "heide-all", get name() { return T.level.heideAll.name; }, get description() { return T.level.heideAll.description; },
  airportId: "edld", startClockMin: 16 * 60 + 5, durationMin: 36, typicalMin: 24, runwayId: "08", wind: { dirDeg: 90, speedKt: 7 },
  maxAircraft: 12, targetMovements: 9,
  helicopters: [{ callsign: "D-HXKA", atMin: 4, stayMin: 7 }],
  jumps: [{ callsign: "D-EXKA", atMin: 14, jumpers: 5 }],
  flights: [
    light("D-EYBN", "SEP", "arr", 0, "BOTTROP"), light("D-EECT", "SEPL", "dep", .5, "P3"), light("D-MPBY", "UL", "arr", 3.25, "BOTTROP"), light("D-EGJE", "SEP", "dep", 4, "W1"),
    light("D-IFPX", "MEP", "arr", 6.75, "DINSLAKEN", ["F08"]), light("D-EDDK", "SEP", "dep", 7.5, "P4"), light("D-EUBJ", "SEP", "arr", 10, "GLADBECK"), light("D-MJDB", "UL", "dep", 11.5, "P2"),
    light("D-EXNQ", "SEP", "arr", 13, "GLADBECK"), light("D-ELNM", "SEPL", "arr", 16.75, "BOTTROP"),
  ],
};

export const HEIDE_LEVELS: LevelDef[] = [FIELD_LESSON, FIELD_WEEKEND, FIELD_EAST, FIELD_GLIDERS, FIELD_MORNING, FIELD_NOON, FIELD_NIGHT, FIELD_FOG, HEIDE_RAIN, HEIDE_ALL];
