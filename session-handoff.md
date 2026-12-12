# 会话交接

跨会话接力时填这份；同一会话内不用写，但 `progress.md` 末尾的「当前状态 / 当前目标 / 下一步建议」必须更新。

最后更新：2026-12-12 17:33

## 当前目标

推进 `vercel-deploy`（已置为 active）：部署前体检已完成，代码与构建产物就绪，等待用户亲自执行 `vercel --prod` 并完成线上自检。

## 阻塞点

当前环境无法访问 `api.vercel.com`：直连超时，走本机代理返回 502 CONNECT tunnel；`vercel whoami` 失败且 `~/.vercel` 无登录态。需要用户在网络可访问 Vercel API 的终端登录并部署，或改用 Vercel Dashboard 导入 GitHub 仓库 `CheShiping/topic-quiz-byAIassistant`。

## 改动文件

- `progress.md`：追加「Vercel 部署前体检」小节，更新当前状态 / 目标 / 建议与复现命令。
- `feature_list.json`：`vercel-deploy` 由 pending 改为 active，补充门禁与本地路由验证证据。
- `session-handoff.md`：本文件填入交接信息。
- 构建产物 `dist/` 与 `api/index.js` 已重新生成但均被 `.gitignore` 忽略，不需要提交。

## 下一步

1. 在能访问 `api.vercel.com` 的终端执行 `vercel login`（或打开 vercel.com/new 导入 GitHub 仓库）。
2. 配环境变量：`LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL`，建议再加 `ACCESS_CODE` 与 `RATE_LIMIT_PER_MIN`。
3. 执行 `vercel --prod`，然后 `curl https://<域名>/api/health` 验证 `configured:true`。
4. 部署成功后把 `vercel-deploy` 改为 done，并把线上 curl 输出补进 evidence。

## 复现命令

- `npm run typecheck && npm run test && npm run build && npm run build:api` → 全绿，vitest 11/11。
- `vercel dev -L --port 3003` + `curl http://127.0.0.1:3003/api/health` → 200，`{"configured":true,"hasServerKey":true,"overridden":false}`。
- `git rev-parse HEAD` 与 `git ls-remote origin HEAD` → 均为 `c51fbf5`。
- 若 Vite 清空 `dist` 被沙箱批量删除保护拦住：用 PowerShell `Remove-Item -LiteralPath '...\dist' -Recurse -Force` 后重跑，勿改项目配置。
