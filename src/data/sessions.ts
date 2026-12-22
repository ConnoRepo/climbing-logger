import { weekOf, weekStart, type DateKey } from "@/lib/dates";

import { newId, now } from "./ids";
import { MEASURES } from "./measures";
import type { Prescription, Session, SessionKind, SetLog, WorkoutTemplate } from "./types";

/** Where a session is: on a day, or Unscheduled in a week (named by its Sunday). Never both. */
export type Place = { date: DateKey; week: null } | { date: null; week: DateKey };

export const onDay = (date: DateKey): Place => ({ date, week: null });
/** Unscheduled, in the week containing `date`. */
export const inWeekOf = (date: DateKey): Place => ({ date: null, week: weekStart(date) });

/**
 * Schedules a template on a day or in a week. The session is a full copy: editing the
 * template afterwards never changes it, so completed sessions are history.
 */
export function newSession(template: WorkoutTemplate, id: string, place: Place, position: number): Session {
  return makeSession({ ...template, templateId: template.id }, id, place, position);
}

/** The same workout to do again, with nothing logged. */
export function repeatSession(s: Session, place: Place, position: number): Session {
  return makeSession({ ...s, prescription: planToRepeat(s) }, newId(), place, position);
}

/** What a session's copies are planned as: its sets as they stand, so weights and reps changed there carry over. */
function planToRepeat(s: Session): Prescription {
  const kind = sessionKind(s);
  switch (kind) {
    case "sets":
      return { ...s.prescription, sets: s.sets.map(({ reps, seconds, weightLb }) => ({ reps, seconds, weightLb })) };
    // Their sets are only ever what was logged.
    case "board":
    case "stopwatch":
      return s.prescription;
    default:
      return kind satisfies never;
  }
}

function makeSession(
  { templateId, name, category, prescription }: Pick<Session, "templateId" | "name" | "category" | "prescription">,
  id: string,
  { date, week }: Place,
  position: number,
): Session {
  const ts = now();
  return {
    id,
    templateId,
    date,
    week,
    position,
    name,
    category,
    prescription,
    sets: makeSets(prescription),
    completedAt: null,
    runningSince: null,
    notes: "",
    createdAt: ts,
    updatedAt: ts,
  };
}

/** A logged set for each planned one, starting from the plan. */
function makeSets(p: Prescription): SetLog[] {
  return p.sets.map((values) => ({ id: newId(), ...values, done: false }));
}

/** The sessions on a day, or Unscheduled in a week, in their order. */
export function sessionsAt(sessions: Session[], { date, week }: Place) {
  return sessions.filter((s) => s.date === date && s.week === week).sort((a, b) => a.position - b.position);
}

/** Every session in the week starting on `sunday`: the ones waiting for a day, then the rest day by day. */
export function sessionsInWeek(sessions: Session[], sunday: DateKey) {
  return [inWeekOf(sunday), ...weekOf(sunday).map(onDay)].flatMap((place) => sessionsAt(sessions, place));
}

/**
 * A workout as it stands on its day: its sets as edited there (added, removed, reps
 * changed) over the prescription it was added with.
 */
export function planOf(s: Session): Prescription {
  return { ...s.prescription, sets: s.sets };
}

/** The kind of a session (see SessionKind). Screens branch on this rather than on measures. */
export function sessionKind(s: Session): SessionKind {
  return MEASURES[s.prescription.measure].kind;
}

export function isStopwatch(s: Session) {
  return sessionKind(s) === "stopwatch";
}

/** What a session of each kind logs: names its page on the pager dots, and in "Swipe back to check your …". */
export const KIND_LABEL: Record<SessionKind, string> = {
  sets: "sets",
  board: "climbs",
  stopwatch: "time",
};

/** Under way, so its Start button reads Continue. */
export function isStarted(s: Session) {
  const kind = sessionKind(s);
  switch (kind) {
    case "sets":
      return s.sets.some((set) => set.done) && !s.sets.every((set) => set.done);
    // These carry on from what's logged, even once they're finished.
    case "board":
      return s.sets.length > 0;
    case "stopwatch":
      return !!s.runningSince || !!stopwatchSet(s)?.seconds;
    default:
      return kind satisfies never;
  }
}

/** Nothing has been logged or written in it, so nothing is lost if it goes. */
export function isUntouched(s: Session) {
  return !s.completedAt && !s.notes && !isStarted(s) && !s.sets.some((set) => set.done);
}

/*
 * The stopwatch. A stopwatch session is one clock that counts up. The time already
 * counted is its one set's `seconds`; while the clock runs, `runningSince` adds the
 * time since it was started. Both come from the wall clock, so it keeps counting
 * while the app is suspended or closed.
 */

/** The session's one set, which holds its logged time. */
export function stopwatchSet(s: Session): SetLog | undefined {
  return s.sets[0];
}

/** Time on the clock at `nowMs`. */
export function elapsedMs(s: Session, nowMs: number) {
  const counted = (stopwatchSet(s)?.seconds ?? 0) * 1000;
  return s.runningSince ? counted + Math.max(0, nowMs - Date.parse(s.runningSince)) : counted;
}

/** Stops the clock: the running time is added to the set (in whole seconds). No-op when stopped. */
export function stopClock(s: Session, nowIso: string): Session {
  if (!s.runningSince) return s;
  const seconds = Math.round(elapsedMs(s, Date.parse(nowIso)) / 1000);
  return withSet(s, (set) => ({ ...set, seconds }), { runningSince: null });
}

/** Updates the session's one set (and, optionally, the session itself). */
export function withSet(s: Session, fn: (set: SetLog) => SetLog, patch: Partial<Session> = {}): Session {
  return { ...s, ...patch, sets: s.sets.map((set, i) => (i === 0 ? fn(set) : set)) };
}
