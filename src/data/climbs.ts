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

/** Every climb sent, at any angle, by its id. */
export function sentClimbIds(sessions: Session[]) {
  return new Set(sessions.flatMap(loggedClimbs).flatMap((set) => (set.done ? [set.climb.climbId] : [])));
}

export type ClimbStats = {
  sends: number;
  /** Goes on the wall, sends included. */
  tries: number;
  /** Sent first try, never having tried it before in any session. */
  flashes: number;
  points: number;
  /** Hardest grade sent. */
  maxGrade?: string;
  /** From the first climb logged to the last. */
  seconds: number;
  /** Sends at each grade, hardest first. */
  byGrade: { grade: string; sends: number }[];
};

/** A session's numbers. `sessions` is every session, to tell a flash from a repeat. */
export function climbStats(session: Session, sessions: Session[]): ClimbStats {
  const climbs = loggedClimbs(session);
  const sent = climbs.filter((set) => set.done);

  const firstLogged = new Map<string, string>();
  for (const { climb } of sessions.flatMap(loggedClimbs)) {
    const first = firstLogged.get(climbKey(climb));
    if (!first || climb.loggedAt < first) firstLogged.set(climbKey(climb), climb.loggedAt);
  }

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
    maxGrade: byGrade[0]?.grade,
    seconds: times.length ? Math.round((Math.max(...times) - Math.min(...times)) / 1000) : 0,
    byGrade,
  };
}
