import { useState } from "react";
import { T } from "../i18n";
import { pprSlip } from "../sim/ppr-slip";
import type { ClockRange } from "../sim/types";
import type { World } from "../sim/world";

const KEY = "final-vector.ppr-note";
const readOpen = (): boolean => { try { const saved = localStorage.getItem(KEY); return saved ? saved === "open" : innerWidth > 760; } catch { return true; } };
const spans = (list: ClockRange[]): string => list.map(([from, to]) => `${from}–${to}`).join(", ");

/** A slip of paper over the picture: registered aircraft, what became of them, opening hours and bans */
export function PprNote({ world }: { world: World }) {
  const [open, setOpen] = useState(readOpen), slip = pprSlip(world), words = T.pprNote; if (!slip) return null;
  const toggle = () => { const next = !open; setOpen(next); try { localStorage.setItem(KEY, next ? "open" : "closed"); } catch { /* Only for the next visit */ } };
  const mark = slip.registered.some((entry) => entry.state === "refused") || slip.refused.length || slip.unpermitted.length;
  return <aside className={`ppr-note ${open ? "" : "folded"}`} aria-label={words.title}>
    <button className="ppr-title" aria-expanded={open} title={open ? words.fold : words.unfold} onClick={(event) => { toggle(); event.currentTarget.blur(); }}><b>{words.title}</b>{!open && !!mark && <i aria-hidden="true">!</i>}<span aria-hidden="true">{open ? "–" : "+"}</span></button>
    {open && <div className="ppr-body">
      {slip.registered.length ? <ul className="ppr-list">{slip.registered.map(({ callsign, state }) => <li key={callsign} className={state} data-callsign={callsign}>{state === "done" ? <s>{callsign}</s> : state === "refused" ? <mark>{callsign}</mark> : <span>{callsign}</span>}{state !== "open" && <small>{words[state]}</small>}</li>)}</ul> : <p>{words.nobody}</p>}
      {slip.refused.length > 0 && <ul className="ppr-list">{slip.refused.map((callsign) => <li key={callsign} className="refused" data-callsign={callsign}><mark>{callsign}</mark><small>{words.refused}</small></li>)}</ul>}
      <dl>{slip.hours && <><dt>{words.hours}</dt><dd>{spans([slip.hours.regular])}</dd>{slip.hours.ppr.length > 0 && <><dt>{words.registeredOnly}</dt><dd>{spans(slip.hours.ppr)}</dd></>}</>}
        {slip.circuits && <>{slip.circuits.banned.length > 0 && <><dt>{words.noCircuits}</dt><dd>{spans(slip.circuits.banned)}</dd></>}{slip.circuits.quietOnly.length > 0 && <><dt>{words.quietCircuits}</dt><dd>{spans(slip.circuits.quietOnly)}</dd></>}{slip.circuits.belowKg !== undefined && <><dt>{words.circuits}</dt><dd>{words.below(slip.circuits.belowKg)}</dd></>}</>}</dl>
      {slip.unpermitted.length > 0 && <p className="ppr-wrong"><b>{words.unpermitted}</b> {slip.unpermitted.join(", ")}</p>}
    </div>}
  </aside>;
}
