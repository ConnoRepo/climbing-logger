import { Image } from "expo-image";

import type { Category, Measure } from "@/data/types";

// Exported unchanged from the Figma file (Simple Design System icons).
const sources = {
  calendar: require("@/assets/icons/calendar.svg"),
  home: require("@/assets/icons/home.svg"),
  image: require("@/assets/icons/image.svg"),
  link: require("@/assets/icons/link.svg"),
  loader: require("@/assets/icons/loader.svg"),
  // Not in Figma: Feather "user", drawn to match the tab icons.
  user: require("@/assets/icons/user.svg"),
  // Not in Figma: an open hand for Fingers, drawn to match the set above.
  fingers: require("@/assets/icons/fingers.svg"),
  // Not in Figma: a leaning board with its holds, drawn to match the set above.
  board: require("@/assets/icons/board.svg"),
  // Not in Figma: Feather "trash-2", drawn to match the set above, in white.
  trash: require("@/assets/icons/trash.svg"),
};

export type IconName = keyof typeof sources;

/** Each workout category's icon. */
const CATEGORY_ICONS: Record<Category, IconName> = {
  climbing: "image",
  fingers: "fingers",
  workout: "link",
  mobility: "loader",
};

/** Measures that are a workout of their own (`separate` in CATEGORIES), so have their own icon. */
const MEASURE_ICONS: Partial<Record<Measure, IconName>> = { board: "board" };

export function workoutIcon(category: Category, measure: Measure): IconName {
  return MEASURE_ICONS[measure] ?? CATEGORY_ICONS[category];
}

export function Icon({ name, size = 48 }: { name: IconName; size?: number }) {
  return <Image source={sources[name]} style={{ width: size, height: size }} contentFit="contain" />;
}
