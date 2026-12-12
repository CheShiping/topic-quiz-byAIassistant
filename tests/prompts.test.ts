import { describe, expect, it } from "vitest";
import { buildGenerateMessages, buildGradeMessages } from "../server/services/prompts";
import type { AnchorGroup, TopicAnchor } from "../shared/topic-anchors";

const group: AnchorGroup = {
  id: "t2-g1",
  title: "进制转换",
  method: ["非 10→10：按位权展开", "10→非 10：除基数取余"],
  samples: [{ title: "11010B =（ ）D", answer: "26", lines: ["按位权展开：1×2⁴+…=26"] }],
};

const topic: TopicAnchor = { id: "t2", title: "计算题专项", groups: [group] };

describe("出题提示词", () => {
  it("带上册名、小节、要点与原题样例", () => {
    const messages = buildGenerateMessages({ topic, group, difficulty: 2 });
    const user = messages[1].content;
    expect(user).toContain("计算题专项");
    expect(user).toContain("进制转换");
    expect(user).toContain("按位权展开");
    expect(user).toContain("11010B");
    expect(user).toContain("keyPoints");
  });

  it("要求只输出 JSON 且不得超纲", () => {
    const messages = buildGenerateMessages({ topic, group, difficulty: 2 });
    expect(messages[0].content).toContain("JSON");
    expect(messages[1].content).toContain("不得超出");
  });
});

describe("评分提示词", () => {
  it("逐条列出评分要点与考生作答", () => {
    const messages = buildGradeMessages({
      title: "11010B =（ ）D",
      kind: "计算",
      keyPoints: ["按位权展开", "结果是 26"],
      userAnswer: "11010B = 16+8+2 = 26",
    });
    const user = messages[1].content;
    expect(user).toContain("按位权展开");
    expect(user).toContain("结果是 26");
    expect(user).toContain("16+8+2 = 26");
    expect(user).toContain("hit");
  });

  it("未作答时明确要求全判 miss", () => {
    const messages = buildGradeMessages({
      title: "T",
      keyPoints: ["A", "B"],
      userAnswer: "",
    });
    expect(messages[1].content).toContain("未作答");
  });
});
