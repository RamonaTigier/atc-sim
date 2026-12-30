import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AIRPORTS, REAL_AIRPORTS, getAirport, modeChoice, radioChoice } from "../src/data/airports";
import { getLevel, LEVELS } from "../src/data/levels";
import { setLanguage } from "../src/i18n";
import { buildAirport, standFits } from "../src/sim/airport";
import { botTick } from "../src/sim/bot";
import { DEFAULT_SCENARIO, createScenario, createSeedShift } from "../src/sim/scenario";
import { Rng } from "../src/sim/rng";
import { restoreShift, saveShift } from "../src/sim/save";
import { rateShift } from "../src/sim/scoring";
import type { FlightPlanDef, LevelDef } from "../src/sim/types";
import { circuitLeg, joinsCircuit } from "../src/sim/circuit";
import { isAirborne } from "../src/sim/aircraft";
import { alongRunway, lateralOffset } from "../src/sim/airport";
import { World } from "../src/sim/world";
import { spokenText } from "../src/ui/speech";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const field = AIRPORTS.edld, shifts = LEVELS.filter((level) => level.airportId === "edld"), read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const open = (level: LevelDef) => new World(level, { mode: "standard", safetyMode: "guarded" });
function finish(world: World, act: (world: World) => void = botTick) { for (let i = 0; world.status === "running" && i < 40_000; i++) { world.step(); if (i % 20 === 0) act(world); } return world; }
const grade = (world: World) => rateShift(world.score, world.level, "standard", world.idx.radio.service).grade;

test("Schwarze Heide: beide Betriebsrichtungen haben Rollhalt, Aufrollpunkt und Verfahren", () => {
  const east = buildAirport(field, "08"), west = buildAirport(field, "26");
  assert.notEqual(east.runway.holding, west.runway.holding); assert.notEqual(east.runway.lineup, west.runway.lineup);
  assert.deepEqual([east.runway.circuit?.side, west.runway.circuit?.side], ["right", "left"], "Platzrunde liegt immer südlich");
  for (const runway of field.runways) { assert.equal(runway.lengthM, 1400); assert.equal(runway.displacedM, 100); assert(Math.abs(Math.hypot(runway.end.x - runway.threshold.x, runway.end.y - runway.threshold.y) - 1400) < 3); }
  assert.equal(west.radio.service, "info"); assert.equal(west.radio.mhz("INFO").trim(), "122.705");
});

test("Kartendaten nennen Quelle und Lizenz, die Hinweise liegen bei", () => {
  assert.equal(field.source?.license, "ODbL-1.0"); assert.match(field.source!.attribution, /OpenStreetMap/); assert.match(field.source!.url, /openstreetmap\.org\/copyright/);
  for (const file of ["../../LICENSE", "../src/data/airports/LICENSE.md", "../../README.md", "../../README.en.md"]) { const text = read(file); assert.match(text, /OpenStreetMap/, file); assert.match(text, /ODbL|Open Database License/, file); }
  assert.match(read("../../LICENSE"), /^MIT License\r?\n\r?\nCopyright \(c\) 2026 starlake4G\r?\n/m);
});

test("Keine Firmen, Vereine, Telefonnummern oder Adressen in den Flughafendaten", () => {
  for (const file of ["../src/data/airports/edld.json"]) {
    const text = read(file); assert.doesNotMatch(text, /GmbH|mbH|e\. ?V\.|verein|gemeinschaft|gesellschaft|aircraft\.com|"(name|operator|phone|email|website|addr[^"]*)":\s*"[^"]*(www|@|\+49)|\+49|@/i, file);
  }
});

test("Gebäude stehen nirgends auf Rollwegen, Parkpositionen oder Rollspuren", () => {
  const scenery = field.scenery!;
  assert(scenery.buildings.length > 30 && scenery.woods.length > 0 && scenery.fields.length > 0);
  for (const { outline } of [...scenery.buildings, ...scenery.fields]) for (const p of outline) assert(Number.isFinite(p.x) && Number.isFinite(p.y));
  // Nothing may stand where aircraft taxi, land or park.
  const inside = (x: number, y: number, ring: { x: number; y: number }[]) => ring.reduce((hit, a, i) => { const b = ring[(i + 1) % ring.length]!; return (a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x ? !hit : hit; }, false);
  const spots = [...field.nodes.map((node) => ({ id: node.id, ...node.pos })), ...field.stands.map((stand) => ({ id: stand.id, ...stand.pos }))];
  for (const edge of field.edges) { const a = field.nodes.find((node) => node.id === edge.a)!.pos, b = field.nodes.find((node) => node.id === edge.b)!.pos; for (const t of [.25, .5, .75]) spots.push({ id: `${edge.a}-${edge.b}`, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
  for (const spot of spots) for (const { outline } of scenery.buildings) assert(!inside(spot.x, spot.y, outline), `${spot.id} liegt in einem Gebäude`);
});

for (const level of shifts) test(`${level.id}: mit Auskünften Note S ohne Verstoß, ohne Antworten schlechter`, () => {
  const good = finish(open(level)), idle = finish(open(level), () => {});
  assert.equal(good.status, "finished"); assert.equal(good.score.violations, 0); assert.equal(good.score.goArounds, 0); assert.equal(good.score.landings + good.score.takeoffs + good.score.diverted, level.flights.length); assert.equal(grade(good), "S");
  assert.equal(idle.status, "finished"); assert(!"SA".includes(grade(idle)), grade(idle));
});

test("Platzrunde: Ultraleichte und Einmotorige fliegen sie immer südlich, ab 2 t geht es direkt", () => {
  assert.deepEqual(["UL", "SEP", "SEPL", "MEP"].map((id) => joinsCircuit(buildAirport(field, "26"), id)), [true, true, true, false]);
  for (const level of shifts) {
    const world = open(level), seen = new Map<string, Set<string>>();
    for (let i = 0; world.status === "running" && i < 40_000; i++) {
      world.step(); if (i % 20) continue; botTick(world);
      for (const ac of world.aircraftList()) if (ac.kind === "arr" && isAirborne(ac)) {
        const leg = circuitLeg(ac) ?? ac.phase, legs = seen.get(ac.callsign) ?? new Set(); legs.add(leg); seen.set(ac.callsign, legs);
        if (leg !== "downwind") continue;
        assert(ac.pos.y < -1000, `${ac.callsign} fliegt nördlich`); assert(alongRunway(world.idx, ac.pos) > -5600); assert(Math.abs(lateralOffset(world.idx, ac.pos)) < 2300);
        assert(ac.altM > 300 && ac.altM < 700, `${ac.callsign}: ${ac.altM}`);
      }
    }
    const arrivals = level.flights.filter((item) => item.kind === "arr"), landed = arrivals.filter((item) => seen.get(item.callsign)!.has("approach")); assert.equal(arrivals.length - landed.length, world.score.diverted, "Nur Abgewiesene fliegen keine Platzrunde");
    for (const flight of landed) assert.deepEqual([...seen.get(flight.callsign)!], flight.typeId === "MEP" ? ["arrival", "approach"] : ["joining", "downwind", "base", "approach"], flight.callsign);
  }
});

test("Zu dicht am Vordermann: Pilot verlängert den Gegenanflug und meldet es", () => {
  const world = finish(open(getLevel("heide-weekend"))), calls = world.radio.map((line) => line.text);
  assert(calls.some((text) => /^Gegenanflug Piste 26$/.test(text))); assert(calls.some((text) => /^Verlängern Gegenanflug, folgen D-/.test(text)));
});

test("40 zufällige Schichten auf 08 und 26 laufen ohne Stillstand und Kollision durch", () => {
  const plans: Record<string, string[]> = { "26": ["DINSLAKEN", "BOTTROP"], "08": ["GLADBECK", "BOTTROP"] };
  for (let n = 0; n < 40; n++) {
    const rng = new Rng(7000 + n), pick = <V,>(list: V[]) => list[Math.floor(rng.next() * list.length)]!, runwayId = n % 2 ? "08" : "26", flights: FlightPlanDef[] = [], free = ["P1", "P2", "P3", "P4", "W1", "W2"];
    for (let i = 0, at = 0; i < 12; i++, at += 1.2 + rng.next() * 1.6) {
      const typeId = pick(["UL", "SEP", "SEPL", "MEP"]), callsign = `D-${typeId === "UL" ? "M" : typeId === "MEP" ? "G" : "E"}X${String.fromCharCode(65 + n % 26, 65 + i)}`, departs = free.length > 2 && rng.next() < .45;
      if (departs) flights.push({ callsign, airline: callsign, typeId, kind: "dep", atMin: at, standId: free.shift()! });
      else { const direct = typeId === "MEP", entryFix = direct ? runwayId === "26" ? "GLADBECK" : "DINSLAKEN" : pick(plans[runwayId]!), arrivalRoute = direct ? [`F${runwayId}`] : undefined; flights.push({ callsign, airline: callsign, typeId, kind: "arr", atMin: at, entryFix, arrivalRoute }); }
    }
    const world = finish(open({ ...getLevel("heide-weekend"), id: `zufall-${n}`, runwayId, wind: { dirDeg: runwayId === "26" ? 250 : 90, speedKt: 8 }, durationMin: 60, flights, targetMovements: 12 }));
    assert.equal(world.status, "finished", `Schicht ${n}`); assert.equal(world.score.violations, 0, `Schicht ${n}`); assert.equal(world.score.landings + world.score.takeoffs, 12, `Schicht ${n}: nicht alle Flüge fertig`);
  }
});

test("Laden setzt eine Schicht auf Schwarze Heide exakt fort", () => {
  const level = getLevel("heide-east"), world = open(level); for (let i = 0; i < 6000; i++) { world.step(); if (i % 20 === 0) botTick(world); }
  const loaded = restoreShift(JSON.parse(JSON.stringify(saveShift(world, level.id, 1))), level); assert(loaded.ok);
  finish(world); finish(loaded.world); assert.deepEqual(loaded.world.score, world.score);
});

test("Der Platz behält seinen Funkbetrieb, Kennzeichen werden buchstabiert", () => {
  const level = getLevel("heide-weekend"); assert.equal(radioChoice(level, "international"), undefined); assert.equal(modeChoice(level, "assisted"), "standard");
  assert.equal(radioChoice(getLevel("morning-rush"), "tower"), "tower"); assert.equal(modeChoice(getLevel("morning-rush"), "assisted"), "assisted");
  assert.match(spokenText("D-EXWN, Wind 240 Grad"), /Delta.*Echo.*X-?ray.*Whiskey.*November/i);
});
test("Echter Kestrel: beide Richtungen, Höhe über Meer, Quelle und Hommage", () => {
  const kestrel = AIRPORTS.k1t7, east = buildAirport(kestrel, "13"), west = buildAirport(kestrel, "31"); assert.deepEqual([east.runway.circuit?.side, west.runway.circuit?.side], ["left", "right"], "Platzrunde liegt immer nordöstlich"); assert(Math.abs(east.runway.lengthM - 914) < 6);
  assert.equal(west.radio.service, "info"); assert.equal(west.radio.mhz("INFO").trim(), "122.975"); assert.equal(kestrel.source?.license, "ODbL-1.0");
  // Runway, taxiways and buildings leave the lettering free.
  const { text, url, pos, hdg, widthM } = kestrel.tribute!, up = { x: Math.sin(hdg * Math.PI / 180), y: Math.cos(hdg * Math.PI / 180) }, high = widthM * 280 / 2048; assert.equal(text, "STARLAKE4G"); assert.equal(url, "https://github.com/starlake4G/atc-sim");
  const covers = (p: { x: number; y: number }, edge: number) => { const x = p.x - pos.x, y = p.y - pos.y; return Math.abs(x * up.x + y * up.y) < high / 2 + edge && Math.abs(x * up.y - y * up.x) < widthM / 2 + edge; };
  for (let along = 0; along <= 918; along += 5) assert(!covers({ x: east.runway.threshold.x + east.dir.x * along, y: east.runway.threshold.y + east.dir.y * along }, 6));
  for (const way of kestrel.scenery!.taxiways) way.slice(1).forEach((b, i) => { for (let t = 0; t <= 1; t += .02) assert(!covers({ x: way[i]!.x + (b.x - way[i]!.x) * t, y: way[i]!.y + (b.y - way[i]!.y) * t }, 3.7)); });
  assert.equal(spokenText("N142KX"), "November eins vier zwo Kilo X-Ray");
  for (const file of ["../src/data/airports/k1t7.json"]) assert.doesNotMatch(read(file), /GmbH|LLC|"(name|operator|phone|website)":\s*"[^"]*(www|@)|@/, file);
});
const inRing = (x: number, y: number, ring: { x: number; y: number }[]) => ring.reduce((hit, a, i) => { const b = ring[(i + 1) % ring.length]!; return (a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x ? !hit : hit; }, false);
/** Which side the circuit lies on, and where flights come from */
const ADDED = {
  edle: { id: "edle", name: "Essen-Mülheim", mhz: "119.755", sides: { "06": "left", 24: "right" }, side: "nördlich", plans: { 24: ["NORDOST", "OBERHAUSEN", "STEELE"], "06": ["OBERHAUSEN", "NORDOST", "WEST"] }, stands: ["P1", "P2", "P4", "P6", "P7", "P8"], types: ["UL", "SEP", "SEPL", "MEP"] },
  edgs: { id: "edgs", name: "Siegerland", mhz: "120.38", sides: { 13: "right", 31: "left" }, side: "südwestlich", plans: { 31: ["RENNEROD", "MARIENBERG", "DRIEDORF"], 13: ["DAADEN", "MARIENBERG", "NEUNKIRCHEN"] }, stands: ["P1", "P2", "P3", "P5", "P7", "P9"], types: ["SEP", "SEPL", "MEP"] },
} as const;
for (const place of Object.values(ADDED)) {
  const airport = AIRPORTS[place.id], own = LEVELS.filter((level) => level.airportId === place.id), plans = place.plans as unknown as Record<string, readonly [string, string, string]>;
  test(`${place.name}: beide Richtungen vollständig, Platzrunde ${place.side}, Funk, Quelle und keine fremden Namen`, () => {
    for (const [id, side] of Object.entries(place.sides)) { const idx = buildAirport(airport, id); assert.equal(idx.runway.circuit?.side, side); assert.equal(idx.radio.service, "info"); assert.equal(idx.radio.mhz("INFO").trim(), place.mhz); }
    assert.equal(airport.source?.license, "ODbL-1.0"); assert.equal(airport.country, "DE"); assert(airport.tower); assert(own.length >= 3);
    for (const file of [`../src/data/airports/${place.id}.json`]) assert.doesNotMatch(read(file), /GmbH|mbH|e\. ?V\.|verein|gemeinschaft|gesellschaft|openaip|"(operator|phone|email|website|addr[^"]*)":|\+49|@/i, file);
    for (const file of ["../../LICENSE", "../src/data/airports/LICENSE.md"]) assert.match(read(file), new RegExp(`${place.id}\\.json`), file);
  });
  test(`${place.name}: kein Gebäude auf Rollwegen, Parkpositionen oder der Piste`, () => {
    const pos = new Map(airport.nodes.map((node) => [node.id, node.pos])), spots = [...pos.values(), ...airport.stands.map((stand) => stand.pos)];
    for (const edge of airport.edges) for (const t of [.25, .5, .75]) { const a = pos.get(edge.a)!, b = pos.get(edge.b)!; spots.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
    const { threshold: a, end: b } = airport.runways[0]!; for (let t = 0; t <= 1; t += .02) spots.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    for (const spot of spots) for (const { outline } of airport.scenery!.buildings) assert(!inRing(spot.x, spot.y, outline), JSON.stringify(spot));
  });
  for (const level of own) test(`${level.id}: mit Auskünften Note S ohne Verstoß, ohne Antworten schlechter, Laden setzt exakt fort`, () => {
    const good = finish(open(level)), idle = finish(open(level), () => {});
    assert.equal(good.status, "finished"); assert.equal(good.score.violations + good.score.goArounds, 0); assert.equal(good.score.landings + good.score.takeoffs + good.score.diverted, level.flights.length); assert.equal(grade(good), "S");
    assert.equal(idle.status, "finished"); assert(!"SA".includes(grade(idle)), grade(idle));
    const half = open(level); for (let i = 0; i < 6000; i++) { half.step(); if (i % 20 === 0) botTick(half); }
    const loaded = restoreShift(JSON.parse(JSON.stringify(saveShift(half, level.id, 1))), level); assert(loaded.ok); finish(loaded.world); assert.deepEqual(loaded.world.score, good.score);
  });
  test(`${place.name}: 40 zufällige Schichten in beiden Richtungen ohne Stillstand und Kollision`, () => {
    for (let n = 0; n < 40; n++) {
      const rng = new Rng(9000 + n), pick = <V,>(list: readonly V[]) => list[Math.floor(rng.next() * list.length)]!, runwayId = Object.keys(plans)[n % 2]!, [main, side, straight] = plans[runwayId]!, flights: FlightPlanDef[] = [], free: string[] = [...place.stands];
      for (let i = 0, at = 0; i < 12; i++, at += 1.2 + rng.next() * 1.6) {
        const typeId = pick(place.types), callsign = `D-${typeId === "UL" ? "M" : typeId === "MEP" ? "G" : "E"}X${String.fromCharCode(65 + n % 26, 65 + i)}`, base = { callsign, airline: callsign, typeId, atMin: at };
        if (free.length > 2 && rng.next() < .45) flights.push({ ...base, kind: "dep", standId: free.shift()! });
        else flights.push({ ...base, kind: "arr", ...(typeId === "MEP" ? { entryFix: straight, arrivalRoute: [`F${runwayId}`] } : { entryFix: pick([main, side]) }) });
      }
      const hdg = airport.runways.find((runway) => runway.id === runwayId)!.hdg, { sky: _sky, helicopters: _helicopters, ppr: _ppr, ...plain } = own[0]!;
      const world = finish(open({ ...plain, id: `zufall-${n}`, startClockMin: 10 * 60, runwayId, wind: { dirDeg: Math.round(hdg), speedKt: 8 }, durationMin: 60, flights, targetMovements: 12 }));
      assert.equal(world.status, "finished", `Schicht ${n}`); assert.equal(world.score.violations, 0, `Schicht ${n}`); assert.equal(world.score.landings + world.score.takeoffs, 12, `Schicht ${n}: nicht alle Flüge fertig`);
    }
  });
}
// Fields with a tower of their own: controllers clear every step, airliners use the same runway as light aircraft.
for (const [id, mhz, big] of [["edln", "120.455", ["AT72"]], ["edlv", "129.405", ["B738", "A320", "A21N", "AT72"]]] as const) {
  const airport = getAirport(id), own = LEVELS.filter((level) => level.airportId === id);
  test(`${airport.name}: Lotsen auf eigener Frequenz, passende Positionen, Quelle und keine fremden Namen`, () => {
    for (const runway of airport.runways) { const idx = buildAirport(airport, runway.id); assert.equal(idx.radio.service, "control"); assert(idx.radio.own.some((station) => station.roles.includes("TWR") && Number(station.mhz) === Number(mhz)), JSON.stringify(idx.radio.own)); }
    assert(airport.tower); assert.equal(airport.source?.license, "ODbL-1.0"); for (const file of ["../../LICENSE", "../src/data/airports/LICENSE.md"]) assert.match(read(file), new RegExp(`${id}\\.json`), file);
    assert.doesNotMatch(read(`../src/data/airports/${id}.json`), /GmbH|mbH|e\. ?V\.|verein|gemeinschaft|gesellschaft|openaip|"(operator|phone|email|website|addr[^"]*)":|\+49|@/i);
    for (const level of own) for (const flight of level.flights) { const stand = airport.stands.find((item) => item.id === flight.standId); if (stand) assert(standFits(stand, flight.typeId), `${level.id} ${flight.callsign} passt nicht auf ${stand.id}`); }
    assert(own.some((level) => level.flights.some((flight) => (big as readonly string[]).includes(flight.typeId))) && own.some((level) => level.flights.some((flight) => flight.typeId === "SEP")), "großer und kleiner Verkehr");
  });
  for (const level of own) test(`${level.id}: mit Freigaben Note S ohne Verstoß, ohne Lotsen schlechter, Laden setzt exakt fort`, () => {
    const good = finish(open(level)), idle = finish(open(level), () => {});
    assert.equal(good.status, "finished"); assert.equal(good.score.violations + good.score.goArounds, 0); assert.equal(good.score.landings + good.score.takeoffs + good.score.diverted, level.flights.length); assert.equal(grade(good), "S"); assert(!"SA".includes(grade(idle)), grade(idle));
    const half = open(level); for (let i = 0; i < 6000; i++) { half.step(); if (i % 20 === 0) botTick(half); }
    const loaded = restoreShift(JSON.parse(JSON.stringify(saveShift(half, level.id, 1))), level); assert(loaded.ok); finish(loaded.world); assert.deepEqual(loaded.world.score, good.score);
  });
  test(`${airport.name}: 40 Seeds und 20 eigene Szenarien ohne Stillstand und Kollision`, () => {
    const levels = [...Array.from({ length: 40 }, (_, n) => createSeedShift(id, `turm-${n}`)), ...Array.from({ length: 20 }, (_, n) => createScenario({ ...DEFAULT_SCENARIO, airport: id, traffic: (["low", "normal"] as const)[n % 2]!, windDirDeg: n * 90 % 360, windKt: 8, variant: n + 1 }))];
    for (const level of levels) { const world = finish(open(level)); assert.equal(world.status, "finished", `${level.seed}: ${world.failureReason}`); assert.equal(world.score.violations, 0, `${level.seed}`); assert("SAB".includes(grade(world)), `${level.seed}: ${grade(world)}`); }
  });
}
test("Offener Sektor: jeder Platz hat mindestens zehn feste Schichten, alle mit eigenem Namen", () => {
  for (const id of REAL_AIRPORTS) { const own = LEVELS.filter((level) => level.airportId === id); assert(own.length >= 10, `${id}: ${own.length}`); for (const lang of ["de", "en"] as const) { setLanguage(lang); assert.equal(new Set(own.map((level) => level.name)).size, own.length); assert(own.every((level) => (level.description ?? "").length > 30)); } }
});
test("Siegerland: Ultraleichte brauchen eine Anmeldung und kommen in erzeugten Schichten nicht vor", () => {
  for (let seed = 1; seed <= 30; seed++) assert(createSeedShift("edgs", seed).flights.every((flight) => flight.typeId !== "UL")); assert(LEVELS.filter((level) => level.airportId === "edgs").every((level) => level.flights.every((flight) => flight.typeId !== "UL")));
});

console.log(`\nTests zu echten Flugplätzen bestanden: ${passed}`);
