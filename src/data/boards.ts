import type { BoardLayout, BoardSetup } from "./types";

type LayoutInfo = {
  label: string;
  /** Short enough for a row's subtitle. */
  short: string;
  /** Its holds are symmetrical, so every climb can also be done as its mirror image. */
  mirrors: boolean;
};

export const LAYOUTS: Record<BoardLayout, LayoutInfo> = {
  "tb2-mirror": { label: "Tension Board 2 Mirror", short: "TB2 Mirror", mirrors: true },
  "tb2-spray": { label: "Tension Board 2 Spray", short: "TB2 Spray", mirrors: false },
};

/** A wall's size, by its id in the climb data, and its edges in inches from the bottom centre. */
type BoardSize = { id: number; label: string; left: number; right: number; top: number };

export const BOARD_SIZES: BoardSize[] = [
  { id: 10, label: "12 × 16", left: -92, right: 92, top: 144 },
  { id: 6, label: "12 × 12", left: -68, right: 68, top: 144 },
  { id: 8, label: "12 × 8", left: -44, right: 44, top: 144 },
  { id: 7, label: "10 × 12", left: -68, right: 68, top: 120 },
  { id: 9, label: "10 × 8", left: -44, right: 44, top: 120 },
];

export function boardSize(id: number) {
  return BOARD_SIZES.find((s) => s.id === id)!;
}

/** The angles a board is set to, in degrees past vertical. */
export const ANGLE = { step: 5, min: 0, max: 65 };

export const DEFAULT_BOARD: BoardSetup = { layout: "tb2-mirror", size: 6, angle: 40 };
