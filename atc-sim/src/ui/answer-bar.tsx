import { T } from "../i18n";
import { answerShare, answerTone, type AnswerTime } from "../sim/answer-time";
import { fmtDuration } from "./experience";

/** Under each strip: how much time is left to answer. It shrinks towards the left; the colour only repeats what the length says. */
export function AnswerBar({ time }: { time: AnswerTime | null }) {
  if (!time) return <span className="answer-bar" aria-hidden="true" />;
  const share = answerShare(time), text = time.leftSec > 0 ? T.strip.answerIn(fmtDuration(time.leftSec)) : T.strip.answerOver;
  return <span className={`answer-bar ${answerTone(time)} ${time.leftSec > 0 ? "" : "over"}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} aria-label={text} title={text}><i style={{ width: `${share * 100}%` }} /></span>;
}
