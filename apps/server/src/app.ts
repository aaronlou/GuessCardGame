import { existsSync } from "node:fs";
import { join } from "node:path";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyInstance } from "fastify";
import { readConfig, type AppConfig } from "./config.js";
import { registerAccessRoutes } from "./routes/access.js";
import { registerApiRoutes } from "./routes/api.js";
import { createAiService, type AiService } from "./services/ai.js";
import { WordLedger } from "./services/ledger.js";

export interface CreateAppOptions {
  config?: AppConfig;
  aiService?: AiService;
  logger?: boolean;
  dataFile?: string;
}

export const createApp = async (options: CreateAppOptions = {}): Promise<FastifyInstance> => {
  const config = options.config ?? readConfig();
  const logger = options.logger ?? true;

  const app = Fastify({
    logger: logger
      ? {
          level: process.env.LOG_LEVEL ?? "info",
        }
      : false,
    bodyLimit: 32 * 1024,
    trustProxy: config.isProduction,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });

  await app.register(cors, {
    origin: config.isProduction ? config.corsOrigins : true,
    methods: ["GET", "POST", "OPTIONS"],
    maxAge: 86400,
  });

  await app.register(rateLimit, {
    global: true,
    max: 300,
    timeWindow: "1 minute",
    errorResponseBuilder: (_request, context) => ({
      error: {
        code: "RATE_LIMITED",
        message: `慢一点，${context.after}后再试。`,
      },
    }),
  });

  await app.register(cookie, { secret: config.sessionSecret });
  await registerAccessRoutes(app, {
    passcode: config.accessPasscode,
    secureCookie: config.isProduction,
  });

  const aiService = options.aiService ?? createAiService({ config: config.deepseek });
  const ledger = new WordLedger(options.dataFile ?? config.dataFile);
  ledger.load();
  await registerApiRoutes(app, { aiService, ledger });

  const webIndex = join(config.webDist, "index.html");
  const hasWebBuild = existsSync(webIndex);
  if (hasWebBuild) {
    await app.register(fastifyStatic, {
      root: config.webDist,
      prefix: "/",
      wildcard: false,
      index: ["index.html"],
      maxAge: config.isProduction ? "1h" : 0,
    });
  }

  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith("/api/")) {
      return reply
        .code(404)
        .send({ error: { code: "NOT_FOUND", message: "这个接口不存在。" } });
    }

    const acceptsHtml = request.headers.accept?.includes("text/html");
    const looksLikeAsset = /\.[a-z0-9]+(?:\?|$)/i.test(request.url);
    if (hasWebBuild && request.method === "GET" && acceptsHtml && !looksLikeAsset) {
      return reply.sendFile("index.html");
    }

    return reply.code(404).send({
      error: {
        code: "NOT_FOUND",
        message: "页面不存在，请回到首页重新开始。",
      },
    });
  });

  return app;
};
