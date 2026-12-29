import { reducedMotion } from "../access";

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
