import { addDays, daysBetween, toKey, weekStart, type DateKey } from "@/lib/dates";

import { newId, now } from "./ids";
import { isUntouched } from "./sessions";
import type { AppData, Block, Cycle, Session } from "./types";

export const MAX_BLOCKS = 8;
export const MAX_BLOCK_WEEKS = 12;

/** What a new cycle starts as: three blocks of four weeks. */
export const DEFAULT_BLOCK: Block = { weeks: 4 };
export const DEFAULT_BLOCKS: Block[] = [DEFAULT_BLOCK, DEFAULT_BLOCK, DEFAULT_BLOCK];

/** Its shape: all it takes to work out its weeks and dates. */
type CycleShape = Pick<Cycle, "startDate" | "blocks">;

export function newCycle(startDate: DateKey, blocks: Block[]): Cycle {
  const ts = now();
  return { id: newId(), startDate, blocks, createdAt: ts, updatedAt: ts };
}

/** One week of a cycle, numbered from 1 through the whole cycle; `start` is its Sunday. */
export type CycleWeek = { number: number; start: DateKey };
/** One block with its weeks worked out; `end` is its last day. */
export type CycleBlock = { label: string; weeks: CycleWeek[]; start: DateKey; end: DateKey };

export function totalWeeks({ blocks }: Pick<Cycle, "blocks">) {
  return blocks.reduce((sum, b) => sum + b.weeks, 0);
}

/** The cycle's last day. */
export function cycleEnd(cycle: CycleShape): DateKey {
  return addDays(cycle.startDate, totalWeeks(cycle) * 7 - 1);
}

/** Its blocks, each with its weeks: weeks are numbered straight through, so Block 2 can start at Week 5. */
export function cycleBlocks({ startDate, blocks }: CycleShape): CycleBlock[] {
  let before = 0;
  return blocks.map(({ weeks: count }, i) => {
    const first = before;
    before += count;
    const weeks = Array.from({ length: count }, (_, w) => ({
      number: first + w + 1,
      start: addDays(startDate, (first + w) * 7),
    }));
    return { label: `Block ${i + 1}`, weeks, start: weeks[0].start, end: addDays(weeks[count - 1].start, 6) };
  });
}

/** The week of a cycle starting on `sunday`, and the block it's in. */
export function findWeek(cycle: CycleShape, sunday: DateKey): { week: CycleWeek; block: CycleBlock } | undefined {
  for (const block of cycleBlocks(cycle)) {
    const week = block.weeks.find((w) => w.start === sunday);
    if (week) return { week, block };
  }
}

/** The cycle the calendar shows: the one that starts last. */
export function currentCycle(cycles: Cycle[]): Cycle | undefined {
  return cycles.reduce<Cycle | undefined>((last, c) => (!last || c.startDate > last.startDate ? c : last), undefined);
}

/** The sessions deleted along with a cycle: still waiting in one of its weeks, with nothing logged. */
export function unplacedIn(cycle: CycleShape, sessions: Session[]) {
  const days = totalWeeks(cycle) * 7;
  return sessions.filter((s) => {
    if (s.week === null || !isUntouched(s)) return false;
    const offset = daysBetween(cycle.startDate, s.week);
    return offset >= 0 && offset < days;
  });
}

/** Data from before cycles, when one Unscheduled list was shared by every week: it becomes this week's. */
export function withCycles(data: Omit<AppData, "cycles">): AppData {
  const week = weekStart(toKey(new Date()));
  return { ...data, sessions: data.sessions.map((s) => ({ ...s, week: s.date === null ? week : null })), cycles: [] };
}
