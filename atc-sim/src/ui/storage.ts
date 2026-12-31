import { reducedMotion } from "../access";
import type { FinalBay } from "../sim/strip-bays";

const OLD_PREFIX = "kestrel.";

/** Data from before the renaming is no longer supported. Removed, so it does not take up space. */
export function clearOldStorage(storage: Storage): void {
  try {
    for (const key of Array.from({ length: storage.length }, (_, i) => storage.key(i)!)) if (key.startsWith(OLD_PREFIX)) storage.removeItem(key);
  } catch { /* Without storage there is nothing to remove. */ }
}

const TURNING = "final-vector.turn";
/** Whether the chase camera turns with the aircraft. Off by default for players who want less motion. */
export function readTurning(): boolean { try { const saved = localStorage.getItem(TURNING); return saved ? saved === "on" : !reducedMotion(); } catch { return true; } }
export function writeTurning(on: boolean): void { try { localStorage.setItem(TURNING, on ? "on" : "off"); } catch { /* Applies to this session only. */ } }

const FINAL_BAY = "final-vector.final-bay";
/** Bay of a strip on final once the runway is reserved for it. In the air until touchdown, unless the player wants otherwise. */
export function readFinalBay(): FinalBay { try { return localStorage.getItem(FINAL_BAY) === "runway" ? "runway" : "air"; } catch { return "air"; } }
export function writeFinalBay(bay: FinalBay): void { try { localStorage.setItem(FINAL_BAY, bay); } catch { /* Applies to this session only. */ } }
