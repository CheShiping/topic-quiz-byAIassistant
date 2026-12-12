import { Router, type NextFunction, type Request, type Response } from "express";
import type { ProviderOverride, TopicId } from "../../shared/types";
import { RATE_LIMIT_PER_MIN, providerConfigured, resolveProvider } from "../config";
import { accessGuard } from "../middleware/guard";
import { allow } from "../services/rate-limit";
import { gradeAnswer, generateQuestion, listTopics, pickOriginal } from "../services/ai";
import { HttpError, fail, ok } from "../http";
import { AiError } from "../services/ai-client";
import {
  addSharedGenerated,
  clearSharedGenerated,
  getSharedDaily,
  getSharedState,
  saveSharedDaily,
  sharedStoreEnabled,
  sharedTodayKey,
} from "../services/shared-store";
import type { GeneratedQuestion } from "../../shared/types";

type Handler = (req: Request, res: Response) => Promise<void>;

function wrap(fn: Handler) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res).catch(next);
  };
}

function clientIp(req: Request): string {
  const fwd = req.header("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.ip ?? "unknown";
}

/** 界面临时覆盖的服务商配置；不带就用服务端 .env */
function overrideOf(req: Request): ProviderOverride | undefined {
  const body = (req.body ?? {}) as { provider?: ProviderOverride };
  const p = body.provider;
  if (!p) return undefined;
  const out: ProviderOverride = {};
  if (typeof p.baseUrl === "string" && p.baseUrl.trim()) out.baseUrl = p.baseUrl.trim();
  if (typeof p.model === "string" && p.model.trim()) out.model = p.model.trim();
  if (typeof p.apiKey === "string" && p.apiKey.trim()) out.apiKey = p.apiKey.trim();
  return Object.keys(out).length ? out : undefined;
}

export function createApiRouter(): Router {
  const router = Router();

  router.use(accessGuard);

  router.use((req, res, next) => {
    if (!allow(clientIp(req), RATE_LIMIT_PER_MIN)) {
      res.status(429).json(fail("请求太频繁", `每分钟最多 ${RATE_LIMIT_PER_MIN} 次`));
      return;
    }
    next();
  });

  router.get("/health", (req, res) => {
    const provider = resolveProvider(overrideOf(req));
    res.json(
      // 只回「能不能用」；服务端预置的地址、模型、key 一律不下发
      ok({
        configured: providerConfigured(provider),
        hasServerKey: Boolean((process.env.LLM_API_KEY ?? "").trim()),
        overridden: provider.overridden,
      }),
    );
  });

  router.get("/topics", (_req, res) => {
    res.json(
      ok(
        listTopics().map((t) => ({
          id: t.id,
          title: t.title,
          groupCount: t.groups.length,
          groups: t.groups.map((g) => ({ id: g.id, title: g.title })),
        })),
      ),
    );
  });

  router.get(
    "/shared/state",
    wrap(async (_req, res) => {
      try {
        res.json(ok(await getSharedState()));
      } catch {
        throw new HttpError(
          "共享状态读取失败",
          502,
          "检查服务端的 SHARED_STORE_URL / SHARED_STORE_TOKEN 配置",
        );
      }
    }),
  );

  router.post(
    "/shared/generated",
    wrap(async (req, res) => {
      const question = (req.body ?? {}) as { question?: GeneratedQuestion };
      const q = question.question;
      if (!q || typeof q.id !== "string" || typeof q.title !== "string" || !Array.isArray(q.keyPoints)) {
        throw new HttpError("题目格式不对", 400);
      }
      try {
        await addSharedGenerated(q);
        res.json(ok({ saved: true }));
      } catch {
        throw new HttpError("共享题目写入失败", 502, "检查共享存储配置");
      }
    }),
  );

  router.delete(
    "/shared/generated",
    wrap(async (_req, res) => {
      try {
        await clearSharedGenerated();
        res.json(ok({ cleared: true }));
      } catch {
        throw new HttpError("共享题目清空失败", 502, "检查共享存储配置");
      }
    }),
  );

  router.post(
    "/daily",
    wrap(async (req, res) => {
      const body = (req.body ?? {}) as {
        topicId?: TopicId;
        groupId?: string;
        difficulty?: 1 | 2 | 3;
      };
      const day = sharedTodayKey();
      // 一天只出一次题：当天那道题存在共享存储里，谁来都是同一道
      if (sharedStoreEnabled()) {
        const cached = await getSharedDaily(day);
        if (cached) {
          res.json(ok(cached));
          return;
        }
      }
      const topicId = body.topicId ?? listTopics()[Math.floor(Math.random() * listTopics().length)].id;
      const question = await generateQuestion({
        topicId,
        groupId: body.groupId,
        difficulty: body.difficulty,
        provider: resolveProvider(overrideOf(req)),
      });
      // 并发时以先写入的那道为准，保证全站当天只有一道题
      const settled = sharedStoreEnabled()
        ? await saveSharedDaily(day, question)
        : question;
      res.json(ok(settled));
    }),
  );

  router.post(
    "/original",
    wrap(async (req, res) => {
      const body = (req.body ?? {}) as { topicId?: TopicId };
      const topicId = body.topicId ?? listTopics()[0].id;
      res.json(ok(pickOriginal(topicId)));
    }),
  );

  router.post(
    "/quiz",
    wrap(async (req, res) => {
      const body = (req.body ?? {}) as {
        topicIds?: TopicId[];
        /** 用户选定的考点（册 + 小节）；给了就只在这些点里出题 */
        points?: { topicId: TopicId; groupId: string }[];
        count?: number;
        difficulty?: 1 | 2 | 3;
      };
      const count = Math.max(1, Math.min(10, Number(body.count ?? 3)));
      const provider = resolveProvider(overrideOf(req));
      const topics = listTopics();

      // 优先用用户选的考点；没选就退回按册随机
      const points = (body.points ?? [])
        .map((p) => {
          const topic = topics.find((t) => t.id === p.topicId);
          const group = topic?.groups.find((g) => g.id === p.groupId);
          return topic && group ? { topic, group } : null;
        })
        .filter((x): x is { topic: (typeof topics)[number]; group: (typeof topics)[number]["groups"][number] } => Boolean(x));

      const pool = body.topicIds?.length
        ? topics.filter((t) => body.topicIds!.includes(t.id))
        : topics;
      if (!points.length && !pool.length) throw new HttpError("没有可用的专题", 400);

      // 并行出题：3 道题串行要 30-60 秒，并行只要一次等待
      const questions = await Promise.all(
        Array.from({ length: count }, () => {
          if (points.length) {
            const picked = points[Math.floor(Math.random() * points.length)]!;
            return generateQuestion({
              topicId: picked.topic.id,
              groupId: picked.group.id,
              difficulty: body.difficulty,
              provider,
            });
          }
          const topic = pool[Math.floor(Math.random() * pool.length)]!;
          return generateQuestion({
            topicId: topic.id,
            difficulty: body.difficulty,
            provider,
          });
        }),
      );
      res.json(ok({ questions }));
    }),
  );

  router.post(
    "/grade",
    wrap(async (req, res) => {
      const body = (req.body ?? {}) as {
        title?: string;
        kind?: string;
        keyPoints?: string[];
        userAnswer?: string;
        referenceAnswer?: string;
      };
      if (!body.title) throw new HttpError("缺少题目", 400);
      if (!Array.isArray(body.keyPoints) || !body.keyPoints.length) {
        throw new HttpError("缺少评分要点", 400);
      }
      const result = await gradeAnswer({
        title: body.title,
        kind: body.kind,
        keyPoints: body.keyPoints,
        userAnswer: body.userAnswer ?? "",
        referenceAnswer: body.referenceAnswer,
        provider: resolveProvider(overrideOf(req)),
      });
      res.json(ok(result));
    }),
  );

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json(fail(err.message, err.hint));
      return;
    }
    if (err instanceof AiError) {
      res.status(502).json(fail(err.message, err.hint));
      return;
    }
    const message = err instanceof Error ? err.message : String(err);
    console.error("[topic-quiz] 未处理异常:", err);
    res.status(500).json(fail(message || "服务器内部错误"));
  });

  return router;
}
