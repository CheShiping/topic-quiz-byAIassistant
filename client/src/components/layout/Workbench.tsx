import { useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  History,
  ListChecks,
  Settings2 as SettingsIcon,
  Sparkles,
} from "lucide-react";
import { cn } from "cn";
import { ProviderSheet } from "@/components/ProviderSheet";

const MODULES = [
  { to: "/", label: "今日一题", icon: CalendarDays, hint: "每天一道新题" },
  { to: "/exam", label: "专题测验", icon: ClipboardCheck, hint: "答原书题并评分" },
  { to: "/quiz", label: "快速测验", icon: ListChecks, hint: "按考点随机出题" },
  { to: "/library", label: "专题库", icon: BookOpen, hint: "四册原题要点" },
  { to: "/history", label: "出题记录", icon: History, hint: "出过的题都在这" },
];

/** 工作台外壳：顶栏 + 左侧模块导航 + 主工作区（移动端改为底部标签） */
export function Workbench({
  children,
  aiReady,
}: {
  children: React.ReactNode;
  aiReady: boolean | null;
}) {
  const { pathname } = useLocation();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-canvas">
      <header className="hairline-b sticky top-0 z-30 bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-[72px] max-w-[1296px] items-center gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-baseline gap-2">
            <span className="wordmark text-[26px] text-etsy sm:text-[30px]">专题测验</span>
            <span className="hidden text-[11px] font-bold tracking-[0.12em] text-muted-ink sm:inline">
              AI 助手
            </span>
          </Link>

          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {MODULES.map((m) => (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "rounded-[8px] px-3 py-1.5 text-[14px] font-medium transition-colors",
                    isActive ? "bg-surface-soft text-ink" : "text-muted-ink hover:bg-surface-soft",
                  )
                }
              >
                {m.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className={cn(
                "hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors sm:inline-flex",
                aiReady === null
                  ? "bg-surface-soft text-muted-ink hover:bg-[#eae4db]"
                  : aiReady
                    ? "bg-cream text-etsy-brown hover:bg-cream-strong"
                    : "bg-[#fdeeeb] text-[#b3261e] hover:bg-[#fbdcd7]",
              )}
              aria-label="打开 AI 设置"
            >
              <Sparkles className="size-3" aria-hidden />
              {aiReady === null ? "检查中" : aiReady ? "模型已就绪" : "未配置模型"}
            </button>
            {/* 移动端没有顶部徽标，用底部导航里的设置入口 */}
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="rounded-full bg-surface-soft p-2 text-muted-ink md:hidden"
              aria-label="打开 AI 设置"
            >
              <SettingsIcon className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1296px] gap-8 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 md:pb-12">
        {/* 桌面：左侧工作区导航 */}
        <aside className="hidden w-[196px] shrink-0 md:block">
          <nav className="sticky top-[96px] space-y-1">
            {MODULES.map((m) => (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "flex items-start gap-2.5 rounded-[8px] px-3 py-2 transition-colors",
                    isActive ? "bg-surface-soft" : "hover:bg-surface-soft",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <m.icon
                      className={cn("mt-[2px] size-[17px]", isActive ? "text-etsy" : "text-muted-ink")}
                      strokeWidth={1.9}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "block text-[14px]",
                          isActive ? "font-semibold text-ink" : "font-medium text-body",
                        )}
                      >
                        {m.label}
                      </span>
                      <span className="block text-[11px] text-muted-ink-soft">{m.hint}</span>
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* 移动端：底部标签栏 */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="模块导航"
      >
        <ul className="mx-auto flex max-w-[560px]">
          {MODULES.map((m) => {
            const active = m.to === "/" ? pathname === "/" : pathname.startsWith(m.to);
            return (
              <li key={m.to} className="flex-1">
                <Link
                  to={m.to}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 py-2.5 text-[10.5px]",
                    active ? "text-etsy" : "text-muted-ink",
                  )}
                >
                  <m.icon className="size-[19px]" strokeWidth={active ? 2.3 : 1.9} aria-hidden />
                  <span className={active ? "font-semibold" : "font-medium"}>{m.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <ProviderSheet open={sheetOpen} onOpenChange={setSheetOpen} />
    </div>
  );
}
