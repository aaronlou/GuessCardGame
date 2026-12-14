import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";

export const ACCESS_COOKIE = "cibudayi_access";
const ACCESS_VALUE = "ok";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const unlockSchema = z.object({
  code: z.string().trim().min(1).max(12),
});

export interface AccessDependencies {
  passcode: string;
  secureCookie: boolean;
}

export const isAccessUnlocked = (request: FastifyRequest): boolean => {
  const raw = request.cookies[ACCESS_COOKIE];
  if (!raw) return false;
  const unsigned = request.unsignCookie(raw);
  return unsigned.valid && unsigned.value === ACCESS_VALUE;
};

export const requireAccess = async (request: FastifyRequest, reply: FastifyReply) => {
  if (isAccessUnlocked(request)) return;
  return reply.code(401).send({
    error: {
      code: "ACCESS_REQUIRED",
      message: "请先输入家庭暗号。",
    },
  });
};

export const registerAccessRoutes = async (
  app: FastifyInstance,
  { passcode, secureCookie }: AccessDependencies,
): Promise<void> => {
  app.get("/api/access/session", async (request) => ({
    unlocked: isAccessUnlocked(request),
  }));

  app.post<{ Body: unknown }>(
    "/api/access/unlock",
    { config: { rateLimit: { max: 8, timeWindow: "1 minute" } } },
    async (request, reply) => {
      const body = unlockSchema.safeParse(request.body);
      if (!body.success) {
        return reply.code(400).send({
          error: { code: "INVALID_REQUEST", message: "暗号格式不太对。" },
        });
      }

      const expected = Buffer.from(passcode);
      const provided = Buffer.from(body.data.code);
      const matches =
        expected.length === provided.length && timingSafeEqual(expected, provided);

      if (!matches) {
        return reply.code(401).send({
          error: { code: "WRONG_PASSCODE", message: "暗号不对，再想想。" },
        });
      }

      reply.setCookie(ACCESS_COOKIE, ACCESS_VALUE, {
        signed: true,
        httpOnly: true,
        sameSite: "lax",
        secure: secureCookie,
        path: "/",
        maxAge: COOKIE_MAX_AGE_SECONDS,
      });

      return { unlocked: true };
    },
  );

  app.post("/api/access/lock", async (_request, reply) => {
    reply.clearCookie(ACCESS_COOKIE, { path: "/" });
    return { unlocked: false };
  });
};
