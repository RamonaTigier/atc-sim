import { RULING_KEYS, keyLabel, withKeys } from "./key-text";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fmtAlt, fmtClock, fmtDist, fmtHdg, fmtSpd, phaseLabel } from "../format";
import { distanceToThreshold } from "../sim/airport";
import { arrivalETA, attentionFor, predictConflicts } from "../sim/awareness";
import { improvesAt, landingMinimumM, LOW_M, PATIENCE_SEC, sightStage, VFR_M, weatherAt } from "../sim/sky";
import { conditionsFor, departureWindowEstimates, sightRules, wakeRemaining } from "../sim/runway";
import { onBoard, payloadKg } from "../sim/load";
import { isWet, landingRollM, takeoffRollM } from "../sim/performance";
import type { Aircraft, Command, CommandOption, SimState } from "../sim/types";
import { unseenTraffic } from "../sim/commands";
import { landingRule, trainingRule } from "../sim/rules";
import { dropSec } from "../sim/visitors";
import { airspeed } from "../sim/aircraft";
import { getType } from "../data/aircraft-types";
import type { RadioAudio } from "./audio";
import { atisAt, atisText } from "./atis";
import { AccessButton } from "./accessibility";
import { spokenText } from "./speech";
import type { World } from "../sim/world";
import type { ViewMode } from "../views/scene3d";
import { recommendedCommand } from "../sim/flow";
import { DispatchSummary, FlightSteps, fmtDuration } from "./experience";
import { OperationBoard } from "./operations";
import { clockOf, runwayWind } from "../sim/operations";
import { DepartureOpportunity } from "./decisions";
import { AircraftSign, NoiseSign, StateBar } from "./strip-signs";
import { inDanger, stripStates, wantsAttention, type StripState } from "../sim/strip-state";
import { T, radioLanguage } from "../i18n";
import { GAME } from "../about";

export function Metric({ label, value }: { label: string; value: string }) {
  return <div className="metric"><span>{label}</span><b>{value}</b></div>;
}

export function TopBar(props: { snap: SimState; paused: boolean; speed: number; view: ViewMode; onPause: () => void; onSpeed: (speed: number) => void; onView: (view: ViewMode) => void; onBack: () => void; onHelp: () => void; onOptions: () => void; editing: boolean; onLayout: () => void; onReset: () => void; onAdvance: () => void; canAdvance: boolean; sound: ReactNode; quality: "low" | "balanced" | "high"; onQuality: () => void; focused: boolean; onFocus: () => void; onSafety: () => void; readOnly?: boolean; hasTower: boolean }) {
  // The bar may need more than one row, with large text for example. Everything below starts where it ends.
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = document.documentElement, observer = new ResizeObserver(() => requestAnimationFrame(() => { if (bar.current) root.style.setProperty("--bar-height", `${bar.current.offsetHeight}px`); }));
    observer.observe(bar.current!); return () => { observer.disconnect(); root.style.removeProperty("--bar-height"); };
  }, []);
  return <header className="topbar" ref={bar}>
    <button className="ghost exit-button" onClick={props.onBack}>{T.top.exit}</button><span className="top-brand">{GAME.name.toUpperCase()}<small>{GAME.subtitle.toUpperCase()}</small></span>
    <div className="clock">{fmtClock(props.snap.clockMin)}</div>
    <div className="stat movements" title={T.top.movementsGoal(props.snap.movementsTarget)}><b>{props.snap.score.landings + props.snap.score.takeoffs}/{props.snap.movementsTotal}</b><span>{T.top.movements}</span></div>
    <div className="stat"><b>{props.snap.score.points}</b><span>{T.top.points}</span></div>
    <div className={`stat ${props.snap.score.violations ? "bad" : ""}`}><b>{props.snap.score.violations}</b><span>{T.top.violations}</span></div>
    <div className="spacer" /><div className="toolbar-group time-controls"><button className="ghost" onClick={props.onPause}>{props.paused ? T.top.resume : T.top.pause}</button>
    {[1, 2, 4].map((speed) => <button key={speed} title={T.top.speed(speed)} className={`ghost ${props.speed === speed ? "on" : ""}`} onClick={() => props.onSpeed(speed)}>{speed}×</button>)}
    </div><button className="advance-button ghost" disabled={!props.canAdvance} title={props.canAdvance ? T.top.advanceTitle : T.top.advanceBlocked} onClick={props.onAdvance}>{T.top.advance}</button>
    <div className="toolbar-group camera-controls">{(props.hasTower ? ["tower", "overview", "follow", "top"] as const : ["tower", "follow", "top"] as const).map((view) => <button key={view} title={withKeys(T.top.viewTitle[view])} className={`ghost ${props.view === view ? "on" : ""}`} onClick={() => props.onView(view)}>{T.top.view[view === "tower" && !props.hasTower ? "overview" : view]}</button>)}</div>
    <button className={`ghost focus-button ${props.focused ? "on" : ""}`} aria-pressed={props.focused} title={withKeys(T.top.focusTitle)} onClick={props.onFocus}>{T.top.focus}</button>
    <button className={`ghost safety-toggle ${props.snap.safetyMode === "guarded" ? "on" : ""}`} role="switch" aria-checked={props.snap.safetyMode === "guarded"} disabled={props.readOnly || props.snap.status !== "running"} title={props.snap.safetyMode === "guarded" ? T.top.safetyOn : T.top.safetyOff} onClick={props.onSafety}>{T.top.safety(props.snap.safetyMode === "guarded")}</button>
    <button className="ghost" onClick={props.onHelp}>{T.top.help}</button><AccessButton docked /><button className="ghost options-button" title={T.options.open} aria-label={T.options.open} onClick={props.onOptions}>⚙</button>
    <button className={`ghost ${props.editing ? "on" : ""}`} onClick={props.onLayout}>{props.editing ? T.top.layoutDone : T.top.layout}</button>
    {props.editing && <button className="ghost" onClick={props.onReset}>{T.top.layoutReset}</button>}
    {props.sound}<button className="ghost quality-button" onClick={props.onQuality}>{T.top.quality(props.quality)}</button>
  </header>;
}

export function FlightList({ snap, world, onPick }: { snap: SimState; world: World; onPick: (id: string) => void }) {
  const [filter, setFilter] = useState("ALL");
  const stationOf = (ac: Aircraft) => ac.controller === "DEP" ? undefined : world.idx.radio.station(ac.controller, { standId: ac.standId })?.id;
  useEffect(() => setFilter("ALL"), [world]);
  // Gliders waiting their turn are only in the picture, the list stays short.
  const listed = snap.aircraft.filter((ac) => ac.glider?.stage !== "queued");
  const sorted = [...listed].filter((ac) => filter === "ALL" || stationOf(ac) === filter).sort((a, b) => attentionFor(b, world.idx, world.mode).priority - attentionFor(a, world.idx, world.mode).priority || distanceToThreshold(world.idx, a.pos) - distanceToThreshold(world.idx, b.pos));
  const pending = world.pendingFlights().slice(0, 3);
  // A click ends the blinking until something changes.
  const [seen, setSeen] = useState<Record<string, string>>({}); useEffect(() => setSeen({}), [world]);
  const close = inDanger(world, snap.aircraft, snap.conflicts), pick = (id: string, states: readonly StripState[]) => { setSeen((old) => ({ ...old, [id]: states.join() })); onPick(id); };
  return <div className="panel flights"><div className="panel-title"><span>{T.flights.title}</span><span>{T.flights.count(listed.length)}</span></div>
    <div className="seat-tabs">{["ALL", ...world.idx.radio.own.map((station) => station.id).reverse()].map((seat) => <button key={seat} title={stationTitle(world, seat)} className={filter === seat ? "on" : ""} onClick={() => setFilter(seat)}>{seat === "ALL" ? T.flights.all : seat}<span>{listed.filter((ac) => seat === "ALL" || stationOf(ac) === seat).length}</span></button>)}</div>
    <DispatchSummary world={world} onPick={onPick} />
    <div className="flight-rows">{sorted.length === 0 && <div className="empty">{T.flights.empty}</div>}{sorted.map((ac) => {
      const attention = attentionFor(ac, world.idx, world.mode); const eta = arrivalETA(ac, world.idx);
      const operational = ac.controller === "TWR" && (ac.phase === "hold_short" || ac.phase === "approach") ? world.operations.blockReason(world, ac) : undefined;
      const conflict = snap.conflicts.some((c) => c.split("|").includes(ac.id));
      const states = stripStates(ac, world, close);
      return <button key={ac.id} className={`row ${ac.id === snap.selectedId ? "sel" : ""} ${conflict ? "conflict" : ""}`} onClick={() => pick(ac.id, states)}>
        <StateBar states={states} blink={wantsAttention(states) && seen[ac.id] !== states.join()} /><AircraftSign typeId={ac.typeId} />
        <span className="cs">{ac.callsign}<small>{ac.glider || ac.visitor ? "" : ac.kind === "arr" ? "↙" : "↗"}</small><NoiseSign has={world.noiseCertificate(ac.callsign)} /></span><span className="ty">{ac.typeId} · {ac.controller === "DEP" ? "DEP" : stationOf(ac) ?? ac.controller}</span>
        <span className="ph">{phaseLabel(ac)}</span><span className="rt">{eta === null ? ac.kind === "arr" ? ac.standId ?? "" : fmtAlt(ac.altM) : `ETA ${fmtDuration(eta)}`}</span>
        {attention.priority > 0 && <span title={operational} className={`row-action ${attention.priority >= 60 ? "urgent" : ""}`}>{operational ? operational.split(", ")[0] : attention.text}</span>}
      </button>;
    })}</div>
    <div className="schedule"><div className="group-label">{T.flights.upcoming}</div>{pending.length ? pending.map((flight) => <div key={flight.callsign} className="schedule-row"><span>{fmtClock(world.level.startClockMin + flight.atMin)}</span><b><AircraftSign typeId={flight.typeId} />{flight.callsign}</b><span>{flight.kind === "arr" ? T.common.arrival : T.common.departure}</span></div>) : <div className="empty">{T.flights.noMore}</div>}</div>
  </div>;
}

/** "Turm + Boden · 118.505 MHz" */
function stationTitle(world: World, id: string): string | undefined {
  const station = world.idx.radio.stations.find((item) => item.id === id);
  return station && T.station.title(station.roles.map((role) => T.station.name(role)).join(" + "), station.mhz);
}

export function RadioLog({ snap, world, audio }: { snap: SimState; world: World; audio: RadioAudio }) {
  const baseClock = world.level.startClockMin, { radio } = world.idx, atisStation = radio.stations.find((station) => station.roles.includes("ATIS"));
  const atis = atisStation && atisAt(world.level, snap.time);
  const playAtis = () => audio.sampling ? audio.stopSample() : audio.sample({ id: 0, callsign: "ATIS", speaker: "crew", report: true, urgent: false, text: spokenText(atisText(atis!, radio.callName, world.idx.runway.id, baseClock)), seconds: null });
  const ref = useRef<HTMLDivElement>(null); const follow = useRef(true);
  useEffect(() => { if (ref.current && follow.current) ref.current.scrollTop = ref.current.scrollHeight; }, [snap.radio.at(-1)?.id]);
  const live = snap.radio.filter((line) => line.endsAt !== undefined && line.t <= snap.time && line.endsAt > snap.time);
  return <div className="panel radio"><div className="panel-title"><span>{T.radioLog.title}</span><span className="radio-stations">{radio.own.map((station) => <i key={station.id} title={stationTitle(world, station.id)}>{station.id} {station.mhz}</i>)}</span></div>
    {atis && <div className="atis" title={atisText(atis, radio.callName, world.idx.runway.id, baseClock)}><b>{T.atis.title(atis.letter)}</b><span>{atisStation.mhz}</span><button className="ghost" onClick={playAtis}>{audio.sampling ? `■ ${T.atis.stop}` : `▶ ${T.atis.play}`}</button></div>}
    {live.map((line) => <div key={line.id} className="radio-live"><b>{line.channel} · {line.seat === "PILOT" ? T.radioLog.pilot : radio.service === "info" ? T.radioLog.info : T.radioLog.controller}</b><span>{line.callsign} · {Math.ceil(line.endsAt! - snap.time)}s</span><progress max={line.endsAt! - line.t} value={snap.time - line.t} /></div>)}
    <div className="radio-body" tabIndex={0} role="region" aria-label={T.radioLog.title} ref={ref} onScroll={() => { const el = ref.current!; follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 30; }}>
      {snap.radio.map((line) => <div key={line.id} className={`line ${line.tone}`}><span className="t">{fmtClock(baseClock + Math.floor(line.t / 60))}</span><span className="from">{line.seat === "PILOT" ? line.seat : line.station ?? line.seat}</span><span className="txt" lang={line.seat === "SYS" ? undefined : radioLanguage()}>{line.callsign !== "—" ? `${line.callsign} ` : ""}{line.text}</span></div>)}
    </div>
  </div>;
}

const sightM = (world: World) => Math.round(world.visibilityM / 50) * 50;
const better = (world: World, neededM: number) => clockOf(world, improvesAt(world.level, world.time, neededM));

/** Visibility now, where it is heading, and what it means for clearances */
function SightStatus({ world }: { world: World }) {
  const now = world.visibilityM, next = weatherAt(world.level, world.time + 180).visibilityM; if (now >= 10_000 && next >= 10_000) return null;
  const info = world.idx.radio.service === "info", stage = sightStage(now), { decisionM, spacingNm } = sightRules(world), km = T.common.decimal(decisionM / 1000);
  const rule = info ? now < VFR_M ? T.status.sightVfr(better(world, VFR_M)) : "" : stage === "low" ? T.status.sightLow(km, spacingNm, better(world, LOW_M)) : stage === "reduced" ? T.status.sightReduced(km, spacingNm) : "";
  return <div className={`sight-status ${info ? now < VFR_M ? "low" : "" : stage}`} role="status"><b>{T.status.sight(T.atis.sight(now / 1000), next > now * 1.05 ? 1 : next < now * .95 ? -1 : 0)}</b>{rule && <span>{rule}</span>}</div>;
}

export function guidanceFor(ac: Aircraft, world: World): string {
  if (ac.glider) {
    const waiting = world.aircraftList().filter((other) => other.phase === "hold_short").map((other) => other.callsign).join(", ");
    return ac.blockedBy ? T.guide.blocked(ac.blockedBy) : ac.glider.wants === "light" ? T.guide.gliderReady(waiting, world.gliders!.inTheWay(world, 2600)?.callsign) : ac.glider.wants === "off" ? T.guide.gliderOff : ac.glider.stage === "cleared" ? T.guide.gliderCleared : T.guide.glider;
  }
  const clock = fmtClock(Math.floor(world.clockMin)), others = (phases: string[]) => world.aircraftList().filter((other) => other.kind === "dep" && phases.includes(other.phase)).map((other) => other.callsign).join(", ");
  if (ac.visitor) {
    const { kind, stage, wants, count } = ac.visitor;
    if (wants === "drop") return T.guide.drop(dropSec(count), world.visitors!.inTheWay(world)?.callsign, others(["hold_short"]), others(["taxi_out", "taxi_ready"]));
    return ac.blockedBy ? T.guide.blocked(ac.blockedBy) : kind === "heli" ? wants ? wants === "depart" ? T.guide.heliDepart : T.guide.heliRequest : T.guide.heli : stage === "cleared" ? T.guide.dropCleared : T.guide.jump;
  }
  if (ac.kind === "dep" && ac.turnaround) return T.guide.boarding;
  if (ac.pilot?.diverting) return T.guide.diverting;
  if (ac.blockedBy === T.ground.sight) return T.guide.waitingSight(better(world, landingMinimumM(ac.typeId)));
  if (ac.pilot?.question && ac.pilot.requestedAt !== null && !ac.pilot.informed && !ac.pilot.missed) {
    const type = getType(ac.typeId), limit = landingMinimumM(ac.typeId);
    if (ac.pilot.question === "weather") return T.guide.rulingWeather(clock, sightM(world), limit, better(world, limit), PATIENCE_SEC / 60);
    return ac.pilot.question === "landing" ? T.guide.ruling(clock, landingRule(world.idx.def, world.level)) : T.guide.rulingCircuits(clock, ac.pilot.circuitsLeft, type.name, type.light?.massKg ?? 0, ac.pilot.quiet, trainingRule(world.idx.def));
  }
  if (ac.pilot?.weatherSince != null) return T.guide.waitingWeather(better(world, landingMinimumM(ac.typeId)));
  if (ac.pilot?.circuitsLeft && ac.pilot.informed && !unseenTraffic(ac, world).length) return T.guide.training(ac.pilot.circuitsLeft);
  const { radio } = world.idx, mhz = (role: "GND" | "TWR" | "DEP") => radio.mhz(role, { standId: ac.standId });
  if (ac.pilot && !ac.blockedBy) return ac.controller === "DEP" ? T.guide.departed : !ac.pilot.informed && !ac.pilot.missed && ac.pilot.requestedAt !== null ? T.guide.pilotRequest : unseenTraffic(ac, world).length ? T.guide.pilotTraffic : T.guide.pilot;
  if (radio.externalApproach && ac.kind === "arr" && ac.controller === "APP") return T.guide.external;
  const shared = radio.same("GND", "TWR", { standId: ac.standId });
  if (ac.blockedBy) return T.guide.blocked(ac.blockedBy);
  const minimum = landingMinimumM(ac.typeId), { decisionM } = sightRules(world);
  if (ac.kind === "arr" && world.visibilityM < minimum && (ac.phase === "arrival" || ac.phase === "approach")) return T.guide.sightArrival(sightM(world), minimum, better(world, minimum));
  if (ac.airHolding) return T.guide.airHolding;
  if (ac.phase === "approach" && !ac.landCleared && decisionM && ac.approach?.established && (ac.controller === "TWR" || world.mode === "assisted" || radio.same("APP", "TWR"))) return T.guide.decision(T.common.decimal(decisionM / 1000));
  switch (ac.phase) {
    case "arrival": return T.guide.arrival;
    case "approach": return ac.landCleared ? T.guide.landCleared : !ac.approach?.established ? radio.same("APP", "TWR") ? T.guide.interceptingShared : T.guide.intercepting : ac.controller === "APP" && world.mode === "standard" ? T.guide.contactTower(mhz("TWR")) : T.guide.clearLanding;
    case "parked": return ac.controller === "DEL" ? T.guide.delivery : ac.kind === "dep" ? T.guide.parkedDep : T.guide.parkedArr;
    case "pushback": return T.guide.pushback;
    case "taxi_ready": return ac.kind === "arr" && ac.controller !== "GND" && world.mode === "standard" ? T.guide.contactGround(mhz("GND")) : T.guide.taxiReady;
    case "taxi_out": return ac.holding ? T.guide.taxiHolding : shared ? T.guide.taxiOutShared : T.guide.taxiOut;
    case "hold_short": return ac.controller !== "TWR" && world.mode === "standard" ? T.guide.holdShortContact(mhz("TWR")) : T.guide.holdShort;
    case "lineup": return ac.takeoffPending ? T.guide.lineupCleared : T.guide.lineup;
    case "landing": return T.guide.landing;
    case "taxi_in": return world.runwayOccupantId === ac.id ? T.guide.vacating : T.guide.taxiIn;
    case "departure": return ac.controller === "DEP" ? T.guide.departed : radio.has("DEP") ? T.guide.departure(mhz("DEP")) : T.guide.leaving;
    default: return T.guide.fallback;
  }
}

/** "1,8 t", or kilograms for small aircraft */
const fmtMass = (kg: number, light: boolean) => light ? `${kg} kg` : `${T.common.decimal(kg / 1000)} t`;
/** What is on board and what it does to the ground roll */
function LoadLine({ ac, world }: { ac: Aircraft; world: World }) {
  const { load } = ac; if (!load) return null;
  const now = onBoard({ ...ac, load }, world.time), type = getType(ac.typeId), small = !type.load?.landingKg, conditions = conditionsFor(world, ac), wet = isWet(conditions.rain), arriving = ac.kind === "arr", rolls = !!type.takeoffRollM && !ac.visitor;
  const over = arriving ? ac.scored.landed : ac.scored.departed, rollM = rolls && !over ? Math.round((arriving ? landingRollM(ac.typeId, conditions) : takeoffRollM(ac.typeId, conditions)) / 10) * 10 : 0;
  const item = (label: string, title: string, value: string) => <span title={title}><i>{label}</i> <b>{value}</b></span>;
  return <div className="strip-load">
    {item(T.strip.pax, T.strip.paxTitle, `${now.pax}/${load.seats}${small && !load.pax ? ` ${T.strip.pilotOnly}` : ""}`)}
    {!!type.load?.freightKg && item(T.strip.freight, T.strip.freightTitle, fmtMass(now.freightKg, small))}
    {!!type.load?.mailKg && item(T.strip.mail, T.strip.mailTitle, fmtMass(now.mailKg, small))}
    {item(T.strip.payload, T.strip.payloadTitle, fmtMass(payloadKg(now), small))}
    {item(!rolls ? T.strip.mass : arriving ? T.strip.massLanding : T.strip.massTakeoff, `${Math.round(load.massKg / type.load!.maxKg * 100)} %`, fmtMass(load.massKg, small))}
    {rollM > 0 && item(arriving ? T.strip.rollLanding : T.strip.rollTakeoff, T.strip.rollTitle(conditions.temperatureC, wet), `${rollM} m`)}
    {ac.turnaround && <em>{T.strip[ac.turnaround.stage](fmtDuration(Math.max(0, ac.turnaround.endsAt - world.time)))}</em>}
  </div>;
}

export function CommandStrip({ ac, snap, world, options, onCmd, onPlanRoute }: { ac: Aircraft; snap: SimState; world: World; options: CommandOption[]; onCmd: (cmd: Command) => void; onPlanRoute: () => void }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [ac.id]);
  const recommended = recommendedCommand(world, ac);
  const advanced = [T.group.vector, T.group.altitude, T.group.speed];
  const groups = new Map<string, CommandOption[]>(); for (const option of options) if (option.key !== recommended?.key && (expanded || !advanced.includes(option.group) && option.command.kind !== "pushback")) groups.set(option.group, [...groups.get(option.group) ?? [], option]);
  const blocked = options.find((option) => option.disabledReason && (option.tone === "primary" || option.key === "takeoff"));
  const warning = options.find((option) => option.warning)?.warning;
  const pending = ac.pendingClearance;
  const delay = Math.max(0, world.time - ac.scheduledMovementAt);
  // Where nobody gives clearances there is nothing to weigh up, only traffic to know about.
  const atRunway = ac.kind === "dep" && ["hold_short", "lineup"].includes(ac.phase), info = world.idx.radio.service === "info", next = info && atRunway ? departureWindowEstimates(world, ac).sort((a, b) => a.arrivalInSec - b.arrivalInSec)[0] : undefined;
  const showOpportunity = !info && ac.kind === "dep" && (ac.phase === "hold_short" || ac.phase === "lineup");
  const states = stripStates(ac, world, inDanger(world, snap.aircraft, snap.conflicts)), registration = world.registrationOf(ac.callsign);
  return <div className="strip"><div className="strip-info"><div className="strip-head"><StateBar states={states} /><AircraftSign typeId={ac.typeId} /><b>{ac.callsign}</b>{registration !== ac.callsign && <span className="registration" title={T.signs.registration}>{registration}</span>}<NoiseSign has={world.noiseCertificate(ac.callsign)} /><span>{ac.typeId} · {ac.controller === "DEP" ? "DEP" : world.idx.radio.station(ac.controller, { standId: ac.standId })?.id ?? ac.controller}</span><span className="phase">{phaseLabel(ac)}</span></div><div className="strip-metrics"><Metric label={T.strip.altitude} value={fmtAlt(ac.altM)} /><Metric label={T.strip.speed} value={`${fmtSpd(ac.gs)}kt`} />{getType(ac.typeId).light && ["takeoff", "departure", "arrival", "approach", "landing"].includes(ac.phase) && <Metric label={T.strip.airspeed} value={fmtSpd(airspeed(ac, world))} />}<Metric label={T.strip.heading} value={fmtHdg(ac.hdg)} /><Metric label={T.strip.distance} value={fmtDist(distanceToThreshold(world.idx, ac.pos))} /></div></div><LoadLine ac={ac} world={world} />
    {!ac.glider && !ac.visitor && <div className="command-workflow"><FlightSteps ac={ac} world={world} /><span className={`flight-delay ${delay > 60 ? "late" : ""}`}>{ac.scored.departed || ac.scored.landed ? T.strip.done : delay > 0 ? T.strip.late(fmtDuration(delay)) : T.strip.target(fmtClock(world.level.startClockMin + ac.scheduledMovementAt / 60))}</span></div>}
    {pending ? <div className="clearance-progress" role="status"><b>{world.time < pending.startsAt ? T.strip.waitChannel : world.time < pending.readbackAt ? T.strip.controller : T.strip.readback} · {T.strip.confirmIn(Math.ceil(pending.commitAt - world.time))}</b><span>{T.strip.effective(pending.radio)}</span><progress max={pending.commitAt - pending.startsAt} value={Math.max(0, world.time - pending.startsAt)} /></div> : showOpportunity ? <DepartureOpportunity ac={ac} world={world} /> : <div className={`guidance ${blocked ? "blocked" : warning ? "warning" : ""}`}>{ac.pilot?.question === "circuits" && ac.pilot.requestedAt !== null && !ac.pilot.informed && <NoiseSign has={ac.pilot.quiet} />}{blocked?.disabledReason ?? (warning ? T.strip.risk(warning) : guidanceFor(ac, world))}{info && atRunway && <span className="next-landing"> {next ? T.window.nextLanding(next.callsign, fmtDuration(next.arrivalInSec)) : T.window.noLanding}</span>}</div>}
    {ac.pendingHandoff && <div className="handoff-pending" role="status">{T.strip.handoff(ac.pendingHandoff.controller)}</div>}
    <div className="strip-cmds">{recommended && <button title={recommended.warning} className={`cmd primary recommended-command ${recommended.warning ? "warning" : ""}`} onClick={() => onCmd(recommended.command)}><kbd>{keyLabel("clearance")}</kbd>{recommended.warning ? "⚠ " : ""}{recommended.label}</button>}{options.length === 0 && !ac.glider && !ac.visitor && <span className="none">{T.strip.executing}</span>}{[...groups].map(([group, list]) => <div key={group} className="cmd-group"><span className="gname">{group}</span>{list.map((option) => <button key={option.key} disabled={!!option.disabledReason} title={option.disabledReason ?? option.warning} className={`cmd ${option.tone ?? ""} ${option.warning ? "warning" : ""}`} onClick={() => onCmd(option.command)}>{option.hotkey && <kbd>{keyLabel(RULING_KEYS[option.hotkey]!)}</kbd>}{option.warning ? "⚠ " : ""}{option.label}</button>)}</div>)}{ac.phase === "taxi_ready" && <button disabled={!!pending} className="cmd" onClick={onPlanRoute}>{T.strip.planRoute}</button>}{options.some((option) => (advanced.includes(option.group) || option.command.kind === "pushback") && option.key !== recommended?.key) && <button className={`cmd vector-toggle ${expanded ? "on" : ""}`} aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{ac.phase === "parked" ? expanded ? T.strip.lessPushback : T.strip.otherPushback : expanded ? T.strip.lessVectors : T.strip.vectors}</button>}</div>
  </div>;
}

export function Operations({ world, snap, onPick, onPlan, onInspect, readOnly = false, focusToken = 0 }: { world: World; snap: SimState; onPick: (id: string) => void; onPlan: () => void; onInspect: (id: string) => void; readOnly?: boolean; focusToken?: number }) {
  const occupant = snap.aircraft.find((ac) => ac.id === snap.runwayOccupant || ac.phase === "approach" && ac.landCleared);
  const wake = Math.max(0, ...snap.aircraft.filter((ac) => ac.phase === "hold_short" || ac.phase === "approach" && !ac.landCleared).map((ac) => wakeRemaining(world, ac)));
  const inbound = snap.aircraft.map((ac) => ({ ac, eta: arrivalETA(ac, world.idx) })).filter((item) => item.eta !== null).sort((a, b) => a.eta! - b.eta!).slice(0, 3);
  const predictions = world.idx.radio.service === "info" ? [] : predictConflicts(snap.aircraft, world.windDirDeg, world.windKt);
  const closure = snap.operations.find((event) => event.kind === "inspection" && (event.stage === "active" || event.stage === "pending"));
  const wind = runwayWind(snap.weather, world.idx.runway.hdg);
  return <div className="operations"><div className={`runway-state ${closure ? "closed" : occupant || wake > 0 ? "occupied" : ""}`}><span className="status-dot" /> RWY {world.idx.runway.id} · {closure ? closure.stage === "active" ? T.status.closed(fmtDuration(closure.endsAt! - snap.time)) : T.status.closing : occupant ? `${occupant.callsign} ${occupant.phase === "approach" ? T.status.reserved : T.status.occupied}` : wake > 0 ? T.status.wake(Math.ceil(wake)) : T.status.free}</div>
    {world.gliders?.lightOn && <div className="warning-light" role="status"><i /> {T.status.warningLight(fmtDuration(snap.time - world.gliders.switchedAt))}</div>}
    {world.visitors?.airClosed && <div className="warning-light" role="status"><i /> {T.status.jumpers}</div>}
    {world.unattended && <div className="warning-light" role="status"><i /> {T.status.unattended}</div>}
    <SightStatus world={world} />
    <div className="weather"><span className="wind-arrow" style={{ transform: `rotate(${snap.weather.dirDeg + 180}deg)` }}>↑</span> {T.status.wind} {world.windDirDeg}° / {world.windKt}{snap.weather.gustKt! > world.windKt ? `G${snap.weather.gustKt}` : ""}kt · {T.status.crosswind(T.common.decimal(wind.crosswindKt))} · {world.temperatureC} °C{isWet(weatherAt(world.level, world.time).rain) ? ` · ${T.status.wet}` : ""} · {T.status.remaining(Math.max(0, Math.ceil(world.level.durationMin - snap.time / 60)))}</div>
    <div className="plan-compact">{/* Pilots decide their own order where nobody controls. */ world.idx.radio.service === "control" && <button className="plan-open" onClick={onPlan}>{T.status.plan} <b>{snap.runwayPlan.length || "＋"}</b></button>}{snap.runwayPlan.slice(0, 2).map((entry) => <button key={entry.aircraftId} onClick={() => onPick(entry.aircraftId)}>{entry.position}. {entry.callsign} <span>{entry.kind === "arr" ? "↙" : "↗"}{entry.committed ? ` ${T.status.cleared}` : ""}</span></button>)}{world.level.seed && <span className="seed-label" title={T.status.seedTitle(world.level.seed)}>{T.status.seed} {world.level.seed}</span>}</div>
    {inbound.length > 0 && <div className="arrival-sequence"><span>{T.status.inbound}</span>{inbound.map(({ ac, eta }, i) => <button key={ac.id} onClick={() => onPick(ac.id)}><b>{i + 1}</b> {ac.callsign} <em>{Math.floor(eta! / 60)}:{String(Math.floor(eta! % 60)).padStart(2, "0")}</em></button>)}</div>}
    <OperationBoard world={world} snap={snap} onInspect={onInspect} readOnly={readOnly} focusToken={focusToken} />
    {predictions.slice(0, 1).map((p) => <button key={p.a + p.b} className="prediction-warning" onClick={() => onPick(p.a)}>{T.status.conflict(Math.ceil(p.inSec))}</button>)}
    {snap.alerts.slice(-1).map((alert) => <div key={alert.id} className={`event ${alert.tone}`} role="status">{alert.text}</div>)}
  </div>;
}
