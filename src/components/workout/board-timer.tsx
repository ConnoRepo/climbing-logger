import { useState } from "react";

import { DEFAULT_BOARD } from "@/data/boards";
import { formatCount } from "@/data/format";
import { KIND_LABEL } from "@/data/sessions";
import { useLog } from "@/store/log";

import { BoardLog } from "./board-log";
import { ClassicsList } from "./classics-list";
import { TimerLayout, type TimerProps } from "./timer-layout";

/**
 * A board session under way: V-points so far where other workouts have their clock, and the
 * classics to pick from under it. Finish goes to the review, like any other workout.
 */
export function BoardTimer({ session }: TimerProps) {
  const log = useLog();
  const [finished, setFinished] = useState(false);
  const { points, sends, maxGrade } = log.climbStats(session);

  return (
    <TimerLayout
      session={session}
      logLabel={KIND_LABEL.board}
      finished={finished}
      panel={{
        fill: "go",
        clock: String(points),
        caption: ["V-points", formatCount(sends, "send", "sends"), ...(maxGrade ? [`max ${maxGrade}`] : [])].join(" · "),
      }}
      body={
        finished ? (
          <BoardLog session={session} />
        ) : (
          <ClassicsList session={session} board={session.prescription.board ?? DEFAULT_BOARD} />
        )
      }
      controls={[
        {
          label: "Finish",
          onPress: () => {
            log.setSessionDone(session.id, true);
            setFinished(true);
          },
        },
      ]}
    />
  );
}
