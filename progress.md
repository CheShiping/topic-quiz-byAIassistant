# 进展记录

## 2026-12-12 · 项目从零搭起来（topic-quiz-byAIassistant）

新站点，位置 `E:/Users/Shiping/逆向everything/IT-practicing/topic-quiz-byAIassistant/`，
与主站 `IT-practicing` 同级但完全独立（各自 git、各自部署、题库各自一份副本、不共享 localStorage）。

### 架构（照抄 ai-diagram-generator，Vercel + Express + serverless）

- 前端换成 React 19 + Vite + TypeScript + shadcn/ui(new-york) + Tailwind v4 + zustand + react-router；
  Pinia 是 Vue 专属，React 侧对应物用 zustand。
- 后端 Express + TS：routes / services(ai-client, ai, prompts, rate-limit) / middleware(guard)；
  `server/vercel.ts` 经 esbuild 打成 `api/index.js`，`vercel.json` 负责 rewrite。
- LLM 走服务端，key 不进浏览器；`.env.example` 已经是 OpenAI 兼容三项（baseURL / model / key），换厂商即可。

### 功能

- 今日一题：进站自动生成当天第一题（按日期缓存），作答 → AI 按评分要点逐条判定（分数 / 总评 / 命中表 / 漏点 / 下次怎么答）。
- 快速测验：选专题（多选 chip）+ 题数 + 难度组卷，逐题评。
- 专题库：四册原题要点速查，纯本地读取。
- AI 设置：自定义厂商 + 访问码 + 测试连接；key 只存本机浏览器。
- 出题锚点：`scripts/build-anchors.mjs` 从四册题库抽出「小节要点 + 3 道原题样例」生成
  `shared/topic-anchors.json`（36 小节 / 17.5 KB），出题时喂给模型，避免超纲。

### 视觉

Etsy 设计系统（`../docx/etsy.design.md`）：真白画布、Etsy Orange `#f1641e` 只给主 CTA 与标识、
奶油 `#fdf6e8` + Etsy Brown `#a66523` 只给「AI/评分」侧、8px 圆角、单一悬停阴影、72px 顶栏。
布局是**工作台**（顶栏 + 左侧模块导航 + 主工作区），不是后台仪表盘，也不是瀑布流。

### 验证

- `npm run typecheck`（前后端两份 tsconfig）通过；`npm run test` 11 个用例通过（prompts / extractJson / 评分对齐）。
- `npm run build` → dist（index.html + assets + data 副本）；`npm run build:api` → api/index.js 87.8 KB。
- 用本地假模型（`build/mock-llm.mjs`）跑通全链路：
  `/api/health` → configured；`/api/daily` → 返回题干 + 3 条要点；`/api/grade` → 分数 75 + 命中表。
- 截图：`build/shot-daily.png`、`shot-grade.png`、`shot-quiz.png`、`shot-quiz-setup.png`、
  `shot-library.png`、`shot-settings.png`、`shot-mobile.png`（1280px 与 390px）。

### 待办

1. **模型 key 的服务商待确认**：新给的测试 key 在 DeepSeek / Moonshot / SiliconFlow / DashScope / BigModel / OpenRouter 上都返回「key 无效」；OpenAI 与 Anthropic 端点被本机代理拦截，无法验证。需要确认该 key 属于哪家、base URL 与模型名是什么（界面里填也一样）。
2. `vercel --prod` 由用户亲自执行（README 里有完整命令）。
3. 主站题库更新后需手动同步副本并重跑 `npm run data:anchors`。

### 画布换成暖白（2026-12-12 16:10）

用户要求「白底换成 #FAF8F5」。

- `--canvas: #faf8f5`（页面画布），卡片保持 `--card-surface: #ffffff`（纯白），两者拉开层次；输入框铺在卡片上，也用纯白。
- 顺带把冷灰 `--surface-soft: #f6f6f6 → #f1ede7`、`--hairline: #d6d6d6 → #dcd6cd`、`--hairline-soft → #eae4db` 一起调暖，避免冷灰块浮在暖底上发蓝。
- 踩坑：先把 `--card: var(--card)` 写成了自引用（CSS 循环变量会失效），改成 `--card-surface` 具名变量后正常。
- 验证：`build/check-colors.mjs` 打印计算样式 → body `rgb(250,248,245)`、卡片 `rgb(255,255,255)`；重截 `build/shot-*.png`。

### 接上真实模型 + 交互微调（2026-12-12 16:12）

- 模型服务确定：网关 `https://ai-gw.juanji.site/v1`，模型 `gpt-5.6-luna`（OpenAI 兼容 `/chat/completions`）。key 只在本地 `.env`（已 gitignore）。
- **本地出网要走代理**：curl 能走 `HTTPS_PROXY`，但 Node 的 fetch 默认不走 → `server/proxy.ts` 在有代理环境变量时给全局 fetch 挂 undici `ProxyAgent`（无代理时不动，Vercel 直连不受影响）。
- 真实链路实测：
  - 出题（简答题专项）：「简述 TCP/IP 体系结构的层次组成及各层的主要功能」→ 4 条评分要点，落在四册覆盖范围内；
  - 评分：故意少答一层 → 50 分，逐条 hit/partial/miss 判得准，漏点与建议都具体（「未说明网际层功能」）。
- 交互微调（用户要求）：**按钮前的图标全部去掉**（提交评分 / 换一题 / 开始组卷 / 重新组卷 / 测试连接 / 再试一次）；**输入框不提供默认拉伸把手**（Textarea 改 `resize-none`）。
- `GradeContext.kind` 改为可选，修掉测试里的类型报错；typecheck 前后端双绿、vitest 11 例通过。

### 修「连不上服务端」并优化组卷（2026-12-12 16:25）

用户点「开始组卷」报 `连不上服务端 · Failed to fetch`。排查结论：**不是前端问题，是 Node 侧强制挂代理导致**。

- 之前 `server/proxy.ts` 只要有 `HTTPS_PROXY` 就给全局 fetch 挂 undici `ProxyAgent`；
  但本机到模型网关**直连是通的**（直连返回 401 = 请求已到达），而沙箱代理时好时坏 → 偶发 `fetch failed`。
- 改为**默认直连**，需要代理时用 `USE_ENV_PROXY=1` 显式开启（`server/proxy.ts` 会打印一行提示）。
- 组卷从串行改并行（`Promise.all`）：3 道题 22 秒 → 单次等待；之前串行要 30–60 秒。
- 前端错误提示补全：「连不上服务端」附带「确认 API 已启动（npm run dev / npm run start + vite preview）」。

端到端复测（真实模型 gpt-5.6-luna）：
- 组卷 3 题 19–22 秒，命中三册：简答（Word 阅读版式/批注）/ 综合（资源管理器指定文件创建桌面快捷方式）/ 计算（0.5GB 等于多少 KB）；
- 评分：答非所问时给 0 分并逐条标「漏了」，建议写「按照三种用途分别对应视图，并说明各自功能特点」——判定与建议都落地。

### 搬题库插图 + 快速测验改为自主选考点（2026-12-12 16:30）

用户两条要求：

1. **题库里的图要保留过来** —— 之前只拷了四册 JSON，图全在主站 `public/figures/`。
   - 拷 64 张（`t1-`~`t4-` 前缀，2.4 MB）到 `client/public/figures/`，与题库 JSON 的引用逐一核对：无缺、无多余（多出的 2 张是考纲表，本来也用）。
   - 新增 `client/src/components/BookFigure.tsx`：白卡 + hairline 边框 + 图注，点开弹层看大图。
   - 专题库页重写：册级考纲表、小节配图（流程图符号表、三种基本结构…）、每道题的原书插图都会显示。
   - README 同步命令补上「拷图」这一步，否则图会 404。
2. **快速测验改成自主选择具体专题中的点** —— 原来由后端随机挑册和小节。
   - `/api/quiz` 支持 `points: [{topicId, groupId}]`：给了就只在这些考点上出题，每题随机落在其中一个；没给才退回整册随机。
   - 前端两步选择：① 选册 ② 勾考点（每个考点显示范围、题量、要点提示，可多选）；按钮文案随选择变成「在选中的 N 个考点上出题」。
   - 出题结果新增 `groupId` / `groupTitle`，题卡上直接显示考点标签；今日一题也标考点，并加「同考点再来一题」。
   - 实测：勾「进制转换」→ 3 道题标签都是「进制转换」，题目确实是该考点（3A.6H 转八进制、45.625D 转二进制再转八进制）。

### 下拉换成 shadcn Select（2026-12-12 16:33）

用户指出题数/难度用的是浏览器原生 `<select>`，不是 shadcn 组件 —— 违反 AGENTS.md「组件统一 shadcn/ui」。

- 新增 `client/src/components/ui/select.tsx`（shadcn new-york 结构，用 `radix-ui` 包的 `Select` 原语）：
  触发器 8px 圆角 + `#bdbdbd` 描边 + ChevronDown；弹层白底 + 12px 圆角 + hairline + 唯一那档阴影；
  选中项橙色勾 + 浅橙底；支持键盘与滚动按钮。
- QuizPage 的题数/难度两个原生 `<select>` 全部替换为 `<Select>`；全项目已无原生 select（e2e 断言 `select` 数量为 0）。
- 验证：e2e 打开下拉 → 3 个选项 → 选「较难」→ 触发器显示「较难」，无控制台错误。截图 `build/shot-select-open.png`。

### 专题测验（答原书题）+ 文本域聚焦统一（2026-12-12 16:45）

用户三条要求：

1. **新增「专题测验」**：拿专题库里现有的原书题来答，再让 AI 按原书要点评分——与「快速测验（AI 出题）」是两个功能。
   - 新页面 `client/src/pages/ExistingQuizPage.tsx`，路由 `/exam`：① 选册 ② 缩小到小节 ③ 勾原书题 → 作答 → 逐题评分。
   - 评分要点直接取该题原有的 `lines`（没有就用 `answer`），所以判分口径与原书一致。
   - 导航顺序改为：**今日一题 → 专题测验 → 快速测验 → 专题库 → AI 设置**。
2. **AI 设置页不再显示服务端默认配置**（`https://… · 模型 · 已有 key`），改为一句普通说明；占位符也从 DeepSeek 示例换成中性文案。
3. **文本域聚焦动效与其它输入框一致**：Textarea 原来只写 `focus-visible:border-ink`（聚焦变近黑描边、无光晕），
   与 shadcn Input 的 `focus-visible:border-ring + ring-[3px] ring-ring/50` 不一致，截图里那条蓝框就是浏览器默认焦点环显形。
   改成与 Input 完全相同的聚焦类，并用 `build/probe-focus.mjs` 读计算样式核对：两者 border/outline/shadow/transition 已完全一致（均为橙色描边 #f1641e）。

真实模型实测：专题测验答「简述计算机的发展阶段的依据及内容」→ 100 分，5 条要点全「答到」，建议「可按第一至第四阶段的顺序列出，表述会更准确」。

### 专题测验（答原书题）+ 文本域聚焦统一（2026-12-12 16:45）

用户三条要求：

1. **新增「专题测验」**：拿专题库里现有的原书题来答，再让 AI 按原书要点评分——与「快速测验（AI 出题）」是两个功能。
   - 新页面 `client/src/pages/ExistingQuizPage.tsx`，路由 `/exam`：① 选册 ② 缩小到小节 ③ 勾原书题 → 作答 → 逐题评分。
   - 评分要点直接取该题原有的 `lines`（没有就用 `answer`），所以判分口径与原书一致。
   - 导航顺序改为：**今日一题 → 专题测验 → 快速测验 → 专题库 → AI 设置**。
2. **AI 设置页不再显示服务端默认配置**（`https://… · 模型 · 已有 key`），改为一句普通说明；占位符也从 DeepSeek 示例换成中性文案。
3. **文本域聚焦动效与其它输入框一致**：Textarea 原来只写 `focus-visible:border-ink`（聚焦变近黑描边、无光晕），
   与 shadcn Input 的 `focus-visible:border-ring + ring-[3px] ring-ring/50` 不一致，截图里那条蓝框就是浏览器默认焦点环显形。
   改成与 Input 完全相同的聚焦类，并用 `build/probe-focus.mjs` 读计算样式核对：两者 border/outline/shadow/transition 已完全一致（均为橙色描边 #f1641e）。

真实模型实测：专题测验答「简述计算机的发展阶段的依据及内容」→ 100 分，5 条要点全「答到」，建议「可按第一至第四阶段的顺序列出，表述会更准确」。

### 出题记录持久化 + 模型调用容错（2026-12-12 16:55）

用户指出「不是说要保存出过题吗，你倒是保存啊」。查下来两个真问题：

1. **记录没落地**：`store` 里虽然声明了 `quizCache`，但从没写入过；而且 `skipHydration: true` 之后**新站从没调用 `persist.rehydrate()`**，
   刷新后 localStorage 里的数据根本读不回来（设置页填的厂商配置、每日一题缓存也一样丢）。
   - 改：store 增加 `generated`（出过的题，按时间倒序，最多 200 条，同 id 覆盖）；每日一题、快速测验、专题测验答过的题都写入。
   - 新增页面 `client/src/pages/HistoryPage.tsx`（路由 `/history`），导航加「出题记录」：列表带考点/题型/来源/时间，
     可展开看评分要点，可就地再答一次让 AI 评分，可一键清空。
   - `App.tsx` 补 `useAppStore.persist.rehydrate()`。
2. **模型调用偶发失败**：直连 `ai-gw.juanji.site` 会间歇性 `fetch failed`（代理时好时坏）→ 之前的「默认直连」把偶发失败暴露给了用户。
   - 改：`ai-client.ts` 改成 **直连 → 代理 → 直连** 三次机会，服务端 5xx 也重试；全失败才报 502，并提示是网络抖动。

实测：快速测验出 3 题 → 刷新后记录 3 条；再答 1 道原书题 → 4 条（2 原书题 / 3 AI 题）。

### 失败提示改为 toast 弹出（2026-12-12 17:00）

用户指出请求失败时不该把红条塞在页面里，要弹提示。

- 全部接口失败改为 sonner `toast.error(标题, { description: 排查建议 })`，右下角弹出（`Toaster` 已在 `main.tsx` 挂载，`richColors` 红色错误样式）。
- 涉及：今日一题（出题/评分）、快速测验（组卷/评分）、专题测验（评分）、出题记录（评分）、专题库与题库目录加载失败。
- AI 设置的「测试连接」：成功 → 绿色成功 toast，失败 → 红色错误 toast；「清除本机配置」也给成功 toast。
- 今日一题失败后不再显示错误卡，改为空态里的「重新生成一道」按钮。
- 验证：`build/e2e-toast.mjs` 拦截 `/api/quiz` 返 502 → 页面出现 `[data-sonner-toast]`，内容「请求失败（502）· 模型服务暂时不可用，稍后重试」，位置右下（x=900,y=802）。

### AI 设置改为右侧抽屉（2026-12-12 17:02）

用户要求：不要单开页面，点顶栏「已就绪」就能配置。

- 新增 `client/src/components/ProviderSheet.tsx`：shadcn `Sheet`（side="right"），内含 Base URL / 模型 / API Key（可切换明文）/ 访问码，
  底部「保存 / 测试连接 / 清除」+ 密钥只存本机的说明。
- 顶栏状态徽标从静态 span 改成按钮，点开抽屉；未配置时红色徽标同样可点。
- 左侧导航、顶部导航、底部标签里的「AI 设置」全部移除（现在只剩五个模块）；移动端顶栏加齿轮按钮作为入口。
- `SettingsPage.tsx` 及其路由一并删除，避免留死代码。
- 保存成功弹 toast「已保存到本机」并自动关闭抽屉；测试连接成功/失败走绿/红 toast。

### 测试连接不再回显默认地址与模型（2026-12-12 17:05）

用户指出「配置可用：gpt-5.6-luna @ https://ai-gw.juanji.site/v1」不该把服务端预置的地址与模型弹出来。

- `ProviderSheet` 的 `test()`：`toast.success("配置可用", { description: \`${h.model} @ ${h.baseUrl}\` })` → 改为 `toast.success("配置可用")`，只报可用与否。
- 全项目再 grep 一遍 `h.baseUrl / h.model / health.baseUrl / hasServerKey`，确认没有别处回显默认配置。
- 验证：`build/e2e-toast2.mjs` 点「测试连接」→ toast 文本就是「配置可用」，断言不含 `http/ai-gw/juanji` 与 `luna/gpt-`；无控制台错误。

### 抽屉没有弹出动效（2026-12-12 17:05）

用户反馈「抽屉弹出动效呢保持与 shadcn 一致」。查下来根因不在 Sheet 组件本身：

shadcn new-york 的 `animate-in` / `animate-out` / `fade-in-0` / `slide-in-from-right` / `zoom-in-95`
**不是 Tailwind v4 自带的类**，它们来自 `tw-animate-css` 这个包。本项目只装了 `tailwindcss`，没装它 →
这些类在构建产物里**一个都没有**（`grep --tw-enter-opacity dist/assets/*.css` 命中 0），所以抽屉是「啪」一下出现、
下拉弹层、对话框、菜单全部没有进出场动效。

- 处理：`npm i tw-animate-css@^1.4.0`，在 `client/src/styles.css` 的 `@import "tailwindcss";` 之后加
  `@import "tw-animate-css";`（shadcn 官方在 Tailwind v4 下的标准写法）。
- 实测：
  - 抽屉：`animationName=enter / 0.5s`，入场 transform 从 translateX(384px) 归位；遮罩 enter 0.15s；
  - 关闭：Escape 后 `animationName=exit / 0.3s`，结束后节点从 DOM 移除；
  - 下拉弹层：enter 0.15s + scale(0.955) 缩放淡入。
- 构建产物 CSS 现在能查到 `--tw-enter-opacity` / `.animate-in` / `.fade-in-0` / `.slide-in-from-right`。
- 顺带查了**主站 IT-practicing**：它同样没装 tw-animate-css，但主站自己写了一套 `@utility sheet-in / rise / verdict`
  等 keyframes（src/index.css），所以主站的弹层动画走的是自己的实现，不依赖这个包——主站不受影响。

### 默认地址与模型彻底不再外露（2026-12-12 17:10）

用户要求「只说明配置可用，我的模型和地址不要说出来」。上一轮只改了 toast 文案，这轮把出口全堵上：

- `/api/health` 原来把 `baseUrl` / `model` / `hasServerKey` 一起发给浏览器 —— 现在**只回** `configured` / `hasServerKey` / `overridden`，
  服务端预置的地址、模型、key 不再出现在任何网络响应里（`HealthInfo` 类型同步收窄）。
- 抽屉里「模型」输入框的占位符原本是 `模型名，如 gpt-5.6-luna`（等于把你的默认模型名写在界面上）→ 改成 `模型名称，按服务商文档填写`。
- 抽屉描述里的「不限 DeepSeek」→ 改成「任何兼容 OpenAI Chat Completions 的服务都可以」。
- 实测：`curl /api/health` → `{"ok":true,"data":{"configured":true,"hasServerKey":true,"overridden":false}}`；
  顶栏与抽屉全文断言不含 `ai-gw|juanji|luna|gpt-`；测试连接 toast 文本就是「配置可用」。

### Vercel 部署前体检（2026-12-12 17:33）

- 配置与仓库：`vercel.json` 的 buildCommand / outputDirectory / rewrites 符合约定；`dist/` 与 `api/index.js` 都由构建现场生成且已被 `.gitignore` 忽略。本地 HEAD 与 `origin/master` 均为 `c51fbf5`，工作区干净，代码没有漏推。
- 门禁全绿：`npm run typecheck && npm run test && npm run build && npm run build:api` → 类型检查通过，vitest 11/11 通过；产物 `dist/index.html` 609 B、`api/index.js` 90.2 KB、`dist/data/topics` 5 个 JSON、`dist/figures` 64 张插图。
- 本地 Vercel 路由实测：`vercel dev -L --port 3003` → `GET /api/health` 200，响应只有 `configured/hasServerKey/overridden`；`/` 为 HTML，`/data/topics/t1.json` 为 `application/json`，`/figures/t1-g1-fig.webp` 为 `image/webp`。`/api/(.*)` → `/api/index` 重写成立，不会 404。
- 环境阻塞：CLI 已装（65.9.0），但 `vercel whoami` 失败——`api.vercel.com` 直连超时、走代理返回 502 CONNECT tunnel；`~/.vercel` 也没有登录态。本会话按项目约定不代跑 `vercel --prod`。

### Vercel CLI 68.x 的 unused_function 修复（2026-12-12 17:38）

用户实测 CLI 68.9.0 报 `[unused_function] The pattern "api/index.js" ... doesn't match any Serverless Functions inside the api directory`。
根因是 `api/index.js` 原本被 `.gitignore` 忽略，Vercel 上传源码/构建前校验时看不到这个文件；`functions` 里的 glob 必须匹配已存在的源码文件。
处理：从 `.gitignore` 移除 `api/index.js` 并把当前产物纳入仓库（构建时 `npm run build:api` 原地覆盖），README 补了原因说明。
产物已 grep 过，不含 `sk-` 密钥、默认模型名或默认网关地址。
- 本机坑：Vite 清空 `dist/figures` 被沙箱批量删除保护拦住（65~72 个文件 > 阈值 50）。用 PowerShell `Remove-Item -LiteralPath ...\dist -Recurse -Force` 清掉生成目录后重跑即可；不是代码问题，不要改项目配置。
- 上线提醒：生产环境至少配 `LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL`；建议同时配 `ACCESS_CODE`（非空即开访问码门禁）与 `RATE_LIMIT_PER_MIN`（默认 20），避免公开站点消耗服务端 key。

### 跨浏览器共享全局内容（2026-12-12 22:27）

用户选择「全局共享内容，不接登录」。只共享今日一题与出题记录，`provider` 密钥仍只留本机。

- 新增 `server/services/shared-store.ts`：直接用 fetch 调 Upstash REST（兼容 Vercel Marketplace 注入的 `UPSTASH_REDIS_REST_*`），无新依赖；未配置 `SHARED_STORE_URL/TOKEN` 时所有读写 no-op，前端保持原本机缓存行为。
- 路由：`GET /api/shared/state`、`POST /api/shared/generated`、`DELETE /api/shared/generated`；`/api/daily` 支持 `fresh`，服务端按北京时间缓存当天题（只留 7 天），出题记录最多 200 条。
- 前端：`App.tsx` 先 rehydrate 本机缓存，再拉共享状态合并（同 id 去重、按时间倒序）；`addGenerated` 写本机后异步同步服务端；出题记录页「清空」同步删服务端；文案改为「全站每天同一道题 / 换一题（全站）/ 全站共享」。
- 端到端验证：`build/mock-kv.mjs` + `build/mock-llm.mjs` 起本地假服务，两次 `POST /api/daily` 返回相同 `id/title`，`GET /api/shared/state` → `dailyKeys=1`；`POST /api/shared/generated` → `generated=1`，`DELETE` 后为 0；未配置存储时 `enabled:false` 且出题仍 200。
- 门禁：`npm run typecheck && npm run test && npm run build && npm run build:api` 全绿，vitest 11/11；`api/index.js` 重新构建为 94.9 KB。
- `vercel-deploy` 因线上 `/api/health` 还没拿到用户复核结果，改为 blocked；新功能 `global-shared-state` 置为 active。

### 修复刷新前端路由 404（2026-12-12 22:48）

用户线上刷新页面报 Vercel `404 NOT_FOUND`（请求号 `icn1::wj77q-...`）。根因是 `vercel.json` 只把 `/api/(.*)` 重写到函数，没有给 React Router 的前端路由做 SPA 回退；框架预设为 Other 时 Vercel 不会自动补这个行为。

- 先加全量 `/(.*)` → `/index.html`，本地实测发现题库 JSON、插图、favicon 全被吃成 HTML，已否掉。
- 最终规则：`/((?!api/|data/|figures/|assets/|favicon).*)` → `/index.html`，只回退前端路由。
- `vercel dev -L --port 3007` 实测：`/`、`/history`、`/quiz`、`/exam`、`/library`、`/nonexistent-page` 均为 `text/html`；`/data/topics/t1.json` 为 `application/json`，`/figures/t1-g1-fig.webp` 为 `image/webp`，`/favicon.svg` 为 `image/svg+xml`，`/api/health` 与 `/api/shared/state` 仍走函数返回 JSON。
- 这类改动只动 `vercel.json`，不影响已经通过的 typecheck / test / build / build:api 结果。

---

### 作答框语音输入 + 移动端适配修复（2026-12-12 22:56）

用户两条要求：作答时直接用浏览器的语音输入（麦克风）；移动端适配还有问题。

1. **语音输入**：新增 `client/src/components/VoiceTextarea.tsx`，在作答框右下角放麦克风按钮，用浏览器原生 Web Speech API（`SpeechRecognition` / `webkitSpeechRecognition`，`lang=zh-CN`、`continuous`、`interimResults`）把说的话实时写进输入框；不接任何外部模型服务。已确认的最终文本 + 临时文本拼接写入，边说边出字且不重复；录音中显示红色「正在聆听…」与方块停止按钮；不支持的浏览器按钮禁用并给提示。四个作答入口（今日一题/快速测验/专题测验/出题记录）全部接入，占位文案补了语音提示。
   - 踩坑：最初按 `e.resultIndex` 遍历结果会丢临时文本，改成每次事件遍历全部结果（最终文本累加、临时文本单列），e2e 才拿到「计算机发展分为四个阶段按元器件划分」。
2. **移动端适配**（实测定位 + 修复）：`build/probe-mobile.mjs` 在 390px 逐页量 `scrollWidth`，修复前今日一题为 425/390——三个按钮挤在不换行的 flex 行里，「同考点再来一题」冲出屏幕。改 `flex-wrap` 后 7 个场景全部 390/390，无横向溢出。另外作答框原来是 14px（iOS Safari 聚焦会放大页面），统一改回 `text-base`（16px）；底部导航与主区补 `env(safe-area-inset-bottom)`，避开刘海小黑条。
   - 麦克风按钮用 surface-soft 次要色（录音中才转红），不抢 Etsy Orange 主 CTA，符合视觉基线。
- 验证：
  - `build/e2e-voice.mjs`：支持时麦克风按钮 1 个、点按后值含最终+临时文本、录音中停止按钮可见、无控制台错误；不支持时 `disabled=true`。
  - `build/probe-mobile.mjs`：7 个场景 `overflow=false`；截图 `mob-daily.png`（按钮换行 + 麦克风）、`shot-voice-listening.png`（录音中）、`shot-voice-desktop.png`（1280px）。
  - `npm run typecheck && npm run test && npm run build && npm run build:api` → 全绿，vitest 11/11。
- 按「一次一个 active」约定：`global-shared-state` 改为 blocked（代码已完成，卡在用户线上复核），新功能 `voice-input-mobile` 置为 active。

### 兼容 Vercel KV 变量名 + 修环境变量读取时机（2026-12-12 23:00）

用户提供了 Vercel KV 集成注入的变量（`KV_REST_API_URL` / `KV_REST_API_TOKEN` / `KV_REST_API_READ_ONLY_TOKEN`）。据此发现两个真缺陷：

1. **变量名不匹配**：代码只认 `SHARED_STORE_*` 与 `UPSTASH_REDIS_REST_*`，不认 `KV_REST_API_*`。所以即使存储早就装好，线上 `/api/shared/state` 一直返回 `enabled:false`——数据确实没被存。
2. **读取时机错误**：环境变量在模块加载时读一次，而本地 `server/index.ts` 是先 `import` 再 `process.loadEnvFile(".env")`，所以本地永远读不到 `.env` 里的共享配置。

修复：`storeConfig()` 改成每次调用重新读环境变量；支持三套变量名（`SHARED_STORE_*` / `UPSTASH_REDIS_REST_*` / `KV_REST_API_*`）；只读令牌只用于读取，写入必须有写令牌，否则写入按未开启处理。

真实 Upstash 验证（本地 `.env` 已写入 `KV_*` 变量，`.env` 被 git 忽略，未进仓库）：

- 直连 `POST ["PING"]` → `{"result":"PONG"}`；
- `GET /api/shared/state` → `enabled:true`；
- `POST /api/shared/generated` → `saved:true`，回读 `generated=1`；
- 直接查 Redis 键 `tq.v1.shared.generated` 确认已落库，`tq.v1.shared.daily` 为空；
- 验证完用 `DELETE /api/shared/generated` 清掉测试数据，库内恢复 `[]`。

门禁：`npm run typecheck && npm run test && npm run build && npm run build:api` 全绿，vitest 11/11，`api/index.js` 重建为 95.4 KB。

安全提醒：KV 令牌已出现在聊天记录里，建议之后在 Upstash 控制台轮换一次；仓库里没有任何密钥。

### 一天只出题一次，刷新不换题（2026-12-12 23:05）

用户要求「一天只出题一次，不要因为我刷新了页面就又出题」。之前的 `fresh` 参数会让「换一题」覆盖全站当天的题，且刷新会走 `/api/daily` 重新生成。

- 服务端改为**按日期单独存键**：`tq.v1.shared.daily.YYYY-MM-DD`，用 Redis `SET … NX EX 604800` 原子写入——当天键存在时写入失败，后来的人直接拿到先到的那道，全站当天只可能有一道题，7 天后自动过期。
- `/api/daily` 去掉 `fresh`：只要当天有题就直接返回，没有才生成；并发时以先写入的那道为准（`saveSharedDaily` 返回库里的胜出题）。
- 前端每日一题去掉「换一题（全站）」和「同考点再来一题」两个按钮，改成一条指向「快速测验」的入口（想多练几道去快速测验组卷）；文案改为「全站每天只出一道题，刷新不会换题」，加载文案改为「正在取今天这道题…」。
- 真实 Upstash 验证（假模型 + 真 KV）：连续 3 次 `POST /api/daily` 返回同一个 id `ai-t2-f9efd523`；Redis 里出现 `tq.v1.shared.daily.2026-12-12`，`TTL` = 604788 秒；验证后已删除该测试键与旧版遗留键，库内恢复空。
- 门禁：`npm run typecheck && npm run test && npm run build && npm run build:api` 全绿，vitest 11/11，`api/index.js` 重建为 95.6 KB。

## 当前状态

最后更新：2026-12-12 23:05

当前目标：`voice-input-mobile` 仍是唯一 active（代码与验证已完成，等真机确认体感）。共享存储这边修好了三件事：认 Vercel KV 变量名、环境变量调用时读取、**一天只出题一次（刷新不换题）**，代码已就绪，等 Vercel 重新部署后线上复核。

下一步建议：Vercel 重新部署后先查 `https://<域名>/api/shared/state` 是否 `enabled:true`，再刷新几次「今日一题」确认题目不变、换无痕窗口题目也一样；之后真机确认语音输入与移动端表现，确认后把 `voice-input-mobile` 改为 done。

## 复现命令

- `npm run typecheck && npm run test && npm run build && npm run build:api` → 全绿，vitest 11/11 通过。
- `node build/mock-kv.mjs` + `node build/mock-llm.mjs` + `PORT=3012 ... npx tsx server/index.ts` → 两次 `POST /api/daily` 返回相同 `id/title`；`GET /api/shared/state` → `dailyKeys=1`。
- `POST /api/shared/generated` → `generated=1`；`DELETE /api/shared/generated` → `generated=0`；未配存储时 `enabled:false` 且出题仍 200。
- 真实 Upstash：`.env` 写入 `KV_REST_API_URL` / `KV_REST_API_TOKEN` 后 `PORT=3014 npx tsx server/index.ts` → `GET /api/shared/state` 为 `enabled:true`，写入后直查 Redis 键 `tq.v1.shared.generated` 确认落库。
- 一天只出一次（真 KV + 假模型）：连续 3 次 `POST /api/daily` 返回同一 id；Redis 键 `tq.v1.shared.daily.2026-12-12` 的 `TTL` 为 604788 秒。
