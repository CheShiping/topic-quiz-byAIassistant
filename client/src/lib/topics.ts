import type { TopicIndex, TopicMeta } from "@shared/types";

export interface TopicDetail {
  id: string;
  title: string;
  subtitle?: string;
  derivedNote?: string;
  methodLabel?: string;
  planFigure?: { src: string; caption: string; page: number; w: number; h: number };
  summaryFigure?: { src: string; caption: string; page: number; w: number; h: number };
  groups: {
    id: string;
    title: string;
    weight?: string;
    range?: string;
    method?: string[];
    figs?: { src: string; caption: string; page: number; w: number; h: number }[];
  }[];
  questions: {
    id: string;
    no: number;
    g: string;
    title: string;
    answer?: string;
    lines?: string[];
    figs?: { src: string; caption: string; page: number; w: number; h: number }[];
  }[];
}

const cache = new Map<string, TopicDetail>();

export async function fetchTopicDetail(id: string): Promise<TopicDetail> {
  const hit = cache.get(id);
  if (hit) return hit;
  const data = await fetch(`/data/topics/${id}.json`).then((r) => r.json());
  cache.set(id, data);
  return data as TopicDetail;
}

export async function fetchTopicIndex(): Promise<TopicIndex> {
  return fetch("/data/topics/index.json").then((r) => r.json());
}

export function metaOf(index: TopicIndex | null, id: string): TopicMeta | undefined {
  return index?.topics.find((t) => t.id === id);
}
