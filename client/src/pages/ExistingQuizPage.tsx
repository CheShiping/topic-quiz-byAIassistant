import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GradePanel } from "@/components/GradePanel";
import { ApiError, postJson } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { fetchTopicDetail, fetchTopicIndex, type TopicDetail } from "@/lib/topics";
import type { GradeResult, TopicMeta } from "@shared/types";

interface Picked {
  id: string;
  title: string;
  kind: string;
  topicId: string;
  topicTitle: string;
  groupId: string;
  groupTitle: string;
  keyPoints: string[];
  referenceAnswer?: string;
}

/**
 * 专题测验：拿专题库里**现有的原书题**来答，答完由 AI 按原书要点评分。
 * 与「快速测验」（AI 在选定考点上出新题）是两个功能。
 */
export function ExistingQuizPage() {
  const provider = useAppStore((s) => s.provider);
  const addGenerated = useAppStore((s) => s.addGenerated);
  const [index, setIndex] = useState<TopicMeta[]>([]);
  const [detail, setDetail] = useState<TopicDetail | null>(null);
  const [bookId, setBookId] = useState<string>("");
  const [groupId, setGroupId] = useState<string>("");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, GradeResult>>({});
  const [grading, setGrading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    fetchTopicIndex()
      .then((d) => setIndex(d.topics))
      .catch(() => setError("题库目录加载失败"));
  }, []);

  useEffect(() => {
    if (!bookId) {
      setDetail(null);
      return;
    }
    setPicked([]);
    setGrades({});
    setAnswers({});
    fetchTopicDetail(bookId)
      .then(setDetail)
      .catch(() => setError("该册内容加载失败"));
  }, [bookId]);

  const questions = useMemo(() => {
    if (!detail) return [];
    return groupId ? detail.questions.filter((q) => q.g === groupId) : detail.questions;
  }, [detail, groupId]);

  function toggle(q: Picked) {
    setPicked((p) => (p.some((x) => x.id === q.id) ? p.filter((x) => x.id !== q.id) : [...p, q]));
  }

  async function grade(q: Picked) {
    setGrading(q.id);
    setError(null);
    try {
      const result = await postJson<GradeResult>(
        "/api/grade",
        {
          title: q.title,
          kind: q.kind,
          keyPoints: q.keyPoints,
          userAnswer: answers[q.id] ?? "",
          referenceAnswer: q.referenceAnswer,
        },
        provider,
      );
      setGrades((g) => ({ ...g, [q.id]: result }));
      addGenerated({
        id: q.id,
        topicId: q.topicId as never,
        topicTitle: q.topicTitle,
        groupId: q.groupId,
        groupTitle: q.groupTitle,
        kind: q.kind,
        title: q.title,
        keyPoints: q.keyPoints,
        answer: q.referenceAnswer ?? "",
        source: "original",
        createdAt: Date.now(),
      });
    } catch (e) {
      const err = e as ApiError;
      setError(err.message);
      setHint(err.hint ?? null);
    } finally {
      setGrading(null);
    }
  }

  function toPicked(q: TopicDetail["questions"][number], groupTitle: string): Picked {
    const keyPoints = (q.lines ?? []).filter(Boolean).slice(0, 6);
    return {
      id: q.id,
      title: q.title,
      kind: groupTitle.includes("计算") ? "计算" : "简答",
      topicId: bookId,
      topicTitle: detail?.title ?? "",
      groupId: q.g,
      groupTitle,
      keyPoints: keyPoints.length ? keyPoints : q.answer ? [q.answer] : ["能完整说出该题的作答要点"],
      referenceAnswer: q.answer,
    };
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">专题测验</h1>
        <span className="text-[13px] text-muted-ink">拿专题库里的原书题来答，AI 按原书要点逐条评分</span>
      </header>

      {error ? (
        <p className="rounded-[8px] bg-[#fdeeeb] px-3 py-2 text-[13px] text-[#b3261e]">
          {error}
          {hint ? ` · ${hint}` : ""}
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card>
          <CardContent className="space-y-3 pt-5">
            <p className="text-[13px] font-semibold text-ink">① 选册</p>
            <div className="flex flex-wrap gap-2">
              {index.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setBookId(t.id);
                    setGroupId("");
                  }}
                  aria-pressed={bookId === t.id}
                  className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    bookId === t.id
                      ? "bg-etsy text-white"
                      : "bg-surface-soft text-body hover:bg-[#eae4db]"
                  }`}
                >
                  {t.title}
                </button>
              ))}
            </div>

            {detail ? (
              <>
                <p className="pt-1 text-[13px] font-semibold text-ink">② 缩小到小节</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGroupId("")}
                    aria-pressed={groupId === ""}
                    className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                      groupId === "" ? "bg-ink text-white" : "bg-surface-soft text-body"
                    }`}
                  >
                    全部
                  </button>
                  {detail.groups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGroupId(g.id)}
                      aria-pressed={groupId === g.id}
                      className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${
                        groupId === g.id ? "bg-ink text-white" : "bg-surface-soft text-body"
                      }`}
                    >
                      {g.title}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 pt-5">
            <p className="text-[13px] font-semibold text-ink">
              ③ 勾要答的原书题
              {detail ? (
                <span className="ml-2 font-normal text-muted-ink">
                  {detail.title} · {questions.length} 题可选 · 已选 {picked.length}
                </span>
              ) : null}
            </p>

            {!detail ? (
              <p className="py-6 text-center text-[13px] text-muted-ink">先在左边选一册</p>
            ) : (
              <ul className="max-h-[320px] space-y-1.5 overflow-y-auto pr-1">
                {questions.map((q) => {
                  const groupTitle = detail.groups.find((g) => g.id === q.g)?.title ?? "";
                  const on = picked.some((p) => p.id === q.id);
                  return (
                    <li key={q.id}>
                      <button
                        type="button"
                        onClick={() => toggle(toPicked(q, groupTitle))}
                        aria-pressed={on}
                        className={`w-full rounded-[8px] border px-3 py-2 text-left transition-colors ${
                          on ? "border-etsy bg-[#fdf1ea]" : "border-hairline bg-white hover:bg-surface-soft"
                        }`}
                      >
                        <span className="flex items-start gap-2">
                          <span
                            className={`mt-[3px] flex size-4 shrink-0 items-center justify-center rounded-[4px] border text-[10px] ${
                              on ? "border-etsy bg-etsy text-white" : "border-[#bdbdbd]"
                            }`}
                            aria-hidden
                          >
                            {on ? "✓" : ""}
                          </span>
                          <span className="min-w-0 text-[13px] leading-5 text-ink">{q.title}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {picked.length ? (
        <ol className="space-y-3">
          {picked.map((q, i) => {
            const g = grades[q.id];
            return (
              <li key={q.id}>
                <Card>
                  <CardContent className="space-y-3 pt-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="num text-[12px] font-semibold text-muted-ink">
                        第 {i + 1} 题
                      </span>
                      <Badge className="rounded-full bg-cream text-etsy-brown">{q.groupTitle}</Badge>
                      <Badge variant="secondary" className="rounded-full">
                        原书题
                      </Badge>
                    </div>
                    <h2 className="text-[16px] leading-[1.6] font-semibold text-ink">{q.title}</h2>

                    {!g ? (
                      <>
                        <Textarea
                          value={answers[q.id] ?? ""}
                          onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                          placeholder="写下你的答案，AI 会按原书要点逐条判"
                          className="min-h-[120px] resize-none rounded-[8px] border-[#bdbdbd] text-[14px] leading-7"
                        />
                        <Button
                          onClick={() => void grade(q)}
                          disabled={grading === q.id}
                          className="h-10 rounded-full bg-etsy px-5 text-[14px] font-semibold text-white hover:bg-etsy-pressed"
                        >
                          {grading === q.id ? (
                            <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
                          ) : null}
                          提交评分
                        </Button>
                      </>
                    ) : (
                      <GradePanel result={g} />
                    )}
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
