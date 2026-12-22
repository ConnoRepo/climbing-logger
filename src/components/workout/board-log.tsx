import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";

import { AppText, Box, Checkbox } from "@/components/ui";
import { borders, colors, space } from "@/constants/theme";
import { loggedClimbs } from "@/data/climbs";
import { formatCount, formatDuration } from "@/data/format";
import type { Session } from "@/data/types";
import { formatTime } from "@/lib/dates";
import { useLog } from "@/store/log";

/** Tall enough for about three climbs; it grows into any room its card is given. */
const LIST_HEIGHT = 190;

/**
 * What a board session added up to, then each climb in the order it was logged. The box marks
 * a climb as sent; tapping its name opens it to fix its tries, write notes or delete it.
 */
export function BoardLog({ session }: { session: Session }) {
  const log = useLog();
  const climbs = loggedClimbs(session);
  const stats = log.climbStats(session);

  const facts = [
    { label: "V-points", value: String(stats.points) },
    { label: "Sends", value: String(stats.sends) },
    { label: "Max grade", value: stats.maxGrade ?? "–" },
    { label: "Flashes", value: String(stats.flashes) },
    { label: "Tries", value: String(stats.tries) },
    // One climb has no first-to-last time.
    { label: "First to last", value: climbs.length > 1 ? formatDuration(stats.seconds) : "–" },
  ];

  return (
    <Box style={{ flexGrow: 1, flexShrink: 1, padding: space.sm, gap: space.sm }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.xs }}>
        {facts.map((f) => (
          <View key={f.label} accessible style={{ width: "33.33%", alignItems: "center" }}>
            <AppText variant="label">{f.value}</AppText>
            <AppText variant="note" color={colors.placeholder}>
              {f.label}
            </AppText>
          </View>
        ))}
      </View>

      {stats.byGrade.length > 0 && (
        <AppText variant="note" align="center">
          {stats.byGrade.map((g) => `${g.sends} × ${g.grade}`).join(" · ")}
        </AppText>
      )}

      {climbs.length === 0 ? (
        <View style={{ height: LIST_HEIGHT, flexGrow: 1, flexShrink: 1, justifyContent: "center" }}>
          <AppText variant="note" color={colors.placeholder} align="center">
            No climbs logged yet.{"\n"}Start to pick from the classics.
          </AppText>
        </View>
      ) : (
        // Edge to edge inside the card, so a tick spilling out of its box isn't clipped.
        <ScrollView style={{ height: LIST_HEIGHT, flexGrow: 1, flexShrink: 1, marginHorizontal: -space.sm }} nestedScrollEnabled>
          {climbs.map((set) => (
            <View
              key={set.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: space.sm,
                paddingVertical: space.xs,
                paddingLeft: space.sm,
                paddingRight: space.md,
                borderTopWidth: borders.hairline,
                borderTopColor: colors.fill,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open ${set.climb.name}`}
                onPress={() =>
                  router.push({ pathname: "/climb/[id]", params: { id: set.climb.climbId, session: session.id, logged: set.id } })
                }
                style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.5 : 1 })}
              >
                <AppText variant="button" numberOfLines={1}>
                  {set.climb.name}
                </AppText>
                <AppText variant="note" color={colors.placeholder} numberOfLines={1}>
                  {[
                    set.climb.grade,
                    `${set.climb.angle}°`,
                    ...(set.climb.mirrored ? ["mirrored"] : []),
                    formatCount(set.climb.tries, "try", "tries"),
                    formatTime(set.climb.loggedAt),
                  ].join(" · ")}
                </AppText>
              </Pressable>
              <Checkbox
                checked={set.done}
                label={`${set.climb.name} sent`}
                onChange={(sent) => log.updateClimb(session.id, set.id, { sent })}
              />
            </View>
          ))}
        </ScrollView>
      )}
    </Box>
  );
}
