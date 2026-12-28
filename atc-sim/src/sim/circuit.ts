import { getType } from "../data/aircraft-types";
import { alongRunway, distanceToThreshold, type AirportIndex } from "./airport";
import { makeRoute } from "./route";
import type { Aircraft, Route } from "./types";
import { GLIDE_SLOPE, kt } from "./units";
import { dist, type Vec2 } from "./vec";

/**
 * The visual circuit: join at 45 degrees, downwind parallel to the runway, base, final.
 * Distances along the runway count from the threshold in use, negative before it.
 */
export const BASE_M = 2600;
/** Furthest a pilot extends the downwind leg to make room. More than that takes a circle before joining. */
export const MAX_BASE_M = 5200;
const OFFSET_M = 1700, JOIN_M = 700, FINAL_M = 1000;

const at = (idx: AirportIndex, along: number, side: number): Vec2 => {
  const { threshold, circuit } = idx.runway, out = circuit?.side === "right" ? -side : side;
  return { x: threshold.x + idx.dir.x * along + idx.normal.x * out, y: threshold.y + idx.dir.y * along + idx.normal.y * out };
};
const lastLegs = (idx: AirportIndex, base: number) => [at(idx, -base, OFFSET_M), at(idx, -base, 0), at(idx, FINAL_M - base, 0)];
/** Track from the start of the downwind leg to the end of the circuit route */
const legLength = (base: number) => JOIN_M + base + OFFSET_M + FINAL_M;

/** Heavier aircraft are too fast for the circuit and come straight in. */
export function joinsCircuit(idx: AirportIndex, typeId: string): boolean {
  const { circuit } = idx.runway, { light } = getType(typeId);
  return !!circuit && !!light && light.massKg < (circuit.directFromKg ?? Infinity);
}

/** From outside: a point beyond the circuit, then onto the downwind leg at 45 degrees. */
export function joiningPoints(idx: AirportIndex): Vec2[] {
  return [at(idx, JOIN_M + 2000, OFFSET_M + 2000), at(idx, JOIN_M, OFFSET_M), ...lastLegs(idx, BASE_M)];
}

/** Room to the side when passing somebody slower */
const PASSING_M = 300;
/** After a go-around: straight ahead, then all the way round. Behind a slower aircraft the crew first moves over to the circuit side. */
export function goAroundPoints(idx: AirportIndex, pos: Vec2, passing = false): Vec2[] {
  const along = alongRunway(idx, pos), climbOut = Math.max(along + 600, BASE_M);
  if (passing) return [at(idx, along + 350, PASSING_M), at(idx, climbOut, PASSING_M), at(idx, BASE_M + 300, OFFSET_M * .4), at(idx, BASE_M + 300, OFFSET_M), ...lastLegs(idx, BASE_M)];
  return [at(idx, Math.max(alongRunway(idx, pos) + 600, BASE_M), 0), at(idx, BASE_M + 300, OFFSET_M * .3), at(idx, BASE_M + 300, OFFSET_M), ...lastLegs(idx, BASE_M)];
}

/** The rest of the circuit for an aircraft on downwind that turns base later (or earlier again). */
export function extended(idx: AirportIndex, pos: Vec2, base: number): Route {
  return makeRoute([pos, ...lastLegs(idx, base)]);
}

/** The usual pattern as a line, for the radar */
export function circuitOutline(idx: AirportIndex): Vec2[] {
  return idx.runway.circuit ? [at(idx, idx.runway.lengthM, 0), at(idx, BASE_M + 300, 0), at(idx, BASE_M + 300, OFFSET_M), at(idx, -BASE_M, OFFSET_M), at(idx, -BASE_M, 0), at(idx, 0, 0)] : [];
}

/** Track miles to the threshold. Outside the circuit that is simply the distance. */
export function trackToThreshold(idx: AirportIndex, ac: Aircraft): number {
  const end = ac.route?.points.at(-1);
  return ac.phase === "arrival" && ac.pilot?.baseM && ac.route && end ? ac.route.remaining(ac.pos) + dist(end, idx.runway.threshold) : distanceToThreshold(idx, ac.pos);
}

export type CircuitLeg = "joining" | "downwind" | "base";
export function circuitLeg(ac: Aircraft): CircuitLeg | null {
  const base = ac.pilot?.baseM; if (ac.phase !== "arrival" || !base || !ac.route) return null;
  const left = ac.route.remaining(ac.pos);
  return left <= OFFSET_M + FINAL_M + 250 ? "base" : left <= legLength(base) ? "downwind" : "joining";
}

/** Speed on downwind: slower than cruising, faster than on final */
export const circuitSpeed = (typeId: string): number => kt(getType(typeId).vappKt * 1.3);

/** Height above the threshold elevation that leads into the glide path at this track distance */
export const descentM = (track: number): number => 15 + track * GLIDE_SLOPE;
