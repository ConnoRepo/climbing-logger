import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppText, Box, Button, Stepper } from "@/components/ui";
import { WeekNav } from "@/components/week/week-nav";
import { colors, space } from "@/constants/theme";
import { cycleEnd, DEFAULT_BLOCK, DEFAULT_BLOCKS, MAX_BLOCK_WEEKS, MAX_BLOCKS, totalWeeks } from "@/data/cycles";
import { formatCount } from "@/data/format";
import type { Block } from "@/data/types";
import { addDays, formatDateRange, formatWeek, toKey, weekStart } from "@/lib/dates";
import { useLog } from "@/store/log";

/** Sets up a training cycle: how many blocks, how long each is, and the week it starts. */
export default function NewCycle() {
  const log = useLog();
  const today = toKey(new Date());
  const thisWeek = weekStart(today);
  const [blocks, setBlocks] = useState<Block[]>(DEFAULT_BLOCKS);
  // Starts with the next full week: this one if it's Sunday.
  const [startDate, setStartDate] = useState(() => (today === thisWeek ? today : addDays(thisWeek, 7)));
  const shape = { startDate, blocks };

  const setCount = (value: number) => {
    const count = Math.round(value);
    setBlocks((prev) => Array.from({ length: count }, (_, i) => prev[i] ?? DEFAULT_BLOCK));
  };
  const setWeeks = (index: number, value: number) =>
    setBlocks((prev) => prev.map((b, i) => (i === index ? { ...b, weeks: Math.round(value) } : b)));

  function create() {
    log.createCycle(startDate, blocks);
    router.back();
  }

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: colors.paper }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: space.md, paddingTop: space.xs }}>
        <Button label="Cancel" style={{ width: 100 }} onPress={() => router.back()} />
        <Button label="Create" style={{ width: 100 }} onPress={create} />
      </View>

      <ScrollView
        contentContainerStyle={{ padding: space.md, gap: space.md }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={{ gap: space.xs }}>
          <AppText variant="header" align="center">
            New Cycle
          </AppText>
          <AppText variant="note" align="center">
            {formatCount(totalWeeks(shape), "week", "weeks")} · {formatDateRange(startDate, cycleEnd(shape))}
          </AppText>
        </View>

        <Box style={{ padding: space.md, gap: space.sm }}>
          <AppText variant="label" align="center">
            First week
          </AppText>
          <WeekNav
            label={formatWeek(startDate)}
            onPrevious={startDate > thisWeek ? () => setStartDate(addDays(startDate, -7)) : undefined}
            onNext={() => setStartDate(addDays(startDate, 7))}
          />
        </Box>

        <Box style={{ padding: space.md, gap: space.md }}>
          <Row label="Blocks">
            <Stepper label="blocks" value={blocks.length} min={1} max={MAX_BLOCKS} onChange={setCount} />
          </Row>
          {blocks.map((b, i) => (
            <Row key={i} label={`Block ${i + 1} weeks`}>
              <Stepper
                label={`weeks in Block ${i + 1}`}
                value={b.weeks}
                min={1}
                max={MAX_BLOCK_WEEKS}
                onChange={(weeks) => setWeeks(i, weeks)}
              />
            </Row>
          ))}
        </Box>
      </ScrollView>
    </SafeAreaView>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <AppText variant="button">{label}</AppText>
      {children}
    </View>
  );
}
