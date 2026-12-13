import type { ApiErrorBody, GameDifficulty } from "@cibudayi/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getPackMeta, getPackMetas, getRawPack, buildWords } from "../data/packs.js";
import { dealWords } from "../lib/words.js";
import { AiServiceError, type AiService } from "../services/ai.js";

const difficultySchema = z.enum(["easy", "classic", "spicy"]);
const audienceSchema = z.enum(["family", "kids", "friends"]);

const wordsQuerySchema = z.object({
  difficulty: difficultySchema.default("classic"),
  count: z.coerce.number().int().min(10).max(200).default(200),
});

const aiPackBodySchema = z.object({
  theme: z.string().trim().min(2).max(40),
  audience: audienceSchema.default("family"),
  difficulty: difficultySchema.default("classic"),
  difficultyLevel: z.coerce.number().int().min(1).max(5).optional(),
  exclude: z.array(z.string().trim().min(1).max(12)).max(80).optional().default([]),
  count: z.coerce.number().int().min(16).max(48).default(32),
  fresh: z.boolean().optional().default(false),
});

const errorBody = (code: string, message: string): ApiErrorBody => ({
  error: { code, message },
});

export interface ApiDependencies {
  aiService: AiService;
}

export const registerApiRoutes = async (
  app: FastifyInstance,
  { aiService }: ApiDependencies,
): Promise<void> => {
  app.get("/api/health", async () => ({
    ok: true,
    name: "词不达意 API",
    version: "0.1.0",
    aiConfigured: aiService.configured,
    aiModel: aiService.configured ? aiService.model : null,
    packCount: getPackMetas().length,
    uptime: Math.round(process.uptime()),
  }));

  app.get("/api/packs", async () => ({ packs: getPackMetas() }));

  app.get<{ Params: { id: string }; Querystring: { difficulty?: string; count?: string } }>(
    "/api/packs/:id/words",
    async (request, reply) => {
      const query = wordsQuerySchema.safeParse(request.query);
      if (!query.success) {
        return reply.code(400).send(errorBody("INVALID_REQUEST", "参数不太对，请重新选择题库。"));
      }

      const meta = getPackMeta(request.params.id);
      const rawPack = getRawPack(request.params.id);
      if (!meta || !rawPack) {
        return reply.code(404).send(errorBody("PACK_NOT_FOUND", "没有找到这个题库。"));
      }

      const difficulty: GameDifficulty = query.data.difficulty;
      const allWords = buildWords(rawPack);
      const words = dealWords(allWords, difficulty, query.data.count);

      return reply.send({
        pack: { ...meta, wordCount: allWords.length },
        words,
      });
    },
  );

  app.post<{ Body: unknown }>(
    "/api/ai/packs",
    { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const body = aiPackBodySchema.safeParse(request.body);
      if (!body.success) {
        return reply
          .code(400)
          .send(errorBody("INVALID_REQUEST", "主题、难度或人数设置不太对，请检查一下。"));
      }

      try {
        const pack = await aiService.generate(body.data);
        return reply.code(201).send({ pack });
      } catch (error) {
        if (error instanceof AiServiceError) {
          app.log.warn(
            { code: error.code, message: error.message, cause: error.cause },
            "AI pack generation failed",
          );
          if (error.code === "AI_NOT_CONFIGURED") {
            return reply.code(503).send(errorBody(error.code, error.message));
          }
          if (error.code === "AI_INVALID_OUTPUT") {
            return reply.code(502).send(errorBody(error.code, error.message));
          }
          return reply
            .code(502)
            .send(errorBody(error.code, "DeepSeek 暂时没接上，请稍后再试一次。"));
        }
        app.log.error({ err: error }, "Unexpected AI route error");
        return reply
          .code(500)
          .send(errorBody("AI_INTERNAL_ERROR", "造词局出了点小状况，请稍后再试。"));
      }
    },
  );

  app.get("/api/*", async (_request, reply) =>
    reply.code(404).send(errorBody("NOT_FOUND", "这个接口不存在。")),
  );
};
