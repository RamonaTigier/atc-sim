import { getType } from "../data/aircraft-types";
import { R, T } from "../i18n";
import { alongRunway, lateralOffset, type AirportIndex } from "./airport";
import { trackToThreshold } from "./circuit";
import type { SimEnv } from "./env";
import { makeRoute } from "./route";
import type { Aircraft, Command, CommandOption, CommandResult, GliderState, LevelDef } from "./types";
import { angleDiff, clamp, norm360 } from "./units";
import { bearing, dist, fromBearing, type Vec2 } from "./vec";

/**
 * Winch launches beside a small airfield. Gliders live next to the powered traffic, not in it: they have their
 * own strips and their own circuit on the far side of the runway. The one thing both share is the yellow
 * warning light. While it flashes a cable may be in the air, and no powered aircraft takes off.
 */

/** The launch crew switches the light itself if nobody answers. */
export const WINCH_ANSWER_SEC = 180;
export const LIGHT_OFF_ANSWER_SEC = 75;
/** The light has to be seen before the cable moves. */
const LIGHT_LEAD_SEC = 5;
const ROLL_SEC = 4, ROLL_ACCEL = 6.5, CLIMB_SEC = 34, CABLE_FALL_SEC = 18, CABLE_RETURN_SEC = 60;
const SPEED = 25, FINAL_SPEED = 23, THERMAL_R = 130, TURN_RATE = 14;
const DOWNWIND_M = 450, BASE_M = 450, GLIDE = .11;

export interface CableState { from: Vec2; to: Vec2; heightM: number; /** On the grass, hooked to a glider that waits for its launch */ lying?: boolean; /** Glider at its end */ glider?: Aircraft }

export class GliderField {
  readonly gliders: Aircraft[];
  lightOn = false;
  /** When the light last changed */
  switchedAt = 0;
  /** Direction of launch and landing */
  private readonly hdg: number;
  private readonly dir: Vec2;
  /** Away from the runway */
  private readonly out: Vec2;
  readonly launchPoint: Vec2;
  readonly winch: Vec2;
  private readonly touchdown: Vec2;
  private winchReadyAt = 0;
  private cableDownAt: number | null = null;
  private releasedAt: { pos: Vec2; heightM: number; at: number } | null = null;

  constructor(private readonly idx: AirportIndex, level: LevelDef) {
    const { glider } = idx.def; if (!glider) throw new Error(T.error.noGliders(idx.def.icao));
    this.hdg = idx.runway.hdg; this.dir = idx.dir;
    const ordered = (strip: { a: Vec2; b: Vec2 }) => alongRunway(idx, strip.a) < alongRunway(idx, strip.b) ? [strip.a, strip.b] as const : [strip.b, strip.a] as const;
    const [near, far] = ordered(glider.takeoffStrip), [start] = ordered(glider.landingStrip), side = Math.sign(lateralOffset(idx, near));
    this.out = { x: idx.normal.x * side, y: idx.normal.y * side };
    this.launchPoint = this.move(near, 30, 0); this.winch = far; this.touchdown = this.move(start, 60, 0);
    this.gliders = (level.gliders ?? []).map((plan, i) => this.create(plan.callsign, `gl${i + 1}`, { stage: "queued", since: 0, launchesMin: [...plan.launchesMin].sort((a, b) => a - b), flightMin: plan.flightMin, wants: null, askedAt: 0, thermal: i }));
    this.queue().forEach((ac, i) => { ac.pos = this.slot(i); ac.lastPos = { ...ac.pos }; });
  }

  private create(callsign: string, id: string, glider: GliderState): Aircraft {
    const type = getType("GLD");
    return { id, callsign, airline: callsign, typeId: type.id, kind: "dep", pos: { x: 0, y: 0 }, altM: this.idx.def.elevationM, hdg: this.hdg, gs: 0, vs: 0, phase: "parked", controller: "GND", routeCleared: false, pilot: null, glider,
      pendingClearance: null, pendingHandoff: null, touchdownAt: null, airHolding: false, groundNodeId: null, groundGoal: null, blockedBy: null, scheduledMovementAt: (glider.launchesMin[0] ?? 0) * 60, clearedAltM: null, clearedHdg: null, targetGs: 0,
      expedite: false, route: null, approach: null, landCleared: false, lineupCleared: false, exitNodeId: null, standId: null, holding: false, takeoffPending: false, missedApproachNotified: false, lengthM: type.lengthM, stuckTimer: 0,
      lastPos: { x: 0, y: 0 }, spawnedAt: 0, removeAt: null, scored: { landed: false, departed: false } };
  }
  private move(p: Vec2, along: number, side: number): Vec2 { return { x: p.x + this.dir.x * along + this.out.x * side, y: p.y + this.dir.y * along + this.out.y * side }; }
  private slot(i: number): Vec2 { return this.move(this.launchPoint, i ? -14 : 0, i * 19); }
  /** On the ground, next launch first */
  private queue(): Aircraft[] { return this.gliders.filter((ac) => ["queued", "ready", "cleared"].includes(ac.glider!.stage)).sort((a, b) => (a.glider!.launchesMin[0] ?? 999) - (b.glider!.launchesMin[0] ?? 999)); }
  private enter(ac: Aircraft, stage: GliderState["stage"], time: number): void { ac.glider!.stage = stage; ac.glider!.since = time; }

  /** Powered aircraft the winch has to wait for: on the runway, or this close to landing on it */
  inTheWay(env: SimEnv, finalM = 900): Aircraft | undefined {
    if (env.visitors?.airClosed) return env.visitors.list.find((ac) => ac.visitor!.kind === "jump");
    return env.aircraftList().find((ac) => ["lineup", "takeoff", "landing"].includes(ac.phase) || ac.phase === "approach" && trackToThreshold(env.idx, ac) < finalM || ac.phase === "departure" && Math.abs(lateralOffset(env.idx, ac.pos)) < 300 && ac.altM - env.idx.def.elevationM < 60);
  }

  private switchLight(on: boolean, env: SimEnv): void {
    if (this.lightOn !== on) this.switchedAt = env.time;
    this.lightOn = on;
  }
  private clear(ac: Aircraft, env: SimEnv): void {
    this.gliders.forEach((item) => { if (item.glider!.wants === "off") item.glider!.wants = null; });
    ac.glider!.wants = null; this.enter(ac, "cleared", env.time); this.switchLight(true, env);
  }

  options(id: string): CommandOption[] {
    const ac = this.gliders.find((item) => item.id === id), wants = ac?.glider?.wants; if (!wants || ac.pendingClearance) return [];
    return [wants === "light" ? { key: "winch", label: this.lightOn ? T.cmd.nextLaunch : T.cmd.lightOn, group: T.group.winch, command: { kind: "winch" }, tone: "primary" } : { key: "light-off", label: T.cmd.lightOff, group: T.group.winch, command: { kind: "lightOff" }, tone: "primary" }];
  }

  /** Answers the launch crew. Without `apply` it only checks whether the answer fits. */
  command(id: string, cmd: Command, env: SimEnv, apply: boolean): CommandResult {
    const ac = this.gliders.find((item) => item.id === id), wants = ac?.glider?.wants;
    if (!ac || cmd.kind !== "winch" && cmd.kind !== "lightOff") return { ok: false, reason: T.reject.noControl };
    if (wants !== (cmd.kind === "winch" ? "light" : "off")) return { ok: false, reason: T.reject.noRequest };
    if (apply) {
      env.countRequest(ac, true);
      if (cmd.kind === "winch") this.clear(ac, env); else { ac.glider!.wants = null; this.switchLight(false, env); }
    }
    return { ok: true, seat: "INFO", radio: cmd.kind === "winch" ? R.radio.lightOn : R.radio.lightOff };
  }

  /** What to draw between winch and glider: lying ready, during the launch, and while the cable falls after the release */
  cable(time: number): CableState | null {
    const flying = this.gliders.find((ac) => ac.glider!.stage === "launch"); if (flying) return { from: this.winch, to: flying.pos, heightM: Math.max(.4, flying.altM - this.idx.def.elevationM), glider: flying };
    if (!this.releasedAt || this.cableDownAt === null || time >= this.cableDownAt) {
      // Back at the start, the cable is hooked on at once and lies there until the winch pulls.
      const next = this.queue()[0]; if (!next || next.glider!.stage === "queued" && (time < this.winchReadyAt || dist(next.pos, this.launchPoint) > .5)) return null;
      return { from: this.winch, to: next.pos, heightM: .4, lying: true, glider: next };
    }
    const left = clamp((this.cableDownAt - time) / CABLE_FALL_SEC, 0, 1), { pos, heightM } = this.releasedAt;
    return { from: this.winch, to: { x: this.winch.x + (pos.x - this.winch.x) * left, y: this.winch.y + (pos.y - this.winch.y) * left }, heightM: heightM * left };
  }

  /** Glider on the last turn or on final */
  landing(env: SimEnv): Aircraft | undefined { return this.gliders.find((ac) => ac.glider!.stage === "circuit" && ac.altM - env.idx.def.elevationM < 200); }

  step(env: SimEnv): void {
    if (this.releasedAt && this.cableDownAt !== null && env.time >= this.cableDownAt) {
      // The one still flying speaks for the crew on the ground until the light is off.
      const last = this.gliders.find((ac) => ac.glider!.wants === null && ac.glider!.stage === "soaring" && ac.glider!.since === this.releasedAt!.at);
      this.releasedAt = null;
      if (last && this.lightOn && !this.gliders.some((ac) => ac.glider!.stage === "cleared")) { last.glider!.wants = "off"; last.glider!.askedAt = env.time; env.say("INFO", R.radio.winchName, R.radio.cableDown); }
    }
    for (const ac of this.gliders) { ac.lastPos = { ...ac.pos }; this.advance(ac, env); }
    if (Math.round(env.time * 10) % 10 === 0) this.manage(env);
  }

  private manage(env: SimEnv): void {
    for (const ac of this.gliders) {
      const { wants, askedAt } = ac.glider!; if (!wants || ac.pendingClearance || env.time - askedAt < (wants === "light" ? WINCH_ANSWER_SEC : LIGHT_OFF_ANSWER_SEC)) continue;
      env.countRequest(ac, false, wants === "light" ? T.event.winchUnanswered : T.event.lightLeftOn);
      if (wants === "light") this.clear(ac, env); else { ac.glider!.wants = null; this.switchLight(false, env); }
    }
    const [first] = this.queue(), launch = first?.glider!.launchesMin[0];
    if (!first || launch === undefined || first.glider!.stage !== "queued" || env.time < launch * 60 || env.time < this.winchReadyAt || dist(first.pos, this.launchPoint) > .5) return;
    if (this.gliders.some((ac) => ["ready", "cleared", "launch"].includes(ac.glider!.stage))) return;
    this.enter(first, "ready", env.time); first.glider!.wants = "light"; first.glider!.askedAt = env.time;
    env.say("INFO", R.radio.winchName, R.radio.requestLight(first.callsign));
  }

  private advance(ac: Aircraft, env: SimEnv): void {
    const state = ac.glider!, ground = this.idx.def.elevationM, dt = env.dt, t = env.time - state.since;
    switch (state.stage) {
      case "queued": case "ready": {
        // Pushed by hand to the next free spot
        const goal = this.slot(this.queue().indexOf(ac)), left = dist(ac.pos, goal), step = Math.min(left, 1.6 * dt);
        if (left > .01) ac.pos = { x: ac.pos.x + (goal.x - ac.pos.x) / left * step, y: ac.pos.y + (goal.y - ac.pos.y) / left * step };
        ac.gs = 0; ac.phase = "parked"; ac.hdg = this.hdg; return;
      }
      case "cleared": {
        const other = env.time - this.switchedAt < LIGHT_LEAD_SEC || t < LIGHT_LEAD_SEC ? undefined : this.inTheWay(env);
        ac.blockedBy = other ? T.ground.waitClear(other.callsign) : null;
        if (other || env.time - this.switchedAt < LIGHT_LEAD_SEC || t < LIGHT_LEAD_SEC) return;
        this.enter(ac, "launch", env.time); state.launchesMin.shift(); ac.phase = "takeoff"; return;
      }
      case "launch": {
        const length = dist(this.launchPoint, this.winch), roll = ROLL_ACCEL * ROLL_SEC ** 2 / 2, p = clamp((t - ROLL_SEC) / CLIMB_SEC, 0, 1);
        const along = t < ROLL_SEC ? ROLL_ACCEL * t * t / 2 : roll + (length * .68 - roll) * p, height = length * .42 * Math.sin(p * Math.PI / 2) * Math.min(1, p / .15);
        const pos = this.move(this.launchPoint, along, 0);
        ac.vs = (ground + height - ac.altM) / dt; ac.gs = Math.hypot(dist(ac.pos, pos) / dt, ac.vs); ac.pos = pos; ac.altM = ground + height; ac.hdg = this.hdg; if (p > 0) ac.phase = "departure";
        if (p < 1) return;
        this.releasedAt = { pos: { ...pos }, heightM: height, at: env.time }; this.cableDownAt = env.time + CABLE_FALL_SEC; this.winchReadyAt = this.cableDownAt + CABLE_RETURN_SEC;
        this.enter(ac, "soaring", env.time); ac.phase = "arrival"; return;
      }
      case "soaring": {
        const { area } = this.idx.def.glider!, center = { x: area.center.x + (state.thermal % 3 - 1) * 480, y: area.center.y + (state.thermal % 2) * 260 };
        const away = dist(ac.pos, center), radial = bearing(center, ac.pos);
        const wanted = away > THERMAL_R * 3 ? bearing(ac.pos, center) : radial + 90 + clamp((away - THERMAL_R) / THERMAL_R, -1, 1) * 55;
        const down = t > state.flightMin * 60 && !this.gliders.some((other) => other.id !== ac.id && ["circuit", "landing"].includes(other.glider!.stage)), height = ac.altM - ground, top = area.topM - state.thermal * 70;
        this.fly(ac, wanted, SPEED, down && height > 300 ? -5 : away < THERMAL_R * 1.6 && height < top ? 1.6 : -.9, dt);
        if (!down || ac.altM - ground > 330) return;
        const start = this.touchdown; ac.route = makeRoute([ac.pos, this.move(start, 450, DOWNWIND_M), this.move(start, -BASE_M, DOWNWIND_M), this.move(start, -BASE_M, 0), start]);
        this.enter(ac, "circuit", env.time); env.say("INFO", ac.callsign, R.radio.gliderCircuit); return;
      }
      case "circuit": {
        const step = ac.route!.follow(ac.pos, 95), left = ac.route!.total - step.s, height = ac.altM - ground, ideal = left * GLIDE;
        this.fly(ac, bearing(ac.pos, step.target), left < 600 ? FINAL_SPEED : SPEED, clamp((ideal - height) / 3, -5, height < ideal * .75 ? 0 : -.9), dt);
        if (left > 4) { ac.altM = Math.max(ac.altM, ground + 1); return; }
        ac.altM = ground; ac.vs = 0; ac.route = null; ac.hdg = this.hdg; ac.phase = "landing"; ac.touchdownAt = env.time; this.enter(ac, "landing", env.time); return;
      }
      case "landing": {
        ac.gs = Math.max(0, ac.gs - 2.2 * dt); ac.pos = { x: ac.pos.x + this.dir.x * ac.gs * dt, y: ac.pos.y + this.dir.y * ac.gs * dt };
        if (ac.gs > 0) { state.since = env.time; return; }
        if (t > 25) { ac.phase = "parked"; ac.scheduledMovementAt = (state.launchesMin[0] ?? 0) * 60; this.enter(ac, "queued", env.time); }
      }
    }
  }

  private fly(ac: Aircraft, wanted: number, speed: number, climb: number, dt: number): void {
    ac.hdg = norm360(ac.hdg + clamp(angleDiff(norm360(wanted), ac.hdg), -TURN_RATE * dt, TURN_RATE * dt));
    ac.gs += clamp(speed - ac.gs, -2 * dt, 2 * dt); ac.vs = climb; ac.altM += climb * dt;
    const step = fromBearing(ac.hdg, ac.gs * dt); ac.pos = { x: ac.pos.x + step.x, y: ac.pos.y + step.y };
  }
}
