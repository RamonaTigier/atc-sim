import type { Aircraft } from "./types";

/** How long a request may stay open, and how much of that is left */
export interface AnswerTime { limitSec: number; leftSec: number }

/**
 * Airports with controllers: seconds until a request counts as unanswered, by the step the crew is waiting for.
 * Chosen for the game. Steps that are often held back on purpose have more time. Only time in which the step is
 * possible counts, so nobody loses points because the runway is occupied.
 */
export const REQUEST_LIMITS: Readonly<Record<string, number>> = {
  clearance: 180, "push-180": 240, "taxi-main": 120, "contact-gnd": 90, "contact-twr": 90, takeoff: 120, ils: 300, "contact-dep": 120,
};
/** A landing clearance is due before short final, not after a fixed time. */
export const LANDING_BY_M = 2_500;
const LANDING_LEAST_SEC = 60;
export function requestLimit(key: string, ac: Pick<Aircraft, "gs">, distanceM: number): number | undefined {
  return key === "land" ? Math.max(LANDING_LEAST_SEC, Math.round((distanceM - LANDING_BY_M) / Math.max(30, ac.gs))) : REQUEST_LIMITS[key];
}
export interface OpenRequest { key: string; limitSec: number; openSec: number; /** The step is possible right now */ active: boolean; missed: boolean }

/** Green down to half, yellow down to a quarter, red after that */
export type AnswerTone = "good" | "soon" | "urgent";
export const answerShare = ({ leftSec, limitSec }: AnswerTime): number => Math.min(1, Math.max(0, leftSec / limitSec));
export const answerTone = (time: AnswerTime): AnswerTone => { const share = answerShare(time); return share > .5 ? "good" : share > .25 ? "soon" : "urgent"; };
