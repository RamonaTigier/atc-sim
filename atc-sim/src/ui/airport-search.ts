import type { AirportDef } from "../sim/types";

export interface AirportFilter { text: string; country: string; region: string }
export const NO_FILTER: AirportFilter = { text: "", country: "", region: "" };
type Listed = Pick<AirportDef, "icao" | "name" | "country" | "region">;

/** Düsseldorf is found as "düss", "duess" and "duss" alike. */
const plain = (text: string): string => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/[^\p{L}\d]+/gu, " ").trim();
const spelled = (text: string): string => plain(text.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"));

/** Airports that match every word and both choices: those whose code begins with the text first, then by name. */
export function findAirports<T extends Listed>(airports: readonly T[], { text, country, region }: AirportFilter): T[] {
  const words = plain(text).split(" ").filter(Boolean), alternative = spelled(text).split(" ").filter(Boolean), code = plain(text).replace(/ /g, "");
  const hit = (airport: T) => { const names = `${plain(`${airport.icao} ${airport.name}`)} ${spelled(airport.name)}`; return words.every((word) => names.includes(word)) || alternative.every((word) => names.includes(word)); };
  const list = airports.filter((airport) => (!country || airport.country === country) && (!region || airport.region === region) && (!words.length || hit(airport)));
  if (!code) return list;
  const first = (airport: T) => airport.icao.toLowerCase().startsWith(code) ? 0 : plain(airport.name).startsWith(plain(text)) ? 1 : 2;
  return list.map((airport, i) => ({ airport, i })).sort((a, b) => first(a.airport) - first(b.airport) || a.i - b.i).map(({ airport }) => airport);
}
/** What there is to choose from. Regions only make sense within one country. */
export const countriesOf = (airports: readonly Listed[]): string[] => [...new Set(airports.flatMap((airport) => airport.country ?? []))];
export const regionsOf = (airports: readonly Listed[], country: string): string[] => country ? [...new Set(airports.filter((airport) => airport.country === country).flatMap((airport) => airport.region ?? []))] : [];
