const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Local-time YYYY-MM-DD, used as the key for everything logged on a day. */
export type DateKey = string;

export function toKey(date: Date): DateKey {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function fromKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function ordinal(n: number) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "Monday, 2nd" */
export function formatDayHeader(key: DateKey) {
  const date = fromKey(key);
  return `${WEEKDAYS[date.getDay()]}, ${ordinal(date.getDate())}`;
}

/** The day `days` after `key` (negative for before). */
export function addDays(key: DateKey, days: number): DateKey {
  const date = fromKey(key);
  return toKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

/** Whole days from `from` to `to`. */
export function daysBetween(from: DateKey, to: DateKey) {
  return Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000);
}

/** "Mar 2", for chart axes. */
export function formatAxisDate(key: DateKey) {
  const date = fromKey(key);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

/** "Mar, 2nd" */
export function formatShortDate(key: DateKey) {
  const date = fromKey(key);
  return `${MONTHS[date.getMonth()]}, ${ordinal(date.getDate())}`;
}

/** The Sunday-to-Saturday week containing `key`. */
export function weekOf(key: DateKey): DateKey[] {
  const date = fromKey(key);
  const sundayOffset = date.getDay();
  return Array.from({ length: 7 }, (_, i) =>
    toKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - sundayOffset + i)),
  );
}

/** The Sunday of the week containing `key`, which stands for that week. */
export function weekStart(key: DateKey): DateKey {
  return addDays(key, -fromKey(key).getDay());
}

/** One letter per day, Sunday first: the week view's day markers. */
export const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"] as const;

/** "Sunday" */
export function weekdayName(key: DateKey) {
  return WEEKDAYS[fromKey(key).getDay()];
}

/** "Sep 20 – 26", or "Sep 27 – Oct 3" when it crosses a month. */
export function formatDateRange(from: DateKey, to: DateKey) {
  const [first, last] = [fromKey(from), fromKey(to)];
  const sameMonth = first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  const end = sameMonth ? `${last.getDate()}` : `${MONTHS[last.getMonth()]} ${last.getDate()}`;
  return `${MONTHS[first.getMonth()]} ${first.getDate()} – ${end}`;
}

/** formatDateRange for the week starting on `sunday`. */
export function formatWeek(sunday: DateKey) {
  return formatDateRange(sunday, addDays(sunday, 6));
}

/** The time of day an ISO timestamp fell at: "6:42 PM". */
export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}
