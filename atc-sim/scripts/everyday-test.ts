import assert from "node:assert/strict";
import { AIRPORTS } from "../src/data/airports";
import { getLevel, LEVELS } from "../src/data/levels";
import { setLanguage } from "../src/i18n";
import { isAirborne } from "../src/sim/aircraft";
import { botTick } from "../src/sim/bot";
import { decisionFlights, recommendedCommand } from "../src/sim/flow";
import { Rng } from "../src/sim/rng";
import { checkRules, fieldStatus, isNight, mayLand, mayTrain } from "../src/sim/rules";
import { restoreShift, saveShift } from "../src/sim/save";
import { createScenario } from "../src/sim/scenario";
import { rateShift } from "../src/sim/scoring";
import type { AirportDef, FlightPlanDef, LevelDef } from "../src/sim/types";
import { dropSec, VISITOR_ANSWER_SEC } from "../src/sim/visitors";
import { World } from "../src/sim/world";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const ids = ["heide-morning", "heide-noon", "heide-night"], shifts = ids.map(getLevel), [morning, noon, night] = shifts as [LevelDef, LevelDef, LevelDef];
const open = (item: LevelDef) => new World(item, { mode: "standard", safetyMode: "guarded" });
const until = (world: World, done: () => boolean, each?: () => void) => { for (let i = 0; i < 40_000 && !done(); i++) { assert.equal(world.status, "running"); world.step(); each?.(); } assert(done(), "Zustand nicht erreicht"); };
function finish(world: World, act: (world: World) => void = botTick, each?: () => void) { for (let i = 0; world.status === "running" && i < 40_000; i++) { world.step(); each?.(); if (i % 20 === 0) act(world); } return world; }
const grade = (world: World) => rateShift(world.score, world.level, "standard", "info").grade;
const at = (text: string) => { const [h, m] = text.split(":").map(Number); return h! * 60 + m!; };
const single = (base: LevelDef, clock: string, flight: Partial<FlightPlanDef>, extra: Partial<LevelDef> = {}): LevelDef => ({ ...base, id: "einzeln", startClockMin: at(clock), durationMin: 60, helicopters: undefined, jumps: undefined, targetMovements: 1, ppr: undefined, flights: [{ callsign: "D-EXAA", airline: "x", typeId: "SEP", kind: "arr", atMin: 0, entryFix: "DINSLAKEN", ...flight }], ...extra });
const asked = (world: World) => { until(world, () => world.aircraftList()[0]?.pilot?.requestedAt != null); return world.aircraftList()[0]!; };

test("Uhrzeiten: Betrieb, Voranmeldung, Lärmschutz und Nacht an ihren Grenzen", () => {
  const field = AIRPORTS.edld, quiet = { quiet: true, massKg: 700 }, loud = { quiet: false, massKg: 700 };
  for (const [clock, status] of [["05:59", "closed"], ["06:00", "ppr"], ["07:59", "ppr"], ["08:00", "open"], ["20:29", "open"], ["20:30", "ppr"], ["21:59", "ppr"], ["22:00", "closed"]] as const) assert.equal(fieldStatus(field.rules, at(clock)), status, clock);
  assert.equal(fieldStatus(field.rules, at("07:59") + 24 * 60), "ppr", "Auch nach Mitternacht"); assert.equal(mayLand(field, at("07:00"), false), false); assert.equal(mayLand(field, at("07:00"), true), true); assert.equal(mayLand(field, at("23:00"), true), false);
  assert.deepEqual(["08:59", "09:00", "12:59", "13:00", "15:00", "19:59", "20:00"].map((clock) => [mayTrain(field, at(clock), quiet), mayTrain(field, at(clock), loud)]), [[false, false], [true, true], [true, true], [true, false], [true, true], [true, true], [false, false]]);
  assert.equal(mayTrain(field, at("10:00"), { quiet: true, massKg: 2000 }), false); assert.equal(isNight(at("19:59")), false); assert.equal(isNight(at("20:00")), true); assert.equal(isNight(at("05:29")), true);
  assert.equal(fieldStatus(undefined, 0), "open"); assert.throws(() => checkRules({ ...field, rules: { hours: { regular: ["08:00", "7:00"], ppr: [] } } }), /ungültige Uhrzeit/);
});

test("Alle Flugplätze erlauben Nachtanflug, ein Schalter in der Datei verbietet ihn", () => {
  for (const airport of Object.values(AIRPORTS)) assert.equal(airport.rules?.nightApproach, true, airport.icao);
  const field = AIRPORTS.edld as AirportDef, kestrel = AIRPORTS.kestrel as AirportDef, before = [field.rules, kestrel.rules] as const;
  try {
    field.rules = { ...before[0], nightApproach: false }; kestrel.rules = { nightApproach: false };
    const ac = asked(open(single(night, "20:10", {}))); assert.equal(ac.pilot!.question, "landing"); assert.equal(ac.pilot!.allowed, false, "Regulär offen, aber dunkel");
    const late = { ...getLevel("morning-rush"), id: "nacht", startClockMin: at("21:00"), durationMin: 5 }, world = finish(new World(late), () => {}), arrivals = late.flights.filter((flight) => flight.kind === "arr" && flight.atMin < 5).length;
    assert(arrivals > 0); assert.equal(world.score.diverted, arrivals); assert.equal(world.aircraftList().filter((item) => item.kind === "arr").length, 0);
  } finally { field.rules = before[0]; kestrel.rules = before[1]; }
  assert.equal(finish(new World({ ...getLevel("morning-rush"), id: "nacht2", startClockMin: at("21:00"), durationMin: 5 }), () => {}).score.diverted, 0);
});

for (const [name, clock, registered, allowed] of [["angemeldet", "07:10", true, true], ["nicht angemeldet", "07:10", false, false], ["zu spät und nicht angemeldet", "20:40", false, false]] as const)
  test(`Landung um ${clock} Uhr, ${name}: Entscheidung zählt nach den Regeln`, () => {
    for (const granted of [true, false]) {
      const world = open(single(morning, clock, {}, { ppr: registered ? ["D-EXAA"] : [] })), ac = asked(world);
      assert.equal(recommendedCommand(world, ac), null, "Keine Empfehlung"); assert.equal(decisionFlights(world)[0]?.id, ac.id, "Steht trotzdem unter offenen Anfragen");
      assert.deepEqual(world.commandOptions(ac).map((option) => option.hotkey), ["J", "K"]); assert.equal(world.issue(ac.id, { kind: "fieldInfo" }).ok, false, "Nur Wind reicht hier nicht"); assert(world.issue(ac.id, { kind: "permit", granted }).ok);
      finish(world, () => {}); assert.equal(world.status, "finished"); assert.equal(world.score.ruleErrors, granted === allowed ? 0 : 1); assert.equal(world.score.landings, granted ? 1 : 0); assert.equal(world.score.diverted, granted ? 0 : 1);
    }
  });

test("In der regulären Zeit fragt niemand um Erlaubnis", () => { const world = open(single(morning, "10:00", {})), ac = asked(world); assert.equal(ac.pilot!.question, null); assert.equal(recommendedCommand(world, ac)?.command.kind, "fieldInfo"); });

test("Ohne Antwort dreht ein Unangemeldeter ab, ein Angemeldeter landet, beides ist eine verpasste Anfrage", () => {
  for (const registered of [true, false]) { const world = finish(open(single(morning, "07:10", {}, { ppr: registered ? ["D-EXAA"] : [] })), () => {}); assert.equal(world.status, "finished"); assert.equal(world.score.requestsMissed, 1); assert.equal(world.score.landings, registered ? 1 : 0); }
});

test("Platzrunden: zweimal aufsetzen und durchstarten, danach Abschlusslandung, keine Fehlanflüge", () => {
  for (const typeId of ["SEP", "SEPL", "UL"]) for (const runwayId of ["26", "08"]) {
    const world = open(single(morning, "10:00", { typeId, circuits: 2, entryFix: runwayId === "26" ? "DINSLAKEN" : "GLADBECK" }, { runwayId, wind: { dirDeg: runwayId === "26" ? 260 : 85, speedKt: 6 } })), ac = asked(world); assert.equal(ac.pilot!.question, "circuits"); assert(world.issue(ac.id, { kind: "permit", granted: true }).ok);
    let lifted = 0, low = false; finish(world, () => {}, () => { if (ac.pilot!.touchAndGo) { low = true; assert.equal(world.runwayOccupantId, ac.id); assert(Math.abs(ac.pos.y) < 90); } else if (low) { low = false; if (isAirborne(ac)) lifted++; } });
    assert.equal(world.status, "finished", `${typeId} ${runwayId}`); assert.equal(lifted, 2); assert.equal(world.score.landings, 1); assert.equal(world.score.goArounds, 0); assert.equal(world.score.violations, 0); assert(world.score.totalDelaySec < 400, `${world.score.totalDelaySec}`);
  }
});
test("Abgelehnte Platzrunden enden mit einer normalen Landung, ab 2000 kg immer", () => {
  const world = open(single(morning, "08:30", { circuits: 2, quiet: true })), ac = asked(world); world.issue(ac.id, { kind: "permit", granted: false }); finish(world, () => {}); assert.equal(world.score.ruleErrors, 0); assert.equal(world.score.landings, 1); assert(!world.events.some((event) => /durchgestartet/.test(event.text)));
  assert.equal(asked(open(single(morning, "10:00", { typeId: "MEP", entryFix: "GLADBECK", arrivalRoute: ["F26"], circuits: 1, quiet: true }))).pilot!.allowed, false);
});

test("Hubschrauber landet auf seiner Stelle, wartet und fliegt wieder ab, ohne Piste und ohne Nähe zu anderen", () => {
  const world = open(noon), pad = AIRPORTS.edld.heliport!.pad, stages: string[] = []; let closest = Infinity;
  finish(world, botTick, () => { const heli = world.visitors!.list.find((ac) => ac.visitor!.kind === "heli"); if (!heli) return; const { stage } = heli.visitor!; if (stages.at(-1) !== stage) stages.push(stage);
    assert([heli.pos.x, heli.pos.y, heli.altM, heli.hdg].every(Number.isFinite)); assert(heli.pos.y < -60, "Kreuzt nie die Rollbahn"); if (stage === "landed") assert(Math.hypot(heli.pos.x - pad.x, heli.pos.y - pad.y) < .1);
    for (const other of world.aircraftList()) closest = Math.min(closest, Math.max(Math.hypot(heli.pos.x - other.pos.x, heli.pos.y - other.pos.y), Math.abs(heli.altM - other.altM) * 3)); });
  assert.deepEqual(stages, ["inbound", "cleared", "approach", "landed", "leaving"]); assert(closest > 25, `Abstand ${Math.round(closest)} m`);
});

test("Solange Springer abgesetzt werden oder fallen, startet niemand", () => {
  let took = 0, seen = 0, highest = 0; const world = open(noon), before = new Map<string, string>(), zone = AIRPORTS.edld.dropZone!;
  finish(world, botTick, () => { for (const ac of world.aircraftList()) { if (before.get(ac.id) === "hold_short" && ac.phase !== "hold_short") { took++; assert(!world.visitors!.airClosed, `${ac.callsign} startet trotz Springern`); } before.set(ac.id, ac.phase); }
    const jumpers = world.visitors!.jumpers(world.time); seen = Math.max(seen, jumpers.length); for (const item of jumpers) { highest = Math.max(highest, item.heightM); assert(item.heightM >= 0 && Math.hypot(item.pos.x - zone.x, item.pos.y - zone.y) < 700); if (item.heightM < 100) assert(item.pos.y > 250, "Weit weg von der Piste"); } });
  assert.equal(took, 6); assert.equal(seen, 6); assert(highest > 2900);
});

test("Absprung verschieben: nach zwei Minuten kommt die Frage wieder, ohne Antwort wird abgesetzt", () => {
  const world = open({ ...noon, id: "sprung", helicopters: undefined, jumps: [{ callsign: "D-EXJP", atMin: .5, jumpers: 4 }], flights: noon.flights.filter((flight) => flight.atMin > 10) }); until(world, () => !!world.visitors!.list[0]?.visitor!.wants); const plane = world.visitors!.list[0]!;
  assert.equal(recommendedCommand(world, plane), null, "Der Zeitpunkt ist deine Entscheidung"); assert.equal(world.issue(plane.id, { kind: "heli" }).ok, false); assert(world.issue(plane.id, { kind: "drop", now: false }).ok); until(world, () => plane.visitor!.stage === "waiting"); const since = world.time; assert.equal(world.visitors!.airClosed, false);
  until(world, () => !!plane.visitor!.wants); assert(world.time - since >= 120); const again = world.time; until(world, () => world.visitors!.jumpers(world.time).length > 0); assert(world.time - again >= VISITOR_ANSWER_SEC); assert.equal(world.score.requestsMissed, 1);
  const out = world.time; until(world, () => !world.visitors!.airClosed); assert(Math.abs(world.time - out - dropSec(4)) < 1);
});

/** Schwarze Heide with other rules for a moment */
function changed(change: Partial<AirportDef>, run: () => void): void { const field = AIRPORTS.edld as AirportDef, before = { ...field }; try { Object.assign(field, change); run(); } finally { for (const key of Object.keys(change)) delete (field as unknown as Record<string, unknown>)[key]; Object.assign(field, before); } }

test("Jets nur als Ambulanzflug, und nur Starts, die in die verfügbare Startstrecke passen", () => changed({ rules: { jets: "ambulance" }, runways: AIRPORTS.edld.runways.map((runway) => ({ ...runway, toraM: 400 })) }, () => {
  const jet: Partial<FlightPlanDef> = { typeId: "E190", arrivalRoute: ["F26"] }; assert.throws(() => open(single(morning, "10:00", jet)), /Ambulanzflug/); open(single(morning, "10:00", { ...jet, ambulance: true })); open(single(morning, "10:00", {}));
  const start = (typeId: string) => open({ ...single(morning, "10:00", {}), flights: [{ callsign: "D-GXAA", airline: "D-GXAA", typeId, kind: "dep", atMin: 1, standId: "P1" }] }); assert.throws(() => start("MEP"), /zu kurz/); start("SEP");
}));

test("Ohne Flugleitung entscheiden Piloten selbst, nichts zählt als verpasst, danach geht es normal weiter", () => changed({ rules: { hours: { regular: ["08:00", "20:30"], ppr: [["06:00", "08:00"]] }, unattended: [["06:00", "07:30"], ["12:00", "12:30"]] } }, () => {
  for (const [clock, ppr, landings] of [["12:00", [], 1], ["06:30", ["D-EXAA"], 1], ["06:30", [], 0]] as const) {
    const world = open(single(morning, clock, {}, { ppr: [...ppr] })); assert(world.unattended); let offered = 0; finish(world, () => {}, () => { if (world.unattended) for (const ac of world.everyone()) offered += world.commandOptions(ac).length; });
    assert.equal(world.status, "finished"); assert.equal(offered, 0); assert.equal(world.score.requestsMissed, 0, clock); assert.equal(world.score.landings, landings, `${clock} ${ppr.length}`);
  }
  const world = open(single(morning, "12:28", { atMin: 4 })), ac = asked(world); assert.equal(world.unattended, false); assert(world.commandOptions(ac).length > 0);
}));

test("Luftraum über dem Platz: Kleinflugzeuge bleiben darunter, auch bei viel Verkehr", () => {
  const seeds = Array.from({ length: 6 }, (_, variant) => variant + 1), top = (space: boolean) => { let highest = 0; changed(space ? { rules: { airspace: { floorFt: 1500, radiusM: 3000 } } } : { rules: {} }, () => { for (const variant of seeds) for (const windDirDeg of [270, 90]) {
    const world = open(createScenario({ airport: "edld", startClockMin: 600, traffic: "high", windDirDeg, windKt: 8, sight: "clear", variant })); finish(world, botTick, () => { for (const ac of world.aircraftList()) if (ac.phase !== "approach" && Math.hypot(ac.pos.x, ac.pos.y) < 2800) highest = Math.max(highest, ac.altM); }); assert.equal(world.status, "finished", `${variant} ${windDirDeg}`); assert.equal(world.score.violations, 0);
  } }); return highest; };
  assert(top(true) < 1500 * .3048); assert(top(false) > 1500 * .3048, "Ohne Regel steigen sie höher");
});

test("Hubschrauberstrecken: eigener Weg, bei Segelflug gesperrt, Motorflug hat Vorrang", () => {
  const base = AIRPORTS.edld.heliport!, routes = [{ name: "NORD", hold: { x: -254, y: -1400 } }, { name: "OST", hold: { x: 900, y: -900 }, notWithGliders: true }];
  changed({ heliport: { ...base, routes, yields: true } }, () => {
    const plan = (route?: string): LevelDef => ({ ...noon, id: "strecke", jumps: undefined, helicopters: [{ callsign: "D-HXQA", atMin: 1, stayMin: 2, route }] }); assert.throws(() => open(plan("WEST")), /gibt es nicht/); assert.throws(() => open({ ...plan("OST"), gliders: shifts.concat(LEVELS as typeof shifts).find((item) => item.gliders?.length)!.gliders }), /Segelflug/);
    for (const route of routes) {
      const world = open(plan(route.name)); let near = Infinity, landed = false, waited = false, before = "";
      finish(world, botTick, () => { const heli = world.visitors!.list[0]; if (!heli) return; near = Math.min(near, Math.hypot(heli.pos.x - route.hold.x, heli.pos.y - route.hold.y)); const { stage } = heli.visitor!; landed ||= stage === "landed"; waited ||= !!heli.blockedBy;
        if (before === "cleared" && stage === "approach") assert(!world.aircraftList().some((ac) => ["lineup", "takeoff", "landing"].includes(ac.phase)), "Motorflug zuerst"); before = stage; });
      assert(landed, route.name); assert(near < 260, `${route.name} ${near}`); assert(waited, `${route.name} musste nie warten`); assert.equal(world.visitors!.list.length, 0);
    }
  });
});

for (const item of shifts) test(`${item.id}: gut geführt Note S, ohne Antworten schlechter, immer Ja ebenfalls`, () => {
  const good = finish(open(item)), idle = finish(open(item), () => {}), yes = finish(open(item), (world) => { for (const ac of world.everyone()) { const [option] = world.commandOptions(ac); if (option && !ac.pendingClearance && !option.disabledReason) world.issue(ac.id, option.command); } });
  console.log(`  ${Math.round(good.time / 60)} min, ${JSON.stringify(good.score)}\n  ohne: ${grade(idle)}, immer Ja: ${grade(yes)} (${yes.score.ruleErrors} Fehler)`);
  assert.equal(good.status, "finished"); assert.equal(good.score.landings + good.score.takeoffs + good.score.diverted, item.flights.length); assert.equal(grade(good), "S"); assert.equal(idle.status, "finished"); assert(["B", "C"].includes(grade(idle)), grade(idle)); assert(yes.score.ruleErrors >= 1); assert.notEqual(grade(yes), "S");
});

test("60 zufällige Schichten mit Platzrunden, Hubschraubern und Springern laufen ohne Stillstand durch", () => {
  for (let n = 0; n < 60; n++) {
    const rng = new Rng(900 + n), base = shifts[n % 3]!, east = n % 2 === 1, shake = (spread: number) => (rng.next() - .5) * spread;
    const flights = base.flights.map((flight) => ({ ...flight, atMin: Math.max(0, flight.atMin + shake(3)), ...(flight.kind === "arr" && { circuits: flight.typeId === "MEP" ? flight.circuits : Math.floor(rng.next() * 3), ...(flight.typeId === "MEP" ? { entryFix: east ? "DINSLAKEN" : "GLADBECK", arrivalRoute: [east ? "F08" : "F26"] } : { entryFix: ["DINSLAKEN", "BOTTROP", "GLADBECK"][Math.floor(rng.next() * 3)]! }) }) }));
    const world = finish(open({ ...base, id: `alltag-${n}`, runwayId: east ? "08" : "26", wind: { dirDeg: east ? 85 : 260, speedKt: 6 }, durationMin: 90, flights, startClockMin: n % 4 === 3 ? at("10:00") : base.startClockMin, jumps: n % 3 === 1 ? [{ callsign: "D-EXJP", atMin: 5 + rng.next() * 10, jumpers: 5 }] : undefined }));
    assert.equal(world.status, "finished", `Schicht ${n}: ${world.failureReason}`); assert.equal(world.score.violations, 0, `Schicht ${n}`); assert.equal(world.score.landings + world.score.takeoffs + world.score.diverted, flights.length, `Schicht ${n}: nicht alle Flüge fertig`); assert.equal(world.score.ruleErrors, 0);
  }
});

test("Laden setzt Springer, Hubschrauber und Platzrunden exakt fort", () => {
  for (const [item, when] of [[noon, (world: World) => world.visitors!.jumpers(world.time).length > 2], [noon, (world: World) => world.aircraftList().some((ac) => ac.pilot?.touchAndGo)], [night, (world: World) => world.visitors!.list.some((ac) => ac.visitor!.stage === "approach")]] as const) {
    const world = open(item); let i = 0; until(world, () => when(world), () => { if (i++ % 20 === 0) botTick(world); });
    const loaded = restoreShift(JSON.parse(JSON.stringify(saveShift(world, item.id, 1))), item); assert(loaded.ok); assert.deepEqual(loaded.world.snapshot().aircraft, world.snapshot().aircraft); assert.deepEqual(loaded.world.visitors!.jumpers(loaded.world.time), world.visitors!.jumpers(world.time));
    finish(world); finish(loaded.world); assert.deepEqual(loaded.world.score, world.score);
  }
});

test("Schichten ohne Hubschrauber und Springer bleiben ohne, falsche Angaben fallen auf", () => {
  for (const level of LEVELS) if (!level.helicopters && !level.jumps) assert.equal(new World(level).visitors, null);
  assert.throws(() => new World({ ...getLevel("morning-rush"), helicopters: noon.helicopters }), /keine Landestelle/); assert.throws(() => new World({ ...getLevel("morning-rush"), jumps: noon.jumps }), /keine Sprungzone/); assert.throws(() => new World({ ...getLevel("heide-gliders"), jumps: noon.jumps }), /nicht in derselben Schicht/);
});
console.log(`\n${passed} Alltagstests bestanden`);
