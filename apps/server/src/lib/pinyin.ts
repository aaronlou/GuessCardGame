import { pinyin } from "pinyin-pro";

/** Convert a Chinese word to tone-marked pinyin. Fail soft for mixed/unknown text. */
export const toPinyin = (word: string): string => {
  try {
    return pinyin(word, { toneType: "symbol", type: "string", nonZh: "consecutive" });
  } catch {
    return "";
  }
};
