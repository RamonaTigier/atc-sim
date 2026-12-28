/**
 * Display and accessibility settings. They act on <html>, so styles and the 3D view read them without knowing
 * the interface: data-theme, data-motion and --text-scale. The colours themselves are in ui/themes.css.
 */
export const THEMES = ["dark", "light", "contrast", "system"] as const;
export type Theme = typeof THEMES[number];
export const TEXT_SCALES = [100, 115, 130, 150] as const;
export type TextScale = typeof TEXT_SCALES[number];
export const MOTIONS = ["system", "reduced", "full"] as const;
export type Motion = typeof MOTIONS[number];
export interface Access { theme: Theme; text: TextScale; motion: Motion; /** Reads radio and events to a screen reader */ announce: boolean }
export const DEFAULT_ACCESS: Access = { theme: "dark", text: 100, motion: "system", announce: false };
const STORAGE_KEY = "final-vector.access";

/** Unknown or damaged values fall back one by one, so an older version never loses all of them. */
export function parseAccess(text: string | null): Access {
  let raw: Partial<Record<keyof Access, unknown>> = {};
  try { const value: unknown = JSON.parse(text ?? "{}"); if (value && typeof value === "object") raw = value; } catch { /* Defaults apply. */ }
  const pick = <V>(list: readonly V[], value: unknown, fallback: V): V => list.find((item) => item === value) ?? fallback;
  return { theme: pick(THEMES, raw.theme, DEFAULT_ACCESS.theme), text: pick(TEXT_SCALES, raw.text, DEFAULT_ACCESS.text), motion: pick(MOTIONS, raw.motion, DEFAULT_ACCESS.motion), announce: raw.announce === true };
}

/** What the choice means on this computer */
export function resolveAccess(access: Access, system: { light: boolean; contrast: boolean; reduced: boolean }): { theme: Exclude<Theme, "system">; reduced: boolean } {
  return { theme: access.theme !== "system" ? access.theme : system.contrast ? "contrast" : system.light ? "light" : "dark", reduced: access.motion === "system" ? system.reduced : access.motion === "reduced" };
}

const matches = (query: string) => matchMedia(query).matches;
export function applyAccess(access: Access): void {
  const { theme, reduced } = resolveAccess(access, { light: matches("(prefers-color-scheme: light)"), contrast: matches("(prefers-contrast: more)"), reduced: matches("(prefers-reduced-motion: reduce)") }), root = document.documentElement;
  root.dataset.theme = theme; root.dataset.motion = reduced ? "reduced" : "full"; root.dataset.text = String(access.text); root.style.setProperty("--text-scale", String(access.text / 100));
}
export const readAccess = (): Access => { try { return parseAccess(localStorage.getItem(STORAGE_KEY)); } catch { return DEFAULT_ACCESS; } };
export function writeAccess(access: Access): void { applyAccess(access); try { localStorage.setItem(STORAGE_KEY, JSON.stringify(access)); } catch { /* Applies to this visit only. */ } }
/** Applies the settings and follows changes of the operating system. */
export function startAccess(): void {
  applyAccess(readAccess());
  for (const query of ["(prefers-color-scheme: light)", "(prefers-contrast: more)", "(prefers-reduced-motion: reduce)"]) matchMedia(query).addEventListener("change", () => applyAccess(readAccess()));
}
export const reducedMotion = (): boolean => typeof document !== "undefined" && document.documentElement.dataset.motion === "reduced";
