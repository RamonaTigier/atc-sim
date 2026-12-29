import assert from "node:assert/strict";
import { treesAround, WoodMap } from "../src/views/forest";
import { getAirport } from "../src/data/airports";
import { areaOf, clipArea, contains, convertSurroundings, DETAIL_M, HOUSES_M, houseHeight, isSurroundings, RADIUS_M, simplify, surroundingsQuery, toLocal, type MapReply } from "../src/data/surroundings";
// @ts-expect-error Plain JavaScript, shared with the browser test
import { mapReply } from "./test-map.mjs";

let passed = 0;
function test(name: string, run: () => void) { run(); passed++; console.log(`✓ ${name}`); }
const airport = getAirport("edld"), reply = () => mapReply() as unknown as MapReply, data = convertSurroundings(reply(), airport, "2026-12-28T12:00:00Z");

test("Abfrage: nur Formen, begrenzter Umkreis, Häuser enger als der Rest", () => {
  const query = surroundingsQuery(airport.geo!); assert.match(query, /^\[out:json\]\[timeout:90\];\(.*\);out geom;$/);
  const box = (part: string) => query.split(";").find((item) => item.includes(part))!.match(/\(([-\d.,]+)\)$/)![1]!.split(",").map(Number) as [number, number, number, number];
  const km = ([south, west, north, east]: [number, number, number, number]) => [(north - south) * 111.2, (east - west) * 69.2].map(Math.round);
  assert.deepEqual(km(box('"building"')), [HOUSES_M * 2 / 1000, HOUSES_M * 2 / 1000]); assert.deepEqual(km(box('"railway"')), [RADIUS_M * 2 / 1000, RADIUS_M * 2 / 1000]);
  for (const part of ['"landuse"="grass"', '"waterway"="stream"', 'unclassified|residential']) assert.deepEqual(km(box(part)), [DETAIL_M * 2 / 1000, DETAIL_M * 2 / 1000], part);
  assert(RADIUS_M >= 10_000 && HOUSES_M < DETAIL_M && DETAIL_M < RADIUS_M);
  for (const type of ["way", "relation"]) assert(query.includes(`${type}["landuse"`)); assert(!/name|addr|phone|shop|amenity/.test(query));
});
test("Der Ursprung passt zur Flughafendatei", () => {
  // Both runway ends as they are on the map
  const local = toLocal(airport.geo!), west = local({ lat: 51.6155025, lon: 6.8504411 }), east = local({ lat: 51.6165786, lon: 6.8720303 }), runway = airport.runways.find((item) => item.id === "26")!;
  assert(Math.abs(west.x + east.x) < .1 && Math.abs(west.y + east.y) < .1);
  for (const end of [west, east]) assert(Math.min(Math.hypot(end.x - runway.threshold.x, end.y - runway.threshold.y), Math.hypot(end.x - runway.end.x, end.y - runway.end.y)) < 160);
});
test("Umwandlung: Flächen, Linien und Häuser, nichts davon auf dem Platz", () => {
  const kinds = (kind: string) => data.areas.filter((area) => area.kind === kind).length;
  assert.deepEqual(["crop", "meadow", "wood", "water", "scrub", "settled"].map(kinds), [3, 1, 3, 1, 1, 1]);
  assert.deepEqual(["motorway", "main", "road", "rail", "river", "stream"].map((kind) => data.lines.filter((line) => line.kind === kind).length), [1, 2, 0, 1, 1, 1]);
  assert(data.houses.length > 60); assert.equal(data.houses.filter((house) => contains(house.outline[0]!, airport.scenery!.boundary!)).length, 0); assert.equal(data.mapDate, "2026-12-28");
});
test("Ein Wald aus zwei Teilstücken wird geschlossen, beschnitten und behält seine Lichtung", () => {
  const forest = data.areas.find((area) => area.holes.length)!; assert.equal(forest.kind, "wood"); assert.equal(forest.holes.length, 1); assert(Math.abs(areaOf(forest.holes[0]!) - 300_000) < 5_000);
  for (const area of data.areas) for (const p of area.outline) assert(Math.abs(p.x) <= RADIUS_M && Math.abs(p.y) <= RADIUS_M);
  assert.deepEqual(clipArea([{ x: 9, y: 9 }, { x: 12, y: 9 }, { x: 12, y: 12 }], 5), []); assert.equal(areaOf(clipArea([{ x: -10, y: -10 }, { x: 10, y: -10 }, { x: 10, y: 10 }, { x: -10, y: 10 }], 5)), 100);
});
test("Namen, Adressen und Telefonnummern bleiben draußen", () => {
  const text = JSON.stringify(data); assert(!/Muster|Beispiel|GmbH|Verein|Kirche|\+49|addr|phone|A 999|name/i.test(text)); assert.deepEqual(Object.keys(data).sort(), ["airport", "areas", "houses", "lines", "loadedAt", "mapDate", "version"]);
});
test("Häuserhöhen: Angabe, Stockwerke, sonst Art und Größe", () => {
  assert.equal(houseHeight({ building: "church", height: "21 m" }, 300), 21); assert.equal(houseHeight({ building: "yes", "building:levels": "3" }, 300), 11); assert.equal(houseHeight({ building: "garage" }, 30), 3);
  assert.equal(houseHeight({ building: "yes" }, 30), 3); assert.equal(houseHeight({ building: "yes" }, 120), 7); assert.equal(houseHeight({ building: "yes", height: "Quatsch" }, 120), 7); assert.equal(houseHeight({ building: "yes", height: "9000" }, 120), 120);
});
test("Vereinfachen behält die Form", () => {
  const line = Array.from({ length: 101 }, (_, i) => ({ x: i, y: i === 50 ? 20 : 0 })); assert.deepEqual(simplify(line, 1).map((p) => p.x), [0, 49, 50, 51, 100]); assert.equal(simplify([{ x: 0, y: 0 }, { x: 1, y: 1 }], 5).length, 2);
});
test("Unvollständige Antworten und alte Speicherinhalte schaden nicht", () => {
  const broken: MapReply = { elements: [{ type: "way", id: 1, tags: { building: "yes" } }, { type: "way", id: 2, tags: { natural: "wood" }, geometry: [null, { lat: 51.6, lon: 6.8 }] }, { type: "relation", id: 3, tags: { landuse: "forest" } }, { type: "node", id: 4 }, { type: "way", id: 5, tags: { highway: "primary" }, geometry: [] }] };
  const empty = convertSurroundings(broken, airport, ""); assert.deepEqual([empty.areas, empty.lines, empty.houses], [[], [], []]);
  const stored: Record<string, unknown> = JSON.parse(JSON.stringify(data)); assert(isSurroundings({ ...stored }, "edld")); assert(!isSurroundings({ ...stored }, "kestrel")); assert(!isSurroundings({ ...stored, version: 0 }, "edld")); assert(!isSurroundings(null, "edld")); assert(!isSurroundings({ ...stored, houses: undefined }, "edld"));
  assert.throws(() => convertSurroundings(reply(), getAirport("kestrel"), ""));
});
test("Weit draußen fallen kleine Flächen weg, in Platznähe bleiben sie", () => {
  const patch = (x: number, size: number): MapReply => { const at = (dx: number, dy: number) => ({ lat: airport.geo!.lat + (3000 + dy) / 111_260, lon: airport.geo!.lon + (x + dx) / 69_220 }); return { elements: [{ type: "way", id: 1, tags: { landuse: "meadow" }, geometry: [at(0, 0), at(size, 0), at(size, size), at(0, size), at(0, 0)] }] }; };
  const count = (x: number, size: number) => convertSurroundings(patch(x, size), airport, "").areas.length; assert.deepEqual([count(3000, 40), count(8000, 40), count(8000, 200), count(12_000, 200)], [1, 0, 1, 0]);
});
test("Wälder bestehen aus Bäumen: nur im Umriss, nie auf Wegen, immer an derselben Stelle", () => {
  const woods = new WoodMap(), square = (r: number) => [{ x: -r, y: -r }, { x: r, y: -r }, { x: r, y: r }, { x: -r, y: r }]; woods.area([square(600), square(100)], true); woods.aisle({ kind: "road", points: [{ x: -600, y: 300 }, { x: 600, y: 300 }] });
  assert(woods.has(300, 0) && !woods.has(0, 0) && !woods.has(700, 0) && !woods.has(200, 300));
  const near = treesAround(woods, { x: 0, y: 0 }, true); assert(near.length > 4_000, String(near.length)); assert(near.every(({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) < 606 && Math.max(Math.abs(x), Math.abs(y)) > 94));
  const moved = new Map(treesAround(woods, { x: 90, y: 0 }, true).map((tree) => [`${tree.x},${tree.y}`, tree])); assert(near.filter((tree) => moved.has(`${tree.x},${tree.y}`)).length > near.length * .95);
  assert(treesAround(woods, { x: 0, y: 3_000 }, true).length < near.length / 4, "in der Ferne weniger"); assert(treesAround(woods, { x: 0, y: 0 }, false).length < near.length / 2, "einfache Grafik"); assert.equal(treesAround(woods, { x: 0, y: 9_000 }, true).length, 0);
  // A country full of woods still stays drawable.
  const all = new WoodMap(); all.area([square(12_000)], true); const most = treesAround(all, { x: 0, y: 0 }, true).length; assert(most < 60_000, String(most));
});

console.log(`\n${passed} Prüfungen der Umgebungsdaten bestanden`);
