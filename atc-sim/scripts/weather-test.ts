import assert from "node:assert/strict";
import { getAirport, REAL_AIRPORTS } from "../src/data/airports";
import { readBrightSky, readNws, weatherAccess } from "../src/data/weather-services";
import { setLanguage } from "../src/i18n";
import { botTick } from "../src/sim/bot";
import { liveFrom, packLive, unpackLive, type LiveWeather } from "../src/sim/live-weather";
import { restoreShift, saveShift } from "../src/sim/save";
import { DEFAULT_SCENARIO, SCENARIO_ID, createScenario, liveProblem, parseScenario, playable, runwayFor, scenarioCode } from "../src/sim/scenario";
import { Rng } from "../src/sim/rng";
import { World } from "../src/sim/world";
import { atisAt } from "../src/ui/atis";
import { findLevel } from "../src/ui/saves";
import { cloudsAt, inCloud } from "../src/views/sky";
// @ts-expect-error Plain JavaScript, shared with the browser test
import { brightSkyReply, nwsReply } from "./test-weather.mjs";

let passed = 0;
function test(name: string, run: () => void) { setLanguage("de"); run(); passed++; console.log(`✓ ${name}`); }
const heide = readBrightSky(brightSkyReply())!, texas = readNws(nwsReply(), 30)!;
const withLive = (airport: "edld" | "k1t7", live: LiveWeather) => playable({ ...DEFAULT_SCENARIO, airport, live });
const play = (world: World, ticks = 60_000) => { for (let i = 0; world.status === "running" && i < ticks; i++) { world.step(); if (i % 20 === 0) botTick(world); } return world; };

test("Bright Sky: km/h werden Knoten, Regen zählt nur, wenn etwas fällt", () => {
  assert.deepEqual(heide.live, { measuredAt: Date.parse("2026-12-29T10:30:00Z") / 60_000, dirDeg: 230, windKt: 10, gustKt: 17, visibilityM: 20_000, rain: 0, clouds: 8, temperatureC: 8 }); assert.equal(heide.station, "Dinslaken"); assert.equal(heide.distanceKm, 7);
  const rain = (mm: number | null) => readBrightSky(brightSkyReply({ precipitation_10: mm, precipitation_30: mm, precipitation_60: mm }))!.live.rain; assert.equal(rain(null), 0); assert(rain(.1) > 0 && rain(.1) < .5); assert(rain(.4) >= .5); assert.equal(rain(9), 1);
  // Gaps of the ten-minute values are filled from the longer ones.
  assert.equal(readBrightSky(brightSkyReply({ wind_speed_10: null, wind_direction_10: null, wind_direction_30: 240 }))!.live.dirDeg, 240);
});
test("Amerikanischer Wetterdienst: Wolkenschichten, Regenarten, fehlende Böen", () => {
  assert.deepEqual(texas.live, { measuredAt: Date.parse("2026-12-29T10:05:00Z") / 60_000, dirDeg: 330, windKt: 6, visibilityM: 16_100, rain: 0, clouds: 0 });
  const other = readNws(nwsReply({ presentWeather: [{ intensity: "heavy", weather: "rain", inVicinity: false }, { intensity: null, weather: "fog_mist" }], cloudLayers: [{ amount: "FEW" }, { amount: "OVC" }], windGust: { value: 40 } }), 30)!.live; assert.equal(other.rain, .9); assert.equal(other.clouds, 8); assert.equal(other.gustKt, 22);
  assert.equal(readNws(nwsReply({ presentWeather: [{ intensity: "light", weather: "rain", inVicinity: true }] }), 30)!.live.rain, 0);
});
test("Unbrauchbare Antworten ergeben kein Wetter", () => {
  for (const reply of [null, {}, [], "x", { weather: {} }, { weather: { timestamp: "bald" } }, brightSkyReply({ visibility: null }), brightSkyReply({ wind_speed_10: null, wind_speed_30: null, wind_speed_60: null }), brightSkyReply({ wind_direction_10: null, wind_direction_30: null, wind_direction_60: null })]) assert.equal(readBrightSky(reply), null);
  for (const reply of [null, {}, { properties: {} }, nwsReply({ visibility: { value: null } }), nwsReply({ windSpeed: undefined })]) assert.equal(readNws(reply, 30), null);
  const calm = { time: "2026-12-29T10:30:00Z", dirDeg: null, windKmh: 5, gustKmh: null, visibilityM: 9000, rain: 0, cloudShare: .5 }; assert.equal(liveFrom(calm)!.dirDeg, 0); assert.equal(liveFrom({ ...calm, dirDeg: 360 })!.dirDeg, 0);
});
test("Der Code enthält die ganze Messung und bleibt unter 40 Zeichen", () => {
  const rng = new Rng(7); let valid = 0;
  for (let i = 0; i < 3000; i++) {
    const windKt = rng.int(0, 30), live: LiveWeather = { measuredAt: Date.UTC(2026, 11, 29) / 60_000 + rng.int(0, 10_000_000), dirDeg: rng.int(0, 359), windKt, ...(i % 2 && { gustKt: windKt + rng.int(5, 20) }), visibilityM: rng.int(3, 200) * 100, rain: rng.int(0, 10) / 10, clouds: rng.int(0, 8), ...(i % 5 && { temperatureC: rng.int(-40, 45) }) };
    assert.deepEqual(unpackLive(packLive(live), live.dirDeg, live.windKt), live); const airport = i % 3 ? "edld" as const : "k1t7" as const; if (liveProblem(airport, live)) continue;
    valid++; const config = withLive(airport, live), code = scenarioCode(config); assert(code.length < 40, code); assert.deepEqual(parseScenario(code), config); assert.deepEqual(playable(config), config);
  }
  assert(valid > 500); const code = scenarioCode(withLive("edld", heide.live));
  for (const bad of [code.replace(/-M\w+(?=-)/, "-M1WZZZZZZZZZZZZ"), code.replace("-10-", "-60-"), code.replace("-230-", "-400-"), code.replace("EDLD", "KESTREL").replace("230", "090"), code.replace("EDLD", "MOND"), code.replace(/-M\w+(?=-)/, "-M"), code.replace("-M1W", "-MZZ")]) assert.equal(parseScenario(bad), null, bad);
});
test("Die Schicht übernimmt Wind, Böen, Sicht, Regen, Wolken und Messzeit, und die Piste passt", () => {
  const live = { ...heide.live, visibilityM: 4200, rain: .4 }, level = createScenario(withLive("edld", live)); assert.deepEqual(level.wind, { dirDeg: 230, speedKt: 10, gustKt: 17 }); assert.deepEqual(level.sky, [{ atMin: 0, visibilityM: 4200, rain: .4 }]); assert.equal(level.clouds, 8); assert.equal(level.measuredAt, live.measuredAt); assert.equal(level.runwayId, "26");
  assert.equal(createScenario(withLive("edld", { ...live, dirDeg: 60 })).runwayId, "08"); assert.equal(createScenario(withLive("k1t7", texas.live)).runwayId, "31");
  const world = new World(level, { mode: "standard" }); assert.equal(world.windGustKt, 17); world.step(); assert.equal(world.windGustKt, 17); assert.equal(atisAt(level, 0).gustKt, 17);
  assert.equal(createScenario(withLive("edld", heide.live)).sky, undefined);
});
test("Zu starker Wind und zu schlechte Sicht werden erkannt, danach gilt die eigene Einstellung", () => {
  const storm = { ...heide.live, dirDeg: 350, windKt: 25, gustKt: 40 }, fog = { ...heide.live, visibilityM: 1400 }; assert.equal(liveProblem("edld", storm), "wind"); assert.equal(liveProblem("edld", fog), "sight"); assert.equal(liveProblem("edld", { ...fog, visibilityM: 1500 }), undefined); assert.equal(liveProblem("edld", heide.live), undefined);
  // Gusts count, not only the mean wind.
  assert(runwayFor("edld", 350, 12)); assert.equal(runwayFor("edld", 350, 12, 25), undefined);
  assert.equal("live" in playable({ ...DEFAULT_SCENARIO, airport: "edld", live: storm }), false);
});
test("Speichern und Laden ohne Netz: dieselben Werte", () => {
  const level = createScenario(withLive("edld", { ...heide.live, rain: .5, visibilityM: 6000 })), world = play(new World(level, { mode: "standard" }), 5000), save = JSON.parse(JSON.stringify(saveShift(world, SCENARIO_ID, 1))), found = findLevel(save.levelId, save.record.level.seed)!, result = restoreShift(save, found);
  assert(result.ok); assert.equal(result.world.time, world.time); assert.deepEqual(result.world.level.wind, level.wind); assert.deepEqual(result.world.level.sky, level.sky); assert.equal(result.world.level.measuredAt, level.measuredAt); assert.deepEqual(result.world.score, world.score);
});
test("Schichten mit echtem Wetter sind zu schaffen: 120 Mischungen bis an die Grenzen", () => {
  const rng = new Rng(33); let count = 0, flawless = 0;
  while (count < 120) {
    const airport = count % 2 ? "edld" as const : "k1t7" as const, windKt = rng.int(0, 24), live: LiveWeather = { measuredAt: heide.live.measuredAt, dirDeg: rng.int(0, 359), windKt, ...(windKt > 5 && { gustKt: windKt + rng.int(5, 14) }), visibilityM: rng.pick([1500, 1800, 2500, 4000, 7000, 20_000]), rain: rng.pick([0, 0, .3, .9]), clouds: rng.int(0, 8) }; if (liveProblem(airport, live)) continue; count++;
    const level = createScenario({ ...withLive(airport, live), traffic: rng.pick(["low", "normal", "high"] as const), variant: count }), world = play(new World(level, { mode: "standard", safetyMode: "guarded" }));
    assert.equal(world.status, "finished", level.seed); assert(world.score.landings + world.score.takeoffs >= level.targetMovements, `${level.seed}: Ziel verfehlt`); if (!world.score.violations) flawless++;
  }
  assert(flawless >= 116, `${flawless} ohne Verstoß`);
});
test("Jeder echte Platz hat einen Wetterdienst, der erfundene nicht", () => {
  for (const id of REAL_AIRPORTS) assert(weatherAccess(getAirport(id)), id); assert.equal(weatherAccess(getAirport("kestrel")), null);
  assert.match(weatherAccess(getAirport("edld"))!.request, /lat=51\.616&lon=6\.861/);
});
test("Wolken folgen der Messung, sonst dem Wetter der Schicht", () => {
  assert.equal(cloudsAt({ clouds: 0, sky: [{ atMin: 0, visibilityM: 5000, rain: 1 }] }, 0), 0); assert.equal(cloudsAt({}, 0), 2); assert.equal(cloudsAt({ sky: [{ atMin: 0, visibilityM: 5000, rain: .9 }] }, 0), 8); assert.equal(inCloud(400), 0); assert.equal(inCloud(1250), 1); assert.equal(inCloud(1650), 0);
});
test("Amerikanische Kennzeichen beginnen nie mit einer Null", () => {
  for (let variant = 1; variant <= 200; variant++) for (const flight of createScenario({ ...DEFAULT_SCENARIO, airport: "k1t7", traffic: "high", variant }).flights) assert.match(flight.callsign, /^N(?=.{3,5}$)[1-9]\d+[A-HJ-NP-Z]{0,2}$/);
});
console.log(`\n${passed} Prüfungen zum aktuellen Wetter bestanden`);
