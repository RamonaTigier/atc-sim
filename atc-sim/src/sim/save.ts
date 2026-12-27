import type { ReplayRecord } from "./journal";
import type { LevelDef } from "./types";
import { TICK, World } from "./world";

export const SAVE_VERSION = 2;

/** Where every aircraft was when saving. Compared after loading to detect changed rules. */
interface Checkpoint { callsign: string; phase: string; controller: string; x: number; y: number; altM: number }

/**
 * A saved shift is its action log, not a dump of the world: loading replays the log from the
 * start, so clearances, radio calls, plan, events and random state continue exactly.
 */
export interface SavedShift {
  version: typeof SAVE_VERSION;
  levelId: string;
  /** Wall-clock milliseconds, only for display and sorting. */
  savedAt: number;
  record: ReplayRecord;
  selected: string | null;
  points: number;
  movements: number;
  checkpoint: Checkpoint[];
}

export type RestoreResult = { ok: true; world: World } | { ok: false };

const checkpointOf = (world: World): Checkpoint[] => world.aircraftList().map((ac) => ({
  callsign: ac.callsign, phase: ac.phase, controller: ac.controller, x: ac.pos.x, y: ac.pos.y, altM: ac.altM }));

/** Everything that affects the simulation. Names are left out because they depend on the language, the sky because it is only shown. */
function rulesOf(level: LevelDef): string {
  const { name: _name, description: _description, sky: _sky, operations, ...rest } = level;
  return JSON.stringify(sorted({ ...rest, operations: (operations ?? []).map(({ name: _operation, ...event }) => event) }));
}
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => a < b ? -1 : 1).map(([key, item]) => [key, sorted(item)]));
}

export function saveShift(world: World, levelId: string, savedAt: number): SavedShift {
  return { version: SAVE_VERSION, levelId, savedAt, record: world.exportReplay(), selected: world.selectedId ? world.aircraft.get(world.selectedId)?.callsign ?? null : null,
    points: world.score.points, movements: world.score.landings + world.score.takeoffs, checkpoint: checkpointOf(world) };
}

/** Shape check for data from browser storage, which may be old, edited or truncated. */
export function isSavedShift(value: unknown): value is SavedShift {
  const save = value as SavedShift | null;
  return !!save && typeof save === "object" && save.version === SAVE_VERSION && typeof save.levelId === "string" && Number.isFinite(save.savedAt) &&
    Number.isFinite(save.points) && Number.isFinite(save.movements) && Array.isArray(save.checkpoint) && !!save.record && save.record.version === 2 &&
    (save.record.mode === "standard" || save.record.mode === "assisted") && Number.isFinite(save.record.endedAt) && Array.isArray(save.record.actions) && !!save.record.level;
}

/** Continues on the current level data. Refuses to load instead of continuing from a wrong situation. */
export function restoreShift(save: SavedShift, level: LevelDef): RestoreResult {
  try {
    const { record } = save;
    if (rulesOf(record.level) !== rulesOf(level) || record.endedAt > level.durationMin * 60) return { ok: false };
    const world = new World(level, { mode: record.mode, radio: record.radio, safetyMode: record.safetyMode });
    const end = Math.round(record.endedAt / TICK);
    let tick = Math.round(world.time / TICK), cursor = 0;
    for (;;) {
      for (; cursor < record.actions.length && record.actions[cursor]!.tick <= tick; cursor++) if (!world.applyAction(record.actions[cursor]!).ok) return { ok: false };
      if (tick >= end) break;
      world.step(); tick++;
    }
    const now = checkpointOf(world);
    const same = world.status === "running" && cursor === record.actions.length && now.length === save.checkpoint.length && now.every((ac, i) => {
      const then = save.checkpoint[i]!;
      return ac.callsign === then.callsign && ac.phase === then.phase && ac.controller === then.controller && Math.hypot(ac.x - then.x, ac.y - then.y) < 1 && Math.abs(ac.altM - then.altM) < 1;
    });
    if (!same) return { ok: false };
    world.select(world.aircraftList().find((ac) => ac.callsign === save.selected)?.id ?? null);
    return { ok: true, world };
  } catch { return { ok: false }; }
}
