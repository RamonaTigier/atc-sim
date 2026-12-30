import { useEffect, useMemo, useRef, useState } from "react";
import { getAirport, type AirportId } from "../data/airports";
import { privateInfo } from "../data/private-airports";
import { countryName, regionName } from "../data/regions";
import { T, language } from "../i18n";
import { NO_FILTER, countriesOf, findAirports, regionsOf } from "./airport-search";

const byName = (name: (code: string) => string) => (a: string, b: string) => name(a).localeCompare(name(b), language());

/** Airports of the open sector with a search field and two filters. The chosen one stays chosen while the list changes. */
export function AirportPicker({ ids, selected, onPick }: { ids: readonly AirportId[]; selected: string; onPick: (id: AirportId) => void }) {
  const [filter, setFilter] = useState(NO_FILTER), list = useRef<HTMLDivElement>(null), words = T.airports;
  const airports = useMemo(() => ids.map((id) => getAirport(id)), [ids, ids.length]), found = useMemo(() => findAirports(airports, filter), [airports, filter]);
  const countries = countriesOf(airports).sort(byName(countryName)), regions = regionsOf(airports, filter.country).sort(byName(regionName)), filtered = !!(filter.text.trim() || filter.country);
  useEffect(() => { list.current?.querySelector(".on")?.scrollIntoView({ block: "nearest" }); }, []);
  return <section className="airport-choice" aria-label={T.main.airport}>
    <div className="airport-filter">
      <label className="airport-search"><span>{words.search}</span><input type="search" value={filter.text} placeholder={words.example} autoComplete="off" spellCheck={false} onChange={(event) => setFilter({ ...filter, text: event.target.value })}
        onKeyDown={(event) => { if (event.key === "Escape" && filter.text) { event.stopPropagation(); event.nativeEvent.stopImmediatePropagation(); setFilter({ ...filter, text: "" }); } else if (event.key === "Enter" && found[0] && filter.text.trim()) onPick(found[0].id as AirportId); }} /></label>
      <label><span>{words.country}</span><select id="airport-country" value={filter.country} onChange={(event) => setFilter({ ...filter, country: event.target.value, region: "" })}><option value="">{words.allCountries}</option>{countries.map((code) => <option key={code} value={code}>{countryName(code)}</option>)}</select></label>
      <label><span>{words.region}</span><select id="airport-region" value={filter.region} disabled={!regions.length} onChange={(event) => setFilter({ ...filter, region: event.target.value })}><option value="">{filter.country ? words.allRegions : words.countryFirst}</option>{regions.map((code) => <option key={code} value={code}>{regionName(code)}</option>)}</select></label>
    </div>
    <div className="airport-count"><span role="status">{words.count(found.length, airports.length)}</span>{filtered && <button className="ghost" onClick={() => setFilter(NO_FILTER)}>{words.reset}</button>}</div>
    <div className="airport-picker" role="group" aria-label={T.main.airport} ref={list}>
      {found.map(({ id, name, icao, country, region }) => <button key={id} data-airport={id} className={id === selected ? "on" : ""} aria-pressed={id === selected} onClick={() => onPick(id as AirportId)}><b>{name} <small>{icao}</small></b><span>{T.main.airportInfo[id] ?? privateInfo(id) ?? [region && regionName(region), country && countryName(country)].filter(Boolean).join(", ")}</span></button>)}
      {!found.length && <p className="airport-none">{words.none}</p>}
    </div>
  </section>;
}
