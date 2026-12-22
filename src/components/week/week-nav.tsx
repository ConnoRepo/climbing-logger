import { Pressable, View } from "react-native";

import { AppText } from "@/components/ui";
import { space } from "@/constants/theme";

type WeekNavProps = {
  label: string;
  /** Left out when there's no earlier week to go to. */
  onPrevious?: () => void;
  onNext: () => void;
};

/** ‹ Sep 20 – 26 › */
export function WeekNav({ label, onPrevious, onNext }: WeekNavProps) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <NavArrow symbol="‹" label="Previous week" onPress={onPrevious} />
      <AppText variant="label">{label}</AppText>
      <NavArrow symbol="›" label="Next week" onPress={onNext} />
    </View>
  );
}

function NavArrow({ symbol, label, onPress }: { symbol: string; label: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={12}
      style={({ pressed }) => ({ paddingHorizontal: space.xs, opacity: !onPress ? 0.2 : pressed ? 0.4 : 1 })}
    >
      <AppText variant="heading">{symbol}</AppText>
    </Pressable>
  );
}
