import type { FlightPlanDef, LevelDef } from "../sim/types";
import { createChallenge } from "../sim/challenge";
import { T } from "../i18n";
import { PRIVATE_LEVELS } from "./private-airports";
import { ESSEN_LEVELS } from "../content/essen-muelheim";
import { HEIDE_LEVELS } from "../content/schwarze-heide";
import { SIEGERLAND_LEVELS } from "../content/siegerland";
import { AIRPARK_LEVELS } from "../content/kestrel-airpark";
import { GLADBACH_LEVELS } from "../content/moenchengladbach";
import { NIEDERRHEIN_LEVELS } from "../content/niederrhein";

interface FlightSpec {
  callsign: string;
  airline: string;
  typeId: string;
  kind: "arr" | "dep";
  atMin: number;
  standId?: string;
  promptBoarding?: boolean;
}

const f = (spec: FlightSpec): FlightPlanDef => ({
  callsign: spec.callsign,
  airline: spec.airline,
  typeId: spec.typeId,
  kind: spec.kind,
  atMin: spec.atMin,
  standId: spec.standId,
  ...(spec.promptBoarding && { promptBoarding: true }),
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
    f({ callsign: "OPS203", airline: "Nordic Air", typeId: "B738", kind: "dep", atMin: 4, standId: "S2", promptBoarding: true }),
    f({ callsign: "OPS204", airline: "Breeze Air", typeId: "AT72", kind: "dep", atMin: 6.5, standId: "S5", promptBoarding: true }),
    f({ callsign: "OPS305", airline: "Northwind", typeId: "A320", kind: "arr", atMin: 9 }),
    f({ callsign: "OPS206", airline: "Aurora Air", typeId: "B77W", kind: "dep", atMin: 12, standId: "S1" }),
    f({ callsign: "OPS307", airline: "Breeze Air", typeId: "AT72", kind: "arr", atMin: 16 }),
    f({ callsign: "OPS208", airline: "Skyline Air", typeId: "E190", kind: "dep", atMin: 18, standId: "S3" }),
  ],
};

export const LEVELS: LevelDef[] = [TUTORIAL, GROUND_SCHOOL, MERGE, HANDOVER, MORNING_RUSH, FOG, PEAK, HEAVY, createChallenge(), OPERATIONS, ...HEIDE_LEVELS, ...ESSEN_LEVELS, ...SIEGERLAND_LEVELS, ...AIRPARK_LEVELS, ...GLADBACH_LEVELS, ...NIEDERRHEIN_LEVELS, ...PRIVATE_LEVELS];

export function getLevel(id: string): LevelDef {
  const lvl = LEVELS.find((l) => l.id === id);
  if (!lvl) throw new Error(T.error.level(id));
  return lvl;
}

export const DEFAULT_LEVEL_ID = "tutorial";
