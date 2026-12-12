import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { GradePanel } from "@/components/GradePanel";
import { ApiError, postJson } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import { fetchTopicDetail, fetchTopicIndex, type TopicDetail } from "@/lib/topics";
import type { GeneratedQuestion, GradeResult, TopicMeta } from "@shared/types";

interface Picked {
  topicId: string;
  groupId: string;
}

/** 快速测验：先选册，再勾具体考点（小节），AI 只负责在该考点上随机出题 */
export function QuizPage() {
  const provider = useAppStore((s) => s.provider);
  const addGenerated = useAppStore((s) => s.addGenerated);
  const [index, setIndex] = useState<TopicMeta[]>([]);
  const [detail, setDetail] = useState<TopicDetail | null>(null);
  const [bookId, setBookId] = useState<string>("");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [count, setCount] = useState(3);
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(2);
  const [questions, setQuestions] = useState<GeneratedQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, GradeResult>>({});
  const [loading, setLoading] = useState(false);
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
    fetchTopicDetail(bookId)
      .then(setDetail)
      .catch(() => setError("该册内容加载失败"));
  }, [bookId]);

  function togglePoint(groupId: string) {
    setPicked((p) =>
      p.some((x) => x.groupId === groupId)
        ? p.filter((x) => x.groupId !== groupId)
        : [...p, { topicId: bookId, groupId }],
    );
  }

  async function start() {
    setLoading(true);
    setError(null);
    setHint(null);
    try {
      const res = await postJson<{ questions: GeneratedQuestion[] }>(
        "/api/quiz",
        { points: picked, count, difficulty },
        provider,
      );
      res.questions.forEach(addGenerated);
      setQuestions(res.questions);
      setAnswers({});
      setGrades({});
    } catch (e) {
      const err = e as ApiError;
      setError(err.message);
      setHint(err.hint ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function gradeOne(q: GeneratedQuestion) {
    setError(null);
    try {
      const result = await postJson<GradeResult>(
        "/api/grade",
        {
          title: q.title,
          kind: q.kind,
          keyPoints: q.keyPoints,
          userAnswer: answers[q.id] ?? "",
          referenceAnswer: q.answer,
        },
        provider,
      );
      setGrades((g) => ({ ...g, [q.id]: result }));
    } catch (e) {
      const err = e as ApiError;
      setError(err.message);
      setHint(err.hint ?? null);
    }
  }

  const graded = Object.keys(grades).length;

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">快速测验</h1>
        <span className="text-[13px] text-muted-ink">先选考点，AI 在这个考点上随机出题</span>
      </header>

      {questions.length === 0 ? (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* 第一步：选册 */}
          <Card>
            <CardContent className="space-y-3 pt-5">
              <p className="text-[13px] font-semibold text-ink">① 选专题册</p>
              <div className="flex flex-wrap gap-2">
                {index.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setBookId(t.id);
                      setPicked([]);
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
              <p className="text-[11.5px] leading-5 text-muted-ink-soft">
                不勾具体考点＝在这一册里随机抽点出题。
              </p>
            </CardContent>
          </Card>

          {/* 第二步：勾考点 */}
          <Card>
            <CardContent className="space-y-3 pt-5">
              <p className="text-[13px] font-semibold text-ink">
                ② 勾要练的考点
                {detail ? (
                  <span className="ml-2 font-normal text-muted-ink">
                    {detail.title} · 已选 {picked.length} 个
                  </span>
                ) : null}
              </p>

              {!detail ? (
                <p className="py-6 text-center text-[13px] text-muted-ink">先在左边选一册</p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {detail.groups.map((g) => {
                    const on = picked.some((p) => p.groupId === g.id);
                    const n = detail.questions.filter((q) => q.g === g.id).length;
                    return (
                      <li key={g.id}>
                        <button
                          type="button"
                          onClick={() => togglePoint(g.id)}
                          aria-pressed={on}
                          className={`w-full rounded-[8px] border px-3 py-2.5 text-left transition-colors ${
                            on
                              ? "border-etsy bg-[#fdf1ea]"
                              : "border-hairline bg-white hover:bg-surface-soft"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={`flex size-4 shrink-0 items-center justify-center rounded-[4px] border text-[10px] ${
                                on ? "border-etsy bg-etsy text-white" : "border-[#bdbdbd]"
                              }`}
                              aria-hidden
                            >
                              {on ? "✓" : ""}
                            </span>
                            <span className="truncate text-[13.5px] font-semibold text-ink">
                              {g.title}
                            </span>
                            {g.weight ? (
                              <span className="num ml-auto shrink-0 text-[11px] text-muted-ink">
                                {g.weight}
                              </span>
                            ) : null}
                          </span>
                          <span className="num mt-1 block text-[11px] text-muted-ink-soft">
                            {g.range ?? ""} · {n} 题
                          </span>
                          {g.method?.length ? (
                            <span className="mt-1 block text-[11.5px] leading-5 text-muted-ink">
                              {g.method[0]}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex flex-wrap items-end gap-5 pt-1">
                <label className="text-[13px]">
                  <span className="block font-semibold text-ink">题数</span>
                  <Select value={String(count)} onValueChange={(v) => setCount(Number(v))}>
                    <SelectTrigger className="mt-1.5 w-[124px]" aria-label="题数">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 5].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} 题
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </label>

                <label className="text-[13px]">
                  <span className="block font-semibold text-ink">难度</span>
                  <Select
                    value={String(difficulty)}
                    onValueChange={(v) => setDifficulty(Number(v) as 1 | 2 | 3)}
                  >
                    <SelectTrigger className="mt-1.5 w-[124px]" aria-label="难度">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">基础</SelectItem>
                      <SelectItem value="2">中等</SelectItem>
                      <SelectItem value="3">较难</SelectItem>
                    </SelectContent>
                  </Select>
                </label>

                <Button
                  onClick={() => void start()}
                  disabled={loading}
                  className="h-11 rounded-full bg-etsy px-6 text-[15px] font-semibold text-white hover:bg-etsy-pressed"
                >
                  {loading ? <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden /> : null}
                  {picked.length ? `在选中的 ${picked.length} 个考点上出题` : "开始组卷"}
                </Button>
              </div>

              {error ? (
                <p className="rounded-[8px] bg-[#fdeeeb] px-3 py-2 text-[13px] text-[#b3261e]">
                  {error}
                  {hint ? ` · ${hint}` : ""}
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="num text-[12.5px] text-muted-ink">
              共 {questions.length} 题 · 已评 {graded} 题
            </span>
            <Button
              variant="secondary"
              className="ml-auto h-9 rounded-[8px]"
              onClick={() => {
                setQuestions([]);
                setGrades({});
              }}
            >
              重新选题
            </Button>
          </div>

          {error ? (
            <p className="rounded-[8px] bg-[#fdeeeb] px-3 py-2 text-[13px] text-[#b3261e]">
              {error}
              {hint ? ` · ${hint}` : ""}
            </p>
          ) : null}

          <ol className="space-y-3">
            {questions.map((q, i) => {
              const g = grades[q.id];
              return (
                <li key={q.id}>
                  <Card>
                    <CardContent className="space-y-3 pt-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="num text-[12px] font-semibold text-muted-ink">
                          第 {i + 1} 题
                        </span>
                        <Badge className="rounded-full bg-cream text-etsy-brown">
                          {q.groupTitle ?? q.topicTitle}
                        </Badge>
                        <Badge variant="secondary" className="rounded-full">
                          {q.kind}
                        </Badge>
                      </div>
                      <h2 className="text-[16.5px] leading-[1.6] font-semibold text-ink">{q.title}</h2>

                      {!g ? (
                        <>
                          <Textarea
                            value={answers[q.id] ?? ""}
                            onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                            placeholder="写下你的答案"
                            className="min-h-[120px] resize-none rounded-[8px] border-[#bdbdbd] text-[14px] leading-7"
                          />
                          <Button
                            onClick={() => void gradeOne(q)}
                            className="h-10 rounded-full bg-etsy px-5 text-[14px] font-semibold text-white hover:bg-etsy-pressed"
                          >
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
        </>
      )}
    </div>
  );
}
