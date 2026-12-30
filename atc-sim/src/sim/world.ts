import { getAirport } from "../data/airports";
import { getType } from "../data/aircraft-types";
import { buildAirport, distanceToThreshold, standFits, type AirportIndex } from "./airport";
import { spawnArrival, spawnDeparture, stepAircraft } from "./aircraft";
import { availableCommands, executeCommand, previewCommand, readbackText, seatOf } from "./commands";
import { completeHandoff, transmissionSeconds } from "./radio";
import { hitsGroundObstacle } from "./collision";
import type { SimEnv } from "./env";
import { registrar } from "./registrations";
import { Rng } from "./rng";
import { challengeSeedHash } from "./challenge";
import { makeRoute } from "./route";
import { pushbackNose, releaseGround } from "./ground";
import { RunwayPlanner, type PlanChangeResult } from "./planning";
import { runwayBlockReason, runwayTraffic, type RunwayUse } from "./runway";
import { delayReason, emptyDelays } from "./debrief";
import { botTick } from "./bot";
import { GliderField, LIGHT_OFF_ANSWER_SEC, WINCH_ANSWER_SEC } from "./gliders";
import { requestLimit, type AnswerTime, type OpenRequest } from "./answer-time";
import { recommendedCommand } from "./flow";
import { VISITOR_ANSWER_SEC, VisitorField } from "./visitors";
import { landingMinimumM, LOW_M, VFR_M, weatherAt } from "./sky";
import { checkFlights, checkRules, isNight, isUnattended, nightApproach } from "./rules";
import type { JournalAction, PlanEdit, ReplayRecord } from "./journal";
import type { AirportSize, Aircraft, Command, CommandOption, CommandResult, ControlMode, LevelDef, MovementReport, RadioLine, Ruling, SafetyMode, Seat, SimEvent, SimState } from "./types";
import { ANSWER_SEC, stepStations, syncController } from "./pilots";
import { dist, dot, sub } from "./vec";
import { drawTurnaround, ON_TIME_POINTS, ON_TIME_SEC, temperatureOf } from "./load";
import { OperationsManager, inspectionVehiclePose } from "./operations";
import { findAirConflicts, findCollision, findParkedToRemove, findSectorViolations } from "./safety";

import { TICK, TIME_SCALE } from "./constants";
import { T, tuneRadio } from "../i18n";
export { TICK, TIME_SCALE };

export class World implements SimEnv {
  readonly level: LevelDef;
  readonly idx: AirportIndex;
  readonly rng: Rng;
  readonly mode: ControlMode;
  groundLocks = new Map<string, string>();
  /** Registrations of flights that use a flight number on the radio. Drawn apart from the traffic, so that shifts stay as they are. */
  private registrations = new Map<string, string>();
  /** Every answer to a request for permission, in order */
  readonly rulings: Ruling[] = [];
  wayFirst = new Map<string, { first: string; place: string }>();
  events: SimEvent[] = [];
  lastRunwayUse: RunwayUse | null = null;
  readonly runwayPlan = new RunwayPlanner();
  readonly operations: OperationsManager;
  /** Winch launches beside the runway, if this shift has any */
  readonly gliders: GliderField | null;
  /** Helicopters and parachutists, if this shift has any */
  readonly visitors: VisitorField | null;

  time = 0;
  /** Moment the player takes control. Later than 0 only for shifts with a handover. */
  readonly startedAt: number;
  dt = TICK;
  readonly temperatureC: number;
  windDirDeg: number;
  windKt: number;
  windGustKt: number;

  aircraft = new Map<string, Aircraft>();
  radio: RadioLine[] = [];
  alerts: SimState["alerts"] = [];
  selectedId: string | null = null;
  runwayOccupantId: string | null = null;
  status: "running" | "finished" | "failed" = "running";
  /** The station is closed for a break or before and after hours. Pilots go on without it. */
  unattended = false;
  safetyMode: SafetyMode;
  failureReason: string | null = null;
  private readonly initialSafetyMode: SafetyMode;
  /** Set if the player chose other frequencies than the airport's own */
  readonly radioPreset: AirportSize | undefined;
  score = { landings: 0, takeoffs: 0, violations: 0, goArounds: 0, points: 0, serviced: 0, totalDelaySec: 0, departuresTransferred: 0, requests: 0, requestsMissed: 0, ruleErrors: 0, diverted: 0 };
  conflicts: string[] = [];

  private channelAvailable = new Map<string, number>();
  private spawnedFlights = new Set<number>();
  /** Seconds a departure waited for a stand where the last flight was still being unloaded */
  private standWaitSec = new Map<number, number>();
  private nextAircraftId = 1;
  private nextRadioId = 1;
  private violationCooldown = new Map<string, number>();
  private journal: JournalAction[] = [];
  private recording: boolean;
  private reports = new Map<string, MovementReport>();
  /** Steps that crews at an airport with controllers are waiting for */
  private requests = new Map<string, OpenRequest>();
  private handingOver = false;

  constructor(level: LevelDef, options: { mode?: ControlMode; radio?: AirportSize; recording?: boolean; safetyMode?: SafetyMode } = {}) {
    this.safetyMode = this.initialSafetyMode = options.safetyMode ?? "consequence";
    this.level = level;
    this.recording = options.recording !== false;
    this.idx = buildAirport(getAirport(level.airportId), level.runwayId, options.radio);
    tuneRadio(this.idx.def.radio?.language);
    this.radioPreset = options.radio;
    const callsigns = new Set<string>();
    const register = registrar(new Rng(challengeSeedHash(`registrations:${level.id}:${level.seed ?? ""}`)), this.idx.def.country === "US" ? "US" : "DE");
    for (const flight of level.flights) {
      if (flight.airline !== flight.callsign && !getType(flight.typeId).light) this.registrations.set(flight.callsign, register(getType(flight.typeId)));
      if (!Number.isFinite(flight.atMin) || flight.atMin < 0 || callsigns.has(flight.callsign)) throw new Error(T.error.flightPlan(flight.callsign));
      callsigns.add(flight.callsign);
      this.reports.set(flight.callsign, { callsign: flight.callsign, aircraftId: null, kind: flight.kind, typeId: flight.typeId,
        targetAt: flight.atMin * 60 + (flight.kind === "arr" ? 7 : 8) * 60, actualAt: null, serviced: false, transferred: false, closed: false, delays: emptyDelays() });
      if (flight.kind === "dep" && flight.standId) {
        const stand = this.idx.stands.get(flight.standId);
        if (!stand || !standFits(stand, flight.typeId)) throw new Error(T.error.standType(flight.callsign, flight.standId));
      }
      if (flight.kind === "arr") {
        const names = [flight.entryFix ?? this.idx.def.arrival.entryFix, ...(flight.arrivalRoute ?? [this.idx.def.arrival.iafFix])];
        if (names.some((name) => !this.idx.fixes.has(name)) || flight.arrivalRoute?.length === 0) throw new Error(T.error.route(flight.callsign));
      }
    }
    this.temperatureC = temperatureOf(level);
    this.windDirDeg = level.wind.dirDeg;
    this.windKt = level.wind.speedKt;
    this.windGustKt = level.wind.gustKt ?? level.wind.speedKt;
    this.operations = new OperationsManager(level);
    this.gliders = level.gliders?.length ? new GliderField(this.idx, level) : null;
    checkRules(this.idx.def); checkFlights(this.idx.def, level);
    this.unattended = isUnattended(this.idx.def, level.startClockMin);
    this.visitors = level.helicopters?.length || level.jumps?.length ? new VisitorField(this.idx, level) : null;
    this.rng = new Rng(level.seed ? challengeSeedHash(level.seed) : level.id.length * 7919 + level.flights.length * 104729);
    this.mode = options.mode ?? "assisted";
    this.startedAt = this.runPredecessor();
  }

  /** Deterministic, so replays and saved games reproduce the same situation. */
  private runPredecessor(): number {
    const handover = this.level.handover;
    if (!handover) return 0;
    if (!(handover.predecessorUntilMin >= 0 && handover.atMin >= handover.predecessorUntilMin && handover.atMin < this.level.durationMin)) throw new Error(T.error.handover(this.level.id));
    const recording = this.recording;
    this.recording = false;
    this.safetyMode = "guarded"; this.handingOver = true;
    const ticks = Math.round(handover.atMin * 60 / TICK), botTicks = Math.round(handover.predecessorUntilMin * 60 / TICK);
    for (let i = 0; i < ticks; i++) { this.step(); if (i % 20 === 0 && i < botTicks) botTick(this); }
    this.recording = recording; this.handingOver = false;
    this.safetyMode = this.initialSafetyMode;
    this.systemLine(T.event.handover);
    return this.time;
  }

  // ---------- SimEnv ----------

  aircraftList(): Aircraft[] {
    return [...this.aircraft.values()];
  }

  /** Powered traffic and gliders. Rules of the runway only look at `aircraftList`. */
  everyone(): Aircraft[] { return [...this.aircraft.values(), ...this.gliders?.gliders ?? [], ...this.visitors?.list ?? []]; }
  get visibilityM(): number { return weatherAt(this.level, this.time).visibilityM; }
  get clockMin(): number { return this.level.startClockMin + this.time / 60; }
  /** Who answers for traffic that never uses the runway */
  private side(ac: Aircraft): GliderField | VisitorField | null { return ac.glider ? this.gliders : ac.visitor ? this.visitors : null; }
  find(id: string | null): Aircraft | undefined { return id === null ? undefined : this.aircraft.get(id) ?? this.gliders?.gliders.find((ac) => ac.id === id) ?? this.visitors?.list.find((ac) => ac.id === id); }

  say(seat: Seat, callsign: string, text: string): void {
    const ac = this.aircraftList().find((item) => item.callsign === callsign), station = this.stationFor(seat, ac);
    // On a shared frequency a crew report keeps everybody else waiting for a moment.
    if (station && station.roles.length + Number(this.idx.radio.service === "info") > 1) this.channelAvailable.set(station.id, Math.max(this.time, this.channelAvailable.get(station.id) ?? 0) + 3);
    this.radio.push({ id: this.nextRadioId++, t: this.time, seat, station: station?.id, callsign, text, tone: "cmd" });
    if (this.radio.length > 240) this.radio.splice(0, this.radio.length - 240);
  }

  private stationFor(seat: Seat, ac?: Aircraft) {
    return seat === "SYS" ? undefined : this.idx.radio.station(seat, { standId: ac?.standId });
  }

  private systemLine(text: string): void {
    this.radio.push({ id: this.nextRadioId++, t: this.time, seat: "SYS", callsign: "—", text, tone: "event" });
  }

  notify(text: string, tone: "warn" | "danger"): void {
    this.alerts.push({ id: this.nextRadioId++, text, tone, t: this.time });
    if (this.alerts.length > 6) this.alerts.shift();
    this.radio.push({ id: this.nextRadioId++, t: this.time, seat: "SYS", callsign: "—", text, tone: tone === "danger" ? "warn" : "event" });
  }

  countLanding(ac: Aircraft): void {
    if (ac.scored.landed) return;
    ac.scored.landed = true;
    this.score.landings += 1;
    this.recordMovement(ac);
    this.lastRunwayUse = { callsign: ac.callsign, typeId: ac.typeId, at: this.time };
    this.score.totalDelaySec += Math.max(0, this.time - ac.scheduledMovementAt);
    this.event(ac, "landing", T.event.landing, 12);
    this.notify(T.event.landed(ac.callsign), "warn");
  }

  countTakeoff(ac: Aircraft): void {
    if (ac.scored.departed) return;
    ac.scored.departed = true;
    this.score.takeoffs += 1;
    this.recordMovement(ac);
    this.lastRunwayUse = { callsign: ac.callsign, typeId: ac.typeId, at: this.time };
    this.score.totalDelaySec += Math.max(0, this.time - ac.scheduledMovementAt);
    this.event(ac, "takeoff", T.event.takeoff, 6);
    if (ac.excused && this.time - ac.excused.plannedAt <= ON_TIME_SEC) this.event(ac, "service", T.event.madeUp, ON_TIME_POINTS);
    this.notify(T.event.tookOff(ac.callsign), "warn");
  }

  countGoAround(ac: Aircraft): void {
    this.score.goArounds += 1;
    this.event(ac, "goAround", T.event.goAround, 0);
  }

  countService(ac: Aircraft): void {
    const report = this.reports.get(ac.callsign); if (report) report.serviced = true;
    this.score.serviced += 1;
    this.event(ac, "service", T.event.service(ac.standId), 4);
  }

  countHandoff(ac: Aircraft): void {
    if (ac.controller === "DEP") { this.score.departuresTransferred += 1; const report = this.reports.get(ac.callsign); if (report) report.transferred = true; }
    this.event(ac, "handoff", T.event.handoff(ac.controller), 0);
  }

  countRequest(ac: Aircraft, answered: boolean, text = answered ? T.event.answered : T.event.unanswered): void {
    if (answered) this.score.requests += 1; else this.score.requestsMissed += 1;
    this.event(ac, "handoff", text, answered ? 3 : -5);
    if (!answered) this.notify(`${ac.callsign}: ${text}`, "warn");
  }

  countRuling(ac: Aircraft, granted: boolean): void {
    const right = ac.pilot!.allowed === granted;
    this.rulings.push({ callsign: ac.callsign, question: ac.pilot!.question ?? "landing", granted, allowed: ac.pilot!.allowed });
    this.score.requests += 1; if (!right) this.score.ruleErrors += 1;
    const text = right ? T.event.ruledRight : T.event.ruledWrong[ac.pilot!.question ?? "landing"][ac.pilot!.allowed ? "allowed" : "banned"];
    this.event(ac, right ? "handoff" : "violation", text, right ? 8 : -15);
    if (!right) this.notify(`${ac.callsign}: ${text}`, "danger");
  }

  countTouchAndGo(ac: Aircraft): void {
    // Every round takes its time. It is not a delay.
    ac.scheduledMovementAt = this.time + 7 * 60; const report = this.reports.get(ac.callsign); if (report) report.targetAt = ac.scheduledMovementAt;
    this.lastRunwayUse = { callsign: ac.callsign, typeId: ac.typeId, at: this.time };
    this.event(ac, "landing", T.event.touchAndGo, 4); this.notify(`${ac.callsign}: ${T.event.touchAndGo}`, "warn");
  }

  countDiverted(ac: Aircraft): void {
    this.score.diverted += 1; const report = this.reports.get(ac.callsign); if (report) report.closed = true;
    this.event(ac, "handoff", T.event.diverted, 0); this.notify(`${ac.callsign}: ${T.event.diverted}`, "warn");
  }

  operationEvent(text: string): void {
    this.events.push({ id: this.nextRadioId++, t: this.time, aircraftId: "", callsign: "OPS", kind: "operation", text, points: 0 });
  }

  private event(ac: Aircraft, kind: SimEvent["kind"], text: string, points: number): void {
    this.score.points += points;
    this.events.push({ id: this.nextRadioId++, t: this.time, aircraftId: ac.id, callsign: ac.callsign, kind, text, points });
  }

  private recordMovement(ac: Aircraft): void {
    const report = this.reports.get(ac.callsign);
    if (!report) return;
    report.actualAt = this.time;
    const accounted = Object.values(report.delays).reduce((sum, value) => sum + value, 0);
    report.delays[delayReason(ac, false)] += Math.max(0, this.time - report.targetAt - accounted);
  }

  /** Waiting for the weather is not a delay: fog operations at airports with controllers, no visual flight at airfields. */
  private excuseWeather(): void {
    if (!this.level.sky) return;
    const { visibilityM } = this, before = weatherAt(this.level, this.time - TICK).visibilityM;
    for (const [limit, text] of this.idx.radio.service === "info" ? [[VFR_M, T.event.sightVfr]] as const : [[600, T.event.sightJets], [1000, T.event.sightTurboprops]] as const) {
      if (before >= limit !== visibilityM >= limit) this.notify(text(limit, visibilityM >= limit), "warn");
    }
    for (const ac of this.aircraft.values()) if (visibilityM < (ac.pilot ? landingMinimumM(ac.typeId) : LOW_M) && !ac.scored.landed && !ac.scored.departed) {
      ac.scheduledMovementAt += TICK; if (ac.excused) ac.excused.plannedAt += TICK; const report = this.reports.get(ac.callsign); if (report) report.targetAt += TICK;
    }
  }

  private updateDelays(): void {
    for (const report of this.reports.values()) {
      if (report.closed || report.actualAt !== null || this.time <= report.targetAt) continue;
      const ac = report.aircraftId ? this.aircraft.get(report.aircraftId) : undefined;
      const blocked = !!ac && (ac.phase === "hold_short" || ac.phase === "approach") && !!runwayBlockReason(this, ac);
      report.delays[delayReason(ac, blocked)] += Math.min(TICK, this.time - report.targetAt);
    }
  }

  addViolation(ac: Aircraft, reason: string, points: number): void {
    this.score.violations += 1;
    this.event(ac, "violation", reason, -points);
    this.notify(`${ac.callsign}: ${reason}`, "danger");
  }

  occupyRunway(ac: Aircraft): void {
    this.runwayOccupantId ??= ac.id;
  }

  vacateRunway(ac: Aircraft): void {
    if (this.runwayOccupantId === ac.id) this.runwayOccupantId = this.aircraftList().find((a) => a.id !== ac.id && (["lineup", "takeoff", "landing"].includes(a.phase) || runwayTraffic(this).includes(a)))?.id ?? null;
  }

  assignStand(ac: Aircraft): string | null {
    const used = new Set<string>();
    for (const other of this.aircraft.values()) {
      if (other.id !== ac.id && other.standId && this.occupiesStand(other)) used.add(other.standId);
    }
    const fits = this.idx.def.stands.filter((s) => !used.has(s.id) && s.use !== "dep" && standFits(s, ac.typeId));
    // Small aircraft leave the big stands to those who need them.
    return ((getType(ac.typeId).light && fits.find((s) => s.size === "S")) || fits[0])?.id ?? null;
  }

  /** Departures occupy a stand until pushback has cleared it; arrivals reserve theirs while taxiing in. */
  private occupiesStand(ac: Aircraft): boolean {
    if (ac.phase === "done") return false;
    if (ac.kind === "dep") {
      const stand = this.idx.stands.get(ac.standId ?? "");
      if (ac.phase === "parked" || ac.phase === "pushback" || ac.phase === "taxi_ready") return true;
      if (ac.phase !== "taxi_out" || !stand) return false;
      // Inbound and outbound traffic share the ST→AP→B corridor. A stand is released once the departing tail has cleared all of it,
      // so an arrival cannot meet a departure still waiting at AP head-on.
      const apronId = this.idx.adjacency.get(stand.node)?.find((edge) => this.idx.nodes.get(edge.to)?.kind === "apron")?.to;
      const joinId = this.idx.adjacency.get(apronId ?? "")?.find((edge) => this.idx.nodes.get(edge.to)?.kind === "taxi")?.to ?? this.idx.adjacency.get(apronId ?? "")?.find((edge) => edge.to !== stand.node)?.to;
      const join = this.idx.nodes.get(joinId ?? "")?.pos;
      if (!join) return true;
      const axis = sub(join, stand.pos), lengthSquared = dot(axis, axis);
      const t = lengthSquared ? Math.max(0, Math.min(1, dot(sub(ac.pos, stand.pos), axis) / lengthSquared)) : 0;
      return dist(ac.pos, { x: stand.pos.x + axis.x * t, y: stand.pos.y + axis.y * t }) < ac.lengthM / 2 + 25;
    }
    return ac.phase === "taxi_in" || ac.phase === "taxi_ready" || ac.phase === "parked";
  }

  finish(ac: Aircraft): void {
    const report = this.reports.get(ac.callsign); if (report) report.closed = true;
    releaseGround(ac, this);
    this.vacateRunway(ac);
    if (this.selectedId === ac.id) this.selectedId = null;
    ac.phase = "done";
    this.aircraft.delete(ac.id);
    this.runwayPlan.sync(this);
  }

  // ---------- Main loop ----------

  step(): void {
    if (this.status !== "running") return;
    tuneRadio(this.idx.def.radio?.language);
    this.time += TICK;

    this.operations.update(this);

    const away = isUnattended(this.idx.def, this.clockMin); if (away !== this.unattended) { this.unattended = away; this.notify(away ? T.event.unattended : T.event.attended, "warn"); }
    this.spawnDue();
    this.excuseWeather();
    this.updateDelays();
    this.flushRadio();
    for (const ac of this.aircraftList()) { if (this.status !== "running") break; ac.lastPos = { ...ac.pos }; completeHandoff(ac, this); stepAircraft(ac, this); completeHandoff(ac, this); if (this.aircraft.has(ac.id)) syncController(ac, this); }
    this.gliders?.step(this);
    if (this.visitors) { this.visitors.step(this); if (!this.find(this.selectedId)) this.selectedId = null; }
    if (this.status === "running" && Math.round(this.time / TICK) % 10 === 0) { stepStations(this); this.trackRequests(); }
    this.checkCollisions();
    if (this.status !== "running") return;
    this.updateConflicts();
    this.checkSector();
    this.checkParked();
    this.runwayPlan.sync(this);
    if (this.radio.length > 240) this.radio.splice(0, this.radio.length - 240);
    this.alerts = this.alerts.filter((a) => this.time - a.t < 90);

    if (this.time >= this.level.durationMin * 60) {
      this.status = "finished";
      this.systemLine(T.event.shiftOver);
    } else if (this.spawnedFlights.size === this.level.flights.length &&
      this.score.serviced + this.score.takeoffs + this.score.diverted >= this.level.flights.length &&
      (this.mode === "assisted" || this.aircraftList().every((ac) => ac.kind === "arr" || ac.controller === "DEP"))) {
      this.status = "finished";
      this.systemLine(this.level.lesson ? T.event.lessonDone : T.event.allDone);
    }
  }

  private spawnDue(): void {
    const flights = this.level.flights;
    for (let flightIndex = 0; flightIndex < flights.length; flightIndex++) {
      const f = flights[flightIndex]!;
      if (this.spawnedFlights.has(flightIndex) || this.time < f.atMin * 60) continue;
      if (f.kind === "arr" && this.idx.radio.service === "control" && isNight(this.clockMin) && !nightApproach(this.idx.def)) {
        // Approach control already sends them elsewhere. At an airfield with radio service the player decides.
        this.spawnedFlights.add(flightIndex); this.score.diverted += 1; this.reports.get(f.callsign)!.closed = true; this.systemLine(T.event.nightClosed(f.callsign)); continue;
      }
      if (this.aircraft.size >= this.level.maxAircraft) break;

      const standId = f.standId ?? this.idx.def.stands.find((s) => !this.isStandTaken(s.id) && standFits(s, f.typeId))?.id;
      if (f.kind === "dep" && (!standId || this.isStandTaken(standId))) {
        if ([...this.aircraft.values()].some((ac) => ac.standId === standId && ac.kind === "arr" && ac.phase === "parked")) this.standWaitSec.set(flightIndex, (this.standWaitSec.get(flightIndex) ?? 0) + TICK);
        continue;
      }
      const id = `ac${this.nextAircraftId++}`;
      if (f.kind === "dep") {
        const ac = spawnDeparture(this, {
          id,
          callsign: f.callsign,
          airline: f.airline,
          typeId: f.typeId,
          kind: "dep",
          standId: standId ?? null,
        });
        if (!ac) {
          this.spawnedFlights.add(flightIndex);
          continue;
        }
        this.aircraft.set(ac.id, ac);
        this.systemLine(T.event.parkedAt(ac.callsign, getType(ac.typeId).name, ac.standId));
      } else {
        const ac = spawnArrival(this, {
          id,
          callsign: f.callsign,
          airline: f.airline,
          typeId: f.typeId,
          kind: "arr",
          standId: null,
          entryFix: f.entryFix,
          arrivalRoute: f.arrivalRoute,
          circuits: f.circuits,
          quiet: f.quiet,
          initialAltFt: f.initialAltFt,
          initialSpeedKt: f.initialSpeedKt,
        });
        this.aircraft.set(ac.id, ac);
        this.systemLine(T.event.inbound(ac.callsign, getType(ac.typeId).name, Math.round(distanceToThreshold(this.idx, ac.pos) / 1000)));
      }
      // The target time follows the planned request, so delays caused by occupied stands or the traffic cap still count.
      const spawned = this.aircraft.get(id);
      if (spawned) { spawned.scheduledMovementAt = f.atMin * 60 + (f.kind === "arr" ? 7 : 8) * 60; const report = this.reports.get(f.callsign)!; report.aircraftId = id;
        if (f.kind === "dep") {
          const { boardSec } = drawTurnaround(this.level, f), late = boardSec + (this.standWaitSec.get(flightIndex) ?? 0);
          if (boardSec) spawned.turnaround = { stage: "boarding", startedAt: this.time, endsAt: this.time + boardSec };
          if (late) { spawned.excused = { plannedAt: spawned.scheduledMovementAt }; spawned.scheduledMovementAt += late; report.targetAt += late; }
        }
      }
      this.spawnedFlights.add(flightIndex);
    }
  }

  private isStandTaken(standId: string): boolean {
    for (const ac of this.aircraft.values()) {
      if (ac.standId === standId && this.occupiesStand(ac)) return true;
    }
    return false;
  }

  private flushRadio(): void {
    for (const ac of this.everyone()) {
      const p = ac.pendingClearance;
      if (!p) continue;
      const urgent = ["goAround", "cancelLanding", "hold"].includes(p.command.kind);
      if (!p.sent && this.time >= p.startsAt) {
        this.radio.push({ id: this.nextRadioId++, t: this.time, endsAt: p.readbackAt - .4, channel: p.station, station: p.station, seat: p.seat, callsign: ac.callsign, text: p.radio, tone: p.warning ? "warn" : "cmd", ...(urgent && { urgent }) });
        p.sent = true;
      }
      if (!p.pilotSent && this.time >= p.readbackAt) {
        this.radio.push({ id: this.nextRadioId++, t: this.time, endsAt: p.commitAt, channel: p.station, seat: "PILOT", callsign: ac.callsign, text: p.readback, tone: "readback", ...(urgent && { urgent }) });
        p.pilotSent = true;
      }
      if (this.time >= p.commitAt - 1e-6) {
        ac.pendingClearance = null;
        const result = this.side(ac)?.command(ac.id, p.command, this, true) ?? executeCommand(this, ac, p.command);
        if (!result.ok) { this.systemLine(T.event.notExecuted(ac.callsign, result.reason)); this.notify(`${ac.callsign}: ${result.reason}`, "danger"); }
        else if (result.warning) this.notify(`${ac.callsign}: ${result.warning}`, "warn");
      }
    }
  }

  /** Once a second: how long has everybody been waiting for the next step? Lessons and the shift before the handover have no deadline. */
  private trackRequests(): void {
    if (this.idx.radio.service === "info" || this.level.lesson || this.handingOver) return;
    for (const id of this.requests.keys()) if (!this.aircraft.has(id)) this.requests.delete(id);
    for (const ac of this.aircraft.values()) {
      const known = this.requests.get(ac.id); if (ac.pendingClearance) { if (known) this.requests.delete(ac.id); continue; }
      const key = ac.airHolding || ac.holding || ac.turnaround || ac.phase === "approach" && !ac.approach?.established ? undefined : recommendedCommand(this, ac)?.key;
      if (!key) { if (known) known.active = false; continue; }
      if (known?.key !== key) {
        const limitSec = requestLimit(key, ac, distanceToThreshold(this.idx, ac.pos));
        if (limitSec === undefined) this.requests.delete(ac.id); else this.requests.set(ac.id, { key, limitSec, openSec: 0, active: true, missed: false }); continue;
      }
      known.active = true; known.openSec += 1;
      if (known.openSec >= known.limitSec && !known.missed) { known.missed = true; this.countRequest(ac, false, T.event.overdue); }
    }
  }

  /** How long the player still has to answer this flight. Nothing if it is not waiting for the player. */
  answerTime(ac: Aircraft): AnswerTime | null {
    if (this.status !== "running" || ac.pendingClearance || this.unattended && !ac.glider) return null;
    const until = (limitSec: number, since: number): AnswerTime => ({ limitSec, leftSec: Math.max(0, limitSec - (this.time - since)) });
    if (ac.glider) return ac.glider.wants ? until(ac.glider.wants === "light" ? WINCH_ANSWER_SEC : LIGHT_OFF_ANSWER_SEC, ac.glider.askedAt) : null;
    if (ac.visitor) return ac.visitor.wants ? until(VISITOR_ANSWER_SEC, ac.visitor.askedAt) : null;
    if (ac.pilot) return ac.pilot.requestedAt !== null && !ac.pilot.informed && !ac.pilot.missed ? until(ANSWER_SEC, ac.pilot.requestedAt) : null;
    const open = this.requests.get(ac.id); return open?.active ? { limitSec: open.limitSec, leftSec: Math.max(0, open.limitSec - open.openSec) } : null;
  }

  private updateConflicts(): void {
    // Radar separation is a rule of controlled airspace. Under visual rules pilots keep clear themselves.
    if (this.idx.radio.service === "info") return;
    const found = findAirConflicts(this.aircraftList());
    this.conflicts = found.map((c) => c.key);
    for (const c of found) {
      if (!c.severe) continue;
      const last = this.violationCooldown.get(c.key) ?? -999;
      if (this.time - last <= 90) continue;
      this.violationCooldown.set(c.key, this.time);
      this.addViolation(c.a, T.event.lostSeparation(c.b.callsign), 15);
    }
  }

  private checkCollisions(): void {
    const aircraft = this.aircraftList();
    const inspection = this.operations.snapshot().find((event) => event.kind === "inspection" && event.stage === "active");
    if (inspection) {
      const vehicle = inspectionVehiclePose(inspection, this.time);
      const hit = aircraft.find((ac) => hitsGroundObstacle(ac, vehicle, this.idx.def.elevationM));
      if (hit) { this.failShift(hit, T.event.hitVehicle); return; }
    }
    const pair = findCollision(aircraft);
    if (pair) this.failShift(pair[0], T.event.collision(pair[1].callsign));
  }

  failShift(ac: Aircraft, reason: string): void {
    if (this.status !== "running") return;
    this.failureReason = `${ac.callsign}: ${reason}`;
    this.status = "failed";
    this.addViolation(ac, reason, 100);
    this.systemLine(T.event.failed(this.failureReason));
  }

  setSafetyMode(mode: SafetyMode): PlanChangeResult {
    if (mode !== "guarded" && mode !== "consequence") return { ok: false, reason: T.reject.safetyMode };
    if (this.status !== "running") return { ok: false, reason: T.reject.shiftEnded };
    if (this.safetyMode === mode) return { ok: true };
    this.safetyMode = mode;
    if (this.recording) this.journal.push({ tick: Math.round(this.time / TICK), aircraftId: "", callsign: "SYS", kind: "safety", mode });
    return { ok: true };
  }

  private checkSector(): void {
    for (const ac of findSectorViolations(this.aircraftList())) {
      this.addViolation(ac, T.event.leftSector, 8);
      this.finish(ac);
    }
  }

  private checkParked(): void {
    for (const ac of findParkedToRemove(this.aircraftList(), this.time)) this.finish(ac);
  }

  // ---------- Player actions ----------

  /** Seconds behind schedule, up to the movement itself or to now. Negative is early, undefined for traffic without a schedule. */
  latenessSec(callsign: string): number | undefined { const report = this.reports.get(callsign); return report && (report.actualAt ?? this.time) - report.targetAt; }
  reportOf(callsign: string): Readonly<MovementReport> | undefined { return this.reports.get(callsign); }

  /**
   * Whether a powered aircraft has a noise certificate. Undefined where the airfield has no rule about it. Whoever wants to fly
   * circuits brings it along in the flight plan, everybody else has one more often than not, always the same for a registration.
   */
  noiseCertificate(callsign: string): boolean | undefined {
    if (!this.idx.def.rules?.trainingCircuits?.quietOnly?.length) return undefined;
    const flight = this.level.flights.find((item) => item.callsign === callsign); if (!flight || !getType(flight.typeId).light) return undefined;
    return flight.quiet ?? (flight.circuits ? false : challengeSeedHash(`noise:${callsign}`) % 100 < 70);
  }

  /** What is painted on the aircraft. Small ones use it as their callsign too. */
  registrationOf(callsign: string): string { return this.registrations.get(callsign) ?? callsign; }

  pendingFlights() {
    return this.level.flights.filter((_, index) => !this.spawnedFlights.has(index)).sort((a, b) => a.atMin - b.atMin);
  }

  changeRunwayPlan(id: string, action: PlanEdit): PlanChangeResult {
    if (this.status !== "running") return { ok: false, reason: T.reject.shiftOver };
    const result = action === "add" ? this.runwayPlan.add(this, id) : action === "remove" ? this.runwayPlan.remove(this, id) : this.runwayPlan.move(this, id, action === "up" ? -1 : 1);
    if (result.ok && this.recording) this.journal.push({ tick: Math.round(this.time / TICK), aircraftId: id, callsign: this.aircraft.get(id)!.callsign, kind: "plan", action });
    return result;
  }

  startInspection(id: string): PlanChangeResult {
    if (this.status !== "running") return { ok: false, reason: T.reject.shiftOver };
    const result = this.operations.startInspection(this, id);
    if (result.ok && this.recording) this.journal.push({ tick: Math.round(this.time / TICK), aircraftId: "", callsign: "OPS", kind: "operation", operationId: id });
    return result;
  }

  commandOptions(ac: Aircraft): CommandOption[] {
    if (this.unattended && !ac.glider) return [];
    return this.side(ac)?.options(ac.id) ?? availableCommands(ac, this);
  }

  issue(acId: string, cmd: Command): CommandResult {
    if (this.status !== "running") return { ok: false, reason: T.reject.shiftOver };
    const ac = this.find(acId);
    if (!ac) return { ok: false, reason: T.reject.noAircraft };
    if (ac.pendingClearance) return { ok: false, reason: T.reject.talking };
    if (this.unattended && !ac.glider) return { ok: false, reason: T.reject.unattended };
    const reason = this.notMine(ac, cmd); if (reason) return { ok: false, reason };
    // At a real airport the stand decides which way the nose points, so that everybody on the radio says the same.
    if (cmd.kind === "pushback" && this.idx.def.scenery && ac.standId) cmd = { ...cmd, hdg: pushbackNose(this, ac.standId) };
    const result = this.side(ac)?.command(ac.id, cmd, this, false) ?? previewCommand(this, ac, cmd);
    if (result.ok) {
      if (this.recording) this.journal.push({ tick: Math.round(this.time / TICK), aircraftId: acId, callsign: ac.callsign, kind: "command", command: structuredClone(cmd) });
      const seat = result.seat ?? seatOf(cmd);
      const readback = readbackText(ac, cmd, this), station = this.stationFor(seat, ac)?.id ?? seat;
      const startsAt = Math.max(this.time, this.channelAvailable.get(station) ?? 0);
      const duration = transmissionSeconds(ac, cmd, this);
      const readbackAt = startsAt + duration.controller + .4;
      const commitAt = readbackAt + duration.readback;
      this.channelAvailable.set(station, commitAt + .3);
      ac.pendingClearance = { command: structuredClone(cmd), startsAt, readbackAt, commitAt, seat, station, radio: result.radio, readback, warning: result.warning, sent: false, pilotSent: false };
      this.flushRadio();
    }
    return result;
  }

  /** Instructions need a controller. At an airfield there is none, and an external approach unit keeps its arrivals. */
  private notMine(ac: Aircraft, cmd: Command): string | undefined {
    if (this.side(ac)) return undefined;
    const informing = ["fieldInfo", "traffic", "permit"].includes(cmd.kind), { radio } = this.idx;
    if (radio.service === "info") return informing ? undefined : T.reject.noControl;
    if (informing) return T.reject.infoOnly;
    return radio.externalApproach && ac.kind === "arr" && ac.controller === "APP" ? T.reject.externalApproach : undefined;
  }

  /** Repeats a logged action, for replays and saved games. */
  applyAction(action: JournalAction): PlanChangeResult | CommandResult {
    if (action.kind === "command") return this.issue(action.aircraftId, action.command);
    if (action.kind === "operation") return this.startInspection(action.operationId);
    if (action.kind === "safety") return this.setSafetyMode(action.mode);
    return this.changeRunwayPlan(action.aircraftId, action.action);
  }

  select(id: string | null): void {
    this.selectedId = this.find(id) ? id : null;
  }

  exportReplay(): ReplayRecord {
    return { version: 2, level: structuredClone(this.level), mode: this.mode, radio: this.radioPreset, safetyMode: this.initialSafetyMode, endedAt: this.time, actions: structuredClone(this.journal) };
  }

  snapshot(): SimState {
    const aircraft = this.everyone().map((a) => {
      const route = a.route ? makeRoute(a.route.points.map((p) => ({ ...p }))) : null;
      if (route && a.route) route.minS = a.route.minS;
      return { ...a, pendingClearance: a.pendingClearance ? structuredClone(a.pendingClearance) : null, pendingHandoff: a.pendingHandoff ? { ...a.pendingHandoff } : null, pos: { ...a.pos }, lastPos: { ...a.lastPos }, pilot: a.pilot ? { ...a.pilot, known: [...a.pilot.known] } : null, scored: { ...a.scored }, ...(a.glider && { glider: { ...a.glider } }), ...(a.visitor && { visitor: { ...a.visitor } }), approach: a.approach ? { ...a.approach } : null, route };
    });
    return {
      time: this.time,
      status: this.status,
      safetyMode: this.safetyMode,
      failureReason: this.failureReason,
      aircraft,
      radio: this.radio.slice(-60).map((line) => ({ ...line })),
      selectedId: this.selectedId,
      score: { ...this.score },
      runwayOccupant: this.runwayOccupantId,
      runwayOccupants: runwayTraffic(this).map((a) => a.id),
      conflicts: [...this.conflicts],
      alerts: this.alerts.slice(-4).map((alert) => ({ ...alert })),
      clockMin: this.level.startClockMin + Math.floor(this.time / 60),
      movementsTarget: this.level.targetMovements,
      movementsTotal: this.level.flights.length,
      events: this.events.map((event) => ({ ...event })),
      runwayPlan: this.runwayPlan.snapshot(this),
      movementReports: [...this.reports.values()].map((report) => ({ ...report, delays: { ...report.delays } })),
      weather: { dirDeg: this.windDirDeg, speedKt: this.windKt, gustKt: this.windGustKt },
      operations: this.operations.snapshot(),
    };
  }
}
