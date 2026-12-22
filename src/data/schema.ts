/**
 * Bump SCHEMA_VERSION whenever AppData changes shape. Data from a version that isn't in READABLE_VERSIONS
 * can't be opened, so when older data still fits (say only optional fields were added), keep its version
 * in the list; otherwise convert it. Also bump it for a change made to saved data once, as it loads.
 */
export const SCHEMA_VERSION = 10;
const READABLE_VERSIONS = [7, 8, 9, SCHEMA_VERSION];

/** The first version whose starter workouts include Board Session; older data is given one as it loads. */
export const BOARD_SESSION_VERSION = 9;

/** The first version with cycles, and with Unscheduled kept week by week; older data is converted as it's read. */
export const CYCLES_VERSION = 10;

export function checkVersion(version: unknown) {
  if (READABLE_VERSIONS.includes(version as number)) return;
  throw new Error(
    typeof version === "number" && version > SCHEMA_VERSION
      ? "This data is from a newer version of the app"
      : "This version of the app can't read this data",
  );
}
