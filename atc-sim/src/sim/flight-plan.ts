import { getType } from "../data/aircraft-types";
import { challengeSeedHash } from "./challenge";
import { squawk } from "./commands";
import type { Aircraft, AirportDef } from "./types";
import type { World } from "./world";
import { departureFixes } from "./airport";

/** What a flight strip says about the flight itself. For reading only: no rule looks at it. */
export interface StripPlan { /** Transponder code, or nothing without a transponder */ squawk: string | null; from: string; to: string; /** Reporting points on the way in or out */ via: string[]; runway: string }

/** Everybody who flies by sight and has no code of their own */
const VISUAL_CODE = { DE: "7000", US: "1200" };
/** Real places that such a flight could come from or go to, picked by the game. No flight in the game follows a real timetable. */
const PLACES: Record<"DE" | "US" | "jets" | "far", readonly string[]> = {
  DE: ["EDLE", "EDLM", "EDLN", "EDLS", "EDLI", "EDLW", "EDLP", "EDKB", "EDKA", "EDDG"],
  US: ["KSAT", "KSSF", "KBAZ", "KERV", "KHYI", "KGTU", "KAUS"],
  jets: ["EDDF", "EDDM", "EDDH", "EHAM", "LFPG", "EGLL", "LOWW", "LSZH", "EKCH", "LEMD", "LIRF", "EPWA"],
  far: ["KJFK", "KORD", "OMDB", "RJTT", "WSSS", "FAOR", "SBGR", "VHHH"],
};
function placeFor(callsign: string, typeId: string, airport: AirportDef): string {
  const type = getType(typeId), us = airport.country === "US", list = type.light || type.shape === "helicopter" || type.shape === "glider" ? PLACES[us ? "US" : "DE"] : type.wake === "H" ? PLACES.far : PLACES.jets;
  const open = list.filter((icao) => icao !== airport.icao); return open[challengeSeedHash(`place:${callsign}`) % open.length]!;
}

export function stripPlan(world: World, ac: Pick<Aircraft, "callsign" | "typeId" | "kind" | "glider" | "visitor">): StripPlan {
  const { def, runway, radio } = world.idx, home = def.icao, flight = world.level.flights.find((item) => item.callsign === ac.callsign), info = radio.service === "info";
  const code = ac.glider ? null : info || ac.visitor ? VISUAL_CODE[def.country === "US" ? "US" : "DE"] : squawk(ac.callsign);
  // Gliders and jump aircraft come back to where they started.
  if (ac.glider || ac.visitor?.kind === "jump") return { squawk: code, from: home, to: home, via: [], runway: runway.id };
  const other = placeFor(ac.callsign, ac.typeId, def);
  if (ac.visitor) return { squawk: code, from: ac.visitor.stage === "leaving" ? home : other, to: ac.visitor.stage === "leaving" ? other : home, via: ac.visitor.route ? [ac.visitor.route] : [], runway: "" };
  return ac.kind === "arr"
    ? { squawk: code, from: other, to: home, via: [flight?.entryFix ?? def.arrival.entryFix, ...(flight?.arrivalRoute ?? [def.arrival.iafFix])], runway: runway.id }
    : { squawk: code, from: home, to: other, via: [...departureFixes(world.idx, ac.typeId)], runway: runway.id };
}
