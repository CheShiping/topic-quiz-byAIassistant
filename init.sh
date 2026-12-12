#!/usr/bin/env bash
# 启动入口：装依赖 → 跑类型检查与单元测试 → 跑前端构建。失败即退出（set -e）。
# 这里不放浏览器端脚本：真实模型链路依赖外部服务，用 build/e2e-*.mjs 按需手动跑。
set -e
cd "$(dirname "$0")"

echo "=== 安装依赖 ==="
[ -d node_modules ] || npm ci

echo "=== 准备 .env ==="
[ -f .env ] || { cp .env.example .env; echo "已创建 .env，请填入 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL"; }

echo "=== 类型检查（前后端两份 tsconfig） ==="
npm run typecheck

echo "=== 单元测试（vitest） ==="
npm run test

echo "=== 前端构建 ==="
npm run build

echo ""
echo "=== 验证通过 ==="
echo "下一步："
echo "1. 读 feature_list.json，挑一个 status 不是 done 的功能"
echo "2. 读 progress.md 末尾的「当前状态 / 当前目标 / 下一步建议」接上上次进度"
echo "3. 一次只做一个功能：先写验收点，再改代码，最后重跑本脚本确认仍绿"
echo "4. 收尾时更新 progress.md 与 feature_list.json 的 status / evidence"
