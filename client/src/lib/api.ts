import type { GeneratedQuestion, ProviderOverride } from "@shared/types";

export interface SharedState {
  enabled: boolean;
  daily: Record<string, GeneratedQuestion>;
  generated: GeneratedQuestion[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly hint?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  init: RequestInit & { provider?: ProviderOverride } = {},
): Promise<T> {
  // provider 只用于类型声明，不参与请求（它由 postJson 放进 body）
  const { provider: _provider, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      headers: { "content-type": "application/json", ...(rest.headers ?? {}) },
    });
  } catch {
    throw new ApiError(
      "连不上服务端",
      "确认 API 已启动（本地 npm run dev，或 npm run start + vite preview），线上检查 /api/health 是否可达",
    );
  }

  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError("服务端返回的不是 JSON", text.slice(0, 120));
  }

  const envelope = data as { ok?: boolean; data?: T; error?: string; hint?: string };
  if (!res.ok || envelope?.ok === false) {
    throw new ApiError(envelope?.error ?? `请求失败（${res.status}）`, envelope?.hint);
  }
  return (envelope?.data ?? data) as T;
}

export function getJson<T>(path: string, provider?: ProviderOverride): Promise<T> {
  return request<T>(path, { method: "GET", provider });
}

export function postJson<T>(
  path: string,
  body: Record<string, unknown>,
  provider?: ProviderOverride,
): Promise<T> {
  return request<T>(path, {
    method: "POST",
    body: JSON.stringify({ ...body, provider }),
  });
}

/** 全站共享的今日一题 + 出题记录；未配置共享存储时 enabled=false */
export function getSharedState(): Promise<SharedState> {
  return getJson<SharedState>("/api/shared/state");
}

/** 写一条出题记录；失败只影响共享，不影响本机使用 */
export function postSharedGenerated(question: GeneratedQuestion): Promise<unknown> {
  return postJson("/api/shared/generated", { question });
}

export function clearSharedGenerated(): Promise<unknown> {
  return request("/api/shared/generated", { method: "DELETE" });
}
