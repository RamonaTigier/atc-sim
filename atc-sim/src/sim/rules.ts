import { getType } from "../data/aircraft-types";
import { T } from "../i18n";
import type { AirportDef, AirportRulesDef, ClockRange, LevelDef } from "./types";
import { ft } from "./units";
import { type Vec2 } from "./vec";

/**
 * House rules of an airfield: opening hours, prior permission, noise abatement, night approaches.
 * All times are local. Without an entry in the airport data nothing is restricted.
 */

/** From here on it is dark, for the picture as well as for the rules */
export const NIGHT = { fromMin: 20 * 60, toMin: 5.5 * 60 };
const DAY = 24 * 60;

const minutes = (text: string): number => { const [h, m] = text.split(":").map(Number); return h! * 60 + m!; };
export const ofDay = (clockMin: number): number => (clockMin % DAY + DAY) % DAY;
export const isNight = (clockMin: number): boolean => ofDay(clockMin) >= NIGHT.fromMin || ofDay(clockMin) < NIGHT.toMin;
const within = (clockMin: number, ranges: ClockRange[] = []): boolean => ranges.some(([from, to]) => ofDay(clockMin) >= minutes(from) && ofDay(clockMin) < minutes(to));

export type FieldStatus = "open" | "ppr" | "closed";
export function fieldStatus(rules: AirportRulesDef | undefined, clockMin: number): FieldStatus {
  if (!rules?.hours || within(clockMin, [rules.hours.regular])) return "open";
  return within(clockMin, rules.hours.ppr) ? "ppr" : "closed";
}

/** Nobody is on the radio at this time. */
export const isUnattended = (airport: AirportDef, clockMin: number): boolean => within(clockMin, airport.rules?.unattended);

/** Small aircraft keep this far below controlled airspace. */
const BELOW_FT = 50;
/** Metres of height per metre of distance: gentle enough for everybody to be down in time */
const EDGE_SLOPE = .05;
/** Highest altitude (m) a small aircraft may use here. Further out the limit rises gradually. */
export function ceilingM(airport: AirportDef, pos: Vec2): number {
  const space = airport.rules?.airspace; return space ? ft(space.floorFt - BELOW_FT) + Math.max(0, Math.hypot(pos.x, pos.y) - space.radiusM) * EDGE_SLOPE : Infinity;
}

/** Night approaches are possible unless the airport says otherwise. */
export const nightApproach = (airport: AirportDef): boolean => airport.rules?.nightApproach !== false;

/** Does an arrival have to be decided on at all, or is the field simply open? */
export const landingNeedsRuling = (airport: AirportDef, clockMin: number): boolean => fieldStatus(airport.rules, clockMin) !== "open" || isNight(clockMin) && !nightApproach(airport);

export function mayLand(airport: AirportDef, clockMin: number, registered: boolean): boolean {
  if (isNight(clockMin) && !nightApproach(airport)) return false;
  const status = fieldStatus(airport.rules, clockMin); return status === "open" || status === "ppr" && registered;
}

export function mayTrain(airport: AirportDef, clockMin: number, plane: { quiet: boolean; massKg: number }): boolean {
  const rules = airport.rules?.trainingCircuits; if (!rules) return true;
  return !within(clockMin, rules.banned) && (plane.quiet || !within(clockMin, rules.quietOnly)) && (rules.belowKg === undefined || plane.massKg < rules.belowKg);
}

const list = (ranges: ClockRange[] = []): string => ranges.map(([from, to]) => `${from}–${to}`).join(", ");
/** The rule as text, for the player to decide with. It never says which answer is right. */
export function landingRule(airport: AirportDef, level: LevelDef): string {
  const { rules } = airport, out: string[] = [];
  if (rules?.hours) out.push(T.rules.hours(list([rules.hours.regular])), T.rules.registered(level.ppr?.join(", ") ?? ""));
  if (!nightApproach(airport)) out.push(T.rules.noNight);
  if (rules?.unattended?.length) out.push(T.rules.unattended(list(rules.unattended)));
  return out.join(" ");
}
export function trainingRule(airport: AirportDef): string {
  const rules = airport.rules?.trainingCircuits; if (!rules) return T.rules.trainingFree;
  return [T.rules.banned(list(rules.banned)), rules.quietOnly?.length ? T.rules.quietOnly(list(rules.quietOnly)) : "", rules.belowKg ? T.rules.belowKg(rules.belowKg) : ""].filter(Boolean).join(" ");
}

export function checkRules(airport: AirportDef): void {
  const { rules } = airport; if (!rules) return;
  for (const [from, to] of [...rules.hours ? [rules.hours.regular, ...rules.hours.ppr] : [], ...rules.trainingCircuits?.banned ?? [], ...rules.trainingCircuits?.quietOnly ?? [], ...rules.unattended ?? []])
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(from) || !/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(to) || minutes(from) >= minutes(to)) throw new Error(T.error.clockRange(airport.icao, `${from}–${to}`));
}

/** Flights the airport does not accept at all. Such a shift is a mistake in the data, so it never starts. */
export function checkFlights(airport: AirportDef, level: LevelDef): void {
  const runway = airport.runways.find((item) => item.id === level.runwayId);
  for (const flight of level.flights) {
    const { shape, takeoffRollM = 0 } = getType(flight.typeId);
    if (airport.rules?.jets === "ambulance" && (shape === "narrow" || shape === "wide") && !flight.ambulance) throw new Error(T.error.jet(flight.callsign, airport.icao));
    if (flight.kind === "dep" && runway?.toraM !== undefined && takeoffRollM > runway.toraM) throw new Error(T.error.tora(flight.callsign, runway.id, runway.toraM));
  }
}
