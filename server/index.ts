/** 本地开发/自托管入口。 */

import { createApp } from "./app";
import { applyProxyFromEnv } from "./proxy";

try {
  process.loadEnvFile(".env");
} catch {
  // 没有 .env 时忽略
}

const port = Number.parseInt(process.env.PORT || "3002", 10);
const app = createApp();

await applyProxyFromEnv();

app.listen(port, () => {
  console.log(`[topic-quiz] API 已启动： http://127.0.0.1:${port}/api/health`);
});
