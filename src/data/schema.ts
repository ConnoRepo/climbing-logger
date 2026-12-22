/**
 * Bump SCHEMA_VERSION whenever AppData changes shape. Data from a version that isn't in READABLE_VERSIONS
 * can't be opened, so when older data still fits (say only optional fields were added), keep its version
 * in the list; otherwise convert it.
 */
export const SCHEMA_VERSION = 8;
const READABLE_VERSIONS = [7, SCHEMA_VERSION];

export function checkVersion(version: unknown) {
  if (READABLE_VERSIONS.includes(version as number)) return;
  throw new Error(
    typeof version === "number" && version > SCHEMA_VERSION
      ? "This data is from a newer version of the app"
      : "This version of the app can't read this data",
  );
}
