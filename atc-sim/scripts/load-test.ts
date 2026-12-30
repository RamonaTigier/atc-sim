import assert from "node:assert/strict";
import { AIRCRAFT_TYPES, getType } from "../src/data/aircraft-types";
import { getAirport, REAL_AIRPORTS } from "../src/data/airports";
import { LEVELS } from "../src/data/levels";
import { setLanguage, T } from "../src/i18n";
import { spawnDeparture } from "../src/sim/aircraft";
import { botTick } from "../src/sim/bot";
import { ON_TIME_SEC, cargoKg, drawLoad, drawTurnaround, onBoard, payloadKg, temperatureOf } from "../src/sim/load";
import { landingFactor, landingRollM, takeoffAvailableM, takeoffFactor, takeoffRollM, usualMassKg, type Conditions } from "../src/sim/performance";
import { conditionsFor } from "../src/sim/runway";
import { restoreShift, saveShift } from "../src/sim/save";
import { createScenario, createSeedShift, DEFAULT_SCENARIO } from "../src/sim/scenario";
import type { LevelDef } from "../src/sim/types";
import { World } from "../src/sim/world";

/** Loads, ground rolls and boarding */
let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const near = (value: number, wanted: number, what: string) => assert(Math.abs(value / wanted - 1) < .02, `${what}: ${value.toFixed(3)} statt ${wanted}`);
const plain: Conditions = { temperatureC: 15, rain: 0, surface: "asphalt", headwindKt: 0 };
const shift = (flights: LevelDef["flights"], extra: Partial<LevelDef> = {}): LevelDef => ({ id: "probe", name: "Probe", airportId: "edld", startClockMin: 660, durationMin: 40, runwayId: "26", wind: { dirDeg: 265, speedKt: 5 }, maxAircraft: 8, targetMovements: 1, flights, ...extra });
const open = (level: LevelDef) => new World(level, { mode: "standard", safetyMode: "guarded" });

test("Jeder Einfluss wirkt wie im Lastenheft", () => {
  for (const id of ["UL", "SEP", "MEP", "A320", "B77W"]) {
    const type = getType(id), off = usualMassKg(type, "takeoff")!, on = usualMassKg(type, "landing")!;
    near(takeoffFactor(type, { ...plain, massKg: off }), 1, id); near(takeoffFactor(type, { ...plain, massKg: off * 1.1 }), 1.2, `${id} Gewicht Start`); near(landingFactor(type, { ...plain, massKg: on * 1.1 }), 1.1, `${id} Gewicht Landung`);
    near(takeoffFactor(type, { ...plain, temperatureC: 25 }), 1.1, "Wärme Start"); near(landingFactor(type, { ...plain, temperatureC: 25 }), 1.05, "Wärme Landung");
    for (const [surface, rain, start, landing] of [["grass", 0, 1.2, 1.15], ["grass", .5, 1.3, 1.35], ["asphalt", .5, 1, 1.15]] as const) { near(takeoffFactor(type, { ...plain, surface, rain }), start, `${surface} ${rain} Start`); near(landingFactor(type, { ...plain, surface, rain }), landing, `${surface} ${rain} Landung`); }
    near(takeoffRollM(id, plain), type.takeoffRollM!, "Grundwert"); assert(takeoffRollM(id, { ...plain, headwindKt: 15 }) < type.takeoffRollM!); assert(landingRollM(id, { ...plain, headwindKt: 15 }) < landingRollM(id, plain));
  }
});
test("Nie überladen: über tausend Flüge, jeder passt auf seine Piste", () => {
  const seen = new Set<string>(); let flights = 0, freight = 0, empty = 0;
  for (const airport of [...REAL_AIRPORTS, "kestrel"] as const) for (let seed = 0; seed < 40; seed++) {
    const level = createSeedShift(airport, `last-${seed}`), runway = getAirport(airport).runways.find((item) => item.id === level.runwayId)!;
    for (const flight of level.flights) {
      const load = drawLoad(level, flight)!, type = getType(flight.typeId).load!; flights++; seen.add(flight.typeId); freight += Number(load.freightKg > 0); empty += Number(load.pax === 0);
      assert(load.pax >= 0 && load.pax <= type.seats, flight.callsign); assert(load.massKg <= (flight.kind === "arr" ? type.landingKg ?? type.maxKg : type.maxKg), `${flight.callsign} ${flight.typeId}: ${load.massKg} kg`);
      assert.equal(load.massKg, type.emptyKg + payloadKg(load) + load.fuelKg); assert.equal(cargoKg(load), load.freightKg + load.mailKg); if (!type.mailKg) assert.equal(load.mailKg, 0); if (!type.freightKg) assert.equal(load.freightKg, 0);
      if (flight.kind === "dep") assert(takeoffRollM(flight.typeId, { massKg: load.massKg, temperatureC: temperatureOf(level), rain: 0, surface: "asphalt", headwindKt: level.wind.speedKt * Math.cos((level.wind.dirDeg - runway.hdg) * Math.PI / 180) }) <= takeoffAvailableM(runway) * 1.02, `${level.seed} ${flight.callsign}`);
      assert.deepEqual(drawLoad(level, flight), load, "gleicher Seed, gleiche Beladung");
    }
  }
  assert(flights > 1000, `${flights}`); assert(seen.size >= 9); assert(freight > 100 && empty > 20);
  assert(Object.values(AIRCRAFT_TYPES).every((type) => type.load && type.load.emptyKg < type.load.maxKg));
});
test("Temperatur: nachts kühler als am Nachmittag, gemessene Werte gelten", () => {
  const mean = (clock: number) => { let sum = 0; for (let i = 0; i < 60; i++) sum += temperatureOf(shift([], { seed: `t${i}`, startClockMin: clock })); return sum / 60; };
  assert(mean(15 * 60) > mean(5 * 60) + 7); assert(mean(15 * 60) > mean(22 * 60)); assert.equal(temperatureOf(shift([], { temperatureC: -7 })), -7);
  assert.equal(open(shift([{ callsign: "D-EAXQ", airline: "x", typeId: "SEP", kind: "dep", atMin: 0, standId: "P1" }], { temperatureC: 31 })).temperatureC, 31);
});
test("Schwer und heiß rollt länger als leicht und kühl", () => {
  const roll = (temperatureC: number, massKg: number) => {
    const world = open(shift([{ callsign: "D-EAXQ", airline: "x", typeId: "SEP", kind: "dep", atMin: 0, standId: "P1" }], { temperatureC, wind: { dirDeg: 265, speedKt: 0 } })); let from = 0, rolled = 0, phase = "";
    for (let i = 0; world.status === "running" && i < 12_000 && !rolled; i++) { world.step(); if (i % 20 === 0) botTick(world); const ac = world.aircraftList()[0]; if (!ac) continue; ac.load!.massKg = massKg; if (ac.phase === "takeoff" && phase !== "takeoff") from = ac.pos.x; if (ac.phase === "departure" && phase === "takeoff") rolled = Math.abs(ac.pos.x - from); phase = ac.phase; }
    return rolled;
  };
  const cool = roll(5, 930), hot = roll(30, 1150); assert(cool > 230 && cool < 330, `${cool}`); assert(hot > 470 && hot < 560, `${hot}`);
});
test("Boarding: vorher kein Pushback und kein Funkruf, die Verspätung zählt nicht", () => {
  const callsigns = Array.from({ length: 40 }, (_, i) => `D-E${String.fromCharCode(65 + i % 26)}${String.fromCharCode(65 + Math.floor(i / 26))}Q`), paces = callsigns.map((callsign) => drawTurnaround(shift([]), { callsign, typeId: "SEP" }));
  assert.deepEqual(new Set(paces.map((item) => item.pace)), new Set(["quick", "normal", "slow"])); assert(paces.every((item) => (item.pace === "quick") === (item.boardSec === 0) && item.offSec > 30));
  const late = callsigns[paces.findIndex((item) => item.pace === "slow")]!, world = open(shift([{ callsign: late, airline: "x", typeId: "SEP", kind: "dep", atMin: 0, standId: "P1" }]));
  world.step(); const ac = world.aircraftList()[0]!, end = ac.turnaround!.endsAt; assert(end > 60); assert.equal(ac.excused!.plannedAt, 480); assert(Math.abs(ac.scheduledMovementAt - 480 - end) < 1);
  while (world.time < end - 1) { world.step(); assert.equal(ac.phase, "parked"); assert.equal(ac.pilot!.requestedAt, null); }
  while (ac.phase === "parked") { world.step(); if (Math.round(world.time * 10) % 20 === 0) botTick(world); assert(world.time < end + 200); } assert.equal(ac.turnaround, null);
  while (world.status === "running") { world.step(); if (Math.round(world.time * 10) % 20 === 0) botTick(world); } const made = world.snapshot().events.filter((event) => event.text === T.event.madeUp);
  assert.equal(made.length, 1, "pünktlich trotz Boarding bringt Extrapunkte"); assert.equal(made[0]!.points, 10); assert(ON_TIME_SEC === 180);
  // With a controller the crew refuses to be pushed back while passengers board.
  const tower = open(LEVELS.find((level) => level.id === "peak-flow")!); let refused = false;
  for (let i = 0; i < 9000 && !refused; i++) { tower.step(); for (const waiting of tower.aircraftList()) if (waiting.turnaround?.stage === "boarding" && waiting.controller !== "DEL") { const answer = tower.issue(waiting.id, { kind: "pushback", hdg: 180 }); refused = !answer.ok && /Boarding/.test(answer.reason); } else if (waiting.controller === "DEL") tower.issue(waiting.id, { kind: "clearance" }); }
  assert(refused);
});
test("Übungen haben kein langes Boarding", () => { for (const level of LEVELS.filter((item) => item.lesson)) for (const flight of level.flights) assert.equal(drawTurnaround(level, flight).boardSec, 0); });
test("Reicht die Piste nicht, wartet die Crew mit Grund", () => {
  const world = open(shift([{ callsign: "D-GAXQ", airline: "x", typeId: "MEP", kind: "dep", atMin: 0, standId: "P1" }])), ac = spawnDeparture(world, { id: "x", callsign: "D-GAXQ", airline: "x", typeId: "MEP", kind: "dep", standId: "P1" })!;
  world.aircraft.set("x", ac); ac.phase = "hold_short"; ac.turnaround = null; ac.pos = { ...world.idx.nodes.get(world.idx.holdingNode)!.pos }; ac.groundNodeId = world.idx.holdingNode; ac.load!.massKg *= 1.8; world.level.wind = { dirDeg: 85, speedKt: 45 }; world.step(); ac.phase = "hold_short";
  assert(takeoffRollM("MEP", conditionsFor(world, ac)) > takeoffAvailableM(world.idx.runway)); for (let i = 0; i < 200; i++) world.step(); assert.equal(ac.phase, "hold_short"); assert.match(ac.blockedBy ?? "", /Startstrecke \d+ m, verfügbar sind \d+ m/);
});
test("Beladung und Boarding stehen nach dem Laden genauso da", () => {
  const level = createScenario({ ...DEFAULT_SCENARIO, airport: "edld", traffic: "high" }), world = open(level); for (let i = 0; i < 4000; i++) { world.step(); if (i % 20 === 0) botTick(world); }
  const back = restoreShift(JSON.parse(JSON.stringify(saveShift(world, level.id, 0))), level); assert(back.ok); const view = (item: World) => item.aircraftList().map((ac) => [ac.callsign, ac.load, ac.turnaround, ac.excused, ac.scheduledMovementAt]);
  assert.deepEqual(view(back.world), view(world)); assert.equal(back.world.temperatureC, world.temperatureC);
});
test("PAX und PLD zählen beim Boarding hoch und beim Aussteigen herunter", () => {
  const load = { ...drawLoad(shift([]), { callsign: "SKY1", typeId: "A320", kind: "dep" })!, pax: 120, paxKg: 11_400, freightKg: 2_000, mailKg: 300 }, base = { kind: "dep" as const, phase: "parked" as const, scored: { landed: false, departed: false }, load };
  const at = (stage: "boarding" | "unloading", time: number) => onBoard({ ...base, kind: stage === "boarding" ? "dep" : "arr", turnaround: { stage, startedAt: 100, endsAt: 300 } }, time), row = (item: typeof load) => [item.pax, item.freightKg, item.mailKg];
  assert.deepEqual(row(at("boarding", 100)), [0, 0, 0]); assert.deepEqual(row(at("boarding", 300)), [120, 2_000, 300]); assert.deepEqual(row(at("unloading", 100)), [120, 2_000, 300]); assert.deepEqual(row(at("unloading", 300)), [0, 0, 0]);
  let last = -1, gone = 121; for (let time = 100; time <= 300; time += 5) { const up = at("boarding", time), down = at("unloading", time); assert(up.pax >= last && down.pax <= gone); assert(payloadKg(up) <= payloadKg(load)); last = up.pax; gone = down.pax; } assert.equal(at("boarding", 200).freightKg, 1_000);
  assert.deepEqual(row(onBoard({ ...base, turnaround: null }, 500)), [120, 2_000, 300]); assert.deepEqual(row(onBoard({ ...base, kind: "arr", scored: { landed: true, departed: false }, turnaround: null }, 500)), [0, 0, 0]);
});

console.log(`\n${passed} Prüfungen zu Beladung und Strecken bestanden`);
