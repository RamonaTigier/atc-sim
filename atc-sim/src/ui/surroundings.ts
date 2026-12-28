import { AIRPORTS, getAirport } from "../data/airports";
import { convertSurroundings, isSurroundings, surroundingsQuery, type MapReply, type Surroundings } from "../data/surroundings";

/** Public Overpass servers, asked one after the other. Both allow requests from a browser. */
const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
const DATABASE = "final-vector", STORE = "surroundings", SETTING = "final-vector.surroundings", TIMEOUT_MS = 100_000;

export const airportsWithSurroundings = () => Object.values(AIRPORTS).filter((airport) => airport.geo);

export function readAutoLoad(): boolean { try { return localStorage.getItem(SETTING) !== "off"; } catch { return true; } }
export function writeAutoLoad(on: boolean): void { try { localStorage.setItem(SETTING, on ? "on" : "off"); } catch { /* Applies to this session only. */ } }

/**
 * The servers are run by volunteers and block addresses that keep asking. After a failure the game
 * leaves them alone: an hour before it asks by itself again, two minutes before the button works.
 */
const FAILED = "final-vector.surroundings.failed", AUTO_PAUSE_MS = 3_600_000, BUTTON_PAUSE_MS = 120_000;
/** Deleted by the player: it stays away until the button is used. */
const DELETED = -1;
const failures = new Map<string, number>();
function failedAt(id: string): number {
  if (failures.has(id)) return failures.get(id)!;
  try { const value: unknown = JSON.parse(localStorage.getItem(FAILED) ?? "{}"); return Number((value as Record<string, unknown> | null)?.[id]) || 0; } catch { return 0; }
}
function noteFailure(id: string, at: number): void {
  failures.set(id, at);
  try { localStorage.setItem(FAILED, JSON.stringify(Object.fromEntries(airportsWithSurroundings().map((airport) => [airport.id, failedAt(airport.id)])))); } catch { /* Kept in memory. */ }
}
const rested = (id: string, pause: number) => { const since = Date.now() - failedAt(id); return since < 0 || since >= pause; };
export const mayAutoLoad = (id: string): boolean => readAutoLoad() && failedAt(id) !== DELETED && rested(id, AUTO_PAUSE_MS);
export const mayRetry = (id: string): boolean => rested(id, BUTTON_PAUSE_MS);

/** The map data is far too large for localStorage, so it has its own database. */
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); request.onblocked = () => reject(new Error("blocked"));
  });
}
async function access<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  try { return await new Promise<T>((resolve, reject) => { const transaction = db.transaction(STORE, mode), request = work(transaction.objectStore(STORE)); transaction.oncomplete = () => resolve(request.result); transaction.onerror = transaction.onabort = () => reject(transaction.error); }); }
  finally { db.close(); }
}

const memory = new Map<string, Surroundings>(), running = new Map<string, Promise<Surroundings>>();

export async function storedSurroundings(id: string): Promise<Surroundings | null> {
  const kept = memory.get(id); if (kept) return kept;
  try { const value = await access<unknown>("readonly", (store) => store.get(id)); if (!isSurroundings(value, id)) return null; memory.set(id, value); return value; } catch { return null; }
}
export async function deleteSurroundings(id: string): Promise<void> { memory.delete(id); noteFailure(id, DELETED); try { await access("readwrite", (store) => store.delete(id)); } catch { /* Nothing stored. */ } }

/** Fetches the map once, even if several places ask at the same time. */
export function downloadSurroundings(id: string): Promise<Surroundings> {
  const already = running.get(id); if (already) return already;
  const task = (async () => {
    const airport = getAirport(id), body = new URLSearchParams({ data: surroundingsQuery(airport.geo!) }); let failure: unknown;
    for (const server of SERVERS) {
      try {
        const answer = await fetch(server, { method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS), credentials: "omit" });
        if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
        const reply = await answer.json() as MapReply;
        // Overpass reports a query that ran out of time as a normal answer with a remark.
        if (!reply.elements?.length || reply.remark) throw new Error(reply.remark ?? "empty");
        const data = convertSurroundings(reply, airport, new Date().toISOString());
        memory.set(id, data); try { await access("readwrite", (store) => store.put(data, id)); } catch { /* Without storage it is loaded again next time. */ }
        noteFailure(id, 0); return data;
      } catch (error) { failure = error; }
    }
    noteFailure(id, Date.now()); throw failure;
  })().finally(() => running.delete(id));
  running.set(id, task); return task;
}
export const isLoading = (id: string): boolean => running.has(id);
