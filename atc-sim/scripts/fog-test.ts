import assert from "node:assert/strict";
import { getLevel, LEVELS } from "../src/data/levels";
import { setLanguage } from "../src/i18n";
import { distanceToThreshold } from "../src/sim/airport";
import { botTick } from "../src/sim/bot";
import { recommendedCommand } from "../src/sim/flow";
import { awareOf } from "../src/sim/pilots";
import { Rng } from "../src/sim/rng";
import { departureWindowEstimates } from "../src/sim/runway";
import { restoreShift, saveShift } from "../src/sim/save";
import { rateShift } from "../src/sim/scoring";
import { improvesAt, landingMinimumM, MIN_VISIBILITY_M, sightStage, spottingM, weatherAt, worthWaiting } from "../src/sim/sky";
import type { FlightPlanDef, LevelDef, SkyFrame } from "../src/sim/types";
import { World } from "../src/sim/world";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const fog = getLevel("fog-bank"), field = getLevel("heide-fog");
const open = (item: LevelDef, safetyMode: "guarded" | "consequence" = "guarded") => new World(item, { mode: "standard", safetyMode });
const until = (world: World, done: () => boolean, each?: () => void) => { for (let i = 0; i < 40_000 && !done(); i++) { assert.equal(world.status, "running", world.failureReason ?? "Schicht zu Ende"); world.step(); each?.(); } assert(done(), "Zustand nicht erreicht"); };
function finish(world: World, act: (world: World) => void = botTick, each?: () => void) { for (let i = 0; world.status === "running" && i < 60_000; i++) { world.step(); each?.(); if (i % 20 === 0) act(world); } return world; }
const grade = (world: World) => rateShift(world.score, world.level, "standard", world.idx.radio.service).grade;
const constant = (visibilityM: number): SkyFrame[] => [{ atMin: 0, visibilityM, rain: 0 }];
const single = (base: LevelDef, sky: SkyFrame[] | undefined, flight: Partial<FlightPlanDef>): LevelDef => ({ ...base, id: "einzeln", durationMin: 60, targetMovements: 1, sky, flights: [{ callsign: "TST100", airline: "x", typeId: "A320", kind: "arr", atMin: 0, ...flight }] });
/** Brings a lone arrival onto final and to the tower, then leaves it alone. */
const toFinal = (world: World) => {
  until(world, () => world.aircraftList()[0]?.phase === "approach" && world.aircraftList()[0]!.controller === "TWR", () => {
    const ac = world.aircraftList()[0]; if (!ac || ac.pendingClearance || Math.round(world.time * 10) % 20) return;
    if (ac.phase === "arrival" && distanceToThreshold(world.idx, ac.pos) < 25_000 && Math.abs(ac.hdg - 270) < 60) world.issue(ac.id, { kind: "approach", runwayId: "27" }); else if (ac.approach?.established) world.issue(ac.id, { kind: "handoff", controller: "TWR" });
  }); return world.aircraftList()[0]!;
};

test("Vorhersage: Grenzen, Dauer der Besserung und Geduld", () => {
  const level = { durationMin: 60, sky: [{ atMin: 0, visibilityM: 500, rain: 0 }, { atMin: 10, visibilityM: 500, rain: 0 }, { atMin: 11, visibilityM: 3000, rain: 0 }, { atMin: 13, visibilityM: 500, rain: 0 }, { atMin: 20, visibilityM: 500, rain: 0 }, { atMin: 21, visibilityM: 4000, rain: 0 }] };
  const at = improvesAt(level, 0, 1500)!; assert(at > 20 * 60 && at <= 21 * 60, "Ein kurzes Loch im Nebel zählt nicht"); assert.equal(worthWaiting(level, 0, 1500), false); assert.equal(worthWaiting(level, 8 * 60, 1500), true); assert.equal(improvesAt(level, 0, 5000), null);
  assert.equal(improvesAt({ durationMin: 60 }, 100, 1500), 100); assert.equal(weatherAt({ sky: constant(10) }, 0).visibilityM, MIN_VISIBILITY_M);
  assert.deepEqual([1499, 1500, 4999, 5000].map(sightStage), ["low", "reduced", "reduced", "good"]); assert.deepEqual(["A320", "B77W", "AT72", "SEP", "UL", "MEP"].map(landingMinimumM), [600, 600, 1000, 1500, 1500, 1500]);
  assert.equal(spottingM(4500, 20_000), 4500); assert.equal(Math.round(spottingM(2500, 2000)), 1400);
});

test("Ohne Landefreigabe startet die Crew bei klarer Sicht erst an der Schwelle durch, im Nebel 2 km davor", () => {
  for (const [visibilityM, expected] of [[20_000, 0], [3000, 1000], [1000, 2000]] as const) {
    const world = open(single(fog, constant(visibilityM), {})), ac = toFinal(world); let last = 0; until(world, () => ac.phase === "arrival", () => { if (ac.phase === "approach") last = distanceToThreshold(world.idx, ac.pos); });
    assert(Math.abs(last - expected) < 60, `${visibilityM} m: Durchstart bei ${Math.round(last)} m`); assert.equal(world.score.goArounds, 1); assert.equal(world.radio.some((line) => /Keine Landefreigabe/.test(line.text)), expected > 0);
  }
});

test("Unter der Mindestsicht gibt der Schutz keine Landung frei, ohne Schutz startet die Crew selbst durch", () => {
  const guarded = open(single(fog, constant(800), { typeId: "AT72" })), a = toFinal(guarded), result = guarded.issue(a.id, { kind: "land" }); assert(!result.ok); assert.match(result.reason, /Sicht 800 m.*1000 m nötig/);
  const world = open(single(fog, constant(800), { typeId: "AT72" }), "consequence"), b = toFinal(world); const allowed = world.issue(b.id, { kind: "land" }); assert(allowed.ok && /800 m/.test(allowed.warning ?? "")); until(world, () => b.phase === "arrival"); assert(world.radio.some((line) => /Piste nicht in Sicht/.test(line.text))); assert.equal(world.score.landings, 0);
  const jet = open(single(fog, constant(800), { typeId: "A320" })), c = toFinal(jet); assert(jet.issue(c.id, { kind: "land" }).ok, "Ein Jet darf bei 800 m landen"); until(jet, () => jet.score.landings === 1);
});

test("Starts brauchen im Nebel mehr Platz vor dem nächsten Anflug, gerollt wird langsamer", () => {
  const level = (visibilityM: number): LevelDef => ({ ...getLevel("intersection"), id: "abstand", lesson: undefined, sky: constant(visibilityM) }), checked: number[] = [];
  const [clear, poor] = [20_000, 1000].map((visibilityM) => { const world = open(level(visibilityM)); let top = 0; finish(world, botTick, () => {
    for (const ac of world.aircraftList()) { if (ac.phase === "taxi_out") top = Math.max(top, ac.gs); const [now] = departureWindowEstimates(world, ac); if (!now || checked.length) continue;
      const [usual, dense] = [20_000, 1000].map((value) => { const other = Object.create(world) as World; Object.defineProperty(other, "visibilityM", { value }); return departureWindowEstimates(other, ac)[0]!; }); checked.push((dense!.bufferSec - 5) / (usual!.bufferSec - 5)); }
  }); assert.equal(world.status, "finished"); return top; });
  assert(poor! < clear! * .75, `${poor} / ${clear}`); assert(Math.abs(checked[0]! - 2) < .01, "4 statt 2 NM");
});

test("Schwarze Heide: Mit Empfehlung zu warten kreist der Pilot und landet bei Sicht, sonst fliegt er weiter", () => {
  const lifting: SkyFrame[] = [{ atMin: 0, visibilityM: 800, rain: 0 }, { atMin: 9, visibilityM: 1000, rain: 0 }, { atMin: 11, visibilityM: 6000, rain: 0 }], flight = { callsign: "D-EXAA", typeId: "SEP", entryFix: "DINSLAKEN" };
  for (const [sky, granted, right, landings] of [[lifting, true, true, 1], [lifting, false, false, 0], [constant(800), false, true, 0], [constant(800), true, false, 0]] as const) {
    const world = open(single(field, [...sky], flight)); until(world, () => world.aircraftList()[0]?.pilot?.requestedAt != null); const ac = world.aircraftList()[0]!; assert.equal(ac.pilot!.question, "weather"); assert.equal(recommendedCommand(world, ac), null, "Keine Empfehlung"); assert(world.issue(ac.id, { kind: "permit", granted }).ok);
    finish(world, () => {}, () => { if (ac.phase === "approach") assert(world.visibilityM >= 1500); }); assert.equal(world.status, "finished"); assert.equal(world.score.ruleErrors, right ? 0 : 1); assert.equal(world.score.landings, landings); assert.equal(world.score.diverted, 1 - landings); assert.equal(world.score.goArounds, 0); if (landings) assert(world.score.totalDelaySec < 200, `Warten auf Wetter ist keine Verspätung: ${world.score.totalDelaySec}`);
  }
});

test("Schwarze Heide: Wer informiert ist, wartet auf dem Vorfeld, sonst am Rollhalt, niemand startet ohne Sicht", () => {
  const sky: SkyFrame[] = [{ atMin: 0, visibilityM: 800, rain: 0 }, { atMin: 10, visibilityM: 800, rain: 0 }, { atMin: 12, visibilityM: 6000, rain: 0 }];
  for (const answer of [true, false]) {
    const world = open(single(field, sky, { callsign: "D-EXAB", typeId: "SEP", kind: "dep", standId: "P3", entryFix: undefined })), phases = new Set<string>();
    finish(world, answer ? botTick : () => {}, () => { for (const ac of world.aircraftList()) { if (ac.blockedBy === "Zu wenig Sicht für einen Start") phases.add(ac.phase); if (["lineup", "takeoff"].includes(ac.phase)) assert(world.visibilityM >= 1500); } });
    assert.deepEqual([...phases], [answer ? "parked" : "hold_short"]); assert.equal(world.score.takeoffs, 1);
  }
  const world = open(single(field, constant(3000), { callsign: "D-EXAC", typeId: "SEP", kind: "dep", standId: "P3" })); until(world, () => world.aircraftList()[0]?.pilot?.requestedAt != null); const result = world.issue(world.aircraftList()[0]!.id, { kind: "fieldInfo" }); assert(result.ok); assert.match(result.radio, /Sicht 3000 Meter/);
});

test("Im Dunst sehen Piloten andere später", () => {
  const world = open(getLevel("heide-weekend")); until(world, () => world.aircraftList().filter((ac) => ac.kind === "arr").length > 1); const [a, b] = world.aircraftList().filter((ac) => ac.kind === "arr"); const other = { ...b!, pos: { x: a!.pos.x + 2000, y: a!.pos.y } }; a!.pilot!.known = [];
  assert.equal(awareOf(a!, other, 20_000), true); assert.equal(awareOf(a!, other, 2000), false);
});

for (const item of [fog, field]) test(`${item.id}: gut geführt Note S, ohne Zutun schlechter`, () => {
  const good = finish(open(item)), idle = finish(open(item), () => {}); console.log(`  ${Math.round(good.time / 60)} min ${JSON.stringify(good.score)}\n  ohne: ${grade(idle)}`);
  assert.equal(good.status, "finished"); assert.equal(grade(good), "S"); assert.notEqual(grade(idle), "S"); assert.equal(good.score.violations, 0);
});

test("Nebelbank: Turboprops warten länger als Jets, niemand landet unter seiner Mindestsicht", () => {
  const world = open(fog), held = new Map<string, number>(); finish(world, botTick, () => { for (const ac of world.aircraftList()) { if (ac.airHolding) held.set(ac.typeId, (held.get(ac.typeId) ?? 0) + .1); if (ac.phase === "landing" && ac.touchdownAt === world.time) assert(world.visibilityM >= landingMinimumM(ac.typeId) * .8); } });
  console.log("  Warteschleifen (s):", [...held].map(([type, sec]) => `${type} ${Math.round(sec)}`).join(", ")); assert((held.get("AT72") ?? 0) > 60);
});

test("80 zufällige Nebelschichten laufen ohne Stillstand und Kollision durch", () => {
  for (let n = 0; n < 80; n++) {
    const rng = new Rng(4000 + n), base = n % 2 ? field : fog, dense = Math.round(350 * 5 ** rng.next()), lift = 4 + rng.next() * 13;
    // Changing fog at the airfield. At Kestrel it lifts once, because the simple controller of the tests cannot handle more.
    const sky: SkyFrame[] = n % 2 ? Array.from({ length: 6 }, (_, i) => ({ atMin: i * 8, visibilityM: Math.round(400 * 12 ** rng.next()), rain: 0 })) : [{ atMin: 0, visibilityM: dense, rain: 0 }, { atMin: lift, visibilityM: dense, rain: 0 }]; sky.push({ atMin: n % 2 ? 52 : lift + 8, visibilityM: 8000, rain: 0 });
    const flights = base.flights.map((flight) => ({ ...flight, atMin: Math.max(0, flight.atMin + (rng.next() - .5) * (n % 2 ? 4 : 1)) })), world = finish(open({ ...base, id: `nebel-${n}`, sky, flights, durationMin: 95 }));
    assert.equal(world.status, "finished", `Schicht ${n}: ${world.failureReason}`); if (n % 2) assert.equal(world.score.violations, 0, `Schicht ${n}`); assert.equal(world.score.ruleErrors, 0); assert.equal(world.score.landings + world.score.takeoffs + world.score.diverted, flights.length, `Schicht ${n}: ${world.status} ${world.aircraftList().map((ac) => `${ac.callsign} ${ac.phase} ${ac.blockedBy}`)}`);
  }
});

test("Spielstand: Nebel wird exakt fortgesetzt, anderes Wetter wird abgelehnt", () => {
  for (const [item, when] of [[fog, (world: World) => world.aircraftList().some((ac) => ac.airHolding)], [field, (world: World) => world.aircraftList().some((ac) => ac.pilot?.weatherSince != null)]] as const) {
    const world = open(item); let i = 0; until(world, () => when(world), () => { if (i++ % 20 === 0) botTick(world); }); for (let k = 0; k < 200; k++) world.step();
    const save = JSON.parse(JSON.stringify(saveShift(world, item.id, 1))), loaded = restoreShift(save, item); assert(loaded.ok); finish(world); finish(loaded.world); assert.deepEqual(loaded.world.score, world.score); assert.equal(restoreShift(save, { ...item, sky: constant(9000) }).ok, false);
  }
});

test("Ohne Wetterangabe ändert sich nichts", () => { for (const level of LEVELS.filter((item) => !item.sky)) assert.equal(new World(level).visibilityM, 20_000); });
console.log(`\nTests zu schlechter Sicht bestanden: ${passed}`);
