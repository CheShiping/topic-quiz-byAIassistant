/**
 * 跨浏览器共享状态：一个全局的 KV 记录。
 *
 * 用 Upstash Redis 的 REST 接口（也兼容 Vercel Marketplace 注入的变量），
 * 直接用 fetch 调用，不新增依赖。未配置环境变量时所有读写都是 no-op，
 * 前端继续用本机缓存，功能不会退化。
 *
 * 支持的变量名（按优先级）：
 *   - SHARED_STORE_URL / SHARED_STORE_TOKEN（自定义）
 *   - UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN（Upstash 集成）
 *   - KV_REST_API_URL / KV_REST_API_TOKEN（Vercel KV 集成）
 * 只读令牌 KV_REST_API_READ_ONLY_TOKEN 只用于读取，写入仍需要写令牌。
 */
import type { GeneratedQuestion } from "../../shared/types";

/** 每天一题按日期单独存一个键：tq.v1.shared.daily.2026-12-12 */
const DAILY_PREFIX = "tq.v1.shared.daily.";
const GENERATED_KEY = "tq.v1.shared.generated";
/** 当天题目保留 7 天，之后自动过期 */
const DAILY_TTL_SECONDS = 7 * 24 * 60 * 60;

export interface SharedState {
  enabled: boolean;
  daily: Record<string, GeneratedQuestion>;
  generated: GeneratedQuestion[];
}

interface StoreConfig {
  url: string;
  writeToken: string;
  readToken: string;
}

function envValue(...names: string[]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return "";
}

/**
 * 每次调用都重新读环境变量：本地 .env 是 process.loadEnvFile() 之后才载入的，
 * 模块加载时读一次会永远读不到。
 */
function storeConfig(): StoreConfig {
  const url = envValue(
    "SHARED_STORE_URL",
    "UPSTASH_REDIS_REST_URL",
    "KV_REST_API_URL",
  ).replace(/\/+$/, "");
  const writeToken = envValue(
    "SHARED_STORE_TOKEN",
    "UPSTASH_REDIS_REST_TOKEN",
    "KV_REST_API_TOKEN",
  );
  const readToken = envValue("SHARED_STORE_READ_TOKEN", "KV_REST_API_READ_ONLY_TOKEN") || writeToken;
  return { url, writeToken, readToken };
}

export function sharedStoreEnabled(): boolean {
  const { url, readToken } = storeConfig();
  return Boolean(url && readToken);
}

function sharedStoreWritable(): boolean {
  const { url, writeToken } = storeConfig();
  return Boolean(url && writeToken);
}

/** 服务器按北京时间算日期，和站点用户的 todayKey 保持一致 */
export function sharedTodayKey(): string {
  return new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function command<T>(token: string, ...args: (string | number)[]): Promise<T | null> {
  const { url } = storeConfig();
  if (!url || !token) return null;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`共享存储请求失败（${res.status}）`);
  const payload = (await res.json()) as { result?: T; error?: string };
  if (payload.error) throw new Error(payload.error);
  return payload.result ?? null;
}

function isQuestion(value: unknown): value is GeneratedQuestion {
  if (!value || typeof value !== "object") return false;
  const q = value as Partial<GeneratedQuestion>;
  return typeof q.id === "string" && typeof q.title === "string" && Array.isArray(q.keyPoints);
}

function parseQuestion(raw: string | null): GeneratedQuestion | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isQuestion(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function parseGenerated(raw: string | null): GeneratedQuestion[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isQuestion);
  } catch {
    return [];
  }
}

export async function getSharedState(): Promise<SharedState> {
  const { readToken } = storeConfig();
  if (!sharedStoreEnabled()) {
    return { enabled: false, daily: {}, generated: [] };
  }
  const today = sharedTodayKey();
  const [dailyRaw, generatedRaw] = await Promise.all([
    command<string>(readToken, "GET", DAILY_PREFIX + today),
    command<string>(readToken, "GET", GENERATED_KEY),
  ]);
  const daily: Record<string, GeneratedQuestion> = {};
  const question = parseQuestion(dailyRaw);
  if (question) daily[today] = question;
  return {
    enabled: true,
    daily,
    generated: parseGenerated(generatedRaw),
  };
}

export async function getSharedDaily(key: string): Promise<GeneratedQuestion | null> {
  const { readToken } = storeConfig();
  if (!sharedStoreEnabled()) return null;
  return parseQuestion(await command<string>(readToken, "GET", DAILY_PREFIX + key));
}

/**
 * 原子写入当天题目：SET NX 只有在键不存在时才成功，
 * 因此并发请求下当天只可能存在一道题，后到的请求拿到先到的那道。
 * 写不进去（已有题）时返回库里那道，保证全站一致。
 */
export async function saveSharedDaily(
  key: string,
  question: GeneratedQuestion,
): Promise<GeneratedQuestion> {
  if (!sharedStoreWritable()) return question;
  const { writeToken } = storeConfig();
  const written = await command<string>(
    writeToken,
    "SET",
    DAILY_PREFIX + key,
    JSON.stringify(question),
    "NX",
    "EX",
    DAILY_TTL_SECONDS,
  );
  if (written === null) {
    const existing = await getSharedDaily(key);
    if (existing) return existing;
  }
  return question;
}

export async function addSharedGenerated(question: GeneratedQuestion): Promise<void> {
  if (!sharedStoreWritable()) return;
  if (!isQuestion(question)) return;
  const state = await getSharedState();
  const next = [question, ...state.generated.filter((q) => q.id !== question.id)].slice(0, 200);
  await command(storeConfig().writeToken, "SET", GENERATED_KEY, JSON.stringify(next));
}

export async function clearSharedGenerated(): Promise<void> {
  if (!sharedStoreWritable()) return;
  await command(storeConfig().writeToken, "SET", GENERATED_KEY, "[]");
}
