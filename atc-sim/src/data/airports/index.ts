import { KESTREL } from "./kestrel";
import { T } from "../../i18n";

/** Airport registry: to add an airport, add a file and register it here */
export const AIRPORTS = {
  kestrel: KESTREL,
};

export type AirportId = keyof typeof AIRPORTS;

export function getAirport(id: string) {
  const a = AIRPORTS[id as AirportId];
  if (!a) throw new Error(T.error.airport(id));
  return a;
}
