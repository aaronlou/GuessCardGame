import type { GameWord } from "@cibudayi/shared";
import { describe, expect, it } from "vitest";
import {
  buildSchedule,
  createMatchState,
  filterWordsForDifficulty,
  matchReducer,
  currentCard,
  matchTotals,
  teamScores,
  teamWordReview,
  type MatchSettings,
} from "./engine";

const word = (id: number, difficulty: 1 | 2 | 3 = 1): GameWord => ({
  id: `w${id}`,
  word: `词${id}`,
  pinyin: "cí",
  difficulty,
});

const settings: MatchSettings = {
  pack: {
    id: "daily",
    name: "生活日常",
    mark: "日",
    tagline: "测试",
    color: "#D9542F",
    ink: "#FFF7E8",
    wordCount: 4,
    sampleWords: ["词1"],
    source: "curated",
  },
  teamNames: ["番茄队", "青柠队"],
  roundsPerTeam: 2,
  duration: 90,
  difficulty: "classic",
};

const words = [word(1), word(2), word(3), word(4), word(5), word(6)];

describe("match engine", () => {
  it("builds an alternating two-team schedule", () => {
    expect(buildSchedule(2)).toEqual([
      { index: 0, team: 0, round: 1 },
      { index: 1, team: 1, round: 1 },
      { index: 2, team: 0, round: 2 },
      { index: 3, team: 1, round: 2 },
    ]);
  });

  it("only accepts actions in the right phase and records a turn", () => {
    let state = createMatchState(settings, words, "m1");
    state = matchReducer(state, { type: "correct" })!;
    expect(state.turnCorrect).toHaveLength(0);

    state = matchReducer(state, { type: "begin" })!;
    state = matchReducer(state, { type: "correct" })!;
    state = matchReducer(state, { type: "correct" })!;
    state = matchReducer(state, { type: "skip" })!;
    expect(state.turnCorrect).toHaveLength(2);
    expect(state.turnSkipped).toHaveLength(1);
    expect(state.bestStreak).toBe(2);
    expect(teamScores(state)).toEqual([2, 0]);

    state = matchReducer(state, { type: "endTurn" })!;
    expect(state.phase).toBe("turnResult");
    expect(state.results).toHaveLength(1);
    expect(state.results[0]?.bestStreak).toBe(2);
    expect(state.results[0]?.reason).toBe("manual");

    state = matchReducer(state, { type: "nextTurn" })!;
    expect(state.phase).toBe("handoff");
    expect(state.turnIndex).toBe(1);
    expect(state.turnCorrect).toHaveLength(0);
  });

  it("never wraps the deck and repeats a word", () => {
    let state = createMatchState(settings, [word(1)], "m-no-repeat");
    state = matchReducer(state, { type: "begin" })!;
    state = matchReducer(state, { type: "correct" })!;
    expect(currentCard(state)).toBeUndefined();
    const afterExtra = matchReducer(state, { type: "correct" })!;
    expect(afterExtra.turnCorrect).toHaveLength(1);
  });

  it("appends new words and ignores words from a stale match", () => {
    let state = createMatchState(settings, words, "m-append");
    state = matchReducer(state, {
      type: "appendWords",
      matchId: "m-append",
      words: [word(7), word(8), word(1)],
    })!;
    expect(state.words.map((item) => item.word)).toEqual([
      "词1", "词2", "词3", "词4", "词5", "词6", "词7", "词8",
    ]);
    const unchanged = matchReducer(state, {
      type: "appendWords",
      matchId: "other-match",
      words: [word(9)],
    })!;
    expect(unchanged.words).toHaveLength(8);
  });

  it("collects correct and skipped words for the final review", () => {
    let state = createMatchState(settings, words, "m-review");
    state = matchReducer(state, { type: "begin" })!;
    state = matchReducer(state, { type: "correct" })!;
    state = matchReducer(state, { type: "skip" })!;
    state = matchReducer(state, { type: "endTurn" })!;

    const firstTeam = teamWordReview(state, 0);
    expect(firstTeam.correct.map((item) => item.word)).toEqual(["词1"]);
    expect(firstTeam.skipped.map((item) => item.word)).toEqual(["词2"]);
    expect(teamWordReview(state, 1)).toEqual({ correct: [], skipped: [] });
  });

  it("computes totals and a winner", () => {
    let state = createMatchState(settings, words, "m2");
    state = matchReducer(state, { type: "begin" })!;
    state = matchReducer(state, { type: "correct" })!;
    state = matchReducer(state, { type: "endTurn" })!;
    state = matchReducer(state, { type: "nextTurn" })!;
    state = matchReducer(state, { type: "begin" })!;
    state = matchReducer(state, { type: "skip" })!;
    state = matchReducer(state, { type: "endTurn" })!;

    const totals = matchTotals(state);
    expect(totals.correct).toBe(1);
    expect(totals.skipped).toBe(1);
    expect(totals.accuracy).toBe(50);
    expect(totals.winner).toBe(0);
    expect(totals.bestStreak).toBe(1);
  });

  it("falls back to every word when difficulty filtering is too narrow", () => {
    const sparse = [word(1, 1), word(2, 1), word(3, 1)];
    expect(filterWordsForDifficulty(sparse, "spicy")).toHaveLength(3);
  });
});
