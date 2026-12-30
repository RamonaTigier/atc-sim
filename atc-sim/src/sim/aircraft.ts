import { getType } from "../data/aircraft-types";
import { alongRunway, bearingToThreshold, departureFixes, glideAltM, lateralOffset, lightAltM, pickExit, routeFrom, standFits } from "./airport";
import type { SimEnv } from "./env";
import { BASE_M, goAroundPoints, joiningPoints, joinsCircuit } from "./circuit";
import { makeRoute } from "./route";
import { apronOf, advanceGround, clearOfRunway, turnInM, releaseGround, taxiRoute } from "./ground";
import { LIFT_OFF_SEC, brakeFor, landingBrake, runwayCollisionAhead, runwayErrorReason, sightRules, takeoffAccel } from "./runway";
import { drawLoad, drawTurnaround, PLANNED_OFF_SEC } from "./load";
import { ceilingM } from "./rules";
import { landingMinimumM, VFR_M } from "./sky";
import type { Aircraft, AircraftTypeDef, Phase } from "./types";
import { DEG, RAD, angleDiff, clamp, ft, kt, norm360 } from "./units";
import { bearing, dist, fromBearing, type Vec2 } from "./vec";
import { R, T } from "../i18n";

const BANK_DEG = 25;
const AIR_MAX_TURN = 3.5;
const GROUND_MAX_TURN = 16;

const GROUND_PHASES = new Set<Phase>(["parked", "pushback", "taxi_ready", "taxi_out", "hold_short", "lineup", "takeoff", "landing", "taxi_in"]);

export const isGroundPhase = (ac: Aircraft): boolean => GROUND_PHASES.has(ac.phase);

export function isAirborne(ac: Aircraft): boolean {
  return ac.phase === "arrival" || ac.phase === "approach" || ac.phase === "departure";
}

function maxTurnRate(ac: Aircraft): number {
  if (isGroundPhase(ac)) return GROUND_MAX_TURN;
  return clamp((9.81 * Math.tan(BANK_DEG * DEG)) / Math.max(ac.gs, 25) * RAD, 0.6, AIR_MAX_TURN);
}

function turnTo(ac: Aircraft, desiredHdg: number, dt: number): void {
  const rate = maxTurnRate(ac) * dt;
  ac.hdg = norm360(ac.hdg + clamp(angleDiff(desiredHdg, ac.hdg), -rate, rate));
}

function speedTo(ac: Aircraft, targetMps: number, dt: number, env: SimEnv): void {
  const t = getType(ac.typeId);
  targetMps = Math.max(0, targetMps + windComponent(ac, env));
  if (ac.gs < targetMps) ac.gs = Math.min(targetMps, ac.gs + kt(t.accelKt) * dt);
  else ac.gs = Math.max(targetMps, ac.gs - kt(t.decelKt * 1.8) * dt);
}

function verticalTo(ac: Aircraft, targetAltM: number, dt: number, gentle = false): void {
  const t = getType(ac.typeId);
  const diff = targetAltM - ac.altM;
  // A wider margin would let the descent stop and start again several times a second, and the nose with it.
  if (Math.abs(diff) < 0.01) {
    ac.vs = 0;
    return;
  }
  const base = diff > 0 ? ft(t.climbFpm) / 60 : -ft(t.descentFpm) / 60;
  // Gently: the last metres before a height take longer, like a pilot easing the nose up.
  const lifting = ac.phase === "departure" && diff > 0 ? Math.max(0, ac.vs) + base / LIFT_OFF_SEC * dt : Infinity;
  const rate = Math.min(Math.abs(base) * (ac.expedite ? 1.3 : 1), gentle ? Math.max(.3, Math.abs(diff) * .8) : Infinity, lifting);
  const step = Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
  ac.altM += step;
  ac.vs = step / dt;
}

function windComponent(ac: Aircraft, env: SimEnv): number {
  return kt(env.windKt) * Math.cos((env.windDirDeg + 180 - ac.hdg) * DEG);
}

/** What the pilot reads off the airspeed indicator, close to the ground */
export const airspeed = (ac: Aircraft, env: SimEnv): number => Math.max(0, ac.gs - windComponent(ac, env));
/** Up to here the climb is as steep as possible, and up to there it goes on at the best rate */
const STEEP_UP_TO_M = ft(50), CLIMB_OUT_TO_M = ft(1000);
/** Small aircraft climb slowly: first over the obstacles, then at the best rate. They only speed up once they are high enough. */
export function climbLimit(ac: Aircraft, env: SimEnv): number {
  const { light } = getType(ac.typeId), height = ac.altM - env.idx.def.elevationM; if (!light || (ac.clearedAltM ?? Infinity) - ac.altM < 15 || height > CLIMB_OUT_TO_M) return Infinity;
  return kt(height < STEEP_UP_TO_M ? light.vxKt : light.vyKt);
}

function integrate(ac: Aircraft, env: SimEnv, dt: number): void {
  const ground = isGroundPhase(ac);
  const v = ac.gs;
  const d = fromBearing(ac.hdg, v * dt);
  ac.pos = { x: ac.pos.x + d.x, y: ac.pos.y + d.y };
  if (ground) ac.altM = env.idx.def.elevationM;
}

function followRoute(ac: Aircraft, lookaheadM: number, dt: number) {
  if (!ac.route) return null;
  const r = ac.route.follow(ac.pos, getType(ac.typeId).light ? lookaheadM * .3 : lookaheadM);
  const desired = bearing(ac.pos, r.target);
  if (dist(ac.pos, r.target) > 2) turnTo(ac, desired, dt);
  return r;
}

/** Ground: stop when the aircraft ahead is too close (first line of defence against ground conflicts) */
function touchdown(ac: Aircraft, env: SimEnv): void {
  ac.altM = env.idx.def.elevationM;
  ac.vs = 0;
  ac.phase = "landing";
  ac.touchdownAt = env.time;
  ac.approach = null;
  ac.pendingHandoff = null;
  const { pilot } = ac;
  // While the yellow light flashes or parachutists fall nobody may lift off again, so training ends here.
  if (pilot?.circuitsLeft && (env.gliders?.lightOn || env.visitors?.airClosed || env.visibilityM < VFR_M)) { pilot.circuitsLeft = 0; env.say("INFO", ac.callsign, R.radio.selfFullStop); }
  if (pilot?.circuitsLeft) { pilot.touchAndGo = true; env.say("INFO", ac.callsign, R.radio.selfTouchAndGo(env.idx.runway.id)); return; }
  env.countLanding(ac);
}

/** Straight ahead and round the circuit again, after a go-around or a touch-and-go, or if the way ended too close to the field */
export function joinCircuit(ac: Aircraft, env: SimEnv): boolean {
  const { circuit } = env.idx.runway, { light } = getType(ac.typeId); if (!circuit || !light) return false;
  ac.pendingHandoff = ac.approach = null; ac.landCleared = ac.lineupCleared = ac.expedite = ac.airHolding = false;
  const along = alongRunway(env.idx, ac.pos), slowerAhead = env.aircraftList().some((other) => {
    if (other.id === ac.id || isGroundPhase(other)) return false;
    const ahead = alongRunway(env.idx, other.pos) - along; return ahead > -50 && ahead < 1500 && Math.abs(lateralOffset(env.idx, other.pos)) < 200;
  });
  ac.phase = "arrival"; ac.route = makeRoute([ac.pos, ...goAroundPoints(env.idx, ac.pos, slowerAhead)]);
  // Started on final, the way round ends where it began. Only the next stretch counts, otherwise the whole circuit would be skipped.
  ac.route.windowM = 3000;
  if (ac.pilot) Object.assign(ac.pilot, { baseM: BASE_M, extendingFor: null, downwindCalled: false, orbitUntil: 0 });
  ac.clearedHdg = null; ac.clearedAltM = ft(circuit.altFt); ac.targetGs = kt(light.cruiseKt); ac.missedApproachNotified = true; ac.controller = "APP";
  return true;
}

/** Turned away: back the way it came, then gone */
export function divert(ac: Aircraft, env: SimEnv): void {
  const out = fromBearing(bearing({ x: 0, y: 0 }, ac.pos), 9000);
  if (ac.pilot) Object.assign(ac.pilot, { diverting: true, baseM: null, circuitsLeft: 0 });
  ac.phase = "arrival"; ac.approach = null; ac.landCleared = false; ac.route = makeRoute([ac.pos, { x: ac.pos.x + out.x, y: ac.pos.y + out.y }]);
  env.countDiverted(ac);
}

/** Touch-and-go: brakes briefly, accelerates and lifts off again. Falls back to a full stop if the runway gets short. */
function rollThrough(ac: Aircraft, env: SimEnv, dt: number): boolean {
  const pilot = ac.pilot!, { idx } = env, along = alongRunway(idx, ac.pos), rotate = kt(getType(ac.typeId).rotationKt) + windComponent(ac, env), accelerateM = Math.max(0, rotate ** 2 - ac.gs ** 2) / (2 * takeoffAccel(env, ac)) + 100;
  if (along > idx.runway.lengthM - (idx.runway.displacedM ?? 0) - accelerateM || runwayCollisionAhead(env, ac)) { pilot.touchAndGo = false; pilot.circuitsLeft = 0; env.countLanding(ac); return false; }
  ac.gs = Math.max(kt(25), ac.gs + (env.time - (ac.touchdownAt ?? env.time) < 3 ? -1.6 : takeoffAccel(env, ac)) * dt); turnTo(ac, idx.runway.hdg, dt); ac.altM = idx.def.elevationM;
  const lateral = lateralOffset(idx, ac.pos) * Math.exp(-dt / 2), next = along + ac.gs * dt;
  ac.pos = { x: idx.runway.threshold.x + idx.dir.x * next + idx.normal.x * lateral, y: idx.runway.threshold.y + idx.dir.y * next + idx.normal.y * lateral };
  if (ac.gs < rotate || env.time - (ac.touchdownAt ?? env.time) < 3) return true;
  env.vacateRunway(ac); pilot.touchAndGo = pilot.finalCalled = false; pilot.circuitsLeft -= 1; ac.touchdownAt = null; joinCircuit(ac, env); env.countTouchAndGo(ac);
  return true;
}

export function goAround(ac: Aircraft, env: SimEnv): void {
  env.countGoAround(ac);
  ac.pendingHandoff = null;
  ac.approach = null;
  ac.landCleared = false;
  ac.lineupCleared = false;
  ac.phase = "arrival";
  const { threshold } = env.idx.runway;
  const { dir, normal } = env.idx;
  const point = (along: number, side: number) => ({ x: threshold.x + dir.x * along + normal.x * side, y: threshold.y + dir.y * along + normal.y * side });
  if (joinCircuit(ac, env)) { env.notify(T.event.goingAround(ac.callsign), "warn"); return; }
  ac.route = makeRoute([ac.pos, point(6000, 0), point(6000, 9000), point(-18000, 9000), point(-18000, 2000), point(-14000, 0)]);
  ac.clearedHdg = null;
  // Two in a row fly the same way round, so each gets a height of its own.
  const taken = env.aircraftList().filter((other) => other.id !== ac.id && other.phase === "arrival" && dist(other.pos, ac.pos) < 15_000).map((other) => other.clearedAltM ?? other.altM);
  ac.clearedAltM = ft([3000, 4000, 5000, 6000].find((altFt) => taken.every((altM) => Math.abs(altM - ft(altFt)) >= ft(900))) ?? 3000);
  ac.expedite = false;
  ac.targetGs = kt(getType(ac.typeId).light?.cruiseKt ?? 220);
  ac.missedApproachNotified = true;
  ac.controller = "APP";
  ac.airHolding = false;
  env.notify(T.event.goingAround(ac.callsign), "warn");
}

export function stepAircraft(ac: Aircraft, env: SimEnv): void {
  const dt = env.dt;
  const idx = env.idx;
  const elev = idx.def.elevationM;

  switch (ac.phase) {
    case "parked": {
      ac.gs = 0;
      if (ac.turnaround && env.time >= ac.turnaround.endsAt) ac.turnaround = null;
      if (ac.removeAt !== null && env.time >= ac.removeAt) env.finish(ac);
      return;
    }

    case "pushback": {
      const finished = advanceGround(ac, env, 3);
      if (finished) {
        // Small aircraft stop a little past the node on the taxiway and roll back over it.
        if (idx.nodes.get(ac.groundNodeId ?? "")?.kind === "stand") ac.groundNodeId = apronOf(idx, ac.groundNodeId) ?? ac.groundNodeId;
        ac.phase = env.mode === "standard" ? "taxi_ready" : "taxi_out";
        ac.clearedHdg = null;
        if (env.mode === "standard") { ac.route = null; if (!ac.pilot) env.say("GND", ac.callsign, R.radio.pushbackDone); }
        else ac.route = taxiRoute(env, ac, { kind: "taxi", route: "main" });
      }
      return;
    }

    case "taxi_ready": {
      ac.gs = 0; ac.vs = 0; ac.altM = elev;
      if (ac.kind === "arr" && !ac.standId) ac.standId = env.assignStand(ac);
      return;
    }

    case "taxi_out": {
      if (advanceGround(ac, env, 15)) {
        ac.phase = "hold_short"; ac.groundNodeId = idx.holdingNode;
        ac.gs = 0;
        ac.route = null;
        env.say("TWR", ac.callsign, R.radio.holdingShort);
      }
      return;
    }

    case "hold_short": {
      ac.gs = 0;
      ac.vs = 0;
      ac.altM = elev;
      return;
    }

    case "lineup": {
      if (!ac.route) { ac.gs = 0; ac.altM = elev; if (ac.takeoffPending) ac.phase = "takeoff"; return; }
      if (advanceGround(ac, env, 8)) {
        ac.gs = 0;
        ac.route = null;
        turnTo(ac, idx.runway.hdg, dt);
        ac.altM = elev;
        if (ac.takeoffPending) ac.phase = "takeoff";
      }
      return;
    }

    case "takeoff": {
      const t = getType(ac.typeId);
      const obstacle = runwayCollisionAhead(env, ac);
      if (obstacle && env.safetyMode !== "consequence") {
        ac.gs = Math.max(0, ac.gs - 4.5 * dt);
        integrate(ac, env, dt);
        if (!ac.blockedBy) env.addViolation(ac, T.event.rejectedTakeoff(obstacle.callsign), 15);
        ac.blockedBy = T.ground.waitClear(obstacle.callsign);
        if (ac.gs === 0) { ac.phase = "lineup"; ac.takeoffPending = false; ac.route = null; }
        return;
      }
      ac.blockedBy = null;
      const rotationGroundSpeed = kt(t.rotationKt) + windComponent(ac, env);
      ac.gs = Math.min(rotationGroundSpeed, ac.gs + takeoffAccel(env, ac) * dt);
      ac.hdg = idx.runway.hdg;
      ac.altM = elev;
      integrate(ac, env, dt);
      if (ac.gs >= rotationGroundSpeed - 0.01) {
        ac.phase = "departure";
        env.countTakeoff(ac);
        startDepartureRoute(ac, env);
      }
      return;
    }

    case "departure": {
      if (ac.clearedHdg !== null) turnTo(ac, ac.clearedHdg, dt);
      else followRoute(ac, 1800, dt);
      speedTo(ac, Math.min(ac.targetGs, climbLimit(ac, env)), dt, env);
      verticalTo(ac, Math.min(ac.clearedAltM ?? ft(5000), getType(ac.typeId).light ? ceilingM(idx.def, ac.pos) : Infinity), dt);
      integrate(ac, env, dt);
      if (env.runwayOccupantId === ac.id && (ac.altM - elev > 100 || alongRunway(idx, ac.pos) < -1200)) {
        env.vacateRunway(ac);
      }
      if ((ac.route && ac.route.minS >= ac.route.total - 1) || dist(ac.pos, idx.runway.threshold) > 42000) {
        if (ac.altM - elev > ft(1500)) {
          if (env.mode === "standard" && ac.controller !== "DEP" && ac.pendingHandoff?.controller !== "DEP" && !(ac.pendingClearance?.command.kind === "handoff" && ac.pendingClearance.command.controller === "DEP")) env.addViolation(ac, T.event.noHandoff, 8);
          env.finish(ac);
        }
      }
      return;
    }

    case "arrival": {
      const r = followRoute(ac, 2200, dt);
      verticalTo(ac, Math.min(ac.clearedAltM ?? ac.altM, getType(ac.typeId).light ? ceilingM(idx.def, ac.pos) : Infinity), dt, true);
      speedTo(ac, Math.min(ac.targetGs, climbLimit(ac, env)), dt, env);
      integrate(ac, env, dt);
      if (r && r.finished) {
        if (ac.airHolding && ac.route) { ac.route = makeRoute(ac.route.points.map((p) => ({ ...p }))); return; }
        ac.route = null;
        if (ac.clearedHdg === null) ac.clearedHdg = bearingToThreshold(idx, ac.pos);
      }
      if (ac.route === null && ac.clearedHdg !== null) turnTo(ac, ac.clearedHdg, dt);
      // Visual traffic may pass the field on its way to the circuit.
      if (alongRunway(idx, ac.pos) > 1500 && !ac.missedApproachNotified && !(ac.pilot && ac.route)) {
        ac.missedApproachNotified = true;
        env.notify(T.event.missedApproach(ac.callsign, idx.def.arrival.iafFix), "warn");
        if (!ac.route) goAround(ac, env);
      }
      return;
    }

    case "approach": {
      const along = alongRunway(idx, ac.pos);
      const before = -along;
      if (before <= 0 && (!ac.landCleared || Math.abs(lateralOffset(idx, ac.pos)) > idx.runway.widthM / 2 || ac.altM > elev + 18 || Math.abs(angleDiff(ac.hdg, idx.runway.hdg)) > 10 || ac.gs - windComponent(ac, env) > kt(getType(ac.typeId).vappKt + 15))) { goAround(ac, env); return; }

      // In poor visibility the crew decides earlier: cleared to land and able to see the runway, or go around.
      const { decisionM } = sightRules(env);
      if (decisionM && before > 0 && before <= decisionM) {
        const crossing = before > decisionM - ac.gs * dt * 1.5, blind = crossing && env.visibilityM < landingMinimumM(ac.typeId);
        if (!ac.landCleared || blind) { env.say("TWR", ac.callsign, blind ? R.radio.noRunwayInSight : R.radio.noClearance); goAround(ac, env); return; }
      }

      // Past the threshold: touch down if cleared to land, otherwise go around
      if (before <= -250) {
        const stable = Math.abs(lateralOffset(idx, ac.pos)) <= idx.runway.widthM / 2 &&
          ac.altM <= elev + 15 && Math.abs(angleDiff(ac.hdg, idx.runway.hdg)) <= 10;
        if (stable && ac.landCleared && (env.safetyMode === "consequence" || !runwayErrorReason(env, ac))) {
          env.occupyRunway(ac);
          touchdown(ac, env);
        } else {
          goAround(ac, env);
        }
        return;
      }

      const aimDist = before - 250;
      const aim: Vec2 = {
        x: idx.runway.threshold.x - idx.dir.x * aimDist,
        y: idx.runway.threshold.y - idx.dir.y * aimDist,
      };
      turnTo(ac, bearing(ac.pos, aim), dt);
      const { light } = getType(ac.typeId), glide = Math.max(elev, glideAltM(idx, ac.pos));
      // Under visual rules nobody climbs to reach a glide path.
      verticalTo(ac, light ? Math.min(ac.altM, glide) : glide, dt);

      const speedKt = light ? before > 2200 ? light.cruiseKt : getType(ac.typeId).vappKt : before > 15000 ? 230 : before > 9000 ? 180 : before > 5000 ? 160 : getType(ac.typeId).vappKt;
      speedTo(ac, Math.max(kt(getType(ac.typeId).vappKt), Math.min(ac.targetGs, kt(speedKt))), dt, env);

      if (ac.approach && !ac.approach.established && Math.abs(lateralOffset(idx, ac.pos)) < 200 && Math.abs(angleDiff(ac.hdg, idx.runway.hdg)) < 10) {
        ac.approach.established = true;
      }
      integrate(ac, env, dt);

      return;
    }

    case "landing": {
      if (ac.pilot?.touchAndGo && rollThrough(ac, env, dt)) return;
      const obstacle = runwayCollisionAhead(env, ac);
      const emergency = obstacle && env.safetyMode !== "consequence";
      const sinceTouchdown = env.time - (ac.touchdownAt ?? env.time - 5);
      // Small aircraft are slow long before their exit and roll there at a brisk pace.
      const ahead = getType(ac.typeId).light ? idx.exitsByDistance.find((e) => e.atM > alongRunway(idx, ac.pos) + (ac.gs <= kt(12) ? 0 : 12)) : undefined;
      // Airliners do not crawl to an exit that is a kilometre away either. The invented airport has its exits where they are needed.
      const far = ahead || !idx.def.scenery ? null : ac.exitNodeId ? idx.exitsByDistance.find((e) => e.node === ac.exitNodeId) : pickExit(idx, alongRunway(idx, ac.pos), ac.gs, landingBrake(env, ac)), coastKt = far ? 50 : 30;
      const rolling = far ? Math.min(kt(coastKt), Math.sqrt(kt(10) ** 2 + 2 * .8 * Math.max(0, far.atM - turnInM(ac) - 25 - alongRunway(idx, ac.pos)))) : ahead ? Math.min(kt(30), Math.sqrt(kt(10) ** 2 + 2 * .9 * Math.max(0, ahead.atM - 20 - alongRunway(idx, ac.pos)))) : kt(10);
      const brake = ahead ? brakeFor(env, ac, ac.gs, ahead.atM - 20 - alongRunway(idx, ac.pos)) : landingBrake(env, ac);
      const deceleration = emergency ? 4.5 : .4 + (brake - .4) * clamp((sinceTouchdown - .8) / (ahead ? 1.5 : 3), 0, 1);
      ac.gs = Math.max(emergency ? 0 : rolling > ac.gs ? Math.min(ac.gs, kt(coastKt)) : rolling, ac.gs - deceleration * dt);
      turnTo(ac, idx.runway.hdg, dt);
      ac.altM = elev;
      if (emergency && !ac.blockedBy) env.addViolation(ac, T.event.emergencyBrake(obstacle.callsign), 15);
      ac.blockedBy = emergency ? T.ground.waitClear(obstacle.callsign) : null;
      // Landing roll: advance along the runway (projecting alone would never move the aircraft)
      const along = Math.max(0, alongRunway(idx, ac.pos)) + ac.gs * dt;
      const lateral = lateralOffset(idx, ac.pos) * Math.exp(-dt / 2);
      ac.pos = {
        x: idx.runway.threshold.x + idx.dir.x * along + idx.normal.x * lateral,
        y: idx.runway.threshold.y + idx.dir.y * along + idx.normal.y * lateral,
      };
      let exit = ac.exitNodeId
        ? idx.exitsByDistance.find((e) => e.node === ac.exitNodeId) ?? null
        : pickExit(idx, along, ac.gs, landingBrake(env, ac));
      if (exit && along > exit.atM + 5) { ac.exitNodeId = null; exit = pickExit(idx, along, ac.gs, landingBrake(env, ac)); env.say("TWR", ac.callsign, R.radio.missedExit); }
      if (exit && along >= exit.atM - turnInM(ac) && along <= exit.atM + 5 && ac.gs <= kt(12) && !emergency) {
        const clear = idx.def.edges.find((edge) => edge.a === exit.node && (!edge.runways || edge.runways.includes(idx.runway.id)));
        if (!clear) return;
                ac.phase = "taxi_in";
        ac.exitNodeId = exit.node;
        ac.route = clearOfRunway(env, ac, exit.node, clear.b);
        ac.groundGoal = "clear";
        ac.standId = ac.standId ?? env.assignStand(ac);
      }
      if (along > idx.runway.lengthM && ac.gs > 1) env.failShift?.(ac, T.event.overrun);
      return;
    }

    case "taxi_in": {
      // The exit node lies on the centreline; the runway is only released once the tail has left the surface.
      if (Math.abs(lateralOffset(idx, ac.pos)) > idx.runway.widthM / 2 + ac.lengthM) env.vacateRunway(ac);
      if (!ac.route) {
        ac.standId = ac.standId ?? env.assignStand(ac);
        const stand = idx.stands.get(ac.standId ?? "");
        if (stand && ac.exitNodeId) {
          const pts = routeFrom(idx, ac.pos, ac.groundNodeId ?? ac.exitNodeId, stand.node, "arr");
          if (pts) ac.route = makeRoute(pts);
        }
        if (!ac.route) { ac.gs = 0; return; }
      }
      if (advanceGround(ac, env, ac.groundGoal === "clear" ? 10 : 12)) {
        if (ac.groundGoal === "clear") {
          // It stops short of the taxiway, so that the turn onto it is part of the way to come.
          ac.groundNodeId = idx.def.edges.find((edge) => edge.a === ac.exitNodeId && (!edge.runways || edge.runways.includes(idx.runway.id)))?.b ?? ac.groundNodeId;
          ac.phase = "taxi_ready"; ac.route = null; ac.groundGoal = null;
          env.vacateRunway(ac);
          if (env.mode === "assisted") { ac.route = taxiRoute(env, ac, { kind: "taxi", route: "main" }); if (ac.route) { ac.phase = "taxi_in"; ac.groundGoal = "stand"; } }
          else if (ac.pilot) env.say("INFO", ac.callsign, R.radio.selfVacated(idx.runway.id));
          else env.say("TWR", ac.callsign, ac.controller === "GND" || env.idx.radio.same("TWR", "GND", { standId: ac.standId }) ? R.radio.vacatedTaxi : R.radio.vacatedContact);
          return;
        }
        const stand = idx.stands.get(ac.standId ?? "");
        if (stand) {
          ac.pos = { ...stand.pos };
          ac.hdg = stand.hdg;
        }
        ac.phase = "parked";
        ac.gs = 0;
        ac.route = null;
        const { offSec } = drawTurnaround(env.level, ac);
        ac.turnaround = { stage: "unloading", startedAt: env.time, endsAt: env.time + offSec }; ac.removeAt = env.time + Math.max(PLANNED_OFF_SEC, offSec);
        releaseGround(ac, env);
        env.countService(ac);
      }
      return;
    }

    case "done":
      return;
  }
}

function startDepartureRoute(ac: Aircraft, env: SimEnv): void {
  const pts: Vec2[] = [ac.pos];
  for (const name of departureFixes(env.idx, ac.typeId)) {
    const f = env.idx.fixes.get(name);
    if (f) pts.push(f.pos);
  }
  ac.route = makeRoute(pts);
  const { light } = getType(ac.typeId);
  ac.clearedAltM = ac.clearedAltM ?? ft(light ? 2100 : 5000);
  ac.targetGs = kt(light?.cruiseKt ?? 250);
}

export interface SpawnSpec {
  id: string;
  callsign: string;
  airline: string;
  typeId: string;
  kind: "arr" | "dep";
  standId: string | null;
  entryFix?: string;
  arrivalRoute?: string[];
  initialAltFt?: number;
  initialSpeedKt?: number;
  circuits?: number;
  quiet?: boolean;
}

function baseAircraft(env: SimEnv, spec: SpawnSpec, type: AircraftTypeDef): Aircraft {
  return {
    id: spec.id,
    callsign: spec.callsign,
    airline: spec.airline,
    typeId: spec.typeId,
    kind: spec.kind,
    pos: { x: 0, y: 0 },
    altM: 0,
    hdg: 0,
    gs: 0,
    vs: 0,
    phase: "parked",
    controller: spec.kind === "dep" ? env.mode === "standard" && env.idx.radio.has("DEL") ? "DEL" : "GND" : "APP",
    routeCleared: false,
    pilot: env.idx.radio.service === "info" ? { requestedAt: null, informed: false, missed: false, known: [], waitUntil: env.time + 6, finalCalled: false, orbitUntil: 0, baseM: null, extendingFor: null, downwindCalled: false, question: null, allowed: true, circuitsLeft: 0, quiet: false, touchAndGo: false, diverting: false, weatherSince: null } : null,
    pendingClearance: null,
    pendingHandoff: null,
    touchdownAt: null,
    airHolding: false,
    groundNodeId: null,
    groundGoal: null,
    blockedBy: null,
    scheduledMovementAt: 0,
    clearedAltM: null,
    clearedHdg: null,
    targetGs: 0,
    expedite: false,
    route: null,
    approach: null,
    landCleared: false,
    lineupCleared: false,
    exitNodeId: null,
    standId: spec.standId,
    holding: false,
    takeoffPending: false,
    missedApproachNotified: false,
    load: drawLoad(env.level, spec),
    lengthM: type.lengthM,
    stuckTimer: 0,
    lastPos: { x: 0, y: 0 },
    spawnedAt: 0,
    removeAt: null,
    scored: { landed: false, departed: false },
  };
}

export function spawnArrival(env: SimEnv, spec: SpawnSpec): Aircraft {
  const idx = env.idx;
  const entryName = spec.entryFix ?? idx.def.arrival.entryFix;
  const entry = idx.fixes.get(entryName);
  const circuit = idx.radio.service === "info" && joinsCircuit(idx, spec.typeId), routeNames = spec.arrivalRoute ?? (circuit ? [] : [idx.def.arrival.iafFix]);
  const fixes = routeNames.map((name) => idx.fixes.get(name));
  if (!entry || fixes.some((fix) => !fix) || fixes.length === 0 && !circuit) throw new Error(T.error.arrivalRoute(entryName, routeNames.join(" → ")));
  const points = [entry.pos, ...fixes.map((fix) => fix!.pos), ...(circuit ? joiningPoints(idx) : [])];
  const type = getType(spec.typeId);
  const ac = baseAircraft(env, spec, type);
  if (ac.pilot && circuit) ac.pilot.baseM = BASE_M;
  if (ac.pilot) { ac.pilot.circuitsLeft = spec.circuits ?? 0; ac.pilot.quiet = !!spec.quiet; }
  ac.pos = { ...entry.pos };
  ac.altM = spec.initialAltFt === undefined && type.light ? lightAltM(idx.def, 1500) : ft(spec.initialAltFt ?? 6000);
  ac.hdg = bearing(points[0]!, points[1]!);
  ac.targetGs = kt(spec.initialSpeedKt ?? type.light?.cruiseKt ?? 250);
  ac.gs = Math.max(0, ac.targetGs + windComponent(ac, env));
  ac.clearedAltM = ac.altM;
  ac.phase = "arrival";
  ac.route = makeRoute(points);
  ac.spawnedAt = env.time;
  ac.scheduledMovementAt = env.time + 7 * 60;
  ac.lastPos = { ...ac.pos };
  return ac;
}

export function spawnDeparture(env: SimEnv, spec: SpawnSpec): Aircraft | null {
  const idx = env.idx;
  const stand = idx.stands.get(spec.standId ?? "");
  if (!stand) return null;
  const type = getType(spec.typeId);
  if (!standFits(stand, spec.typeId)) return null;
  const ac = baseAircraft(env, spec, type);
  ac.pos = { ...stand.pos };
  ac.altM = idx.def.elevationM;
  ac.hdg = stand.hdg;
  ac.phase = "parked";
  ac.spawnedAt = env.time;
  ac.scheduledMovementAt = env.time + 8 * 60;
  ac.groundNodeId = stand.node;
  ac.lastPos = { ...ac.pos };
  return ac;
}

/** Re-route from any position to a waypoint */
export function routeViaFix(env: SimEnv, ac: Aircraft, fixName: string): boolean {
  const fix = env.idx.fixes.get(fixName);
  if (!fix) return false;
  ac.route = makeRoute([ac.pos, fix.pos]);
  ac.clearedHdg = null;
  ac.airHolding = false;
  return true;
}
