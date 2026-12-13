import { describe, expect, it } from "vitest";
import { AiServiceError, parseAiPackContent } from "../src/services/ai.js";

describe("parseAiPackContent", () => {
  it("parses fenced JSON and removes duplicate or invalid words", () => {
    const content = `这是结果：
\`\`\`json
{
  "name": "星际漫游",
  "tagline": "坐上飞船，去词里兜一圈",
  "words": [
    {"word": "月球", "difficulty": 1},
    {"word": "月球", "difficulty": 2},
    {"word": "火箭", "difficulty": 2},
    {"word": "宇航员", "difficulty": 3},
    {"word": "银河系", "difficulty": 2},
    {"word": "望远镜", "difficulty": 1},
    {"word": "外星人", "difficulty": 2},
    {"word": "太空站", "difficulty": 3},
    {"word": "光年", "difficulty": 3},
    {"word": "火星", "difficulty": 1},
    {"word": "星云", "difficulty": 3},
    {"word": "流星雨", "difficulty": 2},
    {"word": "返回舱", "difficulty": 3},
    {"word": "失重", "difficulty": 2},
    {"word": "宇宙飞船", "difficulty": 1},
    {"word": "探测器", "difficulty": 3}
  ]
}
\`\`\``;
    const result = parseAiPackContent(content);
    expect(result.name).toBe("星际漫游");
    expect(result.words).toHaveLength(15);
    expect(new Set(result.words.map((word) => word.word)).size).toBe(15);
  });

  it("throws a typed error when the model does not return JSON", () => {
    expect(() => parseAiPackContent("对不起，我今天词穷了")).toThrow(AiServiceError);
  });

  it("rejects a pack that only contains one difficulty", () => {
    const content = JSON.stringify({
      name: "单一难度",
      tagline: "所有词语都是同一个难度",
      words: Array.from({ length: 12 }, (_, index) => ({
        word: `词语${index}`,
        difficulty: 2,
      })),
    });
    expect(() => parseAiPackContent(content)).toThrow(AiServiceError);
  });

  it("throws when too few usable words remain", () => {
    const content = JSON.stringify({
      name: "空词局",
      tagline: "什么都没有",
      words: [
        { word: "月球", difficulty: 1 },
        { word: "火箭", difficulty: 2 },
      ],
    });
    expect(() => parseAiPackContent(content)).toThrow(AiServiceError);
  });
});
