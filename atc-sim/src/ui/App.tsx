import type { FinalBay } from "../sim/strip-bays";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CLASSIC, REAL_AIRPORTS, getAirport, modeChoice, radioChoice, type AirportId } from "../data/airports";
import { DEFAULT_LEVEL_ID, LEVELS } from "../data/levels";
import { DEFAULT_SPEED } from "../format";
import { rateShift } from "../sim/scoring";
import { botTick } from "../sim/bot";
import { DEFAULT_CHALLENGE_SEED, normalizeChallengeSeed } from "../sim/challenge";
import { DEFAULT_SCENARIO, SCENARIO_ID, parseScenario, playable, scenarioCode, seedAirport, type ScenarioConfig } from "../sim/scenario";
import { AccessButton, DialogFocus, RadioAnnouncer } from "./accessibility";
import { AIRPORT_SIZES } from "../sim/frequencies";
import type { AirportSize, Command, ControlMode, SafetyMode, SimState } from "../sim/types";
import { TIME_SCALE, TICK, World } from "../sim/world";
import { findLevel, latestSave, loadShift, readSaves, removeSave, saveKey, storeShift, type StoredShift } from "./saves";
import { Scene3D, type ViewMode } from "../views/scene3d";
import { readFinalBay, readTurning, writeFinalBay, writeTurning } from "./storage";
import { GroundMap, Radar, RouteEditor, selectedAircraft } from "./maps";
import { PprNote } from "./ppr-note";
import { CommandStrip, Operations, RadioLog, TopBar } from "./panels";
import { StripBoard } from "./strip-board";
import { TrafficMonitor } from "./traffic";
import { EnvironmentBar } from "./environment-bar";
import { MONITORS, nextShown, readShown, toggled, writeShown, type Monitor } from "./monitors";
import { Backdrop, MainMenu, type Screen } from "./menu";
import { Options, type Quality } from "./options";
import { weatherAccess } from "../data/weather-services";
import { downloadSurroundings, mayAutoLoad, storedSurroundings } from "./surroundings";
import { Help, Result, StartScreen, firstOn, levelsOn, readRecords, recordKey, writeRecords } from "./session";
import { WorkspaceWindow, clearLayout } from "./window";
import { RunwayPlan, type PlanAction } from "./planning";
import { advanceToDecision, decisionFlights, recommendedCommand } from "../sim/flow";
import { ReplayPlayer } from "../sim/replay";
import { CreditsScreen } from "./credits";
import { DataSource, WeatherSource, fmtMeasured, ReplayTransport, ShiftGoals, fmtDuration } from "./experience";
import { RadioAudio, readSound, writeSound, type SoundSettings } from "./audio";
import { downloadText } from "./savefile";
import { RULING_KEYS, keyLabel, withKeys } from "./key-text";
import { actionFor, detectLayout } from "./keys";
import { justLoaded } from "./savegame";
import { SoundControl } from "./sound";
import { T, chooseLanguage, language, tuneRadio } from "../i18n";

/** Shifts opened by URL are for sharing and debugging and never touch saved games. */
interface Session { world: World; levelId: string; saves: boolean; resumed?: boolean }
const AUTOSAVE_MS = 10_000;
/** The original airport and the real ones share the settings of the own scenario, but never each other's airport. */
function forScreen(screen: Screen, config: ScenarioConfig): ScenarioConfig {
  const fits = screen === "classic" ? config.airport === CLASSIC : REAL_AIRPORTS.includes(config.airport);
  return fits ? config : playable({ ...config, live: undefined, airport: screen === "classic" ? CLASSIC : REAL_AIRPORTS[0]! });
}
/** Keeps the chosen shift if the screen offers it, otherwise takes its first one. */
function fitting(screen: Screen, id: string): string {
  const own = seedAirport(id) ?? LEVELS.find((level) => level.id === id)?.airportId as AirportId | undefined, airport = screen === "classic" ? CLASSIC : own && REAL_AIRPORTS.includes(own) ? own : forScreen(screen, readScenario()).airport;
  const offered = levelsOn(screen, airport);
  return offered.includes(id) ? id : firstOn(screen, airport);
}
/** Older radio lines come from fast-forwarding and are not played. */
const RADIO_AGE_SEC = 5;
/** `?menu=sector` or `?menu=classic` opens a screen directly and skips the splash, as links to a shift do. */
const MENU = new URLSearchParams(location.search).get("menu"), MENU_SCREEN: Screen | undefined = MENU === "sector" ? MENU : MENU === "classic" || MENU === "tutorials" ? "classic" : undefined, LITE = new URLSearchParams(location.search).has("lite");
const readScenario = (): ScenarioConfig => { try { return parseScenario(localStorage.getItem("final-vector.scenario")) ?? DEFAULT_SCENARIO; } catch { return DEFAULT_SCENARIO; } };
const asRadio = (value: string | null) => AIRPORT_SIZES.find((size) => size === value);

export default function App() {
  const [saves, setSaves] = useState(readSaves);
  const [initialSave] = useState(() => latestSave(saves));
  const [screen, setScreen] = useState<Screen>(MENU_SCREEN ?? "main");
  const [fileLoaded] = useState(justLoaded);
  const [splash, setSplash] = useState(() => !fileLoaded && MENU === null && !new URLSearchParams(location.search).get("level"));
  const [optionsOpen, setOptionsOpen] = useState(MENU === "options"), [creditsOpen, setCreditsOpen] = useState(MENU === "credits"), [savegameFirst, setSavegameFirst] = useState(false);
  const [scenario, setScenario] = useState(() => { const config = parseScenario(initialSave?.levelId === SCENARIO_ID ? initialSave.record.level.seed : null) ?? readScenario(); return MENU_SCREEN ? forScreen(MENU_SCREEN, config) : config; });
  const [mapRevision, setMapRevision] = useState(0);
  const [levelId, setLevelId] = useState(() => { const id = initialSave?.levelId ?? DEFAULT_LEVEL_ID; return MENU_SCREEN ? fitting(MENU_SCREEN, id) : id; });
  const [, setLanguage] = useState(language), [, setKeyRevision] = useState(0);
  const [mode, setMode] = useState<ControlMode>("standard");
  const [challengeSeed, setChallengeSeed] = useState(initialSave?.record.level.seed ?? DEFAULT_CHALLENGE_SEED);
  const [session, setSession] = useState<Session | null>(null);
  const [snap, setSnap] = useState<SimState | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [view, setView] = useState<ViewMode>("tower");
  const [toast, setToast] = useState<string | null>(null);
  const [routeOpen, setRouteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [records, setRecords] = useState(readRecords);
  const [layoutEditing, setLayoutEditing] = useState(false);
  const [layoutReset, setLayoutReset] = useState(0);
  const [review, setReview] = useState<ReplayPlayer | null>(null);
  const [reviewPlaying, setReviewPlaying] = useState(false);
  const [radio, setRadio] = useState(() => { try { return asRadio(localStorage.getItem("final-vector.radio")); } catch { return undefined; } });
  const [sound, setSound] = useState(readSound);
  const [safetyMode, setSafetyMode] = useState<SafetyMode>(() => { try { return localStorage.getItem("final-vector.safety") === "guarded" ? "guarded" : "consequence"; } catch { return "consequence"; } });
  const [quality, setQuality] = useState<"low" | "balanced" | "high">(() => { try { const saved = localStorage.getItem("final-vector.quality"); return saved === "low" || saved === "high" ? saved : "balanced"; } catch { return "balanced"; } });
  const [toastTone, setToastTone] = useState("info");
  const [compactPane, setCompactPane] = useState<string | null>("flights");
  const [operationFocus, setOperationFocus] = useState(0);
  const [shown, setShown] = useState(readShown), { monitors } = shown, [compact, setCompact] = useState(innerWidth <= 760);
  const [turning, setTurning] = useState(readTurning), turningRef = useRef(turning); turningRef.current = turning;
  const [finalBay, setFinalBay] = useState(readFinalBay), finalBayRef = useRef(finalBay); finalBayRef.current = finalBay;
  const changeFinalBay = (bay: FinalBay) => { setFinalBay(bay); writeFinalBay(bay); };
  const changeTurning = (on: boolean) => { setTurning(on); writeTurning(on); };
  const stageRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene3D | null>(null);
  const pausedRef = useRef(false), speedRef = useRef(1), viewRef = useRef<ViewMode>("tower");
  const toastTimer = useRef<number | null>(null);
  const overlayWasPaused = useRef(false);
  const savedWorld = useRef<World | null>(null);
  /** The followed aircraft has left and the picture went back to the tower. The next one chosen is followed again. */
  const followNext = useRef(false);
  const reviewRef = useRef<ReplayPlayer | null>(null), reviewPlayingRef = useRef(false), activeWorld = useRef<World | null>(null);
  const [audio] = useState(() => new RadioAudio(sound));
  const playedRadio = useRef(0);
  const saveWarned = useRef(false);
  const world = review?.world ?? session?.world ?? null;
  // Voices in the options belong to the airport being played, and to the chosen language in the menu.
  tuneRadio(world?.idx.def.radio?.language);
  reviewRef.current = review; reviewPlayingRef.current = reviewPlaying; activeWorld.current = world;
  const unpaused = useRef(false);
  useEffect(() => { unpaused.current = false; }, [session]);
  useEffect(() => { if (session && !paused) unpaused.current = true; }, [session, paused]);
  pausedRef.current = paused; speedRef.current = speed; viewRef.current = view;
  useEffect(() => writeShown(shown), [shown]);
  useEffect(() => { const resize = () => setCompact(innerWidth <= 760); window.addEventListener("resize", resize); return () => window.removeEventListener("resize", resize); }, []);
  const showMonitors = (next: readonly Monitor[]) => setShown((old) => ({ ...old, monitors: next })), toggleRadio = () => setShown((old) => ({ ...old, radio: !old.radio }));

  const showToast = (text: string, tone = "info") => {
    setToast(text);
    setToastTone(tone);
    if (toastTimer.current !== null) clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  };

  function changeScenario(next: ScenarioConfig) { setScenario(next); try { localStorage.setItem("final-vector.scenario", scenarioCode(next)); } catch { /* Applies to this session only. */ } }
  function rememberSeed(id: string, seed?: string) { if (id === SCENARIO_ID) changeScenario(parseScenario(seed)!); else if (seed) setChallengeSeed(seed); }

  function start(id: string) {
    const level = findLevel(id, id === SCENARIO_ID ? scenarioCode(scenario) : challengeSeed)!;
    rememberSeed(id, level.seed);
    // Lessons teach the flow, so mistakes are rejected instead of ending the shift.
    const world = new World(level, { mode: modeChoice(level, mode), radio: radioChoice(level, radio), safetyMode: level.lesson ? "guarded" : safetyMode }); world.step();
    removeSave(saveKey(id, level.seed, world.radioPreset));
    if (level.lesson) world.select(world.aircraftList()[0]?.id ?? null);
    enter({ world, levelId: id, saves: true }, !!level.lesson || !!level.handover);
  }

  function resume(save: StoredShift) {
    const result = loadShift(save), key = saveKey(save.levelId, save.record.level.seed, save.record.radio);
    if (!result.ok) { removeSave(key); setSaves(readSaves()); showToast(T.menu.saveInvalid, "danger"); return; }
    const world = result.world;
    rememberSeed(save.levelId, world.level.seed);
    if (modeChoice(world.level, "assisted") === "assisted") setMode(world.mode); if (!world.level.lesson && world.idx.def.radio?.service !== "info") changeRadio(world.radioPreset);
    enter({ world, levelId: save.levelId, saves: true, resumed: true }, true);
    audio.restoreCast(save.voices);
  }

  function enter(next: Session, startPaused: boolean) {
    const { world, levelId: id } = next, level = world.level;
    audio.clear(); audio.restoreCast();
    setCompactPane(innerWidth <= 760 && level.lesson ? null : "flights");
    setReview(null); reviewRef.current = null; setReviewPlaying(false); playedRadio.current = 0;
    setLevelId(id); setScreen(level.airportId === CLASSIC ? "classic" : "sector"); setOptionsOpen(false); setSession(next); setSnap(world.snapshot());
    setPaused(startPaused); setSpeed(DEFAULT_SPEED); setView("tower"); followNext.current = false; setToast(null); setRouteOpen(false); setHelpOpen(false); setPlanOpen(false);
  }

  useEffect(() => {
    const q = new URLSearchParams(location.search), id = q.get("level");
    if (!id) return;
    const level = findLevel(id, q.get("seed"));
    if (!level) { showToast(T.app.levelMissing); return; }
    rememberSeed(id, level.seed); setScreen(level.airportId === CLASSIC ? "classic" : "sector");
    // Test links may change the radio setup of a lesson, but never that of an airfield without control.
    const debugMode = q.get("mode") === "standard" ? "standard" : "assisted";
    const world = new World(level, { mode: modeChoice(level, debugMode), radio: radioChoice({ ...level, lesson: false }, asRadio(q.get("radio"))), safetyMode: q.get("safety") === "guarded" || level.lesson ? "guarded" : safetyMode });
    const raw = Number(q.get("fast") ?? "0");
    const fast = Number.isFinite(raw) ? Math.max(0, Math.min(raw, level.durationMin * 60)) : 0;
    for (let i = 0; i < fast / TICK && world.status === "running"; i++) { world.step(); if (q.get("bot") === "1" && i % 20 === 0) botTick(world); }
    if (world.time === world.startedAt) world.step();
    setLevelId(id); setMode(debugMode); setSession({ world, levelId: id, saves: false }); setSnap(world.snapshot());
    setPaused(q.get("paused") === "1");
    const initialView = q.get("view"); if (initialView === "tower" || initialView === "overview" || initialView === "follow" || initialView === "top") setView(initialView);
  }, []);

  useEffect(() => {
    if (!session || !stageRef.current || !labelsRef.current) return;
    const scene = new Scene3D(stageRef.current, labelsRef.current, session.world, (id) => { const current = activeWorld.current; /* A click beside everything ends the choice, but never the pursuit. */ if (current && (id || viewRef.current !== "follow")) { current.select(id); setSnap(current.snapshot()); } }, { shadows: quality !== "low" && !new URLSearchParams(location.search).has("lite"), quality });
    sceneRef.current = scene;
    return () => { scene.dispose(); sceneRef.current = null; };
  }, [session, quality]);

  useEffect(() => { void detectLayout().then((different) => { if (different) setKeyRevision((value) => value + 1); }); }, []);
  useEffect(() => { if (fileLoaded) showToast(T.savegame.loaded, "success"); }, []);

  // Woods, water, roads and houses arrive while the shift already runs. The simulation does not know about them.
  useEffect(() => {
    const airport = session?.world.idx.def, scene = sceneRef.current; if (!airport?.geo || !scene) return;
    let live = true; const { id, name } = airport;
    void (async () => {
      let data = await storedSurroundings(id);
      if (!data && live && !LITE && mayAutoLoad(id)) {
        showToast(T.surroundings.loading(name));
        try { data = await downloadSurroundings(id); if (live) showToast(T.surroundings.ready(name), "success"); } catch { if (live) showToast(T.surroundings.failed, "warning"); }
      }
      if (live && (data || mapRevision)) scene.setSurroundings(data);
    })();
    return () => { live = false; };
  }, [session, quality, mapRevision]);

  useEffect(() => () => { if (toastTimer.current !== null) clearTimeout(toastTimer.current); audio.dispose(); }, []);

  useEffect(() => {
    if (!session) return;
    let raf = 0, last = performance.now(), accumulator = 0, lastUi = 0, followed: string | null = null;
    const world = session.world;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const realDt = Math.min(.25, (now - last) / 1000); last = now;
      const player = reviewRef.current;
      const displayWorld = player?.world ?? world;
      if (player) {
        accumulator = 0;
        if (reviewPlayingRef.current) { player.advance(realDt * TIME_SCALE * speedRef.current); if (player.ended) setReviewPlaying(false); }
      } else if (!pausedRef.current && world.status === "running") {
        accumulator += realDt * TIME_SCALE * speedRef.current;
        let steps = 0;
        while (accumulator >= TICK && steps < 80) { world.step(); accumulator -= TICK; steps++; }
        if (steps === 80) accumulator = 0;
      }
      // Whoever is followed has left the airspace or the field: back to the tower, or to the overview without one.
      if (viewRef.current !== "follow") followed = null;
      else if (displayWorld.selectedId) followed = displayWorld.selectedId;
      else if (followed) { const gone = !displayWorld.find(followed); followed = null; if (gone) { viewRef.current = "tower"; setView("tower"); sceneRef.current?.setView("tower"); followNext.current = true; } }
      if (sceneRef.current) sceneRef.current.turning = turningRef.current; sceneRef.current?.update(displayWorld, realDt, viewRef.current, displayWorld.selectedId, displayWorld.selectedId, player ? 1 : accumulator / TICK);
      if (sceneRef.current) audio.scene(displayWorld, sceneRef.current.listener(), player ? reviewPlayingRef.current : !pausedRef.current && world.status === "running");
      if (now - lastUi > 100) { lastUi = now; setSnap(displayWorld.snapshot()); }
    };
    raf = requestAnimationFrame(frame); return () => { cancelAnimationFrame(raf); audio.silence(); };
  }, [session]);

  function autosave(target = session) {
    if (!target?.saves || storeShift(target.world, target.levelId, audio.exportCast()) || saveWarned.current) return;
    saveWarned.current = true; showToast(T.app.saveFailed, "warning");
  }
  useEffect(() => {
    if (!session?.saves) return;
    const save = () => autosave(session);
    const onVisibility = () => { if (document.visibilityState === "hidden") save(); };
    save();
    const timer = window.setInterval(save, AUTOSAVE_MS);
    window.addEventListener("pagehide", save); document.addEventListener("visibilitychange", onVisibility);
    return () => { clearInterval(timer); window.removeEventListener("pagehide", save); document.removeEventListener("visibilitychange", onVisibility); };
  }, [session]);
  useEffect(() => { if (session?.saves && snap && snap.status !== "running") removeSave(saveKey(session.levelId, session.world.level.seed, session.world.radioPreset)); }, [session, snap?.status]);

  function closeOverlay() { setRouteOpen(false); setHelpOpen(false); setPlanOpen(false); setOptionsOpen(false); setPaused(overlayWasPaused.current); }
  function openRoute() { overlayWasPaused.current = pausedRef.current; setPaused(true); setRouteOpen(true); }
  function openHelp() { overlayWasPaused.current = pausedRef.current; setPaused(true); setHelpOpen(true); }
  function openOptions() { overlayWasPaused.current = pausedRef.current; setPaused(true); setSavegameFirst(false); setOptionsOpen(true); }
  function openPlan() { overlayWasPaused.current = pausedRef.current; setPaused(true); setPlanOpen(true); }

  useEffect(() => {
    if (session || splash) return;
    const onKey = (event: KeyboardEvent) => { if (event.key !== "Escape") return; if (optionsOpen) setOptionsOpen(false); else if (creditsOpen) setCreditsOpen(false); else setScreen("main"); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [session, splash, optionsOpen, creditsOpen]);
  useEffect(() => {
    if (!session) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && layoutEditing) { setLayoutEditing(false); return; }
      if (layoutEditing) return;
      if (event.key === "Escape" && (routeOpen || helpOpen || planOpen || optionsOpen)) { closeOverlay(); return; }
      if (routeOpen || helpOpen || planOpen || optionsOpen) return;
      const target = event.target as HTMLElement;
      if (target.matches("input, textarea, select") || target.isContentEditable || event.ctrlKey || event.metaKey || event.altKey) return;
      const world = activeWorld.current!;
      if (event.key === "Escape") { world.select(null); setSnap(world.snapshot()); return; }
      const action = actionFor(event), once = !event.repeat, running = !reviewRef.current && !!world.selectedId && world.status === "running"; if (!action) return;
      // On a focused button, Space presses it and Tab moves on. In the flight list Tab still changes the flight.
      if (target.closest("button") && (event.code === "Space" || event.code === "Tab" && !target.closest(".flights"))) return;
      event.preventDefault();
      if (action === "pause") {
        if (!once) return; if (reviewRef.current) setReviewPlaying((value) => !value); else setPaused((value) => !value);
      } else if (action === "speed1" || action === "speed2" || action === "speed4") setSpeed(Number(action.slice(-1)));
      else if (action === "viewTower" || action === "viewFollow" || action === "viewTop" || action === "viewOverview") { const next = ({ viewTower: "tower", viewFollow: "follow", viewTop: "top", viewOverview: "overview" } as const)[action]; chooseView(next); }
      else if (action === "turnWith") { if (once && viewRef.current === "follow") changeTurning(!turningRef.current); }
      else if (action === "help") { if (once) openHelp(); }
      else if (action === "nextRequest" && once) { const next = decisionFlights(world)[0]; if (next) pick(next.id); }
      else if (action === "focus" && once && innerWidth > 760) { setShown((old) => ({ ...old, monitors: nextShown(old.monitors) })); setLayoutEditing(false); }
      else if (action === "radioMonitor" && once) { if (innerWidth > 760) toggleRadio(); else setCompactPane((pane) => pane === "radio" ? null : "radio"); }
      else if (action === "finalBay" && once) { const bay = finalBayRef.current === "air" ? "runway" : "air"; changeFinalBay(bay); showToast(T.board.finalNow(T.board.bay[bay]), "success"); }
      else if (action === "clearance" && once && running) { const ac = world.find(world.selectedId!)!; const command = recommendedCommand(world, ac); if (command) issue(command.command); }
      else if ((action === "permit" || action === "deny") && once && running) { const ac = world.find(world.selectedId!)!; const option = ac.pendingClearance ? undefined : world.commandOptions(ac).find((item) => item.hotkey && RULING_KEYS[item.hotkey] === action); if (option) issue(option.command); }
      else if (action === "nextFlight") {
        const aircraft = world.everyone().filter((ac) => ac.glider?.stage !== "queued"); if (!aircraft.length) return;
        const i = aircraft.findIndex((ac) => ac.id === world.selectedId);
        world.select(aircraft[(i + (event.shiftKey ? aircraft.length - 1 : 1)) % aircraft.length]!.id); setSnap(world.snapshot());
      }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  }, [session, routeOpen, helpOpen, planOpen, optionsOpen, layoutEditing]);

  useEffect(() => {
    if (!snap || review) return;
    // Also marked as played while the sound is off, so switching it on does not repeat old calls.
    for (const line of snap.radio) if (line.id > playedRadio.current) { playedRadio.current = line.id; if (snap.time - line.t <= RADIO_AGE_SEC) audio.transmit(line); }
  }, [snap?.radio.at(-1)?.id, review]);
  audio.speed = speed;
  useEffect(() => {
    const apply = () => { const hidden = document.visibilityState === "hidden"; audio.setHidden(hidden); audio.setPaused(hidden || !!session && (paused || !!review)); };
    apply(); document.addEventListener("visibilitychange", apply); return () => document.removeEventListener("visibilitychange", apply);
  }, [session, paused, review]);
  useEffect(() => {
    // A stored "on" still needs one click or key press before browsers allow sound.
    const unlock = () => { audio.unlock().catch(() => { /* Reported when switching the sound on. */ }); };
    window.addEventListener("pointerdown", unlock); window.addEventListener("keydown", unlock);
    return () => { window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  }, []);

  useEffect(() => {
    if (!session || snap?.status !== "finished" || savedWorld.current === session.world) return;
    savedWorld.current = session.world;
    const movements = snap.score.landings + snap.score.takeoffs;
    const record = { grade: rateShift(snap.score, session.world.level, session.world.mode, session.world.idx.radio.service).grade, points: snap.score.points, movements, violations: snap.score.violations, delaySec: snap.score.totalDelaySec };
    const key = recordKey(session.levelId, session.world.mode, session.world.level.seed, session.world.radioPreset);
    setRecords((previous) => {
      const old = previous[key];
      const rank = (grade: string) => "CBAS".indexOf(grade);
      if (old && (rank(old.grade) > rank(record.grade) || rank(old.grade) === rank(record.grade) && (old.points > record.points || old.points === record.points && (old.delaySec ?? Infinity) <= record.delaySec))) return previous;
      const updated = { ...previous, [key]: record }; writeRecords(updated); return updated;
    });
  }, [session, snap?.status]);

  function backToMenu() { autosave(); audio.clear(); setSaves(readSaves()); setSession(null); setReview(null); reviewRef.current = null; setReviewPlaying(false); setSnap(null); setToast(null); setRouteOpen(false); setHelpOpen(false); setPlanOpen(false); setOptionsOpen(false); setLayoutEditing(false); }
  function chooseView(next: ViewMode) { followNext.current = false; setView(next); sceneRef.current?.setView(next); }
  function pick(id: string) { const world = activeWorld.current; world?.select(id); if (followNext.current && viewRef.current === "tower") chooseView("follow"); if (world) setSnap(world.snapshot()); if (innerWidth <= 760) setCompactPane(null); }
  const selected = snap ? selectedAircraft(snap) : null;
  useLayoutEffect(() => {
    const root = appRef.current, panel = root?.querySelector(review ? ".replay-transport" : ".strip");
    if (!root || !panel) return;
    let frame: number | null = null, measured = -1;
    const measure = () => {
      const height = Math.ceil(panel.getBoundingClientRect().height);
      if (height !== measured) { measured = height; root.style.setProperty("--command-height", `${height}px`); }
    };
    // Defer layout writes out of the observer delivery cycle; stage resizing must not feed back into it.
    const observer = new ResizeObserver(() => { if (frame === null) frame = requestAnimationFrame(() => { frame = null; measure(); }); });
    measure(); observer.observe(panel); return () => { observer.disconnect(); if (frame !== null) cancelAnimationFrame(frame); };
  }, [session, selected?.id, review]);
  function issue(command: Command, id = activeWorld.current?.selectedId) {
    const world = activeWorld.current;
    if (!world || reviewRef.current || !id) return;
    const ac = world.find(id); if (!ac) return;
    const result = world.issue(ac.id, command);
    if (!result.ok) { showToast(result.reason, "danger"); audio.cue("alert"); }
    else { showToast(`${T.app.sent(ac.callsign)}${result.warning ? ` · ⚠ ${result.warning}` : ""}`, result.warning ? "warning" : "success"); audio.cue("command"); }
    setSnap(world.snapshot());
  }
  function changePlan(id: string, action: PlanAction) {
    if (!session) return;
    const result = session.world.changeRunwayPlan(id, action);
    if (!result.ok) showToast(result.reason);
    setSnap(session.world.snapshot());
  }
  function reorderPlan(id: string, targetId: string) {
    if (!session || id === targetId) return;
    const world = session.world, list = world.runwayPlan.snapshot(world);
    const from = list.findIndex((item) => item.aircraftId === id), to = list.findIndex((item) => item.aircraftId === targetId);
    if (from < 0 || to < 0) return;
    for (let i = 0; i < Math.abs(to - from); i++) {
      const result = world.changeRunwayPlan(id, to > from ? "down" : "up");
      if (!result.ok) { showToast(result.reason); break; }
    }
    setSnap(world.snapshot());
  }
  function advance() {
    if (!session || reviewRef.current) return;
    audio.clear();
    const result = advanceToDecision(session.world);
    if (result.aircraftId) session.world.select(result.aircraftId);
    setPaused(true); setSnap(session.world.snapshot());
    showToast(session.world.status === "finished" ? T.app.advancedFinished : result.operationChanged ? T.app.advancedOperation(fmtDuration(result.advanced)) : result.aircraftId ? result.advanced > .01 ? T.app.advancedRequest(fmtDuration(result.advanced)) : T.app.advancedAlready : T.app.advancedNothing(fmtDuration(result.advanced)));
  }
  function startInspection(id: string) {
    if (!session || reviewRef.current) return;
    const result = session.world.startInspection(id);
    showToast(result.ok ? T.app.inspectionStarted : result.reason, result.ok ? "success" : "danger");
    setSnap(session.world.snapshot());
  }
  function beginReview() {
    if (!session) return;
    const player = new ReplayPlayer(session.world.exportReplay());
    player.seek(Math.min(player.record.endedAt, player.world.startedAt + 1)); player.world.select(player.world.aircraftList()[0]?.id ?? null);
    reviewRef.current = player; activeWorld.current = player.world; setReview(player); setReviewPlaying(false); setPaused(true); setSnap(player.world.snapshot()); setView("top");
  }
  function seekReview(time: number) {
    if (!review) return;
    const selectedId = review.world.selectedId;
    review.seek(time); review.world.select(selectedId ?? review.world.aircraftList()[0]?.id ?? null);
    activeWorld.current = review.world; setReviewPlaying(false); setSnap(review.world.snapshot());
  }
  function closeReview() { reviewRef.current = null; setReview(null); setReviewPlaying(false); activeWorld.current = session?.world ?? null; if (session) setSnap(session.world.snapshot()); }
  function exportReview() {
    if (!session) return;
    downloadText(`runway-vacated-${session.levelId}-${session.world.level.seed ?? "shift"}.json`, JSON.stringify(session.world.exportReplay(), null, 2), "application/json");
  }
  async function changeSound(next: SoundSettings) {
    const switchedOn = next.enabled && !sound.enabled;
    audio.update(next); setSound(next); writeSound(next);
    if (!switchedOn) return;
    try { await audio.unlock(); audio.cue("command"); } catch { showToast(T.app.soundUnavailable, "warning"); }
  }
  const soundControl = <SoundControl settings={sound} audio={audio} onChange={(next) => void changeSound(next)} />;
  function changeRadio(next: AirportSize | undefined) {
    setRadio(next); try { if (next) localStorage.setItem("final-vector.radio", next); else localStorage.removeItem("final-vector.radio"); } catch { /* Applies to this session only. */ }
  }
  function changeSafety(next: SafetyMode) {
    const world = reviewRef.current ? null : activeWorld.current;
    // Lessons keep their protection. The choice then counts for the next shift.
    if (world && !world.level.lesson && world.status === "running") { world.setSafetyMode(next); setSnap(world.snapshot()); }
    setSafetyMode(next); try { localStorage.setItem("final-vector.safety", next); } catch { /* Applies to this session only. */ }
  }
  function changeQuality(next: Quality = quality === "balanced" ? "high" : quality === "high" ? "low" : "balanced") {
    setQuality(next); try { localStorage.setItem("final-vector.quality", next); } catch { /* Session preference still applies. */ }
  }
  const place = session ? LEVELS.findIndex((level) => level.id === session.levelId) : -1, next = place < 0 || LEVELS[place + 1]?.airportId !== LEVELS[place]!.airportId ? null : LEVELS[place + 1];
  const openScreen = (id: Screen) => { if (id !== "main") { const config = forScreen(id, scenario); if (config !== scenario) changeScenario(config); setLevelId(fitting(id, levelId)); } setScreen(id); };

  const trafficShown = compact ? compactPane === "traffic" : monitors.includes("traffic");
  const operations = (listed: boolean) => session && snap && world && <Operations listed={listed} world={world} snap={snap} onPick={pick} onPlan={review ? () => {} : openPlan} onInspect={startInspection} readOnly={!!review} focusToken={operationFocus} />;

  return <div ref={appRef} className={`app ${session ? "in-session" : "in-menu"} ${review ? "review-mode" : ""} ${selected || review ? "has-selection" : ""} ${compact || monitors.length ? "" : "focus-mode"} ${shown.radio ? "radio-open" : ""} compact-${compactPane ?? "none"}`}><DialogFocus /><div className="stage" ref={stageRef} role="img" aria-label={T.access.scene} /><div className="labels" ref={labelsRef} aria-hidden="true" />
    {session && snap && world && <main className="session-main">
      <TopBar hasTower={!!world.idx.def.tower} readOnly={!!review} onSafety={() => { const nextMode: SafetyMode = world.safetyMode === "guarded" ? "consequence" : "guarded"; if (world.setSafetyMode(nextMode).ok) { if (!world.level.lesson) { setSafetyMode(nextMode); try { localStorage.setItem("final-vector.safety", nextMode); } catch {} } setSnap(world.snapshot()); } }} snap={snap} paused={review ? !reviewPlaying : paused} speed={speed} view={view} onPause={() => review ? setReviewPlaying((value) => !value) : setPaused((value) => !value)} onSpeed={setSpeed} onView={chooseView} onBack={backToMenu} onHelp={openHelp} onOptions={openOptions} editing={layoutEditing} onLayout={() => setLayoutEditing((value) => !value)} onReset={() => { setLayoutEditing(false); setLayoutReset((value) => value + 1); }} onAdvance={advance} canAdvance={!review && snap.status === "running" && decisionFlights(world).length === 0} sound={soundControl} quality={quality} onQuality={() => changeQuality()} />
      <div className="scene-top"><div className="scene-caption"><span className="live-dot" />{review ? T.app.replay : T.app.live} / {view === "follow" && !selected ? T.app.chooseToFollow : T.app.caption[view === "tower" && !world.idx.def.tower ? "overview" : view]}{view === "follow" && <label className="camera-turn" title={withKeys(T.app.turnWithTitle)}><input type="checkbox" checked={turning} onChange={(event) => { changeTurning(event.target.checked); event.target.blur(); }} />{T.app.turnWith}</label>}<span><span className="caption-name">{world.idx.def.icao} · {world.level.name}</span></span></div><EnvironmentBar world={world} snap={snap} /><div className="scene-notices">{!trafficShown && operations(false)}<PprNote world={world} /></div>
        {!review && paused && snap.status === "running" && !routeOpen && !helpOpen && !planOpen && !optionsOpen && <div className="pause-banner"><b>{T.app.paused}</b><span>{session.resumed && !unpaused.current ? T.app.pausedResume : session.world.level.handover && !unpaused.current ? T.app.pausedHandover : session.world.level.lesson ? withKeys(T.app.pausedLesson) : T.app.pausedNote}</span><button onClick={() => setPaused(false)}>{T.app.continue}</button></div>}</div>
      {world.idx.def.source && <div className="picture-credit"><DataSource airport={world.idx.def} />{world.level.measuredAt !== undefined && weatherAccess(world.idx.def) && <span className="weather-credit"> · <WeatherSource service={weatherAccess(world.idx.def)!.service} /> {fmtMeasured(world.level.measuredAt)}</span>}</div>}
      <div className="monitor-switch" role="group" aria-label={T.monitors.title}><div>{MONITORS.map((id) => <button key={id} data-monitor={id} className={monitors.includes(id) ? "on" : ""} aria-pressed={monitors.includes(id)} title={T.monitors.toggle(T.app[id])} onClick={() => showMonitors(toggled(monitors, id))}>{T.app[id]}</button>)}</div><button className="monitors-all" title={withKeys(T.monitors.allTitle)} onClick={() => showMonitors(nextShown(monitors))}>{withKeys(T.monitors.next(nextShown(monitors).map((id) => T.app[id])))}</button></div>
      <WorkspaceWindow id="flights" editing={layoutEditing} resetToken={layoutReset}><StripBoard world={world} snap={snap} shift={saveKey(levelId, world.level.seed, world.radioPreset)} onPick={pick} upcoming={!trafficShown} finalBay={finalBay} /></WorkspaceWindow>
      <div className={`workbench ${selected || review ? "with-selection" : ""}`}>
        {(compact || monitors.includes("ground")) && <WorkspaceWindow id="ground" editing={layoutEditing} resetToken={layoutReset}><GroundMap world={world} snap={snap} onPick={pick} onOpenRoute={review ? () => {} : openRoute} /></WorkspaceWindow>}
        {(compact || monitors.includes("radar")) && <WorkspaceWindow id="radar" editing={layoutEditing} resetToken={layoutReset}><Radar world={world} snap={snap} onPick={pick} /></WorkspaceWindow>}
        {trafficShown && <WorkspaceWindow id="traffic" editing={layoutEditing} resetToken={layoutReset}><TrafficMonitor world={world} snap={snap} onPick={pick}>{operations(true)}</TrafficMonitor></WorkspaceWindow>}
      </div>
      {(compact ? compactPane === "radio" : shown.radio) ? <WorkspaceWindow id="radio" editing={layoutEditing} resetToken={layoutReset}><RadioLog snap={snap} world={world} audio={audio} onFold={compact ? () => setCompactPane(null) : toggleRadio} /></WorkspaceWindow> : !compact && <button className="radio-chip" title={withKeys(T.monitors.radioShow)} onClick={toggleRadio}>{withKeys(T.monitors.radioChip)}</button>}
      <nav className="mobile-navigation" aria-label={T.app.panels}>{[["flights", T.app.flights], ["radar", T.app.radar], ["ground", T.app.ground], ["traffic", T.app.traffic], ["radio", T.app.radio]].map(([id, label]) => <button key={id} className={compactPane === id ? "on" : ""} aria-pressed={compactPane === id} onClick={() => setCompactPane((current) => current === id ? null : id!)}>{label}</button>)}{snap.operations.length > 0 && <button className={`mobile-operations ${compactPane === "operations" ? "on" : ""} ${snap.operations.some((event) => event.stage === "active" || event.stage === "announced" || event.stage === "pending") ? "has-event" : ""}`} aria-controls="operation-board" aria-pressed={compactPane === "operations"} onClick={() => { setCompactPane("operations"); setOperationFocus((value) => value + 1); }}>{T.app.operations}<small>{snap.operations.filter((event) => event.stage === "active" || event.stage === "announced" || event.stage === "pending").length || "·"}</small></button>}</nav>
      {!review && (selected ? <CommandStrip ac={selected} snap={snap} world={world} options={world.commandOptions(selected)} onCmd={(command) => issue(command)} onPlanRoute={openRoute} /> : <div className="hint">{T.strip.none}<span className="hint-keys"> · <kbd>{keyLabel("nextRequest")}</kbd> {T.strip.nextTodo} · <kbd>{keyLabel("nextFlight")}</kbd> {T.strip.cycle}</span></div>)}
      {!selected && !review && <ShiftGoals snap={snap} world={world} />}
      {routeOpen && <RouteEditor world={session.world} snap={snap} onPick={pick} onClose={closeOverlay} onCmd={(command) => issue(command)} />}
      {helpOpen && <Help onClose={closeOverlay} />}
      {planOpen && <RunwayPlan world={session.world} snap={snap} onClose={closeOverlay} onPick={pick} onChange={changePlan} onReorder={reorderPlan} />}
      {review && <ReplayTransport record={review.record} start={session.world.startedAt} time={snap.time} playing={reviewPlaying} onPlay={() => { if (review.ended) seekReview(session.world.startedAt); setReviewPlaying((value) => !value); }} onSeek={seekReview} onClose={closeReview} />}
      {!review && snap.status !== "running" && <Result world={session.world} snap={snap} onRestart={() => start(levelId)} onMenu={backToMenu} onNext={next && snap.status !== "failed" ? () => start(next.id) : undefined} onReplay={beginReview} onExport={exportReview} />}
    </main>}
    {!session && <><Backdrop splash={splash} onDone={() => setSplash(false)} />{splash || optionsOpen ? null : creditsOpen ? <CreditsScreen onClose={() => setCreditsOpen(false)} /> : screen === "main" ? <MainMenu save={latestSave(saves)} onResume={resume} onScreen={openScreen} onOptions={() => { setSavegameFirst(false); setOptionsOpen(true); }} onCredits={() => setCreditsOpen(true)} onSaveGame={() => { setSavegameFirst(true); setOptionsOpen(true); }} />
      : <StartScreen screen={screen} onBack={() => setScreen("main")} onOptions={() => setOptionsOpen(true)} scenario={scenario} onScenario={changeScenario} levelId={levelId} mode={mode} records={records} saves={saves} onResume={resume} seed={challengeSeed} onSeed={setChallengeSeed} onNewSeed={() => setChallengeSeed(`${getAirport(seedAirport(levelId) ?? CLASSIC).icao}-${crypto.getRandomValues(new Uint32Array(1))[0]!.toString(36).toUpperCase()}`)} onNormalizeSeed={() => setChallengeSeed(normalizeChallengeSeed(challengeSeed))} onPick={setLevelId} onMode={setMode} onStart={() => start(levelId)} radio={radio} onRadio={changeRadio} />}</>}
    {optionsOpen && <Options playing={!!session} savegameFirst={savegameFirst} onBeforeDownload={() => autosave()} onClose={session ? closeOverlay : () => setOptionsOpen(false)} onLanguage={(next) => { audio.clear(); chooseLanguage(next); setLanguage(next); }} sound={sound} audio={audio} onSound={(next) => void changeSound(next)} quality={quality} onQuality={changeQuality} safety={safetyMode} onSafety={changeSafety} finalBay={finalBay} onFinalBay={changeFinalBay} onKeysChanged={() => setKeyRevision((value) => value + 1)}
      onMapChanged={() => setMapRevision((value) => value + 1)} onResetLayout={() => { clearLayout(); setLayoutReset((value) => value + 1); }} onResetRecords={() => { writeRecords({}); setRecords({}); }} />}
    {!session && !splash && !optionsOpen && <AccessButton />}{session && snap && !review && <RadioAnnouncer lines={snap.radio} />}
    {toast && <div className={`toast ${toastTone}`} role={toastTone === "danger" ? "alert" : "status"}>{toast}</div>}
  </div>;
}
