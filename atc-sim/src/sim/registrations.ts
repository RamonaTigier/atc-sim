import type { AircraftTypeDef } from "./types";
import type { Rng } from "./rng";

/**
 * Invented registrations that are built like real ones. No register is used or included, so a match with a real
 * aircraft can only be a coincidence; the credits say so.
 */
export type RegistrationCountry = "DE" | "US";
const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"], US_LETTERS = LETTERS.filter((letter) => letter !== "I" && letter !== "O");

/** First letter after "D-": the class by maximum takeoff mass and number of engines (LuftVZO, Anlage 1). Gliders carry digits instead. */
export function germanClass(type: AircraftTypeDef): string {
  const kg = type.load?.maxKg ?? type.light?.massKg ?? 0;
  if (type.shape === "helicopter") return "H";
  if (type.id === "UL") return "M";
  if (kg > 20_000) return "A"; if (kg > 14_000) return "B"; if (kg > 5_700) return "C";
  return type.light?.engines === 1 ? kg > 2_000 ? "F" : "E" : kg > 2_000 ? "I" : "G";
}
/** Emergency signals and Q codes are kept off registrations, as are abbreviations German number plates may not carry. */
const unusable = (letters: string): boolean => /^(SOS|PAN|TTT|XXX)$|^Q|SS|KZ|NS|HJ|SA/.test(letters);

function draw(rng: Rng, country: RegistrationCountry, type: AircraftTypeDef): string {
  if (country === "US") {
    // N1 to N99 belong to the authority itself. Most small aircraft have four or five signs.
    const kind = rng.next(), number = (digits: number) => String(rng.int(10 ** (digits - 1), 10 ** digits - 1)), letter = () => rng.pick(US_LETTERS);
    return kind < .4 ? `N${number(3)}${letter()}${letter()}` : kind < .75 ? `N${number(4)}${letter()}` : kind < .87 ? `N${number(5)}` : kind < .95 ? `N${number(3)}${letter()}` : `N${number(2)}${letter()}${letter()}`;
  }
  if (type.shape === "glider") return `D-${rng.int(1000, 9999)}`;
  for (;;) { const letters = Array.from({ length: 3 }, () => rng.pick(LETTERS)).join(""); if (!unusable(letters)) return `D-${germanClass(type)}${letters}`; }
}

/** Hands out registrations for one shift. No two are the same or end alike, because pilots are called by the end of theirs. */
export function registrar(rng: Rng, country: RegistrationCountry, taken: Iterable<string> = []): (type: AircraftTypeDef) => string {
  const ends = new Set([...taken].map((text) => text.slice(-2)));
  return (type) => { for (;;) { const text = draw(rng, country, type), end = text.slice(-2); if (!ends.has(end)) { ends.add(end); return text; } } };
}
