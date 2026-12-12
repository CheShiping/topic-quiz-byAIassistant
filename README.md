# 专题测验 · AI 助手

面向江西统考专升本「计算机（信息技术）」四册专题（简答 / 计算 / 设计 / 综合）的 **AI 测验工作台**：
每天随机出一道新题，答完由 AI 按评分要点逐条判定，直接告诉你漏了哪条。

这是一个**独立站点**，与主站 `IT-practicing` 不共享任何数据与本地存储。

## 它能做什么

| 模块 | 说明 |
| --- | --- |
| 今日一题 | 每天全站随机出一道新题，当天缓存，刷新不重出（不接登录，所有人看到同一道）；作答后 AI 给出分数 + 逐条命中表 |
| 快速测验 | 先选册 → 再勾具体考点（小节），AI 只在该考点上随机出题，逐题评分 |
| 专题库 | 四册原题的要点速查，纯本地读取，不调用模型 |
| AI 设置 | 自定义模型服务商（base URL / 模型 / key），只存在本机浏览器 |

## 技术栈

- 前端：React 19 + Vite + TypeScript + shadcn/ui + Tailwind v4 + zustand + react-router
- 后端：Express + TypeScript，LLM 调用走服务端（key 不进浏览器）
- 部署：Vercel（静态 `dist` + serverless `api/index.js`），与同级项目 `ai-diagram-generator` 同款结构
- 视觉：Etsy 设计系统（`../docx/etsy.design.md`）——真白画布、Etsy Orange 单一强调色、8px 圆角、奶油+棕作为「AI/评分」侧次级色

## 本地跑起来

```bash
npm ci
cp .env.example .env      # 填 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL
npm run dev               # server :3002 + client :5174
```

打开 http://127.0.0.1:5174 。开发时 Vite 会把 `/api` 代理到 3002。

其它命令：

```bash
npm run build       # 构建前端到 dist/
npm run build:api   # 打包 serverless 函数到 api/index.js
npm run test        # vitest
npm run typecheck   # 前后端类型检查
npm run data:anchors  # 从题库重新生成出题锚点
```

## 模型服务配置

`.env`（服务端默认，key 不出服务器）：

```
LLM_BASE_URL=https://api.deepseek.com/v1
LLM_API_KEY=sk-...
LLM_MODEL=deepseek-chat
```

任何 **OpenAI 兼容** 的 Chat Completions 服务都可以，把这三个值换成对应厂商即可，不限 DeepSeek。

界面上也能填（base URL / 模型 / key / 访问码）：只保存在本机浏览器的 localStorage，不写进仓库、不入库，请求时随请求体发给本站服务端转发。

可选：`ACCESS_CODE=` 打开访问码门禁；`RATE_LIMIT_PER_MIN=20` 限制单 IP 每分钟请求数。

## 跨浏览器共享（可选）

默认所有状态都存在浏览器本机。要让所有访客看到**同一道今日一题**和**同一份出题记录**：

1. 在 Vercel Dashboard → Marketplace 安装 **Upstash Redis**（或 Vercel KV）并连接本项目；集成会自动注入 `KV_REST_API_URL` + `KV_REST_API_TOKEN`（或 `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`），代码都能认。也可以手动配置 `SHARED_STORE_URL` / `SHARED_STORE_TOKEN`。
2. 重新部署。服务端用这个 KV 保存当天的题目（键 `tq.v1.shared.daily.YYYY-MM-DD`，7 天后自动过期）和 `tq.v1.shared.generated`（出题记录，最多 200 条）。
3. 前端启动时会拉取共享状态并覆盖本机缓存；出题和清空记录都会同步写回。

**一天只出一道题**：当天那道题存在共享存储里，用 Redis `SET NX` 原子写入，谁先进来谁那道算数，后来的人直接拿到同一道题。所以刷新页面、换浏览器、换设备都不会重新出题；想多练几道请用「快速测验」。

`provider`（base URL / 模型 / key）只存在浏览器本机，**不会**写进共享存储。没有配置存储时功能保持原来的本机行为，不需要改任何前端设置。

## 题库副本与同步

`client/public/data/topics/*.json` 是从主站 `IT-practicing/public/data/topics/` 复制过来的一份副本（简答 54 / 计算 50 / 设计 25 / 综合 26，共 155 题）。

**主站改了题，这里不会自动变。** 同步步骤：

```bash
# 1) 题库 JSON
cp ../IT-practicing/public/data/topics/*.json client/public/data/topics/
# 2) 题库插图（**必须一起拷**，否则专题库里的图会 404）
cp ../IT-practicing/public/figures/t[1-4]-*.webp client/public/figures/
# 3) 重新生成出题锚点（模型据此出题，保证不超纲）
npm run data:anchors
```

## 部署到 Vercel（最后一步请自行执行）

```bash
# 1. 安装并登录
npm i -g vercel
vercel login

# 2. 在项目根目录创建/关联项目（项目名建议 topic-quiz-by-ai）
vercel                 # 首次会让你选 framework preset：Other；并确认 build 命令
#    或直接：vercel --yes --name topic-quiz-by-ai

# 3. 配置环境变量（一次性，之后在 Dashboard 里也能改）
vercel env add LLM_BASE_URL production
vercel env add LLM_API_KEY production
vercel env add LLM_MODEL production
# 可选：
# vercel env add ACCESS_CODE production
# vercel env add RATE_LIMIT_PER_MIN production

# 4. 生产部署
vercel --prod
```

`vercel.json` 已配好：`buildCommand = npm run build && npm run build:api`、`outputDirectory = dist`、`/api/(.*)` → `/api/index`。
另外有一条 SPA 回退规则：非静态资源路径（排除 `api/`、`data/`、`figures/`、`assets/`、`favicon`）统一回 `/index.html`，所以刷新 `/history`、`/quiz` 这类前端路由不会 404。
`api/index.js` 必须保留在仓库里（构建时由 `build:api` 重新生成覆盖）：Vercel CLI 68.x 会在构建前校验 `functions` 里的路径，文件若被 git 忽略就会报 `[unused_function]`。

部署后自检：

```bash
curl https://<你的域名>/api/health
# {"ok":true,"data":{"configured":true,...}}
```

## 目录结构

```
client/            前端（React + shadcn/ui）
  src/components/ui/   shadcn 组件（按 Etsy 规范改过圆角与按钮形态）
  src/components/layout/Workbench.tsx  工作台外壳（顶栏 + 模块导航 + 主区）
  src/pages/           四个模块页面
  src/lib/             api / store / date
  public/data/topics/  四册题库副本
server/            Express 服务
  services/ai-client.ts   OpenAI 兼容客户端
  services/prompts.ts     出题与评分提示词
  services/ai.ts          出题、评分、原题兜底
  routes/index.ts         /api/health /api/topics /api/daily /api/quiz /api/grade /api/original
  middleware/guard.ts     访问码门禁
shared/            前后端共用类型 + 出题锚点
tests/             vitest
```
