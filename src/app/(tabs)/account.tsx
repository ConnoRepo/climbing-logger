import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from "expo-apple-authentication";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText, Box, Button } from "@/components/ui";
import { colors, space } from "@/constants/theme";
import { pickJsonFile } from "@/lib/pick-file";
import { shareTextFile } from "@/lib/share-file";
import { useAuth } from "@/store/auth";
import { useLog } from "@/store/log";

function plural(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}

export default function AccountScreen() {
  const { account, canSignIn, signInWithApple, signOut } = useAuth();
  const { exportJson, exportClimbsCsv, importJson } = useLog();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [imported, setImported] = useState("");

  async function run(action: () => Promise<unknown>, failed: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    setImported("");
    try {
      await action();
    } catch (e) {
      setError(`${failed}: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  }

  async function importFile() {
    const text = await pickJsonFile();
    if (text === null) return;
    const { templates, sessions, journal } = importJson(text);
    const saved = templates.filter((t) => !t.deletedAt).length;
    setImported(
      `Imported ${plural(saved, "saved workout")}, ${plural(sessions.length, "workout")} in your log and ${plural(journal.length, "journal entry", "journal entries")}.`,
    );
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.md, paddingVertical: 13, gap: space.lg }}>
        <AppText variant="header" align="center">
          Account
        </AppText>

        {/* Nothing until the saved session has been read, so a signed-in person never sees the sign-in button flash. */}
        {account !== undefined && (
          <>
            <Box border="thin" fill="fillLight" style={{ padding: space.md, gap: space.sm }}>
              <AppText variant="label" align="center">
                {account ? "Signed in" : "Not signed in"}
              </AppText>
              {!!account?.email && (
                <AppText variant="note" align="center">
                  {account.email}
                </AppText>
              )}
              <AppText variant="note" align="center">
                Your workouts are saved on this device, and in its backups if you have them on. Syncing to your
                account is coming later.
              </AppText>
            </Box>

            {account ? (
              <Button
                label="Sign out"
                disabled={busy}
                style={{ alignSelf: "center", width: 100, opacity: busy ? 0.4 : 1 }}
                onPress={() => run(signOut, "Couldn't sign out")}
              />
            ) : canSignIn ? (
              // Apple's own button, as its guidelines require, squared off to match the notebook.
              <View style={{ alignItems: "center", opacity: busy ? 0.4 : 1, pointerEvents: busy ? "none" : "auto" }}>
                <AppleAuthenticationButton
                  buttonType={AppleAuthenticationButtonType.SIGN_IN}
                  buttonStyle={AppleAuthenticationButtonStyle.BLACK}
                  cornerRadius={0}
                  style={{ width: 240, height: 48 }}
                  onPress={() => run(signInWithApple, "Couldn't sign in")}
                />
              </View>
            ) : (
              <AppText variant="note" align="center">
                Sign in with Apple isn&apos;t available in this version of the app.
              </AppText>
            )}
          </>
        )}

        {/* In the middle, so it's in view whichever button failed. */}
        {!!error && (
          <AppText variant="note" color={colors.danger} align="center" accessibilityRole="alert">
            {error}
          </AppText>
        )}

        <Box border="thin" fill="fillLight" style={{ padding: space.md, gap: space.sm }}>
          <AppText variant="label" align="center">
            Export my data
          </AppText>
          <AppText variant="note" align="center">
            Everything as JSON, or your board climbs as a CSV spreadsheet.
          </AppText>
          <View style={{ flexDirection: "row", justifyContent: "center", gap: space.sm }}>
            <Button
              label="JSON"
              disabled={busy}
              style={{ width: 100 }}
              onPress={() => run(() => shareTextFile("climbing-log.json", exportJson(), "application/json"), "Couldn't export")}
            />
            <Button
              label="CSV"
              disabled={busy}
              style={{ width: 100 }}
              onPress={() => run(() => shareTextFile("board-climbs.csv", exportClimbsCsv(), "text/csv"), "Couldn't export")}
            />
          </View>
        </Box>

        <Box border="thin" fill="fillLight" style={{ padding: space.md, gap: space.sm }}>
          <AppText variant="label" align="center">
            Import my data
          </AppText>
          <AppText variant="note" align="center">
            Adds a JSON export to what&apos;s here. If both have the same workout, the newer one is kept.
          </AppText>
          <Button
            label="Choose file"
            disabled={busy}
            style={{ alignSelf: "center", width: 120 }}
            onPress={() => run(importFile, "Couldn't import")}
          />
          {!!imported && (
            <AppText variant="note" align="center" accessibilityRole="alert">
              {imported}
            </AppText>
          )}
        </Box>
      </ScrollView>
    </SafeAreaView>
  );
}
