import { useEffect, useState, type ReactNode } from "react";
import { GAME } from "../about";
import splashSvg from "../content/runway-vacated.svg?raw";
import { CLASSIC, REAL_AIRPORTS } from "../data/airports";
import { LEVELS } from "../data/levels";
import { AIRLINES } from "../sim/challenge";
import { fmtClock } from "../format";
import { T } from "../i18n";
import { News } from "./news";
import { SaveRisk } from "./savegame";
import { findLevel, type StoredShift } from "./saves";

export type Screen = "main" | "sector" | "classic";
export const SPLASH_MS = 3_000;
export const lessons = () => LEVELS.filter((level) => level.lesson && level.airportId === CLASSIC);
const classicShifts = () => LEVELS.filter((level) => level.airportId === CLASSIC && !level.lesson);

/** The aircraft on the picture carry callsigns from the game's own flight plans, others each time. */
function withCallsigns(svg: string): string {
  const pool = [...new Set(LEVELS.flatMap((level) => level.flights.map((flight) => flight.callsign)).filter((callsign) => AIRLINES.some(({ prefix }) => callsign.startsWith(prefix))))];
  // Wide windows are filled. Upright ones show the middle of the picture, so the title stays readable.
  const frame = innerWidth < innerHeight ? 'viewBox="290 0 1340 1080" preserveAspectRatio="xMidYMid meet"' : 'viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice"';
  return svg.replace(/viewBox="[^"]*"/, frame).replace(' preserveAspectRatio="xMidYMid meet">', ">").replace(/(<text class="callsign"[^>]*>)([^<]*)/g, (_, tag: string, drawn: string) => tag + (pool.splice(Math.floor(Math.random() * pool.length), 1)[0] ?? drawn));
}

/** Title picture. After the splash it stays, darkened and without its title, behind the menus. */
export function Backdrop({ splash, onDone }: { splash: boolean; onDone: () => void }) {
  const [picture] = useState(() => ({ __html: withCallsigns(splashSvg) }));
  useEffect(() => {
    if (!splash) return;
    const timer = window.setTimeout(onDone, SPLASH_MS), key = (event: KeyboardEvent) => { event.preventDefault(); onDone(); };
    window.addEventListener("keydown", key); return () => { clearTimeout(timer); window.removeEventListener("keydown", key); };
  }, [splash]);
  return <div className={`backdrop ${splash ? "splash" : ""}`} role={splash ? "img" : undefined} aria-label={splash ? `${GAME.name}: ${GAME.subtitle}` : undefined} aria-hidden={!splash} onClick={splash ? onDone : undefined}>
    <div className="backdrop-picture" dangerouslySetInnerHTML={picture} />{splash && <span className="splash-skip">{T.main.skip}</span>}
  </div>;
}

export function Credits({ children }: { children?: ReactNode }) {
  return <div className="credits"><b>v{GAME.version}</b> · {T.menu.credits(GAME.developer, GAME.original, GAME.originalAuthor)}{children}</div>;
}

export function MainMenu({ save, onResume, onScreen, onOptions, onCredits, onSaveGame }: { save?: StoredShift; onResume: (save: StoredShift) => void; onScreen: (screen: Screen) => void; onOptions: () => void; onCredits: () => void; onSaveGame: () => void }) {
  const level = save?.record.level, shift = level && (findLevel(save.levelId, level.seed)?.name ?? T.scenario.name);
  const entry = (id: string, title: string, info: string, action?: () => void) => <button key={id} className={`main-entry entry-${id}`} disabled={!action} onClick={action}><b>{title}</b><span>{info}</span></button>;
  return <main className="overlay main-overlay"><div className="main-menu">
    <h1 className="brand">{GAME.name.toUpperCase()}<span>{GAME.subtitle}</span></h1>
    <nav aria-label={T.main.label}>
      {save && level && entry("resume", T.main.resume, T.main.resumeInfo(shift!, fmtClock(level.startClockMin + save.record.endedAt / 60)), () => onResume(save))}
      {entry("career", T.main.career, T.main.careerInfo)}
      {entry("sector", T.main.sector, T.main.sectorInfo(REAL_AIRPORTS.length), () => onScreen("sector"))}
      {entry("classic", T.main.classic, T.main.classicInfo(lessons().length, classicShifts().length), () => onScreen("classic"))}
      {entry("options", T.main.options, T.main.optionsInfo, onOptions)}
      {entry("credits", T.main.credits, T.main.creditsInfo, onCredits)}
    </nav>
    <div className="save-hint"><SaveRisk /><button className="ghost" onClick={onSaveGame}>{T.savegame.hintButton}</button></div>
    <Credits />
  </div><News /></main>;
}
