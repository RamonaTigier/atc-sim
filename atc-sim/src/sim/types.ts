import type { Vec2 } from "./vec";
import type { RunwayPlanEntry } from "./planning";

export type Seat = "DEL" | "GND" | "TWR" | "APP" | "INFO" | "SYS";
export type Wake = "L" | "M" | "H";
export type ControlMode = "assisted" | "standard";
export type SafetyMode = "guarded" | "consequence";
export type Controller = "DEL" | "GND" | "TWR" | "APP" | "DEP";

/** Tasks on the radio. A station takes one or more of them. */
export type RadioRole = Controller | "INFO" | "ATIS";
export type AirportSize = "airfield" | "tower" | "regional" | "international";
export interface StationDef {
  /** Short label on screen, e.g. "TWR" or "GND WEST" */
  id: string;
  mhz: number;
  roles: RadioRole[];
  /** Run by a unit outside the game */
  external?: boolean;
  /** Sector: only these stands or runways. A station of the same role without a sector covers the rest. */
  stands?: string[];
  runways?: string[];
}
export interface RadioDef {
  /** "info": uncontrolled airfield, the player informs and pilots decide */
  service: "control" | "info";
  /** Spoken name, defaults to the airport name */
  callName?: string;
  /** Spoken here whatever language the player reads, "en-US" in the United States */
  language?: "en-US";
  stations: StationDef[];
}

/** Kinds of aircraft with a sign of their own on the flight strip. Not all of them fly yet. */
export const AIRCRAFT_KINDS = ["ultralight", "motorGlider", "glider", "single", "twin", "turboprop", "business", "regional", "medium", "wide2", "wide3", "wide4", "military", "helicopter", "airship", "balloon"] as const;
export type AircraftKind = typeof AIRCRAFT_KINDS[number];

export interface AircraftTypeDef {
  id: string;
  name: string;
  kind: AircraftKind;
  wake: Wake;
  /** Approach speed (kt) */
  vappKt: number;
  /** Rotation speed (kt) */
  rotationKt: number;
  /** Ground roll from standstill to rotation without wind (m). Missing for types that never roll for takeoff. */
  takeoffRollM?: number;
  /** Small aircraft: roll from touchdown to taxi speed without wind (m), braking as on any normal day */
  landingRollM?: number;
  climbFpm: number;
  descentFpm: number;
  accelKt: number;
  decelKt: number;
  /** For 3D: fuselage length (m) and shape class */
  lengthM: number;
  shape: "narrow" | "wide" | "turboprop" | "light" | "glider" | "helicopter";
  /** Small aircraft: fly lower and slower and stay close to the field */
  /** Weights and what fits in. The empty weight includes the crew, seats are for passengers. Without a landing weight the maximum applies. */
  load?: { emptyKg: number; maxKg: number; landingKg?: number; seats: number; fuelKg: [least: number, most: number]; freightKg?: number; mailKg?: number };
  /** Climb speeds are airspeeds: vx for the steepest, vy for the fastest climb. */
  light?: { cruiseKt: number; vxKt: number; vyKt: number; massKg: number; wing: "high" | "low"; engines: 1 | 2; spanM: number };
}

export type NodeKind = "taxi" | "stand" | "apron" | "exit" | "holding" | "lineup";

export interface TaxiNodeDef {
  id: string;
  pos: Vec2;
  kind: NodeKind;
  /** Short label shown on the ground, e.g. "A3" */
  label?: string;
}

export interface TaxiEdgeDef {
  a: string;
  b: string;
  /** Speed limit (kt), default 15 */
  maxKt?: number;
  oneWay?: boolean;
  traffic?: "arr" | "dep";
  /** Only while one of these runways is in use. Allows a different flow for each direction. */
  runways?: string[];
}

export interface StandDef {
  id: string;
  /** Taxi graph node of the stand */
  node: string;
  pos: Vec2;
  /** Parked heading */
  hdg: number;
  size: "S" | "M" | "L";
  /** "dep": arrivals are never sent here */
  use?: "dep";
}

export interface RunwayExitDef {
  /** Exit name, e.g. "A3" */
  name: string;
  /** Distance from the threshold along the runway (m) */
  atM: number;
  /** Taxi node entered when vacating */
  node: string;
  highSpeed: boolean;
}

export interface RunwayDef {
  /** Direction in use, e.g. "27" */
  id: string;
  hdg: number;
  lengthM: number;
  widthM: number;
  /** Threshold coordinates */
  threshold: Vec2;
  /** Coordinates of the far end */
  end: Vec2;
  exits: RunwayExitDef[];
  /** Pavement before the threshold, usable for takeoff but not for landing */
  displacedM?: number;
  /** Default: asphalt */
  surface?: "asphalt" | "grass";
  /** Published length available for the takeoff run, if it is shorter than the runway */
  toraM?: number;
  /** Holding point and line-up position of this direction. Default: the only nodes of that kind. */
  holding?: string;
  lineup?: string;
  /** Visual circuit for small aircraft. From directFromKg on they come straight in. Without a circuit the wide instrument pattern applies. */
  circuit?: { side: "left" | "right"; altFt: number; directFromKg?: number };
  /** Procedures of this direction, if they differ from the airport's */
  arrival?: AirportDef["arrival"];
  departure?: string[];
  /** Way out for small aircraft at an airport with a tower: they turn off early, so that airliners do not have to wait behind them */
  visualDeparture?: string[];
}

/** What the airport looks like. For the picture only, rules never read it. */
export interface SceneryDef {
  aprons: Vec2[][];
  taxiways: Vec2[][];
  /** Grass strips, e.g. for gliders */
  strips: { a: Vec2; b: Vec2; widthM: number }[];
  boundary?: Vec2[];
  signalArea?: Vec2[];
  windsock?: Vec2;
  holds: Vec2[];
  papi: Vec2[];
  taxiLamps: Vec2[];
  runwayLamps: Vec2[];
  buildings: BuildingDef[];
  woods: Vec2[][];
  fields: { kind: "pit" | "crop" | "grain" | "green"; outline: Vec2[] }[];
}
export interface BuildingDef {
  kind: "hangar" | "hall" | "office" | "house" | "shed" | "tank";
  /** Counterclockwise */
  outline: Vec2[];
  heightM: number;
  roof: "light" | "dark" | "solar" | "tile";
  /** Walls with hangar doors, by the index of their first corner */
  doors?: number[];
}

export interface FixDef {
  name: string;
  pos: Vec2;
}

export interface AirportDef {
  id: string;
  icao: string;
  name: string;
  /** ISO 3166 codes, e.g. "DE" and "DE-NW". They decide on the registrations and are what the airport list can be filtered by. */
  country?: string;
  region?: string;
  /** Origin of the data if it has a license of its own. Shown in the menu and while playing. */
  source?: { attribution: string; url: string; license: string; licenseUrl: string; retrieved?: string };
  /** Without it the airport is drawn by its own model (Kestrel). */
  scenery?: SceneryDef;
  /** Glider strips beside the runway, the area where gliders stay up, and the yellow warning lights */
  glider?: { takeoffStrip: { a: Vec2; b: Vec2 }; landingStrip: { a: Vec2; b: Vec2 }; area: { center: Vec2; topM: number }; lights: Vec2[] };
  /** Real airports: position of the local origin on the globe. With it the game can load the surroundings. */
  geo?: { lat: number; lon: number };
  rules?: AirportRulesDef;
  /** Landing spot for helicopters and the point where they wait before it */
  heliport?: { pad: Vec2; hold: Vec2;
    /** Named ways in and out, each with its own waiting point. Without them everybody uses `hold`. */
    routes?: { name: string; hold: Vec2; /** Closed while gliders fly */ notWithGliders?: boolean }[];
    /** Helicopters wait while an aeroplane is on short final, landing or taking off */
    yields?: boolean };
  /** false: no fence along the airport boundary, as at an airpark where homes sit right on the taxiway */
  fence?: boolean;
  /** Lettering in the grass that thanks somebody. A click opens the link. `hdg` is where the top of the letters points. */
  tribute?: { text: string; note?: string; url: string; pos: Vec2; hdg: number; widthM: number };
  /** Where parachutists land */
  dropZone?: Vec2;
  /** Field elevation (m) */
  elevationM: number;
  /** Tower position and height up to the cab. Optional: without it there is no tower building and the tower view shows the whole field. */
  tower?: { pos: Vec2; heightM: number };
  /** Decides which standard frequencies apply if `radio` is missing. Defaults to "regional". */
  size?: AirportSize;
  /** The airport's own frequencies */
  radio?: RadioDef;
  runways: RunwayDef[];
  nodes: TaxiNodeDef[];
  edges: TaxiEdgeDef[];
  stands: StandDef[];
  fixes: FixDef[];
  /** Simplified arrival: entry fix → initial approach fix */
  arrival: { entryFix: string; iafFix: string };
  /** Simplified departure: waypoints after takeoff, in order */
  departure: string[];
}

/** Local time, "08:00" to "20:30" */
export type ClockRange = [string, string];
/** House rules. Everything left out is allowed. */
export interface AirportRulesDef {
  /** Jets only as ambulance flights */
  jets?: "ambulance";
  /** Nobody answers the radio: pilots decide on their own */
  unattended?: ClockRange[];
  /** Controlled airspace begins above this height (ft above sea level) within this distance of the runway. Small aircraft stay below. */
  airspace?: { floorFt: number; radiusM: number };
  /** False: no approaches in the dark. Defaults to true. */
  nightApproach?: boolean;
  /** Open for everybody, and open only with prior permission (PPR). Closed at all other times. */
  hours?: { regular: ClockRange; ppr: ClockRange[] };
  /** Noise abatement for repeated circuits */
  trainingCircuits?: { banned: ClockRange[]; quietOnly?: ClockRange[]; belowKg?: number };
}

export interface HelicopterPlanDef { callsign: string; atMin: number; stayMin: number; /** Name of the way in and out, see AirportDef.heliport */ route?: string }
export interface JumpPlanDef { callsign: string; atMin: number; jumpers: number }

export interface FlightPlanDef {
  callsign: string;
  airline: string;
  typeId: string;
  kind: "arr" | "dep";
  /** Minutes from the start of the shift */
  atMin: number;
  /** Departure stand (arrivals are assigned one) */
  standId?: string;
  /** Entry and route for challenges; defaults to the airport's arrival. */
  entryFix?: string;
  arrivalRoute?: string[];
  initialAltFt?: number;
  initialSpeedKt?: number;
  /** Everybody is on board in time, for shifts that depend on this flight being punctual */
  promptBoarding?: boolean;
  /** Training: this many touch-and-goes before the full stop landing */
  circuits?: number;
  /** Has a noise certificate for quiet hours */
  quiet?: boolean;
  /** Ambulance flight, allowed where other jets are not */
  ambulance?: boolean;
}

export interface LevelDef {
  id: string;
  name: string;
  airportId: string;
  /** Clock time at the start of the shift (minutes since midnight) */
  startClockMin: number;
  /** The shift ends after this time at the latest. */
  durationMin: number;
  /** Usual playing time shown in the menu if it differs from the limit */
  typicalMin?: number;
  /** Active runway (AirportDef.runways[].id) */
  runwayId: string;
  /** Wind: direction it blows from, and speed */
  wind: WeatherDef;
  /** Maximum number of aircraft at the same time */
  maxAircraft: number;
  /** Movements needed to pass (used for grading) */
  targetMovements: number;
  flights: FlightPlanDef[];
  description?: string;
  /** Weather over time, interpolated. Visibility is part of the rules (src/sim/sky.ts), rain only of picture and sound. */
  sky?: SkyFrame[];
  /** Eighths of the sky, only for the picture. Without a value they follow from the sky. */
  clouds?: number;
  /** Air temperature. Without a value a usual one is drawn from the shift. */
  temperatureC?: number;
  /** Air pressure at sea level in hPa. Without a value a usual one is drawn from the shift. For display only. */
  pressureHpa?: number;
  /** Real weather: time of the measurement in minutes since 1970, UTC */
  measuredAt?: number;
  lesson?: boolean;
  /** The same seed yields the same traffic; records are kept per seed. */
  seed?: string;
  /** Fixed, announced and temporary operational events; the same level and actions replay exactly. */
  operations?: OperationDef[];
  /**
   * The player takes over a shift already in progress. The predecessor (the bot) runs the first
   * minutes while the world is created. All other times still count from minute 0.
   */
  handover?: { atMin: number; predecessorUntilMin: number };
  /** Winch launches at an airfield with glider strips. Not counted as movements. */
  gliders?: GliderPlanDef[];
  helicopters?: HelicopterPlanDef[];
  jumps?: JumpPlanDef[];
  /** Callsigns with prior permission */
  ppr?: string[];
}

/** Launch times in minutes, and how long each flight stays up */
export interface GliderPlanDef { callsign: string; launchesMin: number[]; flightMin: number }

/** Visibility from 300 m (dense fog) to 20000 m (clear), rain from 0 to 1. */
export interface SkyFrame { atMin: number; visibilityM: number; rain: number }
export interface WeatherDef { dirDeg: number; speedKt: number; gustKt?: number }
export type OperationDef = { id: string; name: string; announceMin: number; atMin: number; durationSec: number } & (
  { kind: "inspection" } | { kind: "weather"; wind: WeatherDef }
);
export interface OperationState {
  id: string;
  name: string;
  kind: OperationDef["kind"];
  stage: "scheduled" | "announced" | "pending" | "active" | "completed";
  plannedAt: number;
  durationSec: number;
  startedAt: number | null;
  endsAt: number | null;
  wind?: WeatherDef;
}

export type Phase =
  | "parked"
  | "pushback"
  | "taxi_ready"
  | "taxi_out"
  | "hold_short"
  | "lineup"
  | "takeoff"
  | "departure"
  | "arrival"
  | "approach"
  | "landing"
  | "taxi_in"
  | "done";

export interface Aircraft {
  id: string;
  callsign: string;
  airline: string;
  typeId: string;
  kind: "arr" | "dep";
  pos: Vec2;
  altM: number;
  /** Heading (degrees) */
  hdg: number;
  /** Ground speed (m/s) */
  gs: number;
  /** Vertical speed (m/s, positive is climbing) */
  vs: number;
  phase: Phase;
  controller: Controller;
  pendingClearance: PendingClearance | null;
  /** Route clearance received. Only needed where a delivery station exists. */
  routeCleared: boolean;
  /** Pilot at an uncontrolled airfield, otherwise null */
  pilot: PilotState | null;
  glider?: GliderState;
  visitor?: VisitorState;
  pendingHandoff: { controller: Controller; confirmedAt: number } | null;
  touchdownAt: number | null;
  airHolding: boolean;
  groundNodeId: string | null;
  /** The crew has declared an emergency. No flight does so yet. */
  emergency?: boolean;
  /** The way to the runway planned at pushback, so that nobody taxis towards an aircraft that is about to come out */
  taxiPlan?: Route;
  groundGoal: "runway" | "stand" | "clear" | null;
  blockedBy: string | null;
  scheduledMovementAt: number;
  /** What is on board. Missing where nothing is known. */
  load?: Load | null;
  /** Boarding before pushback, or getting off after parking, while it lasts */
  turnaround?: { stage: "boarding" | "unloading"; startedAt: number; endsAt: number } | null;
  /** Boarding or a blocked stand made this flight late. The delay costs nothing; being on time anyway earns extra points. */
  excused?: { plannedAt: number };
  /** Cleared altitude (m), null = maintain */
  clearedAltM: number | null;
  /** Cleared heading, null = none */
  clearedHdg: number | null;
  /** Target speed (m/s) */
  targetGs: number;
  expedite: boolean;
  /** Current route (taxi / arrival / departure) */
  route: Route | null;
  /** Approach state */
  approach: { runwayId: string; established: boolean } | null;
  landCleared: boolean;
  lineupCleared: boolean;
  exitNodeId: string | null;
  standId: string | null;
  /** Deliberately stopped, waiting for an instruction */
  holding: boolean;
  /** Cleared for takeoff while still lining up: starts the roll once aligned */
  takeoffPending: boolean;
  missedApproachNotified: boolean;
  /** Length (m), for 3D and spacing */
  lengthM: number;
  /** Failsafe: forces route progress after a long time without movement */
  stuckTimer: number;
  lastPos: Vec2;
  /** Time (s) at which a parked aircraft is removed, null = never */
  removeAt: number | null;
  spawnedAt: number;
  /** Already counted, prevents double scoring */
  scored: { landed: boolean; departed: boolean };
}

/** Weights in kg. The mass at takeoff or landing includes fuel. */
export interface Load { pax: number; seats: number; paxKg: number; freightKg: number; mailKg: number; fuelKg: number; massKg: number }
export interface Turnaround { pace: "quick" | "normal" | "slow"; /** Longer than planned */ boardSec: number; offSec: number }

/** Only helicopters and jump aircraft have this. */
export interface VisitorState {
  kind: "heli" | "jump";
  stage: "inbound" | "waiting" | "cleared" | "approach" | "landed" | "leaving" | "gone";
  since: number;
  wants: "land" | "depart" | "drop" | null;
  askedAt: number;
  staySec: number;
  /** Parachutists on board */
  count: number;
  /** Helicopter way in and out */
  route?: string;
}

/** Only gliders have this. `phase` still tells the picture what they look like. */
export interface GliderState {
  stage: "queued" | "ready" | "cleared" | "launch" | "soaring" | "circuit" | "landing" | "towed";
  since: number;
  launchesMin: number[];
  flightMin: number;
  /** Open question to the player */
  wants: "light" | "off" | null;
  askedAt: number;
  /** Which thermal it uses, so that gliders keep apart */
  thermal: number;
  /** The tractor in front of a glider that is being moved, and the way it drives. The glider follows on the rope. */
  tug?: { pos: Vec2; hdg: number; speed: number; way: Route; /** Position one step ago, for smooth pictures */ last: { pos: Vec2; hdg: number } };
}

/** What a pilot without a controller knows and is waiting for */
export interface PilotState {
  requestedAt: number | null;
  informed: boolean;
  missed: boolean;
  /** Aircraft the player has pointed out */
  known: string[];
  waitUntil: number;
  finalCalled: boolean;
  /** Flying a full circle for spacing until then */
  orbitUntil: number;
  /** Where the circuit turns base, in metres before the threshold. Null for a straight-in approach. */
  baseM: number | null;
  /** Aircraft this pilot follows on an extended downwind leg */
  extendingFor: string | null;
  downwindCalled: boolean;
  /** What the player has to decide, and what the rules say (fixed when the pilot asks) */
  question: "landing" | "circuits" | "weather" | null;
  allowed: boolean;
  circuitsLeft: number;
  quiet: boolean;
  /** Rolling through for another circuit */
  touchAndGo: boolean;
  diverting: boolean;
  /** Waiting in the air for better visibility since */
  weatherSince: number | null;
}

export interface Route {
  /** Nodes of the taxi network on the way and how far along they lie. Only on the ground */
  nodes?: { id: string; s: number }[];
  /** Minimum arc length already covered, keeps progress monotonic */
  minS: number;
  /** Where a way crosses itself: how far ahead the nearest point may be */
  windowM: number;
  /** Only for routes that begin with a full circle */
  loop?: { untilS: number; rest: Vec2[] };
  ahead(marginM: number): Vec2[];
  total: number;
  points: Vec2[];
  follow(pos: Vec2, lookaheadM: number): { target: Vec2; s: number; finished: boolean; total: number };
  pointAt(s: number): Vec2;
  project(pos: Vec2): number;
  remaining(pos: Vec2): number;
}

export type Command =
  | { kind: "heading"; hdg: number }
  | { kind: "altitude"; altFt: number; expedite?: boolean }
  | { kind: "speed"; kt: number }
  | { kind: "direct"; fix: string }
  | { kind: "approach"; runwayId: string }
  | { kind: "goAround" }
  | { kind: "land" }
  | { kind: "cancelLanding" }
  | { kind: "lineup" }
  | { kind: "takeoff" }
  | { kind: "pushback"; hdg: number }
  | { kind: "hold" }
  | { kind: "resume" }
  | { kind: "exit"; nodeId: string }
  | { kind: "taxi"; route: "main" | "bypass"; via?: string[] }
  | { kind: "handoff"; controller: Controller }
  | { kind: "holdAir" }
  /** Delivery: route clearance before pushback */
  | { kind: "clearance" }
  /** Uncontrolled airfield: runway and wind, or other traffic. Neither is an instruction. */
  | { kind: "fieldInfo" }
  | { kind: "traffic"; about: string }
  /** Glider field: warning light on for a launch, and off again once the cable is down */
  /** Decision by the rules of the airfield: landing without permission, training circuits */
  | { kind: "permit"; granted: boolean }
  | { kind: "heli" }
  | { kind: "drop"; now: boolean }
  | { kind: "winch" }
  | { kind: "lightOff" };

export interface CommandOption {
  key: string;
  label: string;
  /** Command strip group: vectors / altitude / speed / approach / ground / runway */
  group: string;
  command: Command;
  tone?: "primary" | "danger" | "muted";
  disabledReason?: string;
  warning?: string;
  /** Key that gives this answer, for decisions without a recommendation */
  hotkey?: string;
}

export type CommandResult =
  | { ok: true; radio: string; seat: Seat; warning?: string }
  | { ok: false; reason: string };

export interface RadioLine {
  id: number;
  t: number;
  seat: Seat | "PILOT";
  callsign: string;
  text: string;
  tone: "cmd" | "readback" | "event" | "warn";
  endsAt?: number;
  /** Frequency in use. Messages without one do not block anybody. */
  channel?: string;
  /** Station label for display */
  station?: string;
  /** Safety-relevant instruction. Affects only playback, never the simulation. */
  urgent?: boolean;
}

export interface PendingClearance {
  command: Command;
  startsAt: number;
  readbackAt: number;
  commitAt: number;
  seat: Seat;
  /** Station whose frequency is used */
  station: string;
  radio: string;
  readback: string;
  warning?: string;
  sent: boolean;
  pilotSent: boolean;
}

export interface SimState {
  time: number;
  status: "running" | "finished" | "failed";
  safetyMode: SafetyMode;
  failureReason: string | null;
  aircraft: Aircraft[];
  radio: RadioLine[];
  selectedId: string | null;
  score: {
    landings: number;
    takeoffs: number;
    violations: number;
    goArounds: number;
    points: number;
    serviced: number;
    totalDelaySec: number;
    departuresTransferred: number;
    /** Answered and unanswered requests at an uncontrolled airfield */
    requests: number;
    requestsMissed: number;
    /** Decisions against the rules of the airfield */
    ruleErrors: number;
    diverted: number;
  };
  runwayOccupant: string | null;
  runwayOccupants: string[];
  conflicts: string[];
  alerts: { id: number; text: string; tone: "warn" | "danger"; t: number }[];
  clockMin: number;
  /** Needed to pass the shift */
  movementsTarget: number;
  /** All flights of the shift */
  movementsTotal: number;
  events: SimEvent[];
  runwayPlan: RunwayPlanEntry[];
  movementReports: MovementReport[];
  weather: WeatherDef;
  operations: OperationState[];
}

/** What the player answered when a pilot asked for permission, and what the rules said */
export interface Ruling { callsign: string; question: "landing" | "circuits" | "weather"; granted: boolean; allowed: boolean }

export interface MovementReport {
  callsign: string;
  aircraftId: string | null;
  kind: "arr" | "dep";
  typeId: string;
  targetAt: number;
  actualAt: number | null;
  serviced: boolean;
  transferred: boolean;
  closed: boolean;
  delays: { traffic: number; permission: number; runway: number; flight: number; taxi: number };
}

export interface SimEvent {
  id: number;
  t: number;
  aircraftId: string;
  callsign: string;
  kind: "landing" | "takeoff" | "service" | "violation" | "goAround" | "handoff" | "operation";
  text: string;
  points: number;
}
