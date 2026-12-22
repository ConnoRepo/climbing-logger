import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";

import { AppText, Box, Checkbox, Pills, TextField } from "@/components/ui";
import { borders, colors, space } from "@/constants/theme";
import { classicsOn, gradesOf, searchClassics } from "@/data/classics";
import { loggedClimbs } from "@/data/climbs";
import type { BoardSetup, Session } from "@/data/types";
import { useLog } from "@/store/log";

import { AngleStepper } from "./board-fields";

/**
 * The classics at the board's angle, most climbed first, narrowed by a search and a grade.
 * Ones sent in this session are ticked. Tapping one opens it.
 */
export function ClassicsList({ session, board }: { session: Session; board: BoardSetup }) {
  const log = useLog();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string>();
  const { layout, size, angle } = board;

  const classics = useMemo(() => classicsOn({ layout, size, angle }), [layout, size, angle]);
  const grades = useMemo(() => gradesOf(classics, angle), [classics, angle]);
  // A grade picked at another angle may have no classics at this one.
  const grade = picked && grades.includes(picked) ? picked : undefined;
  const results = searchClassics(classics, angle, query, grade);

  const sentNow = new Set(loggedClimbs(session).flatMap((set) => (set.done ? [set.climb.climbId] : [])));
  const sentEver = log.sentClimbs();

  return (
    <Box style={{ flex: 1, minHeight: 200 }}>
      <View style={{ padding: space.sm, gap: space.xs }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder="Search classics"
            accessibilityLabel="Search classics"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="always"
            style={{ flex: 1 }}
          />
          <AngleStepper value={angle} onChange={(a) => log.setSessionBoard(session.id, { ...board, angle: a })} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Tapping the selected grade again goes back to every grade. */}
          <Pills
            wrap={false}
            options={grades.map((g) => ({ value: g, label: g }))}
            selected={grade}
            onSelect={(g) => setPicked(g === grade ? undefined : g)}
          />
        </ScrollView>
      </View>

      <FlatList
        data={results}
        extraData={session.sets}
        keyExtractor={(c) => c.id}
        renderItem={({ item: c }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open ${c.name}, ${c.angles[angle].grade}`}
            onPress={() => router.push({ pathname: "/climb/[id]", params: { id: c.id, session: session.id } })}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: space.sm,
              height: 54,
              paddingLeft: space.sm,
              paddingRight: space.md,
              borderTopWidth: borders.hairline,
              borderTopColor: colors.fill,
              backgroundColor: pressed ? colors.fillFaint : colors.paper,
            })}
          >
            <AppText variant="label" style={{ width: 44 }}>
              {c.angles[angle].grade}
            </AppText>
            <View style={{ flex: 1 }}>
              <AppText variant="button" numberOfLines={1}>
                {c.name}
              </AppText>
              <AppText variant="note" color={colors.placeholder} numberOfLines={1}>
                {sentEver.has(c.id) && !sentNow.has(c.id) ? `Sent before · ${c.setter}` : c.setter}
              </AppText>
            </View>
            {/* Only shows the tick: the row is one button, so taps go through it. */}
            {sentNow.has(c.id) && (
              <View pointerEvents="none">
                <Checkbox checked label="Sent" color={colors.check} />
              </View>
            )}
          </Pressable>
        )}
        ListEmptyComponent={
          <AppText variant="note" color={colors.placeholder} align="center" style={{ padding: space.md }}>
            {classics.length ? "No classics match" : `No classics at ${angle}° on this wall`}
          </AppText>
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      />
    </Box>
  );
}
