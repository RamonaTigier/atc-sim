import { useEffect, useRef, useState } from "react";
import { T } from "../i18n";
import { codeLabel, keyLabel } from "./key-text";
import { ACTIONS, ACTION_GROUPS, KEY_ROWS, LAYOUTS, bindKey, bindings, chooseLayout, codeOf, isDefault, isUsable, layout, resetKeys, type ActionGroup, type KeyAction } from "./keys";

const GROUPS = Object.keys(ACTION_GROUPS) as ActionGroup[];
const groupOf = (action: KeyAction) => GROUPS.find((group) => (ACTION_GROUPS[group] as readonly KeyAction[]).includes(action))!;

/** Shows and changes the shortcuts. `onChanged` lets the rest of the game update its labels. */
export function KeyboardScreen({ onBack, onChanged }: { onBack: () => void; onChanged: () => void }) {
  const [waiting, setWaiting] = useState<KeyAction | null>(null), [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null), [, redraw] = useState(0);
  const waitingRef = useRef(waiting); waitingRef.current = waiting;
  const changed = () => { redraw((value) => value + 1); onChanged(); };
  useEffect(() => {
    // Runs before every other key handler of the game.
    const onKey = (event: KeyboardEvent) => {
      const action = waitingRef.current;
      if (!action) { if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); onBack(); } return; }
      event.preventDefault(); event.stopImmediatePropagation(); if (event.repeat) return;
      if (event.key === "Escape") { setWaiting(null); setNote(null); return; }
      if (["Shift", "Control", "Alt", "AltGraph", "Meta"].includes(event.key)) return;
      const code = codeOf(event);
      if (event.ctrlKey || event.altKey || event.metaKey) { setNote({ text: T.keyboard.noCombination, bad: true }); return; }
      if (/^F\d+$/.test(code)) { setNote({ text: T.keyboard.noFKeys, bad: true }); return; }
      if (!isUsable(code)) { setNote({ text: T.keyboard.notUsable, bad: true }); return; }
      const swapped = bindKey(action, code); setWaiting(null); changed();
      setNote({ text: swapped ? T.keyboard.swapped(T.keyboard.action[action], keyLabel(action), T.keyboard.action[swapped], keyLabel(swapped)) : T.keyboard.set(T.keyboard.action[action], keyLabel(action)) });
    };
    window.addEventListener("keydown", onKey, true); return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  const start = (action: KeyAction) => { setNote(null); setWaiting((value) => value === action ? null : action); };
  const used = new Map(ACTIONS.map((action) => [bindings()[action], action]));
  const cap = (code: string, className = "") => {
    const action = used.get(code);
    return <span key={code} data-code={code} className={`cap ${className} ${action ? `used group-${groupOf(action)}` : ""} ${action && action === waiting ? "waiting" : ""}`} title={action && T.keyboard.action[action]} onClick={action && (() => start(action))}><b>{codeLabel(code)}</b>{action && <small>{T.keyboard.short[action]}</small>}</span>;
  };
  return <div className="modal options-modal keyboard-modal" role="dialog" aria-modal="true" aria-labelledby="keyboard-title">
    <div className="options-head"><h2 id="keyboard-title">{T.keyboard.title}</h2><button className="primary" onClick={onBack}>{T.keyboard.back}</button></div>
    <div className="keyboard-top"><div className="choice layout-picker" role="group" aria-label={T.keyboard.layout}>{LAYOUTS.map((id) => <button key={id} className={id === layout() ? "on" : ""} aria-pressed={id === layout()} onClick={() => { chooseLayout(id); setNote(null); changed(); }}>{id.toUpperCase()}</button>)}</div><p>{T.keyboard.layoutInfo}</p></div>
    <div className={`keyboard-picture ${layout()}`} aria-hidden="true">{KEY_ROWS.map((row, i) => <div key={i} className={`key-row row-${i}`}>{i === 1 && cap("Tab", "wide")}{row.filter((code) => code !== "IntlBackslash" || layout() !== "qwerty").map((code) => cap(code))}</div>)}<div className="key-row row-4">{cap("Space", "space")}</div></div>
    <p className={`keyboard-note ${note?.bad ? "bad" : ""}`} role="status">{waiting && !note?.bad ? T.keyboard.press(T.keyboard.action[waiting]) : note?.text ?? T.keyboard.info}</p>
    <div className="keyboard-list">{GROUPS.map((group) => <section key={group} className={`group-${group}`}><h3>{T.keyboard.group[group]}</h3>
      {ACTION_GROUPS[group].map((action) => <button key={action} data-action={action} className={action === waiting ? "waiting" : ""} aria-pressed={action === waiting} onClick={() => start(action)}><span>{T.keyboard.action[action]}</span><kbd>{action === waiting ? "…" : keyLabel(action)}</kbd></button>)}
      {group === "other" && <div className="fixed-key"><span>{T.keyboard.escape}</span><kbd>Esc</kbd></div>}</section>)}</div>
    <div className="keyboard-foot"><p>{T.keyboard.fixed}</p><button disabled={isDefault()} onClick={() => { resetKeys(); setWaiting(null); setNote({ text: T.keyboard.resetDone }); changed(); }}>{T.keyboard.reset}</button></div>
  </div>;
}
