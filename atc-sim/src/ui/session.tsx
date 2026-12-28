import type { ReactNode } from "react";
import { GAME } from "../about";
import { getAirport } from "../data/airports";
import { LEVELS } from "../data/levels";
import { fmtClock, realMinutes } from "../format";
import { rateShift } from "../sim/scoring";
import { CHALLENGE_ID, CHALLENGE_VERSION, createChallenge, normalizeChallengeSeed } from "../sim/challenge";
import { AIRPORT_SIZES } from "../sim/frequencies";
import { modeChoice, radioChoice } from "../data/airports";
import type { AirportSize, ControlMode, LevelDef, SimState } from "../sim/types";
import { saveKey, type Saves, type StoredShift } from "./saves";
import type { World } from "../sim/world";
import { Metric } from "./panels";
import { AirportPreview, DataSource, Debrief, ShiftGoals } from "./experience";
import { OperationReview } from "./operations";
import { LANGUAGES, T, language, type Language } from "../i18n";

export interface BestRecord { grade: string; points: number; movements: number; violations: number; delaySec?: number }
export type Records = Record<string, BestRecord>;
/** Other frequencies make a different game, so they have their own best results. */
export const recordKey = (id: string, mode: ControlMode, seed?: string, radio?: AirportSize) => `${id}:${mode}${seed ? `:v${CHALLENGE_VERSION}:${encodeURIComponent(normalizeChallengeSeed(seed))}` : ""}${radio ? `:radio-${radio}` : ""}`;
export function readRecords(): Records {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("final-vector.records.v2") ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, item]) => item && typeof item.grade === "string" && Number.isFinite(item.points) && Number.isFinite(item.movements) && Number.isFinite(item.violations)));
  } catch { return {}; }
}
export function writeRecords(records: Records) { try { localStorage.setItem("final-vector.records.v2", JSON.stringify(records)); } catch { /* Play still works when browser storage is unavailable. */ } }

export function StartScreen({ levelId, mode, records, saves, onResume, seed, onSeed, onNewSeed, onNormalizeSeed, onPick, onMode, onStart, radio, onRadio, sound, voice, onLanguage }: { levelId: string; mode: ControlMode; records: Records; saves: Saves; onResume: (save: StoredShift) => void; seed: string; onSeed: (seed: string) => void; onNewSeed: () => void; onNormalizeSeed: () => void; onPick: (id: string) => void; onMode: (mode: ControlMode) => void; onStart: () => void; radio: AirportSize | undefined; onRadio: (radio: AirportSize | undefined) => void; sound: ReactNode; voice: ReactNode; onLanguage: (language: Language) => void }) {
  const selected = levelId === CHALLENGE_ID ? createChallenge(seed) : LEVELS.find((level) => level.id === levelId)!;
  // Lessons explain the airport's own procedures step by step.
  const radioOf = (level: LevelDef) => radioChoice(level, radio), airport = getAirport(selected.airportId), infoOnly = airport.radio?.service === "info";
  const save = saves[saveKey(levelId, seed, radioOf(selected))];
  const minutes = (level: LevelDef) => realMinutes(level.typicalMin ?? level.durationMin);
  return <div className="overlay menu-overlay"><div className="modal start-modal"><div className="menu-head"><div className="brand">{GAME.name.toUpperCase()}<span>{GAME.subtitle}</span></div><div className="menu-options">{sound}<div className="language-picker" role="group" aria-label={T.language.label}>{LANGUAGES.map((item) => <button key={item.id} lang={item.id} className={item.id === language() ? "on" : ""} aria-pressed={item.id === language()} onClick={() => onLanguage(item.id)}>{item.label}</button>)}</div></div></div><div className="sub">{T.menu.tagline}</div>
    <div className="menu-layout"><div className="cards">{LEVELS.map((level, i) => {
      const best = records[recordKey(level.id, modeChoice(level, mode), level.id === CHALLENGE_ID ? seed : undefined, radioOf(level))];
      return <button key={level.id} className={`card ${levelId === level.id ? "sel" : ""}`} onClick={() => onPick(level.id)}><span className="card-index">{String(i + 1).padStart(2, "0")}</span><div><div className="card-name">{level.name}</div><div className="card-meta">{T.menu.meta(level.lesson ? T.menu.lesson : level.handover ? T.menu.short : T.menu.shift, level.flights.length, minutes(level))}{saves[saveKey(level.id, seed, radioOf(level))] && <span className="save-tag">{T.menu.saved}</span>}</div></div><span className="best-grade">{best?.grade ?? "—"}</span></button>;
    })}</div><div className={`scenario-detail ${selected.seed ? "with-seed" : ""}`}><AirportPreview airport={airport} runwayId={selected.runwayId} evening={selected.startClockMin >= 17 * 60} /><span className="eyebrow">{selected.lesson ? T.menu.lessonTag : T.menu.shiftTag}</span><h2>{selected.name}</h2><p>{selected.description}</p><div className="scenario-stats"><Metric label={T.menu.airport} value={airport.icao} /><Metric label={T.menu.runway} value={selected.runwayId} /><Metric label={T.menu.goal} value={T.menu.goalValue(selected.targetMovements)} /></div>
      {!infoOnly && <div className="mode-picker"><button className={mode === "standard" ? "on" : ""} onClick={() => onMode("standard")}>{T.menu.standard}<span>{T.menu.standardInfo}</span></button><button className={mode === "assisted" ? "on" : ""} onClick={() => onMode("assisted")}>{T.menu.assisted}<span>{T.menu.assistedInfo}</span></button></div>}
      <div className="radio-picker"><label htmlFor="radio-plan">{T.frequencies.label}</label><select id="radio-plan" disabled={selected.lesson || infoOnly} value={radioOf(selected) ?? "own"} onChange={(event) => onRadio(event.target.value === "own" ? undefined : event.target.value as AirportSize)}>{(["own", ...AIRPORT_SIZES] as const).map((id) => <option key={id} value={id}>{T.frequencies[id]}</option>)}</select><p>{infoOnly ? T.frequencies.infoOnly(airport.radio!.stations[0]!.mhz) : selected.lesson ? T.frequencies.lesson : T.frequencies.note[radio ?? "own"]}</p></div>
      <div className="scenario-note">{radioOf(selected) || infoOnly ? null : mode === "standard" ? T.menu.standardNote : T.menu.assistedNote}</div>
      {selected.handover && <div className="scenario-note">{T.menu.handoverNote}</div>}
      {selected.operations && <div className="scenario-operations">{selected.operations.map((event) => <div key={event.id}><b>{fmtClock(selected.startClockMin + event.atMin)}</b><span>{event.name}</span><em>{Math.round(event.durationSec / 60 * 10) / 10}′</em></div>)}<p>{T.menu.operationsNote}</p></div>}
      {selected.seed && <div className="seed-picker"><label htmlFor="challenge-seed">{T.menu.seed} <small>{T.menu.seedNote}</small></label><div><input id="challenge-seed" value={seed} maxLength={40} onChange={(event) => onSeed(event.target.value)} onBlur={onNormalizeSeed} spellCheck={false} /><button onClick={onNewSeed}>{T.menu.newSeed}</button></div><p>{T.menu.seedInfo(fmtClock(selected.startClockMin))}</p></div>}
    </div></div>
    {voice}{save ? <><p className="save-info">{T.menu.saveInfo(fmtClock(save.record.level.startClockMin + save.record.endedAt / 60), `${save.movements}/${selected.targetMovements}`, save.record.mode === "standard" ? T.menu.standard : T.menu.assisted, new Date(save.savedAt).toLocaleString(language(), { dateStyle: "short", timeStyle: "short" }))}</p>
      <div className="save-actions"><button className="primary" onClick={() => onResume(save)}>{T.menu.resume} <span>→</span></button><button className="ghost restart-shift" onClick={onStart}>{T.menu.restart}</button></div></> :
    <button className="primary" onClick={onStart}>{T.menu.start} <span>→</span></button>}<div className="help menu-keys">{T.menu.keys}</div><div className="credits"><b>v{GAME.version}</b> · {T.menu.credits(GAME.developer, GAME.original, GAME.originalAuthor)}{airport.source && <span className="data-credit"><DataSource airport={airport} full /></span>}</div>
  </div></div>;
}

export function Result({ world, snap, onRestart, onMenu, onNext, onReplay, onExport }: { world: World; snap: SimState; onRestart: () => void; onMenu: () => void; onNext?: () => void; onReplay: () => void; onExport: () => void }) {
  const movements = snap.score.landings + snap.score.takeoffs;
  const grade = rateShift(snap.score, world.level, world.mode, world.idx.radio.service);
  const averageDelay = movements ? Math.round(snap.score.totalDelaySec / movements / 60) : 0;
  return <div className="overlay"><div className="modal result"><div className="result-heading"><div className="grade">{snap.status === "failed" ? "×" : grade.grade}</div><div><h2>{snap.status === "failed" ? T.result.failed : world.level.lesson ? T.result.lesson : T.result.title}</h2><div className="sub">{snap.failureReason ?? grade.note} · {world.mode === "standard" ? T.result.standard : T.result.assisted}</div></div></div>
    <div className="result-grid"><Metric label={T.result.movements} value={`${movements}/${snap.movementsTarget}`} /><Metric label={T.result.parked} value={String(snap.score.serviced)} /><Metric label={T.result.incidents} value={String(snap.score.violations)} /><Metric label={T.result.goArounds} value={String(snap.score.goArounds)} /><Metric label={T.result.points} value={String(snap.score.points)} /><Metric label={T.result.delay} value={`${averageDelay}′`} /></div>
    <p className="result-note">{T.result.note}</p>
    <ShiftGoals snap={snap} world={world} />
    <Debrief snap={snap} world={world} onReplay={onReplay} onExport={onExport} />
    <OperationReview world={world} snap={snap} />
    {world.level.seed && <div className="challenge-code">{T.result.seed} <b>{world.level.seed}</b> · {T.result.seedNote(CHALLENGE_VERSION)}</div>}
    <details className="event-details"><summary>{T.result.log(snap.events.length)}</summary><div className="review-events">{snap.events.slice(-24).map((event) => <div key={event.id} className={`review-event ${event.kind}`}><span>{fmtClock(world.level.startClockMin + event.t / 60)}</span><b>{event.callsign}</b><span>{event.text}</span><em>{event.points > 0 ? `+${event.points}` : event.points || ""}</em></div>)}{snap.events.length === 0 && <p>{T.result.empty}</p>}</div></details>
    {snap.aircraft.some((a) => !a.glider && !a.visitor && !["parked", "done"].includes(a.phase) && !(a.phase === "departure" && (a.controller === "DEP" || world.mode === "assisted"))) && <div className="unfinished">{T.result.unfinished}{snap.aircraft.filter((a) => !a.glider && !a.visitor && !["parked", "done"].includes(a.phase) && !(a.phase === "departure" && (a.controller === "DEP" || world.mode === "assisted"))).map((a) => `${a.callsign}${a.phase === "departure" ? T.result.unfinishedHandoff : ""}`).join(", ")}</div>}
    <div className="row-btns">{onNext && <button className="primary" onClick={onNext}>{T.result.next}</button>}<button className={onNext ? "ghost" : "primary"} onClick={onRestart}>{T.result.again}</button><button className="ghost" onClick={onMenu}>{T.result.choose}</button></div>
  </div></div>;
}

export function Help({ onClose }: { onClose: () => void }) {
  return <div className="overlay"><div className="modal help-modal"><h2>{T.help.title}</h2><p>{T.help.intro}</p><div className="help-flow"><b>{T.help.departure}</b><p>{T.help.departureFlow}</p><b>{T.help.arrival}</b><p>{T.help.arrivalFlow}</p></div>{T.help.paragraphs.map((text, i) => <p key={i}>{text}</p>)}<p>{T.help.radio}</p><button className="primary" onClick={onClose}>{T.help.back}</button></div></div>;
}
