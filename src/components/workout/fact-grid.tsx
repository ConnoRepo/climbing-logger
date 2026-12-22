import { View } from "react-native";

import { AppText } from "@/components/ui";
import { colors, space } from "@/constants/theme";

type FactGridProps = { facts: { label: string; value: string }[]; columns: number };

/** Numbers with what they are under each, in rows of `columns`. */
export function FactGrid({ facts, columns }: FactGridProps) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", rowGap: space.xs }}>
      {facts.map((f) => (
        // Rounded down, so a row's widths never add up to more than it has.
        <View key={f.label} accessible style={{ width: `${Math.floor(100 / columns)}%`, alignItems: "center" }}>
          <AppText variant="label">{f.value}</AppText>
          <AppText variant="note" color={colors.placeholder}>
            {f.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}
