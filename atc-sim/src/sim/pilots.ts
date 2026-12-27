import { alongRunway, distanceToThreshold } from "./airport";
import { executeCommand } from "./commands";
import type { SimEnv } from "./env";
import { getType } from "../data/aircraft-types";
import { pushbackNose } from "./ground";
import { departureWindowEstimates, runwayTraffic, wakeRemaining } from "./runway";
import type { Aircraft, Controller } from "./types";
import { angleDiff, ft, kt } from "./units";
import { bearing, fromBearing } from "./vec";
import { makeRoute } from "./route";
import { T } from "../i18n";

/**
 * What happens without an instruction from the player: approach control elsewhere, frequency changes that
 * need no handoff, and pilots at airfields without control. Deterministic, runs once per simulated second.
 */

/** Pilots spot other traffic up to this distance on their own. Everything further out needs traffic information. */
export const SIGHT_M = 4_500;
/** Small aircraft are harder to spot. */
export const SIGHT_LIGHT_M = 2_500;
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

/** Seconds until a small aircraft touches down if nothing holds it up, along the way it is going to fly */
function landingETA(env: SimEnv, ac: Aircraft): number {
  if (ac.phase === "landing") return 0;
  const type = getType(ac.typeId), end = ac.route?.points.at(-1);
  const distance = (ac.phase === "arrival" && ac.route && end ? ac.route.remaining(ac.pos) + distanceToThreshold(env.idx, end) : distanceToThreshold(env.idx, ac.pos)) + 250;
  return Math.max(0, distance - 2200) / kt(type.light?.cruiseKt ?? 160) + Math.min(distance, 2200) / kt(type.vappKt);
}
/** Time from one touchdown to the next: rolling out, leaving the runway, a little air */
const LANDING_GAP_SEC = 75;

/** Pilots line up in the order in which they would arrive. Result: seconds this one is too early, given the traffic it knows. */
function tooEarly(ac: Aircraft, env: SimEnv, aware: (other: Aircraft) => boolean): number {
  const own = landingETA(env, ac); let free = 0;
  const others = env.aircraftList().filter((other) => other.id !== ac.id && ["arrival", "approach", "landing"].includes(other.phase) && aware(other)).map((other) => ({ at: landingETA(env, other), first: other.phase !== "arrival" && ac.phase === "arrival" }));
  for (const other of others.filter((item) => item.first || item.at <= own).sort((x, y) => x.at - y.at)) free = Math.max(free, other.at) + LANDING_GAP_SEC;
  return free - own;
}

/** A full circle before final, the usual way to make room under visual rules. The planned route continues afterwards. */
function orbit(ac: Aircraft, env: SimEnv): void {
  const side = ac.id.length % 2 ? 90 : -90, radius = Math.max(450, ac.gs * 10), toCenter = fromBearing(ac.hdg + side, radius), center = { x: ac.pos.x + toCenter.x, y: ac.pos.y + toCenter.y };
  const circle = Array.from({ length: 16 }, (_, i) => { const p = fromBearing(ac.hdg - side + Math.sign(side) * (i + 1) * 22.5, radius); return { x: center.x + p.x, y: center.y + p.y }; });
  const rest = ac.route ? ac.route.points.slice(1).filter((p) => ac.route!.project(p) > ac.route!.minS + 50) : [];
  ac.route = makeRoute([ac.pos, ...circle, ...rest]);
  ac.pilot!.orbitUntil = env.time + 2 * Math.PI * radius / Math.max(20, ac.gs);
}

/** Speed and spacing of an arrival nobody in the game is guiding. */
function flyApproach(ac: Aircraft, env: SimEnv, aware: (other: Aircraft) => boolean): void {
  const { idx } = env, distance = distanceToThreshold(idx, ac.pos), along = alongRunway(idx, ac.pos);
  const leader = env.aircraftList().filter((other) => other.id !== ac.id && other.phase === "approach" && distanceToThreshold(idx, other.pos) < distance && aware(other))
    .sort((a, b) => distanceToThreshold(idx, b.pos) - distanceToThreshold(idx, a.pos))[0];
  const gap = leader ? distance - distanceToThreshold(idx, leader.pos) : Infinity, type = getType(ac.typeId);
  if (type.light) {
    // Small aircraft join a short final. Being early, they slow down first and fly a circle if that is not enough.
    const early = ac.pilot && env.time >= ac.pilot.orbitUntil ? tooEarly(ac, env, aware) : 0;
    ac.targetGs = kt(gap < 3200 || early > 10 ? type.vappKt : type.light.cruiseKt);
    if (ac.phase === "approach" && gap < 700 && ac.pilot) {
      // Too close to the one in front: a circle while there is room, a go-around on short final.
      if (distance > 3000) { ac.phase = "arrival"; ac.approach = null; ac.landCleared = false; ac.clearedAltM = ac.altM; orbit(ac, env); } else executeCommand(env, ac, { kind: "goAround" });
      return;
    }
    const inCircuit = ac.missedApproachNotified && ac.route && ac.route.remaining(ac.pos) > 1800;
    if (ac.pilot && ac.phase === "arrival" && (env.time < ac.pilot.orbitUntil || early > 45 && !inCircuit && distance > 4500 && distance < 9500)) { if (env.time >= ac.pilot.orbitUntil) orbit(ac, env); return; }
    if (ac.phase === "arrival" && !inCircuit && distance < 7000 && along < -2500 && Math.abs(angleDiff(ac.hdg, idx.runway.hdg)) < 65) executeCommand(env, ac, { kind: "approach", runwayId: idx.runway.id });
    return;
  }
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
  return ac.pilot!.known.includes(other.id) || Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y) < (getType(other.typeId).light ? SIGHT_LIGHT_M : SIGHT_M);
}

function runwayClear(ac: Aircraft, env: SimEnv): boolean {
  return !env.operations?.blockReason(env, ac) && !runwayTraffic(env).some((other) => other.id !== ac.id);
}

/** Nobody is about to taxi past the spot this aircraft is pulled out to. */
function laneClear(ac: Aircraft, env: SimEnv): boolean {
  const { idx } = env, stand = idx.stands.get(ac.standId ?? ""), apron = idx.adjacency.get(stand?.node ?? "")?.find((edge) => idx.nodes.get(edge.to)?.kind === "apron")?.to, spot = idx.nodes.get(apron ?? "")?.pos;
  return !spot || !env.aircraftList().some((other) => other.id !== ac.id && ["pushback", "taxi_ready", "taxi_out", "taxi_in"].includes(other.phase) && Math.hypot(other.pos.x - spot.x, other.pos.y - spot.y) < 70);
}

/** See and avoid: whoever arrived later passes above, and nobody overtakes on departure. */
function keepClear(ac: Aircraft, env: SimEnv): void {
  const { light } = getType(ac.typeId); if (!light || ac.phase !== "arrival" && ac.phase !== "departure") return;
  const near = env.aircraftList().filter((other) => other.id !== ac.id && ["arrival", "approach", "departure"].includes(other.phase) && Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y) < 1500);
  const usual = ft(ac.phase === "departure" ? 2100 : ac.missedApproachNotified ? env.idx.runway.circuit?.altFt ?? 1200 : 1500);
  const below = near.filter((other) => other.spawnedAt < ac.spawnedAt && Math.abs(other.altM - usual) < 110);
  ac.clearedAltM = below.length ? Math.max(...below.map((other) => other.altM)) + 130 : usual;
  if (ac.phase !== "departure") return;
  const ahead = near.filter((other) => other.phase === "departure" && Math.abs(angleDiff(bearing(ac.pos, other.pos), ac.hdg)) < 60);
  ac.targetGs = Math.min(kt(light.cruiseKt), ...ahead.map((other) => other.targetGs));
}

function fly(ac: Aircraft, env: SimEnv): void {
  keepClear(ac, env);
  const pilot = ac.pilot!, rwy = env.idx.runway.id;
  if (env.time < pilot.waitUntil) return;
  const wait = (seconds: number) => { pilot.waitUntil = env.time + seconds; };
  switch (ac.phase) {
    case "parked":
      if (ac.kind !== "dep" || !asked(ac, env, T.radio.requestTaxi(ac.standId)) || getType(ac.typeId).light && !laneClear(ac, env)) return;
      if (executeCommand(env, ac, { kind: "pushback", hdg: pushbackNose(env, ac.standId) }).ok) wait(4);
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
      if (distance < (getType(ac.typeId).light ? 3500 : 7000) && !pilot.finalCalled) { pilot.finalCalled = true; say(env, ac, T.radio.selfFinal(rwy)); }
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
