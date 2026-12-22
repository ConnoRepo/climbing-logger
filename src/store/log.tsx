import { createContext, useCallback, useContext, useEffect, useReducer, useState, type ReactNode } from "react";

import type { NewWorkoutOption } from "@/data/categories";
import { climbStats, sentAngles } from "@/data/climbs";
import { currentCycle, unplacedIn } from "@/data/cycles";
import { climbsToCsv, toJson } from "@/data/export";
import { newId } from "@/data/ids";
import { parseExport } from "@/data/import";
import { FAKE_POINTS, HISTORY, SHOW_FAKE_POINTS, notesHistory, withFakePoints } from "@/data/progress";
import { seedData } from "@/data/seed";
import { inWeekOf, onDay, sessionsAt, sessionsInWeek, type Place } from "@/data/sessions";
import { loadState, saveState, setAside, type LoadResult } from "@/data/storage";
import type {
  AppData,
  Block,
  BoardSetup,
  ClimbLog,
  Cycle,
  HistoryKind,
  Prescription,
  Session,
  SetLog,
  WorkoutTemplate,
} from "@/data/types";
import { toKey, type DateKey } from "@/lib/dates";

import { reducer } from "./reducer";

const EMPTY: AppData = { templates: [], sessions: [], journal: [], cycles: [] };
const SAVE_DELAY_MS = 400;

function useLogState() {
  const [data, dispatch] = useReducer(reducer, EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const [loadFailure, setLoadFailure] = useState<Extract<LoadResult, { status: "failed" }> | null>(null);
  const [selectedDate, selectDate] = useState(() => toKey(new Date()));

  const hydrate = useCallback((loaded: AppData) => {
    dispatch({ type: "hydrate", data: loaded });
    setLoadFailure(null);
    setHydrated(true);
  }, []);

  const receive = useCallback(
    (result: LoadResult) => {
      if (result.status === "failed") setLoadFailure(result);
      else hydrate(result.status === "loaded" ? result.data : seedData());
    },
    [hydrate],
  );

  useEffect(() => {
    loadState().then(receive);
  }, [receive]);

  // Debounced save after every change. Never before the saved data has loaded, or it would be overwritten.
  useEffect(() => {
    if (!hydrated) return;
    const id = setTimeout(() => saveState(data), SAVE_DELAY_MS);
    return () => clearTimeout(id);
  }, [data, hydrated]);

  const templates = data.templates.filter((t) => !t.deletedAt);

  return {
    hydrated,
    /** Why the saved data couldn't be opened, if it couldn't. */
    loadFailure,
    retryLoad: () => loadState().then(receive),
    /** Begins again with the starter workouts, once the unreadable data is safely set aside. */
    startOver: async (raw: string) => {
      await setAside(raw);
      hydrate(seedData());
    },
    selectedDate,
    selectDate,

    // Reads
    sessionsFor: (date: DateKey) => sessionsAt(data.sessions, onDay(date)),
    /** Planned for the week containing `date`, but not on a day yet. */
    unscheduledFor: (date: DateKey) => sessionsAt(data.sessions, inWeekOf(date)),
    /** Every session in the week starting on `sunday`, on a day or not. */
    sessionsInWeek: (sunday: DateKey) => sessionsInWeek(data.sessions, sunday),
    /** The training cycle on the calendar, if there is one; it may be over. */
    cycle: currentCycle(data.cycles),
    /** How many workouts deleting a cycle takes with it. */
    unplacedCount: (cycle: Cycle) => unplacedIn(cycle, data.sessions).length,
    session: (id: string) => data.sessions.find((s) => s.id === id),
    /** Every workout that hasn't been deleted. */
    templates,
    template: (id: string): WorkoutTemplate | undefined => templates.find((t) => t.id === id),
    journalFor: (date: DateKey) => data.journal.find((e) => e.date === date)?.text ?? "",
    /** A workout's points over time, for its kind of graph: heaviest weight, V-points, or minutes. */
    history: (templateId: string, kind: HistoryKind) => {
      const points = HISTORY[kind](data.sessions, templateId);
      return SHOW_FAKE_POINTS ? withFakePoints(points, FAKE_POINTS[kind]) : points;
    },
    /** A board session's sends, V-points and so on. */
    climbStats: (session: Session) => climbStats(session, data.sessions),
    /** The angles each climb was sent at in every session but this one, by its id. */
    sentElsewhere: (session: Session) => sentAngles(data.sessions.filter((s) => s.id !== session.id)),
    /** Notes from every session of a workout, newest first. */
    notesHistory: (templateId: string) => notesHistory(data.sessions, templateId),

    /** Everything on the device, and every board climb as a table, to save as files. */
    exportJson: () => toJson(data),
    exportClimbsCsv: () => climbsToCsv(data),
    /** Adds an exported file's data to what's here, and says what was in it. Throws if it can't be read. */
    importJson: (text: string) => {
      const imported = parseExport(text);
      dispatch({ type: "data/import", data: imported });
      return imported;
    },

    // Templates
    /** A new workout, named "New Fingers" and so on unless `name` is given. */
    createTemplate: ({ category, measure, label }: NewWorkoutOption, name = "") => {
      const id = newId();
      dispatch({ type: "template/create", id, category, measure, name: name.trim() || `New ${label}` });
      return id;
    },
    renameTemplate: (id: string, name: string) => dispatch({ type: "template/rename", id, name }),
    updatePrescription: (id: string, patch: Partial<Prescription>) =>
      dispatch({ type: "template/updatePrescription", id, patch }),
    deleteTemplate: (id: string) => dispatch({ type: "template/delete", id }),

    // Sessions
    /** Adds a copy of the template to a day, or to a week's Unscheduled. */
    schedule: (templateId: string, place: Place) => {
      const id = newId();
      dispatch({ type: "session/schedule", id, templateId, place });
      return id;
    },
    deleteSession: (id: string) => dispatch({ type: "session/delete", id }),
    /** Moves a session to a day (or back to a week's Unscheduled), at `index` there or at the end. */
    moveSession: (id: string, place: Place, index?: number) => dispatch({ type: "session/move", id, place, index }),
    setSessionDone: (id: string, done: boolean) => dispatch({ type: "session/setDone", id, done }),
    setSessionNotes: (id: string, notes: string) => dispatch({ type: "session/setNotes", id, notes }),
    setSessionRest: (id: string, restSeconds: number) => dispatch({ type: "session/setRest", id, restSeconds }),
    setSessionBoard: (id: string, board: BoardSetup) => dispatch({ type: "session/setBoard", id, board }),
    startStopwatch: (id: string) => dispatch({ type: "stopwatch/start", id }),
    pauseStopwatch: (id: string) => dispatch({ type: "stopwatch/pause", id }),
    /** Stops the clock and logs its time as the session's. */
    finishStopwatch: (id: string) => dispatch({ type: "stopwatch/finish", id }),
    addSet: (sessionId: string) => dispatch({ type: "set/add", sessionId }),
    removeLastSet: (sessionId: string) => dispatch({ type: "set/removeLast", sessionId }),
    /** New reps, time or weight carry forward to the later sets. */
    updateSet: (sessionId: string, setId: string, change: Partial<Omit<SetLog, "id">>) =>
      dispatch({ type: "set/update", sessionId, setId, change }),

    /** Adds a climb to a board session, stamped with the time. */
    logClimb: (sessionId: string, sent: boolean, climb: Omit<ClimbLog, "loggedAt">) =>
      dispatch({ type: "climb/log", sessionId, sent, climb }),
    updateClimb: (
      sessionId: string,
      setId: string,
      { sent, ...change }: { sent?: boolean } & Partial<Pick<ClimbLog, "tries" | "notes">>,
    ) => dispatch({ type: "climb/update", sessionId, setId, sent, change }),
    deleteClimb: (sessionId: string, setId: string) => dispatch({ type: "climb/delete", sessionId, setId }),

    // Journal
    setJournal: (date: DateKey, text: string) => dispatch({ type: "journal/set", date, text }),

    // Cycles
    createCycle: (startDate: DateKey, blocks: Block[]) => dispatch({ type: "cycle/create", startDate, blocks }),
    deleteCycle: (id: string) => dispatch({ type: "cycle/delete", id }),
    /** Plans a week's workouts again in each of the `to` weeks that has none yet. */
    copyWeek: (from: DateKey, to: DateKey[]) => dispatch({ type: "cycle/copyWeek", from, to }),
  };
}

type LogState = ReturnType<typeof useLogState>;

const LogContext = createContext<LogState | null>(null);

export function LogProvider({ children }: { children: ReactNode }) {
  return <LogContext value={useLogState()}>{children}</LogContext>;
}

export function useLog() {
  const ctx = useContext(LogContext);
  if (!ctx) throw new Error("useLog must be used inside <LogProvider>");
  return ctx;
}
