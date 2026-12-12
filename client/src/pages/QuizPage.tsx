import { useState } from "react";
import { Loader2, ListChecks, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GradePanel } from "@/components/GradePanel";
import { ApiError, postJson } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import type { GeneratedQuestion, GradeResult } from "@shared/types";

const TOPICS = [
  { id: "t4", title: "简答题专项" },
  { id: "t2", title: "计算题专项" },
  { id: "t1", title: "设计题专项" },
  { id: "t3", title: "综合题专项" },
];

export function QuizPage() {
  const provider = useAppStore((s) => s.provider);
  const [picked, setPicked] = useState<string[]>([]);
  const [count, setCount] = useState(3);
  const [difficulty, setDifficulty] = useState<1 | 2 | 3>(2);
  const [questions, setQuestions] = useState<GeneratedQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, GradeResult>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  function toggle(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  async function start() {
    setLoading(true);
    setError(null);
    setHint(null);
    try {
      const res = await postJson<{ questions: GeneratedQuestion[] }>(
        "/api/quiz",
        { topicIds: picked, count, difficulty },
        provider,
      );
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
        <span className="text-[13px] text-muted-ink">按专题组卷，逐题评分</span>
      </header>

      {questions.length === 0 ? (
        <Card>
          <CardContent className="space-y-4 pt-5">
            <div>
              <p className="text-[13px] font-semibold text-ink">选专题（不选＝四册随机）</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {TOPICS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggle(t.id)}
                    aria-pressed={picked.includes(t.id)}
                    className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                      picked.includes(t.id)
                        ? "bg-etsy text-white"
                        : "bg-surface-soft text-body hover:bg-[#ececec]"
                    }`}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-5">
              <label className="text-[13px]">
                <span className="block font-semibold text-ink">题数</span>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="mt-1.5 h-11 rounded-[8px] border border-[#bdbdbd] bg-canvas px-3 text-[14px] text-ink"
                >
                  {[1, 2, 3, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} 题
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[13px]">
                <span className="block font-semibold text-ink">难度</span>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(Number(e.target.value) as 1 | 2 | 3)}
                  className="mt-1.5 h-11 rounded-[8px] border border-[#bdbdbd] bg-canvas px-3 text-[14px] text-ink"
                >
                  <option value={1}>基础</option>
                  <option value={2}>中等</option>
                  <option value={3}>较难</option>
                </select>
              </label>

              <Button
                onClick={() => void start()}
                disabled={loading}
                className="h-11 rounded-full bg-etsy px-6 text-[15px] font-semibold text-white hover:bg-etsy-pressed"
              >
                {loading ? (
                  <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden />
                ) : (
                  <ListChecks className="mr-1.5 size-4" aria-hidden />
                )}
                开始组卷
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
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="num text-[12.5px] text-muted-ink">
              共 {questions.length} 题 · 已评 {graded} 题
            </span>
            <Button
              variant="secondary"
              className="ml-auto h-9 rounded-[8px]"
              onClick={() => void start()}
              disabled={loading}
            >
              <RefreshCw className="mr-1.5 size-3.5" aria-hidden />
              重新组卷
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
                        <Badge className="rounded-full bg-cream text-etsy-brown">{q.topicTitle}</Badge>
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
                            className="min-h-[120px] resize-y rounded-[8px] border-[#bdbdbd] text-[14px] leading-7"
                          />
                          <Button
                            onClick={() => void gradeOne(q)}
                            className="h-10 rounded-full bg-etsy px-5 text-[14px] font-semibold text-white hover:bg-etsy-pressed"
                          >
                            <Sparkles className="mr-1.5 size-3.5" aria-hidden />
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
