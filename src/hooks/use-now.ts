import { useEffect, useState } from "react";

const TICK_MS = 250;

/** The time in ms, re-rendering as it passes while `running`. The ticks only redraw: clocks work from saved times. */
export function useNow(running = true) {
  const [nowMs, setNowMs] = useState(Date.now);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNowMs(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, [running]);

  return nowMs;
}
