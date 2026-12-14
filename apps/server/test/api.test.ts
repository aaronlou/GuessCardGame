import type { AiPack } from "@cibudayi/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";
import type { AiService } from "../src/services/ai.js";

const makeConfig = (): AppConfig => ({
  port: 0,
  host: "127.0.0.1",
  isProduction: false,
  corsOrigins: ["http://localhost:5173"],
  webDist: "/tmp/cibudayi-no-web-build",
  dataFile: `/tmp/cibudayi-api-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.json`,
  accessPasscode: "test-code",
  sessionSecret: "test-session-secret",
  deepseek: {
    apiKey: undefined,
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat",
    timeoutMs: 1000,
  },
});

const fakePack: AiPack = {
  id: "ai-test",
  name: "测试词局",
  mark: "AI",
  tagline: "专门用来测试的题库",
  color: "#221E17",
  ink: "#FFF7E8",
  wordCount: 3,
  sampleWords: ["月球", "火箭", "宇航员"],
  source: "ai",
  theme: "太空",
  model: "deepseek-chat",
  generatedAt: new Date().toISOString(),
  words: [
    { id: "a1", word: "月球", pinyin: "yuè qiú", difficulty: 1 },
    { id: "a2", word: "火箭", pinyin: "huǒ jiàn", difficulty: 2 },
    { id: "a3", word: "宇航员", pinyin: "yǔ háng yuán", difficulty: 3 },
  ],
};

const fakeAiService: AiService = {
  configured: true,
  model: "deepseek-chat",
  generate: async () => fakePack,
};

const getAuthCookie = async (app: Awaited<ReturnType<typeof createApp>>): Promise<string> => {
  const response = await app.inject({
    method: "POST",
    url: "/api/access/unlock",
    payload: { code: "test-code" },
  });
  expect(response.statusCode).toBe(200);
  const setCookie = response.headers["set-cookie"];
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return String(raw).split(";")[0] ?? "";
};

describe("词不达意 API", () => {
  let app: Awaited<ReturnType<typeof createApp>>;
  let authCookie = "";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const authed = (options: any) =>
    app.inject({ ...options, headers: { ...(options.headers ?? {}), cookie: authCookie } });

  beforeAll(async () => {
    app = await createApp({ config: makeConfig(), logger: false });
    await app.ready();
    authCookie = await getAuthCookie(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it("reports health and pack count", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.ok).toBe(true);
    expect(body.packCount).toBe(9);
    expect(body.aiConfigured).toBe(false);
    expect(body.globalWordsUsed).toBe(0);
  });

  it("requires access for packs and deals", async () => {
    const packs = await app.inject({ method: "GET", url: "/api/packs" });
    expect(packs.statusCode).toBe(401);
    expect(packs.json().error.code).toBe("ACCESS_REQUIRED");

    const session = await app.inject({ method: "GET", url: "/api/access/session" });
    expect(session.json().unlocked).toBe(false);

    const deal = await app.inject({
      method: "POST",
      url: "/api/game/deal",
      payload: { packId: "daily", count: 8 },
    });
    expect(deal.statusCode).toBe(401);
  });

  it("lists all curated packs with playable metadata", async () => {
    const response = await authed({ method: "GET", url: "/api/packs" });
    expect(response.statusCode).toBe(200);
    const { packs } = response.json();
    expect(packs).toHaveLength(9);
    for (const pack of packs) {
      expect(pack.wordCount).toBeGreaterThanOrEqual(40);
      expect(pack.sampleWords).toHaveLength(3);
      expect(pack.mark.length).toBeGreaterThan(0);
    }
  });

  it("returns a friendly error for an unknown pack", async () => {
    const response = await authed({
      method: "POST",
      url: "/api/game/deal",
      payload: { packId: "nope", count: 8 },
    });
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe("PACK_NOT_FOUND");
  });

  it("falls back to curated words when AI is not configured", async () => {
    const response = await authed({
      method: "POST",
      url: "/api/game/deal",
      payload: { packId: "daily", difficulty: "classic", count: 8 },
    });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.words).toHaveLength(8);
    expect(new Set(body.words.map((word: { word: string }) => word.word)).size).toBe(8);
    expect(body.globalWordsUsed).toBe(8);
  });
});

describe("AI-first game deal with an injected provider", () => {
  let app: Awaited<ReturnType<typeof createApp>>;
  let authCookie = "";

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const authed = (options: any) =>
    app.inject({ ...options, headers: { ...(options.headers ?? {}), cookie: authCookie } });

  beforeAll(async () => {
    app = await createApp({
      config: makeConfig(),
      logger: false,
      aiService: fakeAiService,
    });
    await app.ready();
    authCookie = await getAuthCookie(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it("deals AI words first, then fills/dedupes across deals", async () => {
    const first = await authed({
      method: "POST",
      url: "/api/game/deal",
      payload: { packId: "daily", difficulty: "classic", count: 6 },
    });
    expect(first.statusCode).toBe(200);
    const firstWords = first.json().words as Array<{ word: string; sourcePackName?: string }>;
    expect(firstWords).toHaveLength(6);
    expect(firstWords.some((word) => word.sourcePackName === "AI 现场出题")).toBe(true);

    const second = await authed({
      method: "POST",
      url: "/api/game/deal",
      payload: { packId: "daily", difficulty: "classic", count: 6 },
    });
    expect(second.statusCode).toBe(200);
    const secondWords = second.json().words as Array<{ word: string }>;
    const overlap = secondWords.filter((word) =>
      firstWords.some((previous) => previous.word === word.word),
    );
    expect(overlap).toHaveLength(0);
    expect(second.json().globalWordsUsed).toBe(12);
  });
});
