import assert from "node:assert/strict";
import { AIRPORTS } from "../src/data/airports";
import { LEVELS } from "../src/data/levels";
import { createChallenge } from "../src/sim/challenge";
import { restoreShift, saveShift } from "../src/sim/save";
import type { Aircraft, LevelDef } from "../src/sim/types";
import { World } from "../src/sim/world";
import { lampsFor } from "../src/views/aircraft-lights";
import { gazeAt, runwayYaw } from "../src/views/scene3d";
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

test("Nebel: klarer Tag wie bisher, Piste vom Turm aus erkennbar, von oben dünner", () => {
  const clear = fogRange(CLEAR_M, 40); assert.equal(Math.round(clear.near), 4800); assert.equal(Math.round(clear.far), 26_000);
  const dense = fogRange(MIN_VISIBILITY_M, 36), above = fogRange(MIN_VISIBILITY_M, 3000);
  assert(dense.near < 100 && dense.far > 900, "Schwelle ist 870 m entfernt"); assert(above.far > 6000);
});

test("Seeds: Wetter ist wiederholbar und verschieden", () => {
  assert.deepEqual(createChallenge("TEST").sky, createChallenge("TEST").sky);
  const kinds = new Set(Array.from({ length: 40 }, (_, i) => { const sky = createChallenge(i + 1).sky!; return sky.some((frame) => frame.rain > 0) ? "Regen" : sky.some((frame) => frame.visibilityM < 4000) ? "Nebel" : sky.length ? "Dunst" : "klar"; }));
  assert.equal(kinds.size, 4);
});

test("Wetter ändert keinen Spielstand", () => {
  const level = LEVELS.find((item) => item.id === "morning-rush")!, world = new World(level, { mode: "standard" });
  for (let i = 0; i < 1200; i++) world.step();
  const save = JSON.parse(JSON.stringify(saveShift(world, level.id, 1)));
  const changed = { ...level, sky: [{ atMin: 0, visibilityM: 9000, rain: 1 }] } as LevelDef;
  assert.equal(restoreShift(save, changed).ok, true); delete save.record.level.sky; assert.equal(restoreShift(save, level).ok, true);
});

test("Lichter: am Stand aus, Landescheinwerfer im Anflug, Blitze nur auf der Piste und in der Luft", () => {
  const lamps = (phase: Aircraft["phase"], time = 0) => lampsFor({ phase, lengthM: 37, takeoffPending: false }, 0, time, 0);
  assert.equal(lamps("parked").length, 0);
  assert(lamps("approach").some((lamp) => lamp.beam && lamp.sizePx > 20)); assert(lamps("taxi_out").every((lamp) => lamp.sizePx < 20));
  assert(lamps("takeoff").length > lamps("takeoff", .6).length); assert(!lamps("taxi_out").some((lamp) => lamp.sizePx === 15));
});

console.log(`\nTests zu Ansicht und Wetter bestanden: ${passed}`);
