import { useEffect, useRef, useState } from "react";
import { R, T, language, radioHome, radioLanguage } from "../i18n";
import { VOLUMES, type RadioAudio, type SoundSettings } from "./audio";
import { XRAY_SOUNDS, spokenText, type XraySound } from "./speech";
import { HELP_PAGES, SYSTEMS, fewVoices, systemOf, type System } from "./voice-help";
import { shortName, type VoiceInfo } from "./voices";

interface Props { settings: SoundSettings; audio: RadioAudio; onChange: (settings: SoundSettings) => void }

/** Browsers load their voices late, so the lists refresh once they arrive. */
function useVoices(audio: RadioAudio) {
  const [, refresh] = useState(0);
  useEffect(() => audio.onVoicesChanged(() => refresh((value) => value + 1)), [audio]);
  return audio.voices();
}
const sample = (audio: RadioAudio, text = `AUR102, ${R.radio.land("27")}`) => audio.sample({ id: 0, callsign: "AUR102", speaker: "controller", report: true, urgent: false, text: spokenText(text), seconds: null });

/** "Katja", "Katja (online)" or "Ingrid · Österreich" */
function voiceLabel(voice: VoiceInfo): string {
  const region = voice.lang.split(/[-_]/)[1]?.toUpperCase(), home = radioHome();
  let place = ""; try { if (region && region !== home) place = ` · ${new Intl.DisplayNames(language(), { type: "region" }).of(region)}`; } catch { /* Unknown region codes are left out. */ }
  return `${shortName(voice)}${place}${voice.localService ? "" : ` (${T.voice.online})`}`;
}

/** Volumes and the choice about online voices, for the top bar and the options screen */
export function Volumes({ settings, audio, onChange, hint = true }: Props & { hint?: boolean }) {
  const voices = useVoices(audio);
  return <div className="volumes">
    {VOLUMES.map((id) => <label key={id}><span>{T.sound[id]}</span><input type="range" min="0" max="100" step="5" value={Math.round(settings[id] * 100)} disabled={!settings.enabled} data-volume={id}
      onChange={(event) => onChange({ ...settings, [id]: Number(event.target.value) / 100 })} onPointerUp={(event) => event.currentTarget.blur()} /><b>{Math.round(settings[id] * 100)}</b></label>)}
    {(!settings.online || voices.some((voice) => !voice.localService)) && <label className="sound-online"><input type="checkbox" checked={settings.online} onChange={(event) => { onChange({ ...settings, online: event.target.checked }); event.currentTarget.blur(); }} /><span>{T.voice.useOnline}<small>{T.voice.onlineNote}</small></span></label>}
    {hint && !voices.length && <p>{T.sound.noVoice}</p>}
  </div>;
}

/** Two eighth notes joined by a beam, for the volumes and voices */
const Notes = () => <svg className="notes" viewBox="0 0 16 16" aria-hidden="true"><path d="M5.6 3.6 13.4 2v2.9L5.6 6.5z" /><path d="M5.6 4v8M13.4 3v7.6" /><ellipse cx="3.9" cy="12.3" rx="2.1" ry="1.6" transform="rotate(-18 3.9 12.3)" /><ellipse cx="11.7" cy="10.9" rx="2.1" ry="1.6" transform="rotate(-18 11.7 10.9)" /></svg>;

/** On/off button with a panel for volumes in the top bar */
export function SoundControl({ settings, audio, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    // Capture phase: Escape closes the panel and must not also deselect the flight.
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); } };
    window.addEventListener("pointerdown", outside); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", key, true); };
  }, [open]);
  return <div className="sound-control" ref={root}>
    <button className={`ghost sound-button ${settings.enabled ? "on" : ""}`} aria-pressed={settings.enabled} onClick={() => onChange({ ...settings, enabled: !settings.enabled })}>{T.top.sound(settings.enabled)}</button>
    <button className={`ghost sound-more ${open ? "on" : ""}`} aria-expanded={open} aria-label={T.sound.title} title={T.sound.title} onClick={() => setOpen((value) => !value)}><Notes /></button>
    {open && <div className="sound-panel" role="group" aria-label={T.sound.title}>
      <Volumes settings={settings} audio={audio} onChange={onChange} />
    </div>}
  </div>;
}

/** A hint if several crews would sound alike, and steps for every system behind a button */
function VoiceHelp({ count }: { count: number }) {
  const [open, setOpen] = useState(false), [system, setSystem] = useState<System>(() => systemOf(navigator.userAgent, navigator.maxTouchPoints)), few = fewVoices(count), help = T.voiceHelp;
  return <div className={`voice-help ${few ? "few" : ""}`}>
    {few && <p className="voice-few">{help.few(count, radioLanguage())}</p>}
    <button className="ghost" aria-expanded={open} onClick={() => setOpen((value) => !value)}>{open ? help.close : help.open}</button>
    {open && <div className="voice-guide">
      <div className="choice" role="group" aria-label={help.system}>{SYSTEMS.map((id) => <button key={id} data-system={id} className={id === system ? "on" : ""} aria-pressed={id === system} onClick={() => setSystem(id)}>{help.systems[id]}</button>)}</div>
      <ol>{help.steps[system](radioLanguage()).map((step) => <li key={step}>{step}</li>)}</ol>
      <p>{help.browser}</p>{system === "windows" && <p>{help.edge}</p>}
      <p><a href={HELP_PAGES[system]} target="_blank" rel="noreferrer">{help.page}</a></p>
    </div>}
  </div>;
}

/** The player's voice as controller, with a sample call. */
export function OwnVoice({ settings, audio, onChange }: Props) {
  const voices = useVoices(audio);
  if (!voices.length) return <><div className="own-voice"><p>{T.sound.noVoice}</p></div><VoiceHelp count={0} /></>;
  const own = audio.ownVoice(voices)!, silent = settings.master * settings.voice === 0;
  const choose = (uri: string) => { onChange({ ...settings, own: { ...settings.own, [radioLanguage()]: uri } }); if (!silent) sample(audio); };
  return <><div className="own-voice">
    <label htmlFor="own-voice">{T.voice.own}</label>
    <select id="own-voice" value={own.voiceURI} onChange={(event) => choose(event.target.value)}>{voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voiceLabel(voice)}</option>)}</select>
    <button className="ghost" disabled={silent} onClick={() => sample(audio)}>▶ {T.voice.sample}</button>
    <p>{T.voice.crews(voices.length - 1)}{!settings.enabled && ` ${T.voice.soundOff}`}</p>
    {radioLanguage() === "de" && <><label htmlFor="xray-sound">{T.voice.xray}</label>
      <select id="xray-sound" value={settings.xray} onChange={(event) => { onChange({ ...settings, xray: event.target.value as XraySound }); if (!silent) sample(audio, "D-EKXY"); }}>{XRAY_SOUNDS.map((sound) => <option key={sound}>{sound}</option>)}</select>
      <button className="ghost xray-sample" disabled={silent} onClick={() => sample(audio, "D-EKXY")}>▶ {T.voice.sample}</button><p>{T.voice.xrayNote}</p></>}
  </div><VoiceHelp count={voices.length} /></>;
}
