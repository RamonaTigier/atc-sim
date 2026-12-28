import assert from "node:assert/strict";
import { AIRPORTS, getAirport, type AirportId } from "../src/data/airports";
import { setLanguage } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import { windRestriction } from "../src/sim/operations";
import { fieldStatus } from "../src/sim/rules";
import { restoreShift, saveShift } from "../src/sim/save";
import { DEFAULT_SCENARIO, SCENARIO_ID, SIGHTS, TRAFFIC, WIND_DIRECTIONS, WIND_SPEEDS, createScenario, parseScenario, playable, runwayFor, scenarioCode, sightPossible, startTimes, type ScenarioConfig } from "../src/sim/scenario";
import { World } from "../src/sim/world";
import { findLevel, saveKey } from "../src/ui/saves";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const airports = Object.keys(AIRPORTS) as AirportId[];
const winds = (airport: AirportId) => WIND_DIRECTIONS.flatMap((dir) => WIND_SPEEDS.filter((speed) => runwayFor(airport, dir, speed)).map((speed) => [dir, speed] as const));
const play = (world: World) => { for (let i = 0; world.status === "running" && i < 60_000; i++) { world.step(); if (i % 20 === 0) botTick(world); } return world; };

test("Der Code enthält die ganze Einstellung, falsche Codes werden abgelehnt", () => {
  for (const airport of airports) for (const traffic of TRAFFIC) for (const sight of SIGHTS) {
    const config = playable({ ...DEFAULT_SCENARIO, airport, traffic, sight, variant: 9999, startClockMin: 990 }), code = scenarioCode(config); assert.deepEqual(parseScenario(code), config); assert.deepEqual(parseScenario(` ${code.toLowerCase()} `), config); assert(code.length <= 37);
  }
  for (const code of ["", null, "KESTREL", "MOND-0900-N-270-08-CLEAR-0001", "KESTREL-0910-N-270-08-CLEAR-0001", "KESTREL-0900-X-270-08-CLEAR-0001", "KESTREL-0900-N-271-08-CLEAR-0001", "KESTREL-0900-N-090-20-CLEAR-0001", "EDLD-0900-N-270-08-FOG-0001", "EDLD-0300-N-270-08-CLEAR-0001", "KESTREL-0900-N-270-08-CLEAR-1", "TOSTRING-0900-N-270-08-CLEAR-0001"]) assert.equal(parseScenario(code), null, String(code));
});
test("Gleicher Code, gleicher Verkehr. Jede Nummer gibt anderen", () => {
  const flights = (variant: number) => JSON.stringify(createScenario({ ...DEFAULT_SCENARIO, sight: "clearing", variant }).flights); assert.equal(flights(7), flights(7)); assert.equal(new Set(Array.from({ length: 40 }, (_, i) => flights(i + 1))).size, 40);
});
test("Angeboten wird nur, was der Platz hergibt", () => {
  assert.equal(startTimes("kestrel").length, 48); const field = startTimes("edld"), { rules } = getAirport("edld"); assert.equal(field[0], 360); assert(field.every((clock) => fieldStatus(rules, clock) !== "closed" && fieldStatus(rules, clock + 60) !== "closed"));
  assert.equal(sightPossible("edld", "fog"), false); assert.equal(runwayFor("edld", 90, 14), "08"); assert.equal(runwayFor("edld", 270, 14), "26"); assert.equal(runwayFor("kestrel", 90, 20), undefined);
  for (const airport of airports) for (const dir of WIND_DIRECTIONS) { assert(runwayFor(airport, dir, 3)); const mix = playable({ ...DEFAULT_SCENARIO, airport, windDirDeg: dir, windKt: 20, sight: "fog", startClockMin: 180 }); assert.deepEqual(playable(mix), mix); assert(parseScenario(scenarioCode(mix))); }
});
test("Jeder Flug passt zu Wind, Parkposition und Piste", () => {
  for (const airport of airports) for (const [windDirDeg, windKt] of winds(airport)) for (const traffic of TRAFFIC) {
    const level = createScenario({ ...DEFAULT_SCENARIO, airport, windDirDeg, windKt, traffic }), runway = getAirport(airport).runways.find((item) => item.id === level.runwayId)!; new World(level);
    for (const flight of level.flights) assert.equal(windRestriction(level.wind, runway.hdg, flight.typeId), undefined, `${level.seed} ${flight.typeId}`);
    const stands = level.flights.filter((flight) => flight.kind === "dep").map((flight) => flight.standId); assert.equal(new Set(stands).size, stands.length); assert(!stands.includes("W2"));
  }
});
test("Außerhalb der Betriebszeit sind die meisten Gäste angemeldet", () => {
  const level = createScenario({ ...DEFAULT_SCENARIO, airport: "edld", startClockMin: 1230, traffic: "high" }), arrivals = level.flights.filter((flight) => flight.kind === "arr"); assert(level.ppr!.length >= arrivals.length / 2 && level.ppr!.length < arrivals.length);
  assert.equal(createScenario({ ...DEFAULT_SCENARIO, airport: "edld" }).ppr, undefined); assert.equal(createScenario({ ...DEFAULT_SCENARIO, startClockMin: 1380 }).ppr, undefined);
});
test("Jede Mischung ist zu schaffen: 81 Schichten quer durch alle Einstellungen", () => {
  let count = 0, flawless = 0;
  for (const airport of airports) for (const traffic of TRAFFIC) for (const sight of SIGHTS) for (let i = 0; i < 3; i++) if (sightPossible(airport, sight)) {
    const wind = winds(airport), times = startTimes(airport), [windDirDeg, windKt] = wind[(count * 7 + i) % wind.length]!, config: ScenarioConfig = { airport, traffic, sight, windDirDeg, windKt, startClockMin: times[count * 11 % times.length]!, variant: count + 1 }; count++;
    const level = createScenario(config), world = play(new World(level, { mode: airport === "kestrel" && i % 2 ? "assisted" : "standard", safetyMode: "guarded" }));
    assert.equal(world.status, "finished", level.seed); assert(world.score.landings + world.score.takeoffs >= level.targetMovements, `${level.seed}: Ziel verfehlt`); assert(world.time < level.durationMin * 60 - 1, `${level.seed}: nicht fertig geworden`); if (!world.score.violations) flawless++;
  }
  assert.equal(count, 81); assert(flawless >= 78, `${flawless} ohne Verstoß`);
});
test("Speichern und Laden: der Spielstand findet sein Szenario wieder", () => {
  const level = createScenario({ ...DEFAULT_SCENARIO, sight: "haze", variant: 12 }), world = new World(level, { mode: "standard" }); for (let i = 0; i < 4000; i++) { world.step(); if (i % 20 === 0) botTick(world); }
  const save = JSON.parse(JSON.stringify(saveShift(world, SCENARIO_ID, 1))), found = findLevel(save.levelId, save.record.level.seed)!; assert.equal(found.seed, level.seed); const result = restoreShift(save, found); assert(result.ok); assert.equal(result.world.time, world.time);
  assert.notEqual(saveKey(SCENARIO_ID, level.seed), saveKey(SCENARIO_ID, createScenario(DEFAULT_SCENARIO).seed)); assert.equal(findLevel(SCENARIO_ID, "kaputt"), undefined); assert.equal(findLevel("gibt-es-nicht"), undefined);
});
console.log(`\n${passed} Prüfungen der eigenen Szenarien bestanden`);
