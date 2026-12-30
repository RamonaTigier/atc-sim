import { T } from "../src/i18n";
import { confirmed } from "./test-radio";
import { kt } from "../src/sim/units";
import assert from "node:assert/strict";
import { getLevel } from "../src/data/levels";
import { World } from "../src/sim/world";
import { botTick } from "../src/sim/bot";
import { ReplayPlayer } from "../src/sim/replay";
import { advanceToDecision } from "../src/sim/flow";
import { spawnArrival, spawnDeparture } from "../src/sim/aircraft";
import { runwayWind, windLimits, windRestriction } from "../src/sim/operations";
import { runwayBlockReason } from "../src/sim/runway";
import { getAirport } from "../src/data/airports";
import { droops, windsockSpot } from "../src/views/windsock";
import { EnvironmentModel } from "../src/views/environment-model";
import type { Aircraft, OperationDef } from "../src/sim/types";

let passed = 0;
function test(name: string, run: () => void) { run(); passed++; console.log(`✓ ${name}`); }
const inspection: OperationDef = { id: "check", kind: "inspection", name: "Kontrolle", announceMin: 1, atMin: 5, durationSec: 150 };
const weather: OperationDef = { id: "gust", kind: "weather", name: "Böen", announceMin: 0, atMin: 1, durationSec: 60, wind: { dirDeg: 210, speedKt: 18, gustKt: 26 } };
function fixture(operations: OperationDef[] = [inspection]): World {
  return new World({ ...getLevel("operating-windows"), operations, flights: [{ ...getLevel("ground-school").flights[0]!, atMin: 30 }] }, { mode: "standard", safetyMode: "guarded" });
}
function to(world: World, seconds: number) { while (world.time < seconds - .00001 && world.status === "running") world.step(); }
function departure(world: World, typeId = "E190", id = "dep"): Aircraft {
  const ac = spawnDeparture(world, { id, callsign: id.toUpperCase(), airline: "Skyline Air", typeId, kind: "dep", standId: "S4" })!;
  ac.phase = "hold_short"; ac.controller = "TWR"; ac.hdg = 180; ac.groundNodeId = world.idx.holdingNode; ac.pos = { ...world.idx.nodes.get(world.idx.holdingNode)!.pos }; ac.pos.x -= world.aircraftList().filter((a) => a.kind === "dep").length * 120;
  world.aircraft.set(id, ac); return ac;
}
function arrival(world: World, id = "arr"): Aircraft {
  const ac = spawnArrival(world, { id, callsign: id.toUpperCase(), airline: "Aurora Air", typeId: "A320", kind: "arr", standId: null });
  ac.phase = "approach"; ac.controller = "TWR"; ac.approach = { runwayId: "27", established: true }; ac.pos = { x: 4000, y: 0 }; ac.altM = 145; ac.hdg = 270; ac.gs = ac.targetGs = kt(140);
  world.aircraft.set(id, ac); return ac;
}
function full(early: boolean): World {
  const world = new World(getLevel("operating-windows"), { mode: "standard", safetyMode: "guarded" });
  for (let tick = 0; tick < world.level.durationMin * 600 && world.status === "running"; tick++) {
    world.step();
    if (early && world.operations.snapshot()[0]!.stage === "announced") world.startInspection("rwy-inspection");
    if (tick % 20 === 0) botTick(world);
  }
  return world;
}

test("Ungültige Zeiten, doppelte IDs, falsche Böen und überlappendes Wetter werden abgelehnt", () => {
  for (const operations of [[{ ...inspection, durationSec: 0 }], [{ ...inspection, atMin: .5 }], [inspection, inspection],
    [{ ...weather, wind: { dirDeg: 210, speedKt: 18, gustKt: 12 } }], [weather, { ...weather, id: "gust2", atMin: 1.5 }]]) assert.throws(() => fixture(operations as OperationDef[]));
  assert.deepEqual(new World(getLevel("tutorial"), { safetyMode: "guarded" }).snapshot().operations, []);
});

test("Kontrolle lässt sich nach Ankündigung vorziehen und zählt ab echtem Beginn, Abgelehntes wird nicht aufgezeichnet", () => {
  const world = fixture(); assert(!world.startInspection("check").ok); to(world, 60);
  assert.equal(world.operations.snapshot()[0]!.stage, "announced"); assert(world.startInspection("check").ok);
  assert(!world.startInspection("check").ok); assert.equal(world.exportReplay().actions.length, 1);
  to(world, 209.9); assert.equal(world.operations.snapshot()[0]!.stage, "active");
  to(world, 210); assert.equal(world.operations.snapshot()[0]!.stage, "completed");
  assert.equal(world.score.violations, 0); assert.equal(world.operations.snapshot()[0]!.plannedAt, 300);
});

test("Landefreigaben gehen vor, die Kontrolle beginnt erst bei freier Piste", () => {
  const world = fixture(); to(world, 290); const ac = arrival(world); assert(confirmed(world, ac.id, { kind: "land" }).ok);
  assert(!world.startInspection("check").ok); to(world, 300);
  assert.equal(world.operations.snapshot()[0]!.stage, "pending"); assert(ac.landCleared);
  to(world, 540); assert.equal(world.score.landings, 1); assert.equal(world.score.goArounds, 0);
  const event = world.operations.snapshot()[0]!; assert.equal(event.stage, "active"); assert(event.startedAt! > 300);
  assert.equal(world.runwayOccupantId, null); assert.equal(world.score.violations, 0);
});

test("Wer schon auf der Piste steht, darf trotz Kontrolle noch starten", () => {
  const world = fixture(); to(world, 290); const ac = departure(world); assert(confirmed(world, ac.id, { kind: "lineup" }).ok);
  to(world, 301); assert.equal(world.operations.snapshot()[0]!.stage, "pending"); assert(confirmed(world, ac.id, { kind: "takeoff" }).ok);
  to(world, 480); assert.equal(world.score.takeoffs, 1); assert.equal(world.operations.snapshot()[0]!.stage, "active");
  assert(world.operations.snapshot()[0]!.startedAt! > 301); assert.equal(world.runwayOccupantId, null);
});

test("Während der Kontrolle sind Landung, Aufrollen und Start gesperrt, Führung bleibt möglich", () => {
  const world = fixture(); to(world, 60); world.startInspection("check"); const dep = departure(world), arr = arrival(world);
  for (const kind of ["lineup", "takeoff"] as const) assert.match((confirmed(world, dep.id, { kind }) as { reason: string }).reason, /Pistenkontrolle läuft/);
  assert.match((confirmed(world, arr.id, { kind: "land" }) as { reason: string }).reason, /Pistenkontrolle läuft/);
  assert(world.commandOptions(dep).filter((option) => option.group === T.group.runway).every((option) => option.disabledReason === runwayBlockReason(world, dep)));
  assert(confirmed(world, arr.id, { kind: "goAround" }).ok); assert(confirmed(world, arr.id, { kind: "holdAir" }).ok);
  assert.equal(world.runwayOccupantId, null); assert.equal(dep.phase, "hold_short");
});

test("Böen zählen je Pistenrichtung und Typ, Leichte warten, Mittlere starten", () => {
  const world = fixture([weather]); to(world, 60); const light = departure(world, "AT72", "light"), medium = departure(world);
  const components = runwayWind(world.snapshot().weather, 270); assert(components.crosswindKt > 22 && components.crosswindKt < 23);
  assert.equal(windLimits("AT72").crosswindKt, 15); assert.equal(windLimits("B77W").crosswindKt, 28);
  assert.match((confirmed(world, light.id, { kind: "takeoff" }) as { reason: string }).reason, /AT72.*15 kt.*vorbei/);
  assert(!runwayBlockReason(world, light)!.includes("durchstarten"), "Flüge am Boden dürfen keinen Rat zum Durchstarten bekommen");
  assert(confirmed(world, medium.id, { kind: "takeoff" }).ok);
  assert.match(windRestriction({ dirDeg: 90, speedKt: 12 }, 270, "A320")!, /Rückenwind/);
});

test("Nach dem Wetter gilt wieder der Grundwind, freigegebene Starts laufen weiter", () => {
  const world = fixture([weather]); to(world, 50); const ac = departure(world, "AT72"); assert(confirmed(world, ac.id, { kind: "lineup" }).ok);
  to(world, 60); assert(confirmed(world, ac.id, { kind: "takeoff" }).ok); to(world, 120);
  assert.equal(world.windDirDeg, world.level.wind.dirDeg); assert.equal(world.windKt, world.level.wind.speedKt); assert.equal(world.windGustKt, world.windKt);
  assert.equal(world.operations.snapshot()[0]!.stage, "completed"); to(world, 160); assert.equal(world.score.takeoffs, 1);
});

test("Prognose umgeht Kontrolle und Böen, passende Typen behalten ihr Fenster", () => {
  const world = fixture(); to(world, 60); world.startInspection("check"); const dep = departure(world); world.changeRunwayPlan(dep.id, "add");
  const plan = world.snapshot().runwayPlan[0]!; assert(plan.occupyAt! >= 210 - .01); assert.match(plan.waitReason, /nach Ende von: .*/);
  const gust = fixture([weather]); to(gust, 60); const light = departure(gust, "AT72"); gust.changeRunwayPlan(light.id, "add");
  assert.equal(gust.snapshot().runwayPlan[0]!.occupyAt, 120);
  light.typeId = "E190"; assert(gust.snapshot().runwayPlan[0]!.occupyAt! < 120);
});

test("Prognose enthält Räumen plus volle Kontrolldauer", () => {
  const world = fixture(); to(world, 290); const ac = arrival(world); confirmed(world, ac.id, { kind: "land" }); to(world, 300);
  const dep = departure(world); world.changeRunwayPlan(dep.id, "add"); const plan = world.snapshot().runwayPlan;
  assert.equal(plan[0]!.aircraftId, ac.id); assert(plan[1]!.occupyAt! >= plan[0]!.clearAt! + 150 - .01);
  assert.match(plan[1]!.waitReason, /nach Ende von: .*/);
});

test("Bei Böen lassen sich Jets vorziehen, das öffnet das Startfenster wirklich", () => {
  const world = fixture([weather]); to(world, 60); const light = departure(world, "AT72", "light"), jet = departure(world, "E190", "jet");
  world.changeRunwayPlan(light.id, "add"); world.changeRunwayPlan(jet.id, "add");
  assert.match((confirmed(world, jet.id, { kind: "takeoff" }) as { reason: string }).reason, /erst LIGHT dran/);
  assert(world.changeRunwayPlan(jet.id, "up").ok); assert(world.snapshot().runwayPlan[0]!.occupyAt! < 120);
  assert(confirmed(world, jet.id, { kind: "takeoff" }).ok); assert(!confirmed(world, light.id, { kind: "takeoff" }).ok);
});

test("Reicht der Vordermann in die Kontrolle, verschiebt sie sich in der Prognose der Nachfolgenden", () => {
  const world = fixture(); to(world, 250); const first = departure(world, "E190", "first"), second = departure(world, "E190", "second"), third = departure(world, "E190", "third");
  for (const ac of [first, second, third]) world.changeRunwayPlan(ac.id, "add");
  const plan = world.snapshot().runwayPlan; assert(plan[0]!.occupyAt! < 300); assert(plan[0]!.clearAt! > 300);
  assert(plan[1]!.occupyAt! >= plan[0]!.clearAt! + 150 - .01);
  assert.equal(plan[2]!.occupyAt, plan[1]!.clearAt, "dieselbe Kontrolle darf nicht je Nachfolgendem erneut verschoben werden");
  const operations = world.operations.snapshot(); world.snapshot(); assert.deepEqual(world.operations.snapshot(), operations, "Prognosen dürfen echte Ereignisse nicht ändern");
  assert(confirmed(world, first.id, { kind: "takeoff" }).ok);
  while (world.operations.snapshot()[0]!.stage !== "completed" && world.time < 600) world.step();
  const event = world.operations.snapshot()[0]!; assert.equal(event.stage, "completed");
  assert(plan[1]!.occupyAt! >= event.endsAt! - .01); assert(plan[1]!.occupyAt! < event.endsAt! + 5, "Prognose und echte Freigabe müssen innerhalb des Schätzfehlers liegen");
});

test("Hält jemand beim Abrollen auf der Piste, bleibt der Plan offen und rechnet danach weiter", () => {
  const world = fixture(); to(world, 290); const ac = arrival(world); assert(confirmed(world, ac.id, { kind: "land" }).ok);
  while (ac.phase !== "taxi_in" && world.time < 600) world.step();
  assert.equal(world.runwayOccupantId, ac.id); assert(confirmed(world, ac.id, { kind: "hold" }).ok);
  const dep = departure(world); world.changeRunwayPlan(dep.id, "add");
  for (const time of [world.time, world.time + 100]) {
    to(world, time); const plan = world.snapshot().runwayPlan[0]!;
    assert.equal(plan.occupyAt, null); assert.equal(plan.useAt, null); assert.equal(plan.clearAt, null); assert.equal(plan.delaySec, null);
    assert.match(plan.waitReason, /ARR.*abrollen.*offen/); assert.equal(world.operations.snapshot()[0]!.stage, "pending");
  }
  assert(confirmed(world, ac.id, { kind: "resume" }).ok);
  while (world.operations.snapshot()[0]!.stage === "pending" && world.time < 800) world.step();
  const event = world.operations.snapshot()[0]!; assert.equal(event.stage, "active");
  assert(world.snapshot().runwayPlan[0]!.occupyAt! >= event.endsAt! - .01);
});

test("Vorspulen hält bei Ankündigung, Sperrung und Freigabe", () => {
  const world = fixture(); const first = advanceToDecision(world); assert(Math.abs(first.advanced - 60) < .01); assert(first.operationChanged);
  world.startInspection("check"); const second = advanceToDecision(world); assert(Math.abs(second.advanced - 150) < .01); assert(second.operationChanged);
});

test("Snapshots ändern die Simulation nicht, Kontrolle und Wetter stimmen in jeder Wiederholung", () => {
  const world = fixture([inspection, weather]); to(world, 60); world.startInspection("check"); to(world, 240);
  const snap = world.snapshot(); snap.operations.find((event) => event.id === "gust")!.wind!.speedKt = 999; snap.weather.speedKt = 999;
  assert.equal(world.windKt, 8); assert.equal(world.operations.snapshot().find((event) => event.id === "gust")!.wind!.speedKt, 18);
  const player = new ReplayPlayer(world.exportReplay()); player.seek(240); assert.deepEqual(player.world.snapshot(), world.snapshot());
  player.seek(90); assert.equal(player.world.windGustKt, 26); assert.equal(player.world.operations.snapshot()[0]!.stage, "active");
  player.seek(0); player.seek(240); assert.deepEqual(player.world.snapshot(), world.snapshot());
});

test("Fahrzeug und Sperrzeichen nur bei echter Sperrung, der Windsack folgt dem Wind und ruht in der Pause", () => {
  const world = fixture(); const scene = new EnvironmentModel(); scene.update(world);
  const before = scene.root.children.map((item) => item.visible); assert.equal(before.filter(Boolean).length, 1);
  to(world, 60); world.startInspection("check"); scene.update(world); assert(scene.root.children.every((item) => item.visible));
  const matrices = scene.root.children.map((item) => [item.position.toArray(), item.rotation.toArray()]); scene.update(world);
  assert.deepEqual(scene.root.children.map((item) => [item.position.toArray(), item.rotation.toArray()]), matrices);
  to(world, 210); scene.update(world); assert.equal(scene.root.children.filter((item) => item.visible).length, 1);
});
test("Windsack hängt bei Flaute fast senkrecht, je 3 Knoten hebt sich ein Streifen, ab 15 Knoten steht er waagerecht", () => {
  assert(droops(0).every((angle) => angle > 75)); assert.deepEqual(droops(15), [0, 0, 0, 0, 0]); assert.deepEqual(droops(30), [0, 0, 0, 0, 0]); assert(droops(14).some((angle) => angle > 5));
  for (let kt = 0; kt < 15; kt++) { const now = droops(kt), next = droops(kt + 1); now.forEach((angle, i) => { assert(next[i]! <= angle); if (i) assert(angle >= now[i - 1]!, "nach hinten hängt er mehr durch"); }); }
  for (const id of ["edld", "k1t7"] as const) {
    const airport = getAirport(id), { threshold: a, end: b, lengthM } = airport.runways[0]!, spot = windsockSpot(airport), away = Math.abs((spot.x - a.x) * (b.y - a.y) - (spot.y - a.y) * (b.x - a.x)) / Math.hypot(b.x - a.x, b.y - a.y);
    assert(away > 15 && away < 250 && Math.hypot(spot.x - (a.x + b.x) / 2, spot.y - (a.y + b.y) / 2) < lengthM / 2, `${id}: Windsack ${away.toFixed(0)} m neben der Piste`);
  }
});

test("Beide Strategien schaffen die Schicht, Vorziehen spart Verspätung und Durchstarten", () => {
  const normal = full(false), early = full(true);
  for (const world of [normal, early]) {
    assert.equal(world.status, "finished"); assert.equal(world.score.landings, 3); assert.equal(world.score.takeoffs, 5);
    assert.equal(world.score.serviced, 3); assert.equal(world.score.departuresTransferred, 5); assert.equal(world.score.violations, 0);
    assert.equal(world.runwayOccupantId, null); assert.equal(world.groundLocks.size, 0);
  }
  assert(early.score.totalDelaySec < normal.score.totalDelaySec - 300); assert(early.score.goArounds < normal.score.goArounds);
  const player = new ReplayPlayer(early.exportReplay()); player.seek(early.time); assert.deepEqual(player.world.snapshot(), early.snapshot());
  early.status = "finished"; assert(!early.startInspection("rwy-inspection").ok);
});

console.log(`\nTests zur Betriebslage bestanden: ${passed}`);
