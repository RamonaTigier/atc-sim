import assert from "node:assert/strict";
import { LEVELS, getLevel } from "../src/data/levels";
import { setLanguage } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import { createChallenge } from "../src/sim/challenge";
import { decisionFlights } from "../src/sim/flow";
import { ReplayPlayer } from "../src/sim/replay";
import { isSavedShift, restoreShift, saveShift, type SavedShift } from "../src/sim/save";
import { rateShift } from "../src/sim/scoring";
import type { LevelDef } from "../src/sim/types";
import { TICK, World } from "../src/sim/world";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }

/** The bot acts on fixed ticks, so an interrupted and an uninterrupted run get the same commands. */
function play(world: World, untilSec = Infinity, inspection?: string): World {
  while (world.status === "running" && world.time < untilSec - TICK / 2) {
    world.step();
    const tick = Math.round(world.time / TICK);
    if (inspection && tick % 50 === 0) world.startInspection(inspection);
    if (tick % 20 === 0) botTick(world);
  }
  return world;
}
/** Through JSON, exactly like browser storage. */
const stored = (world: World): SavedShift => {
  const value: unknown = JSON.parse(JSON.stringify(saveShift(world, world.level.id, 1)));
  assert(isSavedShift(value)); return value;
};
const fresh = (level: LevelDef) => level.seed ? createChallenge(level.seed) : getLevel(level.id);
function restored(save: SavedShift, level: LevelDef): World {
  const result = restoreShift(save, fresh(level)); assert(result.ok, `${level.id}: Laden fehlgeschlagen`); return result.world;
}
const state = (world: World) => ({ ...world.snapshot(), selectedId: null });

test("Jede Schicht läuft nach Speichern und Laden exakt so weiter wie ohne Unterbrechung", () => {
  for (const level of LEVELS) for (const mode of ["standard", "assisted"] as const) {
    const whole = play(new World(level, { mode, safetyMode: "guarded" }));
    for (const share of mode === "standard" ? [.15, .5, .85] : [.5]) {
      const at = whole.startedAt + (whole.time - whole.startedAt) * share;
      const world = restored(stored(play(new World(level, { mode, safetyMode: "guarded" }), at)), level);
      assert.deepEqual(state(play(world)), state(whole), `${level.id}/${mode} bei ${Math.round(at)} s`);
      assert.deepEqual(world.exportReplay(), whole.exportReplay());
    }
  }
});

test("Laden klappt mitten im Funkspruch, auf der Piste und während der Kontrolle", () => {
  const level = getLevel("operating-windows"), seen = new Set<string>();
  const world = new World(level, { mode: "standard", safetyMode: "guarded" });
  while (world.status === "running" && seen.size < 6) {
    play(world, world.time + 2);
    // The bot never hands off early, a player can.
    for (const ac of world.aircraftList()) if (ac.phase === "taxi_out" && !ac.pendingHandoff) world.issue(ac.id, { kind: "handoff", controller: "TWR" });
    const moments = [world.aircraftList().some((ac) => ac.pendingClearance) && "funk", world.aircraftList().some((ac) => ac.phase === "pushback") && "pushback",
      world.runwayOccupantId && "piste", world.aircraftList().some((ac) => ac.landCleared) && "landefreigabe", world.aircraftList().some((ac) => ac.pendingHandoff) && "übergabe",
      world.operations.snapshot().some((event) => event.kind === "inspection" && event.stage === "active") && "kontrolle"];
    for (const moment of moments) if (moment && !seen.has(moment)) { seen.add(moment); assert.deepEqual(state(restored(stored(world), level)), state(world), moment); }
  }
  assert.deepEqual([...seen].sort(), ["funk", "kontrolle", "landefreigabe", "piste", "pushback", "übergabe"]);
});

test("Plan, Schutzschalter und Auswahl bleiben erhalten, mehrfaches Speichern auch", () => {
  const level = getLevel("morning-rush"), world = play(new World(level, { mode: "standard", safetyMode: "consequence" }), 500);
  for (const ac of world.aircraftList()) world.changeRunwayPlan(ac.id, "add");
  assert(world.setSafetyMode("guarded").ok); world.select(world.aircraftList()[0]!.id); play(world, 560);
  const once = restored(stored(world), level), twice = restored(stored(once), level);
  assert.deepEqual(twice.snapshot(), world.snapshot()); assert(twice.snapshot().runwayPlan.length > 0); assert.equal(twice.safetyMode, "guarded");
});

test("Ein deutsch gespeicherter Stand lässt sich auf Englisch laden und zeigt englische Namen", () => {
  const level = getLevel("operating-windows"), world = play(new World(level, { mode: "standard" }), 400), save = stored(world);
  setLanguage("en"); const loaded = restored(save, level);
  assert.equal(loaded.time, world.time); assert.equal(loaded.level.name, "Challenge · Operations"); assert.equal(loaded.operations.snapshot()[0]!.name, "Runway inspection");
});

test("Geänderte Schichten, veränderte Positionen und kaputte Daten werden abgelehnt", () => {
  const level = getLevel("morning-rush"), save = stored(play(new World(level, { mode: "standard" }), 400));
  assert(!restoreShift(save, { ...level, flights: level.flights.slice(1) }).ok);
  assert(!restoreShift(save, { ...level, wind: { ...level.wind, speedKt: 20 } }).ok);
  assert(!restoreShift({ ...save, checkpoint: save.checkpoint.map((ac) => ({ ...ac, x: ac.x + 50 })) }, level).ok);
  assert(!restoreShift({ ...save, record: { ...save.record, actions: [...save.record.actions, { ...save.record.actions[0]! }] } }, level).ok);
  assert(!restoreShift({ ...save, record: { ...save.record, endedAt: 1e12 } }, level).ok);
  for (const broken of [null, 3, "x", [], {}, { ...save, version: 0 }, { ...save, record: null }, { ...save, record: { ...save.record, version: 1 } }, { ...save, checkpoint: "x" }]) assert(!isSavedShift(broken));
});

test("Kurzschicht beginnt mitten im Betrieb mit mehreren Entscheidungen, aber ohne fremde Wertung", () => {
  const world = new World(getLevel("handover"), { mode: "standard", safetyMode: "consequence" });
  assert.equal(Math.round(world.time), 600); assert.equal(world.startedAt, world.time); assert.equal(world.safetyMode, "consequence");
  assert(world.aircraftList().length >= 5); assert(decisionFlights(world).length >= 2);
  assert(world.aircraftList().some((ac) => ac.phase === "approach")); assert(world.aircraftList().some((ac) => ac.phase === "taxi_out" || ac.phase === "hold_short"));
  assert.deepEqual(world.score, { landings: 0, takeoffs: 0, violations: 0, goArounds: 0, points: 0, serviced: 0, totalDelaySec: 0, departuresTransferred: 0, requests: 0, requestsMissed: 0, ruleErrors: 0, diverted: 0 });
  assert.equal(world.exportReplay().actions.length, 0, "Aktionen des Vorgängers gehören nicht ins Protokoll");
});

test("Kurzschicht dauert 10 bis 15 Minuten, vorgezogene Kontrolle spart Verspätung und bringt Note S", () => {
  const run = (inspection?: string) => play(new World(getLevel("handover"), { mode: "standard", safetyMode: "guarded" }), Infinity, inspection);
  const waiting = run(), early = run("midday-inspection");
  for (const world of [waiting, early]) {
    const minutes = (world.time - world.startedAt) / 60;
    assert(minutes >= 10 && minutes <= 15, `${minutes.toFixed(1)} Minuten`);
    assert.equal(world.score.landings, 3); assert.equal(world.score.takeoffs, 4); assert.equal(world.score.serviced, 3); assert.equal(world.score.violations, 0);
  }
  assert(early.score.totalDelaySec < waiting.score.totalDelaySec - 60);
  assert.equal(rateShift(early.score, early.level).grade, "S"); assert.equal(rateShift(waiting.score, waiting.level).grade, "A");
});

test("Wiederholung der Kurzschicht beginnt bei der Übernahme und geht nie davor zurück", () => {
  const world = play(new World(getLevel("handover"), { mode: "standard", safetyMode: "guarded" })), player = new ReplayPlayer(world.exportReplay());
  assert.equal(player.world.time, world.startedAt); player.seek(900); player.seek(0); assert.equal(player.world.time, world.startedAt);
  player.seek(player.record.endedAt); assert.deepEqual(state(player.world), state(world));
});

test("Ungültige Übernahmezeiten werden beim Start gemeldet", () => {
  const level = getLevel("handover");
  for (const handover of [{ atMin: 5, predecessorUntilMin: 6 }, { atMin: 40, predecessorUntilMin: 6 }, { atMin: 5, predecessorUntilMin: -1 }]) assert.throws(() => new World({ ...level, handover }), /Ungültige Übernahme/);
});

console.log(`\nTests zu Spielstand und Übernahme bestanden: ${passed}`);
