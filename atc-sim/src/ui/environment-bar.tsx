import type { ReactNode } from "react";
import { T } from "../i18n";
import { pressureOf } from "../sim/load";
import { runwayWind } from "../sim/operations";
import { nextChange, sunAt, type Change } from "../sim/outlook";
import { isWet } from "../sim/performance";
import { fmtClock } from "../format";
import { weatherAt } from "../sim/sky";
import type { SimState } from "../sim/types";
import type { World } from "../sim/world";
import { cloudsAt } from "../views/sky";

function Field({ id, label, title, children, sign }: { id: string; label: string; title?: string; children: ReactNode; sign?: ReactNode }) {
  return <div className={`env-field env-${id}`} title={title}>{sign}<span>{label}</span><b className={id === "wind" ? "weather" : undefined}>{children}</b></div>;
}
/** North up. The arrow flies with the wind, the line across is the runway in use. */
function Rose({ dirDeg, runwayHdg }: { dirDeg: number; runwayHdg: number }) {
  return <svg className="wind-rose" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.4" /><path className="ticks" d="M20 1.6V6M38.4 20H34M20 38.4V34M1.6 20H6" /><path className="runway" d="M20 7V33" transform={`rotate(${runwayHdg} 20 20)`} /><g transform={`rotate(${dirDeg + 180} 20 20)`}><path className="arrow" d="M20 34V13" /><path className="tip" d="M20 5L25 14.6H15Z" /></g></svg>;
}
/** QNH in the unit pilots use there */
export const fmtPressure = (hpa: number | null, us: boolean): string => hpa === null ? "–" : us ? `${(hpa * .02953).toFixed(2)} inHg` : `${hpa} hPa`;
/** Metres while it matters, then kilometres */
export const fmtSight = (metres: number): string => metres >= 10_000 ? "> 10 km" : metres < 5_000 ? `${Math.round(metres / 50) * 50} m` : `${T.common.decimal(metres / 1000)} km`;
export function changeText(change: Change): string {
  const words = T.environment.change;
  return change.kind === "sight" ? words.sight(fmtSight(change.visibilityM)) : change.kind === "wind" ? words.wind(change.dirDeg, change.windKt) : words[change.kind];
}
export const windText = (world: World, snap: SimState): string => `${world.windDirDeg}° / ${world.windKt}${snap.weather.gustKt! > world.windKt ? `G${snap.weather.gustKt}` : ""}kt`;

/** Everything about the weather in one row, each value with its name */
export function EnvironmentBar({ world, snap }: { world: World; snap: SimState }) {
  const words = T.environment, { level, time } = world, wind = runwayWind(snap.weather, world.idx.runway.hdg), now = weatherAt(level, time), soon = weatherAt(level, time + 180).visibilityM, sun = sunAt(world.clockMin), pressure = pressureOf(level);
  const change = nextChange(world), clock = (min: number) => fmtClock(Math.floor(min)), clouds = Math.round(cloudsAt(level, time)), trend = soon > now.visibilityM * 1.05 ? " ↗" : soon < now.visibilityM * .95 ? " ↘" : "";
  return <section className="environment-bar" aria-label={words.title}>
    <Field id="wind" label={T.status.wind} title={words.windTitle} sign={<Rose dirDeg={snap.weather.dirDeg} runwayHdg={world.idx.runway.hdg} />}>{windText(world, snap)}</Field>
    <Field id="crosswind" label={words.crosswind}>{T.common.decimal(wind.crosswindKt)} kt</Field>
    <Field id="sight" label={words.sight}>{fmtSight(now.visibilityM)}{trend}</Field>
    <Field id="change" label={words.changes} title={words.changesTitle}>{change ? <><time>{clock(level.startClockMin + change.atSec / 60)}</time> {changeText(change)}</> : words.none}</Field>
    <Field id="temperature" label={words.temperature}>{world.temperatureC} °C{isWet(now.rain) ? ` · ${T.status.wet}` : ""}</Field>
    <Field id="pressure" label="QNH" title={pressure === null ? words.noPressure : words.pressureTitle}>{fmtPressure(pressure, world.idx.def.country === "US")}</Field>
    <Field id="clouds" label={words.clouds} title={words.cloudsTitle}>{clouds}/8</Field>
    <Field id="sun" label={words.sun} title={words.sunTitle}>{sun.upDeg ? words.sunUp(sun.upDeg, sun.dirDeg, clock(sun.turnsMin)) : words.sunDown(clock(sun.turnsMin))}</Field>
    <Field id="rest" label={words.rest}>{Math.max(0, Math.ceil(level.durationMin - snap.time / 60))}′</Field>
  </section>;
}
