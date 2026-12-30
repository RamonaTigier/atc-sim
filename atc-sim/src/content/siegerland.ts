// Not under the MIT License: (c) 2026 CAMASS, all rights reserved. See LICENSE.md in this folder.
import type { LevelDef } from "../sim/types";
import { T } from "../i18n";
import { light } from "./schwarze-heide";

/** A hilltop at 599 m lies in the clouds longer than the valley. Fog lifts early in the shift. */
const HILL_MORNING: LevelDef = {
  id: "siegerland-morning", get name() { return T.level.siegerlandMorning.name; }, get description() { return T.level.siegerlandMorning.description; },
  airportId: "edgs", startClockMin: 8 * 60 + 25, durationMin: 42, typicalMin: 33, runwayId: "31", wind: { dirDeg: 290, speedKt: 6 },
  maxAircraft: 10, targetMovements: 8,
  sky: [{ atMin: 0, visibilityM: 900, rain: 0 }, { atMin: 8, visibilityM: 1000, rain: 0 }, { atMin: 13, visibilityM: 3000, rain: 0 }, { atMin: 18, visibilityM: 8000, rain: 0 }],
  flights: [
    light("D-EXSA", "SEP", "dep", 3, "P2"), light("D-EQSX", "SEPL", "arr", 6, "RENNEROD"), light("D-EWSX", "SEP", "arr", 10, "MARIENBERG"), light("D-GXSQ", "MEP", "dep", 13, "P7"),
    light("D-EXSH", "SEPL", "dep", 16, "P5"), light("D-GQSX", "MEP", "arr", 19, "DRIEDORF", ["F31"]), light("D-EYSX", "SEP", "arr", 21.5, "RENNEROD"), light("D-EHSX", "SEP", "dep", 24, "P1"),
  ],
};
/** Easterly wind over the ridge: runway 13, many twins, steady traffic */
const HILL_EAST: LevelDef = {
  id: "siegerland-east", get name() { return T.level.siegerlandEast.name; }, get description() { return T.level.siegerlandEast.description; },
  airportId: "edgs", startClockMin: 14 * 60 + 30, durationMin: 40, typicalMin: 31, runwayId: "13", wind: { dirDeg: 110, speedKt: 13 },
  maxAircraft: 10, targetMovements: 12, sky: [{ atMin: 0, visibilityM: 20000, rain: 0 }],
  flights: [
    light("D-GXTA", "MEP", "arr", 0, "NEUNKIRCHEN", ["F13"]), light("D-EXTS", "SEP", "dep", .5, "P3"), light("D-EQTS", "SEPL", "arr", 3, "DAADEN"), light("D-GQTX", "MEP", "dep", 5, "P9"),
    light("D-EWTS", "SEP", "arr", 6.5, "MARIENBERG"), light("D-EXTY", "SEPL", "dep", 9, "P5"), light("D-GWTX", "MEP", "arr", 10.5, "NEUNKIRCHEN", ["F13"]), light("D-EYTX", "SEP", "arr", 13.5, "DAADEN"),
    light("D-EHTS", "SEP", "dep", 14.5, "P1"), light("D-GYTX", "MEP", "dep", 17.5, "P7"), light("D-EXTM", "SEPL", "arr", 18.5, "DAADEN"), light("D-EQTY", "SEP", "arr", 22, "MARIENBERG"),
  ],
};
/** Regular hours end at 20:00. After that only registered aircraft may land, and the player decides. */
const HILL_EVENING: LevelDef = {
  id: "siegerland-evening", get name() { return T.level.siegerlandEvening.name; }, get description() { return T.level.siegerlandEvening.description; },
  airportId: "edgs", startClockMin: 19 * 60 + 38, durationMin: 42, typicalMin: 31, runwayId: "31", wind: { dirDeg: 330, speedKt: 9 },
  maxAircraft: 10, targetMovements: 8, ppr: ["D-GXUQ", "D-EXUW"],
  flights: [
    light("D-EXUA", "SEP", "arr", 0, "RENNEROD"), light("D-EQUX", "SEPL", "dep", 1, "P3"), light("D-GQUX", "MEP", "arr", 4, "DRIEDORF", ["F31"]), light("D-EWUX", "SEP", "arr", 7.5, "MARIENBERG"),
    light("D-EXUH", "SEP", "dep", 10, "P7"), light("D-GXUQ", "MEP", "arr", 17, "DRIEDORF", ["F31"]), light("D-EYUX", "SEPL", "arr", 18.5, "RENNEROD"), light("D-EXUW", "SEPL", "arr", 21, "MARIENBERG"),
    light("D-EHUX", "SEP", "arr", 23, "RENNEROD"), light("D-EQUY", "SEPL", "dep", 24, "P1"),
  ],
};
export const SIEGERLAND_LEVELS: LevelDef[] = [HILL_MORNING, HILL_EAST, HILL_EVENING];
