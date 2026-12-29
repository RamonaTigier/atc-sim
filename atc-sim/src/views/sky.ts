import { CLEAR_M, weatherAt } from "../sim/sky";
import type { LevelDef } from "../sim/types";

export { CLEAR_M, MIN_VISIBILITY_M } from "../sim/sky";
/** From here on fog looks as dense as it gets. Only the distance one can see keeps shrinking. */
export const DENSE_M = 1_500;

export interface Sky { visibilityM: number; rain: number; /** 0 on a clear day, 1 in dense fog. */ murk: number }
const murkOf = (visibilityM: number): number => Math.min(1, Math.max(0, Math.log(CLEAR_M / visibilityM) / Math.log(CLEAR_M / DENSE_M)));

/** The weather of the simulation, with what the picture needs in addition */
export function skyAt(level: Pick<LevelDef, "sky">, timeSec: number): Sky {
  const { visibilityM, rain } = weatherAt(level, timeSec);
  return { visibilityM, rain, murk: murkOf(visibilityM) };
}

/** Haze lies near the ground. Seen from above it is thinner, which also keeps the overview usable. */
export function fogRange(visibilityM: number, cameraHeightM: number): { near: number; far: number } {
  const above = Math.max(0, cameraHeightM - 60), base = visibilityM + Math.max(0, DENSE_M - visibilityM) * Math.min(1, above / 200);
  const seen = base * (1 + above / 260), clear = 1 - murkOf(visibilityM);
  // On a clear day the haze starts far out, in fog right in front of the window.
  return { near: Math.min(4800, seen * (.03 + .21 * clear * clear)), far: Math.min(26_000, seen * (.7 + .6 * clear)) };
}

/** Height of the clouds in the picture: above the circuits and the usual overview, below arriving airliners. */
export const CLOUD_BASE_M = 1_250;
/** Eighths of the sky. Real weather brings its own number, otherwise it follows from rain and haze. */
export function cloudsAt(level: Pick<LevelDef, "sky" | "clouds">, timeSec: number): number {
  if (level.clouds !== undefined) return level.clouds;
  const { visibilityM, rain } = weatherAt(level, timeSec); return Math.min(8, rain ? 3 + rain * 7 : visibilityM < CLEAR_M ? 3 : 2);
}
/** 1 in the middle of the layer, 0 from 90 m above or below */
export const inCloud = (cameraHeightM: number): number => Math.max(0, 1 - Math.abs(cameraHeightM - CLOUD_BASE_M) / 90);
