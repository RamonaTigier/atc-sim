import { confirmed } from "./test-radio";
import { AIRPORTS } from "../src/data/airports";
import { alongRunway, buildAirport, findTaxiPath, lateralOffset } from "../src/sim/airport";
import { botTick } from "../src/sim/bot";
import { makeRoute } from "../src/sim/route";
import { World, TICK } from "../src/sim/world";
import { getLevel, LEVELS } from "../src/data/levels";
import { kt as ktRaw, nm, toKt } from "../src/sim/units";
import { dist } from "../src/sim/vec";

let pass = 0;
const failures: string[] = [];

function check(name: string, fn: () => boolean | string): void {
  try {
    const r = fn();
    if (r === true) {
      pass += 1;
    } else {
      failures.push(`${name}: ${r === false ? "Prüfung ist falsch" : r}`);
    }
  } catch (e) {
    failures.push(`${name}: Fehler ${(e as Error).message}`);
  }
}

check("Flughafendaten: Kestrel lässt sich mit Piste 27 aufbauen", () => {
  const idx = buildAirport(AIRPORTS.kestrel, "27");
  return idx.runway.threshold.x === 1200 || "falsche Schwelle";
});

check("Flughafendaten: jede Position erreicht den Rollhalt", () => {
  const idx = buildAirport(AIRPORTS.kestrel, "27");
  for (const s of idx.def.stands) {
    const p = findTaxiPath(idx, s.node, idx.holdingNode);
    if (!p) return `Position ${s.id} nicht erreichbar`;
  }
  return true;
});

check("Flughafendaten: jeder Abrollweg führt zu einer Position", () => {
  const idx = buildAirport(AIRPORTS.kestrel, "27");
  for (const ex of idx.runway.exits) {
    const p = findTaxiPath(idx, ex.node, "ST1");
    if (!p) return `Abrollweg ${ex.name} nicht erreichbar`;
  }
  return true;
});

check("Route: gerade Linie wird bis zum Ende abgefahren", () => {
  const r = makeRoute([
    { x: 0, y: 0 },
    { x: 1000, y: 0 },
    { x: 1000, y: 1000 },
  ]);
  let s = r.follow({ x: 0, y: 0 }, 50);
  for (let i = 0; i < 100 && !s.finished; i++) {
    const p = { x: s.target.x, y: s.target.y };
    s = r.follow(p, 50);
  }
  if (!s.finished) return "Ziel nicht erreicht";
  return Math.abs(r.total - 2000) < 1 || `Gesamtlänge ${r.total}`;
});

check("Route: seitlicher Versatz führt nicht zum Kreisen", () => {
  const r = makeRoute([
    { x: 0, y: 0 },
    { x: 2000, y: 0 },
  ]);
  const a = r.follow({ x: 300, y: 200 }, 100);
  const s1 = a.s;
  const b = r.follow({ x: 200, y: -200 }, 100);
  return b.s >= s1 - 13 || `s läuft zurück: ${s1} -> ${b.s}`;
});

check("Schichten: alle starten und laufen 60 Sekunden", () => {
  for (const lvl of LEVELS) {
    const w = new World(lvl, { safetyMode: "guarded" });
    for (let i = 0; i < 600; i++) w.step();
    for (const ac of w.aircraftList()) {
      if (!Number.isFinite(ac.pos.x) || !Number.isFinite(ac.altM)) return `${lvl.id}enthält NaN`;
    }
  }
  return true;
});

check("Ablauf: der Bot schafft eine volle Schicht", () => {
  const lvl = getLevel("morning-rush");
  const w = new World(lvl, { safetyMode: "guarded" });
  const steps = Math.ceil((lvl.durationMin * 60) / TICK);
  for (let i = 0; i < steps; i++) {
    w.step();
    if (i % 20 === 0) botTick(w);
  }
  const landed = w.score.landings;
  const took = w.score.takeoffs;
  if (landed < 3) return `nur ${landed} Landungen`;
  if (took < 2) return `nur ${took} Starts`;
  if (w.score.landings + w.score.takeoffs < 6) return `insgesamt nur ${landed + took}`;
  if (landed !== 6 || took !== 5 || w.score.violations !== 0 || w.score.goArounds !== 0) return `erwartet 11 Flüge ohne Verstoß/Durchstarten, tatsächlich ${JSON.stringify(w.score)}`;
  return true;
});

check("Ablauf: ein Anflug folgt der Route, fängt das ILS ein und landet", () => {
  const lvl = { ...getLevel("tutorial") };
  const w = new World(lvl, { safetyMode: "guarded" });
  let landed = false;
  for (let i = 0; i < 20 * 60 * 10 && !landed; i++) {
    w.step();
    if (i % 20 === 0) botTick(w);
    landed = w.score.landings > 0;
  }
  return landed || "keine Landung in 20 Minuten";
});

check("Ablauf: ein Abflug schafft Pushback, Rollen, Start und Übergabe", () => {
  const lvl = { ...getLevel("tutorial"), flights: [{ callsign: "TST001", airline: "Test", typeId: "A320", kind: "dep" as const, atMin: 0, standId: "S2" }] };
  const w = new World(lvl, { safetyMode: "guarded" });
  let took = false;
  for (let i = 0; i < 15 * 60 * 10 && !took; i++) {
    w.step();
    if (i % 20 === 0) botTick(w);
    took = w.score.takeoffs > 0;
  }
  return took || "kein Start in 15 Minuten";
});

check("Pistensperre: keine Landefreigabe bei belegter Piste", () => {
  const lvl = getLevel("morning-rush");
  const w = new World(lvl, { safetyMode: "guarded" });
  for (let i = 0; i < 300; i++) w.step();
  const ac = w.aircraftList()[0];
  if (!ac) return "kein Flugzeug erzeugt";
  ac.phase = "approach";
  ac.approach = { runwayId: "27", established: true };
  const other = { ...ac, id: "occupant", callsign: "BUSY", phase: "lineup" as const };
  w.aircraft.set(other.id, other);
  w.occupyRunway(other);
  const res = confirmed(w, ac.id, { kind: "land" });
  return !res.ok && res.reason.includes("BUSY") || "muss wegen belegter Piste abgelehnt werden";
});

check("Staffelung: zu nahe Flugzeuge gelten als Konflikt", () => {
  const lvl = getLevel("tutorial");
  const w = new World(lvl, { safetyMode: "guarded" });
  for (let i = 0; i < 300; i++) w.step();
  const list = w.aircraftList();
  if (list.length < 1) return "kein Flugzeug vorhanden";
  const a = list[0]!;
  const b = { ...a, id: "fake", callsign: "FAKE1", pos: { x: a.pos.x + nm(1), y: a.pos.y }, altM: a.altM + 50 };
  w.aircraft.set(b.id, b);
  for (let i = 0; i < 20; i++) w.step();
  return w.conflicts.length > 0 || "kein Konflikt erkannt";
});

check("Einheiten: Tempo lässt sich hin und zurück umrechnen", () => {
  return Math.abs(toKt(ktRaw(1)) - 1) < 1e-9 || "Umrechnung stimmt nicht";
});

check("Boden: alle Positionen bleiben plausibel", () => {
  const lvl = getLevel("morning-rush");
  const w = new World(lvl, { safetyMode: "guarded" });
  for (let i = 0; i < 4500; i++) {
    w.step();
    if (i % 20 === 0) botTick(w);
    for (const ac of w.aircraftList()) {
      if (ac.altM < -1) return `${ac.callsign}hat negative Höhe`;
      if (dist(ac.pos, { x: 0, y: 0 }) > 60000) return `${ac.callsign}ist über 60 km entfernt`;
    }
  }
  return true;
});

function singleDeparture() {
  const w = new World({ ...getLevel("tutorial"), flights: [{ callsign: "DEP1", airline: "Test", typeId: "A320", kind: "dep", atMin: 0, standId: "S2" }] });
  w.step();
  return { w, ac: w.aircraftList()[0]! };
}

function singleArrival() {
  const w = new World(getLevel("tutorial"), { safetyMode: "guarded" });
  w.step();
  return { w, ac: w.aircraftList()[0]! };
}

check("Pushback: alle vier Richtungen führen zum Start", () => {
  for (const hdg of [0, 90, 180, 270]) {
    const { w, ac } = singleDeparture();
    confirmed(w, ac.id, { kind: "pushback", hdg });
    for (let i = 0; i < 9000; i++) { w.step(); if (i % 20 === 0) botTick(w); }
    if (w.score.takeoffs !== 1) return `Nase ${hdg}° hängt in ${ac.phase}`;
  }
  return true;
});

check("Pushback: Halten stoppt wirklich, Weiterrollen setzt fort", () => {
  const { w, ac } = singleDeparture();
  confirmed(w, ac.id, { kind: "pushback", hdg: 180 });
  confirmed(w, ac.id, { kind: "hold" });
  for (let i = 0; i < 50 && ac.gs > 0; i++) w.step();
  const pos = { ...ac.pos };
  for (let i = 0; i < 100; i++) w.step();
  if (dist(pos, ac.pos) > 0.01) return "bewegt sich trotz Halt";
  confirmed(w, ac.id, { kind: "resume" });
  for (let i = 0; i < 100; i++) w.step();
  return dist(pos, ac.pos) > 10;
});

check("Start: Freigabe beim Aufrollen gilt erst nach dem Ausrichten", () => {
  const { w, ac } = singleDeparture();
  ac.phase = "hold_short"; ac.pos = { ...w.idx.nodes.get(w.idx.holdingNode)!.pos };
  confirmed(w, ac.id, { kind: "lineup" });
  confirmed(w, ac.id, { kind: "takeoff" });
  if (w.aircraft.get(ac.id)?.phase !== "lineup") return "startet schon auf dem Rollweg";
  for (let i = 0; i < 1000 && w.aircraft.get(ac.id)?.phase === "lineup"; i++) w.step();
  return w.aircraft.get(ac.id)?.phase === "takeoff" && Math.abs(lateralOffset(w.idx, ac.pos)) < 1;
});

check("Anflug: falsche Piste und zu frühe Landefreigabe werden abgelehnt", () => {
  const { w, ac } = singleArrival();
  ac.pos = { x: 18000, y: 0 };
  if (confirmed(w, ac.id, { kind: "approach", runwayId: "09" }).ok) return "falsche Piste angenommen";
  confirmed(w, ac.id, { kind: "approach", runwayId: "27" });
  return !confirmed(w, ac.id, { kind: "land" }).ok;
});

check("Reservierung: Landefreigabe sperrt die Piste, die Rücknahme gibt sie frei", () => {
  const { w, ac } = singleArrival();
  ac.phase = "approach";
  ac.approach = { runwayId: "27", established: true };
  const dep = { ...singleDeparture().ac, id: "dep", phase: "hold_short" as const };
  w.aircraft.set(dep.id, dep);
  if (!confirmed(w, ac.id, { kind: "land" }).ok) return "keine Landefreigabe möglich";
  if (confirmed(w, dep.id, { kind: "lineup" }).ok || confirmed(w, dep.id, { kind: "takeoff" }).ok) return "Reservierung sperrt nicht";
  confirmed(w, ac.id, { kind: "cancelLanding" });
  confirmed(w, ac.id, { kind: "goAround" });
  return confirmed(w, dep.id, { kind: "lineup" }).ok;
});

check("Anflug: Kurs oder Direkt führt zurück in die Führung", () => {
  for (const cmd of [{ kind: "heading" as const, hdg: 250 }, { kind: "direct" as const, fix: "KAVLA" }]) {
    const { w, ac } = singleArrival();
    ac.phase = "approach"; ac.approach = { runwayId: "27", established: true }; ac.landCleared = true;
    confirmed(w, ac.id, cmd);
    if (w.aircraft.get(ac.id)?.phase !== "arrival" || ac.approach || ac.landCleared) return "noch im Endanflug oder Freigabe geblieben";
  }
  return true;
});

check("Anflug: Tempoanweisung wirkt", () => {
  const { w, ac } = singleArrival();
  ac.pos = { x: 22000, y: 0 }; ac.hdg = 270;
  confirmed(w, ac.id, { kind: "approach", runwayId: "27" });
  confirmed(w, ac.id, { kind: "speed", kt: 160 });
  for (let i = 0; i < 500; i++) w.step();
  return toKt(ac.gs) <= 161 || `Tempo weiterhin ${toKt(ac.gs)}`;
});

check("Nach dem Durchstarten: Direkt zum IAF bleibt gültig", () => {
  const { w, ac } = singleArrival();
  ac.phase = "approach"; ac.approach = { runwayId: "27", established: true };
  ac.pos = { x: -2000, y: 0 }; ac.hdg = 270;
  confirmed(w, ac.id, { kind: "goAround" });
  confirmed(w, ac.id, { kind: "direct", fix: "KAVLA" });
  for (let i = 0; i < 100; i++) w.step();
  return ac.route !== null && ac.clearedHdg === null && w.score.goArounds === 1;
});

check("Landung: zu hoch oder seitlich versetzt heißt Durchstarten", () => {
  for (const [alt, offset] of [[800, 0], [8, 400]]) {
    const { w, ac } = singleArrival();
    ac.phase = "approach"; ac.approach = { runwayId: "27", established: true }; ac.landCleared = true;
    ac.pos = { x: 1199, y: offset! }; ac.hdg = 270; ac.altM = alt!;
    w.step();
    if (w.score.landings !== 0 || w.score.goArounds !== 1 || w.aircraft.get(ac.id)?.phase !== "arrival") return "instabiler Anflug als Landung gezählt";
  }
  return true;
});

check("Ausrollen: Abrollweg wird erreicht, Piste bleibt bis zum Heck belegt", () => {
  const { w, ac } = singleArrival();
  ac.phase = "landing"; ac.pos = { x: 1100, y: 0 }; ac.gs = ktRaw(10); ac.hdg = 270;
  ac.altM = w.idx.def.elevationM; ac.route = null; ac.exitNodeId = "E_A2";
  w.occupyRunway(ac);
  for (let i = 0; i < 3000 && ac.phase === "landing"; i++) w.step();
  if (w.aircraft.get(ac.id)?.phase !== "taxi_in") return `steht bei ${alongRunway(w.idx, ac.pos)} m`;
  if (w.runwayOccupantId !== ac.id) return "Piste vor dem Heck freigegeben";
  for (let i = 0; i < 500 && w.runwayOccupantId; i++) w.step();
  return w.runwayOccupantId === null && Math.abs(lateralOffset(w.idx, ac.pos)) > 60;
});

check("Abrollen: verpasster Abrollweg wird abgelehnt", () => {
  const { w, ac } = singleArrival();
  ac.phase = "landing"; ac.pos = { x: 100, y: 0 }; ac.gs = ktRaw(10);
  return !confirmed(w, ac.id, { kind: "exit", nodeId: "E_A1" }).ok && ac.exitNodeId === null;
});

check("Verkehr: belegte Position blockiert keine Anflüge", () => {
  const dep = { callsign: "D1", airline: "Test", typeId: "A320", kind: "dep" as const, atMin: 0, standId: "S2" };
  const w = new World({ ...getLevel("tutorial"), flights: [dep, { ...dep, callsign: "D2" }, { ...dep, callsign: "A1", kind: "arr" }] });
  for (let i = 0; i < 100; i++) w.step();
  return w.aircraftList().some((a) => a.callsign === "A1") && w.aircraft.size === 2;
});

check("Positionen: bei voller Belegung keine doppelte Vergabe", () => {
  const { w, ac } = singleArrival();
  for (const stand of w.idx.def.stands) w.aircraft.set(stand.id, { ...ac, id: stand.id, phase: "parked", standId: stand.id });
  return w.assignStand(ac) === null;
});

check("Aufräumen: Entfernen gibt Piste und Auswahl frei", () => {
  const { w, ac } = singleDeparture();
  w.select(ac.id); w.occupyRunway(ac); w.finish(ac);
  return w.selectedId === null && w.runwayOccupantId === null && w.aircraft.size === 0;
});

check("Befehle: ungültige Werte und Befehle nach dem Ende ändern nichts", () => {
  const { w, ac } = singleArrival();
  for (const cmd of [{ kind: "speed" as const, kt: NaN }, { kind: "altitude" as const, altFt: -100 }, { kind: "heading" as const, hdg: Infinity }]) {
    if (confirmed(w, ac.id, cmd).ok) return "ungültigen Befehl angenommen";
  }
  w.status = "finished";
  return !confirmed(w, ac.id, { kind: "heading", hdg: 50 }).ok;
});

check("Snapshot: verschachtelte Objekte ändern die Welt nicht", () => {
  const { w, ac } = singleArrival();
  const snap = w.snapshot().aircraft[0]!;
  snap.pos.x = 0; snap.scored.landed = true; snap.route!.minS = 10000; snap.route!.points[0]!.x = 0;
  return ac.pos.x !== 0 && !ac.scored.landed && ac.route!.minS !== 10000 && ac.route!.points[0]!.x !== 0;
});

console.log(`\nBestanden: ${pass} / ${pass + failures.length}`);
if (failures.length > 0) {
  console.log("Fehlgeschlagen:");
  for (const f of failures) console.log("  - " + f);
  process.exit(1);
}
