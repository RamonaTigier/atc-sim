import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { PrivateAirport } from "../src/data/private-airports";
import { PUBLIC_AIRPORTS } from "./public-airports.ts";

/** One folder per airport with airport.json and content.json. It lies next to the repository, so no commit can contain it. FINAL_VECTOR_SPIEL names another one, for tests. */
export const PRIVATE_FOLDER = process.env.FINAL_VECTOR_SPIEL || fileURLToPath(new URL("../../../atc-sim-json/spiel", import.meta.url));

/** Reads all private airports, or none if the folder is missing. Stops at anything that would ship without a source or fail later. */
export function readPrivateAirports(folder = PRIVATE_FOLDER): PrivateAirport[] {
  if (!existsSync(folder)) return [];
  const ids = readdirSync(folder, { withFileTypes: true }).filter((item) => item.isDirectory() && existsSync(join(folder, item.name, "airport.json"))).map((item) => item.name).sort(), seen = new Set<string>();
  if (ids.length && !existsSync(join(folder, "LICENSE.md"))) throw new Error(`${folder}: LICENSE.md fehlt. Ohne Quellenangabe darf kein Build die Plätze enthalten.`);
  return ids.map((id) => {
    const fail = (reason: string): never => { throw new Error(`atc-sim-json/spiel/${id}: ${reason}`); };
    const read = <Value>(name: string): Value => { const file = join(folder, id, name); if (!existsSync(file)) fail(`${name} fehlt`); try { return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as Value; } catch { return fail(`${name} ist kein gültiges JSON`); } };
    const airport = read<PrivateAirport["airport"]>("airport.json"), content = read<PrivateAirport["content"]>("content.json");
    if (PUBLIC_AIRPORTS.includes(id)) fail("Dieser Platz ist öffentlich und gehört ins Repository");
    if (!/^[a-z0-9]{4}$/.test(id) || airport.id !== id) fail(`Ordner und „id“ (${airport.id}) müssen gleich sein, vier kleine Buchstaben oder Ziffern`);
    if (!airport.country || !airport.region) fail("„country“ und „region“ fehlen in airport.json");
    const { source } = airport; if (!source?.attribution || !source.url || !source.license || !source.licenseUrl) fail("Die Quellenangabe „source“ in airport.json fehlt oder ist unvollständig");
    const both = (value: unknown): value is { de: unknown; en: unknown } => !!value && typeof value === "object" && "de" in value && "en" in value;
    if (!both(content.info)) fail("„info“ braucht Deutsch und Englisch"); if (!content.traffic?.stands?.length || !Object.keys(content.traffic.runways ?? {}).length) fail("„traffic“ braucht Parkpositionen und Pisten");
    for (const stand of content.traffic.stands) if (!airport.stands.some((item) => item.id === stand)) fail(`Parkposition ${stand} gibt es nicht`);
    for (const runway of Object.keys(content.traffic.runways)) if (!airport.runways.some((item) => item.id === runway)) fail(`Piste ${runway} gibt es nicht`);
    for (const level of content.levels ?? fail("„levels“ fehlt")) {
      if (!level.id?.startsWith(`${id}-`) || seen.has(level.id)) fail(`Schicht „${level.id}“: Die Kennung muss mit ${id}- beginnen und einmalig sein`); seen.add(level.id);
      if (!both(level.text) || [level.text.de, level.text.en].some((text) => !text.name || !text.description)) fail(`Schicht „${level.id}“: Name und Beschreibung auf Deutsch und Englisch fehlen`);
    }
    return { airport, content };
  });
}
