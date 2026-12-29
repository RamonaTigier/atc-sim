import { useEffect, useRef, useState } from "react";
import { MOTIONS, TEXT_SCALES, THEMES, readAccess, writeAccess, type Access } from "../access";
import type { RadioLine } from "../sim/types";
import { T, radioLanguage } from "../i18n";

/** Several places show the same settings, so they listen to each other. */
const CHANGED = "final-vector-access";
export function useAccess(): [Access, (next: Partial<Access>) => void] {
  const [access, setAccess] = useState(readAccess);
  useEffect(() => { const update = (event: Event) => setAccess((event as CustomEvent<Access>).detail); addEventListener(CHANGED, update); return () => removeEventListener(CHANGED, update); }, []);
  return [access, (change) => { const next = { ...access, ...change }; writeAccess(next); dispatchEvent(new CustomEvent(CHANGED, { detail: next })); }];
}

export function AccessSettings() {
  const [access, change] = useAccess();
  const group = <V extends string | number>(id: string, label: string, value: V, options: readonly V[], name: (value: V) => string, pick: (value: V) => void) =>
    <div className="access-row" role="group" aria-labelledby={`access-${id}`}><span id={`access-${id}`}>{label}</span><div className="choice">{options.map((item) => <button key={item} data-access={`${id}-${item}`} className={item === value ? "on" : ""} aria-pressed={item === value} onClick={() => pick(item)}>{name(item)}</button>)}</div></div>;
  return <div className="access-settings">
    {group("theme", T.access.theme, access.theme, THEMES, (id) => T.access.themeName[id], (theme) => change({ theme }))}
    {group("text", T.access.text, access.text, TEXT_SCALES, (size) => `${size} %`, (text) => change({ text }))}
    {group("motion", T.access.motion, access.motion, MOTIONS, (id) => T.access.motionName[id], (motion) => change({ motion }))}
    <label className="access-check"><input type="checkbox" checked={access.announce} onChange={(event) => change({ announce: event.target.checked })} /><span>{T.access.announce}<small>{T.access.announceInfo}</small></span></label>
  </div>;
}

/** Quick access on every page. During a shift the button sits in the top bar. */
export function AccessButton({ docked = false }: { docked?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (!open) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); setOpen(false); } }; addEventListener("keydown", close, true); return () => removeEventListener("keydown", close, true); }, [open]);
  return <>
    <button className={`access-button ${docked ? "docked ghost" : ""}`} aria-haspopup="dialog" aria-expanded={open} title={T.access.title} aria-label={T.access.title} onClick={() => setOpen(!open)}><svg aria-hidden="true" viewBox="0 0 16 16" width="15" height="15"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M8 2a6 6 0 0 1 0 12Z" fill="currentColor" /></svg>{!docked && <span>{T.access.short}</span>}</button>
    {open && <div className={`access-panel ${docked ? "docked" : ""}`} role="dialog" aria-modal="false" aria-labelledby="access-title"><div className="access-head"><h2 id="access-title">{T.access.title}</h2><button onClick={() => setOpen(false)}>{T.options.done}</button></div><AccessSettings /></div>}
  </>;
}

const FOCUSABLE = "button:not(:disabled),[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]:not([tabindex='-1'])";
/** The page behind a dialog may have been built anew. Then the button that looks the same takes over. */
function returnTo(origin: HTMLElement | null): void {
  const target = origin?.isConnected ? origin : [...document.querySelectorAll<HTMLElement>(origin?.tagName ?? "x-none")].find((item) => item.className === origin!.className && item.textContent === origin!.textContent);
  target?.focus();
}
/** Moves the focus into a new dialog, keeps it there and gives it back afterwards. One place for all dialogs. */
export function DialogFocus() {
  useEffect(() => {
    const before = new Map<Element, HTMLElement | null>();
    const dialogs = () => [...document.querySelectorAll<HTMLElement>("[role=dialog]")];
    const check = () => {
      const open = dialogs();
      for (const [dialog, origin] of [...before]) if (!open.includes(dialog as HTMLElement)) { before.delete(dialog); if (!document.activeElement || document.activeElement === document.body) returnTo(origin); }
      for (const dialog of open) if (!before.has(dialog)) { before.set(dialog, last); if (!dialog.contains(document.activeElement)) { dialog.tabIndex = -1; dialog.focus({ preventScroll: true }); } }
    };
    // A click that opens a dialog may remove its button first, so the last focus is remembered all the time.
    let last: HTMLElement | null = null;
    const focused = (event: FocusEvent) => { if (event.target instanceof HTMLElement && !event.target.closest("[role=dialog]")) last = event.target; };
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const dialog = dialogs().filter((item) => item.getAttribute("aria-modal") === "true").at(-1); if (!dialog) return;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((item) => item.getClientRects().length), first = items[0], end = items.at(-1); if (!first || !end) return;
      const at = document.activeElement; if (event.shiftKey ? at === first || at === dialog || !dialog.contains(at) : at === end || !dialog.contains(at)) { event.preventDefault(); (event.shiftKey ? end : first).focus(); }
    };
    const observer = new MutationObserver(check); observer.observe(document.body, { childList: true, subtree: true }); check();
    addEventListener("focusin", focused); addEventListener("keydown", trap);
    return () => { observer.disconnect(); removeEventListener("focusin", focused); removeEventListener("keydown", trap); };
  }, []);
  return null;
}

/** New radio lines for a screen reader. Off by default, because the radio already speaks. */
export function RadioAnnouncer({ lines }: { lines: RadioLine[] }) {
  const [{ announce }] = useAccess(), line = lines.at(-1), first = useRef(line?.id);
  return <div className="visually-hidden" role="log" aria-live="polite">{announce && line && line.id !== first.current && <p key={line.id} lang={line.seat === "SYS" ? undefined : radioLanguage()}>{line.callsign !== "—" && `${line.callsign}, `}{line.text}</p>}</div>;
}
