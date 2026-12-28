import { LEVELS } from "../data/levels";
import { normalizeChallengeSeed } from "../sim/challenge";
import { isSavedShift, restoreShift, saveShift, type RestoreResult, type SavedShift } from "../sim/save";
import { SCENARIO_ID, createScenario, createSeedShift, parseScenario, seedAirport } from "../sim/scenario";
import type { AirportSize, LevelDef } from "../sim/types";
import type { World } from "../sim/world";

const STORAGE_KEY = "final-vector.saves.v1";
/** One slot per shift and seed. The limit only matters for people who try many seeds. */
const MAX_SAVES = 12;

/** The simulation part plus what only the interface needs. */
export interface StoredShift extends SavedShift { voices?: unknown }
export type Saves = Record<string, StoredShift>;
export const saveKey = (levelId: string, seed?: string, radio?: AirportSize) => `${levelId}${seedAirport(levelId) ? `:${normalizeChallengeSeed(seed)}` : levelId === SCENARIO_ID ? `:${seed}` : ""}${radio ? `:${radio}` : ""}`;
/** Shifts from a generator are made again from their seed or code. */
export function findLevel(id: string, seed?: string | null): LevelDef | undefined {
  const airport = seedAirport(id); if (airport) return createSeedShift(airport, seed);
  if (id !== SCENARIO_ID) return LEVELS.find((level) => level.id === id);
  const config = parseScenario(seed); return config ? createScenario(config) : undefined;
}
const levelFor = (save: SavedShift) => findLevel(save.levelId, save.record.level.seed);

export function readSaves(): Saves {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, StoredShift] => isSavedShift(entry[1]) && !!levelFor(entry[1])));
  } catch { return {}; }
}

/** Returns false if the browser refuses to store data, for example in private mode. */
function write(saves: Saves): boolean {
  const kept = Object.entries(saves).sort(([, a], [, b]) => b.savedAt - a.savedAt).slice(0, MAX_SAVES);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(kept))); return true; } catch { return false; }
}

export function storeShift(world: World, levelId: string, voices?: unknown): boolean {
  if (world.status !== "running") return true;
  const save = saveShift(world, levelId, Date.now());
  // Opening a shift just to look at it should not leave a saved game behind.
  if (!save.record.actions.length && world.time - world.startedAt < 30) return true;
  return write({ ...readSaves(), [saveKey(levelId, world.level.seed, world.radioPreset)]: { ...save, voices } });
}

export function removeSave(key: string): void {
  const { [key]: _removed, ...rest } = readSaves();
  write(rest);
}

export const latestSave = (saves: Saves): StoredShift | undefined => Object.values(saves).sort((a, b) => b.savedAt - a.savedAt)[0];

export function loadShift(save: SavedShift): RestoreResult {
  const level = levelFor(save);
  return level ? restoreShift(save, level) : { ok: false };
}
