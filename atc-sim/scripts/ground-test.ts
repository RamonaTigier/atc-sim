import assert from "node:assert/strict";
import { shiftObjectives } from "../src/sim/debrief";
import { AIRPORTS, REAL_AIRPORTS, getAirport } from "../src/data/airports";
import { R, T, setLanguage, tuneRadio } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import { createScenario, createSeedShift, parseScenario } from "../src/sim/scenario";
import type { LevelDef } from "../src/sim/types";
import { angleDiff } from "../src/sim/units";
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
  assert.match(R.atis.sight(16.1), /10 miles/); assert.equal(R.atis.sight(1.7), "1 mile"); assert.match(atisText({ letter: "A", issuedAt: 0, dirDeg: 180, windKt: 5, gustKt: 5, visibilityKm: 16.1, rain: "none" }, "Kestrel", "13", 600), /^Kestrel information A/);
  assert(texts("edld").some((text) => /Piste/.test(text))); assert.equal(spokenText("Piste 08"), "Piste null acht");
  tuneRadio("en-US"); setLanguage("en"); assert.match(R.radio.requestLanding(10), /5 miles/); tuneRadio(); assert.match(R.radio.requestLanding(10), /10 kilometres/);
  const voice = (name: string, lang: string) => ({ voiceURI: name, name, lang, localService: true }); assert.deepEqual(languageVoices([voice("Hazel", "en-GB"), voice("Zira", "en-US")], "en", true, "US").map(shortName), ["Zira", "Hazel"]);
});
test("Oben steht die Zahl aller Flüge, nicht das Ziel", () => {
  for (const id of REAL_AIRPORTS) { const level = createSeedShift(id, "a"), snap = play(new World(level, { mode: "standard", safetyMode: "guarded" })).snapshot(); assert.equal(snap.movementsTotal, 11); assert.equal(snap.movementsTarget, 9); assert(snap.score.landings + snap.score.takeoffs <= snap.movementsTotal); assert.match(shiftObjectives(snap, 6)[1]!.value, /^\d+ \/ 11 · Ziel 9$/); }
});
console.log(`\n${passed} Prüfungen zu gemeldeten Fehlern bestanden`);
