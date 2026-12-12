# Windows 等价入口：装依赖 → 类型检查 → 单元测试 → 前端构建。失败即退出。
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

Write-Host "=== 安装依赖 ==="
if (-not (Test-Path node_modules)) { npm ci }

Write-Host "=== 准备 .env ==="
if (-not (Test-Path .env)) {
  Copy-Item .env.example .env
  Write-Host "已创建 .env，请填入 LLM_BASE_URL / LLM_API_KEY / LLM_MODEL"
}

Write-Host "=== 类型检查（前后端两份 tsconfig） ==="
npm run typecheck
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "=== 单元测试（vitest） ==="
npm run test
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "=== 前端构建 ==="
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host ""
Write-Host "=== 验证通过 ==="
Write-Host "下一步："
Write-Host "1. 读 feature_list.json，挑一个 status 不是 done 的功能"
Write-Host "2. 读 progress.md 末尾的「当前状态 / 当前目标 / 下一步建议」接上上次进度"
Write-Host "3. 一次只做一个功能：先写验收点，再改代码，最后重跑本脚本确认仍绿"
Write-Host "4. 收尾时更新 progress.md 与 feature_list.json 的 status / evidence"
