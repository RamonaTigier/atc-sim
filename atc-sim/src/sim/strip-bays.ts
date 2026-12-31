import type { Aircraft } from "./types";

/** Where a strip lies on the board, by what the flight is doing. It moves on by itself. */
export const BAYS = ["air", "runway", "stand", "taxi"] as const;
export type Bay = typeof BAYS[number];
/** Two columns: what flies or uses the runway, and what is on the ground */
export const COLUMNS: readonly (readonly Bay[])[] = [["air", "runway"], ["stand", "taxi"]];

/** Where the strip of an arrival lies on final. It is a choice of the player and only about the picture: the runway is reserved either way. */
export const FINAL_BAYS = ["air", "runway"] as const;
export type FinalBay = typeof FINAL_BAYS[number];

export function bayOf(ac: Pick<Aircraft, "phase" | "landCleared" | "glider" | "visitor">, final: FinalBay = "air"): Bay {
  if (ac.glider) return ["soaring", "circuit"].includes(ac.glider.stage) ? "air" : ["cleared", "launch", "landing"].includes(ac.glider.stage) ? "runway" : "stand";
  if (ac.visitor) return ac.visitor.stage === "landed" ? "stand" : "air";
  switch (ac.phase) {
    case "parked": case "pushback": return "stand";
    case "taxi_ready": case "taxi_out": case "taxi_in": return "taxi";
    case "hold_short": case "lineup": case "takeoff": case "landing": return "runway";
    case "approach": return ac.landCleared ? final : "air";
    default: return "air";
  }
}
