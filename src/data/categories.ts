import { MEASURES } from "./measures";
import type { Category, Measure } from "./types";

type CategoryInfo = {
  id: Category;
  label: string;
  /** The options offered for a workout in this category, which can switch between them; the first is the default. */
  measures: Measure[];
  /** Workouts of their own that are only listed under this category: never switched to or from. */
  separate: Measure[];
};

/**
 * In display order. Climbing is time on the wall, with board sessions as a workout of their own;
 * hangboard work is Fingers: repeaters (intervals), max hangs (time) and weighted pick-ups (reps).
 */
export const CATEGORIES: CategoryInfo[] = [
  { id: "climbing", label: "Climbing", measures: ["climbs", "stopwatch"], separate: ["board"] },
  { id: "fingers", label: "Fingers", measures: ["intervals", "time", "reps"], separate: [] },
  { id: "workout", label: "Workout", measures: ["reps", "time"], separate: [] },
  { id: "mobility", label: "Mobility", measures: ["time", "reps"], separate: [] },
];

export function categoryInfo(id: Category) {
  return CATEGORIES.find((c) => c.id === id)!;
}

/** The measures a workout can be switched between, its own included. */
export function switchableMeasures(category: Category, measure: Measure): Measure[] {
  const { measures, separate } = categoryInfo(category);
  return separate.includes(measure) ? [measure] : measures;
}

/** A kind of workout that can be made: "Climbing", "Board Session", "Fingers"… */
export type NewWorkoutOption = { category: Category; measure: Measure; label: string };

/** Every kind of workout that can be made, or just a category's: its usual one, then its separate ones. */
export function newWorkoutOptions(category?: Category): NewWorkoutOption[] {
  return CATEGORIES.filter((c) => !category || c.id === category).flatMap((c) => [
    { category: c.id, measure: c.measures[0], label: c.label },
    ...c.separate.map((measure) => ({ category: c.id, measure, label: MEASURES[measure].label })),
  ]);
}
