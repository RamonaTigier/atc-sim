import assert from "node:assert/strict";
import { AIRPORTS } from "../src/data/airports";
import { getLevel, LEVELS } from "../src/data/levels";
import { STANDARD_RADIO } from "../src/data/radio";
import { T, setLanguage } from "../src/i18n";
import { buildAirport } from "../src/sim/airport";
import { botTick } from "../src/sim/bot";
import { squawk } from "../src/sim/commands";
import { recommendedCommand } from "../src/sim/flow";
import { AIRPORT_SIZES, RadioPlan, checkRadio, radioFor } from "../src/sim/frequencies";
import { ReplayPlayer } from "../src/sim/replay";
import { restoreShift, saveShift } from "../src/sim/save";
import { rateShift } from "../src/sim/scoring";
import type { Aircraft, AirportDef, AirportSize, RadioDef } from "../src/sim/types";
import { World } from "../src/sim/world";
import { atisAt, atisText } from "../src/ui/atis";
import { callFrom, spokenText } from "../src/ui/speech";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const kestrel = AIRPORTS.kestrel, bare = (over: Partial<AirportDef> = {}): AirportDef => ({ ...kestrel, radio: undefined, size: undefined, ...over });
const open = (level: string, radio?: AirportSize, mode: "standard" | "assisted" = "standard") => { const world = new World(getLevel(level), { mode, radio, safetyMode: "guarded" }); world.step(); return world; };
const until = (world: World, done: () => boolean, act?: () => void) => { for (let i = 0; i < 40_000 && world.status === "running" && !done(); i++) { world.step(); act?.(); } assert(done(), "Zustand nicht erreicht"); };
const settle = (world: World, ac: Aircraft) => until(world, () => !ac.pendingClearance);
function finish(world: World, act: (world: World) => void = botTick) { for (let i = 0; world.status === "running" && i < 40_000; i++) { world.step(); if (i % 20 === 0) act(world); } return world; }

test("Kestrel: Frequenzen kommen aus der JSON-Datei", () => {
  const { radio } = buildAirport(kestrel, "27");
  assert.deepEqual(radio.stations.map((station) => `${station.id} ${station.mhz}`), ["GND 121.7", "TWR 118.1", "APP 119.85", "DEP 124.6", "ATIS 126.125"]);
  assert.equal(radio.mhz("TWR"), " 118.1"); assert.equal(radio.externalApproach, false); assert.equal(radio.callName, "Kestrel");
});

test("Fehlt der Funk in den Daten, gelten Standards nach Größe, sonst der regionale", () => {
  assert.deepEqual(radioFor(bare(), "27").stations, STANDARD_RADIO.regional.stations);
  for (const size of AIRPORT_SIZES) { checkRadio("TEST", STANDARD_RADIO[size]); assert.deepEqual(radioFor(bare({ size }), "27").stations, STANDARD_RADIO[size].stations); }
  assert.equal(radioFor(bare(), "27").callName, kestrel.name); assert.deepEqual(radioFor(kestrel, "27", "airfield").stations.map((station) => station.id), ["INFO"]);
});

test("Fehlerhafte Frequenzen werden mit Grund abgelehnt", () => {
  const station = (over = {}) => ({ id: "TWR", mhz: 118.1, roles: ["TWR"], ...over }), plan = (stations: unknown[], service = "control") => ({ service, stations }) as RadioDef;
  for (const [broken, reason] of [[plan([]), /stations/], [plan([station({ mhz: 99 })]), /99 MHz/], [plan([station({ mhz: 118.1234 })]), /118\.1234/], [plan([station(), station({ id: "GND", roles: ["GND"] })]), /GND: 118\.1/], [plan([station({ roles: ["XYZ"] })]), /roles/], [plan([station({ roles: ["GND"] })]), /service/], [plan([station({ roles: ["INFO", "TWR"] })], "info"), /service/]] as const) assert.throws(() => checkRadio("TEST", broken), reason);
});

test("Sektoren: mehrere Boden- und Turmfrequenzen nach Position und Piste", () => {
  const plan = new RadioPlan({ service: "control", stations: [{ id: "GND WEST", mhz: 121.6, roles: ["GND"], stands: ["S1", "S2"] }, { id: "GND", mhz: 121.7, roles: ["GND"] }, { id: "TWR N", mhz: 118.1, roles: ["TWR"], runways: ["27R"] }, { id: "TWR S", mhz: 118.3, roles: ["TWR"], runways: ["27L"] }] }, "Test", "27L");
  assert.equal(plan.station("GND", { standId: "S1" })!.id, "GND WEST"); assert.equal(plan.station("GND", { standId: "S5" })!.id, "GND"); assert.equal(plan.station("GND")!.id, "GND");
  assert.equal(plan.station("TWR")!.id, "TWR S"); assert.equal(plan.station("TWR", { runwayId: "27R" })!.id, "TWR N");
  const saved = kestrel.radio;
  try {
    kestrel.radio = { ...saved!, stations: [{ id: "GND WEST", mhz: 121.6, roles: ["GND"], stands: ["S3"] }, ...saved!.stations] };
    const world = open("intersection"), [one, two] = world.aircraftList().filter((ac) => ac.kind === "dep"); until(world, () => world.aircraftList().filter((ac) => ac.kind === "dep").length > 1);
    const pair = world.aircraftList().filter((ac) => ac.kind === "dep"); void one; void two;
    for (const ac of pair) assert(world.issue(ac.id, { kind: "pushback", hdg: 180 }).ok);
    assert.deepEqual(pair.map((ac) => ac.pendingClearance!.station), ["GND WEST", "GND"]); assert.equal(pair[0]!.pendingClearance!.startsAt, pair[1]!.pendingClearance!.startsAt);
  } finally { kestrel.radio = saved; }
});

test("Eine Frequenz für Turm und Boden: keine Übergabe, aber jeder Spruch wartet auf den vorigen", () => {
  const run = (radio?: AirportSize) => { const world = open("ground-school", radio), ac = world.aircraftList()[0]!, kinds: string[] = [];
    until(world, () => ac.controller === "DEP" || ac.phase === "done", () => { const option = !ac.pendingClearance && recommendedCommand(world, ac); if (option && world.issue(ac.id, option.command).ok) kinds.push(option.key); }); return { world, kinds }; };
  const small = run("tower"), own = run();
  assert.deepEqual(small.kinds, ["push-180", "taxi-main", "takeoff"]); assert.deepEqual(own.kinds, ["push-180", "taxi-main", "contact-twr", "takeoff", "contact-dep"]);
  assert.equal(small.world.score.departuresTransferred, 1);
  const world = open("intersection", "tower"); until(world, () => world.aircraftList().filter((ac) => ac.kind === "dep").length > 1);
  const [a, b] = world.aircraftList().filter((ac) => ac.kind === "dep"); world.issue(a!.id, { kind: "pushback", hdg: 180 }); world.issue(b!.id, { kind: "pushback", hdg: 180 });
  assert.equal(b!.pendingClearance!.startsAt > a!.pendingClearance!.commitAt, true); assert.equal(a!.pendingClearance!.station, "TWR");
});

test("Externer Anflug: Flüge kommen von selbst auf den Leitstrahl, bis dahin sind sie tabu", () => {
  const world = open("tutorial", "regional"), ac = world.aircraftList()[0]!;
  assert.deepEqual(world.commandOptions(ac), []); const refused = world.issue(ac.id, { kind: "speed", kt: 200 }); assert(!refused.ok && refused.reason === T.reject.externalApproach);
  until(world, () => ac.controller === "TWR"); assert(ac.approach?.established); assert.equal(recommendedCommand(world, ac)?.key, "land");
  assert(world.issue(ac.id, { kind: "goAround" }).ok); settle(world, ac); assert.equal(ac.controller, "APP"); until(world, () => ac.controller === "TWR");
});

test("Delivery: ohne Streckenfreigabe kein Pushback, danach selbstständiger Wechsel zu Boden", () => {
  const world = open("ground-school", "international"), ac = world.aircraftList()[0]!;
  assert.equal(ac.controller, "DEL"); assert.deepEqual(world.commandOptions(ac).map((option) => option.key), ["clearance"]); assert.equal(world.issue(ac.id, { kind: "pushback", hdg: 180 }).ok, false);
  const result = world.issue(ac.id, { kind: "clearance" }); assert(result.ok); assert.match(result.radio, /^Freigegeben über BEKTO, Anfangshöhe 5000 Fuß, Squawk [1-6][0-7]{3}, danach Boden 121\.855$/);
  settle(world, ac); assert(ac.routeCleared); assert.equal(world.aircraftList()[0]!.controller, "GND"); assert.equal(recommendedCommand(world, ac)?.key, "push-180");
  assert.equal(open("ground-school", "international", "assisted").aircraftList()[0]!.controller, "GND");
  for (let i = 0; i < 500; i++) assert.match(squawk(`AUR${i}`), /^[1-6][0-7]{3}$/);
});

test("Info-Platz: Piloten fragen, warten auf Antwort und handeln dann allein", () => {
  const world = open("ground-school", "airfield"), ac = world.aircraftList()[0]!;
  assert.equal(world.issue(ac.id, { kind: "pushback", hdg: 180 }).ok, false); until(world, () => ac.pilot!.requestedAt !== null); assert.equal(recommendedCommand(world, ac)?.key, "field-info");
  assert.equal(ac.phase, "parked"); const answer = world.issue(ac.id, { kind: "fieldInfo" }); assert(answer.ok); assert.match(answer.radio, /Betriebspiste 27, Wind 260 Grad, 6 Knoten/);
  until(world, () => ac.phase === "departure"); assert.equal(world.score.requests, 1); assert.equal(world.score.requestsMissed, 0);
  assert(world.radio.some((line) => line.text === "Starten auf Piste 27" && callFrom(line)?.speaker === "crew"));
  const silent = finish(open("ground-school", "airfield"), () => {}); assert.equal(silent.status, "finished"); assert.equal(silent.score.requestsMissed, 1);
});

test("Info-Platz: Verkehrshinweise verhindern Durchstarts, die Wertung belohnt das", () => {
  const withoutTraffic = (world: World) => { for (const ac of world.aircraftList()) { const option = world.commandOptions(ac).find((item) => item.key === "field-info"); if (option && !option.disabledReason) world.issue(ac.id, option.command); } };
  const good = finish(open("peak-flow", "airfield")), bad = finish(open("peak-flow", "airfield"), withoutTraffic);
  assert.equal(good.score.goArounds, 0); assert.equal(good.score.requestsMissed, 0); assert(bad.score.goArounds >= 2 && bad.score.requestsMissed >= 2);
  const grade = (world: World) => rateShift(world.score, world.level, "standard", world.idx.radio.service).grade; assert("SA".includes(grade(good))); assert(!"SA".includes(grade(bad)));
});

for (const radio of AIRPORT_SIZES) test(`${radio}: Jede Schicht läuft ohne Verstoß durch, Funk überlappt nie auf einer Frequenz`, () => {
  for (const level of LEVELS.filter((item) => item.airportId === "kestrel")) {
    const world = new World(level, { mode: "standard", radio, safetyMode: "guarded" }), seen = new Map<number, { channel: string; from: number; to: number }>();
    finish(world, (item) => { botTick(item); for (const line of item.radio) if (line.channel) { seen.set(line.id, { channel: line.channel, from: line.t, to: line.endsAt! }); assert(item.idx.radio.stations.some((station) => station.id === line.channel)); } });
    assert.equal(world.status, "finished", level.id); assert.equal(world.score.violations, 0, level.id); assert.equal(world.score.landings + world.score.takeoffs, level.flights.length, level.id);
    const lines = [...seen.values()]; for (const a of lines) for (const b of lines) assert(a === b || a.channel !== b.channel || a.to <= b.from + .11 || b.to <= a.from + .11, level.id);
  }
});

test("Spielstand und Wiederholung merken sich den Funkbetrieb, alte Spielstände gelten nicht mehr", () => {
  for (const radio of AIRPORT_SIZES) {
    const level = getLevel("morning-rush"), world = new World(level, { mode: "standard", radio, safetyMode: "guarded" });
    for (let i = 0; i < 6000; i++) { world.step(); if (i % 20 === 0) botTick(world); }
    const save = JSON.parse(JSON.stringify(saveShift(world, level.id, 1))), loaded = restoreShift(save, level); assert(loaded.ok, radio); assert.equal(loaded.world.radioPreset, radio);
    for (const item of [world, loaded.world]) finish(item); assert.deepEqual(loaded.world.score, world.score);
    const player = new ReplayPlayer(world.exportReplay()); player.seek(world.time); assert.deepEqual(player.world.score, world.score);
    assert.equal(save.version, 2);
  }
});

test("Ablauf in beiden Sprachen gleich, auch mit Info und Delivery", () => {
  for (const radio of ["airfield", "international"] as const) { const run = (language: "de" | "en") => { setLanguage(language); const world = finish(new World(getLevel("operating-windows"), { mode: "standard", radio, safetyMode: "guarded" })); return [world.time, world.score]; }; assert.deepEqual(run("en"), run("de")); }
});

test("ATIS: neuer Buchstabe bei Wind- und Wetterwechsel, sprechbar, Wiederholung identisch", () => {
  const level = getLevel("operating-windows"), letters = Array.from({ length: 30 }, (_, minute) => atisAt(level, minute * 60).letter);
  assert.equal(letters[0], "A"); assert(new Set(letters).size >= 3); assert.deepEqual([...letters].sort(), letters); assert.equal(atisAt(getLevel("tutorial"), 900).letter, "A");
  const gust = atisAt(level, 11 * 60), text = atisText(gust, "Kestrel", "27", level.startClockMin); assert.match(text, /Wind 210 Grad, 18 Knoten, Böen 26 Knoten/); assert.match(text, /Regen/);
  assert.match(spokenText(text), /Information (Bravo|Charlie|Delta|Echo)/); assert(!/\d/.test(spokenText(text))); assert.match(atisText(atisAt(getLevel("morning-rush"), 0), "Kestrel", "27", 480), /Sicht 1800 Meter/);
});

console.log(`\nTests zum Funkbetrieb bestanden: ${passed}`);
