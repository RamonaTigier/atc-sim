/** The monitors on the left and the radio window. Which ones are shown is remembered in the browser. */
export const MONITORS = ["ground", "radar", "traffic"] as const;
export type Monitor = typeof MONITORS[number];
export interface Shown { monitors: readonly Monitor[]; radio: boolean }
const STORE = "final-vector.monitors", BEFORE = "final-vector.focus";
export const ALL: readonly Monitor[] = MONITORS;
const ordered = (list: readonly string[]): Monitor[] => MONITORS.filter((id) => list.includes(id));

export const toggled = (shown: readonly Monitor[], id: Monitor): Monitor[] => ordered(shown.includes(id) ? shown.filter((item) => item !== id) : [...shown, id]);
/** One key goes through all, each one alone, and none. A mix chosen with the buttons leads back to all. */
export function nextShown(shown: readonly Monitor[]): Monitor[] {
  if (shown.length === MONITORS.length) return [MONITORS[0]]; if (shown.length !== 1) return [...MONITORS];
  const next = MONITORS[MONITORS.indexOf(shown[0]!) + 1]; return next ? [next] : [];
}
export const parseShown = (text: string | null): Shown | null => text === null ? null : { monitors: ordered(text.split(",")), radio: text.split(",").includes("radio") };
export const serializeShown = ({ monitors, radio }: Shown): string => [...monitors, ...(radio ? ["radio"] : [])].join(",");

/** `?focus=1` shows the picture alone, as links from before 0.3.8 did. */
export function readShown(): Shown {
  try {
    if (new URLSearchParams(location.search).get("focus") === "1") return { monitors: [], radio: false };
    const saved = parseShown(localStorage.getItem(STORE)); if (saved) return saved;
    return localStorage.getItem(BEFORE) === "true" ? { monitors: [], radio: false } : { monitors: ALL, radio: true };
  } catch { return { monitors: ALL, radio: true }; }
}
export function writeShown(shown: Shown): void { try { localStorage.setItem(STORE, serializeShown(shown)); } catch { /* Applies to this session only. */ } }
