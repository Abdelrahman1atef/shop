import { useEffect, useState } from "react";

/**
 * The clock a countdown reads.
 *
 * A dispatch countdown is the one thing on a screen that changes while the person is looking at
 * it, so it needs a clock rather than the moment the screen happened to render. Thirty seconds is
 * close enough to a minute for a countdown that is shown in hours and minutes, and far enough
 * apart to cost nothing.
 */
export function useNow(intervalMs = 30_000): string {
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
