import { circuitOutline } from "../sim/circuit";
import { useEffect, useMemo, useState } from "react";
import { fmtAlt, fmtSpd } from "../format";
import { isAirborne } from "../sim/aircraft";
import { predictConflicts } from "../sim/awareness";
import { taxiRoute, groundEdgePoints } from "../sim/ground";
import type { AirportDef, Aircraft, Command, SimState } from "../sim/types";
import type { World } from "../sim/world";
import { T } from "../i18n";

interface MapProps { world: World; snap: SimState; onPick: (id: string) => void }

type Spot = { x: number; y: number };
/** Fits a field into the drawing. A runway far from east-west is turned level, so that the long side has room; an arrow then shows north. */
export function groundFrame({ scenery, runways, stands }: AirportDef): { turn: number; px: (p: Spot) => number; py: (p: Spot) => number } {
  if (!scenery) return { turn: 0, px: (p) => 160 + p.x * .118, py: (p) => 122 - p.y * .16 };
  const { threshold: from, end: to } = runways[0]!; let turn = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI; if (turn > 90) turn -= 180; if (turn < -90) turn += 180;
  if (Math.abs(turn) < 25) turn = 0;
  const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), level = (p: Spot): Spot => ({ x: p.x * c + p.y * s, y: p.y * c - p.x * s });
  const field = [from, to, ...stands.map((stand) => stand.pos), ...scenery.taxiways.flat(), ...scenery.aprons.flat()].map(level), xs = field.map((p) => p.x), ys = field.map((p) => p.y);
  const left = Math.min(...xs), right = Math.max(...xs), low = Math.min(...ys), high = Math.max(...ys);
  // The field is long and narrow, so its depth is stretched a little.
  const across = 284 / (right - left), up = Math.min(112 / (high - low), across * 1.85);
  return { turn, px: (p) => 160 + (level(p).x - (left + right) / 2) * across, py: (p) => 76 - (level(p).y - (low + high) / 2) * up };
}

function GroundDrawing({ world, snap, onPick, draft, onNode }: MapProps & { draft?: string[]; onNode?: (id: string) => void }) {
  const selected = snap.aircraft.find((a) => a.id === snap.selectedId);
  const { scenery, runways } = world.idx.def, { runway } = world.idx;
  const { turn, px, py } = useMemo(() => groundFrame(world.idx.def), [world]);
  const shape = (points: { x: number; y: number }[]) => `M${points.map((p) => `${px(p)} ${py(p)}`).join("L")}`;
  const back = (runway.displacedM ?? 0) / runway.lengthM, pavement = [{ x: runway.threshold.x + (runway.threshold.x - runway.end.x) * back, y: runway.threshold.y + (runway.threshold.y - runway.end.y) * back }, runway.end];
  const preview = draft && selected ? taxiRoute(world, selected, { kind: "taxi", route: "main", via: draft }) : null;
  const route = preview ?? selected?.route;
  const closed = snap.operations.some((event) => event.kind === "inspection" && event.stage === "active");
  return <svg className="ground-svg" viewBox="0 0 320 150" aria-label={T.map.ground}>
    {turn !== 0 && <g className="map-north" transform={`translate(306,16) rotate(${turn})`}><title>{T.access.north}</title><path d="M0 -8L4 6L0 3L-4 6Z" /><text y="-9" textAnchor="middle" className="map-caption">N</text></g>}
    {scenery?.aprons.map((apron, i) => <path key={i} d={`${shape(apron)}Z`} className="map-apron" />)}{scenery?.buildings.map((building, i) => <path key={i} d={`${shape(building.outline)}Z`} className="map-building" />)}
    <path d={scenery ? shape(pavement) : "M18 122H302"} className={`map-runway ${closed ? "closed" : ""}`} />
    {closed && <g className="map-closure"><path d="M23 117l10 10m0-10l-10 10M287 117l10 10m0-10l-10 10" /><text x="160" y="140" textAnchor="middle">{T.map.inspection}</text></g>}
    {scenery ? runways.map((item) => <text key={item.id} x={px(item.threshold) + (px(item.threshold) < 160 ? -6 : 6)} y={py(item.threshold) - 7} textAnchor="middle" className={`map-caption ${item.id === runway.id ? "active" : ""}`}>{item.id}</text>) : <text x="300" y="137" textAnchor="end" className="map-caption">RWY 27</text>}
    {scenery ? scenery.taxiways.map((way, i) => <path key={i} d={shape(way)} className="map-taxi" />) : world.idx.def.edges.map((edge, i) => {
      return <path key={i} d={groundEdgePoints(world, edge.a, edge.b).map((point, n) => `${n ? "L" : "M"}${px(point)} ${py(point)}`).join(" ")} className="map-taxi" />;
    })}
    {!scenery && <><text x="20" y="93" className="map-caption">{T.map.arrivals}</text><text x="20" y="64" className="map-caption">{T.map.departures}</text></>}
    {world.idx.def.stands.map((stand) => <g key={stand.id}>{!scenery && <rect x={px(stand.pos)-5} y={py(stand.pos)-6} width="10" height="12" rx="2" className="map-stand" />}<text x={px(stand.pos)} y={scenery ? py(stand.pos)+7 : py(stand.pos)-10} textAnchor="middle" className={`map-caption ${scenery ? "tiny" : ""}`}>{stand.id}</text></g>)}
    {route && !isAirborne(selected!) && <polyline points={route.points.map((p) => `${px(p)},${py(p)}`).join(" ")} className="map-route" />}
    {!scenery && world.idx.exitsByDistance.map((exit) => { const p = world.idx.nodes.get(exit.node)!.pos; return <text key={exit.node} x={px(p)+4} y={py(p)-8} className="map-caption">{exit.name}</text>; })}
    {onNode && world.idx.def.nodes.filter((n) => !["stand", "lineup", "exit"].includes(n.kind)).map((node) => <g key={node.id} className={`map-node ${draft?.includes(node.id) ? "picked" : ""}`} role="button" tabIndex={0} aria-label={T.map.via(node.label ?? node.id)} onClick={() => onNode(node.id)} onKeyDown={(e) => { if (e.key === "Enter") onNode(node.id); }} transform={`translate(${px(node.pos)},${py(node.pos)})`}><circle r="5" /><title>{node.label ?? node.id}</title></g>)}
    {snap.aircraft.filter((a) => !isAirborne(a)).map((ac) => <g key={ac.id} className={`map-aircraft ${ac.id === snap.selectedId ? "selected" : ""}`} transform={`translate(${px(ac.pos)},${py(ac.pos)})`} role="button" tabIndex={0} aria-label={T.common.select(ac.callsign)} onClick={() => onPick(ac.id)} onKeyDown={(e) => { if (e.key === "Enter") onPick(ac.id); }}><circle r="7" fill="transparent" /><path d="M0 -4L3 3L0 1L-3 3Z" transform={`rotate(${ac.hdg + turn})`} /><title>{ac.callsign} · {ac.blockedBy ?? T.phase[ac.phase]}</title></g>)}
  </svg>;
}

export function GroundMap(props: MapProps & { onOpenRoute: () => void }) {
  return <div className="panel ground-panel"><div className="panel-title"><span>{T.map.title}</span><button className="map-expand" onClick={props.onOpenRoute}>{T.map.expand}</button></div><GroundDrawing {...props} /></div>;
}

export function RouteEditor(props: MapProps & { onClose: () => void; onCmd: (cmd: Command) => void }) {
  const selected = props.snap.aircraft.find((a) => a.id === props.snap.selectedId);
  const [draft, setDraft] = useState<string[]>([]);
  useEffect(() => { setDraft([]); }, [selected?.id]);
  const route = selected ? taxiRoute(props.world, selected, { kind: "taxi", route: "main", via: draft }) : null;
  const canIssue = selected?.phase === "taxi_ready" && !selected.pendingClearance && (selected.controller === "GND" || props.world.mode === "assisted");
  return <div className="overlay route-overlay"><div className="modal route-modal" role="dialog" aria-modal="true" aria-label={T.access.route}>
    <div className="editor-head"><div><b>{T.map.planner}</b><p>{selected ? `${selected.callsign} · ${selected.kind === "dep" ? T.map.toHolding(props.world.idx.nodes.get(props.world.idx.holdingNode)?.label ?? "") : T.map.toStand(selected.standId)}` : T.map.pick}</p></div><button onClick={props.onClose}>{T.common.close}</button></div>
    <GroundDrawing {...props} draft={draft} onNode={canIssue ? (id) => setDraft((items) => [...items, id]) : undefined} />
    <div className="route-tools"><button onClick={() => setDraft([])}>{T.map.recommended}</button><button onClick={() => setDraft((items) => items.slice(0, -1))}>{T.map.undo}</button></div>
    <p className="route-description">{canIssue ? T.map.canPlan : T.map.cannotPlan}</p>
    {draft.length > 0 && <div className="route-string">{T.map.path(draft.map((id) => props.world.idx.nodes.get(id)?.label ?? id).join(" → "))}</div>}
    <div className="editor-foot"><span>{route ? T.map.length(Math.round(route.total), Math.ceil(route.total / 5 / 60)) : T.map.noRoute}</span><button className="primary" disabled={!canIssue || !route} onClick={() => { props.onCmd({ kind: "taxi", route: "main", via: draft }); props.onClose(); }}>{T.map.confirm}</button></div>
  </div></div>;
}

export function Radar({ world, snap, onPick }: MapProps) {
  const [zoom, setZoom] = useState(1);
  const air = snap.aircraft.filter(isAirborne);
  const selected = snap.aircraft.find((a) => a.id === snap.selectedId);
  // Small aircraft join a few kilometres out, so the range is shorter there.
  const base = world.idx.def.scenery ? 108 : 270, ringNm = world.idx.def.scenery ? 4 : 10, scale = base / zoom;
  const px = (x: number) => 160 + x / scale;
  const py = (y: number) => 105 - y / scale;
  const predictions = useMemo(() => world.idx.radio.service === "info" ? [] : predictConflicts(air, world.windDirDeg, world.windKt), [snap, world]);
  const placed: { x: number; y: number }[] = [];
  const labels = new Map<string, { x: number; y: number }>();
  for (const ac of [...air].sort((a, b) => Number(b.id === snap.selectedId) - Number(a.id === snap.selectedId))) {
    const x = Math.max(8, Math.min(239, px(ac.pos.x) + (px(ac.pos.x) > 220 ? -79 : 9)));
    let y = py(ac.pos.y) - 13;
    for (const offset of [0, -24, 24, -48, 48]) {
      const candidate = Math.max(12, Math.min(185, py(ac.pos.y) - 13 + offset));
      if (!placed.some((p) => Math.abs(p.x - x) < 76 && Math.abs(p.y - candidate) < 22)) { y = candidate; break; }
    }
    placed.push({ x, y }); labels.set(ac.id, { x, y });
  }
  return <div className="panel radar"><div className="panel-title"><span>{T.map.radar} <small>{T.map.radarCount(air.length, ringNm / zoom)}</small></span><button className="map-expand" onClick={() => setZoom((z) => z === 1 ? 2 : 1)}>{zoom === 1 ? T.map.zoomIn : T.map.zoomOut}</button></div>
    <svg viewBox="0 0 320 210" aria-label={T.map.radarHelp}>
      {[1, 2].map((ring) => <circle key={ring} cx="160" cy="105" r={ringNm * 1852 / base * ring} className="radar-ring" />)}
      <path d="M0 105H320 M160 0V210" className="radar-axis" />{world.idx.radio.service === "info" && world.idx.runway.circuit && <polygon className="radar-circuit" points={circuitOutline(world.idx).map((p) => `${px(p.x)},${py(p.y)}`).join(" ")} />}<path d="M156 105H164" className="radar-runway" />
      {[...world.idx.fixes.values()].map((fix) => <g key={fix.name} className="radar-fix"><path d={`M${px(fix.pos.x)} ${py(fix.pos.y)-3}l3 6h-6z`} /><text x={px(fix.pos.x) + (px(fix.pos.x) > 270 ? -5 : 5)} y={py(fix.pos.y)+3} textAnchor={px(fix.pos.x) > 270 ? "end" : "start"}>{fix.name}</text></g>)}
      {selected?.route && isAirborne(selected) && <polyline className="radar-route" points={selected.route.points.map((p) => `${px(p.x)},${py(p.y)}`).join(" ")} />}
      {predictions.map((p) => { const a = air.find((a) => a.id === p.a)!, b = air.find((a) => a.id === p.b)!; return <path key={`${p.a}|${p.b}`} className="radar-prediction" d={`M${px(a.pos.x)} ${py(a.pos.y)}L${px(b.pos.x)} ${py(b.pos.y)}`} />; })}
      {air.filter((a) => px(a.pos.x) > 3 && px(a.pos.x) < 317 && py(a.pos.y) > 3 && py(a.pos.y) < 207).map((ac) => {
        const label = labels.get(ac.id)!;
        return <g key={ac.id} role="button" tabIndex={0} onClick={() => onPick(ac.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onPick(ac.id); } }} className={`radar-aircraft ${ac.id === snap.selectedId ? "selected" : ""} ${snap.conflicts.some((c) => c.split("|").includes(ac.id)) ? "conflict" : ""}`}><title>{T.common.select(ac.callsign)}</title>
          <path className="radar-leader" d={`M${px(ac.pos.x)} ${py(ac.pos.y)}L${label.x} ${label.y}`} />
          <g transform={`translate(${px(ac.pos.x)},${py(ac.pos.y)})`}><circle r="10" fill="transparent" stroke="none" />{snap.conflicts.some((c) => c.split("|").includes(ac.id)) ? <path className="radar-sign" d="M0 -10L10 0L0 10L-10 0Z" /> : ac.id === snap.selectedId && <path className="radar-sign" d="M-8 -5V-8H-5M5 -8H8V-5M8 5V8H5M-5 8H-8V5" />}<path d="M0 -5L3 4L0 2L-3 4Z" transform={`rotate(${ac.hdg})`} /></g>
          <text x={label.x} y={label.y}>{snap.conflicts.some((c) => c.split("|").includes(ac.id)) ? "⚠ " : ""}{ac.callsign}</text><text className="radar-alt" x={label.x} y={label.y+11}>{fmtAlt(ac.altM)} · {fmtSpd(ac.gs)}</text>
        </g>;
      })}
    </svg>
  </div>;
}

export function selectedAircraft(snap: SimState): Aircraft | null { return snap.aircraft.find((a) => a.id === snap.selectedId) ?? null; }
