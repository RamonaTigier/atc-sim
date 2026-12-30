import { useEffect, useRef, useState } from "react";
import { CLASSIC, REAL_AIRPORTS, getAirport, type AirportId } from "../data/airports";
import { LEVELS } from "../data/levels";
import { fmtClock, realMinutes } from "../format";
import { rateShift } from "../sim/scoring";
import { CHALLENGE_ID, normalizeChallengeSeed } from "../sim/challenge";
import { AIRPORT_SIZES } from "../sim/frequencies";
import { modeChoice, radioChoice } from "../data/airports";
import { SCENARIO_ID, SCENARIO_VERSION, SIGHTS, TRAFFIC, WIND_DIRECTIONS, WIND_SPEEDS, createScenario, createSeedShift, playable, seedAirport, seedLevelId, seedVersion, runwayFor, sightPossible, startTimes, type ScenarioConfig, type Sight, type Traffic } from "../sim/scenario";
import type { AirportSize, ControlMode, LevelDef, SimState } from "../sim/types";
import { saveKey, type Saves, type StoredShift } from "./saves";
import type { World } from "../sim/world";
import { Metric } from "./panels";
import { StripLegend } from "./strip-signs";
import { AirportPicker } from "./airport-picker";
import { SHIFT_FILTERS, readShiftFilter, stillOpen, writeShiftFilter, type ShiftFilter } from "./shift-filter";
import { AirportPreview, DataSource, WeatherSource, fmtMeasured, Debrief, ShiftGoals } from "./experience";
import { OperationReview } from "./operations";
import { Credits, type Screen } from "./menu";
import { withKeys } from "./key-text";
import { DownloadSave, SaveRisk } from "./savegame";
import { T, language } from "../i18n";
import { weatherAccess } from "../data/weather-services";
import { loadLiveWeather, nextAskAt, stationOf } from "./live-weather";

export interface BestRecord { grade: string; points: number; movements: number; violations: number; delaySec?: number }
export type Records = Record<string, BestRecord>;
/** Other frequencies make a different game, so they have their own best results. */
export const recordKey = (id: string, mode: ControlMode, seed?: string, radio?: AirportSize) => `${id}:${mode}${seed ? `:v${id === SCENARIO_ID ? SCENARIO_VERSION : seedVersion(id)}:${encodeURIComponent(normalizeChallengeSeed(seed))}` : ""}${radio ? `:radio-${radio}` : ""}`;
export function readRecords(): Records {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem("final-vector.records.v2") ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter(([, item]) => item && typeof item.grade === "string" && Number.isFinite(item.points) && Number.isFinite(item.movements) && Number.isFinite(item.violations)));
  } catch { return {}; }
}
export function writeRecords(records: Records) { try { localStorage.setItem("final-vector.records.v2", JSON.stringify(records)); } catch { /* Play still works when browser storage is unavailable. */ } }

/** What each screen offers. The player's own scenario comes first, so nobody has to scroll for it. */
export const levelsOn = (screen: Screen, airport: string): string[] => {
  const ready = LEVELS.filter((level) => level.airportId === (screen === "classic" ? CLASSIC : airport)).map((level) => level.id);
  // The original starts with its lessons, so its generators come last. Its seed shift is one of the ready ones.
  return screen === "classic" ? [...ready, SCENARIO_ID] : [SCENARIO_ID, seedLevelId(airport as AirportId), ...ready];
};
/** The first shift that is ready to play */
export const firstOn = (screen: Screen, airport: string): string => { const ids = levelsOn(screen, airport); return ids.find((id) => id !== SCENARIO_ID && !seedAirport(id)) ?? ids.find((id) => id !== SCENARIO_ID)!; };

/** Real weather in the own scenario. It is only loaded when the player asks for it. */
function LiveReadout({ config, busy, onReload }: { config: ScenarioConfig; busy: boolean; onReload: () => void }) {
  const live = config.live!, { live: words } = T.scenario, access = weatherAccess(getAirport(config.airport))!, station = stationOf(config.airport, live), wait = nextAskAt(config.airport), [, wake] = useState(0);
  useEffect(() => { if (wait === null) return; const timer = setTimeout(() => wake((count) => count + 1), Math.max(0, wait - Date.now()) + 50); return () => clearTimeout(timer); }, [wait]);
  return <div className="live-weather"><dl>
    <dt>{words.measured}</dt><dd>{words.at(fmtMeasured(live.measuredAt))}{station && <small>{words.station(station.station, station.distanceKm)}</small>}</dd>
    <dt>{T.status.wind}</dt><dd>{words.wind(live.dirDeg, live.windKt, live.gustKt)}</dd>
    <dt>{T.scenario.sight}</dt><dd>{words.sight(live.visibilityM)}</dd>
    <dt>{words.sky}</dt><dd>{[words.clouds(live.clouds), words.rain(live.rain)].filter(Boolean).join(", ")}</dd></dl>
    <button onClick={onReload} disabled={busy || wait !== null}>↻ {words.reload}</button>
    <p>{wait !== null && <>{words.next(new Date(wait).toLocaleTimeString(language(), { timeStyle: "short" }))} </>}<WeatherSource service={access.service} /></p></div>;
}

/** Time, traffic, wind and visibility. Only mixes that can be played are on offer. */
function ScenarioBuilder({ config, level, onChange }: { config: ScenarioConfig; level: LevelDef; onChange: (config: ScenarioConfig) => void }) {
  const { airport, live } = config, access = weatherAccess(getAirport(airport)), [busy, setBusy] = useState(false), [problem, setProblem] = useState<string | null>(null), current = useRef({ config, onChange }); current.current = { config, onChange };
  useEffect(() => { setProblem(null); setBusy(false); }, [airport]);
  const load = async () => {
    setBusy(true); setProblem(null); const result = await loadLiveWeather(airport), now = current.current; if (now.config.airport !== airport) return;
    setBusy(false); if (result.ok) now.onChange(playable({ ...now.config, live: result.live }));
    else { const wait = nextAskAt(airport); setProblem(T.scenario.live.problem[result.reason](result.live, wait === null ? null : new Date(wait).toLocaleTimeString(language(), { timeStyle: "short" }))); }
  };
  const winds = WIND_SPEEDS.filter((speed) => runwayFor(airport, config.windDirDeg, speed));
  const field = (id: string, label: string, value: string | number, options: { value: string | number; label: string; disabled?: boolean }[], pick: (value: string) => void) => <label htmlFor={`scenario-${id}`}><span>{label}</span><select id={`scenario-${id}`} value={value} onChange={(event) => pick(event.target.value)}>{options.map((item) => <option key={item.value} value={item.value} disabled={item.disabled}>{item.label}</option>)}</select></label>;
  const change = (next: Partial<ScenarioConfig>) => onChange(playable({ ...config, ...next }));
  const notes = [!live && winds.length < WIND_SPEEDS.length && T.scenario.windLimit(level.runwayId), !live && !sightPossible(airport, "fog") && config.sight === "clearing" && T.scenario.fogLimit, level.ppr && T.scenario.hours].filter(Boolean);
  return <div className="scenario-builder"><div className="scenario-fields">
    {field("time", T.scenario.time, config.startClockMin, startTimes(airport).map((clock) => ({ value: clock, label: T.scenario.clock(fmtClock(clock)) })), (value) => change({ startClockMin: Number(value) }))}
    {field("traffic", T.scenario.traffic, config.traffic, TRAFFIC.map((id) => ({ value: id, label: T.scenario.trafficName[id] })), (value) => change({ traffic: value as Traffic }))}
    <label htmlFor="scenario-weather" className="weather-choice"><span>{T.scenario.weather}</span><select id="scenario-weather" value={live ? "live" : "own"} disabled={busy} onChange={(event) => { if (event.target.value === "live") void load(); else { setProblem(null); change({ live: undefined }); } }}><option value="own">{T.scenario.weatherOwn}</option><option value="live" disabled={!access}>{T.scenario.weatherLive}</option></select></label>
    <button onClick={() => change({ variant: config.variant % 9999 + 1 })}>↻ {T.scenario.fresh}</button>
    {live ? <LiveReadout config={config} busy={busy} onReload={() => void load()} /> : <>
    {field("direction", T.scenario.windFrom, config.windDirDeg, WIND_DIRECTIONS.map((dir) => ({ value: dir, label: T.scenario.direction[dir]! })), (value) => change({ windDirDeg: Number(value) }))}
    {field("wind", T.scenario.windSpeed, config.windKt, WIND_SPEEDS.map((speed) => ({ value: speed, label: T.scenario.knots(T.scenario.speedName[speed]!, speed), disabled: !winds.includes(speed) })), (value) => change({ windKt: Number(value) }))}
    {field("sight", T.scenario.sight, config.sight, SIGHTS.map((id) => ({ value: id, label: T.scenario.sightName[id], disabled: !sightPossible(airport, id) })), (value) => change({ sight: value as Sight }))}</>}
    </div>
    <p className="scenario-hint weather-status" role="status">{busy ? T.scenario.live.loading : problem ?? (!live && access ? T.scenario.live.privacy : "")}</p>
    <p className="scenario-summary">{T.scenario.summary(level.flights.length, level.runwayId)}</p>
    {notes.map((note) => <p key={String(note)} className="scenario-hint">{note}</p>)}</div>;
}

export function StartScreen({ screen, onBack, onOptions, scenario, onScenario, levelId, mode, records, saves, onResume, seed, onSeed, onNewSeed, onNormalizeSeed, onPick, onMode, onStart, radio, onRadio }: { screen: Exclude<Screen, "main">; onBack: () => void; onOptions: () => void; scenario: ScenarioConfig; onScenario: (config: ScenarioConfig) => void; levelId: string; mode: ControlMode; records: Records; saves: Saves; onResume: (save: StoredShift) => void; seed: string; onSeed: (seed: string) => void; onNewSeed: () => void; onNormalizeSeed: () => void; onPick: (id: string) => void; onMode: (mode: ControlMode) => void; onStart: () => void; radio: AirportSize | undefined; onRadio: (radio: AirportSize | undefined) => void }) {
  const levelOf = (id: string): LevelDef => id === SCENARIO_ID ? createScenario(scenario) : seedAirport(id) ? createSeedShift(seedAirport(id)!, seed) : LEVELS.find((level) => level.id === id)!;
  const selected = levelOf(levelId);
  // Lessons explain the airport's own procedures step by step.
  const radioOf = (level: LevelDef) => radioChoice(level, radio), airport = getAirport(selected.airportId), infoOnly = airport.radio?.service === "info";
  const save = saves[saveKey(levelId, selected.seed, radioOf(selected))];
  const minutes = (level: LevelDef) => realMinutes(level.typicalMin ?? level.durationMin);
  const changeAirport = (id: AirportId) => { if (id === selected.airportId) return; onScenario(playable({ ...scenario, airport: id, live: undefined })); if (seedAirport(levelId)) onPick(seedLevelId(id)); else if (levelId !== SCENARIO_ID) onPick(firstOn("sector", id)); };
  const best = (level: LevelDef) => records[recordKey(level.id, modeChoice(level, mode), level.seed, radioOf(level))], [filter, setFilter] = useState<ShiftFilter>(readShiftFilter);
  // The player's own scenario and the seed shift are always new, so no filter takes them away.
  const all = levelsOn(screen, selected.airportId), ready = all.filter((id) => id !== SCENARIO_ID && !seedAirport(id)), open = screen === "sector" ? ready.filter((id) => stillOpen(filter, best(levelOf(id))?.grade)) : ready, listed = all.filter((id) => !ready.includes(id) || open.includes(id));
  useEffect(() => { if (!listed.includes(levelId)) onPick(open[0] ?? listed[0]!); }, [filter, selected.airportId, levelId, mode, radio]);
  return <main className="overlay menu-overlay"><div className="modal start-modal"><div className="menu-head"><button className="ghost menu-back" onClick={onBack}>‹ {T.main.back}</button><h1>{screen === "sector" ? T.main.sector : T.main.classic}</h1><button className="ghost" aria-label={T.main.options} onClick={onOptions}>⚙<span className="wide"> {T.main.options}</span></button></div>
    {screen === "sector" && <AirportPicker ids={REAL_AIRPORTS} selected={selected.airportId} onPick={changeAirport} />}
    <div className="menu-layout"><div className="shift-choice">{screen === "sector" && <div className="shift-filter"><label htmlFor="shift-filter">{T.menu.filter.label}<select id="shift-filter" value={filter} onChange={(event) => { const next = event.target.value as ShiftFilter; setFilter(next); writeShiftFilter(next); }}>{SHIFT_FILTERS.map((id) => <option key={id} value={id}>{T.menu.filter[id]}</option>)}</select></label><span role="status">{T.menu.filter.count(open.length, ready.length)}</span></div>}<div className="cards">{listed.map((id) => {
      const level = id === levelId ? selected : levelOf(id), i = all.indexOf(id);
      return <button key={level.id} className={`card ${levelId === level.id ? "sel" : ""}`} onClick={() => onPick(level.id)}><span className="card-index">{id === SCENARIO_ID ? "+" : String(screen === "sector" ? i : i + 1).padStart(2, "0")}</span><div><div className="card-name">{level.name}</div><div className="card-meta">{id === SCENARIO_ID ? T.scenario.card : T.menu.meta(level.lesson ? T.menu.lesson : level.handover ? T.menu.short : T.menu.shift, level.flights.length, minutes(level))}{saves[saveKey(level.id, level.seed, radioOf(level))] && <span className="save-tag">{T.menu.saved}</span>}</div></div><span className="best-grade">{best(level)?.grade ?? "—"}</span></button>;
    })}{open.length === 0 && <p className="shift-none">{T.menu.filter.none}</p>}</div></div><div className={`scenario-detail ${seedAirport(levelId) ? "with-seed" : ""} ${levelId === SCENARIO_ID ? "with-builder" : ""}`}><AirportPreview airport={airport} runwayId={selected.runwayId} evening={selected.startClockMin >= 17 * 60} /><span className="eyebrow">{selected.lesson ? T.menu.lessonTag : T.menu.shiftTag}</span><h2>{selected.name}</h2><p>{selected.description}</p><div className="scenario-stats"><Metric label={T.menu.airport} value={airport.icao} /><Metric label={T.menu.runway} value={selected.runwayId} /><Metric label={T.menu.goal} value={T.menu.goalValue(selected.targetMovements)} /></div>
      {levelId === SCENARIO_ID && <ScenarioBuilder config={scenario} level={selected} onChange={onScenario} />}
      {!infoOnly && <div className="mode-picker"><button className={mode === "standard" ? "on" : ""} onClick={() => onMode("standard")}>{T.menu.standard}<span>{T.menu.standardInfo}</span></button><button className={mode === "assisted" ? "on" : ""} onClick={() => onMode("assisted")}>{T.menu.assisted}<span>{T.menu.assistedInfo}</span></button></div>}
      <div className="radio-picker"><label htmlFor="radio-plan">{T.frequencies.label}</label><select id="radio-plan" disabled={selected.lesson || infoOnly} value={radioOf(selected) ?? "own"} onChange={(event) => onRadio(event.target.value === "own" ? undefined : event.target.value as AirportSize)}>{(["own", ...AIRPORT_SIZES] as const).map((id) => <option key={id} value={id}>{T.frequencies[id]}</option>)}</select><p>{infoOnly ? `${T.frequencies.infoOnly(airport.radio!.stations[0]!.mhz)}${airport.radio!.language ? ` ${T.frequencies.english}` : ""}` : selected.lesson ? T.frequencies.lesson : T.frequencies.note[radio ?? "own"]}</p></div>
      <div className="scenario-note">{radioOf(selected) || infoOnly ? null : mode === "standard" ? T.menu.standardNote : T.menu.assistedNote}</div>
      {selected.handover && <div className="scenario-note">{T.menu.handoverNote}</div>}
      {selected.operations && <div className="scenario-operations">{selected.operations.map((event) => <div key={event.id}><b>{fmtClock(selected.startClockMin + event.atMin)}</b><span>{event.name}</span><em>{Math.round(event.durationSec / 60 * 10) / 10}′</em></div>)}<p>{T.menu.operationsNote}</p></div>}
      {seedAirport(levelId) && <div className="seed-picker"><label htmlFor="challenge-seed">{T.menu.seed} <small>{T.menu.seedNote}</small></label><div><input id="challenge-seed" value={seed} maxLength={40} onChange={(event) => onSeed(event.target.value)} onBlur={onNormalizeSeed} spellCheck={false} /><button onClick={onNewSeed}>{T.menu.newSeed}</button></div><p>{levelId === CHALLENGE_ID ? T.menu.seedInfo(fmtClock(selected.startClockMin)) : T.level.fieldSeed.info(fmtClock(selected.startClockMin), selected.wind.dirDeg, selected.wind.speedKt)}</p></div>}
    </div></div>
    {save ? <><p className="save-info">{T.menu.saveInfo(fmtClock(save.record.level.startClockMin + save.record.endedAt / 60), `${save.movements}/${selected.flights.length}`, save.record.mode === "standard" ? T.menu.standard : T.menu.assisted, new Date(save.savedAt).toLocaleString(language(), { dateStyle: "short", timeStyle: "short" }))}</p>
      <div className="save-actions"><button className="primary" onClick={() => onResume(save)}>{T.menu.resume} <span>→</span></button><button className="ghost restart-shift" onClick={onStart}>{T.menu.restart}</button></div></> :
    <button className="primary" onClick={onStart}>{T.menu.start} <span>→</span></button>}<div className="help menu-keys">{withKeys(T.menu.keys)}</div><Credits>{airport.source && <span className="data-credit"><DataSource airport={airport} full /></span>}</Credits>
  </div></main>;
}

export function Result({ world, snap, onRestart, onMenu, onNext, onReplay, onExport }: { world: World; snap: SimState; onRestart: () => void; onMenu: () => void; onNext?: () => void; onReplay: () => void; onExport: () => void }) {
  const movements = snap.score.landings + snap.score.takeoffs;
  const grade = rateShift(snap.score, world.level, world.mode, world.idx.radio.service);
  const averageDelay = movements ? Math.round(snap.score.totalDelaySec / movements / 60) : 0;
  return <div className="overlay"><div className="modal result" role="dialog" aria-modal="true" aria-labelledby="result-title"><div className="result-heading"><div className="grade">{snap.status === "failed" ? "×" : grade.grade}</div><div><h2 id="result-title">{snap.status === "failed" ? T.result.failed : world.level.lesson ? T.result.lesson : T.result.title}</h2><div className="sub">{snap.failureReason ?? grade.note} · {world.mode === "standard" ? T.result.standard : T.result.assisted}</div></div></div>
    <div className="result-grid"><Metric label={T.result.movements} value={`${movements}/${snap.movementsTotal}`} /><Metric label={T.result.parked} value={String(snap.score.serviced)} /><Metric label={T.result.incidents} value={String(snap.score.violations)} /><Metric label={T.result.goArounds} value={String(snap.score.goArounds)} /><Metric label={T.result.points} value={String(snap.score.points)} /><Metric label={T.result.delay} value={`${averageDelay}′`} /></div>
    <p className="result-note">{T.result.note}</p>
    <ShiftGoals snap={snap} world={world} />
    <Debrief snap={snap} world={world} onReplay={onReplay} onExport={onExport} />
    <OperationReview world={world} snap={snap} />
    {world.level.seed && <div className="challenge-code">{world.level.id === SCENARIO_ID ? T.scenario.code : T.result.seed} <b>{world.level.seed}</b> · {world.level.id === SCENARIO_ID ? T.scenario.seedNote(SCENARIO_VERSION) : T.result.seedNote(seedVersion(world.level.id))}</div>}
    <details className="event-details"><summary>{T.result.log(snap.events.length)}</summary><div className="review-events">{snap.events.slice(-24).map((event) => <div key={event.id} className={`review-event ${event.kind}`}><span>{fmtClock(world.level.startClockMin + event.t / 60)}</span><b>{event.callsign}</b><span>{event.text}</span><em>{event.points > 0 ? `+${event.points}` : event.points || ""}</em></div>)}{snap.events.length === 0 && <p>{T.result.empty}</p>}</div></details>
    {snap.aircraft.some((a) => !a.glider && !a.visitor && !["parked", "done"].includes(a.phase) && !(a.phase === "departure" && (a.controller === "DEP" || world.mode === "assisted"))) && <div className="unfinished">{T.result.unfinished}{snap.aircraft.filter((a) => !a.glider && !a.visitor && !["parked", "done"].includes(a.phase) && !(a.phase === "departure" && (a.controller === "DEP" || world.mode === "assisted"))).map((a) => `${a.callsign}${a.phase === "departure" ? T.result.unfinishedHandoff : ""}`).join(", ")}</div>}
    <div className="row-btns">{onNext && <button className="primary" onClick={onNext}>{T.result.next}</button>}<button className={onNext ? "ghost" : "primary"} onClick={onRestart}>{T.result.again}</button><button className="ghost" onClick={onMenu}>{T.result.choose}</button></div>
    <div className="save-hint"><SaveRisk /><DownloadSave className="ghost" /></div>
  </div></div>;
}

export function Help({ onClose }: { onClose: () => void }) {
  return <div className="overlay"><div className="modal help-modal" role="dialog" aria-modal="true" aria-labelledby="help-title"><h2 id="help-title">{T.help.title}</h2><p>{withKeys(T.help.intro)}</p><div className="help-flow"><b>{T.help.departure}</b><p>{T.help.departureFlow}</p><b>{T.help.arrival}</b><p>{T.help.arrivalFlow}</p></div>{T.help.paragraphs.map((text, i) => <p key={i}>{withKeys(text)}</p>)}<p>{T.help.radio}</p><StripLegend /><button className="primary" onClick={onClose}>{T.help.back}</button></div></div>;
}
