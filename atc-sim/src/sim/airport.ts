import { getType } from "../data/aircraft-types";
import { radioFor, type RadioPlan } from "./frequencies";
import type { AirportDef, AirportSize, FixDef, RunwayDef, StandDef, TaxiNodeDef } from "./types";
import { GLIDE_SLOPE, ft, kt, norm360 } from "./units";
import { bearing, dist, dot, fromBearing, sub, type Vec2 } from "./vec";
import { T } from "../i18n";

export interface AirportIndex {
  def: AirportDef;
  radio: RadioPlan;
  runway: RunwayDef;
  nodes: Map<string, TaxiNodeDef>;
  stands: Map<string, StandDef>;
  fixes: Map<string, FixDef>;
  adjacency: Map<string, { to: string; kt: number; traffic?: "arr" | "dep" }[]>;
  /** Unit vector along the runway (landing direction) */
  dir: Vec2;
  /** Runway normal (left positive), only used for lateral offset */
  normal: Vec2;
  holdingNode: string;
  lineupNode: string;
  /** Exits sorted by distance from the threshold */
  exitsByDistance: { name: string; node: string; atM: number; highSpeed: boolean }[];
}

const DEFAULT_TAXI_KT = 15;

export function buildAirport(def: AirportDef, runwayId: string, radioPreset?: AirportSize): AirportIndex {
  const runway = def.runways.find((r) => r.id === runwayId);
  if (!runway) throw new Error(T.error.noRunway(def.icao, runwayId));

  const nodes = new Map(def.nodes.map((n) => [n.id, n]));
  const stands = new Map(def.stands.map((s) => [s.id, s]));
  const fixes = new Map(def.fixes.map((f) => [f.name, f]));
  const adjacency: AirportIndex["adjacency"] = new Map();
  for (const n of def.nodes) adjacency.set(n.id, []);

  for (const e of def.edges) {
    if (e.runways && !e.runways.includes(runwayId)) continue;
    if (!nodes.has(e.a)) throw new Error(T.error.edgeNode(def.icao, e.a, e.b, e.a));
    if (!nodes.has(e.b)) throw new Error(T.error.edgeNode(def.icao, e.a, e.b, e.b));
    const kt = e.maxKt ?? DEFAULT_TAXI_KT;
    adjacency.get(e.a)!.push({ to: e.b, kt, traffic: e.traffic });
    if (!e.oneWay) adjacency.get(e.b)!.push({ to: e.a, kt, traffic: e.traffic });
  }

  const holdingNode = (runway.holding ? nodes.get(runway.holding) : def.nodes.find((n) => n.kind === "holding"))?.id;
  const lineupNode = (runway.lineup ? nodes.get(runway.lineup) : def.nodes.find((n) => n.kind === "lineup"))?.id;
  if (!holdingNode) throw new Error(T.error.noHolding(def.icao));
  if (!lineupNode) throw new Error(T.error.noLineup(def.icao));
  const direction = fromBearing(runway.hdg);
  const lineup = sub(nodes.get(lineupNode)!.pos, runway.threshold), lineupAt = dot(lineup, direction);
  if (lineupAt < -(runway.displacedM ?? 0) || lineupAt > 200 || Math.abs(lineup.x * direction.y - lineup.y * direction.x) > 10) throw new Error(T.error.lineupDirection(def.icao, runwayId));
  if (!runway.exits.length) throw new Error(T.error.noExits(def.icao, runwayId));

  for (const s of def.stands) {
    if (!nodes.has(s.node)) throw new Error(T.error.standNode(def.icao, s.id, s.node));
  }
  const arrival = runway.arrival ?? def.arrival, departure = runway.departure ?? def.departure;
  if (!fixes.has(arrival.entryFix)) throw new Error(T.error.noEntry(def.icao, arrival.entryFix));
  if (!fixes.has(arrival.iafFix)) throw new Error(T.error.noIaf(def.icao, arrival.iafFix));
  for (const f of [...departure, ...runway.visualDeparture ?? []]) {
    if (!fixes.has(f)) throw new Error(T.error.noDepartureFix(def.icao, f));
  }

  // Walk the edges backwards to verify every stand reaches the holding point; the graph is directed, so searching outward from there would not prove it.
  const reach = new Set<string>();
  const queue = [holdingNode];
  while (queue.length > 0) {
    const cur = queue.pop()!;
    if (reach.has(cur)) continue;
    reach.add(cur);
    for (const [from, neighbors] of adjacency) if (neighbors.some((nb) => nb.to === cur)) queue.push(from);
  }
  for (const s of def.stands) {
    if (!reach.has(s.node)) throw new Error(T.error.standUnreachable(def.icao, s.id));
  }
  for (const ex of runway.exits) if (!nodes.has(ex.node)) throw new Error(T.error.noExitNode(def.icao, ex.name));

  const dir = fromBearing(runway.hdg);
  const normal = { x: -dir.y, y: dir.x };

  return {
    // From here on the procedures of the active direction are the airport's procedures.
    def: runway.arrival || runway.departure ? { ...def, arrival, departure } : def,
    radio: radioFor(def, runwayId, radioPreset),
    runway,
    nodes,
    stands,
    fixes,
    adjacency,
    dir,
    normal,
    holdingNode,
    lineupNode,
    exitsByDistance: [...runway.exits].sort((a, b) => a.atM - b.atM),
  };
}

/** Nearest usable exit, based on the roll distance needed at the current ground speed */
export function pickExit(idx: AirportIndex, sAlongM: number, gs: number, brake?: number): { name: string; node: string; atM: number } | null {
  return idx.exitsByDistance.find((ex) => usableExit(ex, sAlongM, gs, brake)) ?? null;
}

export function usableExit(ex: { atM: number; highSpeed: boolean }, along: number, gs: number, brake = 2.2): boolean {
  const exitSpeed = kt(12);
  const brakingDistance = Math.max(0, (gs * gs - exitSpeed * exitSpeed) / (2 * brake)) + (gs > kt(20) ? gs * 1.5 : 0);
  return ex.atM >= along - 2 && ex.atM - along + 2 >= brakingDistance;
}

/** Distance from the threshold along the runway (negative before the threshold) */
export function alongRunway(idx: AirportIndex, pos: Vec2): number {
  return dot(sub(pos, idx.runway.threshold), idx.dir);
}

/** Lateral offset from the centreline in metres, positive to the left */
export function lateralOffset(idx: AirportIndex, pos: Vec2): number {
  return dot(sub(pos, idx.runway.threshold), idx.normal);
}

export function distanceToThreshold(idx: AirportIndex, pos: Vec2): number {
  return dist(pos, idx.runway.threshold);
}

/** Height of the 3° glide path at this position in metres */
export function glideAltM(idx: AirportIndex, pos: Vec2): number {
  const beforeThreshold = -alongRunway(idx, pos);
  return idx.def.elevationM + (beforeThreshold >= 0 ? 15 + beforeThreshold * GLIDE_SLOPE : 15 * Math.max(0, 1 + beforeThreshold / 250) ** 2);
}

/** Heights small aircraft use, in feet above sea level in the lowlands. Fields higher up lift them, so that everybody keeps the same room above the ground. */
export const lightAltM = (def: AirportDef, altFt: number): number => ft(altFt) + Math.max(0, def.elevationM - 150);

export function nodePos(idx: AirportIndex, id: string): Vec2 {
  const n = idx.nodes.get(id);
  if (!n) throw new Error(T.error.node(id));
  return n.pos;
}

/** Wide-bodies need a stand of size L. Where a map marks stands as S, they are for small aircraft only. */
export const standFits = (stand: Pick<StandDef, "size">, typeId: string): boolean => { const type = getType(typeId); return type.wake === "H" ? stand.size === "L" : !!type.light || stand.size !== "S"; };

/** Dijkstra: node ids including start and end, or null if unreachable */
export function findTaxiPath(idx: AirportIndex, from: string, to: string, traffic?: "arr" | "dep", /** Steps "a>b" nobody should take */ against?: ReadonlySet<string>): string[] | null {
  if (from === to) return [from];
  const distTo = new Map<string, number>();
  const prev = new Map<string, string>();
  const visited = new Set<string>();
  distTo.set(from, 0);
  const open = new Set<string>([from]);
  while (open.size > 0) {
    let cur: string | null = null;
    let best = Infinity;
    for (const id of open) {
      const d = distTo.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        cur = id;
      }
    }
    if (cur === null) break;
    open.delete(cur);
    if (cur === to) break;
    visited.add(cur);
    for (const nb of idx.adjacency.get(cur) ?? []) {
      if (traffic && nb.traffic && nb.traffic !== traffic) continue;
      if (visited.has(nb.to) || against?.has(`${cur}>${nb.to}`)) continue;
      const nd = best + dist(nodePos(idx, cur), nodePos(idx, nb.to));
      if (nd < (distTo.get(nb.to) ?? Infinity)) {
        distTo.set(nb.to, nd);
        prev.set(nb.to, cur);
        open.add(nb.to);
      }
    }
  }
  if (!distTo.has(to)) return null;
  const path: string[] = [to];
  let cur = to;
  while (cur !== from) {
    const p = prev.get(cur);
    if (!p) return null;
    path.unshift(p);
    cur = p;
  }
  return path;
}

export function pathPoints(idx: AirportIndex, path: string[]): Vec2[] {
  return path.map((id) => nodePos(idx, id));
}

export function standById(idx: AirportIndex, id: string | undefined): StandDef | null {
  if (!id) return null;
  return idx.stands.get(id) ?? null;
}

/** Polyline along the taxi graph to the target node, starting at the aircraft's own position */
export function routeFrom(idx: AirportIndex, startPos: Vec2, startNode: string, targetNode: string, traffic?: "arr" | "dep"): Vec2[] | null {
  const path = findTaxiPath(idx, startNode, targetNode, traffic);
  if (!path) return null;
  return [startPos, ...pathPoints(idx, path)];
}

/** Names of the waypoints after takeoff */
export const departureFixes = (idx: AirportIndex, typeId: string): string[] => getType(typeId).light && idx.runway.visualDeparture || idx.def.departure;

/** Departure route: points flown after takeoff (extended centreline plus waypoints, a simplified SID) */
export function departureRoute(idx: AirportIndex): Vec2[] {
  const pts = [idx.runway.threshold, ...idx.def.departure.map((f) => idx.fixes.get(f)!.pos)];
  return pts;
}

/** Arrival procedure: entry fix → IAF, after that the player vectors or clears the ILS */
export function arrivalRoute(idx: AirportIndex): Vec2[] {
  const entry = idx.fixes.get(idx.def.arrival.entryFix)!.pos;
  const iaf = idx.fixes.get(idx.def.arrival.iafFix)!.pos;
  return [entry, iaf];
}

/** Default heading from the IAF toward the threshold */
export function bearingToThreshold(idx: AirportIndex, pos: Vec2): number {
  return bearing(pos, idx.runway.threshold);
}

export function runwayHeadingDiff(idx: AirportIndex, hdg: number): number {
  const d = Math.abs(norm360(hdg) - norm360(idx.runway.hdg));
  return d > 180 ? 360 - d : d;
}
