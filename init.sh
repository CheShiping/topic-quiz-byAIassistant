#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
[ -d node_modules ] || npm ci
[ -f .env ] || { cp .env.example .env; echo "已创建 .env，请填入 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL"; }
echo "依赖就绪。开发：npm run dev（server :3002 + client :5174）"
