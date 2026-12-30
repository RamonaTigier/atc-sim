import type { AirportDef, AirportSize, ControlMode, LevelDef } from "../../sim/types";
import { T } from "../../i18n";
import { PRIVATE_AIRPORTS } from "../private-airports";
import kestrel from "./kestrel.json";
import edgs from "./edgs.json";
import edle from "./edle.json";
import edld from "./edld.json";
import edln from "./edln.json";
import edlv from "./edlv.json";
import k1t7 from "./k1t7.json";

/**
 * Airport registry: to add a public airport, add a JSON file and register it here and in scripts/public-airports.ts.
 * Private airports come from outside the repository and register themselves below.
 * JSON carries no types, so buildAirport() checks the content when a shift starts.
 */
export const AIRPORTS = {
  kestrel: kestrel as AirportDef,
  /** These contain OpenStreetMap data, see LICENSE.md in this folder. */
  edlv: edlv as unknown as AirportDef,
  edln: edln as unknown as AirportDef,
  edgs: edgs as unknown as AirportDef,
  edle: edle as unknown as AirportDef,
  edld: edld as unknown as AirportDef,
  k1t7: k1t7 as unknown as AirportDef,
};

/** Private airports use the same type, their ids are only known when the game runs. */
export type AirportId = keyof typeof AIRPORTS;
/** The invented airport of the original game. Its shifts, lessons and seeds have a menu entry of their own. */
export const CLASSIC: AirportId = "kestrel";
/** Real airports, offered in the open sector. The first one is the default. */
export const REAL_AIRPORTS: AirportId[] = (Object.keys(AIRPORTS) as AirportId[]).filter((id) => id !== CLASSIC).reverse();
for (const { airport } of PRIVATE_AIRPORTS) { (AIRPORTS as Record<string, AirportDef>)[airport.id] = airport; REAL_AIRPORTS.push(airport.id as AirportId); }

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
