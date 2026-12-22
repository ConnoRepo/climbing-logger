import { Button } from "@/components/ui";
import { borders, colors } from "@/constants/theme";

/** Compact, so whatever is above it gets the room. */
const START_HEIGHT = 60;

/** The big green button along the bottom of a workout: Start, or Continue once it's under way. */
export function StartButton({ started, onPress }: { started: boolean; onPress: () => void }) {
  return (
    <Button
      label={started ? "Continue" : "Start"}
      variant="fill"
      textVariant="header"
      style={{ width: "85%", height: START_HEIGHT, backgroundColor: colors.go, borderWidth: borders.thick, borderColor: colors.ink }}
      onPress={onPress}
    />
  );
}
