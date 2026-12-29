import type { Aircraft, MovementReport, SimState } from "./types";
import { T } from "../i18n";

export type DelayReason = keyof MovementReport["delays"];
export const emptyDelays = () => ({ traffic: 0, permission: 0, runway: 0, flight: 0, taxi: 0 });
export function delayReason(ac: Aircraft | undefined, runwayBlocked: boolean): DelayReason {
  if (!ac) return "traffic";
  if (ac.holding) return "permission";
  if (ac.blockedBy) return "traffic";
  if (ac.phase === "lineup" || ac.phase === "takeoff") return "runway";
  if (ac.phase === "hold_short") return runwayBlocked ? "runway" : "permission";
  if (ac.phase === "parked" || ac.phase === "taxi_ready" || ac.holding) return "permission";
  if (ac.kind === "dep") return "taxi";
  if (ac.phase === "approach" && !ac.landCleared) return runwayBlocked ? "runway" : "permission";
  return "flight";
}

export function shiftObjectives(snap: SimState, arrivals: number) {
  const movements = snap.score.landings + snap.score.takeoffs;
  return [
    snap.score.ruleErrors ? { label: T.goals.safety, value: T.goals.ruleErrors(snap.score.ruleErrors), progress: 0, good: false } : { label: T.goals.safety, value: snap.score.violations ? T.goals.incidents(snap.score.violations) : T.goals.clean, progress: snap.score.violations ? 0 : 1, good: snap.score.violations === 0 },
    { label: T.goals.movements, value: `${movements} / ${snap.movementsTotal}${snap.movementsTarget < snap.movementsTotal ? ` · ${T.goals.atLeast(snap.movementsTarget)}` : ""}`, progress: Math.min(1, movements / Math.max(1, snap.movementsTarget)), good: movements >= snap.movementsTarget },
    { label: T.goals.service, value: T.goals.parked(snap.score.serviced, arrivals - snap.score.diverted), progress: arrivals - snap.score.diverted > 0 ? snap.score.serviced / (arrivals - snap.score.diverted) : 1, good: snap.score.serviced >= arrivals - snap.score.diverted },
  ];
}

export function aggregateDelays(reports: MovementReport[]) {
  const result = emptyDelays();
  for (const report of reports) for (const key of Object.keys(result) as DelayReason[]) result[key] += report.delays[key];
  return result;
}
