import { SERVICES, type ServiceId } from "../data/weather-services";
import { keyLabel } from "./key-text";
import { fmtClock } from "../format";
import { attentionFor } from "../sim/awareness";
import { recommendedCommand, decisionFlights, flightProgress } from "../sim/flow";
import { aggregateDelays, shiftObjectives, type DelayReason } from "../sim/debrief";
import type { AirportDef, Aircraft, SimState } from "../sim/types";
import type { World } from "../sim/world";
import type { JournalAction, ReplayRecord } from "../sim/journal";
import { useEffect, useRef, useState } from "react";
import { T, language } from "../i18n";

export const fmtDuration = (seconds: number) => { const s = Math.max(0, Math.round(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function describeAction(action: JournalAction): string {
  if (action.kind === "safety") return action.mode === "guarded" ? T.action.safetyOn : T.action.safetyOff;
  if (action.kind === "operation") return T.action.inspection;
  if (action.kind === "plan") return T.action.plan;
  const cmd = action.command;
  if (cmd.kind === "heading") return T.action.heading(cmd.hdg);
  if (cmd.kind === "altitude") return T.action.altitude(cmd.altFt);
  if (cmd.kind === "speed") return T.action.speed(cmd.kt);
  if (cmd.kind === "direct") return T.action.direct(cmd.fix);
  if (cmd.kind === "handoff") return T.action.handoff(cmd.controller);
  if (cmd.kind === "permit") return T.action.permit(cmd.granted);
  if (cmd.kind === "drop") return T.action.drop(cmd.now);
  return T.action[cmd.kind];
}

export function FlightSteps({ ac, world }: { ac: Aircraft; world: World }) {
  const progress = flightProgress(ac, world.idx.radio);
  return <div className="flight-steps" aria-label={T.debrief.steps}>{progress.labels.map((label, i) => <span key={label} className={i < progress.index ? "complete" : i === progress.index ? "current" : ""}><i>{i < progress.index ? "✓" : i + 1}</i>{label}</span>)}</div>;
}

export function DispatchSummary({ world, onPick }: { world: World; onPick: (id: string) => void }) {
  const decisions = decisionFlights(world), next = decisions[0];
  return <div className="dispatch-summary"><div><span className={`dispatch-dot ${decisions.length ? "active" : ""}`} /><b>{decisions.length ? T.flights.todo(decisions.length) : T.flights.allBusy}</b><kbd>{keyLabel("nextRequest")}</kbd></div>
    {next ? <button className="next-decision" onClick={() => onPick(next.id)}><strong>{next.callsign}</strong><span>{recommendedCommand(world, next)?.label ?? (world.commandOptions(next).some((option) => option.hotkey) ? attentionFor(next, world.idx).text : T.flights.check)}</span><em>→</em></button> : <p>{T.flights.idle}</p>}
  </div>;
}

export function ShiftGoals({ snap, world }: { snap: SimState; world: World }) {
  return <div className="shift-goals">{shiftObjectives(snap, world.level.flights.filter((f) => f.kind === "arr").length).map((goal) => <div key={goal.label} className={goal.good ? "good" : ""}><span>{goal.label}</span><b>{goal.value}</b><i><em style={{ width: `${Math.min(1, goal.progress) * 100}%` }} /></i></div>)}</div>;
}

/** Credit for map data with its own license, as the license asks for it. */
export function DataSource({ airport, full = false }: { airport: AirportDef; full?: boolean }) {
  const { source } = airport; if (!source) return null;
  return <>{full && T.source.data(airport.name)}<a className="data-source" href={source.url} target="_blank" rel="noreferrer">{T.source.osm}</a>{full && <>, <a className="data-source" href={source.licenseUrl} target="_blank" rel="noreferrer">{source.license}</a></>}</>;
}

/** The services ask to be named wherever their data is shown. */
export function WeatherSource({ service }: { service: ServiceId }) { return <a className="data-source" href={SERVICES[service].url} target="_blank" rel="noreferrer">{T.source.weather[service]}</a>; }
/** Time of a measurement on the player's own clock, with the date if it is not from today */
export function fmtMeasured(minutes: number): string {
  const at = new Date(minutes * 60_000), time = at.toLocaleTimeString(language(), { timeStyle: "short" });
  return at.toDateString() === new Date().toDateString() ? time : `${at.toLocaleDateString(language(), { dateStyle: "short" })}, ${time}`;
}

/** Drawn from the airport data, north up and always whole: the picture zooms out until runways, taxiways and the buildings beside them fit. */
function MapPreview({ airport, runwayId, evening }: { airport: AirportDef; runwayId: string; evening: boolean }) {
  const { scenery, runways } = airport, runway = runways.find((item) => item.id === runwayId)!, zoom = .335, px = (x: number) => 280 + x * zoom, py = (y: number) => 82 - y * zoom;
  const path = (points: { x: number; y: number }[], closed = true) => `M${points.map((p) => `${px(p.x).toFixed(1)} ${py(p.y).toFixed(1)}`).join("L")}${closed ? "Z" : ""}`;
  const back = (runway.displacedM ?? 0) / Math.hypot(runway.end.x - runway.threshold.x, runway.end.y - runway.threshold.y), start = { x: runway.threshold.x + (runway.threshold.x - runway.end.x) * back, y: runway.threshold.y + (runway.threshold.y - runway.end.y) * back };
  const all = [...runways.flatMap((item) => [item.threshold, item.end]), start, ...scenery!.taxiways.flat(), ...scenery!.aprons.flat(), ...scenery!.buildings.filter(({ outline: [corner] }) => corner && [...scenery!.aprons.flat(), ...airport.stands.map((stand) => airport.nodes.find((node) => node.id === stand.node)!.pos)].some((p) => Math.hypot(p.x - corner.x, p.y - corner.y) < 60)).flatMap((item) => item.outline)], xs = all.map((p) => px(p.x)), ys = all.map((p) => py(p.y));
  const left = Math.min(...xs) - 52, top = Math.min(...ys) - 16, width = Math.max(...xs) + 52 - left, height = Math.max(...ys) + 16 - top;
  return <svg className={`airport-preview ${evening ? "evening" : ""}`} viewBox={[left, top, width, height].map((value) => value.toFixed(1)).join(" ")} preserveAspectRatio="xMidYMid meet" aria-label={T.debrief.preview}>
    {/* Fills the frame beside the airport, whatever shape it has. */}
    <rect x={left - 4000} y={top - 4000} width="9000" height="9000" fill={evening ? "#1d3040" : "#1d3f3d"} />
    {scenery!.woods.map((wood, i) => <path key={i} d={path(wood)} fill={evening ? "#1b2d33" : "#17342f"} />)}
    {scenery!.strips.map((strip, i) => <path key={i} d={path([strip.a, strip.b], false)} stroke="#2d5750" strokeWidth={strip.widthM * zoom} />)}
    {scenery!.aprons.map((apron, i) => <path key={i} d={path(apron)} fill="#55757a" />)}{scenery!.taxiways.map((way, i) => <path key={i} d={path(way, false)} stroke="#55757a" strokeWidth="3.4" fill="none" />)}
    <path d={path([start, runway.end], false)} stroke="#0f2029" strokeWidth="11" /><path d={path([start, runway.end], false)} stroke="#e0ece6" strokeWidth="1" strokeDasharray="9 7" />
    {scenery!.buildings.map((building, i) => <path key={i} d={path(building.outline)} fill={building.kind === "hangar" ? "#a9bfc0" : "#7f979b"} />)}
    {airport.tower && <circle cx={px(airport.tower.pos.x)} cy={py(airport.tower.pos.y)} r="3.4" fill="#efc78c" />}
    {runways.map((item) => { const left = item.threshold.x < 0; return <text key={item.id} x={px(item.threshold.x) + (left ? -48 : 48)} y={py(item.threshold.y) + 5} textAnchor="middle" fill={item.id === runwayId ? "#94e1ce" : "#7d9d9d"} fontSize="13" fontFamily="monospace">{item.id}</text>; })}
  </svg>;
}

export function AirportPreview({ airport, runwayId, evening = false }: { airport: AirportDef; runwayId: string; evening?: boolean }) {
  if (airport.scenery) return <MapPreview airport={airport} runwayId={runwayId} evening={evening} />;
  return <svg className={`airport-preview ${evening ? "evening" : ""}`} viewBox="0 0 560 210" aria-label={T.debrief.preview}><defs><linearGradient id="preview-land" x2="1" y2="1"><stop stopColor={evening ? "#26374a" : "#244a4a"} /><stop offset="1" stopColor="#132a36" /></linearGradient></defs>
    <rect width="560" height="210" fill="url(#preview-land)" /><g opacity=".16" stroke="#97c7c2" strokeWidth="1">{Array.from({ length: 18 }, (_, i) => <path key={i} d={`M${i * 42 - 60} 0l-40 210`} />)}{[25, 65, 105, 145, 185].map((y) => <path key={y} d={`M0 ${y}H560`} />)}</g>
    <g transform="translate(280 105) rotate(-14) translate(-280 -105)"><path d="M50 155H510" stroke="#527774" strokeWidth="42" /><path d="M50 155H510" stroke="#182b36" strokeWidth="24" /><path d="M70 155H490" stroke="#e0ece6" strokeWidth="1.5" strokeDasharray="13 12" />
      <path d="M62 147v16m5-16v16m425-16v16m5-16v16" stroke="#e2eee7" strokeWidth="3" /><text x="465" y="159" fill="#d5e8e5" fontSize="11" fontFamily="monospace">27</text>
      <path d="M82 115H480v32M82 95H460v20M135 115v40m145-40v40m145-40v40" fill="none" stroke="#789c93" strokeWidth="6" /><path d="M82 115H480v32M82 95H460v20" fill="none" stroke="#c5b976" strokeWidth="1" />
      <path d="M115 55H380v22H115z" fill="#a3b8b1" /><path d="M115 55H380" stroke="#d2ded7" strokeWidth="4" />{[140, 190, 240, 290, 340].map((x) => <g key={x}><path d={`M${x} 77v18`} stroke="#9db4b0" strokeWidth="4" /><path d={`M${x} 91v12m-5-6h10`} stroke="#d6ded6" strokeWidth="1.6" /></g>)}
      <circle cx="435" cy="62" r="5" fill="#efc78c" /><path d="M435 62v23" stroke="#9eb8b9" strokeWidth="3" />
    </g><text x="24" y="27" fill="#9ecac5" fontSize="9" letterSpacing="2">KEKS / KESTREL INTERNATIONAL</text><text x="24" y="190" fill="#a9c9c7" fontSize="9" letterSpacing="1">27 • 2,400 M • SINGLE RUNWAY</text><circle cx="526" cy="23" r="3" fill="#94e1ce" />
  </svg>;
}

export function Debrief({ snap, world, onReplay, onExport }: { snap: SimState; world: World; onReplay: () => void; onExport: () => void }) {
  const totals = aggregateDelays(snap.movementReports.filter((report) => report.actualAt !== null)), total = Object.values(totals).reduce((a, b) => a + b, 0);
  const mainCause = (Object.keys(totals) as DelayReason[]).sort((a, b) => totals[b] - totals[a])[0]!;
  const advice = T.debrief.advice[mainCause];
  const delayed = [...snap.movementReports].filter((r) => r.actualAt !== null).sort((a, b) => (b.actualAt! - b.targetAt) - (a.actualAt! - a.targetAt));
  return <div className="debrief"><div className="debrief-heading"><div><b>{T.debrief.title}</b><p>{T.debrief.intro}</p></div><button onClick={onReplay}>{T.debrief.replay}</button><button className="ghost export-replay" onClick={onExport}>{T.debrief.save}</button></div>
    <div className="delay-stack">{(Object.keys(totals) as DelayReason[]).map((key) => totals[key] > .1 && <span key={key} className={`delay-${key}`} style={{ width: `${totals[key] / Math.max(1, total) * 100}%` }} title={`${T.delays[key]} ${fmtDuration(totals[key])}`} />)}</div>
    <div className="delay-legend">{(Object.keys(totals) as DelayReason[]).map((key) => <span key={key}><i className={`delay-${key}`} />{T.delays[key]} <b>{fmtDuration(totals[key])}</b></span>)}</div>
    <div className="movement-review">{delayed.slice(0, 5).map((report) => { const main = (Object.keys(totals) as DelayReason[]).sort((a, b) => report.delays[b] - report.delays[a])[0]!; const late = Math.max(0, report.actualAt! - report.targetAt); return <div key={report.callsign}><b>{report.callsign}</b><span>{report.kind === "arr" ? T.common.landing : T.common.takeoff} {fmtClock(world.level.startClockMin + report.actualAt! / 60)}</span><span>{late > 1 ? T.delays[main] : T.debrief.onTime}</span><em className={late > 1 ? "late" : ""}>{late > 1 ? `+${fmtDuration(late)}` : T.debrief.onTimeTag}</em></div>; })}</div>
    <p className="debrief-coach">{total < 1 ? T.debrief.allOnTime : advice}</p>
  </div>;
}

export function ReplayTransport({ record, start, time, playing, onPlay, onSeek, onClose }: { record: ReplayRecord; start: number; time: number; playing: boolean; onPlay: () => void; onSeek: (t: number) => void; onClose: () => void }) {
  const [draftTime, setDraftTime] = useState<number | null>(null);
  const timer = useRef<number | null>(null), seekRef = useRef(onSeek); seekRef.current = onSeek;
  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);
  function seekDraft(value: number) { setDraftTime(value); if (timer.current !== null) clearTimeout(timer.current); timer.current = window.setTimeout(() => { seekRef.current(value); setDraftTime(null); timer.current = null; }, 80); }
  function flushDraft() { if (timer.current !== null) clearTimeout(timer.current); timer.current = null; if (draftTime !== null) { seekRef.current(draftTime); setDraftTime(null); } }
  const recent = record.actions.filter((action) => action.tick * .1 <= time + .001).at(-1);
  const previous = record.actions.filter((action) => action.tick * .1 < time - .11).at(-1), next = record.actions.find((action) => action.tick * .1 > time + .11);
  return <div className="replay-transport"><div className="replay-heading"><span className="eyebrow">{T.replay.title}</span><b>{fmtClock(record.level.startClockMin + time / 60)}</b><span>{T.replay.count(record.actions.filter((action) => action.tick * .1 <= time + .001).length, record.actions.length)}</span><button onClick={onClose}>{T.replay.back}</button></div>
    <div className="replay-controls"><button onClick={onPlay}>{playing ? T.replay.pause : time >= record.endedAt - .05 ? T.replay.restart : T.replay.play}</button><button onClick={() => onSeek(Math.max(start, time - 60))}>−1′</button><input aria-label={T.replay.time} type="range" min={start} max={Math.round(record.endedAt * 10) / 10} step="0.1" value={draftTime ?? Math.round(time * 10) / 10} onChange={(event) => seekDraft(Number(event.target.value))} onPointerUp={flushDraft} onBlur={flushDraft} /><span>{fmtDuration(time)} / {fmtDuration(record.endedAt)}</span><button onClick={() => onSeek(Math.min(record.endedAt, time + 60))}>＋1′</button></div>
    <div className="replay-action"><p>{recent ? `${recent.callsign} · ${describeAction(recent)}` : T.replay.idle}</p><button disabled={!previous} onClick={() => previous && onSeek(previous.tick * .1)}>{T.replay.previous}</button><button disabled={!next} onClick={() => next && onSeek(next.tick * .1)}>{T.replay.next}</button></div>
  </div>;
}
