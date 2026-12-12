import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { Workbench } from "./components/layout/Workbench";
import { DailyPage } from "./pages/DailyPage";
import { QuizPage } from "./pages/QuizPage";
import { ExistingQuizPage } from "./pages/ExistingQuizPage";
import { HistoryPage } from "./pages/HistoryPage";
import { LibraryPage } from "./pages/LibraryPage";
import { getJson, getSharedState } from "./lib/api";
import { useAppStore } from "./lib/store";
import type { HealthInfo } from "@shared/types";

export function App() {
  const provider = useAppStore((s) => s.provider);
  const [aiReady, setAiReady] = useState<boolean | null>(null);

  // store 开了 skipHydration（避免首帧不一致）：先读本机缓存，再用全站共享状态覆盖
  useEffect(() => {
    let alive = true;
    void (async () => {
      await useAppStore.persist.rehydrate();
      const shared = await getSharedState().catch(() => null);
      if (!alive || !shared || !shared.enabled) return;

      const local = useAppStore.getState();
      const daily = { ...local.daily, ...shared.daily };
      const seen = new Set<string>();
      const generated = [...shared.generated, ...local.generated]
        .filter((q) => {
          if (!q?.id || seen.has(q.id)) return false;
          seen.add(q.id);
          return true;
        })
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 200);
      useAppStore.setState({ daily, generated });
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    getJson<HealthInfo>("/api/health", provider)
      .then((h) => alive && setAiReady(h.configured))
      .catch(() => alive && setAiReady(false));
    return () => {
      alive = false;
    };
  }, [provider]);

  return (
    <Workbench aiReady={aiReady}>
      <Routes>
        <Route path="/" element={<DailyPage />} />
        <Route path="/exam" element={<ExistingQuizPage />} />
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="*" element={<DailyPage />} />
      </Routes>
    </Workbench>
  );
}
