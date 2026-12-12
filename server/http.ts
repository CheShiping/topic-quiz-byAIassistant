/** 统一的响应信封与错误类型。 */

export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
  hint?: string;
}

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status = 500,
    readonly hint?: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function ok<T>(data: T): ApiEnvelope<T> {
  return { ok: true, data };
}

export function fail(message: string, hint?: string): ApiEnvelope<never> {
  return { ok: false, error: message, hint };
}
