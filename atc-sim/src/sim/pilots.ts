import { alongRunway, distanceToThreshold, lightAltM, pickExit } from "./airport";
import { executeCommand } from "./commands";
import type { SimEnv } from "./env";
import { getType } from "../data/aircraft-types";
import { apronOf, pushbackNose } from "./ground";
import { departureWindowEstimates, fogStack, groundSpeedFor, runwayTraffic, wakeRemaining, landingBrake, rollProblem } from "./runway";
import type { Aircraft, Controller } from "./types";
import { angleDiff, ft, kt } from "./units";
import { bearing, fromBearing } from "./vec";
import { BASE_M, MAX_BASE_M, circuitLeg, circuitSpeed, descentM, extended, trackToThreshold } from "./circuit";
import { makeLoopRoute } from "./route";
import { divert, joinCircuit, climbLimit } from "./aircraft";
import { isUnattended, landingNeedsRuling, mayLand, mayTrain } from "./rules";
import { landingMinimumM, spottingM, worthWaiting } from "./sky";
import { R, T } from "../i18n";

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
  // On the circuit everybody slows down early. The wind helps on downwind and holds up on final.
  const slow = ac.pilot?.baseM ? Math.min(distance, ac.pilot.baseM + 3400) : 0, last = Math.min(distance, 2200);
  return Math.max(0, distance - Math.max(slow, 2200)) / kt(type.light?.cruiseKt ?? 160) + Math.max(0, slow - last - 2100) / Math.max(15, groundSpeedFor(env, circuitSpeed(ac.typeId), env.idx.runway.hdg + 180)) + Math.min(2100, Math.max(0, slow - last)) / circuitSpeed(ac.typeId) + last / Math.max(15, groundSpeedFor(env, kt(type.vappKt)));
}
/** Seconds the one in front needs on the runway: braking, rolling to the first exit it can take, turning off */
function rolloutSec(env: SimEnv, leader: Aircraft): number {
  const touchdown = groundSpeedFor(env, kt(getType(leader.typeId).vappKt)), brake = landingBrake(env, leader), exit = pickExit(env.idx, 250, touchdown, brake) ?? env.idx.exitsByDistance.at(-1)!;
  const braking = Math.max(0, touchdown ** 2 - kt(30) ** 2) / (2 * brake); return Math.max(0, touchdown - kt(30)) / brake + Math.max(0, exit.atM - 250 - braking) / kt(24) + 12;
}
/** A little air after that until the next touchdown */
const LANDING_AIR_SEC = 48;

/** Whoever is further along goes first: nobody on the circuit makes way for somebody who has yet to join, and nobody overtakes on downwind. */
const rank = (ac: Aircraft): number => ac.phase !== "arrival" ? 3 : { base: 2, downwind: 1, joining: 0 }[circuitLeg(ac) ?? "joining"];

/** Pilots line up in the order in which they would arrive. Result: seconds this one is too early and behind whom, given the traffic it knows. */
function tooEarly(ac: Aircraft, env: SimEnv, aware: (other: Aircraft) => boolean): { early: number; after: Aircraft | null } {
  const own = landingETA(env, ac); let free = 0, after: Aircraft | null = null;
  const others = env.aircraftList().filter((other) => other.id !== ac.id && ["arrival", "approach", "landing"].includes(other.phase) && !other.pilot?.diverting && aware(other)).map((other) => ({ other, at: landingETA(env, other), rank: rank(other) }));
  for (const other of others.filter((item) => item.rank > rank(ac) || item.rank === rank(ac) && (item.rank === 1 ? alongRunway(env.idx, item.other.pos) < alongRunway(env.idx, ac.pos) : item.at <= own)).sort((x, y) => x.at - y.at)) { free = Math.max(free, other.at) + rolloutSec(env, other.other) + LANDING_AIR_SEC; after = other.other; }
  return { early: free - own, after };
}

/** A full circle outside the circuit or before final, never on the way round after a go-around, the usual way to make room under visual rules. The planned route continues afterwards. */
function orbit(ac: Aircraft, env: SimEnv): void {
  const side = ac.id.length % 2 ? 90 : -90, radius = Math.max(450, ac.gs * 10), toCenter = fromBearing(ac.hdg + side, radius), center = { x: ac.pos.x + toCenter.x, y: ac.pos.y + toCenter.y };
  const circle = Array.from({ length: 16 }, (_, i) => { const p = fromBearing(ac.hdg - side + Math.sign(side) * (i + 1) * 22.5, radius); return { x: center.x + p.x, y: center.y + p.y }; });
  // Still inside the previous circle: what follows is the route after it, not the rest of the circle.
  const { route } = ac, rest = !route ? [] : route.loop && route.minS < route.loop.untilS ? route.loop.rest : route.ahead(50);
  ac.route = makeLoopRoute([ac.pos, ...circle], rest, radius);
  ac.pilot!.orbitUntil = env.time + 2 * Math.PI * radius / Math.max(20, ac.gs);
}

/** Joining, downwind and base. Room is made by turning base later, or by a circle before joining if that is not enough. */
function flyCircuit(ac: Aircraft, env: SimEnv, aware: (other: Aircraft) => boolean): void {
  const { idx } = env, pilot = ac.pilot!, leg = circuitLeg(ac), type = getType(ac.typeId), rwy = idx.runway.id;
  if (env.time < pilot.orbitUntil) return;
  const { early, after } = tooEarly(ac, env, aware), along = alongRunway(idx, ac.pos);
  ac.targetGs = leg === "joining" ? kt(type.light!.cruiseKt) : early > 8 ? kt(type.vappKt * 1.1) : circuitSpeed(ac.typeId);
  if (leg === "joining") {
    // The turn for the downwind leg is not the place for a circle.
    const toJoin = ac.route!.remaining(ac.pos) - (BASE_M + 3400);
    if (!ac.missedApproachNotified && early > 100 && toJoin > 3000 && toJoin < 9000) orbit(ac, env);
    return;
  }
  if (leg === "downwind") {
    if (!pilot.downwindCalled) { pilot.downwindCalled = true; say(env, ac, R.radio.selfDownwind(rwy)); }
    if (along > 300 || along < 700 - pilot.baseM!) return;
    // One more metre of downwind is also one more metre of final.
    const base = Math.min(MAX_BASE_M, Math.max(BASE_M, pilot.baseM! + early * kt(type.vappKt * 1.15) / 2));
    if (Math.abs(base - pilot.baseM!) < 60) return;
    pilot.baseM = base; ac.route = extended(idx, ac.pos, base);
    if (base > BASE_M + 400 && after && pilot.extendingFor !== after.id) { pilot.extendingFor = after.id; say(env, ac, R.radio.selfExtend(after.callsign)); }
    return;
  }
  if (Math.abs(angleDiff(ac.hdg, idx.runway.hdg)) < 50) executeCommand(env, ac, { kind: "approach", runwayId: rwy });
}

/** Speed and spacing of an arrival nobody in the game is guiding. */
function flyApproach(ac: Aircraft, env: SimEnv, aware: (other: Aircraft) => boolean): void {
  const { idx } = env, distance = distanceToThreshold(idx, ac.pos), along = alongRunway(idx, ac.pos);
  const leader = env.aircraftList().filter((other) => other.id !== ac.id && other.phase === "approach" && distanceToThreshold(idx, other.pos) < distance && aware(other))
    .sort((a, b) => distanceToThreshold(idx, b.pos) - distanceToThreshold(idx, a.pos))[0];
  const gap = leader ? distance - distanceToThreshold(idx, leader.pos) : Infinity, type = getType(ac.typeId);
  // The way has ended too close to the field, for example after waiting for the weather: no room to land straight ahead, so once round the circuit.
  if (type.light && ac.pilot && !ac.pilot.diverting && ac.phase === "arrival" && !ac.route && env.time >= ac.pilot.orbitUntil && along > -2300 && joinCircuit(ac, env)) return;
  if (type.light && ac.pilot?.baseM && ac.phase === "arrival") { flyCircuit(ac, env, aware); return; }
  if (type.light) {
    // With a tower, the way round after a go-around ends in the same descent as any circuit.
    if (!ac.pilot && ac.missedApproachNotified && ac.phase === "arrival" && ac.route && idx.runway.circuit) ac.clearedAltM = Math.min(ft(idx.runway.circuit.altFt), idx.def.elevationM + descentM(ac.route.remaining(ac.pos) + distanceToThreshold(idx, ac.route.points.at(-1)!)));
    // Small aircraft join a short final. Being early, they slow down first and fly a circle if that is not enough.
    const early = ac.pilot && env.time >= ac.pilot.orbitUntil ? tooEarly(ac, env, aware).early : 0;
    // With a tower, coming round again after a go-around: as slow as on any circuit, otherwise the turn onto final gets too wide.
    ac.targetGs = !ac.pilot && ac.missedApproachNotified ? circuitSpeed(ac.typeId) : kt(gap < 3200 || early > 10 ? type.vappKt : type.light.cruiseKt);
    if (ac.phase === "approach" && gap < 700 && ac.pilot) {
      // Too close to the one in front: a circle while there is room, a go-around on short final.
      if (distance > 3000) { ac.phase = "arrival"; ac.approach = null; ac.landCleared = false; ac.clearedAltM = ac.altM; ac.pilot.baseM = null; orbit(ac, env); } else executeCommand(env, ac, { kind: "goAround" });
      return;
    }
    if (ac.pilot && ac.phase === "arrival" && (env.time < ac.pilot.orbitUntil || early > 20 + Math.max(0, distance - 2200) * (1 / kt(type.vappKt) - 1 / kt(type.light.cruiseKt)) && distance > 4500 && distance < 9500)) { if (env.time >= ac.pilot.orbitUntil) orbit(ac, env); return; }
    if (ac.phase === "arrival" && distance < 7000 && along < -2500 && Math.abs(angleDiff(ac.hdg, idx.runway.hdg)) < 65) executeCommand(env, ac, { kind: "approach", runwayId: idx.runway.id });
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
  const hold = ac.phase === "arrival" ? fogStack(env, ac) : null; if (hold) { if (hold !== "wait") executeCommand(env, ac, hold); return; }
  flyApproach(ac, env, () => true);
  if (ac.phase === "approach" && ac.approach?.established && distanceToThreshold(env.idx, ac.pos) < 15_000) {
    ac.controller = "TWR"; env.say("TWR", ac.callsign, R.radio.established(env.idx.runway.id));
  }
}

const say = (env: SimEnv, ac: Aircraft, text: string) => env.say("INFO", ac.callsign, text);

/** Calls the station once and waits for the answer, but not forever. True as soon as the pilot continues. */
function asked(ac: Aircraft, env: SimEnv, text: string): boolean {
  const pilot = ac.pilot!;
  if (pilot.informed) return true;
  // Nobody is there to answer, so pilots follow the rules on their own and nothing counts as missed.
  if (isUnattended(env.idx.def, env.clockMin) && !ac.pendingClearance) { pilot.requestedAt ??= env.time; pilot.informed = true; if (pilot.question === "circuits" && !pilot.allowed) pilot.circuitsLeft = 0; return true; }
  if (pilot.requestedAt === null) { pilot.requestedAt = env.time; say(env, ac, text); return false; }
  if (ac.pendingClearance || env.time - pilot.requestedAt < ANSWER_SEC) return false;
  if (!pilot.missed) { pilot.missed = true; env.countRequest(ac, false); }
  return true;
}

/** Another arrival or departure this pilot takes into account. */
export function awareOf(ac: Aircraft, other: Aircraft, visibilityM: number): boolean {
  return ac.pilot!.known.includes(other.id) || Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y) < spottingM(getType(other.typeId).light ? SIGHT_LIGHT_M : SIGHT_M, visibilityM);
}

function runwayClear(ac: Aircraft, env: SimEnv): boolean {
  return !env.operations?.blockReason(env, ac) && !runwayTraffic(env).some((other) => other.id !== ac.id);
}

/** Nobody is about to taxi past the spot this aircraft is pulled out to. */
function laneClear(ac: Aircraft, env: SimEnv): boolean {
  const { idx } = env, stand = idx.stands.get(ac.standId ?? ""), apron = apronOf(idx, stand?.node), spot = idx.nodes.get(apron ?? "")?.pos;
  return !spot || !env.aircraftList().some((other) => other.id !== ac.id && ["pushback", "taxi_ready", "taxi_out", "taxi_in"].includes(other.phase) && Math.hypot(other.pos.x - spot.x, other.pos.y - spot.y) < 70);
}

/** See and avoid: whoever arrived later passes above, and nobody overtakes on departure. */
function keepClear(ac: Aircraft, env: SimEnv): void {
  const { light } = getType(ac.typeId); if (!light || ac.phase !== "arrival" && ac.phase !== "departure") return;
  const near = env.aircraftList().filter((other) => other.id !== ac.id && ["arrival", "approach", "departure"].includes(other.phase) && Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y) < 1500);
  // The order never changes on the way, otherwise two aircraft side by side would swap heights all the time.
  const senior = (other: Aircraft) => other.spawnedAt < ac.spawnedAt || other.spawnedAt === ac.spawnedAt && other.id < ac.id;
  const leg = circuitLeg(ac), elevation = env.idx.def.elevationM, pattern = ft(env.idx.runway.circuit?.altFt ?? 1200);
  const usual = lightAltM(env.idx.def, ac.phase === "departure" ? 2100 : 1500);
  // Several can meet out there, for example when the fog lifts and all of them stop circling. Everybody takes the lowest height no earlier one is at or heading for.
  let free = usual;
  for (const taken of near.filter(senior).flatMap((other) => [other.altM, other.clearedAltM ?? other.altM]).sort((a, b) => a - b)) if (Math.abs(taken - free) < 110) free = taken + 130;
  if (leg === "base" || leg === "downwind") {
    // Everybody flies at the same height here, one behind the other, and descends towards the glide path.
    // Side by side, the later one stays a little higher until there is room.
    const track = trackToThreshold(env.idx, ac), beside = leg === "downwind" ? near.filter((other) => other.kind === "arr" && other.phase === "arrival" && senior(other) && Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y) < 1000) : [];
    ac.clearedAltM = Math.max(Math.min(pattern, elevation + descentM(track)), ...beside.map((other) => other.altM + 100));
    return;
  }
  ac.clearedAltM = free;
  if (ac.phase === "departure") stayBehind(ac, env, near);
}
/** Nobody overtakes on departure. */
function stayBehind(ac: Aircraft, env: SimEnv, near = env.aircraftList().filter((other) => other.id !== ac.id && Math.hypot(ac.pos.x - other.pos.x, ac.pos.y - other.pos.y) < 1500)): void {
  const light = getType(ac.typeId).light!, ahead = near.filter((other) => other.phase === "departure" && Math.abs(angleDiff(bearing(ac.pos, other.pos), ac.hdg)) < 60);
  ac.targetGs = Math.min(kt(light.cruiseKt), ...ahead.map((other) => Math.min(other.targetGs, climbLimit(other, env))));
}

function fly(ac: Aircraft, env: SimEnv): void {
  keepClear(ac, env);
  const pilot = ac.pilot!, rwy = env.idx.runway.id;
  if (env.time < pilot.waitUntil) return;
  const wait = (seconds: number) => { pilot.waitUntil = env.time + seconds; };
  switch (ac.phase) {
    case "parked":
      // First everybody gets in, then the pilot calls.
      if (ac.turnaround) return;
      if (ac.kind !== "dep" || !asked(ac, env, R.radio.requestTaxi(ac.standId)) || getType(ac.typeId).light && !laneClear(ac, env)) return;
      // Whoever knows how bad it is waits on the apron. The others find out at the holding point.
      ac.blockedBy = pilot.informed && tooFoggy(ac, env) ? T.ground.sight : null; if (ac.blockedBy) return;
      if (executeCommand(env, ac, { kind: "pushback", hdg: pushbackNose(env, ac.standId) }).ok) wait(4);
      return;
    case "taxi_ready":
      if (executeCommand(env, ac, { kind: "taxi", route: "main" }).ok) { say(env, ac, ac.kind === "dep" ? R.radio.selfTaxiOut(rwy) : R.radio.selfTaxiIn(ac.standId)); wait(4); }
      return;
    case "hold_short": {
      // The yellow light means a cable may be in the air.
      ac.blockedBy = env.gliders?.lightOn ? T.ground.warningLight : env.visitors?.airClosed ? T.ground.jumpers : tooFoggy(ac, env) ? T.ground.sight : rollProblem(env, ac) ?? null; if (ac.blockedBy) return;
      // A glider about to land on the strip next to the runway cannot go around.
      const glider = env.gliders?.landing(env); if (glider) { ac.blockedBy = T.ground.waitClear(glider.callsign); return; }
      if (!runwayClear(ac, env) || wakeRemaining(env, ac) > 0) return;
      // Under visual rules a pilot needs the runway to himself, not the radar spacing a controller would keep.
      const inTheWay = departureWindowEstimates(env, ac).filter((window) => window.arrivalInSec < window.preparationSec + window.releaseSec + VISUAL_BUFFER_SEC)
        .map((window) => env.aircraftList().find((other) => other.id === window.aircraftId)!);
      if (inTheWay.some((other) => awareOf(ac, other, env.visibilityM)) || !executeCommand(env, ac, { kind: "takeoff" }).ok) return;
      say(env, ac, R.radio.selfTakeoff(rwy));
      if (inTheWay.length) env.countRequest(ac, false, T.event.unaware(inTheWay[0]!.callsign));
      return;
    }
    case "arrival": case "approach": {
      if (pilot.diverting) { if (!ac.route || ac.route.remaining(ac.pos) < 400) env.finish(ac); return; }
      const km = Math.round(distanceToThreshold(env.idx, ac.pos) / 1000);
      if (pilot.requestedAt === null) judge(ac, env);
      const alone = !pilot.informed && !ac.pendingClearance && isUnattended(env.idx.def, env.clockMin);
      asked(ac, env, pilot.question === "weather" ? R.radio.requestWeather(km) : pilot.question === "landing" ? R.radio.requestPermission(km) : pilot.question === "circuits" ? R.radio.requestCircuits(km, pilot.circuitsLeft) : R.radio.requestLanding(km));
      // Without an answer pilots play it safe: no permission, no landing, and no training.
      if (pilot.missed && pilot.question && !pilot.informed) { pilot.informed = true; if (pilot.question === "circuits") pilot.circuitsLeft = 0; else if (!pilot.allowed) { divert(ac, env); return; } }
      if (alone && pilot.informed && pilot.question === "landing" && !pilot.allowed) { divert(ac, env); return; }
      if (waitForWeather(ac, env)) return;
      if (ac.pendingClearance?.command.kind !== "traffic") flyApproach(ac, env, (other) => awareOf(ac, other, env.visibilityM));
      if (ac.phase !== "approach") return;
      const distance = -alongRunway(env.idx, ac.pos);
      if (distance < (getType(ac.typeId).light ? 3500 : 7000) && !pilot.finalCalled) { pilot.finalCalled = true; say(env, ac, R.radio.selfFinal(rwy)); }
      if (distance > 2500) return;
      ac.landCleared = runwayClear(ac, env);
      if (!ac.landCleared && distance < 500) { say(env, ac, R.radio.rbGoAround); executeCommand(env, ac, { kind: "goAround" }); pilot.finalCalled = false; }
      return;
    }
  }
}

const tooFoggy = (ac: Aircraft, env: SimEnv): boolean => env.visibilityM < landingMinimumM(ac.typeId);

/** Circles outside until the visibility is good enough. Whoever is already on the circuit has the runway in sight and lands. */
function waitForWeather(ac: Aircraft, env: SimEnv): boolean {
  const pilot = ac.pilot!, leg = circuitLeg(ac); if (ac.phase !== "arrival" || leg === "downwind" || leg === "base" || ac.missedApproachNotified) return false;
  if (!tooFoggy(ac, env)) { pilot.weatherSince = null; return false; }
  const left = leg === "joining" ? ac.route!.remaining(ac.pos) - (BASE_M + 3400) : distanceToThreshold(env.idx, ac.pos) - 4000;
  if (left < 1500) return false;
  pilot.weatherSince ??= env.time;
  // Everybody waits at a height of his own, the first one lowest.
  const first = (other: Aircraft) => other.spawnedAt < ac.spawnedAt || other.spawnedAt === ac.spawnedAt && other.id < ac.id;
  ac.clearedAltM = lightAltM(env.idx.def, 1500) + 150 * env.aircraftList().filter((other) => other.id !== ac.id && other.phase === "arrival" && other.pilot?.weatherSince != null && !other.pilot.diverting && first(other)).length;
  if (!worthWaiting(env.level, env.time, landingMinimumM(ac.typeId)) && env.time - pilot.weatherSince > 60) { say(env, ac, R.radio.selfDivert); divert(ac, env); return true; }
  if (left > 5000 || env.time < pilot.orbitUntil) return env.time < pilot.orbitUntil;
  ac.targetGs = kt(getType(ac.typeId).light?.cruiseKt ?? 200); orbit(ac, env); return true;
}

/** What the player will have to decide. The rules at the moment of the call count, not those at touchdown. */
function judge(ac: Aircraft, env: SimEnv): void {
  const pilot = ac.pilot!, airport = env.idx.def, clock = env.clockMin;
  if (landingNeedsRuling(airport, clock)) { pilot.question = "landing"; pilot.allowed = mayLand(airport, clock, !!env.level.ppr?.includes(ac.callsign)); pilot.circuitsLeft = 0; }
  else if (tooFoggy(ac, env)) { pilot.question = "weather"; pilot.allowed = worthWaiting(env.level, env.time, landingMinimumM(ac.typeId)); pilot.circuitsLeft = 0; }
  else if (pilot.circuitsLeft) { pilot.question = "circuits"; pilot.allowed = mayTrain(airport, clock, { quiet: pilot.quiet, massKg: getType(ac.typeId).light?.massKg ?? Infinity }); }
}

export function stepStations(env: SimEnv): void {
  const { radio } = env.idx;
  // Pilots at an airfield judge for themselves, so the player's protection setting must not stop them.
  const setting = env.safetyMode;
  if (radio.service === "info") env.safetyMode = "consequence";
  try {
    for (const ac of env.aircraftList()) if (radio.service === "info") { if (ac.pilot) fly(ac, env); } else { if (ac.phase === "departure" && getType(ac.typeId).light) stayBehind(ac, env); if (radio.externalApproach) externalApproach(ac, env); }
  } finally { env.safetyMode = setting; }
}
