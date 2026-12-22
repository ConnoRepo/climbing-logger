import { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText, Button } from "@/components/ui";
import { colors, space } from "@/constants/theme";
import { shareTextFile } from "@/lib/share-file";
import { useLog } from "@/store/log";

/** Shown instead of the app when saved workouts can't be opened. Nothing is saved while it's up. */
export function LoadFailed({ reason, raw }: { reason: string; raw: string | null }) {
  const { retryLoad, startOver } = useLog();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<unknown>) {
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ flex: 1, justifyContent: "center", padding: space.lg, gap: space.md }}>
        <AppText variant="header" align="center" accessibilityRole="header">
          Couldn&apos;t open your workouts
        </AppText>
        <AppText variant="note" align="center">
          {reason}. What&apos;s saved on this device hasn&apos;t been changed.
        </AppText>
        <Button label="Try again" onPress={() => run(retryLoad)} />
        {/* Starting over needs the text too, to set it aside first. */}
        {raw !== null && (
          <>
            <Button
              label="Save a copy"
              onPress={() => run(() => shareTextFile("climbing-log-copy.json", raw, "application/json"))}
            />
            <Button
              label={confirm ? "Tap again to start over" : "Start over"}
              onPress={() => (confirm ? run(() => startOver(raw)) : setConfirm(true))}
            />
          </>
        )}
        {!!error && (
          <AppText variant="note" color={colors.danger} align="center" accessibilityRole="alert">
            {error}
          </AppText>
        )}
      </View>
    </SafeAreaView>
  );
}
