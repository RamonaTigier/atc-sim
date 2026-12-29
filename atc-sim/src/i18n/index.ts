import { de, type Messages } from "./de";
import { en } from "./en";
import { enUS } from "./en-us";

export type { Messages };
export type Language = "de" | "en";

export const LANGUAGES: readonly { id: Language; label: string }[] = [
  { id: "de", label: "Deutsch" },
  { id: "en", label: "English" },
];
export const DEFAULT_LANGUAGE: Language = "de";

const STORAGE_KEY = "final-vector.language";
const messages: Record<Language, Messages> = { de, en };
const isLanguage = (value: unknown): value is Language => value === "de" || value === "en";

/**
 * Texts of the active language. Always read them when displaying (`T.menu.start`) and never keep
 * them in a module constant, or they stay in the old language after switching.
 */
export let T: Messages = messages[DEFAULT_LANGUAGE];
let active: Language = DEFAULT_LANGUAGE;

/** Language spoken on the radio if the airport asks for its own, whatever the player reads on screen */
export type RadioLanguage = "en-US";
/**
 * Texts of the radio: everything that is spoken, including digits, stations and the ATIS. The same as T unless
 * the airport has its own language. Read it when needed, like T.
 */
export let R: Messages = T;
let spoken: RadioLanguage | undefined;

/** The game calls this for the airport being played, and without an argument in the menu. */
export function tuneRadio(airport?: RadioLanguage): void {
  spoken = airport;
  R = airport ? enUS : T;
}
/** Language of the voices, and the country whose voices come first */
export const radioLanguage = (): Language => spoken ? "en" : active;
export const radioHome = (): string => spoken ? "US" : active === "de" ? "DE" : "GB";

export const language = (): Language => active;

export function setLanguage(next: Language): void {
  active = next;
  T = messages[next];
  tuneRadio(spoken);
}

/** Browser only: `?lang=en` takes precedence over the stored choice, German is the fallback. */
export function restoreLanguage(): void {
  let stored: string | null = null;
  try { stored = localStorage.getItem(STORAGE_KEY); } catch { /* Without storage the default language applies. */ }
  const requested = new URLSearchParams(location.search).get("lang");
  setLanguage(isLanguage(requested) ? requested : isLanguage(stored) ? stored : DEFAULT_LANGUAGE);
  document.documentElement.lang = active;
}

export function chooseLanguage(next: Language): void {
  setLanguage(next);
  document.documentElement.lang = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* The choice then only lasts for this session. */ }
}
