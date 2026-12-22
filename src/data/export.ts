import { loggedClimbs } from "./climbs";
import { SCHEMA_VERSION } from "./schema";
import type { AppData } from "./types";

/** Everything on the device, as it's stored (see types.ts for its shape). `parseExport` reads it back. */
export function toJson(data: AppData) {
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), ...data }, null, 2);
}

/** Quoted when it has to be. A leading =, +, - or @ would run as a formula in a spreadsheet, so it's kept as text. */
function csvCell(value: string | number | boolean) {
  let text = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const COLUMNS = [
  "session_id",
  "session_date",
  "workout",
  "board",
  "logged_at",
  "climb_id",
  "climb",
  "grade",
  "angle",
  "mirrored",
  "sent",
  "tries",
  "notes",
];

/** Every climb logged on a board, a row each, oldest first. `logged_at` is in UTC. */
export function climbsToCsv(data: AppData) {
  const rows = data.sessions
    .flatMap((s) =>
      loggedClimbs(s).map(({ done, climb }) => ({
        loggedAt: climb.loggedAt,
        cells: [
          s.id,
          s.date ?? "",
          s.name,
          climb.layout,
          climb.loggedAt,
          climb.climbId,
          climb.name,
          climb.grade,
          climb.angle,
          climb.mirrored,
          done,
          climb.tries,
          climb.notes,
        ],
      })),
    )
    .sort((a, b) => a.loggedAt.localeCompare(b.loggedAt));
  return [COLUMNS, ...rows.map((r) => r.cells)].map((cells) => cells.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
