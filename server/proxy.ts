/**
 * 本地开发时按环境变量走代理（沙箱/公司网络常常只有代理能出网）。
 * 服务器上有 HTTPS_PROXY / HTTP_PROXY 时，给全局 fetch 挂上 ProxyAgent；
 * 没有代理环境变量时什么都不做——Vercel 上是直连。
 */
let applied = false;

export async function applyProxyFromEnv(): Promise<void> {
  if (applied) return;
  applied = true;
  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
  if (!proxy) return;
  const { ProxyAgent, setGlobalDispatcher } = await import("undici");
  setGlobalDispatcher(new ProxyAgent(proxy));
}
