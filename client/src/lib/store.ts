import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { GeneratedQuestion, GradeResult, ProviderOverride } from "@shared/types";

export interface GradeRecord {
  id: string;
  at: number;
  topicTitle: string;
  title: string;
  score: number;
  result: GradeResult;
}

interface AppState {
  /** 界面自定义的服务商配置；只存在本机浏览器，不入库 */
  provider: ProviderOverride & { accessCode?: string };
  /** 每日一题缓存：日期 -> 题目 */
  daily: Record<string, GeneratedQuestion>;
  /** 评分历史 */
  history: GradeRecord[];
  /** 已生成的题目缓存（快速测验用，避免重复出题） */
  quizCache: GeneratedQuestion[];

  setProvider: (p: Partial<AppState["provider"]>) => void;
  clearProvider: () => void;
  putDaily: (key: string, q: GeneratedQuestion) => void;
  dropDaily: (key: string) => void;
  addHistory: (r: GradeRecord) => void;
  setQuizCache: (q: GeneratedQuestion[]) => void;
}

const storage = createJSONStorage(() => {
  if (typeof window === "undefined") {
    return { getItem: () => null, setItem: () => undefined, removeItem: () => undefined } as unknown as Storage;
  }
  return window.localStorage;
});

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      provider: {},
      daily: {},
      history: [],
      quizCache: [],

      setProvider: (p) => set((s) => ({ provider: { ...s.provider, ...p } })),
      clearProvider: () => set({ provider: {} }),
      putDaily: (key, q) => set((s) => ({ daily: { ...s.daily, [key]: q } })),
      dropDaily: (key) =>
        set((s) => {
          const daily = { ...s.daily };
          delete daily[key];
          return { daily };
        }),
      addHistory: (r) => set((s) => ({ history: [r, ...s.history].slice(0, 50) })),
      setQuizCache: (q) => set({ quizCache: q }),
    }),
    {
      name: "tq.v1.app",
      version: 1,
      storage,
      skipHydration: true,
      partialize: (s) => ({
        provider: s.provider,
        daily: s.daily,
        history: s.history,
      }),
    },
  ),
);
