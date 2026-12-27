import { alongRunway, distanceToThreshold } from "./airport";
import { executeCommand } from "./commands";
import type { SimEnv } from "./env";
import { departureWindowEstimates, runwayTraffic, wakeRemaining } from "./runway";
import type { Aircraft, Controller } from "./types";
import { angleDiff, ft, kt } from "./units";
import { T } from "../i18n";

/**
 * What happens without an instruction from the player: approach control elsewhere, frequency changes that
 * need no handoff, and pilots at airfields without control. Deterministic, runs once per simulated second.
 */

/** Pilots spot other traffic up to this distance on their own. Everything further out needs traffic information. */
export const SIGHT_M = 4_500;
const VISUAL_BUFFER_SEC = 20;
/** Pilots stop waiting for an answer after this time and continue without it. */
export const ANSWER_SEC = 60;

/** Task that is responsible for the aircraft in its current phase. */
function responsible(ac: Aircraft): Controller {
  if (ac.kind === "dep") return ["parked", "pushback", "taxi_ready", "taxi_out"].includes(ac.phase) ? "GND" : "TWR";
  return ac.phase === "arrival" || ac.phase === "approach" && !ac.approach?.established ? "APP" : ac.phase === "approach" || ac.phase === "landing" ? "TWR" : "GND";
}

/** On a shared frequency the task changes without a call. Without a departure frequency the flight simply leaves. */
export function syncController(ac: Aircraft, env: SimEnv): void {
  const { radio } = env.idx, context = { standId: ac.standId };
  if (ac.controller === "DEP" || ac.controller === "DEL" || ac.pendingHandoff) return;
  if (ac.phase === "departure" && (radio.service === "info" || !radio.has("DEP"))) {
    if (ac.altM - env.idx.def.elevationM >= ft(1500)) { ac.controller = "DEP"; env.countHandoff(ac); }
    return;
  }
  const next = responsible(ac);
  if (next !== ac.controller && radio.same(ac.controller, next, context)) ac.controller = next;
}

/** Speed and spacing of an arrival nobody in the game is guiding. */
function flyApproach(ac: Aircraft, env: SimEnv, aware: (other: Aircraft) => boolean): void {
  const { idx } = env, distance = distanceToThreshold(idx, ac.pos), along = alongRunway(idx, ac.pos);
  const leader = env.aircraftList().filter((other) => other.id !== ac.id && other.phase === "approach" && distanceToThreshold(idx, other.pos) < distance && aware(other))
    .sort((a, b) => distanceToThreshold(idx, b.pos) - distanceToThreshold(idx, a.pos))[0];
  const gap = leader ? distance - distanceToThreshold(idx, leader.pos) : Infinity;
  if (ac.phase === "arrival") {
    ac.targetGs = kt(gap < 9000 ? 170 : 220);
    if (!ac.airHolding && distance < 26_000 && along < -2500 && Math.abs(angleDiff(ac.hdg, idx.runway.hdg)) < 65) { executeCommand(env, ac, { kind: "approach", runwayId: idx.runway.id }); ac.clearedAltM = ft(4000); }
  } else ac.targetGs = kt(gap < 5500 ? 120 : gap < 8000 ? 150 : 220);
}

/** Approach control outside the game: lines arrivals up and sends them to the tower. */
function externalApproach(ac: Aircraft, env: SimEnv): void {
  if (ac.kind !== "arr" || ac.controller !== "APP" || ac.pendingClearance) return;
  flyApproach(ac, env, () => true);
  if (ac.phase === "approach" && ac.approach?.established && distanceToThreshold(env.idx, ac.pos) < 15_000) {
    ac.controller = "TWR"; env.say("TWR", ac.callsign, T.radio.established(env.idx.runway.id));
  }
}

const say = (env: SimEnv, ac: Aircraft, text: string) => env.say("INFO", ac.callsign, text);

/** Calls the station once and waits for the answer, but not forever. True as soon as the pilot continues. */
function asked(ac: Aircraft, env: SimEnv, text: string): boolean {
  const pilot = ac.pilot!;
  if (pilot.informed) return true;
  if (pilot.requestedAt === null) { pilot.requestedAt = env.time; say(env, ac, text); return false; }
  if (ac.pendingClearance || env.time - pilot.requestedAt < ANSWER_SEC) return false;
  if (!pilot.missed) { pilot.missed = true; env.countRequest(ac, false); }
  return true;
}

/** Another arrival or departure this pilot takes into account. */
export function awareOf(ac: Aircraft, other: Aircraft): boolean {
  return ac.pilot!.known.includes(other.id) || Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y) < SIGHT_M;
}

function runwayClear(ac: Aircraft, env: SimEnv): boolean {
  return !env.operations?.blockReason(env, ac) && !runwayTraffic(env).some((other) => other.id !== ac.id);
}

function fly(ac: Aircraft, env: SimEnv): void {
  const pilot = ac.pilot!, rwy = env.idx.runway.id;
  if (env.time < pilot.waitUntil) return;
  const wait = (seconds: number) => { pilot.waitUntil = env.time + seconds; };
  switch (ac.phase) {
    case "parked":
      if (ac.kind !== "dep" || !asked(ac, env, T.radio.requestTaxi(ac.standId))) return;
      if (executeCommand(env, ac, { kind: "pushback", hdg: 180 }).ok) wait(4);
      return;
    case "taxi_ready":
      if (executeCommand(env, ac, { kind: "taxi", route: "main" }).ok) { say(env, ac, ac.kind === "dep" ? T.radio.selfTaxiOut(rwy) : T.radio.selfTaxiIn(ac.standId)); wait(4); }
      return;
    case "hold_short": {
      if (!runwayClear(ac, env) || wakeRemaining(env, ac) > 0) return;
      // Under visual rules a pilot needs the runway to himself, not the radar spacing a controller would keep.
      const inTheWay = departureWindowEstimates(env, ac).filter((window) => window.arrivalInSec < window.preparationSec + window.releaseSec + VISUAL_BUFFER_SEC)
        .map((window) => env.aircraftList().find((other) => other.id === window.aircraftId)!);
      if (inTheWay.some((other) => awareOf(ac, other)) || !executeCommand(env, ac, { kind: "takeoff" }).ok) return;
      say(env, ac, T.radio.selfTakeoff(rwy));
      if (inTheWay.length) env.countRequest(ac, false, T.event.unaware(inTheWay[0]!.callsign));
      return;
    }
    case "arrival": case "approach": {
      asked(ac, env, T.radio.requestLanding(Math.round(distanceToThreshold(env.idx, ac.pos) / 1000)));
      if (ac.pendingClearance?.command.kind !== "traffic") flyApproach(ac, env, (other) => awareOf(ac, other));
      if (ac.phase !== "approach") return;
      const distance = -alongRunway(env.idx, ac.pos);
      if (distance < 7000 && !pilot.finalCalled) { pilot.finalCalled = true; say(env, ac, T.radio.selfFinal(rwy)); }
      if (distance > 2500) return;
      ac.landCleared = runwayClear(ac, env);
      if (!ac.landCleared && distance < 500) { say(env, ac, T.radio.rbGoAround); executeCommand(env, ac, { kind: "goAround" }); pilot.finalCalled = false; }
      return;
    }
  }
}

export function stepStations(env: SimEnv): void {
  const { radio } = env.idx;
  // Pilots at an airfield judge for themselves, so the player's protection setting must not stop them.
  const setting = env.safetyMode;
  if (radio.service === "info") env.safetyMode = "consequence";
  try {
    for (const ac of env.aircraftList()) if (radio.service === "info") { if (ac.pilot) fly(ac, env); } else if (radio.externalApproach) externalApproach(ac, env);
  } finally { env.safetyMode = setting; }
}
