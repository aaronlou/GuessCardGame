import type { GameDifficulty } from "@cibudayi/shared";
import type { MatchState } from "../game/engine";
import { matchTotals, teamStats } from "../game/engine";

const STATS_KEY = "cibudayi.stats.v1";
const PREFS_KEY = "cibudayi.prefs.v1";
const SOUND_KEY = "cibudayi.sound.v1";

export interface HistoryEntry {
  id: string;
  playedAt: string;
  packName: string;
  teamNames: [string, string];
  scores: [number, number];
  totalCorrect: number;
  accuracy: number;
}

export interface LocalStats {
  games: number;
  totalCorrect: number;
  totalSkipped: number;
  bestTurnScore: number;
  bestStreak: number;
  history: HistoryEntry[];
}

export interface Preferences {
  teamNames: [string, string];
  roundsPerTeam: 1 | 2;
  duration: 60 | 90 | 120;
  difficulty: GameDifficulty;
}

export const DEFAULT_STATS: LocalStats = {
  games: 0,
  totalCorrect: 0,
  totalSkipped: 0,
  bestTurnScore: 0,
  bestStreak: 0,
  history: [],
};

export const DEFAULT_PREFERENCES: Preferences = {
  teamNames: ["番茄队", "青柠队"],
  roundsPerTeam: 2,
  duration: 90,
  difficulty: "classic",
};

const safeParse = <T>(raw: string | null, fallback: T): T => {
  if (!raw) return fallback;
  try {
    return { ...fallback, ...(JSON.parse(raw) as T) };
  } catch {
    return fallback;
  }
};

export const loadStats = (): LocalStats => {
  try {
    return safeParse(localStorage.getItem(STATS_KEY), DEFAULT_STATS);
  } catch {
    return DEFAULT_STATS;
  }
};

export const loadPreferences = (): Preferences => {
  try {
    const prefs = safeParse(localStorage.getItem(PREFS_KEY), DEFAULT_PREFERENCES);
    const names = Array.isArray(prefs.teamNames) && prefs.teamNames.length === 2
      ? prefs.teamNames
      : DEFAULT_PREFERENCES.teamNames;
    return {
      teamNames: [
        typeof names[0] === "string" && names[0].trim() ? names[0].slice(0, 8) : "番茄队",
        typeof names[1] === "string" && names[1].trim() ? names[1].slice(0, 8) : "青柠队",
      ],
      roundsPerTeam: prefs.roundsPerTeam === 1 ? 1 : 2,
      duration: prefs.duration === 60 || prefs.duration === 120 ? prefs.duration : 90,
      difficulty: ["easy", "classic", "spicy"].includes(prefs.difficulty)
        ? prefs.difficulty
        : "classic",
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
};

export const savePreferences = (prefs: Preferences): void => {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Keep playing even if storage is unavailable.
  }
};

export const loadSoundEnabled = (): boolean => {
  try {
    const raw = localStorage.getItem(SOUND_KEY);
    return raw === null ? true : raw === "on";
  } catch {
    return true;
  }
};

export const saveSoundEnabled = (enabled: boolean): void => {
  try {
    localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
  } catch {
    // Ignore storage failures.
  }
};

/** Records a finished match exactly once and returns the updated stats. */
export const recordMatch = (match: MatchState): LocalStats => {
  const existing = loadStats();
  if (existing.history.some((entry) => entry.id === match.id)) return existing;

  const scores = teamStats(match).map((team) => team.correct) as [number, number];
  const totals = matchTotals(match);
  const bestTurnScore = Math.max(...match.results.map((result) => result.correct.length), 0);
  const bestTurnStreak = Math.max(...match.results.map((result) => result.bestStreak), 0);
  const entry: HistoryEntry = {
    id: match.id,
    playedAt: new Date().toISOString(),
    packName: match.settings.pack.name,
    teamNames: match.settings.teamNames,
    scores,
    totalCorrect: totals.correct,
    accuracy: totals.accuracy,
  };

  const updated: LocalStats = {
    games: existing.games + 1,
    totalCorrect: existing.totalCorrect + totals.correct,
    totalSkipped: existing.totalSkipped + totals.skipped,
    bestTurnScore: Math.max(existing.bestTurnScore, bestTurnScore),
    bestStreak: Math.max(existing.bestStreak, bestTurnStreak),
    history: [entry, ...existing.history].slice(0, 20),
  };

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(updated));
  } catch {
    // Play on.
  }

  return updated;
};
