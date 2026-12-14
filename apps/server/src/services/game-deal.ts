import type {
  AiPackRequest,
  Audience,
  GameDifficulty,
  GameWord,
} from "@cibudayi/shared";
import { gameDifficultyToAiLevel } from "@cibudayi/shared";
import { filterWordsByDifficulty, shuffle } from "../lib/words.js";
import { RAW_PACKS, buildWords, getRawPack } from "../data/packs.js";
import type { AiService } from "./ai.js";
import type { WordLedger } from "./ledger.js";

export interface DealInput {
  packId: string;
  difficulty: GameDifficulty;
  difficultyLevel?: number;
  audience: Audience;
  count: number;
}

export interface DealResult {
  words: GameWord[];
  globalWordsUsed: number;
}

type Candidate = GameWord;

const buildCuratedCandidates = (packId: string, difficulty: GameDifficulty): Candidate[] => {
  const selected = getRawPack(packId);
  if (!selected) return [];

  const candidates: Candidate[] = [];
  const selectedWords = shuffle(filterWordsByDifficulty(buildWords(selected), difficulty));
  for (const word of selectedWords) candidates.push(word);

  for (const pack of RAW_PACKS) {
    if (pack.id === packId) continue;
    const words = shuffle(filterWordsByDifficulty(buildWords(pack), difficulty));
    for (const word of words) {
      candidates.push({
        ...word,
        sourcePackId: pack.id,
        sourcePackName: pack.name,
      });
    }
  }
  return candidates;
};

const buildAiCandidates = (words: GameWord[]): Candidate[] =>
  words.map((word) => ({
    ...word,
    sourcePackId: "ai-live",
    sourcePackName: "AI 现场出题",
  }));

/**
 * AI-first dealing behind the user's theme choice.
 *
 * 1. Ask DeepSeek for a batch with the global history excluded.
 * 2. Atomically claim the fresh words.
 * 3. If AI is unavailable or did not provide enough, fill the rest from
 *    same-difficulty curated packs, which is also globally deduplicated.
 */
export const dealGameDeck = async (
  input: DealInput,
  deps: { aiService: AiService; ledger: WordLedger },
): Promise<DealResult> => {
  const { aiService, ledger } = deps;
  const pack = getRawPack(input.packId);
  if (!pack) throw new Error("PACK_NOT_FOUND");

  const count = Math.min(48, Math.max(1, Math.round(input.count)));
  const difficultyLevel =
    input.difficultyLevel ?? gameDifficultyToAiLevel(input.difficulty);
  const excluded = await ledger.snapshot(200);
  let claimed: Candidate[] = [];

  if (aiService.configured) {
    try {
      const aiPack = await aiService.generate({
        theme: `${pack.name}：${pack.tagline}`,
        audience: input.audience,
        difficulty: input.difficulty,
        difficultyLevel,
        count: Math.min(48, Math.max(24, count + 8)),
        exclude: excluded,
        fresh: true,
        inspiration: pack.words.slice(0, 8).map(([word]) => word),
      } satisfies AiPackRequest);
      claimed = await ledger.claim(buildAiCandidates(aiPack.words), count);
    } catch {
      // Curated fallback below.
    }
  }

  if (claimed.length < count) {
    const fallback = await ledger.claim(
      buildCuratedCandidates(input.packId, input.difficulty),
      count - claimed.length,
    );
    claimed = [...claimed, ...fallback];
  }

  return { words: claimed, globalWordsUsed: ledger.size };
};
