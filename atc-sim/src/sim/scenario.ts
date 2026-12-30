import { AIRPORTS, CLASSIC, REAL_AIRPORTS, getAirport, type AirportId } from "../data/airports";
import { privateTable, type FieldTraffic } from "../data/private-airports";
import { T } from "../i18n";
import { AIRLINES, ARRIVAL_ENTRIES, CHALLENGE_ID, CHALLENGE_VERSION, challengeSeedHash, createChallenge, normalizeChallengeSeed } from "./challenge";
import { hasLiveSight, isLiveCode, packLive, unpackLive, type LiveWeather } from "./live-weather";
import { getType } from "../data/aircraft-types";
import { windRestriction } from "./operations";
import { registrar } from "./registrations";
import { Rng } from "./rng";
import { fieldStatus, isUnattended } from "./rules";
import { TOWERS, towerTraffic } from "./tower-traffic";
import { CLEAR_M, REDUCED_M } from "./sky";
import type { FlightPlanDef, LevelDef, SkyFrame } from "./types";

/**
 * Shifts the player puts together: airport, time of day, traffic, wind and visibility. Every mix
 * offered here can be played to the end; combinations no airport could handle are not offered.
 */
export const SCENARIO_ID = "own-scenario";
/** Change this when the generator changes: saved shifts and best results belong to one set of rules. */
export const SCENARIO_VERSION = 2;

export const TRAFFIC = ["low", "normal", "high"] as const;
export type Traffic = typeof TRAFFIC[number];
export const SIGHTS = ["clear", "haze", "rain", "clearing", "fog"] as const;
export type Sight = typeof SIGHTS[number];
/** Directions the wind comes from, and strengths in knots */
export const WIND_DIRECTIONS = [0, 45, 90, 135, 180, 225, 270, 315] as const;
export const WIND_SPEEDS = [3, 8, 14, 20] as const;
export const HALF_HOUR = 30;
/** Longest shift. An airfield has to be open until the end. */
const DURATION_MIN = 60;

export interface ScenarioConfig { airport: AirportId; startClockMin: number; traffic: Traffic; windDirDeg: number; windKt: number; sight: Sight; variant: number; /** A real measurement. It replaces wind and visibility, which then hold the nearest steps. */ live?: LiveWeather }
export const DEFAULT_SCENARIO: ScenarioConfig = { airport: REAL_AIRPORTS[0]!, startClockMin: 9 * 60, traffic: "normal", windDirDeg: 270, windKt: 8, sight: "clear", variant: 1 };

/** Types that have to cope with the wind. Light aircraft bear less of it. */
const TYPES: Record<AirportId, readonly string[]> = { kestrel: ["AT72", "A320", "B77W"], edld: ["UL", "SEP", "MEP"], k1t7: ["UL", "SEP", "MEP"], edle: ["UL", "SEP", "MEP"], edgs: ["SEP", "MEP"], edln: ["UL", "SEP", "AT72"], edlv: ["UL", "SEP", "B738", "A21N"],
  ...privateTable(({ content }) => content.traffic.noUltralights ? ["SEP", "MEP"] : ["UL", "SEP", "MEP"]) };
/** Runways with complete arrival and taxi routes */
const RUNWAYS: Record<AirportId, readonly string[]> = { kestrel: ["27"], edld: ["26", "08"], k1t7: ["31", "13"], edle: ["24", "06"], edgs: ["31", "13"], edln: ["31", "13"], edlv: ["27", "09"], ...privateTable(({ content }) => Object.keys(content.traffic.runways)) };
/** Traffic of the airfields */
const FIELDS: Partial<Record<AirportId, FieldTraffic>> = {
  // W2 stays empty, because its only way out leads past W1.
  edld: { stands: ["P1", "P2", "P3", "P4", "P5", "W1"],
    runways: { 26: { main: "DINSLAKEN", side: "BOTTROP", straightIn: "GLADBECK", final: "F26" }, "08": { main: "GLADBECK", side: "BOTTROP", straightIn: "DINSLAKEN", final: "F08" } } },
  edle: { stands: ["P1", "P2", "P4", "P6", "P7", "P8"],
    runways: { 24: { main: "NORDOST", side: "OBERHAUSEN", straightIn: "STEELE", final: "F24" }, "06": { main: "OBERHAUSEN", side: "NORDOST", straightIn: "WEST", final: "F06" } } },
  edgs: { noUltralights: true, stands: ["P1", "P2", "P3", "P5", "P7", "P9"],
    runways: { 31: { main: "RENNEROD", side: "MARIENBERG", straightIn: "DRIEDORF", final: "F31" }, 13: { main: "DAADEN", side: "MARIENBERG", straightIn: "NEUNKIRCHEN", final: "F13" } } },
  k1t7: { stands: ["W1", "W2", "W3", "W4", "W5", "W6"],
    runways: { 13: { main: "CANYON", side: "WIMBERLEY", straightIn: "SISTERDALE", final: "F13" }, 31: { main: "BLANCO", side: "WIMBERLEY", straightIn: "BRACKEN", final: "F31" } } },
  ...privateTable(({ content }) => content.traffic),
};

/** The runway most into the wind that every type may use, or nothing if there is none. */
export function runwayFor(airport: AirportId, dirDeg: number, speedKt: number, gustKt?: number): string | undefined {
  const runways = RUNWAYS[airport].map((id) => getAirport(airport).runways.find((runway) => runway.id === id)!), head = (hdg: number) => Math.cos((dirDeg - hdg) * Math.PI / 180);
  return runways.filter((runway) => TYPES[airport].every((type) => !windRestriction({ dirDeg, speedKt, gustKt }, runway.hdg, type))).sort((a, b) => head(b.hdg) - head(a.hdg))[0]?.id;
}
/** Small aircraft fly by sight, so fog that never lifts would leave nothing to do. */
export const sightPossible = (airport: AirportId, sight: Sight): boolean => airport === CLASSIC || sight !== "fog";
export function timePossible(airport: AirportId, clockMin: number): boolean {
  const { rules } = getAirport(airport); if (isUnattended(getAirport(airport), clockMin)) return false;
  return fieldStatus(rules, clockMin) !== "closed" && fieldStatus(rules, clockMin + DURATION_MIN) !== "closed";
}
export const startTimes = (airport: AirportId): number[] => Array.from({ length: 48 }, (_, i) => i * HALF_HOUR).filter((clock) => timePossible(airport, clock));

/** Why nobody could fly in this weather, or nothing */
export function liveProblem(airport: AirportId, live: LiveWeather): "wind" | "sight" | undefined {
  return !runwayFor(airport, live.dirDeg, live.windKt, live.gustKt) ? "wind" : !hasLiveSight(getAirport(airport), live) ? "sight" : undefined;
}
/** The steps closest to a measurement. They space the traffic and are where the player continues by hand. */
function stepsOf(live: LiveWeather): Pick<ScenarioConfig, "windDirDeg" | "windKt" | "sight"> {
  return { windDirDeg: Math.round(live.dirDeg / 45) % 8 * 45, windKt: [...WIND_SPEEDS].sort((a, b) => Math.abs(a - live.windKt) - Math.abs(b - live.windKt))[0]!, sight: live.visibilityM < REDUCED_M ? "haze" : live.rain > 0 ? "rain" : "clear" };
}

/** Nearest playable mix, for example after changing the airport. */
export function playable(config: ScenarioConfig): ScenarioConfig {
  const { airport, windDirDeg, live } = config, speeds = [...WIND_SPEEDS].filter((speed) => runwayFor(airport, windDirDeg, speed)), times = startTimes(airport);
  const startClockMin = [...times].sort((a, b) => Math.abs(a - config.startClockMin) - Math.abs(b - config.startClockMin))[0]!;
  if (live && !liveProblem(airport, live)) return { ...config, ...stepsOf(live), startClockMin };
  const { live: _live, ...own } = config;
  return { ...own, sight: sightPossible(airport, config.sight) ? config.sight : "clearing", windKt: speeds.filter((speed) => speed <= config.windKt).at(-1) ?? speeds[0]!, startClockMin };
}

/** Short code that holds the whole mix. It stays below the 40 characters a seed may have. Example: "EDLD-0930-N-225-08-CLEAR-0001". Real weather has its own wind and an L with the rest of the measurement: "EDLD-0930-N-230-10-L2K9QZ1MCH-0001". */
export const scenarioCode = (c: ScenarioConfig): string => [c.airport, `${String(Math.floor(c.startClockMin / 60)).padStart(2, "0")}${String(c.startClockMin % 60).padStart(2, "0")}`, c.traffic[0], String(c.live?.dirDeg ?? c.windDirDeg).padStart(3, "0"), String(c.live?.windKt ?? c.windKt).padStart(2, "0"), c.live ? packLive(c.live) : c.sight, String(c.variant).padStart(4, "0")].join("-").toUpperCase();
export function parseScenario(code: string | null | undefined): ScenarioConfig | null {
  const parts = (code ?? "").trim().toLowerCase().split("-"); if (parts.length !== 7) return null;
  const [airport, clock, traffic, dir, speed, sight, variant] = parts as [string, string, string, string, string, string, string];
  const config = { airport: airport as AirportId, startClockMin: Number(clock.slice(0, 2)) * 60 + Number(clock.slice(2)), traffic: TRAFFIC.find((item) => item[0] === traffic)!, windDirDeg: Number(dir), windKt: Number(speed), sight: sight as Sight, variant: Number(variant) };
  if (isLiveCode(sight)) {
    const live = Object.hasOwn(AIRPORTS, airport) && config.traffic && /^\d{4}$/.test(variant) && startTimes(config.airport).includes(config.startClockMin) ? unpackLive(sight, config.windDirDeg, config.windKt) : null;
    return live && !liveProblem(config.airport, live) ? playable({ ...config, live }) : null;
  }
  return Object.hasOwn(AIRPORTS, airport) && config.traffic && SIGHTS.includes(config.sight) && WIND_DIRECTIONS.includes(config.windDirDeg as 0) && WIND_SPEEDS.includes(config.windKt as 3)
    && /^\d{4}$/.test(variant) && startTimes(config.airport).includes(config.startClockMin) && sightPossible(config.airport, config.sight) && runwayFor(config.airport, config.windDirDeg, config.windKt) ? config : null;
}

function skyOf(sight: Sight, rng: Rng): SkyFrame[] {
  if (sight === "clear") return [];
  if (sight === "haze") return [{ atMin: 0, visibilityM: rng.int(34, 46) * 100, rain: 0 }];
  if (sight === "rain") return [{ atMin: 0, visibilityM: rng.int(52, 60) * 100, rain: rng.int(6, 9) / 10 }, { atMin: rng.int(15, 20), visibilityM: 5200, rain: .9 }, { atMin: 30, visibilityM: 8000, rain: .4 }];
  if (sight === "fog") return [{ atMin: 0, visibilityM: rng.int(8, 11) * 100, rain: 0 }];
  const lifts = rng.int(9, 13); return [{ atMin: 0, visibilityM: 800, rain: 0 }, { atMin: lifts, visibilityM: 1000, rain: 0 }, { atMin: lifts + 4, visibilityM: 4000, rain: 0 }, { atMin: lifts + 10, visibilityM: 9000, rain: 0 }];
}
function shuffled<T>(rng: Rng, values: readonly T[]): T[] {
  const out = [...values]; for (let i = out.length - 1; i > 0; i--) { const j = Math.min(i, rng.int(0, i)); [out[i], out[j]] = [out[j]!, out[i]!]; } return out;
}
/** Whole seconds in steps of three keep the schedule readable and exact. */
const minute = (rng: Rng, base: number, jitterSec: number): number => Math.max(0, Math.round((base * 60 + rng.range(-jitterSec, jitterSec)) / 3) * 3 / 60);

/** Departure times that fit between arrivals 2.7 minutes apart, taken from the seed challenge. Other traffic stretches them. */
const DEPARTURES = [0, 2.2, 5.6, 9.5, 13, 17.8], DEPARTURES_GAP = 2.7;

/** Airliners at Kestrel. Low visibility needs more room between them. */
function airliners(config: ScenarioConfig, rng: Rng): FlightPlanDef[] {
  const [arrivals, departures, gap] = { low: [3, 3, 4.6], normal: [5, 5, 3.3], high: [6, 6, 2.85] }[config.traffic] as [number, number, number];
  // Without a good headwind everybody lands faster and rolls longer, so the gaps have to grow.
  const calm = config.windKt * Math.cos((config.windDirDeg - 270) * Math.PI / 180) < 5 ? config.traffic === "high" ? 1.4 : 1.18 : 1;
  const step = gap * calm * (config.sight === "fog" || config.sight === "clearing" ? 1.5 : config.sight === "haze" ? 1.4 : config.sight === "rain" ? 1.05 : 1), medium = ["A320", "B738", "A21N", "E190"], start = rng.int(100, 780);
  const entries = [...shuffled(rng, ARRIVAL_ENTRIES), ...shuffled(rng, ARRIVAL_ENTRIES), ...shuffled(rng, ARRIVAL_ENTRIES)], stands = shuffled(rng, ["S1", "S2", "S3", "S4", "S5", "S6"]);
  const identity = (i: number) => { const airline = rng.pick(AIRLINES); return { callsign: `${airline.prefix}${start + i}`, airline: airline.name }; }, flights: FlightPlanDef[] = [];
  // Turboprops need a kilometre of visibility, and a slow one in front of a jet would force a go-around: it comes last.
  const slowLast = config.sight !== "fog" && config.sight !== "clearing", heavy = config.traffic === "low" ? -1 : rng.int(1, 2);
  for (let i = 0; i < arrivals; i++) {
    const entry = entries[i]!, typeId = i === arrivals - 1 && slowLast ? "AT72" : i === heavy ? "B77W" : rng.pick(medium), slow = typeId === "AT72";
    flights.push({ ...identity(i * 2), kind: "arr", typeId, atMin: minute(rng, .4 + i * step, 9), entryFix: entry.id, arrivalRoute: [...entry.route], initialAltFt: slow ? 6000 : entry.altitudeFt, initialSpeedKt: slow ? 220 : 250 });
  }
  for (let i = 0; i < departures; i++) {
    const standId = stands[i]!, big = standId === "S1" || standId === "S4";
    flights.push({ ...identity(i * 2 + 1), kind: "dep", typeId: rng.pick([...medium, "AT72", ...(big ? ["B77W"] : [])]), standId, atMin: i ? minute(rng, DEPARTURES[i]! * step / DEPARTURES_GAP, 10) : 0 });
  }
  return flights;
}

/** Small aircraft at an airfield: circuits from both sides, twins straight in. */
function smallAircraft(config: ScenarioConfig, runwayId: string, rng: Rng): FlightPlanDef[] {
  const [arrivals, departures, gap] = { low: [4, 3, 4], normal: [6, 5, 2.9], high: [8, 6, 2.2] }[config.traffic] as [number, number, number];
  const step = gap * (config.sight === "haze" || config.sight === "clearing" ? 1.2 : 1), { stands: all, runways, noUltralights } = FIELDS[config.airport]!, light = noUltralights ? ["SEP", "SEPL"] : ["SEP", "SEPL", "UL"], from = runways[runwayId]!, stands = shuffled(rng, all), flights: FlightPlanDef[] = [];
  const registration = registrar(rng, getAirport(config.airport).country === "US" ? "US" : "DE");
  const add = (kind: "arr" | "dep", typeId: string, atMin: number, where: Partial<FlightPlanDef>) => { const callsign = registration(getType(typeId)); flights.push({ callsign, airline: callsign, typeId, kind, atMin, ...where }); };
  const twin = config.traffic === "low" ? -1 : rng.int(2, arrivals - 2);
  for (let i = 0; i < arrivals; i++) {
    const atMin = minute(rng, i * step, 8);
    if (i === twin) add("arr", "MEP", atMin, { entryFix: from.straightIn, arrivalRoute: [from.final] });
    else { const typeId = rng.pick(light); add("arr", typeId, atMin, { entryFix: typeId === "UL" || rng.next() < .3 ? from.side : from.main }); }
  }
  for (let i = 0; i < departures; i++) add("dep", i === 2 ? "MEP" : rng.pick(light), i ? minute(rng, i * step * 1.1 + .8, 10) : .5, { standId: stands[i]! });
  return flights;
}

/** Airliners and small aircraft at a real airport with a tower. While fog lifts, nobody arrives before the small ones can see the runway. */
function atTower(config: ScenarioConfig, runwayId: string, rng: Rng): FlightPlanDef[] {
  const [arrivals, departures, gap] = { low: [4, 3, 4.6], normal: [6, 5, 3.6], high: [7, 6, 3] }[config.traffic] as [number, number, number], runway = getAirport(config.airport).runways.find((item) => item.id === runwayId)!;
  const headwindKt = Math.max(0, (config.live?.windKt ?? config.windKt) * Math.cos(((config.live?.dirDeg ?? config.windDirDeg) - runway.hdg) * Math.PI / 180));
  return towerTraffic(config.airport, runwayId, rng, { arrivals, departures, headwindKt, firstSlotMin: config.sight === "clearing" ? 18 : 0, gapMin: gap * (config.sight === "clearing" ? 1.15 : config.sight === "haze" ? 1.3 : config.sight === "rain" ? 1.1 : 1) });
}

/** The same mix with the same variant always yields the same shift. */
export function createScenario(wanted: ScenarioConfig): LevelDef & { seed: string } {
  const config = playable(wanted), seed = scenarioCode(config);
  return { ...compose(config, new Rng(challengeSeedHash(`S${SCENARIO_VERSION}:${seed}`))), seed, id: SCENARIO_ID, get name() { return T.scenario.name; }, get description() { return T.scenario.description(getAirport(config.airport).name); } };
}

/** Change this when the seeds of the airfields should give other shifts. */
export const FIELD_SEED_VERSION = 2;
export const seedLevelId = (airport: AirportId): string => airport === CLASSIC ? CHALLENGE_ID : `seed-${airport}`;
/** Airport of a seed shift, or nothing if the id belongs to another kind of shift */
export const seedAirport = (id: string): AirportId | undefined => (Object.keys(AIRPORTS) as AirportId[]).find((airport) => seedLevelId(airport) === id);
export const seedVersion = (id: string): number => id === CHALLENGE_ID ? CHALLENGE_VERSION : FIELD_SEED_VERSION;

/**
 * Seed mode of an airport. Everybody with the same seed gets the same weather and traffic, always eleven
 * flights in daylight and regular hours, so that results can be compared.
 */
export function createSeedShift(airport: AirportId, value: string | number | null | undefined): LevelDef & { seed: string } {
  if (airport === CLASSIC) return createChallenge(value);
  const seed = normalizeChallengeSeed(value), rng = new Rng(challengeSeedHash(`${airport}-F${FIELD_SEED_VERSION}:${seed}`)), { rules } = getAirport(airport);
  const times = startTimes(airport).filter((clock) => clock >= 8 * 60 && clock <= 17 * 60 && fieldStatus(rules, clock) !== "ppr" && fieldStatus(rules, clock + DURATION_MIN) !== "ppr");
  const winds = WIND_DIRECTIONS.flatMap((windDirDeg) => WIND_SPEEDS.filter((windKt) => windKt < 20 && runwayFor(airport, windDirDeg, windKt)).map((windKt) => ({ windDirDeg, windKt }))), kind = rng.next();
  const config: ScenarioConfig = { airport, startClockMin: rng.pick(times), traffic: "normal", ...rng.pick(winds), sight: kind < .55 ? "clear" : kind < .8 ? "haze" : "rain", variant: 1 };
  return { ...compose(config, rng), seed, id: seedLevelId(airport), get name() { return T.level.fieldSeed.name; }, get description() { return T.level.fieldSeed.description(getAirport(airport).name); } };
}

function compose(config: ScenarioConfig, rng: Rng): Omit<LevelDef, "id" | "name" | "description"> {
  const { live } = config, runwayId = live ? runwayFor(config.airport, live.dirDeg, live.windKt, live.gustKt)! : runwayFor(config.airport, config.windDirDeg, config.windKt)!;
  const flights = (config.airport === CLASSIC ? airliners(config, rng) : TOWERS[config.airport] ? atTower(config, runwayId, rng) : smallAircraft(config, runwayId, rng)).sort((a, b) => a.atMin - b.atMin || a.callsign.localeCompare(b.callsign)), { rules } = getAirport(config.airport);
  // Outside regular hours most guests have registered. The others have to be turned away, so they do not count towards the goal.
  const outside = flights.filter((flight) => flight.kind === "arr" && fieldStatus(rules, config.startClockMin + flight.atMin) === "ppr" || flight.kind === "arr" && fieldStatus(rules, config.startClockMin + flight.atMin + 10) === "ppr");
  const uninvited = outside.filter((_, i) => i % 4 === 2), ppr = outside.filter((flight) => !uninvited.includes(flight)).map((flight) => flight.callsign), sky = live ? live.visibilityM < CLEAR_M || live.rain ? [{ atMin: 0, visibilityM: live.visibilityM, rain: live.rain }] : [] : skyOf(config.sight, rng);
  return {
    airportId: config.airport, startClockMin: config.startClockMin, durationMin: DURATION_MIN + (TOWERS[config.airport] && config.sight === "clearing" ? 10 : 0), typicalMin: Math.round(flights.at(-1)!.atMin + 13), runwayId,
    wind: live ? { dirDeg: live.dirDeg, speedKt: live.windKt, ...(live.gustKt && { gustKt: live.gustKt }) } : { dirDeg: config.windDirDeg, speedKt: config.windKt }, ...(live && { clouds: live.clouds, measuredAt: live.measuredAt, ...(live.temperatureC !== undefined && { temperatureC: live.temperatureC }), ...(live.pressureHpa !== undefined && { pressureHpa: live.pressureHpa }) }), maxAircraft: 12, targetMovements: Math.max(1, Math.floor((flights.length - uninvited.length) * .9)),
    ...(sky.length && { sky }), ...(ppr.length && { ppr }), flights,
  };
}
