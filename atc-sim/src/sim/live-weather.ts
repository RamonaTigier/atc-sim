import type { AirportDef } from "./types";
import { CLEAR_M, MIN_VISIBILITY_M, VFR_M } from "./sky";

/** A real measurement in the units of the game. It belongs to the shift, so saves and replays need no network. */
export interface LiveWeather {
  /** Minutes since 1970, UTC */
  measuredAt: number;
  dirDeg: number; windKt: number; gustKt?: number;
  visibilityM: number;
  /** 0 to 1 in tenths */
  rain: number;
  /** Eighths of the sky, 0 to 8 */
  clouds: number;
  /** Whole degrees. Missing in codes from before 0.3.5 and where the station did not report it. */
  temperatureC?: number;
  /** At sea level, whole hPa. Missing in codes from before 0.3.8 and where the station did not report it. */
  pressureHpa?: number;
}
const EPOCH_MIN = Date.UTC(2026, 0, 1) / 60_000;
/** Sizes of the packed fields: gusts in knots (0 = none), visibility in 100 m, rain in tenths, cloud in eighths */
const GUST = 100, SIGHT = CLEAR_M / 100 + 1, RAIN = 11, CLOUD = 9;
/** Degrees below zero that still fit, and the first letter of a code with a temperature, without one, and with temperature and pressure */
const COLDEST = 60, WITH_TEMPERATURE = "m", WITHOUT = "l", WITH_PRESSURE = "p", LOWEST_HPA = 850, HIGHEST_HPA = 1_090;
export const isLiveCode = (text: string): boolean => [WITH_TEMPERATURE, WITHOUT, WITH_PRESSURE].some((letter) => text.startsWith(letter));

/** Everything except mean wind, short enough for the code of a scenario */
export function packLive(live: LiveWeather): string {
  const { temperatureC, pressureHpa } = live, two = (value: number) => value.toString(36).padStart(2, "0");
  return (temperatureC === undefined ? WITHOUT : pressureHpa === undefined ? WITH_TEMPERATURE + two(temperatureC + COLDEST) : WITH_PRESSURE + two(temperatureC + COLDEST) + two(pressureHpa - LOWEST_HPA)) + ((((live.measuredAt - EPOCH_MIN) * CLOUD + live.clouds) * RAIN + Math.round(live.rain * 10)) * SIGHT + live.visibilityM / 100).toString(36) + (live.gustKt ?? 0).toString(36).padStart(2, "0");
}
export function unpackLive(text: string, dirDeg: number, windKt: number): LiveWeather | null {
  const heavy = text.startsWith(WITH_PRESSURE), warm = heavy || text.startsWith(WITH_TEMPERATURE), temperatureC = warm ? parseInt(text.slice(1, 3), 36) - COLDEST : undefined, pressureHpa = heavy ? parseInt(text.slice(3, 5), 36) + LOWEST_HPA : undefined; text = text.slice(heavy ? 5 : warm ? 3 : 1);
  if (pressureHpa !== undefined && !(pressureHpa <= HIGHEST_HPA)) return null;
  if (!/^[0-9a-z]{3,10}$/.test(text) || Number.isNaN(temperatureC) || Math.abs(temperatureC ?? 0) > COLDEST) return null;
  let rest = parseInt(text.slice(0, -2), 36); const gustKt = parseInt(text.slice(-2), 36);
  const take = (size: number) => { const value = rest % size; rest = Math.floor(rest / size); return value; };
  const visibilityM = take(SIGHT) * 100, rain = take(RAIN) / 10, clouds = take(CLOUD), measuredAt = rest + EPOCH_MIN;
  if (!Number.isInteger(dirDeg) || dirDeg < 0 || dirDeg >= 360 || !Number.isInteger(windKt) || windKt < 0 || gustKt >= GUST || gustKt && gustKt <= windKt || visibilityM < MIN_VISIBILITY_M) return null;
  return { measuredAt, dirDeg, windKt, ...(gustKt && { gustKt }), visibilityM, rain, clouds, ...(temperatureC !== undefined && { temperatureC }), ...(pressureHpa !== undefined && { pressureHpa }) };
}

/** Raw values as the weather services give them; anything may be missing. */
export interface Measurement { time: string; dirDeg: number | null; windKmh: number | null; gustKmh: number | null; visibilityM: number | null; rain: number; cloudShare: number; temperatureC?: number | null; pressureHpa?: number | null }
const KMH_PER_KT = 1.852;
/** Null if the station did not report enough for a shift */
export function liveFrom(raw: Measurement): LiveWeather | null {
  const at = Date.parse(raw.time); if (!Number.isFinite(at) || at / 60_000 < EPOCH_MIN || raw.windKmh === null || raw.visibilityM === null) return null;
  const windKt = Math.min(99, Math.max(0, Math.round(raw.windKmh / KMH_PER_KT)));
  // Light and variable winds come without a direction. In a stronger wind it is a gap in the data.
  if (raw.dirDeg === null && windKt > 6) return null;
  const gustKt = Math.min(99, Math.round((raw.gustKmh ?? 0) / KMH_PER_KT));
  return { measuredAt: Math.floor(at / 60_000), dirDeg: (Math.round(raw.dirDeg ?? 0) % 360 + 360) % 360, windKt, ...(gustKt >= windKt + 5 && { gustKt }),
    visibilityM: Math.round(Math.min(CLEAR_M, Math.max(MIN_VISIBILITY_M, raw.visibilityM)) / 100) * 100, rain: Math.round(Math.min(1, Math.max(0, raw.rain)) * 10) / 10, clouds: Math.round(Math.min(1, Math.max(0, raw.cloudShare)) * 8), ...(raw.temperatureC != null && Math.abs(raw.temperatureC) < COLDEST && { temperatureC: Math.round(raw.temperatureC), ...(raw.pressureHpa != null && raw.pressureHpa > LOWEST_HPA && raw.pressureHpa < HIGHEST_HPA && { pressureHpa: Math.round(raw.pressureHpa) }) }) };
}
/** Pilots at these airfields fly by sight. Below their limit nobody would come all shift long. */
export const LIVE_SIGHT_M = VFR_M;
export const hasLiveSight = (airport: AirportDef, live: LiveWeather): boolean => airport.radio?.service !== "info" || live.visibilityM >= LIVE_SIGHT_M;
