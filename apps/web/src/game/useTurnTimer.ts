import { useEffect, useRef, useState } from "react";

interface TurnTimerOptions {
  durationMs: number;
  running: boolean;
  onExpire: () => void;
}

interface TurnTimerResult {
  remainingMs: number;
  isUrgent: boolean;
}

/** Wall-clock based countdown so pauses and tab throttling cannot drift the round. */
export const useTurnTimer = ({ durationMs, running, onExpire }: TurnTimerOptions): TurnTimerResult => {
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const remainingRef = useRef(durationMs);
  const deadlineRef = useRef<number | null>(null);
  const expiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    remainingRef.current = durationMs;
    deadlineRef.current = null;
    expiredRef.current = false;
    setRemainingMs(durationMs);
  }, [durationMs]);

  useEffect(() => {
    if (!running || expiredRef.current) return;
    if (remainingRef.current <= 0) return;

    deadlineRef.current = performance.now() + remainingRef.current;
    const interval = window.setInterval(() => {
      const deadline = deadlineRef.current;
      if (deadline === null) return;
      const left = Math.max(0, deadline - performance.now());
      remainingRef.current = left;
      setRemainingMs(left);
      if (left <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        window.clearInterval(interval);
        onExpireRef.current();
      }
    }, 100);

    return () => {
      window.clearInterval(interval);
      if (deadlineRef.current !== null) {
        remainingRef.current = Math.max(0, deadlineRef.current - performance.now());
        deadlineRef.current = null;
      }
    };
  }, [running]);

  return { remainingMs, isUrgent: remainingMs <= 10_000 };
};
