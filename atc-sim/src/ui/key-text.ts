import { T } from "../i18n";
import { ACTIONS, bindings, labelFor, layout, type KeyAction } from "./keys";

export const codeLabel = (code: string): string => labelFor(code, layout(), T.keyboard.named) ?? code;
/** What is printed on the key the player presses for this action. */
export const keyLabel = (action: KeyAction): string => codeLabel(bindings()[action]);
/** Texts name an action in braces, so they stay right when keys or the layout change. */
export const withKeys = (text: string): string => text.replace(/\{(\w+)\}/g, (whole, name: string) => (ACTIONS as string[]).includes(name) ? keyLabel(name as KeyAction) : whole);
/** The simulation marks yes and no with J and K. Which keys that means is decided here. */
export const RULING_KEYS: Record<string, KeyAction> = { J: "permit", K: "deny" };
