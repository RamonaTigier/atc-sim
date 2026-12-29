import type { AirportRulesDef, ClockRange } from "./types";
import type { World } from "./world";

/** The note a controller keeps next to the screen: who has registered, what became of them, and the hours of the field. */
export interface SlipEntry { callsign: string; state: "open" | "done" | "refused" }
export interface PprSlip {
  registered: SlipEntry[];
  /** Turned away although the rules allowed it, without being on the list */
  refused: string[];
  /** Allowed to land without permission */
  unpermitted: string[];
  hours?: { regular: ClockRange; ppr: ClockRange[] };
  circuits?: { banned: ClockRange[]; quietOnly: ClockRange[]; belowKg?: number };
}
export const hasSlip = (rules: AirportRulesDef | undefined, ppr?: readonly string[]): boolean => !!(rules?.hours || rules?.trainingCircuits || ppr?.length);

/** Everything follows from the shift itself, so a loaded shift shows the same note. */
export function pprSlip(world: World): PprSlip | null {
  const { rules } = world.idx.def, ppr = world.level.ppr ?? []; if (!hasSlip(rules, ppr)) return null;
  const landings = world.rulings.filter((ruling) => ruling.question === "landing"), wrong = new Set(landings.filter((ruling) => ruling.allowed && !ruling.granted).map((ruling) => ruling.callsign));
  const arrives = (callsign: string) => world.level.flights.some((flight) => flight.callsign === callsign && flight.kind === "arr");
  const finished = (callsign: string) => { const report = world.reportOf(callsign); return !!report && (arrives(callsign) ? report.serviced : report.actualAt !== null); };
  return {
    registered: ppr.map((callsign) => ({ callsign, state: wrong.has(callsign) ? "refused" : finished(callsign) ? "done" : "open" })),
    refused: [...wrong].filter((callsign) => !ppr.includes(callsign)), unpermitted: landings.filter((ruling) => ruling.granted && !ruling.allowed).map((ruling) => ruling.callsign),
    ...(rules?.hours && { hours: { regular: rules.hours.regular, ppr: rules.hours.ppr } }),
    ...(rules?.trainingCircuits && { circuits: { banned: rules.trainingCircuits.banned, quietOnly: rules.trainingCircuits.quietOnly ?? [], belowKg: rules.trainingCircuits.belowKg } }),
  };
}
