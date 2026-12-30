import { getAirport } from "../data/airports";
import { privateTable } from "../data/private-airports";
import { getType } from "../data/aircraft-types";
import { landingRollM, takeoffAvailableM, takeoffRollM, type Conditions, type Surface } from "./performance";
import { Rng } from "./rng";
import type { Aircraft, LevelDef, Load, RunwayDef, Turnaround } from "./types";
import { angleDiff, kt } from "./units";

/** Average passenger with bags. In small aircraft bags are light. Estimated from usual standard weights. */
const AIRLINE_PAX_KG = 95, LIGHT_PAX_KG = 85;
/** Its own random source for each flight, so that loads never change the traffic of a shift. */
function sourceFor(level: Pick<LevelDef, "id" | "seed">, purpose: string): Rng {
  let hash = 0x811c9dc5; for (const sign of `${level.seed ?? level.id}:${purpose}`) hash = Math.imul(hash ^ sign.charCodeAt(0), 0x01000193) >>> 0;
  const rng = new Rng(hash ^ hash >>> 13); rng.next(); rng.next(); return rng;
}

/** Usual temperature in the middle of the day's range, and how much a day adds and takes away. Estimated for a mild day, the game knows no seasons. */
const CLIMATE: Record<string, [mean: number, swing: number]> = { k1t7: [24, 7], edld: [15, 5], edle: [15, 5], edgs: [12, 5], edln: [15, 5], edlv: [15, 5], ...privateTable(({ content }) => content.climate ?? [15, 5]) };
/** Measured, or drawn for this shift: coolest at five in the morning, warmest at three in the afternoon. It stays the same all shift long. */
export function temperatureOf(level: LevelDef): number {
  if (level.temperatureC !== undefined) return level.temperatureC;
  const [mean, swing] = CLIMATE[level.airportId] ?? [16, 5], rng = sourceFor(level, "temperature"), hour = level.startClockMin / 60, warmth = hour >= 5 && hour <= 15 ? -Math.cos((hour - 5) / 10 * Math.PI) : Math.cos(((hour + 9) % 24) / 14 * Math.PI);
  return Math.round(mean + swing * warmth + rng.range(-6, 6) - (level.sky?.some((frame) => frame.rain > .2) ? 3 : 0));
}

/** Measured, or drawn for this shift: lower when it rains. Real weather without a reading has none. */
export function pressureOf(level: LevelDef): number | null {
  if (level.pressureHpa !== undefined) return level.pressureHpa; if (level.measuredAt !== undefined) return null;
  return Math.round(1015 + sourceFor(level, "pressure").range(-12, 12) - (level.sky?.some((frame) => frame.rain > .2) ? 9 : 0));
}

const headwind = (runway: RunwayDef, wind: { dirDeg: number; speedKt: number }) => wind.speedKt * Math.cos(angleDiff(wind.dirDeg, runway.hdg) * Math.PI / 180);
/** The least favourable weather of the shift, because a load is planned before anybody knows the moment. */
function planned(level: LevelDef, runway: RunwayDef, massKg: number): Conditions {
  const winds = [level.wind, ...(level.operations ?? []).flatMap((event) => event.kind === "weather" ? [event.wind] : [])];
  return { massKg, temperatureC: temperatureOf(level), rain: Math.max(0, ...(level.sky ?? []).map((frame) => frame.rain)), surface: surfaceOf(runway), headwindKt: Math.min(...winds.map((wind) => headwind(runway, wind))) };
}
export const surfaceOf = (runway: RunwayDef): Surface => runway.surface ?? "asphalt";

/**
 * Draws passengers, freight, mail and fuel. Nobody is ever overloaded: a crew first leaves freight behind,
 * then takes less fuel and at last fewer passengers, until weight and runway fit.
 */
export function drawLoad(level: LevelDef, flight: { callsign: string; typeId: string; kind: "arr" | "dep" }): Load | null {
  const type = getType(flight.typeId), data = type.load; if (!data) return null;
  const rng = sourceFor(level, `${flight.callsign}:load`), light = !data.mailKg && !data.landingKg, paxKg = light ? LIGHT_PAX_KG : AIRLINE_PAX_KG, runway = getAirport(level.airportId).runways.find((item) => item.id === level.runwayId)!;
  let pax = light ? rng.int(0, data.seats) : Math.round(data.seats * rng.range(.55, 1)), freightKg = data.freightKg ? Math.round(data.freightKg * rng.next() * (light && rng.next() < .6 ? 0 : 1) / 10) * 10 : 0, mailKg = data.mailKg ? Math.round(data.mailKg * rng.next() / 10) * 10 : 0;
  const [least, most] = data.fuelKg, arriving = flight.kind === "arr";
  // Whoever arrives has burnt most of it.
  let fuelKg = Math.round(arriving ? least * rng.range(.6, .9) : rng.range(least, most));
  const mass = () => data.emptyKg + pax * paxKg + freightKg + mailKg + fuelKg, lastExitM = Math.max(...runway.exits.map((exit) => exit.atM));
  // Touchdown point, the moment until the brakes bite, and the roll itself have to end before the last exit.
  const landsBefore = () => { const c = planned(level, runway, mass()); return 250 + kt(type.vappKt - c.headwindKt) * 2.3 + landingRollM(type.id, c) / (type.landingRollM ? 1.3 : 1); };
  const fits = () => mass() <= (arriving ? data.landingKg ?? data.maxKg : data.maxKg) && (!type.takeoffRollM || (arriving
    ? landsBefore() <= lastExitM : takeoffRollM(type.id, planned(level, runway, mass())) <= takeoffAvailableM(runway)));
  while (!fits()) {
    if (freightKg > 0) freightKg = Math.max(0, freightKg - (light ? 10 : 200)); else if (mailKg > 0) mailKg = Math.max(0, mailKg - 100);
    else if (fuelKg > least * (arriving ? .6 : 1)) fuelKg = Math.max(Math.ceil(least * (arriving ? .6 : 1)), fuelKg - (light ? 5 : 200)); else if (pax > 0) pax--; else break;
  }
  return { pax, seats: data.seats, paxKg: pax * paxKg, freightKg, mailKg, fuelKg, massKg: mass() };
}
/** CGO is everything in the hold that is not baggage, PLD everything that pays. */
export const cargoKg = (load: Load): number => load.freightKg + load.mailKg;
export const payloadKg = (load: Load): number => load.paxKg + cargoKg(load);

/** Seconds that boarding takes longer than planned, and how long getting off takes */
const PACES = { quick: { share: .5, late: [0, 0], off: [70, 95] }, normal: { share: .82, late: [50, 100], off: [105, 135] }, slow: { share: 1, late: [130, 220], off: [170, 230] } } as const;
/** Boarding and unloading of one flight. Lessons go by the book. In small aircraft it is quicker. */
export function drawTurnaround(level: LevelDef, flight: { callsign: string; typeId: string }): Turnaround {
  if (level.lesson || level.flights.find((item) => item.callsign === flight.callsign)?.promptBoarding) return { pace: "quick", boardSec: 0, offSec: 120 };
  const rng = sourceFor(level, `${flight.callsign}:turnaround`), draw = rng.next(), pace = draw < PACES.quick.share ? "quick" : draw < PACES.normal.share ? "normal" : "slow", scale = getType(flight.typeId).light ? .6 : 1;
  return { pace, boardSec: Math.round(rng.range(...PACES[pace].late as [number, number]) * scale), offSec: Math.round(rng.range(...PACES[pace].off as [number, number]) * scale) };
}
/** Planned time at the stand after an arrival. Whoever waits longer for the stand is excused. */
export const PLANNED_OFF_SEC = 120;
/** A flight that boarded late and still takes off no later than this after its original time earns extra points. */
export const ON_TIME_SEC = 180, ON_TIME_POINTS = 10;

/** Passengers are seated before the last bag is stowed, and leave before the hold is empty. */
const SEATED_BY = .85;
/** What is in the aircraft right now: it fills up while boarding and empties at the stand after an arrival. */
export function onBoard(ac: Pick<Aircraft, "kind" | "phase" | "scored"> & Partial<Pick<Aircraft, "turnaround">> & { load: Load }, time: number): Load {
  const { load, turnaround } = ac, done = turnaround ? Math.min(1, Math.max(0, (time - turnaround.startedAt) / Math.max(1, turnaround.endsAt - turnaround.startedAt))) : 0;
  const people = Math.min(1, done / SEATED_BY), [paxShare, cargoShare] = turnaround ? turnaround.stage === "boarding" ? [people, done] : [1 - people, 1 - done] : ac.kind === "arr" && ac.phase === "parked" && ac.scored.landed ? [0, 0] : [1, 1];
  const pax = turnaround?.stage === "unloading" ? Math.ceil(load.pax * paxShare) : Math.floor(load.pax * paxShare);
  return { ...load, pax, paxKg: load.pax ? Math.round(load.paxKg * pax / load.pax) : 0, freightKg: Math.round(load.freightKg * cargoShare), mailKg: Math.round(load.mailKg * cargoShare) };
}
