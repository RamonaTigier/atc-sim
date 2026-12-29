import type { LevelDef } from "../sim/types";
import { skyAt } from "../views/sky";
import { fmtClock } from "../format";
import { temperatureOf } from "../sim/load";
import { R } from "../i18n";

export interface Atis { /** A to Z, changes with every noticeable change of the weather */ letter: string; issuedAt: number; dirDeg: number; windKt: number; gustKt: number; visibilityKm: number; rain: "none" | "light" | "heavy"; temperatureC: number }

/** Wind from the shift data, because the recording has to be the same after loading or in a replay. */
function windAt(level: LevelDef, time: number) {
  const event = level.operations?.find((item) => item.kind === "weather" && time >= item.atMin * 60 && time < item.atMin * 60 + item.durationSec);
  return event?.kind === "weather" ? event.wind : level.wind;
}
function observe(level: LevelDef, time: number): Omit<Atis, "letter" | "issuedAt"> {
  const wind = windAt(level, time), sky = skyAt(level, time);
  return { dirDeg: wind.dirDeg, windKt: wind.speedKt, gustKt: wind.gustKt ?? wind.speedKt, visibilityKm: sky.visibilityM / 1000, rain: sky.rain < .1 ? "none" : sky.rain < .5 ? "light" : "heavy", temperatureC: temperatureOf(level) };
}
const changed = (a: Omit<Atis, "letter" | "issuedAt">, b: Omit<Atis, "letter" | "issuedAt">) => a.dirDeg !== b.dirDeg || a.windKt !== b.windKt || a.gustKt !== b.gustKt || a.rain !== b.rain ||
  Math.min(a.visibilityKm, 10) / Math.min(b.visibilityKm, 10) > 1.5 || Math.min(b.visibilityKm, 10) / Math.min(a.visibilityKm, 10) > 1.5;

/** Looks at the weather once a minute and issues a new recording only if something matters to pilots. */
export function atisAt(level: LevelDef, time: number): Atis {
  let current = observe(level, 0), count = 0, issuedAt = 0;
  for (let at = 60; at <= time; at += 60) { const now = observe(level, at); if (changed(current, now)) { current = now; count++; issuedAt = at; } }
  return { ...current, letter: String.fromCharCode(65 + count % 26), issuedAt };
}

export function atisText(atis: Atis, name: string, runwayId: string, startClockMin: number): string {
  return R.atis.text(name, atis.letter, fmtClock(startClockMin + Math.floor(atis.issuedAt / 60)).replace(":", ""), runwayId, String(atis.dirDeg).padStart(3, "0"), Math.round(atis.windKt), Math.round(atis.gustKt), R.atis.sight(atis.visibilityKm), atis.rain === "none" ? "" : R.atis.rain[atis.rain], atis.temperatureC);
}
