import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

/** Own keys for saved game files. They lie next to the repository, in the folder of the airport data, so no commit can contain them. */
export const KEY_FILE = fileURLToPath(new URL("../../../atc-sim-json/save-keys.json", import.meta.url));
interface KeyRing { current: number; keys: Record<number, string> }

/** Rejects anything that would produce files nobody can open again. */
export function checkKeys(value: unknown): KeyRing {
  const ring = value as KeyRing | null, fail = (reason: string) => { throw new Error(`save-keys.json: ${reason}`); };
  if (!ring || typeof ring !== "object" || !ring.keys || typeof ring.keys !== "object") fail("„keys“ fehlt");
  for (const [number, key] of Object.entries(ring!.keys)) {
    if (!/^[1-9]\d{0,5}$/.test(number)) fail(`Nummer ${number} ist nicht erlaubt, 0 ist der Testschlüssel`);
    if (typeof key !== "string" || key.length < 12) fail(`Schlüssel ${number} braucht mindestens 12 Zeichen`);
    if (/^hier-steht/.test(key)) fail("Das ist noch die Vorlage. Einen eigenen Schlüssel erzeugt: npm run save:key");
  }
  if (!Object.hasOwn(ring!.keys, ring!.current)) fail(`Schlüssel ${String(ring!.current)} („current“) fehlt`);
  return ring!;
}
/** Without an own file the game uses its test key. */
export function readKeys(file = KEY_FILE): KeyRing | null {
  if (!existsSync(file)) return null;
  let value: unknown; try { value = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { throw new Error("save-keys.json ist kein gültiges JSON"); }
  return checkKeys(value);
}
/** Adds a new key and keeps the old ones, otherwise older files could no longer be loaded. */
export function addKey(file = KEY_FILE): KeyRing {
  const old = readKeys(file), current = Math.max(0, ...Object.keys(old?.keys ?? {}).map(Number)) + 1;
  const ring = checkKeys({ current, keys: { ...old?.keys, [current]: randomBytes(24).toString("base64url") } });
  mkdirSync(dirname(file), { recursive: true }); writeFileSync(`${file}.part`, `${JSON.stringify(ring, null, 2)}\n`); renameSync(`${file}.part`, file); return ring;
}
