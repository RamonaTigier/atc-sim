import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { PrivateAirport } from "../src/data/private-airports";
import type { AirportDef, LevelDef } from "../src/sim/types";
import { readPrivateAirports } from "./private-airports";
import { privateContent, repositoryFiles } from "./public-check";
import { PUBLIC_AIRPORTS } from "./public-airports";

let count = 0;
async function test(name: string, run: () => void | Promise<void>) { await run(); count++; console.log(`✓ ${name}`); }

/** An invented private airport: Schwarze Heide under another name. It only ever exists in a temporary folder. */
const field = JSON.parse(readFileSync(new URL("../src/data/airports/edld.json", import.meta.url), "utf8")) as AirportDef;
const airport: AirportDef = { ...field, id: "zz9z", icao: "ZZ9Z", name: "Probeplatz" }, light = (callsign: string, kind: "arr" | "dep", atMin: number, where: string) => ({ callsign, airline: callsign, typeId: "SEP", kind, atMin, ...(kind === "dep" ? { standId: where } : { entryFix: where }) });
const content: PrivateAirport["content"] = {
  info: { de: "Nur zum Testen", en: "For testing only" }, climate: [30, 1],
  traffic: { noUltralights: true, stands: ["P1", "P2", "P3", "P4", "P5", "W1"], runways: { 26: { main: "DINSLAKEN", side: "BOTTROP", straightIn: "GLADBECK", final: "F26" }, "08": { main: "GLADBECK", side: "BOTTROP", straightIn: "DINSLAKEN", final: "F08" } } },
  levels: [{ id: "zz9z-one", text: { de: { name: "Probe", description: "Zwei Flüge" }, en: { name: "Trial", description: "Two flights" } }, startClockMin: 600, durationMin: 30, runwayId: "26", wind: { dirDeg: 260, speedKt: 6 }, maxAircraft: 4, targetMovements: 2,
    flights: [light("D-EXQA", "dep", 0, "P1"), light("D-EXQB", "arr", 2, "DINSLAKEN")] }],
};
const folder = mkdtempSync(join(tmpdir(), "final-vector-")), spiel = join(folder, "spiel"), put = (file: string, value: unknown) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value)); };
const place = (own: unknown = airport, more: unknown = content) => { put(join(spiel, "zz9z/airport.json"), own); put(join(spiel, "zz9z/content.json"), more); };

try {
  await test("Ohne Ordner gibt es keine privaten Plätze, das Spiel braucht ihn nicht", () => { assert.deepEqual(readPrivateAirports(spiel), []); mkdirSync(spiel); assert.deepEqual(readPrivateAirports(spiel), []); });

  await test("Private Plätze brauchen Lizenzdatei, Quelle, Texte in beiden Sprachen und gültige Angaben", () => {
    place(); assert.throws(() => readPrivateAirports(spiel), /LICENSE\.md fehlt/); put(join(spiel, "LICENSE.md"), "ODbL"); assert.equal(readPrivateAirports(spiel)[0]!.airport.name, "Probeplatz");
    const refuse = (own: unknown, more: unknown, reason: RegExp) => { place(own, more); assert.throws(() => readPrivateAirports(spiel), reason); };
    refuse({ ...airport, source: undefined }, content, /Quellenangabe/); refuse({ ...airport, source: { ...airport.source, licenseUrl: "" } }, content, /Quellenangabe/); refuse({ ...airport, id: "zz8z" }, content, /müssen gleich sein/); refuse("{", content, /kein gültiges JSON/);
    refuse(airport, { ...content, info: { de: "x" } }, /Deutsch und Englisch/); refuse(airport, { ...content, traffic: { ...content.traffic, stands: ["P99"] } }, /P99/); refuse(airport, { ...content, traffic: { ...content.traffic, runways: { 12: {} } } }, /Piste 12/);
    refuse(airport, { ...content, levels: [{ ...content.levels[0], id: "morning" }] }, /zz9z-/); refuse(airport, { ...content, levels: [{ ...content.levels[0], text: { de: { name: "x", description: "" } } }] }, /Name und Beschreibung/); refuse(airport, { ...content, levels: [content.levels[0], content.levels[0]] }, /einmalig/);
    put(join(spiel, "edle/airport.json"), field); put(join(spiel, "edle/content.json"), content); place(); assert.throws(() => readPrivateAirports(spiel), /öffentlich/); rmSync(join(spiel, "edle"), { recursive: true });
  });

  await test("Ein privater Platz ist wie jeder andere spielbar: Auswahl, Schicht, Zufallsschichten, beide Sprachen", async () => {
    globalThis.__PRIVATE_AIRPORTS__ = readPrivateAirports(spiel);
    const { AIRPORTS, REAL_AIRPORTS, getAirport } = await import("../src/data/airports"), { LEVELS } = await import("../src/data/levels"), { setLanguage } = await import("../src/i18n"), { createSeedShift, DEFAULT_SCENARIO, runwayFor } = await import("../src/sim/scenario"), { World } = await import("../src/sim/world"), { botTick } = await import("../src/sim/bot"), { privateInfo } = await import("../src/data/private-airports");
    const id = "zz9z" as keyof typeof AIRPORTS; assert.equal(getAirport("zz9z").name, "Probeplatz"); assert.equal(REAL_AIRPORTS.at(-1), "zz9z"); assert.equal(DEFAULT_SCENARIO.airport, "k1t7"); assert.equal(runwayFor(id, 260, 8), "26");
    const level = LEVELS.find((item) => item.id === "zz9z-one")!; setLanguage("en"); assert.deepEqual([level.name, level.description, privateInfo("zz9z")], ["Trial", "Two flights", "For testing only"]); setLanguage("de"); assert.deepEqual([level.name, privateInfo("zz9z"), privateInfo("edld")], ["Probe", "Nur zum Testen", undefined]);
    const play = (shift: LevelDef) => { const world = new World(shift, { mode: "standard", safetyMode: "guarded" }); for (let i = 0; world.status === "running" && i < 60_000; i++) { world.step(); if (i % 20 === 0) botTick(world); } return world; };
    const world = play(level); assert.equal(world.score.landings + world.score.takeoffs, 2); assert.equal(world.score.violations, 0);
    for (let seed = 0; seed < 5; seed++) { const shift = createSeedShift(id, seed), done = play(shift); assert(shift.flights.every((flight) => flight.typeId !== "UL")); assert.equal(done.score.landings + done.score.takeoffs, shift.flights.length, `Seed ${seed}`); }
  });

  const root = fileURLToPath(new URL("../..", import.meta.url));
  await test("Im Repository liegt nichts Privates, und jeder Platz darin ist freigegeben", async () => {
    const files = repositoryFiles(root); assert(files.includes("LICENSE") && files.length > 150); assert.deepEqual(privateContent(root, files), []);
    assert.match(readFileSync(join(root, "atc-sim/package.json"), "utf8"), /"accept": "npm run public:check &&/); assert.match(readFileSync(join(root, "atc-sim/package.json"), "utf8"), /"build": "npm run public:check &&/); assert.match(readFileSync(join(root, ".githooks/pre-commit"), "utf8"), /public-check\.ts/);
  });

  await test("Die Prüfung findet private Plätze, Profile, Rohdaten und Schlüssel, auch umbenannt", () => {
    const repo = join(folder, "repo"), find = (file: string, value: unknown) => { put(join(repo, file), value); return privateContent(repo, [file], spiel).length; };
    for (const [file, value] of [["atc-sim/src/data/airports/eddl.json", "{}"], ["atc-sim/src/data/other.json", airport], ["docs/karte.json", { ...airport, id: "eddk" }], ["x.json", content], ["atc-sim/src/content/a.ts", 'export const A = { airportId: "eddl" };'], ["docs/ZZ9Z-Plan.png", "x"],
      ["atc-sim/scripts/airports/edle.profile.json", "{}"], ["a/edle.rules.json", "{}"], ["edle/profil.json", "{}"], ["b/osm.geojson", "{}"], ["edle/openaip.json", "{}"], ["spiel/LICENSE.md", "x"], ["werkzeuge/scripts/a.ts", "x"], ["save-keys.json", "{}"], ["save-keys.json.part", "{}"], ["c/openaip-key.txt", "x"]] as const) assert.equal(find(file, value), 1, file);
    for (const id of PUBLIC_AIRPORTS) assert.equal(find(`atc-sim/src/data/airports/${id}.json`, { ...airport, id }), 0, id);
    for (const [file, value] of [["atc-sim/src/content/b.ts", 'airportId: "edlv"'], ["atc-sim/save-keys.example.json", "{}"], ["atc-sim/package.json", { name: "x" }], ["docs/kaputt.json", "{"]] as const) assert.equal(find(file, value), 0, file);
  });
} finally { rmSync(folder, { recursive: true, force: true }); }
console.log(`\nPrivate Plätze: ${count} Gruppen bestanden`);
