import type { AirportIndex } from "./airport";
import type { Aircraft, ControlMode, LevelDef, SafetyMode, Seat } from "./types";
import type { RunwayUse } from "./runway";
import type { RunwayPlanner } from "./planning";
import type { OperationsManager } from "./operations";
import type { GliderField } from "./gliders";
import type { VisitorField } from "./visitors";

/** What aircraft.ts needs from the world. Implemented by world.ts to avoid circular imports. */
export interface SimEnv {
  idx: AirportIndex;
  time: number;
  dt: number;
  windDirDeg: number;
  windKt: number;
  windGustKt?: number;
  runwayOccupantId: string | null;
  mode: ControlMode;
  safetyMode?: SafetyMode;
  groundLocks: Map<string, string>;
  /** Of two aircraft that share a taxiway in opposite directions, the one that goes first. Key: both ids */
  wayFirst: Map<string, { first: string; place: string }>;
  lastRunwayUse: RunwayUse | null;
  runwayPlan?: RunwayPlanner;
  operations?: OperationsManager;
  gliders?: GliderField | null;
  visitors?: VisitorField | null;
  /** Visibility at the airport right now */
  visibilityM: number;
  /** Air temperature, the same all shift long */
  temperatureC?: number;
  /** Local time in minutes */
  clockMin: number;
  level: LevelDef;
  aircraftList(): Aircraft[];
  /** Radio transmission */
  say(seat: Seat, callsign: string, text: string): void;
  /** System notice (does not occupy a radio channel) */
  notify(text: string, tone: "warn" | "danger"): void;
  countLanding(ac: Aircraft): void;
  countTakeoff(ac: Aircraft): void;
  countGoAround(ac: Aircraft): void;
  countService(ac: Aircraft): void;
  countHandoff(ac: Aircraft): void;
  /** Uncontrolled airfield: a pilot got an answer, or gave up waiting for one, or did not know about traffic */
  countRequest(ac: Aircraft, answered: boolean, text?: string): void;
  /** The player decided by the rules, or against them */
  countRuling(ac: Aircraft, granted: boolean): void;
  countTouchAndGo(ac: Aircraft): void;
  countDiverted(ac: Aircraft): void;
  addViolation(ac: Aircraft, reason: string, points: number): void;
  occupyRunway(ac: Aircraft): void;
  vacateRunway(ac: Aircraft): void;
  /** Find a free stand for an arrival */
  assignStand(ac: Aircraft): string | null;
  finish(ac: Aircraft): void;
  failShift?(ac: Aircraft, reason: string): void;
}
