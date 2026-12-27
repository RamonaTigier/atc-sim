import type { AirportDef } from "../../sim/types";
import { T } from "../../i18n";
import kestrel from "./kestrel.json";

/**
 * Airport registry: to add an airport, add a JSON file and register it here.
 * JSON carries no types, so buildAirport() checks the content when a shift starts.
 */
export const AIRPORTS = {
  kestrel: kestrel as AirportDef,
};

export type AirportId = keyof typeof AIRPORTS;

export function getAirport(id: string): AirportDef {
  const a = AIRPORTS[id as AirportId];
  if (!a) throw new Error(T.error.airport(id));
  return a;
}
