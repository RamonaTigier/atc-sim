import { GAME } from "../about";
import { CREDITS } from "../data/credits";
import { T } from "../i18n";

/** Only a build contains the license files. */
const BUILT = !!(import.meta as { env?: { PROD?: boolean } }).env?.PROD;
const Link = ({ href, children }: { href: string; children: string }) => <a className="data-source" href={href} target="_blank" rel="noreferrer">{children}</a>;

/** Who made the game, which services it asks, and under which licenses their work is used */
export function CreditsScreen({ onClose }: { onClose: () => void }) {
  const words = T.credits;
  return <div className="overlay options-overlay"><div className="modal options-modal credits-modal" role="dialog" aria-modal="true" aria-labelledby="credits-title">
    <div className="options-head"><h2 id="credits-title">{words.title}</h2><span>{GAME.name} v{GAME.version}</span><button className="primary" onClick={onClose}>{T.options.done}</button></div>
    {CREDITS.map((group) => <section key={group.id} className="option"><h3>{words.group[group.id]}</h3><ul className="credit-list">{group.items.map((item) => <li key={item.id}>
      <b>{item.url ? <Link href={item.url}>{item.name}</Link> : item.name}</b><em>{item.license ? <>{words.license} <Link href={item.license.url}>{item.license.name}</Link></> : words.terms[item.id as keyof typeof words.terms]}</em><p>{words.text[item.id]}</p></li>)}</ul></section>)}
    <p className="credits-note credits-invented">{words.invented}</p>
    <p className="credits-note">{words.note}{BUILT && <> {words.files} <Link href="LICENSE.txt">LICENSE.txt</Link>, <Link href="THIRD-PARTY-LICENSES.md">THIRD-PARTY-LICENSES.md</Link>, <Link href="CAVEAT-OFL.txt">CAVEAT-OFL.txt</Link></>}</p>
  </div></div>;
}
