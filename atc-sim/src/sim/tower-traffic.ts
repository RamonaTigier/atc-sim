import type { AirportId } from "../data/airports";
import { getAirport } from "../data/airports";
import { getType } from "../data/aircraft-types";
import { AIRLINES } from "./challenge";
import { registrar } from "./registrations";
import type { Rng } from "./rng";
import type { FlightPlanDef } from "./types";
import { kt } from "./units";
import { dist } from "./vec";

/**
 * Real airports with a tower: airliners and small aircraft share one runway. Approach control is run by somebody else,
 * so what matters is when each flight reaches the runway. Every arrival gets a slot there, and enters early enough to meet it.
 */
export interface TowerTraffic {
  /** Stands for small aircraft and for airliners */
  small: readonly string[]; big: readonly string[];
  airliners: readonly string[];
  /** More time between landings than usual, where aircraft stay on the runway for long */
  pace?: number;
  /** Share of airliners among all flights */
  share: number;
  /** Entry point and the point on final, per runway */
  runways: Record<string, { small: readonly (readonly [entry: string, final: string])[]; big: readonly (readonly [entry: string, final: string])[] }>;
}
export const TOWERS: Partial<Record<AirportId, TowerTraffic>> = {
  edln: { small: ["P1", "P2", "P3", "P4", "P5", "P6"], big: ["R1", "R2", "R3"], airliners: ["AT72"], share: .22,
    runways: { 31: { small: [["NEUSS", "F31"], ["GREVENBROICH", "F31"]], big: [["DORMAGEN", "I31"]] }, 13: { small: [["NETTETAL", "F13"], ["KEMPEN", "F13"]], big: [["VENLO", "I13"]] } } },
  edlv: { small: ["G1", "G2", "G3", "G4"], big: ["1", "2", "3", "7", "8", "9"], airliners: ["B738", "B738", "A320", "A21N", "AT72"], share: .6, pace: 1.3,
    runways: { 27: { small: [["SONSBECK", "F27"], ["XANTEN", "F27"], ["GELDERN", "F27"]], big: [["WESEL", "I27"], ["MOERS", "I27"]] }, "09": { small: [["BOXMEER", "F09"], ["OVERLOON", "F09"]], big: [["UDEN", "I09"], ["GEMERT", "I09"]] } } },
};

/** Minutes from the entry point to the threshold, without other traffic. The legs match the speeds approach control asks for. */
export function flightMin(airport: AirportId, runwayId: string, typeId: string, [entry, final]: readonly [string, string], headwindKt = 0): number {
  const { fixes, runways } = getAirport(airport), at = (name: string) => fixes.find((fix) => fix.name === name)!.pos, { threshold } = runways.find((item) => item.id === runwayId)!, type = getType(typeId);
  const outside = dist(at(entry), at(final)), inside = dist(at(final), threshold), light = type.light, legs: [upToM: number, kt: number][] = light ? [[2200, type.vappKt], [Infinity, light.cruiseKt]] : [[5000, type.vappKt], [9000, 160], [15_000, 180], [Infinity, 220]];
  let seconds = outside / kt(light?.cruiseKt ?? 230), from = 0;
  for (const [upTo, speed] of legs) { const leg = Math.max(0, Math.min(upTo, inside) - from); seconds += leg / kt(Math.max(30, speed - headwindKt)); from = Math.max(from, Math.min(upTo, inside)); }
  return seconds / 60;
}

export function towerTraffic(airport: AirportId, runwayId: string, rng: Rng, { arrivals, departures, gapMin, headwindKt, firstSlotMin = 0 }: { arrivals: number; departures: number; gapMin: number; headwindKt: number; firstSlotMin?: number }): FlightPlanDef[] {
  const field = TOWERS[airport]!, pace = field.pace ?? 1, ways = field.runways[runwayId]!, register = registrar(rng, getAirport(airport).country === "US" ? "US" : "DE"), flights: FlightPlanDef[] = [], shuffle = <Value,>(list: readonly Value[]): Value[] => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.min(i, rng.int(0, i)); [out[i], out[j]] = [out[j]!, out[i]!]; } return out; };
  const big = (count: number, limit: number) => { const wanted = Math.max(1, Math.min(limit, Math.round(count * field.share))); return new Set(shuffle(Array.from({ length: count }, (_, i) => i)).slice(0, wanted)); };
  const start = rng.int(100, 780); let number = 0;
  const add = (airliner: boolean, plan: Omit<FlightPlanDef, "callsign" | "airline" | "typeId"> & { typeId: string }) => {
    const airline = rng.pick(AIRLINES), callsign = airliner ? `${airline.prefix}${start + number++}` : register(getType(plan.typeId)); flights.push({ callsign, airline: airliner ? airline.name : callsign, ...plan });
  };
  const rounded = (minutes: number) => Math.max(0, Math.round(minutes * 20) / 20), smallType = () => rng.pick(["SEP", "SEPL", "SEP", "MEP", "UL"]);
  // Slots at the runway. The first one leaves the slowest way enough time.
  const heavyArrivals = big(arrivals, 6), heavyDepartures = big(departures, field.big.length), stands = { small: shuffle(field.small), big: shuffle(field.big) };
  // A small aircraft rolls a long way if the first exit is far off, and an airliner catches up behind it. Behind an airliner the air has to settle.
  const exitM = Math.min(...getAirport(airport).runways.find((item) => item.id === runwayId)!.exits.map((exit) => exit.atM).filter((atM) => atM > 550)), rollMin = Math.max(0, exitM - 600) / kt(30) / 60;
  const room = (before: boolean, airliner: boolean) => before ? airliner ? 0 : .4 : rollMin + (airliner ? .6 : 0);
  let slot = 0, previous = false;
  const planned = Array.from({ length: arrivals }, (_, i) => {
    const airliner = heavyArrivals.has(i), typeId = airliner ? rng.pick(field.airliners) : smallType(), way = rng.pick(airliner ? ways.big : ways.small), before = flightMin(airport, runwayId, typeId, way, headwindKt);
    slot += i ? gapMin * pace + room(previous, airliner) + rng.range(-.12, .12) : 0; previous = airliner; return { airliner, typeId, way, before, slot };
  });
  const first = Math.max(firstSlotMin, ...planned.map(({ before, slot }) => before - slot));
  for (const { airliner, typeId, way, before, slot } of planned) add(airliner, { typeId, kind: "arr", atMin: rounded(first + slot - before), entryFix: way[0], arrivalRoute: [way[1]], ...(airliner && { initialAltFt: typeId === "AT72" ? 5000 : 6000, initialSpeedKt: typeId === "AT72" ? 220 : 250 }) });
  // From request to the holding point takes a few minutes, so departures reach the runway between two landings.
  for (let i = 0; i < departures; i++) {
    const airliner = heavyDepartures.has(i), standId = (airliner ? stands.big : stands.small).shift(); if (!standId) continue;
    add(airliner, { typeId: airliner ? rng.pick(field.airliners) : smallType(), kind: "dep", standId, atMin: rounded(i ? i * gapMin * pace * arrivals / departures + rng.range(-.3, .3) : .1) });
  }
  return flights;
}
