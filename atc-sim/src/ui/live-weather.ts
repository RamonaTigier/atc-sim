import { AIRPORTS, getAirport, type AirportId } from "../data/airports";
import { weatherAccess, type Report } from "../data/weather-services";
import { liveProblem } from "../sim/scenario";
import type { LiveWeather } from "../sim/live-weather";

const STORE = "final-vector.weather";
/** The services are free for everybody. Measurements change about every ten minutes, so nothing is lost by waiting. */
export const PAUSE_MS = 600_000;
const TIMEOUT_MS = 10_000, OLD_MIN = 180;
interface Asked { at: number; report: Report | null }
const asked = new Map<string, Asked>(), running = new Map<string, Promise<Report | null>>();

/** Kept in the browser, so that reloading the page does not ask again. */
function lastAsked(id: string): Asked | undefined {
  if (asked.has(id)) return asked.get(id);
  try {
    const value = (JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, Asked>)[id];
    if (value && Number.isFinite(value.at) && value.at <= Date.now()) { asked.set(id, value); return value; }
  } catch { /* Ask again. */ }
  return undefined;
}
function remember(id: string, entry: Asked): void {
  for (const other of Object.keys(AIRPORTS)) lastAsked(other);
  asked.set(id, entry);
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(asked))); } catch { /* Kept in memory. */ }
}
/** When the service may be asked again, or null if it may be asked now */
export function nextAskAt(id: string): number | null { const last = lastAsked(id); return last && Date.now() - last.at < PAUSE_MS ? last.at + PAUSE_MS : null; }
/** Name of the station, as long as the measurement shown is the one that was loaded last */
export function stationOf(id: string, live: LiveWeather): Report | null { const report = lastAsked(id)?.report; return report?.live.measuredAt === live.measuredAt ? report : null; }

export type LiveResult = { ok: true; live: LiveWeather } | { ok: false; reason: "offline" | "gaps" | "old" | "wind" | "sight"; live?: LiveWeather };
/** One request per airport in ten minutes, successful or not. In between the last answer counts. */
export async function loadLiveWeather(id: AirportId): Promise<LiveResult> {
  const airport = getAirport(id), access = weatherAccess(airport)!; let report: Report | null;
  try {
    if (nextAskAt(id) !== null) report = asked.get(id)!.report;
    else {
      let task = running.get(id);
      if (!task) {
        task = (async () => {
          remember(id, { at: Date.now(), report: null });
          const answer = await fetch(access.request, { signal: AbortSignal.timeout(TIMEOUT_MS), credentials: "omit" });
          if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
          const found = access.read(await answer.json()); remember(id, { at: Date.now(), report: found }); return found;
        })().finally(() => running.delete(id));
        running.set(id, task);
      }
      report = await task; if (!report) return { ok: false, reason: "gaps" };
    }
  } catch { return { ok: false, reason: "offline" }; }
  if (!report?.live) return { ok: false, reason: "offline" };
  const { live } = report; if (Date.now() / 60_000 - live.measuredAt > OLD_MIN) return { ok: false, reason: "old", live };
  const problem = liveProblem(id, live); return problem ? { ok: false, reason: problem, live } : { ok: true, live };
}
