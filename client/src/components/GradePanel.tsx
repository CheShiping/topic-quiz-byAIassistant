import { CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { GradeResult, PointStatus } from "@shared/types";

const META: Record<PointStatus, { icon: typeof CircleCheck; label: string; cls: string }> = {
  hit: { icon: CircleCheck, label: "答到", cls: "text-[#258635]" },
  partial: { icon: CircleDashed, label: "部分答到", cls: "text-[#a66523]" },
  miss: { icon: CircleX, label: "漏了", cls: "text-[#b3261e]" },
};

/** 评分结果：分数 + 逐条命中表 + 总评 + 下次怎么答 */
export function GradePanel({ result }: { result: GradeResult }) {
  const hit = result.points.filter((p) => p.status === "hit").length;
  const partial = result.points.filter((p) => p.status === "partial").length;
  const miss = result.points.filter((p) => p.status === "miss").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-[12px] bg-cream px-4 py-3.5">
        <div className="flex items-baseline gap-1">
          <span className="num text-[30px] leading-none font-semibold text-etsy-brown">{result.score}</span>
          <span className="text-[13px] text-etsy-brown">分</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-ink">{result.verdict}</p>
          <p className="num mt-0.5 text-[12px] text-etsy-brown">
            答到 {hit} · 部分 {partial} · 漏了 {miss}
          </p>
        </div>
      </div>

      <ul className="divide-y divide-hairline-soft overflow-hidden rounded-[8px] border border-hairline">
        {result.points.map((p, i) => {
          const meta = META[p.status];
          const Icon = meta.icon;
          return (
            <li key={`${p.point}-${i}`} className="flex gap-2.5 px-3.5 py-2.5">
              <Icon className={`mt-[3px] size-4 shrink-0 ${meta.cls}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] leading-6 text-ink">{p.point}</p>
                {p.comment ? (
                  <p className="text-[12px] leading-5 text-muted-ink">{p.comment}</p>
                ) : null}
              </div>
              <span className={`shrink-0 text-[11.5px] font-semibold ${meta.cls}`}>{meta.label}</span>
            </li>
          );
        })}
      </ul>

      {result.suggest ? (
        <Card className="border-hairline bg-surface-soft">
          <CardContent className="pt-4">
            <p className="text-[12px] font-semibold text-muted-ink">下次这样答更稳</p>
            <p className="mt-1 text-[13.5px] leading-6 text-body">{result.suggest}</p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
