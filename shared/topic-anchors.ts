import type { TopicId } from "./types";

export interface AnchorQuestion {
  title: string;
  answer?: string;
  lines?: string[];
}

export interface AnchorGroup {
  id: string;
  title: string;
  method?: string[];
  samples: AnchorQuestion[];
}

export interface TopicAnchor {
  id: TopicId;
  title: string;
  groups: AnchorGroup[];
}

export interface AnchorFile {
  generatedAt: string;
  topics: TopicAnchor[];
}
