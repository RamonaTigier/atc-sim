import { distanceToThreshold } from "./airport";
import type { Aircraft, CommandOption } from "./types";
import type { RadioPlan } from "./frequencies";
import type { World } from "./world";
import { mustHoldForSight } from "./runway";
import { T } from "../i18n";

/** Only explicit workflow permissions; speed and vectors remain player choices. */
export function recommendedCommand(world: World, ac: Aircraft): CommandOption | null {
  if (world.status !== "running") return null;
  const choices = world.commandOptions(ac).filter((option) => !option.disabledReason && !option.warning);
  const first = choices.find((option) => ["clearance", "field-info"].includes(option.key) || option.command.kind === "traffic");
  if (ac.glider || ac.visitor) return choices.find((option) => !option.hotkey) ?? null;
  if (first || ac.pilot) return first ?? null;
  if (ac.phase === "arrival" && mustHoldForSight(world, ac)) return choices.find((option) => option.key === "hold-air") ?? null;
  const key = ac.airHolding ? "direct-iaf" : ac.phase === "parked" ? "push-180" :
    ac.phase === "taxi_ready" ? choices.some((option) => option.key === "contact-gnd") ? "contact-gnd" : "taxi-main" :
    ac.phase === "hold_short" ? choices.some((option) => option.key === "contact-twr") ? "contact-twr" : "takeoff" :
    ac.phase === "lineup" ? ac.takeoffPending ? null : "takeoff" :
    ac.phase === "arrival" ? "ils" : ac.phase === "approach" ? choices.some((option) => option.key === "contact-twr") ? "contact-twr" : "land" :
    ac.phase === "departure" ? "contact-dep" : ac.holding ? "hold" : null;
  return choices.find((option) => option.key === key) ?? null;
}

/** There is a next step for this flight that the player can take now. */
export const awaitsPlayer = (world: World, ac: Aircraft): boolean => !ac.pendingClearance && !ac.airHolding && !ac.holding && !!(recommendedCommand(world, ac) || world.commandOptions(ac).some((option) => option.hotkey));

export function decisionFlights(world: World): Aircraft[] {
  return world.everyone().filter((ac) => (awaitsPlayer(world, ac) || !ac.pendingClearance && (
    ac.phase === "approach" && !ac.pilot && !ac.landCleared && distanceToThreshold(world.idx, ac.pos) < 4000 ||
    world.conflicts.some((pair) => pair.split("|").includes(ac.id)))))
    .sort((a, b) => Number(b.phase === "approach") - Number(a.phase === "approach") || a.scheduledMovementAt - b.scheduledMovementAt);
}

/** Advances simulation only. Stops before a new permission or urgent safety decision. */
export function advanceToDecision(world: World, maxSeconds = 300): { advanced: number; aircraftId: string | null; operationChanged: boolean } {
  const start = world.time;
  const revision = world.operations.revision;
  let decision = decisionFlights(world)[0];
  if (!decision && world.status === "running") {
    const limit = Math.min(300, Math.max(0, Number.isFinite(maxSeconds) ? maxSeconds : 0));
    while (world.status === "running" && world.time - start < limit - 1e-6) {
      world.step();
      decision = decisionFlights(world)[0];
      if (decision || world.operations.revision !== revision) break;
    }
  }
  return { advanced: world.time - start, aircraftId: decision?.id ?? null, operationChanged: world.operations.revision !== revision };
}

/** Step names follow the radio plan: without a frequency change there is no "Tower" step. */
export function flightProgress(ac: Aircraft, radio: RadioPlan): { labels: string[]; index: number } {
  const labels = [...ac.kind === "dep" ? T.steps.dep : T.steps.arr];
  if (radio.same("GND", "TWR")) { if (ac.kind === "dep") labels[2] = T.steps.holding; else labels[1] = T.steps.final; }
  if (ac.kind === "dep" && (radio.service === "info" || !radio.has("DEP"))) labels[4] = T.steps.away;
  if (ac.kind === "dep") return { labels, index:
    ac.phase === "parked" || ac.phase === "pushback" ? 0 : ac.phase === "taxi_ready" || ac.phase === "taxi_out" ? 1 :
    ac.phase === "hold_short" ? 2 : ac.phase === "lineup" || ac.phase === "takeoff" ? 3 : ac.controller === "DEP" ? 5 : 4 };
  return { labels, index:
    ac.phase === "arrival" ? 0 : ac.phase === "approach" ? ac.landCleared ? 2 : 1 : ac.phase === "landing" ? 3 : ac.phase === "parked" ? 5 : 4 };
}
