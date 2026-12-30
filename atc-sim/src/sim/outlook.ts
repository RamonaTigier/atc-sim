import { ofDay, NIGHT } from "./rules";
import { weatherAt } from "./sky";
import type { World } from "./world";

/** Height of the sun in degrees and where it stands, 0 = north. Estimated for a day with the hours of darkness of the rules, the game knows no seasons. */
const HIGHEST_DEG = 50;
export function sunAt(clockMin: number): { upDeg: number; dirDeg: number; /** Next sunrise or sunset */ turnsMin: number } {
  const now = ofDay(clockMin), day = NIGHT.fromMin - NIGHT.toMin, share = (now - NIGHT.toMin) / day, up = now >= NIGHT.toMin && now < NIGHT.fromMin;
  return { upDeg: up ? Math.max(1, Math.round(HIGHEST_DEG * Math.sin(share * Math.PI))) : 0, dirDeg: Math.round(65 + 230 * Math.min(1, Math.max(0, share))), turnsMin: up ? NIGHT.fromMin : NIGHT.toMin };
}

export type Change = { atSec: number } & ({ kind: "sight"; visibilityM: number } | { kind: "rain" | "dry" } | { kind: "wind"; dirDeg: number; windKt: number } | { kind: "calmer" });
const rainOf = (rain: number) => rain < .1 ? 0 : rain < .5 ? 1 : 2, SEEN_M = 10_000, STEP_SEC = 30;
/** The next change of the weather that matters to pilots: visibility, rain, or an announced wind shift. Null if the shift has none left. */
export function nextChange(world: Pick<World, "level" | "time" | "operations">): Change | null {
  const { level, time } = world, sight = (at: number) => Math.min(SEEN_M, weatherAt(level, at).visibilityM), now = { sight: sight(time), rain: rainOf(weatherAt(level, time).rain) };
  let found: Change | null = null;
  for (let at = time + STEP_SEC; !found && at <= level.durationMin * 60 && level.sky; at += STEP_SEC) {
    const rain = rainOf(weatherAt(level, at).rain), ratio = sight(at) / now.sight;
    if (rain > now.rain) found = { atSec: at, kind: "rain" }; else if (rain < now.rain && !rain) found = { atSec: at, kind: "dry" };
    else if (ratio > 1.5 || ratio < 1 / 1.5) found = { atSec: at, kind: "sight", visibilityM: weatherAt(level, at).visibilityM };
  }
  for (const event of world.operations.snapshot()) {
    if (event.kind !== "weather" || event.stage === "completed") continue; const active = event.stage === "active", atSec = active ? event.endsAt! : event.plannedAt;
    if (atSec > time && (!found || atSec < found.atSec)) found = active ? { atSec, kind: "calmer" } : { atSec, kind: "wind", dirDeg: event.wind!.dirDeg, windKt: event.wind!.speedKt };
  }
  return found;
}
