import type { AirportDef } from "../sim/types";
import { liveFrom, type LiveWeather } from "../sim/live-weather";

/** Weather services that may be asked straight from a browser and whose data may be used freely. */
export type ServiceId = "dwd" | "nws";
export const SERVICES: Record<ServiceId, { url: string }> = {
  dwd: { url: "https://brightsky.dev/" },
  nws: { url: "https://www.weather.gov/" },
};
export interface Report { live: LiveWeather; station: string; distanceKm: number }
export interface WeatherAccess { service: ServiceId; request: string; read: (reply: unknown) => Report | null }

/** American airfields need a station of the weather service. Germany finds the nearest one by itself. */
const STATIONS: Record<string, { id: string; distanceKm: number }> = { k1t7: { id: "KSAT", distanceKm: 30 } };

export function weatherAccess(airport: AirportDef): WeatherAccess | null {
  const { geo } = airport; if (!geo) return null;
  if (airport.icao.startsWith("ED")) return { service: "dwd", request: `https://api.brightsky.dev/current_weather?lat=${geo.lat.toFixed(3)}&lon=${geo.lon.toFixed(3)}`, read: readBrightSky };
  const station = STATIONS[airport.id];
  return station ? { service: "nws", request: `https://api.weather.gov/stations/${station.id}/observations/latest`, read: (reply) => readNws(reply, station.distanceKm) } : null;
}

const number = (value: unknown): number | null => typeof value === "number" && Number.isFinite(value) ? value : null;
const first = (...values: unknown[]): number | null => { for (const value of values) { const found = number(value); if (found !== null) return found; } return null; };
/** 2.5 mm per hour is where light rain ends for the weather service, and where the game calls it heavy. */
const rainOf = (mmPerHour: number): number => mmPerHour <= 0 ? 0 : Math.min(1, .2 + .6 * Math.sqrt(mmPerHour / 10));

type Fields = Record<string, unknown>;
export function readBrightSky(reply: unknown): Report | null {
  const { weather, sources } = (reply ?? {}) as { weather?: Fields; sources?: Fields[] }; if (!weather || typeof weather.timestamp !== "string") return null;
  // The word for the weather also says "rain" when nothing falls at the station, so only the measured amount counts.
  const per = (minutes: number) => { const mm = number(weather[`precipitation_${minutes}`]); return mm === null ? null : mm * 60 / minutes; };
  const cover = number(weather.cloud_cover), icon = String(weather.icon ?? "");
  const live = liveFrom({ time: weather.timestamp, dirDeg: first(weather.wind_direction_10, weather.wind_direction_30, weather.wind_direction_60), windKmh: first(weather.wind_speed_10, weather.wind_speed_30, weather.wind_speed_60),
    gustKmh: first(weather.wind_gust_speed_10, weather.wind_gust_speed_30, weather.wind_gust_speed_60), visibilityM: number(weather.visibility), temperatureC: number(weather.temperature), pressureHpa: number(weather.pressure_msl), rain: rainOf(first(per(10), per(30), per(60)) ?? 0), cloudShare: cover !== null ? cover / 100 : icon.startsWith("clear") ? 0 : icon.startsWith("partly") ? .5 : 1 });
  const source = sources?.find((item) => item.id === weather.source_id) ?? sources?.[0];
  return live && { live, station: String(source?.station_name ?? "").slice(0, 60), distanceKm: Math.round((number(source?.distance) ?? 0) / 1000) };
}

const LAYERS: Record<string, number> = { FEW: .2, SCT: .45, BKN: .75, OVC: 1, VV: 1 };
const FALLS = /rain|drizzle|snow|sleet|hail|ice_pellets|showers/;
export function readNws(reply: unknown, distanceKm: number): Report | null {
  const data = (reply as { properties?: Fields } | null)?.properties; if (!data || typeof data.timestamp !== "string") return null;
  const value = (name: string) => number((data[name] as Fields | undefined)?.value);
  const falling = (Array.isArray(data.presentWeather) ? data.presentWeather as Fields[] : []).filter((item) => !item.inVicinity && FALLS.test(String(item.weather)));
  const rain = Math.max(0, ...falling.map((item) => item.intensity === "light" ? .3 : item.intensity === "heavy" ? .9 : .6));
  const cloudShare = Math.max(0, ...(Array.isArray(data.cloudLayers) ? data.cloudLayers as Fields[] : []).map((layer) => LAYERS[String(layer.amount)] ?? 0));
  // Pressure comes in pascals. Without the value for sea level the altimeter setting is close enough.
  const pressurePa = first(value("seaLevelPressure"), value("barometricPressure"));
  const live = liveFrom({ time: data.timestamp, pressureHpa: pressurePa === null ? null : pressurePa / 100, dirDeg: value("windDirection"), windKmh: value("windSpeed"), gustKmh: value("windGust"), visibilityM: value("visibility"), rain, cloudShare, temperatureC: value("temperature") });
  return live && { live, station: String(data.stationName ?? "").slice(0, 60), distanceKm };
}
