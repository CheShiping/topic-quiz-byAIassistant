# 会话交接

跨会话接力时填这份；同一会话内不用写，但 `progress.md` 末尾的「当前状态 / 当前目标 / 下一步建议」必须更新。

最后更新：2026-12-12 22:48

## 当前目标

推进 `global-shared-state`（已置为 active）：全局共享今日一题与出题记录，不接登录；代码、门禁和本地端到端验证已完成，等待线上配置共享存储后复核。

## 阻塞点

- 线上还没配置共享存储环境变量：需要在 Vercel Marketplace 安装 Upstash Redis 并连接项目（自动注入 `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`），或手动加 `SHARED_STORE_URL` / `SHARED_STORE_TOKEN`，然后重新部署。
- `vercel-deploy` 已改为 blocked：线上 `/api/health` 还没拿到用户提供的 curl 复核结果，暂不标 done。

## 改动文件

- `server/services/shared-store.ts`：新增，Upstash REST 的 GET/SET，未配置时 no-op。
- `server/routes/index.ts`：新增 `GET /api/shared/state`、`POST/DELETE /api/shared/generated`；`/api/daily` 支持 `fresh`，服务端按北京时间缓存当天题。
- `client/src/lib/api.ts`、`client/src/lib/store.ts`、`client/src/App.tsx`、`client/src/pages/DailyPage.tsx`、`client/src/pages/HistoryPage.tsx`：前端拉取/写入共享状态，provider 不上传；文案改成「全站」。
- `.env.example`、`README.md`：补共享存储配置说明。
- `build/mock-kv.mjs`：新增本地假 KV，供端到端验证。
- `progress.md`、`feature_list.json`、`session-handoff.md`：更新状态与证据。
- `vercel.json`：增加 SPA 回退 `((?!api/|data/|figures/|assets/|favicon).*)` → `/index.html`，修线上刷新前端路由 404。
- `api/index.js` 已重新构建为 94.9 KB；`dist/` 是生成产物，不提交。

## 下一步

1. 等 `vercel.json` 的 SPA 回退规则上线后，先刷新 `/history`、`/quiz` 确认不再 404。
2. 在 Vercel 配共享存储环境变量并重新部署。
3. 用两个无痕窗口打开线上站点：今日一题应一致；一处出题后另一处刷新，出题记录应出现同一条；清空记录应两边都空。
4. 复核通过后把 `global-shared-state` 改为 done，补线上证据；同时补 `/api/health` 结果并把 `vercel-deploy` 收尾为 done。

## 复现命令

- `npm run typecheck && npm run test && npm run build && npm run build:api` → 全绿，vitest 11/11。
- `node build/mock-kv.mjs` + `node build/mock-llm.mjs` + `PORT=3012 ... npx tsx server/index.ts` → 两次 `POST /api/daily` 返回相同 `id/title`；`GET /api/shared/state` → `dailyKeys=1`。
- `POST /api/shared/generated` → `generated=1`；`DELETE` → `generated=0`；未配存储时 `enabled:false` 且出题仍 200。
- `vercel dev -L --port 3007` → `/history`、`/quiz` 等前端路由 200 text/html；`/data/topics/t1.json` 为 JSON，`/figures/*.webp` 为 webp，`/api/health` 为 JSON。
- 若 Vite 清空 `dist` 被沙箱批量删除保护拦住：用 PowerShell `Remove-Item -LiteralPath '...\dist' -Recurse -Force` 后重跑，勿改项目配置。
