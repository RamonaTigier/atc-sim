import type { ControlMode, LevelDef, SimState } from "./types";
import { T } from "../i18n";

export function rateShift(score: SimState["score"], level: LevelDef, mode: ControlMode = "standard"): { grade: string; note: string } {
  const movements = score.landings + score.takeoffs;
  const complete = movements >= level.targetMovements;
  const averageDelay = movements ? score.totalDelaySec / movements : 0;
  const allServiced = score.serviced >= level.flights.filter((flight) => flight.kind === "arr").length;
  const allTransferred = mode === "assisted" || score.departuresTransferred >= score.takeoffs;
  if (score.violations >= 3) return { grade: "C", note: T.grade.unsafe };
  if (complete && score.violations === 0 && allServiced && allTransferred && averageDelay <= 120) return { grade: "S", note: T.grade.s };
  if (complete && score.violations <= 1 && allServiced && allTransferred) return { grade: "A", note: T.grade.a };
  if (movements >= Math.ceil(level.targetMovements * .8)) return { grade: "B", note: !allTransferred ? T.grade.bTransfer : allServiced ? T.grade.b : T.grade.bService };
  return { grade: "C", note: T.grade.c };
}
