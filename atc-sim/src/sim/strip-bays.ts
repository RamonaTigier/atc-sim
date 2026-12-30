import type { Aircraft } from "./types";

/** Where a strip lies on the board, by what the flight is doing. It moves on by itself. */
export const BAYS = ["air", "runway", "stand", "taxi"] as const;
export type Bay = typeof BAYS[number];
/** Two columns: what flies or uses the runway, and what is on the ground */
export const COLUMNS: readonly (readonly Bay[])[] = [["air", "runway"], ["stand", "taxi"]];

export function bayOf(ac: Pick<Aircraft, "phase" | "landCleared" | "glider" | "visitor">): Bay {
  if (ac.glider) return ["soaring", "circuit"].includes(ac.glider.stage) ? "air" : ["cleared", "launch", "landing"].includes(ac.glider.stage) ? "runway" : "stand";
  if (ac.visitor) return ac.visitor.stage === "landed" ? "stand" : "air";
  switch (ac.phase) {
    case "parked": case "pushback": return "stand";
    case "taxi_ready": case "taxi_out": case "taxi_in": return "taxi";
    case "hold_short": case "lineup": case "takeoff": case "landing": return "runway";
    case "approach": return ac.landCleared ? "runway" : "air";
    default: return "air";
  }
}
