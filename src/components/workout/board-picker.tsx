import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";

import { AppText, Box, Button } from "@/components/ui";
import { borders, colors, space } from "@/constants/theme";
import { useBoardConnection } from "@/store/board-connection";

/** The boards found nearby, over the faded screen. Tap one to connect to its lights. */
export function BoardPicker({ onClose }: { onClose: () => void }) {
  const board = useBoardConnection();

  async function connect(id: string) {
    if (await board.connect(id)) onClose();
  }

  function cancel() {
    board.disconnect();
    onClose();
  }

  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={[StyleSheet.absoluteFill, { justifyContent: "center", padding: space.lg }]}
    >
      {/* Tapping anywhere else closes it. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        onPress={cancel}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.paper, opacity: 0.8 }]}
      />
      <Box style={{ gap: space.sm, paddingVertical: space.md }}>
        <AppText variant="label" align="center">
          {board.status === "connecting" ? "Connecting…" : board.error ? "Couldn't connect" : "Pick your board"}
        </AppText>
        <AppText variant="note" color={board.error ? colors.danger : colors.placeholder} align="center" style={{ paddingHorizontal: space.md }}>
          {board.error || "It lights up the climb you open. Boards only talk to one phone at a time."}
        </AppText>
        {board.status === "scanning" &&
          board.found.map((b) => (
            <Pressable
              key={b.id}
              accessibilityRole="button"
              accessibilityLabel={`Connect to ${b.label}`}
              onPress={() => connect(b.id)}
              style={({ pressed }) => ({
                padding: space.sm,
                borderTopWidth: borders.thin,
                borderColor: colors.ink,
                backgroundColor: pressed ? colors.fill : colors.paper,
              })}
            >
              <AppText variant="label" align="center">
                {b.label}
              </AppText>
            </Pressable>
          ))}
        {board.status === "scanning" && board.found.length === 0 && (
          <AppText variant="note" align="center">
            Looking…
          </AppText>
        )}
        <View style={{ flexDirection: "row", justifyContent: "center", gap: space.sm }}>
          <Button label="Cancel" style={{ width: 100 }} onPress={cancel} />
          {board.status === "off" && <Button label="Try again" style={{ width: 100 }} onPress={board.scan} />}
        </View>
      </Box>
    </Animated.View>
  );
}
