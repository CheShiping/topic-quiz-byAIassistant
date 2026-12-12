/** 单 IP 每分钟请求上限，滑动窗口。 */
const hits = new Map<string, number[]>();

export function allow(ip: string, limit: number): boolean {
  if (!limit || limit <= 0) return true;
  const now = Date.now();
  const windowStart = now - 60_000;
  const list = (hits.get(ip) ?? []).filter((t) => t > windowStart);
  if (list.length >= limit) {
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.set(ip, list);
  return true;
}

export function resetRateLimit(): void {
  hits.clear();
}
