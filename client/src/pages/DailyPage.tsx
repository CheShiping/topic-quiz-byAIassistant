import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { CircleCheck, CircleSlash, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VoiceTextarea } from "@/components/VoiceTextarea";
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
  const addHistory = useAppStore((s) => s.addHistory);
  const addGenerated = useAppStore((s) => s.addGenerated);

  const key = todayKey();
  const cached = daily[key];

  const [question, setQuestion] = useState<GeneratedQuestion | null>(cached ?? null);
  const [answer, setAnswer] = useState("");
  const [grade, setGrade] = useState<GradeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [grading, setGrading] = useState(false);

  const generate = useCallback(
    async () => {
      setLoading(true);
      setGrade(null);
      setAnswer("");
      try {
        // 服务端当天只有一道题：这里只是把它取回来，刷新不会换题
        const q = await postJson<GeneratedQuestion>("/api/daily", {}, provider);
        setQuestion(q);
        putDaily(key, q);
        addGenerated(q);
      } catch (e) {
        const err = e as ApiError;
        toast.error(err.message, { description: err.hint });
      } finally {
        setLoading(false);
      }
    },
    [addGenerated, key, provider, putDaily],
  );

  useEffect(() => {
    if (cached || loading) return;
    // 进站若今天还没有题，取当天那道（当天没有才生成一次）
    void generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit() {
    if (!question) return;
    setGrading(true);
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
      toast.error(err.message, { description: err.hint });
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
          全站每天只出一道题，刷新不会换题
        </span>
      </header>


      {loading ? (
        <Card>
          <CardContent className="flex items-center gap-2 py-10 text-[13px] text-muted-ink">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            正在取今天这道题…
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
                  <VoiceTextarea
                    value={answer}
                    onChange={setAnswer}
                    placeholder="把你记得的答案写下来，也可以点右下角麦克风说出来。写多少评多少，不会自动补全。"
                    className="min-h-[170px] resize-none rounded-[8px] border-[#bdbdbd] text-base leading-7"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      onClick={() => void submit()}
                      disabled={grading || !answer.trim()}
                      className="h-11 rounded-full bg-etsy px-6 text-[15px] font-semibold text-white hover:bg-etsy-pressed"
                    >
                      {grading ? <Loader2 className="mr-1.5 size-4 animate-spin" aria-hidden /> : null}
                      提交评分
                    </Button>
                    <Link
                      to="/quiz"
                      className="inline-flex h-11 items-center rounded-[8px] px-4 text-[13.5px] font-semibold text-muted-ink hover:bg-surface-soft"
                    >
                      想多练几道，去快速测验
                    </Link>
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
