import type { GameDifficulty, GameWord, PackMeta } from "@cibudayi/shared";

export type TeamIndex = 0 | 1;
export type MatchPhase = "handoff" | "playing" | "turnResult" | "matchResult";

export interface MatchSettings {
  pack: PackMeta;
  teamNames: [string, string];
  roundsPerTeam: 1 | 2;
  duration: 60 | 90 | 120;
  difficulty: GameDifficulty;
}

export interface TurnSlot {
  index: number;
  team: TeamIndex;
  round: number;
}

export interface TurnResult {
  team: TeamIndex;
  round: number;
  correct: GameWord[];
  skipped: GameWord[];
  bestStreak: number;
  reason: "timeout" | "manual";
}

export interface MatchState {
  id: string;
  settings: MatchSettings;
  words: GameWord[];
  cursor: number;
  schedule: TurnSlot[];
  turnIndex: number;
  phase: MatchPhase;
  turnCorrect: GameWord[];
  turnSkipped: GameWord[];
  streak: number;
  bestStreak: number;
  results: TurnResult[];
}

export type MatchAction =
  | { type: "start"; id: string; settings: MatchSettings; words: GameWord[] }
  | { type: "begin" }
  | { type: "correct" }
  | { type: "skip" }
  | { type: "endTurn"; reason?: "timeout" | "manual" }
  | { type: "nextTurn" }
  | { type: "reveal" }
  | { type: "appendWords"; matchId: string; words: GameWord[] }
  | { type: "reset" };

export const buildSchedule = (roundsPerTeam: 1 | 2): TurnSlot[] => {
  const schedule: TurnSlot[] = [];
  for (let round = 1; round <= roundsPerTeam; round += 1) {
    schedule.push({ index: schedule.length, team: 0, round });
    schedule.push({ index: schedule.length, team: 1, round });
  }
  return schedule;
};

export const createMatchState = (settings: MatchSettings, words: GameWord[], id: string): MatchState => ({
  id,
  settings,
  words,
  cursor: 0,
  schedule: buildSchedule(settings.roundsPerTeam),
  turnIndex: 0,
  phase: "handoff",
  turnCorrect: [],
  turnSkipped: [],
  streak: 0,
  bestStreak: 0,
  results: [],
});

export const matchReducer = (state: MatchState | null, action: MatchAction): MatchState | null => {
  if (action.type === "reset") return null;
  if (action.type === "start") {
    return createMatchState(action.settings, action.words, action.id);
  }
  if (!state) return state;

  switch (action.type) {
    case "begin":
      if (state.phase !== "handoff") return state;
      return { ...state, phase: "playing" };

    case "correct": {
      if (state.phase !== "playing" || state.words.length === 0) return state;
      const word = state.words[state.cursor];
      if (!word) return state;
      const streak = state.streak + 1;
      return {
        ...state,
        cursor: state.cursor + 1,
        turnCorrect: [...state.turnCorrect, word],
        streak,
        bestStreak: Math.max(state.bestStreak, streak),
      };
    }

    case "skip": {
      if (state.phase !== "playing" || state.words.length === 0) return state;
      const word = state.words[state.cursor];
      if (!word) return state;
      return {
        ...state,
        cursor: state.cursor + 1,
        turnSkipped: [...state.turnSkipped, word],
        streak: 0,
      };
    }

    case "endTurn": {
      if (state.phase !== "playing") return state;
      const slot = state.schedule[state.turnIndex];
      if (!slot) return state;
      const result: TurnResult = {
        team: slot.team,
        round: slot.round,
        correct: state.turnCorrect,
        skipped: state.turnSkipped,
        bestStreak: state.bestStreak,
        reason: action.reason ?? "manual",
      };
      return { ...state, phase: "turnResult", results: [...state.results, result] };
    }

    case "nextTurn": {
      if (state.phase !== "turnResult") return state;
      if (state.turnIndex >= state.schedule.length - 1) return state;
      return {
        ...state,
        turnIndex: state.turnIndex + 1,
        phase: "handoff",
        turnCorrect: [],
        turnSkipped: [],
        streak: 0,
        bestStreak: 0,
      };
    }

    case "reveal":
      if (state.phase !== "turnResult") return state;
      return { ...state, phase: "matchResult" };

    case "appendWords": {
      if (action.matchId !== state.id || state.phase === "matchResult") return state;
      const seen = new Set(state.words.map((word) => word.word));
      const fresh = action.words.filter((word) => !seen.has(word.word));
      if (fresh.length === 0) return state;
      return { ...state, words: [...state.words, ...fresh] };
    }

    default:
      return state;
  }
};

export const currentSlot = (state: MatchState): TurnSlot | undefined =>
  state.schedule[state.turnIndex];

export const currentCard = (state: MatchState): GameWord | undefined =>
  state.words.length === 0 || state.cursor >= state.words.length
    ? undefined
    : state.words[state.cursor];

export const teamScores = (state: MatchState): [number, number] => {
  const scores: [number, number] = [0, 0];
  for (const result of state.results) {
    scores[result.team] += result.correct.length;
  }
  if (state.phase === "playing") {
    const slot = currentSlot(state);
    if (slot) scores[slot.team] += state.turnCorrect.length;
  }
  return scores;
};

export const teamStats = (state: MatchState) => {
  const stats = [
    { correct: 0, skipped: 0, bestStreak: 0, turns: 0 },
    { correct: 0, skipped: 0, bestStreak: 0, turns: 0 },
  ];
  for (const result of state.results) {
    const target = stats[result.team];
    target.correct += result.correct.length;
    target.skipped += result.skipped.length;
    target.bestStreak = Math.max(target.bestStreak, result.bestStreak);
    target.turns += 1;
  }
  return stats;
};

export const matchTotals = (state: MatchState) => {
  const stats = teamStats(state);
  const correct = stats[0].correct + stats[1].correct;
  const skipped = stats[0].skipped + stats[1].skipped;
  const attempts = correct + skipped;
  return {
    correct,
    skipped,
    attempts,
    accuracy: attempts === 0 ? 0 : Math.round((correct / attempts) * 100),
    bestStreak: Math.max(stats[0].bestStreak, stats[1].bestStreak),
    winner: scoresToWinner(stats[0].correct, stats[1].correct),
  };
};

export const scoresToWinner = (scoreA: number, scoreB: number): TeamIndex | null =>
  scoreA === scoreB ? null : scoreA > scoreB ? 0 : 1;

export const filterWordsForDifficulty = (
  words: readonly GameWord[],
  difficulty: GameDifficulty,
): GameWord[] => {
  const allowed =
    difficulty === "easy" ? new Set([1, 2]) : difficulty === "spicy" ? new Set([2, 3]) : null;
  const filtered = allowed ? words.filter((word) => allowed.has(word.difficulty)) : [...words];
  return filtered.length >= 12 ? filtered : [...words];
};

export const shuffleWords = <T>(items: readonly T[], random: () => number = Math.random): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** All words a team answered or skipped across its turns, in play order. */
export const teamWordReview = (
  state: MatchState,
  team: TeamIndex,
): { correct: GameWord[]; skipped: GameWord[] } => {
  const correct: GameWord[] = [];
  const skipped: GameWord[] = [];
  for (const result of state.results) {
    if (result.team !== team) continue;
    correct.push(...result.correct);
    skipped.push(...result.skipped);
  }
  return { correct, skipped };
};
