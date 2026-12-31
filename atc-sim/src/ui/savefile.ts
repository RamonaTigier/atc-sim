import { GAME } from "../about";

/**
 * The player's whole progress as one file: running shifts, best results and options.
 *
 * The content is scrambled with a simple key so nobody reads or changes it by accident. This is no
 * protection against cheating: the key is part of the finished game. It works without
 * `crypto.subtle`, which browsers withhold from pages in the local network.
 */
export const FILE_FORMAT = 1, MAX_FILE_BYTES = 20_000_000;
const MARK = "final-vector-save";

const SAVES = "final-vector.saves.v1", RECORDS = "final-vector.records.v2", WINDOW = "final-vector.window.v1.";
const OPTIONS = ["language", "sound.v1", "quality", "safety", "radio", "scenario", "focus", "surroundings", "keys", "access", "turn", "monitors", "notes", "final-bay", "shift-filter"].map((name) => `final-vector.${name}`);
/** Everything else stays where it is: map data is loaded again, pauses after server errors belong to one browser. */
export const belongsInFile = (key: string): boolean => key === SAVES || key === RECORDS || OPTIONS.includes(key) || key.startsWith(WINDOW);

/** Number of the key a file was written with, and all keys this build can read */
export interface KeyRing { current: number; keys: Record<number, string> }
/** Used while there is no own key file. Number 0 is reserved for it. */
export const TEST_KEYS: KeyRing = { current: 0, keys: { 0: "final-vector-testschluessel" } };
declare const __SAVE_KEYS__: KeyRing | null | undefined;
/** Vite puts the content of `save-keys.json` here. Tests outside the browser use the test key. */
export const gameKeys = (): KeyRing => typeof __SAVE_KEYS__ === "undefined" || !__SAVE_KEYS__ ? TEST_KEYS : __SAVE_KEYS__;

export interface SaveContent { game: string; savedAt: number; data: Record<string, string> }
export type Problem = "foreign" | "damaged" | "key" | "newer";
export type Decoded = { ok: true; content: SaveContent } | { ok: false; problem: Problem };

/** 53 bit checksum (cyrb53). Finds damage, not intent. */
function checksum(bytes: Uint8Array): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const byte of bytes) { a = Math.imul(a ^ byte, 2654435761); b = Math.imul(b ^ byte, 1597334677); }
  a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, "0");
}
/** Applies a stream of pseudo random bytes made from key and salt. Doing it twice restores the original. */
function scramble(bytes: Uint8Array, key: string, salt: string): Uint8Array {
  const seed = [2166136261, 3339675911, 1540483477, 668265263].map((start) => { let h = start; for (const char of `${salt}|${key}`) h = Math.imul(h ^ char.codePointAt(0)!, 16777619) ^ h >>> 15; return h >>> 0; }) as [number, number, number, number];
  let [a, b, c, d] = seed;
  const next = () => { const t = (a + b | 0) + d | 0; d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = (c << 21 | c >>> 11) + t | 0; return t >>> 0; };
  for (let i = 0; i < 12; i++) next();
  const out = new Uint8Array(bytes.length); let word = 0;
  for (let i = 0; i < bytes.length; i++) { if (i % 4 === 0) word = next(); out[i] = bytes[i]! ^ word >>> i % 4 * 8 & 255; }
  return out;
}
const toBase64 = (bytes: Uint8Array): string => { let text = ""; for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(text); };
const fromBase64 = (text: string): Uint8Array => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

export function encodeSave(content: SaveContent, ring: KeyRing = gameKeys(), salt = Math.random().toString(36).slice(2, 12)): string {
  const plain = new TextEncoder().encode(JSON.stringify(content));
  return `${JSON.stringify({ type: MARK, format: FILE_FORMAT, key: ring.current, salt, check: checksum(plain), data: toBase64(scramble(plain, ring.keys[ring.current]!, salt)) }, null, 1)}\n`;
}

/** Checks everything before the caller replaces anything. */
export function decodeSave(text: string, ring: KeyRing = gameKeys()): Decoded {
  const no = (problem: Problem): Decoded => ({ ok: false, problem });
  let file: Record<string, unknown>;
  try { file = JSON.parse(text.replace(/^\uFEFF/, "")) as Record<string, unknown>; } catch { return no(text.includes(MARK) ? "damaged" : "foreign"); }
  if (!file || typeof file !== "object" || file.type !== MARK) return no("foreign");
  if (typeof file.format === "number" && file.format > FILE_FORMAT) return no("newer");
  if (typeof file.key !== "number" || typeof file.salt !== "string" || typeof file.data !== "string" || typeof file.check !== "string") return no("damaged");
  if (!Object.hasOwn(ring.keys, file.key)) return no("key");
  try {
    const plain = scramble(fromBase64(file.data), ring.keys[file.key]!, file.salt); if (checksum(plain) !== file.check) return no("damaged");
    const content = JSON.parse(new TextDecoder().decode(plain)) as SaveContent;
    if (typeof content.game !== "string" || !Number.isFinite(content.savedAt) || !content.data || typeof content.data !== "object") return no("damaged");
    const data = Object.fromEntries(Object.entries(content.data).filter(([key, value]) => belongsInFile(key) && typeof value === "string"));
    return { ok: true, content: { game: content.game, savedAt: content.savedAt, data } };
  } catch { return no("damaged"); }
}

type Store = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
const read = (store: Store): Record<string, string> => Object.fromEntries(Array.from({ length: store.length }, (_, i) => store.key(i)!).filter(belongsInFile).map((key) => [key, store.getItem(key)!]));
export const collect = (store: Store, savedAt: number): SaveContent => ({ game: GAME.version, savedAt, data: read(store) });

/** Replaces the progress in this browser. If the browser refuses, everything is as before. */
export function replaceWith(store: Store, content: SaveContent): boolean {
  const before = read(store), put = (data: Record<string, string>) => { for (const key of Object.keys(read(store))) store.removeItem(key); for (const [key, value] of Object.entries(data)) store.setItem(key, value); };
  try { put(content.data); return true; } catch { try { put(before); } catch { /* Nothing more can be done. */ } return false; }
}

const count = (text: string | undefined): number => { try { const value: unknown = JSON.parse(text ?? "{}"); return value && typeof value === "object" && !Array.isArray(value) ? Object.keys(value).length : 0; } catch { return 0; } };
export interface Summary { shifts: number; records: number }
export const summary = (data: Record<string, string>): Summary => ({ shifts: count(data[SAVES]), records: count(data[RECORDS]) });

const two = (value: number) => String(value).padStart(2, "0");
export const fileName = (at: Date): string => `runway-vacated-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}.fvsave`;

export function downloadText(name: string, text: string, type: string): void {
  const url = URL.createObjectURL(new Blob([text], { type })), link = document.createElement("a");
  link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
/** Returns false if there is nothing to save or the browser does not let the page read its own storage. */
export function downloadSave(): boolean {
  try { const now = new Date(); downloadText(fileName(now), encodeSave(collect(localStorage, now.getTime())), "application/octet-stream"); return true; } catch { return false; }
}
