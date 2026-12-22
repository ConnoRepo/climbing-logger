import { newCycle, unplacedIn } from "@/data/cycles";
import { newId, now } from "@/data/ids";
import { mergeData } from "@/data/import";
import { MAX_SETS, MEASURES, updateSetAt } from "@/data/measures";
import {
  inWeekOf,
  isStopwatch,
  newSession,
  onDay,
  repeatSession,
  sessionsAt,
  sessionsInWeek,
  stopClock,
  withSet,
  type Place,
} from "@/data/sessions";
import { newPrescription, newTemplate } from "@/data/templates";
import type {
  AppData,
  Block,
  BoardSetup,
  Category,
  ClimbLog,
  Measure,
  Prescription,
  Session,
  SetLog,
  WorkoutTemplate,
} from "@/data/types";
import { toKey, type DateKey } from "@/lib/dates";
import { clamp } from "@/lib/math";

type Action =
  | { type: "hydrate"; data: AppData }
  /** Adds data from an exported file. Its rows keep their own `updatedAt`, which says whose is newer. */
  | { type: "data/import"; data: AppData }
  // Templates
  | { type: "template/create"; id: string; category: Category; measure: Measure; name: string }
  | { type: "template/rename"; id: string; name: string }
  | { type: "template/updatePrescription"; id: string; patch: Partial<Prescription> }
  | { type: "template/delete"; id: string }
  // Sessions
  | { type: "session/schedule"; id: string; templateId: string; place: Place }
  /** To a day (or Unscheduled in a week), at `index` among its other sessions; the end if omitted. */
  | { type: "session/move"; id: string; place: Place; index?: number }
  | { type: "session/delete"; id: string }
  | { type: "session/setDone"; id: string; done: boolean }
  | { type: "session/setNotes"; id: string; notes: string }
  | { type: "session/setRest"; id: string; restSeconds: number }
  | { type: "session/setBoard"; id: string; board: BoardSetup }
  // Stopwatch sessions
  | { type: "stopwatch/start" | "stopwatch/pause" | "stopwatch/finish"; id: string }
  // A session's sets
  | { type: "set/add"; sessionId: string }
  | { type: "set/removeLast"; sessionId: string }
  | { type: "set/update"; sessionId: string; setId: string; change: Partial<Omit<SetLog, "id">> }
  // A board session's climbs, each kept as a set
  | { type: "climb/log"; sessionId: string; sent: boolean; climb: Omit<ClimbLog, "loggedAt"> }
  | { type: "climb/update"; sessionId: string; setId: string; sent?: boolean; change?: Partial<Pick<ClimbLog, "tries" | "notes">> }
  | { type: "climb/delete"; sessionId: string; setId: string }
  // Journal
  | { type: "journal/set"; date: DateKey; text: string }
  // Cycles
  | { type: "cycle/create"; startDate: DateKey; blocks: Block[] }
  /** Its workouts still waiting for a day go with it; any on a day or with something logged stay. */
  | { type: "cycle/delete"; id: string }
  /** Plans a week's workouts again in each of `to` that has none yet. Weeks are named by their Sunday. */
  | { type: "cycle/copyWeek"; from: DateKey; to: DateKey[] };

function mapTemplate(state: AppData, id: string, fn: (t: WorkoutTemplate) => WorkoutTemplate): AppData {
  return {
    ...state,
    templates: state.templates.map((t) => (t.id === id ? { ...fn(t), updatedAt: now() } : t)),
  };
}

function mapSession(state: AppData, id: string, fn: (s: Session) => Session): AppData {
  return {
    ...state,
    sessions: state.sessions.map((s) => (s.id === id ? { ...fn(s), updatedAt: now() } : s)),
  };
}

/** Where the next session added to a place goes. */
function endOf(sessions: Session[], place: Place) {
  return Math.max(-1, ...sessionsAt(sessions, place).map((s) => s.position)) + 1;
}

function moveSession(state: AppData, id: string, place: Place, at?: number): AppData {
  const moving = state.sessions.find((s) => s.id === id);
  if (!moving) return state;
  const staying = moving.date === place.date && moving.week === place.week;
  const from = { date: moving.date, week: moving.week } as Place;
  // Renumber the place it lands in (with it slotted in) and the one it left, so both stay 0, 1, 2…
  const target = sessionsAt(state.sessions, place).filter((s) => s.id !== id);
  const index = clamp(at ?? target.length, 0, target.length);
  target.splice(index, 0, moving);
  const source = staying ? [] : sessionsAt(state.sessions, from).filter((s) => s.id !== id);
  const positions = new Map<string, number>();
  target.forEach((s, i) => positions.set(s.id, i));
  source.forEach((s, i) => positions.set(s.id, i));
  const ts = now();
  return {
    ...state,
    sessions: state.sessions.map((s) => {
      const position = positions.get(s.id);
      const moved = s.id === id && !staying;
      if (position === undefined || (position === s.position && !moved)) return s;
      return { ...s, ...(moved && place), position, updatedAt: ts };
    }),
  };
}

/** A workout finished without ever being put on a day was done today; history only counts ones on a day. */
function putOnToday(state: AppData, id: string): AppData {
  const session = state.sessions.find((s) => s.id === id);
  return session?.date === null ? moveSession(state, id, onDay(toKey(new Date()))) : state;
}

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case "hydrate":
      return action.data;

    case "data/import":
      return mergeData(state, action.data);

    case "template/create": {
      const template = newTemplate(action.category, action.name, newPrescription(action.measure), action.id);
      return { ...state, templates: [...state.templates, template] };
    }

    case "template/rename":
      return mapTemplate(state, action.id, (t) => ({ ...t, name: action.name }));

    case "template/updatePrescription": {
      // Switching measure starts over from that measure's sensible defaults, sets included.
      const { measure } = action.patch;
      const patch = measure ? { ...MEASURES[measure].defaults, ...action.patch } : action.patch;
      return mapTemplate(state, action.id, (t) => ({ ...t, prescription: { ...t.prescription, ...patch } }));
    }

    case "template/delete":
      return mapTemplate(state, action.id, (t) => ({ ...t, deletedAt: now() }));

    case "session/schedule": {
      const template = state.templates.find((t) => t.id === action.templateId);
      if (!template) return state;
      const session = newSession(template, action.id, action.place, endOf(state.sessions, action.place));
      return { ...state, sessions: [...state.sessions, session] };
    }

    case "session/move":
      return moveSession(state, action.id, action.place, action.index);

    case "session/delete":
      return { ...state, sessions: state.sessions.filter((s) => s.id !== action.id) };

    case "session/setDone": {
      const next = mapSession(state, action.id, (s) => {
        const ticked: Session = { ...s, completedAt: action.done ? now() : null };
        // Ticking off a stopwatch session stops its clock and logs the time (unticking takes it off the graph).
        return isStopwatch(s) ? withSet(stopClock(ticked, now()), (set) => ({ ...set, done: action.done })) : ticked;
      });
      return action.done ? putOnToday(next, action.id) : next;
    }

    case "session/setNotes":
      return mapSession(state, action.id, (s) => ({ ...s, notes: action.notes }));

    case "session/setRest":
      return mapSession(state, action.id, (s) => ({
        ...s,
        prescription: { ...s.prescription, restSeconds: action.restSeconds },
      }));

    case "session/setBoard":
      return mapSession(state, action.id, (s) => ({ ...s, prescription: { ...s.prescription, board: action.board } }));

    // A finished session can be started again: it carries on from the time it logged.
    case "stopwatch/start":
      return mapSession(state, action.id, (s) =>
        s.runningSince ? s : withSet(s, (set) => ({ ...set, done: false }), { runningSince: now(), completedAt: null }),
      );

    case "stopwatch/pause":
      return mapSession(state, action.id, (s) => stopClock(s, now()));

    case "stopwatch/finish": {
      const ts = now();
      const next = mapSession(state, action.id, (s) =>
        withSet(stopClock(s, ts), (set) => ({ ...set, done: true }), { completedAt: ts }),
      );
      return putOnToday(next, action.id);
    }

    case "set/add":
      return mapSession(state, action.sessionId, (s) => {
        if (s.sets.length >= MAX_SETS) return s;
        // An extra set has no plan; it starts from what the last set actually was.
        const from = s.sets.at(-1) ?? s.prescription.sets[0] ?? {};
        return { ...s, sets: [...s.sets, { ...from, id: newId(), done: false }] };
      });

    case "set/removeLast":
      return mapSession(state, action.sessionId, (s) => ({ ...s, sets: s.sets.slice(0, -1) }));

    case "set/update":
      return mapSession(state, action.sessionId, (s) => {
        const index = s.sets.findIndex((set) => set.id === action.setId);
        return index < 0 ? s : { ...s, sets: updateSetAt(s.sets, index, action.change) };
      });

    case "climb/log":
      return mapSession(state, action.sessionId, (s) => ({
        ...s,
        sets: [...s.sets, { id: newId(), done: action.sent, climb: { ...action.climb, loggedAt: now() } }],
      }));

    case "climb/update":
      return mapSession(state, action.sessionId, (s) => ({
        ...s,
        sets: s.sets.map((set) =>
          set.id === action.setId && set.climb
            ? { ...set, done: action.sent ?? set.done, climb: { ...set.climb, ...action.change } }
            : set,
        ),
      }));

    case "climb/delete":
      return mapSession(state, action.sessionId, (s) => ({ ...s, sets: s.sets.filter((set) => set.id !== action.setId) }));

    case "journal/set": {
      const ts = now();
      const existing = state.journal.some((e) => e.date === action.date);
      return {
        ...state,
        journal: existing
          ? state.journal.map((e) => (e.date === action.date ? { ...e, text: action.text, updatedAt: ts } : e))
          : [...state.journal, { date: action.date, text: action.text, createdAt: ts, updatedAt: ts }],
      };
    }

    case "cycle/create":
      return { ...state, cycles: [...state.cycles, newCycle(action.startDate, action.blocks)] };

    case "cycle/delete": {
      const cycle = state.cycles.find((c) => c.id === action.id);
      if (!cycle) return state;
      const unplaced = new Set(unplacedIn(cycle, state.sessions));
      return {
        ...state,
        cycles: state.cycles.filter((c) => c.id !== action.id),
        sessions: state.sessions.filter((s) => !unplaced.has(s)),
      };
    }

    case "cycle/copyWeek": {
      const planned = sessionsInWeek(state.sessions, action.from);
      const copies = action.to
        .filter((week) => sessionsInWeek(state.sessions, week).length === 0)
        .flatMap((week) => planned.map((s, i) => repeatSession(s, inWeekOf(week), i)));
      return { ...state, sessions: [...state.sessions, ...copies] };
    }
  }
}
