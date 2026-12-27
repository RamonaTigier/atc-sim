import assert from "node:assert/strict";
import { LEVELS } from "../src/data/levels";
import { LANGUAGES, T, setLanguage, type Language } from "../src/i18n";
import { de } from "../src/i18n/de";
import { en } from "../src/i18n/en";
import { botTick } from "../src/sim/bot";
import { ReplayPlayer } from "../src/sim/replay";
import { World } from "../src/sim/world";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }

/** All texts with their path. The type check finds missing keys, this test finds empty or untranslated ones. */
function texts(value: unknown, path = ""): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (typeof value === "function") return [[path, String(value)]];
  return Object.entries(value as object).flatMap(([key, child]) => texts(child, path ? `${path}.${key}` : key));
}

/** Plays a shift with the bot and records state only, never text. */
function run(levelId: string, language: Language) {
  setLanguage(language);
  const world = new World(LEVELS.find((level) => level.id === levelId)!, { mode: "standard", safetyMode: "guarded" });
  const trace: string[] = [];
  for (let i = 0; world.status === "running" && i < 40_000; i++) {
    world.step();
    if (i % 20 === 0) botTick(world);
    if (i % 50 === 0) for (const ac of world.aircraftList()) trace.push(`${ac.callsign}|${ac.phase}|${ac.pos.x}|${ac.pos.y}|${ac.altM}|${ac.pendingClearance?.commitAt}`);
  }
  return { world, trace };
}

test("Beide Sprachen haben dieselben Schlüssel, keine leeren Texte und keine chinesischen Reste", () => {
  const german = texts(de), english = texts(en);
  assert.deepEqual(german.map(([path]) => path).sort(), english.map(([path]) => path).sort());
  for (const [path, text] of [...german, ...english]) {
    assert(text.trim().length > 0, `leer: ${path}`);
    assert(!/[\u3000-\u303f\u4e00-\u9fff]/.test(text), `chinesischer Text: ${path}`);
  }
});

test("Schichtnamen folgen der aktiven Sprache, auch nach dem Laden des Moduls", () => {
  for (const { id } of LANGUAGES) { setLanguage(id); assert.equal(LEVELS[0]!.name, T.level.tutorial.name); }
  assert.notEqual(de.level.tutorial.name, en.level.tutorial.name);
});

for (const levelId of ["intersection", "operating-windows", "seed-challenge"]) {
  test(`${levelId}: Ablauf ist in beiden Sprachen auf den Tick genau gleich`, () => {
    const german = run(levelId, "de"), english = run(levelId, "en");
    assert.deepEqual(english.trace, german.trace);
    assert.deepEqual(english.world.score, german.world.score);
    assert.equal(english.world.time, german.world.time);
  });
}

test("Eine deutsch gespielte Schicht läuft als englische Wiederholung identisch ab", () => {
  const { world } = run("operating-windows", "de");
  const record = world.exportReplay();
  setLanguage("en");
  const player = new ReplayPlayer(record);
  player.seek(record.endedAt);
  assert.deepEqual(player.world.score, world.score);
});

console.log(`\nSprachtests bestanden: ${passed}`);
