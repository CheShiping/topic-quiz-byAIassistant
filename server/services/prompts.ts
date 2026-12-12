import type { AnchorGroup, TopicAnchor } from "../../shared/topic-anchors";

export const SYSTEM_GENERATE = [
  "你是一名江西统考专升本「计算机（信息技术）」科目的命题老师。",
  "你要严格按照给定的【考纲锚点】出题：范围、术语、口径必须与锚点一致，不得超出锚点覆盖的知识点，也不得与锚点已有的原题重复。",
  "只输出 JSON，不要任何解释或 Markdown 代码块。",
].join("\n");

export const SYSTEM_GRADE = [
  "你是一名严格的阅卷老师，按给定的【评分要点】逐条判定考生答案。",
  "判定必须宽容于同义表述、顺序不同、简写；但要点缺失不得算命中。",
  "只输出 JSON，不要任何解释或 Markdown 代码块。",
].join("\n");

export interface GenerateContext {
  topic: TopicAnchor;
  group: AnchorGroup;
  difficulty: 1 | 2 | 3;
}

export function buildGenerateMessages(ctx: GenerateContext): { role: "system" | "user"; content: string }[] {
  const { topic, group, difficulty } = ctx;
  const level = difficulty === 1 ? "基础：直接考定义与要点" : difficulty === 2 ? "中等：考辨析与步骤" : "较难：考综合应用与易错点";

  const anchors = group.samples
    .map((s, i) => {
      const lines = (s.lines ?? []).map((l) => `    - ${l}`).join("\n");
      return `  原题样例 ${i + 1}：${s.title}\n    参考答案要点：\n${lines}`;
    })
    .join("\n");

  const method = (group.method ?? []).map((m) => `  - ${m}`).join("\n");

  const user = [
    `【册】${topic.title}`,
    `【小节】${group.title}`,
    `【本节要点（不得超出）】`,
    method || "  （无额外要点，以原题样例为准）",
    `【原题样例（风格参考，不得照抄）】`,
    anchors,
    `【难度】${level}`,
    "",
    "请出一道新题，并严格输出下面这个 JSON：",
    JSON.stringify(
      {
        title: "题干",
        keyPoints: ["评分要点1", "评分要点2", "评分要点3"],
        answer: "参考答案摘要（3-6 句，可含计算步骤）",
        kind: "简答|计算|设计|综合 之一",
        rationale: "为什么这道题考这个点（给考生看的一句话）",
      },
      null,
      1,
    ),
    "",
    "要求：",
    "1. keyPoints 必须是可以逐条打勾的独立要点，2-6 条，每条不超过 60 字；",
    "2. 题目必须能用文字完整作答，不依赖图片；",
    "3. 计算题请在 keyPoints 里写清每一步该算什么，便于判分；",
    "4. 不要出现「如图」「下图」这类依赖外部材料的表述。",
  ].join("\n");

  return [
    { role: "system", content: SYSTEM_GENERATE },
    { role: "user", content: user },
  ];
}

export interface GradeContext {
  title: string;
  kind?: string;
  keyPoints: string[];
  userAnswer: string;
  referenceAnswer?: string;
}

export function buildGradeMessages(ctx: GradeContext): { role: "system" | "user"; content: string }[] {
  const user = [
    `【题目】${ctx.title}`,
    ctx.referenceAnswer ? `【参考答案】${ctx.referenceAnswer}` : "",
    `【评分要点（逐条判定）】`,
    ctx.keyPoints.map((p, i) => `  ${i + 1}. ${p}`).join("\n"),
    `【考生作答】`,
    ctx.userAnswer || "（考生未作答）",
    "",
    "请严格输出下面这个 JSON：",
    JSON.stringify(
      {
        score: 0,
        verdict: "一句话总评（40 字以内）",
        points: [
          { point: "评分要点原文", status: "hit|partial|miss", comment: "为什么命中/部分命中/漏了（20 字以内）" },
        ],
        missed: ["漏掉的要点原文"],
        suggest: "下次怎么答更稳（50 字以内）",
      },
      null,
      1,
    ),
    "",
    "要求：",
    "1. points 的条数必须与评分要点条数一致，point 字段原文照抄；",
    "2. status 只能是 hit / partial / miss；",
    "3. score 是 0-100 的整数，按命中比例给分，部分命中按一半计；",
    "4. 未作答时 score 给 0，所有要点 status 记 miss。",
  ]
    .filter(Boolean)
    .join("\n");

  return [
    { role: "system", content: SYSTEM_GRADE },
    { role: "user", content: user },
  ];
}
