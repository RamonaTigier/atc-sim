import type { Aircraft, Command, Controller } from "./types";
import type { SimEnv } from "./env";
import { ft, norm360, toFt } from "./units";

/**
 * Length of a radio call in speech units: [controller, crew readback without callsign].
 * Deliberately independent of the displayed text. Otherwise the game would run at a different
 * pace per language, and replays would break after switching.
 */
function radioUnits(ac: Aircraft, cmd: Command, env: SimEnv): [number, number] {
  const rwy = env.idx.runway.id.length;
  switch (cmd.kind) {
    case "heading": return [5, 5];
    case "altitude": {
      const digits = String(cmd.altFt).length;
      return [digits + (Math.abs(cmd.altFt - Math.round(toFt(ac.altM))) < 100 ? 4 : 5), digits + 2];
    }
    case "speed": { const digits = String(cmd.kt).length; return [digits + 3, digits + 3]; }
    case "direct": return [cmd.fix.length + 2, cmd.fix.length + 2];
    case "approach": return [rwy + 6, cmd.runwayId.length + 4];
    case "land": return [rwy + 6, (ac.approach?.runwayId.length ?? 0) + 6];
    case "cancelLanding": return [14, 6];
    case "goAround": return [4, 2];
    case "lineup": return [rwy + 7, 5];
    case "takeoff": return [rwy + 6, 4];
    case "pushback": { const diagonal = Math.round(norm360(cmd.hdg) / 45) % 2; return [8 + diagonal, 6 + diagonal]; }
    case "taxi": return [ac.kind === "dep" ? rwy + 9 : 8, 7];
    case "handoff": return [9, 9];
    case "holdAir": return [12, 4];
    case "hold": case "resume": return [4, 4];
    case "exit": return [5, 2];
    // Long on purpose: squawk and route have to be read back completely.
    case "clearance": return [34, 28];
    case "fieldInfo": return [18, 5];
    case "traffic": return [14, 5];
    case "permit": return [16, 6];
    case "heli": case "drop": return [10, 5];
    case "winch": case "lightOff": return [6, 4];
  }
}

const unitSeconds = (units: number) => Math.max(2, Math.min(7, 1 + units * .14));

/** Duration in simulation seconds, independent of frame rate and language. */
export function transmissionSeconds(ac: Aircraft, cmd: Command, env: SimEnv): { controller: number; readback: number } {
  const [controller, readback] = radioUnits(ac, cmd, env);
  return { controller: unitSeconds(controller), readback: unitSeconds(readback + ac.callsign.length) };
}

export function handoffReady(ac: Aircraft, target: Controller, env: SimEnv): boolean {
  if (target === "DEP") return ac.phase === "departure" && ac.altM - env.idx.def.elevationM >= ft(1500);
  if (target === "TWR") return ac.kind === "arr" ? ac.phase === "approach" : ["hold_short", "lineup", "takeoff"].includes(ac.phase);
  return target === "GND" && ac.kind === "arr" && ["landing", "taxi_in", "taxi_ready", "parked"].includes(ac.phase);
}

export function completeHandoff(ac: Aircraft, env: SimEnv): void {
  const pending = ac.pendingHandoff;
  if (!pending || !handoffReady(ac, pending.controller, env)) return;
  ac.controller = pending.controller;
  ac.pendingHandoff = null;
  env.countHandoff(ac);
}
