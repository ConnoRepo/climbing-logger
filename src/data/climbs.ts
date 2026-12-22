import { gradeNumber } from "./classics";
import type { ClimbLog, Session, SetLog } from "./types";

/** A logged climb: a board session's set, which always has its climb. */
export type LoggedClimb = SetLog & { climb: ClimbLog };

function isLoggedClimb(set: SetLog): set is LoggedClimb {
  return !!set.climb;
}

/** A session's climbs in the order they were logged. */
export function loggedClimbs(s: Session): LoggedClimb[] {
  return s.sets.filter(isLoggedClimb);
}

/** Adds up the V number of every send, repeats included: V4 + V5 is 9 points, and V0 is none. */
export function vPoints(sets: SetLog[]) {
  return sets.reduce((sum, set) => sum + (set.done && set.climb ? gradeNumber(set.climb.grade) : 0), 0);
}

/** One climb at one angle. Its mirror image is the same climb: you already know the moves. */
function climbKey(c: ClimbLog) {
  return `${c.climbId}@${c.angle}`;
}

/** The angles each climb has been sent at, by its id. */
export function sentAngles(sessions: Session[]) {
  const angles = new Map<string, Set<number>>();
  for (const { done, climb } of sessions.flatMap(loggedClimbs)) {
    if (done) angles.set(climb.climbId, (angles.get(climb.climbId) ?? new Set()).add(climb.angle));
  }
  return angles;
}

/** When each climb first appears among `climbs`, by its key. */
function firstTimes(climbs: LoggedClimb[]) {
  const first = new Map<string, string>();
  for (const { climb } of climbs) {
    const time = first.get(climbKey(climb));
    if (!time || climb.loggedAt < time) first.set(climbKey(climb), climb.loggedAt);
  }
  return first;
}

/** A longer gap than this since the last climb isn't a rest: the session was left and come back to. */
const LONGEST_REST_MS = 60 * 60 * 1000;

/** What the rest clock counts from: the last climb logged, sent or not, or else when the session was opened. */
export function restingSince(s: Session, openedMs: number) {
  const last = Math.max(...loggedClimbs(s).map((set) => Date.parse(set.climb.loggedAt)));
  return last > openedMs - LONGEST_REST_MS ? last : openedMs;
}

export type ClimbStats = {
  sends: number;
  /** Goes on the wall, sends included. */
  tries: number;
  /** Sent first try, never having tried it before in any session. */
  flashes: number;
  points: number;
  /** Sends of climbs never sent before at that angle, in any session, and the V-points from just those. */
  newSends: number;
  newPoints: number;
  /** Hardest grade sent. */
  maxGrade?: string;
  /** From the first climb logged to the last. */
  seconds: number;
  /** Sends at each grade, hardest first. */
  byGrade: { grade: string; sends: number }[];
};

/** A session's numbers. `sessions` is every session, to tell what's new from a repeat. */
export function climbStats(session: Session, sessions: Session[]): ClimbStats {
  const climbs = loggedClimbs(session);
  const sent = climbs.filter((set) => set.done);

  const all = sessions.flatMap(loggedClimbs);
  const firstLogged = firstTimes(all);
  const firstSent = firstTimes(all.filter((set) => set.done));
  const newSends = sent.filter(({ climb }) => firstSent.get(climbKey(climb)) === climb.loggedAt);

  const perGrade = new Map<string, number>();
  for (const { climb } of sent) perGrade.set(climb.grade, (perGrade.get(climb.grade) ?? 0) + 1);
  const byGrade = [...perGrade]
    .map(([grade, sends]) => ({ grade, sends }))
    .sort((a, b) => gradeNumber(b.grade) - gradeNumber(a.grade));

  const times = climbs.map((set) => Date.parse(set.climb.loggedAt));
  return {
    sends: sent.length,
    tries: climbs.reduce((sum, set) => sum + set.climb.tries, 0),
    flashes: sent.filter(({ climb }) => climb.tries === 1 && firstLogged.get(climbKey(climb)) === climb.loggedAt).length,
    points: vPoints(climbs),
    newSends: newSends.length,
    newPoints: vPoints(newSends),
    maxGrade: byGrade[0]?.grade,
    seconds: times.length ? Math.round((Math.max(...times) - Math.min(...times)) / 1000) : 0,
    byGrade,
  };
}
