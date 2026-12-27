import type { ReplayRecord } from "./journal";
import { TICK, World } from "./world";
import { T } from "../i18n";

/** Rebuild from accepted inputs and fixed ticks; never modifies the original session. */
export class ReplayPlayer {
  world: World;
  readonly record: ReplayRecord;
  private cursor = 0;
  private accumulator = 0;
  private tick = 0;
  private readonly startTick: number;

  constructor(record: ReplayRecord) {
    if (record.version !== 2) throw new Error(T.error.replayVersion);
    this.record = structuredClone(record);
    this.world = new World(this.record.level, { mode: record.mode, radio: record.radio, recording: false, safetyMode: record.safetyMode });
    this.startTick = this.tick = Math.round(this.world.time / TICK);
    this.applyActions();
  }

  private applyActions(): void {
    while (this.cursor < this.record.actions.length && this.record.actions[this.cursor]!.tick <= this.tick) {
      const action = this.record.actions[this.cursor++]!;
      const result = this.world.applyAction(action);
      if (!result.ok) throw new Error(T.error.replayMismatch(this.tick, result.reason));
    }
  }

  private step(): void {
    this.world.step(); this.tick++; this.applyActions();
  }

  seek(seconds: number): World {
    const target = Math.min(Math.round(this.record.endedAt / TICK), Math.max(this.startTick, Math.round((Number.isFinite(seconds) ? seconds : 0) / TICK)));
    if (target >= this.tick) { this.accumulator = 0; while (this.tick < target) this.step(); return this.world; }
    this.world = new World(this.record.level, { mode: this.record.mode, radio: this.record.radio, recording: false, safetyMode: this.record.safetyMode });
    this.cursor = 0; this.tick = this.startTick; this.accumulator = 0; this.applyActions();
    while (this.tick < target) this.step();
    return this.world;
  }

  advance(seconds: number): void {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    this.accumulator += seconds;
    const end = Math.round(this.record.endedAt / TICK);
    while (this.accumulator + 1e-8 >= TICK && this.tick < end) { this.step(); this.accumulator -= TICK; }
  }

  get ended(): boolean { return this.tick >= Math.round(this.record.endedAt / TICK); }
}
