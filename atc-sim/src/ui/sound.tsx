import { useEffect, useRef, useState } from "react";
import { T } from "../i18n";
import type { RadioAudio, SoundSettings } from "./audio";
import { spokenText } from "./speech";

const SLIDERS = ["master", "voice", "static", "cues"] as const;

/** On/off button with a panel for volumes. Used in the start menu and in the top bar. */
export function SoundControl({ settings, audio, onChange }: { settings: SoundSettings; audio: RadioAudio; onChange: (settings: SoundSettings) => void }) {
  const [open, setOpen] = useState(false);
  const [, refresh] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => audio.onVoicesChanged(() => refresh((value) => value + 1)), [audio]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    // Capture phase: Escape closes the panel and must not also deselect the flight.
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); } };
    window.addEventListener("pointerdown", outside); window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", key, true); };
  }, [open]);
  const voices = audio.voices().length;
  const test = () => audio.test({ id: 0, callsign: "AUR102", speaker: "controller", report: true, urgent: false, text: spokenText(`AUR102, ${T.radio.land("27")}`), seconds: null });
  return <div className="sound-control" ref={root}>
    <button className={`ghost sound-button ${settings.enabled ? "on" : ""}`} aria-pressed={settings.enabled} onClick={() => onChange({ ...settings, enabled: !settings.enabled })}>{T.top.sound(settings.enabled)}</button>
    <button className={`ghost sound-more ${open ? "on" : ""}`} aria-expanded={open} aria-label={T.sound.title} title={T.sound.title} onClick={() => setOpen((value) => !value)}>▾</button>
    {open && <div className="sound-panel" role="group" aria-label={T.sound.title}>
      {SLIDERS.map((id) => <label key={id}><span>{T.sound[id]}</span><input type="range" min="0" max="100" step="5" value={Math.round(settings[id] * 100)} disabled={!settings.enabled} data-volume={id}
        onChange={(event) => onChange({ ...settings, [id]: Number(event.target.value) / 100 })} onPointerUp={(event) => event.currentTarget.blur()} /><b>{Math.round(settings[id] * 100)}</b></label>)}
      <p>{voices ? T.sound.voices(voices) : T.sound.noVoice}</p>
      <button className="ghost" disabled={!settings.enabled || !voices || settings.master * settings.voice === 0} onClick={test}>{T.sound.test}</button>
    </div>}
  </div>;
}
