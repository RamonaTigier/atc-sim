import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { GAME } from "../src/about";
import { LEVELS } from "../src/data/levels";
import { setLanguage, type Language } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import type { RadioLine } from "../src/sim/types";
import { World } from "../src/sim/world";
import { MAX_WAITING, MAX_WAIT_MS, RadioQueue, callFrom, speechRate, spokenText, type Call } from "../src/ui/speech";
import { ambienceFor, doppler, engineFor, engineSound, pickLoudest } from "../src/ui/soundscape-model";
import { clearOldStorage } from "../src/ui/storage";
import { VoiceCast, languageVoices, shortName, type VoiceInfo } from "../src/ui/voices";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
let nextId = 1;
const call = (over: Partial<Call> = {}): Call => ({ id: nextId++, callsign: "AUR102", speaker: "controller", report: false, urgent: false, text: "Text", seconds: 4, ...over });
const line = (over: Partial<RadioLine>): RadioLine => ({ id: nextId++, t: 10, seat: "TWR", callsign: "AUR102", text: "Am Rollhalt", tone: "cmd", ...over });

test("Aussprache deutsch: Rufzeichen, Piste, Frequenz, Rollweg und Höhe", () => {
  assert.equal(spokenText("AUR102, Piste 27, Landung frei"), "Aurora eins null zwo, Piste zwo sieben, Landung frei");
  assert.equal(spokenText("VLT210, Rufen Sie Turm 118.1"), "Victor Lima Tango zwo eins null, Rufen Sie Turm eins eins acht Komma eins");
  assert.equal(spokenText("Steigen Sie auf 3000 Fuß"), "Steigen Sie auf 3000 Fuß");
  assert.equal(spokenText("Geschwindigkeit 180 Knoten"), "Geschwindigkeit eins acht null Knoten");
  assert.equal(spokenText("Rollen Sie über A zur Position S3"), "Rollen Sie über Alpha zur Position Sierra drei");
  assert.equal(spokenText("Verlassen Sie die Piste über A4"), "Verlassen Sie die Piste über Alpha vier");
  assert.equal(spokenText("Direkt KAVLA, ILS"), "Direkt Kavla, ILS");
});

test("Aussprache englisch", () => {
  setLanguage("en");
  assert.equal(spokenText("SKY319, fly heading 090"), "Skyline three one niner, fly heading zero niner zero");
  assert.equal(spokenText("contact Ground 121.7"), "contact Ground one two one decimal seven");
  assert.equal(spokenText("descend to 2000 feet"), "descend to 2000 feet");
});

test("Sprecher: Lotse, Rückmeldung, Meldung der Crew, Systemzeile", () => {
  const controller = callFrom(line({ text: "Piste 27, Start frei", channel: "TWR", endsAt: 14 }))!;
  assert.deepEqual([controller.speaker, controller.report, controller.seconds], ["controller", false, 4]);
  const readback = callFrom(line({ seat: "PILOT", text: "Start frei, AUR102", channel: "TWR", endsAt: 14 }))!;
  assert.deepEqual([readback.speaker, readback.report, readback.text], ["crew", false, "Start frei, Aurora eins null zwo"]);
  const report = callFrom(line({}))!;
  assert.deepEqual([report.speaker, report.report, report.text], ["crew", true, "Aurora eins null zwo, Am Rollhalt"]);
  assert.equal(callFrom(line({ seat: "SYS" })), null);
});

test("Warteschlange: Reihenfolge, Vorrang und Verfall", () => {
  const queue = new RadioQueue(), first = call(), reply = call({ speaker: "crew" }), urgent = call({ callsign: "SKY1", urgent: true });
  queue.add(first, 0); queue.add(reply, 0); queue.add(urgent, 0);
  assert.equal(queue.next(1), urgent); assert.equal(queue.next(1), first); assert.equal(queue.next(1), reply); assert.equal(queue.next(1), undefined);
  queue.add(first, 0); queue.add(urgent, 0);
  assert.equal(queue.next(MAX_WAIT_MS + 1), urgent); assert.equal(queue.next(MAX_WAIT_MS + 1), undefined);
  queue.add(first, 0); queue.delay(60_000);
  assert.equal(queue.next(60_001), first, "In der Pause darf nichts verfallen");
});

test("Warteschlange: kein Stau, und keine Rückmeldung ohne die Anweisung davor", () => {
  const queue = new RadioQueue();
  for (let i = 0; i < 30; i++) queue.add(call({ callsign: `SKY${i}` }), 0);
  assert.equal(queue.size, MAX_WAITING);
  queue.add(call({ callsign: "SKY0", speaker: "crew" }), 0);
  assert.equal(queue.size, MAX_WAITING);
  const heard: string[] = []; for (let next = queue.next(1); next; next = queue.next(1)) heard.push(next.callsign);
  assert.deepEqual(heard, ["SKY26", "SKY27", "SKY28", "SKY29"]);
  queue.add(call({ speaker: "crew" }), 0, 4); assert.equal(queue.size, 0);
  queue.add(call({ speaker: "crew", urgent: true }), 0, 4); assert.equal(queue.size, 1);
});

test("Tempo bleibt verständlich", () => {
  for (const speed of [1, 2, 4]) for (const seconds of [2, 7, null]) { const rate = speechRate(call({ text: "x".repeat(70), seconds }), speed); assert(rate >= 1 && rate <= 1.5); }
});

const voice = (name: string, lang = "de-DE", localService = true): VoiceInfo => ({ name, lang, localService, voiceURI: `${name}|${lang}` });
test("Stimmenliste: Sprache, Heimatregion zuerst, Doppelgänger zuletzt, online abschaltbar", () => {
  const all = [voice("Microsoft Ingrid Online (Natural) - German (Austria)", "de-AT", false), voice("Microsoft Katja - German (Germany)"), voice("Microsoft Katja Online (Natural) - German (Germany)", "de-DE", false), voice("Microsoft Stefan - German (Germany)"), voice("Microsoft Zira - English (United States)", "en-US")];
  assert.deepEqual(all.map(shortName), ["Ingrid", "Katja", "Katja", "Stefan", "Zira"]);
  assert.deepEqual(languageVoices(all, "de", true).map((item) => `${shortName(item)}${item.localService ? "" : "*"}`), ["Katja*", "Stefan", "Ingrid*", "Katja"]);
  assert.deepEqual(languageVoices(all, "de", false).map(shortName), ["Katja", "Stefan"]);
  assert.deepEqual(languageVoices(all, "en", true).map(shortName), ["Zira"]);
});

test("Besetzung: jedes Flugzeug eigene Stimme, nie die des Lotsen, gleich nach dem Laden", () => {
  const voices = ["A", "B", "C", "D", "E"], cast = new VoiceCast(), active = ["F1", "F2", "F3", "F4"];
  const roles = active.map((callsign) => cast.roleFor(callsign, active, voices, "C"));
  assert.equal(new Set(roles.map((role) => role.uri)).size, 4); assert(roles.every((role) => role.uri !== "C" && role.pitch === 1));
  assert.deepEqual(active.map((callsign) => cast.roleFor(callsign, active, voices, "C")), roles);
  const loaded = new VoiceCast(); loaded.restore(JSON.parse(JSON.stringify(cast.export())));
  assert.deepEqual(["F4", "F2", "F1", "F3"].map((callsign) => loaded.roleFor(callsign, active, voices, "C")), [roles[3], roles[1], roles[0], roles[2]]);
  // F2 has left: only its voice is free for the next aircraft.
  assert.deepEqual(cast.roleFor("F5", ["F1", "F3", "F4", "F5"], voices, "C"), { uri: roles[1]!.uri, pitch: 1 });
  // The player now takes the voice of F1, so F1 needs another one and nobody else changes.
  const moved = cast.roleFor("F1", ["F1", "F3", "F4"], voices, roles[0]!.uri); assert.equal(moved.uri, "C");
  assert.deepEqual(cast.roleFor("F3", ["F1", "F3", "F4"], voices, roles[0]!.uri), roles[2]);
});

test("Besetzung bei zu wenigen Stimmen: geteilte Stimmen unterscheiden sich in der Tonlage", () => {
  const cast = new VoiceCast(), active = ["F1", "F2", "F3", "F4"];
  const roles = active.map((callsign) => cast.roleFor(callsign, active, ["A", "B", "C"], "A"));
  assert.equal(new Set(roles.map((role) => `${role.uri}${role.pitch}`)).size, 4); assert(roles.every((role) => role.uri !== "A"));
  const single = new VoiceCast(); assert.notEqual(single.roleFor("F1", active, ["A"], "A").pitch, 1);
  single.restore({ F9: { uri: 3 }, F8: null }); assert.deepEqual(single.export(), {});
});

for (const count of [6, 14]) test(`Ganze Schichten mit ${count} Stimmen: gleichzeitige Flugzeuge teilen keine Stimme, solange genug da sind`, () => {
  const voices = Array.from({ length: count }, (_, i) => `V${i}`);
  for (const level of LEVELS) {
    const world = new World(level, { mode: "standard", safetyMode: "guarded" }), cast = new VoiceCast(), first = new Map<string, string>(); let seen = 0, crowded = false;
    for (let i = 0; world.status === "running" && i < 40_000; i++) {
      world.step(); if (i % 20 === 0) botTick(world);
      for (const item of world.radio) if (item.id > seen) {
        seen = item.id; if (callFrom(item)?.speaker !== "crew") continue;
        const active = world.aircraftList().map((ac) => ac.callsign), role = cast.roleFor(item.callsign, active, voices, "V0");
        assert.notEqual(role.uri, "V0"); assert.equal(first.get(item.callsign) ?? role.uri, role.uri); first.set(item.callsign, role.uri);
        const heard = active.filter((callsign) => first.has(callsign)), used = new Set(heard.map((callsign) => first.get(callsign)));
        // Once voices had to be shared, those crews keep them.
        crowded ||= heard.length > count - 1;
        if (!crowded) assert.equal(used.size, heard.length, `${level.id}: ${heard}`);
      }
    }
    if (count > 10) assert(!crowded, level.id);
  }
});

test("Speicherdaten unter dem alten Namen werden entfernt, alles andere bleibt", () => {
  const data = new Map([["kestrel.saves.v1", "alt"], ["final-vector.quality", "high"], ["fremd", "bleibt"]]);
  clearOldStorage({ get length() { return data.size; }, key: (i: number) => [...data.keys()][i] ?? null, removeItem: (key: string) => void data.delete(key) } as Storage);
  assert.deepEqual([...data.keys()], ["final-vector.quality", "fremd"]);
});

test("Triebwerke: Schub folgt der Phase, Entfernung macht leiser und dumpfer", () => {
  const engine = (phase: Parameters<typeof engineFor>[0]["phase"], over = {}) => engineFor({ phase, altAglM: 0, gs: 0, vs: 0, sinceTouchdown: null, ...over }).thrust;
  assert.equal(engine("parked"), 0);
  assert(engine("pushback") < engine("taxi_out", { gs: 8 }) && engine("taxi_out", { gs: 8 }) < engine("approach", { altAglM: 400 }) && engine("approach", { altAglM: 400 }) < engine("departure", { altAglM: 900, vs: 9 }) && engine("departure", { altAglM: 900, vs: 9 }) < engine("takeoff"));
  assert(engine("approach", { altAglM: 5 }) < engine("approach", { altAglM: 400 }));
  assert.equal(engineFor({ phase: "landing", altAglM: 0, gs: 60, vs: 0, sinceTouchdown: 3 }).reverse, true);
  assert.equal(engineFor({ phase: "landing", altAglM: 0, gs: 15, vs: 0, sinceTouchdown: 20 }).reverse, false);
  for (const shape of ["narrow", "wide", "turboprop"] as const) {
    const near = engineSound(shape, 1, 0, 100, 0, 0), far = engineSound(shape, 1, 0, 3000, 0, 0);
    assert(near.level > far.level * 4 && near.cutoffHz > far.cutoffHz * 5);
    const off = engineSound(shape, 0, 0, 100, 0, 0); assert.equal(off.rumble + off.roar + off.whine + off.prop, 0);
  }
  assert(engineSound("turboprop", .5, 0, 100, 0, 0).prop > 0 && engineSound("narrow", .5, 0, 100, 0, 0).prop === 0);
  assert(engineSound("wide", .5, 0, 100, 0, 0).whineHz < engineSound("narrow", .5, 0, 100, 0, 0).whineHz);
  assert(doppler(80) > 1.2 && doppler(-80) < .85); assert.equal(doppler(5000), 1);
});

test("Umgebung: unten lebendig, oben Wind, nachts Grillen statt Vögel, Fahrtwind beim Mitfliegen", () => {
  const at = (cameraHeightM: number, over = {}) => ambienceFor({ cameraHeightM, apronDistanceM: 300, windKt: 10, period: "day", airflowMs: 0, rain: 0, ...over });
  const low = at(30), tower = at(560), high = at(3000);
  for (const key of ["birds", "grass", "apron"] as const) assert(low[key] > tower[key] && tower[key] > high[key], key);
  assert(high.birds < .02 && high.apron < .05); assert(low.wind < tower.wind && tower.wind < high.wind); assert(low.windHz < high.windHz);
  assert.equal(at(30, { period: "night" }).birds, 0); assert(at(30, { period: "night" }).crickets > 0); assert.equal(low.crickets, 0);
  assert(at(30, { windKt: 25 }).wind > low.wind * 1.5); assert.equal(low.airflow, 0); assert(at(1500, { airflowMs: 120 }).airflow > .3);
  assert.equal(low.rain, 0); assert(at(30, { rain: .8 }).rain > .5 && at(30, { rain: .8 }).birds < .05 && at(3000, { rain: .8 }).rain === 0);
  assert(at(30, { apronDistanceM: 3000 }).apron < low.apron / 3);
});

test("Nur die lautesten Flugzeuge klingen, ohne ständigen Wechsel", () => {
  const loudness = new Map([["a", .5], ["b", .1], ["c", .11], ["d", .0001]]);
  assert.deepEqual(pickLoudest(loudness, new Set(), 2), ["a", "c"]); assert.deepEqual(pickLoudest(loudness, new Set(["b"]), 2), ["a", "b"]);
  assert(!pickLoudest(loudness, new Set(), 9).includes("d"));
});

for (const language of ["de", "en"] as Language[]) test(`Ganze Schichten (${language}): Jeder Funkspruch ist sprechbar, Abbrüche sind dringend`, () => {
  setLanguage(language);
  const heard = new Map<number, Call>(); let urgent = 0;
  for (const level of LEVELS) {
    const world = new World(level, { mode: "standard", safetyMode: "guarded" });
    let seen = 0, cancelled = false; heard.clear();
    for (let i = 0; world.status === "running" && i < 40_000; i++) {
      world.step(); if (i % 20 === 0) botTick(world);
      const landing = world.aircraftList().find((ac) => ac.landCleared && !ac.pendingClearance && ac.phase === "approach");
      if (!cancelled && landing) cancelled = world.issue(landing.id, { kind: "cancelLanding" }).ok;
      for (const item of world.radio) if (item.id > seen) { seen = item.id; const next = callFrom(item); if (next) heard.set(item.id, next); }
    }
    assert(heard.size > 3, level.id);
    for (const { text, urgent: flag } of heard.values()) {
      assert(!/undefined|[()]|[A-Z]{4,}|[A-Z]\d/.test(text), text);
      assert(!/\d/.test(text.replace(/\d+ (Fuß|feet)/, "")), text);
      if (flag) urgent++;
    }
  }
  assert(urgent >= 2);
});

test("Version hat das Format Major.Minor.Patch und stimmt in package-lock.json überein", () => {
  assert.match(GAME.version, /^\d+\.\d+\.\d+$/);
  const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8"));
  assert.equal(lock.version, GAME.version); assert.equal(lock.packages[""].version, GAME.version);
  const changes = readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8").split(/\r?\n/); assert(changes.includes(`## ${GAME.version}`), "Eintrag im CHANGELOG fehlt");
  assert(!changes.some((line) => /\b20\d\d-\d\d-\d\d\b|\b\d\d\.\d\d\.20\d\d\b/.test(line)), "Der CHANGELOG nennt keine Datumsangaben");
});

test("Lizenz nennt den ursprünglichen Autor unverändert und CAMASS", () => {
  const license = readFileSync(new URL("../../LICENSE", import.meta.url), "utf8");
  assert(license.includes("Copyright (c) 2026 starlake4G")); assert(license.includes("CAMASS"));
  assert(license.includes("The above copyright notice and this permission notice shall be included"));
});

test("Eigene Inhalte sind von der MIT-Lizenz getrennt, jede Datei steht in der Liste", () => {
  const folder = new URL("../src/content/", import.meta.url), list = readFileSync(new URL("LICENSE.md", folder), "utf8"), license = readFileSync(new URL("../../LICENSE", import.meta.url), "utf8");
  assert.match(license, /Own content \(not covered by the MIT License above\)/); assert.match(license, /atc-sim\/src\/content\//); assert.match(list, /Alle Rechte vorbehalten/);
  for (const file of readdirSync(folder)) if (file !== "LICENSE.md") assert(list.includes(`\`${file}\``), `${file} fehlt in src/content/LICENSE.md`);
  assert(!license.slice(0, license.indexOf("-----")).includes("content"), "Der MIT-Text selbst bleibt unverändert");
});

console.log(`\nFunk- und Versionstests bestanden: ${passed}`);
