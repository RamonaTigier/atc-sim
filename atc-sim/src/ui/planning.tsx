import { fmtClock, phaseLabel } from "../format";
import { isRunwayCandidate } from "../sim/planning";
import type { SimState } from "../sim/types";
import type { World } from "../sim/world";
import { useEffect, useState } from "react";
import { PlanComparison } from "./decisions";
import { T } from "../i18n";

export type PlanAction = "add" | "remove" | "up" | "down";
const waitTime = (seconds: number) => { const rounded = Math.ceil(Math.max(0, seconds)); return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`; };

export function RunwayPlan({ world, snap, onClose, onPick, onChange, onReorder }: {
  world: World; snap: SimState; onClose: () => void; onPick: (id: string) => void;
  onChange: (id: string, action: PlanAction) => void; onReorder: (id: string, targetId: string) => void;
}) {
  const plan = snap.runwayPlan;
  const [previewId, setPreviewId] = useState<string | null>(null);
  const planKey = plan.map((entry) => `${entry.aircraftId}:${entry.committed}`).join("|");
  useEffect(() => setPreviewId(null), [world, planKey]);
  const preview = previewId ? world.runwayPlan.previewMove(world, previewId, -1) : null;
  const candidates = snap.aircraft.filter((ac) => isRunwayCandidate(ac) && !plan.some((item) => item.aircraftId === ac.id));
  const horizon = Math.max(600, Math.min(1800, Math.ceil(Math.max(0, ...plan.map((entry) => (entry.clearAt ?? snap.time) - snap.time)) / 60) * 60));
  const totalDelay = plan.reduce((sum, entry) => sum + (entry.delaySec ?? 0), 0);
  const pct = (time: number) => Math.max(0, Math.min(100, (time - snap.time) / horizon * 100));
  return <div className="overlay plan-overlay"><div className={`modal plan-modal ${preview?.ok ? "has-preview" : ""}`} role="dialog" aria-modal="true" aria-label={T.planUi.dialog}>
    <div className="editor-head"><div><b>{T.planUi.title}</b><p>{T.planUi.intro}</p></div><button onClick={onClose}>{T.common.close}</button></div>
    <div className="plan-summary"><span>RWY {world.idx.runway.id} · {T.planUi.count(plan.length)}</span><span>{T.planUi.totalDelay} <b>{waitTime(totalDelay)}{plan.some((entry) => entry.delaySec === null) ? T.planUi.plusUndecided : ""}</b></span><span>{T.planUi.unit}</span></div>
    {previewId && preview && (preview.ok ? <PlanComparison before={plan} after={preview.entries} time={snap.time} onCancel={() => setPreviewId(null)} onApply={() => { setPreviewId(null); onChange(previewId, "up"); }} /> : <p className="comparison-uncertain">{preview.reason}<button onClick={() => setPreviewId(null)}>{T.planUi.closePreview}</button></p>)}
    <div className="plan-ruler"><span>{T.planUi.now(fmtClock(snap.clockMin))}</span><span>+{Math.round(horizon / 120)}′</span><span>+{Math.round(horizon / 60)}′</span></div>
    <div className="plan-rows">{plan.length === 0 && <div className="plan-empty"><b>{T.planUi.emptyTitle}</b><p>{T.planUi.emptyText}</p></div>}
      {plan.map((entry, i) => {
        const ac = snap.aircraft.find((aircraft) => aircraft.id === entry.aircraftId)!;
        return <div key={entry.aircraftId} className={`plan-row ${entry.kind} ${entry.committed ? "locked" : ""} ${snap.selectedId === entry.aircraftId ? "selected" : ""}`} draggable={!entry.committed}
          onDragStart={(event) => { event.dataTransfer.setData("text/plain", entry.aircraftId); event.dataTransfer.effectAllowed = "move"; }}
          onDragOver={(event) => { if (!entry.committed) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; } }}
          onDrop={(event) => { event.preventDefault(); const id = event.dataTransfer.getData("text/plain"); if (id) onReorder(id, entry.aircraftId); }}>
          <div className="plan-flight"><span className="plan-number">{entry.position}</span><button className="plan-callsign" onClick={() => onPick(entry.aircraftId)}>{entry.callsign}<small>{entry.kind === "arr" ? T.common.arrival : T.common.departure} · {ac.typeId}</small></button><span className="plan-lock">{entry.committed ? T.planUi.locked : T.planUi.movable}</span></div>
          <div className="plan-times"><span>{T.planUi.expected(entry.kind === "arr")} <b>{entry.useAt === null ? T.common.undecided : `+${waitTime(entry.useAt - snap.time)}`}</b></span><span>{T.planUi.delay} <b className={entry.delaySec ? "delay" : ""}>{entry.delaySec === null ? T.common.undecided : waitTime(entry.delaySec)}</b></span></div>
          <div className="plan-track" aria-label={T.planUi.track}>{entry.useAt !== null && entry.occupyAt !== null && entry.clearAt !== null && <span style={{ left: `${pct(entry.occupyAt)}%`, width: `${Math.max(.8, pct(entry.clearAt) - pct(entry.occupyAt))}%` }} title={T.planUi.trackTitle(entry.kind === "arr", waitTime(entry.useAt - snap.time), waitTime(entry.clearAt - snap.time))} />}</div>
          <div className="plan-reason">{entry.waitReason}</div><div className="plan-controls">{!entry.committed && i > 0 && !plan[i - 1]?.committed && <button className="plan-try" aria-label={T.planUi.compareAria(entry.callsign)} aria-expanded={previewId === entry.aircraftId} onClick={() => setPreviewId((current) => current === entry.aircraftId ? null : entry.aircraftId)}>{T.planUi.compare}</button>}<button aria-label={T.planUi.upAria(entry.callsign)} disabled={entry.committed || i === 0 || plan[i - 1]?.committed} onClick={() => onChange(entry.aircraftId, "up")}>↑</button><button aria-label={T.planUi.downAria(entry.callsign)} disabled={entry.committed || i === plan.length - 1 || plan[i + 1]?.committed} onClick={() => onChange(entry.aircraftId, "down")}>↓</button><button aria-label={T.planUi.removeAria(entry.callsign)} disabled={entry.committed} onClick={() => onChange(entry.aircraftId, "remove")}>{T.planUi.remove}</button></div>
        </div>;
      })}
    </div>
    <div className="plan-candidates"><div className="group-label">{T.planUi.candidates}</div>{candidates.length === 0 ? <div className="empty">{T.planUi.noCandidates}</div> : candidates.map((ac) => <div className="plan-candidate" key={ac.id}><button onClick={() => onPick(ac.id)}><b>{ac.callsign}</b><span>{ac.kind === "arr" ? T.common.arrival : T.common.departure} · {ac.typeId} · {phaseLabel(ac)}</span></button><button aria-label={T.planUi.addAria(ac.callsign)} onClick={() => onChange(ac.id, "add")}>{T.planUi.add}</button></div>)}</div>
    <p className="plan-note">{T.planUi.note}</p>
  </div></div>;
}
