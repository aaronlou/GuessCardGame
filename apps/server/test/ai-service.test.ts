import { describe, expect, it, vi } from "vitest";
import { AiServiceError, createAiService } from "../src/services/ai.js";

const generatedWords = [
  "月球", "火箭", "宇航员", "银河系", "望远镜", "外星人",
  "太空站", "光年", "火星", "星云", "流星雨", "返回舱",
  "失重", "宇宙飞船", "探测器", "陨石",
];

const makeContent = () =>
  JSON.stringify({
    name: "星际漫游",
    tagline: "坐上飞船，去词里兜一圈",
    words: generatedWords.map((word, index) => ({
      word,
      difficulty: (index % 3) + 1,
    })),
  });

const makeService = (apiKey = "test-key") => {
  const fetchImpl = vi.fn(async () =>
    new Response(
      JSON.stringify({ choices: [{ message: { content: makeContent() } }] }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ),
  );
  const service = createAiService({
    config: {
      apiKey: apiKey || undefined,
      baseUrl: "https://deepseek.example.com/",
      model: "deepseek-chat",
      timeoutMs: 5_000,
    },
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });
  return { service, fetchImpl };
};

describe("DeepSeek integration", () => {
  it("sends a chat completion request and maps the result into a pack", async () => {
    const { service, fetchImpl } = makeService();
    const pack = await service.generate({
      theme: "太空探险",
      audience: "family",
      difficulty: "classic",
      count: 24,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://deepseek.example.com/chat/completions");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe("deepseek-chat");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0].role).toBe("system");

    expect(pack.name).toBe("星际漫游");
    expect(pack.source).toBe("ai");
    expect(pack.words.length).toBe(16);
    expect(pack.words.every((word) => word.pinyin.length > 0)).toBe(true);
    expect(pack.sampleWords).toHaveLength(3);
  });

  it("puts the under-12 comprehension rule into the prompt", async () => {
    const { service, fetchImpl } = makeService();
    await service.generate({
      theme: "办公室黑话",
      audience: "friends",
      difficulty: "spicy",
      count: 24,
    });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    const prompt = body.messages.map((message: { content: string }) => message.content).join("\n");
    expect(prompt).toContain("12 岁以下");
    expect(prompt).toContain("儿童");
    expect(prompt).toContain("办公室黑话");
    expect(prompt).toContain("转化成孩子能理解");
    expect(prompt).toContain("在 12 岁以下孩子理解范围内");
  });

  it("asks the model to avoid already-seen words and filters them out", async () => {
    const { service, fetchImpl } = makeService();
    const pack = await service.generate({
      theme: "太空探险",
      audience: "family",
      difficulty: "classic",
      difficultyLevel: 3,
      count: 24,
      exclude: ["月球", "火箭"],
    });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    const prompt = body.messages.map((message: { content: string }) => message.content).join("\n");
    expect(prompt).toContain("本场已经出现过这些词");
    expect(prompt).toContain("月球、火箭");
    expect(pack.words.map((word) => word.word)).not.toContain("月球");
    expect(pack.words.map((word) => word.word)).not.toContain("火箭");
  });

  it("turns the 1-5 slider into a mixed difficulty prompt", async () => {
    const { service, fetchImpl } = makeService();
    await service.generate({
      theme: "星空露营",
      audience: "family",
      difficulty: "spicy",
      difficultyLevel: 5,
      count: 24,
    });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(String(init.body));
    const prompt = body.messages.map((message: { content: string }) => message.content).join("\n");
    expect(prompt).toContain("第 5 / 5 档");
    expect(prompt).toContain("烧脑挑战");
    expect(prompt).toContain("简单 12%");
    expect(prompt).toContain("中等 30%");
    expect(prompt).toContain("较难 58%");
    expect(prompt).toContain("每个难度档至少出现 2 个");
    expect(prompt).toContain("不能只给同一类题");
  });

  it("caches identical generations", async () => {
    const { service, fetchImpl } = makeService();
    const input = { theme: "太空探险", audience: "family" as const, difficulty: "classic" as const, count: 24 };
    await service.generate(input);
    await service.generate(input);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("bypasses the cache when fresh is requested", async () => {
    const { service, fetchImpl } = makeService();
    const input = { theme: "太空探险", audience: "family" as const, difficulty: "classic" as const, count: 24 };
    await service.generate(input);
    await service.generate(input);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await service.generate({ ...input, fresh: true });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const freshBody = JSON.parse(String((fetchImpl.mock.calls[1] as unknown as [string, RequestInit])[1].body));
    expect(freshBody.messages[1].content).toContain("重写请求");
  });

  it("throws a typed not-configured error without an API key", async () => {
    const { service, fetchImpl } = makeService("");
    await expect(
      service.generate({ theme: "太空探险", audience: "family", difficulty: "classic" }),
    ).rejects.toMatchObject({ code: "AI_NOT_CONFIGURED" } satisfies Partial<AiServiceError>);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects malformed upstream output", async () => {
    const fetchImpl = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: "今天不想写 JSON" } }] }), {
        status: 200,
      }),
    );
    const service = createAiService({
      config: {
        apiKey: "test-key",
        baseUrl: "https://deepseek.example.com",
        model: "deepseek-chat",
        timeoutMs: 5_000,
      },
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(
      service.generate({ theme: "太空探险", audience: "family", difficulty: "classic" }),
    ).rejects.toMatchObject({ code: "AI_INVALID_OUTPUT" });
  });
});
