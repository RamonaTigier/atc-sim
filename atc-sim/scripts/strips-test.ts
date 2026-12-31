import assert from "node:assert/strict";
import { SHIFT_FILTERS, stillOpen, type ShiftFilter } from "../src/ui/shift-filter";
import { CREDITS } from "../src/data/credits";
import { AIRCRAFT_TYPES, getType } from "../src/data/aircraft-types";
import { AIRPORTS, REAL_AIRPORTS, getAirport, type AirportId } from "../src/data/airports";
import { LEVELS, getLevel } from "../src/data/levels";
import { countryName, regionName } from "../src/data/regions";
import { T, setLanguage } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import { REQUEST_LIMITS, answerShare, answerTone, requestLimit } from "../src/sim/answer-time";
import { stripPlan } from "../src/sim/flight-plan";
import { nextChange, sunAt } from "../src/sim/outlook";
import { BAYS, COLUMNS, bayOf, type Bay } from "../src/sim/strip-bays";
import { pprSlip } from "../src/sim/ppr-slip";
import { germanClass, registrar } from "../src/sim/registrations";
import { Rng } from "../src/sim/rng";
import { DEFAULT_SCENARIO, createScenario, createSeedShift, playable, scenarioCode, startTimes } from "../src/sim/scenario";
import { ON_SCHEDULE_SEC, STRIP_STATES, inDanger, stripStates, wantsAttention, type StripState } from "../src/sim/strip-state";
import { AIRCRAFT_KINDS, type Aircraft, type LevelDef } from "../src/sim/types";
import { World } from "../src/sim/world";
import { NO_FILTER, countriesOf, findAirports, regionsOf } from "../src/ui/airport-search";
import { ALL, nextShown, parseShown, serializeShown, toggled } from "../src/ui/monitors";
import { spokenText } from "../src/ui/speech";

/** Invented registrations, the search for airports, and what flight strips and the PPR note say */
let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const none = new Set<string>();

test("Kennzeichen: Klassenbuchstabe nach Startmasse und Motoren, Aufbau wie in Deutschland und den USA", () => {
  assert.deepEqual(["A320", "B77W", "E190", "AT72", "SEP", "SEPL", "MEP", "UL", "HELI"].map((id) => germanClass(getType(id))).join(""), "AAAAEEIMH");
  const weighing = (kg: number, engines: 1 | 2) => germanClass({ ...getType("SEP"), load: { ...getType("SEP").load!, maxKg: kg }, light: { ...getType("SEP").light!, engines } });
  assert.equal([[2000, 1], [2001, 1], [2000, 2], [2001, 2], [5701, 2], [14001, 2], [20001, 2]].map(([kg, engines]) => weighing(kg!, engines as 1)).join(""), "EFGICBA");
  const german = registrar(new Rng(1), "DE"), american = registrar(new Rng(1), "US"), all = new Set<string>(), forms = new Set<string>();
  for (let i = 0; i < 300; i++) { const text = german(getType("SEP")); assert.match(text, /^D-E[A-Z]{3}$/); assert(!/^D-E(SOS|PAN|TTT|XXX|Q)/.test(text), text); all.add(text); }
  assert.equal(all.size, 300); assert.equal(new Set([...all].map((text) => text.slice(-2))).size, 300, "zwei enden gleich"); assert.match(registrar(new Rng(3), "DE")(getType("GLD")), /^D-[1-9]\d{3}$/);
  for (let i = 0; i < 200; i++) { const text = american(getType("SEP")); assert.match(text, /^N(?=.{2,5}$)[1-9]\d*[A-HJ-NP-Z]{0,2}$/, text); assert(!/^N\d{1,2}$/.test(text)); forms.add(text.replace(/\d/g, "9").replace(/[A-Z]/g, "A")); }
  assert(forms.size >= 4, [...forms].join());
});
test("Kennzeichen: nie doppelt, passend zum Land, derselbe Code ergibt dieselben", () => {
  let shifts = 0;
  const check = (level: LevelDef, again?: LevelDef) => {
    const world = new World(level), marks = level.flights.map((flight) => world.registrationOf(flight.callsign)); shifts++; assert.equal(new Set(marks).size, marks.length, marks.join());
    if (!again) return; const twin = new World(again); assert.deepEqual(level.flights, again.flights); assert.deepEqual(marks, again.flights.map((flight) => twin.registrationOf(flight.callsign)));
    const american = getAirport(level.airportId).country === "US"; level.flights.forEach((flight, i) => assert(american ? /^N[1-9]/.test(marks[i]!) : marks[i]!.startsWith(`D-${germanClass(getType(flight.typeId))}`), `${flight.typeId} ${marks[i]}`));
  };
  for (const level of LEVELS) check(level);
  for (const airport of Object.keys(AIRPORTS) as AirportId[]) for (let i = 1; i <= 40; i++) {
    const times = startTimes(airport), config = playable({ ...DEFAULT_SCENARIO, airport, startClockMin: times[i * 5 % times.length]!, traffic: (["low", "normal", "high"] as const)[i % 3]!, variant: i });
    check(createScenario(config), createScenario(config)); check(createSeedShift(airport, `K${i}`), createSeedShift(airport, `K${i}`)); assert.equal(scenarioCode(config), createScenario(config).seed);
  }
  assert(shifts > 200); const world = new World(getLevel("peak-flow")); assert.match(world.registrationOf("AUR101"), /^D-A[A-Z]{3}$/); assert.equal(new World(getLevel("heide-first")).registrationOf("D-EHXA"), "D-EHXA");
});
test("Kennzeichen: werden im Funk buchstabiert, der Hinweis steht in den Credits, kein Register ist genannt", () => {
  assert.equal(spokenText("D-IRRU"), spokenText("D-IRRU").replace(/[A-Z]{2,}/, "")); assert.match(spokenText("N98083"), /November/); assert.match(spokenText("N3882L"), /Lima/);
  assert.match(T.credits.invented, /frei erfunden.*rein zufällig/); setLanguage("en"); assert.match(T.credits.invented, /made up.*coincidental/);
  assert(!/opensky|register|adsb/i.test(JSON.stringify(CREDITS)));
});

test("Flugplatzsuche: Code, Namensteile, Umlaute, Land und Bundesland", () => {
  const list = [["EDDL", "Düsseldorf", "DE", "DE-NW"], ["EDLD", "Schwarze Heide", "DE", "DE-NW"], ["EDDM", "München", "DE", "DE-BY"], ["K1T7", "Kestrel Airpark", "US", "US-TX"], ["LFLJ", "Courchevel", "FR", undefined], ["EDHE", "Uetersen/Heist", "DE", "DE-SH"]].map(([icao, name, country, region]) => ({ icao: icao!, name: name!, country, region }));
  const find = (text: string, more = {}) => findAirports(list, { ...NO_FILTER, text, ...more }).map((item) => item.icao).join();
  assert.equal(find(""), "EDDL,EDLD,EDDM,K1T7,LFLJ,EDHE"); assert.equal(find("edld"), "EDLD"); assert.equal(find("heide"), "EDLD"); assert.equal(find("heide schw"), "EDLD"); assert.equal(find("k1t"), "K1T7");
  for (const text of ["düss", "duess", "duss", "DÜSSELDORF"]) assert.equal(find(text), "EDDL", text); assert.equal(find("muenchen"), "EDDM"); assert.equal(find("uetersen heist"), "EDHE"); assert.equal(find("xyz"), "");
  assert.equal(find("ed"), "EDDL,EDLD,EDDM,EDHE"); assert.equal(find("", { country: "DE", region: "DE-NW" }), "EDDL,EDLD"); assert.equal(find("schw", { country: "US" }), ""); assert.equal(find("e", { country: "US" }), "K1T7");
  assert.deepEqual(countriesOf(list), ["DE", "US", "FR"]); assert.deepEqual(regionsOf(list, "DE"), ["DE-NW", "DE-BY", "DE-SH"]); assert.deepEqual(regionsOf(list, ""), []);
  assert.equal(regionName("DE-BY"), "Bayern"); assert.equal(countryName("DE"), "Deutschland"); setLanguage("en"); assert.equal(regionName("DE-BY"), "Bavaria"); assert.equal(countryName("DE"), "Germany");
  for (const id of REAL_AIRPORTS) { const { country, region } = getAirport(id); assert(country && region, id); assert.notEqual(regionName(region), region); }
});

/** A shift that has run for a while, with one of its aircraft */
function running(id: string, untilSec: number, pick: (ac: Aircraft) => boolean): { world: World; ac: Aircraft } {
  const world = new World(getLevel(id), { mode: "standard", safetyMode: "guarded" });
  for (let i = 0; i < untilSec * 10; i++) { world.step(); if (i % 20 === 0) botTick(world); const ac = world.aircraftList().find(pick); if (ac) return { world, ac }; }
  throw new Error(`${id}: nichts gefunden`);
}
test("Zustände: jeder für sich, mehrere in der Rangfolge aus dem Lastenheft", () => {
  assert.deepEqual([...STRIP_STATES], ["emergency", "danger", "radio", "late", "busy", "boarding", "onTime", "done"]);
  const { world, ac } = running("peak-flow", 900, (item) => item.phase === "taxi_out" && !item.pendingClearance && !item.pendingHandoff), late = world.latenessSec.bind(world); let behind = 0; world.latenessSec = (callsign) => callsign === ac.callsign ? behind : late(callsign);
  const states = (change: Partial<Aircraft> = {}, close = none) => stripStates({ ...ac, ...change }, world, close);
  assert.deepEqual(states(), ["busy"]); behind = ON_SCHEDULE_SEC; assert.deepEqual(states(), ["busy"], "drei Minuten sind noch im Plan"); behind += 1; assert.deepEqual(states(), ["late", "busy"]);
  assert.deepEqual(states({}, new Set([ac.id])), ["danger", "late", "busy"]); assert.deepEqual(states({ emergency: true }, new Set([ac.id])), ["emergency", "danger", "late", "busy"]); behind = -600;
  const parked = { phase: "parked", pendingClearance: null, blockedBy: null } as const; assert.deepEqual(states({ ...parked, turnaround: { stage: "boarding", startedAt: 0, endsAt: 1e6 } }), ["boarding"]);
  assert.deepEqual(states({ ...parked, turnaround: undefined, routeCleared: true }), ["radio"]); assert.deepEqual(states({ kind: "arr", ...parked, turnaround: undefined }), ["done"]); assert.deepEqual(states({ phase: "departure", controller: "DEP" }), ["done"]);
  for (const [list, wanted] of [[["emergency"], true], [["danger"], true], [["late", "busy"], true], [["radio"], false], [["busy"], false], [["onTime"], false]] as [StripState[], boolean][]) assert.equal(wantsAttention(list), wanted, list.join());
  assert.deepEqual([...inDanger(world, [], ["a|b"])], ["a", "b"]);
});
test("Zustände: in jeder Schicht hat jeder Flug immer mindestens einen, und alle außer dem Notfall kommen vor", () => {
  const seen = new Set<StripState>(); let most = 0;
  for (const level of LEVELS) {
    const world = new World(level, { mode: "standard", safetyMode: "guarded" });
    for (let i = 0; world.status === "running" && i < 30_000; i++) {
      world.step(); if (i % 40 === 0) botTick(world); if (i % 150) continue; const close = inDanger(world, world.everyone(), world.conflicts);
      for (const ac of world.everyone()) {
        const states = stripStates(ac, world, close), order = states.map((state) => STRIP_STATES.indexOf(state)); states.forEach((state) => seen.add(state)); most = Math.max(most, states.length);
        assert(states.length > 0); assert.deepEqual(order, [...order].sort((a, b) => a - b)); assert.equal(new Set(states).size, states.length); assert(states.length === 1 || !states.includes("onTime") && !states.includes("done"));
      }
    }
  }
  assert.deepEqual(STRIP_STATES.filter((state) => !seen.has(state)), ["emergency"]); assert(most >= 2 && most <= 4, String(most));
});
test("Piktogramme: 16 Arten, jeder Flugzeugtyp hat eine, alle sind in beiden Sprachen benannt", () => {
  assert.equal(AIRCRAFT_KINDS.length, 16); for (const type of Object.values(AIRCRAFT_TYPES)) assert(AIRCRAFT_KINDS.includes(type.kind), type.id);
  assert.deepEqual(["UL", "GLD", "SEP", "MEP", "AT72", "E190", "A320", "B77W", "HELI"].map((id) => getType(id).kind), ["ultralight", "glider", "single", "twin", "turboprop", "regional", "medium", "wide2", "helicopter"]);
  for (const language of ["de", "en"] as const) { setLanguage(language); assert.equal(new Set(AIRCRAFT_KINDS.map((kind) => T.signs.kind[kind])).size, 16); assert.equal(new Set(STRIP_STATES.map((state) => T.signs.state[state])).size, 8); }
});
test("Lärmzeugnis: stimmt mit der Regel für Platzrunden überein, gilt nur für Motorflugzeuge an Plätzen mit Regel", () => {
  const world = new World(getLevel("heide-morning")), again = new World(getLevel("heide-morning"));
  for (const flight of world.level.flights) { const has = world.noiseCertificate(flight.callsign); assert.equal(typeof has, "boolean"); assert.equal(has, again.noiseCertificate(flight.callsign)); if (flight.circuits) assert.equal(has, flight.quiet === true); }
  const all = LEVELS.filter((level) => level.airportId === "edld").flatMap((level) => { const shift = new World(level); return level.flights.map((flight) => shift.noiseCertificate(flight.callsign)); }); assert(all.includes(true) && all.includes(false));
  assert.equal(new World(getLevel("peak-flow")).noiseCertificate("AUR101"), undefined); const noon = new World(getLevel("heide-noon")); assert.equal(noon.noiseCertificate("D-HXQA"), undefined);
});

test("PPR-Zettel: Angemeldete, Zeiten und Verbote; erledigt, zu Unrecht abgelehnt, ohne Genehmigung erlaubt", () => {
  const play = (wrong: readonly string[]) => {
    const world = new World(getLevel("heide-morning"), { mode: "standard", safetyMode: "guarded" });
    for (let i = 0; world.status === "running" && i < 30_000; i++) {
      world.step(); if (i % 20) continue;
      const asking = world.aircraftList().find((ac) => wrong.includes(ac.callsign) && ac.pilot?.question === "landing" && ac.pilot.requestedAt !== null && !ac.pilot.informed && !ac.pendingClearance);
      if (asking) world.issue(asking.id, { kind: "permit", granted: !asking.pilot!.allowed }); else botTick(world);
    }
    return world;
  };
  const start = pprSlip(new World(getLevel("heide-morning")))!;
  assert.deepEqual(start.registered, ["D-EHXQ", "D-GXQP", "D-MXTH"].map((callsign) => ({ callsign, state: "open" }))); assert.deepEqual(start.hours, { regular: ["08:00", "20:30"], ppr: [["06:00", "08:00"], ["20:30", "22:00"]] });
  assert.deepEqual(start.circuits, { banned: [["06:00", "09:00"], ["20:00", "22:00"]], quietOnly: [["13:00", "15:00"]], belowKg: 2000 }); assert.deepEqual([start.refused, start.unpermitted], [[], []]);
  const good = pprSlip(play([]))!; assert(good.registered.every((entry) => entry.state === "done")); assert.deepEqual([good.refused, good.unpermitted], [[], []]);
  const world = play(["D-GXQP", "D-EXTQ"]), bad = pprSlip(world)!; assert.deepEqual(bad.registered.map((entry) => entry.state), ["done", "refused", "done"]); assert.deepEqual(bad.unpermitted, ["D-EXTQ"]);
  assert.deepEqual(world.rulings.filter((ruling) => ruling.callsign === "D-EXTQ"), [{ callsign: "D-EXTQ", question: "landing", granted: true, allowed: false }]);
  assert.equal(pprSlip(new World(getLevel("peak-flow"))), null, "ohne Platzregeln gibt es keinen Zettel");
});

test("Monitore: eine Taste schaltet alle, jeden einzeln und keinen, Schalter lassen sich mischen", () => {
  let shown = ALL; const seen: string[] = []; for (let i = 0; i < 5; i++) { shown = nextShown(shown); seen.push(shown.join("+")); }
  assert.deepEqual(seen, ["ground", "radar", "traffic", "", "ground+radar+traffic"]); assert.deepEqual(nextShown(["ground", "traffic"]), ALL);
  assert.deepEqual(toggled(["traffic"], "ground"), ["ground", "traffic"]); assert.deepEqual(toggled(ALL, "radar"), ["ground", "traffic"]);
  for (const state of [{ monitors: ALL, radio: true }, { monitors: [], radio: false }, { monitors: ["radar" as const], radio: true }]) assert.deepEqual(parseShown(serializeShown(state)), state);
  assert.equal(parseShown(null), null); assert.deepEqual(parseShown("quatsch,radar"), { monitors: ["radar"], radio: false });
});
test("Kontrollstreifen: jeder Flug liegt in einem Fach, alle vier kommen vor, Felder sind gefüllt", () => {
  assert.deepEqual(COLUMNS.flat().sort(), [...BAYS].sort()); const used = new Set<Bay>();
  for (const id of ["peak-flow", "heide-morning", "heide-gliders", "heide-noon"]) {
    const world = new World(getLevel(id)), path = new Map<string, Bay[]>();
    for (let i = 0; i < (id === "peak-flow" ? 24_000 : 12_000) && world.status === "running"; i++) {
      world.step(); if (i % 20) continue; botTick(world);
      for (const ac of world.aircraftList()) {
        const bay = bayOf(ac), way = path.get(ac.id) ?? []; assert(BAYS.includes(bay)); used.add(bay); if (way.at(-1) !== bay) way.push(bay); path.set(ac.id, way);
        const plan = stripPlan(world, ac), home = world.idx.def.icao; assert(plan.from === home || plan.to === home, `${ac.callsign} ${plan.from} ${plan.to}`); assert.match(plan.from + plan.to, /^[A-Z0-9]{8}$/); if (plan.squawk !== null) assert.match(plan.squawk, /^[0-7]{4}$/); if (ac.glider) assert.equal(plan.squawk, null);
      }
    }
    if (id === "peak-flow") assert([...path.values()].some((way) => way.join() === "stand,taxi,runway,air"), `ein Abflug wandert durch alle Fächer: ${[...path.values()].map((way) => way.join()).join(" | ")}`);
  }
  assert.equal(used.size, 4);
});
test("Fach im Endanflug: bis zum Aufsetzen in der Luft oder schon unter Piste, danach immer Piste", () => {
  const at = (phase: "approach" | "landing" | "arrival", landCleared: boolean) => (["air", "runway"] as const).map((final) => bayOf({ phase, landCleared, glider: undefined, visitor: undefined }, final));
  assert.deepEqual(at("approach", true), ["air", "runway"]); assert.deepEqual(at("approach", false), ["air", "air"]); assert.deepEqual(at("arrival", false), ["air", "air"]); assert.deepEqual(at("landing", true), ["runway", "runway"]); assert.equal(bayOf({ phase: "approach", landCleared: true }), "air", "voreingestellt ist „In der Luft“");
});
test("Antwortzeit: grün bis zur Hälfte, gelb bis zu einem Viertel, dann rot; die Landung nach der Entfernung", () => {
  const at = (leftSec: number) => answerTone({ limitSec: 100, leftSec }); assert.deepEqual([100, 51, 50, 26, 25, 0].map(at), ["good", "good", "soon", "soon", "urgent", "urgent"]);
  assert.equal(answerShare({ limitSec: 100, leftSec: -5 }), 0); assert.equal(requestLimit("land", { gs: 70 }, 16_500), 200); assert.equal(requestLimit("land", { gs: 70 }, 3_000), 60); assert.equal(requestLimit("unbekannt", { gs: 0 }, 0), undefined);
});
test("Antwortzeit: abgelaufen kostet einmal 5 Punkte, in Übungen gibt es keine", () => {
  const world = new World(getLevel("peak-flow")), times = () => world.aircraftList().flatMap((ac) => world.answerTime(ac) ?? []); while (!times().length && world.time < 600) world.step();
  const first = times()[0]!; assert(Object.values(REQUEST_LIMITS).includes(first.limitSec) && first.leftSec <= first.limitSec); const from = world.time;
  let points = world.score.points; while (!times().some((time) => time.leftSec === 0) && world.time < 900) { points = world.score.points; world.step(); }
  assert(world.time - from >= 89, `${world.time - from} s`); assert.equal(world.score.points - points, -5); assert(world.alerts.length > 0);
  points = world.score.points; for (let i = 0; i < 50; i++) world.step(); assert.equal(world.score.points, points, "die Punkte gehen nur einmal ab");
  const lesson = new World(getLevel("ground-school")); for (let i = 0; i < 6_000; i++) lesson.step(); assert(lesson.aircraftList().every((item) => !lesson.answerTime(item))); assert.equal(lesson.score.points, 0);
});
test("Umgebungsleiste: Sonnenstand und nächster Wetterwechsel", () => {
  assert.equal(sunAt(2 * 60).upDeg, 0); const noon = sunAt(13 * 60), morning = sunAt(8 * 60); assert(noon.upDeg > morning.upDeg); assert(morning.dirDeg < 180 && sunAt(18 * 60).dirDeg > 180);
  const fog = new World(getLevel("heide-fog")), change = nextChange(fog); assert(change && change.atSec > 0); assert.equal(nextChange(new World(getLevel("tutorial"))), null);
});

test("Filter im Offenen Sektor: zeigt, was noch keine S, A oder B hat, oder nur Ungespieltes", () => {
  const left = (filter: ShiftFilter) => ["S", "A", "B", "C", undefined].filter((grade) => stillOpen(filter, grade)).join();
  assert.deepEqual(SHIFT_FILTERS.map(left), ["S,A,B,C,", "A,B,C,", "B,C,", "C,", ""]); assert(SHIFT_FILTERS.every((filter) => stillOpen(filter, undefined)));
});

console.log(`\n${passed} Prüfungen zu Kennzeichen, Flugplatzsuche und Flugstreifen bestanden`);
