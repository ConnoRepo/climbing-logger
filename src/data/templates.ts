import { matchesSearch } from "@/lib/search";

import { newId, now } from "./ids";
import { MEASURES } from "./measures";
import type { AppData, Category, Measure, Prescription, WorkoutTemplate } from "./types";

/** A fresh plan with the measure's sensible defaults. */
export function newPrescription(measure: Measure): Prescription {
  return { measure, ...MEASURES[measure].defaults };
}

export function newTemplate(category: Category, name: string, prescription: Prescription, id = newId()): WorkoutTemplate {
  const ts = now();
  return { id, name, category, prescription, deletedAt: null, createdAt: ts, updatedAt: ts };
}

/** The starter workout for climbing on a board. */
export function newBoardSession() {
  return newTemplate("climbing", MEASURES.board.label, newPrescription("board"));
}

/** Data from before Board Session was a starter workout, with one added unless there's already one of that name. */
export function withBoardSession(data: AppData): AppData {
  const board = newBoardSession();
  const exists = data.templates.some((t) => !t.deletedAt && t.name === board.name && t.prescription.measure === "board");
  return exists ? data : { ...data, templates: [...data.templates, board] };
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
