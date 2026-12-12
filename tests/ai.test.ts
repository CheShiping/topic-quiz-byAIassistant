import { afterEach, describe, expect, it, vi } from "vitest";
import { gradeAnswer, pickOriginal } from "../server/services/ai";
import type { GradeResult } from "../shared/types";

const provider = { baseUrl: "https://example.test/v1", apiKey: "k", model: "m", overridden: false };

afterEach(() => {
  vi.unstubAllGlobals();
});

function mockChat(content: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    ),
  );
}

describe("评分", () => {
  it("把模型的逐条判定对齐到评分要点条数", async () => {
    mockChat(
      JSON.stringify({
        score: 60,
        verdict: "答到一半",
        points: [{ point: "要点一", status: "hit", comment: "写了" }],
        missed: ["要点二"],
        suggest: "补上第二步",
      }),
    );

    const result: GradeResult = await gradeAnswer({
      title: "T",
      keyPoints: ["要点一", "要点二", "要点三"],
      userAnswer: "我只写了一点",
      provider,
    });

    expect(result.points).toHaveLength(3);
    expect(result.points[0].status).toBe("hit");
    expect(result.points[1].status).toBe("miss");
    expect(result.missed).toContain("要点二");
    expect(result.score).toBe(60);
  });

  it("非法 status 归一为 miss", async () => {
    mockChat(
      JSON.stringify({
        score: 10,
        verdict: "v",
        points: [{ point: "要点一", status: "unknown" }],
      }),
    );
    const result = await gradeAnswer({
      title: "T",
      keyPoints: ["要点一"],
      userAnswer: "x",
      provider,
    });
    expect(result.points[0].status).toBe("miss");
  });
});

describe("原题兜底", () => {
  it("取锚点里的原题，标注 source=original", () => {
    const q = pickOriginal("t2");
    expect(q.source).toBe("original");
    expect(q.title.length).toBeGreaterThan(0);
    expect(q.keyPoints.length).toBeGreaterThan(0);
  });
});
