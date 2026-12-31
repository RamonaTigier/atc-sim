import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fmtClock, phaseLabel } from "../format";
import { distanceToThreshold } from "../sim/airport";
import { arrivalETA, attentionFor } from "../sim/awareness";
import { stripPlan } from "../sim/flight-plan";
import { pressureOf } from "../sim/load";
import { weatherAt } from "../sim/sky";
import { COLUMNS, bayOf, type Bay, type FinalBay } from "../sim/strip-bays";
import { inDanger, stripStates, wantsAttention, type StripState } from "../sim/strip-state";
import type { Aircraft, SimState } from "../sim/types";
import type { World } from "../sim/world";
import { AnswerBar } from "./answer-bar";
import { atisAt } from "./atis";
import { fmtPressure, fmtSight, windText } from "./environment-bar";
import { DispatchSummary, fmtDuration } from "./experience";
import { stationTitle } from "./station-title";
import { AircraftSign, NoiseSign, PhaseSign, StateBar, phaseSignOf } from "./strip-signs";
import { T } from "../i18n";

const NOTES = "final-vector.notes", MOST = 2_000;
interface Notes { shift: string; text: string }
const readNotes = (shift: string): string => { try { const saved = JSON.parse(localStorage.getItem(NOTES) ?? "null") as Notes | null; return saved?.shift === shift && typeof saved.text === "string" ? saved.text.slice(0, MOST) : ""; } catch { return ""; } };
/** For the player's own notes. They belong to one shift, the next one starts with an empty field. */
function BoardNotes({ shift }: { shift: string }) {
  const [text, setText] = useState(() => readNotes(shift)); useEffect(() => setText(readNotes(shift)), [shift]);
  return <label className="board-notes"><span>{T.board.notes}</span><textarea value={text} maxLength={MOST} rows={2} placeholder={T.board.notesHint} onChange={(event) => { const next = event.target.value; setText(next); try { localStorage.setItem(NOTES, JSON.stringify({ shift, text: next } satisfies Notes)); } catch { /* Stays until the shift is closed. */ } }} /></label>;
}

/** Runway, wind, visibility and pressure in the short form of an ATIS, with its letter where there is one */
function BoardAtis({ world, snap }: { world: World; snap: SimState }) {
  const station = world.idx.radio.stations.find((item) => item.roles.includes("ATIS")), atis = atisAt(world.level, snap.time);
  return <div className="board-atis"><b>{station ? T.atis.title(atis.letter) : T.board.info}</b><span>{T.board.runway(world.idx.runway.id)}</span><span>{windText(world, snap)}</span><span>{fmtSight(weatherAt(world.level, snap.time).visibilityM)}</span><span>{fmtPressure(pressureOf(world.level), world.idx.def.country === "US")}</span></div>;
}

/** Two lines: who, and what the flight is doing. Everything else, and every call, belongs into the command strip at the bottom. */
function Strip({ ac, world, snap, states, blink, onPick }: { ac: Aircraft; world: World; snap: SimState; states: StripState[]; blink: boolean; onPick: () => void }) {
  const plan = stripPlan(world, ac), eta = arrivalETA(ac, world.idx), attention = attentionFor(ac, world.idx, world.mode), time = world.answerTime(ac), phase = phaseLabel(ac);
  const blocked = ac.controller === "TWR" && (ac.phase === "hold_short" || ac.phase === "approach") ? world.operations.blockReason(world, ac) : undefined, conflict = snap.conflicts.some((pair) => pair.split("|").includes(ac.id));
  const note = blocked ?? (attention.priority > 0 ? attention.text : ""), about = [`${phase}${note ? `. ${note}` : ""}`, `${ac.typeId} · ${plan.from} → ${plan.to}`].join("\n");
  return <div className={`row ${ac.id === snap.selectedId ? "sel" : ""} ${conflict ? "conflict" : ""}`} data-callsign={ac.callsign} onClick={onPick}>
    <StateBar states={states} blink={blink} />
    <button className="row-pick" data-pick={ac.id} aria-pressed={ac.id === snap.selectedId} aria-label={`${T.common.select(ac.callsign)}. ${phase}${note ? `. ${note}` : ""}`} title={about}>
      <span className="row-line row-head"><AircraftSign typeId={ac.typeId} /><span className="cs">{ac.callsign}<small>{ac.glider || ac.visitor ? "" : ac.kind === "arr" ? "↙" : "↗"}</small></span><NoiseSign has={world.noiseCertificate(ac.callsign)} /></span>
      <span className="row-line"><PhaseSign sign={phaseSignOf(ac)} /><span className="ph">{T.board.short(phase)}</span><span className="rt">{time ? fmtDuration(time.leftSec) : eta !== null ? fmtDuration(eta) : ["parked", "pushback", "taxi_in"].includes(ac.phase) ? ac.standId ?? "" : ""}</span></span>
    </button>
    <AnswerBar time={time} />
  </div>;
}

/** Flight strips in two columns with four bays. A strip moves to the next bay by itself as soon as its flight gets there. */
export function StripBoard({ snap, world, shift, onPick, upcoming, finalBay }: { finalBay: FinalBay; snap: SimState; world: World; shift: string; onPick: (id: string) => void; upcoming: boolean }) {
  const [filter, setFilter] = useState("ALL"), [seen, setSeen] = useState<Record<string, string>>({});
  useEffect(() => { setFilter("ALL"); setSeen({}); }, [world]);
  const stationOf = (ac: Aircraft) => ac.controller === "DEP" ? undefined : world.idx.radio.station(ac.controller, { standId: ac.standId })?.id;
  // Gliders waiting their turn are only in the picture, the board stays short.
  const listed = snap.aircraft.filter((ac) => ac.glider?.stage !== "queued"), shown = listed.filter((ac) => filter === "ALL" || stationOf(ac) === filter), close = inDanger(world, snap.aircraft, snap.conflicts), pending = world.pendingFlights().slice(0, 3);
  const strips = shown.map((ac) => ({ ac, bay: bayOf(ac, finalBay), states: stripStates(ac, world, close), priority: attentionFor(ac, world.idx, world.mode).priority, distance: distanceToThreshold(world.idx, ac.pos) })).sort((a, b) => Number(a.states[0] === "done") - Number(b.states[0] === "done") || b.priority - a.priority || a.distance - b.distance);
  // The chosen strip stays in sight when it moves to another bay or place, and keeps the keyboard focus it had.
  const board = useRef<HTMLDivElement>(null), focused = useRef<string | null>(null), chosen = strips.find((item) => item.ac.id === snap.selectedId), place = chosen && `${chosen.ac.id} ${chosen.bay} ${strips.filter((item) => item.bay === chosen.bay).indexOf(chosen)}`;
  useLayoutEffect(() => {
    const button = chosen && board.current?.querySelector<HTMLElement>(`[data-pick="${CSS.escape(chosen.ac.id)}"]`); if (!button) return;
    if (focused.current === chosen.ac.id && document.activeElement === document.body) button.focus({ preventScroll: true });
    const row = button.closest<HTMLElement>(".row")!, list = row.closest<HTMLElement>(".bay-strips")!, box = row.getBoundingClientRect(), frame = list.getBoundingClientRect();
    if (box.top < frame.top) list.scrollTop -= frame.top - box.top; else if (box.bottom > frame.bottom) list.scrollTop += box.bottom - frame.bottom;
  }, [place]);
  // A click ends the blinking until something changes.
  const pick = (id: string, states: readonly StripState[]) => { setSeen((old) => ({ ...old, [id]: states.join() })); onPick(id); };
  const bay = (id: Bay) => { const mine = strips.filter((item) => item.bay === id); return <section key={id} className="bay" data-bay={id} aria-label={T.board.bay[id]}><h3>{T.board.bay[id]}<span>{mine.length}</span></h3><div className="bay-strips">{mine.map(({ ac, states }) => <Strip key={ac.id} ac={ac} world={world} snap={snap} states={states} blink={wantsAttention(states) && seen[ac.id] !== states.join()} onPick={() => pick(ac.id, states)} />)}</div></section>; };
  return <div className="panel flights"><div className="panel-title"><span>{T.board.title}</span><div className="seat-tabs">{["ALL", ...world.idx.radio.own.map((station) => station.id).reverse()].map((seat) => <button key={seat} title={stationTitle(world, seat)} className={filter === seat ? "on" : ""} onClick={() => setFilter(seat)}>{seat === "ALL" ? T.flights.all : seat}<span>{listed.filter((ac) => seat === "ALL" || stationOf(ac) === seat).length}</span></button>)}</div></div>
    <BoardAtis world={world} snap={snap} />
    <DispatchSummary world={world} onPick={onPick} />
    <div className="flight-rows" ref={board} onFocus={(event) => { focused.current = (event.target as HTMLElement).dataset.pick ?? null; }} onBlur={(event) => { if (event.relatedTarget) focused.current = null; }}>{COLUMNS.map((bays) => <div key={bays[0]} className="bay-column">{bays.map(bay)}</div>)}</div>
    {upcoming && <div className="schedule"><div className="group-label">{T.flights.upcoming}</div>{pending.length ? pending.map((flight) => <div key={flight.callsign} className="schedule-row"><span>{fmtClock(world.level.startClockMin + flight.atMin)}</span><b><AircraftSign typeId={flight.typeId} />{flight.callsign}</b><span>{flight.kind === "arr" ? T.common.arrival : T.common.departure}</span></div>) : <div className="empty">{T.flights.noMore}</div>}</div>}
    <BoardNotes shift={shift} />
  </div>;
}
