/** Shared API and domain types for 词不达意. */

export const WORD_DIFFICULTIES = [1, 2, 3] as const;
export type WordDifficulty = (typeof WORD_DIFFICULTIES)[number];

export type GameDifficulty = "easy" | "classic" | "spicy";
export type Audience = "family" | "kids" | "friends";

export const GAME_DIFFICULTY_LABELS: Record<GameDifficulty, string> = {
  easy: "轻松入门",
  classic: "经典混搭",
  spicy: "烧脑挑战",
};

export const AUDIENCE_LABELS: Record<Audience, string> = {
  family: "全家一起",
  kids: "小朋友",
  friends: "朋友局",
};

/** The AI word lab's five-step difficulty slider. Every profile keeps a mix of all 3 levels. */
export type AiDifficultyLevel = 1 | 2 | 3 | 4 | 5;

export interface AiDifficultyProfile {
  level: AiDifficultyLevel;
  label: string;
  description: string;
  /** Target share of easy / medium / hard words, as percentages that sum to 100. */
  mix: readonly [number, number, number];
}

export const AI_DIFFICULTY_PROFILES: readonly AiDifficultyProfile[] = [
  {
    level: 1,
    label: "幼儿友好",
    description: "大部分是生活里的简单词，偶尔来一道需要动脑的。",
    mix: [60, 30, 10],
  },
  {
    level: 2,
    label: "小学低年级",
    description: "简单的占多数，中等词做点缀，不会有太多硬骨头。",
    mix: [48, 37, 15],
  },
  {
    level: 3,
    label: "全家混搭",
    description: "三种难度都照顾到，爷爷奶奶和小朋友都能接住。",
    mix: [35, 40, 25],
  },
  {
    level: 4,
    label: "小学高年级",
    description: "中等偏多，开始上点强度，但仍以能描述为前提。",
    mix: [22, 38, 40],
  },
  {
    level: 5,
    label: "烧脑挑战",
    description: "难题为主，也会留几道送分题，保证三种难度都出现。",
    mix: [12, 30, 58],
  },
];

export const getAiDifficultyProfile = (level: number): AiDifficultyProfile => {
  const normalized = Math.min(5, Math.max(1, Math.round(level)));
  return AI_DIFFICULTY_PROFILES[normalized - 1] ?? AI_DIFFICULTY_PROFILES[2]!;
};

export const gameDifficultyToAiLevel = (difficulty: GameDifficulty): AiDifficultyLevel => {
  if (difficulty === "easy") return 2;
  if (difficulty === "spicy") return 5;
  return 3;
};

export const aiLevelToGameDifficulty = (level: number): GameDifficulty => {
  if (level <= 2) return "easy";
  if (level >= 4) return "spicy";
  return "classic";
};

export interface GameWord {
  id: string;
  word: string;
  pinyin: string;
  difficulty: WordDifficulty;
  /** Set only for reserve words added after the chosen deck runs out. */
  sourcePackId?: string;
  sourcePackName?: string;
}

export interface PackMeta {
  id: string;
  name: string;
  mark: string;
  tagline: string;
  color: string;
  ink: string;
  wordCount: number;
  sampleWords: string[];
  source: "curated" | "ai";
}

export interface WordPack extends PackMeta {
  words: GameWord[];
}

export interface AiPack extends WordPack {
  source: "ai";
  theme: string;
  model: string;
  generatedAt: string;
}

export interface AiPackRequest {
  theme: string;
  audience: Audience;
  difficulty: GameDifficulty;
  count?: number;
  /** 1–5 slider position; takes precedence over the older broad difficulty field. */
  difficultyLevel?: number;
  /** Words already shown in the current game; the model should avoid them. */
  exclude?: string[];
  /** Reference words / names the model should draw inspiration from. */
  inspiration?: string[];
  /** Skip the server cache so "换一副" can produce a new pack. */
  fresh?: boolean;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export interface PackListResponse {
  packs: PackMeta[];
}

export interface GameDealRequest {
  packId: string;
  difficulty: GameDifficulty;
  difficultyLevel?: number;
  audience?: Audience;
  count?: number;
}

export interface GameDealResponse {
  words: GameWord[];
  globalWordsUsed: number;
}

export interface WordListResponse {
  pack: PackMeta;
  words: GameWord[];
}

export interface AiPackResponse {
  pack: AiPack;
}
