Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not (Test-Path node_modules)) { npm ci }
if (-not (Test-Path .env)) { Copy-Item .env.example .env; Write-Host "已创建 .env，请填入 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL" }
Write-Host "依赖就绪。开发：npm run dev（server :3002 + client :5174）"
