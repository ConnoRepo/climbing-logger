import { matchesSearch } from "@/lib/search";

import catalog from "./boards/tension.json";
import type { BoardLayout, BoardSetup } from "./types";

/** What a hold is for: start and finish with your hands, or only stand on it. */
export type HoldRole = "start" | "hand" | "finish" | "foot";

/** A climb the Tension Board app marks as a classic, at one angle or more. */
export type Classic = {
  id: string;
  name: string;
  setter: string;
  description: string;
  /** The wall sizes it fits on. */
  sizes: number[];
  holds: [hold: number, role: HoldRole][];
  /** The angles it's a classic at. */
  angles: Record<string, { grade: string; ascents: number }>;
};

type LayoutData = {
  /** Where each hold is, in inches from the bottom centre, and its mirror image on the other side. */
  holds: Record<string, [x: number, y: number, mirror: number | null]>;
  /** The light behind each hold, by wall size. */
  lights: Record<string, Record<string, number>>;
  climbs: Classic[];
};

/** Built by `npm run boards`. */
const LAYOUT_DATA = catalog.layouts as unknown as Record<BoardLayout, LayoutData>;

export function findClassic(layout: BoardLayout, id: string) {
  return LAYOUT_DATA[layout].climbs.find((c) => c.id === id);
}

/** Its number, for adding up V-points and sorting: 5 for "V5". */
export function gradeNumber(grade: string) {
  return Number(grade.slice(1));
}

/** The classics on this board at its angle, most climbed first. */
export function classicsOn({ layout, size, angle }: BoardSetup) {
  return LAYOUT_DATA[layout].climbs
    .filter((c) => c.angles[angle] && c.sizes.includes(size))
    .sort((a, b) => b.angles[angle].ascents - a.angles[angle].ascents);
}

/** Those matching both a search of their name and setter, and a grade (either can be empty). */
export function searchClassics(climbs: Classic[], angle: number, query: string, grade?: string) {
  return climbs.filter(
    (c) => (!grade || c.angles[angle].grade === grade) && matchesSearch(`${c.name} ${c.setter}`, query),
  );
}

/** The grades there are classics at, easiest first. */
export function gradesOf(climbs: Classic[], angle: number) {
  return [...new Set(climbs.map((c) => c.angles[angle].grade))].sort((a, b) => gradeNumber(a) - gradeNumber(b));
}

export type PlacedHold = { id: number; x: number; y: number };

/** Every hold on a wall. The ones a smaller wall lacks have no light on it. */
export function wallHolds({ layout, size }: Pick<BoardSetup, "layout" | "size">): PlacedHold[] {
  const { holds, lights } = LAYOUT_DATA[layout];
  return Object.keys(lights[size]).map((id) => ({ id: Number(id), x: holds[id][0], y: holds[id][1] }));
}

/** A climb's holds, or those of its mirror image, with the light behind each. */
export function climbHolds(
  { layout, size }: Pick<BoardSetup, "layout" | "size">,
  climb: Classic,
  mirrored: boolean,
): (PlacedHold & { role: HoldRole; light: number })[] {
  const { holds, lights } = LAYOUT_DATA[layout];
  return climb.holds.map(([hold, role]) => {
    const id = mirrored ? (holds[hold][2] ?? hold) : hold;
    return { id, x: holds[id][0], y: holds[id][1], role, light: lights[size][id] };
  });
}
