import type { ReactNode } from "react";
import { fmtClock, phaseLabel } from "../format";
import { arrivalETA } from "../sim/awareness";
import type { Aircraft, SimState } from "../sim/types";
import type { World } from "../sim/world";
import { fmtDuration } from "./experience";
import { T } from "../i18n";

const LANDED = ["landing", "taxi_in", "taxi_ready", "parked"], UPCOMING = 4;
/** Arrivals, departures and messages in one place. With it on screen the picture stays free of them; `children` is the status that otherwise lies over it. */
export function TrafficMonitor({ world, snap, onPick, children }: { world: World; snap: SimState; onPick: (id: string) => void; children: ReactNode }) {
  const words = T.traffic, flights = snap.aircraft.filter((ac) => !ac.glider && !ac.visitor), eta = new Map(flights.map((ac) => [ac.id, arrivalETA(ac, world.idx)]));
  const arrivals = flights.filter((ac) => ac.kind === "arr" && !LANDED.includes(ac.phase)).sort((a, b) => (eta.get(a.id) ?? Infinity) - (eta.get(b.id) ?? Infinity)), departures = flights.filter((ac) => ac.kind === "dep" && ac.controller !== "DEP").sort((a, b) => a.scheduledMovementAt - b.scheduledMovementAt);
  const clock = (min: number) => fmtClock(world.level.startClockMin + Math.floor(min)), pending = world.pendingFlights();
  const line = (ac: Aircraft, time: string) => <button key={ac.id} className={`traffic-row ${ac.id === snap.selectedId ? "sel" : ""}`} onClick={() => onPick(ac.id)}><b>{ac.callsign}</b><span>{phaseLabel(ac)}</span><em>{time}</em></button>;
  const next = (kind: "arr" | "dep") => pending.filter((flight) => flight.kind === kind).slice(0, UPCOMING).map((flight) => <div key={flight.callsign} className="traffic-row later"><b>{flight.callsign}</b><span>{words.expected}</span><em>{clock(flight.atMin)}</em></div>);
  const list = (title: string, rows: ReactNode[]) => <section><h3>{title}</h3>{rows.length ? rows : <p>{words.none}</p>}</section>;
  return <div className="panel traffic"><div className="panel-title"><span>{words.title}</span><span>{words.count(arrivals.length, departures.length)}</span></div><div className="traffic-body">
    {children}
    {list(T.status.inbound, [...arrivals.map((ac) => { const sec = eta.get(ac.id); return line(ac, sec == null ? "" : fmtDuration(sec)); }), ...next("arr")])}
    {list(words.departures, [...departures.map((ac) => line(ac, clock(ac.scheduledMovementAt / 60))), ...next("dep")])}
  </div></div>;
}
