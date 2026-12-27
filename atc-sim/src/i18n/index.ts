import { de, type Messages } from "./de";
import { en } from "./en";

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

export const language = (): Language => active;

export function setLanguage(next: Language): void {
  active = next;
  T = messages[next];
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
