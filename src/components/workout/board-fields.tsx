import { View } from "react-native";

import { AppText, Pills, Stepper } from "@/components/ui";
import { space } from "@/constants/theme";
import { ANGLE, BOARD_SIZES, DEFAULT_BOARD, LAYOUTS } from "@/data/boards";
import type { BoardLayout, BoardSetup } from "@/data/types";

const LAYOUT_OPTIONS = (Object.keys(LAYOUTS) as BoardLayout[]).map((id) => ({ value: id, label: LAYOUTS[id].short }));
const SIZE_OPTIONS = BOARD_SIZES.map((s) => ({ value: String(s.id), label: s.label }));

/** The board's angle, in the 5° steps climbs are graded at. */
export function AngleStepper({ value, onChange }: { value: number; onChange: (angle: number) => void }) {
  return (
    <Stepper
      label="angle"
      unit="°"
      value={value}
      step={ANGLE.step}
      min={ANGLE.min}
      max={ANGLE.max}
      onChange={(angle) => onChange(Math.round(angle / ANGLE.step) * ANGLE.step)}
    />
  );
}

type BoardFieldsProps = { board: BoardSetup | undefined; onChange: (board: BoardSetup) => void };

/** Which board, its size and its angle. Goes inside a card. */
export function BoardFields({ board = DEFAULT_BOARD, onChange }: BoardFieldsProps) {
  return (
    <View style={{ gap: space.sm }}>
      <Pills options={LAYOUT_OPTIONS} selected={board.layout} onSelect={(layout) => onChange({ ...board, layout })} />
      <View style={{ gap: 4, alignItems: "center" }}>
        <AppText variant="note">Size (ft, high × wide)</AppText>
        <Pills options={SIZE_OPTIONS} selected={String(board.size)} onSelect={(size) => onChange({ ...board, size: Number(size) })} />
      </View>
      <View style={{ gap: 4, alignItems: "center" }}>
        <AppText variant="note">Angle</AppText>
        <AngleStepper value={board.angle} onChange={(angle) => onChange({ ...board, angle })} />
      </View>
    </View>
  );
}
