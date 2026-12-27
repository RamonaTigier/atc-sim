import type { LevelDef } from "../sim/types";

/** Visibility on a clear day. Beyond that the haze looks the same. */
export const CLEAR_M = 20_000;
/** From the tower the runway must stay visible, so nothing goes below this. */
export const MIN_VISIBILITY_M = 1_500;

export interface Sky { visibilityM: number; rain: number; /** 0 on a clear day, 1 in dense fog. */ murk: number }

/** Weather as seen and heard at a time of the shift. Looks only: clearances and flights never depend on it. */
export function skyAt(level: Pick<LevelDef, "sky">, timeSec: number): Sky {
  const frames = level.sky ?? [], minute = timeSec / 60;
  let visibilityM = CLEAR_M, rain = 0;
  if (frames.length) {
    const next = frames.findIndex((frame) => frame.atMin > minute), b = frames[next < 0 ? frames.length - 1 : next]!, a = frames[Math.max(0, (next < 0 ? frames.length : next) - 1)]!;
    const t = b.atMin > a.atMin ? Math.min(1, Math.max(0, (minute - a.atMin) / (b.atMin - a.atMin))) : 1;
    // In ratios, because 2 to 4 km changes the view as much as 8 to 16 km.
    visibilityM = Math.exp(Math.log(a.visibilityM) * (1 - t) + Math.log(b.visibilityM) * t);
    rain = a.rain * (1 - t) + b.rain * t;
  }
  visibilityM = Math.min(CLEAR_M, Math.max(MIN_VISIBILITY_M, visibilityM));
  return { visibilityM, rain: Math.min(1, Math.max(0, rain)), murk: Math.log(CLEAR_M / visibilityM) / Math.log(CLEAR_M / MIN_VISIBILITY_M) };
}

/** Haze lies near the ground. Seen from above it is thinner, which also keeps the overview usable. */
export function fogRange(visibilityM: number, cameraHeightM: number): { near: number; far: number } {
  const seen = visibilityM * (1 + Math.max(0, cameraHeightM - 60) / 260), clear = Math.min(1, Math.max(0, 1 - Math.log(CLEAR_M / visibilityM) / Math.log(CLEAR_M / MIN_VISIBILITY_M)));
  // On a clear day the haze starts far out, in fog right in front of the window.
  return { near: Math.min(4800, seen * (.03 + .21 * clear * clear)), far: Math.min(26_000, seen * (.7 + .6 * clear)) };
}
