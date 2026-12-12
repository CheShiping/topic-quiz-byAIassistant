/** 前后端共用的数据契约。题库结构与主站（IT-practicing）一致，但本项目自带一份副本，不共享任何本地存储。 */

export type TopicId = "t1" | "t2" | "t3" | "t4";

export interface TopicFigure {
  src: string;
  caption: string;
  page: number;
  w: number;
  h: number;
  role: "stem" | "answer";
}

export interface TopicMnemonic {
  k: "口诀" | "技巧";
  t: string;
}

export interface TopicQuestion {
  id: string;
  no: number;
  g: string;
  page: number;
  title: string;
  intro?: string;
  require?: string[];
  answer?: string;
  derived?: boolean;
  lines?: string[];
  note?: string;
  mn?: TopicMnemonic;
  figs?: TopicFigure[];
  flags?: string[];
}

export interface TopicGroup {
  id: string;
  title: string;
  weight?: string;
  range?: string;
  order: number;
  method?: string[];
}

export interface TopicMeta {
  id: TopicId;
  title: string;
  questionCount: number;
  groupCount: number;
  status: "ready" | "planned";
  note?: string;
}

export interface TopicIndex {
  dataVersion: string;
  topics: TopicMeta[];
}

/** AI 生成的一道题 */
export interface GeneratedQuestion {
  /** 稳定 id：本地缓存与历史记录用 */
  id: string;
  topicId: TopicId;
  topicTitle: string;
  /** 题型名：简答 / 计算 / 设计 / 综合 */
  kind: string;
  /** 考点：题目落在哪个专题小节 */
  groupId?: string;
  groupTitle?: string;
  /** 题干 */
  title: string;
  /** 评分要点，逐条判定用 */
  keyPoints: string[];
  /** 参考答案摘要（展示用，不作为唯一评分依据） */
  answer: string;
  /** ai = 模型新出；original = 从原书题库抽取的兜底 */
  source: "ai" | "original";
  /** 出题依据摘要（给用户看的「凭什么这么问」） */
  rationale?: string;
  createdAt: number;
}

export type PointStatus = "hit" | "partial" | "miss";

export interface GradePoint {
  point: string;
  status: PointStatus;
  comment?: string;
}

export interface GradeResult {
  score: number;
  verdict: string;
  points: GradePoint[];
  /** 漏掉的要点，方便回头补 */
  missed: string[];
  /** 下次怎么答更稳 */
  suggest?: string;
}

/** 界面可覆盖的服务商配置；不填就用服务端 .env 的默认配置 */
/** 快速测验选中的一个「考点」：册 + 小节 */
export interface QuizPoint {
  topicId: TopicId;
  groupId: string;
}

export interface ProviderOverride {
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}

export interface HealthInfo {
  configured: boolean;
  baseUrl: string;
  model: string;
  /** 服务端默认配置里是否已有 key */
  hasServerKey: boolean;
  /** 是否被界面自定义配置覆盖 */
  overridden: boolean;
}

export interface ApiError {
  error: string;
  hint?: string;
}
