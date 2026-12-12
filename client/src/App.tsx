import { useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { Workbench } from "./components/layout/Workbench";
import { DailyPage } from "./pages/DailyPage";
import { QuizPage } from "./pages/QuizPage";
import { ExistingQuizPage } from "./pages/ExistingQuizPage";
import { HistoryPage } from "./pages/HistoryPage";
import { LibraryPage } from "./pages/LibraryPage";
import { SettingsPage } from "./pages/SettingsPage";
import { getJson } from "./lib/api";
import { useAppStore } from "./lib/store";
import type { HealthInfo } from "@shared/types";

export function App() {
  const provider = useAppStore((s) => s.provider);
  const [aiReady, setAiReady] = useState<boolean | null>(null);

  // store 开了 skipHydration（避免首帧不一致），这里手动读回本地数据
  useEffect(() => {
    void useAppStore.persist.rehydrate();
  }, []);

  // store 开了 skipHydration（避免首帧不一致），这里手动读回本地数据
  useEffect(() => {
    void useAppStore.persist.rehydrate();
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
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<DailyPage />} />
      </Routes>
    </Workbench>
  );
}
