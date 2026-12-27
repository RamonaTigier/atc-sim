import { useEffect, useState } from "react";
import { fmtClock } from "../format";
import { runwayWind } from "../sim/operations";
import type { OperationState, SafetyMode, SimState } from "../sim/types";
import type { World } from "../sim/world";
import { fmtDuration } from "./experience";
import { T } from "../i18n";

function hint(event: OperationState, time: number, safety: SafetyMode): string {
  if (event.stage === "completed") return event.kind === "inspection" ? T.ops.hintInspectionDone : T.ops.hintWeatherDone;
  if (event.stage === "active") return T.ops.hintActive(fmtDuration(event.endsAt! - time), event.kind === "inspection");
  if (event.stage === "pending") return T.ops.hintPending(safety === "guarded");
  return event.kind === "inspection" ? T.ops.hintInspection(fmtDuration(Math.max(0, event.plannedAt - time)), fmtDuration(event.durationSec)) : T.ops.hintWeather(fmtDuration(Math.max(0, event.plannedAt - time)), event.wind!.dirDeg, event.wind!.speedKt, event.wind!.gustKt ?? event.wind!.speedKt);
}

export function OperationBoard({ world, snap, onInspect, readOnly, focusToken }: { world: World; snap: SimState; onInspect: (id: string) => void; readOnly: boolean; focusToken: number }) {
  const [expanded, setExpanded] = useState(true);
  useEffect(() => { if (focusToken) setExpanded(true); }, [focusToken]);
  if (!snap.operations.length) return null;
  const active = snap.operations.filter((event) => event.stage !== "completed" && event.stage !== "scheduled");
  const upcoming = snap.operations.find((event) => event.stage === "scheduled");
  const visible = active.length ? active : upcoming ? [upcoming] : snap.operations.slice(-1);
  const components = runwayWind(snap.weather, world.idx.runway.hdg);
  return <section id="operation-board" className="operation-board" aria-label={T.ops.board}><button className="operation-heading" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}><span className={`dispatch-dot ${active.length ? "active" : ""}`} /><b>{T.ops.title}</b><span>{active.length ? T.ops.count(active.length) : upcoming ? T.ops.known : T.ops.allClear}</span><em>{expanded ? "−" : "+"}</em></button>
    {expanded && <div className="operation-body">{visible.map((event) => {
      const reason = world.operations.inspectionStartReason(world, event.id);
      return <div key={event.id} className={`operation-item kind-${event.kind} ${event.stage}`} data-operation={event.id}><div><b>{event.name}</b><span>{T.ops.stage[event.stage]}</span></div><p>{hint(event, snap.time, snap.safetyMode)}</p>
        {event.kind === "inspection" && (event.stage === "announced" || event.stage === "pending") && <><button className="inspection-start" disabled={readOnly || !!reason} title={reason} onClick={() => onInspect(event.id)}>{T.ops.startNow}</button>{reason && <small>{reason}</small>}</>}
        {event.kind === "weather" && event.stage === "active" && <small>{T.ops.gustLimits(T.common.decimal(components.crosswindKt))}</small>}
      </div>;
    })}<details className="operation-timeline"><summary>{T.ops.timeline(snap.operations.length)}</summary>{snap.operations.map((event) => <div key={event.id}><i className={event.stage} /><b>{fmtClock(world.level.startClockMin + (event.startedAt ?? event.plannedAt) / 60)}</b><span>{event.name}</span><em>{T.ops.stage[event.stage]}</em></div>)}</details></div>}
  </section>;
}

export function OperationReview({ world, snap }: { world: World; snap: SimState }) {
  if (!snap.operations.length) return null;
  return <div className="operation-review"><b>{T.ops.review}</b>{snap.operations.map((event) => {
    const early = event.kind === "inspection" && event.startedAt !== null ? event.plannedAt - event.startedAt : 0;
    return <div key={event.id}><span>{event.name}</span><em>{event.startedAt === null ? T.ops.notStarted : `${fmtClock(world.level.startClockMin + event.startedAt / 60)} → ${fmtClock(world.level.startClockMin + event.endsAt! / 60)}`}</em><strong>{early > 1 ? T.ops.early(fmtDuration(early)) : early < -1 ? T.ops.late(fmtDuration(-early)) : T.ops.stage[event.stage]}</strong></div>;
  })}<p>{T.ops.reviewNote}</p></div>;
}
