import assert from "node:assert/strict";
import { AIRPORTS } from "../src/data/airports";
import { getLevel, LEVELS } from "../src/data/levels";
import { setLanguage, T } from "../src/i18n";
import * as THREE from "three";
import { phaseLabel } from "../src/format";
import { TowCrew } from "../src/views/tow-crew";
import { GliderModel, HOOK, cableSagM, makeGliderMesh } from "../src/views/glider-model";
import { isAirborne } from "../src/sim/aircraft";
import { botTick } from "../src/sim/bot";
import { LIGHT_OFF_ANSWER_SEC, TOW_LINK_M, WINCH_ANSWER_SEC } from "../src/sim/gliders";
import { angleDiff } from "../src/sim/units";
import { recommendedCommand } from "../src/sim/flow";
import { Rng } from "../src/sim/rng";
import { restoreShift, saveShift } from "../src/sim/save";
import { rateShift } from "../src/sim/scoring";
import type { Aircraft, LevelDef } from "../src/sim/types";
import { World } from "../src/sim/world";
import { spokenText } from "../src/ui/speech";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const level = getLevel("heide-gliders"), shifts = LEVELS.filter((item) => item.gliders);
const open = (item: LevelDef = level) => new World(item, { mode: "standard", safetyMode: "guarded" });
const until = (world: World, done: () => boolean, each?: () => void) => { for (let i = 0; i < 40_000 && !done(); i++) { assert.equal(world.status, "running"); world.step(); each?.(); } assert(done(), "Zustand nicht erreicht"); };
function finish(world: World, act: (world: World) => void = botTick, each?: () => void) { for (let i = 0; world.status === "running" && i < 40_000; i++) { world.step(); each?.(); if (i % 20 === 0) act(world); } return world; }
const grade = (world: World) => rateShift(world.score, world.level, "standard", "info").grade;

test("Winde bittet um das Warnlicht, erst danach und nach dem Vorlauf wird gestartet", () => {
  const world = open(), [glider] = world.gliders!.gliders, state = glider!.glider!;
  until(world, () => state.wants === "light"); assert.equal(world.gliders!.lightOn, false); assert(world.radio.some((line) => line.callsign === "Winde" && /D-4718 startbereit, erbitten Warnlicht/.test(line.text)));
  assert.equal(recommendedCommand(world, glider!)?.key, "winch"); assert(world.issue(glider!.id, { kind: "winch" }).ok); assert.equal(world.commandOptions(glider!).length, 0, "Während des Funkspruchs keine zweite Anweisung");
  until(world, () => world.gliders!.lightOn); const since = world.time; until(world, () => state.stage === "launch"); assert(world.time - since >= 5);
  until(world, () => state.stage === "soaring"); assert(glider!.altM - 65 > 300 && glider!.altM - 65 < 450); assert.equal(world.issue(glider!.id, { kind: "lightOff" }).ok, false, "Seil fällt noch");
  until(world, () => state.wants === "off"); assert(world.issue(glider!.id, { kind: "lightOff" }).ok); until(world, () => !world.gliders!.lightOn); assert.equal(world.score.requests, 2);
});

test("Solange das Warnlicht an ist, startet kein Motorflugzeug", () => {
  let launches = 0;
  for (const item of shifts) { const world = open(item), before = new Map<string, string>();
    finish(world, botTick, () => { for (const ac of world.aircraftList()) { if (before.get(ac.id) === "hold_short" && ac.phase !== "hold_short") { launches++; assert(!world.gliders!.lightOn || world.gliders!.switchedAt >= world.time - .2, `${ac.callsign} startet bei Warnlicht`); } before.set(ac.id, ac.phase); } }); }
  assert(launches >= 10);
});

test("Die Winde wartet, bis die Piste frei ist und niemand kurz vor der Landung steht", () => {
  const world = open(); const stages = new Map<string, string>(); let seen = 0;
  finish(world, (item) => { for (const ac of item.everyone()) { const option = item.commandOptions(ac)[0]; if (option && !option.disabledReason && !ac.pendingClearance) item.issue(ac.id, option.command); } },
    () => { for (const ac of world.gliders!.gliders) { const { stage } = ac.glider!; if (stage === "launch" && stages.get(ac.id) !== "launch") { seen++; assert(world.gliders!.lightOn); assert(!world.aircraftList().some((other) => ["lineup", "takeoff", "landing"].includes(other.phase))); } stages.set(ac.id, stage); } });
  assert.equal(seen, 4);
});

test("Ohne Antwort schaltet der Startleiter selbst, das kostet Wertung", () => {
  const world = open(), glider = world.gliders!.gliders[0]!; until(world, () => glider.glider!.wants === "light"); const asked = world.time;
  until(world, () => world.gliders!.lightOn); assert(Math.abs(world.time - asked - WINCH_ANSWER_SEC) < 2); until(world, () => glider.glider!.wants === "off"); const down = world.time;
  until(world, () => !world.gliders!.lightOn); assert(Math.abs(world.time - down - LIGHT_OFF_ANSWER_SEC) < 2); assert(world.score.requestsMissed >= 2);
});

test("Segelflugzeuge bleiben nördlich, halten Abstand und landen auf der eigenen Grasbahn", () => {
  for (const runwayId of ["26", "08"]) {
    const world = open({ ...level, id: `nord-${runwayId}`, runwayId, wind: { dirDeg: runwayId === "26" ? 260 : 85, speedKt: 6 }, flights: level.flights.filter((flight) => flight.kind === "dep"), targetMovements: 6, durationMin: 60 }); let landed = 0, closest = Infinity;
    const strip = AIRPORTS.edld.glider!.landingStrip, line = (x: number) => strip.a.y + (strip.b.y - strip.a.y) * (x - strip.a.x) / (strip.b.x - strip.a.x), last = new Map<string, string>();
    for (let i = 0; i < 18_000 && world.status === "running"; i++) {
      world.step(); if (i % 20 === 0) botTick(world); const air = world.everyone().filter(isAirborne);
      for (const ac of world.gliders!.gliders) {
        assert([ac.pos.x, ac.pos.y, ac.altM, ac.hdg].every(Number.isFinite)); assert(ac.pos.y > line(ac.pos.x) - 25, `${ac.callsign} zu weit südlich (${Math.round(ac.pos.y)})`); assert(ac.altM >= 64.9 && ac.altM < 1000); assert(Math.hypot(ac.pos.x, ac.pos.y) < 4000);
        if (ac.glider!.stage === "landing" && last.get(ac.id) !== "landing") { landed++; assert(Math.abs(ac.pos.y - line(ac.pos.x)) < 12, `${ac.callsign} neben der Bahn`); assert(ac.pos.x > strip.b.x - 5 && ac.pos.x < strip.a.x + 5); } last.set(ac.id, ac.glider!.stage);
        for (const other of air) if (other.id !== ac.id && isAirborne(ac)) closest = Math.min(closest, Math.max(Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y), Math.abs(ac.altM - other.altM) * 3));
      }
    }
    assert(landed >= 1, `${runwayId}: ${landed} Landungen`); assert(closest > 90, `${runwayId}: Abstand ${Math.round(closest)}`);
  }
});

for (const item of shifts) test(`${item.id}: gut geführt Note S, ohne Antworten schlechter`, () => {
  const good = finish(open(item)), idle = finish(open(item), () => {}); assert.equal(good.status, "finished"); assert.equal(good.score.landings + good.score.takeoffs, item.flights.length); assert.equal(grade(good), "S"); assert.equal(idle.status, "finished"); assert(!"SA".includes(grade(idle)));
});

test("40 zufällige Schichten mit Windenbetrieb laufen ohne Stillstand durch", () => {
  for (let n = 0; n < 40; n++) {
    const rng = new Rng(500 + n), east = n % 2 === 1, shake = (spread: number) => (rng.next() - .5) * spread;
    const flights = level.flights.map((flight) => ({ ...flight, atMin: Math.max(0, flight.atMin + shake(3)), ...(flight.kind === "arr" && (flight.typeId === "MEP" ? { entryFix: east ? "DINSLAKEN" : "GLADBECK", arrivalRoute: [east ? "F08" : "F26"] } : { entryFix: east ? "GLADBECK" : "DINSLAKEN" })) })).sort((a, b) => a.atMin - b.atMin);
    const world = finish(open({ ...level, id: `winde-${n}`, runwayId: east ? "08" : "26", wind: { dirDeg: east ? 85 : 260, speedKt: 6 }, durationMin: 60, flights, gliders: level.gliders!.map((plan) => ({ ...plan, launchesMin: plan.launchesMin.map((at) => Math.max(0, at + shake(4))) })) }), n % 3 ? botTick : () => {});
    assert.equal(world.status, "finished", `Schicht ${n}`); assert.equal(world.score.violations, 0); assert.equal(world.score.landings + world.score.takeoffs, flights.length, `Schicht ${n}: nicht alle Flüge fertig`);
  }
});

test("Laden setzt einen laufenden Windenstart exakt fort", () => {
  const world = open(); let i = 0; until(world, () => world.gliders!.gliders.some((ac) => ac.glider!.stage === "launch" && world.time - ac.glider!.since > 15), () => { if (i++ % 20 === 0) botTick(world); });
  const loaded = restoreShift(JSON.parse(JSON.stringify(saveShift(world, level.id, 1))), level); assert(loaded.ok); assert.equal(loaded.world.gliders!.lightOn, true);
  assert.deepEqual(loaded.world.gliders!.gliders.map((ac) => [ac.pos, ac.altM, ac.glider]), world.gliders!.gliders.map((ac) => [ac.pos, ac.altM, ac.glider])); finish(world); finish(loaded.world); assert.deepEqual(loaded.world.score, world.score);
});

test("Andere Schichten bleiben ohne Segelflug, Kennzeichen werden gesprochen", () => {
  assert.equal(new World(getLevel("morning-rush")).gliders, null); assert.throws(() => new World({ ...getLevel("morning-rush"), gliders: level.gliders }), /keine Bahnen für Segelflug/);
  assert.match(spokenText("D-4718 startbereit"), /^Delta vier sieben eins acht startbereit/);
});
test("Am Rollhalt steht der Grund, auf den wirklich gewartet wird", () => {
  const ac = { phase: "hold_short", typeId: "SEP", blockedBy: null as string | null } as Aircraft, label = (reason: string | null) => phaseLabel({ ...ac, blockedBy: reason });
  assert.equal(label(T.ground.warningLight), T.phase.warningLight); assert.equal(label(T.ground.waitClear("D-1234")), T.phase.runwayBusy); assert.equal(label(T.ground.jumpers), T.phase.jumpers); assert.equal(label(T.runway.tooShort(900, 800)), T.phase.tooShort); assert.equal(label(null), T.phase.hold_short);
  // Over a whole shift the strip only speaks of the light while it is on.
  const world = new World(getLevel("heide-gliders")!); let lit = 0; for (let i = 0; i < 24_000 && world.status === "running"; i++) { const before = world.gliders!.lightOn; world.step(); if (i % 20 === 0) botTick(world); for (const plane of world.aircraftList()) if (plane.phase === "hold_short" && phaseLabel(plane) === T.phase.warningLight) { assert(before || world.gliders!.lightOn); lit++; } } assert(lit > 0);
});
test("Seil und Schirm: Haken vor dem Rad unter dem Rumpf, Schirm im Schlepp gefaltet, danach offen", () => {
  const mesh = makeGliderMesh(), wheel = new THREE.Box3().setFromObject(mesh.userData.gear); assert(HOOK.x > wheel.max.x, "vor dem Rad"); assert(HOOK.y > .2 && HOOK.y < .6 && HOOK.z === 0, "unter dem Rumpf");
  const world = new World(getLevel("heide-gliders")!), model = (Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) } }), new GliderModel(world)), chute = model.root.getObjectByName("winch-chute")!, line = (model.root.getObjectByName("winch-cable") as THREE.Line).geometry.getAttribute("position"), wide = () => { const box = new THREE.Box3().setFromObject(chute.children[0]!, true); return Math.min(box.max.x - box.min.x, box.max.z - box.min.z); };
  let towed = 0, opened = 0; for (let i = 0; i < 24_000 && !opened; i++) {
    world.step(); if (i % 20 === 0) botTick(world); const cable = world.gliders!.cable(world.time); model.update(world, (ac) => new THREE.Vector3(ac.pos.x + 1, Math.max(.36, ac.altM - world.idx.def.elevationM), -ac.pos.y)); if (!cable) continue;
    if (cable.glider) { const n = line.count - 1; assert(Math.abs(line.getX(n) - cable.glider.pos.x - 1) < .01, "Seil endet am Haken"); if (!cable.lying) { towed++; assert(chute.position.distanceTo(new THREE.Vector3(line.getX(n), line.getY(n), line.getZ(n))) < 60); } } else if (towed && cable.heightM < 100) opened = wide();
  }
  assert(towed > 0); assert(opened > 2, `Schirm ${opened} m breit`);
});

test("Windenseil: straff beim Schlepp, höchstens 2,5 Prozent Durchhang, danach sinkt der Schirm mit 12 bis 16 m/s", () => {
  for (const length of [300, 500, 740]) for (const deg of [0, 30, 60, 80]) { const share = cableSagM(length, deg * Math.PI / 180) / length; assert(share > .002 && share < .025, `${length} m, ${deg} Grad: ${share}`); }
  const world = new World(getLevel("heide-gliders")!), field = world.gliders!; let from: { t: number; h: number } | null = null, falls = 0;
  for (let i = 0; i < 24_000 && world.status === "running"; i++) {
    world.step(); if (i % 20 === 0) botTick(world); const cable = field.cable(world.time), falling = !!cable && !cable.glider;
    if (falling && !from) from = { t: world.time, h: cable.heightM }; if (!falling && from) { const speed: number = from.h / (world.time - from.t); assert(speed > 12 && speed < 16, `${speed} m/s`); assert(world.time - from.t > 20); falls++; from = null; }
  }
  assert(falls >= 3, String(falls));
});
test("Nach der Landung zieht der Schlepper den Segler an der Nase zurück, nur wer bald startet steht am Seil", () => {
  for (const id of ["heide-gliders", "heide-weekend"]) {
    const world = new World(getLevel(id)!), field = world.gliders!; let towed = 0, hooked = 0;
    for (let i = 0; i < 30_000 && world.status === "running"; i++) {
      world.step(); if (i % 20 === 0) botTick(world);
      const cable = field.cable(world.time); if (cable?.lying) { hooked++; const [at] = cable.glider!.glider!.launchesMin; assert(at !== undefined && at * 60 - world.time < 181, `${cable.glider!.callsign} hängt ohne Start am Seil`); }
      assert(field.gliders.filter((ac) => ac.route && ["towed", "queued"].includes(ac.glider!.stage)).length <= 1, "nur ein Schlepper");
      for (const ac of field.gliders) if (ac.phase === "parked" && ac.gs > 1.1) { towed++; const way = Math.atan2(ac.pos.x - ac.lastPos.x, ac.pos.y - ac.lastPos.y) * 180 / Math.PI; assert(Math.abs(((way - ac.hdg) % 360 + 540) % 360 - 180) < 5, `${ac.callsign} rutscht quer`); assert(ac.gs <= 4.1); }
    }
    assert(towed > 100 && hooked > 100, `${id}: ${towed} ${hooked}`);
  }
});

test("Schlepper lenkt wie ein Fahrzeug, der Segler läuft am Seil nach, ohne Hüpfer in den Kurven", () => {
  for (const id of ["heide-weekend", "heide-gliders"]) {
    const world = new World(getLevel(id), { mode: "standard", safetyMode: "guarded" }), field = world.gliders!; const spots = new Map<string, { x: number; y: number; hdg: number }>(); let before: { id: string; hdg: number; tug: number; speed: number } | null = null, trips = 0, steps = 0;
    for (let i = 0; i < 30_000 && world.status === "running"; i++) {
      world.step(); if (i % 20 === 0) botTick(world);
      // On the ground no glider moves or turns without the tractor. Being unhooked at the start may shift it by a few centimetres.
      for (const item of field.gliders) { const old = spots.get(item.id); spots.set(item.id, { ...item.pos, hdg: item.hdg }); if (!old || item.glider!.tug || !["queued", "ready", "towed"].includes(item.glider!.stage)) continue; assert(Math.hypot(item.pos.x - old.x, item.pos.y - old.y) < .08 && Math.abs(angleDiff(item.hdg, old.hdg)) < .5, `${item.callsign} ${world.time.toFixed(1)} s: rutscht ohne Schlepper um ${Math.hypot(item.pos.x - old.x, item.pos.y - old.y).toFixed(3)} m, ${angleDiff(item.hdg, old.hdg).toFixed(2)} Grad`); }
      const ac = field.gliders.find((item) => item.glider!.tug); if (!ac) { before = null; continue; } const tug = ac.glider!.tug!, at = `${ac.callsign} ${world.time.toFixed(1)} s`;
      if (!before) trips++; else {
        const turned: number = Math.abs(angleDiff(tug.hdg, before.tug)) * 10, along = Math.atan2(tug.pos.x - tug.last.pos.x, tug.pos.y - tug.last.pos.y) * 180 / Math.PI; steps++;
        assert(turned <= tug.speed / 8.9 * 180 / Math.PI + .1, `${at}: Schlepper dreht mit ${turned} Grad/s bei ${tug.speed} m/s`); assert(Math.abs(angleDiff(ac.hdg, before.hdg)) * 10 < 32, `${at}: Segler wird herumgerissen`);
        assert(Math.abs(tug.speed - before.speed) < .17 || tug.speed === 0, `${at}: Ruck`); if (tug.speed > .5) assert(Math.abs(angleDiff(along, tug.hdg)) < 2, `${at}: Schlepper fährt seitwärts`); assert(Math.hypot(tug.pos.x - ac.pos.x, tug.pos.y - ac.pos.y) <= TOW_LINK_M + .5, `${at}: Seil zu lang`);
      }
      before = { id: ac.id, hdg: ac.hdg, tug: tug.hdg, speed: tug.speed };
    }
    assert(trips >= 3 && steps > 500, `${id}: ${trips} Fahrten`);
  }
});
test("Windenstart: flach abheben, weich und nicht unter 5 Sekunden in den Steigflug, höchstens 40 Grad", () => {
  for (const id of ["heide-weekend", "heide-gliders"]) {
    const world = new World(getLevel(id), { mode: "standard", safetyMode: "guarded" }), ground = world.idx.def.elevationM; let i = 0; const flying = () => world.gliders!.gliders.find((ac) => ac.glider!.stage === "launch");
    while (!flying() && i < 20_000) { world.step(); if (i++ % 20 === 0) botTick(world); } const ac = flying()!; let last = { gs: ac.gs, angle: 0, altM: ac.altM }, lift = 0, full = 0, steepest = 0;
    while (ac.glider!.stage === "launch") {
      world.step(); if (i++ % 20 === 0) botTick(world); if (ac.glider!.stage !== "launch") break; const angle = Math.asin(ac.vs / Math.max(1, ac.gs)) * 180 / Math.PI;
      assert(Math.abs(ac.gs - last.gs) <= .85, `Fahrt springt um ${ac.gs - last.gs} m/s`); assert(Math.abs(angle - last.angle) <= 1.05, `Nase dreht ${(angle - last.angle) * 10} Grad je Sekunde`); assert(ac.altM >= last.altM);
      if (!lift && angle > 0) { lift = world.time; assert(ac.gs > 20); } if (!full && angle > 35) full = world.time; if (ac.altM - ground < 5) assert(angle < 10, "steil in Bodennähe"); steepest = Math.max(steepest, angle); last = { gs: ac.gs, angle, altM: ac.altM };
    }
    const height = last.altM - ground; assert(full - lift >= 5, `Steigflug schon nach ${full - lift} s`); assert(steepest > 33 && steepest <= 40, `${steepest} Grad`); assert(height > 250 && height < 450, `ausgeklinkt in ${height} m`);
  }
});

test("Schlepper und Helfer: fahren und gehen ohne Sprung, nie durch einen Segler oder über das Seil", () => {
  for (const [id, runwayId] of [["heide-gliders", "26"], ["heide-weekend", "26"], ["heide-gliders", "08"]] as const) {
    const base = getLevel(id)!, world = new World(runwayId === base.runwayId ? base : { ...level, id: "ost", runwayId, wind: { dirDeg: 85, speedKt: 5 }, flights: level.flights.filter((flight) => flight.kind === "dep").map((flight, n) => ({ ...flight, atMin: 2 + n * 5 })), durationMin: 60, gliders: base.gliders }), field = world.gliders!, crew = new TowCrew(field, new THREE.LineBasicMaterial());
    const tractor = crew.root.getObjectByName("glider-tractor")!, helper = crew.root.getObjectByName("glider-helper")!, hook = (ac: Aircraft) => { const a = ac.hdg * Math.PI / 180; return new THREE.Vector3(ac.pos.x + Math.sin(a) * HOOK.x, HOOK.y, -(ac.pos.y + Math.cos(a) * HOOK.x)); };
    const seen = (object: THREE.Object3D) => { const x = object.position.x - field.launchPoint.x, y = -object.position.z - field.launchPoint.y; return { along: x * field.dir.x + y * field.dir.y, side: x * field.out.x + y * field.out.y }; };
    let before = tractor.position.clone(), walked = helper.position.clone(), roped = 0, hooked = 0, last = seen(tractor), worst = 0;
    for (let i = 0; i < 24_000 && world.time < 2_000; i++) {
      world.step(); if (i % 20 === 0) botTick(world); crew.update(world, hook); const now = seen(tractor), at = `${id} ${runwayId} ${world.time.toFixed(1)} s`;
      if (!i) { before = tractor.position.clone(); walked = helper.position.clone(); } assert(tractor.position.distanceTo(before) < 1.3, `${at}: Schlepper springt ${tractor.position.distanceTo(before)}`); assert(helper.position.distanceTo(walked) < .62, `${at}: Helfer springt ${helper.position.distanceTo(walked)}`); before = tractor.position.clone(); walked = helper.position.clone();
      for (const ac of field.gliders) if (ac.altM - 65 < 3) { const a = ac.hdg * Math.PI / 180, x = tractor.position.x - ac.pos.x, y = -tractor.position.z - ac.pos.y, ahead = x * Math.sin(a) + y * Math.cos(a), beside = Math.abs(x * Math.cos(a) - y * Math.sin(a)); assert(!(ahead > -5 && ahead < 3.6 && beside < 1.4 || ahead > -1.8 && ahead < 2.4 && beside < 8.2), `${at}: Schlepper in ${ac.callsign} (${ahead.toFixed(1)}, ${beside.toFixed(1)})`); }
      const cable = field.cable(world.time); if (cable && last.along > 2 && now.along > 2 && last.side * now.side < 0 && Math.max(Math.abs(last.side), Math.abs(now.side)) > .1) worst++; last = now;
      if (crew.root.getObjectByName("tow-rope")!.visible) roped++; if (cable?.hooking !== undefined && cable.hooking > .45 && cable.hooking < .95) { const end = crew.cableEnd(cable.glider!, cable.hooking, hook)!; assert(Math.hypot(end.x - helper.position.x, end.z - helper.position.z) < 1.6 || world.time < 20, `${at}: niemand hält das Seil`); hooked++; }
    }
    assert.equal(worst, 0, "Schlepper quert das Seil"); assert(roped > 200, String(roped)); assert(hooked > 0);
  }
});

test("Helfer am Flügel geht mit: die Beine bewegen sich in jedem Bild, er bleibt am Flügel, Schritttempo", () => {
  const world = new World(getLevel("heide-gliders")), field = world.gliders!, crew = new TowCrew(field, new THREE.LineBasicMaterial()), helper = crew.root.getObjectByName("glider-helper")!, legs = helper.children.filter((part) => part.type === "Group"), hook = (ac: Aircraft) => new THREE.Vector3(ac.pos.x, .4, -ac.pos.y);
  let i = 0, still = 0, frames = 0, last = 0, fastest = 0; const pulled = () => field.gliders.find((ac) => ac.glider!.stage === "queued" && ac.glider!.tug && ac.gs > 1.5);
  while (world.time < 900) {
    world.step(); if (i++ % 20 === 0) botTick(world);
    for (let share = 1 / 6; share <= 1.01; share += 1 / 6) { crew.update(world, hook, Math.min(1, share)); const ac = pulled(); if (!ac) { frames = 0; continue; } fastest = Math.max(fastest, ac.gs); if (++frames > 60) { const now = legs[0]!.rotation.z; if (Math.abs(now - last) < 1e-4) still++; last = now; assert(Math.hypot(helper.position.x - ac.pos.x, -helper.position.z - ac.pos.y) < 9, "verliert den Flügel"); } }
  }
  assert(fastest > 1.5 && fastest <= 3, `${fastest} m/s`); assert(still < 5, `${still} Bilder ohne Schritt`);
});
console.log(`\nTests zum Segelflug bestanden: ${passed}`);
