# 专题测验 · AI 助手 开发指南

React 19 + Vite 前端、Express + TypeScript 后端，部署在 Vercel（静态 + serverless）。
结构与同级项目 `ai-diagram-generator` 保持一致，前端换成 React + shadcn/ui。

## 启动工作流

1. 确认当前目录，运行 `git status --short`，保留用户已有改动。
2. 阅读 `README.md`、`feature_list.json`、`progress.md`。
3. Windows 用 `.\init.ps1`，其他系统用 `./init.sh`；依赖没装先 `npm ci`。
4. 只看 `.env.example` 了解配置名称；不要读取、复制或提交 `.env` 里的密钥。

## 项目约定

- 后端业务逻辑在 `server/services/`；前后端共用类型在 `shared/`；前端组件与页面在 `client/`。
- 出题必须**锚定**在 `shared/topic-anchors.json` 覆盖的范围内；改题库后要跑 `npm run data:anchors` 重新生成锚点。
- 评分必须返回**逐条命中表**（hit / partial / miss），不能只给分数。
- 视觉基线是 Etsy 设计系统：白底、Etsy Orange 只给主 CTA、8px 圆角、奶油+棕只给 AI/评分侧；不要引入第二套强调色，不要用深色后台风格。
- 界面是**工作台**布局（顶栏 + 模块导航 + 主工作区），不要做成后台仪表盘或瀑布流。
- AI 功能依赖外部 OpenAI 兼容服务；没有可用配置时，不要声称已验证真实模型调用——用 `build/mock-llm.mjs` 做本地假模型验证链路。

## 完成标准

1. 验收点写进 `feature_list.json`，是可观察行为；
2. `npm run typecheck && npm run test && npm run build` 全绿；
3. 证据写进 `progress.md`，UI 改动附 `build/` 里的截图文件名。
