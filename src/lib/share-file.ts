import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Opens the share sheet with a text file, to save it or send it somewhere. */
export async function shareTextFile(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType });
}
