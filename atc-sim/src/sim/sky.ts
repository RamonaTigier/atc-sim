import { getType } from "../data/aircraft-types";
import type { LevelDef } from "./types";

/** Visibility on a clear day. Beyond that nothing changes any more, neither the picture nor the rules. */
export const CLEAR_M = 20_000;
export const MIN_VISIBILITY_M = 300;
type WithSky = Pick<LevelDef, "sky">;

/** Weather at a time of the shift, blended between the given moments. Part of the rules as well as of the picture. */
export function weatherAt(level: WithSky, timeSec: number): { visibilityM: number; rain: number } {
  const frames = level.sky ?? [], minute = timeSec / 60; if (!frames.length) return { visibilityM: CLEAR_M, rain: 0 };
  const next = frames.findIndex((frame) => frame.atMin > minute), b = frames[next < 0 ? frames.length - 1 : next]!, a = frames[Math.max(0, (next < 0 ? frames.length : next) - 1)]!;
  const t = b.atMin > a.atMin ? Math.min(1, Math.max(0, (minute - a.atMin) / (b.atMin - a.atMin))) : 1;
  // In ratios, because 2 to 4 km changes the view as much as 8 to 16 km. Whole metres, so limits are met exactly.
  const visibilityM = Math.round(Math.exp(Math.log(a.visibilityM) * (1 - t) + Math.log(b.visibilityM) * t));
  return { visibilityM: Math.min(CLEAR_M, Math.max(MIN_VISIBILITY_M, visibilityM)), rain: Math.min(1, Math.max(0, a.rain * (1 - t) + b.rain * t)) };
}

/** Game limits, simplified from instrument and visual flight rules. */
export const REDUCED_M = 5_000, LOW_M = 1_500, VFR_M = 1_500;
export type SightStage = "good" | "reduced" | "low";
export const sightStage = (visibilityM: number): SightStage => visibilityM < LOW_M ? "low" : visibilityM < REDUCED_M ? "reduced" : "good";
/**
 * What poor visibility means at an airport with controllers.
 * `decisionM`: without a landing clearance by this distance the crew goes around. `spacingNm`: room before the next landing when somebody takes off.
 */
export const SIGHT_RULES: Record<SightStage, { decisionM: number; spacingNm: number; taxi: number }> = {
  good: { decisionM: 0, spacingNm: 2, taxi: 1 }, reduced: { decisionM: 1_000, spacingNm: 3, taxi: 1 }, low: { decisionM: 2_000, spacingNm: 4, taxi: .65 },
};

/** Least visibility for a landing. Small aircraft fly by sight, turboprops need more than jets. */
export function landingMinimumM(typeId: string): number {
  const type = getType(typeId); return type.light ? VFR_M : type.shape === "turboprop" ? 1_000 : 600;
}
/** Pilots cannot spot traffic beyond the haze. */
export const spottingM = (usualM: number, visibilityM: number): number => Math.min(usualM, visibilityM * .7);

/** How long pilots are willing to wait for better weather */
export const PATIENCE_SEC = 15 * 60;
const STAYS_SEC = 5 * 60;
/** First time from now on with at least this visibility for five minutes. Null if the forecast for this shift has none. */
export function improvesAt(level: WithSky & Pick<LevelDef, "durationMin">, timeSec: number, neededM: number): number | null {
  const good = (at: number) => weatherAt(level, at).visibilityM >= neededM;
  for (let at = timeSec; at <= level.durationMin * 60; at += 15) {
    if (!good(at)) continue;
    let bad = -1; for (let later = at + 15; later <= at + STAYS_SEC && bad < 0; later += 15) if (!good(later)) bad = later;
    if (bad < 0) return at; at = bad;
  }
  return null;
}
/** Is waiting worth it, or is the alternate the better choice? */
export function worthWaiting(level: WithSky & Pick<LevelDef, "durationMin">, timeSec: number, neededM: number): boolean {
  const at = improvesAt(level, timeSec, neededM); return at !== null && at - timeSec <= PATIENCE_SEC;
}
