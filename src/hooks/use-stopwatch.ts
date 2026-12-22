import { elapsedMs } from "@/data/sessions";
import type { Session } from "@/data/types";

import { useNow } from "./use-now";

/**
 * Time on a stopwatch session's clock, re-rendering while it runs. The time
 * comes from the saved session and the wall clock.
 */
export function useStopwatch(session: Session) {
  const running = !!session.runningSince;
  const nowMs = useNow(running);

  // A stopped clock doesn't depend on the time, so a stale nowMs is fine then.
  return { running, elapsedMs: elapsedMs(session, nowMs) };
}
