import { circuitLeg, trackToThreshold } from "./circuit";
import { alongRunway, distanceToThreshold, findTaxiPath, usableExit } from "./airport";
import type { SimEnv } from "./env";
import { divert, goAround, isAirborne, routeViaFix } from "./aircraft";
import { makeRoute } from "./route";
import { taxiRoute, lineupRoute, pushbackNose, pushbackRoute } from "./ground";
import { meetsHeadOn, planOut } from "./oncoming";
import { fromBearing } from "./vec";
import { landingBrake, rollProblem, permissionError, runwayWarning } from "./runway";
import { completeHandoff } from "./radio";
import { REDUCED_M } from "./sky";
import { awareOf } from "./pilots";
import type { Aircraft, Command, CommandOption, CommandResult, Controller, Seat } from "./types";
import { ft, kt, norm360, toFt } from "./units";
import { R, T } from "../i18n";

const pad3 = (n: number) => String(Math.round(norm360(n))).padStart(3, "0");

const freq = (env: SimEnv, ac: Aircraft, role: Controller) => env.idx.radio.mhz(role, { standId: ac.standId });
/** Is somebody else responsible right now, or are pilots on their own? */
const hands = (ac: Aircraft, env: SimEnv) => env.idx.radio.service === "info" || env.idx.radio.externalApproach && ac.kind === "arr" && ac.controller === "APP";

/** Runway and wind, in haze also the visibility */
function fieldReport(env: SimEnv): string {
  const text = R.radio.fieldInfo(env.idx.runway.id, pad3(env.windDirDeg), Math.round(env.windKt), Math.round(env.windGustKt ?? env.windKt));
  return env.visibilityM < REDUCED_M ? `${text}, ${R.radio.sight(R.atis.sight(env.visibilityM / 1000))}` : text;
}

/** Traffic worth mentioning to a pilot who has not seen it and has not been told. */
export function unseenTraffic(ac: Aircraft, env: SimEnv): Aircraft[] {
  if (!ac.pilot || !["taxi_out", "hold_short", "arrival", "approach"].includes(ac.phase)) return [];
  const { idx } = env, own = trackToThreshold(idx, ac);
  return env.aircraftList().filter((other) => other.id !== ac.id && ["arrival", "approach"].includes(other.phase) && !other.pilot?.diverting && !awareOf(ac, other, env.visibilityM) &&
    (ac.kind === "dep" ? trackToThreshold(idx, other) < 16_000 : trackToThreshold(idx, other) < own && own - trackToThreshold(idx, other) < 12_000))
    .sort((a, b) => ac.kind === "dep" ? trackToThreshold(idx, a) - trackToThreshold(idx, b) : trackToThreshold(idx, b) - trackToThreshold(idx, a)).slice(0, 2);
}

function infoCommands(ac: Aircraft, env: SimEnv): CommandOption[] {
  if (!ac.pilot || ac.controller === "DEP") return [];
  const out: CommandOption[] = [];
  if (ac.pilot.diverting) return out;
  const open = !ac.pilot.informed && !ac.pilot.missed && ac.pilot.requestedAt !== null, { question } = ac.pilot;
  if (open && question) return [true, false].map((granted): CommandOption => ({ key: granted ? "permit" : "deny", label: T.cmd.ruling[question][granted ? "yes" : "no"], group: T.group.ruling, command: { kind: "permit", granted }, hotkey: granted ? "J" : "K" }));
  if (!ac.pilot.informed && ac.pilot.requestedAt !== null && ["parked", "arrival", "approach"].includes(ac.phase)) out.push({ key: "field-info", label: T.cmd.fieldInfo, group: T.group.info, command: { kind: "fieldInfo" }, tone: "primary" });
  for (const other of unseenTraffic(ac, env)) out.push({ key: `traffic-${other.id}`, label: T.cmd.traffic(other.callsign, Math.round(distanceToThreshold(env.idx, other.pos) / 1000)), group: T.group.info, command: { kind: "traffic", about: other.id }, tone: out.length ? undefined : "primary" });
  return out;
}

/** Contextual command strip: options are controller phrases generated from the aircraft's current state */
function phaseCommands(ac: Aircraft, env: SimEnv): CommandOption[] {
  const out: CommandOption[] = [];
  const idx = env.idx;
  const distThr = distanceToThreshold(idx, ac.pos);

  if (ac.controller === "DEP") return out;
  if (ac.phase === "taxi_ready") {
    if (ac.kind === "arr" && env.mode === "standard" && ac.controller !== "GND") {
      return [{ key: "contact-gnd", label: T.cmd.contact("GND", freq(env, ac, "GND")), group: T.group.handoff, command: { kind: "handoff", controller: "GND" }, tone: "primary" }];
    }
    out.push({ key: "taxi-main", label: ac.kind === "dep" ? T.cmd.taxiDep : T.cmd.taxiArr(ac.standId), group: T.group.taxi, command: { kind: "taxi", route: "main" }, tone: "primary", disabledReason: ac.kind === "arr" && !ac.standId ? T.cmd.noStand : undefined });
    return out;
  }

  if (ac.phase === "parked" && ac.kind === "dep") {
    if (ac.controller === "DEL") return [{ key: "clearance", label: T.cmd.clearance, group: T.group.delivery, command: { kind: "clearance" }, tone: "primary" }];
    // Real aprons leave one way to be pulled out: with the nose where the aircraft is going to taxi.
    const best = idx.def.scenery ? pushbackNose(env, ac.standId) : 180;
    for (const hdg of idx.def.scenery ? [best] : [0, 90, 180, 270]) {
      out.push({ key: `push-${hdg}`, label: T.cmd.pushback(compassSector(hdg)), group: T.group.ground, command: { kind: "pushback", hdg }, tone: hdg === best ? "primary" : undefined, disabledReason: ac.turnaround ? T.reject.boarding(Math.ceil(ac.turnaround.endsAt - env.time)) : undefined });
    }
    return out;
  }

  if (ac.phase === "taxi_out" || ac.phase === "taxi_in" || ac.phase === "pushback") {
    out.push({
      key: "hold",
      label: ac.holding ? T.cmd.resume : T.cmd.hold,
      group: T.group.ground,
      command: ac.holding ? { kind: "resume" } : { kind: "hold" },
    });
    return out;
  }

  if (ac.phase === "hold_short") {
    if (env.mode === "standard" && ac.controller !== "TWR") return [{ key: "contact-twr", label: T.cmd.contact("TWR", freq(env, ac, "TWR")), group: T.group.handoff, command: { kind: "handoff", controller: "TWR" }, tone: "primary" }];
    out.push({ key: "lineup", label: T.cmd.lineup, group: T.group.runway, command: { kind: "lineup" }, disabledReason: permissionError(env, ac), warning: runwayWarning(env, ac) });
    out.push({ key: "takeoff", label: T.cmd.takeoff, group: T.group.runway, command: { kind: "takeoff" }, tone: "primary", disabledReason: rollProblem(env, ac) ?? permissionError(env, ac), warning: runwayWarning(env, ac) });
    return out;
  }

  if (ac.phase === "lineup") {
    out.push({ key: "takeoff", label: T.cmd.takeoff, group: T.group.runway, command: { kind: "takeoff" }, tone: "primary", disabledReason: rollProblem(env, ac) ?? permissionError(env, ac), warning: runwayWarning(env, ac) });
    return out;
  }

  if (ac.phase === "landing") {
    for (const ex of idx.exitsByDistance.filter((ex) => usableExit(ex, alongRunway(idx, ac.pos), ac.gs, landingBrake(env, ac)))) {
      out.push({ key: `exit-${ex.node}`, label: T.cmd.exit(ex.name), group: T.group.runway, command: { kind: "exit", nodeId: ex.node } });
    }
    return out;
  }

  if (ac.phase === "approach" && ac.approach) {
    if (env.mode === "standard" && ac.controller !== "TWR") {
      out.push({ key: "contact-twr", label: T.cmd.contact("TWR", freq(env, ac, "TWR")), group: T.group.handoff, command: { kind: "handoff", controller: "TWR" }, tone: "primary" });
      out.push({ key: "goaround", label: T.cmd.goAround, group: T.group.approach, command: { kind: "goAround" }, tone: "danger" });
      return out;
    }
    if (!ac.landCleared) {
      out.push({ key: "land", label: T.cmd.land(idx.runway.id), group: T.group.runway, command: { kind: "land" }, tone: "primary", disabledReason: !ac.approach.established ? T.cmd.notEstablished : permissionError(env, ac), warning: runwayWarning(env, ac) });
    } else {
      out.push({ key: "cancel-land", label: T.cmd.cancelLanding, group: T.group.runway, command: { kind: "cancelLanding" } });
    }
    out.push({ key: "goaround", label: T.cmd.goAround, group: T.group.runway, command: { kind: "goAround" }, tone: "danger" });
    out.push({ key: "speed-160", label: T.cmd.reduce(160), group: T.group.speed, command: { kind: "speed", kt: 160 } });
    out.push({ key: "speed-180", label: T.cmd.reduce(180), group: T.group.speed, command: { kind: "speed", kt: 180 } });
    return out;
  }

  if (isAirborne(ac)) {
    out.push({ key: "left30", label: T.cmd.left30, group: T.group.vector, command: { kind: "heading", hdg: norm360(ac.hdg - 30) } });
    out.push({ key: "right30", label: T.cmd.right30, group: T.group.vector, command: { kind: "heading", hdg: norm360(ac.hdg + 30) } });

    const alts = [3000, 5000, 7000].filter((a) => Math.abs(ft(a) - ac.altM) > 60);
    for (const a of alts) {
      const isClimb = ft(a) > ac.altM;
      out.push({
        key: `alt-${a}`,
        label: isClimb ? T.cmd.climb(a) : T.cmd.descend(a),
        group: T.group.altitude,
        command: { kind: "altitude", altFt: a },
      });
    }

    for (const s of [180, 220, 250]) {
      if (Math.abs(kt(s) - ac.targetGs) < 1) continue;
      out.push({ key: `spd-${s}`, label: T.cmd.speed(s), group: T.group.speed, command: { kind: "speed", kt: s } });
    }

    if (ac.kind === "arr" && (ac.phase === "arrival" || ac.phase === "approach")) {
      if (ac.phase === "arrival" && !ac.airHolding) out.push({ key: "hold-air", label: T.cmd.holdAir, group: T.group.sequence, command: { kind: "holdAir" } });
      if (distThr < 32000 && alongRunway(idx, ac.pos) < -2000) {
        out.push({
          key: "ils",
          label: T.cmd.ils(idx.runway.id),
          group: T.group.approach,
          command: { kind: "approach", runwayId: idx.runway.id },
          tone: ac.phase === "approach" ? "muted" : "primary",
        });
      }
      if (ac.phase === "arrival") {
        out.push({ key: "direct-iaf", label: T.cmd.direct(idx.def.arrival.iafFix), group: T.group.vector, command: { kind: "direct", fix: idx.def.arrival.iafFix } });
      }
    }
  }

  return out;
}

export function availableCommands(ac: Aircraft, env: SimEnv): CommandOption[] {
  const out = env.idx.radio.service === "info" ? infoCommands(ac, env) : hands(ac, env) ? [] : phaseCommands(ac, env);
  if (env.mode === "standard" && ac.controller !== "DEP" && !hands(ac, env)) {
    if (ac.kind === "dep" && ac.phase === "taxi_out" && ac.controller === "GND") out.push({ key: "contact-twr", label: T.cmd.contactEarly("TWR", freq(env, ac, "TWR")), group: T.group.handoff, command: { kind: "handoff", controller: "TWR" } });
    if (ac.kind === "dep" && ac.controller === "TWR" && env.idx.radio.has("DEP") && ["hold_short", "lineup", "takeoff", "departure"].includes(ac.phase)) out.push({ key: "contact-dep", label: ac.phase === "departure" ? T.cmd.contact("DEP", freq(env, ac, "DEP")) : T.cmd.contactEarly("DEP", freq(env, ac, "DEP")), group: T.group.handoff, command: { kind: "handoff", controller: "DEP" }, tone: "primary" });
    if (ac.kind === "arr" && ac.controller !== "GND" && ["landing", "taxi_in"].includes(ac.phase)) out.push({ key: "contact-gnd", label: T.cmd.contact("GND", freq(env, ac, "GND")), group: T.group.handoff, command: { kind: "handoff", controller: "GND" } });
  }
  return out.map((option) => ({ ...option, disabledReason: ac.pendingClearance ? T.cmd.talking : option.command.kind === "handoff" && ac.pendingHandoff ? T.cmd.handoffPending : option.disabledReason }));
}

type SimEnvFunctionKeys = {
  [K in keyof SimEnv]-?: SimEnv[K] extends (...args: never[]) => unknown ? K : never;
}[keyof SimEnv];

/** Methods replaced by no-ops during a preview (writes only). Register new write methods here first. */
const PREVIEW_NOOP_KEYS = [
  "say", "notify", "countLanding", "countTakeoff", "countGoAround", "countService", "countHandoff", "countRequest",
  "countRuling", "countTouchAndGo", "countDiverted",
  "addViolation", "occupyRunway", "vacateRunway", "finish",
] as const satisfies readonly SimEnvFunctionKeys[];

/** Read-only methods a preview may pass through. */
const PREVIEW_PASSTHROUGH_KEYS = ["aircraftList", "assignStand"] as const satisfies readonly SimEnvFunctionKeys[];

type UnclassifiedEnvMethod = Exclude<SimEnvFunctionKeys, (typeof PREVIEW_NOOP_KEYS)[number] | (typeof PREVIEW_PASSTHROUGH_KEYS)[number]>;
type AssertNever<T extends never> = T;
/** Fails to compile and names the method if a new SimEnv method has not been classified. */
export type PreviewCoversEveryMethod = AssertNever<UnclassifiedEnvMethod>;

/**
 * Validate against an isolated aircraft and side-effect-free world facade.
 * This shadow environment relies on the classification above: write methods must be no-ops, or a preview would change the real world.
 * scripts/control-test.ts backs this up by comparing snapshots before and after previewing every available command.
 */
export function previewCommand(env: SimEnv, ac: Aircraft, cmd: Command): CommandResult {
  const noop = () => {};
  const overrides: Partial<Record<(typeof PREVIEW_NOOP_KEYS)[number], () => void>> = {};
  for (const key of PREVIEW_NOOP_KEYS) overrides[key] = noop;
  const preview = Object.assign(Object.create(env) as SimEnv, overrides, { groundLocks: new Map(env.groundLocks), wayFirst: new Map(env.wayFirst) });
  return executeCommand(preview, { ...ac, pos: { ...ac.pos }, approach: ac.approach ? { ...ac.approach } : null, pilot: ac.pilot ? { ...ac.pilot, known: [...ac.pilot.known] } : null, scored: { ...ac.scored } }, cmd);
}

function reject(reason: string): CommandResult {
  return { ok: false, reason };
}

/** Execute a command: validate first, then change state. Every rejection needs a readable reason. */
export function executeCommand(env: SimEnv, ac: Aircraft, cmd: Command): CommandResult {
  const idx = env.idx;
  const rwy = idx.runway.id;
  const warning = ["land", "lineup", "takeoff"].includes(cmd.kind) ? runwayWarning(env, ac) : undefined;
  if (ac.controller === "DEP") return reject(T.reject.departed);

  if (cmd.kind === "heading" || cmd.kind === "pushback") {
    if (!Number.isFinite(cmd.hdg)) return reject(T.reject.headingInvalid);
  }
  if (cmd.kind === "altitude" && (!Number.isFinite(cmd.altFt) || ft(cmd.altFt) < idx.def.elevationM || cmd.altFt > 40000)) return reject(T.reject.altitudeRange);
  if (cmd.kind === "speed" && (!Number.isFinite(cmd.kt) || cmd.kt < 100 || cmd.kt > 350)) return reject(T.reject.speedRange);

  switch (cmd.kind) {
    case "heading": {
      if (!isAirborne(ac)) return reject(T.reject.groundHeading);
      ac.clearedHdg = norm360(cmd.hdg);
      ac.route = null;
      ac.airHolding = false;
      if (ac.approach) { ac.approach = null; ac.phase = "arrival"; }
      ac.landCleared = false;
      return { ok: true, seat: "APP", radio: R.radio.heading(pad3(cmd.hdg)) };
    }

    case "altitude": {
      if (!isAirborne(ac)) return reject(T.reject.groundAltitude);
      ac.clearedAltM = ft(cmd.altFt);
      ac.expedite = cmd.expedite ?? false;
      return { ok: true, seat: "APP", radio: (Math.abs(cmd.altFt - Math.round(toFt(ac.altM))) < 100 ? R.radio.maintain : cmd.altFt > toFt(ac.altM) ? R.radio.climb : R.radio.descend)(cmd.altFt) };
    }

    case "speed": {
      if (!isAirborne(ac)) return reject(T.reject.groundSpeed);
      ac.targetGs = kt(cmd.kt);
      return { ok: true, seat: "APP", radio: R.radio.speed(cmd.kt) };
    }

    case "direct": {
      if (!isAirborne(ac)) return reject(T.reject.groundDirect);
      if (!routeViaFix(env, ac, cmd.fix)) return reject(T.reject.noFix(cmd.fix));
      if (ac.approach) { ac.approach = null; ac.phase = "arrival"; }
      ac.landCleared = false;
      return { ok: true, seat: "APP", radio: R.radio.direct(cmd.fix) };
    }

    case "approach": {
      if (cmd.runwayId !== rwy) return reject(T.reject.activeRunway(rwy));
      if (ac.kind !== "arr") return reject(T.reject.departureApproach);
      if (ac.phase !== "arrival" && ac.phase !== "approach") return reject(T.reject.approachPhase);
      if (alongRunway(idx, ac.pos) > (ac.pilot?.baseM ? -1200 : -2500)) return reject(T.reject.approachLate);
      if (distanceToThreshold(idx, ac.pos) > 34000) return reject(T.reject.approachFar);
      ac.approach = { runwayId: cmd.runwayId, established: false };
      ac.airHolding = false;
      ac.phase = "approach";
      ac.route = null;
      ac.clearedHdg = null;
      ac.landCleared = false;
      ac.missedApproachNotified = false;
      if (ac.clearedAltM === null) ac.clearedAltM = ft(4000);
      return { ok: true, seat: "APP", radio: R.radio.approach(rwy) };
    }

    case "land": {
      if (env.mode === "standard" && ac.controller !== "TWR") return reject(T.reject.towerBeforeLanding);
      if (ac.phase !== "approach" || !ac.approach?.established) return reject(T.reject.notEstablished);
      const reason = permissionError(env, ac);
      if (reason) return reject(reason);
      ac.landCleared = true;
      return { ok: true, seat: "TWR", radio: R.radio.land(rwy), warning };
    }

    case "cancelLanding": {
      if (ac.phase !== "approach" || !ac.landCleared) return reject(T.reject.noLandingClearance);
      ac.landCleared = false;
      return { ok: true, seat: "TWR", radio: R.radio.cancelLanding };
    }

    case "goAround": {
      if (ac.phase !== "approach") return reject(T.reject.goAroundPhase);
      goAround(ac, env);
      return { ok: true, seat: "TWR", radio: R.radio.goAround };
    }

    case "lineup": {
      if (env.mode === "standard" && ac.controller !== "TWR") return reject(T.reject.towerFirst);
      if (ac.phase !== "hold_short") return reject(T.reject.notHoldingShort);
      const reason = permissionError(env, ac);
      if (reason) return reject(reason);
      ac.phase = "lineup";
      ac.route = lineupRoute(env, ac);
      env.occupyRunway(ac);
      return { ok: true, seat: "TWR", radio: R.radio.lineup(rwy), warning };
    }

    case "takeoff": {
      if (env.mode === "standard" && ac.controller !== "TWR") return reject(T.reject.towerFirst);
      if (ac.phase !== "hold_short" && ac.phase !== "lineup") return reject(T.reject.notAtRunway);
      const reason = rollProblem(env, ac) ?? permissionError(env, ac);
      if (reason) return reject(reason);
      env.occupyRunway(ac);
      ac.takeoffPending = true;
      if (ac.phase === "hold_short") {
        ac.phase = "lineup";
        ac.route = lineupRoute(env, ac);
        return { ok: true, seat: "TWR", radio: R.radio.takeoff(rwy), warning };
      }
      if (ac.route === null) {
        ac.phase = "takeoff";
      }
      return { ok: true, seat: "TWR", radio: R.radio.takeoff(rwy), warning };
    }

    case "pushback": {
      if (ac.phase !== "parked") return reject(T.reject.alreadyPushed);
      if (ac.kind !== "dep") return reject(T.reject.arrivalPushback);
      if (ac.controller === "DEL") return reject(T.reject.clearanceFirst);
      if (ac.turnaround) return reject(T.reject.boarding(Math.ceil(ac.turnaround.endsAt - env.time)));
      const stand = idx.stands.get(ac.standId ?? "");
      if (!stand) return reject(T.reject.noStandAssigned);
      const apron = idx.adjacency.get(stand.node)?.find((edge) => idx.nodes.get(edge.to)?.kind === "apron");
      const path = findTaxiPath(idx, stand.node, env.mode === "standard" ? apron?.to ?? stand.node : idx.holdingNode, "dep");
      if (!path) return reject(T.reject.standDisconnected);
      const plan = planOut(ac, env, apron?.to), facing = plan && meetsHeadOn(ac, env, plan);
      if (facing) return reject(T.reject.facing(facing.callsign));
      ac.taxiPlan = plan;
      ac.phase = "pushback";
      const nose = idx.def.scenery ? pushbackNose(env, stand.id) : cmd.hdg;
      ac.route = pushbackRoute(ac, idx.nodes.get(apron?.to ?? stand.node)!.pos, nose, !!idx.def.scenery);
      ac.clearedHdg = nose;
      ac.gs = 0;
      return { ok: true, seat: "GND", radio: R.radio.pushback(compassSector(nose)) };
    }

    case "taxi": {
      if (ac.phase !== "taxi_ready") return reject(T.reject.taxiPhase);
      if (env.mode === "standard" && ac.controller !== "GND") return reject(T.reject.groundFirst);
      if (ac.kind === "arr" && !ac.standId) ac.standId = env.assignStand(ac);
      const route = taxiRoute(env, ac, cmd);
      if (!route) return reject(T.reject.taxiRoute);
      ac.route = route; ac.holding = false; ac.blockedBy = null;
      ac.phase = ac.kind === "dep" ? "taxi_out" : "taxi_in";
      ac.groundGoal = ac.kind === "dep" ? "runway" : "stand";
      return { ok: true, seat: "GND", radio: ac.kind === "dep" ? R.radio.taxiDep(rwy) : R.radio.taxiArr(ac.standId) };
    }

    case "handoff": {
      const sourceSeat = ac.controller;
      if (ac.pendingHandoff) return reject(T.reject.handoffPending);
      const valid = cmd.controller === "TWR" ? ac.kind === "dep" && ["taxi_out", "hold_short"].includes(ac.phase) || ac.phase === "approach" :
        cmd.controller === "GND" ? ac.kind === "arr" && ["landing", "taxi_in", "taxi_ready"].includes(ac.phase) :
        cmd.controller === "DEP" ? ac.kind === "dep" && ac.controller === "TWR" && ["hold_short", "lineup", "takeoff", "departure"].includes(ac.phase) : false;
      if (!valid || ac.controller === cmd.controller) return reject(T.reject.handoffPhase);
      ac.pendingHandoff = { controller: cmd.controller, confirmedAt: env.time };
      completeHandoff(ac, env);
      return { ok: true, seat: sourceSeat, radio: R.radio.contact(cmd.controller, freq(env, ac, cmd.controller)) };
    }

    case "clearance": {
      if (ac.controller !== "DEL" || ac.phase !== "parked") return reject(T.reject.clearancePhase);
      const from = env.idx.radio.station("DEL"), ground = env.idx.radio.station("GND", { standId: ac.standId });
      ac.routeCleared = true; ac.controller = "GND"; env.countHandoff(ac);
      return { ok: true, seat: "DEL", radio: R.radio.clearance(idx.def.departure[0]!, 5000, squawk(ac.callsign), from?.id === ground?.id ? "" : R.radio.contact("GND", freq(env, ac, "GND"))) };
    }

    case "permit": {
      const { pilot } = ac; if (!pilot?.question || pilot.informed || pilot.missed) return reject(T.reject.noRequest);
      const { question } = pilot, text = fieldReport(env);
      env.countRuling(ac, cmd.granted); pilot.informed = true; pilot.waitUntil = env.time + 5;
      if (!cmd.granted) { if (question === "circuits") pilot.circuitsLeft = 0; else divert(ac, env); }
      return { ok: true, seat: "INFO", radio: cmd.granted ? R.radio.granted[question](text) : question === "circuits" ? R.radio.fullStop(text) : question === "weather" ? R.radio.useAlternate(R.atis.sight(env.visibilityM / 1000)) : R.radio.refused };
    }

    // Helicopters and jump aircraft are handled by VisitorField.
    case "heli": case "drop": return reject(T.reject.noRequest);

    case "fieldInfo": {
      if (!ac.pilot || ac.pilot.question || ac.pilot.informed) return reject(T.reject.noRequest);
      ac.pilot.informed = true; ac.pilot.waitUntil = env.time + 5;
      if (!ac.pilot.missed) env.countRequest(ac, true);
      return { ok: true, seat: "INFO", radio: fieldReport(env) };
    }

    case "traffic": {
      const other = env.aircraftList().find((item) => item.id === cmd.about);
      if (!ac.pilot || !other || other.id === ac.id) return reject(T.reject.noTraffic);
      if (!ac.pilot.known.includes(other.id)) ac.pilot.known.push(other.id);
      return { ok: true, seat: "INFO", radio: R.radio.traffic(other.callsign, Math.max(1, Math.round(distanceToThreshold(idx, other.pos) / 1000)), R.radio.trafficAt[other.phase === "approach" ? "final" : circuitLeg(other) ?? "joining"]) };
    }

    // Glider launches are handled by GliderField, never for powered aircraft.
    case "winch": case "lightOff": return reject(T.reject.noRequest);

    case "holdAir": {
      if (ac.kind !== "arr" || ac.phase !== "arrival" || ac.airHolding) return reject(T.reject.holdAirPhase);
      const radius = 2800;
      const side = fromBearing(ac.hdg + 90, radius);
      const center = { x: ac.pos.x + side.x, y: ac.pos.y + side.y };
      const points = Array.from({ length: 17 }, (_, i) => {
        const offset = fromBearing(ac.hdg - 90 + i * 360 / 16, radius);
        return { x: center.x + offset.x, y: center.y + offset.y };
      });
      if (points.some((p) => Math.hypot(p.x, p.y) > 40000)) return reject(T.reject.holdAirSector);
      ac.route = makeRoute(points); ac.airHolding = true; ac.clearedHdg = null; ac.targetGs = kt(180);
      return { ok: true, seat: "APP", radio: R.radio.holdAir };
    }

    case "hold": {
      if (!["pushback", "taxi_out", "taxi_in"].includes(ac.phase)) return reject(T.reject.holdPhase);
      ac.holding = true;
      return { ok: true, seat: ac.kind === "dep" ? "GND" : "TWR", radio: R.radio.hold };
    }

    case "resume": {
      if (!["pushback", "taxi_out", "taxi_in"].includes(ac.phase)) return reject(T.reject.resumePhase);
      ac.holding = false;
      return { ok: true, seat: "GND", radio: R.radio.resume };
    }

    case "exit": {
      if (ac.phase !== "landing") return reject(T.reject.notLanded);
      const ex = idx.exitsByDistance.find((e) => e.node === cmd.nodeId);
      if (!ex) return reject(T.reject.noExit);
      if (!usableExit(ex, alongRunway(idx, ac.pos), ac.gs, landingBrake(env, ac))) return reject(T.reject.exitMissed);
      ac.exitNodeId = ex.node;
      return { ok: true, seat: "TWR", radio: R.radio.exit(ex.name) };
    }
  }
}

/** Compass direction in eighths (0 = north, clockwise). The names live in the language files. */
function compassSector(hdg: number): number {
  return Math.round(norm360(hdg) / 45) % 8;
}

/** Transponder code from the callsign: four digits from 0 to 7, never an emergency code. */
export function squawk(callsign: string): string {
  const hash = [...callsign].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  return `${1 + hash % 6}${[3, 6, 9].map((shift) => (hash >>> shift) % 8).join("")}`;
}

/** Pilot readback text */
export function readbackText(ac: Aircraft, cmd: Command, env: SimEnv): string {
  const reply = (text: string) => `${text}, ${ac.callsign}`;
  switch (cmd.kind) {
    case "heading":
      return reply(R.radio.heading(pad3(cmd.hdg)));
    case "altitude":
      return reply(R.radio.altitude(cmd.altFt));
    case "speed":
      return reply(R.radio.speed(cmd.kt));
    case "direct":
      return reply(R.radio.direct(cmd.fix));
    case "approach":
      return reply(R.radio.rbApproach(cmd.runwayId));
    case "land":
      return reply(R.radio.land(ac.approach?.runwayId ?? ""));
    case "cancelLanding":
      return reply(R.radio.rbCancelLanding);
    case "goAround":
      return reply(R.radio.rbGoAround);
    case "lineup":
      return reply(R.radio.rbLineup);
    case "takeoff":
      return reply(R.radio.rbTakeoff);
    case "pushback":
      return reply(R.radio.rbPushback(compassSector(cmd.hdg)));
    case "hold":
      return reply(R.radio.rbHold);
    case "resume":
      return reply(R.radio.rbResume);
    case "exit":
      return reply(R.radio.rbExit);
    case "taxi": return reply(R.radio.rbTaxi);
    case "handoff": return reply(R.radio.rbContact(cmd.controller, freq(env, ac, cmd.controller)));
    case "clearance": return reply(R.radio.rbClearance(env.idx.def.departure[0]!, 5000, squawk(ac.callsign)));
    case "fieldInfo": return reply(R.radio.rbFieldInfo(env.idx.runway.id));
    case "traffic": return reply(R.radio.rbTraffic);
    case "permit": return reply(cmd.granted ? ac.pilot?.question === "weather" ? R.radio.rbWait : R.radio.rbFieldInfo(env.idx.runway.id) : ac.pilot?.question === "circuits" ? R.radio.rbFullStop : R.radio.rbRefused);
    case "heli": return reply(R.radio.rbHeli);
    case "drop": return reply(cmd.now ? R.radio.rbDropNow : R.radio.rbDropLater);
    case "winch": return reply(R.radio.rbLightOn);
    case "lightOff": return reply(R.radio.rbLightOff);
    case "holdAir": return reply(R.radio.rbHoldAir);
  }
}

/** Controller position that issues the command by default */
export function seatOf(cmd: Command): Seat {
  switch (cmd.kind) {
    case "pushback":
    case "hold":
    case "resume":
    case "taxi":
      return "GND";
    case "lineup":
    case "takeoff":
    case "land":
    case "cancelLanding":
    case "goAround":
    case "exit":
      return "TWR";
    case "clearance":
      return "DEL";
    case "fieldInfo":
    case "traffic":
    case "permit":
    case "heli":
    case "drop":
    case "winch":
    case "lightOff":
      return "INFO";
    default:
      return "APP";
  }
}
