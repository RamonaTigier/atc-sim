import { useEffect, useState } from "react";
import { departurePreparationSec, departureWindowEstimates, permissionError, sightRules, runwayWarning } from "../sim/runway";
import { summarizePlan, type RunwayPlanEntry } from "../sim/planning";
import type { Aircraft } from "../sim/types";
import type { World } from "../sim/world";
import { fmtDuration } from "./experience";
import { T } from "../i18n";

const signedTime = (value: number) => `${value < 0 ? "−" : "+"}${fmtDuration(Math.abs(value))}`;
const deltaTone = (value: number | null) => value === null || Math.abs(value) < .5 ? "neutral" : value < 0 ? "less" : "more";

export function DepartureOpportunity({ ac, world }: { ac: Aircraft; world: World }) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => setExpanded(false), [ac.id]);
  const estimate = departureWindowEstimates(world, ac)[0];
  const permission = world.commandOptions(ac).find((option) => option.key === "takeoff");
  const blocked = permission?.disabledReason ?? (world.mode === "standard" && ac.controller !== "TWR" ? T.window.towerFirst : permissionError(world, ac));
  const warning = runwayWarning(world, ac);
  const margin = estimate?.marginSec;
  const tone = ac.takeoffPending ? "executing" : blocked ? "limited" : warning || margin !== undefined && margin < 30 ? "tight" : "open";
  return <div className={`departure-opportunity ${tone}`} data-margin={margin ?? "none"} data-blocked={!!blocked}>
    <div className="opportunity-heading"><b>{ac.takeoffPending ? T.window.cleared : estimate ? T.window.margin(signedTime(estimate.marginSec)) : T.window.noTraffic}</b><span>{estimate ? T.window.limitedBy(estimate.callsign) : T.window.watch}</span><button aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? T.window.collapse : T.window.expand}</button></div>
    <p className={`guidance ${blocked ? "blocked" : warning ? "warning" : ""}`}>{ac.takeoffPending ? T.window.clearedText : blocked ?? (warning ? T.window.riskText(warning) : estimate ? T.window.estimate(fmtDuration(estimate.arrivalInSec), fmtDuration(estimate.requiredSec)) : T.window.noEstimate(fmtDuration(departurePreparationSec(world, ac))))}</p>
    {expanded && <div className="opportunity-calculation">{estimate ? <><span>{T.window.arrivalIn} <b>{fmtDuration(estimate.arrivalInSec)}</b></span><span>{T.window.preparation} <b>−{fmtDuration(estimate.preparationSec)}</b></span><span>{T.window.release} <b>−{fmtDuration(estimate.releaseSec)}</b></span><span>{T.window.buffer(sightRules(world).spacingNm)} <b>−{fmtDuration(estimate.bufferSec)}</b></span><p>{T.window.note}</p></> : <p>{T.window.noteEmpty}</p>}</div>}
  </div>;
}

export function PlanComparison({ before, after, time, onApply, onCancel }: { before: RunwayPlanEntry[]; after: RunwayPlanEntry[]; time: number; onApply: () => void; onCancel: () => void }) {
  const original = summarizePlan(before), preview = summarizePlan(after);
  const comparable = original.totalDelaySec !== null && preview.totalDelaySec !== null && original.lastClearAt !== null && preview.lastClearAt !== null;
  const delayDelta = comparable ? preview.totalDelaySec! - original.totalDelaySec! : null;
  const clearDelta = comparable ? preview.lastClearAt! - original.lastClearAt! : null;
  const changes = after.map((entry) => ({ entry, old: before.find((old) => old.aircraftId === entry.aircraftId)! }));
  const faster = changes.filter(({ entry, old }) => entry.useAt !== null && old.useAt !== null && entry.useAt < old.useAt - .5).length;
  const slower = changes.filter(({ entry, old }) => entry.useAt !== null && old.useAt !== null && entry.useAt > old.useAt + .5).length;
  return <div className="plan-comparison" data-comparable={comparable} aria-label={T.compare.aria}>
    <div className="comparison-heading"><b>{T.compare.title}</b><button onClick={onCancel}>{T.compare.collapse}</button></div>
    <div className="comparison-order"><span>{T.compare.current(before.map((entry) => entry.callsign).join(" → "))}</span><strong>{T.compare.preview(after.map((entry) => entry.callsign).join(" → "))}</strong></div>
    <div className="comparison-metrics"><div><span>{T.compare.totalDelay}</span><b className={deltaTone(delayDelta)}>{delayDelta === null ? T.compare.notComparable : Math.abs(delayDelta) < .5 ? T.compare.same : `${signedTime(delayDelta)}`}</b><small>{original.totalDelaySec === null ? T.common.undecided : fmtDuration(original.totalDelaySec)} → {preview.totalDelaySec === null ? T.common.undecided : fmtDuration(preview.totalDelaySec)}</small></div><div><span>{T.compare.lastClear}</span><b className={deltaTone(clearDelta)}>{clearDelta === null ? T.compare.notComparable : Math.abs(clearDelta) < .5 ? T.compare.same : `${signedTime(clearDelta)}`}</b><small>{original.lastClearAt === null ? T.common.undecided : `+${fmtDuration(original.lastClearAt - time)}`} → {preview.lastClearAt === null ? T.common.undecided : `+${fmtDuration(preview.lastClearAt - time)}`}</small></div></div>
    {comparable ? <><p className="comparison-effect">{T.compare.effect(faster, slower)}</p><div className="comparison-flights">{changes.map(({ entry, old }) => <div key={entry.aircraftId}><b>{entry.callsign}</b><span>{entry.kind === "arr" ? T.common.landing : T.common.takeoff} +{fmtDuration(old.useAt! - time)} → +{fmtDuration(entry.useAt! - time)}</span><em className={deltaTone(entry.useAt! - old.useAt!)}>{Math.abs(entry.useAt! - old.useAt!) < .5 ? "—" : signedTime(entry.useAt! - old.useAt!)}</em></div>)}</div></> : <p className="comparison-uncertain">{original.waitReason ? T.compare.currentReason(original.waitReason) : ""}{preview.waitReason ? T.compare.previewReason(preview.waitReason) : ""}{T.compare.resolveFirst(`${original.known}/${original.total}`, `${preview.known}/${preview.total}`)}</p>}
    <div className="comparison-footer"><span>{T.compare.footer}</span><button className="comparison-apply" onClick={onApply}>{T.compare.apply}</button></div>
  </div>;
}
