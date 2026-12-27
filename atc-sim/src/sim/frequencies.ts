import { STANDARD_RADIO } from "../data/radio";
import type { AirportDef, AirportSize, RadioDef, RadioRole, StationDef } from "./types";
import { T } from "../i18n";

const ROLES: readonly RadioRole[] = ["DEL", "GND", "TWR", "APP", "DEP", "INFO", "ATIS"];
export const AIRPORT_SIZES = ["airfield", "tower", "regional", "international"] as const satisfies readonly AirportSize[];

/** Where a call goes: sectors can depend on the stand or on the runway. */
export interface StationContext { standId?: string | null; runwayId?: string }

/**
 * Which task is handled on which frequency. Rules ask for a task ("who clears for takeoff?"),
 * the plan answers with a station. Several tasks on one station need no handoff but share its airtime.
 */
export class RadioPlan {
  readonly service: RadioDef["service"];
  readonly stations: readonly StationDef[];
  readonly callName: string;

  constructor(def: RadioDef, airportName: string, private runwayId: string) {
    this.service = def.service; this.stations = def.stations; this.callName = def.callName ?? airportName;
  }

  /** Undefined if nobody the player could talk for handles this task. */
  station(role: RadioRole, context: StationContext = {}): StationDef | undefined {
    if (this.service === "info" && role !== "ATIS") return this.stations.find((station) => station.roles.includes("INFO"));
    const all = this.stations.filter((station) => station.roles.includes(role)), runway = context.runwayId ?? this.runwayId;
    // A sector that names this stand or runway wins over one that covers the rest.
    return all.find((station) => !!context.standId && station.stands?.includes(context.standId) || station.runways?.includes(runway))
      ?? all.find((station) => !station.stands && !station.runways) ?? all[0]
      // Without a separate ground frequency the tower handles the ground, and the other way round.
      ?? (role === "GND" ? this.stations.find((station) => station.roles.includes("TWR")) : undefined);
  }

  has(role: RadioRole): boolean { return this.stations.some((station) => station.roles.includes(role)); }
  same(a: RadioRole, b: RadioRole, context?: StationContext): boolean { const one = this.station(a, context); return !!one && one.id === this.station(b, context)?.id; }
  /** Arrivals are sequenced by a unit outside the game. */
  get externalApproach(): boolean { const station = this.station("APP"); return this.service === "control" && (!station || !!station.external); }
  /** Stations the player speaks for. */
  get own(): StationDef[] { return this.stations.filter((station) => !station.external && !station.roles.includes("ATIS")); }
  /** Space and frequency to append to a station name, empty if the task has none. */
  mhz(role: RadioRole, context?: StationContext): string { const station = this.station(role, context); return station ? ` ${station.mhz}` : ""; }
}

export function checkRadio(icao: string, def: RadioDef): void {
  const fail = (detail: string): never => { throw new Error(T.error.radio(icao, detail)); };
  if (def.service !== "control" && def.service !== "info") fail(`service ${def.service}`);
  if (!Array.isArray(def.stations) || !def.stations.length) fail("stations");
  const ids = new Set<string>(), used = new Set<number>();
  for (const station of def.stations) {
    if (!station.id || ids.has(station.id)) fail(`id ${station.id}`);
    // Aeronautical voice band. The channel number is shown to three decimals at most.
    if (!Number.isFinite(station.mhz) || station.mhz < 118 || station.mhz >= 137 || Math.abs(station.mhz * 1000 - Math.round(station.mhz * 1000)) > 1e-6 || used.has(station.mhz)) fail(`${station.id}: ${station.mhz} MHz`);
    if (!station.roles?.length || station.roles.some((role) => !ROLES.includes(role))) fail(`${station.id}: roles`);
    ids.add(station.id); used.add(station.mhz);
  }
  const roles = new Set(def.stations.flatMap((station) => station.roles));
  if (def.service === "info" ? !roles.has("INFO") || ["DEL", "GND", "TWR", "APP", "DEP"].some((role) => roles.has(role as RadioRole)) : !roles.has("TWR") || roles.has("INFO")) fail(`service ${def.service}: ${[...roles].join(", ")}`);
}

/** The airport's own frequencies, else the standard for its size. A preset replaces both, for trying out. */
export function radioFor(def: AirportDef, runwayId: string, preset?: AirportSize): RadioPlan {
  const own = preset ? { ...STANDARD_RADIO[preset], callName: def.radio?.callName } : def.radio ?? STANDARD_RADIO[def.size ?? "regional"];
  checkRadio(def.icao, own);
  // A sector with a misspelled stand or runway would silently never be used.
  for (const station of own.stations) for (const id of [...(station.stands ?? []).filter((id) => !def.stands.some((stand) => stand.id === id)), ...(station.runways ?? []).filter((id) => !def.runways.some((runway) => runway.id === id))]) throw new Error(T.error.radio(def.icao, `${station.id}: ${id}`));
  return new RadioPlan(own, def.name, runwayId);
}
