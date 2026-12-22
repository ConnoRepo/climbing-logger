import { useState } from "react";
import { View } from "react-native";

import { DEFAULT_BOARD } from "@/data/boards";
import { loggedClimbs, restingSince } from "@/data/climbs";
import { formatElapsed } from "@/data/format";
import { KIND_LABEL } from "@/data/sessions";
import { useNow } from "@/hooks/use-now";
import { useBoardConnection } from "@/store/board-connection";
import { useLog } from "@/store/log";

import { BoardLog } from "./board-log";
import { BoardPicker } from "./board-picker";
import { ClassicsList } from "./classics-list";
import { TimerLayout, type TimerProps } from "./timer-layout";

/**
 * A board session under way: a clock of the rest since the last climb, which logging one starts
 * again, and the classics to pick from under it. Connect lights each climb opened up on the wall. Finish
 * goes to the review, like any other workout.
 */
export function BoardTimer({ session }: TimerProps) {
  const log = useLog();
  const board = useBoardConnection();
  const [finished, setFinished] = useState(false);
  const [picking, setPicking] = useState(false);
  const connected = board.status === "connected";
  const [openedMs] = useState(Date.now);
  const nowMs = useNow(!finished);
  // Just after a climb is logged, the last tick is still from before it.
  const restMs = Math.max(0, nowMs - restingSince(session, openedMs));

  return (
    <View style={{ flex: 1 }}>
      <TimerLayout
        session={session}
        logLabel={KIND_LABEL.board}
        finished={finished}
        panel={{
          fill: "go",
          clock: formatElapsed(restMs),
          caption: loggedClimbs(session).length ? "Rest since last climb" : "Since you started",
        }}
        body={
          finished ? (
            <BoardLog session={session} />
          ) : (
            <ClassicsList session={session} board={session.prescription.board ?? DEFAULT_BOARD} />
          )
        }
        controls={[
          // Left out where Bluetooth isn't available, rather than always faded.
          ...(board.canConnect
            ? [
                {
                  label: connected ? "Disconnect" : "Connect",
                  onPress: () => {
                    if (connected) return void board.disconnect();
                    setPicking(true);
                    board.scan();
                  },
                },
              ]
            : []),
          {
            label: "Finish",
            onPress: () => {
              log.setSessionDone(session.id, true);
              setFinished(true);
              board.disconnect();
            },
          },
        ]}
      />
      {picking && <BoardPicker onClose={() => setPicking(false)} />}
    </View>
  );
}
