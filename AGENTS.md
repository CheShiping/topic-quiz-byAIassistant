# 专题测验 · AI 助手 开发指南

React 19 + Vite 前端、Express + TypeScript 后端，部署在 Vercel（静态 + serverless）。
结构与同级项目 `ai-diagram-generator` 保持一致，前端换成 React + shadcn/ui。

本目录是**独立 git 仓库**，与主站 `IT-practicing` 不共享代码、依赖、localStorage 与题库副本。

## 启动工作流

1. 确认当前目录，运行 `git status --short`，保留用户已有改动。
2. 跑 `./init.sh`（Windows 用 `.\init.ps1`）：装依赖 + 跑类型检查与单元测试。
3. 阅读 `README.md`、`feature_list.json`、`progress.md` 末尾的「当前状态 / 当前目标 / 下一步建议」。
4. 只看 `.env.example` 了解配置名称；不要读取、复制或提交 `.env` 里的密钥。
5. 开发起服务：`npm run dev`（server :3002 + client :5174）。

## 项目约定

- 后端业务逻辑在 `server/services/`；前后端共用类型在 `shared/`；前端组件与页面在 `client/`。
- 出题必须**锚定**在 `shared/topic-anchors.json` 覆盖的范围内；改题库后要跑 `npm run data:anchors` 重新生成锚点。
- 评分必须返回**逐条命中表**（hit / partial / miss），不能只给分数。
- 视觉基线是 Etsy 设计系统：白底、Etsy Orange 只给主 CTA、8px 圆角、奶油+棕只给 AI/评分侧；不要引入第二套强调色，不要用深色后台风格。
- 界面是**工作台**布局（顶栏 + 模块导航 + 主工作区），不要做成后台仪表盘或瀑布流。
- 组件统一 shadcn/ui；原生 `<select>` 一律换成 shadcn `Select`。
- 本项目**不装 ESLint**：TypeScript 7 是 Go 原生编译器，`typescript-eslint` 的 peer 要求 `typescript < 6.1.0`，强装只能 `--legacy-peer-deps`，会埋雷。
  静态检查由 `tsc --noEmit` 承担（两份 tsconfig 都开了 `noUnusedLocals` / `noUnusedParameters`），代码风格靠人肉 review。
  不要为了「和主站一致」去加 ESLint——那是反向的依赖降级。
- shadcn 的进出场动画依赖 `tw-animate-css`，它必须已安装并被 `client/src/styles.css` 引入，否则抽屉/下拉/弹层会没有动效。
- AI 功能依赖外部 OpenAI 兼容服务；没有可用配置时，不要声称已验证真实模型调用——用 `build/mock-llm.mjs` 做本地假模型验证链路。
- **服务端预置的模型地址与模型名不得出现在任何前端响应或界面文案里**；`/api/health` 只回 `configured` / `hasServerKey` / `overridden`。

## 一次只做一个功能

同一时间只推进 `feature_list.json` 里**一个** `status: active` 的功能。它的 `dependencies` 字段写明依赖哪些已完成功能——依赖没做完不要开工。做完（验收点全过、门禁绿）才把 `status` 改成 `done`，再开下一个。

## 保持范围

- 只改当前 `active` 功能涉及的文件；不修改无关模块、不顺手重构。
- 不动 `client/public/data/topics/` 里的题库副本，除非任务就是同步题库（同步时连 `client/public/figures/` 一起拷）。
- 不引入新依赖除非当前功能必需；升级依赖大版本前先问用户。
- 不把 `.env` 里的密钥写进代码、`feature_list.json`、`progress.md` 或任何会被提交的文件。

## 完成标准

1. 验收点写进 `feature_list.json`，是可观察行为；
2. `npm run typecheck && npm run test && npm run build` 全绿；
3. 证据写进 `progress.md`，UI 改动附 `build/` 里的截图文件名。

## 会话结束

收尾顺序固定，一步都别省：

1. 更新 `progress.md`：**先写本次会话做了什么、验证结果（命令 + 输出）、下一步**，末尾保留「当前状态 / 当前目标 / 下一步建议」三行。
2. 更新 `feature_list.json` 的 `status` 与 `evidence`（evidence 必须是可复核的命令输出、截图文件名或 commit）。
3. 需要跨会话接力时，把关键信息写进 `session-handoff.md`（阻塞点、改动文件、下一步）。
4. 提交（验证绿之后）。
5. 工作区保持干净：没有未提交改动、没有临时文件残留，下一会话可以干净重启。
