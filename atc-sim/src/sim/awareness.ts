import { getType } from "../data/aircraft-types";
import { distanceToThreshold, type AirportIndex } from "./airport";
import type { Aircraft, ControlMode } from "./types";
import { ft, kt, nm } from "./units";
import { dist, fromBearing } from "./vec";
import { T } from "../i18n";

export function arrivalETA(ac: Aircraft, idx: AirportIndex): number | null {
  if (ac.kind !== "arr" || !["arrival", "approach"].includes(ac.phase) || ac.airHolding) return null;
  const speed = Math.max(kt(getType(ac.typeId).vappKt), Math.min(ac.gs, kt(180)));
  const last = ac.route?.points.at(-1);
  const distance = ac.phase === "arrival" && ac.route && last ? ac.route.remaining(ac.pos) + dist(last, idx.runway.threshold) : distanceToThreshold(idx, ac.pos);
  return distance / speed;
}

export function attentionFor(ac: Aircraft, idx: AirportIndex, mode: ControlMode = "standard"): { priority: number; text: string } {
  if (ac.pendingClearance) return { priority: 10, text: T.attention.talking };
  if (ac.glider) return ac.glider.wants ? { priority: 80, text: ac.glider.wants === "light" ? T.attention.warningLight : T.attention.lightOff } : { priority: 0, text: "" };
  if (ac.visitor) return ac.visitor.wants ? { priority: 80, text: ac.visitor.wants === "drop" ? T.attention.drop : T.attention.request } : { priority: 0, text: "" };
  if (ac.pilot?.question && ac.pilot.requestedAt !== null && !ac.pilot.informed && !ac.pilot.missed) return { priority: 85, text: T.attention.ruling[ac.pilot.question] };
  if (ac.turnaround) return { priority: 0, text: T.phase[ac.turnaround.stage] };
  if (ac.pilot) return ac.pilot.requestedAt !== null && !ac.pilot.informed && !ac.pilot.missed ? { priority: 80, text: T.attention.request } : { priority: 0, text: T.attention.pilot };
  if (idx.radio.externalApproach && ac.kind === "arr" && ac.controller === "APP") return { priority: 0, text: T.attention.external };
  if (ac.pendingHandoff) return { priority: 5, text: T.attention.handoffPending(ac.pendingHandoff.controller) };
  if (ac.phase === "approach" && !ac.landCleared) return { priority: 100 - Math.min(50, distanceToThreshold(idx, ac.pos) / 500), text: ac.approach?.established ? mode === "standard" && ac.controller === "APP" ? T.attention.contactTower : T.attention.landing : T.attention.intercepting };
  if (ac.blockedBy) return { priority: 45, text: ac.blockedBy };
  if (ac.phase === "hold_short") return { priority: 60, text: mode === "standard" && ac.controller === "GND" ? T.attention.contactTower : T.attention.takeoff };
  if (ac.phase === "taxi_ready") return { priority: 65, text: mode === "standard" && ac.kind === "arr" && ac.controller !== "GND" ? T.attention.contactGround : !ac.standId && ac.kind === "arr" ? T.attention.noStand : T.attention.taxi };
  if (ac.phase === "parked" && ac.kind === "dep") return { priority: 40, text: ac.controller === "DEL" ? T.attention.clearance : T.attention.pushback };
  if (mode === "standard" && ac.phase === "departure" && ac.controller !== "DEP" && idx.radio.has("DEP") && ac.altM - idx.def.elevationM >= ft(1500)) return { priority: 55, text: T.attention.handoffDeparture };
  if (ac.airHolding) return { priority: 35, text: T.attention.airHolding };
  return { priority: 0, text: T.attention.none };
}

export interface Prediction { a: string; b: string; inSec: number }

/** A short linear look-ahead is advisory only; observed separation remains the scoring authority. */
export function predictConflicts(aircraft: Aircraft[], _windDir: number, _windKt: number): Prediction[] {
  const air = aircraft.filter((a) => ["arrival", "approach", "departure"].includes(a.phase) && a.altM > 50);
  const result: Prediction[] = [];
  const velocity = (a: Aircraft) => fromBearing(a.hdg, Math.max(0, a.gs));
  for (let i = 0; i < air.length; i++) for (let j = i + 1; j < air.length; j++) {
    const a = air[i]!, b = air[j]!;
    const av = velocity(a), bv = velocity(b);
    const rx = b.pos.x - a.pos.x, ry = b.pos.y - a.pos.y;
    const vx = bv.x - av.x, vy = bv.y - av.y;
    const vv = vx * vx + vy * vy;
    if (vv < .01) continue;
    const t = -(rx * vx + ry * vy) / vv;
    if (t < 5 || t > 120) continue;
    if (Math.hypot(rx + vx * t, ry + vy * t) < nm(3) && Math.abs((b.altM - a.altM) + (b.vs - a.vs) * t) < ft(1000)) result.push({ a: a.id, b: b.id, inSec: t });
  }
  return result.sort((a, b) => a.inSec - b.inSec);
}
