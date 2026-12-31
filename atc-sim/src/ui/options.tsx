import { useEffect, useState, type ReactNode } from "react";
import type { Surroundings } from "../data/surroundings";
import { FINAL_BAYS, type FinalBay } from "../sim/strip-bays";
import type { AirportDef, SafetyMode } from "../sim/types";
import { LANGUAGES, T, language, type Language } from "../i18n";
import { AccessSettings } from "./accessibility";
import type { RadioAudio, SoundSettings } from "./audio";
import { DataSource } from "./experience";
import { KeyboardScreen } from "./keyboard";
import { isDefault, layout } from "./keys";
import { withKeys } from "./key-text";
import { SaveGame } from "./savegame";
import { OwnVoice, Volumes } from "./sound";
import { airportsWithSurroundings, deleteSurroundings, downloadSurroundings, isLoading, mayRetry, readAutoLoad, storedSurroundings, writeAutoLoad } from "./surroundings";

export const QUALITIES = ["low", "balanced", "high"] as const;
export type Quality = typeof QUALITIES[number];

interface Props {
  playing: boolean; onClose: () => void; onLanguage: (language: Language) => void;
  sound: SoundSettings; audio: RadioAudio; onSound: (settings: SoundSettings) => void;
  quality: Quality; onQuality: (quality: Quality) => void; safety: SafetyMode; onSafety: (mode: SafetyMode) => void; finalBay: FinalBay; onFinalBay: (bay: FinalBay) => void;
  /** The menu note leads straight to the saved game. */
  savegameFirst?: boolean; onBeforeDownload: () => void; onKeysChanged: () => void; onMapChanged: () => void; onResetLayout: () => void; onResetRecords: () => void;
}
const Choice = <V extends string>({ label, value, options, onPick, className = "" }: { label: string; value: V; options: readonly { id: V; label: string; lang?: string }[]; onPick: (value: V) => void; className?: string }) =>
  <div className={`choice ${className}`} role="group" aria-label={label}>{options.map((item) => <button key={item.id} lang={item.lang} className={item.id === value ? "on" : ""} aria-pressed={item.id === value} onClick={() => onPick(item.id)}>{item.label}</button>)}</div>;
const Section = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => <section className={`option option-${id}`}><h3>{title}</h3><div>{children}</div></section>;

/** One airport's map data: what is stored, and buttons to load, renew or delete it. */
function MapRow({ airport, onChanged }: { airport: AirportDef; onChanged: () => void }) {
  const [data, setData] = useState<Surroundings | null>(null), [state, setState] = useState<"idle" | "loading" | "failed">(() => mayRetry(airport.id) ? "idle" : "failed"), [, tick] = useState(0);
  const load = () => {
    let live = true; setState("loading");
    downloadSurroundings(airport.id).then((next) => { if (live) { setData(next); setState("idle"); onChanged(); } }, () => { if (live) setState("failed"); });
    return () => { live = false; };
  };
  // A download started by a shift may still be running.
  useEffect(() => { void storedSurroundings(airport.id).then(setData); return isLoading(airport.id) ? load() : undefined; }, [airport.id]);
  // Wakes the button up once the pause after a failure is over.
  useEffect(() => { if (state !== "failed") return; const timer = window.setInterval(() => tick((value) => value + 1), 5_000); return () => clearInterval(timer); }, [state]);
  const text = state === "loading" ? T.options.mapLoading : state === "failed" ? T.options.mapFailed : !data ? T.options.mapNone
    : T.options.mapStored(data.houses.length.toLocaleString(language()), `${(JSON.stringify(data).length / 1_048_576).toLocaleString(language(), { maximumFractionDigits: 1 })} MB`, new Date(data.mapDate ?? data.loadedAt).toLocaleDateString(language()));
  return <div className="map-row" data-map={airport.icao.toLowerCase()}><div><b>{airport.name} · {airport.icao}</b><span role="status">{text}</span></div>
    <button disabled={state === "loading" || !mayRetry(airport.id)} onClick={() => { load(); }}>{data ? T.options.refresh : T.options.load}</button>
    <button className="ghost" disabled={!data || state === "loading"} onClick={() => { void deleteSurroundings(airport.id).then(() => { setData(null); setState("idle"); onChanged(); }); }}>{T.options.delete}</button></div>;
}

/** Opened from the main menu and from a running shift, which is paused meanwhile. */
export function Options(props: Props) {
  const [auto, setAuto] = useState(readAutoLoad), [layoutDone, setLayoutDone] = useState(false), [records, setRecords] = useState<"idle" | "sure" | "done">("idle"), [keyboard, setKeyboard] = useState(false);
  useEffect(() => { if (props.savegameFirst) document.querySelector(".option-savegame")?.scrollIntoView({ block: "center" }); }, []);
  const airports = airportsWithSurroundings(), onOff = [{ id: "on", label: T.options.on }, { id: "off", label: T.options.off }] as const;
  if (keyboard) return <div className="overlay options-overlay"><KeyboardScreen onBack={() => setKeyboard(false)} onChanged={props.onKeysChanged} /></div>;
  return <div className="overlay options-overlay"><div className="modal options-modal" role="dialog" aria-modal="true" aria-labelledby="options-title">
    <div className="options-head"><h2 id="options-title">{T.options.title}</h2>{props.playing && <span>{T.options.paused}</span>}<button className="primary" onClick={props.onClose}>{T.options.done}</button></div>
    <Section id="language" title={T.language.label}><Choice className="language-picker" label={T.language.label} value={language()} options={LANGUAGES.map((item) => ({ ...item, lang: item.id }))} onPick={props.onLanguage} /></Section>
    <Section id="access" title={T.access.title}><AccessSettings /></Section>
    <Section id="sound" title={T.options.sound}><Choice className="sound-switch" label={T.options.sound} value={props.sound.enabled ? "on" : "off"} options={onOff} onPick={(value) => { if ((value === "on") !== props.sound.enabled) props.onSound({ ...props.sound, enabled: value === "on" }); }} />
      <Volumes hint={false} settings={props.sound} audio={props.audio} onChange={props.onSound} /><OwnVoice settings={props.sound} audio={props.audio} onChange={props.onSound} /></Section>
    <Section id="keyboard" title={T.keyboard.section}><div className="reset-row"><button className="open-keyboard" onClick={() => setKeyboard(true)}>{T.keyboard.open}</button></div><p>{T.keyboard.summary(layout().toUpperCase(), isDefault())}</p></Section>
    <Section id="graphics" title={T.options.graphics}><Choice label={T.options.graphics} value={props.quality} options={QUALITIES.map((id) => ({ id, label: T.options.quality[id] }))} onPick={props.onQuality} /><p>{T.options.qualityInfo[props.quality]}</p></Section>
    <Section id="safety" title={T.options.safety}><Choice label={T.options.safety} value={props.safety === "guarded" ? "on" : "off"} options={onOff} onPick={(value) => props.onSafety(value === "on" ? "guarded" : "consequence")} /><p>{T.options.safetyInfo}</p></Section>
    <Section id="strips" title={T.options.strips}><Choice label={T.options.finalBay} value={props.finalBay} options={FINAL_BAYS.map((id) => ({ id, label: T.board.bay[id] }))} onPick={props.onFinalBay} /><p>{withKeys(T.options.finalBayInfo)}</p></Section>
    <Section id="savegame" title={T.savegame.title}><SaveGame playing={props.playing} onBefore={props.onBeforeDownload} /></Section>
    <Section id="map" title={T.options.map}><p>{T.options.mapInfo}</p><label className="map-auto"><input type="checkbox" checked={auto} onChange={(event) => { setAuto(event.target.checked); writeAutoLoad(event.target.checked); }} />{T.options.mapAuto}</label>
      {airports.map((airport) => <MapRow key={airport.id} airport={airport} onChanged={props.onMapChanged} />)}<p className="map-credit"><DataSource airport={airports[0]!} full /></p></Section>
    <Section id="reset" title={T.options.reset}><div className="reset-row"><button onClick={() => { props.onResetLayout(); setLayoutDone(true); }}>{layoutDone ? T.options.resetLayoutDone : T.options.resetLayout}</button>
      <button className={records === "sure" ? "danger" : ""} disabled={records === "done"} onClick={() => { if (records === "sure") { props.onResetRecords(); setRecords("done"); } else setRecords("sure"); }}>{records === "done" ? T.options.resetRecordsDone : records === "sure" ? T.options.resetRecordsSure : T.options.resetRecords}</button></div></Section>
  </div></div>;
}
