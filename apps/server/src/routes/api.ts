import type { ApiErrorBody } from "@cibudayi/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { getPackMetas } from "../data/packs.js";
import { dealGameDeck } from "../services/game-deal.js";
import type { AiService } from "../services/ai.js";
import type { WordLedger } from "../services/ledger.js";
import { requireAccess } from "./access.js";

const difficultySchema = z.enum(["easy", "classic", "spicy"]);
const audienceSchema = z.enum(["family", "kids", "friends"]);

const dealBodySchema = z.object({
  packId: z.string().trim().min(1).max(80),
  difficulty: difficultySchema.default("classic"),
  difficultyLevel: z.coerce.number().int().min(1).max(5).optional(),
  audience: audienceSchema.default("family"),
  count: z.coerce.number().int().min(1).max(48).default(24),
});

const errorBody = (code: string, message: string): ApiErrorBody => ({
  error: { code, message },
});

export interface ApiDependencies {
  aiService: AiService;
  ledger: WordLedger;
}

export const registerApiRoutes = async (
  app: FastifyInstance,
  { aiService, ledger }: ApiDependencies,
): Promise<void> => {
  app.get("/api/health", async () => ({
    ok: true,
    name: "词不达意 API",
    version: "0.1.0",
    aiConfigured: aiService.configured,
    aiModel: aiService.configured ? aiService.model : null,
    packCount: getPackMetas().length,
    globalWordsUsed: ledger.size,
    uptime: Math.round(process.uptime()),
  }));

  app.get("/api/packs", { preHandler: requireAccess }, async () => ({
    packs: getPackMetas(),
  }));

  app.post<{ Body: unknown }>(
    "/api/game/deal",
    {
      preHandler: requireAccess,
      config: { rateLimit: { max: 12, timeWindow: "1 minute" } },
    },
    async (request, reply) => {
      const body = dealBodySchema.safeParse(request.body);
      if (!body.success) {
        return reply.code(400).send(errorBody("INVALID_REQUEST", "开局参数不太对。"));
      }

      try {
        const result = await dealGameDeck(
          {
            packId: body.data.packId,
            difficulty: body.data.difficulty,
            difficultyLevel: body.data.difficultyLevel,
            audience: body.data.audience,
            count: body.data.count,
          },
          { aiService, ledger },
        );
        return reply.send(result);
      } catch (error) {
        if (error instanceof Error && error.message === "PACK_NOT_FOUND") {
          return reply.code(404).send(errorBody("PACK_NOT_FOUND", "没有找到这个题库。"));
        }
        app.log.error({ err: error }, "Game deal failed");
        return reply.code(503).send(errorBody("DEAL_FAILED", "暂时没有新题，请稍后再试。"));
      }
    },
  );

  app.get("/api/*", async (_request, reply) =>
    reply.code(404).send(errorBody("NOT_FOUND", "这个接口不存在。")),
  );
};
