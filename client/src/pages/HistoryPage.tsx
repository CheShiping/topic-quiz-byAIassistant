import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GradePanel } from "@/components/GradePanel";
import { ApiError, postJson } from "@/lib/api";
import { useAppStore } from "@/lib/store";
import type { GeneratedQuestion, GradeResult } from "@shared/types";

function timeText(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return sameDay ? `今天 ${hm}` : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

/** 出题记录：所有出过的题都存在本机，按时间倒序，可回看要点，也可直接再答一次 */
export function HistoryPage() {
  const generated = useAppStore((s) => s.generated);
  const provider = useAppStore((s) => s.provider);
  const addGenerated = useAppStore((s) => s.addGenerated);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [grades, setGrades] = useState<Record<string, GradeResult>>({});
  const [grading, setGrading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function grade(q: GeneratedQuestion) {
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
          referenceAnswer: q.answer,
        },
        provider,
      );
      setGrades((g) => ({ ...g, [q.id]: result }));
      addGenerated(q);
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setGrading(null);
    }
  }

  function clearAll() {
    setGrades({});
    setAnswers({});
    useAppStore.setState({ generated: [] });
  }

  return (
    <div className="max-w-[860px] space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">出题记录</h1>
        <span className="text-[13px] text-muted-ink">
          出过的题都存在这台设备上，最多留 200 道
        </span>
        {generated.length ? (
          <button
            type="button"
            onClick={clearAll}
            className="num ml-auto flex items-center gap-1 text-[12px] text-muted-ink hover:text-[#b3261e]"
          >
            <Trash2 className="size-3.5" aria-hidden />
            清空
          </button>
        ) : null}
      </header>

      {error ? (
        <p className="rounded-[8px] bg-[#fdeeeb] px-3 py-2 text-[13px] text-[#b3261e]">{error}</p>
      ) : null}

      {!generated.length ? (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <p className="text-[14px] text-muted-ink">还没有出过题。</p>
            <p className="text-[12.5px] text-muted-ink-soft">
              去「今日一题」或「快速测验」出一道，题目会自动记在这里。
            </p>
            <Link
              to="/quiz"
              className="inline-flex h-9 items-center rounded-full bg-etsy px-4 text-[13px] font-semibold text-white"
            >
              去出题
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ol className="space-y-2.5">
          {generated.map((q) => {
            const g = grades[q.id];
            return (
              <li key={q.id}>
                <Card>
                  <CardContent className="space-y-3 pt-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="rounded-full bg-cream text-etsy-brown">
                        {q.groupTitle ?? q.topicTitle}
                      </Badge>
                      <Badge variant="secondary" className="rounded-full">
                        {q.kind}
                      </Badge>
                      <Badge variant="outline" className="rounded-full text-muted-ink">
                        {q.source === "ai" ? "AI 出" : "原书题"}
                      </Badge>
                      <span className="num ml-auto text-[11px] text-muted-ink-soft">
                        {timeText(q.createdAt)}
                      </span>
                    </div>

                    <h2 className="text-[15px] leading-[1.6] font-semibold text-ink">{q.title}</h2>

                    {q.keyPoints.length ? (
                      <details className="text-[12.5px] text-muted-ink">
                        <summary className="cursor-pointer list-none font-medium text-etsy">
                          评分要点（{q.keyPoints.length}）
                        </summary>
                        <ul className="mt-1.5 space-y-0.5">
                          {q.keyPoints.map((p, i) => (
                            <li key={i}>· {p}</li>
                          ))}
                        </ul>
                      </details>
                    ) : null}

                    {!g ? (
                      <>
                        <Textarea
                          value={answers[q.id] ?? ""}
                          onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                          placeholder="再答一次，AI 按要点判"
                          className="min-h-[90px] resize-none rounded-[8px] border-[#bdbdbd] text-[14px] leading-7"
                        />
                        <Button
                          onClick={() => void grade(q)}
                          disabled={grading === q.id}
                          className="h-9 rounded-full bg-etsy px-5 text-[13.5px] font-semibold text-white hover:bg-etsy-pressed"
                        >
                          {grading === q.id ? (
                            <Loader2 className="mr-1.5 size-3.5 animate-spin" aria-hidden />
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
      )}
    </div>
  );
}
