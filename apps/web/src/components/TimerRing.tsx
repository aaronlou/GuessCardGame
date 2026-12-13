import { cn, formatClock } from "../lib/utils";

interface TimerRingProps {
  remainingMs: number;
  totalMs: number;
  paused?: boolean;
  size?: "md" | "lg";
}

const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const TimerRing = ({ remainingMs, totalMs, paused = false, size = "md" }: TimerRingProps) => {
  const seconds = Math.ceil(remainingMs / 1000);
  const ratio = totalMs <= 0 ? 0 : Math.max(0, Math.min(1, remainingMs / totalMs));
  const urgent = seconds <= 10;
  const offset = CIRCUMFERENCE * (1 - ratio);

  return (
    <div
      className={cn("timer-ring", `timer-ring--${size}`, urgent && "is-urgent", paused && "is-paused")}
      role="timer"
      aria-label={`剩余 ${seconds} 秒`}
    >
      <svg viewBox="0 0 104 104" className="timer-ring__svg" aria-hidden>
        <circle className="timer-ring__track" cx="52" cy="52" r={RADIUS} />
        <circle
          className="timer-ring__progress"
          cx="52"
          cy="52"
          r={RADIUS}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="timer-ring__time">
        <strong>{seconds}</strong>
        <span>{paused ? "暂停" : "秒"}</span>
      </div>
      <span className="sr-only">{formatClock(remainingMs)}</span>
    </div>
  );
};
