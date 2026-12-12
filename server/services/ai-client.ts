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

export async function chatCompletion(opts: ChatOptions): Promise<string> {
  const endpoint = `${opts.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const body: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.7,
  };
  if (opts.maxTokens) body.max_tokens = opts.maxTokens;
  if (opts.json) body.response_format = { type: "json_object" };

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify(body),
    });
  } catch (e) {
    throw new AiError(
      `无法连接模型服务：${(e as Error).message}`,
      undefined,
      "检查 LLM_BASE_URL 是否可访问，以及网络/代理是否放行该地址",
    );
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new AiError(
      `模型服务返回 ${res.status}`,
      res.status,
      text.slice(0, 300) || undefined,
    );
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string };
  };
  if (data.error?.message) throw new AiError(data.error.message, res.status);
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new AiError("模型没有返回内容", res.status);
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
