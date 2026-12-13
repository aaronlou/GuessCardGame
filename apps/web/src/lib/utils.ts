export const cn = (...values: Array<string | false | null | undefined>): string =>
  values.filter(Boolean).join(" ");

export const formatClock = (milliseconds: number): string => {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

export const formatShortDate = (iso: string): string => {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric" }).format(date);
};

export const randomId = (): string => {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `match-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

export const teamColorFallback = ["#D9542F", "#2E6D5C"] as const;

export const teamNameFallback = ["番茄队", "青柠队"] as const;

export const clampTeamName = (name: string): string => name.trim().slice(0, 8);
