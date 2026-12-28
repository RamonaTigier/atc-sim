import type { FlightPlanDef, LevelDef } from "../sim/types";
import { createChallenge } from "../sim/challenge";
import { T } from "../i18n";

interface FlightSpec {
  callsign: string;
  airline: string;
  typeId: string;
  kind: "arr" | "dep";
  atMin: number;
  standId?: string;
}

const f = (spec: FlightSpec): FlightPlanDef => ({
  callsign: spec.callsign,
  airline: spec.airline,
  typeId: spec.typeId,
  kind: spec.kind,
  atMin: spec.atMin,
  standId: spec.standId,
});

/** Lesson with a single aircraft: descend, clear the approach, land */
const TUTORIAL: LevelDef = {
  id: "tutorial",
  get name() { return T.level.tutorial.name; },
  airportId: "kestrel",
  startClockMin: 7 * 60 + 30,
  durationMin: 20,
  runwayId: "27",
  wind: { dirDeg: 260, speedKt: 6 },
  maxAircraft: 3,
  targetMovements: 1,
  flights: [f({ callsign: "AUR102", airline: "Aurora Air", typeId: "A320", kind: "arr", atMin: 0 })],
  get description() { return T.level.tutorial.description; },
  lesson: true,
};

/** Regular shift: mixed arrivals and departures, the runway needs sequencing */
const MORNING_RUSH: LevelDef = {
  id: "morning-rush",
  get name() { return T.level.morningRush.name; },
  airportId: "kestrel",
  startClockMin: 8 * 60,
  // Morning fog that lifts during the first quarter of an hour.
  sky: [{ atMin: 0, visibilityM: 1800, rain: 0 }, { atMin: 7, visibilityM: 2800, rain: 0 }, { atMin: 16, visibilityM: 14000, rain: 0 }, { atMin: 24, visibilityM: 20000, rain: 0 }],
  durationMin: 45,
  runwayId: "27",
  wind: { dirDeg: 260, speedKt: 8 },
  maxAircraft: 8,
  targetMovements: 9,
  get description() { return T.level.morningRush.description; },
  flights: [
    f({ callsign: "AUR101", airline: "Aurora Air", typeId: "A320", kind: "dep", atMin: 0, standId: "S3" }),
    f({ callsign: "VLT210", airline: "Northwind", typeId: "A320", kind: "arr", atMin: 1 }),
    f({ callsign: "NRD305", airline: "Nordic Air", typeId: "B738", kind: "dep", atMin: 4, standId: "S1" }),
    f({ callsign: "SKY118", airline: "Skyline Air", typeId: "E190", kind: "arr", atMin: 7 }),
    f({ callsign: "AUR145", airline: "Aurora Air", typeId: "B77W", kind: "arr", atMin: 11 }),
    f({ callsign: "KST220", airline: "Breeze Air", typeId: "AT72", kind: "dep", atMin: 13, standId: "S5" }),
    f({ callsign: "NRD331", airline: "Nordic Air", typeId: "A21N", kind: "arr", atMin: 17 }),
    f({ callsign: "SKY402", airline: "Skyline Air", typeId: "E190", kind: "dep", atMin: 20, standId: "S2" }),
    f({ callsign: "VLT255", airline: "Northwind", typeId: "A320", kind: "arr", atMin: 24 }),
    f({ callsign: "AUR177", airline: "Aurora Air", typeId: "B738", kind: "dep", atMin: 28, standId: "S4" }),
    f({ callsign: "KST290", airline: "Breeze Air", typeId: "AT72", kind: "arr", atMin: 31 }),
  ],
};

const GROUND_SCHOOL: LevelDef = {
  ...TUTORIAL, id: "ground-school", get name() { return T.level.groundSchool.name; }, lesson: true, durationMin: 18,
  get description() { return T.level.groundSchool.description; },
  flights: [f({ callsign: "KST101", airline: "Breeze Air", typeId: "E190", kind: "dep", atMin: 0, standId: "S4" })],
};
const MERGE: LevelDef = {
  ...TUTORIAL, id: "intersection", get name() { return T.level.intersection.name; }, lesson: true, durationMin: 25, targetMovements: 3,
  get description() { return T.level.intersection.description; },
  flights: [f({ callsign: "AUR201", airline: "Aurora Air", typeId: "A320", kind: "dep", atMin: 0, standId: "S3" }), f({ callsign: "SKY310", airline: "Skyline Air", typeId: "E190", kind: "arr", atMin: 0 }), f({ callsign: "KST106", airline: "Breeze Air", typeId: "AT72", kind: "dep", atMin: 1, standId: "S5" })],
};
/** Dense shift of about 14 minutes that starts in the middle of operations. Times were tuned with the bot. */
const HANDOVER: LevelDef = {
  id: "handover", get name() { return T.level.handover.name; }, get description() { return T.level.handover.description; },
  airportId: "kestrel", startClockMin: 11 * 60 + 50, durationMin: 30, typicalMin: 14, runwayId: "27",
  wind: { dirDeg: 260, speedKt: 7 }, maxAircraft: 10, targetMovements: 7,
  handover: { atMin: 10, predecessorUntilMin: 9.1 },
  operations: [{ id: "midday-inspection", kind: "inspection", get name() { return T.level.inspection; }, announceMin: 14.3, atMin: 18.3, durationSec: 45 }],
  flights: [
    f({ callsign: "SKY118", airline: "Skyline Air", typeId: "B738", kind: "arr", atMin: 3.5 }),
    f({ callsign: "AUR204", airline: "Aurora Air", typeId: "A320", kind: "dep", atMin: 4.6, standId: "S4" }),
    f({ callsign: "NRD317", airline: "Nordic Air", typeId: "B738", kind: "dep", atMin: 6.3, standId: "S1" }),
    f({ callsign: "VLT226", airline: "Northwind", typeId: "A320", kind: "arr", atMin: 8.2 }),
    f({ callsign: "KST140", airline: "Breeze Air", typeId: "E190", kind: "dep", atMin: 9.7, standId: "S6" }),
    f({ callsign: "NRD329", airline: "Nordic Air", typeId: "B738", kind: "arr", atMin: 10.7 }),
    f({ callsign: "SKY452", airline: "Skyline Air", typeId: "A320", kind: "dep", atMin: 11.5, standId: "S2" }),
  ],
};
/** A fog bank: early flights still land, the ones in the middle have to wait, turboprops longest */
const FOG: LevelDef = {
  ...MORNING_RUSH, id: "fog-bank", get name() { return T.level.fog.name; }, get description() { return T.level.fog.description; },
  startClockMin: 6 * 60 + 40, durationMin: 50, typicalMin: 38, maxAircraft: 10, targetMovements: 10, wind: { dirDeg: 250, speedKt: 3 },
  sky: [{ atMin: 0, visibilityM: 3000, rain: 0 }, { atMin: 6, visibilityM: 1300, rain: 0 }, { atMin: 11, visibilityM: 450, rain: 0 }, { atMin: 17, visibilityM: 450, rain: 0 }, { atMin: 20, visibilityM: 800, rain: 0 }, { atMin: 25, visibilityM: 1400, rain: 0 }, { atMin: 32, visibilityM: 6000, rain: 0 }],
  flights: [
    f({ callsign: "AUR311", airline: "Aurora Air", typeId: "A320", kind: "arr", atMin: 0 }), f({ callsign: "NRD322", airline: "Nordic Air", typeId: "B738", kind: "dep", atMin: 1, standId: "S1" }),
    f({ callsign: "SKY333", airline: "Skyline Air", typeId: "E190", kind: "arr", atMin: 4 }), f({ callsign: "VLT344", airline: "Northwind", typeId: "A320", kind: "dep", atMin: 6, standId: "S3" }),
    f({ callsign: "KST355", airline: "Breeze Air", typeId: "AT72", kind: "arr", atMin: 9 }), f({ callsign: "AUR366", airline: "Aurora Air", typeId: "B738", kind: "dep", atMin: 11, standId: "S4" }),
    f({ callsign: "NRD377", airline: "Nordic Air", typeId: "A21N", kind: "arr", atMin: 13 }), f({ callsign: "SKY388", airline: "Skyline Air", typeId: "E190", kind: "dep", atMin: 17, standId: "S2" }),
    f({ callsign: "VLT399", airline: "Northwind", typeId: "A320", kind: "arr", atMin: 20 }), f({ callsign: "KST412", airline: "Breeze Air", typeId: "AT72", kind: "dep", atMin: 22, standId: "S5" }),
  ],
};
const PEAK: LevelDef = {
  ...MORNING_RUSH, id: "peak-flow", sky: [{ atMin: 0, visibilityM: 7000, rain: .45 }, { atMin: 12, visibilityM: 5000, rain: .8 }, { atMin: 26, visibilityM: 9000, rain: .3 }], get name() { return T.level.peakFlow.name; }, durationMin: 38, maxAircraft: 12, targetMovements: 11,
  get description() { return T.level.peakFlow.description; },
  flights: MORNING_RUSH.flights.map((flight) => ({ ...flight, atMin: flight.atMin * .55 })),
};
const HEAVY: LevelDef = {
  ...MORNING_RUSH, id: "heavy-wave", sky: [{ atMin: 0, visibilityM: 11000, rain: 0 }], get name() { return T.level.heavyWave.name; }, startClockMin: 18 * 60 + 25, durationMin: 42, maxAircraft: 12, targetMovements: 10,
  get description() { return T.level.heavyWave.description; },
  flights: MORNING_RUSH.flights.map((flight, i) => ({ ...flight, callsign: `NIT${210 + i}`, atMin: flight.atMin * .7, typeId: flight.kind === "arr" ? i % 2 ? "B77W" : "AT72" : flight.typeId })),
};

const OPERATIONS: LevelDef = {
  ...MORNING_RUSH, id: "operating-windows",
  // A shower comes with the gusts.
  sky: [{ atMin: 6, visibilityM: 20000, rain: 0 }, { atMin: 9, visibilityM: 5500, rain: .85 }, { atMin: 13, visibilityM: 6000, rain: .7 }, { atMin: 15, visibilityM: 18000, rain: 0 }],
  get name() { return T.level.operations.name; }, durationMin: 32, maxAircraft: 10, targetMovements: 8,
  get description() { return T.level.operations.description; },
  operations: [
    { id: "rwy-inspection", kind: "inspection", get name() { return T.level.inspection; }, announceMin: 1, atMin: 5, durationSec: 150 },
    { id: "crosswind", kind: "weather", get name() { return T.level.gusts; }, announceMin: 7, atMin: 9, durationSec: 240, wind: { dirDeg: 210, speedKt: 18, gustKt: 26 } },
  ],
  flights: [
    f({ callsign: "OPS201", airline: "Aurora Air", typeId: "A320", kind: "dep", atMin: 0, standId: "S4" }),
    f({ callsign: "OPS302", airline: "Skyline Air", typeId: "E190", kind: "arr", atMin: 1 }),
    f({ callsign: "OPS203", airline: "Nordic Air", typeId: "B738", kind: "dep", atMin: 4, standId: "S2" }),
    f({ callsign: "OPS204", airline: "Breeze Air", typeId: "AT72", kind: "dep", atMin: 6.5, standId: "S5" }),
    f({ callsign: "OPS305", airline: "Northwind", typeId: "A320", kind: "arr", atMin: 9 }),
    f({ callsign: "OPS206", airline: "Aurora Air", typeId: "B77W", kind: "dep", atMin: 12, standId: "S1" }),
    f({ callsign: "OPS307", airline: "Breeze Air", typeId: "AT72", kind: "arr", atMin: 16 }),
    f({ callsign: "OPS208", airline: "Skyline Air", typeId: "E190", kind: "dep", atMin: 18, standId: "S3" }),
  ],
};

/** Small aircraft at an airfield without control. They fly the circuit south of the field unless a route is given for a straight-in approach. */
const light = (callsign: string, typeId: string, kind: "arr" | "dep", atMin: number, where: string, arrivalRoute?: string[]): FlightPlanDef => ({
  callsign, airline: callsign, typeId, kind, atMin, ...(kind === "dep" ? { standId: where } : { entryFix: where, arrivalRoute }),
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

export const LEVELS: LevelDef[] = [TUTORIAL, GROUND_SCHOOL, MERGE, HANDOVER, MORNING_RUSH, FOG, PEAK, HEAVY, createChallenge(), OPERATIONS, FIELD_LESSON, FIELD_WEEKEND, FIELD_EAST, FIELD_GLIDERS, FIELD_MORNING, FIELD_NOON, FIELD_NIGHT, FIELD_FOG];

export function getLevel(id: string): LevelDef {
  const lvl = LEVELS.find((l) => l.id === id);
  if (!lvl) throw new Error(T.error.level(id));
  return lvl;
}

export const DEFAULT_LEVEL_ID = "tutorial";
