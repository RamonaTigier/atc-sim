/** An invented answer of the map server around Schwarze Heide, in the format of Overpass. Names and addresses are made up and must not reach the game. */
const LAT = 51.6160405, LON = 6.8612357, PER_LAT = 111_260, PER_LON = 69_220;
const at = ([x, y]) => ({ lat: LAT + y / PER_LAT, lon: LON + x / PER_LON });
let id = 1;
const way = (points, tags, closed = true) => ({ type: "way", id: id++, tags, geometry: (closed ? [...points, points[0]] : points).map(at) });
const box = (x, y, w, h, turn = 0) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => [x + (a * Math.cos(turn) - b * Math.sin(turn)) / 2, y + (a * Math.sin(turn) + b * Math.cos(turn)) / 2]);
const blob = (x, y, r, n = 24) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = r * (.8 + .2 * Math.sin(i * 2.7)); return [x + Math.cos(a) * k, y + Math.sin(a) * k]; });
const ring = (points) => [...points, points[0]].map(at);

export function mapReply() {
  id = 1; const elements = [
    way(box(-2600, 1900, 1500, 1200, .2), { landuse: "farmland" }), way(box(2300, -1500, 1300, 1000, -.1), { landuse: "farmland" }), way(box(300, -2400, 1700, 900, .1), { landuse: "meadow" }), way(box(2600, 1500, 900, 1300, .3), { landuse: "farmland" }),
    way(blob(-1500, -900, 480), { natural: "wood", name: "Musterwald" }), way(blob(900, 1500, 420), { landuse: "forest" }), way(blob(-2300, -1900, 260), { natural: "water", name: "Mustersee" }), way(blob(1500, -700, 140), { natural: "scrub" }),
    // A forest with a clearing, drawn as two half rings, and reaching far beyond the map
    { type: "relation", id: id++, tags: { type: "multipolygon", landuse: "forest" }, members: [
      { type: "way", role: "outer", geometry: ring(box(-3800, 3600, 5200, 2200)).slice(0, 3) }, { type: "way", role: "outer", geometry: ring(box(-3800, 3600, 5200, 2200)).slice(2) },
      { type: "way", role: "inner", geometry: ring(box(-3000, 3400, 600, 500)) }] },
    way([[-6000, -3300], [-2500, -3000], [600, -3500], [6000, -3100]], { waterway: "river", name: "Musterfluss" }, false), way([[-900, 5000], [-700, 2600], [-1300, 900]], { waterway: "stream" }, false),
    way([[3600, -6000], [3300, -1000], [3700, 6000]], { highway: "motorway", ref: "A 999" }, false), way([[-5000, -1700], [-900, -1500], [1400, -1700], [3300, -1300]], { highway: "secondary", name: "Beispielstraße" }, false),
    way([[1300, -3900], [1400, -1700], [1800, 600], [1700, 4000]], { highway: "tertiary" }, false), way([[2000, -4900], [2300, 0], [2100, 4900]], { railway: "rail" }, false), way([[-4000, 0], [-3500, 100]], { highway: "residential", tunnel: "yes" }, false),
    way(box(1500, -2600, 1100, 900), { landuse: "residential" }),
    // On the airfield: already part of the game's own data
    way(box(100, -125, 20, 12), { building: "yes", name: "Verein Beispiel" }), way(box(0, 20, 400, 100), { landuse: "grass" }),
    way(box(1500, -2300, 24, 14), { building: "church", height: "21 m", name: "Kirche Beispiel" }), way(box(1900, -2900, 70, 45), { building: "industrial", name: "Beispiel GmbH", phone: "+49 000 0000", "addr:street": "Beispielstraße" }), way(box(1200, -2150, 2, 2), { building: "yes" }),
  ];
  for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) if ((i + j) % 5) elements.push(way(box(1010 + i * 85, -3000 + j * 95, 11 + (i * j) % 4, 9, (i % 3) * .1), { building: ["house", "yes", "garage", "apartments"][(i * 3 + j) % 7 % 4], "addr:housenumber": String(i * 10 + j), "building:levels": i === 3 ? "3" : undefined }));
  return { version: .6, osm3s: { timestamp_osm_base: "2026-12-28T10:00:00Z" }, elements };
}
