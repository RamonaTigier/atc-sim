import { findTaxiPath, type AirportIndex } from "./airport";
import type { SimEnv } from "./env";
import { makeRoute } from "./route";
import type { Aircraft, Route } from "./types";
import { dist, type Vec2 } from "./vec";

/**
 * Aircraft taxiing towards each other on the same taxiway. Nobody can turn round there, so it has to be settled
 * before they meet: another way if there is one, otherwise one of them waits where the shared stretch begins.
 */

/** How far the way of the other one is checked, and how finely */
const LOOK_M = 400, STEP_M = 4;
/** A way around may be this much longer before waiting is the better idea. */
const DETOUR = { factor: 1.6, extraM: 400 };
const TAXIING = new Set(["taxi_out", "taxi_in"]);
/** The way somebody is on, or will take right after the pushback: from then on nobody should come from ahead. */
const wayOf = (ac: Aircraft): Route | undefined => TAXIING.has(ac.phase) ? ac.route?.nodes && ac.route : ac.phase === "pushback" || ac.phase === "taxi_ready" && ac.kind === "dep" ? ac.taxiPlan : undefined;

/** Notes on the route where each node of the network lies along it. */
export function markNodes(route: Route, nodes: string[], positions: Vec2[]): Route {
  let s = 0, next = 0; route.nodes = [];
  for (let i = 0; i < route.points.length && next < nodes.length; i++) {
    if (i) s += dist(route.points[i - 1]!, route.points[i]!);
    // The last point may stop short of its node, the way there still counts.
    if (dist(route.points[i]!, positions[next]!) < 1 || i === route.points.length - 1 && next === nodes.length - 1) route.nodes.push({ id: nodes[next++]!, s });
  }
  return route;
}

/** Shared by two routes in opposite directions, in metres along each of them */
interface Stretch { id: string; from: number; to: number; otherFrom: number; otherTo: number; /** Where to wait for the other one */ hold: number; otherHold: number }
const known = new WeakMap<Route, WeakMap<Route, Stretch[]>>();
function stretches(mine: Route, theirs: Route, gap: number): Stretch[] {
  const cache = known.get(mine) ?? new WeakMap<Route, Stretch[]>(); known.set(mine, cache);
  const old = cache.get(theirs); if (old) return old;
  const a = mine.nodes ?? [], b = theirs.nodes ?? [], at = new Map(b.map((node, i) => [node.id, i])), out: Stretch[] = [];
  for (let i = 0; i < a.length - 1; i++) {
    const start = at.get(a[i]!.id); if (start === undefined) continue;
    let steps = 0; while (i + steps + 1 < a.length && start - steps - 1 >= 0 && a[i + steps + 1]!.id === b[start - steps - 1]!.id) steps++;
    if (!steps) continue;
    const from = a[i]!.s, to = a[i + steps]!.s, otherFrom = b[start - steps]!.s, otherTo = b[start]!.s;
    const part: Stretch = { id: [a[i]!.id, a[i + steps]!.id].sort().join("-"), from, to, otherFrom, otherTo, hold: waitingPlace(mine, from, theirs, otherTo, gap), otherHold: waitingPlace(theirs, otherFrom, mine, to, gap) }, before = out.at(-1);
    // Without a place to wait in between, two stretches are one. The other one meets them the other way round.
    if (before && (part.hold < before.to + gap || before.otherHold < otherTo + gap)) Object.assign(before, { id: `${before.id}+${part.id}`, to, otherFrom, otherHold: part.otherHold }); else out.push(part);
    i += steps - 1;
  }
  cache.set(theirs, out); return out;
}

/** The last point before the shared stretch that is out of the way of somebody leaving it. Taxiways often part at a flat angle, so a fixed distance would not do. */
function waitingPlace(route: Route, from: number, other: Route, leaves: number, gap: number): number {
  const ahead: Vec2[] = []; for (let s = leaves; s <= Math.min(other.total, leaves + LOOK_M); s += STEP_M) ahead.push(other.pointAt(s));
  let s = from - gap; while (s > 0 && ahead.some((point) => dist(point, route.pointAt(s)) < gap)) s -= STEP_M;
  return s;
}

/** Room to keep from the node where the ways part, so that the other one gets past. */
const gapM = (ac: Aircraft, other: Aircraft): number => (ac.lengthM + other.lengthM) / 2 + 16;

const pair = (a: Aircraft, b: Aircraft): string => a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`;

/** Is the second one further along the way the first one takes? */
function leads(behind: Aircraft, ahead: Aircraft): boolean {
  const a = wayOf(behind)?.nodes, way = wayOf(ahead), b = way?.nodes; if (!a || !b) return false;
  const next = b.findIndex((node) => node.s > way.minS), at = next < 0 || next === b.length - 1 ? -1 : a.findIndex((node) => node.id === b[next]!.id);
  return at >= 0 && a[at + 1]?.id === b[next + 1]!.id && a[at]!.s > wayOf(behind)!.minS;
}
/** Several in a row are treated alike: nobody passes a waiting one, and nobody stops in front of one that is to go first. */
function settled(ac: Aircraft, other: Aircraft, env: SimEnv): string | undefined {
  for (const mate of env.aircraftList()) {
    const first = mate.id !== ac.id && mate.id !== other.id && env.wayFirst.get(pair(mate, other))?.first; if (!first) continue;
    if (first === other.id && leads(ac, mate)) return other.id;
    if (first === mate.id && leads(mate, ac)) return ac.id;
  }
  return undefined;
}

/**
 * Where this aircraft has to stop because somebody comes the other way, and who that is. Whoever is already on the
 * shared stretch goes first, then whoever reaches it first. The decision stands until both have passed.
 */
export function oncoming(ac: Aircraft, env: SimEnv): { stopS: number; other: Aircraft } | null {
  const route = TAXIING.has(ac.phase) && wayOf(ac); if (!route) return null;
  let found: { stopS: number; other: Aircraft } | null = null;
  for (const other of env.aircraftList()) {
    const way = other.id !== ac.id && wayOf(other); if (!way) continue;
    const key = pair(ac, other), old = env.wayFirst.get(key), gap = gapM(ac, other), shared = stretches(route, way, gap).find((part) => route.minS < part.to && way.minS < part.otherTo + gap);
    if (!shared) { env.wayFirst.delete(key); continue; }
    const mine = shared.hold - route.minS, theirs = shared.otherHold - way.minS;
    // Two that are both on it already have to pass each other, waiting would not help.
    if (mine < -1 && theirs < -1) { env.wayFirst.delete(key); continue; }
    // Two ways can meet more than once, and each time it is settled anew.
    const place = shared.id.split("+").sort().join("+"); let first = old?.place === place ? old.first : undefined;
    if (!first) { first = mine < -1 ? ac.id : theirs < -1 ? other.id : settled(ac, other, env) ?? settled(other, ac, env) ?? (mine < theirs || mine === theirs && ac.id < other.id ? ac.id : other.id); env.wayFirst.set(key, { first, place }); }
    // Somebody may have joined the queue in front since then. Whoever has not reached the shared stretch can still wait.
    else if ((first === ac.id ? mine : theirs) >= -1) { const now = first === ac.id ? settled(ac, other, env) : settled(other, ac, env); if (now && now !== first) env.wayFirst.set(key, { first: first = now, place }); }
    if (first === ac.id) continue;
    const stopS = Math.max(route.minS, shared.hold); if (!found || stopS < found.stopS) found = { stopS, other };
  }
  return found;
}

/** The shortest way that meets nobody head-on, or simply the shortest if everything else is much longer. */
export function quietPath(idx: AirportIndex, env: SimEnv, ac: Aircraft, from: string, to: string): string[] | null {
  const shortest = findTaxiPath(idx, from, to, ac.kind); if (!shortest) return null;
  const against = new Set<string>();
  for (const other of env.aircraftList()) {
    const route = other.id !== ac.id && wayOf(other); if (!route) continue;
    route.nodes!.forEach((node, i) => { const next = route.nodes![i + 1]; if (next && next.s > route.minS) against.add(`${next.id}>${node.id}`); });
  }
  if (!shortest.some((id, i) => against.has(`${id}>${shortest[i + 1]}`))) return shortest;
  const free = findTaxiPath(idx, from, to, ac.kind, against), length = (path: string[]) => path.reduce((sum, id, i) => i ? sum + dist(idx.nodes.get(path[i - 1]!)!.pos, idx.nodes.get(id)!.pos) : 0, 0);
  return free && length(free) <= length(shortest) * DETOUR.factor + DETOUR.extraM ? free : shortest;
}

/** Somebody who would be met head-on if this aircraft were pushed back now, with no place left to wait for either. */
export function meetsHeadOn(ac: Aircraft, env: SimEnv, ahead: Route): Aircraft | undefined {
  return env.aircraftList().find((other) => {
    const way = other.id !== ac.id && wayOf(other); if (!way) return false;
    const gap = gapM(ac, other), shared = stretches(ahead, way, gap).find((part) => way.minS < part.otherTo + gap);
    return !!shared && shared.hold < -1 && way.minS > shared.otherHold + 1;
  });
}

/** The way to the holding point from the spot this aircraft is pushed back to */
export function planOut(ac: Aircraft, env: SimEnv, apron: string | undefined): Route | undefined {
  const path = apron && quietPath(env.idx, env, ac, apron, env.idx.holdingNode); if (!path || path.length < 2) return undefined;
  const places = path.map((id) => ({ ...env.idx.nodes.get(id)!.pos })); return markNodes(makeRoute(places), path, places);
}
