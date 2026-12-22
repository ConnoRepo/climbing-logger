import { Inter_400Regular, Inter_600SemiBold, useFonts } from "@expo-google-fonts/inter";
import { Stack } from "expo-router";
import type { NativeStackNavigationOptions } from "expo-router/native-stack";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { enableFreeze } from "react-native-screens";

import { LoadFailed } from "@/components/load-failed";
import { colors, fonts, radii } from "@/constants/theme";
import { AuthProvider } from "@/store/auth";
import { BoardConnectionProvider } from "@/store/board-connection";
import { LogProvider, useLog } from "@/store/log";

SplashScreen.preventAutoHideAsync();

// Home always sits at the bottom of the stack, so a screen opened straight from a link
// (say tapping the Live Activity with the app closed) still has a back button to it.
export const unstable_settings = { anchor: "(tabs)" };

// Screens out of view (the home list under a workout, the workout under its timer) skip
// re-rendering on every edit and catch up when shown again, so taps stay quick.
enableFreeze(true);

const sheet: NativeStackNavigationOptions = {
  presentation: "formSheet",
  headerShown: false,
  sheetAllowedDetents: [0.85],
  sheetCornerRadius: radii.sheet,
  sheetGrabberVisible: true,
};

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_600SemiBold });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AuthProvider>
        <LogProvider>
          <BoardConnectionProvider>
            <AppStack fontsReady={loaded || !!error} />
          </BoardConnectionProvider>
        </LogProvider>
      </AuthProvider>
    </GestureHandlerRootView>
  );
}

/** Keeps the splash screen up until fonts have loaded and saved data has too, or failed to. */
function AppStack({ fontsReady }: { fontsReady: boolean }) {
  const { hydrated, loadFailure } = useLog();
  const ready = fontsReady && (hydrated || !!loadFailure);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  if (loadFailure) return <LoadFailed reason={loadFailure.reason} raw={loadFailure.raw} />;

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.paper },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.semiBold },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.paper },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="journal" options={sheet} />
      {/* Slides up over the whole screen; closed with its Done button. */}
      <Stack.Screen name="add-workout" options={{ presentation: "fullScreenModal", headerShown: false }} />
      <Stack.Screen name="template/[id]" options={{ presentation: "modal", headerShown: false }} />
      <Stack.Screen name="cycle/new" options={{ presentation: "modal", headerShown: false }} />
      <Stack.Screen name="cycle/week/[start]" options={{ title: "" }} />
      <Stack.Screen name="session/[id]" options={{ title: "" }} />
      <Stack.Screen name="climb/[id]" options={{ title: "" }} />
      <Stack.Screen name="timer/[id]" options={{ title: "", animation: "slide_from_right" }} />
    </Stack>
  );
}
