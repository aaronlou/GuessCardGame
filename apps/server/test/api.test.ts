import type { AiPack } from "@cibudayi/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config.js";
import type { AiService } from "../src/services/ai.js";

const testConfig: AppConfig = {
  port: 0,
  host: "127.0.0.1",
  isProduction: false,
  corsOrigins: ["http://localhost:5173"],
  webDist: "/tmp/cibudayi-no-web-build",
  deepseek: {
    apiKey: undefined,
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-chat",
    timeoutMs: 1000,
  },
};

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

describe("词不达意 API", () => {
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeAll(async () => {
    app = await createApp({ config: testConfig, logger: false });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("reports health and pack count", async () => {
    const response = await app.inject({ method: "GET", url: "/api/health" });
    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.ok).toBe(true);
    expect(body.packCount).toBe(8);
    expect(body.aiConfigured).toBe(false);
  });

  it("lists all curated packs with playable metadata", async () => {
    const response = await app.inject({ method: "GET", url: "/api/packs" });
    expect(response.statusCode).toBe(200);
    const { packs } = response.json();
    expect(packs).toHaveLength(8);
    for (const pack of packs) {
      expect(pack.wordCount).toBeGreaterThanOrEqual(40);
      expect(pack.sampleWords).toHaveLength(3);
      expect(pack.mark.length).toBeGreaterThan(0);
    }
  });

  it("deals unique words with pinyin for a pack", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/packs/animals/words?difficulty=classic&count=20",
    });
    expect(response.statusCode).toBe(200);
    const { pack, words } = response.json();
    expect(pack.id).toBe("animals");
    expect(words).toHaveLength(20);
    expect(new Set(words.map((word: { word: string }) => word.word)).size).toBe(20);
    expect(words.every((word: { pinyin: string }) => word.pinyin.length > 0)).toBe(true);
  });

  it("filters spicy words to difficulty 2 or 3", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/packs/food/words?difficulty=spicy&count=200",
    });
    expect(response.statusCode).toBe(200);
    const { words } = response.json();
    expect(words.length).toBeGreaterThan(10);
    expect(words.every((word: { difficulty: number }) => word.difficulty >= 2)).toBe(true);
  });

  it("returns friendly errors for bad input and missing packs", async () => {
    const missing = await app.inject({
      method: "GET",
      url: "/api/packs/nope/words?difficulty=classic",
    });
    expect(missing.statusCode).toBe(404);
    expect(missing.json().error.code).toBe("PACK_NOT_FOUND");

    const badQuery = await app.inject({
      method: "GET",
      url: "/api/packs/daily/words?difficulty=impossible",
    });
    expect(badQuery.statusCode).toBe(400);
    expect(badQuery.json().error.code).toBe("INVALID_REQUEST");
  });

  it("refuses AI generation gracefully when no key is configured", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/ai/packs",
      payload: { theme: "太空探险", audience: "family", difficulty: "classic", count: 24 },
    });
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("AI_NOT_CONFIGURED");
  });
});

describe("AI route with an injected provider", () => {
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeAll(async () => {
    app = await createApp({ config: testConfig, logger: false, aiService: fakeAiService });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("generates and returns an AI pack", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/ai/packs",
      payload: { theme: "太空探险", audience: "kids", difficulty: "spicy", count: 20 },
    });
    expect(response.statusCode).toBe(201);
    const { pack } = response.json();
    expect(pack.name).toBe("测试词局");
    expect(pack.words).toHaveLength(3);
  });

  it("validates the theme and count", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/ai/packs",
      payload: { theme: "x", audience: "family", difficulty: "classic", count: 200 },
    });
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_REQUEST");
  });
});
