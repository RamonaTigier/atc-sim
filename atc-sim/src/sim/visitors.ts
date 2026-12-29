import { getType } from "../data/aircraft-types";
import { R, T } from "../i18n";
import type { AirportIndex } from "./airport";
import type { SimEnv } from "./env";
import { circuitLeg } from "./circuit";
import { isUnattended } from "./rules";
import { drawLoad } from "./load";
import type { Aircraft, Command, CommandOption, CommandResult, LevelDef, VisitorState } from "./types";
import { alongRunway } from "./airport";
import { angleDiff, clamp, norm360 } from "./units";
import { bearing, dist, fromBearing, type Vec2 } from "./vec";

/**
 * Helicopters and parachutists. Like gliders they never use the runway, so runway and spacing rules do not see them.
 * They share one thing with everybody else: while parachutists are on their way, nobody takes off.
 */
export const VISITOR_ANSWER_SEC = 90;
const HELI_SPEED = 31, HELI_HEIGHT = 150, HELI_APPEARS_M = 2600;
const DROP_HEIGHT = 3000, DROP_SPEED = 52, OPEN_HEIGHT = 700, FREEFALL_SEC = 40, CANOPY_SINK = 6, EXIT_GAP_SEC = 3, POSTPONE_SEC = 120;
/** What a drop costs: nobody takes off for this long */
export const dropSec = (count: number): number => (count - 1) * EXIT_GAP_SEC + FALL_SEC;
/** From the first jumper leaving the aircraft until he stands on the ground */
const FALL_SEC = FREEFALL_SEC + OPEN_HEIGHT / CANOPY_SINK;

export interface Jumper { pos: Vec2; heightM: number; open: boolean; hdg: number }

export class VisitorField {
  readonly list: Aircraft[] = [];
  /** Jumps under way: when the first one left, how many there are */
  private drop: { at: number; count: number } | null = null;
  private readonly plans: { atSec: number; create: () => Aircraft }[];

  constructor(private readonly idx: AirportIndex, private readonly level: LevelDef) {
    const { heliport, dropZone } = idx.def;
    if (level.helicopters?.length && !heliport) throw new Error(T.error.noHeliport(idx.def.icao));
    if (level.jumps?.length && !dropZone) throw new Error(T.error.noDropZone(idx.def.icao));
    if (level.jumps?.length && level.gliders?.length) throw new Error(T.error.jumpsAndGliders(level.id));
    // A way of their own for everybody, the first open one by default.
    const ways = (heliport?.routes ?? []).filter((route) => !level.gliders?.length || !route.notWithGliders);
    const wayOf = (plan: { callsign: string; route?: string }) => { const way = plan.route ? ways.find((route) => route.name === plan.route) : ways[0]; if (!way && (plan.route || heliport?.routes?.length)) throw new Error(T.error.heliRoute(plan.callsign, plan.route ?? "")); return way?.name; };
    this.plans = [
      ...(level.helicopters ?? []).map((plan) => ({ ...plan, route: wayOf(plan) })).map((plan, i) => ({ atSec: plan.atMin * 60, create: () => this.create(`he${i + 1}`, plan.callsign, "HELI", { kind: "heli", stage: "inbound", since: 0, wants: null, askedAt: 0, staySec: plan.stayMin * 60, count: 0, route: plan.route }) })),
      ...(level.jumps ?? []).map((plan, i) => ({ atSec: plan.atMin * 60, create: () => this.create(`ju${i + 1}`, plan.callsign, "SEP", { kind: "jump", stage: "inbound", since: 0, wants: null, askedAt: 0, staySec: 0, count: plan.jumpers }) })),
    ].sort((a, b) => a.atSec - b.atSec);
  }

  /** No takeoffs: parachutists are about to jump or in the air. */
  get airClosed(): boolean { return this.drop !== null || this.list.some((ac) => ac.visitor!.kind === "jump" && ac.visitor!.stage === "cleared"); }

  private create(id: string, callsign: string, typeId: string, visitor: VisitorState): Aircraft {
    const type = getType(typeId), heli = visitor.kind === "heli", ground = this.idx.def.elevationM, goal = heli ? this.holdOf(visitor) : this.idx.def.dropZone!;
    // Helicopters come from the side their holding point is on, the jump aircraft from the east.
    const hdg = heli ? bearing(goal, this.idx.def.heliport!.pad) : 260, from = fromBearing(hdg + 180, heli ? HELI_APPEARS_M : 5200), pos = { x: goal.x + from.x, y: goal.y + from.y };
    return { id, callsign, airline: callsign, typeId, kind: "dep", pos, altM: ground + (heli ? HELI_HEIGHT : DROP_HEIGHT), hdg, gs: heli ? HELI_SPEED : DROP_SPEED, vs: 0, phase: "arrival", controller: "GND", routeCleared: false, pilot: null, visitor,
      pendingClearance: null, pendingHandoff: null, touchdownAt: null, airHolding: false, groundNodeId: null, groundGoal: null, blockedBy: null, scheduledMovementAt: 0, clearedAltM: null, clearedHdg: null, targetGs: 0,
      expedite: false, route: null, approach: null, landCleared: false, lineupCleared: false, exitNodeId: null, standId: null, holding: false, takeoffPending: false, missedApproachNotified: false, load: heli ? drawLoad(this.level, { callsign, typeId, kind: "arr" }) : null, lengthM: type.lengthM, stuckTimer: 0,
      lastPos: { ...pos }, spawnedAt: 0, removeAt: null, scored: { landed: false, departed: false } };
  }
  private enter(ac: Aircraft, stage: VisitorState["stage"], time: number): void { ac.visitor!.stage = stage; ac.visitor!.since = time; }
  private ask(ac: Aircraft, wants: NonNullable<VisitorState["wants"]>, env: SimEnv, text: string): void { ac.visitor!.wants = wants; ac.visitor!.askedAt = env.time; env.say("INFO", ac.callsign, text); }

  private holdOf(state: VisitorState): Vec2 { const { hold, routes } = this.idx.def.heliport!; return routes?.find((route) => route.name === state.route)?.hold ?? hold; }
  private waitFor(env: SimEnv): string | undefined { const other = this.firstInLine(env); return other && T.ground.waitClear(other.callsign); }
  /** Aeroplanes come first where the airport says so: on short final, on the runway, right after takeoff. */
  private firstInLine(env: SimEnv): Aircraft | undefined {
    if (!this.idx.def.heliport!.yields) return undefined;
    return env.aircraftList().find((ac) => ["lineup", "takeoff", "landing"].includes(ac.phase) || ac.phase === "approach" && alongRunway(env.idx, ac.pos) > -2500 || circuitLeg(ac) === "base" || ac.phase === "departure" && dist(ac.pos, this.idx.def.heliport!.pad) < 2000);
  }

  /** Who the jumpers have to wait for */
  inTheWay(env: SimEnv): Aircraft | undefined {
    const { dropZone } = this.idx.def; if (!dropZone) return undefined;
    return env.aircraftList().find((ac) => ["lineup", "takeoff"].includes(ac.phase) || ac.pilot?.touchAndGo || ac.phase === "departure" && dist(ac.pos, dropZone) < 2500) ?? this.list.find((ac) => ac.visitor!.kind === "heli" && (ac.visitor!.stage === "approach" || ac.visitor!.stage === "leaving" && ac.phase !== "parked") && dist(ac.pos, dropZone) < 1500);
  }

  options(id: string): CommandOption[] {
    const ac = this.list.find((item) => item.id === id), wants = ac?.visitor?.wants; if (!wants || ac.pendingClearance) return [];
    if (wants === "drop") return [{ key: "drop-now", label: T.cmd.dropNow, group: T.group.jump, command: { kind: "drop", now: true }, hotkey: "J" }, { key: "drop-later", label: T.cmd.dropLater, group: T.group.jump, command: { kind: "drop", now: false }, hotkey: "K" }];
    return [{ key: "heli", label: wants === "land" ? T.cmd.heliLand : T.cmd.heliDepart, group: T.group.info, command: { kind: "heli" }, tone: "primary" }];
  }

  command(id: string, cmd: Command, env: SimEnv, apply: boolean): CommandResult {
    const ac = this.list.find((item) => item.id === id), wants = ac?.visitor?.wants;
    if (!ac || cmd.kind !== "heli" && cmd.kind !== "drop") return { ok: false, reason: T.reject.noControl };
    if (!wants || (cmd.kind === "drop") !== (wants === "drop")) return { ok: false, reason: T.reject.noRequest };
    if (apply) { env.countRequest(ac, true); this.answer(ac, cmd.kind !== "drop" || cmd.now, env); }
    const wind = [String(Math.round(norm360(env.windDirDeg))).padStart(3, "0"), Math.round(env.windKt)] as const;
    return { ok: true, seat: "INFO", radio: cmd.kind === "heli" ? R.radio.heliInfo(...wind, ac.visitor!.route) : cmd.now ? R.radio.dropNow : R.radio.dropLater };
  }
  private answer(ac: Aircraft, yes: boolean, env: SimEnv): void {
    const state = ac.visitor!; state.wants = null;
    if (state.kind === "jump" && !yes) { this.enter(ac, "waiting", env.time); return; }
    this.enter(ac, state.stage === "landed" ? "leaving" : "cleared", env.time);
  }

  /** Where everybody hangs at this moment. Derived from the time alone, so there is nothing to save. */
  jumpers(time: number): Jumper[] {
    const { drop } = this, zone = this.idx.def.dropZone; if (!drop || !zone) return [];
    return Array.from({ length: drop.count }, (_, i): Jumper | null => {
      const t = time - drop.at - i * EXIT_GAP_SEC, angle = i * 2.4, spot = { x: zone.x + Math.cos(angle) * (8 + i * 5), y: zone.y + Math.sin(angle) * (8 + i * 5) }; if (t < 0) return null;
      const exit = { x: zone.x + 260 - i * 60, y: zone.y + 90 }, open = t >= FREEFALL_SEC, left = clamp(1 - (t - FREEFALL_SEC) / (OPEN_HEIGHT / CANOPY_SINK), 0, 1);
      if (!open) { const p = t / FREEFALL_SEC; return { pos: { x: exit.x + (spot.x + 160 - exit.x) * p, y: exit.y + (spot.y + 60 - exit.y) * p }, heightM: DROP_HEIGHT - (DROP_HEIGHT - OPEN_HEIGHT) * p, open, hdg: 0 }; }
      // A wide spiral that ends on the spot
      const turn = angle + left * 11, radius = 170 * left; return { pos: { x: spot.x + Math.cos(turn) * radius, y: spot.y + Math.sin(turn) * radius }, heightM: OPEN_HEIGHT * left, open, hdg: norm360(-turn * 180 / Math.PI) };
    }).filter((item): item is Jumper => item !== null);
  }

  step(env: SimEnv): void {
    while (this.plans.length && env.time >= this.plans[0]!.atSec) { const ac = this.plans.shift()!.create(); ac.spawnedAt = ac.visitor!.since = env.time; this.list.push(ac); }
    if (this.drop && env.time >= this.drop.at + dropSec(this.drop.count)) { this.drop = null; env.notify(T.event.jumpersDown, "warn"); }
    for (const ac of this.list) {
      const { wants, askedAt } = ac.visitor!;
      if (wants && !ac.pendingClearance && isUnattended(this.idx.def, env.clockMin)) this.answer(ac, true, env);
      else if (wants && !ac.pendingClearance && env.time - askedAt >= VISITOR_ANSWER_SEC) { env.countRequest(ac, false); this.answer(ac, true, env); }
      ac.lastPos = { ...ac.pos }; if (ac.visitor!.kind === "heli") this.fly(ac, env); else this.circle(ac, env);
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i]!.visitor!.stage === "gone") this.list.splice(i, 1);
  }

  private advance(ac: Aircraft, wanted: number, rate: number, dt: number): void {
    ac.hdg = norm360(ac.hdg + clamp(angleDiff(norm360(wanted), ac.hdg), -rate * dt, rate * dt)); ac.altM += ac.vs * dt;
    const step = fromBearing(ac.hdg, ac.gs * dt); ac.pos = { x: ac.pos.x + step.x, y: ac.pos.y + step.y };
  }

  private fly(ac: Aircraft, env: SimEnv): void {
    const { pad } = this.idx.def.heliport!, state = ac.visitor!, hold = this.holdOf(state), ground = this.idx.def.elevationM, height = ac.altM - ground, { dt } = env, t = env.time - state.since;
    const speed = (wanted: number) => { ac.gs += clamp(wanted - ac.gs, -2 * dt, 1.8 * dt); };
    switch (state.stage) {
      case "inbound": case "waiting": case "cleared": {
        if (state.stage === "inbound" && !state.wants && t > 4) this.ask(ac, "land", env, R.radio.heliRequest);
        const left = dist(ac.pos, hold); ac.vs = clamp((HELI_HEIGHT - height) / 3, -2, 2); ac.blockedBy = null;
        if (state.stage === "cleared") {
          // The last mile starts at the holding point, once nobody hangs in the air and nobody uses the landing spot.
          const busy = this.airClosed ? T.ground.jumpers : this.list.find((other) => other.id !== ac.id && ["approach", "landed"].includes(other.visitor!.stage) && other.visitor!.kind === "heli")?.callsign ?? this.waitFor(env);
          if (!busy && left < 250) { this.enter(ac, "approach", env.time); return; }
          ac.blockedBy = busy ?? null;
        }
        speed(left < 300 ? 0 : Math.min(HELI_SPEED, Math.sqrt(1.6 * Math.max(1, left - 150)))); this.advance(ac, left > 60 ? bearing(ac.pos, hold) : ac.hdg, 20, dt); return;
      }
      case "approach": {
        const left = dist(ac.pos, pad), wanted = Math.min(HELI_HEIGHT, 5 + Math.max(0, left - 14) * .32);
        if (left < 1.2 || ac.gs < .5 && left < 3) { ac.pos = { ...pad }; ac.gs = 0; ac.vs = -Math.min(1.1, height); ac.altM = Math.max(ground, ac.altM - 1.1 * dt); if (ac.altM <= ground + .02) { ac.altM = ground; ac.vs = 0; ac.phase = "parked"; this.enter(ac, "landed", env.time); } return; }
        speed(Math.min(HELI_SPEED, .7 + Math.sqrt(1.5 * Math.max(0, left - 1)))); ac.gs = Math.min(ac.gs, left / dt); ac.vs = clamp((wanted - height) / 1.5, -4, 2); this.advance(ac, bearing(ac.pos, pad), left < 25 ? 90 : 30, dt); return;
      }
      case "landed": if (!state.wants && t > state.staySec) this.ask(ac, "depart", env, R.radio.heliDepart); return;
      case "leaving": {
        ac.blockedBy = height < 1 ? this.airClosed ? T.ground.jumpers : this.waitFor(env) ?? null : null; if (ac.blockedBy) { state.since = env.time; return; }
        ac.phase = "departure"; ac.vs = clamp((HELI_HEIGHT - height) / 3, 0, height < 12 ? 1.6 : 3); speed(height < 10 ? 0 : HELI_SPEED);
        this.advance(ac, bearing(pad, hold), 40, dt); if (dist(ac.pos, pad) > dist(pad, hold) + HELI_APPEARS_M) this.enter(ac, "gone", env.time); return;
      }
    }
  }

  private circle(ac: Aircraft, env: SimEnv): void {
    const zone = this.idx.def.dropZone!, state = ac.visitor!, { dt } = env, t = env.time - state.since, away = dist(ac.pos, zone), radial = bearing(zone, ac.pos), radius = 900;
    if (state.stage === "leaving") { ac.vs = -8; this.advance(ac, 80, 6, dt); if (t > 100) this.enter(ac, "gone", env.time); return; }
    if (state.stage === "inbound" && !state.wants && t > 15 || state.stage === "waiting" && !state.wants && t > POSTPONE_SEC) this.ask(ac, "drop", env, R.radio.requestDrop(state.count));
    if (state.stage === "cleared") {
      const other = this.inTheWay(env); ac.blockedBy = other ? T.ground.waitClear(other.callsign) : null;
      if (!other && t > 5) { this.drop = { at: env.time, count: state.count }; this.enter(ac, "leaving", env.time); env.say("INFO", ac.callsign, R.radio.dropping(state.count)); return; }
    }
    ac.vs = 0; this.advance(ac, away > radius * 2 ? bearing(ac.pos, zone) : radial + 90 + clamp((away - radius) / radius, -1, 1) * 50, 5, dt);
  }
}
