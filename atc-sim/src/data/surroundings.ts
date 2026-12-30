import type { AirportDef } from "../sim/types";
import type { Vec2 } from "../sim/vec";

/**
 * What lies around a real airport: woods, fields, water, roads and houses from OpenStreetMap (ODbL).
 * Pure conversion without network or storage. Only shapes leave this module: names, addresses and
 * phone numbers of the map are dropped here and never stored.
 */
export const SURROUNDINGS_VERSION = 2;
/** How far the map reaches, how far out it is asked for every detail, and for houses */
export const RADIUS_M = 10_000, DETAIL_M = 5_000, HOUSES_M = 3_000;

export type AreaKind = "wood" | "scrub" | "crop" | "meadow" | "water" | "settled";
export type LineKind = "motorway" | "main" | "road" | "path" | "rail" | "river" | "stream";
export interface AreaShape { kind: AreaKind; outline: Vec2[]; holes: Vec2[][] }
export interface LineShape { kind: LineKind; points: Vec2[] }
export interface HouseShape { outline: Vec2[]; heightM: number }
export interface Surroundings { version: number; airport: string; loadedAt: string; mapDate?: string; areas: AreaShape[]; lines: LineShape[]; houses: HouseShape[] }

type Point = { lat: number; lon: number } | null;
export interface MapElement { type: "node" | "way" | "relation"; id: number; tags?: Record<string, string>; geometry?: Point[]; members?: { type: string; role: string; geometry?: Point[] }[] }
export interface MapReply { osm3s?: { timestamp_osm_base?: string }; elements: MapElement[]; remark?: string }

const METRES_PER_DEGREE = 111_195;
export function surroundingsQuery({ lat, lon }: { lat: number; lon: number }): string {
  const box = (radius: number) => { const dLat = radius / METRES_PER_DEGREE, dLon = dLat / Math.cos(lat * Math.PI / 180); return [lat - dLat, lon - dLon, lat + dLat, lon + dLon].map((value) => value.toFixed(5)).join(","); };
  const wide = box(RADIUS_M), detail = box(DETAIL_M), near = box(HOUSES_M);
  return `[out:json][timeout:90];(${[
    // Large areas may be relations made of several ways.
    ...["way", "relation"].flatMap((type) => [
      `${type}["landuse"~"^(forest|farmland|meadow|orchard|residential|industrial|commercial|reservoir|basin)$"](${wide});`,
      `${type}["natural"~"^(wood|scrub|heath|grassland|water)$"](${wide});`]),
    `way["landuse"="grass"](${detail});`,
    `way["waterway"~"^(river|canal)$"](${wide});`, `way["waterway"="stream"](${detail});`,
    `way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"](${wide});`,
    `way["highway"~"^(unclassified|residential|motorway_link|trunk_link|primary_link|living_street)$"](${detail});`,
    `way["highway"~"^(service|track)$"](${box(1_800)});`,
    `way["railway"="rail"](${wide});`, `way["building"](${near});`,
  ].join("")});out geom;`;
}

function areaKind(tags: Record<string, string>): AreaKind | undefined {
  const { landuse, natural } = tags;
  if (natural === "water" || landuse === "reservoir" || landuse === "basin") return "water";
  if (natural === "wood" || landuse === "forest") return "wood";
  if (natural === "scrub" || natural === "heath" || landuse === "orchard") return "scrub";
  if (landuse === "farmland") return "crop";
  if (landuse === "meadow" || landuse === "grass" || natural === "grassland") return "meadow";
  return ["residential", "industrial", "commercial"].includes(landuse ?? "") ? "settled" : undefined;
}
function lineKind(tags: Record<string, string>): LineKind | undefined {
  if (tags.tunnel && tags.tunnel !== "no") return undefined;
  if (tags.waterway) return tags.waterway === "stream" ? "stream" : "river";
  if (tags.railway) return "rail";
  if (/^(motorway|trunk)$/.test(tags.highway ?? "")) return "motorway";
  if (/^(primary|secondary|tertiary|motorway_link|trunk_link|primary_link)$/.test(tags.highway ?? "")) return "main";
  return tags.highway ? /^(service|track)$/.test(tags.highway) ? "path" : "road" : undefined;
}

const HEIGHTS: Record<string, number> = { house: 8, detached: 8, semidetached_house: 8, terrace: 8, bungalow: 5, residential: 9, apartments: 13, farm: 9, barn: 8, farm_auxiliary: 6, industrial: 9, warehouse: 9, church: 14, garage: 3, garages: 3, shed: 3, hut: 3, roof: 4, carport: 3, greenhouse: 4 };
/** Heights are rare on the map. Without one the kind and the size of the building decide. */
export function houseHeight(tags: Record<string, string>, areaM2: number): number {
  const given = Number.parseFloat(tags.height ?? ""), levels = Number.parseFloat(tags["building:levels"] ?? "");
  const height = given > 0 ? given : levels > 0 ? levels * 3 + 2 : HEIGHTS[tags.building ?? ""] ?? (areaM2 < 45 ? 3 : areaM2 > 600 ? 8 : 7);
  return Math.round(Math.min(120, Math.max(2.5, height)) * 10) / 10;
}

export const areaOf = (outline: Vec2[]): number => Math.abs(outline.reduce((sum, a, i) => { const b = outline[(i + 1) % outline.length]!; return sum + a.x * b.y - b.x * a.y; }, 0)) / 2;
export const contains = (p: Vec2, polygon: Vec2[]): boolean => polygon.reduce((hit, a, i) => { const b = polygon[(i + 1) % polygon.length]!; return (a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x ? !hit : hit; }, false);
export const middle = (points: Vec2[]): Vec2 => ({ x: points.reduce((sum, p) => sum + p.x, 0) / points.length, y: points.reduce((sum, p) => sum + p.y, 0) / points.length });

/** Leaves out points that hardly change the shape (Douglas-Peucker). */
export function simplify(points: Vec2[], tolerance: number): Vec2[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length), stack: [number, number][] = [[0, points.length - 1]]; keep[0] = keep[points.length - 1] = 1;
  while (stack.length) {
    const [from, to] = stack.pop()!, a = points[from]!, b = points[to]!, dx = b.x - a.x, dy = b.y - a.y, size = dx * dx + dy * dy; let worst = tolerance, at = -1;
    for (let i = from + 1; i < to; i++) { const p = points[i]!, t = size ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / size)) : 0, d = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); if (d > worst) { worst = d; at = i; } }
    if (at > 0) { keep[at] = 1; stack.push([from, at], [at, to]); }
  }
  return points.filter((_, i) => keep[i]);
}

/** Cuts an outline at the square around the airport. Large rivers and forests reach far beyond it. */
export function clipArea(outline: Vec2[], limit: number): Vec2[] {
  let shape = outline;
  for (const [axis, side] of [["x", 1], ["x", -1], ["y", 1], ["y", -1]] as const) {
    const inside = (p: Vec2) => p[axis] * side <= limit, next: Vec2[] = [];
    shape.forEach((a, i) => {
      const b = shape[(i + 1) % shape.length]!; if (inside(a)) next.push(a);
      if (inside(a) !== inside(b)) { const t = (limit * side - a[axis]) / (b[axis] - a[axis]); next.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); }
    });
    shape = next; if (shape.length < 3) return [];
  }
  return shape;
}
/** Pieces of a line inside the square. A segment that crosses the edge stays complete, roads are short enough. */
function clipLine(points: Vec2[], limit: number): Vec2[][] {
  const inside = (p: Vec2) => Math.abs(p.x) <= limit && Math.abs(p.y) <= limit, out: Vec2[][] = []; let piece: Vec2[] = [];
  points.forEach((p, i) => { if (inside(p) || points[i - 1] && inside(points[i - 1]!) || points[i + 1] && inside(points[i + 1]!)) piece.push(p); else if (piece.length) { out.push(piece); piece = []; } });
  return [...out, piece].filter((item) => item.length > 1);
}

/** Joins the member ways of a multipolygon to closed rings. */
function joinRings(parts: Vec2[][]): Vec2[][] {
  const open = parts.filter((part) => part.length > 1).map((part) => [...part]), done: Vec2[][] = [], same = (a: Vec2, b: Vec2) => a.x === b.x && a.y === b.y;
  while (open.length) {
    let ring = open.pop()!;
    while (!same(ring[0]!, ring.at(-1)!)) {
      const end = ring.at(-1)!, i = open.findIndex((part) => same(part[0]!, end) || same(part.at(-1)!, end)); if (i < 0) break;
      const next = open.splice(i, 1)[0]!; ring = [...ring, ...(same(next[0]!, end) ? next : next.reverse()).slice(1)];
    }
    if (ring.length > 3 && same(ring[0]!, ring.at(-1)!)) done.push(ring.slice(0, -1));
  }
  return done;
}

/** Same flat plane as the import of the airport files, so roads meet the airport where they should. */
export function toLocal({ lat, lon }: { lat: number; lon: number }): (p: { lat: number; lon: number }) => Vec2 {
  const phi = lat * Math.PI / 180, perLat = 111132.95 - 559.85 * Math.cos(2 * phi) + 1.18 * Math.cos(4 * phi), perLon = 111412.88 * Math.cos(phi) - 93.5 * Math.cos(3 * phi);
  return (p) => ({ x: (p.lon - lon) * perLon, y: (p.lat - lat) * perLat });
}

export function convertSurroundings(reply: MapReply, airport: AirportDef, loadedAt: string): Surroundings {
  if (!airport.geo) throw new Error(`${airport.icao}: geo missing`);
  const local = toLocal(airport.geo), read = (points: Point[] = []) => points.filter((p) => p !== null).map(local);
  const round = (points: Vec2[], digits: number) => { const k = 10 ** digits; return points.map((p) => ({ x: Math.round(p.x * k) / k, y: Math.round(p.y * k) / k })); };
  const boundary = airport.scenery?.boundary, onField = (p: Vec2) => !!boundary && contains(p, boundary), known = airport.scenery?.buildings.map((item) => middle(item.outline)) ?? [];
  const areas: AreaShape[] = [], lines: LineShape[] = [], houses: HouseShape[] = [];
  /** Far away, small shapes and small corners cannot be seen. */
  const distant = (ring: Vec2[]) => ring.every((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) > DETAIL_M);
  const shape = (ring: Vec2[]) => round(simplify([...clipArea(ring, RADIUS_M)].flatMap((p, i, all) => i === all.length - 1 ? [p, all[0]!] : [p]), distant(ring) ? 6 : 1.5).slice(0, -1), 0);

  for (const element of reply.elements) {
    const tags = element.tags ?? {};
    if (tags.building && tags.building !== "no") {
      // The airport's own buildings are part of its data, with doors and roofs.
      if (element.type !== "way") continue;
      const outline = joinRings([read(element.geometry)])[0]; if (!outline) continue;
      const at = middle(outline), size = areaOf(outline); if (size < 12 || onField(at) || known.some((p) => Math.hypot(p.x - at.x, p.y - at.y) < 8)) continue;
      houses.push({ outline: round(simplify([...outline, outline[0]!], .4).slice(0, -1), 1), heightM: houseHeight(tags, size) }); continue;
    }
    const line = element.type === "way" ? lineKind(tags) : undefined;
    if (line) { for (const piece of clipLine(read(element.geometry), RADIUS_M)) if (!onField(middle(piece))) lines.push({ kind: line, points: round(simplify(piece, .8), 1) }); continue; }
    const kind = areaKind(tags); if (!kind) continue;
    const members = element.members ?? [], outer = element.type === "relation" ? joinRings(members.filter((item) => item.role !== "inner").map((item) => read(item.geometry))) : joinRings([read(element.geometry)]);
    const inner = joinRings(members.filter((item) => item.role === "inner").map((item) => read(item.geometry)));
    for (const ring of outer) {
      const outline = shape(ring); if (outline.length < 3 || areaOf(outline) < (distant(outline) ? 4_000 : 60) || onField(middle(outline)) && kind !== "wood" && kind !== "water") continue;
      areas.push({ kind, outline, holes: inner.filter((hole) => contains(hole[0]!, ring)).map(shape).filter((hole) => hole.length > 2 && areaOf(hole) > 60) });
    }
  }
  return { version: SURROUNDINGS_VERSION, airport: airport.id, loadedAt, ...(reply.osm3s?.timestamp_osm_base && { mapDate: reply.osm3s.timestamp_osm_base.slice(0, 10) }), areas, lines, houses };
}

/** Data from browser storage may be old or incomplete. */
export function isSurroundings(value: unknown, airport: string): value is Surroundings {
  const data = value as Surroundings | null;
  return !!data && typeof data === "object" && data.version === SURROUNDINGS_VERSION && data.airport === airport && Array.isArray(data.areas) && Array.isArray(data.lines) && Array.isArray(data.houses);
}
