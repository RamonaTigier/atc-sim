import assert from "node:assert/strict";
import { airspeed } from "../src/sim/aircraft";
import { getLevel } from "../src/data/levels";
import { shiftObjectives } from "../src/sim/debrief";
import { AIRPORTS, REAL_AIRPORTS, getAirport } from "../src/data/airports";
import { R, T, setLanguage, tuneRadio } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import { alongRunway, lateralOffset } from "../src/sim/airport";
import { getType } from "../src/data/aircraft-types";
import { createScenario, createSeedShift, DEFAULT_SCENARIO, parseScenario } from "../src/sim/scenario";
import type { AirportDef, LevelDef } from "../src/sim/types";
import { angleDiff } from "../src/sim/units";
import { bearing, type Vec2 } from "../src/sim/vec";
import { World } from "../src/sim/world";
import { atisText } from "../src/ui/atis";
import { spokenText } from "../src/ui/speech";
import { languageVoices, shortName } from "../src/ui/voices";

/** Issues players reported: turning on the spot, fences on the way, nodding on final, German radio in Texas. */
let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const play = (world: World, each?: () => void) => { for (let i = 0; world.status === "running" && i < 40_000; i++) { world.step(); if (i % 20 === 0) botTick(world); each?.(); } return world; };

test("Herausziehen: gerade zurück, eine Vierteldrehung, dann vorwärts los, an jeder Parkposition", () => {
  for (const id of REAL_AIRPORTS) for (const { id: runwayId, hdg } of getAirport(id).runways) for (const stand of getAirport(id).stands) {
    const name = `${id} ${runwayId} ${stand.id}`, level: LevelDef = { id: "probe", name: "Probe", airportId: id, startClockMin: 660, durationMin: 30, runwayId, wind: { dirDeg: Math.round(hdg) % 360, speedKt: 6 }, maxAircraft: 8, targetMovements: 1, flights: [{ callsign: "D-EAXQ", airline: "D-EAXQ", typeId: "SEP", kind: "dep", atMin: 0, standId: stand.id }] };
    const world = new World(level, { mode: "standard", safetyMode: "guarded" }); let turned = 0, last = stand.hdg, reached = false;
    for (let i = 0; i < 6000 && !reached; i++) {
      world.step(); if (i % 20 === 0) botTick(world); const ac = world.aircraftList()[0]; if (!ac) continue;
      if (ac.phase === "pushback") turned += Math.abs(angleDiff(ac.hdg, last)); last = ac.hdg; reached = ["hold_short", "lineup", "takeoff"].includes(ac.phase);
    }
    assert(reached, `${name}: kommt nicht zum Rollhalt`); assert(turned < 125, `${name}: dreht sich um ${Math.round(turned)}°`);
  }
});
test("Niemand wendet auf der Stelle", () => {
  for (const id of Object.keys(AIRPORTS)) for (const seed of ["a", "b"]) {
    const last = new Map<string, { x: number; y: number; hdg: number; phase: string }>(), spin = new Map<string, number>(), world: World = new World(createSeedShift(id as "k1t7", seed), { mode: "standard", safetyMode: "guarded" });
    play(world, () => { for (const ac of world.aircraftList()) {
      const was = last.get(ac.id); last.set(ac.id, { ...ac.pos, hdg: ac.hdg, phase: ac.phase });
      if (!was || was.phase !== ac.phase || !["pushback", "taxi_out", "lineup", "taxi_in"].includes(ac.phase)) continue;
      const turn = Math.abs(angleDiff(ac.hdg, was.hdg)), way = Math.hypot(ac.pos.x - was.x, ac.pos.y - was.y); if (turn > .3 && way < 3 * turn * Math.PI / 180) spin.set(`${ac.callsign} ${ac.phase}`, (spin.get(`${ac.callsign} ${ac.phase}`) ?? 0) + turn);
    } });
    for (const [who, turn] of spin) assert(turn < 40, `${id} ${seed}: ${who} dreht sich ${Math.round(turn)}° fast ohne zu rollen`);
  }
});
test("Kein Weg führt durch einen Zaun", () => {
  const side = (p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => Math.sign((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x));
  for (const id of REAL_AIRPORTS) {
    const def = getAirport(id), fence = def.fence === false ? [] : def.scenery?.boundary ?? [], at = new Map(def.nodes.map((node) => [node.id, node.pos]));
    for (const edge of def.edges) { const a = at.get(edge.a)!, b = at.get(edge.b)!; fence.forEach((c, i) => { const d = fence[(i + 1) % fence.length]!; assert(side(a, c, d) === side(b, c, d) || side(c, a, b) === side(d, a, b), `${id}: ${edge.a}–${edge.b} kreuzt den Zaun`); }); }
  }
  assert.equal(getAirport("k1t7").fence, false);
});
test("Lichtet sich der Nebel, stößt niemand zusammen", () => {
  for (const code of ["EDLD-1200-N-270-08-CLEARING-0006", "EDLD-0800-H-000-03-CLEARING-0112", "K1T7-0930-H-225-03-CLEARING-1093", "EDLD-1300-H-000-03-CLEARING-2072", "EDLD-0900-N-270-08-CLEARING-0198", "K1T7-2130-H-225-03-CLEARING-0061", "K1T7-0730-H-090-08-CLEARING-0190", "EDLD-1900-H-180-03-CLEARING-0047"]) {
    const level = createScenario(parseScenario(code)!), world = play(new World(level, { mode: "standard", safetyMode: "guarded" }));
    assert.equal(world.status, "finished", `${code}: ${world.failureReason}`); assert(world.score.landings + world.score.takeoffs >= level.targetMovements, `${code}: Ziel verfehlt`);
  }
});
test("Im Endanflug sinken Flugzeuge gleichmäßig, die Nase nickt nicht", () => {
  for (const id of Object.keys(AIRPORTS)) {
    const last = new Map<string, number>(), world: World = new World(createSeedShift(id as "k1t7", "a"), { mode: "standard", safetyMode: "guarded" }); let ticks = 0, jumps = 0;
    play(world, () => { for (const ac of world.aircraftList()) { if (ac.phase !== "approach") { last.delete(ac.id); continue; } const was = last.get(ac.id); last.set(ac.id, ac.vs); if (was === undefined) continue; ticks++; if (Math.abs(ac.vs - was) > .5) jumps++; } });
    assert(ticks > 500 && jumps / ticks < .02, `${id}: ${jumps} Sprünge in ${ticks} Schritten`);
  }
});
test("In den USA wird Englisch gefunkt, auch wenn das Spiel deutsch ist", () => {
  const texts = (id: "k1t7" | "edld") => play(new World(createSeedShift(id, "a"), { mode: "standard", safetyMode: "guarded" })).snapshot().radio.filter((line) => line.seat !== "SYS").map((line) => line.text);
  const texan = texts("k1t7"); assert(texan.length > 5); for (const text of texan) assert.doesNotMatch(text, /[äöüß]|Piste|Rollen|Wind \d+ Grad|kilomet/, text);
  assert(texan.some((text) => /runway \d\d/.test(text))); assert(texan.some((text) => /miles? out|departing runway|clear of runway|taxiing to/.test(text)));
  assert.equal(spokenText("contact 122.975"), "contact one two two point niner seven five"); assert.match(T.top.movements, /Flüge/);
  assert.match(R.atis.sight(16.1), /10 miles/); assert.equal(R.atis.sight(1.7), "1 mile"); assert.match(atisText({ letter: "A", issuedAt: 0, dirDeg: 180, windKt: 5, gustKt: 5, visibilityKm: 16.1, rain: "none", temperatureC: 24 }, "Kestrel", "13", 600), /^Kestrel information A/);
  assert(texts("edld").some((text) => /Piste/.test(text))); assert.equal(spokenText("Piste 08"), "Piste null acht");
  tuneRadio("en-US"); setLanguage("en"); assert.match(R.radio.requestLanding(10), /5 miles/); tuneRadio(); assert.match(R.radio.requestLanding(10), /10 kilometres/);
  const voice = (name: string, lang: string) => ({ voiceURI: name, name, lang, localService: true }); assert.deepEqual(languageVoices([voice("Hazel", "en-GB"), voice("Zira", "en-US")], "en", true, "US").map(shortName), ["Zira", "Hazel"]);
});
test("Oben steht die Zahl aller Flüge, nicht das Ziel", () => {
  for (const id of REAL_AIRPORTS) { const level = createSeedShift(id, "a"), snap = play(new World(level, { mode: "standard", safetyMode: "guarded" })).snapshot(); assert.equal(snap.movementsTotal, 11); assert.equal(snap.movementsTarget, 9); assert(snap.score.landings + snap.score.takeoffs <= snap.movementsTotal); assert.match(shiftObjectives(snap, 6)[1]!.value, /^\d+ \/ 11 · Ziel 9$/); }
});
/** Legs of the taxiways as the map has them, the short drives to the stands, and whether a spot lies on an apron */
const pavement = (id: string) => { const def = getAirport(id), { taxiways, aprons } = def.scenery!, at = new Map(def.nodes.map((node) => [node.id, node])), drives = def.edges.map((edge) => [at.get(edge.a)!, at.get(edge.b)!] as const).filter((pair) => pair.some((node) => node.kind === "apron" || node.kind === "stand")), legs = [...taxiways.flatMap((way) => way.slice(1).map((b, i) => [way[i]!, b] as const)), ...drives.map(([a, b]) => [a.pos, b.pos] as const)]; return { legs, apron: (p: Vec2) => aprons.some((ring) => ring.reduce((within, a, i) => { const b = ring[(i + 1) % ring.length]!; return (a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x ? !within : within; }, false)) }; };
const beside = (p: Vec2, [a, b]: readonly [Vec2, Vec2]) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); };
test("Rollhalte liegen genau auf der gezeichneten Markierung", () => {
  for (const id of REAL_AIRPORTS) { const def = getAirport(id); if (def.scenery!.holds.length) for (const runway of def.runways) { const { pos } = def.nodes.find((node) => node.id === runway.holding)!; assert(def.scenery!.holds.some((hold) => Math.hypot(hold.x - pos.x, hold.y - pos.y) < 3), `${id} ${runway.id}: Rollhalt neben der Markierung`); } }
});
test("Am Rollhalt: Nase vor der Markierung, fast gerade, und nicht bei jedem Piloten gleich", () => {
  for (const id of REAL_AIRPORTS) for (const runway of getAirport(id).runways) {
    const headings = new Set<number>(); let seen = 0;
    for (const variant of [1, 2]) {
      const world = new World(createScenario({ ...DEFAULT_SCENARIO, airport: id, windDirDeg: Math.round(runway.hdg / 45) * 45 % 360, windKt: 6, variant }), { mode: "standard", safetyMode: "guarded" }); if (world.idx.runway.id !== runway.id) continue;
      const was = new Map<string, string>(), hold = world.idx.nodes.get(world.idx.holdingNode)!.pos, painted = !!world.idx.def.scenery!.holds.length;
      play(world, () => { for (const ac of world.aircraftList()) {
        if (ac.phase === "hold_short" && was.get(ac.id) !== "hold_short") {
          const nose = { x: ac.pos.x + Math.sin(ac.hdg * Math.PI / 180) * ac.lengthM / 2, y: ac.pos.y + Math.cos(ac.hdg * Math.PI / 180) * ac.lengthM / 2 }, gap = Math.abs(lateralOffset(world.idx, nose)) - Math.abs(lateralOffset(world.idx, hold)), leg = pavement(id).legs.filter(([a, b]) => Math.hypot(a.x - b.x, a.y - b.y) > 1).sort((a, b) => beside(hold, a) - beside(hold, b))[0]!, way = bearing(leg[0], leg[1]), skew = Math.min(Math.abs(angleDiff(ac.hdg, way)), Math.abs(angleDiff(ac.hdg, way + 180)));
          assert(gap > .9, `${id} ${runway.id} ${ac.callsign}: Nase ${gap.toFixed(1)} m vor der Markierung`); if (painted) assert(skew < 24, `${id} ${runway.id} ${ac.callsign}: steht ${Math.round(skew)}° schräg zur Markierung`);
          headings.add(Math.round(ac.hdg)); seen++;
        }
        was.set(ac.id, ac.phase);
      } });
    }
    assert(seen > 3, `${id} ${runway.id}: ${seen}`); assert(headings.size > 2, `${id} ${runway.id}: alle stehen gleich`);
  }
});
test("Rollende Kleinflugzeuge bleiben auf den echten Rollwegen und Vorfeldern und kürzen nicht über das Gras ab", () => {
  for (const id of REAL_AIRPORTS) for (const seed of ["a", "b"]) {
    const world = new World(createSeedShift(id, seed), { mode: "standard", safetyMode: "guarded" }), { idx } = world, { legs, apron } = pavement(id); let farthest = 0, who = "";
    play(world, () => { for (const ac of world.aircraftList()) {
      if (!["taxi_out", "taxi_in", "lineup"].includes(ac.phase) || !getType(ac.typeId).light || Math.abs(lateralOffset(idx, ac.pos)) < idx.runway.widthM / 2 + 1 || apron(ac.pos)) continue;
      const away = Math.min(...legs.map((leg) => beside(ac.pos, leg)));
      if (away > farthest) { farthest = away; who = `${ac.callsign} ${ac.phase} ${Math.round(ac.pos.x)},${Math.round(ac.pos.y)}`; }
    } });
    // The taxiways are about 15 m wide, so this is still on the hard surface.
    assert(farthest < 7, `${id} ${seed}: ${who} rollt ${farthest.toFixed(1)} m neben der Mittellinie`);
  }
});
test("Start- und Landestrecken passen zu den Mustern, Gegenwind verkürzt sie", () => {
  const measure = (typeId: string, windKt: number) => {
    const level: LevelDef = { id: "probe", name: "Probe", airportId: "edld", startClockMin: 660, durationMin: 40, temperatureC: 15, runwayId: "26", wind: { dirDeg: 265, speedKt: windKt }, maxAircraft: 8, targetMovements: 2, flights: [{ callsign: "D-EAXQ", airline: "x", typeId, kind: "dep", atMin: 0, standId: getAirport("edld").stands[0]!.id }, { callsign: "D-EBXQ", airline: "x", typeId, kind: "arr", atMin: 6, entryFix: "GLADBECK" }] };
    const world = new World(level, { mode: "standard", safetyMode: "guarded" }), was = new Map<string, string>(); let start = 0, roll = 0, touch = 0, stop = 0;
    play(world, () => { for (const ac of world.aircraftList()) { ac.load = null; const at = alongRunway(world.idx, ac.pos), before = was.get(ac.id); if (ac.phase === "takeoff" && before !== "takeoff") start = at; if (ac.phase === "departure" && before === "takeoff") roll = at - start; if (ac.phase === "landing" && before !== "landing") touch = at; if (ac.phase === "landing" && !stop && ac.gs < 15.5) stop = at - touch; was.set(ac.id, ac.phase); } });
    return { roll, stop };
  };
  for (const [typeId, low, high] of [["UL", 150, 230], ["SEP", 330, 420], ["SEPL", 340, 440], ["MEP", 480, 600]] as const) {
    const calm = measure(typeId, 0), windy = measure(typeId, 14); assert(calm.roll > low && calm.roll < high, `${typeId}: Startrolle ${Math.round(calm.roll)} m`); assert(windy.roll < calm.roll * .93, `${typeId}: Gegenwind ${Math.round(windy.roll)} statt ${Math.round(calm.roll)} m`); assert(calm.stop > 100, `${typeId}: Landerolle ${Math.round(calm.stop)} m`);
  }
});
test("Einmotorige: hebt mit 55 KIAS ab, steigt mit 62 bis 50 ft und danach mit 74 KIAS, auch bei Wind", () => {
  for (const speedKt of [0, 9]) {
    const world = new World({ ...getLevel("heide-first"), startClockMin: 660, durationMin: 40, temperatureC: 15, runwayId: "26", wind: { dirDeg: 265, speedKt }, flights: [{ callsign: "D-EQQQ", airline: "x", typeId: "SEP", kind: "dep", atMin: 0, standId: "P1" }, { callsign: "D-EXXX", airline: "x", typeId: "SEP", kind: "dep", atMin: 25, standId: "P1" }] }); const seen: Record<string, number> = {};
    for (let i = 0; i < 12_000 && !seen.high; i++) {
      world.step(); if (i % 20 === 0) botTick(world); const ac = world.aircraftList()[0]; if (!ac) continue; const ias = airspeed(ac, world) * 3600 / 1852, feet = (ac.altM - world.idx.def.elevationM) / .3048;
      if (ac.phase === "takeoff") assert(ac.altM === world.idx.def.elevationM); if (ac.phase !== "departure") continue; seen.rotate ??= ias; assert(ias < 74.5 || feet > 1000, `${ias} KIAS in ${feet} ft`); if (feet > 45 && feet < 50) seen.steep = ias; if (feet > 200) seen.best ??= ias; if (feet > 900) seen.high = ias;
    }
    assert(Math.abs(seen.rotate! - 55) < .3, `Abheben ${seen.rotate}`); assert(Math.abs(seen.steep! - 62) < 1, `Steilflug ${seen.steep}`); assert(Math.abs(seen.best! - 74) < 1, `Steigflug ${seen.best}`); assert(Math.abs(seen.high! - 74) < 1);
  }
});

/** One taxiway for everybody: the parking lies at its western end, the holding point in the east, and arrivals join in between. */
const LANE: [string, number, number, string][] = [["Q0", -720, -150, "taxi"], ["Q1", -660, -150, "apron"], ["Q2", -600, -150, "apron"], ["Q3", -540, -150, "apron"], ["Q4", -480, -150, "apron"], ["Q5", -300, -150, "taxi"], ["Q6", -146, -130, "taxi"], ["Q7", 200, -110, "taxi"], ["Q8", 700, -60, "taxi"]];
function oneLane(detour: boolean): AirportDef {
  const plain = getAirport("edld"), runway = plain.runways.find((item) => item.id === "26")!, keep = ["LC", "HC", "XA3", "HA3"], stands = [1, 2, 3, 4].map((n) => ({ id: `S${n}`, pos: { x: -720 + n * 60, y: -185 }, node: `N${n}`, hdg: 0, size: "M" as const }));
  const extra: typeof LANE = detour ? [["U1", -480, -230, "taxi"], ["U2", -200, -230, "taxi"]] : [], node = ([id, x, y, kind]: typeof LANE[number]) => ({ id, pos: { x, y }, kind }) as AirportDef["nodes"][number];
  const pairs = [...LANE.slice(1).map((item, i) => [LANE[i]![0], item[0]]), ["Q8", "HC"], ["HC", "LC"], ["XA3", "HA3"], ["HA3", "Q6"], ...stands.map((stand, i) => [stand.node, `Q${i + 1}`]), ...detour ? [["Q0", "U1"], ["U1", "U2"], ["U2", "Q7"]] : []];
  return { ...plain, id: "lane", radio: undefined, rules: undefined, scenery: undefined, glider: undefined, heliport: undefined, dropZone: undefined, runways: [{ ...runway, exits: runway.exits.filter((exit) => exit.node === "XA3") }],
    nodes: [...plain.nodes.filter((item) => keep.includes(item.id)), ...[...LANE, ...extra].map(node), ...stands.map((stand) => ({ id: stand.node, pos: stand.pos, kind: "stand" as const }))], edges: pairs.map(([a, b]) => ({ a: a!, b: b!, maxKt: 15 })), stands };
}
test("Gegenverkehr auf einem Rollweg: einer wartet vorher, niemand steht Nase an Nase (GitHub Nr. 2)", () => {
  let waited = 0, long = 0;
  for (const detour of [false, true]) for (const gapMin of [2, 3, 4]) {
    (AIRPORTS as Record<string, AirportDef>).lane = oneLane(detour);
    try {
      const flights = [0, 1, 2, 3].flatMap((i) => [{ callsign: `D-E${"ABCD"[i]}XQ`, airline: "x", typeId: ["SEP", "UL", "SEPL"][i % 3]!, kind: "dep" as const, atMin: i * gapMin, standId: `S${i + 1}` }, { callsign: `D-E${"EFGH"[i]}XQ`, airline: "x", typeId: ["SEPL", "SEP", "UL"][i % 3]!, kind: "arr" as const, atMin: i * gapMin, entryFix: "GLADBECK" }]);
      const world = new World({ id: "lane", name: "Lane", airportId: "lane", startClockMin: 660, durationMin: 60, runwayId: "26", wind: { dirDeg: 265, speedKt: 6 }, maxAircraft: 10, targetMovements: 8, flights }, { mode: "standard", safetyMode: "guarded" });
      play(world, () => {
        for (const ac of world.aircraftList()) { if (ac.blockedBy?.includes("entgegenkommen")) waited++; if (ac.phase === "taxi_out" && ac.route?.nodes?.some((node) => node.id === "U1")) long++; }
      });
      assert.equal(world.score.landings + world.score.takeoffs, 8, `Abstand ${gapMin} min, Umweg ${detour}: ${world.aircraftList().map((ac) => `${ac.callsign} ${ac.phase} ${ac.blockedBy ?? ""}`).join(", ")}`);
      assert(!world.aircraftList().some((ac) => ac.phase === "taxi_in" || ac.phase === "taxi_out"));
    } finally { delete (AIRPORTS as Record<string, AirportDef>).lane; }
  }
  assert(waited > 0, "niemand hat gewartet"); assert(long > 0, "niemand nahm den freien Umweg");
});

console.log(`\n${passed} Prüfungen zu gemeldeten Fehlern bestanden`);
