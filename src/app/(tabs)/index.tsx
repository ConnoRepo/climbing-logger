import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText, Button, FloatingBar } from "@/components/ui";
import { DailyView } from "@/components/week/daily-view";
import { WeeklyView } from "@/components/week/weekly-view";
import { colors, space } from "@/constants/theme";
import { formatDayHeader, weekStart } from "@/lib/dates";
import { useLog } from "@/store/log";

export default function Landing() {
  const { selectedDate, unscheduledFor } = useLog();
  const [mode, setMode] = useState<"daily" | "weekly">("daily");
  const weekly = mode === "weekly";
  const unscheduled = unscheduledFor(selectedDate).length;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: colors.paper }}>
      {/* The date, the view toggle and (in the daily view) the day names look evenly spaced: the
          date's tall line leaves more room under its letters, so this gap is smaller than the next. */}
      <View style={{ paddingHorizontal: space.md, alignItems: "center", gap: space.xs }}>
        <AppText variant="header" align="center">
          {formatDayHeader(selectedDate)}
        </AppText>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode(weekly ? "daily" : "weekly")}
          hitSlop={8}
          style={({ pressed }) => ({ opacity: pressed ? 0.4 : 1 })}
        >
          <AppText variant="button" color={colors.inkSoft} style={{ textDecorationLine: "underline" }}>
            {/* The daily view doesn't show the week's workouts still waiting for a day, so it says there are some. */}
            {weekly ? "Daily view" : `Weekly view${unscheduled ? ` · ${unscheduled} unscheduled` : ""}`}
          </AppText>
        </Pressable>
      </View>

      {weekly ? <WeeklyView /> : <DailyView />}

      {/* Floats over the list, which scrolls behind it. */}
      <FloatingBar>
        <Button label="Journal" style={{ width: 100 }} onPress={() => router.push("/journal")} />
        <Button
          label="+ Workout"
          style={{ width: 100 }}
          // From the weekly view, new workouts go to that week's Unscheduled.
          onPress={() => router.push(weekly ? { pathname: "/add-workout", params: { week: weekStart(selectedDate) } } : "/add-workout")}
        />
      </FloatingBar>
    </SafeAreaView>
  );
}
