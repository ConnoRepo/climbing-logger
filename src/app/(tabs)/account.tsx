import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from "expo-apple-authentication";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText, Box, Button } from "@/components/ui";
import { colors, space } from "@/constants/theme";
import { useAuth } from "@/store/auth";

export default function AccountScreen() {
  const { account, canSignIn, signInWithApple, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<unknown>, failed: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(`${failed}: ${e instanceof Error ? e.message : String(e)}`);
    }
    setBusy(false);
  }

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ paddingHorizontal: space.md, paddingTop: 13, gap: space.lg }}>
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
                Your workouts are saved on this device. Backup to your account is coming later.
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

        {!!error && (
          <AppText variant="note" color={colors.danger} align="center" accessibilityRole="alert">
            {error}
          </AppText>
        )}
      </View>
    </SafeAreaView>
  );
}
