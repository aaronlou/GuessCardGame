import type {
  AiPack,
  AiPackRequest,
  Audience,
  GameWord,
  WordDifficulty,
} from "@cibudayi/shared";
import { gameDifficultyToAiLevel, getAiDifficultyProfile } from "@cibudayi/shared";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { DeepSeekConfig } from "../config.js";
import { AI_PACK_COLOR, AI_PACK_INK } from "../data/packs.js";
import { toPinyin } from "../lib/pinyin.js";

const deepSeekResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().nullable().optional(),
        }),
      }),
    )
    .min(1),
});

const aiContentSchema = z.object({
  name: z.string().trim().min(2).max(20),
  tagline: z.string().trim().min(4).max(40),
  words: z
    .array(
      z.object({
        word: z.string().trim().min(1).max(24),
        difficulty: z.coerce.number().int().min(1).max(3),
      }),
    )
    .min(10)
    .max(80),
});

export type AiServiceErrorCode =
  | "AI_NOT_CONFIGURED"
  | "AI_UPSTREAM_FAILED"
  | "AI_INVALID_OUTPUT";

export class AiServiceError extends Error {
  readonly code: AiServiceErrorCode;

  constructor(code: AiServiceErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AiServiceError";
    this.code = code;
  }
}

export interface AiService {
  configured: boolean;
  model: string;
  generate(input: AiPackRequest): Promise<AiPack>;
}

export interface AiServiceOptions {
  config: DeepSeekConfig;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

const audienceBrief: Record<Audience, string> = {
  family: "三代同堂的家庭，年龄跨度大，老人和小孩都能参与",
  kids: "6-12 岁的小朋友为主，词语要具体、阳光、好描述",
  friends: "成年朋友聚会，可以带一点轻松的损友幽默，但用词和笑点仍要让 12 岁以下孩子能理解",
};

const normalizeExclude = (exclude: string[] | undefined): string[] => {
  if (!exclude?.length) return [];
  return Array.from(new Set(exclude.map((word) => word.trim()).filter(Boolean))).slice(0, 80);
};

const normalizeInspiration = (inspiration: string[] | undefined): string[] => {
  if (!inspiration?.length) return [];
  return Array.from(new Set(inspiration.map((word) => word.trim()).filter(Boolean))).slice(0, 12);
};

const resolveDifficultyLevel = (input: AiPackRequest): number => {
  const raw = input.difficultyLevel ?? gameDifficultyToAiLevel(input.difficulty);
  return Math.min(5, Math.max(1, Math.round(raw)));
};

export const normalizeTheme = (theme: string): string =>
  theme
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);

const buildPrompt = (input: AiPackRequest, count: number, level: number): string => {
  const theme = normalizeTheme(input.theme);
  const profile = getAiDifficultyProfile(level);
  const [easyShare, mediumShare, hardShare] = profile.mix;
  const excluded = normalizeExclude(input.exclude);
  const inspiration = normalizeInspiration(input.inspiration);
  return [
    "你是中文家庭派对游戏「词不达意」的金牌出题人。",
    `请围绕主题「${theme}」创作 ${count} 个用于口头描述猜词的中文词条。`,
    `玩家画像：${audienceBrief[input.audience]}。`,
    `难度滑杆：第 ${profile.level} / 5 档「${profile.label}」。${profile.description}`,
    "",
    "最重要的一条：所有题目都必须是 12 岁以下儿童能够理解的内容。",
    "优先选择孩子在生活、课堂、动画、游戏里接触过的具体事物；不要成人向内容、专业术语、复杂社会梗，或需要成年阅历才能理解的联想。",
    "如果主题本身偏成人（例如「办公室黑话」「中年人的体检」），请把它转化成孩子能理解、能描述的相关场景，不要使用成人向内容。",
    "",
    "难度必须混合，不能只给同一类题：",
    `请让三个难度档都出现，比例约为 简单 ${easyShare}%、中等 ${mediumShare}%、较难 ${hardShare}%。`,
    `${count} 个词里每个难度档至少出现 2 个，并打乱顺序，不要把所有简单词或难题堆在一起。`,
    "",
    inspiration.length
      ? `家庭喜欢的内容参考：${inspiration.join("、")}。围绕主题自然取材，不要强行堆砌。`
      : "",
    "必须遵守：",
    "1. 词语具体、接地气、可以不用道具就描述出来，合家欢、安全、无冒犯。",
    "2. 不要生僻字，不要只靠视觉才能猜的抽象名词，不要超过 10 个汉字。",
    "3. 词与词之间不能重复，不要包含主题名称本身。",
    "4. 难度用 1、2、3 表示：1 是小朋友也能秒懂，3 是需要一点文化或联想、但仍在 12 岁以下孩子理解范围内的词。",
    excluded.length
      ? `5. 本场已经出现过这些词，请绝对不要重复：${excluded.join("、")}。`
      : "",
    "6. 只输出一个 JSON 对象，不要输出 markdown、解释或任何额外文字。",
    "",
    'JSON 结构：{"name":"4-10字题库名","tagline":"12-24字俏皮文案","words":[{"word":"词语","difficulty":1}]}',
    "题库名和文案要有点家庭游戏夜的幽默感。",
    input.fresh ? "这是重写请求：请换一批和上一次明显不同的词，别总用最常见的答案。" : "",
  ]
    .filter(Boolean)
    .join("\n");
};

export const parseAiPackContent = (
  content: string,
): { name: string; tagline: string; words: Array<{ word: string; difficulty: WordDifficulty }> } => {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced?.[1] ?? content;
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start === -1 || end <= start) {
    throw new AiServiceError("AI_INVALID_OUTPUT", "AI 返回的内容不是 JSON。");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(source.slice(start, end + 1));
  } catch {
    throw new AiServiceError("AI_INVALID_OUTPUT", "AI 返回的 JSON 无法解析。");
  }

  const result = aiContentSchema.safeParse(parsed);
  if (!result.success) {
    throw new AiServiceError("AI_INVALID_OUTPUT", "AI 返回的词库结构不符合要求。");
  }

  const seen = new Set<string>();
  const words: Array<{ word: string; difficulty: WordDifficulty }> = [];
  for (const item of result.data.words) {
    const word = item.word.replace(/\s+/g, "").trim();
    const length = [...word].length;
    if (length < 2 || length > 12) continue;
    if (!/^[\u4e00-\u9fa5A-Za-z0-9·]+$/.test(word)) continue;
    if (seen.has(word)) continue;
    seen.add(word);
    words.push({ word, difficulty: item.difficulty as WordDifficulty });
  }

  if (words.length < 10) {
    throw new AiServiceError("AI_INVALID_OUTPUT", "AI 给出的有效词语太少，请重试。");
  }

  if (new Set(words.map((item) => item.difficulty)).size < 2) {
    throw new AiServiceError("AI_INVALID_OUTPUT", "AI 这次只给了一类难度，请再试一次。");
  }

  return { name: result.data.name, tagline: result.data.tagline, words };
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const hashKey = (value: string): string =>
  createHash("sha1").update(value).digest("hex").slice(0, 12);

interface CacheEntry {
  expiresAt: number;
  pack: AiPack;
}

export const createAiService = (options: AiServiceOptions): AiService => {
  const { config, fetchImpl = fetch, now = Date.now } = options;
  const cache = new Map<string, CacheEntry>();
  const cacheTtlMs = 30 * 60 * 1000;
  const model = config.model;

  const generate = async (input: AiPackRequest): Promise<AiPack> => {
    if (!config.apiKey) {
      throw new AiServiceError(
        "AI_NOT_CONFIGURED",
        "服务端还没有配置 DEEPSEEK_API_KEY，AI 造词局暂时不能开工。",
      );
    }

    const theme = normalizeTheme(input.theme);
    if (theme.length < 2) {
      throw new AiServiceError("AI_INVALID_OUTPUT", "主题太短了，至少写两个字。");
    }

    const count = Math.min(48, Math.max(16, Math.round(input.count ?? 32)));
    const level = resolveDifficultyLevel(input);
    const excluded = normalizeExclude(input.exclude);
    const cacheKey = hashKey(
      JSON.stringify({
        theme,
        audience: input.audience,
        difficulty: input.difficulty,
        difficultyLevel: level,
        exclude: [...excluded].sort(),
        count,
        model,
      }),
    );
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > now() && !input.fresh) return cached.pack;
    if (cached && cached.expiresAt <= now()) cache.delete(cacheKey);

    const prompt = buildPrompt({ ...input, theme }, count, level);
    const endpoint = `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
    let content: string | undefined;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [
              {
                role: "system",
                content:
                  "你是一个严谨的中文词汇游戏编辑，专为 12 岁以下儿童也能理解的家庭题库出题，只输出合法 JSON。",
              },
              { role: "user", content: prompt },
            ],
            temperature: 1.05,
            max_tokens: 4_000,
            stream: false,
            response_format: { type: "json_object" },
          }),
          signal: AbortSignal.timeout(config.timeoutMs),
        });
      } catch (error) {
        if (attempt === 0) {
          await sleep(450);
          continue;
        }
        throw new AiServiceError("AI_UPSTREAM_FAILED", "连接 DeepSeek 失败。", { cause: error });
      }

      if (!response.ok) {
        const retryable = response.status === 429 || response.status >= 500;
        if (retryable && attempt === 0) {
          await sleep(500);
          continue;
        }
        const detail = await response.text().catch(() => "");
        throw new AiServiceError(
          "AI_UPSTREAM_FAILED",
          `DeepSeek 返回了 ${response.status}。${detail.slice(0, 160)}`,
        );
      }

      const payload = deepSeekResponseSchema.safeParse(await response.json().catch(() => null));
      content = payload.success ? (payload.data.choices[0]?.message.content ?? undefined) : undefined;
      if (content) break;
      if (attempt === 0) {
        await sleep(350);
      }
    }

    if (!content) {
      throw new AiServiceError("AI_INVALID_OUTPUT", "DeepSeek 返回了空内容，请再试一次。");
    }

    const parsed = parseAiPackContent(content);
    const excludedWords = new Set(normalizeExclude(input.exclude));
    const freshWords = parsed.words.filter((item) => !excludedWords.has(item.word));
    if (freshWords.length < 10) {
      throw new AiServiceError(
        "AI_INVALID_OUTPUT",
        "AI 这次给出的新词太少，请再试一次。",
      );
    }
    if (new Set(freshWords.map((item) => item.difficulty)).size < 2) {
      throw new AiServiceError(
        "AI_INVALID_OUTPUT",
        "AI 这次给出的新词难度太单一，请再试一次。",
      );
    }
    const words: GameWord[] = freshWords.map((item, index) => ({
      id: `ai-${cacheKey}-${index + 1}`,
      word: item.word,
      pinyin: toPinyin(item.word),
      difficulty: item.difficulty,
    }));

    const pack: AiPack = {
      id: `ai-${cacheKey}`,
      name: parsed.name.slice(0, 12),
      mark: "AI",
      tagline: parsed.tagline.slice(0, 26),
      color: AI_PACK_COLOR,
      ink: AI_PACK_INK,
      wordCount: words.length,
      sampleWords: words.slice(0, 3).map((item) => item.word),
      source: "ai",
      theme,
      model,
      generatedAt: new Date(now()).toISOString(),
      words,
    };

    if (cache.size >= 80) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
    cache.set(cacheKey, { expiresAt: now() + cacheTtlMs, pack });
    return pack;
  };

  return {
    configured: Boolean(config.apiKey),
    model,
    generate,
  };
};
