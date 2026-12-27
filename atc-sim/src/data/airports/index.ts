import type { AirportDef, AirportSize, ControlMode, LevelDef } from "../../sim/types";
import { T } from "../../i18n";
import kestrel from "./kestrel.json";
import edld from "./edld.json";

/**
 * Airport registry: to add an airport, add a JSON file and register it here.
 * JSON carries no types, so buildAirport() checks the content when a shift starts.
 */
export const AIRPORTS = {
  kestrel: kestrel as AirportDef,
  /** Contains OpenStreetMap data, see LICENSE.md in this folder. */
  edld: edld as unknown as AirportDef,
};

export type AirportId = keyof typeof AIRPORTS;

export function getAirport(id: string): AirportDef {
  const a = AIRPORTS[id as AirportId];
  if (!a) throw new Error(T.error.airport(id));
  return a;
}

/** Where pilots taxi on their own there is nothing to choose between. */
export function modeChoice(level: LevelDef, chosen: ControlMode): ControlMode {
  return getAirport(level.airportId).radio?.service === "info" ? "standard" : chosen;
}

/** The radio setup chosen in the menu. Lessons and airfields without control always keep their own. */
export function radioChoice(level: LevelDef, chosen: AirportSize | undefined): AirportSize | undefined {
  return level.lesson || getAirport(level.airportId).radio?.service === "info" ? undefined : chosen;
}
