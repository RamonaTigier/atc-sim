import { attentionFor, predictConflicts } from "./awareness";
import { awaitsPlayer } from "./flow";
import type { Aircraft } from "./types";
import type { World } from "./world";

/** What a flight strip can say, the most pressing first. When several apply, this order decides. */
export const STRIP_STATES = ["emergency", "danger", "radio", "late", "busy", "boarding", "onTime", "done"] as const;
export type StripState = typeof STRIP_STATES[number];
/** On schedule means no more than this late, as with the takeoff after boarding. */
export const ON_SCHEDULE_SEC = 3 * 60;
/** From this many seconds before two flights get too close, both count as in danger. */
export const DANGER_AHEAD_SEC = 60;

const MOVING = new Set(["pushback", "taxi_out", "lineup", "takeoff", "landing", "taxi_in"]);

/** Parked, handed on or on the way out of an airfield nobody controls */
function finished(ac: Aircraft, world: World): boolean {
  if (ac.phase === "done") return true;
  if (ac.kind === "arr") return ac.phase === "parked" && !ac.turnaround;
  return ac.phase === "departure" && (ac.controller === "DEP" || world.idx.radio.service === "info" && !attentionFor(ac, world.idx, world.mode).priority);
}
/** The crew has called, or needs an instruction to go on. Whoever is held up by traffic or weather is not waiting for the radio. */
function calls(ac: Aircraft, world: World): boolean {
  if (ac.pendingClearance || ac.pendingHandoff || ac.turnaround || ac.blockedBy && ac.phase !== "approach") return false;
  if (ac.phase === "approach" && !ac.pilot && !ac.approach?.established) return false;
  return attentionFor(ac, world.idx, world.mode).priority >= 35 || awaitsPlayer(world, ac);
}

/** Too close already, or within a minute. Airfields without control do not separate traffic, there only a real conflict counts. */
export function inDanger(world: World, aircraft: Aircraft[], conflicts: readonly string[]): Set<string> {
  const ahead = world.idx.radio.service === "info" ? [] : predictConflicts(aircraft, world.windDirDeg, world.windKt).filter((item) => item.inSec <= DANGER_AHEAD_SEC);
  return new Set([...conflicts.flatMap((key) => key.split("|")), ...ahead.flatMap(({ a, b }) => [a, b])]);
}

/** Everything that applies to this flight, most pressing first. "On schedule" and "done" only stand alone. */
export function stripStates(ac: Aircraft, world: World, close: ReadonlySet<string>): StripState[] {
  if (finished(ac, world) && !ac.emergency && !close.has(ac.id)) return ["done"];
  const states: StripState[] = [];
  if (ac.emergency) states.push("emergency");
  if (close.has(ac.id) || ac.phase === "landing" && ac.blockedBy) states.push("danger");
  if (calls(ac, world)) states.push("radio");
  if ((world.latenessSec(ac.callsign) ?? 0) > ON_SCHEDULE_SEC) states.push("late");
  if (ac.pendingClearance || ac.pendingHandoff || world.idx.radio.service !== "info" && !ac.glider && !ac.visitor && (MOVING.has(ac.phase) || ac.phase === "approach" && ac.landCleared)) states.push("busy");
  if (ac.turnaround) states.push("boarding");
  return states.length ? states : ["onTime"];
}
/** Emergency, danger and several states at once ask for a look. */
export const wantsAttention = (states: readonly StripState[]): boolean => states.length > 1 || states[0] === "emergency" || states[0] === "danger";
