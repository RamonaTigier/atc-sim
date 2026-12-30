import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { readPrivateAirports } from "./private-airports";
import { privateContent, repositoryFiles } from "./public-check";
import { KEY_FILE, readKeys } from "./save-keys";
import { zip } from "./zip";

/** npm run build:itch: builds the game with the own save key and packs it as a ZIP for itch.io. */
const root = fileURLToPath(new URL("..", import.meta.url)), out = join(root, "dist-itch"), site = join(out, "site");
try {
  const keys = readKeys(); if (!keys) throw new Error(`Die eigene Schlüsseldatei fehlt: ${KEY_FILE}\nOhne sie wären die Spielstände nur mit dem öffentlichen Testschlüssel gespeichert. Anlegen: npm run save:key`);
  const repository = fileURLToPath(new URL("../..", import.meta.url)), leaks = privateContent(repository, repositoryFiles(repository)); if (leaks.length) throw new Error(`Private Dateien im Repository:\n${leaks.join("\n")}`);
  const airports = readPrivateAirports().map(({ airport }) => airport.id);
  const run = (script: string, ...args: string[]) => { if (spawnSync(process.execPath, [join(root, "node_modules", script), ...args], { cwd: root, stdio: "inherit" }).status !== 0) throw new Error("Der Build ist fehlgeschlagen, Details stehen oben"); };
  run("typescript/bin/tsc", "--noEmit"); rmSync(site, { recursive: true, force: true }); run("vite/bin/vite.js", "build", "--base=./", "--outDir", "dist-itch/site", "--emptyOutDir");
  const files = readdirSync(site, { recursive: true, withFileTypes: true }).filter((item) => item.isFile()).map((item) => join(item.parentPath, item.name)).sort();
  const entries = files.map((file) => ({ name: relative(site, file).split(sep).join("/"), data: readFileSync(file) }));
  if (!entries.some((entry) => entry.name === "index.html")) throw new Error("index.html fehlt im Build");
  if (!entries.some((entry) => entry.name.endsWith(".js") && entry.data.includes(keys.keys[keys.current]!))) throw new Error("Der Schlüssel ist nicht im Build angekommen");
  for (const name of airports.length ? ["LICENSE.md", ...airports.map((id) => `${id}.json`)] : []) if (!entries.some((entry) => entry.name === `airport-data/${name}`)) throw new Error(`airport-data/${name} fehlt im Build`);
  const { version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as { version: string }, target = join(out, `final-vector-${version}.zip`), packed = zip(entries);
  mkdirSync(out, { recursive: true }); writeFileSync(target, packed);
  console.log(`\nFertig: ${target}\n${entries.length} Dateien, ${(packed.length / 1_048_576).toFixed(1)} MB, Schlüssel ${keys.current}, private Plätze: ${airports.length ? airports.join(", ").toUpperCase() : "keine"}`);
} catch (error) { console.error(`Fehler: ${error instanceof Error ? error.message : String(error)}`); process.exitCode = 1; }
