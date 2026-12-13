import type { WordDifficulty } from "@cibudayi/shared";

export interface RawPack {
  id: string;
  name: string;
  mark: string;
  tagline: string;
  color: string;
  ink: string;
  words: Array<[word: string, difficulty: WordDifficulty]>;
}
