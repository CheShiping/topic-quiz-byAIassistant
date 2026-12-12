import { randomUUID } from "node:crypto";
import type {
  GeneratedQuestion,
  GradePoint,
  GradeResult,
  PointStatus,
  TopicId,
} from "../../shared/types";
import anchorsFile from "../../shared/topic-anchors.json" with { type: "json" };
import type { AnchorGroup, TopicAnchor } from "../../shared/topic-anchors";
import { AiError, chatCompletion, extractJson } from "./ai-client";
import { buildGenerateMessages, buildGradeMessages } from "./prompts";
import { resolveProvider, providerConfigured, type ResolvedProvider } from "../config";

const anchors = anchorsFile as { topics: TopicAnchor[] };

export function listTopics(): TopicAnchor[] {
  return anchors.topics;
}

export function findTopic(topicId: string): TopicAnchor | undefined {
  return anchors.topics.find((t) => t.id === topicId);
}

function pickGroup(topic: TopicAnchor): AnchorGroup {
  return topic.groups[Math.floor(Math.random() * topic.groups.length)];
}

function clean(text: string): string {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

function clampText(text: string, max: number): string {
  const t = clean(text);
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** 出题：把某个小节的锚点喂给模型，产出新题 + 可逐条判分的要点 */
export async function generateQuestion(opts: {
  topicId: TopicId;
  groupId?: string;
  difficulty?: 1 | 2 | 3;
  provider?: ResolvedProvider;
}): Promise<GeneratedQuestion> {
  const provider = opts.provider ?? resolveProvider();
  if (!providerConfigured(provider)) {
    throw new AiError("还没有配置模型服务", undefined, "在「AI 设置」里填 baseURL / model / key，或让部署方配置 .env");
  }

  const topic = findTopic(opts.topicId);
  if (!topic) throw new AiError(`未知专题 ${opts.topicId}`, 400);

  const group = opts.groupId
    ? topic.groups.find((g) => g.id === opts.groupId) ?? pickGroup(topic)
    : pickGroup(topic);

  const messages = buildGenerateMessages({ topic, group, difficulty: opts.difficulty ?? 2 });
  const raw = await chatCompletion({
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: provider.model,
    messages,
    temperature: 0.8,
    json: true,
  });

  const parsed = extractJson(raw) as {
    title?: string;
    keyPoints?: string[];
    answer?: string;
    kind?: string;
    rationale?: string;
  };

  const title = clean(parsed.title ?? "");
  if (!title) throw new AiError("模型没有给出题干", undefined, raw.slice(0, 200));

  const keyPoints = (parsed.keyPoints ?? [])
    .map((p) => clampText(p, 120))
    .filter(Boolean)
    .slice(0, 8);
  if (!keyPoints.length) {
    throw new AiError("模型没有给出评分要点", undefined, raw.slice(0, 200));
  }

  return {
    id: `ai-${topic.id}-${randomUUID().slice(0, 8)}`,
    topicId: topic.id,
    topicTitle: topic.title,
    groupId: group.id,
    groupTitle: group.title,
    kind: clean(parsed.kind ?? "简答") || "简答",
    title,
    keyPoints,
    answer: clampText(parsed.answer ?? "", 800),
    source: "ai",
    rationale: clampText(parsed.rationale ?? "", 120),
    createdAt: Date.now(),
  };
}

/** 兜底：从锚点里的原题样例直接出一题（不花模型钱，也保证不超纲） */
export function pickOriginal(topicId: TopicId): GeneratedQuestion {
  const topic = findTopic(topicId);
  if (!topic) throw new AiError(`未知专题 ${topicId}`, 400);
  const group = pickGroup(topic);
  const sample = group.samples[Math.floor(Math.random() * group.samples.length)];
  const keyPoints = (sample.lines ?? []).map((l) => clampText(l, 120)).filter(Boolean);
  return {
    id: `orig-${topic.id}-${randomUUID().slice(0, 8)}`,
    topicId: topic.id,
    topicTitle: topic.title,
    groupId: group.id,
    groupTitle: group.title,
    kind: topic.title.includes("计算") ? "计算" : topic.title.includes("综合") ? "综合" : "简答",
    title: clean(sample.title),
    keyPoints: keyPoints.length ? keyPoints : ["能完整说出该要点的含义与步骤"],
    answer: clean(sample.answer ?? ""),
    source: "original",
    rationale: `取自《${topic.title}》「${group.title}」的原题`,
    createdAt: Date.now(),
  };
}

const STATUSES: PointStatus[] = ["hit", "partial", "miss"];

/** 评分：逐条对照要点给命中表 + 总分 + 总评 */
export async function gradeAnswer(opts: {
  title: string;
  kind?: string;
  keyPoints: string[];
  userAnswer: string;
  referenceAnswer?: string;
  provider?: ResolvedProvider;
}): Promise<GradeResult> {
  const provider = opts.provider ?? resolveProvider();
  if (!providerConfigured(provider)) {
    throw new AiError("还没有配置模型服务", undefined, "在「AI 设置」里填 baseURL / model / key");
  }

  const messages = buildGradeMessages({
    title: opts.title,
    kind: opts.kind ?? "简答",
    keyPoints: opts.keyPoints,
    userAnswer: opts.userAnswer,
    referenceAnswer: opts.referenceAnswer,
  });

  const raw = await chatCompletion({
    baseUrl: provider.baseUrl,
    apiKey: provider.apiKey,
    model: provider.model,
    messages,
    temperature: 0.2,
    json: true,
  });

  const parsed = extractJson(raw) as {
    score?: number;
    verdict?: string;
    points?: { point?: string; status?: string; comment?: string }[];
    missed?: string[];
    suggest?: string;
  };

  const points: GradePoint[] = (parsed.points ?? [])
    .map((p) => ({
      point: clean(p.point ?? ""),
      status: (STATUSES.includes(p.status as PointStatus) ? p.status : "miss") as PointStatus,
      comment: clean(p.comment ?? ""),
    }))
    .filter((p) => p.point);

  if (!points.length) throw new AiError("模型没有给出逐条判定", undefined, raw.slice(0, 200));

  // 要点条数对不上时按位置补齐，保证命中表与要点一一对应
  const aligned: GradePoint[] = opts.keyPoints.map((kp, i) => {
    const hit = points.find((p) => p.point === kp) ?? points[i];
    return hit
      ? { point: kp, status: hit.status, comment: hit.comment }
      : { point: kp, status: "miss" as PointStatus };
  });

  const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score ?? 0))));
  const missed = aligned.filter((p) => p.status !== "hit").map((p) => p.point);

  return {
    score,
    verdict: clampText(parsed.verdict ?? "", 80),
    points: aligned,
    missed,
    suggest: clampText(parsed.suggest ?? "", 120),
  };
}
