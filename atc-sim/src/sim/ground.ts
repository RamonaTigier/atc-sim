import { taxiFactor } from "./runway";
import { findTaxiPath, lateralOffset } from "./airport";
import type { SimEnv } from "./env";
import { getType } from "../data/aircraft-types";
import { makeRoute, makeGroundRoute } from "./route";
import type { Aircraft, Command, Route } from "./types";
import { angleDiff, clamp, kt, norm360 } from "./units";
import { bearing, dist, fromBearing, type Vec2 } from "./vec";
import { T } from "../i18n";

const pointKey = (p: Vec2) => `${Math.round(p.x)},${Math.round(p.y)}`;
const groundPhases = new Set(["parked", "pushback", "taxi_ready", "taxi_out", "hold_short", "lineup", "takeoff", "landing", "taxi_in"]);

/** Where the way out of a stand meets the taxiway */
export const apronOf = (idx: SimEnv["idx"], standNode: string | null | undefined): string | undefined => idx.adjacency.get(standNode ?? "")?.find((edge) => idx.nodes.get(edge.to)?.kind === "apron")?.to;

/** Shared lanes allow convoys. Only junctions are leased; following uses a speed controller. */
export function advanceGround(ac: Aircraft, env: SimEnv, speedKt: number, noseHdg?: number): boolean {
  const route = ac.route;
  ac.blockedBy = null;
  if (!route || route.total < .5) { ac.gs = 0; releaseGround(ac, env); return true; }
  let start = 0;
  let index = 0;
  while (index < route.points.length - 2 && start + dist(route.points[index]!, route.points[index + 1]!) <= route.minS + .01) {
    start += dist(route.points[index]!, route.points[index + 1]!); index++;
  }
  const a = route.points[index]!;
  const b = route.points[index + 1]!;
  const segLength = dist(a, b);
  const progress = route.minS - start;
  const from = [...env.idx.nodes.values()].find((n) => dist(n.pos, a) < 1);
  const to = [...env.idx.nodes.values()].find((n) => dist(n.pos, b) < 1);
  const curve = route.points.length > 20;
  // Being pulled out blocks the way past the stand, even where the aircraft stops beside the node.
  const junction = ac.phase === "pushback" ? env.idx.nodes.get(apronOf(env.idx, ac.groundNodeId) ?? "") : curve ? [...env.idx.nodes.values()].find((n) => dist(n.pos, route.points.at(-1)!) < 1) : to;
  const junctionPoint = junction?.pos ?? b;
  const junctionRemaining = curve ? route.total - route.minS : segLength - progress;
  const limit = (from && to ? env.idx.adjacency.get(from.id)?.find((n) => n.to === to.id)?.kt ?? speedKt : speedKt) * taxiFactor(env);
  let target = kt(Math.min(speedKt, limit));
  let stopS = route.total;
  const keys: string[] = [];
  const startKey = `node:${pointKey(a)}`, endKey = `node:${pointKey(junctionPoint)}`;
  if (from && progress < ac.lengthM / 2 + 15 && (!env.groundLocks.has(startKey) || env.groundLocks.get(startKey) === ac.id)) keys.push(startKey);
  let junctionBlocked = false;
  let junctionGap = ac.lengthM / 2 + 20;
  for (const other of env.aircraftList()) {
    if (other.id === ac.id || !groundPhases.has(other.phase)) continue;
    if (junction && dist(other.pos, junctionPoint) < other.lengthM / 2 + 12 && dist(ac.pos, junctionPoint) > dist(other.pos, junctionPoint) + 2) {
      junctionBlocked = true;
      junctionGap = Math.max(junctionGap, (ac.lengthM + other.lengthM) / 2 + 16);
      ac.blockedBy = T.ground.yieldTo(other.callsign);
    }
  }
  const owner = env.groundLocks.get(endKey);
  if (junction && owner && owner !== ac.id) { junctionBlocked = true; ac.blockedBy = T.ground.junction; const other = env.aircraftList().find((a) => a.id === owner); if (other) junctionGap = Math.max(junctionGap, (ac.lengthM + other.lengthM) / 2 + 16); }
  if (junction && junctionRemaining < ac.lengthM / 2 + 65) {
    if (junctionBlocked) stopS = Math.min(stopS, route.minS + junctionRemaining - junctionGap);
    else keys.push(endKey);
  }
  if (junctionBlocked && env.groundLocks.get(endKey) === ac.id) env.groundLocks.delete(endKey);
  const direction = { x: (b.x - a.x) / segLength, y: (b.y - a.y) / segLength };
  const nextPoint = route.points[index + 2];
  const continuesStraight = nextPoint && Math.abs(angleDiff(bearing(b, nextPoint), bearing(a, b))) < 30;
  for (const other of env.aircraftList()) {
    if (other.id === ac.id || !groundPhases.has(other.phase)) continue;
    // Whoever is being pulled out needs the room up to where the aircraft will stop, not just where it is now.
    const stop = other.phase === "pushback" && other.route?.points.at(-1), spot = stop && dist(ac.pos, stop) < dist(ac.pos, other.pos) ? stop : other.pos;
    const dx = spot.x - ac.pos.x, dy = spot.y - ac.pos.y;
    const ahead = dx * direction.x + dy * direction.y;
    const lateral = Math.abs(dx * direction.y - dy * direction.x);
    const clearance = (ac.lengthM + other.lengthM) / 2 + 12;
    // Small aircraft are pulled out by hand where others taxi past. Those wait, otherwise both would.
    if (ac.phase === "pushback" && ac.pilot && getType(ac.typeId).light && Math.hypot(dx, dy) > clearance - 3) continue;
    // Two small aircraft stopped nose to nose at a junction: the one coming from the runway goes first, as long as there is room to pass.
    if (ac.pilot && other.pilot && getType(ac.typeId).light && other.gs < .05 && other.blockedBy === T.ground.follow(ac.callsign) && Math.hypot(dx, dy) > clearance - 8 &&
      (ac.phase === other.phase ? ac.id < other.id : ac.phase === "taxi_in")) continue;
    if (ahead > 0 && ahead < clearance + 100 + ac.gs * 8 && (continuesStraight || ahead < segLength - progress + other.lengthM / 2 + 5) && lateral < 18) {
      const sameDirection = Math.abs(angleDiff(other.hdg, bearing(a, b))) < 60 && other.phase !== "pushback";
      const leadSpeed = sameDirection ? other.gs : 0;
      target = Math.min(target, Math.max(0, leadSpeed + .3 * (ahead - clearance - 12 - ac.gs * 2)));
      stopS = Math.min(stopS, route.minS + Math.max(0, ahead - clearance));
      ac.blockedBy = T.ground.follow(other.callsign);
    }
  }
  // On short taxiways a queue must not reserve a junction it cannot reach yet: whoever is closer, or not stuck behind somebody, goes first.
  if (getType(ac.typeId).light && junction && keys.includes(endKey) && (ac.gs < .1 && stopS < route.minS + junctionRemaining - 1 ||
    env.aircraftList().some((other) => other.id !== ac.id && other.groundNodeId === ac.groundNodeId && other.phase === ac.phase && dist(other.pos, junctionPoint) < dist(ac.pos, junctionPoint) - 2))) keys.splice(keys.indexOf(endKey), 1);
  for (const [key, owner] of env.groundLocks) if (owner === ac.id && !keys.includes(key)) env.groundLocks.delete(key);
  keys.forEach((key) => env.groundLocks.set(key, ac.id));
  target = Math.min(target, Math.sqrt(2 * 1.2 * Math.max(0, stopS - route.minS - .05)));
  if (ac.holding) { target = 0; ac.blockedBy = T.ground.hold; }
  // Curves slow the aircraft before nose steering falls behind the ground track.
  const lookBearing = bearing(route.pointAt(Math.max(0, route.minS - 1)), route.pointAt(Math.min(route.total, route.minS + 3)));
  const desired = noseHdg ?? norm360(lookBearing + (ac.phase === "pushback" ? 180 : 0));
  if (Math.abs(angleDiff(desired, ac.hdg)) > 20) target = Math.min(target, kt(2));
  ac.gs = ac.gs < target ? Math.min(target, ac.gs + .8 * env.dt) : Math.max(target, ac.gs - 1.5 * env.dt);
  const end = start + segLength;
  const next = Math.min(route.total, Math.max(route.minS, stopS), route.minS + ac.gs * env.dt);
  if (next <= route.minS + 1e-7 && stopS < route.total) ac.gs = 0;
  route.minS = next;
  ac.pos = { ...route.pointAt(route.minS) };
  ac.altM = env.idx.def.elevationM;
  if (ac.gs > .01) ac.hdg = norm360(ac.hdg + clamp(angleDiff(desired, ac.hdg), -18 * env.dt, 18 * env.dt));
  if (route.minS >= end - .01 && to) ac.groundNodeId = to.id;
  if (route.minS >= route.total - .06 && ac.gs < .6) { ac.gs = 0; ac.pos = { ...route.points.at(-1)! }; if (to) ac.groundNodeId = to.id; releaseGround(ac, env); return true; }
  return false;
}

export function releaseGround(ac: Aircraft, env: SimEnv): void {
  for (const [key, owner] of env.groundLocks) if (owner === ac.id) env.groundLocks.delete(key);
}

export function taxiRoute(env: SimEnv, ac: Aircraft, command: Extract<Command, { kind: "taxi" }>): Route | null {
  const from = ac.groundNodeId;
  const target = ac.kind === "dep" ? env.idx.holdingNode : env.idx.stands.get(ac.standId ?? "")?.node;
  if (!from || !target) return null;
  const via = command.via ?? [];
  const nodes: string[] = [from];
  for (const next of [...via, target]) {
    if (env.idx.nodes.get(next)?.kind === "lineup" || env.idx.nodes.get(next)?.kind === "exit") return null;
    const path = findTaxiPath(env.idx, nodes.at(-1)!, next, ac.kind);
    if (!path) return null;
    nodes.push(...path.slice(1));
  }
  return makeGroundRoute(rollingOff(ac, nodes.map((id) => env.idx.nodes.get(id)!.pos)));
}

/** Nobody turns on the spot: an aircraft that points elsewhere rolls into its first leg in a curve, as far as the leg has room for one. */
function rollingOff(ac: Aircraft, nodes: Vec2[]): Vec2[] {
  const next = nodes.find((node) => dist(node, ac.pos) > 1); if (!next) return [ac.pos, ...nodes];
  const leg = dist(ac.pos, next), way = bearing(ac.pos, next), turn = Math.abs(angleDiff(way, ac.hdg)), room = Math.min(leg * .8, ac.lengthM * 2.2);
  if (turn < 15 || turn > 150 || room < 4) return [ac.pos, ...nodes];
  const step = fromBearing(way, room), join = { x: ac.pos.x + step.x, y: ac.pos.y + step.y };
  // A few points only: longer lists count as one curve when junctions are reserved.
  return [...steeringRoute(ac.pos, join, ac.hdg, way, room * .45).points.filter((_, i, all) => i % 8 === 0 || i === all.length - 1), ...nodes.slice(nodes.indexOf(next))];
}

/** Sampled towing / steering curves. Nose follows the tangent, never a stationary pivot. */
export function steeringRoute(a: Vec2, b: Vec2, startBearing: number, endBearing: number, handle: number): Route {
  const v = fromBearing(startBearing, handle), w = fromBearing(endBearing, handle);
  const c = { x: a.x + v.x, y: a.y + v.y }, d = { x: b.x - w.x, y: b.y - w.y };
  return makeRoute(Array.from({ length: 65 }, (_, i) => {
    const t = i / 64, u = 1 - t;
    return { x: u ** 3 * a.x + 3 * u * u * t * c.x + 3 * u * t * t * d.x + t ** 3 * b.x,
      y: u ** 3 * a.y + 3 * u * u * t * c.y + 3 * u * t * t * d.y + t ** 3 * b.y };
  }));
}

/** Small aircraft are pulled out by hand: straight back, then one short arc onto the taxiway. */
const PULL_RADIUS = 12;

export function pushbackRoute(ac: Aircraft, target: Vec2, nose: number): Route {
  if (getType(ac.typeId).light) {
    const turn = angleDiff(nose, ac.hdg), out = dist(ac.pos, target), bend = Math.tan(Math.abs(turn) * Math.PI / 360);
    // Turns up to 135 degrees fit into the corner. The tail swings past the node, so the aircraft then taxis over it.
    if (Math.abs(turn) < 135) {
      const lead = Math.min(PULL_RADIUS * bend, out * .8), back = bearing(target, ac.pos), tail = fromBearing(nose + 180, lead), start = fromBearing(back, lead);
      const from = { x: target.x + start.x, y: target.y + start.y }, to = { x: target.x + tail.x, y: target.y + tail.y };
      const arc = Array.from({ length: 21 }, (_, i) => { const t = i / 20, u = 1 - t; return { x: u * u * from.x + 2 * u * t * target.x + t * t * to.x, y: u * u * from.y + 2 * u * t * target.y + t * t * to.y }; });
      return makeRoute(lead < 1 ? steeringRoute(ac.pos, target, back + 180, back + 180, out / 3).points : [ac.pos, ...arc]);
    }
  }
  // Opposite headings need room to tow around a loop; an offset handle avoids a cusp.
  const route = steeringRoute(ac.pos, target, ac.hdg + 180, nose + 180, 45);
  if (Math.abs(angleDiff(nose, ac.hdg)) > 150) {
    const points = route.points.map((p, i) => ({ x: p.x + 38 * Math.sin(Math.PI * i / (route.points.length - 1)) ** 2, y: p.y }));
    return makeRoute(points);
  }
  return route;
}

/** Straight onto the runway from either side, then along it. Short connections need tighter curves. */
function ontoRunway(idx: SimEnv["idx"], from: Vec2, hdg?: number): Route {
  const target = idx.nodes.get(idx.lineupNode)!.pos;
  return steeringRoute(from, target, hdg ?? norm360(idx.runway.hdg + (lateralOffset(idx, from) > 0 ? 90 : -90)), idx.runway.hdg, Math.min(60, dist(from, target) * .55));
}
/** Off the runway to the first point of an exit */
export function exitRoute(from: Vec2, exit: Vec2, clear: Vec2, runwayHdg: number): Route {
  return steeringRoute(from, clear, runwayHdg, bearing(exit, clear), Math.min(45, dist(exit, clear) * .55));
}

export function lineupRoute(env: SimEnv, ac: Aircraft): Route {
  // Starts the way the nose points, unless that leads away from the runway.
  const across = norm360(env.idx.runway.hdg + (lateralOffset(env.idx, ac.pos) > 0 ? 90 : -90));
  return ontoRunway(env.idx, ac.pos, Math.abs(angleDiff(ac.hdg, across)) < 80 ? ac.hdg : undefined);
}

/** Direction the nose should point after pushback: the way the aircraft will taxi. */
export function pushbackNose(env: Pick<SimEnv, "idx">, standId: string | null): number {
  const { idx } = env, stand = idx.stands.get(standId ?? ""), apron = apronOf(idx, stand?.node);
  const path = apron ? findTaxiPath(idx, apron, idx.holdingNode, "dep") : null;
  return path && path.length > 1 ? Math.round(bearing(idx.nodes.get(path[0]!)!.pos, idx.nodes.get(path[1]!)!.pos)) % 360 : 180;
}

/** Paved curve and simulation trajectory share endpoints and steering handles. */
export function groundEdgePoints(env: Pick<SimEnv, "idx">, aId: string, bId: string): Vec2[] {
  const a = env.idx.nodes.get(aId)!, b = env.idx.nodes.get(bId)!;
  if (b.kind === "lineup") return ontoRunway(env.idx, a.pos).points;
  if (a.kind === "exit") {
    const start = { x: a.pos.x - env.idx.dir.x * 35, y: a.pos.y - env.idx.dir.y * 35 };
    return exitRoute(start, a.pos, b.pos, env.idx.runway.hdg).points;
  }
  return [a.pos, b.pos];
}
