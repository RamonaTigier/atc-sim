import assert from "node:assert/strict";
import { AIRPORTS } from "../src/data/airports";
import { LEVELS } from "../src/data/levels";
import { createChallenge } from "../src/sim/challenge";
import type { Aircraft } from "../src/sim/types";
import { AIRCRAFT_TYPES } from "../src/data/aircraft-types";
import { makeAircraftMesh } from "../src/views/aircraft-model";
import { lampsFor } from "../src/views/aircraft-lights";
import { runwayJoints } from "../src/views/airfield-model";
import { gazeAt, needsRing, runwayYaw, swing, pictureTime } from "../src/views/scene3d";
import { TICK } from "../src/sim/constants";
import { CLEAR_M, MIN_VISIBILITY_M, fogRange, skyAt } from "../src/views/sky";

let passed = 0;
function test(name: string, run: () => void) { run(); passed++; console.log(`✓ ${name}`); }

test("Turmblick: Piste passt ganz ins Bild oder die Schwelle bleibt am Rand sichtbar", () => {
  const { pos } = AIRPORTS.kestrel.tower!, { threshold, end } = AIRPORTS.kestrel.runways[0]!;
  const angle = (yaw: number, point: { x: number; y: number }) => { const d = Math.atan2(pos.x - point.x, point.y - pos.y) - yaw; return Math.atan2(Math.sin(d), Math.cos(d)); };
  for (const degrees of [40, 60, 80, 100]) {
    const view = degrees * Math.PI / 180, yaw = runwayYaw(pos, threshold, end, view);
    assert(Math.abs(angle(yaw, threshold)) < view / 2, `Schwelle fehlt bei ${degrees}°`); assert(Math.cos(yaw) < 0, "Blick muss nach Süden zur Piste gehen");
  }
  const wide = runwayYaw(pos, threshold, end, 2.6); assert(Math.abs(Math.abs(angle(wide, threshold)) - Math.abs(angle(wide, end))) < 1e-9);
  // Mirrored runway direction and a tower on the other side work the same way.
  const south = runwayYaw({ x: 0, y: -500 }, end, threshold, 1); assert(Math.cos(south) > 0);
});

test("Turmblick: Richtung zum gewählten Flugzeug stimmt in alle Himmelsrichtungen und nach oben", () => {
  const eye = { x: 100, y: 10, z: -50 }, deg = (rad: number) => Math.round(rad * 180 / Math.PI);
  // Scene north is -z. The camera looks north at yaw 0 and turns left with growing yaw.
  assert.deepEqual([[100, -550], [600, -50], [-400, -50]].map(([x, z]) => deg(gazeAt(eye, { x: x!, y: 10, z: z! }).yaw) + 0), [0, -90, 90]);
  assert.equal(Math.abs(deg(gazeAt(eye, { x: 100, y: 10, z: 450 }).yaw)), 180); assert.equal(deg(gazeAt(eye, { x: 200, y: 110, z: -50 }).pitch), 45); assert(gazeAt(eye, { x: 130, y: 0, z: -50 }).pitch < 0);
});

test("Wetter: ohne Angabe klar, dazwischen gleitend, nie unter der Mindestsicht", () => {
  assert.deepEqual(skyAt({}, 0), { visibilityM: CLEAR_M, rain: 0, murk: 0 });
  const sky = [{ atMin: 5, visibilityM: 2000, rain: 0 }, { atMin: 10, visibilityM: 8000, rain: 1 }], at = (minute: number) => skyAt({ sky }, minute * 60);
  assert.equal(Math.round(at(0).visibilityM), 2000); assert.equal(Math.round(at(7.5).visibilityM), 4000); assert.equal(at(7.5).rain, .5); assert.equal(Math.round(at(60).visibilityM), 8000);
  assert.equal(skyAt({ sky: [{ atMin: 0, visibilityM: 10, rain: 9 }] }, 0).visibilityM, MIN_VISIBILITY_M); assert.equal(skyAt({ sky: [{ atMin: 0, visibilityM: 10, rain: 9 }] }, 0).rain, 1);
  for (const level of LEVELS) for (let minute = 0; minute <= level.durationMin; minute++) { const now = skyAt(level, minute * 60); assert(now.murk >= 0 && now.murk <= 1 && Number.isFinite(now.visibilityM)); }
  assert(skyAt(LEVELS.find((level) => level.id === "operating-windows")!, 11 * 60).rain > .5);
});

test("Nebel: klarer Tag wie bisher, Piste vom Turm aus erst ab mäßiger Sicht erkennbar, von oben dünner", () => {
  const clear = fogRange(CLEAR_M, 40); assert.equal(Math.round(clear.near), 4800); assert.equal(Math.round(clear.far), 26_000);
  const dense = fogRange(MIN_VISIBILITY_M, 36), above = fogRange(MIN_VISIBILITY_M, 3000);
  assert(dense.far < 300 && above.far > 6000); const usual = fogRange(1800, 36); assert(usual.near < 100 && usual.far > 900, "Schwelle ist 870 m entfernt");
});

test("Seeds: Wetter ist wiederholbar und verschieden", () => {
  assert.deepEqual(createChallenge("TEST").sky, createChallenge("TEST").sky);
  const kinds = new Set(Array.from({ length: 40 }, (_, i) => { const sky = createChallenge(i + 1).sky!; return sky.some((frame) => frame.rain > 0) ? "Regen" : sky.some((frame) => frame.visibilityM < 4000) ? "Nebel" : sky.length ? "Dunst" : "klar"; }));
  assert.equal(kinds.size, 4);
});

test("Lichter: am Stand aus, Landescheinwerfer im Anflug, Blitze nur auf der Piste und in der Luft", () => {
  const lamps = (phase: Aircraft["phase"], time = 0) => lampsFor({ phase, lengthM: 37, takeoffPending: false }, 0, time, 0);
  assert.equal(lamps("parked").length, 0);
  assert(lamps("approach").some((lamp) => lamp.beam && lamp.sizePx > 20)); assert(lamps("taxi_out").every((lamp) => lamp.sizePx < 20));
  assert(lamps("takeoff").length > lamps("takeoff", .6).length); assert(!lamps("taxi_out").some((lamp) => lamp.sizePx === 15));
});

test("Positionslichter: links rot, rechts grün, hinten weiß, bei jedem Flugzeugtyp am Flügelende", () => {
  const steady = lampsFor({ phase: "departure", lengthM: 8, takeoffPending: false }, 300, .6, 0).filter((lamp) => lamp.mount), color = (mount: string) => steady.find((lamp) => lamp.mount === mount)!;
  assert(color("left").at[1] < 0 && color("right").at[1] > 0); const [r, g, b] = color("left").color as [number, number, number], [r2, g2, b2] = color("right").color as [number, number, number]; assert(r > .9 && g < .1 && b < .1); assert(g2 > .8 && r2 < .1 && b2 < .4); assert(color("tail").color.every((part) => part > .85));
  // Gliders fly by day and carry none.
  const lit = Object.keys(AIRCRAFT_TYPES).filter((type) => makeAircraftMesh(type, "Test").userData.nav); assert(lit.length >= 8, lit.join());
  for (const type of lit) { const { left, right, tail } = makeAircraftMesh(type, "Test").userData.nav; assert(left.z < 0 && right.z > 0 && left.z === -right.z, type); assert(tail.x < left.x && tail.z === 0, type); }
});

test("Mitdrehen: weich hinterher, auf kurzem Weg über Nord, abschaltbar, ruhig bei kleinen Korrekturen", () => {
  const run = (from: number, to: number, seconds: number, turning = true) => { let course = from, fastest = 0; for (let i = 0; i < seconds * 60; i++) { const next = swing(course, to, 1 / 60, turning); fastest = Math.max(fastest, Math.abs(next - course) * 60); course = next; } return { course, fastest }; };
  const turn = run(90, 180, 8); assert(Math.abs(turn.course - 180) < 1); assert(turn.fastest <= 38.01); const north = run(350, 10, 6); assert(Math.abs(north.course - 370) < 1, "kurzer Weg"); assert.equal(run(90, 180, 8, false).course, 90);
  // Weaving by two degrees twice a second hardly shows.
  let course = 90, low = 90, high = 90; for (let i = 0; i < 600; i++) { course = swing(course, 90 + 2 * Math.sin(i / 60 * Math.PI * 4), 1 / 60, true); low = Math.min(low, course); high = Math.max(high, course); } assert(high - low < .6, String(high - low));
  // A glider in a thermal turns 14 degrees a second. At any speed of the game the camera stays the same bit behind and never swings back.
  for (const speed of [1, 2, 4]) { let heading = 0, view = 0, most = 0; for (let i = 0; i < 1800; i++) { const step = speed / 60; heading += 14 * step; const next = swing(view, heading, step, true); assert(next >= view, "Kamera schwingt zurück"); view = next; most = Math.max(most, heading - view); } assert(most < 15, `${speed}×: ${most} Grad zurück`); }
  assert(!needsRing("follow", 900, 7) && !needsRing("overview", 60, 7) && needsRing("tower", 500, 7) && needsRing("top", 900, 37), "Ring nur, wo er beim Finden hilft");
});

test("Verfolgerkamera in der Kurve: gleichmäßig, auch wenn die Simulation nur zehnmal je Sekunde rechnet", () => {
  for (const speed of [1, 2, 4]) for (const fps of [30, 60, 144]) {
    let time = 0, spare = 0, last = pictureTime(0, 0), heading = 0, view = 0, before = 0, uneven = 0;
    for (let i = 0; i < fps * 12; i++) {
      spare += speed / fps; while (spare >= TICK) { time += TICK; spare -= TICK; }
      const now = pictureTime(time, spare / TICK), passed = now - last; last = now; heading += 14 * passed; const next = swing(view, heading, passed, true), rate = (next - view) / passed;
      if (i > fps * 6) uneven = Math.max(uneven, Math.abs(rate - before)); before = rate; view = next;
    }
    assert(uneven < .2, `${speed}×, ${fps} Bilder: Drehung schwankt um ${uneven} Grad je Sekunde`);
  }
});

test("Belag: Rollwege, die auf die Piste einschwenken, schließen ohne Lücke an sie an", () => {
  const at = (along: number, right = 0) => ({ x: along, y: -right }), dir = { x: 1, y: 0 }, area = (ring: { x: number; y: number }[]) => Math.abs(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]!; return sum + p.x * q.y - q.x * p.y; }, 0)) / 2;
  // Once around the end of a runway 1000 by 40 m, as in Essen-Mülheim
  const around = [at(990, 60), at(1010, 35), at(1012, 15), at(1000, 0)], patches = runwayJoints([around], at, dir, 1000, 40), covered = patches.reduce((sum, ring) => sum + area(ring), 0); assert(covered > 150 && covered < 700, `${covered}`); assert(patches.every((ring) => ring.every((p) => p.x > 985)));
  assert.deepEqual(runwayJoints([[at(0, 45), at(1000, 45)]], at, dir, 1000, 40), [], "ein Rollweg daneben bekommt nichts");
  const straight = runwayJoints([[at(500, 80), at(500, 0)]], at, dir, 1000, 40); assert(straight.reduce((sum, ring) => sum + area(ring), 0) < 1, "senkrecht fehlt nichts");
});
test("Hubschrauber: Positionslichter sitzen an der Kabine und am Leitwerk, nicht in der Luft", () => {
  const { left, right, tail } = makeAircraftMesh("HELI", "D-HNXA").userData.nav; assert(left.z < 0 && left.z > -1.1 && right.z === -left.z); assert(left.x > -1 && left.x < 3.2 && left.y > .8 && left.y < 2.6); assert(tail.x < -5.5 && tail.x > -6.6 && tail.z === 0);
});

console.log(`\nTests zu Ansicht und Wetter bestanden: ${passed}`);
