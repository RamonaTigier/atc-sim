import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateRawSync } from "node:zlib";
import { getLevel } from "../src/data/levels";
import { botTick } from "../src/sim/bot";
import { saveShift } from "../src/sim/save";
import { World } from "../src/sim/world";
import { TEST_KEYS, belongsInFile, collect, decodeSave, encodeSave, fileName, gameKeys, replaceWith, summary, type KeyRing, type SaveContent } from "../src/ui/savefile";
import { loadShift } from "../src/ui/saves";
import { KEY_FILE, addKey, checkKeys, readKeys } from "./save-keys";
import { zip } from "./zip";

let passed = 0;
function test(name: string, run: () => void) { run(); passed++; console.log(`✓ ${name}`); }
/** Browser storage with a size limit */
class Store {
  data: Map<string, string>; limit: number;
  constructor(data: Record<string, string> = {}, limit = Infinity) { this.data = new Map(Object.entries(data)); this.limit = limit; }
  get length() { return this.data.size; }
  key(i: number) { return [...this.data.keys()][i] ?? null; }
  getItem(key: string) { return this.data.get(key) ?? null; }
  removeItem(key: string) { this.data.delete(key); }
  setItem(key: string, value: string) { const others = [...this.data].reduce((sum, [name, text]) => sum + (name === key ? 0 : text.length), 0); if (others + value.length > this.limit) throw new Error("QuotaExceededError"); this.data.set(key, value); }
}
const own: KeyRing = { current: 2, keys: { 1: "der-erste-schluessel", 2: "der-zweite-schluessel" } };
const full = { "final-vector.saves.v1": '{"a":{},"b":{}}', "final-vector.records.v2": '{"tutorial:standard":{"grade":"S"}}', "final-vector.language": "de", "final-vector.window.v1.radar": '{"x":1}', "final-vector.surroundings.failed": '{"edld":5}', "kestrel.records": "alt", "andere-seite": "geheim" };
const problem = (text: string, ring = TEST_KEYS) => { const result = decodeSave(text, ring); return result.ok ? null : result.problem; };

test("Alles Wichtige kommt in die Datei, Fremdes bleibt draußen", () => {
  const content = collect(new Store(full), 5); assert.deepEqual(Object.keys(content.data).sort(), ["final-vector.language", "final-vector.records.v2", "final-vector.saves.v1", "final-vector.window.v1.radar"]); assert.deepEqual(summary(content.data), { shifts: 2, records: 1 });
  assert(!belongsInFile("final-vector.surroundings.failed") && belongsInFile("final-vector.surroundings"));
});
test("Jeder Speicherschlüssel im Quelltext ist entweder in der Datei oder bewusst ausgenommen", () => {
  const files = ["App.tsx", "keys.ts", "audio.ts", "saves.ts", "session.tsx", "surroundings.ts", "savegame.tsx", "window.tsx"].map((name) => readFileSync(new URL(`../src/ui/${name}`, import.meta.url), "utf8")).join("\n") + readFileSync(new URL("../src/i18n/index.ts", import.meta.url), "utf8");
  const used = [...new Set([...files.matchAll(/["`](final-vector\.[\w.-]+)/g)].map((match) => match[1]!))], outside = ["final-vector.surroundings.failed", "final-vector.loaded-file"]; assert(used.length >= 11, used.join());
  for (const key of used) assert.equal(belongsInFile(key), !outside.includes(key), key);
});
test("Speichern und Laden ergibt dasselbe, auch mit Umlauten und großen Ständen", () => {
  const content: SaveContent = { game: "0.2.12", savedAt: 1_798_000_000_000, data: { "final-vector.records.v2": JSON.stringify({ "Übung ✈ 飛行": { grade: "S" } }), "final-vector.saves.v1": "x".repeat(3_000_000) } };
  for (const ring of [TEST_KEYS, own]) { const result = decodeSave(encodeSave(content, ring), ring); assert(result.ok); assert.deepEqual(result.content, content); }
});
test("Der Inhalt ist nicht lesbar und jede Datei sieht anders aus", () => {
  const content = collect(new Store(full), 5), a = encodeSave(content, own, "eins"), b = encodeSave(content, own, "zwei"), plain = Buffer.from((JSON.parse(a) as { data: string }).data, "base64").toString("latin1");
  assert(!/tutorial|grade|language|final-vector\.r/.test(a + plain)); assert.notEqual((JSON.parse(a) as { data: string }).data, (JSON.parse(b) as { data: string }).data); assert(!a.includes(own.keys[2]!)); assert.equal(encodeSave(content, own, "eins"), a);
});
test("Beschädigte, fremde und neuere Dateien werden erkannt", () => {
  const good = encodeSave(collect(new Store(full), 5)), file = JSON.parse(good) as Record<string, unknown>; assert.equal(problem(good), null); assert.equal(problem(`\uFEFF${good.replaceAll("\n", "\r\n")}`), null);
  for (const text of ["", "Hallo", "{}", "null", "[]", '{"type":"anderes"}', JSON.stringify({ version: 2, level: {} })]) assert.equal(problem(text), "foreign", text);
  assert.equal(problem(good.slice(0, -40)), "damaged"); const data = file.data as string;
  for (const at of [0, 40, data.length - 6]) assert.equal(problem(JSON.stringify({ ...file, data: data.slice(0, at) + (data[at] === "A" ? "B" : "A") + data.slice(at + 1) })), "damaged");
  for (const change of [{ data: "###" }, { check: "0" }, { salt: "x" }, { salt: undefined }, { data: 5 }]) assert.equal(problem(JSON.stringify({ ...file, ...change })), "damaged"); assert.equal(problem(JSON.stringify({ ...file, format: 2 })), "newer");
});
test("Schlüsselwechsel: alte Dateien gehen weiter, unbekannte Schlüssel bekommen eine eigene Meldung", () => {
  const content = collect(new Store(full), 5), old = encodeSave(content, { current: 1, keys: own.keys }); assert(decodeSave(old, own).ok); assert.equal(problem(old, { current: 2, keys: { 2: own.keys[2]! } }), "key"); assert.equal(problem(encodeSave(content), own), "key"); assert.equal(problem(encodeSave(content, own)), "key"); assert.equal(gameKeys(), TEST_KEYS);
});
test("Nur bekannte Einträge aus einer Datei landen im Browser", () => {
  const result = decodeSave(encodeSave({ game: "x", savedAt: 1, data: { "final-vector.language": "en", "boese": "1", "final-vector.quality": 5 as unknown as string } })); assert(result.ok); assert.deepEqual(result.content.data, { "final-vector.language": "en" });
});
test("Ersetzen löscht den alten Stand, bei Platzmangel bleibt alles wie vorher", () => {
  const store = new Store(full), next = { game: "x", savedAt: 1, data: { "final-vector.records.v2": "{}", "final-vector.language": "en" } }; assert(replaceWith(store, next));
  assert.deepEqual(Object.fromEntries(store.data), { "final-vector.surroundings.failed": '{"edld":5}', "kestrel.records": "alt", "andere-seite": "geheim", ...next.data });
  const tight = new Store(full, 200); assert.equal(replaceWith(tight, { ...next, data: { ...next.data, "final-vector.saves.v1": "x".repeat(500) } }), false); assert.deepEqual(new Map([...tight.data].sort()), new Map(Object.entries(full).sort()));
});
test("Eine laufende Schicht geht nach dem Umweg über die Datei genau weiter", () => {
  const world = new World(getLevel("heide-weekend"), { mode: "standard" }); for (let i = 0; i < 5000; i++) { world.step(); if (i % 20 === 0) botTick(world); }
  const save = saveShift(world, "heide-weekend", 1), result = decodeSave(encodeSave({ game: "x", savedAt: 1, data: { "final-vector.saves.v1": JSON.stringify({ k: save }) } })); assert(result.ok);
  const back = loadShift((JSON.parse(result.content.data["final-vector.saves.v1"]!) as { k: typeof save }).k); assert(back.ok); assert.equal(back.world.time, world.time); assert.deepEqual(back.world.aircraftList().map((ac) => ac.pos), world.aircraftList().map((ac) => ac.pos));
});
test("Dateiname mit Datum", () => assert.equal(fileName(new Date(2026, 11, 8, 9, 5)), "runway-vacated-2026-12-08-0905.fvsave"));

test("Dateien aus der Zeit als Final Vector bleiben lesbar: Kennung und Speicherschlüssel sind unverändert", () => {
  const text = encodeSave({ game: "0.3.12", savedAt: 1, data: { "final-vector.language": "en" } }); assert.equal((JSON.parse(text) as { type: string }).type, "final-vector-save"); assert(belongsInFile("final-vector.saves.v1") && belongsInFile("final-vector.records.v2")); assert(decodeSave(text).ok);
});

const folder = mkdtempSync(join(tmpdir(), "final-vector-"));
try {
  test("Eigene Schlüssel: erzeugen, wechseln, falsche Dateien ablehnen", () => {
    const file = join(folder, "neu", "save-keys.json"); assert.equal(readKeys(file), null); const first = addKey(file); assert.equal(first.current, 1); const second = addKey(file); assert.equal(second.current, 2); assert.equal(second.keys[1], first.keys[1]); assert.notEqual(second.keys[2], second.keys[1]); assert.deepEqual(readKeys(file), second);
    for (const bad of [null, {}, { current: 1, keys: {} }, { current: 2, keys: { 1: "lang-genug-hier" } }, { current: 0, keys: { 0: "lang-genug-hier" } }, { current: 1, keys: { 1: "kurz" } }]) assert.throws(() => checkKeys(bad), /save-keys\.json/);
    assert.throws(() => checkKeys(JSON.parse(readFileSync(new URL("../save-keys.example.json", import.meta.url), "utf8"))), /Vorlage/); writeFileSync(file, "{kaputt"); assert.throws(() => addKey(file), /JSON/); assert.equal(readFileSync(file, "utf8"), "{kaputt");
  });
  test("Die Schlüsseldatei kann nicht versehentlich ins Repository", () => {
    assert.equal(relative(fileURLToPath(new URL("../..", import.meta.url)), KEY_FILE).split(/[\\/]/).join("/"), "../atc-sim-json/save-keys.json");
    const lines = readFileSync(new URL("../../.gitignore", import.meta.url), "utf8").split(/\r?\n/); for (const entry of ["save-keys.json", "dist-itch/"]) assert(lines.includes(entry), entry);
    if (existsSync(new URL("../../.git", import.meta.url))) assert.equal(execFileSync("git", ["ls-files", "--", "save-keys.json"], { cwd: new URL("..", import.meta.url), encoding: "utf8" }).trim(), "");
  });
  test("ZIP: Aufbau, Inhalt und Namen", () => {
    const data = Buffer.from("Hallo ".repeat(500)), file = zip([{ name: "index.html", data }, { name: "assets/ü.js", data: Buffer.from("") }]); assert.equal(file.readUInt32LE(0), 0x04034b50); assert.equal(file.readUInt16LE(file.length - 12), 2);
    const nameLength = file.readUInt16LE(26), size = file.readUInt32LE(18); assert.equal(file.toString("utf8", 30, 30 + nameLength), "index.html"); assert.deepEqual(inflateRawSync(file.subarray(30 + nameLength, 30 + nameLength + size)), data); assert.equal(file.readUInt32LE(file.readUInt32LE(file.length - 6)), 0x02014b50);
    writeFileSync(join(folder, "a.zip"), file); assert.throws(() => zip([{ name: "a\\b", data }]));
  });
} finally { if (!process.env.KEEP) rmSync(folder, { recursive: true, force: true }); else console.log(folder); }
console.log(`\n${passed} Prüfungen der Spielstanddatei bestanden`);
