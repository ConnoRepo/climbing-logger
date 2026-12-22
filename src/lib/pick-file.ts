import { File } from "expo-file-system";

/** Asks for a JSON file and reads it. Null if they cancel. */
export async function pickJsonFile(): Promise<string | null> {
  const picked = await File.pickFileAsync({ mimeTypes: "application/json" });
  return picked.canceled ? null : picked.result.text();
}
