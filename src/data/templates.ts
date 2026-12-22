import { matchesSearch } from "@/lib/search";

import { newId, now } from "./ids";
import { MEASURES } from "./measures";
import type { Category, Measure, Prescription, WorkoutTemplate } from "./types";

/** A fresh plan with the measure's sensible defaults. */
export function newPrescription(measure: Measure): Prescription {
  return { measure, ...MEASURES[measure].defaults };
}

export function newTemplate(category: Category, name: string, prescription: Prescription, id = newId()): WorkoutTemplate {
  const ts = now();
  return { id, name, category, prescription, deletedAt: null, createdAt: ts, updatedAt: ts };
}

/**
 * The workouts matching both a search and a category (either can be empty), alphabetical.
 */
export function searchTemplates(templates: WorkoutTemplate[], query: string, category?: Category) {
  return templates
    .filter((t) => !category || t.category === category)
    .filter((t) => matchesSearch(t.name, query))
    .sort((a, b) => a.name.localeCompare(b.name));
}
