import { confirmed } from "./test-radio";
import assert from "node:assert/strict";
import { getLevel } from "../src/data/levels";
import { goAround, spawnArrival, spawnDeparture } from "../src/sim/aircraft";
import { RunwayPlanner, isRunwayCandidate } from "../src/sim/planning";
import { departurePreparationSec, departureWindow, runwayBlockReason, wakeSeparationSec } from "../src/sim/runway";
import { botTick } from "../src/sim/bot";
import { glideAltM } from "../src/sim/airport";
import { makeRoute } from "../src/sim/route";
import { kt } from "../src/sim/units";
import { World } from "../src/sim/world";

let passed = 0;
function test(name: string, run: () => void) { run(); passed++; console.log(`✓ ${name}`); }
function fixture() {
  const world = new World({ ...getLevel("intersection"), flights: [] }, { mode: "standard", safetyMode: "guarded" });
  const planner = new RunwayPlanner();
  const arrival = spawnArrival(world, { id: "arr", callsign: "ARR101", airline: "Aurora Air", typeId: "A320", kind: "arr", standId: null });
  const departure = spawnDeparture(world, { id: "dep", callsign: "DEP202", airline: "Aurora Air", typeId: "E190", kind: "dep", standId: "S4" })!;
  world.aircraft.set(arrival.id, arrival); world.aircraft.set(departure.id, departure);
  return { world, planner, arrival, departure };
}

test("Der Plan ist anfangs leer, danach gilt er für geplante und ungeplante Flüge", () => {
  const { world, planner, arrival, departure } = fixture();
  assert.equal(planner.blockReason(world, departure), undefined);
  assert(planner.add(world, arrival.id).ok);
  assert.equal(planner.blockReason(world, arrival), undefined);
  assert.match(planner.blockReason(world, departure)!, /ARR101.*hinzufügen/);
  assert(planner.add(world, departure.id).ok);
  assert.match(planner.blockReason(world, departure)!, /ARR101.*Warten/);
  assert(planner.move(world, departure.id, -1).ok);
  assert.equal(planner.blockReason(world, departure), undefined);
  assert.match(planner.blockReason(world, arrival)!, /DEP202/);
});

test("Doppelte, ungültige und unerlaubte Änderungen werden begründet abgelehnt", () => {
  const { world, planner, arrival, departure } = fixture();
  assert(!planner.add(world, "missing").ok);
  assert(planner.add(world, arrival.id).ok);
  assert(!planner.add(world, arrival.id).ok);
  assert(!planner.move(world, arrival.id, -1).ok);
  assert(!planner.move(world, "missing", 1).ok);
  assert(!planner.remove(world, departure.id).ok);
  departure.scored.departed = true; assert(!isRunwayCandidate(departure));
  assert(!planner.add(world, departure.id).ok);
});

test("Landefreigabe sperrt den Flug an erster Stelle, die Rücknahme löst ihn", () => {
  const { world, planner, arrival, departure } = fixture();
  planner.add(world, departure.id);
  arrival.phase = "approach"; arrival.approach = { runwayId: "27", established: true }; arrival.landCleared = true;
  assert.deepEqual(planner.snapshot(world).map((item) => item.aircraftId), [arrival.id, departure.id]);
  assert(!planner.remove(world, arrival.id).ok);
  assert(!planner.move(world, arrival.id, 1).ok);
  assert(!planner.move(world, departure.id, -1).ok);
  arrival.landCleared = false;
  assert(planner.move(world, departure.id, -1).ok);
  assert(planner.remove(world, arrival.id).ok);
});

test("Abflüge auf der Piste stehen fest und dürfen starten", () => {
  const { world, planner, arrival, departure } = fixture();
  planner.add(world, arrival.id); departure.phase = "lineup";
  assert.equal(planner.snapshot(world)[0]!.aircraftId, departure.id);
  assert.equal(planner.blockReason(world, departure), undefined);
  assert(!planner.remove(world, departure.id).ok);
});

test("Der Plan hebt Belegung und Wirbelschleppen nicht auf", () => {
  const { world, planner, arrival, departure } = fixture();
  planner.add(world, departure.id); world.runwayOccupantId = arrival.id; arrival.phase = "landing";
  assert.equal(planner.blockReason(world, departure), undefined);
  assert.match(runwayBlockReason(world, departure)!, /ARR101.*belegt/);
  world.runwayOccupantId = null; departure.typeId = "AT72";
  world.lastRunwayUse = { callsign: "HEAVY1", typeId: "B77W", at: world.time };
  assert.match(runwayBlockReason(world, departure)!, /Wirbelschleppen/);
});

test("Erledigte und entfernte Flüge verschwinden sofort aus dem Plan", () => {
  const { world, planner, arrival, departure } = fixture();
  planner.add(world, arrival.id); planner.add(world, departure.id);
  arrival.scored.landed = true; arrival.phase = "landing";
  assert.equal(planner.snapshot(world)[0]!.aircraftId, departure.id);
  world.finish(departure);
  assert.equal(planner.snapshot(world).length, 0);
  assert.equal(planner.blockReason(world, arrival), undefined);
});

test("Durchstarten löscht den Platz, danach ist neues Einplanen möglich", () => {
  const { world, planner, arrival, departure } = fixture();
  arrival.phase = "approach"; arrival.approach = { runwayId: "27", established: true }; arrival.landCleared = true;
  planner.add(world, arrival.id); planner.add(world, departure.id);
  goAround(arrival, world);
  assert.deepEqual(planner.snapshot(world).map((item) => item.aircraftId), [departure.id]);
  assert.equal(world.score.goArounds, 1);
  assert(planner.add(world, arrival.id).ok);
  assert(planner.contains(world, arrival.id));
});

test("Wartende haben keine Prognose, Umordnen macht Startplätze frei", () => {
  const { world, planner, arrival, departure } = fixture();
  arrival.airHolding = true; departure.phase = "hold_short"; departure.controller = "TWR";
  planner.add(world, arrival.id); planner.add(world, departure.id);
  const waiting = planner.snapshot(world);
  assert.equal(waiting[0]!.useAt, null); assert.equal(waiting[1]!.useAt, null);
  assert.match(waiting[0]!.waitReason, /Wartet in der Luft/);
  planner.move(world, departure.id, -1);
  const changed = planner.snapshot(world);
  assert(Number.isFinite(changed[0]!.useAt)); assert.equal(changed[1]!.useAt, null);
  assert.equal(planner.blockReason(world, departure), undefined);
});

test("Prognose nutzt dieselben Wirbelschleppen-Werte", () => {
  const { world, planner, departure } = fixture();
  world.time = 200; departure.phase = "hold_short"; departure.typeId = "AT72"; departure.scheduledMovementAt = 250;
  world.lastRunwayUse = { callsign: "HEAVY1", typeId: "B77W", at: 200 };
  planner.add(world, departure.id);
  const entry = planner.snapshot(world)[0]!;
  assert.equal(wakeSeparationSec("B77W", "AT72"), 120);
  assert.equal(entry.readyAt, 200);
  assert.equal(entry.occupyAt, 320);
  assert(entry.useAt! >= 320 && entry.clearAt! > entry.useAt!);
  assert.equal(entry.delaySec, entry.useAt! - 250);
  assert.match(entry.waitReason, /Wirbelschleppen.*HEAVY1/);
});

test("Aufrollen und Start werden bei nahem Anflug auch ohne Landefreigabe abgelehnt", () => {
  const { world, arrival, departure } = fixture();
  departure.phase = "hold_short"; departure.controller = "TWR"; departure.pos = { ...world.idx.nodes.get(world.idx.holdingNode)!.pos };
  arrival.phase = "approach"; arrival.approach = { runwayId: "27", established: true }; arrival.landCleared = false;
  arrival.pos = { x: world.idx.runway.threshold.x + 9500, y: 0 }; arrival.gs = kt(180);
  for (const kind of ["lineup", "takeoff"] as const) {
    const result = confirmed(world, departure.id, { kind });
    assert(!result.ok); if (!result.ok) assert.match(result.reason, /ARR101.*Startfenster/);
    assert.match(world.commandOptions(departure).find((option) => option.command.kind === kind)!.disabledReason!, /ARR101.*Startfenster/);
  }
  assert.equal(departure.phase, "hold_short"); assert.equal(world.runwayOccupantId, null);
});

test("Ferner Anflug lässt das volle Fenster, Freigabe und Belegung klappen", () => {
  const { world, arrival, departure } = fixture();
  departure.phase = "hold_short"; departure.controller = "TWR"; departure.pos = { ...world.idx.nodes.get(world.idx.holdingNode)!.pos };
  arrival.phase = "approach"; arrival.approach = { runwayId: "27", established: true };
  arrival.pos = { x: world.idx.runway.threshold.x + 25000, y: 0 }; arrival.gs = kt(180);
  assert.equal(departureWindow(world, departure), null);
  assert(confirmed(world, departure.id, { kind: "takeoff" }).ok);
  assert.equal(departure.phase, "lineup"); assert.equal(world.runwayOccupantId, departure.id);
});

test("Das Fenster prüft jeden Anflug und den echten Restweg", () => {
  const { world, arrival, departure } = fixture();
  departure.phase = "hold_short"; departure.controller = "TWR";
  arrival.phase = "approach"; arrival.pos = { x: 30000, y: 0 }; arrival.gs = kt(160);
  const close = { ...arrival, id: "close", callsign: "CLOSE303", pos: { x: 10700, y: 0 } };
  world.aircraft.set(close.id, close);
  assert.equal(departureWindow(world, departure)?.callsign, close.callsign);
  const full = departurePreparationSec(world, departure);
  departure.phase = "lineup"; departure.route = null;
  assert(departurePreparationSec(world, departure) < full);
  world.aircraft.delete(close.id);
  assert.equal(departureWindow(world, departure), null);
});

test("Umordnen ändert Startfreigaben, Freigegebenes bleibt fest", () => {
  const { world, arrival, departure } = fixture();
  departure.phase = "hold_short"; departure.controller = "TWR";
  assert(world.changeRunwayPlan(arrival.id, "add").ok); assert(world.changeRunwayPlan(departure.id, "add").ok);
  const blocked = confirmed(world, departure.id, { kind: "takeoff" });
  assert(!blocked.ok); if (!blocked.ok) assert.match(blocked.reason, /Pistenplan ist erst ARR101/);
  assert(world.changeRunwayPlan(departure.id, "up").ok);
  assert(confirmed(world, departure.id, { kind: "takeoff" }).ok);
  assert(!world.changeRunwayPlan(departure.id, "remove").ok);
  assert.equal(world.snapshot().runwayPlan[0]!.committed, true);
});

test("Bei geschlossenem Fenster nennt der Plan den Grund, Durchstarten bleibt möglich", () => {
  const { world, arrival, departure } = fixture();
  departure.phase = "hold_short"; departure.controller = "TWR";
  arrival.phase = "approach"; arrival.approach = { runwayId: "27", established: true }; arrival.pos = { x: 9500, y: 0 }; arrival.gs = kt(180);
  world.changeRunwayPlan(departure.id, "add"); world.changeRunwayPlan(arrival.id, "add");
  const entry = world.snapshot().runwayPlan[0]!;
  assert.equal(entry.useAt, null); assert.equal(entry.occupyAt, null); assert.match(entry.waitReason, /ARR101.*Startfenster reicht nicht/);
  assert(confirmed(world, arrival.id, { kind: "goAround" }).ok);
  assert.deepEqual(world.snapshot().runwayPlan.map((item) => item.aircraftId), [departure.id]);
  assert(confirmed(world, departure.id, { kind: "takeoff" }).ok);
});

test("Belegung und Wirbelschleppen gehen als Grund vor Fenster und Plan", () => {
  const { world, arrival, departure } = fixture();
  departure.phase = "hold_short"; departure.controller = "TWR";
  arrival.phase = "approach"; arrival.pos = { x: 8000, y: 0 }; arrival.gs = kt(180); arrival.landCleared = true;
  world.changeRunwayPlan(arrival.id, "add"); world.changeRunwayPlan(departure.id, "add");
  const reserved = confirmed(world, departure.id, { kind: "takeoff" });
  assert(!reserved.ok); if (!reserved.ok) assert.match(reserved.reason, /belegt oder zur Landung reserviert/);
  arrival.landCleared = false; departure.typeId = "AT72"; departure.load = null;
  world.lastRunwayUse = { callsign: "HEAVY1", typeId: "B77W", at: world.time };
  const wake = confirmed(world, departure.id, { kind: "takeoff" });
  assert(!wake.ok); if (!wake.ok) assert.match(wake.reason, /Wirbelschleppen.*HEAVY1/);
});

test("Geschützter Endteil: erst Landung, dann Start, ohne Verstoß", () => {
  const { world, arrival, departure } = fixture();
  world.level.flights.push({ callsign: "FUTURE", airline: "Test", typeId: "A320", kind: "arr", atMin: 40 });
  departure.phase = "hold_short"; departure.controller = "TWR"; departure.pos = { ...world.idx.nodes.get(world.idx.holdingNode)!.pos };
  arrival.phase = "approach"; arrival.approach = { runwayId: "27", established: true }; arrival.controller = "TWR";
  arrival.pos = { x: 10700, y: 0 }; arrival.hdg = 270; arrival.gs = kt(180); arrival.targetGs = kt(180); arrival.altM = glideAltM(world.idx, arrival.pos); arrival.route = null;
  assert(!confirmed(world, departure.id, { kind: "takeoff" }).ok);
  for (let tick = 0; tick < 6000 && world.score.serviced + world.score.takeoffs < 2; tick++) {
    world.step(); if (tick % 20 === 0) botTick(world);
  }
  assert.equal(world.score.landings, 1); assert.equal(world.score.takeoffs, 1); assert.equal(world.score.serviced, 1);
  assert.equal(world.score.violations, 0); assert.equal(world.score.goArounds, 0);
  const movements = world.events.filter((event) => event.kind === "landing" || event.kind === "takeoff");
  assert.deepEqual(movements.map((event) => event.kind), ["landing", "takeoff"]);
});

test("Umordnen ändert die Prognose, Snapshots ändern keine Route", () => {
  const { world, planner, arrival, departure } = fixture();
  arrival.pos = { x: 25000, y: 6000 }; arrival.gs = kt(180);
  arrival.route = makeRoute([arrival.pos, { x: 19000, y: 6000 }]);
  departure.phase = "hold_short"; departure.scheduledMovementAt = 0;
  planner.add(world, arrival.id); planner.add(world, departure.id);
  const first = planner.snapshot(world), routeProgress = arrival.route.minS;
  planner.move(world, departure.id, -1);
  const second = planner.snapshot(world);
  assert(second.find((item) => item.aircraftId === departure.id)!.delaySec! < first.find((item) => item.aircraftId === departure.id)!.delaySec!);
  assert.equal(arrival.route.minS, routeProgress);
  second[0]!.callsign = "MUTATED";
  assert.equal(planner.snapshot(world)[0]!.callsign, departure.callsign);
});

test("Pushback, Rollen und Halten liefern Prognose oder klaren Wartegrund", () => {
  const { world, planner, departure } = fixture();
  planner.add(world, departure.id);
  assert(Number.isFinite(planner.snapshot(world)[0]!.useAt));
  departure.phase = "taxi_out"; departure.route = makeRoute([departure.pos, world.idx.nodes.get(world.idx.holdingNode)!.pos]);
  assert(Number.isFinite(planner.snapshot(world)[0]!.useAt));
  departure.holding = true;
  assert.equal(planner.snapshot(world)[0]!.useAt, null);
  assert.match(planner.snapshot(world)[0]!.waitReason, /Weiterrollen/);
});

console.log(`\nTests zum Pistenplan bestanden: ${passed}`);
