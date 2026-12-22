import AsyncStorage from "@react-native-async-storage/async-storage";

import { withCycles } from "./cycles";
import { BOARD_SESSION_VERSION, CYCLES_VERSION, SCHEMA_VERSION, checkVersion } from "./schema";
import { withBoardSession } from "./templates";
import type { AppData } from "./types";

/** The only module that knows where data lives on the device. */
const KEY = "climbing-app/state";

/** Where supabase.ts keeps the signed-in session. */
export const AUTH_KEY = "climbing-app/auth";
export const authStorage = AsyncStorage;

type Stored = { schemaVersion: number; data: AppData };

export type LoadResult =
  | { status: "loaded"; data: AppData }
  /** Nothing has ever been saved. */
  | { status: "empty" }
  /** Something is saved but can't be opened. `raw` is its text, or null if even that couldn't be read. */
  | { status: "failed"; reason: string; raw: string | null };

export async function loadState(): Promise<LoadResult> {
  let raw: string | null = null;
  try {
    raw = await AsyncStorage.getItem(KEY);
    if (raw === null) return { status: "empty" };
    const stored = JSON.parse(raw) as Stored;
    checkVersion(stored?.schemaVersion);
    const { schemaVersion } = stored;
    let { data } = stored;
    if (![data?.templates, data?.sessions, data?.journal].every(Array.isArray)) throw new Error("Some of the data is missing");
    if (schemaVersion < BOARD_SESSION_VERSION) data = withBoardSession(data);
    if (schemaVersion < CYCLES_VERSION) data = withCycles(data);
    if (!Array.isArray(data.cycles)) throw new Error("Some of the data is missing");
    return { status: "loaded", data };
  } catch (e) {
    console.warn("Failed to load saved data", e);
    return { status: "failed", reason: e instanceof Error ? e.message : String(e), raw };
  }
}

export async function saveState(data: AppData) {
  try {
    const stored: Stored = { schemaVersion: SCHEMA_VERSION, data };
    await AsyncStorage.setItem(KEY, JSON.stringify(stored));
  } catch (e) {
    console.warn("Failed to save data", e);
  }
}

/** Keeps data that couldn't be opened under another key, so starting over doesn't erase it. */
export async function setAside(raw: string) {
  await AsyncStorage.setItem(`${KEY}/set-aside/${new Date().toISOString()}`, raw);
}
