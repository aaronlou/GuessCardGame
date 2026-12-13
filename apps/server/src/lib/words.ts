import type { GameDifficulty, GameWord } from "@cibudayi/shared";

export const shuffle = <T>(items: readonly T[], random: () => number = Math.random): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** Easy is 1-2, classic is everything, spicy is 2-3. Fall back to all words if a filter is too small. */
export const filterWordsByDifficulty = (
  words: readonly GameWord[],
  difficulty: GameDifficulty,
): GameWord[] => {
  const allowed =
    difficulty === "easy" ? new Set([1, 2]) : difficulty === "spicy" ? new Set([2, 3]) : null;
  const filtered = allowed ? words.filter((word) => allowed.has(word.difficulty)) : [...words];
  return filtered.length >= 12 ? filtered : [...words];
};

export const dealWords = (
  words: readonly GameWord[],
  difficulty: GameDifficulty,
  count: number,
  random: () => number = Math.random,
): GameWord[] => shuffle(filterWordsByDifficulty(words, difficulty), random).slice(0, count);
