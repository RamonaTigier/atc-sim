/** Which voice speaks for whom. No browser API here, so it can be tested headless. */
export interface VoiceInfo { voiceURI: string; name: string; lang: string; localService: boolean }

const region = (voice: VoiceInfo) => voice.lang.replace("_", "-").split("-")[1]?.toUpperCase();
/** "Microsoft Katja Online (Natural) - German (Germany)" → "Katja" */
export const shortName = (voice: VoiceInfo) => voice.name.split(" - ")[0]!.replace(/^(Microsoft|Google|Apple)\s+/i, "").replace(/\s*(Online)?\s*\(.*\)|\s+(Online|Desktop|Mobile)\b/gi, "").replace(/Multilingual/i, "").trim() || voice.name;

/** All voices of a language: home region first, and a second version of the same speaker last. */
export function languageVoices<V extends VoiceInfo>(all: readonly V[], language: "de" | "en", online: boolean): V[] {
  const home = language === "de" ? "DE" : "GB";
  const seen = new Set<string>(), unique: V[] = [], twins: V[] = [];
  const rank = (voice: V) => (region(voice) === home ? 0 : 2) + (voice.localService ? 1 : 0);
  const usable = all.filter((voice) => voice.lang.toLowerCase().split(/[-_]/)[0] === language && (online || voice.localService));
  for (const voice of [...usable].sort((a, b) => rank(a) - rank(b))) {
    const name = shortName(voice).toLowerCase();
    (seen.has(name) ? twins : unique).push(voice); seen.add(name);
  }
  return [...unique, ...twins];
}

export interface Role { uri: string; pitch: number }
/** Only crews that have to share a voice are told apart by pitch. */
const PITCHES = [1, .84, 1.17, .74, 1.3];

/** Gives every aircraft its own voice for the whole flight. */
export class VoiceCast {
  private roles = new Map<string, Role>();

  /** `own` is the controller's voice and only used for crews if there is no other. */
  roleFor(callsign: string, active: Iterable<string>, voices: readonly string[], own: string): Role {
    const crew = voices.filter((uri) => uri !== own), pool = crew.length ? crew : [own];
    const known = this.roles.get(callsign);
    if (known && pool.includes(known.uri)) return known;
    const users = new Map(pool.map((uri) => [uri, new Set<number>()]));
    if (!crew.length) users.get(own)!.add(1);
    for (const other of active) { const role = this.roles.get(other); if (other !== callsign && role) users.get(role.uri)?.add(role.pitch); }
    // Among equally free voices take the one that has rested longest, so departed crews are not echoed at once.
    const last = [...this.roles.values()].map((role) => role.uri);
    const uri = [...pool].sort((a, b) => users.get(a)!.size - users.get(b)!.size || last.lastIndexOf(a) - last.lastIndexOf(b))[0]!;
    const role = { uri, pitch: PITCHES.find((pitch) => !users.get(uri)!.has(pitch)) ?? 1 };
    this.roles.delete(callsign); this.roles.set(callsign, role);
    return role;
  }

  /** Stored with the saved game, so crews sound the same after loading. */
  export(): Record<string, Role> { return Object.fromEntries(this.roles); }
  restore(roles: unknown): void {
    this.roles.clear();
    if (!roles || typeof roles !== "object") return;
    for (const [callsign, role] of Object.entries(roles)) if (typeof role?.uri === "string" && role.pitch >= .5 && role.pitch <= 2) this.roles.set(callsign, { uri: role.uri, pitch: role.pitch });
  }
}
