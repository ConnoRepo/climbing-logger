import { weekStart, type DateKey } from "@/lib/dates";

import { CATEGORIES } from "./categories";
import { withCycles } from "./cycles";
import { MEASURES } from "./measures";
import { CYCLES_VERSION, checkVersion } from "./schema";
import type { AppData, WorkoutTemplate } from "./types";

/** Exports from before they carried a version are all this one. */
const UNVERSIONED = 8;

type Row = Record<string, unknown>;
type Check = (value: unknown) => boolean;

const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const isText: Check = (v) => typeof v === "string";
const isNumber: Check = (v) => typeof v === "number" && Number.isFinite(v);
const isFlag: Check = (v) => typeof v === "boolean";
/** As `now()` writes them, so the later of two is also the greater string. */
const isTime: Check = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) && !Number.isNaN(Date.parse(v));
const isDay: Check = (v) => typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v));
const isSunday: Check = (v) => isDay(v) && weekStart(v as DateKey) === v;
const isCategory: Check = (v) => CATEGORIES.some((c) => c.id === v);
const isMeasure: Check = (v) => typeof v === "string" && Object.hasOwn(MEASURES, v);

const orNull = (check: Check): Check => (v) => v === null || check(v);
const optional = (check: Check): Check => (v) => v === undefined || check(v);
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check);
const shape = (fields: Record<string, Check>): Check => (v) => isRow(v) && Object.entries(fields).every(([key, check]) => check(v[key]));

const timestamps = { createdAt: isTime, updatedAt: isTime };
const setValues = { reps: optional(isNumber), seconds: optional(isNumber), weightLb: optional(isNumber) };

const isPrescription = shape({
  measure: isMeasure,
  sets: listOf(shape(setValues)),
  onSeconds: optional(isNumber),
  offSeconds: optional(isNumber),
  perSide: optional(isFlag),
  edgeMm: optional(isNumber),
  grade: optional(isText),
  board: optional(shape({ layout: isText, size: isNumber, angle: isNumber })),
  restSeconds: optional(isNumber),
  notes: optional(isText),
});

const isClimb = shape({
  climbId: isText,
  name: isText,
  grade: isText,
  layout: isText,
  angle: isNumber,
  mirrored: isFlag,
  tries: isNumber,
  loggedAt: isTime,
  notes: isText,
});

const isTemplate = shape({
  ...timestamps,
  id: isText,
  name: isText,
  category: isCategory,
  prescription: isPrescription,
  deletedAt: orNull(isTime),
});

const isSessionRow = shape({
  ...timestamps,
  id: isText,
  templateId: isText,
  date: orNull(isDay),
  week: orNull(isSunday),
  position: isNumber,
  name: isText,
  category: isCategory,
  prescription: isPrescription,
  sets: listOf(shape({ ...setValues, id: isText, done: isFlag, climb: optional(isClimb) })),
  completedAt: orNull(isTime),
  runningSince: orNull(isTime),
  notes: isText,
});

/** On a day or waiting in a week, never both or neither: it would be shown twice, or nowhere. */
const isSession: Check = (v) => isSessionRow(v) && isRow(v) && (v.date === null) !== (v.week === null);

const isEntry = shape({ ...timestamps, date: isDay, text: isText });

const isWeekCount: Check = (v) => Number.isInteger(v) && (v as number) >= 1;
const isCycle = shape({
  ...timestamps,
  id: isText,
  startDate: isSunday,
  blocks: (v) => listOf(shape({ weeks: isWeekCount }))(v) && (v as unknown[]).length > 0,
});

/**
 * Reads a file made by `toJson`, or a copy of saved data that couldn't be opened. Throws, with a reason to
 * show, unless every row is sound: a bad one would be saved and could stop the app opening at all.
 */
export function parseExport(text: string): AppData {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("It isn't a JSON file");
  }
  const version = isRow(file) ? (file.schemaVersion ?? UNVERSIONED) : UNVERSIONED;
  checkVersion(version);
  const data = isRow(file) && isRow(file.data) ? file.data : file;
  if (!shape({ templates: Array.isArray, sessions: Array.isArray, journal: Array.isArray })(data)) {
    throw new Error("It isn't an export from this app");
  }
  const damaged = () => new Error("Some of it is damaged, so nothing was imported");
  if (!(data as AppData).sessions.every(isRow)) throw damaged();
  const { templates, sessions, journal, cycles } =
    (version as number) < CYCLES_VERSION ? withCycles(data as AppData) : (data as AppData);
  if (!templates.every(isTemplate) || !sessions.every(isSession) || !journal.every(isEntry) || !listOf(isCycle)(cycles)) {
    throw damaged();
  }
  return { templates, sessions, journal, cycles };
}

/** Rows from both, by key; where both have one, the one changed last. */
function mergeRows<T extends { updatedAt: string }>(mine: T[], theirs: T[], key: (row: T) => string) {
  const rows = new Map(mine.map((row) => [key(row), row]));
  for (const row of theirs) {
    const existing = rows.get(key(row));
    if (!existing || row.updatedAt > existing.updatedAt) rows.set(key(row), row);
  }
  return [...rows.values()];
}

/**
 * Leaves out templates never edited or used that the other side has its own of. Every install makes its
 * own starter workouts, so without this, importing on a new phone would show each of them twice.
 */
function withoutDuplicates(data: AppData, others: WorkoutTemplate[]) {
  return data.templates.filter(
    (t) =>
      t.updatedAt !== t.createdAt ||
      data.sessions.some((s) => s.templateId === t.id) ||
      !others.some((o) => o.id !== t.id && o.name === t.name && o.category === t.category),
  );
}

/** Adds imported data to what's here. Nothing here is lost unless the file has a newer version of it. */
export function mergeData(current: AppData, imported: AppData): AppData {
  const mine = withoutDuplicates(current, imported.templates);
  const theirs = withoutDuplicates(imported, mine);
  // A clock running when the file was made would otherwise count all the time since.
  const sessions = imported.sessions.map((s) => ({ ...s, runningSince: null }));
  return {
    templates: mergeRows(mine, theirs, (t) => t.id),
    sessions: mergeRows(current.sessions, sessions, (s) => s.id),
    journal: mergeRows(current.journal, imported.journal, (e) => e.date),
    cycles: mergeRows(current.cycles, imported.cycles, (c) => c.id),
  };
}
