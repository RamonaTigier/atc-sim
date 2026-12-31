/**
 * Keyboard shortcuts. A shortcut belongs to a place on the keyboard (`KeyboardEvent.code`), not to a letter:
 * the fingers stay where they are on every layout, only the labels differ. F keys are never used, browsers and
 * Windows need them for help, search and reloading.
 */
const STORE = "final-vector.keys";

export const LAYOUTS = ["qwertz", "qwerty", "azerty"] as const;
export type Layout = typeof LAYOUTS[number];
export const ACTION_GROUPS = {
  flights: ["clearance", "nextRequest", "permit", "deny", "nextFlight"],
  time: ["pause", "speed1", "speed2", "speed4"],
  view: ["viewTower", "viewFollow", "viewTop", "viewOverview", "turnWith", "focus", "radioMonitor", "finalBay"],
  other: ["help"],
} as const;
export type ActionGroup = keyof typeof ACTION_GROUPS;
export type KeyAction = typeof ACTION_GROUPS[ActionGroup][number];
export const ACTIONS = Object.values(ACTION_GROUPS).flat() as KeyAction[];
export type Bindings = Record<KeyAction, string>;

export const DEFAULT_KEYS: Readonly<Bindings> = {
  clearance: "KeyE", nextRequest: "KeyN", permit: "KeyJ", deny: "KeyK", nextFlight: "Tab",
  pause: "Space", speed1: "Digit1", speed2: "Digit2", speed4: "Digit4",
  viewTower: "KeyA", viewFollow: "KeyS", viewTop: "KeyD", viewOverview: "KeyF", turnWith: "KeyG", focus: "KeyV", radioMonitor: "KeyR", finalBay: "KeyB", help: "KeyH",
};

/** The writing part of the keyboard, row by row. ISO keyboards have all of these keys, US keyboards lack the last row's first. */
export const KEY_ROWS = [
  ["Backquote", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9", "Digit0", "Minus", "Equal"],
  ["KeyQ", "KeyW", "KeyE", "KeyR", "KeyT", "KeyY", "KeyU", "KeyI", "KeyO", "KeyP", "BracketLeft", "BracketRight"],
  ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote", "Backslash"],
  ["IntlBackslash", "KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma", "Period", "Slash"],
] as const;
const CAPS: Record<Layout, readonly string[]> = {
  qwertz: ["^1234567890ß´", "QWERTZUIOPÜ+", "ASDFGHJKLÖÄ#", "<YXCVBNM,.-"],
  qwerty: ["`1234567890-=", "QWERTYUIOP[]", "ASDFGHJKL;'\\", "\\ZXCVBNM,./"],
  azerty: ["²1234567890)=", "AZERTYUIOP^$", "QSDFGHJKLMù*", "<WXCVBN,;:!"],
};
/** Keys that look the same everywhere. Words come from the language files. */
const NAMED = ["Space", "Tab", "Backspace", "Delete", "Insert", "Home", "End", "PageUp", "PageDown"] as const;
export type NamedKey = typeof NAMED[number];
const SIGNS: Record<string, string> = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", NumpadAdd: "Num +", NumpadSubtract: "Num −", NumpadMultiply: "Num ×", NumpadDivide: "Num ÷", NumpadDecimal: "Num ." };

/** Label printed on a key, or nothing if the key cannot be used. */
export function labelFor(code: string, layout: Layout, names: Record<NamedKey, string>): string | null {
  for (const [row, codes] of KEY_ROWS.entries()) { const place = (codes as readonly string[]).indexOf(code); if (place >= 0) return CAPS[layout][row]![place]!; }
  return (NAMED as readonly string[]).includes(code) ? names[code as NamedKey] : Object.hasOwn(SIGNS, code) ? SIGNS[code]! : null;
}
/** Digits of the number block count as digits, as long as it types numbers. */
export const codeOf = (event: Pick<KeyboardEvent, "code" | "key">): string => /^Numpad\d$/.test(event.code) && /^\d$/.test(event.key) ? `Digit${event.key}` : event.code;
export const isUsable = (code: string): boolean => labelFor(code, "qwerty", {} as Record<NamedKey, string>) !== null || (NAMED as readonly string[]).includes(code);

/** Gives an action a key. If another action has it, both swap, so every action always has exactly one. */
export function assign(bindings: Bindings, action: KeyAction, code: string): { bindings: Bindings; swapped: KeyAction | null } {
  const swapped = ACTIONS.find((other) => other !== action && bindings[other] === code) ?? null;
  return { bindings: { ...bindings, ...(swapped && { [swapped]: bindings[action] }), [action]: code }, swapped };
}
/** Only differences are stored, so new defaults reach everyone who has not changed that key. Nonsense is ignored. */
export function parseKeys(text: string | null): { layout: Layout | null; bindings: Bindings } {
  let bindings: Bindings = { ...DEFAULT_KEYS }, layout: Layout | null = null;
  try {
    const stored = JSON.parse(text ?? "{}") as { layout?: unknown; keys?: Record<string, unknown> } | null;
    layout = LAYOUTS.find((item) => item === stored?.layout) ?? null;
    for (const action of ACTIONS) { const code = stored?.keys?.[action]; if (typeof code === "string" && isUsable(code)) bindings = assign(bindings, action, code).bindings; }
  } catch { /* Damaged data: the defaults apply. */ }
  return { layout, bindings };
}
export const serializeKeys = (layout: Layout | null, bindings: Bindings): string =>
  JSON.stringify({ ...(layout && { layout }), keys: Object.fromEntries(ACTIONS.filter((action) => bindings[action] !== DEFAULT_KEYS[action]).map((action) => [action, bindings[action]])) });

/** First guess from the language of the browser. */
export const guessLayout = (language: string): Layout => /^(de|cs|sk|hu|sl|hr)\b/i.test(language) ? "qwertz" : /^(fr(?!-(CA|CH))|nl-BE)\b/i.test(language) ? "azerty" : /^fr-CH\b/i.test(language) ? "qwertz" : "qwerty";

let chosen: Layout | null = null, guessed: Layout = "qwertz", current: Bindings = { ...DEFAULT_KEYS };
try { ({ layout: chosen, bindings: current } = parseKeys(localStorage.getItem(STORE))); guessed = guessLayout(navigator.language); } catch { /* Tests and blocked storage use the defaults. */ }

export const layout = (): Layout => chosen ?? guessed;
export const bindings = (): Bindings => current;
export const isDefault = (): boolean => ACTIONS.every((action) => current[action] === DEFAULT_KEYS[action]);
const save = () => { try { localStorage.setItem(STORE, serializeKeys(chosen, current)); } catch { /* The choice still applies to this visit. */ } };
export function chooseLayout(next: Layout): void { chosen = next; save(); }
export function bindKey(action: KeyAction, code: string): KeyAction | null { const result = assign(current, action, code); current = result.bindings; save(); return result.swapped; }
export function resetKeys(): void { current = { ...DEFAULT_KEYS }; save(); }

/** Chrome and Edge know the real layout. Returns true if the guess was wrong. A choice of the player always wins. */
export async function detectLayout(): Promise<boolean> {
  try {
    const map = await (navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap(); if (!map) return false;
    const found: Layout = map.get("KeyQ") === "a" ? "azerty" : map.get("KeyY") === "z" ? "qwertz" : "qwerty", before = layout(); guessed = found; return layout() !== before;
  } catch { return false; }
}
export const actionFor = (event: Pick<KeyboardEvent, "code" | "key">): KeyAction | null => { const code = codeOf(event); return ACTIONS.find((action) => current[action] === code) ?? null; };
