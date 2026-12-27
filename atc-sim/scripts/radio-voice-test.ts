import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GAME } from "../src/about";
import { LEVELS } from "../src/data/levels";
import { setLanguage, type Language } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import type { RadioLine } from "../src/sim/types";
import { World } from "../src/sim/world";
import { MAX_WAITING, MAX_WAIT_MS, RadioQueue, callFrom, callsignHash, speechRate, spokenText, type Call } from "../src/ui/speech";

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

test("Tempo bleibt verständlich, Stimmen bleiben je Crew gleich und verteilen sich", () => {
  for (const speed of [1, 2, 4]) for (const seconds of [2, 7, null]) { const rate = speechRate(call({ text: "x".repeat(70), seconds }), speed); assert(rate >= 1 && rate <= 1.5); }
  assert.equal(callsignHash("AUR102"), callsignHash("AUR102"));
  assert(new Set(["AUR101", "AUR102", "VLT210", "NRD305", "SKY118", "KST220"].map((cs) => callsignHash(cs) % 3)).size > 1);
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
  assert(readFileSync(new URL("../../CHANGELOG.md", import.meta.url), "utf8").includes(`## ${GAME.version} `), "Eintrag im CHANGELOG fehlt");
});

test("Lizenz nennt den ursprünglichen Autor unverändert und CAMASS", () => {
  const license = readFileSync(new URL("../../LICENSE", import.meta.url), "utf8");
  assert(license.includes("Copyright (c) 2026 starlake4G")); assert(license.includes("CAMASS"));
  assert(license.includes("The above copyright notice and this permission notice shall be included"));
});

console.log(`\nFunk- und Versionstests bestanden: ${passed}`);
