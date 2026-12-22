import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText, Button, FLOATING_BAR_HEIGHT, FloatingBar, LIST_SIDE, workoutIcon, WorkoutRow } from "@/components/ui";
import { colors, space } from "@/constants/theme";
import { findWeek, type CycleBlock, type CycleWeek } from "@/data/cycles";
import { formatCount, sessionSummary } from "@/data/format";
import { isUntouched } from "@/data/sessions";
import type { Session } from "@/data/types";
import { addDays, formatWeek, weekdayName } from "@/lib/dates";
import { useLog } from "@/store/log";

/**
 * Plans one week of the cycle: which workouts are in it, not which days. They wait in the
 * week's Unscheduled on the home screen, to be put on days there.
 */
export default function WeekScreen() {
  const { start } = useLocalSearchParams<{ start: string }>();
  const { cycle } = useLog();
  const found = cycle && findWeek(cycle, start);

  if (!found) {
    return (
      <AppText variant="label" align="center" style={{ marginTop: space.xl }}>
        This week isn&apos;t in your cycle.
      </AppText>
    );
  }
  return <WeekPlan {...found} />;
}

function WeekPlan({ week, block }: { week: CycleWeek; block: CycleBlock }) {
  const log = useLog();
  const { bottom } = useSafeAreaInsets();
  const sessions = log.sessionsInWeek(week.start);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingBottom: bottom }}>
      <Stack.Screen options={{ title: block.label }} />
      <View style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: LIST_SIDE, paddingBottom: FLOATING_BAR_HEIGHT + space.lg, gap: space.sm }}
        >
          <View style={{ gap: space.xs, marginBottom: space.sm }}>
            <AppText variant="header" align="center">
              Week {week.number}
            </AppText>
            <AppText variant="note" align="center">
              {formatWeek(week.start)}
            </AppText>
          </View>

          {sessions.length ? (
            sessions.map((s) => <PlannedRow key={s.id} session={s} />)
          ) : (
            <AppText variant="note" color={colors.placeholder} align="center" style={{ marginVertical: space.md }}>
              Nothing planned yet.{"\n"}Tap + Workout to add one.
            </AppText>
          )}

          <CopyWeek week={week} block={block} />
        </ScrollView>

        <FloatingBar>
          <View />
          <Button
            label="+ Workout"
            style={{ width: 100 }}
            onPress={() => router.push({ pathname: "/add-workout", params: { week: week.start } })}
          />
        </FloatingBar>
      </View>
    </View>
  );
}

/** A workout in the week: ticked once it's done, or the day it's on once it has one. */
function PlannedRow({ session: s }: { session: Session }) {
  const log = useLog();
  return (
    <WorkoutRow
      title={s.name}
      subtitle={sessionSummary(s)}
      icon={workoutIcon(s.category, s.prescription.measure)}
      done={!!s.completedAt}
      accessory={
        // Nothing while it's waiting for a day, which leaves the name more room.
        s.completedAt ? undefined : <>{s.date && <AppText variant="note">{weekdayName(s.date).slice(0, 3)}</AppText>}</>
      }
      onOpen={() => router.push({ pathname: "/session/[id]", params: { id: s.id } })}
      // Only what's just a plan can go from here; a workout with something logged is deleted on its day.
      onRemove={isUntouched(s) ? () => log.deleteSession(s.id) : undefined}
    />
  );
}

/** An empty week can copy the one before it; a planned one can fill the empty weeks left in its block. */
function CopyWeek({ week, block }: { week: CycleWeek; block: CycleBlock }) {
  const log = useLog();
  const [copied, setCopied] = useState(0);
  const isEmpty = (start: string) => log.sessionsInWeek(start).length === 0;
  const previous = addDays(week.start, -7);

  if (isEmpty(week.start)) {
    if (week.number === 1 || isEmpty(previous)) return null;
    return <CopyButton label={`Copy Week ${week.number - 1}`} onPress={() => log.copyWeek(previous, [week.start])} />;
  }

  const later = block.weeks.filter((w) => w.number > week.number && isEmpty(w.start)).map((w) => w.start);
  if (later.length) {
    return (
      <CopyButton
        label="Repeat for the rest of the block"
        onPress={() => {
          log.copyWeek(week.start, later);
          setCopied(later.length);
        }}
      />
    );
  }
  return copied ? (
    <AppText variant="note" align="center" accessibilityRole="alert" style={{ marginTop: space.sm }}>
      Copied to {formatCount(copied, "week", "weeks")}.
    </AppText>
  ) : null;
}

function CopyButton({ label, onPress }: { label: string; onPress: () => void }) {
  return <Button label={label} style={{ alignSelf: "center", marginTop: space.sm, paddingHorizontal: space.sm }} onPress={onPress} />;
}
