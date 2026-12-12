import type { ProviderOverride } from "../shared/types";

export interface ResolvedProvider {
  baseUrl: string;
  apiKey: string;
  model: string;
  overridden: boolean;
}

export const ACCESS_CODE = (process.env.ACCESS_CODE ?? "").trim();
export const RATE_LIMIT_PER_MIN = Number(process.env.RATE_LIMIT_PER_MIN ?? 20);

/** 服务端默认配置来自 .env；界面可以临时覆盖 baseUrl / model / key */
export function resolveProvider(override?: ProviderOverride): ResolvedProvider {
  const envBase = (process.env.LLM_BASE_URL ?? "").trim();
  const envKey = (process.env.LLM_API_KEY ?? "").trim();
  const envModel = (process.env.LLM_MODEL ?? "").trim();

  const baseUrl = (override?.baseUrl ?? envBase).trim();
  const apiKey = (override?.apiKey ?? envKey).trim();
  const model = (override?.model ?? envModel).trim();

  const overridden = Boolean(
    (override?.baseUrl && override.baseUrl.trim() !== envBase) ||
      (override?.model && override.model.trim() !== envModel) ||
      (override?.apiKey && override.apiKey.trim() !== envKey),
  );

  return { baseUrl, apiKey, model, overridden };
}

export function providerConfigured(p: ResolvedProvider): boolean {
  return Boolean(p.baseUrl && p.apiKey && p.model);
}
