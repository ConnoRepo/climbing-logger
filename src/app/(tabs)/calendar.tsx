import { router } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ExpandedBlock, type Rect } from "@/components/calendar/expanded-block";
import { AppText, Box, Button } from "@/components/ui";
import { colors, space } from "@/constants/theme";
import { cycleBlocks, cycleEnd, totalWeeks } from "@/data/cycles";
import { formatCount } from "@/data/format";
import type { Cycle } from "@/data/types";
import { formatDateRange, toKey } from "@/lib/dates";
import { useLog } from "@/store/log";

/** The training cycle: tap a block to see its weeks, and a week to plan it. */
export default function Calendar() {
  const { cycle } = useLog();

  return cycle ? (
    <CycleView key={cycle.id} cycle={cycle} />
  ) : (
    <SafeAreaView edges={["top"]} style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
      <PlanButton />
    </SafeAreaView>
  );
}

function PlanButton() {
  return (
    <Button
      label="Plan a workout cycle"
      textVariant="label"
      style={{ paddingVertical: space.sm, paddingHorizontal: space.md }}
      onPress={() => router.push("/cycle/new")}
    />
  );
}

function CycleView({ cycle }: { cycle: Cycle }) {
  const log = useLog();
  const cards = useRef<(View | null)[]>([]);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [open, setOpen] = useState<{ block: number; from: Rect } | null>(null);
  const closed = useCallback(() => setOpen(null), []);
  const blocks = cycleBlocks(cycle);
  const today = toKey(new Date());

  // Measure where the card sits on screen so the expanded frame can grow out of it.
  const expand = (block: number) =>
    cards.current[block]?.measureInWindow((x, y, width, height) => setOpen({ block, from: { x, y, width, height } }));

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      <SafeAreaView edges={["top"]} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ alignItems: "center", paddingHorizontal: space.md, paddingTop: 13, paddingBottom: space.xl, gap: space.xl }}
        >
          <AppText variant="header" align="center">
            {totalWeeks(cycle)}-Week Calendar
          </AppText>
          {blocks.map((block, i) => {
            const workouts = block.weeks.reduce((n, week) => n + log.sessionsInWeek(week.start).length, 0);
            const isNow = block.start <= today && today <= block.end;
            return (
              <Pressable
                key={block.label}
                ref={(el) => {
                  cards.current[i] = el;
                }}
                accessibilityRole="button"
                accessibilityLabel={`Open ${block.label}`}
                onPress={() => expand(i)}
              >
                {({ pressed }) => (
                  // The block under way is shaded, as its week is inside.
                  <Box fill={pressed ? "fill" : isNow ? "fillLight" : "paper"} style={{ width: 305, height: 164 }}>
                    <AppText variant="label" align="center" style={{ marginTop: 4 }}>
                      {block.label}
                    </AppText>
                    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: space.xs }}>
                      <AppText variant="note">{formatDateRange(block.start, block.end)}</AppText>
                      <AppText variant="note">{formatCount(block.weeks.length, "week", "weeks")}</AppText>
                      <AppText variant="note" color={workouts ? colors.ink : colors.placeholder}>
                        {workouts ? formatCount(workouts, "workout", "workouts") : "Nothing planned"}
                      </AppText>
                    </View>
                  </Box>
                )}
              </Pressable>
            );
          })}

          {cycleEnd(cycle) < today && <PlanButton />}
          <DeleteCycle cycle={cycle} />
        </ScrollView>
      </SafeAreaView>

      {open && <ExpandedBlock block={blocks[open.block]} from={open.from} area={area} onClosed={closed} />}
    </View>
  );
}

function DeleteCycle({ cycle }: { cycle: Cycle }) {
  const log = useLog();
  const [confirm, setConfirm] = useState(false);
  const unplaced = log.unplacedCount(cycle);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => (confirm ? log.deleteCycle(cycle.id) : setConfirm(true))}
      style={{ alignItems: "center", gap: space.xs, padding: space.sm }}
    >
      <AppText variant="button" color={colors.danger}>
        {confirm ? "Tap again to delete" : "Delete cycle"}
      </AppText>
      {confirm && unplaced > 0 && (
        <AppText variant="note" align="center">
          Also removes {formatCount(unplaced, "workout", "workouts")} not on a day yet.
        </AppText>
      )}
    </Pressable>
  );
}
