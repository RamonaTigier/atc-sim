import { getType } from "../data/aircraft-types";
import { R, T } from "../i18n";
import { alongRunway, lateralOffset, type AirportIndex } from "./airport";
import { trackToThreshold } from "./circuit";
import { drawLoad } from "./load";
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
export const WINCH_ANSWER_SEC = 240;
export const LIGHT_OFF_ANSWER_SEC = 75;
/** The light has to be seen before the cable moves. */
const LIGHT_LEAD_SEC = 5;
/**
 * Winch launch: the pull at the start, the speed it settles at and the speed for lifting off (m/s). After that a shallow climb, then
 * a steady change into the full climb. The British Gliding Association asks for at least five seconds and gives 35 degrees as usual.
 */
const PULL = 8, LAUNCH_SPEED = 28, LIFT_OFF = 21, SHALLOW_DEG = 6, SHALLOW_SEC = 1.6, ROTATE_SEC = 6.5, FULL_CLIMB_DEG = 38;
/** Share of the way to the winch at which the glider lets go */
const RELEASE_AT = .8;
/**
 * How fast the cable comes down under its parachute, between 12 and 16 m/s in drop tests from 312 to 487 m (Cotswold Gliding Club,
 * "The Prediction of Cable Drop Position After A Winch Launch Failure at Aston Down", 2018).
 */
export const CABLE_SINK = 13;
const CABLE_RETURN_SEC = 60;
/** A glider comes to the start only when its launch is near. Until then it stands aside, without a cable. */
const LINE_UP_SEC = 180;
/** Time until the tractor has driven up to a landed glider, and how it pulls: slowly enough for the helper who holds the wing */
const FETCH_SEC = 45, COUPLE_SEC = 20, TOW_SPEED = 2.5, TOW_ACCEL = .8;
/** From the wheel of the glider to the middle of the tractor. The tractor needs a wider circle than that, or the glider would fold up behind it. */
export const TOW_LINK_M = 7;
const TUG_RADIUS = 9, TUG_LOOK_M = 8;
/** Carrying the cable end to the glider and hooking it on */
export const HOOK_SEC = 12;
/** The row of waiting gliders behind the start, and the lanes the tractor uses. All seen from the start: along the launch direction, and away from the runway. */
const ROW_M = -62, ROW_SIDE_M = 14, ROW_GAP_M = 19, BEHIND_ROW_M = -82, RETURN_LANE_M = -45;
const SPEED = 25, FINAL_SPEED = 23, THERMAL_R = 130, TURN_RATE = 14;
const DOWNWIND_M = 450, BASE_M = 450, GLIDE = .11;

export interface CableState { from: Vec2; to: Vec2; heightM: number; /** On the grass, hooked to a glider that waits for its launch */ lying?: boolean; /** 0 to 1 while somebody carries the end to the glider */ hooking?: number; /** Glider at its end */ glider?: Aircraft }

export class GliderField {
  readonly gliders: Aircraft[];
  lightOn = false;
  /** When the light last changed */
  switchedAt = 0;
  /** Direction of launch and landing */
  private readonly hdg: number;
  readonly dir: Vec2;
  /** Away from the runway */
  readonly out: Vec2;
  readonly launchPoint: Vec2;
  readonly winch: Vec2;
  private readonly touchdown: Vec2;
  private winchReadyAt = -HOOK_SEC;
  private cableDownAt: number | null = null;
  private releasedAt: { pos: Vec2; heightM: number; at: number; fallSec: number } | null = null;

  constructor(private readonly idx: AirportIndex, level: LevelDef) {
    const { glider } = idx.def; if (!glider) throw new Error(T.error.noGliders(idx.def.icao));
    this.hdg = idx.runway.hdg; this.dir = idx.dir;
    const ordered = (strip: { a: Vec2; b: Vec2 }) => alongRunway(idx, strip.a) < alongRunway(idx, strip.b) ? [strip.a, strip.b] as const : [strip.b, strip.a] as const;
    const [near, far] = ordered(glider.takeoffStrip), [start] = ordered(glider.landingStrip), side = Math.sign(lateralOffset(idx, near));
    this.out = { x: idx.normal.x * side, y: idx.normal.y * side };
    this.launchPoint = this.move(near, 30, 0); this.winch = far; this.touchdown = this.move(start, 60, 0);
    this.gliders = (level.gliders ?? []).map((plan, i) => this.create(level, plan.callsign, `gl${i + 1}`, { stage: "queued", since: 0, launchesMin: [...plan.launchesMin].sort((a, b) => a - b), flightMin: plan.flightMin, wants: null, askedAt: 0, thermal: i }));
    this.queue().forEach((ac, i) => { ac.glider!.since = -HOOK_SEC; ac.pos = i === 0 && this.due(ac, 0) ? { ...this.launchPoint } : this.place(ac); ac.lastPos = { ...ac.pos }; });
  }

  private create(level: LevelDef, callsign: string, id: string, glider: GliderState): Aircraft {
    const type = getType("GLD");
    return { id, callsign, airline: callsign, typeId: type.id, kind: "dep", pos: { x: 0, y: 0 }, altM: this.idx.def.elevationM, hdg: this.hdg, gs: 0, vs: 0, phase: "parked", controller: "GND", routeCleared: false, pilot: null, glider,
      pendingClearance: null, pendingHandoff: null, touchdownAt: null, airHolding: false, groundNodeId: null, groundGoal: null, blockedBy: null, scheduledMovementAt: (glider.launchesMin[0] ?? 0) * 60, clearedAltM: null, clearedHdg: null, targetGs: 0,
      expedite: false, route: null, approach: null, landCleared: false, lineupCleared: false, exitNodeId: null, standId: null, holding: false, takeoffPending: false, missedApproachNotified: false, load: drawLoad(level, { callsign, typeId: type.id, kind: "dep" }), lengthM: type.lengthM, stuckTimer: 0,
      lastPos: { x: 0, y: 0 }, spawnedAt: 0, removeAt: null, scored: { landed: false, departed: false } };
  }
  private move(p: Vec2, along: number, side: number): Vec2 { return { x: p.x + this.dir.x * along + this.out.x * side, y: p.y + this.dir.y * along + this.out.y * side }; }
  /** A point seen from the start: along the launch direction, and away from the runway */
  fromStart(along: number, side: number): Vec2 { return this.move(this.launchPoint, along, side); }
  /** Where a glider stands while it has nothing to do, in a row behind the start. There is room for three inside the fence. */
  private side(ac: Aircraft): number { return ROW_SIDE_M - this.gliders.indexOf(ac) * ROW_GAP_M; }
  private place(ac: Aircraft): Vec2 { return this.fromStart(ROW_M, this.side(ac)); }
  private due(ac: Aircraft, time: number): boolean { return (ac.glider!.launchesMin[0] ?? Infinity) * 60 - time < LINE_UP_SEC; }
  /** At the start, or on the way to it */
  private atStart(ac: Aircraft): boolean { return dist(ac.route?.points.at(-1) ?? ac.pos, this.launchPoint) < .5; }
  /** The glider whose turn it is: whoever has the start keeps it */
  private next(): Aircraft | undefined { const queue = this.queue(); return queue.find((ac) => this.atStart(ac)) ?? queue[0]; }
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
    if (!on) for (const ac of env.aircraftList()) if (ac.blockedBy === T.ground.warningLight) ac.blockedBy = null;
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
      const next = this.next(); if (!next || next.glider!.stage === "queued" && (time < this.winchReadyAt || next.route || !this.atStart(next))) return null;
      const hooking = next.glider!.stage === "queued" ? (time - Math.max(next.glider!.since, this.winchReadyAt)) / HOOK_SEC : 1;
      return { from: this.winch, to: next.pos, heightM: .4, lying: true, glider: next, ...(hooking < 1 && { hooking }) };
    }
    const left = clamp((this.cableDownAt - time) / this.releasedAt.fallSec, 0, 1), { pos, heightM } = this.releasedAt;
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
    const first = this.next(), launch = first?.glider!.launchesMin[0];
    if (!first || launch === undefined || first.glider!.stage !== "queued" || env.time < launch * 60 || env.time < this.winchReadyAt || first.route || !this.atStart(first) || env.time - Math.max(first.glider!.since, this.winchReadyAt) < HOOK_SEC) return;
    if (this.gliders.some((ac) => ["ready", "cleared", "launch"].includes(ac.glider!.stage))) return;
    this.enter(first, "ready", env.time); first.glider!.wants = "light"; first.glider!.askedAt = env.time;
    env.say("INFO", R.radio.winchName, R.radio.requestLight(first.callsign));
  }

  /** Where the tractor stands in front of a glider before it pulls */
  static hitch(ac: Pick<Aircraft, "pos" | "hdg">): Vec2 { const step = fromBearing(ac.hdg, TOW_LINK_M); return { x: ac.pos.x + step.x, y: ac.pos.y + step.y }; }

  /** The tractor steers along its way like any vehicle, the glider trails behind it. True when the glider stands at the end, facing the launch direction. It never moves without the tractor. */
  private tow(ac: Aircraft, dt: number): boolean {
    const goal = ac.route!.points.at(-1)!, state = ac.glider!, from = { ...ac.pos }, tug = state.tug ??= this.couple(ac), end = { x: goal.x + this.dir.x * TOW_LINK_M, y: goal.y + this.dir.y * TOW_LINK_M }; tug.last = { pos: { ...tug.pos }, hdg: tug.hdg };
    // Every way ends straight ahead, in the launch direction. There only what is left along that line counts.
    const ahead = () => (end.x - tug.pos.x) * this.dir.x + (end.y - tug.pos.y) * this.dir.y, near = dist(tug.pos, end) < TOW_LINK_M, left = near ? Math.max(0, ahead()) : dist(tug.pos, end);
    const off = angleDiff(bearing(tug.pos, tug.way.follow(tug.pos, TUG_LOOK_M).target), tug.hdg), wanted = Math.min(TOW_SPEED * (.55 + .45 * Math.cos(clamp(off, -90, 90) * Math.PI / 180)), .3 + Math.sqrt(TOW_ACCEL * left));
    tug.speed = clamp(wanted, tug.speed - TOW_ACCEL * 2 * dt, tug.speed + TOW_ACCEL * dt); const most = tug.speed / TUG_RADIUS * 180 / Math.PI;
    tug.hdg = norm360(tug.hdg + clamp(off * 1.2, -most, most) * dt); const step = fromBearing(tug.hdg, tug.speed * dt); tug.pos = { x: tug.pos.x + step.x, y: tug.pos.y + step.y };
    if (dist(ac.pos, tug.pos) > TOW_LINK_M) { ac.hdg = bearing(ac.pos, tug.pos); const pull = fromBearing(ac.hdg, TOW_LINK_M); ac.pos = { x: tug.pos.x - pull.x, y: tug.pos.y - pull.y }; }
    const atLaunch = dist(goal, this.launchPoint) < .5;
    if (near && atLaunch) {
      // The helper at the wing takes out the last centimetres while the glider is still rolling.
      const share = Math.min(1, tug.speed * dt / Math.max(left, .001)), aside = ((ac.pos.x - goal.x) * this.out.x + (ac.pos.y - goal.y) * this.out.y) * share;
      ac.pos = { x: ac.pos.x - this.out.x * aside, y: ac.pos.y - this.out.y * aside }; ac.hdg = norm360(ac.hdg + angleDiff(this.hdg, ac.hdg) * share);
    }
    ac.gs = dist(from, ac.pos) / dt; if (!near || ahead() > .02) return false;
    // At the start it is within centimetres of its place. In the row it stays where the tractor lets go.
    if (atLaunch) { ac.pos = { ...goal }; ac.hdg = this.hdg; }
    ac.gs = 0; ac.route = null; state.tug = undefined; return true;
  }
  /** The tractor drives a rope length further than the glider has to go. Its way leads on beyond that, so that it keeps steering along the line until it stops. */
  private couple(ac: Aircraft): NonNullable<GliderState["tug"]> {
    const pos = GliderField.hitch(ac), goal = ac.route!.points.at(-1)!, on = fromBearing(this.hdg, TOW_LINK_M + TUG_LOOK_M * 2), way = makeRoute([pos, ...ac.route!.points.slice(1, -1), { x: goal.x + on.x, y: goal.y + on.y }]);
    return { pos, hdg: ac.hdg, speed: 0, way, last: { pos: { ...pos }, hdg: ac.hdg } };
  }

  private advance(ac: Aircraft, env: SimEnv): void {
    const state = ac.glider!, ground = this.idx.def.elevationM, dt = env.dt, t = env.time - state.since;
    switch (state.stage) {
      case "queued": case "ready": {
        ac.phase = "parked"; if (ac.route) { if (t < COUPLE_SEC) ac.gs = 0; else if (this.tow(ac, dt)) state.since = env.time; return; }
        ac.gs = 0;
        // Only one tractor, and it keeps clear of a cable in the air.
        if (state.stage === "ready" || this.atStart(ac) || this.next() !== ac || !this.due(ac, env.time) || this.releasedAt || this.gliders.some((other) => ["towed", "ready", "cleared", "launch"].includes(other.glider!.stage))) return;
        // Straight out of the row, then onto the line of the cable, so it arrives facing the winch.
        ac.route = makeRoute([ac.pos, this.fromStart(ROW_M + 21, this.side(ac)), this.fromStart(-27, 0), this.fromStart(-12, 0), this.launchPoint]); state.since = env.time; return;
      }
      case "towed": {
        if (this.tow(ac, dt)) this.enter(ac, "queued", env.time); return;
      }
      case "cleared": {
        const other = env.time - this.switchedAt < LIGHT_LEAD_SEC || t < LIGHT_LEAD_SEC ? undefined : this.inTheWay(env);
        ac.blockedBy = other ? T.ground.waitClear(other.callsign) : null;
        if (other || env.time - this.switchedAt < LIGHT_LEAD_SEC || t < LIGHT_LEAD_SEC) return;
        this.enter(ac, "launch", env.time); state.launchesMin.shift(); ac.phase = "takeoff"; return;
      }
      case "launch": {
        const total = dist(this.launchPoint, this.winch) * RELEASE_AT, along = dist(this.launchPoint, ac.pos), speed = LAUNCH_SPEED * Math.tanh(PULL * t / LAUNCH_SPEED), up = t - Math.atanh(LIFT_OFF / LAUNCH_SPEED) * LAUNCH_SPEED / PULL;
        // The steeper the cable pulls down towards the end, the flatter the climb becomes.
        const share = clamp((up - SHALLOW_SEC) / ROTATE_SEC, 0, 1), full = FULL_CLIMB_DEG * Math.max(0, Math.cos(clamp(along / total, 0, 1) * Math.PI * .47)) ** .4;
        const angle = up <= 0 ? 0 : (SHALLOW_DEG * Math.min(1, up) * (1 - share) + full * share * share * (3 - 2 * share)) * Math.PI / 180, pos = this.move(this.launchPoint, along + speed * Math.cos(angle) * dt, 0);
        ac.vs = speed * Math.sin(angle); ac.gs = speed; ac.pos = pos; ac.altM = Math.max(ground, ac.altM + ac.vs * dt); ac.hdg = this.hdg; if (up > 0) ac.phase = "departure";
        if (along < total) return;
        const height = ac.altM - ground;
        const fallSec = height / CABLE_SINK; this.releasedAt = { pos: { ...pos }, heightM: height, at: env.time, fallSec }; this.cableDownAt = env.time + fallSec; this.winchReadyAt = this.cableDownAt + CABLE_RETURN_SEC;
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
        if (t < FETCH_SEC || this.gliders.some((other) => other.id !== ac.id && !!other.route && ["towed", "queued"].includes(other.glider!.stage))) return;
        // Back between the two strips and around the row, so it never crosses the cable and rolls forward into its place.
        const from = (ac.pos.x - this.launchPoint.x) * this.dir.x + (ac.pos.y - this.launchPoint.y) * this.dir.y, side = this.side(ac);
        ac.phase = "parked"; ac.scheduledMovementAt = (state.launchesMin[0] ?? 0) * 60;
        ac.route = makeRoute([ac.pos, this.fromStart(from - 60, RETURN_LANE_M), this.fromStart(BEHIND_ROW_M, RETURN_LANE_M), this.fromStart(BEHIND_ROW_M, side), this.place(ac)]); this.enter(ac, "towed", env.time);
      }
    }
  }

  private fly(ac: Aircraft, wanted: number, speed: number, climb: number, dt: number): void {
    ac.hdg = norm360(ac.hdg + clamp(angleDiff(norm360(wanted), ac.hdg), -TURN_RATE * dt, TURN_RATE * dt));
    ac.gs += clamp(speed - ac.gs, -2 * dt, 2 * dt); ac.vs = climb; ac.altM += climb * dt;
    const step = fromBearing(ac.hdg, ac.gs * dt); ac.pos = { x: ac.pos.x + step.x, y: ac.pos.y + step.y };
  }
}
