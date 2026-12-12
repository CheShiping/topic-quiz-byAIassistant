import { useEffect, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookFigure } from "@/components/BookFigure";
import { fetchTopicDetail, fetchTopicIndex, type TopicDetail } from "@/lib/topics";
import type { TopicMeta } from "@shared/types";

/** 专题库：四册原题的要点速查，配原书插图，纯本地读取，不调用模型 */
export function LibraryPage() {
  const [index, setIndex] = useState<TopicMeta[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [detail, setDetail] = useState<TopicDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTopicIndex()
      .then((d) => setIndex(d.topics))
      .catch(() => setError("题库数据加载失败"));
  }, []);

  async function toggle(id: string) {
    if (open === id) {
      setOpen(null);
      setDetail(null);
      return;
    }
    setOpen(id);
    setDetail(null);
    try {
      setDetail(await fetchTopicDetail(id));
    } catch {
      setError("该册数据加载失败");
    }
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight text-ink">专题库</h1>
        <span className="text-[13px] text-muted-ink">四册原题的要点与原书插图，纯本地读取，不调用模型</span>
      </header>

      {error ? <p className="text-[13px] text-[#b3261e]">{error}</p> : null}
      {!index.length ? (
        <div className="flex items-center gap-2 py-10 text-[13px] text-muted-ink">
          <Loader2 className="size-4 animate-spin" aria-hidden /> 加载题库…
        </div>
      ) : (
        <ul className="space-y-2.5">
          {index.map((t) => {
            const isOpen = open === t.id;
            return (
              <li key={t.id}>
                <Card>
                  <button
                    type="button"
                    onClick={() => void toggle(t.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-[15px] font-semibold text-ink">{t.title}</span>
                        <Badge variant="secondary" className="rounded-full">
                          {t.questionCount} 题
                        </Badge>
                      </span>
                      <span className="mt-0.5 block text-[12px] text-muted-ink">
                        {t.groupCount} 个小节 · {t.note}
                      </span>
                    </span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-muted-ink transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      aria-hidden
                    />
                  </button>

                  {isOpen ? (
                    <CardContent className="space-y-5 border-t border-hairline-soft pt-4">
                      {!detail ? (
                        <div className="flex items-center gap-2 py-6 text-[13px] text-muted-ink">
                          <Loader2 className="size-4 animate-spin" aria-hidden /> 加载中…
                        </div>
                      ) : (
                        <>
                          {detail.planFigure ? (
                            <BookFigure {...detail.planFigure} />
                          ) : null}

                          {detail.groups.map((g) => (
                            <div key={g.id}>
                              <p className="text-[13.5px] font-semibold text-ink">
                                {g.title}
                                {g.weight ? (
                                  <span className="num ml-2 text-[11.5px] font-normal text-muted-ink">
                                    占 {g.weight}
                                  </span>
                                ) : null}
                                {g.range ? (
                                  <span className="num ml-2 text-[11.5px] font-normal text-muted-ink-soft">
                                    {g.range}
                                  </span>
                                ) : null}
                              </p>
                              {g.method?.length ? (
                                <ul className="mt-1.5 space-y-1">
                                  {g.method.map((m) => (
                                    <li key={m} className="text-[12.5px] leading-6 text-muted-ink">
                                      · {m}
                                    </li>
                                  ))}
                                </ul>
                              ) : null}

                              {(g.figs ?? []).map((f) => (
                                <BookFigure key={f.src} {...f} />
                              ))}

                              <details className="mt-2">
                                <summary className="cursor-pointer list-none text-[12.5px] font-medium text-etsy">
                                  查看本节要点题（{detail.questions.filter((q) => q.g === g.id).length}）
                                </summary>
                                <ul className="mt-2 space-y-2">
                                  {detail.questions
                                    .filter((q) => q.g === g.id)
                                    .map((q) => (
                                      <li key={q.id} className="rounded-[8px] bg-surface-soft px-3 py-2">
                                        <p className="text-[13px] font-medium text-ink">{q.title}</p>
                                        {q.answer ? (
                                          <p className="mt-1 text-[12.5px] text-body">答案：{q.answer}</p>
                                        ) : null}
                                        {q.lines?.length ? (
                                          <ul className="mt-1 space-y-0.5">
                                            {q.lines.slice(0, 4).map((l, i) => (
                                              <li key={i} className="text-[12px] leading-5 text-muted-ink">
                                                {l}
                                              </li>
                                            ))}
                                          </ul>
                                        ) : null}
                                        {(q.figs ?? []).map((f) => (
                                          <BookFigure key={f.src} {...f} />
                                        ))}
                                      </li>
                                    ))}
                                </ul>
                              </details>
                            </div>
                          ))}

                          {detail.summaryFigure ? (
                            <BookFigure {...detail.summaryFigure} />
                          ) : null}
                        </>
                      )}
                    </CardContent>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
