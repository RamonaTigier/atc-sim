import type { CSSProperties, ReactNode } from "react";
import { getType } from "../data/aircraft-types";
import { T } from "../i18n";
import { STRIP_STATES, type StripState } from "../sim/strip-state";
import { AIRCRAFT_KINDS, type Aircraft, type AircraftKind } from "../sim/types";

/** Signs of the flight strips. All of them are drawn here, in one colour, so that they follow every colour scheme. */
const n = (value: number) => Math.round(value * 100) / 100;

/** Seen from above, nose up, in a square of 32. Only the right half is described, the left one mirrors it. */
interface Plan {
  nose: number; tail: number; /** half width of the fuselage */ body: number; /** half width at the very end */ end?: number; /** where a pod ends and a thin boom begins */ pod?: number;
  wing: { at: number; root: number; tip: number; span: number; sweep: number };
  stab: { at: number; root: number; tip: number; span: number; sweep: number };
  /** From the middle, height, half width, length */ engines?: [number, number, number, number][];
  /** From the middle, height, half length of the propeller */ props?: [number, number, number][];
  extra?: ReactNode;
}
const surface = ({ at, root, tip, span, sweep }: Plan["wing"], body: number): string => `M16 ${n(at)}L${n(16 + body)} ${n(at)}L${n(16 + span)} ${n(at + sweep)}L${n(16 + span)} ${n(at + sweep + tip)}L${n(16 + body)} ${n(at + root)}L16 ${n(at + root)}Z`;
function Planform({ nose, tail, body, end = body * .45, pod = tail - (tail - nose) * .32, wing, stab, engines = [], props = [], extra }: Plan) {
  const half = <>
    <path d={`M16 ${nose}C${n(16 + body * .8)} ${n(nose + .4)} ${n(16 + body)} ${n(nose + body * 1.6)} ${n(16 + body)} ${n(nose + body * 2.6)}L${n(16 + body)} ${n(pod)}L${n(16 + end)} ${n(Math.min(tail, pod + (tail - nose) * .32))}L${n(16 + end)} ${tail}L16 ${tail}Z`} />
    <path d={surface(wing, body)} /><path d={surface(stab, end)} />
    {engines.map(([x, y, w, l], i) => <rect key={i} x={n(16 + x - w)} y={n(y)} width={n(w * 2)} height={l} rx={n(Math.min(w, .9))} />)}
    {props.map(([x, y, r], i) => x ? <rect key={`p${i}`} x={n(16 + x - r)} y={n(y - .45)} width={n(r * 2)} height=".9" rx=".45" /> : null)}
  </>;
  return <><g>{half}</g><g transform="matrix(-1 0 0 1 32 0)">{half}</g>{props.filter(([x]) => !x).map(([, y, r], i) => <rect key={i} x={n(16 - r)} y={n(y - .45)} width={n(r * 2)} height=".9" rx=".45" />)}{extra}</>;
}
/** Aisles: one line for a narrow cabin, two for a wide one */
const cabin = (xs: number[], from: number, to: number) => <g stroke="var(--sign-ground,var(--panel))" strokeWidth=".75" strokeLinecap="round">{xs.map((x) => <path key={x} d={`M${x} ${from}V${to}`} />)}</g>;
const jet = (scale: { nose: number; tail: number; body: number; span: number; root: number; sweep: number }, more: Partial<Plan>): Plan => ({
  nose: scale.nose, tail: scale.tail, body: scale.body, wing: { at: (scale.nose + scale.tail) / 2 - 3.4, root: scale.root, tip: 1.3, span: scale.span, sweep: scale.sweep },
  stab: { at: scale.tail - 4, root: 2.6, tip: 1, span: scale.span * .36, sweep: 2.4 }, ...more,
});
const wide = { nose: .8, tail: 31, body: 2.5, span: 14.8, root: 6.4, sweep: 7.4 };

const KINDS: Record<AircraftKind, ReactNode> = {
  // A pod with a thin boom behind it
  ultralight: <Planform nose={7} tail={26} body={1.8} end={.5} pod={13} wing={{ at: 10.6, root: 3, tip: 2.6, span: 11, sweep: .2 }} stab={{ at: 23, root: 2.2, tip: 1.6, span: 3.8, sweep: .3 }} props={[[0, 6.6, 3]]} />,
  motorGlider: <Planform nose={5.6} tail={27} body={1.35} end={.5} wing={{ at: 12, root: 2.4, tip: 1, span: 15.4, sweep: .8 }} stab={{ at: 24.6, root: 1.9, tip: 1.1, span: 3.6, sweep: .4 }} props={[[0, 5.2, 3]]} />,
  glider: <Planform nose={4.6} tail={27.4} body={1.15} end={.45} wing={{ at: 11.8, root: 2, tip: .7, span: 15.8, sweep: 1 }} stab={{ at: 25.6, root: 1.6, tip: .8, span: 3.2, sweep: .4 }} />,
  single: <Planform nose={5.4} tail={27} body={1.75} end={.7} wing={{ at: 10.4, root: 4.2, tip: 3, span: 12.6, sweep: .6 }} stab={{ at: 23.6, root: 2.8, tip: 1.9, span: 4.8, sweep: .7 }} props={[[0, 5, 3.4]]} />,
  twin: <Planform nose={3.4} tail={28} body={1.75} end={.7} wing={{ at: 11, root: 4.4, tip: 2.4, span: 13.8, sweep: 1.2 }} stab={{ at: 24.4, root: 2.8, tip: 1.7, span: 5.2, sweep: .8 }} engines={[[5, 8.4, 1.15, 5.2]]} props={[[5, 8, 2.7]]} />,
  turboprop: <Planform nose={1.8} tail={30} body={1.9} end={.8} wing={{ at: 11.8, root: 3.4, tip: 1.7, span: 14.4, sweep: .7 }} stab={{ at: 27, root: 2.4, tip: 1.5, span: 5, sweep: .5 }} engines={[[5.4, 8.8, 1, 6]]} props={[[5.4, 8.4, 3]]} extra={cabin([16], 5, 10)} />,
  // Engines at the tail
  business: <Planform nose={3.4} tail={28.6} body={1.5} wing={{ at: 14, root: 4.4, tip: 1.2, span: 10.4, sweep: 3.6 }} stab={{ at: 25.8, root: 2.2, tip: .9, span: 4.4, sweep: 1.8 }} engines={[[2.9, 19.4, .95, 4.4]]} />,
  regional: <Planform {...jet({ nose: 3.6, tail: 28.6, body: 1.55, span: 11, root: 4.4, sweep: 4.6 }, { engines: [[4.4, 12.2, 1, 3.6]] })} />,
  medium: <Planform {...jet({ nose: 1.8, tail: 30.2, body: 1.95, span: 13, root: 5.2, sweep: 5.8 }, { engines: [[4.9, 12.6, 1.15, 4.2]], extra: cabin([16], 5.4, 24) })} />,
  wide2: <Planform {...jet(wide, { engines: [[5.6, 11.8, 1.5, 4.8]], extra: cabin([15.05, 16.95], 5.4, 24) })} />,
  wide3: <Planform {...jet(wide, { engines: [[5.6, 11.8, 1.3, 4.6]], extra: <><rect x="14.7" y="25.4" width="2.6" height="6" rx="1" stroke="var(--sign-ground,var(--panel))" strokeWidth=".7" />{cabin([15.05, 16.95], 5.4, 22.6)}</> })} />,
  wide4: <Planform {...jet(wide, { engines: [[5, 11.4, 1.1, 4.2], [9.4, 14.6, 1.1, 4.2]], extra: cabin([15.05, 16.95], 5.4, 24) })} />,
  military: <path d="M16 1.4L17.5 7.2L18.3 12L27.6 22.6V25.4L19.8 24.4L20.4 26L23.4 29V30.4H18.4L17.4 27.6H14.6L13.6 30.4H8.6V29L11.6 26L12.2 24.4L4.4 25.4V22.6L13.7 12L14.5 7.2Z" />,
  helicopter: <><circle cx="16" cy="12.4" r="11" fill="none" stroke="currentColor" strokeWidth=".9" strokeDasharray="2.6 1.9" /><path d="M16 5.6C18.6 5.6 19.6 8.6 19.6 11.8C19.6 15.4 18 17.4 17 18.4L16.7 27.4H15.3L15 18.4C14 17.4 12.4 15.4 12.4 11.8C12.4 8.6 13.4 5.6 16 5.6ZM12.8 26.4H19.2V28H12.8Z" /><path d="M8.2 4.6L23.8 20.2M23.8 4.6L8.2 20.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></>,
  // From the side, that is how everybody knows them
  airship: <><path d="M1.4 14.4C4.4 9 10 7.4 16 7.4C22 7.4 26.4 10 29.8 14.4C26.4 18.8 22 21.4 16 21.4C10 21.4 4.4 19.8 1.4 14.4Z" /><path d="M23.4 9L30 6V11.6L27.4 14.4L30 17.2V22.8L23.4 19.8Z" /><path d="M11.4 22.2H18.6L17.6 25H12.6Z" /></>,
  balloon: <><path d="M16 1.8C22.4 1.8 26 6.4 26 11.6C26 16.8 20.8 20.4 18.8 23.6H13.2C11.2 20.4 6 16.8 6 11.6C6 6.4 9.6 1.8 16 1.8Z" /><path d="M16 1.8C12.4 5 12.4 18 14.6 23.6M16 1.8C19.6 5 19.6 18 17.4 23.6" fill="none" stroke="var(--sign-ground,var(--panel))" strokeWidth=".8" /><path d="M13.6 23.4L14 26.4M18.4 23.4L18 26.4" stroke="currentColor" strokeWidth=".7" /><rect x="13.2" y="26.2" width="5.6" height="4.2" rx=".8" /></>,
};
export function KindDrawing({ kind }: { kind: AircraftKind }) { return <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">{KINDS[kind]}</svg>; }
export function AircraftSign({ typeId }: { typeId: string }) {
  const { kind } = getType(typeId); return <span className="aircraft-sign" role="img" data-kind={kind} aria-label={T.signs.kind[kind]} title={T.signs.kind[kind]}><KindDrawing kind={kind} /></span>;
}

/** One sign per state, in a square of 16. They differ in outline, not only in detail. */
const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const STATES: Record<StripState, ReactNode> = {
  // A rotating light
  emergency: <><path d="M4.4 12V8.6A3.6 3.6 0 0 1 11.6 8.6V12Z" /><rect x="2.8" y="12.4" width="10.4" height="2" rx=".6" /><path d="M8 1.2V3M2.6 3.4L3.9 4.7M13.4 3.4L12.1 4.7M.9 8H2.4M13.6 8H15.1" {...line} strokeWidth="1.4" /></>,
  danger: <path fillRule="evenodd" d="M8 1.2C8.6 1.2 9 1.5 9.3 2L15 12.4C15.5 13.4 14.9 14.6 13.7 14.6H2.3C1.1 14.6 .5 13.4 1 12.4L6.7 2C7 1.5 7.4 1.2 8 1.2ZM7.1 5.4L7.4 9.8H8.6L8.9 5.4ZM8 10.8A1 1 0 1 0 8 12.8A1 1 0 1 0 8 10.8Z" />,
  // A mast with waves
  radio: <><circle cx="8" cy="6.6" r="1.7" /><path d="M8 8V14.6" {...line} /><path d="M4.9 9.6A4.4 4.4 0 0 1 4.9 3.6M11.1 9.6A4.4 4.4 0 0 0 11.1 3.6M2.7 11.6A7.4 7.4 0 0 1 2.7 1.6M13.3 11.6A7.4 7.4 0 0 0 13.3 1.6" {...line} strokeWidth="1.4" /></>,
  late: <><circle cx="8" cy="8" r="6.3" {...line} /><path d="M8 4.4V8L10.6 9.8" {...line} /></>,
  busy: <path d="M1.4 3.2L7.2 8L1.4 12.8ZM8 3.2L13.8 8L8 12.8Z" />,
  // Somebody on the stairs
  boarding: <><circle cx="6.2" cy="2.7" r="1.8" /><path d="M6.2 5.2V9M6.2 6.2L9 7.6" {...line} /><path d="M1.2 14.4H4.8V12H8.4V9.6H12V7.2H15" {...line} strokeWidth="1.6" /></>,
  onTime: <path d="M2.4 8.6L6.2 12.4L13.6 4" {...line} strokeWidth="2.4" />,
  // A flag at the end
  done: <><path d="M3.6 1.8V14.6" {...line} /><path d="M4.4 2.2H13.6L11.2 5.4L13.6 8.6H4.4Z" /></>,
};
export function StateDrawing({ state }: { state: StripState }) { return <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{STATES[state]}</svg>; }

/** The bar at the side of a strip: the colours of everything that applies, each with its sign. */
export function StateBar({ states, blink = false }: { states: readonly StripState[]; blink?: boolean }) {
  const shown = states.slice(0, 4), text = shown.map((state) => T.signs.state[state]).join(", ");
  const style = Object.fromEntries(shown.map((state, i) => [`--c${i + 1}`, `var(--strip-${state})`])) as CSSProperties;
  return <span className={`state-bar of-${shown.length} ${blink ? "blinking" : ""}`} data-states={shown.join(" ")} style={style} role="img" aria-label={text} title={text}>{shown.map((state) => <i key={state}><StateDrawing state={state} /></i>)}</span>;
}

/** Noise certificate: a loudspeaker with a tick or a cross */
export function NoiseSign({ has }: { has: boolean | undefined }) {
  if (has === undefined) return null; const text = has ? T.signs.noise.yes : T.signs.noise.no;
  return <span className={`noise-sign ${has ? "yes" : "no"}`} role="img" aria-label={text} title={text}><svg viewBox="0 0 26 16" aria-hidden="true"><path className="horn" d="M1 5.4H3.8L8 2V14L3.8 10.6H1Z" /><path className="wave" d="M10 5.4A3.6 3.6 0 0 1 10 10.6" /><path className="mark" d={has ? "M14.4 8.6L17.6 11.8L24 4.4" : "M15.4 4.2L23 11.8M23 4.2L15.4 11.8"} /></svg></span>;
}

/** What a flight is doing, as a small drawing in a square of 16 */
export const PHASE_SIGNS = ["parked", "pushback", "taxi", "hold", "takeoff", "climb", "circle", "approach", "landing"] as const;
export type PhaseSignId = typeof PHASE_SIGNS[number];
const PHASES: Record<PhaseSignId, ReactNode> = {
  parked: <><rect x="1.8" y="1.8" width="12.4" height="12.4" rx="2.4" {...line} strokeWidth="1.5" /><path d="M6.2 12V4.4H8.6A2.3 2.3 0 0 1 8.6 9H6.2" {...line} strokeWidth="1.7" /></>,
  pushback: <><path d="M14 4V12" {...line} /><path d="M11 8H2.4M5.8 4.6L2.4 8L5.8 11.4" {...line} /></>,
  taxi: <path d="M2.4 13.6V9A3.6 3.6 0 0 1 6 5.4H13.4M10.2 2.2L13.4 5.4L10.2 8.6" {...line} />,
  hold: <><path d="M5.4 3V13M10.6 3V13" {...line} strokeWidth="2.6" /></>,
  takeoff: <><path d="M1.6 14H14.4" {...line} /><path d="M2.4 10.4L13 3.6M8.6 2.8L13 3.6L12.2 8" {...line} /></>,
  climb: <path d="M3 13L13 3M6.6 3H13V9.4" {...line} />,
  circle: <path d="M13.4 8A5.4 5.4 0 1 1 11.2 3.6M11.6 .9V4.1H8.4" {...line} />,
  approach: <path d="M3 3L13 13M13 6.6V13H6.6" {...line} />,
  landing: <><path d="M1.6 14H14.4" {...line} /><path d="M3 2.8L13 10.4M12.6 6L13 10.4L8.6 10.8" {...line} /></>,
};
export function phaseSignOf(ac: Pick<Aircraft, "phase" | "kind" | "glider" | "visitor" | "airHolding" | "holding" | "blockedBy">): PhaseSignId {
  if (ac.glider) return ({ soaring: "circle", circuit: "approach", landing: "landing", launch: "takeoff", cleared: "takeoff" } as Partial<Record<string, PhaseSignId>>)[ac.glider.stage] ?? "parked";
  if (ac.visitor) return ({ inbound: "approach", cleared: "approach", approach: "landing", landed: "parked", leaving: "climb" } as Partial<Record<string, PhaseSignId>>)[ac.visitor.stage] ?? "circle";
  if (ac.airHolding) return "circle";
  switch (ac.phase) {
    case "parked": case "done": return "parked";
    case "pushback": return "pushback";
    case "taxi_ready": case "hold_short": return "hold";
    case "taxi_out": case "taxi_in": return ac.holding || ac.blockedBy ? "hold" : "taxi";
    case "lineup": case "takeoff": return "takeoff";
    case "departure": return "climb";
    case "landing": return "landing";
    default: return "approach";
  }
}
export function PhaseSign({ sign }: { sign: PhaseSignId }) { return <span className="phase-sign" data-sign={sign} aria-hidden="true"><svg viewBox="0 0 16 16" fill="currentColor">{PHASES[sign]}</svg></span>; }

/** Explains every colour and sign, for the help page */
export function StripLegend() {
  return <section className="strip-legend"><h3>{T.signs.legend}</h3><p>{T.signs.legendNote}</p>
    <ol>{STRIP_STATES.map((state) => <li key={state}><StateBar states={[state]} /><span>{T.signs.state[state]}</span></li>)}</ol>
    <h3>{T.signs.phases}</h3><ul className="phase-list">{PHASE_SIGNS.map((sign) => <li key={sign}><PhaseSign sign={sign} /><span>{T.signs.phase[sign]}</span></li>)}</ul>
    <h3>{T.signs.kinds}</h3><ul>{AIRCRAFT_KINDS.map((kind) => <li key={kind}><span className="aircraft-sign"><KindDrawing kind={kind} /></span><span>{T.signs.kind[kind]}</span></li>)}</ul></section>;
}
