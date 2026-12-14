import type { GameWord, PackMeta, WordDifficulty } from "@cibudayi/shared";
import { toPinyin } from "../lib/pinyin.js";
import type { RawPack } from "./types.js";
import animals from "./packs/animals.js";
import cartoon from "./packs/cartoon.js";
import childhood from "./packs/childhood.js";
import daily from "./packs/daily.js";
import family from "./packs/family.js";
import food from "./packs/food.js";
import idioms from "./packs/idioms.js";
import screen from "./packs/screen.js";
import travel from "./packs/travel.js";

export const RAW_PACKS: RawPack[] = [
  daily,
  animals,
  food,
  idioms,
  screen,
  childhood,
  cartoon,
  family,
  travel,
];

const wordCache = new Map<string, GameWord[]>();
let metaCache: PackMeta[] | undefined;

export const buildWords = (pack: RawPack): GameWord[] => {
  const cached = wordCache.get(pack.id);
  if (cached) return cached;

  const seen = new Set<string>();
  const words = pack.words
    .filter(([word]) => {
      if (seen.has(word)) return false;
      seen.add(word);
      return true;
    })
    .map(([word, difficulty], index) => ({
      id: `${pack.id}-${index + 1}`,
      word,
      pinyin: toPinyin(word),
      difficulty: difficulty as WordDifficulty,
    }));

  wordCache.set(pack.id, words);
  return words;
};

export const getPackMetas = (): PackMeta[] => {
  if (metaCache) return metaCache;
  metaCache = RAW_PACKS.map((pack) => {
    const words = buildWords(pack);
    return {
      id: pack.id,
      name: pack.name,
      mark: pack.mark,
      tagline: pack.tagline,
      color: pack.color,
      ink: pack.ink,
      wordCount: words.length,
      sampleWords: words.slice(0, 3).map((item) => item.word),
      source: "curated" as const,
    };
  });
  return metaCache;
};

export const getRawPack = (id: string): RawPack | undefined =>
  RAW_PACKS.find((pack) => pack.id === id);

export const getPackMeta = (id: string): PackMeta | undefined =>
  getPackMetas().find((pack) => pack.id === id);

export const AI_PACK_COLOR = "#221E17";
export const AI_PACK_INK = "#FFF7E8";
