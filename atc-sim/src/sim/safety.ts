import { TICK } from "./constants";
import { aircraftCollide } from "./collision";
import { getType } from "../data/aircraft-types";
import { isAirborne } from "./aircraft";
import type { Aircraft } from "./types";
import { ft, nm } from "./units";
import { dist } from "./vec";

/**
 * Safety criteria as pure functions: they report what happened, but never score or change the world.
 * That keeps them testable on their own; world only applies the consequences.
 */

export interface AirConflict {
  /** `idA|idB`, used by the UI for highlighting */
  key: string;
  a: Aircraft;
  b: Aircraft;
  /** Separation has been lost */
  severe: boolean;
}

/**
 * Airborne separation: notice below 3 NM / 1000 ft, lost below 2 NM / 600 ft. Small aircraft fly by sight. Around a tower
 * nobody has to keep them 2 NM apart, they look out for themselves: notice below 0.8 NM / 500 ft, lost below 0.35 NM / 300 ft.
 */
export function findAirConflicts(aircraft: Aircraft[]): AirConflict[] {
  const air = aircraft.filter((a) => isAirborne(a) && a.altM > 40);
  const out: AirConflict[] = [];
  for (let i = 0; i < air.length; i++) {
    for (let j = i + 1; j < air.length; j++) {
      const a = air[i]!;
      const b = air[j]!;
      const h = dist(a.pos, b.pos);
      const v = Math.abs(a.altM - b.altM);
      const visual = !!getType(a.typeId).light || !!getType(b.typeId).light;
      if (h >= nm(visual ? .8 : 3) || v >= ft(visual ? 500 : 1000)) continue;
      const key = [a.id, b.id].sort().join("|");
      out.push({ key, a, b, severe: h < nm(visual ? .35 : 2) && v < ft(visual ? 300 : 600) });
    }
  }
  return out;
}

/** Collision when the approximated airframes intersect (including one tick of sweep). */
export function findCollision(aircraft: Aircraft[]): [Aircraft, Aircraft] | null {
  for (let i = 0; i < aircraft.length; i++) {
    for (let j = i + 1; j < aircraft.length; j++) {
      const a = aircraft[i]!;
      const b = aircraft[j]!;
      if (Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y) > a.lengthM + b.lengthM + (a.gs + b.gs) * TICK) continue;
      if (aircraftCollide(a, b)) return [a, b];
    }
  }
  return null;
}

export function findSectorViolations(aircraft: Aircraft[], radiusM = 42000): Aircraft[] {
  return aircraft.filter((ac) => ac.phase !== "done" && dist(ac.pos, { x: 0, y: 0 }) > radiusM);
}

export function findParkedToRemove(aircraft: Aircraft[], time: number): Aircraft[] {
  return aircraft.filter((ac) => ac.phase === "parked" && ac.kind === "arr" && ac.removeAt !== null && time >= ac.removeAt);
}
