import { useRef, useState } from "react";
import { GAME } from "../about";
import { T, language } from "../i18n";
import { MAX_FILE_BYTES, collect, decodeSave, downloadSave, replaceWith, summary, type Problem, type SaveContent } from "./savefile";

/** Survives the reload after loading a file, so the game can say that it worked. */
const LOADED = "final-vector.loaded-file";
export function justLoaded(): boolean { try { const loaded = sessionStorage.getItem(LOADED) !== null; sessionStorage.removeItem(LOADED); return loaded; } catch { return false; } }

/** Downloads the progress. `onBefore` lets a running shift store itself first. */
/** Yellow warning sign with what can happen to a game that only the browser keeps */
export function SaveRisk() {
  return <><svg className="save-warning" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 1.6 23 20.4H1Z" /><path d="M12 8v6M12 16.6v.9" /></svg><span><b>{T.savegame.hint}</b> {T.savegame.hintRisk}</span></>;
}

export function DownloadSave({ onBefore, className = "" }: { onBefore?: () => void; className?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return <button className={`download-save ${className}`} onClick={() => { onBefore?.(); setState(downloadSave() ? "done" : "failed"); }}>{state === "done" ? T.savegame.downloaded : state === "failed" ? T.savegame.downloadFailed : T.savegame.download}</button>;
}

/** Part of the options: what is stored, download, and loading a file after a question. */
export function SaveGame({ playing, onBefore }: { playing: boolean; onBefore: () => void }) {
  const input = useRef<HTMLInputElement>(null), [found, setFound] = useState<SaveContent | null>(null), [problem, setProblem] = useState<Problem | "storage" | null>(null);
  const here = () => { try { return summary(collect(localStorage, 0).data); } catch { return { shifts: 0, records: 0 }; } };
  async function check(file: File | undefined) {
    if (input.current) input.current.value = ""; if (!file) return; setFound(null); setProblem(null);
    if (file.size > MAX_FILE_BYTES) { setProblem("foreign"); return; }
    try { const result = decodeSave(await file.text()); if (result.ok) setFound(result.content); else setProblem(result.problem); } catch { setProblem("damaged"); }
  }
  function replace(content: SaveContent) {
    if (!replaceWith(localStorage, content)) { setFound(null); setProblem("storage"); return; }
    try { sessionStorage.setItem(LOADED, "1"); } catch { /* Only the message is lost. */ }
    // Every part of the game reads its data at the start.
    location.replace(location.pathname);
  }
  const own = here();
  return <div className="savegame"><p>{T.savegame.info}</p>
    <p className="savegame-here">{T.savegame.here(own.shifts, own.records)}</p>
    <div className="reset-row"><DownloadSave onBefore={onBefore} />{!playing && <button className="load-save" onClick={() => input.current?.click()}>{T.savegame.load}</button>}
      <input ref={input} type="file" accept=".fvsave" hidden aria-label={T.savegame.load} onChange={(event) => void check(event.target.files?.[0])} /></div>
    {playing && <p>{T.savegame.notWhilePlaying}</p>}
    {problem && <p className="savegame-problem" role="alert">{T.savegame.problem[problem]}</p>}
    {found && <div className="savegame-found" role="alertdialog" aria-label={T.savegame.replace}><b>{T.savegame.found(new Date(found.savedAt).toLocaleString(language(), { dateStyle: "medium", timeStyle: "short" }), found.game)}</b>
      <p>{T.savegame.content(summary(found.data).shifts, summary(found.data).records)}</p><p>{T.savegame.warning(own.shifts, own.records)}</p>{found.game !== GAME.version && summary(found.data).shifts > 0 && <p>{T.savegame.otherVersion}</p>}
      <div className="reset-row"><button className="danger replace-save" onClick={() => replace(found)}>{T.savegame.replace}</button><button className="ghost" onClick={() => setFound(null)}>{T.savegame.cancel}</button></div></div>}
  </div>;
}
