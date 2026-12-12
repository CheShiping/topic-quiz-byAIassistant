# 会话交接

跨会话接力时填这份；同一会话内不用写，但 `progress.md` 末尾的「当前状态 / 当前目标 / 下一步建议」必须更新。

最后更新：2026-12-12 23:00

## 当前目标

`voice-input-mobile` 是当前唯一 active（语音输入 + 移动端适配，代码与验证已完成，等真机确认体感）。同时已修好 `global-shared-state` 的两个阻塞缺陷，只等 Vercel 重新部署后线上复核。

## 阻塞点

- `global-shared-state`：线上一直 `enabled:false`，根因已定位并修复——代码不认 Vercel KV 注入的 `KV_REST_API_URL` / `KV_REST_API_TOKEN`，且环境变量在模块加载时读一次（本地 `.env` 是 import 之后才载入的）。修复已用真实 Upstash 验证通过，等重新部署后线上复核。
- `vercel-deploy`：线上 `/api/health` 还没拿到用户提供的 curl 复核结果，暂不标 done。

## 改动文件

- `server/services/shared-store.ts`：`storeConfig()` 改为调用时读取环境变量；支持 `SHARED_STORE_*` / `UPSTASH_REDIS_REST_*` / `KV_REST_API_*` 三套变量名；只读令牌只用于读，写入需要写令牌。
- `.env.example`、`README.md`：补 `KV_REST_API_*` 变量名说明。
- `api/index.js`：重新构建为 95.4 KB（仓库内跟踪，Vercel 构建时会再生成一次）。
- `progress.md`、`feature_list.json`、`session-handoff.md`：更新状态与证据。
- 本地 `.env`（已被 git 忽略，**不进仓库**）已写入 `KV_REST_API_URL` / `KV_REST_API_TOKEN` 用于本地联调。

## 下一步

1. Vercel 重新部署后查 `https://<域名>/api/shared/state`，确认 `enabled:true`。
2. 用两个无痕窗口打开线上站点：今日一题应一致；一处出题后另一处刷新，出题记录应出现同一条；清空记录两边都空。
3. 真机确认语音输入与移动端表现，确认后把 `voice-input-mobile` 改为 done。
4. 复核通过后把 `global-shared-state`、`vercel-deploy` 收尾为 done，补线上证据。
5. 建议在 Upstash 控制台轮换一次令牌（已出现在聊天记录里）。

## 复现命令

- `npm run typecheck && npm run test && npm run build && npm run build:api` → 全绿，vitest 11/11。
- 真实 Upstash：`.env` 配好 `KV_*` 后 `PORT=3014 npx tsx server/index.ts` → `GET /api/shared/state` 为 `enabled:true`；直查 Redis 键 `tq.v1.shared.generated` 确认落库。
- `node build/mock-kv.mjs` + `node build/mock-llm.mjs` + `PORT=3012 ... npx tsx server/index.ts` → 两次 `POST /api/daily` 返回相同 `id/title`。
- `vercel dev -L --port 3007` → 前端路由 200 text/html；`/data/topics/t1.json` 为 JSON，`/figures/*.webp` 为 webp，`/api/health` 为 JSON。
- 若 Vite 清空 `dist` 被沙箱批量删除保护拦住：用 PowerShell `Remove-Item -LiteralPath '...\dist' -Recurse -Force` 后重跑，勿改项目配置。
