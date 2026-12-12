/**
 * 可选：让 Node 的 fetch 走环境变量里的代理。
 *
 * 默认**不启用**：实测本机到模型网关可以直连，而沙箱代理时好时坏，
 * 强挂代理反而会偶发 "fetch failed"。确实需要走代理时，用 USE_ENV_PROXY=1 启动即可。
 * Vercel 上是直连，不受影响。
 */
let applied = false;

export async function applyProxyFromEnv(): Promise<void> {
  if (applied) return;
  applied = true;
  if (process.env.USE_ENV_PROXY !== "1") return;

  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  if (!proxy) return;
  const { ProxyAgent, setGlobalDispatcher } = await import("undici");
  setGlobalDispatcher(new ProxyAgent(proxy));
  console.log(`[topic-quiz] 已启用环境代理：${proxy}`);
}
