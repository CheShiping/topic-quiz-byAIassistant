import { useCallback, useEffect, useState } from "react";
import { CircleCheck, CircleSlash, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ApiError, postJson } from "@/lib/api";
import { todayKey, prettyDate } from "@/lib/date";
import { useAppStore } from "@/lib/store";
import { GradePanel } from "@/components/GradePanel";
import type { GeneratedQuestion, GradeResult } from "@shared/types";

export function DailyPage() {
  const provider = useAppStore((s) => s.provider);
  const daily = useAppStore((s) => s.daily);
  const putDaily = useAppStore((s) => s.putDaily);
  const dropDaily = useAppStore((s) => s.dropDaily);
  const addHistory = useAppStore((s) => s.addHistory);
  const addGenerated = useAppStore((s) => s.addGenerated);

  const key = todayKey();
  const cached = daily[key];

  const [question, setQuestion] = useState<GeneratedQuestion | null>(cached ?? null);
  const [answer, setAnswer] = useState("");
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);

  const generate = useCallback(
    async (fresh: boolean, point?: { topicId: string; groupId: string }) => {
      setLoading(true);
      setError(null);
      setHint(null);
      setGrade(null);
      setAnswer("");
      try {
        const q = await postJson<GeneratedQuestion>(
          "/api/daily",
          point ? { topicId: point.topicId, groupId: point.groupId } : {},
          provider,
        );
        setQuestion(q);
        putDaily(key, q);
        addGenerated(q);
        if (fresh) dropDaily(key);
      } catch (e) {
        const err = e as ApiError;
        setError(err.message);
        setHint(err.hint ?? null);
      } finally {
        setLoading(false);
      }
    },
    [addGenerated, dropDaily, key, provider, putDaily],
  );

  useEffect(() => {
    if (cached || loading) return;
    // 进站若今天还没有题，自动生成一道
    void generate(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit() {
    if (!question) return;
    setGrading(true);
    setError(null);
    try {
      const result = await postJson<GradeResult>(
        "/api/grade",
        {
          title: question.title,
          kind: question.kind,
          keyPoints: question.keyPoints,
          userAnswer: answer,
          referenceAnswer: question.answer,
        },
        provider,
      );
      setGrade(result);
      addHistory({
        id: question.id,
        at: Date.now(),
        topicTitle: question.topicTitle,
        title: question.title,
        score: result.score,
        result,
      });
    } catch (e) {
      const err = e as ApiError;
      setError(err.message);
      setHint(err.hint ?? null);
    } finally {
      setGrading(false);
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">今日一题</h1>
        <span className="text-[13px] text-muted-ink">{prettyDate()}</span>
        <span className="num ml-auto text-[12px] text-muted-ink-soft">
          每天从四册里随机出一道新题，当天不重样
        </span>
      </header>

      {error ? (
        <Card className="border-[#f0c9c4] bg-[#fdeeeb]">
          <CardContent className="space-y-2 pt-5">
            <p className="text-[14px] font-semibold text-[#b3261e]">{error}</p>
            {hint ? <p className="text-[12.5px] text-[#8a2a22]">{hint}</p> : null}
            <div className="flex gap-2">
              <Button variant="secondary" className="rounded-[8px]" onClick={() => void generate(true)}>
                再试一次
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {loading ? (
        <Card>
          <CardContent className="flex items-center gap-2 py-10 text-[13px] text-muted-ink">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            正在出一道新题…
          </CardContent>
        </Card>
      ) : question ? (
        <>
          <Card>
            <CardContent className="space-y-4 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="rounded-full bg-cream text-etsy-brown">
                  {question.groupTitle ?? question.topicTitle}
                </Badge>
                <Badge variant="secondary" className="rounded-full">
                  {question.topicTitle}
                </Badge>
                <Badge variant="secondary" className="rounded-full">
                  {question.kind}
                </Badge>
                <Badge variant="outline" className="rounded-full text-muted-ink">
                  新题 · AI 出
                </Badge>
                {question.rationale ? (
                  <span className="text-[12px] text-muted-ink-soft">{question.rationale}</span>
                ) : null}
              </div>

              <h2 className="text-[19px] leading-[1.6] font-semibold text-ink">{question.title}</h2>

              {!grade ? (
                <>
                  <Textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="把你记得的答案写下来，再提交评分。写多少评多少，不会自动补全。"
                    className="min-h-[170px] resize-none rounded-[8px] border-[#bdbdbd] text-[14.5px] leading-7"
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      onClick={() => void submit()}
                      disabled={grading || !answer.trim()}
                      className="h-11 rounded-full bg-etsy px-6 text-[15px] font-semibold text-white hover:bg-etsy-pressed"
                    >
                      {grading ? <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden /> : null}
                      提交评分
                    </Button>
                    <Button
                      variant="secondary"
                      className="h-11 rounded-[8px]"
                      onClick={() => void generate(true)}
                      disabled={loading}
                    >
                      换一题
                    </Button>
                    {question.groupId ? (
                      <Button
                        variant="ghost"
                        className="h-11 rounded-[8px] text-muted-ink"
                        onClick={() =>
                          void generate(true, {
                            topicId: question.topicId!,
                            groupId: question.groupId!,
                          })
                        }
                        disabled={loading}
                      >
                        同考点再来一题
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : (
                <GradePanel result={grade} />
              )}
            </CardContent>
          </Card>

          <p className="flex items-center gap-1.5 text-[12px] text-muted-ink-soft">
            <CircleCheck className="size-3.5 text-[#258635]" aria-hidden />
            评分要点由模型给出，共 {question.keyPoints.length} 条，逐条对照判定。
          </p>
        </>
      ) : (
        <Card>
          <CardContent className="space-y-3 py-10 text-center">
            <p className="text-[14px] text-muted-ink">
              还没有配置模型服务，先去「AI 设置」填一下 base URL、模型和 key。
            </p>
            <CircleSlash className="mx-auto size-5 text-muted-ink-soft" aria-hidden />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
