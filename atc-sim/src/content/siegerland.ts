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
/** Clear view as far as the Rhine, a quiet weekday with a dense middle part */
const SIEGERLAND_CLEAR: LevelDef = {
  id: "siegerland-clear", get name() { return T.level.siegerlandClear.name; }, get description() { return T.level.siegerlandClear.description; },
  airportId: "edgs", startClockMin: 12 * 60 + 5, durationMin: 36, typicalMin: 24, runwayId: "31", wind: { dirDeg: 300, speedKt: 7 },
  maxAircraft: 12, targetMovements: 9,
  flights: [
    light("D-EUJE", "SEPL", "arr", 0, "MARIENBERG"), light("D-EXFZ", "SEPL", "dep", .5, "P5"), light("D-IKOO", "MEP", "arr", 2.75, "DRIEDORF", ["F31"]), light("D-EZVP", "SEPL", "dep", 3.25, "P1"),
    light("D-EGPO", "SEP", "arr", 5.75, "RENNEROD"), light("D-EYJH", "SEP", "dep", 6.75, "P7"), light("D-ETEV", "SEPL", "arr", 8.25, "MARIENBERG"), light("D-ESXC", "SEPL", "dep", 10, "P9"),
    light("D-EGJW", "SEPL", "arr", 11.5, "RENNEROD"), light("D-EONC", "SEP", "arr", 13.75, "RENNEROD"),
  ],
};
/** Showers get caught on the ridge */
const SIEGERLAND_SHOWER: LevelDef = {
  id: "siegerland-shower", get name() { return T.level.siegerlandShower.name; }, get description() { return T.level.siegerlandShower.description; },
  airportId: "edgs", startClockMin: 15 * 60 + 45, durationMin: 36, typicalMin: 25, runwayId: "31", wind: { dirDeg: 320, speedKt: 12 },
  maxAircraft: 12, targetMovements: 9,
  sky: [{ atMin: 0, visibilityM: 15000, rain: 0 }, { atMin: 6, visibilityM: 5600, rain: .8 }, { atMin: 13, visibilityM: 8000, rain: .3 }, { atMin: 19, visibilityM: 5400, rain: .9 }, { atMin: 27, visibilityM: 10000, rain: .1 }],
  flights: [
    light("D-ESXB", "SEP", "arr", 0, "RENNEROD"), light("D-EIWD", "SEP", "dep", .5, "P9"), light("D-ESJO", "SEPL", "arr", 2.75, "RENNEROD"), light("D-EYGB", "SEP", "dep", 3.75, "P2"),
    light("D-IHGQ", "MEP", "arr", 5.5, "DRIEDORF", ["F31"]), light("D-ECQQ", "SEPL", "dep", 7, "P1"), light("D-EYTT", "SEPL", "arr", 8.5, "RENNEROD"), light("D-EMSM", "SEPL", "dep", 10.25, "P5"),
    light("D-EJCI", "SEPL", "arr", 11.5, "MARIENBERG"), light("D-ERVT", "SEPL", "arr", 14.5, "MARIENBERG"),
  ],
};
/** Three students fly circuits, residents want to leave */
const SIEGERLAND_SCHOOL: LevelDef = {
  id: "siegerland-school", get name() { return T.level.siegerlandSchool.name; }, get description() { return T.level.siegerlandSchool.description; },
  airportId: "edgs", startClockMin: 10 * 60 + 10, durationMin: 36, typicalMin: 25, runwayId: "13", wind: { dirDeg: 120, speedKt: 8 },
  maxAircraft: 12, targetMovements: 7,
  flights: [
    { ...light("D-EHEB", "SEP", "arr", 0, "DAADEN"), circuits: 1 }, light("D-ENKY", "SEP", "dep", .5, "P3"), { ...light("D-EZBT", "SEPL", "arr", 3.75, "MARIENBERG"), circuits: 2 }, light("D-ECXF", "SEPL", "dep", 4.25, "P1"),
    light("D-ESTR", "SEPL", "arr", 7.25, "MARIENBERG"), light("D-EMDX", "SEPL", "dep", 8.5, "P9"), { ...light("D-EKFF", "SEPL", "arr", 11, "MARIENBERG"), circuits: 1 }, light("D-EJRA", "SEPL", "dep", 12.25, "P5"),
  ],
};
/** Appointments in the valley: twins one after the other */
const SIEGERLAND_BUSINESS: LevelDef = {
  id: "siegerland-business", get name() { return T.level.siegerlandBusiness.name; }, get description() { return T.level.siegerlandBusiness.description; },
  airportId: "edgs", startClockMin: 9 * 60 + 15, durationMin: 38, typicalMin: 26, runwayId: "31", wind: { dirDeg: 280, speedKt: 6 },
  maxAircraft: 12, targetMovements: 10,
  flights: [
    light("D-EJKV", "SEPL", "arr", 0, "RENNEROD"), light("D-ENGY", "SEP", "dep", .5, "P9"), light("D-IHBU", "MEP", "arr", 3, "DRIEDORF", ["F31"]), light("D-IFFC", "MEP", "dep", 3.5, "P1"),
    light("D-IKUJ", "MEP", "arr", 5.5, "DRIEDORF", ["F31"]), light("D-IFGV", "MEP", "dep", 6.5, "P7"), light("D-EVYE", "SEP", "arr", 8, "RENNEROD"), light("D-IMEQ", "MEP", "dep", 9.5, "P2"),
    light("D-EZZP", "SEPL", "arr", 11, "RENNEROD"), light("D-IUFT", "MEP", "arr", 13.25, "DRIEDORF", ["F31"]), light("D-EZUX", "SEPL", "arr", 16, "RENNEROD"),
  ],
};
/** The fog lifts and comes back: who is quick gets in */
const SIEGERLAND_SECOND_FOG: LevelDef = {
  id: "siegerland-second-fog", get name() { return T.level.siegerlandSecondFog.name; }, get description() { return T.level.siegerlandSecondFog.description; },
  airportId: "edgs", startClockMin: 8 * 60 + 40, durationMin: 32, typicalMin: 21, runwayId: "31", wind: { dirDeg: 290, speedKt: 4 },
  maxAircraft: 12, targetMovements: 7,
  sky: [{ atMin: 0, visibilityM: 3500, rain: 0 }, { atMin: 4, visibilityM: 9000, rain: 0 }, { atMin: 20, visibilityM: 8000, rain: 0 }, { atMin: 27, visibilityM: 2500, rain: 0 }, { atMin: 34, visibilityM: 900, rain: 0 }],
  flights: [
    light("D-EXHZ", "SEPL", "arr", 0, "RENNEROD"), light("D-EKDR", "SEPL", "dep", .5, "P2"), light("D-EECM", "SEPL", "arr", 3.25, "RENNEROD"), light("D-EEOC", "SEP", "dep", 4.25, "P9"),
    light("D-ESDI", "SEPL", "arr", 6.75, "RENNEROD"), light("D-EVIC", "SEPL", "dep", 8.25, "P7"), light("D-EAEC", "SEPL", "arr", 10, "MARIENBERG"), light("D-IUFN", "MEP", "arr", 13.5, "DRIEDORF", ["F31"]),
  ],
};
/** Sunday afternoon: coffee on the terrace draws visitors from all sides */
const SIEGERLAND_SUNDAY: LevelDef = {
  id: "siegerland-sunday", get name() { return T.level.siegerlandSunday.name; }, get description() { return T.level.siegerlandSunday.description; },
  airportId: "edgs", startClockMin: 14 * 60 + 20, durationMin: 38, typicalMin: 26, runwayId: "13", wind: { dirDeg: 140, speedKt: 6 },
  maxAircraft: 12, targetMovements: 12,
  flights: [
    light("D-EYDZ", "SEPL", "arr", 0, "DAADEN"), light("D-ERPH", "SEPL", "dep", .5, "P7"), light("D-ETMP", "SEPL", "arr", 2.5, "DAADEN"), light("D-EYLX", "SEP", "dep", 2.75, "P1"),
    light("D-IGCH", "MEP", "arr", 4.75, "NEUNKIRCHEN", ["F13"]), light("D-EDUN", "SEPL", "dep", 5.75, "P9"), light("D-EFBH", "SEPL", "arr", 7.25, "DAADEN"), light("D-ECSH", "SEP", "dep", 8, "P2"),
    light("D-EOKO", "SEP", "arr", 9, "DAADEN"), light("D-ETSE", "SEPL", "dep", 10.25, "P3"), light("D-EXYP", "SEPL", "arr", 11.5, "DAADEN"), light("D-EBTG", "SEPL", "arr", 14, "DAADEN"),
    light("D-EIYY", "SEPL", "arr", 16, "MARIENBERG"),
  ],
};
/** Before eight only registered guests may land */
const SIEGERLAND_DAWN: LevelDef = {
  id: "siegerland-dawn", get name() { return T.level.siegerlandDawn.name; }, get description() { return T.level.siegerlandDawn.description; },
  airportId: "edgs", startClockMin: 7 * 60 + 30, durationMin: 38, typicalMin: 26, runwayId: "31", wind: { dirDeg: 310, speedKt: 5 },
  maxAircraft: 12, targetMovements: 7, ppr: ["D-EKAI", "D-EKOW", "D-EGCD", "D-EPYU", "D-IODI"],
  flights: [
    light("D-EKAI", "SEP", "arr", 0, "RENNEROD"), light("D-EVEB", "SEP", "arr", 3, "RENNEROD"), light("D-EKOW", "SEPL", "arr", 6.75, "MARIENBERG"), light("D-EXER", "SEP", "dep", 8, "P2"),
    light("D-EGCD", "SEPL", "arr", 9.5, "RENNEROD"), light("D-EORP", "SEPL", "dep", 11.5, "P3"), light("D-ECFB", "SEP", "arr", 13, "RENNEROD"), light("D-ETGV", "SEPL", "dep", 14.75, "P7"),
    light("D-EPYU", "SEP", "arr", 15.75, "RENNEROD"), light("D-IODI", "MEP", "arr", 19.25, "DRIEDORF", ["F31"]),
  ],
};

export const SIEGERLAND_LEVELS: LevelDef[] = [HILL_MORNING, HILL_EAST, HILL_EVENING, SIEGERLAND_CLEAR, SIEGERLAND_SHOWER, SIEGERLAND_SCHOOL, SIEGERLAND_BUSINESS, SIEGERLAND_SECOND_FOG, SIEGERLAND_SUNDAY, SIEGERLAND_DAWN];
