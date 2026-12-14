import type { GameWord } from "@cibudayi/shared";
import { describe, expect, it } from "vitest";
import { RAW_PACKS, buildWords } from "../src/data/packs.js";
import { dealWords, filterWordsByDifficulty, shuffle } from "../src/lib/words.js";

const word = (id: string, difficulty: 1 | 2 | 3): GameWord => ({
  id,
  word: `词${id}`,
  pinyin: "cí",
  difficulty,
});

describe("curated packs", () => {
  it("has 8 packs with enough words and no duplicates", () => {
    expect(RAW_PACKS).toHaveLength(9);
    for (const pack of RAW_PACKS) {
      const words = buildWords(pack);
      expect(words.length).toBeGreaterThanOrEqual(40);
      expect(new Set(words.map((item) => item.word)).size).toBe(words.length);
      expect(words.filter((item) => item.difficulty <= 2).length).toBeGreaterThanOrEqual(12);
      expect(words.filter((item) => item.difficulty >= 2).length).toBeGreaterThan(10);
    }
  });
});

describe("word selection", () => {
  const words = [word("1", 1), word("2", 2), word("3", 3), ...Array.from({ length: 12 }, (_, index) => word(`x${index}`, 2))];

  it("splits difficulty bands", () => {
    expect(filterWordsByDifficulty(words, "easy").every((item) => item.difficulty <= 2)).toBe(true);
    expect(filterWordsByDifficulty(words, "spicy").every((item) => item.difficulty >= 2)).toBe(true);
    expect(filterWordsByDifficulty(words, "classic")).toHaveLength(words.length);
  });

  it("deals without duplicates and respects the count", () => {
    const dealt = dealWords(words, "classic", 6, () => 0.42);
    expect(dealt).toHaveLength(6);
    expect(new Set(dealt.map((item) => item.id)).size).toBe(6);
  });

  it("shuffles without mutating the source", () => {
    const source = ["a", "b", "c", "d"];
    const output = shuffle(source, () => 0.3);
    expect(source).toEqual(["a", "b", "c", "d"]);
    expect(output).toHaveLength(4);
  });
});
