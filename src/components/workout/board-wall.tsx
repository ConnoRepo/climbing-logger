import Svg, { Circle } from "react-native-svg";

import { Box } from "@/components/ui";
import { colors, holdColors } from "@/constants/theme";
import { boardSize } from "@/data/boards";
import { climbHolds, wallHolds, type Classic } from "@/data/classics";
import type { BoardSetup } from "@/data/types";

/** In inches, like the holds' positions. */
const DOT = 1;
const RING = 3.4;
const RING_WIDTH = 1.3;

type BoardWallProps = { board: BoardSetup; climb: Classic; mirrored: boolean };

/**
 * The wall as seen standing in front of it: a dot for every hold, and a ring around the
 * climb's in the colour each lights up. As large as fits the room it's given.
 */
export function BoardWall({ board, climb, mirrored }: BoardWallProps) {
  const { left, right, top } = boardSize(board.size);
  return (
    <Box
      accessible
      accessibilityLabel={`${climb.name} on the board, ${climb.holds.length} holds`}
      style={{ flex: 1, minHeight: 200 }}
    >
      {/* Heights count up from the floor, while SVG counts down from the top. */}
      <Svg width="100%" height="100%" viewBox={`${left} 0 ${right - left} ${top}`}>
        {wallHolds(board).map((h) => (
          <Circle key={h.id} cx={h.x} cy={top - h.y} r={DOT} fill={colors.graphDot} />
        ))}
        {climbHolds(board, climb, mirrored).map((h) => (
          <Circle
            key={h.id}
            cx={h.x}
            cy={top - h.y}
            r={RING}
            fill={colors.paper}
            fillOpacity={0}
            stroke={holdColors[h.role]}
            strokeWidth={RING_WIDTH}
          />
        ))}
      </Svg>
    </Box>
  );
}
