import { getType } from "./data/aircraft-types";
import { circuitLeg } from "./sim/circuit";
import type { Aircraft, Phase } from "./sim/types";
import { NM, toFt, toKt } from "./sim/units";
import { T } from "./i18n";

/** Default time multiplier. 1× is real time (TIME_SCALE = 1 in sim/world), so game minutes equal real minutes. */
export const DEFAULT_SPEED = 1;

/** Real minutes a shift takes at the given speed. Used by the menu. */
export const realMinutes = (durationMin: number, speed = DEFAULT_SPEED): number =>
  Math.max(1, Math.round(durationMin / speed));

export const fmtClock = (min: number): string => {
  const h = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

export const fmtAlt = (m: number): string => {
  const f = toFt(m);
  if (f >= 10000) return `FL${String(Math.round(f / 100)).padStart(3, "0")}`;
  return `${Math.round(f / 100) * 100}ft`;
};

export const fmtAltFt = (m: number): string => `${Math.round(toFt(m) / 100) * 100}`;

export const fmtSpd = (mps: number): string => `${Math.round(toKt(mps))}`;

export const fmtDist = (m: number): string => `${(m / NM).toFixed(1)}NM`;

export const fmtHdg = (deg: number): string => String(Math.round(deg) % 360).padStart(3, "0");

export const phaseLabel = (ac: Aircraft): string => {
  if (ac.glider) return T.phase.glider[ac.glider.stage];
  if (ac.visitor) return T.phase[ac.visitor.kind][ac.visitor.stage];
  if (ac.pilot?.diverting) return T.phase.diverting;
  if (ac.pilot?.touchAndGo) return T.phase.touchAndGo;
  if (ac.blockedBy === T.ground.sight || ac.pilot?.weatherSince != null) return T.phase.sight;
  if (ac.phase === "hold_short" && ac.blockedBy) return ac.blockedBy === T.ground.jumpers ? T.phase.jumpers : ac.blockedBy === T.ground.warningLight ? T.phase.warningLight : ac.blockedBy.startsWith(T.runway.tooShort(0, 0).split("0")[0]!) ? T.phase.tooShort : T.phase.runwayBusy;
  if (ac.airHolding) return T.phase.airHolding;
  if (ac.blockedBy && ac.phase !== "taxi_ready") return T.phase.yielding;
  if (ac.holding && (ac.phase === "taxi_out" || ac.phase === "taxi_in")) return T.phase.holding;
  if (ac.phase === "arrival" && ac.pilot && getType(ac.typeId).light) return T.phase[circuitLeg(ac) ?? "straightIn"];
  if (ac.phase === "parked" && ac.turnaround) return T.phase[ac.turnaround.stage];
  return T.phase[ac.phase];
};

export const STATUS_COLOR: Partial<Record<Phase, string>> = {
  hold_short: "#e0b34a",
  lineup: "#e0b34a",
  takeoff: "#7fe3e0",
  approach: "#7fe3e0",
  landing: "#e0b34a",
};

export function gradeFor(movements: number, target: number, violations: number): { grade: string; note: string } {
  const done = movements >= target;
  if (done && violations === 0) return { grade: "S", note: T.grade.simpleS };
  if (done && violations <= 1) return { grade: "A", note: T.grade.simpleA };
  if (movements >= Math.ceil(target * 0.8)) return { grade: "B", note: T.grade.simpleB };
  return { grade: "C", note: T.grade.simpleC };
}
