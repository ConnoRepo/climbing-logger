import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";

import { AppText, Box, Checkbox, GhostCheck, Pills, TextField } from "@/components/ui";
import { borders, colors, space } from "@/constants/theme";
import { classicsOn, gradesOf, searchClassics, type Classic } from "@/data/classics";
import { loggedClimbs } from "@/data/climbs";
import type { BoardSetup, Session } from "@/data/types";
import { useLog } from "@/store/log";

import { AngleStepper } from "./board-fields";
import { FactGrid } from "./fact-grid";

/**
 * What the session adds up to so far, then the classics at the board's angle, most climbed first,
 * narrowed by a search and a grade. Ones sent at this angle are ticked: in green if it was in this
 * session, faintly if it was in another. Tapping one opens it.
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

  const sentNow = new Set(
    loggedClimbs(session).flatMap(({ done, climb }) => (done && climb.angle === angle ? [climb.climbId] : [])),
  );
  const sentElsewhere = log.sentElsewhere(session);

  const stats = log.climbStats(session);
  const facts = [
    { label: "Points", value: String(stats.points) },
    { label: "New points", value: String(stats.newPoints) },
    { label: "Sends", value: String(stats.sends) },
    { label: "Max", value: stats.maxGrade ?? "–" },
  ];

  /** What's under a climb's name: other angles it was sent at, then who set it. */
  function details(c: Classic) {
    const angles = [...(sentElsewhere.get(c.id) ?? [])].filter((a) => a !== angle).sort((a, b) => a - b);
    return [...(angles.length ? [`Sent at ${angles.map((a) => `${a}°`).join(", ")}`] : []), c.setter].join(" · ");
  }

  return (
    <Box style={{ flex: 1, minHeight: 200 }}>
      <View style={{ padding: space.sm, gap: space.xs }}>
        <FactGrid facts={facts} columns={4} />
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
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
            <AppText variant="note">Angle</AppText>
            <AngleStepper value={angle} onChange={(a) => log.setSessionBoard(session.id, { ...board, angle: a })} />
          </View>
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
        renderItem={({ item: c }) => {
          const now = sentNow.has(c.id);
          const before = !now && !!sentElsewhere.get(c.id)?.has(angle);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${c.name}, ${c.angles[angle].grade}${now ? ", sent" : before ? ", sent before" : ""}`}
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
                  {details(c)}
                </AppText>
              </View>
              {/* Only shows the tick: the row is one button, so taps go through it. */}
              {(now || before) && (
                <View pointerEvents="none">{now ? <Checkbox checked label="Sent" color={colors.check} /> : <GhostCheck />}</View>
              )}
            </Pressable>
          );
        }}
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
