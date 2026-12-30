import { GAME } from "../about";
import { T } from "../i18n";

const Out = ({ href, children }: { href: string; children: string }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;

/** Small drawings in the colours of the theme: a tower with its beam, two runways, a checklist with a magnifier */
const Tower = () => <svg viewBox="0 0 120 64" aria-hidden="true"><path className="soft" d="M66 17 120 2v26z" /><path className="soft" d="M0 60h120v4H0z" /><path className="line" d="M52 60V30M64 60V30M46 30h24l-3-12H49zM54 18v-6h8v6M58 12V5" /><path className="line thin" d="M58 30V18" /><circle className="dot" cx="66" cy="17" r="2.6" /></svg>;
const Runways = () => <svg viewBox="0 0 120 64" aria-hidden="true"><path className="soft" d="M8 58 40 8h12L30 58zM62 62 98 22l10 6-30 34z" /><path className="line thin dash" d="M20 56 45 10M72 60l30-34" /><path className="line" d="M74 14l12 3 9-9 4 1-5 11 9 3-1 3-10-1-3 9-3-1-1-9-11-5z" /></svg>;
const Checklist = () => <svg viewBox="0 0 120 64" aria-hidden="true"><path className="soft" d="M30 6h42v54H30z" /><path className="line" d="M30 6h42v54H30zM38 18l3 3 5-6M38 33l3 3 5-6M38 48l3 3 5-6" /><path className="line thin" d="M52 19h13M52 34h13M52 49h9" /><circle className="line" cx="84" cy="38" r="11" /><path className="line" d="M92 46l11 11" /></svg>;

/** Main menu: a look ahead, the news of this version and the known problems, in this order. */
export function News() {
  const { version, next, fresh, known } = T.news.content;
  return <aside className="news" aria-label={T.news.title}>
    <section className="news-card news-next"><Tower /><div><h2><span>{T.news.next}</span>{next.title}</h2><p>{next.text}</p><small>{T.news.plan}</small></div></section>
    <section className="news-card news-fresh"><Runways /><div><h2><span>{T.news.fresh} <b>v{version}</b></span>{fresh.title}</h2><ul>{fresh.points.map((point) => <li key={point}>{point}</li>)}</ul><small><Out href={`${GAME.repository}/blob/main/CHANGELOG.md`}>{T.news.changes}</Out></small></div></section>
    <section className="news-card news-known"><Checklist /><div><h2><span>{T.news.known}</span>{T.news.knownTitle(known.length)}</h2>{known.length > 0 && <ul>{known.map((point) => <li key={point}>{point}</li>)}</ul>}<small><Out href={`${GAME.repository}/issues/new`}>{T.news.report}</Out><Out href={`${GAME.repository}/issues`}>{T.news.issues}</Out></small></div></section>
  </aside>;
}
