import type { RadioLine } from "../sim/types";
import { R } from "../i18n";

/**
 * Turns radio lines into spoken calls and decides which of them are heard.
 * No browser API here, so it can be tested headless. Speech never feeds back into the simulation.
 */
export interface Call {
  id: number;
  callsign: string;
  speaker: "controller" | "crew";
  /** Unprompted crew message, not the answer to an instruction. */
  report: boolean;
  urgent: boolean;
  text: string;
  /** Simulated length of the transmission, null for reports. */
  seconds: number | null;
}

const LETTERS = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliett", "Kilo", "Lima", "Mike",
  "November", "Oscar", "Papa", "Quebec", "Romeo", "Sierra", "Tango", "Uniform", "Victor", "Whiskey", "X-Ray", "Yankee", "Zulu"];
/** Only where the spoken name resembles the displayed prefix. Everything else is spelled, so ear and screen match. */
const TELEPHONY: Record<string, string> = { AUR: "Aurora", NRD: "Nordic", SKY: "Skyline" };

const digits = (value: string) => [...value].map((digit) => R.speech.digits[Number(digit)]).join(" ");
const spell = (value: string) => [...value].map((letter) => LETTERS[letter.charCodeAt(0) - 65]).join(" ");

/**
 * How German voices have to read the spelling alphabet to sound right. They would say "Iks-Rai" for X-Ray and
 * "Mieke" for Mike. Only the voice gets this text, everything on screen keeps the official spelling.
 */
const GERMAN_SOUND: Record<string, string> = { Charlie: "Tscharli", Juliett: "Dschuliett", Mike: "Maik", Oscar: "Oskar", Quebec: "Kebeck", Uniform: "Juniform", Victor: "Viktor", Whiskey: "Wiski", Yankee: "Jänki", Zulu: "Suhlu", Echo: "Ekko" };
/**
 * X-Ray has no spelling that every German voice gets right, and the browser offers no phonetic input. So the player
 * can choose by ear. "Reh" comes first: a German word that no voice can misread, close to the English "ray".
 */
export const XRAY_SOUNDS = ["Ecks-Reh", "Ecks Ray", "Ecks-Rey", "Ecks-Reji", "Ex-Räi", "X-Ray"] as const;
export type XraySound = typeof XRAY_SOUNDS[number];
export const pronounced = (text: string, voiceLanguage: string, xray: XraySound = XRAY_SOUNDS[0]): string => /^de/i.test(voiceLanguage)
  ? text.replace(new RegExp(`(?<!\\p{L})(${Object.keys(GERMAN_SOUND).join("|")}|X-Ray)(?!\\p{L})`, "gu"), (word) => word === "X-Ray" ? xray : GERMAN_SOUND[word]!) : text;

/** Radio phraseology: single digits, spelled letters. Altitudes stay whole numbers. */
export function spokenText(text: string): string {
  return text
    .replace(/[()]/g, "")
    // Aircraft registrations are spelled out: D-EKLM.
    .replace(/(?<![\p{L}\d])([A-Z])-([A-Z]{4})(?![\p{L}\d])/gu, (_, country: string, rest: string) => spell(country + rest))
    // American registrations: N142KX.
    .replace(/(?<![\p{L}\d])N(\d{1,5})([A-Z]{1,2})(?![\p{L}\d])/gu, (_, number: string, rest: string) => `${spell("N")} ${digits(number)} ${spell(rest)}`)
    // Gliders carry digits: D-4718.
    .replace(/(?<![\p{L}\d])([A-Z])-(\d{4})(?!\d)/gu, (_, country: string, number: string) => `${spell(country)} ${digits(number)}`)
    .replace(/(\d{3})\.(\d+)/g, (_, whole: string, part: string) => `${digits(whole)} ${R.speech.decimal} ${digits(part)}`)
    .replace(/(?<![\p{L}\d])([A-Z]{3})(\d+)/gu, (_, prefix: string, number: string) => `${TELEPHONY[prefix] ?? spell(prefix)} ${digits(number)}`)
    .replace(/(?<![\p{L}\d])([A-Z])(\d*)(?![\p{L}\d]|-Ray)/gu, (_, letter: string, number: string) => `${spell(letter)} ${digits(number)}`.trim())
    .replace(new RegExp(`(?<!\\d)\\d+(?!\\d)(?! ${R.speech.feet})`, "g"), digits)
    .replace(/(?<!\p{L})[A-Z]{4,}(?!\p{L})/gu, (fix) => fix[0] + fix.slice(1).toLowerCase());
}

/** Null for system messages, which are not radio. */
export function callFrom(line: RadioLine): Call | null {
  if (line.seat === "SYS") return null;
  // Instructions occupy a channel. A seat without one marks a crew reporting to that seat.
  const report = line.seat !== "PILOT" && line.channel === undefined;
  const crew = line.seat === "PILOT" || report;
  // Readbacks already end with the callsign.
  const text = line.seat === "PILOT" ? line.text : `${line.callsign}, ${line.text}`;
  return { id: line.id, callsign: line.callsign, speaker: crew ? "crew" : "controller", report, urgent: !!line.urgent, text: spokenText(text),
    seconds: line.endsAt === undefined ? null : line.endsAt - line.t };
}

/** Rough length at normal rate, good enough to pick a rate and to notice a stuck voice. */
export const speechSeconds = (text: string) => .4 + text.length / 15;

/** Speaks faster when the simulated transmission is shorter than the sentence, but stays easy to follow in real time. */
export function speechRate(call: Call, speed: number): number {
  const limit = Math.min(1.5, 1.25 + (speed - 1) * .125);
  return call.seconds === null ? limit - .1 : Math.max(1.05, Math.min(limit, speechSeconds(call.text) * speed / call.seconds));
}

export const MAX_WAIT_MS = 8_000;
export const MAX_WAIT_URGENT_MS = 15_000;
export const MAX_WAITING = 4;

/** One call at a time. Urgent calls go first, stale routine calls are dropped instead of piling up. */
export class RadioQueue {
  private waiting: { call: Call; at: number }[] = [];
  /** Callsigns whose instruction was dropped. Their readback alone would make no sense. */
  private orphaned = new Set<string>();
  get size() { return this.waiting.length; }

  add(call: Call, now: number, speed = 1): void {
    if (call.speaker === "crew" && !call.report) {
      if (this.orphaned.delete(call.callsign) && !call.urgent) return;
      // At 4x only instructions, reports and urgent calls fit.
      if (speed >= 4 && !call.urgent) return;
    } else this.orphaned.delete(call.callsign);
    this.waiting.push({ call, at: now });
    while (this.waiting.length > MAX_WAITING) {
      const oldest = this.waiting.find((item) => !item.call.urgent);
      if (!oldest) break;
      this.drop(oldest.call);
    }
  }

  next(now: number): Call | undefined {
    for (const { call, at } of [...this.waiting]) if (now - at > (call.urgent ? MAX_WAIT_URGENT_MS : MAX_WAIT_MS)) this.drop(call);
    const item = this.waiting.find(({ call }) => call.urgent) ?? this.waiting[0];
    if (item) this.waiting.splice(this.waiting.indexOf(item), 1);
    return item?.call;
  }

  /** An interrupted call starts again from the beginning. */
  putBack(call: Call, now: number): void { this.waiting.unshift({ call, at: now }); }
  /** Waiting time does not count while the game is paused. */
  delay(ms: number): void { for (const item of this.waiting) item.at += ms; }
  clear(): void { this.waiting = []; this.orphaned.clear(); }

  private drop(call: Call): void {
    const index = this.waiting.findIndex((item) => item.call === call);
    if (index < 0) return;
    this.waiting.splice(index, 1);
    if (call.speaker !== "controller") return;
    const reply = this.waiting.findIndex(({ call: other }) => other.callsign === call.callsign && other.speaker === "crew" && !other.report);
    if (reply >= 0) this.waiting.splice(reply, 1); else this.orphaned.add(call.callsign);
  }
}
