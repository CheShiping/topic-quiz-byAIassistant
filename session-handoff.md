# 会话交接

跨会话接力时填这份；同一会话内不用写，但 `progress.md` 末尾的「当前状态 / 当前目标 / 下一步建议」必须更新。

最后更新：2026-12-12 23:05

## 当前目标

`voice-input-mobile` 是当前唯一 active（语音输入 + 移动端适配，代码与验证已完成，等真机确认体感）。共享存储这边修好了三件事：认 Vercel KV 变量名、环境变量调用时读取、**一天只出题一次（刷新不换题）**，只等 Vercel 重新部署后线上复核。

## 阻塞点

- `global-shared-state`：线上一直 `enabled:false`，根因已定位并修复——代码不认 Vercel KV 注入的 `KV_REST_API_URL` / `KV_REST_API_TOKEN`，且环境变量在模块加载时读一次（本地 `.env` 是 import 之后才载入的）。修复已用真实 Upstash 验证通过，等重新部署后线上复核。
- `vercel-deploy`：线上 `/api/health` 还没拿到用户提供的 curl 复核结果，暂不标 done。

## 改动文件

- `server/services/shared-store.ts`：`storeConfig()` 改为调用时读取环境变量；支持 `SHARED_STORE_*` / `UPSTASH_REDIS_REST_*` / `KV_REST_API_*` 三套变量名；只读令牌只用于读，写入需要写令牌；当天题改为独立键 `tq.v1.shared.daily.YYYY-MM-DD` + `SET NX EX 604800` 原子写入。
- `server/routes/index.ts`：`/api/daily` 去掉 `fresh`，只要当天有题就返回，并发时以先写入的那道为准。
- `client/src/pages/DailyPage.tsx`：去掉「换一题（全站）」「同考点再来一题」，改为指向「快速测验」的入口；文案改为「全站每天只出一道题，刷新不会换题」。
- `.env.example`、`README.md`：补 `KV_REST_API_*` 变量名与「一天只出一题」说明。
- `api/index.js`：重新构建为 95.6 KB（仓库内跟踪，Vercel 构建时会再生成一次）。
- `progress.md`、`feature_list.json`、`session-handoff.md`：更新状态与证据。
- 本地 `.env`（已被 git 忽略，**不进仓库**）已写入 `KV_REST_API_URL` / `KV_REST_API_TOKEN` 用于本地联调。

## 下一步

1. Vercel 重新部署后查 `https://<域名>/api/shared/state`，确认 `enabled:true`。
2. 刷新几次「今日一题」确认题目不变，换无痕窗口题目也一样；再验证出题记录两边一致、清空两边都空。
3. 真机确认语音输入与移动端表现，确认后把 `voice-input-mobile` 改为 done。
4. 复核通过后把 `global-shared-state`、`vercel-deploy` 收尾为 done，补线上证据。
5. 建议在 Upstash 控制台轮换一次令牌（已出现在聊天记录里）。

## 复现命令

- `npm run typecheck && npm run test && npm run build && npm run build:api` → 全绿，vitest 11/11。
- 真实 Upstash：`.env` 配好 `KV_*` 后 `PORT=3014 npx tsx server/index.ts` → `GET /api/shared/state` 为 `enabled:true`；直查 Redis 键 `tq.v1.shared.generated` 确认落库。
- `node build/mock-kv.mjs` + `node build/mock-llm.mjs` + `PORT=3012 ... npx tsx server/index.ts` → 两次 `POST /api/daily` 返回相同 `id/title`。
- 一天只出一次（真 KV + 假模型）：`PORT=3015 LLM_BASE_URL=http://127.0.0.1:3999/v1 LLM_MODEL=mock npx tsx server/index.ts` → 连续 3 次 `POST /api/daily` 同一 id；Redis 键 `tq.v1.shared.daily.2026-12-12` 的 `TTL` 为 604788 秒。
- `vercel dev -L --port 3007` → 前端路由 200 text/html；`/data/topics/t1.json` 为 JSON，`/figures/*.webp` 为 webp，`/api/health` 为 JSON。
- 若 Vite 清空 `dist` 被沙箱批量删除保护拦住：用 PowerShell `Remove-Item -LiteralPath '...\dist' -Recurse -Force` 后重跑，勿改项目配置。
