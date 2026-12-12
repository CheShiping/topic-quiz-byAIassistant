/** OpenAI 兼容的 Chat Completions 客户端。任何兼容该协议的服务都能用。 */

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  /** 期望返回 JSON；不强制用 response_format，部分服务不支持 */
  json?: boolean;
}

export class AiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly hint?: string,
  ) {
    super(message);
    this.name = "AiError";
  }
}

/**
 * 出网方式：默认直连；直连在网络层失败时，若环境里有代理就改走代理再试一次。
 * 沙箱/公司网络下直连会时好时坏，单次失败不代表服务商不可用。
 */
let proxyAgentPromise: Promise<unknown> | null = null;

async function getProxyAgent() {
  if (!proxyAgentPromise) {
    proxyAgentPromise = (async () => {
      const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
      if (!proxy) return null;
      const { ProxyAgent } = await import("undici");
      return new ProxyAgent(proxy);
    })();
  }
  return (await proxyAgentPromise) as { dispatch?: unknown } | null;
}

interface FetchResult {
  ok: boolean;
  status: number;
  text: string;
}

async function rawFetch(
  url: string,
  init: RequestInit,
  viaProxy: boolean,
): Promise<FetchResult> {
  let res: Response;
  if (viaProxy) {
    const agent = await getProxyAgent();
    if (!agent) throw new Error("没有可用的代理");
    const { fetch: undiciFetch } = await import("undici");
    res = (await undiciFetch(url, { ...init, dispatcher: agent } as never)) as unknown as Response;
  } else {
    res = await fetch(url, init);
  }
  const text = await res.text();
  return { ok: res.ok, status: res.status, text };
}

export async function chatCompletion(opts: ChatOptions): Promise<string> {
  const endpoint = `${opts.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const body: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.7,
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.json) body.response_format = { type: "json_object" };

  const init: RequestInit = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify(body),
  };

  let result: FetchResult | null = null;
  let lastError: unknown = null;

  // 直连 → 代理 → 直连，共三次机会
  for (const viaProxy of [false, true, false]) {
    try {
      result = await rawFetch(endpoint, init, viaProxy);
      lastError = null;
      if (result.ok || result.status < 500) break;
    } catch (e) {
      lastError = e;
    }
  }

  if (!result) {
    throw new AiError(
      `无法连接模型服务：${lastError instanceof Error ? lastError.message : String(lastError)}`,
      undefined,
      "检查 LLM_BASE_URL 是否可访问；直连与代理都试过了，可能是网络抖动，稍后重试",
    );
  }

  if (!result.ok) {
    throw new AiError(
      `模型服务返回 ${result.status}`,
      result.status,
      result.text.slice(0, 300) || undefined,
    );
  }

  const data = JSON.parse(result.text) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };
  if (data.error?.message) throw new AiError(data.error.message, result.status);
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new AiError("模型没有返回内容", result.status);
  return content;
}

/** 从模型输出里抠出 JSON：优先整段解析，其次找第一个 { 到最后一个 } */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new AiError("模型输出不是合法 JSON", undefined, trimmed.slice(0, 200));
  }
}
