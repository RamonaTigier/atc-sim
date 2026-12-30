import { language, type Language } from "../i18n";
import type { AirportDef, LevelDef, OperationDef } from "../sim/types";

/** Traffic of an airfield: stands that never block each other, and where flights come from per runway */
export interface FieldTraffic { stands: readonly string[]; /** Microlights only by arrangement: they stay out of generated traffic */ noUltralights?: boolean; runways: Record<string, { main: string; side: string; straightIn: string; final: string }> }
type Both<Value> = Record<Language, Value>;
type PrivateLevel = Omit<LevelDef, "name" | "description" | "airportId" | "operations"> & { text: Both<{ name: string; description: string }>; operations?: (Omit<OperationDef, "name"> & { text: Both<string> })[] };
/** Everything the game needs to know about an airport apart from its map. Plain data, read from content.json. */
export interface PrivateContent { info: Both<string>; climate?: [mean: number, swing: number]; traffic: FieldTraffic; levels: PrivateLevel[] }
export interface PrivateAirport { airport: AirportDef; content: PrivateContent }

declare global { var __PRIVATE_AIRPORTS__: PrivateAirport[] | undefined; }
/**
 * Airports outside this repository. Vite puts them in when the folder atc-sim-json/spiel exists (scripts/private-airports.ts),
 * a build from the repository alone has none. Tests without a browser see only public airports.
 */
export const PRIVATE_AIRPORTS: readonly PrivateAirport[] = globalThis.__PRIVATE_AIRPORTS__ ?? [];

/** One entry per private airport, for tables that are keyed by airport */
export const privateTable = <Value>(value: (item: PrivateAirport) => Value): Record<string, Value> => Object.fromEntries(PRIVATE_AIRPORTS.map((item) => [item.airport.id, value(item)]));
export const privateInfo = (id: string): string | undefined => PRIVATE_AIRPORTS.find((item) => item.airport.id === id)?.content.info[language()];

/** Texts are getters, so that switching the language works as for every other shift. */
export const PRIVATE_LEVELS: LevelDef[] = PRIVATE_AIRPORTS.flatMap(({ airport, content }) => content.levels.map(({ text, operations, ...level }): LevelDef => ({
  ...level, airportId: airport.id, get name() { return text[language()].name; }, get description() { return text[language()].description; },
  ...(operations && { operations: operations.map(({ text: names, ...event }) => ({ ...event, get name() { return names[language()]; } }) as OperationDef) }),
})));
