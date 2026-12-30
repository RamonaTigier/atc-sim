import { taxiFactor } from "./runway";
import { alongRunway, findTaxiPath, lateralOffset } from "./airport";
import type { SimEnv } from "./env";
import { markNodes, oncoming, quietPath } from "./oncoming";
import { getType } from "../data/aircraft-types";
import { cornered, makeRoute, makeGroundRoute, type Steering } from "./route";
import type { Aircraft, Command, Route } from "./types";
import { angleDiff, clamp, kt, norm360 } from "./units";
import { bearing, dist, fromBearing, type Vec2 } from "./vec";
import { T } from "../i18n";

const pointKey = (p: Vec2) => `${Math.round(p.x)},${Math.round(p.y)}`;
const groundPhases = new Set(["parked", "pushback", "taxi_ready", "taxi_out", "hold_short", "lineup", "takeoff", "landing", "taxi_in"]);

/** Where the way out of a stand meets the taxiway */
export const apronOf = (idx: SimEnv["idx"], standNode: string | null | undefined): string | undefined => idx.adjacency.get(standNode ?? "")?.find((edge) => idx.nodes.get(edge.to)?.kind === "apron")?.to;

/** Sideways room two aircraft need to pass each other. Small ones have short wings. */
function wingRoom(a: Aircraft, b: Aircraft): number {
  const first = getType(a.typeId).light, second = getType(b.typeId).light; return first && second ? (first.spanM + second.spanM) / 2 + 1.5 : 18;
}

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
    // Halfway out only the spot where the aircraft will stop counts, otherwise it stays across the taxiway for good.
    if (ac.phase === "pushback" && !ac.pilot && env.idx.def.scenery && route.minS >= 1 && dist(other.pos, route.points.at(-1)!) > (ac.lengthM + other.lengthM) / 2 + 6) continue;
    if (junction && dist(other.pos, junctionPoint) < other.lengthM / 2 + 12 && dist(ac.pos, junctionPoint) > dist(other.pos, junctionPoint) + 2) {
      junctionBlocked = true;
      junctionGap = Math.max(junctionGap, (ac.lengthM + other.lengthM) / 2 + 16);
      ac.blockedBy = T.ground.yieldTo(other.callsign);
    }
  }
  // At a real airport with a tower, nobody is pushed out in front of somebody who is just taxiing past.
  if (ac.phase === "pushback" && !ac.pilot && env.idx.def.scenery && route.minS < 1 && junction) {
    const comes = (other: Aircraft) => { const way = other.route?.nodes ? other.route : other.taxiPlan; if (!way?.nodes) return dist(other.pos, junctionPoint) < (ac.lengthM + other.lengthM) / 2 + 45; const there = way.nodes.find((node) => node.id === junction.id); return !!there && there.s > way.minS - (ac.lengthM + other.lengthM) / 2 - 12 && there.s < way.minS + (ac.lengthM + other.lengthM) / 2 + 45 + other.gs * 20; };
    const passing = env.aircraftList().find((other) => other.id !== ac.id && (other.kind === "dep" ? ["pushback", "taxi_ready", "taxi_out"].includes(other.phase) && !(other.phase === "pushback" && (other.route?.minS ?? 0) < 1) : other.phase === "taxi_in" && other.gs > .3) && comes(other));
    if (passing) { ac.gs = 0; ac.blockedBy = T.ground.yieldTo(passing.callsign); return false; }
  }
  // Round the corner somebody may still be standing across the way, for example during a pushback.
  const beyond = !ac.pilot && env.idx.def.scenery && ac.phase !== "pushback" && junction ? route.points[index + 2] : undefined;
  if (beyond && Math.abs(angleDiff(bearing(b, beyond), bearing(a, b))) >= 30) {
    const way = bearing(b, beyond), step = fromBearing(way, 1);
    for (const other of env.aircraftList()) {
      if (other.id === ac.id || !groundPhases.has(other.phase)) continue;
      const dx = other.pos.x - b.x, dy = other.pos.y - b.y, along = dx * step.x + dy * step.y, aside = Math.abs(dx * step.y - dy * step.x);
      if (along < 5 || along > (ac.lengthM + other.lengthM) / 2 + 25 || aside >= wingRoom(ac, other) || other.phase !== "pushback" && other.gs > .3 && Math.abs(angleDiff(other.hdg, way)) < 60 || other.phase === "parked") continue;
      junctionBlocked = true; ac.blockedBy = T.ground.yieldTo(other.callsign);
    }
  }
  const pulled = ac.phase === "pushback" && !ac.pilot && env.idx.def.scenery && route.minS >= 1;
  const held = env.groundLocks.get(endKey), holder = pulled && held && held !== ac.id ? env.aircraftList().find((a) => a.id === held) : undefined;
  const owner = holder && dist(holder.pos, route.points.at(-1)!) > (ac.lengthM + holder.lengthM) / 2 + 6 ? undefined : held;
  if (junction && owner && owner !== ac.id) { junctionBlocked = true; ac.blockedBy = T.ground.junction; const other = env.aircraftList().find((a) => a.id === owner); if (other) junctionGap = Math.max(junctionGap, (ac.lengthM + other.lengthM) / 2 + 16); }
  if (junction && junctionRemaining < ac.lengthM / 2 + 65) {
    if (junctionBlocked) stopS = Math.min(stopS, route.minS + junctionRemaining - junctionGap);
    else keys.push(endKey);
  }
  if (junctionBlocked && env.groundLocks.get(endKey) === ac.id) env.groundLocks.delete(endKey);
  const meeting = oncoming(ac, env); if (meeting) { stopS = Math.min(stopS, meeting.stopS); ac.blockedBy = T.ground.oncoming(meeting.other.callsign); }
  const direction = { x: (b.x - a.x) / segLength, y: (b.y - a.y) / segLength };
  const nextPoint = route.points[index + 2];
  const continuesStraight = nextPoint && Math.abs(angleDiff(bearing(b, nextPoint), bearing(a, b))) < 30;
  // The last stretch ends before the holding point, and somebody may already be standing there.
  const queueing = ac.phase === "taxi_out" && !nextPoint;
  for (const other of env.aircraftList()) {
    if (other.id === ac.id || !groundPhases.has(other.phase)) continue;
    // Not out of the stand yet and waiting for this one to pass: standing in front of it would block both.
    if (!ac.pilot && env.idx.def.scenery && other.phase === "pushback" && other.gs < .05 && (other.route?.minS ?? 0) < 1) continue;
    // Whoever is being pulled out needs the room up to where the aircraft will stop, not just where it is now.
    const stop = other.phase === "pushback" && other.route?.points.at(-1), spot = stop && dist(ac.pos, stop) < dist(ac.pos, other.pos) ? stop : other.pos;
    const dx = spot.x - ac.pos.x, dy = spot.y - ac.pos.y;
    const ahead = dx * direction.x + dy * direction.y;
    const lateral = Math.abs(dx * direction.y - dy * direction.x);
    const clearance = (ac.lengthM + other.lengthM) / 2 + 12;
    // Small aircraft are pulled out by hand where others taxi past. Those wait, otherwise both would.
    if (ac.phase === "pushback" && (getType(ac.typeId).light || env.idx.def.scenery) && Math.hypot(dx, dy) > clearance - (ac.pilot ? 3 : 10)) continue;
    // Two small aircraft stopped nose to nose at a junction: the one coming from the runway goes first, as long as there is room to pass.
    if (getType(ac.typeId).light && getType(other.typeId).light && other.gs < .05 && other.blockedBy === T.ground.follow(ac.callsign) && Math.hypot(dx, dy) > clearance - 8 &&
      (ac.phase === other.phase ? ac.id < other.id : ac.phase === "taxi_in")) continue;
    if (ahead > 0 && ahead < clearance + 100 + ac.gs * 8 && (continuesStraight || queueing || ahead < segLength - progress + other.lengthM / 2 + 5) && lateral < wingRoom(ac, other)) {
      const sameDirection = Math.abs(angleDiff(other.hdg, bearing(a, b))) < 60 && other.phase !== "pushback";
      const leadSpeed = sameDirection ? other.gs : 0;
      target = Math.min(target, Math.max(0, leadSpeed + .3 * (ahead - clearance - 12 - ac.gs * 2)));
      stopS = Math.min(stopS, route.minS + Math.max(0, ahead - clearance));
      ac.blockedBy = T.ground.follow(other.callsign);
    }
  }
  // On short taxiways a queue must not reserve a junction it cannot reach yet: whoever is closer, or not stuck behind somebody, goes first.
  if ((getType(ac.typeId).light || env.idx.def.scenery) && junction && keys.includes(endKey) && (ac.gs < .1 && stopS < route.minS + junctionRemaining - 1 ||
    env.aircraftList().some((other) => other.id !== ac.id && other.groundNodeId === ac.groundNodeId && other.phase === ac.phase && dist(other.pos, junctionPoint) < dist(ac.pos, junctionPoint) - 2))) keys.splice(keys.indexOf(endKey), 1);
  // Whoever lets somebody come out first must not keep the junction that one has to cross.
  if (meeting && junction && keys.includes(endKey) && stopS < route.minS + junctionRemaining - 1) keys.splice(keys.indexOf(endKey), 1);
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
  // Small aircraft turn tightly on their nose wheel, but never on the spot: at least 3.5 m of radius.
  const steer = getType(ac.typeId).light ? Math.min(32, ac.gs / 3.5 * 180 / Math.PI) : 18;
  if (ac.gs > .01) ac.hdg = norm360(ac.hdg + clamp(angleDiff(desired, ac.hdg), -steer * env.dt, steer * env.dt));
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
    const path = quietPath(env.idx, env, ac, nodes.at(-1)!, next);
    if (!path) return null;
    nodes.push(...path.slice(1));
  }
  const points = nodes.map((id) => ({ ...env.idx.nodes.get(id)!.pos })), last = points.length - 1, places = [...points], marked = (route: Route) => markNodes(route, nodes, places);
  // The marking belongs in front of the nose, not under the wings. The invented airport has no markings.
  if (env.idx.def.scenery && target === env.idx.holdingNode && last > 0) {
    // Square to the runway like the marking itself, give or take what this pilot manages. In a bend, along the bend.
    const hand = handOf(ac), line = points[last]!, [onward] = onwardNodes(env.idx), ahead0 = points[last - 1]!, square = onward ? norm360(bearing(ahead0, line) + angleDiff(bearing(line, onward), bearing(ahead0, line)) / 2) : norm360(env.idx.runway.hdg + (lateralOffset(env.idx, line) > 0 ? 90 : -90)), way = bearing(points[last - 1]!, line);
    // Without a painted marking nobody swings out for it: halfway between the taxiway and the runway is enough.
    const heading = norm360((env.idx.def.scenery.holds.length ? square : way + angleDiff(square, way) / 2) + hand.skewDeg), step = fromBearing(heading + 180, ac.lengthM / 2 + HOLD_MARGIN_M + hand.shortM);
    const before = points[last - 1]!, previous = points[last - 2] ?? ac.pos, turn = angleDiff(heading, bearing(previous, before)); points[last] = { x: line.x + step.x, y: line.y + step.y };
    const leg = dist(before, points[last]!), lengthM = leg > 14 ? 14 : leg + Math.min(14, dist(previous, before) * .5);
    return marked(makeGroundRoute(rollingOff(ac, points), cornerM(ac) + hand.cornerM, { ...hand, finish: { lengthM, heading, swing: Math.abs(turn) > 60 ? -Math.sign(turn) * 10 : 0 } }));
  }
  return marked(makeGroundRoute(rollingOff(ac, points), cornerM(ac), getType(ac.typeId).light ? handOf(ac) : undefined));
}

/** Nobody steers perfectly. Every pilot has a hand of their own, always the same for the same callsign. */
function handOf(ac: Aircraft): Steering & { skewDeg: number; shortM: number; cornerM: number } {
  let hash = 2166136261; for (const sign of ac.callsign) hash = Math.imul(hash ^ sign.charCodeAt(0), 16777619) >>> 0;
  const draw = (n: number) => { const mixed = Math.imul(hash ^ hash >>> 15 ^ n * 0x9e3779b1, 0x85ebca6b) >>> 0; return ((mixed ^ mixed >>> 13) >>> 0) / 2 ** 32; };
  return { swayM: .15 + .45 * draw(1), waveM: 55 + 50 * draw(2), phase: 2 * Math.PI * draw(3), skewDeg: (draw(4) + draw(5) - 1) * 8, shortM: .8 * draw(6), cornerM: draw(7) * 2 - 1.5 };
}

/** From the middle of the marking to the nose */
const HOLD_MARGIN_M = 2.2;
/** Corners are cut no further than the wheels need, so that everybody stays on the pavement. */
const cornerM = (ac: Aircraft): number => getType(ac.typeId).light ? 9 : 18;
/** Where the turn off the runway begins, before the middle of the exit */
export const turnInM = (ac: Aircraft): number => getType(ac.typeId).light ? 12 : 35;

/** Nobody turns on the spot: an aircraft that points elsewhere rolls into its first leg in a curve, as far as the leg has room for one. */
function rollingOff(ac: Aircraft, nodes: Vec2[], share = .8): Vec2[] {
  const next = nodes.find((node) => dist(node, ac.pos) > 1); if (!next) return [ac.pos, ...nodes];
  const leg = dist(ac.pos, next), way = bearing(ac.pos, next), turn = Math.abs(angleDiff(way, ac.hdg)), room = Math.min(leg * share, ac.lengthM * 2.2);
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

export function pushbackRoute(ac: Aircraft, target: Vec2, nose: number, /** Real aprons leave less room to swing out */ tight = false): Route {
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
  const route = steeringRoute(ac.pos, target, ac.hdg + 180, nose + 180, tight ? Math.min(45, dist(ac.pos, target) * .4) : 45);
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
/** Where the holding point lies some way off, the taxiway still has bends before the runway. */
export const onwardNodes = (idx: SimEnv["idx"]): Vec2[] => (findTaxiPath(idx, idx.holdingNode, idx.lineupNode, "dep") ?? []).slice(1, -1).filter((id) => idx.nodes.get(id)!.kind === "taxi").map((id) => idx.nodes.get(id)!.pos);
/** Along those bends to the middle of the runway */
function alongTaxiway(idx: SimEnv["idx"], ac: Aircraft, bends: Vec2[]): Route {
  const lineup = idx.nodes.get(idx.lineupNode)!.pos, off = (p: Vec2) => Math.abs(lateralOffset(idx, p)), left = bends.filter((p) => off(p) < off(ac.pos) - 3), small = !!getType(ac.typeId).light, straight = small ? 14 : 30, end = { x: lineup.x + idx.dir.x * straight, y: lineup.y + idx.dir.y * straight };
  if (off(ac.pos) < 4) return makeRoute([ac.pos, Math.abs(alongRunway(idx, ac.pos) - alongRunway(idx, end)) > 10 && alongRunway(idx, ac.pos) < alongRunway(idx, end) ? end : { x: ac.pos.x + idx.dir.x * 10, y: ac.pos.y + idx.dir.y * 10 }]);
  return makeRoute(cornered([...rollingOff(ac, [...left, lineup], .45).slice(0, -1 - left.length), ...left, lineup, end], small ? 11 : 20));
}
/** Small aircraft follow the taxiway to the middle of the runway and turn there, instead of swinging out over the grass. */
function ontoCentreline(idx: SimEnv["idx"], ac: Aircraft): Route {
  const { threshold } = idx.runway, node = (id: string) => idx.nodes.get(id)!.pos, along = (p: Vec2) => alongRunway(idx, p), lineup = node(idx.lineupNode);
  const doors = idx.def.edges.flatMap((edge) => edge.a === idx.holdingNode ? [edge.b] : edge.b === idx.holdingNode ? [edge.a] : []).filter((id) => ["exit", "lineup"].includes(idx.nodes.get(id)!.kind)).map(node);
  const door = doors.filter((p) => along(p) <= along(lineup) + 1).sort((a, b) => dist(a, ac.pos) - dist(b, ac.pos))[0] ?? lineup;
  const on = (s: number): Vec2 => ({ x: threshold.x + idx.dir.x * s, y: threshold.y + idx.dir.y * s }), turn = on(along(door)), end = on(Math.max(along(lineup), along(door) + 14));
  // Already on the runway, for example after a rejected takeoff
  if (Math.abs(lateralOffset(idx, ac.pos)) < 4) return makeRoute([ac.pos, on(Math.max(along(end), along(ac.pos) + 10))]);
  const hold = node(idx.holdingNode), start = dist(hold, ac.pos) > 2 && dist(hold, ac.pos) < 30 ? [ac.pos, hold] : rollingOff(ac, [turn], .45).slice(0, -1);
  return makeRoute(cornered([...start, turn, end], 11));
}
/** Off the runway along the exit. Airliners take a wide curve, small aircraft turn where the taxiway is. */
export function clearOfRunway(env: SimEnv, ac: Aircraft, exitNode: string, clearNode: string): Route {
  const { idx } = env, exit = idx.nodes.get(exitNode)!.pos, clear = idx.nodes.get(clearNode)!.pos, leg = dist(exit, clear), way = bearing(exit, clear);
  // Room for the next turn, but the tail has to be off the runway.
  const short = Math.min(cornerM(ac) + 4, Math.max(0, leg - idx.runway.widthM / 2 - ac.lengthM - 6)), step = fromBearing(way, leg - short), stop = { x: exit.x + step.x, y: exit.y + step.y };
  return getType(ac.typeId).light ? makeRoute(cornered([ac.pos, exit, stop], turnInM(ac))) : exitRoute(ac.pos, exit, stop, idx.runway.hdg);
}
/** Off the runway to the first point of an exit */
export function exitRoute(from: Vec2, exit: Vec2, clear: Vec2, runwayHdg: number): Route {
  return steeringRoute(from, clear, runwayHdg, bearing(exit, clear), Math.min(45, dist(exit, clear) * .55));
}

export function lineupRoute(env: SimEnv, ac: Aircraft): Route {
  const bends = env.idx.def.scenery ? onwardNodes(env.idx) : []; if (bends.length) return alongTaxiway(env.idx, ac, bends);
  if (getType(ac.typeId).light) return ontoCentreline(env.idx, ac);
  // Starts the way the nose points, unless that leads away from the runway.
  const across = norm360(env.idx.runway.hdg + (lateralOffset(env.idx, ac.pos) > 0 ? 90 : -90));
  return ontoRunway(env.idx, ac.pos, Math.abs(angleDiff(ac.hdg, across)) < 80 ? ac.hdg : undefined);
}

/** Direction the nose should point after pushback: the way the aircraft will taxi. */
export function pushbackNose(env: Pick<SimEnv, "idx">, standId: string | null): number {
  const { idx } = env, stand = idx.stands.get(standId ?? ""), apron = apronOf(idx, stand?.node);
  const path = apron ? findTaxiPath(idx, apron, idx.holdingNode, "dep") : null;
  const nose = path && path.length > 1 ? Math.round(bearing(idx.nodes.get(path[0]!)!.pos, idx.nodes.get(path[1]!)!.pos)) % 360 : 180;
  // Turning right round needs more room than a real apron has. The rest of the turn follows while taxiing.
  const turn = stand ? angleDiff(nose, stand.hdg) : 0; return idx.def.scenery && idx.radio.service === "control" && Math.abs(turn) > 130 ? Math.round(norm360(stand!.hdg + Math.sign(turn) * 125)) % 360 : nose;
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
